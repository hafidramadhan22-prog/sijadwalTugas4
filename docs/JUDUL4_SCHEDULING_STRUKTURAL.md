# JUDUL4_SCHEDULING_STRUKTURAL.md — SIJADWAL-AI

> **Status: dokumen pendamping (supplementary), diperbarui 16 Juli 2026.** Dokumen ini adalah titik masuk untuk pekerjaan Judul 4 (J4), bukan sumber keputusan baru dan bukan pengganti `CLAUDE.md`, `DEVELOPMENT_PLAN.md`, `SPEC.md`, atau `ARCHITECTURE.md`. Jika ada perbedaan, dokumen shared tersebut berlaku sesuai urutan sumber kebenaran proyek. Keputusan dan perubahan scope baru hanya sah setelah dicatat dalam changelog `DEVELOPMENT_PLAN.md`.

## 1. Cakupan J4 dalam sistem terpadu

J4 adalah alur mesin penjadwalan struktural, bukan sinonim untuk satu folder aplikasi. Alur ini menerima scheduling request dan availability yang telah dinormalisasi, meminta solver mencari pilihan waktu yang valid dan berperingkat, memfasilitasi negosiasi atau relaksasi saat diperlukan, lalu menunggu human-in-the-loop sebelum booking.

Pembagian tanggung jawab mengikuti `ARCHITECTURE.md` §1 dan §4:

- `apps/solver` menjalankan constraint dan keputusan penjadwalan dengan OR-Tools CP-SAT. Service ini stateless, menerima input penuh melalui `POST /solve`, tidak mengakses database, dan tidak memanggil LLM.
- `apps/api` menjadi satu-satunya jalur akses database. API membentuk interval availability agregat dari data per sumber, menyusun payload solver, menyimpan lifecycle request/audit, dan pada M5 memproses email serta ICS setelah commit gate.
- `apps/web` mengumpulkan input dan menampilkan request, respons solver, laporan relaksasi, negosiasi, dan approval. Frontend tidak menghitung ranking, fairness, relaksasi, atau keputusan jadwal.
- n8n mengorkestrasi handoff dan retry berbasis status di database. n8n tidak memilih waktu dan tidak menggantikan solver.

```mermaid
flowchart LR
  INPUT[Telegram / form / calendar] --> API[apps/api\nnormalisasi sumber + agregasi]
  API --> DB[(PostgreSQL)]
  API --> SOLVER[apps/solver\nCP-SAT stateless]
  SOLVER --> API
  API --> WEB[apps/web\nproposal / relaksasi / approval]
  N8N[n8n\norkestrasi + retry] -. status .-> API
  WEB -->|human-in-the-loop| API
  API --> NOTIF[Email + ICS setelah gate]
```

J3 menggunakan service dan model solver yang sama melalui constraint block modular (KK match, fairness penguji, supervisor ≠ examiner, dan optional room resource). Ini mencegah fork mesin, tetapi tetap memerlukan kode constraint J3, schema, fixture, dan pengujian tambahan pada M4.

## 2. Prinsip yang mengikat

1. Penjadwalan diputuskan secara deterministik oleh OR-Tools CP-SAT, bukan LLM, n8n, API, atau frontend.
2. Zero double booking adalah hard constraint dan tidak pernah dilonggarkan, termasuk pada R5 manual coordinator override.
3. Solver stateless dan tidak membaca/menulis database.
4. Semua akses database dilakukan oleh `apps/api` dan dicatat sesuai FR-P-05.
5. Booking hanya dapat diproses setelah gate FR-P-04: konfirmasi peserta pada peer-to-peer meeting atau approval koordinator pada request yang diinisiasi koordinator.
6. Frontend hanya memvalidasi input lokal, mencegah interaksi yang jelas tidak sah, memanggil API, dan merender hasil dari backend/solver.
7. Status OPEN tetap ditampilkan sebagai konfigurasi provisional atau “Menunggu keputusan”; dokumen ini tidak menguncinya.

## 3. Requirement J4 dan komponen pelaksana

