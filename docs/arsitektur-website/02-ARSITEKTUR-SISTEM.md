# 02. Arsitektur Sistem

## Topologi logis

```mermaid
flowchart TB
    subgraph Client
        B[Browser]
        W[apps/web]
    end

    subgraph Application
        API[apps/api - FastAPI]
        H[Hermes Agent]
        SOL[apps/solver - CP-SAT]
    end

    subgraph Data
        PG[(PostgreSQL)]
        AUD[(Audit log)]
    end

    subgraph External
        IDP[Google/Microsoft/SSO]
        TG[Telegram]
        CAL[Calendar provider]
    end

    B --> W
    W -->|HTTPS| API
    API --> PG
    API --> AUD
    API --> IDP
    API --> TG
    API --> CAL
    API --> H
    API --> SOL
    H -->|tool call terkontrol| API
    SOL -->|solusi dan alasan infeasible| API
```

## Batas komponen

### `apps/web`

- merender antarmuka;
- mengumpulkan input;
- memanggil API;
- menampilkan status, validasi, dan error;
- menyembunyikan navigasi yang tidak relevan untuk UX.

Frontend tidak memiliki kewenangan final atas role, approval, konflik, atau
booking.

### `apps/api`

- memverifikasi sesi dan role;
- menerapkan ownership dan permission;
- memvalidasi input;
- mengatur transaksi dan idempotensi;
- menghubungkan provider eksternal;
- memanggil Hermes Agent atau solver;
- mencatat audit.

### Hermes Agent

Hermes Agent menjadi orkestrator/gateway tipis untuk memahami intent dan
memilih tool yang diizinkan. Hermes Agent tidak menentukan solusi jadwal,
tidak menulis database tanpa API, dan tidak melewati approval.

### `apps/solver`

CP-SAT menyelesaikan constraint penjadwalan secara deterministik. Input solver
harus memiliki versi dan hasilnya dikembalikan ke API untuk ditinjau manusia.

## Kepemilikan state

| State | Pemilik |
|---|---|
| Sesi, identity, dan role | Backend/identity provider |
| Ketersediaan dosen | Database melalui API |
| Draft form sementara | Frontend |
| Request dan hasil penjadwalan | API dan database |
| Constraint dan solusi | Solver, dipersistenkan melalui API |
| Approval dan booking | API |
| Audit | Backend, read-only dari frontend |
| Data demo | Fixture/localStorage hanya saat mode mock eksplisit |

## Alur M1

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant W as Website
    participant A as API
    participant D as Database

    U->>W: Buka login
    W->>A: Mulai autentikasi
    A-->>W: Sesi aman
    W->>A: GET /me
    A-->>W: Identity dan role
    U->>W: Isi ketersediaan
    W->>A: PUT /availability/me
    A->>A: Validasi identity, ownership, dan waktu
    A->>D: Simpan atomik
    A-->>W: Snapshot terbaru
```

## Feature gate berdasarkan milestone

`VITE_ENABLE_FUTURE_WORKSPACES=false` adalah nilai aman. Nilai `true` hanya
menampilkan prototype dan tidak menggantikan pemeriksaan backend. Preferensi
waktu tambahan dikendalikan terpisah oleh `VITE_ENABLE_TIME_PREFERENCE`.

## Aturan integrasi

- Semua waktu menggunakan `Asia/Jakarta` pada konteks akademik.
- Timestamp pertukaran data memakai ISO 8601 dengan offset.
- Setiap request penting membawa request ID untuk penelusuran.
- Operasi yang dapat diulang harus memiliki strategi idempotensi.
- Perubahan status penting harus menghasilkan audit event.
- Kontrak API dikunci melalui OpenAPI sebelum adapter frontend dianggap stabil.
