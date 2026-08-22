# Integrasi Google Calendar SiTa

## Tujuan dan batas data

Google Calendar merupakan adapter opsional. Meeting dan availability manual tetap
berjalan saat Google tidak tersedia. Backend hanya membaca interval sibuk/kosong,
bukan judul atau isi agenda pribadi. Setelah seluruh peserta menerima meeting,
backend menambahkan event SiTa ke kalender utama setiap dosen yang sudah terhubung.

Scope:

- `openid` dan `email` untuk menampilkan akun Google yang terhubung;
- `calendar.freebusy` untuk interval sibuk/kosong;
- `calendar.events` untuk membuat event SiTa.

## Alur OAuth

```mermaid
sequenceDiagram
    participant D as Dosen
    participant W as Website
    participant A as Backend SiTa
    participant G as Google OAuth
    participant DB as Database

    D->>W: Hubungkan Google Calendar
    W->>A: POST /integrations/calendar/google/authorize
    A->>DB: Simpan hash state + PKCE verifier (10 menit)
    A-->>W: authorizationUrl
    W->>G: Redirect consent
    G->>A: callback code + state
    A->>A: Validasi session, user, state, expiry, PKCE
    A->>G: Tukar code menjadi access/refresh token
    A->>DB: Simpan token terenkripsi Fernet
    A-->>W: Redirect /lecturer/profile?calendar=connected
```

Redirect URI harus sama persis dengan konfigurasi Google Cloud. Untuk koneksi
dari profil, session cookie tetap menjadi identitas SiTa. Pada registrasi yang
dimulai dari `/daftar KODE` di Telegram, kode memilih kandidat akun dan email
Google harus sama persis dengan email kandidat tersebut sebelum backend membuat
tautan Telegram, kalender, dan session website dalam satu transaksi. Email tidak
pernah digunakan untuk mencari atau menebak akun lain.

## Free/busy

Endpoint `GET /integrations/calendar/free-busy` menerima `from`, `to`, dan
opsional `lecturerId`. Rentang maksimal 31 hari. Respons hanya berisi interval
`start`/`end`; tidak ada nama kegiatan. Jika access token kedaluwarsa, backend
memakai refresh token secara otomatis.

## Sinkronisasi meeting

Respons peserta terakhir yang membuat semua peserta berstatus `accepted`
menambahkan `calendar.meeting.confirmed` ke outbox. Worker membuat event pada
kalender dosen yang terhubung. Tabel `calendar_event_syncs` mempunyai constraint
unik per meeting/user/provider sehingga retry tidak membuat duplikasi.

Isi event meliputi judul, agenda, lokasi, waktu `Asia/Jakarta`, dan private
extended property `sitaMeetingId`. Kegagalan Google tidak membatalkan transaksi
meeting; worker mencoba ulang maksimal lima kali dan menyimpan status error.

## Keamanan

- Client Secret dan Fernet key hanya berada di environment backend.
- Access/refresh token disimpan terenkripsi.
- State disimpan dalam bentuk hash, sekali pakai, dan berlaku 10 menit.
- PKCE mengikat authorization code ke request awal.
- Frontend tidak menerima token Google.
- Revoke memanggil endpoint Google dan menghapus credential lokal.
- Endpoint free/busy tidak mengembalikan isi agenda pribadi.

## Konfigurasi lokal

Authorized redirect URI:

```text
http://localhost:8000/integrations/calendar/google/callback
```

Environment backend:

```env
SITA_GOOGLE_CLIENT_ID=
SITA_GOOGLE_CLIENT_SECRET=
SITA_GOOGLE_REDIRECT_URI=http://localhost:8000/integrations/calendar/google/callback
SITA_FERNET_KEY=
```

Pada deployment HTTPS, ganti redirect URI dengan domain API dan daftarkan nilai
yang sama di Google Cloud Console.
