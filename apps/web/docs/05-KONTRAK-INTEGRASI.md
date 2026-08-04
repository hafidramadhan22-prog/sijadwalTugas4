# Kontrak Integrasi

Dokumen ini adalah rancangan kontrak antara frontend, backend, satu bot Telegram, dan provider kalender. Nama endpoint dapat berubah sebelum implementasi, tetapi tanggung jawab dan batas keamanannya tidak boleh berubah.

## Kontrak API frontend

Semua endpoint production menggunakan session aman, JSON, `request_id`, dan error envelope yang konsisten.

| Method | Endpoint | Akses | Tujuan |
|---|---|---|---|
| `GET` | `/me` | Login | Mengambil identitas, role, dan permission. |
| `GET` | `/lecturers` | Dosen/Admin | Mencari direktori dosen berdasarkan nama atau kode. |
| `GET` | `/availability` | Dosen/Admin | Membaca availability sesuai rentang dan lecturer IDs. |
| `PUT` | `/availability/me/slots` | Dosen | Menetapkan availability milik sendiri. |
| `GET` | `/meetings` | Dosen/Admin | Dosen melihat meeting terkait; Admin melihat seluruh meeting. |
| `POST` | `/meetings` | Dosen | Membuat meeting dan peserta. |
| `GET` | `/meetings/{id}` | Dosen terkait/Admin | Membaca detail meeting. |
| `POST` | `/meetings/{id}/responses/me` | Dosen peserta | Menerima atau menolak undangan. |
| `GET` | `/integrations/telegram/status` | Dosen | Membaca status akun Telegram milik sendiri. |
| `POST` | `/integrations/telegram/link` | Dosen | Mengonfirmasi token penautan sekali pakai. |
| `DELETE` | `/integrations/telegram/link` | Dosen | Mencabut penautan. |
| `GET` | `/integrations/calendar/status` | Dosen | Membaca status kalender milik sendiri. |
| `POST` | `/integrations/calendar/{provider}/authorize` | Dosen | Memulai OAuth melalui backend. |
| `DELETE` | `/integrations/calendar/{provider}` | Dosen | Mencabut koneksi dan token. |
| `GET` | `/admin/integrations/summary` | Admin | Membaca jumlah koneksi dan kegagalan tanpa mengambil token provider. |

Endpoint Admin memakai permission eksplisit dan tidak menerima `lecturer_id` dari frontend untuk operasi yang seharusnya selalu memakai identitas session.

Status koneksi kalender dan aturan availability merupakan resource terpisah. Endpoint availability dapat mengembalikan hasil perhitungan free/busy, tetapi tidak boleh mengubah atau menjadi tempat penyimpanan token/koneksi kalender.

## Telegram

Satu bot Telegram melayani seluruh dosen. Backend harus:

- menyimpan token bot hanya pada secret manager/runtime backend;
- menerima update melalui HTTPS webhook di production;
- memvalidasi secret webhook;
- memakai `update_id` sebagai kunci idempotensi;
- memetakan `telegram_user_id` ke user kampus melalui token penautan sekali pakai;
- menolak penautan Admin sebagai identitas dosen;
- menggunakan callback data pendek yang mereferensikan action token di server, bukan menyimpan data sensitif di tombol;
- mengirim semua perubahan melalui use case meeting/availability yang sama dengan website.

Telegram menjelaskan bahwa Bot API adalah antarmuka HTTP, webhook dan `getUpdates` tidak dipakai bersamaan, dan `update_id` membantu mengabaikan update berulang. Acuan: [Telegram Bot API](https://core.telegram.org/bots/api).

## Google Calendar

Koneksi Google Calendar harus menggunakan OAuth pada backend. Secret dan refresh token tidak boleh berada di frontend. Untuk availability, backend cukup meminta data free/busy; judul agenda tidak perlu dibagikan kepada dosen lain.

Acuan resmi:

- [OAuth 2.0 untuk aplikasi web server](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google Calendar Freebusy Query](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)

## Microsoft Calendar

Microsoft Graph digunakan untuk membaca jadwal dan membuat event pada kalender dosen yang memberi izin. Backend menyimpan connection record per dosen dan memperbarui token menggunakan mekanisme provider.

Acuan resmi:

- [Microsoft Graph getSchedule](https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0)
- [Outlook Calendar API overview](https://learn.microsoft.com/en-us/graph/outlook-calendar-concept-overview)

## Aturan sinkronisasi kalender

1. Meeting internal dibuat terlebih dahulu dan mendapatkan ID SiTa.
2. Setelah status `confirmed`, backend menulis outbox `calendar.sync.requested`.
3. Worker membuat event provider dan menyimpan pasangan `meeting_id`, `provider`, `provider_event_id`, dan `etag/change_key`.
4. Perubahan waktu atau agenda membuat pekerjaan update, bukan event baru.
5. Pembatalan meeting membatalkan event yang dibuat SiTa tanpa menghapus event kalender lain.
6. Pencabutan koneksi menghapus token, tetapi tidak menghapus audit dan histori meeting internal.
7. Kegagalan provider dicatat dan dapat dicoba ulang secara idempotent.

## Error envelope

```json
{
  "error": {
    "code": "MEETING_CONFLICT",
    "message": "Waktu meeting bertabrakan dengan kalender peserta.",
    "detail": {
      "participant_ids": ["lecturer-02"]
    }
  }
}
```

Pesan aman ditampilkan kepada pengguna. Detail internal, token, response provider mentah, dan stack trace hanya masuk log backend.
