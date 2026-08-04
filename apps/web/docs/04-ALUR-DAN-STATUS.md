# Alur Fungsional dan Status

## Alur availability dosen

1. Dosen membuka halaman Availability.
2. Dosen memilih satu tanggal atau rentang tanggal.
3. Dosen mengatur jam mulai, jam selesai, dan durasi slot 30 menit sampai 6 jam.
4. Dosen memilih namanya dan menandai slot tersedia atau tidak tersedia.
5. Sistem menyimpan perubahan sebagai pengecualian tanggal terhadap pola mingguan.
6. Dosen dapat memilih beberapa dosen pada mode Gabungan.
7. Sistem hanya menampilkan jumlah dosen yang tersedia pada setiap slot, tanpa menampilkan judul agenda pribadi.

Jika kalender terhubung, backend menggabungkan availability manual dengan status free/busy. Aturan prioritas yang disarankan:

```text
busy dari kalender > override manual tidak tersedia > override manual tersedia > pola mingguan
```

Dosen tidak boleh menandai tersedia pada waktu yang sudah busy dari kalender tanpa peringatan dan konfirmasi eksplisit.

## Alur pembuatan meeting

1. Pembuat mengisi nama meeting dan agenda.
2. Pembuat memilih peserta dari direktori dosen.
3. Pembuat melihat availability gabungan peserta.
4. Pembuat memilih waktu dan lokasi/media.
5. Backend membuat meeting dan undangan dalam satu transaksi.
6. Outbox membuat pekerjaan notifikasi untuk website dan satu bot Telegram.
7. Peserta merespons melalui website atau Telegram.
8. Backend memperbarui respons yang sama, terlepas dari kanal yang digunakan.
9. Jika aturan konfirmasi terpenuhi, backend mengubah status meeting menjadi `confirmed`.
10. Worker membuat atau memperbarui event pada kalender dosen yang sudah memberi izin.

## Status meeting

### Status M1 yang sudah ada

| Status source | Label UI | Arti |
|---|---|---|
| `collecting_responses` | Menunggu respons | Masih ada peserta yang belum menjawab. |
| `confirmed` | Diterima | Seluruh peserta yang diwajibkan sudah menerima. |
| `needs_attention` | Perlu ditinjau | Ada peserta menolak atau jadwal perlu diperbaiki. |

### Status target

| Status | Arti |
|---|---|
| `draft` | Meeting belum dikirim. |
| `collecting_responses` | Undangan sudah dikirim dan menunggu jawaban. |
| `needs_attention` | Ada penolakan, konflik, atau kegagalan sinkronisasi penting. |
| `confirmed` | Meeting final dan siap disinkronkan. |
| `cancelled` | Meeting dibatalkan oleh pembuat. |

Sinkronisasi kalender sebaiknya memiliki status terpisah seperti `not_requested`, `queued`, `synced`, dan `failed`. Kegagalan kalender tidak boleh diam-diam mengubah respons peserta.

## Alur satu bot Telegram

```mermaid
sequenceDiagram
    participant D as Dosen
    participant T as Bot Telegram SiTa
    participant B as Backend SiTa
    participant W as Website SiTa

    D->>T: Tekan Terima undangan
    T->>B: Webhook + update_id + aksi
    B->>B: Verifikasi tautan dan permission
    B->>B: Simpan respons meeting
    B-->>T: Hasil terbaru
    T-->>D: Meeting berhasil diterima
    W->>B: Muat daftar undangan
    B-->>W: Respons sudah diterima
```

Bot tidak mengambil keputusan role dari username Telegram. Identitas diperoleh dari hasil penautan yang sudah diverifikasi melalui akun kampus.

## Alur Admin

Admin melihat ringkasan meeting, direktori dosen, status penautan, dan error integrasi. Admin tidak menekan respons undangan atas nama dosen dan tidak mengubah availability dosen dari halaman monitoring.
