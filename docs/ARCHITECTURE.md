# ARCHITECTURE.md — SIJADWAL-AI

> Status: DRAFT v1 (filled centrally 15 Jul 2026) — "How it's built" — diagrams & schemas. Decision reasoning lives in DEVELOPMENT_PLAN.

## 1. Topology
```mermaid
flowchart LR
  subgraph Input["Judul 8 — input layer"]
    TG[Telegram bot]
    FORM[crab.fit-style web form]
    OAUTH[Calendar OAuth sync\nGoogle / Outlook]
  end
  N8N[n8n orchestrator]
  API[apps/api — FastAPI\nOAuth, NLU extraction, availability]
  POOL[(PostgreSQL\navailability pool)]
  SOLVER[apps/solver — CP-SAT\nJudul 4, extended by Judul 3]
  SIPPROP[(SiPProp import\nPDF → CSV)]
  NOTIF[Email + ICS notifications]

  TG --> N8N --> API --> POOL
  FORM --> API
  OAUTH --> API
  POOL --> SOLVER --> NOTIF
  SIPPROP --> SOLVER
```

Component ↔ FR map (every component names the FRs it serves; FR definitions in SPEC §2):

| Component | Home | Serves | Notes |
|---|---|---|---|
| Telegram bot (BotFather token) + n8n Telegram nodes | `workflows/` | FR-J8-01..09, FR-J8-13 | Polling in dev (no public HTTPS on laptops); webhook in staging/prod |
| Web app (React + Vite + TS + Tailwind) | `apps/web` | FR-J8-02 (linking page), FR-J8-10 (availability form), FR-J8-11 (OAuth connect), FR-J3-07 (coordinator dashboard + review/approval) — screens in SPEC §4 | Web login per SPEC §6 OQ#1: Google/MS OAuth (one identity system) + campus-email magic link fallback |
| API service (FastAPI) | `apps/api` | FR-P-01/03/04/05, FR-J8-01..12, FR-J4-02 (aggregation), FR-J4-07 (email + ICS send), FR-J3-02 (SiPProp import) | **Sole DB writer** (design rule): n8n and web call API endpoints, never raw SQL, so validation + audit stay single-pathed; Alembic migrations live here |
| Eval harness | `apps/api/eval` | FR-J8-07, NFR-05 | n=61 eval set (mixed ID/EN); regression gate for any prompt/model change |
| Solver service (FastAPI + OR-Tools CP-SAT) | `apps/solver` | FR-J4-01/03/04/05/06/08, FR-J3-01/03/04/05/06 | **Stateless**: full input arrives in the request payload; never touches the DB (FR-J4-03) |
| n8n orchestrator | Docker; JSON exports version-controlled in `workflows/` | FR-P-06 (handoff), glue for FR-J8-08 (forwarding) and FR-J8-13 (negotiation relay) | Self-hosted; runs on the Azure Student VPS in staging |
| PostgreSQL | Docker volume | FR-P-01 + all tables (§3) | Single instance; nightly `pg_dump` (NFR-08) |
| Ollama (hermes3 default · qwen3:4b documented fallback) | Native on dev laptops / on-prem later | FR-P-02 (on-premise), FR-J8-06/07, invoked via FR-P-03 | Model name only in `.env` (`OLLAMA_MODEL`); RAM in §5; staging hosts no LLM (§7#1 decision) |
| Email + ICS sender (SMTP) | via `apps/api` | FR-J4-07 | Env-configured (`SMTP_*`), never hardcoded; initial target = campus SMTP / dedicated mailbox (§7#4 decision) |

## 2. Sequence — chat → availability (J8 section)
```mermaid
sequenceDiagram
  autonumber
  actor D as Dosen (Telegram)
  participant TG as Telegram Bot API
  participant N as n8n (workflows/)
  participant API as apps/api
  participant LLM as Ollama (model from .env)
  participant DB as PostgreSQL

  D->>TG: "Saya bisa Senin jam 10 sampai 12"
  TG->>N: Telegram Trigger (polling in dev)
  N->>API: POST /nlu/inbound (telegram_user_id, text)
  API->>DB: resolve identity via telegram_links (FR-J8-02)
  alt not linked
    API-->>N: link_required
    N->>TG: polite link-first message + web deep link (copy in DEMO_CASES)
  else linked
    API->>API: rule-based parse + intent first (FR-J8-06, FR-J8-03)
    opt rule miss - ambiguous tail only
      API->>LLM: extraction + intent prompt (FR-P-03 max 2 JSON retries then polite retry reply - NFR-06)
      LLM-->>API: intent + multi-slot JSON
    end
    API->>API: relative dates → absolute, Asia/Jakarta (FR-J8-04, deterministic code)
    alt intent = AMBIGU
      N->>TG: inline-keyboard clarification, never guess (FR-J8-05)
    else intent = INFO_KETERSEDIAAN
      N->>TG: HITL confirmation "Benar? (Ya/Ubah)" (FR-J8-09, FR-P-04)
      D->>TG: "Ya"
      TG->>N: callback
      N->>API: confirmed
      API->>DB: INSERT availability (source=telegram) + audit_log (FR-P-01, FR-P-05)
      N->>TG: saved-confirmation reply (copy in DEMO_CASES §1)
    end
  end
```

MEET_SPESIFIK / SIDANG_TA follow the same steps 1–10, then — after the same HITL confirmation — the request is **forwarded** to the §4 pipeline (FR-J8-08: the bot never computes schedules). NON_JADWAL gets a polite deflection and writes nothing (FR-J8-03).

## 3. Database schema (draft — jointly owned, lock in the joint schema session)
Initial tables (from DEVELOPMENT_PLAN v1.0 §3): dosen · topik_proposal · calendar_accounts · calendar_events · availability · scheduling_requests · sidang_assignments · audit_log · telegram_links (proposed: one-time telegram_user_id ↔ dosen_id linking). Column-level draft below; **Alembic migrations live in `apps/api`**; tables marked *(proposed)* are additions for the joint schema session to ratify.

- **`dosen`** — `id` PK · `kode` varchar(3) UNIQUE NOT NULL · `nama` text NOT NULL · `kk` text CHECK IN (CITI, DSIS, SEAL, ‹4th TBD — SPEC §6 OQ#6›) · `email` text NULL (presence in SiPProp to verify — SPEC §6 OQ#7) · `created_at`/`updated_at`. Written by the SiPProp import (FR-J3-02); read by everything.
- **`topik_proposal`** — `id` PK · `dosen_id` FK→dosen · `topik` text · `deskripsi` text · `jumlah_bimbingan` int (PBB1 — load input for FR-J3-04) · `kk` text · `import_id` FK→sipprop_imports · `source_row` int (SiPProp row — traceability for FR-J3-01). Written by import; read by the solver-payload builder.
- **`telegram_links`** — `telegram_user_id` bigint PK (one link max — FR-J8-02) · `dosen_id` FK UNIQUE · `linked_via` enum(oauth, magic_link) (SPEC §6 OQ#1) · `linked_at` · `revoked_at` NULL (unlink = revoke, keeps audit trail).
- **`calendar_accounts`** — `id` PK · `dosen_id` FK · `provider` enum(google, microsoft) · `access_token_enc` bytea (Fernet — NFR-02) · `refresh_token_enc` bytea · `scope` text (free/busy default — §0c#2) · `connected_at` · `last_sync_at` · `sync_status` enum(ok, error, expired) · UNIQUE(dosen_id, provider). Serves FR-J8-11.
- **`calendar_events`** — `id` PK · `account_id` FK · `provider_event_id` text · `starts_at`/`ends_at` timestamptz · `busy_status` enum(busy, free, tentative) · `title` text NULL (stays NULL unless §0c#2 opts in) · `jenis` enum(event, meeting, deadline) NULL (FR-J8-12 — dormant without titles) · `synced_at` · UNIQUE(account_id, provider_event_id). On account disconnect: rows + derived `availability` deleted; `audit_log` keeps only the fact of sync (DEMO_CASES §8 decision).
- **`availability`** — `id` PK · `dosen_id` FK · `starts_at`/`ends_at` timestamptz · `kind` enum(available, busy, **override_available**) — override_available = explicit lecturer override that beats calendar busy (SPEC §6 OQ#3 decision) · `source` enum(telegram, form, calendar) (FR-P-01) · `source_ref` text (message id / event id / form submission id) · `created_at` · `revoked_at` NULL. Overlaps allowed in-table; the aggregation step resolves them busy-wins (FR-J4-02).
- **`scheduling_requests`** — `id` PK · `jenis` enum(rapat_struktural, meet_spesifik, sidang_window) · `requested_by` FK→app_users · `constraint_json` jsonb (duration, participants, window, recurrence — FR-J4-08 — per-round preferences, and for sidang: the coordinator-supplied student list via CSV upload or form — §7#2 decision) · `window_start`/`window_end` date · `status` enum(pending, solving, proposed, negotiating, awaiting_approval, approved, booked, infeasible, cancelled, error) · `retry_count` int DEFAULT 0 · `last_error` text NULL (status-in-DB handoff — FR-P-06) · timestamps.
- **`slot_proposals`** *(proposed)* — `id` PK · `request_id` FK · `round` int (bound default 3 — SPEC §6 OQ#4) · `options` jsonb (ranked + score breakdown — FR-J4-04) · `feedback` jsonb (choice or free-text preference relayed by the bot — FR-J8-13/FR-J4-05) · `created_at`.
- **`sidang_assignments`** — `id` PK · `request_id` FK · `mahasiswa` text (name/NIM — supplied by the coordinator at request creation via CSV upload or form, §7#2 decision) · `topik_proposal_id` FK (SiPProp traceability — FR-J3-01) · `supervisor_dosen_id` FK (for the supervisor ≠ examiner check — FR-J3-05) · examiners in **`sidang_examiners`** (join table — §7#3 decision) · `kk_match` text · `starts_at`/`ends_at` · `room_id` FK NULL (FR-J3-06 — optional resource) · `status` enum(proposed, approved, rejected) (FR-J3-07) · timestamps.
- **`sidang_examiners`** — `assignment_id` FK→sidang_assignments · `dosen_id` FK→dosen · `examiner_no` smallint (examiner count/composition per sidang = §0c#3) · PK(assignment_id, dosen_id). Join table, not an array (§7#3 decision): load-balancing queries (FR-J3-04 — GROUP BY dosen_id) and per-assignment examiner attributes require it.
- **`rooms`** *(proposed)* — `id` PK · `name` text · `capacity` int NULL · `active` bool. Exists from day one but stays empty unless §0c#1 puts rooms in solver scope — enabling later is then data, not a CP-SAT reformulation (FR-J3-06).
- **`app_users`** *(proposed)* — `id` PK · `dosen_id` FK NULL (coordinator/admin may have none) · `role` enum(dosen, koordinator, admin) · `oauth_subject` text NULL (Google/MS web login — SPEC §6 OQ#1) · `campus_email` text UNIQUE · `created_at`. Magic-link tokens (hashed, expiring) = child table, detail at the joint session. Also answers v1.0 open item #4 (who triggers `scheduling_requests`).
- **`sipprop_imports`** *(proposed)* — `id` PK · `filename` · `sha256` · `imported_at` · `row_count` · `notes` text (structure deviations found at extraction — FR-J3-02 reconciliation).
- **`audit_log`** — `id` PK · `at` timestamptz · `actor_type` enum(dosen, koordinator, admin, system, bot) · `actor_id` · `action` text (availability.write, booking.commit, approval, intent.classified, override, …) · `entity` text · `entity_id` · `detail` jsonb. Written on every commit path (FR-P-05); intent classifications land here for prompt tuning (v1.2 gap-closing plan).

## 4. Pipeline & agent handoff
Dev: periodic polling (not webhooks — dev laptops lack public HTTPS). Agent handoff: status-in-DB with retry (upgrade path: queue). Graph subscription renewal (~3 days) = scheduled M5 task: an n8n cron workflow renews every subscription at least every 3 days once webhooks replace polling (§7#5 decision).

Request lifecycle (pipeline; FR IDs on each stage):

```mermaid
flowchart TD
  REQ["scheduling_requests row created:<br/>coordinator dashboard (FR-J3-07) or bot forward after HITL (FR-J8-08/09)"] --> POLL["n8n polls status=pending (FR-P-06)"]
  POLL --> AGG["apps/api aggregates availability:<br/>3 sources normalized, busy-wins + explicit override (FR-J4-02)"]
  AGG --> SOLVE["apps/solver POST /solve — stateless (FR-J4-03)<br/>hard: zero double booking (FR-J4-01)<br/>sidang blocks: KK match (FR-J3-01) · window (FR-J3-03) · load quota/objective (FR-J3-04) · supervisor≠examiner (FR-J3-05) · rooms if provided (FR-J3-06)"]
  SOLVE -->|feasible| RANK["3 ranked options + explanations (FR-J4-04)"]
  SOLVE -->|INFEASIBLE| LADDER["relaxation ladder report R1–R4 (FR-J4-06)<br/>zero double booking never relaxed"]
  LADDER -->|"still infeasible"| OVR["R5 coordinator override — manual, audit-logged (FR-J4-06, FR-P-05)"]
  RANK --> NEGO{"negotiation: preference given & round ≤ 3?"}
  NEGO -->|"yes — preference via bot (FR-J8-13)"| RESOLVE["re-solve with added constraints (FR-J4-05)"] --> RANK
  NEGO -->|"option accepted"| GATE{"commit gate (FR-P-04)"}
  GATE -->|"structural/meet: participant confirmation"| BOOK
  GATE -->|"sidang: coordinator approval (FR-J3-07)"| BOOK["booking committed + audit_log (FR-P-05)"]
  BOOK --> NOTIF["email + ICS to participants (FR-J4-07)<br/>+ Telegram relay via bot"]
```

Negotiation & booking handoff (sequence):

```mermaid
sequenceDiagram
  autonumber
  actor C as Coordinator
  actor D as Dosen (participants, via bot)
  participant W as apps/web
  participant N as n8n
  participant API as apps/api
  participant S as apps/solver
  participant M as Email (SMTP + ICS)

  C->>W: create scheduling request (structural / sidang window)
  W->>API: POST /requests → status=pending
  N->>API: poll pending (FR-P-06 status-in-DB, retry on error)
  N->>API: build solver payload (FR-J4-02 aggregation)
  API->>S: POST /solve (base + optional J3 blocks — FR-J4-03)
  S-->>API: 3 ranked options (FR-J4-04) or INFEASIBLE + ladder (FR-J4-06)
  N->>D: bot presents options (FR-J8-13)
  D-->>N: choice, or free-text preference "8–11 saya free"
  opt preference given (round ≤ 3)
    N->>API: add constraint → re-solve (FR-J4-05)
    API->>S: POST /solve (updated payload)
    S-->>API: updated ranked options
  end
  D-->>N: confirm chosen slot (HITL — FR-P-04)
  opt sidang request
    C->>W: review conflicts + load, approve proposal (FR-J3-07)
  end
  N->>API: commit booking (+ audit_log — FR-P-05)
  API->>M: email + .ics to all participants (FR-J4-07)
  N->>D: Telegram confirmation relay
```

`scheduling_requests.status` state machine: `pending → solving → proposed → negotiating (≤3 rounds) → awaiting_approval (sidang only) → approved → booked`; any step may go `→ error` (retried, FR-P-06) or `→ infeasible` (ladder/override, FR-J4-06) or `→ cancelled`. Solver stays stateless: every `/solve` call carries the full payload; all state lives in these rows.

## 5. RAM / resource budget (measured on RTX 4060 laptop, 16GB RAM)
| Component | RAM | Notes |
|---|---|---|
| hermes3 8B (Ollama) — default NLU | 5.6 GB loaded | p50 4.2s, p95 4.9s on the eval set; unloaded by default on dev laptops |
| qwen3:4b (Ollama) — documented fallback | 3.9 GB loaded | p50 45.6s with thinking ON (accuracy leader), 3.7s no-think; kept pulled for the v1.2 revisit trigger |
| PostgreSQL + n8n | ~1–2 GB | |
| apps/api + apps/solver (uvicorn ×2) | ~0.3–0.6 GB (estimate) | Idle Python services; CP-SAT peaks transiently during solve — measure on the reference load at M3/M4 (NFR-04) |
| apps/web | ~0.3 GB dev (Vite) / ~0 prod (estimate) | Static build in staging/prod |
| bge-m3 (stretch — FR-J3-08) | ~1.2 GB loaded (estimate) | NOT resident by default (§0d: no LLM resident on dev laptops); load on demand only |
| **Worst case concurrent (dev laptop)** | **≈ 8–9 GB with hermes3 loaded** | Fits 16 GB comfortably; 8 GB laptops rely on Ollama auto-unload (DEVELOPMENT_PLAN §7) |

Staging (Azure for Students VPS): n8n + PostgreSQL + apps; the VPS hosts **no LLM** (§7#1 decision) — the rule-based path runs fully, and any message needing the LLM gets the NFR-06 degradation reply. Full-LLM demos run on a dev laptop / on-prem. Any other project sharing the machine/Ollama instance registers in `infra/README.md` (DEVELOPMENT_PLAN §8).

## 6. Non-functional targets
LLM extraction fallback: p50 ≤5s (hermes3 measured 4.2s). Extraction accuracy ≥90% on the committed eval set (currently unmet — see DEVELOPMENT_PLAN v1.2 gap-closing plan); gate operationalization: intent ≥90% AND slot-field ≥90% on the *common*-tagged subset (SPEC §6 OQ#2). Solver: reference load 40 sidang / 20 lecturers / 2-week window solves in ≤60 s on a dev laptop (proposed — NFR-04). Degradation: rule-based path independent of Ollama (NFR-06). Portability: everything via Docker Compose (NFR-07). Full NFR set with verification methods lives in SPEC §3 (NFR-01..08) — this section is a pointer to avoid drift.

## 7. Open questions
Supervisor items stay in DEVELOPMENT_PLAN §0c (rooms → `rooms` table stays empty; titles → `calendar_events.title` stays NULL). Architecture-level items raised here — all five resolved by team decision, 15 Jul 2026:

1. ✅ **Staging LLM placement** — RESOLVED: the staging VPS hosts **no LLM**. The rule-based path runs fully; any message that would need the LLM gets the NFR-06 degradation reply. Full-LLM demos run on a dev laptop / on-prem. Reflected in §1 (Ollama row) and §5.
2. ✅ **Student list source** — RESOLVED (MVP): the coordinator supplies the student list (CSV upload or form) when creating the `scheduling_request`. Official source system to confirm with the supervisor in the group chat — non-blocking. Reflected in §3 (`scheduling_requests`, `sidang_assignments`) and SPEC FR-J3-03 / screens #4.
3. ✅ **Examiner storage** — RESOLVED: join table `sidang_examiners`, not an array — load-balancing queries (FR-J3-04) and per-assignment examiner attributes require it. Reflected in §3. Residual for the joint schema session: app_users/magic-link token detail only.
4. ✅ **SMTP** — RESOLVED: env-configured (`SMTP_*`); initial target = campus SMTP / dedicated mailbox; provider never hardcoded. Reflected in §1.
5. ✅ **Graph subscription renewal** — RESOLVED as assigned work, not an open question: scheduled M5 task — an n8n cron workflow renews subscriptions at least every 3 days once webhooks replace polling (staging/prod). Reflected in §4.
