import asyncio
from contextlib import asynccontextmanager, suppress
from datetime import datetime
from zoneinfo import ZoneInfo
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .models import CalendarConnection, HermesActorToken, Room, SessionToken, TelegramAccount, User
from .schemas import (
    AvailabilityToggle,
    DemoLogin,
    HermesContextCreate,
    MeetingCreate,
    MeetingResponse,
    TelegramConfirm,
    TelegramGoogleAuthorize,
    TelegramLoginChallengeAccess,
    UserStatusUpdate,
)
from .security import create_session, current_user, optional_current_user, require_admin, token_hash
from .seed import seed_database
from .serializers import calendar_json, managed_user_json, meeting_json, user_json
from .services import (
    availability_rows,
    cancel_meeting,
    can_read_meeting,
    create_meeting,
    get_meeting,
    lecturer_query,
    list_meetings,
    respond_meeting,
    telegram_account_for_user,
    toggle_availability,
)
from .telegram import TelegramClient, confirm_link, handle_update, link_preview, process_outbox_once
from .telegram_login import (
    consume_login_challenge,
    create_login_challenge,
    login_status,
)
from .telegram_google import (
    complete_telegram_google_link,
    create_telegram_google_authorization,
    telegram_google_state,
)
from .hermes import issue_hermes_actor_token, require_hermes_service
from .google_calendar import (
    GoogleCalendarError,
    consume_oauth_state,
    create_google_authorization,
    exchange_google_code,
    google_calendar_events,
    google_free_busy,
    process_calendar_outbox_once,
    revoke_google_calendar,
)
from .microsoft_calendar import (
    MicrosoftCalendarError,
    consume_microsoft_oauth_state,
    create_microsoft_authorization,
    exchange_microsoft_code,
    microsoft_free_busy,
    revoke_microsoft_calendar,
)
from .sheet_sync import (
    GoogleSheetSyncError,
    GoogleSheetValidationError,
    execute_google_sheet_sync,
    google_sheet_sync_worker,
    sync_status as google_sheet_sync_status,
)


async def outbox_worker() -> None:
    while True:
        await asyncio.sleep(3)
        with SessionLocal() as db:
            await process_calendar_outbox_once(db)
        if settings.telegram_bot_token:
            with SessionLocal() as db:
                await process_outbox_once(db, TelegramClient())


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed_database(db)
    tasks = [asyncio.create_task(outbox_worker())]
    if settings.google_sheets_sync_enabled and settings.google_sheets_spreadsheet_id:
        tasks.append(asyncio.create_task(google_sheet_sync_worker()))
    yield
    for task in tasks:
        task.cancel()
    for task in tasks:
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_id(request: Request, call_next):
    value = request.headers.get("x-request-id") or str(uuid4())
    response = await call_next(request)
    response.headers["x-request-id"] = value
    return response


@app.exception_handler(HTTPException)
async def http_error(_: Request, exception: HTTPException):
    return JSONResponse(
        status_code=exception.status_code,
        content={"error": {"code": f"HTTP_{exception.status_code}", "message": str(exception.detail), "detail": {}}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exception: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content=jsonable_encoder({"error": {"code": "VALIDATION_ERROR", "message": "Data yang dikirim belum valid.", "detail": {"errors": exception.errors()}}}),
    )


@app.exception_handler(GoogleCalendarError)
async def google_calendar_error(_: Request, exception: GoogleCalendarError):
    return JSONResponse(
        status_code=502,
        content={"error": {"code": "GOOGLE_CALENDAR_ERROR", "message": str(exception), "detail": {}}},
    )


@app.exception_handler(MicrosoftCalendarError)
async def microsoft_calendar_error(_: Request, exception: MicrosoftCalendarError):
    return JSONResponse(
        status_code=502,
        content={"error": {"code": "MICROSOFT_CALENDAR_ERROR", "message": str(exception), "detail": {}}},
    )


@app.exception_handler(GoogleSheetValidationError)
async def google_sheet_validation_error(_: Request, exception: GoogleSheetValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "GOOGLE_SHEET_VALIDATION_ERROR",
                "message": str(exception),
                "detail": {"errors": exception.errors},
            }
        },
    )


