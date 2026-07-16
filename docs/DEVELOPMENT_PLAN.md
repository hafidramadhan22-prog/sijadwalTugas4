# SIJADWAL-AI — Development Plan

**Integration of Judul 3, 4, 8** · Single source of truth for decisions. Every change = a changelog entry with its reason.

---

## Changelog

### v1.2 — 15 July 2026 (NLU model bake-off + decision)
1. **Default NLU model = `hermes3` (8B) via Ollama.** Bake-off on the shared eval set (n=61, identical prompt & scorer): qwen3:4b+thinking — field 81%, intent 52/61, exact 31/61, p50 45.6s, RAM 3.9 GB · qwen3:4b no-think — field 75%, intent 47/61, exact 19/61, p50 3.7s · hermes3 — field 75%, intent 40/61, exact 16/61, p50 4.2s, RAM 5.6 GB. **qwen3+thinking led on accuracy; hermes3 was chosen anyway** (team-lead decision) on these grounds: (a) ~10× lower latency than the accuracy-leading config — material for chat UX; (b) strategic alignment with the supervisor's agent direction (Hermes as post-KP foundation); (c) the design is model-agnostic, so the cost of being wrong is one line in `.env`.
2. **Guardrails attached to this decision:** `qwen3:4b` (thinking ON) is the **documented fallback**. **Revisit trigger:** if hermes3 does not reach the ≥90% extraction criterion on the eval set by end of M1 (after hermes-specific prompt tuning + rule-based coverage of common patterns), the default switches to qwen3+thinking — no re-litigation needed, the trigger is pre-agreed.
3. **Gap-closing plan (M1):** rule-based extraction handles common patterns BEFORE any LLM (so LLM accuracy only applies to the hard tail); hermes-specific prompt iteration (the bake-off used one shared prompt for fairness — prompt fixes alone lifted qwen3 from 50%→81%, similar headroom expected); eval-set cleanup (inconsistent `status` field, `NON_JADWAL` intent added late).
4. The bake-off harness (evalset.jsonl n=61, run.py, rescore.py, dumps) is committed under `apps/api/eval/` as a permanent regression gate.

