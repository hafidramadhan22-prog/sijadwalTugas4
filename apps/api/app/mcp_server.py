"""MCP adapter SiTa.

Untuk Hermes production, jalankan satu sesi stdio dengan
``SITA_MCP_ACTOR_TOKEN`` yang diterbitkan backend dari identitas Telegram.
``SITA_MCP_ACTOR_EMAIL`` hanya fallback development eksplisit.
"""

from datetime import date, time

from mcp.server.fastmcp import FastMCP
from sqlalchemy import func, select

from .config import settings
from .database import Base, SessionLocal, engine
from .hermes import actor_from_token
from .models import CalendarConnection, TelegramAccount, User
from .schemas import MeetingCreate
from .seed import seed_database
from .serializers import managed_user_json
from .services import availability_rows, create_meeting, lecturer_query, list_meetings, respond_meeting


mcp = FastMCP(
    "SiTa",
    instructions=(
        "Tools resmi untuk mencari dosen, memeriksa availability, membuat meeting, "
        "dan merespons undangan SiTa. Konfirmasi pengguna sebelum tool yang mengubah data."
    ),
    host=settings.mcp_host,
    port=settings.mcp_port,
    streamable_http_path="/mcp",
    stateless_http=True,
    json_response=True,
)


def prepare() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed_database(db)


def actor(db) -> User:
    if settings.mcp_actor_token:
        return actor_from_token(db, settings.mcp_actor_token)
    if not settings.mcp_allow_static_actor:
        raise ValueError("SITA_MCP_ACTOR_TOKEN wajib untuk sesi Hermes ini.")
    user = db.scalar(select(User).where(func.lower(User.email) == settings.mcp_actor_email.lower(), User.active.is_(True)))
    if not user:
        raise ValueError("SITA_MCP_ACTOR_EMAIL tidak menunjuk akun aktif.")
    return user


@mcp.tool()
def lihat_status_saya() -> dict:
    """Lihat identitas actor serta status tautan Telegram dan kalender pada backend bersama SiTa."""
    with SessionLocal() as db:
        user = actor(db)
        telegram = db.scalar(
            select(TelegramAccount).where(
                TelegramAccount.user_id == user.id,
                TelegramAccount.revoked_at.is_(None),
            )
        )
        calendar = db.scalar(select(CalendarConnection).where(CalendarConnection.user_id == user.id))
        return {
            "user": managed_user_json(user, telegram is not None),
            "telegram": {
                "status": "linked" if telegram else "not_linked",
                "username": telegram.username if telegram else None,
            },
            "calendar": {
                "status": calendar.status if calendar else "not_connected",
                "provider": calendar.provider if calendar else None,
            },
        }


@mcp.tool()
def cari_dosen(query: str = "") -> list[dict]:
    """Cari dosen aktif berdasarkan nama, email, atau kode maksimal tiga karakter."""
    with SessionLocal() as db:
        return [managed_user_json(user) for user in lecturer_query(db, query)]


@mcp.tool()
def lihat_availability(query: str = "") -> list[dict]:
    """Lihat pola availability dan override tanggal dosen; operasi ini baca-saja."""
    with SessionLocal() as db:
        actor(db)
        return availability_rows(db, query)


@mcp.tool()
def lihat_meeting_saya() -> list[dict]:
    """Lihat meeting yang dibuat atau diikuti actor MCP."""
    with SessionLocal() as db:
        return list_meetings(db, actor(db))


@mcp.tool()
def buat_meeting(
    title: str,
    agenda: str,
    tanggal: str,
    jam_mulai: str,
    jam_selesai: str,
    lokasi: str,
    email_peserta: list[str],
) -> dict:
    """Buat meeting setelah pengguna menyetujui detail dan daftar peserta."""
    value = MeetingCreate(
        title=title,
        agenda=agenda,
        date=date.fromisoformat(tanggal),
        start_time=time.fromisoformat(jam_mulai),
        end_time=time.fromisoformat(jam_selesai),
        location=lokasi,
        participant_emails=email_peserta,
    )
    with SessionLocal() as db:
        return create_meeting(db, actor(db), value)


@mcp.tool()
def respons_undangan(meeting_id: str, respons: str) -> dict:
    """Terima atau tolak undangan milik actor MCP. respons: accepted atau declined."""
    if respons not in {"accepted", "declined"}:
        raise ValueError("respons harus accepted atau declined")
    with SessionLocal() as db:
        return respond_meeting(db, actor(db), meeting_id, respons)


if __name__ == "__main__":
    prepare()
    mcp.run(transport=settings.mcp_transport)  # type: ignore[arg-type]
