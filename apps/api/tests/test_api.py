import os
import asyncio
from datetime import datetime
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from cryptography.fernet import Fernet

os.environ["SITA_DATABASE_URL"] = "sqlite://"
os.environ["SITA_ALLOW_DEMO_LOGIN"] = "true"
os.environ["SITA_TELEGRAM_BOT_TOKEN"] = ""
os.environ["SITA_GOOGLE_SHEETS_SYNC_ENABLED"] = "false"
os.environ["SITA_GOOGLE_SHEETS_SPREADSHEET_ID"] = "1df8ofQsP58FPceckoZQ0AAKWt58ntVX3ckdVBOFf3mc"

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.main import app
from app.seed import seed_database
from app.telegram import confirm_link, create_link_token, lecturer_by_code, link_preview
from app.telegram import TelegramAPIError, TelegramClient, handle_update
from app.telegram_google import complete_telegram_google_link, create_telegram_google_authorization
from app.config import settings
from app.hermes import actor_from_token
from app.google_calendar import (
    GOOGLE_SCOPES,
    consume_oauth_state,
    create_google_authorization,
    decrypt_secret,
    encrypt_secret,
    google_event_json,
)
from app.microsoft_calendar import (
    MICROSOFT_SCOPES,
    consume_microsoft_oauth_state,
    create_microsoft_authorization,
    decrypt_microsoft_secret,
    encrypt_microsoft_secret,
)
from app.models import CalendarConnection, OutboxEvent, Room, TelegramAccount, User
from app.sheet_sync import LECTURER_TAB, ROOM_TAB, PublicGoogleSheetReader, SheetSnapshot, apply_snapshot


SHEET_LECTURERS = {
    "AAA": {
        "id": "sheet-lecturer-aaa",
        "name": "Dr. Andi Pratama",
        "email": "iqbal123.2004@gmail.com",
    },
    "BBB": {
        "id": "sheet-lecturer-bbb",
        "name": "Budi Santoso, M.T.",
        "email": "muhfajri0204@gmail.com",
    },
}


class FakeTelegram:
    def __init__(self):
        self.messages = []
        self.callback_answers = []

    async def send_message(self, chat_id, text, reply_markup=None):
        self.messages.append((str(chat_id), text, reply_markup))

    async def answer_callback(self, callback_id, text):
        self.callback_answers.append((callback_id, text))


def test_telegram_api_error_does_not_leak_bot_token(monkeypatch) -> None:
    class FailingClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, json):
            return httpx.Response(
                409,
                json={"ok": False, "description": "Conflict: another getUpdates request"},
                request=httpx.Request("POST", url),
            )

    monkeypatch.setattr("app.telegram.httpx.AsyncClient", lambda **_kwargs: FailingClient())
    secret = "123456789:DO_NOT_EXPOSE_THIS_TELEGRAM_TOKEN"
    with pytest.raises(TelegramAPIError) as caught:
        asyncio.run(TelegramClient(secret).call("getUpdates", {"timeout": 1}))
    assert caught.value.status_code == 409
    assert secret not in str(caught.value)


def add_sheet_lecturers(db) -> None:
    for code, data in SHEET_LECTURERS.items():
        db.add(
            User(
                id=data["id"],
                name=data["name"],
                email=data["email"],
                role="lecturer",
                lecturer_code=code,
                faculty="Fakultas Informatika",
                study_program="S1 Informatika",
                active=True,
            )
        )
        db.add(CalendarConnection(user_id=data["id"], status="not_connected"))
    db.commit()


def sheet_snapshot(*, include_bbb: bool = True, aaa_name: str = "Dr. Andi Pratama") -> SheetSnapshot:
    lecturer_rows = [
        [
            "KODE",
            "NAMA PEGAWAI FULL GELAR",
            "PROGRAM STUDI",
            "Pendidikan Terakhir",
            "Kelompok Keahlian Baru",
            "JFA",
            "Email",
            "Status",
        ],
        ["AAA", aaa_name, "PRODI S1 INFORMATIKA", "S3", "CITI", "Lektor", "iqbal123.2004@gmail.com", "Aktif"],
    ]
    if include_bbb:
        lecturer_rows.append(
            ["BBB", "Budi Santoso, M.T.", "PRODI S1 INFORMATIKA", "S2", "CITI", "Asisten Ahli", "muhfajri0204@gmail.com", "Aktif"]
        )
    return SheetSnapshot(
        spreadsheet_id="1df8ofQsP58FPceckoZQ0AAKWt58ntVX3ckdVBOFf3mc",
        fetched_at=datetime(2026, 8, 21, 12, 0, 0),
        tabs={
            LECTURER_TAB: lecturer_rows,
            ROOM_TAB: [["TULT 0501"], ["TULT 0502"]],
        },
    )


