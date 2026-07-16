# CLAUDE.md — SIJADWAL-AI

Integrated scheduling system for FIF Tel-U. Judul 3 (sidang) + 4 (structural) + 8 (input layer & calendar sync) = ONE system for lecturers. Team context: KP 2026 (3 groups), continued by future cohorts — this file + `docs/DEVELOPMENT_PLAN.md` MUST be read & updated before any architecture change.

## Non-negotiable principles

1. **On-premise for all AI components.** LLM = local Ollama. No lecturer/schedule data to cloud LLM APIs.
2. **Only allowed external exception: OAuth to Google Calendar / Microsoft Graph** (standard calendar sync, not cloud AI). Minimal scope; tokens encrypted (Fernet).
3. **Scheduling = deterministic solver (OR-Tools CP-SAT), NEVER the LLM.** LLM does NLU only: chat schedule extraction & event classification — **rule-based first for predictable patterns, LLM fallback for ambiguous text.**
4. **Zero double booking = hard constraint.** No relaxation may violate it.
5. **Human-in-the-loop** before the system commits anything on a lecturer's behalf (booking, plotting availability from chat).
6. **SiPProp = single source of truth** for lecturer/topic/KK/supervision-count data (import from PDF/CSV; no manual re-entry).
7. **Examiner load fairness** (supervision-count column) = explicit J3 constraint consideration.
8. **Every decision/scope change = a changelog entry in `docs/DEVELOPMENT_PLAN.md` (vX.X + reason).** Supervisor decisions have flipped between days — the changelog is how the team survives.

## Condensed stack

n8n (agent orchestrator, self-hosted) · **hermes3 8B via Ollama (default NLU — team decision over bake-off accuracy results; qwen3:4b = documented fallback; revisit trigger at end of M1 if <90% on the eval set — see DEVELOPMENT_PLAN v1.2)** · Python FastAPI (api + CP-SAT solver) · PostgreSQL (+SQLAlchemy/Alembic) · React+Vite+TS+Tailwind (web: crab.fit-style form, OAuth connect, dashboard) · Telegram Bot via BotFather (WA unofficial path = later) · Docker Compose (portability laptop → Azure Student → on-prem). Design MUST stay model-agnostic: the model name lives only in `.env`.

## Commands

```bash
docker compose up -d        # postgres + n8n
ollama pull hermes3         # default NLU
ollama pull qwen3:4b        # documented fallback (keep pulled)
# per-app: see apps/*/README.md
```

## Git workflow

Feature branches (`feature/m1-availability-form`) → PR to `develop`; `main` = releases. Reference milestones (M0–M6) in commits. Doc sections are owned per group via FR prefixes (J8/J4/J3); shared parts (DB schema, FR-P, changelog) change only via PR + the 3-day meeting. Handover = update CLAUDE.md + DEVELOPMENT_PLAN open items, not just code.

## Conventions

OAuth tokens encrypted, minimal scope · dev uses polling (no public HTTPS on laptops) · bot copywriting written in DEMO_CASES before coding (verbatim ID + EN gloss) · any other project sharing the machine/Ollama registers in infra/README (RAM budget) · the eval harness in `apps/api/eval/` is the regression gate for any prompt or model change.

## Key docs

`docs/DEVELOPMENT_PLAN.md` (decisions + changelog) · `docs/SPEC.md` (FRs per module) · `docs/DOC_STANDARD.md` (documentation standard).
