import asyncio
import json
import re
from datetime import datetime, timedelta
from html import escape

import httpx
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import (
    CalendarConnection,
    HermesActorToken,
    MeetingParticipant,
    OutboxEvent,
    ProcessedTelegramUpdate,
    TelegramAccount,
    TelegramActionToken,
    TelegramLinkIntent,
    TelegramLinkToken,
    User,
)
from .security import new_token, token_hash
from .services import get_meeting, respond_meeting
from .telegram_login import (
    active_challenge_for_telegram,
    assign_lecturer_code,
    begin_telegram_login,
    verify_login_otp,
)


class TelegramAPIError(RuntimeError):
    """Error Telegram yang sengaja tidak menyimpan URL bertoken di pesannya."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


class TelegramClient:
    def __init__(self, token: str | None = None):
        self.token = token or settings.telegram_bot_token

    async def call(self, method: str, payload: dict) -> dict:
        if not self.token:
            raise RuntimeError("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
        timeout = max(15, int(payload.get("timeout", 0)) + 10)
        for attempt in range(3):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.post(f"https://api.telegram.org/bot{self.token}/{method}", json=payload)
                    try:
                        result = response.json()
                    except ValueError:
                        result = {}
                    if response.status_code >= 400:
                        raise TelegramAPIError(
                            response.status_code,
                            result.get("description", f"Telegram API gagal ({response.status_code})."),
                        )
                    if not result.get("ok"):
                        raise TelegramAPIError(
                            response.status_code,
                            result.get("description", "Telegram API gagal."),
                        )
                    return result["result"]
            except httpx.TransportError:
                if attempt == 2:
                    raise
                await asyncio.sleep(2**attempt)

        raise RuntimeError("Telegram API gagal dihubungi.")

    async def send_message(self, chat_id: str, text: str, reply_markup: dict | None = None) -> None:
        payload = {"chat_id": chat_id, "text": text, "parse_mode": "HTML"}
        if reply_markup:
            payload["reply_markup"] = reply_markup
        await self.call("sendMessage", payload)

    async def answer_callback(self, callback_id: str, text: str) -> None:
        await self.call("answerCallbackQuery", {"callback_query_id": callback_id, "text": text})


def create_link_token(
    db: Session,
    telegram_user_id: str,
    chat_id: str,
    username: str | None,
    user: User | None = None,
) -> str:
    raw = new_token(24)
    link_token = TelegramLinkToken(
        token_hash=token_hash(raw),
        telegram_user_id=telegram_user_id,
        chat_id=chat_id,
        username=username,
        expires_at=datetime.utcnow() + timedelta(minutes=settings.telegram_link_minutes),
    )
    db.add(link_token)
    db.flush()
    if user:
        db.add(
            TelegramLinkIntent(
                link_token_id=link_token.id,
                user_id=user.id,
                lecturer_code=user.lecturer_code or "---",
            )
        )
    db.commit()
    return raw


def link_preview(db: Session, raw: str) -> dict:
    token = db.scalar(select(TelegramLinkToken).where(TelegramLinkToken.token_hash == token_hash(raw)))
    if not token:
        return {"tokenStatus": "invalid", "message": "Tautan tidak valid."}
    if token.used_at:
        return {"tokenStatus": "used", "message": "Tautan sudah pernah digunakan."}
    if token.expires_at <= datetime.utcnow():
        return {"tokenStatus": "expired", "message": "Tautan sudah kedaluwarsa."}
    intent = db.scalar(select(TelegramLinkIntent).where(TelegramLinkIntent.link_token_id == token.id))
    conflict = db.scalar(select(TelegramAccount).where(TelegramAccount.telegram_user_id == token.telegram_user_id, TelegramAccount.revoked_at.is_(None)))
    if conflict:
        return {"tokenStatus": "conflict", "telegramUsername": token.username, "message": "Akun Telegram sudah tertaut."}
    if intent:
        target = db.get(User, intent.user_id)
        historical_telegram_conflict = db.scalar(
            select(TelegramAccount).where(
                TelegramAccount.telegram_user_id == token.telegram_user_id,
                TelegramAccount.user_id != intent.user_id,
            )
        )
        target_conflict = db.scalar(
            select(TelegramAccount).where(
                TelegramAccount.user_id == intent.user_id,
                TelegramAccount.revoked_at.is_(None),
            )
        )
        if not target or not target.active or target.role != "lecturer":
            return {"tokenStatus": "invalid", "message": "Akun dosen tidak aktif atau tidak tersedia."}
        if target_conflict:
            return {
                "tokenStatus": "conflict",
                "telegramUsername": token.username,
                "linkedLecturerCode": intent.lecturer_code,
                "message": "Kode dosen sudah tertaut ke akun Telegram lain.",
            }
        if historical_telegram_conflict:
            return {
                "tokenStatus": "conflict",
                "telegramUsername": token.username,
                "linkedLecturerCode": intent.lecturer_code,
                "message": "Akun Telegram pernah tertaut ke identitas lain. Hubungi Admin SiTa.",
            }
        return {
            "tokenStatus": "valid",
            "telegramUsername": token.username,
            "linkedLecturerName": target.name,
            "linkedLecturerCode": intent.lecturer_code,
            "requiresGoogleVerification": True,
        }
    return {"tokenStatus": "valid", "telegramUsername": token.username, "requiresGoogleVerification": False}


def confirm_link_token(
    db: Session,
    token: TelegramLinkToken,
    user_id: str,
    *,
    commit: bool = True,
) -> TelegramAccount:
    intent = db.scalar(select(TelegramLinkIntent).where(TelegramLinkIntent.link_token_id == token.id))
    if intent and intent.user_id != user_id:
        raise HTTPException(status_code=409, detail="Kode dosen pada tautan tidak cocok dengan akun yang diverifikasi.")
    telegram_conflict = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.telegram_user_id == token.telegram_user_id,
            TelegramAccount.user_id != user_id,
        )
    )
    if telegram_conflict:
        raise HTTPException(status_code=409, detail="Akun Telegram sudah tertaut ke dosen lain.")
    old = db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == user_id))
    if old:
        now = datetime.utcnow()
        for actor_token in db.scalars(
            select(HermesActorToken).where(
                HermesActorToken.telegram_account_id == old.id,
                HermesActorToken.revoked_at.is_(None),
            )
        ).all():
            actor_token.revoked_at = now
        old.telegram_user_id = token.telegram_user_id
        old.chat_id = token.chat_id
        old.username = token.username
        old.linked_at = now
        old.revoked_at = None
        account = old
    else:
        account = TelegramAccount(user_id=user_id, telegram_user_id=token.telegram_user_id, chat_id=token.chat_id, username=token.username)
        db.add(account)
    token.used_at = datetime.utcnow()
    if commit:
        db.commit()
    else:
        db.flush()
    return account


def confirm_link(db: Session, raw: str, user_id: str) -> TelegramAccount:
    token = db.scalar(select(TelegramLinkToken).where(TelegramLinkToken.token_hash == token_hash(raw)))
    preview = link_preview(db, raw)
    if preview["tokenStatus"] != "valid" or not token:
        raise HTTPException(status_code=409, detail=preview.get("message", "Tautan tidak dapat digunakan."))
    return confirm_link_token(db, token, user_id)


def lecturer_by_code(db: Session, value: str) -> User | None:
    code = value.strip().upper()
    if not re.fullmatch(r"[A-Z0-9]{1,3}", code):
        return None
    return db.scalar(
        select(User).where(
            func.upper(User.lecturer_code) == code,
            User.role == "lecturer",
            User.active.is_(True),
        )
    )


def account_by_telegram(db: Session, telegram_user_id: str) -> TelegramAccount | None:
    return db.scalar(select(TelegramAccount).where(TelegramAccount.telegram_user_id == telegram_user_id, TelegramAccount.revoked_at.is_(None)))


def pending_keyboard(db: Session, participant: MeetingParticipant) -> dict:
    rows = []
    ids = []
    for response, label in (("accepted", "✅ Hadir"), ("declined", "❌ Tidak hadir")):
        short = new_token(8)[:12]
        db.add(TelegramActionToken(id=short, participant_id=participant.id, response=response, expires_at=datetime.utcnow() + timedelta(days=14)))
        ids.append((short, label))
    db.commit()
    rows.append([{"text": label, "callback_data": f"rsp:{short}"} for short, label in ids])
    return {"inline_keyboard": rows}


async def handle_update(db: Session, update: dict, client: TelegramClient) -> None:
    update_id = update.get("update_id")
    if update_id is None or db.get(ProcessedTelegramUpdate, update_id):
        return
    db.add(ProcessedTelegramUpdate(update_id=update_id))
    db.commit()

    if "callback_query" in update:
        callback = update["callback_query"]
        data = callback.get("data", "")
        telegram_user_id = str(callback.get("from", {}).get("id", ""))
        if not data.startswith("rsp:"):
            await client.answer_callback(callback["id"], "Aksi tidak dikenal.")
            return
        action = db.get(TelegramActionToken, data[4:])
        account = account_by_telegram(db, telegram_user_id)
        if not action or action.used_at or action.expires_at <= datetime.utcnow() or not account:
            await client.answer_callback(callback["id"], "Aksi tidak valid atau kedaluwarsa.")
            return
        participant = db.get(MeetingParticipant, action.participant_id)
        if not participant or participant.user_id != account.user_id:
            await client.answer_callback(callback["id"], "Aksi ini bukan milik akun Anda.")
            return
        respond_meeting(db, account.user, participant.meeting_id, action.response)
        action.used_at = datetime.utcnow()
        db.commit()
        await client.answer_callback(callback["id"], "Respons tersimpan di SiTa.")
        return

    message = update.get("message") or {}
    sender = message.get("from") or {}
    chat = message.get("chat") or {}
    raw_text = (message.get("text") or "").strip()
    command_parts = raw_text.split(maxsplit=1)
    command = command_parts[0].split("@", 1)[0].lower() if command_parts else ""
    argument = command_parts[1].strip() if len(command_parts) > 1 else ""
    telegram_user_id, chat_id = str(sender.get("id", "")), str(chat.get("id", ""))
    if not telegram_user_id or not chat_id:
        return
    if chat.get("type") not in {None, "private"}:
        await client.send_message(chat_id, "Gunakan bot SiTa melalui chat pribadi untuk menjaga data meeting.")
        return
    account = account_by_telegram(db, telegram_user_id)

    if command == "/start" and argument.startswith("login_"):
        _, login_message = begin_telegram_login(
            db,
            argument.removeprefix("login_"),
            telegram_user_id,
            chat_id,
            sender.get("username"),
        )
        await client.send_message(chat_id, login_message)
        return

    login_challenge = active_challenge_for_telegram(db, telegram_user_id)
    if login_challenge:
        if login_challenge.status == "awaiting_code":
            lecturer = lecturer_by_code(db, raw_text)
            if not lecturer:
                await client.send_message(
                    chat_id,
                    "Kode dosen tidak ditemukan. Ketik kode maksimal 3 karakter, misalnya <code>AAA</code>.",
                )
                return
            _, login_message = assign_lecturer_code(db, login_challenge, lecturer)
            await client.send_message(chat_id, login_message)
            return
        if login_challenge.status == "awaiting_otp":
            if not re.fullmatch(r"\d{6}", raw_text):
                await client.send_message(chat_id, "Ketik OTP 6 digit yang sedang tampil di halaman login SiTa.")
                return
            _, login_message = verify_login_otp(db, login_challenge, raw_text)
            await client.send_message(chat_id, login_message)
            return

    # Alur percakapan lama meminta dosen mengetik kode secara langsung. Tetap
    # dukung /daftar KODE, tetapi terima juga kode 1-3 karakter agar UX konsisten.
    if not account and lecturer_by_code(db, raw_text):
        command = "/daftar"
        argument = raw_text
    if command in {"/start", "/daftar"}:
        if account:
            await client.send_message(chat_id, "Akun Telegram ini sudah terhubung ke SiTa. Gunakan /status, /agenda, atau /undangan.")
            return
        if not argument:
            await client.send_message(
                chat_id,
                "Daftarkan akun SiTa dengan kode dosen maksimal 3 karakter.\n\nContoh: ketik <code>DMD</code> atau <code>/daftar DMD</code>.\nSetelah itu, identitas Anda diverifikasi melalui Google sebelum akun ditautkan.",
            )
            return
        lecturer = lecturer_by_code(db, argument)
        if not lecturer:
            await client.send_message(
                chat_id,
                "Kode dosen tidak ditemukan atau tidak aktif. Periksa kembali kode maksimal 3 karakter, lalu coba <code>/daftar KODE</code>.",
            )
            return
        existing = db.scalar(
            select(TelegramAccount).where(
                TelegramAccount.user_id == lecturer.id,
                TelegramAccount.revoked_at.is_(None),
            )
        )
        if existing:
            await client.send_message(chat_id, "Kode dosen tersebut sudah tertaut ke akun Telegram lain. Hubungi Admin SiTa jika ini akun Anda.")
            return
        raw = create_link_token(db, telegram_user_id, chat_id, sender.get("username"), lecturer)
        url = f"{settings.public_web_url.rstrip('/')}/link/telegram?token={raw}"
        await client.send_message(
            chat_id,
            f"Kode <b>{escape(lecturer.lecturer_code or '---')}</b> ditemukan. Verifikasi akun Google Anda untuk menautkan Telegram, website SiTa, dan kalender:\n{escape(url)}\n\nTautan berlaku {settings.telegram_link_minutes} menit.",
        )
        return
    if not account:
        await client.send_message(chat_id, "Akun belum terhubung. Ketik <code>/daftar KODE</code> memakai kode dosen Anda.")
        return
    if command == "/status":
        calendar = db.scalar(select(CalendarConnection).where(CalendarConnection.user_id == account.user_id))
        calendar_label = (
            f"terhubung ke {calendar.provider.title()} Calendar"
            if calendar and calendar.status == "connected" and calendar.provider
            else "belum terhubung"
        )
        await client.send_message(
            chat_id,
            f"<b>Akun SiTa terhubung</b>\nKode: <code>{escape(account.user.lecturer_code or '---')}</code>\nEmail: {escape(account.user.email)}\nKalender: {escape(calendar_label)}",
        )
        return
    if command in {"/agenda", "/undangan"}:
        pending_only = command == "/undangan"
        items = list(db.scalars(select(MeetingParticipant).where(MeetingParticipant.user_id == account.user_id).order_by(MeetingParticipant.id.desc())).all())
        items = [item for item in items if not pending_only or item.response == "pending"][:10]
        if not items:
            await client.send_message(chat_id, "Belum ada agenda yang sesuai.")
        for participant in items:
            meeting = get_meeting(db, participant.meeting_id)
            body = f"<b>{escape(meeting.title)}</b>\n{meeting.meeting_date:%d-%m-%Y} · {meeting.start_time:%H:%M}–{meeting.end_time:%H:%M} WIB\n{escape(meeting.location)}\n\n{escape(meeting.agenda)}\nStatus: {participant.response}"
            keyboard = pending_keyboard(db, participant) if participant.response == "pending" else None
            await client.send_message(chat_id, body, keyboard)
        return
    await client.send_message(chat_id, "Perintah SiTa:\n/daftar KODE — tautkan akun\n/status — cek identitas dan kalender\n/agenda — lihat agenda\n/undangan — respons undangan")


async def process_outbox_once(db: Session, client: TelegramClient) -> int:
    events = list(
        db.scalars(
            select(OutboxEvent)
            .where(
                OutboxEvent.kind.in_(("meeting.created", "meeting.response_changed", "meeting.cancelled")),
                OutboxEvent.processed_at.is_(None),
                OutboxEvent.attempts < 5,
            )
            .order_by(OutboxEvent.created_at)
            .limit(20)
        ).all()
    )
    processed = 0
    for event in events:
        try:
            meeting = get_meeting(db, event.aggregate_id)
            targets: list[tuple[TelegramAccount, MeetingParticipant | None]] = []
            if event.kind in {"meeting.created", "meeting.cancelled"}:
                for participant in meeting.participants:
                    account = db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == participant.user_id, TelegramAccount.revoked_at.is_(None)))
                    if account:
                        targets.append((account, participant))
            elif event.kind == "meeting.response_changed":
                account = db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == meeting.creator_id, TelegramAccount.revoked_at.is_(None)))
                if account:
                    targets.append((account, None))
            for account, participant in targets:
                prefix = "Event dibatalkan" if event.kind == "meeting.cancelled" else ("Respons peserta berubah" if event.kind == "meeting.response_changed" else "Undangan meeting baru")
                body = f"<b>{prefix}</b>\n{escape(meeting.title)}\n{meeting.meeting_date:%d-%m-%Y} · {meeting.start_time:%H:%M}–{meeting.end_time:%H:%M} WIB\n{escape(meeting.location)}"
                keyboard = pending_keyboard(db, participant) if event.kind == "meeting.created" and participant else None
                await client.send_message(account.chat_id, body, keyboard)
            event.processed_at = datetime.utcnow()
            processed += 1
        except Exception:
            event.attempts += 1
        db.commit()
    return processed
