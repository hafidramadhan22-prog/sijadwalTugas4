from __future__ import annotations

import asyncio
import csv
import hashlib
import io
import json
import re
import unicodedata
from dataclasses import asdict, dataclass
from datetime import datetime
from typing import Any
from urllib.parse import quote

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine
from .models import (
    AuditLog,
    CalendarConnection,
    Room,
    SheetSourceBinding,
    SheetSyncState,
    User,
)


SOURCE = "google-sheet-sita"
LECTURER_TAB = "DATA DOSEN 2526-1"
ROOM_TAB = "RUANGAN 2526-1"
EXPECTED_TABS = (LECTURER_TAB, ROOM_TAB)
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
CODE_RE = re.compile(r"^[A-Z0-9]{1,3}$")


class GoogleSheetSyncError(RuntimeError):
    pass


class GoogleSheetValidationError(GoogleSheetSyncError):
    def __init__(self, errors: list[str]):
        super().__init__("Data Google Sheet belum valid untuk disinkronkan.")
        self.errors = errors


@dataclass(frozen=True)
class LecturerRow:
    code: str
    name: str
    email: str
    study_program: str
    active: bool


@dataclass(frozen=True)
class RoomRow:
    code: str
    name: str
    active: bool = True


@dataclass(frozen=True)
class SheetSnapshot:
    spreadsheet_id: str
    fetched_at: datetime
    tabs: dict[str, list[list[str]]]

    @property
    def content_hash(self) -> str:
        payload = json.dumps(self.tabs, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _normalized_header(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "_", ascii_value.strip().lower()).strip("_")


def _normalized_program(value: str) -> str:
    cleaned = re.sub(r"^PRODI\s+", "", value.strip(), flags=re.IGNORECASE)
    return " ".join(word if any(char.isdigit() for char in word) else word.title() for word in cleaned.split())


def _record_hash(record: LecturerRow | RoomRow) -> str:
    payload = json.dumps(asdict(record), ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _tab_records(values: list[list[str]]) -> list[dict[str, str]]:
    if not values:
        return []
    headers = [_normalized_header(value) for value in values[0]]
    records: list[dict[str, str]] = []
    for row in values[1:]:
        if not any(str(value).strip() for value in row):
            continue
        records.append(
            {
                header: str(row[index]).strip() if index < len(row) else ""
                for index, header in enumerate(headers)
                if header
            }
        )
    return records


def parse_snapshot(snapshot: SheetSnapshot) -> tuple[list[LecturerRow], list[RoomRow], list[str]]:
    errors: list[str] = []
    lecturers: list[LecturerRow] = []
    seen_codes: set[str] = set()
    seen_emails: set[str] = set()

    lecturer_values = snapshot.tabs.get(LECTURER_TAB, [])
    for row_number, record in enumerate(_tab_records(lecturer_values), start=2):
        code = record.get("kode", "").upper()
        name = record.get("nama_pegawai_full_gelar", "").strip()
        email = record.get("email", "").lower()
        study_program = _normalized_program(record.get("program_studi", ""))
        status = record.get("status", "aktif").strip().lower()
        active = status in {"", "aktif", "active", "ya", "yes", "1", "true"}

        prefix = f"{LECTURER_TAB} baris {row_number}"
        if not CODE_RE.fullmatch(code):
            errors.append(f"{prefix}: kode dosen '{code or '-'}' harus 1–3 huruf/angka.")
        if not name:
            errors.append(f"{prefix}: nama dosen kosong.")
        if not EMAIL_RE.fullmatch(email):
            errors.append(f"{prefix}: email '{email or '-'}' tidak valid.")
        if not study_program:
            errors.append(f"{prefix}: program studi kosong.")
        if code in seen_codes:
            errors.append(f"{prefix}: kode dosen {code} duplikat.")
        if email in seen_emails:
            errors.append(f"{prefix}: email {email} duplikat.")
        seen_codes.add(code)
        seen_emails.add(email)
        if CODE_RE.fullmatch(code) and name and EMAIL_RE.fullmatch(email) and study_program:
            lecturers.append(
                LecturerRow(
                    code=code,
                    name=name,
                    email=email,
                    study_program=study_program,
                    active=active,
                )
            )

    rooms: list[RoomRow] = []
    seen_rooms: set[str] = set()
    room_values = snapshot.tabs.get(ROOM_TAB, [])
    # Tab ruangan saat ini tidak memiliki header: satu baris adalah satu kode ruang.
    for row_number, row in enumerate(room_values, start=1):
        code = str(row[0]).strip().upper() if row else ""
        if not code:
            continue
        if code in seen_rooms:
            errors.append(f"{ROOM_TAB} baris {row_number}: ruang {code} duplikat.")
            continue
        seen_rooms.add(code)
        rooms.append(RoomRow(code=code, name=code))

    if not lecturer_values:
        errors.append(f"Tab {LECTURER_TAB} kosong atau tidak dapat dibaca.")
    if not rooms:
        errors.append(f"Tab {ROOM_TAB} tidak memiliki data ruangan.")
    return lecturers, rooms, errors


class PublicGoogleSheetReader:
    """Pembaca read-only untuk workbook yang memang dibagikan melalui tautan publik."""

    def __init__(self, spreadsheet_id: str):
        if not re.fullmatch(r"[A-Za-z0-9_-]{20,160}", spreadsheet_id):
            raise GoogleSheetSyncError("Spreadsheet ID Google Sheets tidak valid.")
        self.spreadsheet_id = spreadsheet_id

    async def _read_tab(self, client: httpx.AsyncClient, tab: str) -> list[list[str]]:
        encoded_tab = quote(tab, safe="")
        url = (
            f"https://docs.google.com/spreadsheets/d/{self.spreadsheet_id}/gviz/tq"
            f"?tqx=out:csv&sheet={encoded_tab}"
        )
        response = await client.get(url)
        if response.status_code != 200:
            raise GoogleSheetSyncError(
                f"Google Sheet menolak pembacaan tab {tab} (HTTP {response.status_code})."
            )
        text = response.content.decode("utf-8-sig", errors="replace")
        if text.lstrip().lower().startswith("<!doctype html"):
            raise GoogleSheetSyncError(
                "Workbook belum dapat dibaca sebagai CSV publik. Periksa izin berbagi Google Sheet."
            )
        return [[cell.strip() for cell in row] for row in csv.reader(io.StringIO(text))]

    async def fetch(self) -> SheetSnapshot:
        timeout = httpx.Timeout(settings.google_sheets_timeout_seconds)
        async with httpx.AsyncClient(
            timeout=timeout,
            follow_redirects=True,
            headers={"User-Agent": "SiTa-Sheet-Sync/1.0"},
        ) as client:
            values = await asyncio.gather(*(self._read_tab(client, tab) for tab in EXPECTED_TABS))
        return SheetSnapshot(
            spreadsheet_id=self.spreadsheet_id,
            fetched_at=datetime.utcnow(),
            tabs=dict(zip(EXPECTED_TABS, values, strict=True)),
        )


def _binding(
    db: Session,
    target_type: str,
    source_key: str,
) -> SheetSourceBinding | None:
    return db.scalar(
        select(SheetSourceBinding).where(
            SheetSourceBinding.source == SOURCE,
            SheetSourceBinding.target_type == target_type,
            SheetSourceBinding.source_key == source_key,
        )
    )


def _find_lecturer(db: Session, row: LecturerRow, binding: SheetSourceBinding | None) -> User | None:
    if binding:
        target = db.get(User, binding.target_id)
        if target:
            return target
    by_code = db.scalar(select(User).where(func.upper(User.lecturer_code) == row.code))
    by_email = db.scalar(select(User).where(func.lower(User.email) == row.email))
    if by_code and by_email and by_code.id != by_email.id:
        raise GoogleSheetValidationError(
            [f"Kode {row.code} dan email {row.email} sudah digunakan oleh dua akun berbeda."]
        )
    target = by_code or by_email
    if target and target.role != "lecturer":
        raise GoogleSheetValidationError(
            [f"Email {row.email} sudah digunakan oleh akun non-dosen."]
        )
    return target


def _lecturer_changed(user: User, row: LecturerRow) -> bool:
    return any(
        (
            user.name != row.name,
            user.email.lower() != row.email,
            user.lecturer_code != row.code,
            user.faculty != "Fakultas Informatika",
            user.study_program != row.study_program,
            user.active != row.active,
        )
    )


def _room_changed(room: Room, row: RoomRow) -> bool:
    return room.code != row.code or room.name != row.name or room.active != row.active


def _plan_counts() -> dict[str, Any]:
    return {
        "lecturers": {"sourceRows": 0, "created": 0, "updated": 0, "unchanged": 0, "deactivated": 0},
        "rooms": {"sourceRows": 0, "created": 0, "updated": 0, "unchanged": 0, "deactivated": 0},
    }


def apply_snapshot(db: Session, snapshot: SheetSnapshot, *, apply: bool) -> dict[str, Any]:
    lecturers, rooms, errors = parse_snapshot(snapshot)
    if errors:
        raise GoogleSheetValidationError(errors)

    counts = _plan_counts()
    counts["lecturers"]["sourceRows"] = len(lecturers)
    counts["rooms"]["sourceRows"] = len(rooms)
    seen_users: set[str] = set()
    seen_rooms: set[str] = set()
    matched_user_ids: set[str] = set()
    deactivated_user_ids: set[str] = set()

    for row in lecturers:
        binding = _binding(db, "user", row.code)
        user = _find_lecturer(db, row, binding)
        changed = user is None or _lecturer_changed(user, row)
        counts["lecturers"]["created" if user is None else "updated" if changed else "unchanged"] += 1
        seen_users.add(row.code)
        if user is not None:
            matched_user_ids.add(user.id)
        if not apply:
            continue
        if user is None:
            user = User(
                name=row.name,
                email=row.email,
                role="lecturer",
                lecturer_code=row.code,
                faculty="Fakultas Informatika",
                study_program=row.study_program,
                active=row.active,
            )
            db.add(user)
            db.flush()
            matched_user_ids.add(user.id)
        else:
            user.name = row.name
            user.email = row.email
            user.role = "lecturer"
            user.lecturer_code = row.code
            user.faculty = "Fakultas Informatika"
            user.study_program = row.study_program
            user.active = row.active
        if not db.scalar(select(CalendarConnection).where(CalendarConnection.user_id == user.id)):
            db.add(CalendarConnection(user_id=user.id, status="not_connected"))
        payload_hash = _record_hash(row)
        if binding is None:
            db.add(
                SheetSourceBinding(
                    source=SOURCE,
                    target_type="user",
                    source_key=row.code,
                    target_id=user.id,
                    payload_hash=payload_hash,
                    active=True,
                    last_seen_at=snapshot.fetched_at,
                )
            )
        else:
            binding.target_id = user.id
            binding.payload_hash = payload_hash
            binding.active = True
            binding.last_seen_at = snapshot.fetched_at

    for row in rooms:
        binding = _binding(db, "room", row.code)
        room = db.get(Room, binding.target_id) if binding else None
        room = room or db.scalar(select(Room).where(func.upper(Room.code) == row.code))
        changed = room is None or _room_changed(room, row)
        counts["rooms"]["created" if room is None else "updated" if changed else "unchanged"] += 1
        seen_rooms.add(row.code)
        if not apply:
            continue
        if room is None:
            room = Room(code=row.code, name=row.name, active=row.active)
            db.add(room)
            db.flush()
        else:
            room.code = row.code
            room.name = row.name
            room.active = row.active
        payload_hash = _record_hash(row)
        if binding is None:
            db.add(
                SheetSourceBinding(
                    source=SOURCE,
                    target_type="room",
                    source_key=row.code,
                    target_id=room.id,
                    payload_hash=payload_hash,
                    active=True,
                    last_seen_at=snapshot.fetched_at,
                )
            )
        else:
            binding.target_id = room.id
            binding.payload_hash = payload_hash
            binding.active = True
            binding.last_seen_at = snapshot.fetched_at

    for binding in db.scalars(
        select(SheetSourceBinding).where(
            SheetSourceBinding.source == SOURCE,
            SheetSourceBinding.active.is_(True),
        )
    ).all():
        seen = seen_users if binding.target_type == "user" else seen_rooms if binding.target_type == "room" else set()
        if binding.source_key in seen:
            continue
        target = db.get(User, binding.target_id) if binding.target_type == "user" else db.get(Room, binding.target_id)
        if target and target.active:
            counts["lecturers" if binding.target_type == "user" else "rooms"]["deactivated"] += 1
            if binding.target_type == "user":
                deactivated_user_ids.add(target.id)
            if apply:
                target.active = False
        if apply:
            binding.active = False
            binding.last_seen_at = snapshot.fetched_at

    if settings.google_sheets_authoritative_lecturers:
        for user in db.scalars(
            select(User).where(User.role == "lecturer", User.active.is_(True))
        ).all():
            if user.id in matched_user_ids or user.id in deactivated_user_ids:
                continue
            counts["lecturers"]["deactivated"] += 1
            if apply:
                user.active = False

    return {
        "source": SOURCE,
        "spreadsheetId": snapshot.spreadsheet_id,
        "mode": "applied" if apply else "preview",
        "fetchedAt": snapshot.fetched_at.isoformat(),
        "contentHash": snapshot.content_hash,
        "counts": counts,
        "errors": [],
    }


def sync_status(db: Session) -> dict[str, Any]:
    state = db.get(SheetSyncState, SOURCE)
    stats = json.loads(state.stats_json) if state and state.stats_json else {}
    return {
        "source": SOURCE,
        "configured": bool(settings.google_sheets_spreadsheet_id),
        "automaticSync": settings.google_sheets_sync_enabled,
        "spreadsheetId": settings.google_sheets_spreadsheet_id or None,
        "status": state.status if state else "never_synced",
        "lastStartedAt": state.last_started_at.isoformat() if state and state.last_started_at else None,
        "lastSuccessAt": state.last_success_at.isoformat() if state and state.last_success_at else None,
        "lastError": state.last_error if state else None,
        "counts": stats.get("counts", {}),
    }


async def execute_google_sheet_sync(
    db: Session,
    *,
    apply: bool,
    actor_id: str | None = None,
) -> dict[str, Any]:
    spreadsheet_id = settings.google_sheets_spreadsheet_id.strip()
    if not spreadsheet_id:
        raise GoogleSheetSyncError("SITA_GOOGLE_SHEETS_SPREADSHEET_ID belum dikonfigurasi.")

    state = db.get(SheetSyncState, SOURCE)
    if state is None:
        state = SheetSyncState(source=SOURCE, spreadsheet_id=spreadsheet_id)
        db.add(state)
    state.spreadsheet_id = spreadsheet_id
    state.status = "syncing" if apply else "previewing"
    state.last_started_at = datetime.utcnow()
    state.last_error = None
    db.commit()

    try:
        snapshot = await PublicGoogleSheetReader(spreadsheet_id).fetch()
        result = apply_snapshot(db, snapshot, apply=apply)
        if apply:
            now = datetime.utcnow()
            state = db.get(SheetSyncState, SOURCE)
            state.status = "ready"
            state.last_success_at = now
            state.last_error = None
            state.stats_json = json.dumps(result, ensure_ascii=False)
            state.content_hash = snapshot.content_hash
            db.add(
                AuditLog(
                    actor_id=actor_id,
                    action="google_sheet.synced",
                    target_type="data_source",
                    target_id=SOURCE,
                    metadata_json=json.dumps({"counts": result["counts"]}, ensure_ascii=False),
                )
            )
            db.commit()
        else:
            state = db.get(SheetSyncState, SOURCE)
            state.status = "ready" if state.last_success_at else "never_synced"
            db.commit()
        return result
    except Exception as exception:
        db.rollback()
        state = db.get(SheetSyncState, SOURCE)
        if state is None:
            state = SheetSyncState(source=SOURCE, spreadsheet_id=spreadsheet_id)
            db.add(state)
        state.status = "failed"
        state.last_error = str(exception)[:1000]
        db.commit()
        raise


async def google_sheet_sync_worker() -> None:
    interval = max(60, settings.google_sheets_sync_interval_seconds)
    while True:
        try:
            with SessionLocal() as db:
                await execute_google_sheet_sync(db, apply=True)
        except Exception:
            # Detail kegagalan tersimpan pada SheetSyncState dan ditampilkan ke admin.
            pass
        await asyncio.sleep(interval)


async def _run_once() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if settings.allow_demo_login and not db.scalar(select(User).where(User.role == "admin")):
            db.add(
                User(
                    id="demo-admin",
                    name="Admin Demo",
                    email="admin.demo@telkomuniversity.ac.id",
                    role="admin",
                    faculty="Fakultas Informatika",
                )
            )
            db.commit()
        result = await execute_google_sheet_sync(db, apply=True)
        print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(_run_once())
