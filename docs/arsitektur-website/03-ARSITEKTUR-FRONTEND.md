# 03. Arsitektur Frontend

## Stack

- React 18 dan TypeScript;
- Vite 6;
- React Router 6;
- Tailwind CSS;
- Lucide untuk ikon;
- Vitest dan Testing Library.

## Struktur tanggung jawab

```text
src/
├── components/    komponen UI dan guard
├── config/        role, permission, route, dan feature flag
├── features/      modul bisnis per fitur
├── lib/           client API dan utilitas
├── pages/         halaman yang dipetakan ke route
├── test/          setup dan helper pengujian
└── App.tsx        komposisi route
```

Nama folder aktual dapat berkembang, tetapi batas tanggung jawab harus tetap:
komponen presentasi tidak melakukan keputusan bisnis, dan akses jaringan
dipusatkan pada adapter/client.

## Topologi route

### Publik

- `/`
- `/login`
- `/link/telegram`
- `/403`

### Dosen

- `/lecturer/dashboard`
- `/lecturer/availability`
- `/lecturer/profile`
- undangan dan jadwal tersedia setelah milestone M5

### Koordinator

- `/coordinator/dashboard`
- `/coordinator/requests`
- `/coordinator/requests/new`
- `/coordinator/requests/:id`
- `/coordinator/results`
- `/coordinator/relaxation`
- `/coordinator/approval`
- `/coordinator/calendar`
- `/coordinator/audit`

Route koordinator lanjutan tetap di balik feature flag sampai milestone M3-M5.

### Admin

- `/admin/dashboard`
- `/admin/users`
- `/admin/roles`
- `/admin/settings`
- `/admin/academic-periods`
- `/admin/integrations`
- `/admin/audit-logs`
- `/admin/system-status`

Route admin lengkap mengikuti M5 atau pasca-MVP. Alias lama seperti
`/dashboard`, `/availability`, dan `/requests/...` boleh dipertahankan sebagai
redirect, bukan sebagai sumber konfigurasi baru.

## State dan data

1. State server diambil melalui adapter API.
2. State form disimpan lokal selama pengguna mengedit.
3. Sesudah penyimpanan berhasil, UI memakai respons server sebagai snapshot
   terbaru.
4. Data role produksi tidak boleh dibaca dari localStorage.
5. localStorage hanya boleh menyimpan fixture ketika
   `VITE_USE_MOCK_API=true`.

## Ketersediaan mingguan

- grid default 30 menit;
- rentang kerja default 07.00-18.00 WIB;
- dapat digunakan dengan klik, drag, keyboard, dan perangkat sentuh;
- UI mencegah rentang tidak valid, tetapi backend tetap memvalidasi ulang;
- penyimpanan mengirim minggu target dan kumpulan slot milik pengguna aktif.

## Sistem desain

- gunakan token warna Telkom University yang konsisten;
- merah menjadi warna aksi/brand, bukan satu-satunya penanda status;
- status selalu memiliki teks atau ikon, tidak hanya warna;
- sapaan dashboard berasal dari identity yang aktif, tanpa nama dosen hardcode;
- komponen role memakai struktur visual konsisten;
- loading, kosong, sukses, dan error harus mempunyai state yang eksplisit.

## Aksesibilitas

- semua kontrol dapat dicapai dengan keyboard;
- fokus terlihat jelas;
- label form terhubung dengan input;
- rasio kontras memenuhi WCAG AA;
- dialog mengunci fokus dan dapat ditutup dengan aman;
- animasi menghormati `prefers-reduced-motion`;
- layout diuji pada viewport mobile, tablet, dan desktop.

## Aturan guard

Route guard memeriksa:

1. apakah sesi sudah dimuat;
2. apakah pengguna terautentikasi;
3. apakah role memiliki permission;
4. apakah fitur milestone diaktifkan.

Guard hanya mengatur pengalaman pengguna. API tetap harus menolak request yang
tidak sah walaupun route dibuka secara manual.