def reset_database() -> None:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed_database(db)


def login(client: TestClient, email: str) -> None:
    response = client.post("/auth/dev-login", json={"email": email})
    assert response.status_code == 200, response.text


def test_login_directory_and_availability() -> None:
    reset_database()
    with TestClient(app) as client:
        assert client.get("/me").status_code == 401
        login(client, "dosen.demo@telkomuniversity.ac.id")
        assert client.get("/me").json()["role"] == "lecturer"
        assert len(client.get("/lecturers").json()) == 20
        assert len(client.get("/availability").json()) == 20
        toggled = client.put(
            "/availability/me/slots",
            json={"date": "2026-08-20", "startTime": "09:00", "endTime": "10:00"},
        )
        assert toggled.status_code == 200


def test_meeting_rbac_and_participant_response() -> None:
    reset_database()
    payload = {
        "title": "Rapat Integrasi",
        "agenda": "Menguji website, Telegram, dan MCP.",
        "date": "2026-08-20",
        "startTime": "09:00",
        "endTime": "10:00",
        "location": "Ruang A",
        "participantEmails": ["dosen02@telkomuniversity.ac.id"],
    }
    with TestClient(app) as lecturer:
        login(lecturer, "dosen.demo@telkomuniversity.ac.id")
        created = lecturer.post("/meetings", json=payload)
        assert created.status_code == 201, created.text
        meeting_id = created.json()["id"]
    with TestClient(app) as invited:
        login(invited, "dosen02@telkomuniversity.ac.id")
        response = invited.post(f"/meetings/{meeting_id}/responses/me", json={"response": "accepted"})
        assert response.status_code == 200
        assert response.json()["status"] == "confirmed"
    with TestClient(app) as admin:
        login(admin, "admin.demo@telkomuniversity.ac.id")
        assert admin.post("/meetings", json=payload).status_code == 403
        assert len(admin.get("/meetings").json()) == 1
        assert len(admin.get("/admin/users").json()) == 21
        assert admin.patch("/admin/users/demo-admin", json={"active": False}).status_code == 409


def test_telegram_link_token_is_one_time_and_conflict_safe() -> None:
    reset_database()
    with SessionLocal() as db:
        raw = create_link_token(db, "998877", "998877", "dosen_uji")
        assert link_preview(db, raw)["tokenStatus"] == "valid"
        account = confirm_link(db, raw, "demo-lecturer")
        assert account.username == "dosen_uji"
        assert link_preview(db, raw)["tokenStatus"] == "used"


def test_telegram_code_intent_cannot_be_confirmed_as_another_lecturer() -> None:
    reset_database()
    with SessionLocal() as db:
        intended = db.get(User, "demo-lecturer")
        raw = create_link_token(db, "112233", "112233", "dosen_kode", intended)
        preview = link_preview(db, raw)
        assert preview["linkedLecturerCode"] == "DMD"
        assert preview["requiresGoogleVerification"] is True
        try:
            confirm_link(db, raw, "lecturer-02")
        except Exception as exception:
            assert getattr(exception, "status_code", None) == 409
        else:
            raise AssertionError("Intent kode dosen tidak boleh dipindahkan ke akun lain.")


def test_lecturer_code_is_case_insensitive_and_limited_to_three_characters() -> None:
    reset_database()
    with SessionLocal() as db:
        assert lecturer_by_code(db, "dmd").id == "demo-lecturer"
        assert lecturer_by_code(db, "DMD4") is None
        assert lecturer_by_code(db, "D-M") is None


