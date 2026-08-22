"""Runner Telegram untuk demo lokal tanpa URL HTTPS.

Polling dan webhook tidak boleh aktif bersamaan. Script menghapus webhook sebelum
memulai getUpdates dan tetap memakai handler/domain service yang sama dengan API.
"""

import asyncio

import httpx

from .config import settings
from .database import Base, SessionLocal, engine
from .seed import seed_database
from .telegram import TelegramAPIError, TelegramClient, handle_update


async def main() -> None:
    if not settings.telegram_bot_token:
        raise SystemExit("Isi SITA_TELEGRAM_BOT_TOKEN di C:\\sijadwal\\.env.")

    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed_database(db)

    client = TelegramClient()
    identity = await client.call("getMe", {})
    actual = identity["username"]
    expected = settings.telegram_bot_username.lstrip("@")
    if actual.lower() != expected.lower():
        raise SystemExit(
            f"Token salah: token ini milik @{actual}, tetapi konfigurasi meminta @{expected}."
        )

    await client.call("deleteWebhook", {"drop_pending_updates": False})
    print(f"Polling aktif untuk @{actual}. Tekan Ctrl+C untuk berhenti.")
    offset: int | None = None
    while True:
        payload: dict = {
            "timeout": 25,
            "allowed_updates": ["message", "callback_query"],
        }
        if offset is not None:
            payload["offset"] = offset
        try:
            updates = await client.call("getUpdates", payload)
        except (httpx.TransportError, TelegramAPIError) as error:
            if isinstance(error, TelegramAPIError) and error.status_code == 409:
                print("Polling Telegram konflik: hentikan worker getUpdates lain. Mencoba lagi dalam 5 detik.")
            else:
                print(f"Koneksi Telegram gagal ({type(error).__name__}); mencoba lagi dalam 5 detik.")
            await asyncio.sleep(5)
            continue
        for update in updates:
            try:
                with SessionLocal() as db:
                    await handle_update(db, update, client)
            except (httpx.TransportError, TelegramAPIError) as error:
                print(f"Balasan Telegram gagal dikirim ({type(error).__name__}); mencoba update kembali.")
                await asyncio.sleep(5)
                break
            else:
                offset = int(update["update_id"]) + 1


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Polling Telegram dihentikan.")
