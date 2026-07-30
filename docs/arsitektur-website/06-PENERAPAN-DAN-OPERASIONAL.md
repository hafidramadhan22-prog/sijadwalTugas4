# 06. Penerapan dan Operasional

## Lingkungan

| Lingkungan | Mode data | Tujuan |
|---|---|---|
| Lokal demo | Mock eksplisit | Pengembangan UI tanpa backend |
| Lokal integrasi | API lokal | Pengembangan kontrak end-to-end |
| Staging | API staging dan data uji | UAT, security, dan integrasi |
| Produksi | API produksi | Penggunaan resmi |

## Variable frontend

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=true
VITE_ENABLE_FUTURE_WORKSPACES=false
VITE_ENABLE_TIME_PREFERENCE=false
```

Path auth dan Telegram ditambahkan melalui variable yang sudah disediakan di
`apps/web/.env.example`. Nilai baru harus didokumentasikan dan tidak boleh
berisi secret.

Nilai aman produksi:

- `VITE_USE_MOCK_API=false`;
- `VITE_ENABLE_FUTURE_WORKSPACES=false` sampai milestone disetujui;
- `VITE_ENABLE_TIME_PREFERENCE=false` sampai kontrak data tersedia.

## Build dan pemeriksaan

```powershell
cd apps/web
npm ci
npm run lint
npm run test
npm run build
```

Artifact pada `dist/` bersifat statis. Deployment disarankan memakai origin
yang sama atau reverse proxy terkontrol ke API agar kebijakan cookie, CORS,
dan CSRF lebih sederhana.

## Alur rilis

```mermaid
flowchart LR
    C[Commit] --> CI[Lint, test, build]
    CI --> P[Preview]
    P --> S[Staging]
    S --> U[UAT dan security gate]
    U --> R[Persetujuan rilis]
    R --> PROD[Produksi]
```

Setiap rilis mempunyai commit SHA, daftar perubahan, konfigurasi feature flag,
hasil migrasi, dan langkah rollback.

## Observability

Frontend mencatat telemetry minimum tanpa data sensitif:

- waktu muat dan error render;
- kegagalan request per endpoint dan status;
- request ID dari backend;
- versi frontend/commit SHA;
- feature flag aktif;
- browser dan viewport secara agregat.

Token, cookie, judul kalender, isi jadwal privat, dan data identity penuh tidak
boleh masuk log client.

## Penanganan kegagalan

| Kondisi | Respons UI |
|---|---|
| API tidak tersedia | Pesan gangguan, tombol coba lagi, data form tetap aman |
| Sesi berakhir | Arahkan login tanpa loop redirect |
| `403` | Halaman akses ditolak dan navigasi aman |
| Konflik versi | Muat data terbaru dan minta pengguna meninjau |
| Penyimpanan gagal | Jangan tampilkan status sukses; pertahankan draft |
| Feature flag salah | Fail closed dan sembunyikan fitur belum siap |

## Backup dan pemulihan

Frontend statis dipulihkan dengan redeploy commit sebelumnya. Data bisnis
dipulihkan melalui prosedur backend/database. Rollback UI tidak boleh dilakukan
jika membutuhkan kontrak API lama yang sudah tidak kompatibel tanpa strategi
versioning.

## Runbook ringkas

1. Identifikasi commit dan environment terdampak.
2. Periksa health API dan request ID contoh.
3. Periksa konfigurasi feature flag.
4. Tentukan apakah masalah ada pada UI, kontrak, auth, atau data.
5. Rollback artifact jika aman; jangan mengubah data secara manual dari browser.
6. Catat insiden, dampak, perbaikan, dan tindakan pencegahan.