def test_telegram_start_creates_web_link_without_real_network() -> None:
    reset_database()

    fake = FakeTelegram()
    update = {
        "update_id": 123,
        "message": {
            "text": "/daftar DMD",
            "from": {"id": 998877, "username": "dosen_uji"},
            "chat": {"id": 998877, "type": "private"},
        },
    }
    with SessionLocal() as db:
        asyncio.run(handle_update(db, update, fake))
    assert len(fake.messages) == 1
    assert "/link/telegram?token=" in fake.messages[0][1]
    assert "DMD" in fake.messages[0][1]


def test_telegram_accepts_lecturer_code_without_command() -> None:
    reset_database()

    fake = FakeTelegram()
    update = {
        "update_id": 124,
        "message": {
            "text": "DMD",
            "from": {"id": 998878, "username": "dosen_uji_raw"},
            "chat": {"id": 998878, "type": "private"},
        },
    }
    with SessionLocal() as db:
        asyncio.run(handle_update(db, update, fake))
    assert len(fake.messages) == 1
    assert "/link/telegram?token=" in fake.messages[0][1]
    assert "DMD" in fake.messages[0][1]


def test_telegram_challenge_otp_creates_web_session_automatically(monkeypatch) -> None:
    """Browser dan bot berbagi challenge; OTP terverifikasi menjadi cookie sesi."""
    reset_database()
    monkeypatch.setattr(settings, "telegram_bot_token", "test-token")
    monkeypatch.setattr(settings, "telegram_bot_username", "sita_chatbot")

    with TestClient(app) as client:
        with SessionLocal() as db:
            add_sheet_lecturers(db)

        created = client.post("/auth/telegram/challenges")
        assert created.status_code == 201, created.text
        challenge = created.json()
        start_value = parse_qs(urlparse(challenge["telegramUrl"]).query)["start"][0]
        assert start_value.startswith("login_")

        fake = FakeTelegram()
        with SessionLocal() as db:
            asyncio.run(
                handle_update(
                    db,
                    {
                        "update_id": 8101,
                        "message": {
                            "text": f"/start {start_value}",
                            "from": {"id": 920001, "username": "andi_login"},
                            "chat": {"id": 920001, "type": "private"},
                        },
                    },
                    fake,
                )
            )
            asyncio.run(
                handle_update(
                    db,
                    {
                        "update_id": 8102,
                        "message": {
                            "text": "AAA",
                            "from": {"id": 920001, "username": "andi_login"},
                            "chat": {"id": 920001, "type": "private"},
                        },
                    },
                    fake,
                )
            )
            asyncio.run(
                handle_update(
                    db,
                    {
                        "update_id": 8103,
                        "message": {
                            "text": challenge["otp"],
                            "from": {"id": 920001, "username": "andi_login"},
                            "chat": {"id": 920001, "type": "private"},
                        },
                    },
                    fake,
                )
            )

        access = {
            "challengeId": challenge["challengeId"],
            "browserToken": challenge["browserToken"],
        }
        status = client.post("/auth/telegram/challenges/status", json=access)
        assert status.status_code == 200
        assert status.json()["status"] == "verified"
        assert status.json()["lecturerCode"] == "AAA"

        completed = client.post("/auth/telegram/challenges/complete", json=access)
        assert completed.status_code == 200, completed.text
        assert completed.json()["lecturerCode"] == "AAA"
        assert client.get("/me").json()["lecturerCode"] == "AAA"
        assert client.post("/auth/telegram/challenges/complete", json=access).status_code == 409
        assert any("Website SiTa akan masuk otomatis" in message for _, message, _ in fake.messages)


def test_sheet_code_started_in_telegram_is_inspectable_by_web() -> None:
    """SYNC-AUTH-01: /daftar AAA di bot harus menunjuk kandidat yang sama di web."""
    reset_database()
    fake = FakeTelegram()
    with SessionLocal() as db:
        apply_snapshot(db, sheet_snapshot(), apply=True)
        db.commit()
        asyncio.run(
            handle_update(
                db,
                {
                    "update_id": 8001,
                    "message": {
                        "text": "/daftar AAA",
                        "from": {"id": 910001, "username": "andi_telegram"},
                        "chat": {"id": 910001, "type": "private"},
                    },
                },
                fake,
            )
        )
    raw_token = fake.messages[0][1].split("token=", 1)[1].splitlines()[0]
    with TestClient(app) as client:
        preview = client.get(
            "/integrations/telegram/link/inspect",
            params={"token": raw_token},
        )
        assert preview.status_code == 200
        assert preview.json()["linkedLecturerCode"] == "AAA"
        assert preview.json()["linkedLecturerName"] == "Dr. Andi Pratama"
        assert preview.json()["requiresGoogleVerification"] is True


