# Dokumentasi Arsitektur SiTa Web

Folder ini adalah acuan arsitektur website SiTa setelah revisi konsep produk. SiTa merupakan sistem informasi untuk dosen Fakultas Informatika dalam mencatat availability, mencari waktu bersama, membuat meeting, mengundang peserta, dan melacak respons meeting.

Arsitektur inti mempunyai dua kanal pengguna:

1. **Website SiTa** untuk pengelolaan lengkap.
2. **Satu bot Telegram SiTa** untuk notifikasi dan tindakan cepat.

Kedua kanal memakai backend dan data yang sama. Bot Telegram bukan aplikasi penjadwalan kedua dan tidak mempunyai database meeting sendiri.

## Urutan baca

1. [Konsep produk](./01-KONSEP-PRODUK.md)
2. [Arsitektur website](./02-ARSITEKTUR-WEB.md)
3. [Struktur project frontend](./03-STRUKTUR-PROJECT.md)
4. [Alur fungsional dan status](./04-ALUR-DAN-STATUS.md)
5. [Kontrak API dan integrasi](./05-KONTRAK-INTEGRASI.md)
6. [Roadmap implementasi](./06-ROADMAP.md)
7. [Pemetaan modul dan kepemilikan data](./07-PEMETAAN-MODUL-DAN-DATA.md)
8. [Arsitektur bot Telegram](./08-ARSITEKTUR-BOT-TELEGRAM.md)

## Keputusan arsitektur utama

- Role aplikasi hanya **Dosen** dan **Admin**.
- Dosen adalah pengguna utama untuk meeting dan availability.
- Admin memonitor data dan integrasi; Admin tidak menjawab undangan atau mengubah availability atas nama dosen.
- Website dan bot Telegram memanggil use case backend yang sama.
- Backend dan database menjadi sumber kebenaran production.
- Availability dosen lain ditampilkan sebagai tersedia/tidak tersedia, bukan isi agenda pribadi.
- Frontend memakai struktur feature-first dan tidak menyimpan secret integrasi.
- Kalender Google/Microsoft yang tampil pada demo diperlakukan sebagai **ekstensi opsional**. Source M1 masih memiliki coupling pada halaman availability dan coupling ini tercatat sebagai utang teknis yang harus dipisahkan sebelum production.

## Cara membaca status implementasi

- **Sudah ada di M1:** UI, route, role guard, data demo meeting, availability, undangan, respons, preview kalender, dan simulasi tautan integrasi.
- **Target berikutnya:** backend bersama, database, autentikasi production, dan satu bot Telegram nyata.
- **Opsional setelah alur inti stabil:** sinkronisasi kalender eksternal.

Dokumen alur membedakan perilaku M1 yang benar-benar berjalan dari rancangan production. Diagram backend, webhook Telegram, outbox, serta kontrak `/meetings` adalah target implementasi dan belum tersedia pada source frontend saat ini.

Dokumen ini mengikuti source `apps/web` per 5 Agustus 2026. Perubahan role, alur meeting, aturan availability, atau kontrak Telegram harus memperbarui dokumen terkait dalam perubahan yang sama.