### v1.1 — 14 July 2026 (Q&A meeting outcomes + team curation)
1. **Telegram bot is back in scope** as 1 of 3 input paths (chat NLU + "staff-replacement" negotiation role; 3 time options). Reason: explicit supervisor decision in the Q&A meeting — supersedes the v1.0 pivot that removed the chatbot.
2. **Three official input paths (J8):** Telegram bot · crab.fit-style web form · calendar OAuth sync (per-lecturer opt-in). Reason: supervisor confirmed the diagram ("yes betul") + "there is also a Telegram bot".
3. **Official success criteria adopted** (see §0b). Reason: criteria document shown by the supervisor in the meeting.
4. **Internal funding proposals split into 2–3 (per judul)**, not one combined. Reason: one proposal ≈ Rp 10–15M < server cost ≈ Rp 20–30M.
5. **Dev/staging on Azure for Students** (VPS for n8n) while awaiting the server; **portability mandatory** (Docker). Reason: supervisor direction.
6. **Hermes is not a KP deliverable** — KP core = local models + n8n; `hermes3` stays pulled on the same Ollama instance as the post-KP agent foundation and tool-calling escalation path (supervisor direction: agent-based architecture because the system will be extended after KP). *(v1.2 note: hermes3 has since been promoted to default NLU model — see v1.2.)*
7. **SiPProp via the supervisor's PDF attachment** (OneDrive) — no API, no scraping. Reason: data already provided.
8. **Rule-based = default classification/extraction, LLM as fallback.** Reason: consistent with v1.0 §5 + validation finding #10.
9. **Dev uses polling, not webhooks.** Reason: dev laptops have no public HTTPS (validation #6).

### v1.0 — 14 July 2026 (supervisor's original document)
Three problems merged into one pipeline; Judul 8 pivoted to a Calendar OAuth connector; SiPProp confirmed as the data source; n8n + Qwen3 4B (Hermes3 pulled for other projects on the shared machine).

## 0b. Success Criteria (official, from the supervisor)
1. Lecturer availability captured automatically (Telegram / crab.fit-style / calendar sync)
2. Schedule-extraction accuracy ≥90% on common message patterns
3. Zero double booking
4. Examiner matching validated against SiPProp data
5. All AI components run on-premise
6. Structured scheduling significantly faster than the manual baseline (measure the baseline!)

## 0c. Open items — AWAITING SUPERVISOR DECISION (ask in the group chat)
| # | Item | Cost of deciding late |
|---|---|---|
| 1 | **Sidang rooms**: in solver scope, or out of scope (coordinator assigns manually)? | Adding rooms later significantly reformulates the CP-SAT model |
| 2 | **Calendar privacy scope**: free/busy-only default, event titles opt-in? (v1.0 pulled titles) | Adoption risk + lecturer privacy |
| 3 | **Supervisor ≠ examiner rule** + other sidang domain rules (min/max examiners, KK composition)? | Core J3 constraints wrong |
| 4 | Examiner load: official quota vs automatic equalization | Hard constraint vs objective |
| 5 | Final repo structure: team repo vs supervisor's GitHub | — |

## 0d. Open items — team decisions (from the 14 Jul validation)
- Infeasibility fallback: formalize the relaxation ladder + coordinator override (half-answered by the negotiation loop) · Graph subscription renewal (~3 days) · agent handoff: status-in-DB + retry (queue = upgrade path) · embedding topic-match = stretch goal · NFR + testing/CI + minimal backup written into SPEC/repo · no LLM resident by default on dev laptops (RAM).
- ~~NLU model bake-off~~ → **RESOLVED in v1.2** (hermes3 default with fallback + revisit trigger).
- Hermes-specific prompt tuning for extraction (the bake-off prompt was shared for fairness) — part of the v1.2 gap-closing plan.

---

## 1. Problem & Pipeline (v1.0, still valid + v1.1 corrections)
Three interlinked items: J8 (input layer — NOW 3 paths, see changelog v1.1) → shared calendar / availability pool (PostgreSQL) → J4 (CP-SAT scheduling engine) → J3 (sidang: + KK/topic matching from SiPProp + load balancing + 1–2 week window). Orchestration: n8n.

## 2. Data Source — SiPProp
Columns: Lecturer Code · Name · Proposal Topic · Description · Supervision Count (PBB1). Official KK: CITI, DSIS, SEAL + 1 KK (abbreviation unconfirmed). Status: data provided as PDF (OneDrive) → extract to CSV → import to DB. Never re-enter manually — SiPProp remains the single source of truth.

## 3. Database (initial schema — lock in the joint schema session of all 3 groups)
dosen · topik_proposal · calendar_accounts (encrypted tokens) · calendar_events · availability · scheduling_requests · sidang_assignments · audit_log. Details: ARCHITECTURE.md §3.

## 4. Agent Breakdown
J8 Input/Sync (3 paths → pool; rule-based→LLM classification) · J4 Scheduling Engine (CP-SAT; ranking; negotiation loop; booking + ICS) · J3 Sidang (KK-match + fairness + window constraints; coordinator approval). The LLM never decides schedules.

## 5. LLM & Compute
Rule-based default → **hermes3 (8B) via Ollama** as the LLM fallback for ambiguous text (see changelog v1.2 for the decision record, fallback model, and revisit trigger). qwen3:4b stays pulled as the documented fallback. Upgrade models if server specs allow. Register RAM of every resident model in infra/README.

## 6. Milestones (estimates; 3 groups in parallel)
| # | Milestone | Group | Estimate |
|---|---|---|---|
| M0 | Repo scaffold + dev env + joint schema session | All | 1 wk |
| M1 | Availability form + Telegram bot extraction (eval set n=61; rule-based coverage + hermes prompt tuning; ≥90% gate = revisit trigger) | J8 | 2–3 wks |
| M2 | SiPProp import (PDF→CSV→DB) | J3 | 1 wk |
| M3 | Basic CP-SAT solver (mock availability first) + measure manual baseline | J4 | 2 wks |
| M4 | Sidang constraints (KK match, fairness, window) | J3 | 2 wks |
| M5 | Calendar OAuth sync + full n8n orchestration + ICS notifications | J8 + all | 2 wks |
| M6 | E2E test vs success criteria + handover docs | All | 1–2 wks |

Ordering note: manual input (form) & mock data PRECEDE OAuth — de-risks without waiting on OAuth complexity (validation #5, adapted to 3 parallel groups).

### Task detail per milestone (M1–M5)

FR IDs → SPEC §2; copy → DEMO_CASES; diagrams/schema → ARCHITECTURE. M0 and M6 stay as tabled.

**M1 — J8: Availability form + Telegram bot extraction** *(depends on the M0 joint schema session: `availability`, `telegram_links`, `app_users`)*
1. One-time account linking: `telegram_links` + web linking page + link-first copy; web login = Google/MS OAuth + campus-email magic link (FR-J8-02; SPEC §6 OQ#1; DEMO §5).
2. Rule-based extractor + intent classifier for common patterns, with the documented pattern list; deterministic date normalization, Asia/Jakarta (FR-J8-06, FR-J8-04).
3. hermes3 fallback via `.env`-configured Ollama only (FR-P-03); ≤2 JSON retries then the degradation reply (NFR-06; DEMO §9).
4. Five-intent branching + inline-keyboard clarification + NON_JADWAL deflection (FR-J8-03, FR-J8-05; DEMO §6).
5. HITL confirmation in every branch + audit logging of writes and classifications (FR-J8-09, FR-P-04, FR-P-05; DEMO §1).
6. crab.fit-style availability form incl. the busy-override dialog (FR-J8-10; DEMO §7).
7. Gap-closing programme: eval-set cleanup + *common/hard* tagging, hermes-specific prompt tuning, rule coverage growth (FR-J8-07; SPEC §6 OQ#2).
8. n8n workflow (Telegram trigger → api, polling) committed to `workflows/`.
**Exit gate:** intent ≥90% AND slot-field ≥90% on the common-tagged eval subset (`apps/api/eval`); if unmet, the v1.2 revisit trigger fires — default flips to qwen3+thinking, no re-litigation.

**M2 — J3: SiPProp import (PDF → CSV → DB)**
1. PDF → CSV extraction script; verify the actual structure and record deviations (FR-J3-02; SPEC §6 OQ#7).
2. Reconciliation: row counts, KK values — 4th abbreviation chased in the group chat (SPEC §6 OQ#6); `sipprop_imports` metadata row per run.
3. Rerunnable upsert into `dosen` + `topik_proposal` with `source_row` traceability (groundwork for FR-J3-01).
4. Import-validation UI copy per DEMO §4.
**Exit gate:** re-running the import produces zero duplicates and a reconciled row count.

**M3 — J4: Basic CP-SAT solver (mock availability first) + manual baseline**
1. **First task, before any solver code:** manual-baseline measurement — interview the current scheduling staff, commit a dated method+numbers note to `docs/` (FR-J4-09; success criterion #6 needs this number before the system changes behavior).
2. Stateless `POST /solve` FastAPI service with the J3-extendable request schema; seeded determinism (FR-J4-03).
3. Zero-double-booking hard constraint + automated overlap test suite (FR-J4-01).
4. Availability aggregation (3 sources, busy-wins + explicit override) — driven by mock fixtures per the ordering note (FR-J4-02).
5. Ranked top-3 with per-slot explanations; re-solve accepting preference payloads, ≤3 rounds (FR-J4-04, FR-J4-05).
6. Relaxation ladder R1–R5 structured report — rung order ratified at the 3-day meeting (FR-J4-06).
7. Weekly-recurrence support (FR-J4-08 — Should; drop first if the estimate slips).
**Exit gate:** solver test suite green incl. overlap proofs; baseline note committed.

**M4 — J3: Sidang constraints (KK match, fairness, window)**
1. J3 constraint blocks added to `/solve` without forking J4 (FR-J4-03): KK match traceable to SiPProp rows (FR-J3-01), 1–2 week window batch (FR-J3-03), BOTH load-balancing modes behind one config flag (FR-J3-04), supervisor ≠ examiner toggle, default on (FR-J3-05), rooms as optional resource (FR-J3-06). `sidang_examiners` join table (ARCHITECTURE §7#3).
2. Reference fixture 40 sidang / 20 lecturers / 2-week window: NFR-04 timing test + zero-double-booking proof + both balancing modes demonstrated.
3. Coordinator flow: student-CSV upload at request creation (ARCHITECTURE §7#2), review screen with load/conflict views, approval + scoped re-approval (FR-J3-07; DEMO §4).
4. Stretch, never blocking: bge-m3 topic similarity as advisory re-ranking (FR-J3-08).
**Exit gate:** reference fixture solves within target; every assignment traceable to a SiPProp row; nothing notified before approval.

**M5 — J8 + all: Calendar OAuth sync + full n8n orchestration + ICS notifications**
- **J8:** OAuth connect for Google + Microsoft, free/busy-only scope, Fernet-encrypted tokens, trust-line copy (FR-J8-11; DEMO §8) · periodic sync → pool · disconnect-deletion semantics (DEMO §8 decision) · negotiation front-end relay over Telegram (FR-J8-13; DEMO §2) · event classification ONLY if §0c#2 resolves titles-in (FR-J8-12).
- **J4:** email + ICS sender, `SMTP_*` env-configured (FR-J4-07; ARCHITECTURE §7#4); booking-commit path wired to the gates (FR-P-04).
- **All (n8n):** full J8→J4→J3 handoff with status-in-DB retry + the kill-a-worker integration test (FR-P-06) · Graph-subscription-renewal cron workflow, ≤3-day cycle, when webhooks replace polling (ARCHITECTURE §7#5) · staging deploy to the Azure Student VPS — no LLM, degradation mode verified (ARCHITECTURE §7#1); doubles as the NFR-07 portability exercise.
**Exit gate:** end-to-end DEMO §2 (negotiation) and DEMO §3 (structural incl. INFEASIBLE ladder) runnable on staging with rule-based phrasings; ICS imports cleanly into Google Calendar and Outlook.

## 7. Dev specs (laptops)
Min 8GB RAM (tight), comfortable 16GB; AVX2 CPU; GPU optional (hermes3 measured at p50 4.2s on an RTX 4060 laptop). Ollama unloads models by default on laptops.

## 8. Infra / shared machine
Any other project sharing the machine/Ollama instance must register in infra/README.md (model, RAM, usage hours).