def test_google_sheet_sync_is_idempotent_and_preserves_linked_identity() -> None:
    """SYNC-DIR-01/02: upsert kode stabil, ruang tersedia, baris hilang dinonaktifkan."""
    reset_database()
    with SessionLocal() as db:
        first = apply_snapshot(db, sheet_snapshot(), apply=True)
        db.commit()
        aaa = db.scalar(select(User).where(User.lecturer_code == "AAA"))
        bbb = db.scalar(select(User).where(User.lecturer_code == "BBB"))
        original_aaa_id = aaa.id
        db.add(
            TelegramAccount(
                user_id=aaa.id,
                telegram_user_id="910010",
                chat_id="910010",
                username="andi_telegram",
            )
        )
        db.commit()

        second = apply_snapshot(
            db,
            sheet_snapshot(include_bbb=False, aaa_name="Dr. Andi Pratama, S.T., M.T."),
            apply=True,
        )
        db.commit()

        refreshed_aaa = db.scalar(select(User).where(User.lecturer_code == "AAA"))
        refreshed_bbb = db.get(User, bbb.id)
        assert first["counts"]["lecturers"]["created"] == 2
        assert second["counts"]["lecturers"]["updated"] == 1
        assert second["counts"]["lecturers"]["deactivated"] == 1
        assert refreshed_aaa.id == original_aaa_id
        assert refreshed_aaa.name == "Dr. Andi Pratama, S.T., M.T."
        assert refreshed_bbb.active is False
        assert db.scalar(select(TelegramAccount).where(TelegramAccount.user_id == original_aaa_id))
        assert [room.code for room in db.scalars(select(Room).order_by(Room.code)).all()] == [
            "TULT 0501",
            "TULT 0502",
        ]


def test_admin_sync_endpoint_materializes_sheet_for_web(monkeypatch) -> None:
    """SYNC-DIR/ROOM: hanya admin dapat apply dan hasil langsung tersedia via API web."""
    reset_database()

    async def fake_fetch(_self):
        return sheet_snapshot()

    monkeypatch.setattr(PublicGoogleSheetReader, "fetch", fake_fetch)
    with TestClient(app) as client:
        login(client, "dosen.demo@telkomuniversity.ac.id")
        assert client.post("/admin/data-source/google-sheets/sync").status_code == 403
        client.post("/auth/logout")
        login(client, "admin.demo@telkomuniversity.ac.id")
        response = client.post("/admin/data-source/google-sheets/sync")
        assert response.status_code == 200, response.text
        assert response.json()["counts"]["lecturers"]["sourceRows"] == 2
        users = client.get("/admin/users").json()
        assert {item["lecturerCode"] for item in users} >= {"AAA", "BBB"}
        assert [item["code"] for item in client.get("/rooms").json()] == [
            "TULT 0501",
            "TULT 0502",
        ]
        status = client.get("/admin/data-source/google-sheets/status").json()
        assert status["status"] == "ready"
        assert status["counts"]["lecturers"]["sourceRows"] == 2


def test_sheet_identity_and_calendar_status_match_between_bot_and_web() -> None:
    """SYNC-ID-01/CAL-01: satu user_id harus menghasilkan status identik di dua kanal."""
    reset_database()
    fake = FakeTelegram()
    # Buka lifespan aplikasi lebih dulu. Seeder startup sengaja menandai koneksi
    # tanpa credential sebagai terputus; status fixture baru dipasang sesudahnya.
    with TestClient(app) as client:
        with SessionLocal() as db:
            add_sheet_lecturers(db)
            db.add(
                TelegramAccount(
                    user_id=SHEET_LECTURERS["AAA"]["id"],
                    telegram_user_id="910002",
                    chat_id="910002",
                    username="andi_telegram",
                )
            )
            connection = db.scalar(
                select(CalendarConnection).where(
                    CalendarConnection.user_id == SHEET_LECTURERS["AAA"]["id"]
                )
            )
            connection.provider = "google"
            connection.status = "connected"
            db.commit()
            asyncio.run(
                handle_update(
                    db,
                    {
                        "update_id": 8002,
                        "message": {
                            "text": "/status",
                            "from": {"id": 910002, "username": "andi_telegram"},
                            "chat": {"id": 910002, "type": "private"},
                        },
                    },
                    fake,
                )
            )
        bot_status = fake.messages[0][1]
        assert "AAA" in bot_status
        assert SHEET_LECTURERS["AAA"]["email"] in bot_status
        assert "Google Calendar" in bot_status
        login(client, SHEET_LECTURERS["AAA"]["email"])
        assert client.get("/me").json()["lecturerCode"] == "AAA"
        directory = client.get("/lecturers", params={"query": "AAA"}).json()
        assert len(directory) == 1
        assert directory[0]["email"] == SHEET_LECTURERS["AAA"]["email"]
        calendar = client.get("/integrations/calendar/status").json()
        sheet_status = next(
            item for item in calendar if item["lecturerId"] == SHEET_LECTURERS["AAA"]["id"]
        )
        assert sheet_status["provider"] == "google"
        assert sheet_status["status"] == "connected"


