# Arsitektur MCP dan Hermes SiTa

## Tujuan

MCP memberi Hermes akses terkontrol ke use case SiTa. MCP bukan chatbot di
website, bukan database baru, dan tidak memegang aturan bisnis sendiri. Website,
Telegram, REST API, dan MCP berakhir pada service serta database yang sama.

## Jembatan identitas Telegram ke Hermes

Hermes tidak boleh menerima `user_id`, email, atau role bebas dari prompt. Actor
diturunkan server-side dari `telegram_user_id` yang sudah tertaut.

```mermaid
sequenceDiagram
    participant T as Adapter Telegram/Hermes
    participant A as API SiTa
    participant DB as Database
    participant M as MCP SiTa

    T->>A: POST /integrations/hermes/context + service secret
    A->>DB: telegram_user_id -> TelegramAccount -> User
    A->>DB: Buat token aktor hashed, TTL singkat
    A-->>T: actorToken + identitas aman
    T->>M: Jalankan sesi stdio dengan SITA_MCP_ACTOR_TOKEN
    M->>DB: Validasi token -> User aktif
    M->>DB: Jalankan use case dengan RBAC/ownership
```

Token aktor yang sama juga dapat dipakai sebagai
`Authorization: Bearer <actorToken>` pada REST API. Dengan demikian adapter
Hermes dapat memilih MCP atau REST tanpa membuat skema identitas kedua.

## Kontrak bootstrap Hermes

Request hanya boleh berasal dari adapter server tepercaya:

```http
POST /integrations/hermes/context
X-SiTa-Hermes-Token: <service-secret>
Content-Type: application/json

{"telegramUserId":"123456789"}
```

Response:

```json
{
  "actorToken": "token-acak-sekali-ditampilkan",
  "expiresAt": "2026-08-20T13:15:00",
  "user": {
    "id": "demo-lecturer",
    "role": "lecturer",
    "lecturerCode": "DMD"
  },
  "mcp": {
    "transport": "stdio",
    "actorEnvironment": "SITA_MCP_ACTOR_TOKEN"
  }
}
```

Backend hanya menyimpan hash token. Penerbitan token baru untuk Telegram ID yang
sama mencabut token aktif sebelumnya. Token tidak diterbitkan untuk Admin, akun
nonaktif, atau Telegram yang belum tertaut.

## Tools yang tersedia

| Tool | Sifat | Fungsi |
|---|---|---|
| `lihat_status_saya` | baca | Memastikan actor, Telegram, dan provider kalender yang tertaut. |
| `cari_dosen` | baca | Mencari dosen aktif berdasarkan nama, email, atau kode. |
| `lihat_availability` | baca | Membaca availability dosen. |
| `lihat_meeting_saya` | baca | Membaca meeting yang boleh dilihat actor. |
| `buat_meeting` | tulis | Membuat meeting setelah pengguna mengonfirmasi detail. |
| `respons_undangan` | tulis | Menerima atau menolak undangan milik actor. |

Tool tidak menerima parameter role atau actor ID. Validasi peserta, durasi,
ownership, status meeting, audit, serta outbox selalu dilakukan domain service.

## Cara menjalankan sesi Hermes

Adapter Hermes memperoleh `actorToken`, lalu membuat proses MCP stdio khusus
sesi/pengguna:

```powershell
$env:SITA_MCP_ACTOR_TOKEN="token-aktor-dari-context"
$env:SITA_MCP_ALLOW_STATIC_ACTOR="false"
python -m app.mcp_server
```

Satu proses dengan satu environment actor tidak boleh dipakai bersamaan untuk
banyak dosen. Pilihan aman adalah proses stdio per sesi, atau adapter yang
memanggil REST API memakai Bearer token per request.

Fallback `SITA_MCP_ACTOR_EMAIL` hanya untuk Inspector/development lokal dan harus
dinonaktifkan pada deployment multi-user:

```env
SITA_HERMES_SERVICE_TOKEN=secret-acak-panjang
SITA_HERMES_ACTOR_MINUTES=15
SITA_MCP_ALLOW_STATIC_ACTOR=false
```

## Batas keamanan

- `X-SiTa-Hermes-Token` adalah service secret dan tidak boleh berada di frontend.
- Actor token tidak pernah dimasukkan ke prompt, response Telegram, atau log.
- Operasi tulis harus meminta konfirmasi eksplisit pengguna pada host Hermes.
- Streamable HTTP tidak boleh diekspos dengan actor environment global.
- TLS, rate limit, rotasi secret, redaksi log, dan audit wajib untuk production.
- Hermes tidak boleh mengakses token Google; akses kalender tetap melalui backend.
