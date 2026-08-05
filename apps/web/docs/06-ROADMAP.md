# Roadmap Implementasi Website SiTa

Roadmap mengikuti prioritas produk terbaru: selesaikan sistem informasi web, bangun backend bersama, lalu hubungkan satu bot Telegram. Kalender ditempatkan sebagai ekstensi opsional.

## M1 — Demo frontend

Status: tersedia dan dapat digunakan untuk demonstrasi.

- dua role: Dosen dan Admin;
- login demo dan route guard;
- direktori dosen contoh;
- availability individual dan gabungan;
- pencarian berdasarkan nama atau kode dosen;
- rentang tanggal dan durasi slot hingga enam jam;
- pembuatan meeting dan pemilihan peserta;
- tracking respons dan status meeting;
- respons undangan;
- simulasi penautan Telegram;
- test route, role, availability, meeting, dan integrasi demo.

Kriteria selesai: seluruh route aktif, tidak ada menu utama yang menghasilkan 403 untuk role yang benar, dan data demo dapat membuktikan alur produk.

### Batas M1 yang masih tercatat

- kalender simulasi masih dimuat bersama availability dan belum sepenuhnya terisolasi;
- heatmap availability gabungan berada di halaman terpisah dari form pembuatan meeting;
- `updatedAt` tersimpan pada model, tetapi belum ditampilkan pada tracking UI;
- source dan route masih menggunakan istilah `Event`/`AcademicEvent`, sedangkan istilah produk adalah `Meeting`;
- status meeting masih dihitung repository frontend karena backend belum tersedia.

## M2 — Backend inti dan database

- autentikasi kampus dan session production;
- tabel User, LecturerProfile, AvailabilityRule, AvailabilityOverride, Meeting, MeetingParticipant, dan AuditLog;
- API direktori, availability, meeting, dan respons;
- RBAC serta ownership di backend;
- migration database dan seed development;
- OpenAPI sebagai kontrak frontend;
- adapter HTTP menggantikan `localStorage` ketika mock dimatikan.

Kriteria selesai: dua browser atau perangkat melihat meeting, availability, dan respons yang sama.

## M3 — Satu bot Telegram

- satu bot untuk seluruh dosen;
- webhook HTTPS dan secret validation;
- token penautan akun sekali pakai;
- daftar undangan dan ringkasan agenda;
- tombol menerima/menolak;
- notifikasi meeting baru dan perubahan jadwal;
- pengingat meeting;
- idempotensi update dan audit;
- status dari Telegram langsung terlihat di website.

Kriteria selesai: respons melalui bot memperbarui record peserta yang sama dengan respons melalui website tanpa duplikasi.

## M4 — Stabilitas dan keamanan

- outbox worker dan retry notifikasi;
- observability serta request correlation;
- rate limit dan proteksi webhook;
- audit append-only;
- end-to-end test web dan Telegram;
- accessibility audit;
- backup, pemulihan, dan runbook operasional.

Kriteria selesai: kegagalan Telegram tidak menghilangkan data meeting dan dapat dipulihkan tanpa tindakan manual pada database.

## M5 — Ekstensi kalender opsional

Tahap ini dikerjakan hanya jika kembali menjadi prioritas:

- OAuth Google atau Microsoft melalui backend;
- status koneksi per dosen;
- free/busy sebagai input availability;
- sinkronisasi meeting confirmed;
- update, cancel, retry, revoke, dan rekonsiliasi.

Kalender tidak boleh menunda penyelesaian M2 dan M3.

## Refaktor frontend lanjutan

1. Pecah `MeetingPages.tsx` dan `AdminPages.tsx` ketika kompleksitas bertambah.
2. Bentuk interface repository yang sama untuk mock dan HTTP.
3. Pindahkan tipe domain besar ke feature pemiliknya.
4. Ganti nama teknis `AcademicEvent` menjadi `Meeting` bersamaan dengan kontrak API.
5. Putus dependensi pemuatan kalender dari availability agar feature kalender dapat dinonaktifkan tanpa merusak meeting atau availability.
6. Integrasikan pemilihan peserta dengan tampilan slot gabungan setelah kontrak API availability stabil.
7. Tampilkan `updatedAt` pada detail tracking setelah nilainya berasal dari backend.
