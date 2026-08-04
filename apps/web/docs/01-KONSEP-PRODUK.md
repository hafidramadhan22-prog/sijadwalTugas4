# Konsep Produk SiTa

## Ringkasan

SiTa adalah website untuk dosen Fakultas Informatika yang digunakan untuk mencatat availability, menemukan waktu bersama, membuat meeting, mengundang dosen lain, dan memantau respons peserta. Sistem nantinya dapat digunakan melalui dua wadah:

1. **Website** untuk pengaturan lengkap, pencarian dosen, heatmap availability, pembuatan meeting, dan monitoring.
2. **Satu bot Telegram SiTa** untuk tindakan cepat seperti menerima undangan, menolak undangan, melihat agenda, menerima pengingat, dan memperbarui availability.

Kedua wadah tidak boleh memiliki data yang terpisah. Perubahan dari website maupun Telegram harus masuk ke backend yang sama dan menghasilkan keadaan meeting yang sama.

## Sasaran pengguna

### Dosen

Dosen dapat:

- mengelola availability miliknya sendiri;
- mencari availability dosen lain dalam mode baca-saja;
- memilih beberapa dosen untuk melihat availability gabungan;
- membuat meeting beserta agenda, waktu, lokasi, dan peserta;
- menerima atau menolak undangan meeting;
- memantau respons seluruh peserta untuk meeting yang dibuat;
- menautkan satu akun Telegram ke identitas kampus;
- menautkan Google Calendar atau Microsoft Calendar miliknya sendiri.

### Admin

Admin dapat:

- melihat seluruh meeting dan statusnya;
- melihat direktori dosen dan status integrasi;
- melihat availability dosen dalam mode baca-saja;
- memantau kesehatan koneksi Telegram dan kalender;
- membantu pemulihan penautan akun.

Admin tidak mengubah availability dosen dan tidak menerima undangan sebagai dosen.

## Istilah produk

| Istilah | Arti |
|---|---|
| Availability | Waktu ketika seorang dosen menyatakan dapat menghadiri meeting. |
| Meeting | Agenda pertemuan yang mempunyai pembuat, peserta, waktu, lokasi, dan status. |
| Undangan | Permintaan kepada dosen untuk merespons meeting. |
| Respons | Jawaban `belum merespons`, `diterima`, atau `tidak bisa hadir`. |
| Gabungan | Perbandingan availability dari dosen yang dipilih pengguna. |
| Kalender pribadi | Google Calendar atau Microsoft Calendar milik masing-masing dosen. |
| Satu bot | Satu identitas bot Telegram untuk seluruh dosen, bukan satu bot per dosen atau per fitur. |

Source saat ini memakai nama teknis `AcademicEvent` untuk meeting. Nama tersebut dipertahankan sementara agar demo tidak rusak; istilah antarmuka dan dokumentasi menggunakan **meeting** sebagai konsep utama.

## Prinsip produk

1. **Sederhana terlebih dahulu.** Alur utama harus dapat dipahami tanpa solver, AI, atau orkestrator percakapan.
2. **Dosen mengendalikan datanya.** Dosen hanya mengubah availability dan koneksi miliknya sendiri.
3. **Satu sumber kebenaran.** Website, bot, dan kalender tidak boleh mengambil keputusan status secara terpisah.
4. **Konfirmasi eksplisit.** Meeting belum dianggap final sebelum aturan konfirmasi terpenuhi.
5. **Privasi kalender.** Pengguna lain cukup melihat status tersedia/tidak tersedia, bukan judul agenda pribadi.
6. **WIB sebagai tampilan utama.** Data produksi tetap disimpan sebagai waktu absolut dan timezone IANA.

## Ruang lingkup saat ini

M1 adalah demo frontend. Data meeting, availability, status Telegram, dan koneksi kalender disimpan di browser melalui adapter yang terpisah. Belum ada pesan Telegram, pembacaan free/busy, atau event kalender yang benar-benar dikirim.

## Di luar ruang lingkup M1

- optimasi jadwal otomatis atau solver;
- percakapan bebas berbasis AI;
- sinkronisasi kalender dua arah;
- pengiriman pesan Telegram nyata;
- audit produksi dan administrasi token OAuth;
- penjadwalan untuk mahasiswa atau pengguna di luar direktori dosen.
