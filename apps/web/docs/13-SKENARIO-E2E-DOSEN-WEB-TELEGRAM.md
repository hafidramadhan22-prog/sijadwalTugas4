# Skenario E2E Dosen: Website ke Telegram

Dokumen ini menguji perjalanan dosen dari pertama kali membuka website SiTa, menautkan identitas melalui bot pada `SITA_TELEGRAM_BOT_USERNAME`, kembali ke website, membuat event, dan menerima respons peserta dari Telegram.

## Tujuan pengujian

Pengujian dinyatakan lulus apabila website dan bot mengenali dosen sebagai satu `User.id` yang sama, event tidak perlu diinput dua kali, perubahan respons langsung terbaca lintas kanal, dan pengiriman ulang tindakan tidak membuat data duplikat.

## Aktor dan data uji

- **Dosen A:** kode `AAA`, bertindak sebagai pembuat event.
- **Dosen B:** kode `BBB`, bertindak sebagai peserta.
- Gunakan email Google yang sama persis dengan email kode dosen pada tab `DATA DOSEN 2526-1`.
- Event uji: `Koordinasi SiTa E2E`.
- Lokasi uji: `TULT 0501` dari master ruangan hasil sinkronisasi.

Jangan memakai akun Telegram yang sama untuk Dosen A dan Dosen B.

## Prasyarat

1. API aktif di `http://localhost:8000`.
2. Website aktif di `http://localhost:5173` dan memakai mode API.
3. `python -m app.telegram_polling` aktif pada satu terminal; webhook tidak berjalan bersamaan.
4. Status Google Sheet pada Integrasi Admin adalah `ready`, dengan 12 dosen dan 5 ruangan sumber.
5. Token bot dan `SITA_TELEGRAM_BOT_USERNAME` merujuk ke bot yang sama.
6. Google OAuth hanya wajib bila tahap kalender ikut diuji.
7. Browser mengizinkan popup/deep link Telegram.

## Skenario utama

| Langkah | Tindakan penguji | Hasil yang harus terlihat |
| ---: | --- | --- |
| 1 | Buka `http://localhost:5173`. | Landing page SiTa tampil dan diarahkan ke `/login` bila belum mempunyai session. |
| 2 | Tekan **Masuk otomatis melalui Telegram**. | Website menampilkan OTP enam digit dan membuka deep link bot untuk challenge yang sama. |
| 3 | Pada bot Dosen A, ikuti deep link tersebut. | Bot meminta kode dosen bila Telegram belum pernah tertaut. |
| 4 | Kirim `AAA`. | Bot menemukan satu dosen aktif berkode `AAA` lalu meminta OTP dari website. |
| 5 | Kirim OTP enam digit yang tampil di browser. | Bot menyatakan verifikasi berhasil dan challenge berubah menjadi `verified`. |
| 6 | Kembali ke tab website tanpa mengisi form lain. | Polling mendeteksi verifikasi, membuat session cookie, lalu membuka dashboard `AAA` otomatis. |
| 7 | Muat ulang dashboard dan buka **Profil**. | Session tetap aktif; kode `AAA` dan status Telegram **Terhubung** konsisten. |
| 8 | Bila kalender ikut diuji, tekan **Hubungkan Google Calendar** pada Profil dan selesaikan consent. | Kalender `AAA` menjadi terhubung tanpa mengubah identitas login Telegram. |
| 9 | Buka **Availability**, pilih tanggal/rentang, lalu tandai beberapa slot tersedia. | Slot tersimpan dan tetap sama setelah halaman dimuat ulang. Busy time Google Calendar tidak boleh ditandai tersedia. |
| 10 | Buka **Buat Event**. Isi judul `Koordinasi SiTa E2E`, agenda, tanggal mendatang, jam, dan pilih `TULT 0501`. | Ruang berasal dari master data sinkronisasi; form menolak jam selesai yang lebih awal dan durasi di luar 30 menit–6 jam. |
| 11 | Cari peserta dengan kode `BBB`, pilih Dosen B, lalu tekan **Buat & Undang 1 Peserta**. | Event tersimpan satu kali dengan status **Menunggu respons**. Detail berisi agenda, waktu WIB, ruang, dan peserta yang benar. |
| 12 | Bila Dosen B belum tertaut, ulangi langkah 1–7 menggunakan Telegram berbeda dan kode `BBB`. | Dosen B mempunyai `User.id` berbeda, tetapi memakai backend dan direktori yang sama. |
| 13 | Pada Telegram Dosen B, kirim `/undangan`. | Bot menampilkan `Koordinasi SiTa E2E`, agenda, tanggal/jam, `TULT 0501`, pembuat, dan status `pending`. |
| 14 | Dosen B menekan **Terima** satu kali. | Bot menjawab bahwa respons tersimpan. Tombol/callback yang sama tidak boleh membuat respons atau event outbox kedua. |
| 15 | Kembali ke detail event pada website Dosen A dan muat ulang. | Respons Dosen B menjadi **Diterima** dan status event menjadi **Diterima/confirmed**. |
| 16 | Pada Telegram Dosen A dan B, kirim `/agenda`. | Event yang sama tampil tanpa duplikasi dan mempunyai status terbaru. |
| 17 | Periksa Google Calendar dosen yang terhubung setelah worker memproses event. | Event terkonfirmasi tampil dengan judul, agenda/deskripsi, tanggal, jam, lokasi, dan peserta yang sesuai. |
| 18 | Keluar dari website, lalu ulangi login Telegram. Karena akun sudah tertaut, bot hanya meminta OTP. | Website mengenali `AAA`; availability, event, Telegram, dan kalender tidak hilang. |

