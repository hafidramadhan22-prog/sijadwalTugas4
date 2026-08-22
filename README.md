# SiTa

SiTa adalah sistem informasi tracking dan penjadwalan meeting dosen Fakultas
Informatika Telkom University. Dosen dapat membagikan availability, mencari waktu
bersama, membuat meeting, mengundang dosen lain, serta melacak respons. Admin
memantau akun, meeting, availability, dan status integrasi.

Sistem mempunyai dua kanal pengguna dengan satu sumber data:

- website React untuk pengelolaan lengkap;
- satu bot Telegram (lokal saat ini `@sita_chatbot`) untuk notifikasi dan tindakan cepat.

Website tidak mempunyai chatbot. MCP tersedia sebagai adapter bagi Hermes atau
MCP host lain, tetapi tetap memanggil aturan domain backend yang sama.

## Struktur

```text
apps/
|-- web/       React + TypeScript + Vite
|-- api/       FastAPI + SQLAlchemy + Telegram adapter + MCP server
`-- solver/    area eksperimen solver lama; bukan dependensi alur SiTa saat ini
docker-compose.yml
.env.example
```

Dokumentasi utama berada di [apps/web/docs](./apps/web/docs/README.md). Petunjuk
backend, Telegram, dan MCP berada di [apps/api/README.md](./apps/api/README.md).

## Menjalankan dengan Docker

```powershell
Copy-Item .env.example .env
# Ganti password database dan isi secret hanya di .env.
docker compose up --build postgres api mcp
```

- API: `http://localhost:8000`
- OpenAPI: `http://localhost:8000/docs`
- MCP Streamable HTTP lokal: `http://127.0.0.1:8001/mcp`

Frontend dijalankan pada terminal lain:

```powershell
cd apps/web
Copy-Item .env.example .env
npm install
npm run dev
```

## Menjalankan tanpa Docker

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:SITA_DATABASE_URL="sqlite:///./sita.db"
uvicorn app.main:app --reload
```

## Akun pengembangan

- Dosen: `dosen.demo@telkomuniversity.ac.id`
- Dosen tambahan: `dosen02@telkomuniversity.ac.id` sampai
  `dosen20@telkomuniversity.ac.id`
- Admin: `admin.demo@telkomuniversity.ac.id`

Login ini hanya untuk pengembangan dan dikontrol oleh
`SITA_ALLOW_DEMO_LOGIN=true`. Nonaktifkan pada production dan pasang mekanisme
autentikasi yang disetujui kampus.

## Mengaktifkan Telegram

Token bot tidak boleh masuk Git atau environment Vite. Isi
`SITA_TELEGRAM_BOT_TOKEN` dan `SITA_TELEGRAM_WEBHOOK_SECRET` di `.env`, deploy API
ke HTTPS, lalu:

```powershell
cd apps/api
python -m app.telegram_setup https://api-domain-anda.example
```

Script memverifikasi bahwa token memang milik username pada
`SITA_TELEGRAM_BOT_USERNAME` sebelum mendaftarkan webhook. Login dosen dimulai
dari tombol **Masuk otomatis melalui Telegram** di website. Browser membuat
challenge dan OTP, bot memverifikasi kode dosen serta OTP, lalu browser menukar
challenge terverifikasi menjadi session cookie. OAuth Google hanya dipakai untuk
izin kalender setelah login. Detail jembatan Hermes dan token aktor ada di
[README backend](./apps/api/README.md#MCP).

## Pemeriksaan kualitas

```powershell
cd apps/api
$env:SITA_DATABASE_URL="sqlite://"
python -m pytest -q -p no:cacheprovider

cd ..\web
npm run lint
npm run test
npm run build
```

Google Calendar dan Microsoft Teams Calendar mendukung OAuth, token terenkripsi,
free/busy, refresh token, dan sinkronisasi event setelah seluruh peserta menerima.
Microsoft memakai Graph dan meminta pembuatan online meeting Teams untuk event
milik pembuat. Setiap provider tetap membutuhkan OAuth Client milik project Anda.
