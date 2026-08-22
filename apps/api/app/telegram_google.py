import base64
import hashlib
import secrets
from datetime import datetime, timedelta
from urllib.parse import urlencode

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .google_calendar import (
    GOOGLE_AUTH_URL,
    GOOGLE_SCOPES,
    exchange_google_tokens,
    persist_google_connection,
    require_google_configuration,
)
from .models import (
    TelegramGoogleAuthorizationState,
    TelegramLinkIntent,
    TelegramLinkToken,
    User,
)
from .security import new_token, token_hash
from .services import audit
from .telegram import confirm_link_token, link_preview


def create_telegram_google_authorization(db: Session, raw_link_token: str) -> str:
    require_google_configuration()
    preview = link_preview(db, raw_link_token)
    if preview.get("tokenStatus") != "valid":
        raise HTTPException(status_code=409, detail=preview.get("message", "Tautan Telegram tidak valid."))
    link_token = db.scalar(
        select(TelegramLinkToken).where(TelegramLinkToken.token_hash == token_hash(raw_link_token))
    )
    intent = (
        db.scalar(select(TelegramLinkIntent).where(TelegramLinkIntent.link_token_id == link_token.id))
        if link_token
        else None
    )
    user = db.get(User, intent.user_id) if intent else None
    if not link_token or not intent or not user:
        raise HTTPException(status_code=409, detail="Tautan ini belum memiliki kode dosen. Mulai ulang dari /daftar KODE di Telegram.")

    state = new_token(32)
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()
    ).rstrip(b"=").decode("ascii")
    db.add(
        TelegramGoogleAuthorizationState(
            state_hash=token_hash(state),
            link_token_id=link_token.id,
            user_id=user.id,
            code_verifier=verifier,
            expires_at=datetime.utcnow() + timedelta(minutes=10),
        )
    )
    db.commit()
    query = urlencode(
        {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.google_redirect_uri,
            "response_type": "code",
            "scope": " ".join(GOOGLE_SCOPES),
            "access_type": "offline",
            "include_granted_scopes": "true",
            "prompt": "consent select_account",
            "login_hint": user.email,
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
    )
    return f"{GOOGLE_AUTH_URL}?{query}"


def telegram_google_state(db: Session, state: str) -> TelegramGoogleAuthorizationState | None:
    return db.get(TelegramGoogleAuthorizationState, token_hash(state))


def consume_telegram_google_state(db: Session, state: str) -> TelegramGoogleAuthorizationState:
    row = telegram_google_state(db, state)
    if not row or row.used_at is not None or row.expires_at <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="State verifikasi Telegram-Google tidak valid atau kedaluwarsa.")
    return row


async def complete_telegram_google_link(
    db: Session,
    state: str,
    code: str,
):
    oauth_state = consume_telegram_google_state(db, state)
    link_token = db.get(TelegramLinkToken, oauth_state.link_token_id)
    intent = (
        db.scalar(select(TelegramLinkIntent).where(TelegramLinkIntent.link_token_id == link_token.id))
        if link_token
        else None
    )
    user = db.get(User, oauth_state.user_id)
    if (
        not link_token
        or not intent
        or not user
        or intent.user_id != user.id
        or link_token.used_at is not None
        or link_token.expires_at <= datetime.utcnow()
    ):
        raise HTTPException(status_code=409, detail="Tautan Telegram sudah tidak dapat digunakan.")

    tokens, external_email = await exchange_google_tokens(code, oauth_state.code_verifier)
    if not external_email or external_email.strip().lower() != user.email.strip().lower():
        oauth_state.used_at = datetime.utcnow()
        audit(
            db,
            user.id,
            "telegram.google.identity_mismatch",
            "telegram_link_token",
            link_token.id,
            expectedDomain=user.email.rsplit("@", 1)[-1],
        )
        db.commit()
        raise HTTPException(
            status_code=403,
            detail="Email Google tidak cocok dengan email dosen yang terdaftar untuk kode tersebut.",
        )

    persist_google_connection(
        db,
        user,
        tokens,
        external_email,
        audit_action="calendar.google.connected_via_telegram",
        commit=False,
    )
    account = confirm_link_token(db, link_token, user.id, commit=False)
    oauth_state.used_at = datetime.utcnow()
    audit(
        db,
        user.id,
        "telegram.google.linked",
        "telegram_account",
        account.id,
        lecturerCode=intent.lecturer_code,
    )
    db.commit()
    return user, account