@app.exception_handler(GoogleSheetSyncError)
async def google_sheet_sync_error(_: Request, exception: GoogleSheetSyncError):
    return JSONResponse(
        status_code=502,
        content={
            "error": {
                "code": "GOOGLE_SHEET_SYNC_ERROR",
                "message": str(exception),
                "detail": {},
            }
        },
    )


@app.get("/health")
def health(db: Session = Depends(get_db)):
    db.scalar(select(func.count()).select_from(User))
    return {
        "status": "ok",
        "service": "sita-api",
        "telegramConfigured": bool(settings.telegram_bot_token),
        "mcpEnabled": True,
        "googleSheetsConfigured": bool(settings.google_sheets_spreadsheet_id),
    }


@app.post("/auth/dev-login")
def demo_login(value: DemoLogin, response: Response, db: Session = Depends(get_db)):
    if not settings.allow_demo_login:
        raise HTTPException(status_code=404, detail="Login demo dinonaktifkan.")
    user = db.scalar(select(User).where(func.lower(User.email) == value.email.strip().lower(), User.active.is_(True)))
    if not user:
        raise HTTPException(status_code=401, detail="Email tidak terdaftar.")
    raw = create_session(db, user)
    response.set_cookie(
        settings.session_cookie_name,
        raw,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_hours * 3600,
        path="/",
    )
    return user_json(user)


@app.post("/auth/telegram/challenges", status_code=201)
def telegram_login_challenge_create(db: Session = Depends(get_db)):
    if not settings.telegram_bot_token:
        raise HTTPException(status_code=503, detail="Bot Telegram belum dikonfigurasi.")
    return create_login_challenge(db)


@app.post("/auth/telegram/challenges/status")
def telegram_login_challenge_status(
    value: TelegramLoginChallengeAccess,
    db: Session = Depends(get_db),
):
    return login_status(db, value.challenge_id, value.browser_token)


@app.post("/auth/telegram/challenges/complete")
def telegram_login_challenge_complete(
    value: TelegramLoginChallengeAccess,
    response: Response,
    db: Session = Depends(get_db),
):
    raw, user = consume_login_challenge(db, value.challenge_id, value.browser_token)
    response.set_cookie(
        settings.session_cookie_name,
        raw,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_hours * 3600,
        path="/",
    )
    return user_json(user)


@app.post("/auth/logout", status_code=204)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    # current_user already validates the cookie; revoke every active session for this user.
    for session in db.scalars(select(SessionToken).where(SessionToken.user_id == user.id, SessionToken.revoked_at.is_(None))).all():
        session.revoked_at = datetime.utcnow()
    db.commit()
    response.delete_cookie(settings.session_cookie_name, path="/")


@app.get("/me")
def me(user: User = Depends(current_user)):
    return user_json(user)


@app.get("/lecturers")
def lecturers(query: str = Query(default="", max_length=100), db: Session = Depends(get_db), _: User = Depends(current_user)):
    links = {item.user_id for item in db.scalars(select(TelegramAccount).where(TelegramAccount.revoked_at.is_(None))).all()}
    return [managed_user_json(user, user.id in links) for user in lecturer_query(db, query)]


@app.get("/rooms")
def rooms(db: Session = Depends(get_db), _: User = Depends(current_user)):
    return [
        {"id": room.id, "code": room.code, "name": room.name}
        for room in db.scalars(select(Room).where(Room.active.is_(True)).order_by(Room.code)).all()
    ]


@app.get("/availability")
def availability(query: str = Query(default="", max_length=100), db: Session = Depends(get_db), _: User = Depends(current_user)):
    return availability_rows(db, query)


