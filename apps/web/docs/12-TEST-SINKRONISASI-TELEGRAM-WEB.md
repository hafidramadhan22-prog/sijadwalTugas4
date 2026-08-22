# Test Sinkronisasi Telegram dan Website SiTa

Dokumen ini menjadi acuan pengujian apakah bot Telegram SiTa dan website SiTa membaca serta mengubah data yang sama. Sumber data pembanding adalah workbook [Test SITa](https://docs.google.com/spreadsheets/d/1df8ofQsP58FPceckoZQ0AAKWt58ntVX3ckdVBOFf3mc/edit?gid=143214752#gid=143214752), diperiksa pada 21 Agustus 2026 dengan zona waktu `Asia/Jakarta`.

## Ringkasan data pembanding

| Tab | Isi yang ditemukan | Pemetaan ke SiTa | Status integrasi saat ini |
| --- | ---: | --- | --- |
| `DATA DOSEN 2526-1` | 12 dosen aktif | `User` role dosen dan direktori dosen | Tersinkron melalui importer idempotent |
| `RUANGAN 2526-1` | 5 ruang, TULT 0501–0505 | Master lokasi meeting | Tersinkron dan tersedia pada form meeting |
| `PENGUJI 2526-1` | 13 baris mahasiswa/penguji | Agenda, peserta, dan konteks meeting | Belum ada model/importer khusus |
| `PENJADWALAN 2526-1` | Kosong | `Meeting` dan `MeetingParticipant` | Tidak ada data sumber untuk dibandingkan |
| `DISTRIBUSI DOSEN 2526-1` | Kosong | Distribusi tugas dosen | Di luar model domain saat ini |
| `KETERSEDIAAN DOSEN 2526-1` | Kosong | Availability dosen | Tidak ada data sumber untuk dibandingkan |

Kode dosen adalah kunci bisnis untuk menemukan kandidat akun, tetapi identitas internal tetap menggunakan `User.id`. Setelah penautan selesai, website dan bot harus memakai `User.id`, meeting, peserta, respons, koneksi kalender, dan outbox yang sama di backend.

## Definisi “sudah sinkron”

Sinkron dinyatakan berhasil apabila tindakan pada satu kanal terlihat pada kanal lain tanpa input ulang, nilai pentingnya sama, pengguna yang bertindak benar, dan pengiriman ulang request tidak membuat data ganda. Google Sheet menjadi sumber master dosen dan ruangan dalam mode baca-saja; database SiTa tetap menjadi sumber transaksi meeting, respons, availability, tautan akun, dan token.

## Prasyarat pengujian

- API SiTa aktif dan website menggunakan API nyata, bukan mode mock.
- Bot pada `SITA_TELEGRAM_BOT_USERNAME` memakai API/database SiTa yang sama dengan website; konfigurasi lokal saat ini menggunakan `@sita_chatbot`.
- Polling atau webhook Telegram hanya berjalan pada satu worker.
- Sinkronisasi Google Sheet sudah berstatus `ready` pada halaman Integrasi Admin.
- Penguji mempunyai satu akun Telegram; Google hanya diperlukan bila tahap kalender ikut diuji.
- Jam server, database, dan kalender diperlakukan sebagai `Asia/Jakarta` pada tampilan pengguna.

## Test case utama

| ID | Skenario dan langkah ringkas | Hasil yang diharapkan | Jenis |
| --- | --- | --- | --- |
| SYNC-DIR-01 | Cari kode `AAA` dan `BBB` pada direktori website, lalu cocokkan dengan tab `DATA DOSEN 2526-1`. | Kode, nama, email, program studi, dan status aktif sama; tidak ada duplikat. | Manual |
| SYNC-DIR-02 | Tekan **Sinkronkan Sekarang**, lalu kosongkan pencarian direktori. | Dua belas dosen sumber tersedia tanpa duplikat; akun demo yang tidak dikelola sheet tidak dihitung sebagai record sumber. | Otomatis + manual |
| SYNC-AUTH-01 | Tekan login Telegram pada website, buka deep link bot, lalu kirim kode `AAA`. | Bot menemukan kandidat `AAA` dan meminta OTP enam digit yang tampil di browser. | Otomatis + manual |
| SYNC-AUTH-02 | Kirim OTP yang benar melalui bot dan biarkan website melakukan polling. | Challenge menjadi `verified`, browser mendapat session cookie, dan dashboard otomatis membuka profil `AAA`. | Otomatis + manual |
| SYNC-AUTH-03 | Kirim OTP salah lima kali, gunakan browser token berbeda, atau gunakan ulang challenge selesai. | Login ditolak/expired/consumed dan session lain tidak berubah. | Otomatis + manual |
| SYNC-CAL-01 | Hubungkan Google Calendar dari akun dosen, lalu buka profil web dan kirim `/status` di bot. | Provider dan status `connected` sama pada kedua kanal. | Otomatis + manual |
| SYNC-MTG-01 | Sebagai `AAA`, buat meeting web berjudul `Deteksi Anomali Jaringan`, lokasi `TULT 0501`, dan undang `BBB`. | `BBB` melihat judul, waktu, lokasi, agenda, dan status `pending` yang sama melalui `/undangan` di bot. | Otomatis |
| SYNC-MTG-02 | `BBB` menekan **Terima** pada undangan Telegram. | Detail meeting web berubah menjadi `accepted`; bila semua peserta menerima, meeting menjadi `confirmed`. | Otomatis |
| SYNC-MTG-03 | Tolak undangan melalui website, lalu buka `/agenda` atau `/undangan` di bot. | Bot menampilkan status terbaru dari backend, bukan cache lama. | Manual |
| SYNC-MTG-04 | Kirim callback Telegram **Terima** yang sama dua kali. | Respons tetap satu dan hanya satu event `meeting.response_changed` tercatat. | Otomatis |
| SYNC-MTG-05 | Batalkan meeting pada website setelah peserta tertaut ke Telegram. | Status meeting menjadi `cancelled` dan notifikasi pembatalan masuk ke chat peserta tepat satu kali. | Manual integrasi nyata |
| SYNC-AV-01 | Ubah availability sendiri di website, kemudian minta Hermes membaca availability dosen tersebut. | Tool Hermes/MCP mengembalikan slot terbaru dari backend yang sama. | Manual; memerlukan runtime Hermes |
| SYNC-ROOM-01 | Pilih ruang `TULT 0501` dari saran master data saat membuat meeting dan buka undangan bot. | Kedua kanal menampilkan ruang yang sama. | Otomatis + manual |
| SYNC-PENGUJI-01 | Gunakan baris NIM `1301220001` sebagai sumber peserta/agenda meeting. | Dosen pembimbing/penguji dan konteks agenda sesuai sheet. | Tertunda; belum ada importer/model penguji |
| SYNC-EMPTY-01 | Jalankan provisioning terhadap tiga tab yang kosong. | Tidak ada meeting, distribusi, atau availability fiktif yang dibuat. | Tertunda; belum ada importer |
| SYNC-SEC-01 | Akun Telegram lain mencoba merespons undangan milik `BBB`. | API menolak tindakan dan respons peserta tidak berubah. | Otomatis pada aturan otorisasi |
| SYNC-SEC-02 | Dosen yang bukan peserta mencari availability dosen lain. | Hanya status sibuk/tersedia yang terlihat; judul dan deskripsi agenda pribadi tidak bocor. | Manual keamanan |

## Test otomatis yang tersedia

Test berada di `apps/api/tests/test_api.py` dan memakai fixture `AAA` serta `BBB` yang diambil dari snapshot sheet. Skenario otomatis mencakup:

1. Impor dosen dan ruangan berjalan idempotent serta mempertahankan `User.id` yang sudah tertaut.
2. Challenge browser, kode dosen, OTP Telegram, polling status, dan session cookie menggunakan `User.id` yang sama.
3. `/daftar KODE` legacy tetap dapat diperiksa oleh website.
4. Identitas dan status kalender dibaca konsisten oleh bot dan web.
5. Meeting yang dibuat di web muncul sebagai undangan bot.
6. Respons bot mengubah detail meeting web.
7. Callback Telegram duplikat tidak menghasilkan event domain duplikat.

Jalankan dari folder `apps/api`:

```powershell
.\.venv\Scripts\python.exe -m pytest tests\test_api.py -q -p no:cacheprovider
```

Test otomatis tidak mengirim pesan ke Telegram asli, tidak mengubah Google Calendar, dan tidak menulis ke Google Sheet. Adapter Telegram diganti dengan fake client agar hasil deterministik.

## Bukti hasil test manual

Untuk setiap test manual, simpan waktu pengujian, kode dosen, ID meeting, screenshot web, screenshot pesan bot, status HTTP jika ada, dan hasil akhir `LULUS` atau `GAGAL`. Jangan menyimpan OAuth token, bot token, cookie session, client secret, atau link token sekali pakai di laporan.

## Kesimpulan kondisi sekarang

Alur inti web–backend–Telegram dapat diuji dua arah karena kedua kanal menggunakan database dan layanan domain yang sama. Master dosen dan ruangan kini dibaca otomatis dari workbook, divalidasi, di-upsert berdasarkan kode stabil, dan diaudit. Tab penguji, penjadwalan, distribusi, serta ketersediaan belum diimpor karena belum semuanya sesuai dengan domain meeting umum SiTa; data pada tab tersebut tidak dibuat-buat oleh importer.