def test_web_meeting_reaches_bot_and_bot_response_reaches_web_once() -> None:
    """SYNC-MTG-01..04: uji dua arah dan idempotensi callback Telegram."""
    reset_database()
    fake = FakeTelegram()
    with SessionLocal() as db:
        add_sheet_lecturers(db)
        db.add(
            TelegramAccount(
                user_id=SHEET_LECTURERS["BBB"]["id"],
                telegram_user_id="910003",
                chat_id="910003",
                username="budi_telegram",
            )
        )
        db.commit()

    with TestClient(app) as client:
        login(client, SHEET_LECTURERS["AAA"]["email"])
        created = client.post(
            "/meetings",
            json={
                "title": "Deteksi Anomali Jaringan",
                "agenda": "Koordinasi data penguji dan kesiapan sidang Ahmad Fauzi.",
                "date": "2026-08-24",
                "startTime": "09:00",
                "endTime": "10:00",
                "location": "TULT 0501",
                "participantEmails": [SHEET_LECTURERS["BBB"]["email"]],
            },
        )
        assert created.status_code == 201, created.text
        meeting_id = created.json()["id"]

        with SessionLocal() as db:
            asyncio.run(
                handle_update(
                    db,
                    {
                        "update_id": 8003,
                        "message": {
                            "text": "/undangan",
                            "from": {"id": 910003, "username": "budi_telegram"},
                            "chat": {"id": 910003, "type": "private"},
                        },
                    },
                    fake,
                )
            )
        _, invitation_text, keyboard = fake.messages[-1]
        assert "Deteksi Anomali Jaringan" in invitation_text
        assert "TULT 0501" in invitation_text
        assert "Status: pending" in invitation_text
        accepted_callback = keyboard["inline_keyboard"][0][0]["callback_data"]

        callback_update = {
            "update_id": 8004,
            "callback_query": {
                "id": "callback-accepted",
                "data": accepted_callback,
                "from": {"id": 910003, "username": "budi_telegram"},
            },
        }
        with SessionLocal() as db:
            asyncio.run(handle_update(db, callback_update, fake))
            asyncio.run(handle_update(db, callback_update, fake))
            response_events = list(
                db.scalars(
                    select(OutboxEvent).where(
                        OutboxEvent.kind == "meeting.response_changed",
                        OutboxEvent.aggregate_id == meeting_id,
                    )
                ).all()
            )
            assert len(response_events) == 1

        detail = client.get(f"/meetings/{meeting_id}")
        assert detail.status_code == 200
        assert detail.json()["status"] == "confirmed"
        assert detail.json()["participants"][0]["response"] == "accepted"
        assert fake.callback_answers == [("callback-accepted", "Respons tersimpan di SiTa.")]


def test_mcp_registers_sita_tools() -> None:
    from app.mcp_server import mcp

    names = {tool.name for tool in asyncio.run(mcp.list_tools())}
    assert names == {
        "cari_dosen",
        "lihat_availability",
        "lihat_meeting_saya",
        "buat_meeting",
        "respons_undangan",
        "lihat_status_saya",
    }


