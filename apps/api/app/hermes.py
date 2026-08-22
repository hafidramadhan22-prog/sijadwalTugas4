import hmac
from datetime import datetime, timedelta

from fastapi import Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import HermesActorToken, TelegramAccount, User
from .security import new_token, token_hash
from .services import audit


def require_hermes_service(
    x_sita_hermes_token: str | None = Header(default=None, alias="X-SiTa-Hermes-Token"),
) -> None:
    expected = settings.hermes_service_token
    if not expected:
        raise HTTPException(status_code=503, detail="SITA_HERMES_SERVICE_TOKEN belum dikonfigurasi.")
    if not x_sita_hermes_token or not hmac.compare_digest(x_sita_hermes_token, expected):
        raise HTTPException(status_code=401, detail="Service token Hermes tidak valid.")


def issue_hermes_actor_token(db: Session, telegram_user_id: str) -> tuple[str, HermesActorToken, User]:
    account = db.scalar(
        select(TelegramAccount).where(
            TelegramAccount.telegram_user_id == telegram_user_id,
            TelegramAccount.revoked_at.is_(None),
        )
    )
    if not account or not account.user.active or account.user.role != "lecturer":
        raise HTTPException(status_code=404, detail="Akun Telegram belum tertaut ke dosen aktif SiTa.")

    now = datetime.utcnow()
    for stale in db.scalars(
        select(HermesActorToken).where(
            HermesActorToken.telegram_account_id == account.id,
            HermesActorToken.revoked_at.is_(None),
            HermesActorToken.expires_at > now,
        )
    ).all():
        stale.revoked_at = now

    raw = new_token(32)
    actor_token = HermesActorToken(
        token_hash=token_hash(raw),
        user_id=account.user_id,
        telegram_account_id=account.id,
        expires_at=now + timedelta(minutes=settings.hermes_actor_minutes),
    )
    db.add(actor_token)
    audit(
        db,
        account.user_id,
        "hermes.actor_token.issued",
        "telegram_account",
        account.id,
        expiresAt=actor_token.expires_at.isoformat(),
    )
    db.commit()
    db.refresh(actor_token)
    return raw, actor_token, account.user


def actor_from_token(db: Session, raw: str) -> User:
    row = db.scalar(
        select(HermesActorToken).where(
            HermesActorToken.token_hash == token_hash(raw),
            HermesActorToken.revoked_at.is_(None),
            HermesActorToken.expires_at > datetime.utcnow(),
        )
    )
    account = db.get(TelegramAccount, row.telegram_account_id) if row else None
    user = db.get(User, row.user_id) if row else None
    if (
        not row
        or not account
        or account.revoked_at is not None
        or account.user_id != row.user_id
        or not user
        or not user.active
        or user.role != "lecturer"
    ):
        raise ValueError("Token actor Hermes tidak valid atau kedaluwarsa.")
    return user
