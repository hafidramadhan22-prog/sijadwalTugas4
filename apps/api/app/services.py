import json
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from .models import (
    AuditLog,
    AvailabilityOverride,
    AvailabilityRule,
    Meeting,
    MeetingParticipant,
    OutboxEvent,
    TelegramAccount,
    User,
)
from .schemas import AvailabilityToggle, MeetingCreate
from .serializers import meeting_json


def audit(db: Session, actor_id: str | None, action: str, target_type: str, target_id: str | None, **metadata) -> None:
    db.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            metadata_json=json.dumps(metadata, ensure_ascii=False),
        )
    )


def lecturer_query(db: Session, query: str = "") -> list[User]:
    statement = select(User).where(User.role == "lecturer", User.active.is_(True))
    if query.strip():
        term = f"%{query.strip()}%"
        statement = statement.where(
            or_(User.name.ilike(term), User.email.ilike(term), User.lecturer_code.ilike(term))
        )
    return list(db.scalars(statement.order_by(User.lecturer_code)).all())


def availability_rows(db: Session, query: str = "") -> list[dict]:
    lecturers = lecturer_query(db, query)
    ids = [item.id for item in lecturers]
    rules = list(db.scalars(select(AvailabilityRule).where(AvailabilityRule.user_id.in_(ids))).all()) if ids else []
    overrides = list(db.scalars(select(AvailabilityOverride).where(AvailabilityOverride.user_id.in_(ids))).all()) if ids else []
    rule_map: dict[str, list[str]] = {item.id: [] for item in lecturers}
    override_map: dict[str, dict[str, bool]] = {item.id: {} for item in lecturers}
    updated_map: dict[str, datetime] = {}
    for rule in rules:
        rule_map[rule.user_id].append(f"{rule.weekday}-{rule.hour:02d}")
    for override in overrides:
        key = f"{override.slot_date.isoformat()}_{override.start_time.strftime('%H:%M')}_{override.end_time.strftime('%H:%M')}"
        override_map[override.user_id][key] = override.available
        updated_map[override.user_id] = max(updated_map.get(override.user_id, override.updated_at), override.updated_at)
    return [
        {
            "lecturerId": user.id,
            "lecturerName": user.name,
            "lecturerEmail": user.email,
            "lecturerCode": user.lecturer_code or "---",
            "recurringAvailableSlots": sorted(rule_map[user.id]),
            "slotOverrides": override_map[user.id],
            "updatedAt": updated_map.get(user.id, user.created_at).isoformat(),
        }
        for user in lecturers
    ]


def toggle_availability(db: Session, actor: User, value: AvailabilityToggle) -> list[dict]:
    current = db.scalar(
        select(AvailabilityOverride).where(
            AvailabilityOverride.user_id == actor.id,
            AvailabilityOverride.slot_date == value.date,
            AvailabilityOverride.start_time == value.start_time,
            AvailabilityOverride.end_time == value.end_time,
        )
    )
    if current:
        current.available = not current.available
        current.updated_at = datetime.utcnow()
    else:
        weekday = value.date.isoweekday()
        hours = range(value.start_time.hour, value.end_time.hour)
        recurring = set(
            db.scalars(
                select(AvailabilityRule.hour).where(
                    AvailabilityRule.user_id == actor.id,
                    AvailabilityRule.weekday == weekday,
                )
            ).all()
        )
        currently_available = all(hour in recurring for hour in hours)
        db.add(
            AvailabilityOverride(
                user_id=actor.id,
                slot_date=value.date,
                start_time=value.start_time,
                end_time=value.end_time,
                available=not currently_available,
            )
        )
    audit(db, actor.id, "availability.toggled", "user", actor.id, date=value.date.isoformat())
    db.commit()
    return availability_rows(db)


def meeting_statement():
    return select(Meeting).options(
        selectinload(Meeting.creator),
        selectinload(Meeting.participants).selectinload(MeetingParticipant.user),
    )


def get_meeting(db: Session, meeting_id: str) -> Meeting:
    meeting = db.scalar(meeting_statement().where(Meeting.id == meeting_id))
    if not meeting:
        raise HTTPException(status_code=404, detail="Event tidak ditemukan.")
    return meeting