def test_telegram_google_authorization_uses_code_target_and_login_hint() -> None:
    reset_database()
    previous = (
        settings.google_client_id,
        settings.google_client_secret,
        settings.fernet_key,
        settings.google_redirect_uri,
    )
    settings.google_client_id = "google-client-test"
    settings.google_client_secret = "google-secret-test"
    settings.fernet_key = Fernet.generate_key().decode("ascii")
    settings.google_redirect_uri = "http://localhost:8000/integrations/calendar/google/callback"
    try:
        with SessionLocal() as db:
            user = db.get(User, "demo-lecturer")
            raw = create_link_token(db, "445566", "445566", "dosen_google", user)
            url = create_telegram_google_authorization(db, raw)
            query = parse_qs(urlparse(url).query)
            assert query["login_hint"] == ["dosen.demo@telkomuniversity.ac.id"]
            assert query["code_challenge_method"] == ["S256"]
            assert set(query["scope"][0].split(" ")) == set(GOOGLE_SCOPES)
    finally:
        (
            settings.google_client_id,
            settings.google_client_secret,
            settings.fernet_key,
            settings.google_redirect_uri,
        ) = previous


def test_telegram_google_callback_links_one_canonical_identity(monkeypatch) -> None:
    reset_database()
    previous = (
        settings.google_client_id,
        settings.google_client_secret,
        settings.fernet_key,
        settings.google_redirect_uri,
    )
    settings.google_client_id = "google-client-test"
    settings.google_client_secret = "google-secret-test"
    settings.fernet_key = Fernet.generate_key().decode("ascii")
    settings.google_redirect_uri = "http://localhost:8000/integrations/calendar/google/callback"

    async def fake_exchange(_code, _verifier):
        return {
            "access_token": "access-test",
            "refresh_token": "refresh-test",
            "expires_in": 3600,
            "scope": " ".join(GOOGLE_SCOPES),
        }, "dosen.demo@telkomuniversity.ac.id"

    monkeypatch.setattr("app.telegram_google.exchange_google_tokens", fake_exchange)
    try:
        with SessionLocal() as db:
            user = db.get(User, "demo-lecturer")
            raw = create_link_token(db, "556677", "556677", "dosen_satu", user)
            authorization_url = create_telegram_google_authorization(db, raw)
            state = parse_qs(urlparse(authorization_url).query)["state"][0]
            linked_user, account = asyncio.run(complete_telegram_google_link(db, state, "oauth-code"))
            connection = db.scalar(
                select(CalendarConnection).where(CalendarConnection.user_id == linked_user.id)
            )
            assert linked_user.id == "demo-lecturer"
            assert account.telegram_user_id == "556677"
            assert connection.provider == "google"
            assert connection.status == "connected"
            assert link_preview(db, raw)["tokenStatus"] == "used"
    finally:
        (
            settings.google_client_id,
            settings.google_client_secret,
            settings.fernet_key,
            settings.google_redirect_uri,
        ) = previous


def test_hermes_context_maps_telegram_to_same_user_and_bearer_api() -> None:
    reset_database()
    previous = settings.hermes_service_token
    settings.hermes_service_token = "hermes-service-test"
    try:
        with SessionLocal() as db:
            db.add(
                TelegramAccount(
                    user_id="demo-lecturer",
                    telegram_user_id="778899",
                    chat_id="778899",
                    username="dosen_hermes",
                )
            )
            db.commit()
        with TestClient(app) as client:
            assert client.post(
                "/integrations/hermes/context",
                json={"telegramUserId": "778899"},
                headers={"X-SiTa-Hermes-Token": "salah"},
            ).status_code == 401
            response = client.post(
                "/integrations/hermes/context",
                json={"telegramUserId": "778899"},
                headers={"X-SiTa-Hermes-Token": "hermes-service-test"},
            )
            assert response.status_code == 200, response.text
            actor_token = response.json()["actorToken"]
            assert response.json()["user"]["id"] == "demo-lecturer"
            me = client.get("/me", headers={"Authorization": f"Bearer {actor_token}"})
            assert me.status_code == 200
            assert me.json()["lecturerCode"] == "DMD"
            with SessionLocal() as db:
                assert actor_from_token(db, actor_token).id == "demo-lecturer"
            revoked = client.post(
                "/integrations/telegram/revoke",
                headers={"Authorization": f"Bearer {actor_token}"},
            )
            assert revoked.status_code == 200
            assert client.get(
                "/me",
                headers={"Authorization": f"Bearer {actor_token}"},
            ).status_code == 401
    finally:
        settings.hermes_service_token = previous


