import secrets
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import TelegramAccount, TelegramLoginChallenge, User
from .security import create_session, new_token, token_hash


ACTIVE_STATUSES = ("pending", "awaiting_code", "awaiting_otp", "verified")


def create_login_challenge(db: Session) -> dict:
    challenge_token = new_token(18)
    browser_token = new_token(24)
    otp = f"{secrets.randbelow(1_000_000):06d}"
    row = TelegramLoginChallenge(
        challenge_token_hash=token_hash(challenge_token),
        browser_token_hash=token_hash(browser_token),
        otp_hash=token_hash(otp),
        expires_at=datetime.utcnow() + timedelta(minutes=settings.telegram_login_minutes),
    )
    db.add(row)
    db.commit()
    username = settings.telegram_bot_username.lstrip("@")
    return {
        "challengeId": row.id,
        "browserToken": browser_token,
        "otp": otp,
        "telegramUrl": f"https://t.me/{username}?start=login_{challenge_token}",
        "status": row.status,
        "expiresAt": row.expires_at.isoformat(),
        "pollAfterMs": 2000,
    }


def challenge_from_start_token(db: Session, raw: str) -> TelegramLoginChallenge | None:
    return db.scalar(
        select(TelegramLoginChallenge).where(
            TelegramLoginChallenge.challenge_token_hash == token_hash(raw)
        )
    )


def begin_telegram_login(
    db: Session,
    raw: str,
    telegram_user_id: str,
    chat_id: str,
    username: str | None,
) -> tuple[TelegramLoginChallenge | None, str]:
    row = challenge_from_start_token(db, raw)
    now = datetime.utcnow()
    if not row:
        return None, "Permintaan login tidak ditemukan. Buat permintaan baru dari halaman login SiTa."
    if row.expires_at <= now or row.status == "expired":
        row.status = "expired"
        db.commit()
        return row, "Permintaan login sudah kedaluwarsa. Buat permintaan baru dari website SiTa."
    if row.status == "consumed":
        return row, "Permintaan login ini sudah digunakan."
    if row.telegram_user_id and row.telegram_user_id != telegram_user_id:
        return row, "Permintaan login sudah dibuka oleh akun Telegram lain."

    row.telegram_user_id = telegram_user_id
    row.chat_id = chat_id
    row.telegram_username = username
    account = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.telegram_user_id == telegram_user_id,
            TelegramAccount.revoked_at.is_(None),
        )
    )
    if account and account.user.active and account.user.role == "lecturer":
        row.user_id = account.user_id
        row.status = "awaiting_otp"
        message = (
            f"Akun dikenali sebagai <b>{account.user.lecturer_code}</b>. "
            "Ketik 6 digit OTP yang tampil di halaman login SiTa."
        )
    else:
        row.status = "awaiting_code"
        message = "Ketik kode dosen Anda (maksimal 3 karakter), lalu bot akan meminta OTP dari website."
    db.commit()
    return row, message


def active_challenge_for_telegram(
    db: Session, telegram_user_id: str
) -> TelegramLoginChallenge | None:
    now = datetime.utcnow()
    return db.scalar(
        select(TelegramLoginChallenge)
        .where(
            TelegramLoginChallenge.telegram_user_id == telegram_user_id,
            TelegramLoginChallenge.status.in_(("awaiting_code", "awaiting_otp")),
            TelegramLoginChallenge.expires_at > now,
        )
        .order_by(TelegramLoginChallenge.created_at.desc())
    )


def assign_lecturer_code(
    db: Session, row: TelegramLoginChallenge, user: User
) -> tuple[bool, str]:
    if user.role != "lecturer" or not user.active:
        return False, "Kode dosen tidak aktif atau tidak dapat digunakan."
    by_telegram = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.telegram_user_id == row.telegram_user_id,
            TelegramAccount.revoked_at.is_(None),
        )
    )
    by_user = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.user_id == user.id,
            TelegramAccount.revoked_at.is_(None),
        )
    )
    if by_telegram and by_telegram.user_id != user.id:
        return False, "Akun Telegram ini sudah tertaut ke kode dosen lain. Hubungi Admin SiTa."
    if by_user and by_user.telegram_user_id != row.telegram_user_id:
        return False, "Kode dosen ini sudah tertaut ke akun Telegram lain. Hubungi Admin SiTa."
    row.user_id = user.id
    row.status = "awaiting_otp"
    db.commit()
    return True, f"Kode <b>{user.lecturer_code}</b> ditemukan. Sekarang ketik 6 digit OTP yang tampil di website SiTa."


