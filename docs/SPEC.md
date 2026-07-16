# SPEC.md — SIJADWAL-AI (SRS)

> Status: DRAFT v1 (filled centrally 15 Jul 2026) — groups review via PR. Follow `DOC_STANDARD.md`. FR format: ID · description · source (which meeting/doc) · phase · MoSCoW · acceptance criteria.

## 1. Actors & roles
- Lecturer (owns availability; interacts via Telegram bot / web form / their own calendar)
- Sidang coordinator / scheduling staff (creates scheduling requests, approves schedules)
- System admin (account management, SiPProp import)
- Student (mahasiswa) — passive stakeholder only: receives final sidang notifications (email + ICS); no system access. The system is for lecturers (Q&A 14 Jul, D1)
- *Not an actor:* the Telegram bot plays the "staff-replacement mediator" persona (Q&A 14 Jul, D1) — it is a system component; its behaviour is specified in FR-J8 and DEMO_CASES.

## 2. Functional requirements

### FR-P — Shared platform (jointly owned; change only via PR + 3-day meeting)
| ID | Requirement | Source | Phase | MoSCoW | Acceptance criteria |
|---|---|---|---|---|---|
| FR-P-01 | Single availability pool in PostgreSQL fed by 3 input paths | Q&A meeting 14 Jul | M1 | Must | Schema agreed by all 3 groups; all three paths write to the same tables |
| FR-P-02 | All AI components run on-premise (local Ollama); no lecturer/schedule data sent to cloud LLM APIs. Only allowed external traffic: Google/Microsoft OAuth + calendar endpoints | Success criteria #5 (§0b); CLAUDE principles 1–2 | All | Must | Dependency/egress review per release finds no cloud-LLM endpoint; `.env` contains no cloud LLM keys; OAuth/calendar hosts are the only external hosts in config |
| FR-P-03 | Model-agnostic LLM access: model name lives only in `.env` (`OLLAMA_MODEL`); all calls go through the Ollama API | DEVELOPMENT_PLAN v1.2 | M1 | Must | Switching hermes3 ↔ qwen3:4b is a one-line `.env` change with zero code edits; the eval harness (`apps/api/eval`) runs unchanged against either model |
| FR-P-04 | Human-in-the-loop before the system commits anything on a lecturer's behalf (availability plot, booking, sidang assignment) | CLAUDE principle 5; Q&A 14 Jul D3 | M1 | Must | Every commit path ends in an explicit lecturer confirmation or coordinator approval — no exceptions; DEMO_CASES shows the confirmation copy per branch; verified per branch in tests |
| FR-P-05 | Audit log of every write of lecturer data and every automated decision (intent classification, solver run, booking, approval) | DEVELOPMENT_PLAN v1.0 §3 (`audit_log`); README ethics | M1 | Must | Each availability write, booking, assignment and approval carries actor + timestamp + source path in `audit_log`; intent classifications are logged for eval/prompt tuning |
| FR-P-06 | Agent handoff (J8→J4→J3 via n8n) uses status-in-DB with retry; message queue = documented upgrade path | Validation 14 Jul (§0d) | M5 | Should | Killing a worker mid-handoff loses no request: request status stays queryable and a retry picks it up; covered by an integration test |

