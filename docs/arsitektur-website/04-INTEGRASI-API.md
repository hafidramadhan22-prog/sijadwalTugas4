# 04. Integrasi API

## Prinsip

Frontend memiliki satu pintu jaringan menuju `VITE_API_BASE_URL`. Client API
bertanggung jawab atas base URL, cookie sesi, request ID, parsing respons, dan
normalisasi error.

Konfigurasi lokal:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Pemanggilan sesi menggunakan `credentials: include`. Respons `401` berarti
pengguna tidak terautentikasi dan harus diarahkan ke login. Respons `403`
berarti identity dikenali tetapi permission tidak mencukupi.

## Kontrak M1

| Kemampuan | Kontrak |
|---|---|
| Pengguna aktif | `GET /me` |
| Baca ketersediaan | `GET /availability/me?week=<tanggal>` |
| Simpan ketersediaan | `PUT /availability/me` |
| Mulai OAuth/magic link/logout | Path dari environment setelah OpenAPI dikunci |
| Periksa/konfirmasi/status/cabut Telegram | Path dari environment setelah OpenAPI dikunci |

Path autentikasi dan Telegram sengaja tidak ditebak. Jika variable path kosong,
frontend menampilkan pesan konfigurasi yang aman.

## Contoh payload ketersediaan

Contoh ini adalah bentuk konseptual. Nama final mengikuti OpenAPI backend.

```json
{
  "week_start": "2026-08-03",
  "timezone": "Asia/Jakarta",
  "slots": [
    {
      "start": "2026-08-03T08:00:00+07:00",
      "end": "2026-08-03T10:00:00+07:00"
    }
  ]
}
```

Backend wajib memastikan slot dimiliki pengguna aktif, berada pada rentang
yang valid, tidak tumpang tindih secara ilegal, dan ditulis atomik.

## Format error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data belum dapat disimpan.",
    "detail": {}
  }
}
```

`message` aman ditampilkan kepada pengguna. `detail` hanya boleh berisi data
yang tidak membocorkan secret atau informasi akun lain. Request ID dikirim
melalui header `x-request-id` dan ditampilkan pada error teknis agar mudah
ditelusuri.

## Aturan adapter

- komponen UI tidak memanggil `fetch` langsung;
- setiap domain memiliki adapter bertipe;
- `AbortController` digunakan saat request tidak lagi relevan;
- timeout, retry, dan idempotensi disesuaikan jenis operasi;
- mutasi tidak diulang otomatis tanpa idempotency key;
- tipe frontend dihasilkan atau diverifikasi terhadap OpenAPI;
- mock mengimplementasikan interface yang sama dengan adapter produksi.

## Konsistensi dan konkurensi

Mutasi penting menggunakan salah satu mekanisme berikut:

- version/ETag untuk mencegah lost update;
- idempotency key untuk create/confirm;
- transaction boundary di backend;
- respons konflik `409` dengan instruksi pemulihan yang jelas.

Frontend tidak boleh menimpa data terbaru secara diam-diam. Saat konflik,
pengguna diminta memuat snapshot terbaru dan meninjau perubahan.

## Integrasi masa depan

Alur request, solver, approval, kalender, dan administrasi baru dianggap siap
ketika:

1. endpoint masuk OpenAPI;
2. permission backend tersedia;
3. error dan state transition disepakati;
4. contract test lulus;
5. feature flag dapat diaktifkan di staging.