def verify_login_otp(
    db: Session, row: TelegramLoginChallenge, otp: str
) -> tuple[bool, str]:
    now = datetime.utcnow()
    if row.expires_at <= now:
        row.status = "expired"
        db.commit()
        return False, "OTP sudah kedaluwarsa. Buat permintaan login baru dari website."
    if not row.user_id or not row.telegram_user_id or not row.chat_id:
        return False, "Kode dosen belum dipilih. Kirim kode dosen terlebih dahulu."
    if not secrets.compare_digest(row.otp_hash, token_hash(otp.strip())):
        row.attempts += 1
        remaining = max(0, settings.telegram_login_max_attempts - row.attempts)
        if remaining == 0:
            row.status = "cancelled"
            db.commit()
            return False, "OTP salah terlalu banyak. Buat permintaan login baru dari website."
        db.commit()
        return False, f"OTP tidak cocok. Tersisa {remaining} percobaan."

    user = db.get(User, row.user_id)
    if not user or not user.active or user.role != "lecturer":
        row.status = "cancelled"
        db.commit()
        return False, "Profil dosen sudah tidak aktif. Hubungi Admin SiTa."

    by_telegram = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.telegram_user_id == row.telegram_user_id
        )
    )
    by_user = db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == user.id))
    if by_telegram and by_telegram.user_id != user.id:
        return False, "Akun Telegram sudah menjadi milik profil lain. Hubungi Admin SiTa."
    if by_user and by_user.telegram_user_id != row.telegram_user_id:
        return False, "Profil dosen sudah tertaut ke Telegram lain. Hubungi Admin SiTa."

    account = by_telegram or by_user
    if account:
        account.chat_id = row.chat_id
        account.username = row.telegram_username
        account.revoked_at = None
    else:
        db.add(
            TelegramAccount(
                user_id=user.id,
                telegram_user_id=row.telegram_user_id,
                chat_id=row.chat_id,
                username=row.telegram_username,
            )
        )
    row.status = "verified"
    row.verified_at = now
    db.commit()
    return True, f"Verifikasi berhasil untuk <b>{user.lecturer_code}</b>. Website SiTa akan masuk otomatis."


def browser_challenge(
    db: Session, challenge_id: str, browser_token: str
) -> TelegramLoginChallenge:
    row = db.get(TelegramLoginChallenge, challenge_id)
    if not row or not secrets.compare_digest(
        row.browser_token_hash, token_hash(browser_token)
    ):
        raise HTTPException(status_code=404, detail="Permintaan login tidak ditemukan.")
    if row.expires_at <= datetime.utcnow() and row.status in ACTIVE_STATUSES:
        row.status = "expired"
        db.commit()
    return row


def login_status(db: Session, challenge_id: str, browser_token: str) -> dict:
    row = browser_challenge(db, challenge_id, browser_token)
    user = db.get(User, row.user_id) if row.user_id and row.status == "verified" else None
    return {
        "challengeId": row.id,
        "status": row.status,
        "expiresAt": row.expires_at.isoformat(),
        "lecturerCode": user.lecturer_code if user else None,
        "lecturerName": user.name if user else None,
    }


def consume_login_challenge(
    db: Session, challenge_id: str, browser_token: str
) -> tuple[str, User]:
    row = browser_challenge(db, challenge_id, browser_token)
    if row.status == "consumed":
        raise HTTPException(status_code=409, detail="Permintaan login sudah digunakan.")
    if row.status != "verified" or not row.user_id:
        raise HTTPException(status_code=409, detail="Login Telegram belum diverifikasi.")
    user = db.get(User, row.user_id)
    if not user or not user.active or user.role != "lecturer":
        raise HTTPException(status_code=403, detail="Profil dosen tidak aktif.")
    row.status = "consumed"
    row.consumed_at = datetime.utcnow()
    db.flush()
    return create_session(db, user), user
