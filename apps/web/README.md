# SiTa Web

SiTa adalah website tracking dan penjadwalan meeting untuk dosen Fakultas Informatika Telkom University. Dosen dapat mengelola availability, mencari waktu bersama, membuat meeting, mengundang dosen lain, dan memantau respons peserta.

Dalam rancangan production, SiTa mempunyai dua wadah yang memakai data serta aturan bisnis yang sama:

- **Website SiTa** untuk pengelolaan lengkap dan monitoring.
- **Satu bot Telegram SiTa** untuk undangan, respons, pengingat, dan tindakan cepat.

Backend dan database menjadi sumber kebenaran untuk website serta bot. Google Calendar dan Microsoft Teams Calendar tersedia sebagai ekstensi opsional melalui OAuth backend.

## Status implementasi

Versi saat ini mempunyai **frontend M1 dan backend yang dapat dijalankan** dengan dua role dan 20 data dosen contoh:

- **Dosen:** mengelola availability sendiri, membaca availability dosen lain, membandingkan beberapa dosen, membuat meeting, memilih peserta, dan merespons undangan.
- **Admin:** memantau meeting, availability, direktori dosen, dan status integrasi sesuai permission.

Mode mock tetap menyimpan data di `localStorage`. Jika `VITE_USE_MOCK_API=false`, login, direktori, availability, meeting, respons, penautan Telegram, monitoring, Google Calendar, dan Microsoft Teams Calendar memakai FastAPI serta database bersama. Pengiriman Telegram nyata aktif setelah token bot dikonfigurasi. OAuth kalender aktif setelah Client ID, Client Secret, redirect URI, consent, dan Fernet key tersedia.

Website tidak mempunyai chatbot. SiTa hanya menyediakan penautan menuju satu bot Telegram eksternal yang nantinya memakai backend dan data meeting yang sama.

Login dosen tidak bergantung pada SSO kampus. Website membuat challenge dan OTP,
bot memverifikasi kode dosen serta OTP, kemudian website mendeteksi status
`verified` dan membuat session otomatis. Penautan pertama pada production tetap
memerlukan aktivasi Admin atau OTP ke email direktori karena kode dosen bukan
rahasia. Google/Microsoft OAuth hanya digunakan untuk izin kalender.

## Dokumentasi arsitektur

Mulai dari [indeks dokumentasi](./docs/README.md), kemudian baca:

1. [Konsep produk](./docs/01-KONSEP-PRODUK.md)
2. [Arsitektur website](./docs/02-ARSITEKTUR-WEB.md)
3. [Struktur project](./docs/03-STRUKTUR-PROJECT.md)
4. [Alur dan status](./docs/04-ALUR-DAN-STATUS.md)
5. [Kontrak integrasi](./docs/05-KONTRAK-INTEGRASI.md)
6. [Roadmap implementasi](./docs/06-ROADMAP.md)
7. [Pemetaan modul dan kepemilikan data](./docs/07-PEMETAAN-MODUL-DAN-DATA.md)
8. [Arsitektur satu bot Telegram](./docs/08-ARSITEKTUR-BOT-TELEGRAM.md)

## Menjalankan aplikasi lengkap

Kebutuhan minimum: Python 3.11, Node.js 20 LTS, dan npm 10. Jalankan API terlebih dahulu:

```powershell
cd C:\sijadwal
Copy-Item .env.example .env
# Isi SITA_TELEGRAM_BOT_TOKEN dan samakan SITA_TELEGRAM_BOT_USERNAME dengan bot pemilik token.

cd C:\sijadwal\apps\api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:SITA_DATABASE_URL="sqlite:///./sita.db"
uvicorn app.main:app --reload
```

Lalu jalankan frontend pada terminal lain:

```powershell
cd C:\sijadwal\apps\web
Copy-Item .env.example .env
npm install
npm run dev
```

Buka terminal ketiga untuk bot lokal:

```powershell
cd C:\sijadwal\apps\api
.\.venv\Scripts\Activate.ps1
python -u -m app.telegram_polling
```

Buka URL Vite, biasanya `http://localhost:5173`, lalu tekan **Masuk otomatis
melalui Telegram**. Masukkan kode dosen dan OTP yang tampil di website pada bot.
Website melakukan polling status dan mengarahkan pengguna ke dashboard setelah
session cookie berhasil dibuat. Akses cepat Dosen/Admin tetap tersedia khusus
mode development.

Jika dependency dan `.env` sudah tersedia:

```powershell
cd C:\sijadwal\apps\web
npm run dev
```

## Alur demo dosen

1. Masuk sebagai Dosen.
2. Buka **Availability**.
3. Gunakan tombol **Pilih tanggal**, lalu atur jam dan durasi slot 30 menit sampai 6 jam.
4. Pilih kode dosen sendiri untuk mengubah slot atau aktifkan chip kode pada mode **Gabungan**. Demo menyediakan 20 dosen agar gradasi heatmap dapat diuji.
5. Buka **Buat Event**, isi agenda, waktu, lokasi, dan cari peserta berdasarkan nama atau kode dosen maksimal tiga karakter.
6. Buat meeting dan pantau respons peserta.
7. Terima atau tolak undangan melalui halaman **Undangan**.
8. Setelah meeting diterima, lihat tracking status dan preview integrasi opsional yang tersedia pada demo.

## Struktur source

```text
src/
|-- app/                   router dan layout aplikasi
|-- features/
|   |-- admin/             monitoring untuk role Admin
|   |-- auth/              session, role, permission, dan guard
|   |-- availability/      availability individu dan gabungan
|   |-- integrations/      satu bot Telegram dan ekstensi kalender opsional
|   |-- meetings/          meeting, peserta, undangan, dan respons
|   |-- profile/           identitas dan koneksi akun dosen
|   `-- public/            login, 403, dan 404
|-- mocks/                 fixture khusus mode demo
|-- shared/                API client, UI generik, config, utilitas, dan tipe bersama
|-- test/                  test role, route, availability, meeting, Telegram, dan kalender
|-- index.css
`-- main.tsx
```

Batas tiap folder dan aturan dependensinya dijelaskan pada [Struktur Project](./docs/03-STRUKTUR-PROJECT.md).

## Environment frontend

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=false
```

Untuk mode frontend tanpa backend, ubah `VITE_USE_MOCK_API=true`. Jangan menyimpan client secret OAuth, token bot, password database, atau key enkripsi pada environment Vite karena nilainya dapat dibaca dari browser.

## Pemeriksaan kualitas

```powershell
npm run lint
npm run test
npm run build
```

## Route aktif

Publik:

- `/login`
- `/link/telegram?token=demo-link-valid`
- `/403`

Dosen:

- `/lecturer/dashboard`
- `/lecturer/events`
- `/lecturer/events/new`
- `/lecturer/events/:id`
- `/lecturer/invitations`
- `/lecturer/availability`
- `/lecturer/profile`

Admin:

- `/admin/dashboard`
- `/admin/events`
- `/admin/events/:id`
- `/admin/availability`
- `/admin/users`
- `/admin/integrations`

Route guard frontend membantu UX, tetapi backend production tetap wajib memvalidasi session, role, ownership, dan permission pada setiap operasi.
