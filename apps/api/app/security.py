import hashlib
import secrets
from datetime import datetime, timedelta

from fastapi import Cookie, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import HermesActorToken, SessionToken, TelegramAccount, User


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def new_token(byte_count: int = 32) -> str:
    return secrets.token_urlsafe(byte_count)


def create_session(db: Session, user: User) -> str:
    raw = new_token()
    db.add(
        SessionToken(
            token_hash=token_hash(raw),
            user_id=user.id,
            expires_at=datetime.utcnow() + timedelta(hours=settings.session_hours),
        )
    )
    db.commit()
    return raw


def optional_current_user(
    db: Session = Depends(get_db),
    cookie: str | None = Cookie(default=None, alias=settings.session_cookie_name),
    authorization: str | None = Header(default=None),
) -> User | None:
    now = datetime.utcnow()
    if cookie:
        session = db.scalar(
            select(SessionToken).where(
                SessionToken.token_hash == token_hash(cookie),
                SessionToken.revoked_at.is_(None),
                SessionToken.expires_at > now,
            )
        )
        if session and session.user.active:
            return session.user

    bearer = None
    if authorization and authorization.lower().startswith("bearer "):
        bearer = authorization[7:].strip()
    if not bearer:
        return None

    # Bearer session dipertahankan untuk client API lama. Token aktor Hermes
    # memakai namespace tabel dan masa hidup terpisah, tetapi tetap dipetakan ke
    # User kanonis yang sama agar seluruh aturan domain/RBAC tetap berlaku.
    session = db.scalar(
        select(SessionToken).where(
            SessionToken.token_hash == token_hash(bearer),
            SessionToken.revoked_at.is_(None),
            SessionToken.expires_at > now,
        )
    )
    if session and session.user.active:
        return session.user
    actor_token = db.scalar(
        select(HermesActorToken).where(
            HermesActorToken.token_hash == token_hash(bearer),
            HermesActorToken.revoked_at.is_(None),
            HermesActorToken.expires_at > now,
        )
    )
    telegram_account = db.get(TelegramAccount, actor_token.telegram_account_id) if actor_token else None
    actor = db.get(User, actor_token.user_id) if actor_token else None
    return (
        actor
        if actor
        and actor.active
        and actor.role == "lecturer"
        and telegram_account
        and telegram_account.revoked_at is None
        and telegram_account.user_id == actor.id
        else None
    )


def current_user(user: User | None = Depends(optional_current_user)) -> User:
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesi diperlukan atau sudah berakhir.")
    return user


def require_admin(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Akses hanya untuk admin.")
    return user