def can_read_meeting(user: User, meeting: Meeting) -> bool:
    return user.role == "admin" or meeting.creator_id == user.id or any(p.user_id == user.id for p in meeting.participants)


def list_meetings(db: Session, actor: User) -> list[dict]:
    statement = meeting_statement().order_by(Meeting.meeting_date.desc(), Meeting.start_time.desc())
    if actor.role != "admin":
        statement = statement.where(
            or_(
                Meeting.creator_id == actor.id,
                Meeting.participants.any(MeetingParticipant.user_id == actor.id),
            )
        )
    return [meeting_json(item) for item in db.scalars(statement).unique().all()]


def create_meeting(db: Session, actor: User, value: MeetingCreate) -> dict:
    if actor.role != "lecturer":
        raise HTTPException(status_code=403, detail="Hanya dosen yang dapat membuat event.")
    emails = value.participant_emails or [item.get("email", "") for item in value.participants]
    normalized = {email.strip().lower() for email in emails if email.strip()}
    normalized.discard(actor.email.lower())
    users = list(db.scalars(select(User).where(User.email.in_(normalized), User.role == "lecturer", User.active.is_(True))).all())
    missing = sorted(normalized - {item.email.lower() for item in users})
    if missing:
        raise HTTPException(status_code=422, detail=f"Dosen tidak terdaftar: {', '.join(missing)}")
    if not users:
        raise HTTPException(status_code=422, detail="Pilih minimal satu dosen peserta.")
    meeting = Meeting(
        title=value.title.strip(),
        agenda=value.agenda.strip(),
        meeting_date=value.date,
        start_time=value.start_time,
        end_time=value.end_time,
        location=value.location.strip(),
        creator_id=actor.id,
        participants=[MeetingParticipant(user_id=user.id) for user in users],
    )
    db.add(meeting)
    db.flush()
    db.add(OutboxEvent(kind="meeting.created", aggregate_id=meeting.id, payload_json=json.dumps({"meetingId": meeting.id})))
    audit(db, actor.id, "meeting.created", "meeting", meeting.id, participantCount=len(users))
    db.commit()
    return meeting_json(get_meeting(db, meeting.id))


def respond_meeting(db: Session, actor: User, meeting_id: str, response: str) -> dict:
    meeting = get_meeting(db, meeting_id)
    if meeting.cancelled_at:
        raise HTTPException(status_code=409, detail="Event sudah dibatalkan.")
    participant = next((item for item in meeting.participants if item.user_id == actor.id), None)
    if not participant:
        raise HTTPException(status_code=403, detail="Anda bukan peserta event ini.")
    participant.response = response
    participant.responded_at = datetime.utcnow()
    meeting.updated_at = datetime.utcnow()
    db.add(OutboxEvent(kind="meeting.response_changed", aggregate_id=meeting.id, payload_json=json.dumps({"meetingId": meeting.id, "response": response})))
    if response == "accepted" and all(
        item.response == "accepted" for item in meeting.participants
    ):
        db.add(
            OutboxEvent(
                kind="calendar.meeting.confirmed",
                aggregate_id=meeting.id,
                payload_json=json.dumps({"meetingId": meeting.id}),
            )
        )
    audit(db, actor.id, "meeting.responded", "meeting", meeting.id, response=response)
    db.commit()
    return meeting_json(get_meeting(db, meeting.id))


def cancel_meeting(db: Session, actor: User, meeting_id: str) -> dict:
    meeting = get_meeting(db, meeting_id)
    if actor.role != "admin" and meeting.creator_id != actor.id:
        raise HTTPException(status_code=403, detail="Hanya pembuat event atau admin yang dapat membatalkan.")
    meeting.cancelled_at = datetime.utcnow()
    meeting.updated_at = datetime.utcnow()
    db.add(OutboxEvent(kind="meeting.cancelled", aggregate_id=meeting.id, payload_json=json.dumps({"meetingId": meeting.id})))
    audit(db, actor.id, "meeting.cancelled", "meeting", meeting.id)
    db.commit()
    return meeting_json(get_meeting(db, meeting.id))


def telegram_account_for_user(db: Session, user_id: str) -> TelegramAccount | None:
    return db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == user_id, TelegramAccount.revoked_at.is_(None)))
