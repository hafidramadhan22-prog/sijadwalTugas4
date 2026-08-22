# Arsitektur Satu Bot Telegram SiTa

## Tujuan

SiTa memakai satu bot Telegram (konfigurasi lokal saat ini `@sita_chatbot`) sebagai kanal pendamping
website untuk semua dosen Fakultas Informatika. Website tidak memiliki chatbot.
Website, bot, Hermes, dan kalender tidak menyimpan identitas atau data meeting
sendiri-sendiri; semuanya memakai backend dan `user_id` SiTa yang sama.

## Identitas kanonis

`User.id` adalah identitas kanonis. Kode dosen hanya dipakai untuk mencari
kandidat akun yang sebelumnya diprovisikan Admin. Kode maksimal tiga karakter
bukan password dan tidak pernah menjadi bukti kepemilikan akun.

```mermaid
flowchart LR
    TG[Telegram user ID] -->|TelegramAccount| U[User ID SiTa]
    CODE[Kode dosen] -->|memilih kandidat| U
    G[Email Google terverifikasi] -->|harus cocok persis| U
    S[Session website] --> U
    H[Token aktor Hermes singkat] --> U
    U --> M[Meeting dan Availability]
    U --> C[Calendar Credential terenkripsi]
```

Username Telegram hanya data tampilan karena dapat berubah. Pemetaan keamanan
selalu memakai ID numerik Telegram.

## Alur login otomatis website dan Telegram

1. Admin memprovisikan akun dosen, email, dan kode maksimal tiga karakter.
2. Dosen menekan **Masuk otomatis melalui Telegram** pada website.
3. Backend membuat challenge, OTP enam digit, browser token, serta deep link bot
   dengan masa berlaku lima menit. Semua secret disimpan sebagai hash.
4. Browser membuka `/start login_<token>` pada bot dan mulai memeriksa status
   challenge setiap dua detik.
5. Bot mengikat challenge ke ID numerik Telegram. Jika belum tertaut, bot meminta
   kode dosen; jika sudah tertaut, bot langsung meminta OTP.
6. Setelah OTP benar, backend menautkan Telegram ke `User.id` dan mengubah status
   challenge menjadi `verified`.
7. Browser mendeteksi status tersebut dan memanggil endpoint `complete` dengan
   browser token. Backend membuat session cookie dan menandai challenge
   `consumed`, sehingga tidak dapat digunakan ulang.
8. Google atau Microsoft OAuth dilakukan terpisah dari halaman Profil hanya
   untuk izin kalender.

```mermaid
sequenceDiagram
    actor D as Dosen
    participant T as Bot Telegram
    participant A as API SiTa
    participant W as Website
    participant DB as Database

    D->>W: Klik login Telegram
    W->>A: POST /auth/telegram/challenges
    A->>DB: Simpan hash challenge, browser token, OTP
    A-->>W: OTP + deep link + browser token
    D->>T: Buka deep link, kirim kode dan OTP
    T->>A: update_id + telegram_user_id + input
    A->>DB: Tautkan User dan ubah status verified
    W->>A: Poll status lalu complete
    A->>DB: Buat session dan tandai consumed
    A-->>W: Cookie HttpOnly + profil dosen
```

Jika sebuah Telegram ID atau kode dosen sudah tertaut ke akun aktif lain,
pengguna diminta menghubungi Admin. Karena kode dosen bukan rahasia, deployment
production harus menambahkan aktivasi Admin atau OTP yang dikirim ke email
direktori untuk penautan pertama; OTP challenge di atas terutama membuktikan
bahwa browser dan akun Telegram berada dalam satu proses login.

## Interaksi setelah tertaut

| Interaksi | Fungsi |
|---|---|
| `/start login_<token>` | Membuka challenge login yang dibuat browser. |
| Kode dosen dan OTP | Menyelesaikan identifikasi serta verifikasi challenge. |
| `/daftar KODE` | Penautan legacy di luar challenge login otomatis. |
| `/status` | Memastikan kode dosen, email, dan provider kalender yang tertaut. |
| `/agenda` | Melihat meeting yang dibuat atau diikuti dosen. |
| `/undangan` | Melihat undangan yang masih membutuhkan respons. |
| Tombol `Hadir` / `Tidak hadir` | Menyimpan respons melalui action token pendek. |
| Pesan bebas ke Hermes | Diproses adapter Hermes memakai token aktor dari Telegram ID. |

Bot meneruskan aksi ke use case backend yang sama dengan website. Status hasil
selalu dibaca kembali dari backend, bukan diasumsikan dari tombol Telegram.

## Hubungan dengan Hermes

Sebelum Hermes memakai REST API atau MCP, adapter tepercaya menukar
`telegram_user_id` menjadi token aktor singkat melalui
`POST /integrations/hermes/context`. Endpoint ini dilindungi service secret dan
tidak boleh dipanggil frontend. Detail terdapat pada
[Arsitektur MCP](./09-ARSITEKTUR-MCP.md).

## Konsistensi dan keamanan

- `update_id` dicatat untuk mencegah update Telegram diproses dua kali.
- Link token, OAuth state, dan action token memiliki masa berlaku dan sekali pakai.
- Token Google dienkripsi dan tidak pernah dikirim ke frontend, bot, atau Hermes.
- Service secret Hermes tidak dimasukkan ke prompt atau log percakapan.
- Operasi perubahan data tetap melalui RBAC, ownership, audit, dan outbox backend.
- Kegagalan Telegram atau kalender tidak menghapus meeting yang sudah tersimpan.
- Pencabutan tautan menonaktifkan pemetaan aktif tanpa menghapus histori audit.

## Status implementasi

Backend sudah menyediakan challenge OTP, polling status, penukaran session satu
kali, `/daftar KODE` legacy, webhook secret, deduplikasi update, command
agenda/undangan, callback respons, outbox, dan jembatan konteks Hermes. Aktivasi
bot nyata memerlukan token BotFather yang username-nya sama dengan konfigurasi.
Google OAuth client dan Fernet key hanya diperlukan ketika integrasi kalender
Google ikut diuji.
