# Arsitektur Website SIJADWAL-AI

Folder ini menjelaskan arsitektur khusus aplikasi web SIJADWAL-AI dalam bahasa
Indonesia. Dokumen mengikuti implementasi pada `apps/web` dan keputusan M1:
identitas kampus, penautan Telegram, dashboard dosen, dan pengisian
ketersediaan mingguan.

## Status

| Area | Status |
|---|---|
| Login dan identitas kampus | Aktif pada M1 melalui adapter API atau mode demo eksplisit |
| Penautan akun Telegram | Aktif pada M1 melalui token sekali pakai |
| Dashboard dan ketersediaan dosen | Aktif pada M1 |
| Ruang kerja koordinator dan admin | Shell role tersedia; fitur lanjutan mengikuti milestone |
| Solver, approval, sinkronisasi kalender | Prototype di balik feature flag sampai M3-M5 |
| Otorisasi produksi | Wajib dilakukan API; guard frontend hanya membantu UX |

## Urutan baca

1. [Konteks dan ruang lingkup](01-KONTEKS-DAN-RUANG-LINGKUP.md)
2. [Arsitektur sistem](02-ARSITEKTUR-SISTEM.md)
3. [Arsitektur frontend](03-ARSITEKTUR-FRONTEND.md)
4. [Integrasi API](04-INTEGRASI-API.md)
5. [Keamanan dan RBAC](05-KEAMANAN-DAN-RBAC.md)
6. [Penerapan dan operasional](06-PENERAPAN-DAN-OPERASIONAL.md)
7. [Pengujian dan kualitas](07-PENGUJIAN-DAN-KUALITAS.md)
8. [Rencana implementasi](08-RENCANA-IMPLEMENTASI.md)

## Ringkasan arsitektur

```mermaid
flowchart LR
    U[Pengguna web] --> W[React + Vite]
    W -->|HTTPS dan cookie sesi| A[FastAPI apps/api]
    A --> DB[(PostgreSQL)]
    A --> H[Hermes Agent]
    A --> S[CP-SAT Solver]
    A --> T[Telegram]
    A --> C[Provider kalender]
    H -->|Orkestrasi, bukan keputusan jadwal| A
    S -->|Hasil deterministik| A
```

Browser tidak mengakses database, Hermes Agent, solver, Telegram, atau provider
kalender secara langsung. Semua operasi melewati `apps/api`.

## Hubungan dengan dokumen utama

- `docs/DEVELOPMENT_PLAN.md` tetap menjadi sumber keputusan milestone.
- `docs/SPEC.md` tetap menjadi sumber kebutuhan fungsional.
- `docs/ARCHITECTURE.md` menjelaskan arsitektur sistem secara menyeluruh.
- Folder ini menjadi panduan implementasi dan integrasi khusus website.

Jika dokumen lama masih menyebut n8n atau Hermes3 sebagai orkestrator utama,
gunakan keputusan terbaru: **Hermes Agent adalah orkestrator/gateway tipis** dan
**CP-SAT tetap menjadi mesin penjadwalan deterministik**. Perubahan keputusan
lintas sistem tetap harus dicatat pada changelog `DEVELOPMENT_PLAN.md`.
