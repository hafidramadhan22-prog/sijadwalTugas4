# 07. Pengujian dan Kualitas

## Strategi

Pengujian mengikuti piramida:

```mermaid
flowchart TB
    E[E2E kritis]
    I[Integrasi dan contract test]
    U[Unit dan komponen]
    E --> I
    I --> U
```

Unit dan komponen memberi umpan balik cepat. Contract test memastikan adapter
sesuai OpenAPI. E2E difokuskan pada perjalanan yang berisiko tinggi.

## Cakupan yang wajib

### M1

- login berhasil, gagal, dan konfigurasi provider kosong;
- pemetaan identity dan role dari `/me`;
- redirect pengguna belum login;
- penolakan route role lain;
- penautan Telegram valid, kedaluwarsa, sudah dipakai, dan konflik;
- membaca, mengubah, serta menyimpan ketersediaan;
- error jaringan dan retry;
- mode mock tidak bocor ke mode API.

### Fitur lanjutan

- pembuatan request;
- hasil feasible dan infeasible;
- relaksasi serta alasan perubahan constraint;
- approval dan pencegahan double booking;
- sinkronisasi kalender idempotent;
- administrasi dan audit read-only.

## Jenis pengujian

| Jenis | Fokus |
|---|---|
| Unit | Permission, transformasi data, validasi, utilitas waktu |
| Komponen | Interaksi form, state loading/error/empty, aksesibilitas |
| Integrasi | Router, auth context, adapter mock/production |
| Contract | Request/response frontend terhadap OpenAPI |
| E2E | Perjalanan lintas halaman dengan API staging |
| Keamanan | RBAC negatif, IDOR, CSRF, XSS, token replay |
| Aksesibilitas | Keyboard, fokus, label, kontras, screen reader |
| Visual | Responsif dan regresi komponen penting |
| Performa | Ukuran bundle, LCP, INP, request berlebih |

## Matriks role negatif

Setiap operasi tidak hanya diuji role yang boleh, tetapi juga semua role yang
harus ditolak. Contoh:

- dosen tidak dapat mengelola pengguna;
- admin tidak otomatis dapat mengubah ketersediaan dosen;
- koordinator tidak dapat menyamar sebagai dosen;
- pengguna tanpa sesi tidak dapat mengakses endpoint privat.

## Quality gate pull request

```powershell
npm run lint
npm run test
npm run build
```

PR tidak siap digabung jika:

- pemeriksaan gagal;
- kontrak berubah tanpa pembaruan OpenAPI/dokumentasi;
- permission baru tidak memiliki test positif dan negatif;
- state error/loading tidak ditangani;
- feature flag default tidak aman;
- ada secret atau data sensitif pada fixture/log.

## Acceptance M1

M1 website dianggap selesai ketika:

1. identity dan role produksi berasal dari backend;
2. dosen dapat menyimpan dan membaca ketersediaannya sendiri;
3. token Telegram diproses sekali pakai;
4. role lain tidak memperoleh akses tanpa permission;
5. error konfigurasi dan jaringan dapat dipahami pengguna;
6. lint, test, build, accessibility smoke test, dan UAT lulus.

## Pelaporan bug

Laporan minimum memuat environment, commit SHA, role, route, langkah reproduksi,
hasil aktual, hasil yang diharapkan, request ID, dan bukti visual yang sudah
disensor. Jangan menyertakan token, cookie, atau data pribadi.
