# Arsitektur Website SiTa

## Kondisi frontend saat ini

Frontend menggunakan React, TypeScript, Vite, Tailwind CSS, React Router, dan Vitest. Source sudah disusun secara feature-first agar setiap kemampuan mempunyai UI dan batas data yang jelas:

```text
main.tsx
    |
    v
app (router dan layout)
    |
    v
features (auth, availability, meetings, admin, profil, integrasi)
    |
    v
repository/service per feature
    |
    +-- localStorage dan fixture pada mode demo
    `-- endpoint backend ketika mode production tersedia
```

Autentikasi, penautan Telegram, dan koneksi kalender sudah mempunyai service masing-masing. Repository meeting dan availability masih memakai `localStorage` pada mode demo. Status koneksi kalender tidak lagi menjadi bagian dari data availability; keduanya baru digabungkan saat halaman membutuhkan tampilan status atau saat backend menghitung free/busy. Karena itu, mode non-demo belum dapat dianggap implementasi produksi lengkap walaupun UI dan route sudah tersedia.

## Arsitektur target

```mermaid
flowchart LR
    D[Dosen] --> WEB[Website SiTa]
    D --> BOT[Satu Bot Telegram SiTa]
    A[Admin] --> WEB

    WEB --> API[Backend API SiTa]
    BOT --> WH[Telegram Webhook]
    WH --> API

    API --> AUTH[Identitas & RBAC]
    API --> MEET[Meeting & Undangan]
    API --> AVAIL[Availability]
    API --> INTEG[Integration Service]

    AUTH --> DB[(PostgreSQL)]
    MEET --> DB
    AVAIL --> DB
    INTEG --> DB

    INTEG --> TG[Telegram Bot API]
    INTEG --> GC[Google Calendar]
    INTEG --> MS[Microsoft Graph Calendar]
    API --> JOB[Outbox / Worker]
    JOB --> INTEG
```

## Aturan sumber data

- PostgreSQL adalah sumber kebenaran untuk user, meeting, peserta, respons, availability, dan status integrasi.
- Website tidak berkomunikasi langsung dengan Telegram atau provider kalender.
- Bot tidak menulis jadwal ke database sendiri; bot memanggil use case backend yang sama dengan website.
- Worker mengirim notifikasi dan sinkronisasi kalender dari outbox agar request pengguna tidak bergantung pada layanan eksternal.
- Callback provider harus idempotent karena webhook atau retry dapat diterima lebih dari sekali.

## Modul backend yang dibutuhkan

| Modul | Tanggung jawab |
|---|---|
| Identity | Login kampus, session, role, dan permission. |
| Lecturer Directory | Data dosen, kode dosen, fakultas, dan status aktif. |
| Availability | Pola mingguan, pengecualian per tanggal, dan hasil gabungan. |
| Meeting | Draft, peserta, waktu, lokasi, agenda, dan status. |
| Invitation | Respons peserta dan riwayat perubahan. |
| Telegram Integration | Penautan akun, webhook, tombol respons, dan pengingat. |
| Calendar Integration | OAuth, free/busy, pembuatan event, pembaruan, dan pencabutan koneksi. |
| Audit & Outbox | Jejak tindakan penting dan pengiriman pekerjaan eksternal yang dapat diulang. |

## Entitas inti

| Entitas | Keterangan |
|---|---|
| `User` | Identitas aplikasi dan role. |
| `LecturerProfile` | Kode dosen dan informasi akademik. |
| `TelegramAccountLink` | Pemetaan identitas dosen ke satu akun Telegram. |
| `CalendarConnection` | Provider, scope, status, dan token terenkripsi per dosen. |
| `AvailabilityRule` | Pola availability berulang. |
| `AvailabilityOverride` | Perubahan khusus pada tanggal dan waktu tertentu. |
| `Meeting` | Agenda meeting dan status utamanya. |
| `MeetingParticipant` | Dosen yang diundang dan responsnya. |
| `CalendarEventLink` | ID event provider setelah meeting disinkronkan. |
| `OutboxEvent` | Pekerjaan notifikasi atau sinkronisasi yang menunggu diproses. |
| `AuditLog` | Catatan append-only untuk tindakan penting. |

## Batas keamanan

- Route guard frontend hanya membantu pengalaman pengguna, bukan pengaman data.
- Backend memvalidasi session, role, ownership, dan permission pada setiap endpoint.
- Availability detail hanya dapat diubah oleh pemiliknya.
- Admin mendapatkan tampilan baca-saja kecuali endpoint administrasi yang secara eksplisit diizinkan.
- Token bot, client secret, refresh token, dan encryption key tidak boleh masuk bundle Vite.
- UI gabungan hanya menampilkan status bebas/sibuk, bukan isi agenda kalender dosen lain.