def test_google_oauth_uses_state_pkce_minimum_scopes_and_encryption() -> None:
    reset_database()
    previous = (
        settings.google_client_id,
        settings.google_client_secret,
        settings.fernet_key,
        settings.google_redirect_uri,
    )
    settings.google_client_id = "google-client-test"
    settings.google_client_secret = "google-secret-test"
    settings.fernet_key = Fernet.generate_key().decode("ascii")
    settings.google_redirect_uri = "http://localhost:8000/integrations/calendar/google/callback"
    try:
        with SessionLocal() as db:
            user = db.get(User, "demo-lecturer")
            url = create_google_authorization(db, user)
            query = parse_qs(urlparse(url).query)
            assert query["client_id"] == ["google-client-test"]
            assert query["code_challenge_method"] == ["S256"]
            assert query["access_type"] == ["offline"]
            assert set(query["scope"][0].split(" ")) == set(GOOGLE_SCOPES)
            consume_oauth_state(db, user, query["state"][0])
        encrypted = encrypt_secret("token-rahasia")
        assert "token-rahasia" not in encrypted
        assert decrypt_secret(encrypted) == "token-rahasia"
    finally:
        (
            settings.google_client_id,
            settings.google_client_secret,
            settings.fernet_key,
            settings.google_redirect_uri,
        ) = previous


def test_google_event_detail_is_normalized_to_wib_and_ignores_free_events() -> None:
    event = google_event_json(
        {
            "id": "event-1",
            "summary": "Seminar",
            "description": "Pembahasan integrasi kalender.",
            "location": "Ruang Rapat",
            "start": {"dateTime": "2026-08-18T07:30:00Z"},
            "end": {"dateTime": "2026-08-18T08:30:00Z"},
            "status": "confirmed",
            "transparency": "opaque",
            "htmlLink": "https://calendar.google.com/calendar/event?eid=test",
        }
    )
    assert event is not None
    assert event["title"] == "Seminar"
    assert event["description"] == "Pembahasan integrasi kalender."
    assert event["start"] == "2026-08-18T14:30:00+07:00"
    assert event["end"] == "2026-08-18T15:30:00+07:00"
    assert google_event_json(
        {
            "id": "free-event",
            "start": {"dateTime": "2026-08-18T07:30:00Z"},
            "end": {"dateTime": "2026-08-18T08:30:00Z"},
            "transparency": "transparent",
        }
    ) is None


def test_microsoft_oauth_uses_state_pkce_offline_access_and_encryption() -> None:
    reset_database()
    previous = (
        settings.microsoft_client_id,
        settings.microsoft_client_secret,
        settings.microsoft_tenant_id,
        settings.microsoft_redirect_uri,
        settings.fernet_key,
    )
    settings.microsoft_client_id = "microsoft-client-test"
    settings.microsoft_client_secret = "microsoft-secret-test"
    settings.microsoft_tenant_id = "organizations"
    settings.microsoft_redirect_uri = "http://localhost:8000/integrations/calendar/microsoft/callback"
    settings.fernet_key = Fernet.generate_key().decode("ascii")
    try:
        with SessionLocal() as db:
            user = db.get(User, "demo-lecturer")
            url = create_microsoft_authorization(db, user)
            parsed = urlparse(url)
            query = parse_qs(parsed.query)
            assert parsed.netloc == "login.microsoftonline.com"
            assert parsed.path.startswith("/organizations/")
            assert query["client_id"] == ["microsoft-client-test"]
            assert query["code_challenge_method"] == ["S256"]
            assert set(query["scope"][0].split(" ")) == set(MICROSOFT_SCOPES)
            assert "offline_access" in query["scope"][0]
            consume_microsoft_oauth_state(db, user, query["state"][0])
        encrypted = encrypt_microsoft_secret("token-microsoft-rahasia")
        assert "token-microsoft-rahasia" not in encrypted
        assert decrypt_microsoft_secret(encrypted) == "token-microsoft-rahasia"
    finally:
        (
            settings.microsoft_client_id,
            settings.microsoft_client_secret,
            settings.microsoft_tenant_id,
            settings.microsoft_redirect_uri,
            settings.fernet_key,
        ) = previous
