# TECH_STACK.md — SIJADWAL-AI

> Format per DOC_STANDARD: table per layer ("used for" + "why") + an explicit rejected-technologies table. Core decisions = supervisor (fixed); rows marked (proposal) = pending supervisor ACC.

## Frontend
| Technology | Used for | Why |
|---|---|---|
| React + Vite + TypeScript + Tailwind (proposal) | crab.fit-style availability form, OAuth connect page, coordinator dashboard | Most common skill among Tel-U students — maintainability across rotating teams |

## Backend
| Technology | Used for | Why |
|---|---|---|
| Python FastAPI | OAuth flow, availability API, NLU extraction service | One backend language shared with the solver; lightweight |
| OR-Tools CP-SAT | Scheduling engine (J4) + sidang constraints (J3) | Deterministic, reproducible, auditable — every schedule must be explainable |
| PostgreSQL + SQLAlchemy/Alembic (ORM proposal) | Availability pool, all tables | Schema evolves across rotating teams → versioned migrations mandatory |
| Pydantic v2 (proposal) | API contracts/validation | Ships with FastAPI |

## AI
| Technology | Used for | Why |
|---|---|---|
| Rule-based/regex (default, runs FIRST) | Classification & predictable schedule patterns ("Senin 10:00") | Resource-cheap; the LLM only sees the ambiguous tail |
| **hermes3 (8B) via Ollama — default LLM** | NLU fallback: schedule extraction from chat, event classification; post-KP agent foundation (doc generation etc.) | **Team-lead decision over bake-off accuracy results** (n=61: hermes3 field 75%/intent 40/exact 16 vs qwen3+thinking 81%/52/31): ~10× lower latency (p50 4.2s vs 45.6s — material for chat UX), strategic alignment with the supervisor's agent direction, and model-agnostic design makes the switch cost one `.env` line. **Revisit trigger:** <90% on the eval set at end of M1 after prompt tuning + rule-based coverage → default switches to qwen3+thinking (pre-agreed, DEVELOPMENT_PLAN v1.2) |
| qwen3:4b via Ollama — documented fallback | Standby NLU model | Bake-off accuracy leader with thinking ON (field 81%, intent 52/61, exact 31/61, RAM 3.9 GB); kept pulled so the revisit trigger is a one-line switch |
| bge-m3 via Ollama (proposal, stretch) | Topic-similarity matching for J3 | Multilingual; stretch goal, never a milestone blocker |

## Infra
| Technology | Used for | Why |
|---|---|---|
| n8n self-hosted | Orchestrator between agents (J8→J4→J3), Telegram node | Maintainability across rotating students > code-framework flexibility; free |
| Docker Compose | All services | Portability laptop → Azure Student VPS → on-prem server |
| Azure for Students | Staging VPS (n8n + public endpoint) | Free; on-prem server awaits proposal funding |
| Fernet / cryptography (proposal) | OAuth token encryption | Satisfies the encrypted-token principle with no extra infra |
| Email + ICS attachment (proposal) | Booking notifications | Events land on the lecturer's own calendar WITHOUT write scope |

## Rejected — and why
| Technology | Rejection reason |
|---|---|
| MCP as the primary integration protocol | Superseded by n8n workflows; visual workflows are easier to hand over across rotating teams |
| Gemma 4B | Replaced by Qwen3 4B in v1.0 (better instruction-following + multilingual fit) — Qwen3 itself now the documented fallback after v1.2 |
| TypeScript backend (Drizzle+Zod) | Solver & NLU are all Python; two backend languages with no benefit |
| WhatsApp Business API | Paid; unofficial/WA Web path later (ban risk) — Telegram first |
| LangGraph/CrewAI etc. | Code-based orchestration is hard to hand over between cohorts |
| Calendar webhooks in dev | Require public HTTPS; dev laptops use periodic polling |
| LLM for scheduling decisions | Not reproducible/auditable — violates principle #3 |