| ID | Ringkasan | Pelaksana utama | Permukaan web |
|---|---|---|---|
| FR-J4-01 | Zero double booking | `apps/solver` | Warning dan proof/status dari API |
| FR-J4-02 | Agregasi availability 3 sumber | `apps/api` | Kalender ketersediaan menampilkan data per sumber |
| FR-J4-03 | Solver stateless, extensible untuk J3 | `apps/solver` | Tidak ada perhitungan di browser |
| FR-J4-04 | Top-N proposal + penjelasan | `apps/solver`, diteruskan `apps/api` | Halaman hasil berurutan sesuai respons |
| FR-J4-05 | Negotiation re-solve | `apps/api` + `apps/solver`, relay n8n | Preferensi tambahan dan status ronde |
| FR-J4-06 | Laporan relaxation R1–R5 | `apps/solver`, audit/command via `apps/api` | Laporan dampak, alasan wajib untuk R5 |
| FR-J4-07 | Email + ICS setelah gate | `apps/api` | Status proses, tidak mengklaim terkirim saat mock |
| FR-J4-08 | Recurring structural meeting | `apps/solver` | Recurrence editor dan occurrence summary |
| FR-J4-09 | Baseline proses manual | Kegiatan penelitian tim | Tidak menjadi fitur produk |

Requirement shared yang melintasi alur ini: FR-P-04 (commit gate), FR-P-05 (audit), dan FR-P-06 (handoff/retry).

## 4. Availability dan kontrak agregasi

Tabel `availability` menyimpan interval yang dinormalisasi **per sumber**, bukan interval agregat final: `source` membedakan Telegram, form, dan calendar; `kind` membedakan available, busy, dan explicit `override_available`; provenance disimpan melalui `source_ref`. Overlap boleh ada pada data sumber.

`apps/api` membentuk interval agregat sebelum menyusun payload `/solve`. Aturan yang tercatat di `SPEC.md` §6 OQ#3 adalah busy-wins terhadap available biasa, sementara explicit lecturer override mengalahkan busy calendar dan harus diaudit. Confirmed SIJADWAL booking tetap terkunci dan tidak dapat diubah menjadi available oleh frontend.

Data yang dipakai sepanjang alur J4 antara lain `availability`, `scheduling_requests`, `slot_proposals`, dan `audit_log`. Penyebutan tabel tersebut tidak berarti J4 atau `apps/solver` mengaksesnya langsung; semua read/write database berada pada `apps/api`.

## 5. Lifecycle request dan commit gate

Lifecycle yang dirender UI mengikuti `ARCHITECTURE.md` §4:

`pending → solving → proposed → negotiating → awaiting_approval → approved → booked`

Cabang terminal/interupsi: `infeasible`, `cancelled`, dan `error`. Bound negosiasi default 3 masih proposal pada `SPEC.md` §6 OQ#4. UI boleh membaca nilai konfigurasi tersebut, tetapi harus menandainya provisional.

Pada respons `FEASIBLE`, frontend menampilkan proposal persis dalam urutan API beserta score breakdown dan explanation. Pada respons `INFEASIBLE`, frontend menampilkan laporan R1–R5 tanpa menjalankan relaksasi sendiri. Applying rung berarti mengirim command untuk re-solve. R5 meminta alasan, menampilkan warning audit, dan backend/solver tetap harus menolak slot yang bentrok.

## 6. Scope UI J4

Scope UI utama J4 adalah:

- Dashboard koordinator: ringkasan lifecycle, pencarian/filter, aktivitas, dan entry point request.
- Form scheduling request: peserta wajib/opsional, durasi, window, preferred hours, timezone, recurrence, dan review; submit hanya membuat status `pending`.
- Detail request: constraint, history, negotiation round, dan audit summary.
- Hasil solver: top-3 sesuai urutan response, breakdown, availability peserta, dan status “belum dibooking”.
- Relaxation report: dampak/constraint/kandidat per rung, badge urutan provisional, re-solve command, dan R5 dengan alasan wajib.
- Approval: slot terpilih, peserta, relaksasi/override, checklist, confirm dialog, serta status booking/notifikasi setelah gate.
- Kalender koordinator dan audit view sebagai konteks operasional, bukan mesin keputusan.

UI prototype juga melayani tiga role:

- Dosen sebagai pemilik availability, penerima proposal, pemberi preferensi, dan pemberi konfirmasi miliknya sendiri.
- Koordinator sebagai pembuat scheduling request, peninjau hasil, pelaksana relaksasi yang diizinkan, dan approver.
- Admin sebagai pengelola akun, konfigurasi non-solver, status integrasi, dan audit read-only.

