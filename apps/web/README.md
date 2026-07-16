# apps/web — Frontend prototype

Frontend React + Vite + TypeScript + Tailwind untuk prototype tiga role
SIJADWAL-AI. Data dan authentication lokal masih mock; authorization production
harus divalidasi kembali oleh `apps/api`.

## Requirement

- Node.js 20 LTS atau lebih baru.
- npm 10 atau lebih baru.

## Install dan jalankan

```bash
cd apps/web
npm install
copy .env.example .env
npm run dev
```

Buka URL yang dicetak Vite (default `http://localhost:5173`). Halaman login
menyediakan akun demo Dosen, Koordinator, dan Admin. Sesi mock disimpan di
localStorage dan dapat dihapus melalui tombol **Keluar**.

## Environment variables

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
```

- `VITE_USE_MOCK_API=true`: memakai fixtures dan localStorage.
- `VITE_USE_MOCK_API=false`: memakai kontrak endpoint FastAPI melalui service
  adapter. Endpoint production belum tersedia pada repository saat ini.

Jangan menaruh secret OAuth, SMTP, atau database pada variable Vite karena
semua value frontend dapat terlihat pengguna.

## Test, lint, dan build

```bash
npm run lint
npm run test
npm run build
```

## Route

### Publik dan alias

- `/login`, `/403`
- `/dashboard`, `/availability`, `/requests/new`, `/requests/:id/*`

Alias tetap melewati role guard dan diarahkan ke permukaan role yang sesuai.

### Dosen

- `/lecturer/dashboard`
- `/lecturer/availability`
- `/lecturer/invitations`
- `/lecturer/invitations/:id`
- `/lecturer/schedule`
- `/lecturer/profile`

### Koordinator

- `/coordinator/dashboard`
- `/coordinator/requests`
- `/coordinator/requests/new`
- `/coordinator/requests/:id`
- `/coordinator/requests/:id/results`
- `/coordinator/requests/:id/relaxation`
- `/coordinator/requests/:id/approval`
- `/coordinator/calendar`
- `/coordinator/audit`

### Admin

- `/admin/dashboard`
- `/admin/users`, `/admin/users/:id`
- `/admin/roles`, `/admin/settings`, `/admin/academic-periods`
- `/admin/integrations`, `/admin/audit-logs`, `/admin/system-status`

## Aset brand

Taruh aset resmi yang sudah disetujui pada
`public/brand/telkom-university-logo.svg`. Petunjuk provenance ada di
`public/brand/README.md`. Selama aset belum ada, aplikasi memakai text lockup
aman. Token merah/putih saat ini provisional dan bukan klaim warna resmi.

## Batas integrasi backend

Belum tersedia: OAuth/magic link production, persistence PostgreSQL, agregasi
availability, solver CP-SAT, n8n handoff, audit persistence, monitoring, email,
dan ICS. Frontend tidak menghitung jadwal; fixtures hasil solver berada pada
`src/mocks` dan adapter yang dapat diganti berada pada `src/services`.

Endpoint yang diharapkan diringkas dalam
`docs/JUDUL4_SCHEDULING_STRUKTURAL.md` §9. Backend wajib memvalidasi identity,
ownership, permission, status transition, conflict, dan human-in-the-loop untuk
setiap tindakan sensitif.