### FR-J8 — Input layer & calendar sync (Judul 8 group)
| ID | Requirement | Source | Phase | MoSCoW | Acceptance criteria |
|---|---|---|---|---|---|
| FR-J8-01 | Schedule extraction from Telegram chat ("bisa Senin 10:00") → plot availability after confirmation | Success criteria #1–2 | M1 | Must | ≥90% accuracy on the committed eval set (n=61, mixed ID/EN) — measured by `apps/api/eval` harness; rule-based handles common patterns before the LLM |
| FR-J8-02 | One-time account linking telegram_user_id ↔ dosen_id via the web — never per-session login; unlinked users get a polite link-first message | J8 draft workflow review notes (docs/archive); prompt-judul8 | M1 | Must | Linking happens once via the web linking page (lecturer authenticates via web login — §6 OQ#1 decision); afterwards every chat resolves dosen_id with no login step; an unlinked user always gets the link-first copy (DEMO_CASES) and nothing is written; DB constraint: one telegram_user_id maps to at most one dosen_id |
| FR-J8-03 | Intent classification of every message into INFO_KETERSEDIAAN / MEET_SPESIFIK / SIDANG_TA / AMBIGU / NON_JADWAL | J8 draft workflow (docs/archive); eval set v1.2 (NON_JADWAL added late) | M1 | Must | Intent accuracy reported by the eval harness across all 5 intents; AMBIGU never reaches J4/J3 without clarification (FR-J8-05); NON_JADWAL gets a polite deflection and writes nothing |
| FR-J8-04 | Multi-slot parsing: several days and several time ranges in one message, normalized to absolute dates/times (Asia/Jakarta) relative to the message timestamp | J8 draft workflow §4 (docs/archive) | M1 | Must | Eval-set multi-slot cases produce the nested per-day JSON with correct absolute dates; "besok/lusa/‹weekday›" resolved deterministically by code, not the LLM; ambiguous times ("jam 1-2") carry an ambiguity note and force confirmation |
| FR-J8-05 | Inline-keyboard clarification for AMBIGU intent and for ambiguous person/KK matches — the bot never guesses | J8 draft workflow §5 + review notes (docs/archive) | M1 | Must | Every AMBIGU classification yields an inline keyboard (intent buttons + cancel); an ambiguous target person yields candidate buttons; no downstream processing until the user taps; taps are audit-logged |
| FR-J8-06 | Rule-based extraction/classification runs first; the LLM (default hermes3 via Ollama) handles only the ambiguous tail | DEVELOPMENT_PLAN v1.1 #8, v1.2 | M1 | Must | Rule-pattern list documented in `apps/api`; logs prove common patterns never call Ollama; LLM invoked only on rule miss, via FR-P-03 (model from `.env` only) |
| FR-J8-07 | M1 accuracy gap-closing: rule-based coverage of common patterns + hermes-specific prompt tuning + eval-set cleanup (`status` field, NON_JADWAL) | DEVELOPMENT_PLAN v1.2 gap-closing plan | M1 | Must | Combined pipeline (rules → hermes3) passes the M1 exit gate on the eval set: intent accuracy ≥90% AND slot-field accuracy ≥90% on the common-tagged subset, exact match reported as secondary (§6 OQ#2 decision). As of v1.2 **no model meets 90% alone** (best: qwen3+thinking, field 81%). If still <90% at end of M1, the pre-agreed revisit trigger fires: default flips to qwen3+thinking, no re-litigation (v1.2) |
| FR-J8-08 | The bot never computes schedules: it extracts + confirms + forwards via n8n to J4/J3, then relays results back | J8 draft workflow review note #2 (docs/archive); CLAUDE principle 3 | M1 | Must | Bot/API code contains no slot-search, booking, or KK-verification logic (code-review checklist item); scheduling intents produce a `scheduling_requests` row forwarded via n8n; solver results are relayed, not recomputed |
| FR-J8-09 | HITL confirmation in every bot branch, including MEET_SPESIFIK | J8 draft workflow review note #3 (docs/archive); CLAUDE principle 5 | M1 | Must | For each intent branch DEMO_CASES contains the confirmation copy; tests prove no availability write and no forward to J4/J3 happens before the user confirms |
| FR-J8-10 | crab.fit-style web availability form (week grid) | Q&A 14 Jul B1/B4; success criteria #1 | M1 | Must | Lecturer paints availability on a week grid; submitted slots land in the shared pool attributed to the correct dosen_id (FR-P-01); every write is audit-logged (FR-P-05); web login = Google/Microsoft OAuth or campus-email magic link (§6 OQ#1 decision) |
| FR-J8-11 | Calendar OAuth sync (Google Calendar + Microsoft Outlook), per-lecturer opt-in, minimal scope: free/busy by default; event titles pending §0c#2 | DEVELOPMENT_PLAN v1.1 #2; Q&A 14 Jul B3; CLAUDE principle 2 | M5 | Must | Lecturer connects/disconnects via the web; requested scope is free/busy-only by default; busy blocks appear in the pool within one polling cycle; tokens Fernet-encrypted (NFR-02) |
| FR-J8-12 | Event classification (event/meeting/deadline) for synced calendar items — rule-based first, LLM fallback | DEVELOPMENT_PLAN v1.0 §4 (J8 agent) | M5 | Should | Applicable only if event titles are in scope (OPEN §0c#2). With titles: classification accuracy reported on a labeled sample; without titles: busy blocks feed availability unclassified and this FR stays dormant |
| FR-J8-13 | Negotiation front-end: bot presents J4's 3 ranked options, collects a choice or a free-text preference ("8–11 saya free"), forwards it to J4 for re-solve, relays the outcome | Q&A 14 Jul D3; DEVELOPMENT_PLAN v1.1 #1 | M5 | Must | Options rendered as inline keyboard + summary text; a free-text preference goes through the same extraction path (FR-J8-01/04) and reaches J4 as added constraints (FR-J4-05); the final slot is booked only after explicit confirmation (FR-J8-09) |

### FR-J4 — Scheduling engine (Judul 4 group)
| ID | Requirement | Source | Phase | MoSCoW | Acceptance criteria |
|---|---|---|---|---|---|
| FR-J4-01 | Zero double booking as a hard solver constraint | Success criteria #3 | M3 | Must | Test suite proves no overlapping assignment per lecturer |
| FR-J4-02 | Availability aggregation: all three input paths (declared chat/form slots + calendar busy blocks) normalized into per-lecturer free/busy intervals as solver input | DEVELOPMENT_PLAN v1.0 §4; FR-P-01 | M3 | Must | Fixture combining all 3 sources aggregates to the correct intervals (unit tests); precedence rule "busy from any source overrides declared-available on overlap" implemented + tested; an explicit lecturer override ("I am available then anyway") beats calendar busy and is audit-logged (§6 OQ#3 decision) |
| FR-J4-03 | Solver is a stateless FastAPI service (`apps/solver`) whose request schema J3 can extend without forking | CLAUDE stack; DEVELOPMENT_PLAN v1.0 §4 | M3 | Must | `POST /solve` accepts base constraints + optional J3 constraint blocks (ignored when absent); identical input → identical output (fixed seed); no server-side session state; J3 (M4) adds constraints without modifying J4 code paths |
| FR-J4-04 | Ranked candidate slots (default top-3) with a per-slot explanation | Q&A 14 Jul D3 ("3 opsi waktu"); DEVELOPMENT_PLAN v1.0 §4 | M3 | Must | Response is an ordered list with a score breakdown (participants available, preference fit, load effect); ordering deterministic for identical input; N configurable, default 3 |
| FR-J4-05 | Negotiation re-solve: accept preference/constraint updates and return updated ranked options until acceptance or escalation | Q&A 14 Jul D3 | M3 | Must | A preference payload (time-window restriction, cannot-attend) re-solves and returns new options; rounds bounded (default 3 — proposal, Open Question #4), then escalate to FR-J4-06; the end-to-end loop over Telegram lands in M5 with FR-J8-13 |
| FR-J4-06 | Explicit infeasibility relaxation ladder ending in coordinator override; zero double booking is never relaxed at any rung | Validation 14 Jul (§0d); success criteria #3 | M3 | Must | On INFEASIBLE the API returns a rung-by-rung relaxation report: R1 widen date/time window → R2 include non-preferred hours → R3 drop optional participants → R4 shorten/split duration → R5 coordinator override (manual, audit-logged). Rung order = team proposal to ratify at the 3-day meeting (changelog entry when locked). Tests prove no rung can produce a double booking |
| FR-J4-07 | Booking notification: email + ICS attachment to all participants after confirmation/approval | TECH_STACK (proposal); milestone M5 | M5 | Must | An approved booking sends an email with an RFC-5545 `.ics` that imports cleanly into Google Calendar and Outlook (title, WIB times, participants); sent only after HITL/approval (FR-P-04); delivery logged |
| FR-J4-08 | Recurring/structural meetings (e.g., weekly rapat struktural across a semester window) | DEVELOPMENT_PLAN v1.0 §1 (problem No 4) | M3 | Should | A request may declare weekly recurrence + window; solver returns a slot valid for all occurrences or per-occurrence exceptions; double-booking checked per occurrence |
| FR-J4-09 | Manual-baseline measurement: time/effort of the current manual scheduling process captured BEFORE the system exists | Success criteria #6 (§0b); milestone M3 note | M3 | Must | A dated baseline note (method, respondent, hours per structural meeting and per sidang window) committed to `docs/` before the M6 E2E comparison; success criterion #6 is measured against it |

### FR-J3 — Sidang scheduling (Judul 3 group)
| ID | Requirement | Source | Phase | MoSCoW | Acceptance criteria |
|---|---|---|---|---|---|
| FR-J3-01 | Examiner matching validated against SiPProp data (KK/topic) | Success criteria #4 | M4 | Must | Every assignment traceable to a SiPProp row |
| FR-J3-02 | SiPProp import pipeline: PDF (supervisor's OneDrive attachment) → CSV → DB (`dosen`, `topik_proposal`); actual PDF structure to verify after extraction | DEVELOPMENT_PLAN v1.1 #7; Q&A 14 Jul C4; v1.0 §2 | M2 | Must | Pipeline produces a CSV whose row count reconciles against the PDF; import is rerunnable (upsert, no duplicates); expected columns (Kode Dosen, Nama, Topik Proposal, Deskripsi, Jumlah Bimbingan/PBB1, KK) — deviations found at extraction are logged and the structure note updated; KK values ∈ {CITI, DSIS, SEAL, 4th abbreviation TBD — Open Question #6}; no manual re-entry (CLAUDE principle 6) |
| FR-J3-03 | Batch sidang scheduling inside a 1–2 week window under contention (reference load: 40 defenses, 20 lecturers) | DEVELOPMENT_PLAN v1.0 §1 (problem No 3); DEMO_CASES §4 | M4 | Must | Student list supplied by the coordinator at request creation (CSV upload or form — MVP decision; official source system to confirm with the supervisor in the group chat, non-blocking); the reference dataset solves within the NFR-04 target; all assignments fall inside the window and examiner availability; zero double booking proven by an automated overlap test; infeasible subsets reported through the FR-J4-06 ladder |
| FR-J3-04 | Examiner load balancing modeled BOTH ways: (a) hard quota per examiner and (b) equalization objective (minimize spread) — switchable by config; which is active = OPEN §0c#4 | Q&A 14 Jul E2 (unanswered → build both); CLAUDE principle 7 | M4 | Must | Both modes implemented behind one config flag (switch without code change); on an unbalanced fixture: quota mode never exceeds the cap, objective mode reduces the max–min spread vs unconstrained; supervision count (PBB1) from SiPProp is the load input; per-examiner load is queryable from the `sidang_examiners` join table (ARCHITECTURE §3) |
| FR-J3-05 | Supervisor ≠ examiner constraint — assumed YES, on by default, toggleable (OPEN §0c#3) | Team assumption; DEVELOPMENT_PLAN §0c#3 | M4 | Must | With the flag on (default): no student's supervisor appears as their examiner (fixture test); flag off restores eligibility; decision recorded in the changelog once the supervisor rules |
| FR-J3-06 | Rooms modeled as an optional solver resource from day one; whether rooms are solved or assigned manually = OPEN §0c#1 | DEVELOPMENT_PLAN §0c#1 (cost of deciding late) | M4 | Must | DB schema and `/solve` schema accept an optional room list; when present: every sidang gets a room and no room is double-booked (hard); when absent: output is room-agnostic and valid; enabling rooms later requires no CP-SAT reformulation (design test) |
| FR-J3-07 | Coordinator approval flow: solver output is a proposal until the coordinator approves; only then do notifications go out | DEVELOPMENT_PLAN v1.0 §3 (`scheduling_requests` status); USER_JOURNEY J3 | M4 | Must | The proposed schedule is visible on the review screen with conflict + load views; approve/reject works per batch or per assignment; no email/ICS leaves before approval (FR-J4-07); approval actor + time in the audit log |
| FR-J3-08 | Embedding-based topic similarity (bge-m3) as an advisory ranking signal for examiner matching | Validation 14 Jul (§0d — stretch); TECH_STACK | M6 | Could | Stretch goal — never a milestone blocker; if built: similarity only re-ranks candidates that already satisfy the KK hard match (FR-J3-01); the score is recorded per assignment for audit |

## 3. Non-functional requirements
Privacy (minimum calendar scope — free/busy-only default? OPEN, ask supervisor) · security (encrypted tokens, audit log) · performance (LLM fallback p50 ≤5s with hermes3; see revisit trigger if accuracy gate fails) · graceful degradation when Ollama is down (rule-based path keeps working; LLM-only messages get a polite retry reply). Detail:

| ID | Category | Requirement / target | Verification |
|---|---|---|---|
| NFR-01 | Privacy | Minimum calendar scope: free/busy-only default; event titles only if the supervisor opts in (OPEN §0c#2). Lecturer data never leaves on-prem components except OAuth/calendar traffic (FR-P-02) | OAuth consent-screen review; egress/dependency review per release |
| NFR-02 | Security | OAuth tokens Fernet-encrypted at rest; bot/OAuth secrets only in `.env` / n8n credentials store, never in the repo; audit log per FR-P-05 | DB inspection shows ciphertext; secret scan in CI; audit-log spot check |
| NFR-03 | Performance — NLU | Rule-based path near-instant; LLM fallback p50 ≤5 s (hermes3 measured 4.2 s), p95 ≤10 s (proposed target; measured 4.9 s) | Eval-harness latency report per model |
| NFR-04 | Performance — solver | Reference load (40 sidang / 20 lecturers / 2-week window) solves in ≤60 s on a dev laptop (proposed target) | Timed solver test on the reference fixture |
| NFR-05 | Accuracy | Extraction ≥90% on the committed eval set (n=61, mixed ID/EN) — success criterion #2; operationalized as intent ≥90% AND slot-field ≥90% on rows tagged *common* (exact match secondary; pending supervisor confirmation at reporting time — §6 OQ#2). As of v1.2 **no model meets this alone** (best: qwen3+thinking, field 81%); closing the gap is explicit M1 scope (FR-J8-07) with the pre-agreed revisit trigger | `apps/api/eval` harness — the regression gate for any prompt/model change |
| NFR-06 | Degradation | Ollama down → rule-based extraction keeps working; LLM-only messages get a polite retry reply (copy in DEMO_CASES); form, solver and sync are unaffected. Staging runs permanently in this mode — no LLM on the VPS (ARCHITECTURE §7#1) | Integration test with Ollama stopped |
| NFR-07 | Portability | Laptop → Azure Student VPS → on-prem server with Docker Compose only (`compose up` + `.env` + volume restore) | Staging deployment exercise (M5) |
| NFR-08 | Maintainability / ops | CI runs the eval harness + solver tests on every PR; nightly `pg_dump` retained ≥7 days (minimal backup, §0d); handover = updated CLAUDE.md + DEVELOPMENT_PLAN open items | CI config in repo; one restore drill before M6 |

Targets marked "proposed" are team proposals (per §0d: NFR + testing/CI + minimal backup written into SPEC) — ratify at the 3-day meeting.

## 4. Screens inventory
| # | Screen | App | Serves | Key elements |
|---|---|---|---|---|
| 1 | Availability form (crab.fit-style) | apps/web | FR-J8-10, FR-P-01 | Week grid painting, existing entries, submit with confirmation (FR-P-04) |
| 2 | Calendar OAuth connect | apps/web | FR-J8-11, NFR-01 | Provider choice (Google/Outlook), plain-language scope explanation (free/busy), connect/disconnect, last-sync status |
| 3 | Telegram account linking | apps/web | FR-J8-02 | One-time deep link from the bot, dosen identity verification, link status; never a per-session login |
| 4 | Coordinator dashboard | apps/web | FR-J4-04..08, FR-J3-07, FR-P-05 | Scheduling-request list + statuses, create request (structural/sidang window) incl. student-list CSV upload/form (ARCHITECTURE §7#2), audit trail view |
| 5 | Schedule review & approval | apps/web | FR-J3-07, FR-J3-04, FR-J4-06 | Proposed assignments, conflict + examiner-load view, relaxation-ladder report when infeasible, approve/reject (batch or per assignment) |

The Telegram bot is a conversational interface, not a screen — its full copy lives in DEMO_CASES. Web login = the same Google/Microsoft OAuth used for calendar connect (one identity system), with a campus-email magic link as fallback (§6 OQ#1 decision).

## 5. Recorded deviations
| Date | Deviation from source documents | Reason |
|---|---|---|
| 14 Jul 2026 | Telegram bot back in scope (DEVELOPMENT_PLAN v1.0 had removed it) | Q&A meeting decision |
| 15 Jul 2026 | Default NLU model = hermes3 despite qwen3+thinking leading the bake-off on accuracy | Team-lead decision: latency + agent-direction alignment + swappable design; fallback & revisit trigger recorded in DEVELOPMENT_PLAN v1.2 |

## 6. Open questions
Supervisor-decision items stay in DEVELOPMENT_PLAN §0c — referenced here, never decided here: rooms (FR-J3-06 ← §0c#1), calendar titles scope (FR-J8-11/12 ← §0c#2), supervisor ≠ examiner (FR-J3-05 ← §0c#3), quota vs equalization default (FR-J3-04 ← §0c#4). Team-level items raised while writing this SRS (✅ = resolved by team decision, 15 Jul 2026):

1. ✅ **Web authentication** — RESOLVED (team decision 15 Jul 2026): reuse the same Google/Microsoft OAuth as web login (one identity system for calendar connect + web); magic link via campus email as fallback for lecturers who have not connected yet. Reflected in FR-J8-02/10 and §4 screens.
2. ✅ **Eval metric operationalizing "≥90% extraction accuracy"** — RESOLVED (team decision 15 Jul 2026): eval rows tagged *common* vs *hard*; the gate = intent accuracy ≥90% AND slot-field accuracy ≥90% on the common subset; exact match reported as secondary. Marked "pending supervisor confirmation at reporting time". Reflected in FR-J8-07 and NFR-05.
3. ✅ **Aggregation precedence rule** — RESOLVED (team decision 15 Jul 2026): busy-wins over stated availability (safe default, consistent with zero double booking), with an explicit lecturer override that beats calendar busy and is audit-logged. Reflected in FR-J4-02.
4. **Negotiation round bound (default 3) and relaxation rung order R1–R5** — OPEN; team proposals; ratify + changelog entry when locked (FR-J4-05/06).
5. ✅ **Bot interaction language** — RESOLVED (team decision 15 Jul 2026): formal Indonesian by default; mixed-EN input accepted in extraction (the eval set is already mixed ID/EN). Register specified per message in DEMO_CASES.
6. **Official abbreviation of the 4th KK** ("Integrated System, Intelligence, and Human Oriented Technologies") — needed for FR-J3-02 validation (v1.0 §8#2).
7. **SiPProp PDF actual column structure** — to verify after first extraction in M2 (FR-J3-02); the expected columns above come from v1.0 §2.

## 7. Traceability index
Where each FR appears outside this SRS (verified 15 Jul 2026 — regenerate after any FR change). Journey shorthand: **T** = Lecturer via Telegram, **O** = Calendar OAuth, **S** = Structural meeting, **C** = Coordinator sidang, **R** = Lecturer receives assignment (step numbers / table). "—" = deliberately absent, reason in Notes; task-level coverage lives in DEVELOPMENT_PLAN §6 (M1–M5 detail).

| FR | ARCHITECTURE | DEMO_CASES | USER_JOURNEY | Notes |
|---|---|---|---|---|
| FR-P-01 | §1, §3 (`availability`) | §1, §7 | T6, O4 | |
| FR-P-02 | §1 (Ollama row), §5 | — | — | Invisible platform constraint; verified by egress review, not a story |
| FR-P-03 | §1, §2 | — | — | Internal (`.env`-only model name) |
| FR-P-04 | §2, §4 (commit gate) | §1–§4, §7 | T5, S6 | |
| FR-P-05 | §3 (`audit_log`), §4 | §5 (+ resolutions of §1–§4) | T6, S7 | |
| FR-P-06 | §1 (n8n row), §4 (state machine) | — | S2 | Infrastructure guarantee, no user copy |
| FR-J8-01 | §2 | §1 | T3 | |
| FR-J8-02 | §2, §3 (`telegram_links`) | §5 | T1–T2 | |
| FR-J8-03 | §2 | §6 | T4 | |
| FR-J8-04 | §2 | §6 | T4 | |
| FR-J8-05 | §2 | §2, §6 | T4 | |
| FR-J8-06 | §1, §2 | §9 | T4 | |
| FR-J8-07 | §1 (eval harness), §6 | — | — | Eval gate, no user copy; work = DEVELOPMENT_PLAN M1.7 |
| FR-J8-08 | §1, §2 (note), §4 | §2 | — | Internal guarantee, not a journey step |
| FR-J8-09 | §2 | §1, §2 | T5 | |
| FR-J8-10 | §1 (web row) | §7 | O5 | |
| FR-J8-11 | §1, §3 (`calendar_accounts`) | §8 | O1–O6 | |
| FR-J8-12 | §1, §3 (`calendar_events.jenis`) | — | O4 | Dormant pending §0c#2 — copy written only if titles go in-scope |
| FR-J8-13 | §1, §4 (both diagrams) | §2 | S4 | |
| FR-J4-01 | §4 (both diagrams) | §3, §4 | S3, C table | |
| FR-J4-02 | §3 (`availability`), §4 | §7 | O5, S2 | |
| FR-J4-03 | §1 (solver row), §4 | — | S3 | Internal (stateless API contract) |
| FR-J4-04 | §3 (`slot_proposals`), §4 | §2 | S3 | |
| FR-J4-05 | §4 | §2 | S4 | |
| FR-J4-06 | §4 | §2 (edge), §3, §4 (edge) | S5, C table | |
| FR-J4-07 | §1 (SMTP row), §4 | §2, §3, §4 | S7, C table, R2 | |
| FR-J4-08 | §3 (`scheduling_requests`) | §3 (edge) | S1 | |
| FR-J4-09 | — | — | — | Process FR (measure before building); home = DEVELOPMENT_PLAN §6 M3 task 1 |
| FR-J3-01 | §3 (`topik_proposal`, `sidang_assignments`), §4 | §4 | C table, R3 | |
| FR-J3-02 | §1 (api row), §3 (`sipprop_imports`) | §4 (import validation) | C table | |
| FR-J3-03 | §4, §6 | §4 | C table | |
| FR-J3-04 | §1, §3 (`sidang_examiners`), §4 | §4 | C table, R3 | |
| FR-J3-05 | §3, §4 | §4 | R3 | |
| FR-J3-06 | §3 (`rooms`), §4 | §4 | C table | |
| FR-J3-07 | §1, §3, §4 | §4 | C table, R1 | |
| FR-J3-08 | §5 (bge-m3 row) | — | — | Stretch (Could) — never a milestone blocker |
