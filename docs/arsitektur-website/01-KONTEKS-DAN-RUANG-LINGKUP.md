# 01. Konteks dan Ruang Lingkup

## Tujuan website

Website SIJADWAL-AI menyediakan ruang kerja berbasis role untuk mengumpulkan
input dosen, meninjau proses penjadwalan, dan mengelola sistem tanpa
memindahkan keputusan keamanan atau penjadwalan ke browser.

## Pengguna

| Role | Tanggung jawab utama |
|---|---|
| Dosen (`lecturer`) | Mengelola ketersediaan sendiri, merespons undangan sendiri, dan melihat jadwal sendiri |
| Koordinator (`coordinator`) | Membuat request, meninjau hasil solver, menerapkan relaksasi, menyetujui jadwal, dan membaca audit |
| Admin (`admin`) | Mengelola akun, role, konfigurasi, integrasi, dan audit sistem |

Nama orang tidak digunakan untuk mendefinisikan role. Identitas dan role
produksi berasal dari backend sehingga sistem dapat dipakai oleh banyak dosen
dan pengelola.

## Ruang lingkup M1

Ruang lingkup aktif saat ini:

- autentikasi atau identifikasi akun kampus melalui adapter backend;
- penautan Telegram menggunakan token sekali pakai;
- dashboard dosen;
- input ketersediaan mingguan;
- navigasi dan pembatasan route berdasarkan role;
- mode demo eksplisit untuk pengembangan lokal.

## Ruang lingkup lanjutan

| Milestone | Kemampuan web |
|---|---|
| M3 | Request penjadwalan struktural, hasil solver, dan relaksasi |
| M4 | Alur sidang, pemerataan beban, dan approval |
| M5 | Undangan, kalender, integrasi, dan sinkronisasi |
| Pasca-MVP | Administrasi pengguna, periode akademik, status sistem, dan audit lengkap |

Permukaan lanjutan tidak boleh terlihat sebagai fitur produksi sebelum kontrak
API, otorisasi, dan acceptance test milestone terkait selesai.

## Di luar tanggung jawab frontend

Frontend tidak:

- menghitung skor atau menyelesaikan constraint penjadwalan;
- membaca atau menulis database secara langsung;
- menentukan role pengguna;
- melewati konflik atau approval;
- menyimpan secret OAuth, bot Telegram, SMTP, atau database;
- menganggap jadwal sudah booked sebelum backend mengonfirmasi.

## Prinsip desain

1. **Backend sebagai sumber kebenaran.** Data produksi, role, ownership, dan
   status proses berasal dari API.
2. **Human-in-the-loop.** Hasil solver harus ditinjau sebelum komit final.
3. **Progressive delivery.** Fitur masa depan memakai feature flag.
4. **Privacy by design.** Data kalender dan identitas dibatasi sesuai kebutuhan.
5. **Mobile-aware.** Pengisian ketersediaan tetap dapat digunakan dari layar
   kecil, keyboard, dan perangkat sentuh.
6. **Jujur terhadap milestone.** UI membedakan data demo, fitur prototype, dan
   fitur yang benar-benar terintegrasi.

## Sumber keputusan

Urutan prioritas ketika terdapat perbedaan dokumen:

1. keputusan terbaru pada `docs/DEVELOPMENT_PLAN.md`;
2. kebutuhan yang sudah disepakati pada `docs/SPEC.md`;
3. kontrak OpenAPI backend yang telah dikunci;
4. dokumen arsitektur website ini;
5. implementasi prototype atau dokumen lama.
