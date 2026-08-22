# Alur Fungsional dan Status

## Alur availability dosen pada M1

1. Dosen masuk menggunakan identitas kampus.
2. Dosen membuka halaman **Availability**.
3. Dosen memilih satu tanggal atau rentang tanggal.
4. Dosen menentukan jam mulai, jam selesai, dan durasi slot.
5. Dosen memilih namanya dan menandai slot tersedia atau tidak tersedia.
6. Sistem menyimpan perubahan hanya untuk dosen tersebut.
7. Dosen dapat mencari dosen lain berdasarkan nama atau kode dosen.
8. Dalam mode Gabungan, sistem menghitung jumlah dosen yang tersedia pada setiap slot.

Admin dapat melihat data yang sama dalam mode baca-saja. Availability manual merupakan sumber utama pada arsitektur inti.

Pada mode API, halaman availability memuat status koneksi kalender secara terpisah dari data inti. Heatmap gabungan memakai interval free/busy dan tidak membocorkan judul agenda dosen lain. Pemilik kalender dapat membuka detail agenda miliknya melalui endpoint terproteksi. Availability manual tetap dapat dipakai ketika kalender gagal atau belum terhubung.

## Alur membuat meeting pada M1

1. Dosen mengisi judul dan agenda meeting.
2. Dosen memilih tanggal, waktu, serta lokasi atau media meeting.
3. Dosen mencari peserta dari direktori berdasarkan nama atau kode.
4. Form menampilkan jumlah pola availability setiap calon peserta.
5. Untuk membandingkan slot gabungan, dosen membuka halaman **Availability** melalui tautan yang tersedia lalu kembali ke form.
6. Repository frontend memvalidasi input dasar dan menyimpan event serta peserta ke `localStorage` browser.
7. Status awal menjadi `collecting_responses`.
8. Backend menambahkan pekerjaan notifikasi Telegram; ketika seluruh peserta menerima, outbox juga menjadwalkan sinkronisasi Google atau Microsoft Teams Calendar sesuai provider aktif tiap akun.

Perbandingan heatmap peserta belum tertanam langsung di dalam form meeting. Integrasi tersebut dapat ditambahkan setelah alur dan kontrak availability production stabil.

## Alur membuat meeting target production

1. Frontend mengirim data meeting dan ID peserta ke backend.
2. Backend memvalidasi session, pembuat, peserta, waktu, ownership, dan permission.
3. Backend menyimpan meeting serta peserta dalam satu transaksi.
4. Backend menetapkan status awal sesuai aturan domain.
5. Outbox membuat pekerjaan notifikasi Telegram bagi peserta yang sudah menautkan akun.
6. Frontend membaca meeting tersimpan dari backend sebagai sumber kebenaran.

## Alur tracking meeting pada M1

Pembuat meeting dapat melihat:

- informasi meeting;
- daftar peserta;
- jumlah peserta yang menerima;
- jumlah peserta yang menolak;
- peserta yang belum merespons;
- status keseluruhan meeting.

Model M1 sudah menyimpan `createdAt` dan `updatedAt`, tetapi waktu perubahan terakhir belum ditampilkan pada UI detail atau kartu event.

Repository demo M1 masih menghitung status di browser berdasarkan respons peserta. Pada production, perhitungan ini wajib dipindahkan ke backend agar website dan Telegram memakai aturan yang sama.

## Tracking meeting target production

Selain informasi yang sudah tampil pada M1, UI production menampilkan waktu perubahan terakhir. Backend menghitung status, menyimpan `updated_at`, dan mengembalikan progres respons yang sama kepada website maupun bot Telegram.

## Alur merespons undangan target production

Respons dapat berasal dari website atau Telegram:

```mermaid
sequenceDiagram
    participant D as Dosen
    participant K as Website atau Bot Telegram
    participant B as Backend SiTa
    participant DB as Database

    D->>K: Pilih Terima atau Tidak Bisa
    K->>B: Kirim aksi dan identitas terverifikasi
    B->>B: Validasi peserta, meeting, dan idempotensi
    B->>DB: Simpan respons
    B->>DB: Hitung ulang status meeting
    B-->>K: Kembalikan status terbaru
    K-->>D: Tampilkan hasil
```

Respons yang diberikan melalui Telegram harus langsung terlihat saat website memuat ulang data yang sama.

Mode mock menyimpan respons di browser. Mode API menyimpan respons di database bersama; website dan Telegram menggunakan use case respons yang sama.

## Status meeting

### Status M1 yang sudah digunakan source

| Status source | Label UI | Arti |
|---|---|---|
| `collecting_responses` | Menunggu respons | Masih ada peserta yang belum menjawab. |
| `confirmed` | Diterima | Seluruh peserta yang diwajibkan sudah menerima. |
| `needs_attention` | Perlu ditinjau | Ada penolakan atau jadwal perlu diperbaiki. |

### Status target production

| Status | Arti |
|---|---|
| `draft` | Meeting masih disusun dan belum mengirim undangan. |
| `collecting_responses` | Undangan sudah aktif dan menunggu peserta. |
| `needs_attention` | Ada penolakan, konflik, atau perubahan yang perlu ditangani pembuat. |
| `confirmed` | Aturan konfirmasi terpenuhi dan meeting siap dilaksanakan. |
| `cancelled` | Meeting dibatalkan oleh pembuat yang berwenang. |

## Aturan perubahan status

- Membuat meeting tidak langsung berarti seluruh peserta menyetujui.
- Respons `pending` tidak boleh diubah menjadi `accepted` hanya karena notifikasi terkirim.
- Penolakan peserta membuat meeting `needs_attention` sampai pembuat memperbaiki jadwal atau peserta.
- Klik berulang pada tombol Telegram tidak menghasilkan respons duplikat.
- Kegagalan notifikasi tidak menghapus meeting atau respons yang sudah tersimpan.

## Alur Admin

Admin melihat dashboard, seluruh meeting, detail respons, direktori dosen, availability baca-saja, dan status integrasi. Admin tidak membuat respons atas nama dosen dan tidak mengubah availability dari halaman monitoring.
