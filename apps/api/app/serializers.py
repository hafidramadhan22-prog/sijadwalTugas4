from .models import CalendarConnection, Meeting, User


def iso(value):
    return value.isoformat() if value else None


def user_json(user: User) -> dict:
    payload = {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "lecturerCode": user.lecturer_code,
        "faculty": user.faculty,
        "studyProgram": user.study_program,
    }
    return {key: value for key, value in payload.items() if value is not None}


def managed_user_json(user: User, telegram_linked: bool = False) -> dict:
    return {
        **user_json(user),
        "status": "active" if user.active else "inactive",
        "lecturerCode": user.lecturer_code,
        "telegramLinked": telegram_linked,
    }


def meeting_status(meeting: Meeting) -> str:
    responses = [item.response for item in meeting.participants]
    if meeting.cancelled_at or "declined" in responses:
        return "needs_attention"
    if responses and all(item == "accepted" for item in responses):
        return "confirmed"
    return "collecting_responses"


def meeting_json(meeting: Meeting) -> dict:
    return {
        "id": meeting.id,
        "title": meeting.title,
        "agenda": meeting.agenda,
        "date": meeting.meeting_date.isoformat(),
        "startTime": meeting.start_time.strftime("%H:%M"),
        "endTime": meeting.end_time.strftime("%H:%M"),
        "location": meeting.location,
        "timezone": meeting.timezone,
        "createdBy": user_json(meeting.creator),
        "participants": [
            {
                "id": item.id,
                "name": item.user.name,
                "email": item.user.email,
                "response": item.response,
                **({"respondedAt": iso(item.responded_at)} if item.responded_at else {}),
            }
            for item in meeting.participants
        ],
        "status": meeting_status(meeting),
        "createdAt": iso(meeting.created_at),
        "updatedAt": iso(meeting.updated_at),
    }


def calendar_json(connection: CalendarConnection | None, lecturer_id: str) -> dict:
    if not connection:
        return {"lecturerId": lecturer_id, "provider": None, "status": "not_connected"}
    return {
        "lecturerId": lecturer_id,
        "provider": connection.provider,
        "status": connection.status,
        **({"connectedAt": iso(connection.connected_at)} if connection.connected_at else {}),
        **({"lastSyncedAt": iso(connection.last_synced_at)} if connection.last_synced_at else {}),
    }
