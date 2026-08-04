# Dokumentasi Frontend SiTa

Folder ini adalah acuan arsitektur untuk `apps/web`. Dokumen membedakan kondisi demo frontend saat ini dengan rancangan produksi agar fitur simulasi tidak disalahartikan sebagai integrasi yang sudah aktif.

## Urutan baca

1. [Konsep produk](./01-KONSEP-PRODUK.md)
2. [Arsitektur website](./02-ARSITEKTUR-WEB.md)
3. [Struktur project](./03-STRUKTUR-PROJECT.md)
4. [Alur dan status](./04-ALUR-DAN-STATUS.md)
5. [Kontrak integrasi](./05-KONTRAK-INTEGRASI.md)
6. [Roadmap implementasi](./06-ROADMAP.md)
7. [Pemetaan modul dan kepemilikan data](./07-PEMETAAN-MODUL-DAN-DATA.md)

## Keputusan utama

- Produk hanya memiliki dua role aplikasi: **Dosen** dan **Admin**.
- Website dan satu bot Telegram adalah dua kanal untuk sistem penjadwalan yang sama.
- Backend dan database menjadi satu-satunya sumber data produksi.
- Kalender Google atau Microsoft terhubung per dosen, bukan satu kalender bersama.
- Availability dan koneksi kalender adalah dua domain berbeda; status koneksi tidak disimpan di repository availability.
- Source frontend menggunakan struktur feature-first: auth, availability, meeting, profil, admin, dan integrasi memiliki batas modul masing-masing.
- Frontend tidak menyimpan token OAuth, token bot, atau keputusan otorisasi produksi.
- Mode `localStorage` hanya dipakai untuk demonstrasi frontend.

## Status dokumen

Dokumen ini mengikuti source `apps/web` per Agustus 2026. Perubahan struktur source, kontrak API, role, status meeting, atau integrasi wajib memperbarui dokumen terkait pada pull request yang sama.