## Pemeriksaan konsistensi

Setelah skenario utama selesai, pastikan:

- Kode `AAA` pada sheet, profil web, dan `/status` bot sama.
- Event hanya mempunyai satu ID meeting.
- Dosen B hanya mempunyai satu record peserta pada event tersebut.
- Respons peserta adalah `accepted` dan mempunyai waktu respons.
- Callback Telegram yang dikirim ulang tidak menambah `meeting.response_changed` kedua.
- Detail agenda kalender hanya terlihat oleh pemilik kalender; dosen lain hanya membaca status busy/free.
- Tidak ada token bot, OAuth secret, cookie, atau link sekali pakai di log/screenshot laporan.

## Skenario negatif wajib

| ID | Tindakan | Hasil yang diharapkan |
| --- | --- | --- |
| NEG-01 | Pada challenge login, kirim kode `ZZZ`. | Bot menyatakan kode tidak ditemukan dan tetap menunggu kode valid. |
| NEG-02 | Kirim OTP salah lima kali. | Challenge dibatalkan dan tidak menghasilkan session. |
| NEG-03 | Gunakan ulang challenge yang sudah masuk. | Endpoint menolak status `consumed`. |
| NEG-04 | Biarkan challenge lebih dari lima menit. | Status menjadi `expired` dan browser meminta challenge baru. |
| NEG-05 | Telegram yang bukan milik Dosen B mencoba merespons undangan. | Respons ditolak dan status peserta tidak berubah. |
| NEG-06 | Tekan callback **Terima** dua kali. | Hanya tindakan pertama yang diterapkan. |
| NEG-07 | Matikan API lalu buka website atau gunakan bot. | Website menampilkan backend tidak dapat dihubungi; bot tidak membuat data lokal terpisah. |
| NEG-08 | Ubah nama dosen di sheet lalu sinkronkan ulang. | Nama berubah, tetapi `User.id`, tautan Telegram, kalender, dan histori meeting tetap sama. |

## Format bukti pengujian

| Informasi | Isi |
| --- | --- |
| Tanggal dan waktu uji |  |
| Penguji |  |
| Kode Dosen A / B | `AAA` / `BBB` |
| ID meeting |  |
| Hasil penautan Telegram | Lulus / Gagal |
| Hasil respons lintas kanal | Lulus / Gagal |
| Hasil sinkronisasi kalender | Lulus / Gagal |
| Catatan error dan request ID |  |
| Kesimpulan | Lulus / Gagal |

Screenshot minimum yang disimpan adalah halaman profil terhubung, detail event sebelum respons, undangan Telegram, detail event setelah respons, serta event pada Google Calendar. Sensor email pribadi dan jangan pernah merekam token atau secret.
