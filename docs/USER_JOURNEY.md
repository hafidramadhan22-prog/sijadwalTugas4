# USER_JOURNEY.md — SIJADWAL-AI

> Status: DRAFT v1 (filled centrally 15 Jul 2026). One journey per actor; at least one as a mermaid journey diagram; every step traceable to FR IDs & DEMO_CASES sections.

## J8 — Lecturer submits availability via Telegram (→ FR-J8-01, DEMO §1)
1. Lecturer messages the bot for the first time → unlinked → polite link-first message with web deep link (FR-J8-02; DEMO §5).
2. One-time account linking on the web: login via Google/MS OAuth or campus-email magic link, confirm identity, link (FR-J8-02, SPEC §6 OQ#1; DEMO §5). Never repeated per session.
3. Lecturer sends free text: "Saya bisa Senin jam 10 sampai 12" (FR-J8-01; DEMO §1).
4. Rule-based parse first, hermes3 fallback for the ambiguous tail (FR-J8-06); multi-slot + relative dates normalized (FR-J8-04); intent classified (FR-J8-03). Ambiguity → one targeted clarification via inline keyboard (FR-J8-05; DEMO §6). Ollama down / staging → degradation reply teaching the rule-based format (NFR-06; DEMO §9).
5. HITL confirmation: "Benar? (Ya/Ubah)" — nothing is written before "Ya" (FR-J8-09, FR-P-04; DEMO §1).
6. Availability written to the shared pool with source=telegram + audit log (FR-P-01, FR-P-05).
7. Any later message updates availability the same way; mixed-EN input accepted, replies stay formal Indonesian (SPEC §6 OQ#5; DEMO §6).

## J8 — Lecturer connects their calendar via web OAuth (→ FR-J8-11, DEMO §8)
1. Lecturer logs into the web (same identity system as linking — SPEC §6 OQ#1) and opens the connect screen (SPEC §4 screen 2).
2. Plain-language scope + deletion-on-disconnect promise shown before consent (FR-J8-11, NFR-01; DEMO §8).
3. Provider consent (Google/Outlook) with free/busy-only scope; tokens stored Fernet-encrypted (NFR-02).
4. Periodic sync (polling in dev) feeds busy blocks into the pool within one cycle (FR-J8-11, FR-P-01); event classification stays dormant until §0c#2 opts into titles (FR-J8-12).
5. Conflict with a form/chat declaration → busy-wins by default; the form offers the explicit "tetap tersedia" override (FR-J8-10, FR-J4-02, SPEC §6 OQ#3; DEMO §7).
6. Token expiry → reconnect prompt via bot/email (DEMO §8); disconnect → that source's events + derived availability deleted, audit trail of the fact persists (DEMO §8 decision).

## J4 — Staff schedules a structural meeting for N lecturers (→ FR-J4-01..08, DEMO §3; negotiation DEMO §2)
1. Coordinator/staff creates the request on the dashboard: title, participants, duration, window, optional weekly recurrence (FR-J4-08; SPEC §4 screen 4; DEMO §3).
2. n8n picks it up via status-in-DB polling (FR-P-06); apps/api aggregates the three availability sources, busy-wins + override (FR-J4-02).
3. Stateless solve (FR-J4-03) with zero double booking as the hard floor (FR-J4-01) → 3 ranked options with explanations (FR-J4-04).
4. For peer-to-peer meetings the bot relays the options and collects a choice or free-text preference, re-solving up to 3 rounds (FR-J8-13, FR-J4-05; DEMO §2).
5. INFEASIBLE → relaxation ladder R1–R4 on the dashboard, R5 coordinator override with typed reason; zero double booking never relaxed (FR-J4-06; DEMO §3).
6. Commit gate: participant confirmation (peer meetings) or coordinator approval (coordinator-initiated) (FR-P-04; DEMO §2/§3).
7. Booking committed + audit (FR-P-05); email + ICS to every participant — lecturers retain agency via ICS accept/decline (FR-J4-07; DEMO §3).
8. Counterpart silent → 24 h + one reminder → expiry with no write, restartable (DEMO §2 decision).

## J3 — Coordinator generates & approves a sidang-window schedule (→ FR-J3-01..07)
```mermaid
journey
  title Coordinator — sidang scheduling (draft)
  section Preparation
    Import SiPProp data: 3: Coordinator
    Create sidang-window scheduling request: 4: Coordinator
  section Solve
    System proposes a schedule (CP-SAT): 4: System
    Review conflicts & lecturer load: 3: Coordinator
  section Commit
    Approve schedule: 5: Coordinator
    ICS notifications to examiners & students: 5: System
```

Step traceability:

| Journey step | FR | DEMO_CASES |
|---|---|---|
| Import SiPProp data (PDF → CSV → DB, structure verified at extraction) | FR-J3-02 | §4 (import validation copy) |
| Create sidang-window request (1–2 week window + student CSV upload) | FR-J3-03, ARCHITECTURE §7#2 | §4 |
| System proposes a schedule | FR-J3-01/03/04/05/06, FR-J4-01/03; infeasible subsets via FR-J4-06 | §4 (incl. too-few-examiners edge) |
| Review conflicts & lecturer load (both balancing modes; zero-conflict badge) | FR-J3-04, FR-J4-01 | §4 (load displays, overlap-test proof) |
| Approve schedule (proposal until approved; scoped re-approval on later changes) | FR-J3-07 | §4 (incl. change-after-approval edge) |
| ICS notifications to examiners & students | FR-J4-07 | §4 (notification copy) |

## J3 — Lecturer receives a sidang assignment (→ FR-J3-01/05/07, FR-J4-07, DEMO §4)
1. Nothing reaches the lecturer before coordinator approval (FR-J3-07; DEMO §4).
2. On approval: Telegram notification (if linked) + email with ICS attachment (FR-J4-07; DEMO §4 copy).
3. The assignment respects KK/topic match traceable to a SiPProp row (FR-J3-01) and the supervisor ≠ examiner rule while §0c#3 is pending (FR-J3-05); load stayed within the active balancing mode (FR-J3-04).
4. Lecturer accepts/declines via the ICS invitation; objections go to the coordinator, who edits → scoped re-approval (DEMO §4 decision). Objection handling itself is manual for the MVP.
5. The student receives the same schedule by email + ICS as a passive recipient — no system access (SPEC §1).

---
Actor coverage note: the **system admin**'s only journeys are SiPProp import (step 1 of the coordinator journey, FR-J3-02) and account management (SPEC §1) — no separate diagram warranted. **Students** are passive recipients only (SPEC §1); their touchpoint is the final email + ICS in both J3 journeys.
