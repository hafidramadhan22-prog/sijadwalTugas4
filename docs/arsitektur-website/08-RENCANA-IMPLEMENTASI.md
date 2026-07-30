# 08. Rencana Implementasi

## Kondisi saat dokumen dibuat

Frontend M1 sudah memiliki:

- landing dan login;
- adapter identity untuk mode mock dan API;
- role Dosen, Koordinator, dan Admin;
- guard route dan permission;
- penautan Telegram;
- dashboard dosen;
- pengisian ketersediaan mingguan;
- shell dashboard role lain;
- prototype fitur masa depan di balik feature flag.

Keberadaan UI prototype tidak berarti integrasi backend milestone terkait sudah
selesai.

## Tahapan

### Tahap 1 - Stabilisasi M1

- kunci kontrak OpenAPI `/me`, availability, auth, dan Telegram;
- samakan tipe adapter dan backend;
- aktifkan contract test;
- uji sesi cookie, CSRF, CORS, dan RBAC negatif;
- lakukan UAT dosen pada desktop dan mobile.

**Kriteria selesai:** acceptance M1 pada dokumen pengujian terpenuhi.

### Tahap 2 - Integrasi request dan solver (M3)

- aktifkan form request koordinator;
- hubungkan dataset dan validasi;
- tampilkan progress solver;
- tampilkan hasil feasible/infeasible beserta alasan;
- simpan versi input dan hasil.

**Kriteria selesai:** request yang tervalidasi menghasilkan output CP-SAT yang
dapat direproduksi dan tidak dianggap booked.

### Tahap 3 - Sidang, relaksasi, dan approval (M4)

- integrasikan pencocokan KK dan pemerataan beban;
- tampilkan konflik serta opsi relaksasi terkontrol;
- minta alasan untuk override;
- terapkan approval eksplisit;
- catat seluruh transisi pada audit.

**Kriteria selesai:** tidak ada booking tanpa approval dan hard constraint tidak
dapat dilewati dari frontend.

### Tahap 4 - Kalender dan komunikasi (M5)

- integrasikan undangan dosen;
- gunakan OAuth scope minimum;
- sinkronkan event secara idempotent;
- sediakan pencabutan koneksi;
- aktifkan halaman integrasi setelah security review.

**Kriteria selesai:** retry tidak menggandakan event dan pencabutan menghapus
akses sesuai kebijakan.

### Tahap 5 - Administrasi dan operasional

- manajemen pengguna dan role;
- periode akademik dan konfigurasi;
- audit viewer;
- status sistem dan observability;
- runbook, rollback, dan handover.

## Urutan kerja per fitur

1. Setujui kebutuhan dan state transition.
2. Kunci permission dan ownership.
3. Tambahkan kontrak OpenAPI.
4. Implementasikan backend beserta audit.
5. Implementasikan adapter frontend.
6. Tambahkan UI dan seluruh state.
7. Tambahkan test positif, negatif, dan kontrak.
8. Aktifkan pada staging menggunakan feature flag.
9. Lakukan UAT dan security gate.
10. Aktifkan produksi secara bertahap.

## Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Dokumen lama masih menyebut n8n/Hermes3 | Catat keputusan terbaru dan gunakan Hermes Agent sebagai orkestrator |
| Prototype disangka selesai | Feature flag default mati dan label milestone |
| Kontrak frontend/backend berubah sendiri | OpenAPI dan contract test |
| Role hanya dijaga UI | Authorization dan ownership di API |
| Data demo masuk produksi | Build check dan mode mock eksplisit |
| Double booking | Hard constraint, transaction, idempotensi, approval |
| Scope berkembang terlalu cepat | Kriteria selesai per milestone |

## Aturan pemeliharaan dokumen

Perubahan route, permission, environment, kontrak API, atau topologi wajib
memperbarui dokumen terkait pada PR yang sama. Keputusan lintas sistem juga
harus masuk changelog `docs/DEVELOPMENT_PLAN.md`.
