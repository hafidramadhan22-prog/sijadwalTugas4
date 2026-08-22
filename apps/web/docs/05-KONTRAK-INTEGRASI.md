# Kontrak API dan Integrasi

Dokumen ini menetapkan rancangan kontrak antara frontend, backend, dan satu bot Telegram. Nama endpoint masih dapat disesuaikan, tetapi kepemilikan data, permission, dan bentuk status harus tetap konsisten.

## Ketentuan umum API

- Semua endpoint production menggunakan HTTPS dan session aman.
- Response dan request utama menggunakan JSON.
- Setiap error memakai envelope yang konsisten.
- Backend tidak mempercayai role, user ID, atau status yang dikirim frontend tanpa validasi session.
- Operasi yang mengubah data mendukung idempotensi jika dapat dipanggil ulang dari Telegram atau retry jaringan.

## Kontrak frontend inti

| Method | Endpoint | Akses | Tujuan |
|---|---|---|---|
| `GET` | `/me` | Login | Mengambil identitas, role, dan permission. |
| `POST` | `/auth/dev-login` | Dev saja | Membuat session akun contoh; wajib dimatikan pada production. |
| `POST` | `/auth/telegram/challenges` | Publik | Membuat challenge, OTP, browser token, dan deep link Telegram. |
| `POST` | `/auth/telegram/challenges/status` | Browser pembuat | Membaca status challenge memakai browser token. |
| `POST` | `/auth/telegram/challenges/complete` | Challenge verified | Menukar challenge satu kali menjadi session cookie dosen. |
| `POST` | `/auth/logout` | Login | Mencabut session aktif. |
| `GET` | `/lecturers?query=` | Dosen/Admin | Mencari dosen berdasarkan nama atau kode. |
| `GET` | `/rooms` | Dosen/Admin | Membaca master ruang aktif hasil sinkronisasi. |
| `GET` | `/availability?query=` | Dosen/Admin | Membaca pola dan override availability dosen. |
| `PUT` | `/availability/me/slots` | Dosen | Menyimpan availability milik sendiri. |
| `GET` | `/meetings` | Dosen/Admin | Membaca meeting yang boleh dilihat pengguna. |
| `POST` | `/meetings` | Dosen | Membuat meeting dan daftar peserta. |
| `GET` | `/meetings/{id}` | Dosen terkait/Admin | Membaca detail dan progres respons. |
| `POST` | `/meetings/{id}/responses/me` | Peserta | Menerima atau menolak undangan. |
| `POST` | `/meetings/{id}/cancel` | Pembuat | Membatalkan meeting. |
| `GET` | `/integrations/telegram/status` | Dosen | Membaca status tautan Telegram milik sendiri. |
| `GET` | `/integrations/telegram/link/inspect` | Token publik | Memeriksa token tautan sekali pakai. |
| `POST` | `/integrations/telegram/link/google/authorize` | Token terikat kode | Memulai verifikasi email Google dengan PKCE. |
| `POST` | `/integrations/telegram/link/confirm` | Dosen | Mengonfirmasi token tautan sekali pakai. |
| `POST` | `/integrations/telegram/revoke` | Dosen | Mencabut tautan Telegram. |
| `POST` | `/telegram/webhook` | Telegram | Menerima update dengan secret header. |
| `POST` | `/integrations/hermes/context` | Adapter Hermes | Menukar Telegram ID tertaut menjadi token aktor singkat. |
| `GET` | `/admin/users` | Admin | Membaca akun dan status tautan. |
| `PATCH` | `/admin/users/{id}` | Admin | Mengaktifkan atau menonaktifkan akun. |
| `GET` | `/admin/integrations` | Admin | Membaca ringkasan integrasi tanpa data rahasia. |
| `GET` | `/admin/data-source/google-sheets/status` | Admin | Membaca status dan hasil sinkronisasi terakhir. |
| `POST` | `/admin/data-source/google-sheets/preview` | Admin | Memvalidasi perubahan tanpa menerapkannya. |
| `POST` | `/admin/data-source/google-sheets/sync` | Admin | Mengimpor master dosen dan ruangan secara idempotent. |

Endpoint kepemilikan seperti `/availability/me` dan `/responses/me` memakai identitas session. Frontend tidak memilih user ID lain untuk operasi tersebut.

## Sinkronisasi master Google Sheet

Workbook sumber hanya dibaca oleh backend. Tab `DATA DOSEN 2526-1` di-upsert ke
`User` berdasarkan kode dosen dan email, sedangkan `RUANGAN 2526-1` di-upsert ke
master `Room`. `SheetSourceBinding` mempertahankan target `User.id` yang sama
sehingga tautan Telegram, credential kalender, session, dan histori meeting
tidak terputus ketika nama atau email sumber diperbarui. Baris terkelola yang
hilang dinonaktifkan, bukan dihapus. Sync ulang dengan isi sama tidak membuat
record baru.
Konfigurasi `SITA_GOOGLE_SHEETS_AUTHORITATIVE_LECTURERS=true` membuat direktori
aktif mengikuti sumber dan menonaktifkan akun dosen unmanaged tanpa menghapus
histori atau tautannya.

## Login tanpa ketergantungan SSO kampus

1. Admin memprovisikan akun dosen dari direktori yang disetujui.
2. Browser membuat challenge dengan OTP, token browser, dan deep link bot.
3. Bot mengikat deep link ke ID numerik Telegram, meminta kode dosen bila akun
   belum tertaut, lalu memverifikasi OTP yang tampil pada browser.
4. Browser melakukan polling status. Setelah `verified`, endpoint `complete`
   membuat session cookie `HttpOnly`, `Secure`, dan `SameSite` yang sesuai.
