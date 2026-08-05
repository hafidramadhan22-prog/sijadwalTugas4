# SiTa Web

SiTa adalah website tracking dan penjadwalan meeting untuk dosen Fakultas Informatika Telkom University. Dosen dapat mengelola availability, mencari waktu bersama, membuat meeting, mengundang dosen lain, dan memantau respons peserta.

Dalam rancangan production, SiTa mempunyai dua wadah yang memakai data serta aturan bisnis yang sama:

- **Website SiTa** untuk pengelolaan lengkap dan monitoring.
- **Satu bot Telegram SiTa** untuk undangan, respons, pengingat, dan tindakan cepat.

Backend dan database menjadi sumber kebenaran untuk website serta bot. UI Google/Microsoft Calendar yang masih ada pada demo diposisikan sebagai ekstensi opsional setelah alur web dan Telegram stabil.

## Status implementasi

Versi saat ini adalah **demo frontend M1** dengan dua role:

- **Dosen:** mengelola availability sendiri, membaca availability dosen lain, membandingkan beberapa dosen, membuat meeting, memilih peserta, dan merespons undangan.
- **Admin:** memantau meeting, availability, direktori dosen, dan status integrasi sesuai permission.

Data demo disimpan di `localStorage`. Belum ada backend bersama atau pesan Telegram nyata. Status koneksi kalender pada UI tetap berupa simulasi opsional dan diberi label secara jelas.

## Dokumentasi arsitektur

Mulai dari [indeks dokumentasi](./docs/README.md), kemudian baca:

1. [Konsep produk](./docs/01-KONSEP-PRODUK.md)
2. [Arsitektur website](./docs/02-ARSITEKTUR-WEB.md)
3. [Struktur project](./docs/03-STRUKTUR-PROJECT.md)
4. [Alur dan status](./docs/04-ALUR-DAN-STATUS.md)
5. [Kontrak integrasi](./docs/05-KONTRAK-INTEGRASI.md)
6. [Roadmap implementasi](./docs/06-ROADMAP.md)
7. [Pemetaan modul dan kepemilikan data](./docs/07-PEMETAAN-MODUL-DAN-DATA.md)
8. [Arsitektur satu bot Telegram](./docs/08-ARSITEKTUR-BOT-TELEGRAM.md)

## Menjalankan aplikasi

Kebutuhan minimum: Node.js 20 LTS dan npm 10.

```powershell
cd C:\sijadwal\apps\web
Copy-Item .env.example .env
npm install
npm run dev
```

Buka URL yang ditampilkan Vite, biasanya `http://localhost:5173`. Pilih **Dosen** atau **Admin** pada halaman login demo tanpa password.

Jika dependency dan `.env` sudah tersedia:

```powershell
cd C:\sijadwal\apps\web
npm run dev
```

## Alur demo dosen

1. Masuk sebagai Dosen.
2. Buka **Availability**.
3. Gunakan tombol **Pilih tanggal**, lalu atur jam dan durasi slot 30 menit sampai 6 jam.
4. Pilih nama sendiri untuk mengubah slot atau pilih beberapa dosen pada mode **Gabungan**.
5. Buka **Buat Event**, isi agenda, waktu, lokasi, dan cari peserta berdasarkan nama atau kode dosen maksimal tiga karakter.
6. Buat meeting dan pantau respons peserta.
7. Terima atau tolak undangan melalui halaman **Undangan**.
8. Setelah meeting diterima, lihat tracking status dan preview integrasi opsional yang tersedia pada demo.

## Struktur source

```text
src/
|-- app/                   router dan layout aplikasi
|-- features/
|   |-- admin/             monitoring untuk role Admin
|   |-- auth/              session, role, permission, dan guard
|   |-- availability/      availability individu dan gabungan
|   |-- integrations/      satu bot Telegram dan ekstensi kalender opsional
|   |-- meetings/          meeting, peserta, undangan, dan respons
|   |-- profile/           identitas dan koneksi akun dosen
|   `-- public/            login, 403, dan 404
|-- mocks/                 fixture khusus mode demo
|-- shared/                API client, UI generik, config, utilitas, dan tipe bersama
|-- test/                  test role, route, availability, meeting, Telegram, dan kalender
|-- index.css
`-- main.tsx
```

Batas tiap folder dan aturan dependensinya dijelaskan pada [Struktur Project](./docs/03-STRUKTUR-PROJECT.md).

## Environment frontend

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
```

Path auth, Telegram, dan kalender opsional boleh kosong pada mode demo. Jangan menyimpan client secret OAuth, token bot, password database, atau key enkripsi pada environment Vite karena nilainya dapat dibaca dari browser.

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
- `/lecturer/availability`
- `/lecturer/profile`

Admin:

- `/admin/dashboard`
- `/admin/events`
- `/admin/events/:id`
- `/admin/availability`
- `/admin/users`
- `/admin/integrations`

Route guard frontend membantu UX, tetapi backend production tetap wajib memvalidasi session, role, ownership, dan permission pada setiap operasi.
