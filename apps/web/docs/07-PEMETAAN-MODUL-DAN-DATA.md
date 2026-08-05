# Pemetaan Modul dan Kepemilikan Data

Dokumen ini memastikan website dan satu bot Telegram tidak berkembang menjadi dua sistem yang memiliki data berbeda.

## Prinsip utama

```text
Dosen ----------------> Website SiTa -----+
  |                                        |
  `------------------> Bot Telegram -------+--> Backend SiTa --> Database SiTa

Admin ----------------> Website SiTa -----+
```

- Website dan Telegram adalah kanal interaksi.
- Backend adalah pemilik use case, validasi, dan otorisasi.
- Database SiTa adalah sumber kebenaran.
- Bot Telegram tidak mempunyai database meeting atau availability sendiri.
- Kalender eksternal, jika dipakai, berada di luar alur inti sebagai adapter opsional.

## Kepemilikan data

| Data | Pemilik production | Modul frontend | Catatan |
|---|---|---|---|
| Identitas dan role | Identity backend | `features/auth` | Role Dosen dan Admin. |
| Direktori dosen | Lecturer Directory backend | fixture M1, lalu API | Nama, email, kode, program studi, status. |
| Availability | Availability backend | `features/availability` | Hanya pemilik dapat mengubah. |
| Meeting | Meeting backend | `features/meetings` | Pembuat mengelola meeting miliknya. |
| Peserta dan respons | Meeting/Invitation backend | `features/meetings` | Website dan bot mengubah record yang sama. |
| Tautan Telegram | Telegram Integration backend | `features/integrations/telegram` | Menghubungkan identitas kampus dan Telegram. |
| Notifikasi dan pengingat | Notification/Outbox backend | Ditampilkan oleh web/bot | Dapat dicoba ulang. |
| Audit | Audit backend | Admin membaca ringkasan | Tidak dapat diedit frontend. |

## Kemampuan setiap kanal

| Kemampuan | Website Dosen | Bot Telegram | Website Admin |
|---|---:|---:|---:|
| Mengatur availability sendiri | Ya | Opsional, tindakan terbatas | Tidak |
| Mencari availability dosen | Ya | Ringkasan opsional | Baca-saja |
| Membuat meeting | Ya | Tidak pada tahap awal | Tidak |
| Melihat meeting dan agenda | Ya | Ya | Ya, sesuai permission |
| Menerima/menolak undangan | Ya | Ya | Tidak |
| Melihat tracking respons | Ya | Ringkasan | Ya |
| Mengelola tautan Telegram | Ya | Memulai proses tautan | Monitoring |

## Batas domain

### Auth

Menentukan identitas, session, role, dan permission. Auth tidak menghitung status meeting.

### Availability

Menyimpan pola dan perubahan waktu tersedia. Availability tidak menyimpan respons undangan.

### Meeting

Menyimpan agenda, jadwal, peserta, respons, dan status. Meeting tidak mengirim Telegram secara langsung; meeting menulis event ke outbox.

### Telegram Integration

Menerjemahkan webhook atau callback menjadi command backend terautentikasi. Integrasi ini tidak memiliki aturan status meeting sendiri.

### Admin

Menyajikan monitoring lintas domain sesuai permission. Admin bukan pemilik data dosen.

## Alur data meeting lintas kanal

1. Dosen membuat meeting dari website.
2. Backend menyimpan meeting dan peserta.
3. Backend menulis `meeting.created` ke outbox.
4. Worker mengirim undangan melalui satu bot Telegram.
5. Peserta menekan Terima atau Tidak Bisa.
6. Webhook memanggil use case respons backend.
7. Backend menyimpan respons dan menghitung ulang status meeting.
8. Website membaca status terbaru dari backend yang sama.

## Pemetaan source M1

| Area | Source utama |
|---|---|
| Router dan guard | `src/app/` |
| Auth/RBAC | `src/features/auth/` dan `src/shared/config/access.ts` |
| Availability | `src/features/availability/` |
| Meeting dan undangan | `src/features/meetings/` |
| Telegram | `src/features/integrations/telegram/` |
| Admin | `src/features/admin/` |
| Data demo | `src/mocks/` dan repository berbasis `localStorage` |

Service kalender yang masih ada pada M1 adalah ekstensi demo dan tidak membaca kalender nyata. Secara folder service ini sudah dipisahkan, tetapi halaman availability masih memuatnya langsung dan beberapa UI meeting menampilkan preview kalender. Pada target production, kalender tidak menjadi dependency wajib untuk meeting, availability, atau Telegram; kegagalan kalender harus ditangani terpisah dari data inti.
