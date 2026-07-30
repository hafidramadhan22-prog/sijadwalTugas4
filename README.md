# SIJADWAL-AI

Sistem penjadwalan terintegrasi Fakultas Informatika, Telkom University — Judul 3 (penjadwalan sidang), Judul 4 (mesin penjadwalan struktural), Judul 8 (input layer & calendar sync) sebagai **satu sistem** untuk dosen.

> Dikerjakan tim KP 2026 (7 mahasiswa, 3 kelompok), diteruskan mahasiswa Computing Project / maintainer. Semua keputusan tercatat di `docs/DEVELOPMENT_PLAN.md` — **jangan menyimpang diam-diam.**

## Status per fase

| Fase | Isi | Status |
|---|---|---|
| M0 | Scaffold repo + environment dev | 🔄 berjalan |
| M1 | Input layer: form availability + Telegram bot (ekstraksi) | ⬜ |
| M2 | Import data SiPProp (PDF → CSV → DB) | ⬜ |
| M3 | Mesin penjadwalan (CP-SAT) | ⬜ |
| M4 | Penjadwalan sidang (KK match + load balancing) | ⬜ |
| M5 | Calendar OAuth sync + orkestrasi n8n penuh | ⬜ |
| M6 | Testing, ukur success criteria, handover docs | ⬜ |

## Quick start (dev laptop)

```bash
cp .env.example .env          # isi kredensial
docker compose up -d           # postgres + n8n
ollama pull hermes3           # LLM lokal (native di laptop)
# apps/web, apps/api, apps/solver: lihat README di masing-masing folder
```

> `apps/web` kini memiliki frontend **prototype berbasis mock** untuk tiga role.
> Ini belum menandakan integrasi API, solver, OAuth, email/ICS, atau milestone
> produk selesai. Petunjuk lokal dan batas integrasi ada di `apps/web/README.md`.

## Lingkungan

| Env | Lokasi | Catatan |
|---|---|---|
| dev | Laptop masing-masing (8–16GB) | Ollama native, polling (bukan webhook) |
| staging | Azure for Students VPS | n8n self-hosted; endpoint publik |
| prod | Server on-prem FIF (menunggu dana proposal) | Migrasi HARUS mudah — semuanya Docker |

## Layout repo

```
apps/web      React+Vite+TS — form availability ala crab.fit, OAuth connect, dashboard koordinator
apps/api      FastAPI — OAuth flow, ekstraksi jadwal (Hermes3/rule-based), availability API
apps/solver   FastAPI + OR-Tools CP-SAT — mesin penjadwalan (Judul 4, di-extend Judul 3)
workflows/    Export JSON workflow n8n (di-version-control di sini)
packages/     Skema & util bersama
infra/        Catatan deploy, budget RAM, migrasi server
docs/         SATU set dokumen untuk seluruh sistem — lihat indeks di bawah
```

## Indeks docs

| Dokumen | Isi |
|---|---|
| [DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) | Single source of truth keputusan + **changelog versi** |
| [SPEC.md](docs/SPEC.md) | SRS: FR per modul (FR-J8/J4/J3/P) + MoSCoW + acceptance criteria |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Teknik murni: topology, sequence, skema DB, resource budget |
| [Arsitektur Website](docs/arsitektur-website/README.md) | Arsitektur, keamanan, integrasi, operasional, dan roadmap khusus `apps/web` |
| [TECH_STACK.md](docs/TECH_STACK.md) | Stack per layer + tabel teknologi yang ditolak |
| [USER_JOURNEY.md](docs/USER_JOURNEY.md) | Journey per aktor, traceable ke FR & demo case |
| [DEMO_CASES.md](docs/DEMO_CASES.md) | Requirement sebagai cerita + copywriting verbatim |
| [RAG_CORPUS_SOURCES.md](docs/RAG_CORPUS_SOURCES.md) | Sumber konten (minimal untuk project ini) |
| [DOC_STANDARD.md](docs/DOC_STANDARD.md) | Standar isi tiap dokumen |
| [JUDUL4_SCHEDULING_STRUKTURAL.md](docs/JUDUL4_SCHEDULING_STRUKTURAL.md) | Dokumen pendamping fokus J4; bukan sumber keputusan baru |

## Prinsip (ringkas — lengkapnya di CLAUDE.md)

On-premise untuk semua komponen AI · LLM hanya NLU, penjadwalan = solver deterministik · SiPProp = single source of truth data dosen · zero double booking = hard constraint · human-in-the-loop sebelum commit apa pun atas nama dosen · setiap perubahan keputusan = entri changelog.

## Etika & lisensi

Data dosen bersifat pribadi; scope kalender minimum, token terenkripsi, audit log wajib. Lisensi: internal FIF Tel-U (tentukan bersama pembimbing).