@app.put("/availability/me/slots")
def availability_toggle(value: AvailabilityToggle, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if user.role != "lecturer":
        raise HTTPException(status_code=403, detail="Hanya dosen yang dapat mengubah availability.")
    return toggle_availability(db, user, value)


@app.get("/meetings")
def meetings(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return list_meetings(db, user)


@app.post("/meetings", status_code=201)
def meeting_create(value: MeetingCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return create_meeting(db, user, value)


@app.get("/meetings/{meeting_id}")
def meeting_detail(meeting_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    meeting = get_meeting(db, meeting_id)
    if not can_read_meeting(user, meeting):
        raise HTTPException(status_code=403, detail="Event tidak tersedia untuk akun Anda.")
    return meeting_json(meeting)


@app.post("/meetings/{meeting_id}/responses/me")
def meeting_respond(meeting_id: str, value: MeetingResponse, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return respond_meeting(db, user, meeting_id, value.response)


@app.post("/meetings/{meeting_id}/cancel")
def meeting_cancel(meeting_id: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return cancel_meeting(db, user, meeting_id)


@app.get("/integrations/telegram/link/inspect")
def telegram_link_inspect(token: str, db: Session = Depends(get_db)):
    return link_preview(db, token)


@app.post("/integrations/telegram/link/confirm")
def telegram_link_confirm(value: TelegramConfirm, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if user.role != "lecturer":
        raise HTTPException(status_code=403, detail="Tautan Telegram hanya untuk akun dosen.")
    account = confirm_link(db, value.token, user.id)
    return {"status": "linked", "telegramUsername": account.username, "linkedAt": account.linked_at.isoformat()}


@app.post("/integrations/telegram/link/google/authorize")
def telegram_google_authorize(value: TelegramGoogleAuthorize, db: Session = Depends(get_db)):
    return {"authorizationUrl": create_telegram_google_authorization(db, value.token)}


@app.get("/integrations/telegram/status")
def telegram_status(db: Session = Depends(get_db), user: User = Depends(current_user)):
    account = telegram_account_for_user(db, user.id)
    if not account:
        return {"status": "not_linked"}
    return {"status": "linked", "telegramUsername": account.username, "linkedAt": account.linked_at.isoformat()}


@app.post("/integrations/telegram/revoke")
def telegram_revoke(db: Session = Depends(get_db), user: User = Depends(current_user)):
    account = telegram_account_for_user(db, user.id)
    if account:
        now = datetime.utcnow()
        account.revoked_at = now
        for actor_token in db.scalars(
            select(HermesActorToken).where(
                HermesActorToken.telegram_account_id == account.id,
                HermesActorToken.revoked_at.is_(None),
            )
        ).all():
            actor_token.revoked_at = now
        db.commit()
    return {"status": "revoked"}


@app.post("/telegram/webhook")
async def telegram_webhook(
    update: dict,
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    if not settings.telegram_bot_token or not settings.telegram_webhook_secret:
        raise HTTPException(status_code=503, detail="Telegram belum dikonfigurasi.")
    if x_telegram_bot_api_secret_token != settings.telegram_webhook_secret:
        raise HTTPException(status_code=401, detail="Webhook secret tidak valid.")
    await handle_update(db, update, TelegramClient())
    return {"ok": True}


@app.get("/integrations/calendar/status")
def calendar_status(db: Session = Depends(get_db), _: User = Depends(current_user)):
    lecturers = lecturer_query(db)
    connections = {item.user_id: item for item in db.scalars(select(CalendarConnection)).all()}
    return [calendar_json(connections.get(user.id), user.id) for user in lecturers]


@app.post("/integrations/calendar/{provider}/authorize")
def calendar_authorize(provider: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if provider not in {"google", "microsoft"}:
        raise HTTPException(status_code=404, detail="Provider kalender tidak dikenal.")
    configured = (
        bool(settings.google_client_id and settings.google_client_secret and settings.fernet_key)
        if provider == "google"
        else bool(settings.microsoft_client_id and settings.microsoft_client_secret and settings.fernet_key)
    )
    if not configured:
        raise HTTPException(status_code=503, detail=f"OAuth {provider.title()} Calendar belum dikonfigurasi di backend.")
    if provider == "google":
        return {"authorizationUrl": create_google_authorization(db, user)}
    return {"authorizationUrl": create_microsoft_authorization(db, user)}


@app.get("/integrations/calendar/google/callback")
async def google_calendar_callback(
    state: str,
    code: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
    user: User | None = Depends(optional_current_user),
):
    telegram_state = telegram_google_state(db, state)
    if telegram_state:
        if error:
            telegram_state.used_at = datetime.utcnow()
            db.commit()
            return RedirectResponse(f"{settings.public_web_url.rstrip('/')}/login?telegram=google-denied", status_code=303)
        if not code:
            raise HTTPException(status_code=400, detail="Authorization code Google tidak tersedia.")
        linked_user, _ = await complete_telegram_google_link(db, state, code)
        raw = create_session(db, linked_user)
        redirect = RedirectResponse(
            f"{settings.public_web_url.rstrip('/')}/lecturer/profile?telegram=linked&calendar=connected",
            status_code=303,
        )
        redirect.set_cookie(
            settings.session_cookie_name,
            raw,
            httponly=True,
            secure=settings.cookie_secure,
            samesite="lax",
            max_age=settings.session_hours * 3600,
            path="/",
        )
        return redirect
    if not user:
        raise HTTPException(status_code=401, detail="Sesi diperlukan untuk menautkan Google Calendar.")
    if error:
        oauth_state = consume_oauth_state(db, user, state)
        oauth_state.used_at = datetime.utcnow()
        db.commit()
        return RedirectResponse(f"{settings.public_web_url.rstrip('/')}/lecturer/profile?calendar=denied", status_code=303)
    if not code:
        raise HTTPException(status_code=400, detail="Authorization code Google tidak tersedia.")
    await exchange_google_code(db, user, state, code)
    return RedirectResponse(f"{settings.public_web_url.rstrip('/')}/lecturer/profile?calendar=connected", status_code=303)


@app.post("/integrations/hermes/context", dependencies=[Depends(require_hermes_service)])
def hermes_context(value: HermesContextCreate, db: Session = Depends(get_db)):
    raw, actor_token, user = issue_hermes_actor_token(db, value.telegram_user_id)
    return {
        "actorToken": raw,
        "expiresAt": actor_token.expires_at.isoformat(),
        "user": user_json(user),
        "mcp": {
            "transport": settings.mcp_transport,
            "actorEnvironment": "SITA_MCP_ACTOR_TOKEN",
        },
    }


@app.get("/integrations/calendar/microsoft/callback")
async def microsoft_calendar_callback(
    state: str,
    code: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    if error:
        oauth_state = consume_microsoft_oauth_state(db, user, state)
        oauth_state.used_at = datetime.utcnow()
        db.commit()
        return RedirectResponse(f"{settings.public_web_url.rstrip('/')}/lecturer/profile?calendar=microsoft-denied", status_code=303)
    if not code:
        raise HTTPException(status_code=400, detail="Authorization code Microsoft tidak tersedia.")
    await exchange_microsoft_code(db, user, state, code)
    return RedirectResponse(f"{settings.public_web_url.rstrip('/')}/lecturer/profile?calendar=microsoft-connected", status_code=303)


@app.get("/integrations/calendar/free-busy")
async def calendar_free_busy(
    time_from: datetime = Query(alias="from"),
    time_to: datetime = Query(alias="to"),
    lecturer_id: str | None = Query(default=None, alias="lecturerId"),
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    target_id = lecturer_id or user.id
    target = db.get(User, target_id)
    if not target or target.role != "lecturer":
        raise HTTPException(status_code=404, detail="Dosen tidak ditemukan.")
    zone = ZoneInfo("Asia/Jakarta")
    if time_from.tzinfo is None:
        time_from = time_from.replace(tzinfo=zone)
    if time_to.tzinfo is None:
        time_to = time_to.replace(tzinfo=zone)
    connection = db.scalar(
        select(CalendarConnection).where(
            CalendarConnection.user_id == target_id,
            CalendarConnection.status == "connected",
        )
    )
    if not connection or not connection.provider:
        raise HTTPException(status_code=409, detail="Kalender dosen belum terhubung.")
    if connection.provider == "google":
        busy = await google_free_busy(db, target_id, time_from, time_to)
    elif connection.provider == "microsoft":
        busy = await microsoft_free_busy(db, target_id, time_from, time_to)
    else:
        raise HTTPException(status_code=409, detail="Provider kalender dosen tidak didukung.")
    return {"lecturerId": target_id, "from": time_from.isoformat(), "to": time_to.isoformat(), "busy": busy}


@app.get("/integrations/calendar/events")
async def calendar_events(
    time_from: datetime = Query(alias="from"),
    time_to: datetime = Query(alias="to"),
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    if user.role != "lecturer":
        raise HTTPException(status_code=403, detail="Detail agenda hanya dapat dibaca oleh pemilik kalender.")
    zone = ZoneInfo("Asia/Jakarta")
    if time_from.tzinfo is None:
        time_from = time_from.replace(tzinfo=zone)
    if time_to.tzinfo is None:
        time_to = time_to.replace(tzinfo=zone)
    connection = db.scalar(
        select(CalendarConnection).where(
            CalendarConnection.user_id == user.id,
            CalendarConnection.status == "connected",
        )
    )
    if not connection or not connection.provider:
        raise HTTPException(status_code=409, detail="Kalender Anda belum terhubung.")
    if connection.provider != "google":
        raise HTTPException(status_code=409, detail="Detail agenda saat ini tersedia untuk Google Calendar.")
    events = await google_calendar_events(db, user.id, time_from, time_to)
    return {
        "lecturerId": user.id,
        "from": time_from.isoformat(),
        "to": time_to.isoformat(),
        "timezone": "Asia/Jakarta",
        "events": events,
    }


@app.delete("/integrations/calendar")
async def calendar_revoke(db: Session = Depends(get_db), user: User = Depends(current_user)):
    connection = db.scalar(select(CalendarConnection).where(CalendarConnection.user_id == user.id))
    if connection and connection.provider == "google":
        await revoke_google_calendar(db, user)
        return Response(status_code=204)
    if connection and connection.provider == "microsoft":
        await revoke_microsoft_calendar(db, user)
        return Response(status_code=204)
    if connection:
        connection.provider = None
        connection.status = "not_connected"
        connection.connected_at = None
        connection.last_synced_at = None
        db.commit()
    return Response(status_code=204)


@app.get("/admin/integrations")
def admin_integrations(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return {
        "telegram": {"configured": bool(settings.telegram_bot_token), "linkedAccounts": db.scalar(select(func.count()).select_from(TelegramAccount).where(TelegramAccount.revoked_at.is_(None))) or 0},
        "calendar": {
            "googleConfigured": bool(settings.google_client_id and settings.google_client_secret and settings.fernet_key),
            "microsoftConfigured": bool(settings.microsoft_client_id and settings.microsoft_client_secret and settings.fernet_key),
        },
        "mcp": {
            "enabled": True,
            "transport": settings.mcp_transport,
            "hermesServiceConfigured": bool(settings.hermes_service_token),
            "actorMode": (
                "telegram-token"
                if settings.hermes_service_token
                else "local-static"
                if settings.mcp_allow_static_actor
                else "disabled"
            ),
        },
        "googleSheets": google_sheet_sync_status(db),
    }


@app.get("/admin/data-source/google-sheets/status")
def admin_google_sheets_status(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return google_sheet_sync_status(db)


@app.post("/admin/data-source/google-sheets/preview")
async def admin_google_sheets_preview(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return await execute_google_sheet_sync(db, apply=False, actor_id=admin.id)


@app.post("/admin/data-source/google-sheets/sync")
async def admin_google_sheets_sync(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return await execute_google_sheet_sync(db, apply=True, actor_id=admin.id)


@app.get("/admin/users")
def admin_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    links = {item.user_id for item in db.scalars(select(TelegramAccount).where(TelegramAccount.revoked_at.is_(None))).all()}
    return [managed_user_json(user, user.id in links) for user in db.scalars(select(User).order_by(User.role, User.name)).all()]


@app.patch("/admin/users/{user_id}")
def admin_user_status(user_id: str, value: UserStatusUpdate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Akun tidak ditemukan.")
    if user.id == admin.id and not value.active:
        raise HTTPException(status_code=409, detail="Admin tidak dapat menonaktifkan akunnya sendiri.")
    user.active = value.active
    db.commit()
    return managed_user_json(user, telegram_account_for_user(db, user.id) is not None)