Role Admin memang disebut dalam `SPEC.md` §1 dan `ARCHITECTURE.md` §3. Cakupan layar admin rinci pada prototype adalah **product/UI implementation assumption — membutuhkan ratifikasi sebelum dianggap sebagai requirement resmi**. Admin tidak menjadi pengambil keputusan jadwal dan tidak otomatis memperoleh permission approval.

## 7. Batas UI J4 dan J8

Week availability form dan calendar connection secara requirement tetap milik FR-J8-10/11. Untuk pembagian tugas implementasi prototype, kelompok J4 mengerjakan availability form di `apps/web`, tetapi ownership tetap FR-J8-10. Perubahan ownership hanya dapat dilakukan setelah ratifikasi dan changelog; catatan ini tidak memindahkan FR.

UI undangan dosen juga menjadi permukaan lintas J4/J8: proposal dan hasil re-solve berasal dari J4, sedangkan relay percakapan Telegram production mengikuti FR-J8-13. Frontend tidak meniru NLU Telegram atau solver.

## 8. Daftar halaman prototype

| Role | Halaman utama | Traceability |
|---|---|---|
| Publik | `/login`, `/403` | SPEC §6 OQ#1; guard UI |
| Dosen | dashboard, availability, invitations/detail, schedule, profile | FR-J8-10/11/13; FR-J4-04/05/07; USER_JOURNEY J8/J4 |
| Koordinator | dashboard, request list/new/detail/results/relaxation/approval, calendar, audit | FR-J4-01..08; FR-J3-07; DEMO §2–4 |
| Admin | dashboard, users/detail, roles, settings, academic periods, integrations, audit logs, system status | SPEC actor Admin; product/UI assumption untuk cakupan rinci |

Alias `/dashboard`, `/availability`, dan `/requests/*` dapat digunakan untuk kompatibilitas prototype, tetapi setelah login pengguna diarahkan ke home route sesuai role.

## 9. Kontrak data frontend–API

Frontend memakai ISO-8601 dengan offset dan merender default `Asia/Jakarta`/WIB. Semua interval memakai semantik `[start, end)`. Kontrak minimum:

- `GET /me` → user, role, dan permissions yang telah diverifikasi backend.
- `GET/PUT /availability/me?week=...` → interval milik dosen; write memerlukan confirmation token/intent dan menghasilkan audit metadata.
- `GET/POST /scheduling-requests` → list atau membuat request `pending`.
- `GET /scheduling-requests/{id}` → detail, status history, negotiation, dan audit summary.
- `GET /scheduling-requests/{id}/solve-result` → discriminated response `FEASIBLE | INFEASIBLE` dari solver.
- `POST /scheduling-requests/{id}/resolve` → command re-solve dengan preference/rung; bukan perhitungan frontend.
- `POST /scheduling-requests/{id}/select` → memilih proposal untuk masuk commit gate, belum booking.
- `POST /scheduling-requests/{id}/approval` → approve/reject/return; backend memvalidasi `request:approve`.
- `POST /scheduling-requests/{id}/override` → alasan + candidate slot; backend memvalidasi `override:create`, audit, dan hard-conflict check.
- `GET /audit-logs` serta endpoint admin users/settings → backend-authorized; audit read-only.

Prototype memakai adapter dengan kontrak yang sama dan `VITE_USE_MOCK_API=true`. Mock session di localStorage hanya untuk demo. Menyembunyikan UI berdasarkan role bukan authorization; backend harus memvalidasi identity, ownership, permission, status transition, dan seluruh tindakan sensitif ketika endpoint asli tersedia.

## 10. Identitas visual dan aksesibilitas

UI menggunakan Bahasa Indonesia, permukaan putih, background abu-abu muda, dan aksen merah provisional. Nilai warna pada prototype bukan klaim warna resmi Telkom University karena repository tidak menyertakan brand guideline atau aset logo resmi. Komponen brand mencoba aset di `apps/web/public/brand/` dan jatuh ke text lockup “SIJADWAL-AI · Telkom University” tanpa menggambar ulang logo.

Baseline accessibility:

