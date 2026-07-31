# Frontend SiTa

Frontend React, Vite, TypeScript, dan Tailwind untuk demo SiTa Fakultas Informatika Telkom University.

Versi ini sengaja disederhanakan menjadi dua role:

- **Dosen** membuat event, menambahkan peserta, menjawab undangan, dan melihat preview kalender setelah event diterima.
- **Admin** memantau seluruh event, data dosen, dan status integrasi.

Seluruh alur masih berupa demo frontend. Data disimpan pada `localStorage`; tidak ada undangan, pesan Telegram, atau event kalender yang benar-benar dikirim.

## Menjalankan aplikasi

Requirement: Node.js 20 LTS atau lebih baru dan npm 10 atau lebih baru.

```powershell
cd C:\sijadwal\apps\web
Copy-Item .env.example .env
npm install
npm run dev
```

Buka URL yang dicetak Vite, biasanya `http://localhost:5173`. Pada halaman masuk, pilih **Dosen** atau **Admin** tanpa memasukkan password.

Jika dependensi sudah pernah dipasang dan file `.env` sudah tersedia, cukup jalankan:

```powershell
cd C:\sijadwal\apps\web
npm run dev
```

## Alur demo Dosen

1. Pilih **Masuk sebagai Dosen**.
2. Buka **Buat Event**.
3. Isi nama, agenda, tanggal, jam, dan lokasi.
4. Pilih dosen dari daftar atau tambahkan nama dan email peserta.
5. Buat event, lalu gunakan **Simulasikan peserta menerima** pada detail event.
6. Setelah semua peserta menerima, preview kalender menampilkan judul, waktu, lokasi, peserta, dan deskripsi agenda.

Halaman **Undangan** juga memiliki tombol **Terima** dan **Tidak Bisa** untuk mencoba alur dari sisi peserta.

## Integrasi yang belum aktif

Tombol Google Calendar dan Microsoft Calendar sengaja dinonaktifkan. Integrasi asli memerlukan backend, OAuth, serta izin kalender dan tidak dibuat pada demo frontend ini. Bot Telegram juga baru ditampilkan sebagai rancangan satu bot untuk seluruh pengguna.

## Environment

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
```

Path auth dan Telegram boleh dibiarkan kosong pada demo. Jangan menyimpan OAuth secret, token bot, SMTP secret, atau credential database di variable Vite karena seluruh variable frontend dapat dilihat pengguna.

## Pemeriksaan kualitas

```powershell
npm run lint
npm run test
npm run build
```

## Route aktif

Publik:

- `/login`
- `/link/telegram?token=demo-link-valid`
- `/403`

Dosen:

- `/lecturer/dashboard`
- `/lecturer/events`
- `/lecturer/events/new`
- `/lecturer/events/:id`
- `/lecturer/invitations`
- `/lecturer/profile`

Admin:

- `/admin/dashboard`
- `/admin/events`
- `/admin/events/:id`
- `/admin/users`
- `/admin/integrations`

Route guard frontend membantu UX demo. Pada produksi, backend tetap harus memvalidasi identitas, role, ownership, dan izin setiap operasi.
