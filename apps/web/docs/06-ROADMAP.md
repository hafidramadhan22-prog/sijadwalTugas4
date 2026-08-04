# Roadmap Implementasi Website SiTa

## M1 — Demo frontend

Status: demo frontend tersedia; validasi pengguna dan penyempurnaan UI tetap dapat berjalan.

- dua role: Dosen dan Admin;
- login demo dan route guard;
- availability individual dan gabungan;
- rentang tanggal serta durasi slot sampai 6 jam;
- pembuatan meeting/event dan pemilihan peserta;
- respons undangan;
- preview kalender;
- simulasi penautan Telegram dan kalender;
- test alur utama dan role.

Kriteria selesai: demo dapat dijalankan tanpa backend, tidak ada route kosong, dan semua simulasi diberi label yang jujur.

## M2 — Backend inti dan database

- login kampus dan session production;
- skema User, LecturerProfile, Meeting, Participant, Availability, dan Audit;
- repository API menggantikan `localStorage` saat mock dimatikan;
- RBAC dan ownership di backend;
- migration database;
- OpenAPI sebagai kontrak frontend.

Kriteria selesai: dua browser berbeda melihat data meeting dan availability yang sama.

## M3 — Satu bot Telegram

- webhook production;
- penautan identitas satu kali;
- daftar undangan dan detail agenda;
- tombol menerima/menolak;
- pengingat meeting;
- pembaruan availability terbatas dengan konfirmasi;
- idempotensi update dan audit.

Kriteria selesai: respons dari Telegram langsung terlihat di website tanpa data duplikat.

## M4 — Kalender dosen

- OAuth Google dan Microsoft melalui backend;
- status koneksi per dosen;
- pembacaan free/busy;
- kombinasi kalender dengan availability manual;
- create/update/cancel meeting yang sudah dikonfirmasi;
- retry, revoke, dan rekonsiliasi kegagalan.

Kriteria selesai: agenda confirmed muncul di kalender dosen yang terhubung dan perubahan meeting tidak membuat duplikasi.

## M5 — Hardening

- observability dan request correlation;
- rate limit serta proteksi webhook;
- audit append-only;
- accessibility audit;
- end-to-end test untuk web, bot, dan kalender;
- backup, pemulihan, serta runbook operasional;
- evaluasi keamanan token dan permission provider.

## Urutan teknis refaktor frontend berikutnya

Struktur feature-first, `AvailabilityBoard`, repository per domain, dan pemisahan halaman profil sudah diterapkan. Langkah lanjutan dikerjakan saat kebutuhan backend mulai stabil:

1. Pecah `MeetingPages.tsx` dan `AdminPages.tsx` menjadi satu file per route ketika masing-masing halaman mulai berkembang.
2. Bentuk interface repository yang sama untuk implementasi mock dan HTTP.
3. Pindahkan model domain besar dari `shared/types/domain.ts` ke feature pemiliknya.
4. Sambungkan service kalender frontend yang sudah terpisah ke kontrak OAuth dan free/busy backend.
5. Ganti istilah teknis `AcademicEvent` menjadi `Meeting` bersamaan dengan kontrak API agar tidak terjadi migrasi ganda.