- semantic landmarks, heading hierarchy, label input, dan accessible button names;
- focus state terlihat, skip link, serta keyboard navigation;
- dialog memiliki focus management, Escape, dan pengembalian fokus;
- status tidak dibedakan dengan warna saja;
- grid availability memiliki row/column context, keyboard toggle, dan deskripsi instruksi;
- `aria-live` untuk loading, success, dan error;
- layout responsif, navigasi mobile, dan horizontal scroll terarah untuk week grid/tabel.

## 11. Empty, loading, error, dan success states

Setiap data surface menyediakan:

- loading skeleton atau status “Memuat…” yang dapat dipahami assistive technology;
- empty state yang menjelaskan tindakan berikutnya tanpa menyalahkan pengguna;
- error state dengan retry dan tanpa membocorkan data terlarang;
- success feedback sesudah mock/API mengonfirmasi write;
- 403 khusus route terlarang dengan link kembali ke dashboard role.

Khusus booking/notifikasi, UI mock harus menyatakan “simulasi” dan tidak boleh mengklaim email/ICS sungguhan terkirim.

## 12. Traceability layar

| Flow | FR | Architecture | Screen | User journey | Demo case |
|---|---|---|---|---|---|
| Isi availability | FR-J8-10, FR-J4-02, FR-P-04/05 | §1, §3, §4 | Dosen · Availability | J8 OAuth langkah 5 | §7 |
| Buat request struktural | FR-J4-08, FR-P-04 | §4 | Koordinator · Request baru/detail | J4 langkah 1–2 | §3 |
| Top-3 dan negosiasi | FR-J4-04/05, FR-J8-13 | §4 | Results, invitation detail | J4 langkah 3–4 | §2 |
| Infeasible/relaxation | FR-J4-01/06 | §4 | Relaxation | J4 langkah 5 | §3; §4 edge |
| Approval/booking | FR-P-04/05, FR-J4-07, FR-J3-07 | §4 | Approval | J4 langkah 6–7; J3 | §3–4 |

## 13. Asumsi implementasi

- Prototype frontend dapat menggunakan fixtures dan localStorage karena `apps/api`/`apps/solver` belum tersedia; ini bukan integrasi production.
- Role/permission mapping frontend mengikuti tambahan scope UI, sedangkan backend tetap sumber authorization.
- Rentang default availability adalah Senin–Jumat, 07.00–18.00 WIB, interval 30 menit.
- Design tokens merah/putih bersifat provisional sampai brand guideline/aset resmi tersedia.
- Alias route tanpa prefix role dipertahankan hanya untuk kompatibilitas brief.

## 14. Open items

| Item | Status/sumber | Perlakuan prototype |
|---|---|---|
| Bound ronde negosiasi (default 3) | OPEN — SPEC §6 OQ#4 | Configuration constant + badge provisional |
| Urutan R1–R5 | OPEN — SPEC §6 OQ#4 | Ditampilkan sesuai proposal dengan badge “Urutan relaksasi masih menunggu ratifikasi” |
| Scope room untuk solver sidang | OPEN — DEVELOPMENT_PLAN §0c#1 | Kontrak optional; tidak diklaim aktif |
| Calendar title/privacy scope | OPEN — DEVELOPMENT_PLAN §0c#2 | UI menyatakan free/busy-only default |
| Detail scope Admin | Product/UI implementation assumption | Memerlukan ratifikasi; tidak menambah FR baru |
| Ownership availability form | Tetap FR-J8-10 | Implementasi lintas kelompok J4 tidak mengubah ownership |
| Warna/logo resmi | Tidak tersedia di repository | Token provisional + fallback text lockup |
| Baseline manual FR-J4-09 | Memerlukan wawancara nyata sebelum kode solver | Tidak dibuat-buat oleh prototype frontend |

## 15. Milestone dan batas implementasi saat ini

Urutan M3 tetap mengikuti `DEVELOPMENT_PLAN.md` §6: baseline manual harus diukur sebelum implementasi CP-SAT, lalu service `/solve`, zero-double-booking tests, aggregation fixtures, ranking/re-solve, relaxation, dan recurrence. Pekerjaan frontend prototype ini tidak menyatakan milestone M3 selesai dan tidak menggantikan kebutuhan baseline, API, solver, audit persistence, OAuth, n8n, SMTP, maupun validasi ICS production.