5. Challenge dan OTP berlaku singkat, disimpan sebagai hash, dibatasi percobaan,
   dan hanya dapat dikonsumsi sekali.
6. Penautan pertama production wajib ditambah aktivasi Admin atau OTP email;
   kode dosen dan OTP pairing browser saja dipakai untuk demo lokal.
7. Google/Microsoft OAuth hanya memberi izin kalender setelah login. OIDC/SAML
   kampus tetap opsional dan harus dipetakan ke `User.id` yang sama.

Mode mock masih menyimpan session di browser. Mode API memakai session backend;
`/auth/dev-login` hanya tersedia untuk development dan wajib dimatikan pada
production. Kode dosen serta email yang diketik tidak pernah menjadi autentikator
tunggal.

## Bentuk pembuatan meeting

```json
{
  "title": "Koordinasi Kurikulum",
  "agenda": "Menyepakati pembagian pekerjaan dan tenggat berikutnya.",
  "date": "2026-08-12",
  "startTime": "09:00",
  "endTime": "10:00",
  "location": "Ruang Rapat Fakultas",
  "participantEmails": [
    "dosen02@telkomuniversity.ac.id",
    "dosen03@telkomuniversity.ac.id"
  ]
}
```

Backend mengambil nama dan email peserta dari direktori. Frontend tidak menjadi sumber kebenaran identitas dosen.

## Kontrak respons undangan

```json
{
  "response": "accepted"
}
```

Nilai `response` hanya `accepted` atau `declined`. Backend menetapkan `responded_at` dan menghitung ulang status meeting. Pada kanal Telegram, idempotensi berasal dari `update_id` serta action token server-side, bukan input bebas dari browser.

## Integrasi satu bot Telegram

Backend Telegram harus:

- menggunakan satu token bot untuk seluruh dosen;
- menerima update melalui webhook HTTPS pada production;
- memvalidasi secret webhook;
- memakai `update_id` atau action token sebagai kunci idempotensi;
- memetakan `telegram_user_id` ke user kampus melalui proses penautan;
- menolak penautan Admin sebagai identitas peserta dosen;
- tidak menaruh meeting ID mentah atau data sensitif dalam callback yang mudah dimanipulasi;
- memanggil use case meeting/availability yang sama dengan website.

Login utama dimulai di website melalui challenge. Bot menerima deep link
`/start login_<token>`, kode dosen, dan OTP; backend kemudian menautkan
`telegram_user_id` ke `User.id`. Browser tidak menerima token bot dan hanya dapat
membaca challenge menggunakan browser token terpisah. Endpoint `complete`
menetapkan session tepat satu kali. `/daftar KODE` lama tetap tersedia untuk
penautan legacy, tetapi bukan alur login otomatis yang direkomendasikan.

## Kontrak actor Hermes

Adapter Hermes mengirim `telegramUserId` ke `/integrations/hermes/context` dengan
header `X-SiTa-Hermes-Token`. Backend hanya menerbitkan token untuk Telegram yang
sudah tertaut ke Dosen aktif. Token aktor disimpan dalam bentuk hash, berumur
pendek, dan dapat dipakai sebagai Bearer token REST atau
`SITA_MCP_ACTOR_TOKEN`. Email dan role dari percakapan tidak pernah dipercaya
sebagai identitas.

Rancangan lengkap terdapat pada [Arsitektur Bot Telegram](./08-ARSITEKTUR-BOT-TELEGRAM.md).

## Event internal yang disarankan

| Event | Pemicu | Konsumen |
|---|---|---|
| `meeting.created` | Meeting berhasil disimpan | Notification worker |
| `meeting.updated` | Waktu, agenda, atau peserta berubah | Notification worker dan audit |
| `invitation.response.recorded` | Peserta merespons | Meeting status handler dan notification worker |
| `meeting.confirmed` | Aturan konfirmasi terpenuhi | Notification worker |
| `meeting.cancelled` | Pembuat membatalkan | Notification worker |
| `telegram.account.linked` | Penautan berhasil | Audit |

Event internal disimpan melalui outbox pada transaksi yang sama dengan perubahan domain agar notifikasi tidak hilang saat Telegram sedang gagal.

## Error envelope

```json
{
  "error": {
    "code": "MEETING_NOT_PARTICIPANT",
    "message": "Anda tidak terdaftar sebagai peserta meeting ini.",
    "detail": {},
    "request_id": "req_01H..."
  }
}
```

Frontend dan bot hanya menampilkan pesan aman. Stack trace, token, dan response provider mentah masuk ke log backend.

## Ekstensi kalender opsional

Google Calendar dan Microsoft Teams Calendar memakai OAuth backend, token terenkripsi, refresh token, free/busy, disconnect, dan sinkronisasi event melalui outbox. Endpoint utamanya:

| Method | Endpoint | Tujuan |
|---|---|---|
| `POST` | `/integrations/calendar/google/authorize` | Membuat authorization URL dengan state dan PKCE. |
| `GET` | `/integrations/calendar/google/callback` | Memvalidasi callback dan menyimpan token terenkripsi. |
| `POST` | `/integrations/calendar/microsoft/authorize` | Membuat authorization URL Microsoft dengan state dan PKCE. |
| `GET` | `/integrations/calendar/microsoft/callback` | Menukar code Microsoft Graph dan menyimpan token terenkripsi. |
| `GET` | `/integrations/calendar/status` | Membaca status koneksi dosen. |
| `GET` | `/integrations/calendar/free-busy` | Membaca interval sibuk tanpa isi agenda. |
| `DELETE` | `/integrations/calendar` | Revoke provider dan menghapus credential lokal. |

Provider aktif pada setiap dosen menentukan adapter free/busy dan tujuan sinkronisasi. Kalender tetap bukan blocker untuk meeting, availability manual, Telegram, atau MCP.
