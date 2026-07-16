# DOC-STANDARD.md — SIJADWAL-AI Documentation Standard

**Paste this file together with any group prompt.** It defines the required content of every document, taken from the supervisor's official doc-structure reference. Any .md produced must meet the spec for its type below.

## Repository shape (implied by the standard)

**Monorepo**: `apps/*` (each runnable app/module), `infra/`, `packages/`, `docs/` (ONE shared doc set for the whole system — not one set per module), plus root `README.md` and `CLAUDE.md`. Each code folder gets a local `README.md` containing only how to run that part.

## Root files

- **`README.md`** — the entry point: what the project is, status-per-phase table, quick start, environments table (staging/prod), repository layout, an index table linking to all docs, principles, license/ethics.
- **`CLAUDE.md`** — NOT product documentation; a context file for AI coding assistants: non-negotiable principles (hard bullets, never violated), condensed stack, dev commands, git workflow, conventions, pointers to key docs. This is what keeps AI-assisted sessions consistent.

## docs/ files

- **`DEVELOPMENT_PLAN.md`** — the thickest doc; **single source of truth for decisions**. Must contain: **version changelog — every meeting decision recorded as vX.X with its reason**; Key Decisions table; architecture; detailed tech stack; database; LLM/RAG design; UX under constraints; data flow & networking; risks & mitigations; milestone plan (M0–M8 table with durations); open items (status table). Content = reasoning + decisions, not just the final spec.
- **`SPEC.md`** — a formal SRS: actors & roles; functional requirements **per module with IDs** (this project: `FR-J8-xx`, `FR-J4-xx`, `FR-J3-xx`) + **source traceability** (which meeting/doc the requirement came from) + phase + **MoSCoW priority** + **acceptance criteria** per FR; non-functional requirements (privacy/security/performance); screens inventory; **recorded deviations** from source documents, each with the reason it changed.
- **`ARCHITECTURE.md`** — pure technical reference ("how it's built", vs DEVELOPMENT_PLAN's "why we decided"): topology diagram (**mermaid**), identity/data flow (**sequence diagram**), database schema per schema, pipeline diagrams, **RAM/resource budget**, non-functional targets.
- **`TECH_STACK.md`** — table per layer (frontend/backend/AI/infra) with columns **"used for" + "why"**, PLUS an explicit table of **rejected technologies and the reason each was rejected** — so technology decisions never need re-explaining.
- **`USER_JOURNEY.md`** — journey per actor/role (**at least one as a mermaid journey diagram**), each step **traceable to SPEC FR IDs and DEMO_CASES sections**.
- **`DEMO_CASES.md`** — requirements as stories: per feature, **trigger → interaction → resolution**, including **verbatim copywriting (Bahasa Indonesia + English gloss)** for every user-facing message, with ethical/contextual design notes.
- **`RAG_CORPUS_SOURCES.md`** — only for RAG-using parts: list of content sources with **validation/link-check status** and usage rules. If a module needs no RAG, say so explicitly and keep it minimal.

## Cross-cutting rules

1. Traceability chain: **DEMO_CASES story → SPEC FR ID → USER_JOURNEY step** must connect.
2. Every decision change goes into DEVELOPMENT_PLAN's changelog as a new version entry with reason — never silently overwrite (supervisor's decisions have already flipped between days; the changelog is how the team survives that).
3. FR ID prefixes: `FR-J8-` (input layer & calendar sync), `FR-J4-` (scheduling engine), `FR-J3-` (sidang). Shared/platform requirements: `FR-P-`.
4. Diagrams in mermaid (renderable in GitHub/VS Code).
5. User-facing copy is written verbatim in Indonesian with an English gloss.
