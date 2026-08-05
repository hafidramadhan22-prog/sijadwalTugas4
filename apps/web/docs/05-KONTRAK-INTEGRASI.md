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
| `GET` | `/lecturers?query=` | Dosen/Admin | Mencari dosen berdasarkan nama atau kode. |
| `GET` | `/availability?from=&to=&lecturer_ids=` | Dosen/Admin | Membaca availability pada rentang tertentu. |
| `PUT` | `/availability/me/slots` | Dosen | Menyimpan availability milik sendiri. |
| `GET` | `/meetings` | Dosen/Admin | Membaca meeting yang boleh dilihat pengguna. |
| `POST` | `/meetings` | Dosen | Membuat meeting dan daftar peserta. |
| `GET` | `/meetings/{id}` | Dosen terkait/Admin | Membaca detail dan progres respons. |
| `PATCH` | `/meetings/{id}` | Pembuat | Mengubah meeting yang masih diizinkan. |
| `POST` | `/meetings/{id}/responses/me` | Peserta | Menerima atau menolak undangan. |
| `POST` | `/meetings/{id}/cancel` | Pembuat | Membatalkan meeting. |
| `GET` | `/integrations/telegram/status` | Dosen | Membaca status tautan Telegram milik sendiri. |
| `POST` | `/integrations/telegram/link` | Dosen | Mengonfirmasi token tautan sekali pakai. |
| `DELETE` | `/integrations/telegram/link` | Dosen | Mencabut tautan Telegram. |
| `GET` | `/admin/integrations/summary` | Admin | Membaca ringkasan integrasi tanpa data rahasia. |

Endpoint kepemilikan seperti `/availability/me` dan `/responses/me` memakai identitas session. Frontend tidak memilih user ID lain untuk operasi tersebut.

## Bentuk pembuatan meeting

```json
{
  "title": "Koordinasi Kurikulum",
  "agenda": "Menyepakati pembagian pekerjaan dan tenggat berikutnya.",
  "date": "2026-08-12",
  "start_time": "09:00",
  "end_time": "10:00",
  "timezone": "Asia/Jakarta",
  "location": "Ruang Rapat Fakultas",
  "participant_ids": ["lecturer-02", "lecturer-03"]
}
```

Backend mengambil nama dan email peserta dari direktori. Frontend tidak menjadi sumber kebenaran identitas dosen.

## Kontrak respons undangan

```json
{
  "response": "accepted",
  "idempotency_key": "telegram-update-123456"
}
```

Nilai `response` hanya `accepted` atau `declined`. Backend menetapkan `responded_at` dan menghitung ulang status meeting.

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

Source M1 masih mempunyai UI serta service simulasi Google/Microsoft Calendar. Jika fitur ini dilanjutkan, OAuth, token, free/busy, dan sinkronisasi event harus dilakukan backend. Kontrak kalender tidak menjadi blocker untuk backend meeting, availability, atau Telegram.
