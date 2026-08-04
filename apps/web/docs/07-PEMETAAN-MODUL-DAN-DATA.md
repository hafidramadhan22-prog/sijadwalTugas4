# Pemetaan Modul dan Kepemilikan Data

Dokumen ini mencegah website, bot Telegram, availability, dan kalender berkembang menjadi empat sistem yang menyimpan status sendiri-sendiri. Setiap data mempunyai satu pemilik dan dapat diakses melalui beberapa kanal.

## Prinsip utama

```text
Website SiTa ---------+
                     |
Satu Bot Telegram ----+--> Backend SiTa --> Database SiTa
                                      |
                                      +--> Google Calendar per dosen
                                      `--> Microsoft Calendar per dosen
```

- Website dan Telegram adalah **kanal interaksi**.
- Backend adalah **pemilik use case dan otorisasi**.
- Database SiTa adalah **sumber kebenaran data internal**.
- Kalender adalah **sumber busy/free eksternal** sekaligus tujuan sinkronisasi meeting confirmed.
- Satu bot Telegram melayani seluruh dosen; identitas pengguna ditentukan dari hasil penautan, bukan dari bot yang berbeda.

## Kepemilikan data

| Data | Pemilik production | Modul frontend | Catatan |
|---|---|---|---|
| Identitas dan role | Identity backend | `features/auth` | Hanya Dosen dan Admin. |
| Direktori dosen dan kode | Lecturer Directory backend | `mocks` pada M1, lalu client direktori | Kode dosen maksimal tiga karakter pada UI pencarian. |
| Pola dan override availability | Availability backend | `features/availability` | Hanya pemilik yang boleh mengubah. |
| Meeting dan agenda | Meeting backend | `features/meetings` | Dosen pembuat mengelola meeting miliknya. |
| Peserta dan respons | Invitation/Meeting backend | `features/meetings` | Website dan bot mengubah record yang sama. |
| Tautan akun Telegram | Telegram Integration backend | `features/integrations/telegram` | Satu akun dosen ditautkan ke satu identitas Telegram. |
| Koneksi kalender | Calendar Integration backend | `features/integrations/calendar` | Terpisah dari availability dan tersimpan per dosen. |
| Event kalender provider | Calendar worker/backend | Preview di `features/meetings` | ID event provider tidak menjadi ID meeting SiTa. |
| Audit dan pekerjaan retry | Audit/Outbox backend | Admin hanya membaca ringkasan | Tidak disimpan oleh browser. |

## Kemampuan setiap kanal

| Kemampuan | Website dosen | Bot Telegram | Kalender | Admin web |
|---|---:|---:|---:|---:|
| Mengubah availability sendiri | Ya | Ya, terbatas dan terkonfirmasi | Tidak langsung | Tidak |
| Membandingkan availability dosen | Ya | Ringkasan opsional | Sumber busy/free | Baca-saja |
| Membuat meeting | Ya | Tindakan cepat opsional | Tidak | Tidak |
| Menerima/menolak undangan | Ya | Ya | Tidak | Tidak |
| Melihat agenda meeting | Ya | Ya | Setelah sinkronisasi | Ya, sesuai permission |
| Menautkan akun Telegram | Ya | Memulai token tautan | Tidak | Monitoring |
| Menautkan kalender pribadi | Ya | Tidak | OAuth provider | Monitoring status |

## Alur availability dan kalender

1. Dosen menyimpan pola atau override availability di SiTa.
2. Dosen menautkan Google atau Microsoft Calendar melalui backend.
3. Backend menyimpan connection record dan token terenkripsi per dosen.
4. Saat pencarian waktu, backend meminta free/busy tanpa membagikan judul agenda pribadi.
5. Backend menggabungkan busy kalender dengan aturan availability SiTa.
6. Frontend hanya menerima slot tersedia/tidak tersedia dan jumlah dosen pada mode gabungan.

Status koneksi kalender tidak boleh ditulis ke entity availability. Pemisahan ini sudah diterapkan pada frontend melalui `availability.repository.ts` dan `integrations/calendar/calendar.service.ts`.

## Alur meeting lintas kanal

1. Dosen membuat meeting melalui website.
2. Backend menyimpan meeting dan peserta dalam satu transaksi.
3. Outbox menjadwalkan notifikasi Telegram.
4. Peserta menerima atau menolak lewat website atau satu bot Telegram.
5. Kedua kanal memanggil use case respons yang sama.
6. Setelah aturan konfirmasi terpenuhi, meeting menjadi `confirmed`.
7. Worker membuat atau memperbarui event pada kalender peserta yang telah memberi izin.

Bot tidak mempunyai database meeting sendiri. Kalender juga tidak menentukan status undangan internal SiTa.

## Batas frontend M1

Pada M1, repository dan service demo memakai `localStorage` dengan key terpisah untuk meeting, availability, Telegram, dan koneksi kalender. Pemisahan key hanya mensimulasikan bounded context; ini bukan pengganti database dan backend production.

Saat backend tersedia, komponen UI dipertahankan dan adapter demo diganti dengan adapter HTTP. Secret OAuth, token bot, refresh token, pemrosesan webhook, free/busy lintas dosen, dan sinkronisasi event tetap berada di backend.
