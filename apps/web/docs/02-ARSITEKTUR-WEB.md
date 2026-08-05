# Arsitektur Website SiTa

## Arsitektur frontend saat ini

Frontend menggunakan React, TypeScript, Vite, Tailwind CSS, React Router, dan Vitest. Source disusun secara feature-first:

```text
main.tsx
   |
   v
app: router, layout, guard
   |
   v
features: auth, availability, meetings, admin, profile, integrations
   |
   v
repository atau service per feature
   |
   +-- localStorage dan fixture untuk demo M1
   `-- Backend API setelah integrasi production
```

Frontend saat ini dapat mendemonstrasikan meeting, availability, undangan, dua role, penautan Telegram, dan status integrasi. Frontend belum menjadi sumber kebenaran production karena datanya masih berada di browser.

Pada implementasi M1, kalender belum sepenuhnya terisolasi. `AvailabilityPages.tsx` masih memuat `calendarService.list()` bersama data availability, `AvailabilityBoard.tsx` menampilkan status provider, dan halaman meeting menampilkan preview kalender. Seluruh fungsi tersebut hanya simulasi visual; tidak ada OAuth, pembacaan agenda, free/busy, atau sinkronisasi event nyata.

```mermaid
flowchart LR
    UI[Halaman React M1] --> MR[Meeting Repository]
    UI --> AR[Availability Repository]
    UI --> TS[Telegram Link Service]
    UI --> CS[Calendar Service Demo]

    MR --> LS[(localStorage)]
    AR --> LS
    TS --> LS
    CS --> LS
```

Coupling kalender tersebut adalah utang teknis M1. Targetnya, kegagalan atau penonaktifan kalender tidak boleh menghalangi meeting dan availability.

## Arsitektur target inti

```mermaid
flowchart LR
    D[Dosen Informatika] --> WEB[Website SiTa]
    D --> BOT[Satu Bot Telegram SiTa]
    A[Admin] --> WEB

    WEB --> API[Backend API SiTa]
    BOT --> HOOK[Telegram Webhook]
    HOOK --> API

    API --> AUTH[Identity dan RBAC]
    API --> DIR[Direktori Dosen]
    API --> AV[Availability]
    API --> MT[Meeting dan Undangan]
    API --> NT[Notification Service]

    AUTH --> DB[(Database SiTa)]
    DIR --> DB
    AV --> DB
    MT --> DB
    NT --> OUT[(Outbox)]
    OUT --> TG[Telegram Bot API]

    API -. ekstensi opsional .-> CAL[Google atau Microsoft Calendar]
```

Website dan bot Telegram adalah adapter masuk menuju backend. Keduanya tidak boleh mengimplementasikan aturan status meeting secara terpisah.

## Lapisan sistem

### Kanal pengguna

- Website menyediakan pengalaman lengkap: direktori, availability, pembuatan meeting, tracking, dan administrasi.
- Bot Telegram menyediakan tindakan cepat: menerima notifikasi, melihat ringkasan, menerima/menolak undangan, dan pengingat.

### Backend aplikasi

Backend memegang autentikasi, permission, validasi kepemilikan data, aturan status meeting, dan orkestrasi notifikasi.

### Database

Database menyimpan identitas, availability, meeting, peserta, respons, tautan Telegram, audit, dan pekerjaan notifikasi. Browser dan bot tidak menjadi database alternatif.

### Integrasi eksternal

Telegram adalah integrasi utama setelah backend. Kalender eksternal tetap dapat ditambahkan kemudian melalui adapter terpisah tanpa mengubah domain meeting atau availability.

## Modul backend yang dibutuhkan

| Modul | Tanggung jawab |
|---|---|
| Identity & Access | Login, session, role, permission, dan ownership. |
| Lecturer Directory | Identitas dosen, email, kode maksimal tiga karakter, program studi, dan status aktif. |
| Availability | Pola availability, perubahan per tanggal, pencarian rentang, dan hasil gabungan. |
| Meeting | Judul, agenda, waktu, lokasi, pembuat, peserta, dan status meeting. |
| Invitation | Respons peserta serta waktu respons. |
| Telegram Integration | Penautan akun, webhook, command/callback, notifikasi, dan pengingat. |
| Notification & Outbox | Pengiriman pesan yang dapat dicoba ulang tanpa menduplikasi aksi. |
| Audit | Jejak tindakan penting dari website dan Telegram. |

Pada arsitektur target, Calendar Integration bukan dependensi wajib modul inti. Modul tersebut baru diaktifkan jika sinkronisasi kalender kembali masuk prioritas implementasi. Pernyataan ini merupakan target pemisahan, bukan kondisi penuh source M1 saat ini.

## Entitas inti

| Entitas | Keterangan |
|---|---|
| `User` | Identitas dan role Dosen/Admin. |
| `LecturerProfile` | Informasi dosen Informatika dan kode dosen. |
| `AvailabilityRule` | Pola waktu tersedia yang berulang. |
| `AvailabilityOverride` | Perubahan tersedia/tidak tersedia pada tanggal tertentu. |
| `Meeting` | Data utama meeting dan statusnya. |
| `MeetingParticipant` | Peserta meeting beserta respons. |
| `TelegramAccountLink` | Pemetaan user kampus dengan akun Telegram. |
| `OutboxEvent` | Pekerjaan notifikasi atau pengingat yang menunggu dikirim. |
| `AuditLog` | Catatan append-only tindakan penting. |

## Aturan sumber data

- Backend dan database adalah sumber kebenaran production.
- Website dan bot memanggil use case yang sama untuk merespons undangan.
- Status meeting dihitung backend dari data meeting dan peserta.
- Bot tidak menulis file atau database sendiri.
- Frontend tidak menentukan permission hanya berdasarkan menu yang terlihat.
- Notifikasi dikirim melalui outbox agar kegagalan Telegram tidak membatalkan transaksi meeting.

## Batas keamanan

- Backend memvalidasi session, role, ownership, dan permission pada setiap operasi.
- Dosen hanya dapat mengubah availability dan respons miliknya.
- Admin bersifat monitoring untuk availability dan respons peserta.
- Token bot serta secret webhook hanya berada di environment backend.
- Token penautan Telegram sekali pakai, singkat masa berlakunya, dan tidak menyimpan data sensitif.
- Callback Telegram harus idempotent agar klik ulang tidak menghasilkan respons ganda.
- Availability dosen lain tidak menampilkan isi agenda pribadi.

## Batas arsitektur M1

M1 hanya membuktikan alur frontend. `localStorage`, fixture, dan tombol simulasi tidak boleh dianggap kontrak database production. Ketika backend tersedia, UI tetap dipertahankan dan repository demo diganti dengan client API.
