# apps/web — SIJADWAL-AI

Frontend React + Vite + TypeScript + Tailwind untuk SIJADWAL-AI Fakultas
Informatika, Telkom University.

Dokumentasi arsitektur lengkap tersedia di
[`docs/arsitektur-website`](../../docs/arsitektur-website/README.md).

Fase aktif adalah **M1**:

- login/identitas kampus;
- penautan Telegram satu kali;
- dashboard dosen;
- form ketersediaan mingguan ala crab.fit.

Fitur solver, sidang, kalender OAuth, dan administrasi lengkap tetap tersedia
sebagai prototype ber-feature-flag, tetapi default tidak ditampilkan sebagai
fitur aktif.

## Requirement

- Node.js 20 LTS atau lebih baru.
- npm 10 atau lebih baru.

## Menjalankan mode demo lokal

PowerShell:

```powershell
cd C:\sijadwal\apps\web
Copy-Item .env.example .env
npm install
npm run dev
```

Buka URL yang dicetak Vite, default `http://localhost:5173`.

Mode demo menyediakan akun generik Dosen, Koordinator, dan Admin. Hanya
permukaan M1 yang aktif secara default. Gunakan token berikut untuk mencoba
penautan Telegram:

```text
http://localhost:5173/link/telegram?token=demo-link-valid
```

Variasi edge case demo:

- `demo-link-expired`
- `demo-link-used`
- `demo-link-conflict`

## Environment variables

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
VITE_ENABLE_FUTURE_WORKSPACES=false
VITE_ENABLE_TIME_PREFERENCE=false
```

- `VITE_USE_MOCK_API=true` mengaktifkan fixture/localStorage secara eksplisit.
- Jika variable tersebut tidak diisi, build memakai mode API dan tidak
  mempercayai role dari localStorage.
- `VITE_ENABLE_FUTURE_WORKSPACES=true` hanya untuk melihat prototype M3–M5.
- `VITE_ENABLE_TIME_PREFERENCE=true` hanya dipakai setelah kontrak
  `dosen_preferensi` tersedia.
- Path OAuth, magic-link, logout, dan Telegram dibiarkan kosong sampai kontrak
  OpenAPI J8 dikunci. Frontend akan menampilkan pesan konfigurasi yang aman,
  bukan membuat endpoint spekulatif.

Jangan menaruh OAuth secret, token bot, SMTP secret, atau credential database
di variable Vite. Semua variable frontend dapat dilihat pengguna.

## Pemeriksaan kualitas

```powershell
npm run lint
npm run test
npm run build
```

## Route M1

Publik:

- `/login`
- `/link/telegram?token=...`
- `/403`

Dosen:

- `/lecturer/dashboard`
- `/lecturer/availability`
- `/lecturer/profile`

Koordinator dan Admin tetap mempunyai dashboard role, tetapi pada M1 berisi
status milestone yang jujur. Route prototype lanjutan berada di balik
`VITE_ENABLE_FUTURE_WORKSPACES`.

## Batas keamanan

- Browser hanya memanggil `apps/api`; tidak memanggil Hermes Agent, solver,
  atau database secara langsung.
- Hermes Agent adalah gateway/orchestrator tipis. Penjadwalan tetap dilakukan
  CP-SAT secara deterministik.
- Route guard frontend hanya untuk UX. API tetap wajib memvalidasi identity,
  ownership, role, conflict, approval, dan audit.
- Role production berasal dari `/me`, bukan pilihan pengguna.
- Judul kalender tidak pernah ditampilkan. Pada M5 judul dibaca untuk
  klasifikasi, disimpan terenkripsi, dan dihapus ketika koneksi kalender
  dicabut.

## Aset brand

Taruh aset resmi yang sudah disetujui pada
`public/brand/telkom-university-logo.svg`. Selama aset resmi belum tersedia,
aplikasi memakai text lockup dan token warna provisional.
