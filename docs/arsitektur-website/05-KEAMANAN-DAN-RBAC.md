# 05. Keamanan dan RBAC

## Model autentikasi

Produksi menggunakan sesi yang dibuat backend setelah autentikasi identity
kampus. Cookie sesi harus `HttpOnly`, `Secure`, dan menggunakan `SameSite`
sesuai topologi deployment. Frontend memperoleh identity serta role dari
`GET /me`.

Mode demo hanya aktif jika `VITE_USE_MOCK_API=true`. Akun demo generik tidak
boleh ada pada build produksi dan tidak boleh memberikan akses ke API nyata.

## Matriks permission

| Permission | Dosen | Koordinator | Admin |
|---|:---:|:---:|:---:|
| Baca/tulis ketersediaan sendiri | Ya | Tidak | Tidak |
| Respons undangan sendiri | Ya | Tidak | Tidak |
| Baca jadwal sendiri | Ya | Tidak | Tidak |
| Buat dan baca seluruh request | Tidak | Ya | Tidak |
| Jalankan penyelesaian/relaksasi/approval | Tidak | Ya | Tidak |
| Buat override terkontrol | Tidak | Ya | Tidak |
| Baca audit | Tidak | Ya | Ya |
| Kelola pengguna dan role | Tidak | Tidak | Ya |
| Kelola konfigurasi | Tidak | Tidak | Ya |

Permission frontend mengikuti `apps/web/src/config/access.ts`, tetapi backend
adalah penegak final.

## Lapisan pemeriksaan

```mermaid
flowchart LR
    R[Route guard] --> U[UI permission]
    U --> A[API authentication]
    A --> P[API authorization]
    P --> O[Ownership dan policy]
    O --> D[(Data)]
```

Menyembunyikan tombol tidak sama dengan mengamankan operasi. Setiap endpoint
harus memeriksa identity, role, permission, ownership, status resource, dan
constraint yang relevan.

## Kontrol wajib

### Browser dan transport

- HTTPS pada staging dan produksi;
- Content Security Policy;
- perlindungan CSRF untuk sesi berbasis cookie;
- CORS allowlist, bukan wildcard dengan credential;
- escaping React dipertahankan dan HTML mentah dihindari;
- header keamanan seperti `X-Content-Type-Options` dan `Referrer-Policy`.

### Secret

Secret OAuth, bot Telegram, SMTP, database, dan signing key hanya berada di
secret store/backend. Semua variable `VITE_*` dianggap publik.

### Telegram

- token penautan sekali pakai;
- masa berlaku pendek;
- disimpan dalam bentuk hash;
- tidak dicatat utuh pada log;
- token yang sudah dipakai atau kedaluwarsa ditolak;
- konflik akun harus meminta konfirmasi aman.

### Kalender

- scope OAuth minimum;
- judul kalender tidak ditampilkan di website;
- token dienkripsi saat disimpan;
- pencabutan koneksi menghapus akses dan data sensitif sesuai kebijakan;
- booking final hanya setelah approval backend.

### Audit

Event minimum: login penting, perubahan role, penautan/pencabutan akun,
perubahan konfigurasi, create request, relaksasi, override, approval, dan
booking. Audit bersifat append-only dari perspektif frontend.

## Threat utama

| Ancaman | Mitigasi |
|---|---|
| Role dimanipulasi di localStorage | Role produksi hanya dari `/me` dan diverifikasi API |
| IDOR pada data dosen | Ownership check per endpoint |
| Double booking | Constraint dan transaksi backend |
| CSRF mutasi | SameSite, CSRF token, dan origin check |
| XSS mencuri data | CSP, sanitasi, tanpa secret di browser |
| Replay token Telegram | Token sekali pakai, expiry, dan hash |
| Prototype dianggap produksi | Feature flag aman dan label milestone |
| Data sensitif masuk log | Redaksi terpusat dan klasifikasi data |

## Checklist sebelum produksi

- mode mock tidak aktif;
- tidak ada secret pada bundle;
- permission API diuji negatif;
- CORS dan CSRF dikonfigurasi;
- cookie memakai atribut aman;
- rate limit tersedia untuk login dan penautan;
- audit dapat ditelusuri dengan request ID;
- security review dan dependency scan lulus.
