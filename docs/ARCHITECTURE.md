# KLING — Architecture & Engineering Design

## 1. Architectural Pattern: Modular Monolith

KLING uses a **clean modular monolith** separating a stateless **FastAPI** analytical backend from a **Next.js App Router** frontend (`/` public marketing site + `(workspace)/*` dark SaaS workspace), backed by **Neon PostgreSQL**.

```mermaid
flowchart TD
    UI["Next.js 15.5.31 App Router Frontend\nKLING Dark SaaS Design System (#090909 / #111113 / #E56B35)"]
    API["FastAPI HTTP & Security Boundary\nCORS · Anti-Spoof Rate Limits · Payload Caps · X-Request-ID"]
    SVC["Stateless Application Services\nEstimation · Health · Scenario Studio · RepoLens · CloudOpt"]
    ENG["Six Pure Deterministic Domain Engines (Decimal Math)"]
    AI["Advisory Narrative Formatter (app/ai)\nDownstream Read-Only · Never Computes Costs"]
    REPO["SQLAlchemy 2.x Repositories"]
    DB[("Neon PostgreSQL\nAlembic Managed Schema")]

    UI -->|"Typed JSON over REST"| API
    API --> SVC
    SVC --> ENG
    SVC --> AI
    SVC --> REPO
    REPO --> DB
```

## 2. Six Independent Deterministic Engines

1. **Elasticity Simulation Engine (`app/engines/elasticity`)**: Models hour-by-hour demand across 24 diurnal hours scaled to a 720-hour month, enforcing 70% target utilization, minimum 1 instance, 1-hour billing increments, and a 1-hour cold scale-up provisioning queue.
2. **Cost Calculation Engine (`app/engines/cost`)**: Uses Python `Decimal` arithmetic against the centralized ABES Cloud rate card (`app/core/pricing_config.py`) to compute On-Demand IaaS (Small/Medium/Large), Reserved IaaS (40% discount across 720h), Managed PaaS, Turnkey SaaS, and On-Premise Campus infrastructure.
3. **Recommendation Engine (`app/engines/recommendation`)**: Applies hard technical constraints (`requires_os_control`) and governance rules (`requires_campus_data`) before ranking eligible models by 720-hour TCO and burst profile, emitting a full `decision_trace` and `disqualified_options` list.
4. **Break-Even Analysis Engine (`app/engines/breakeven`)**: Projects cumulative 36-month cash flows comparing upfront On-Premise CapEx (`₹2,40,000/node`) + monthly recurring upkeep against each cloud OpEx curve.
5. **Optimization Engine (`app/engines/optimization`)**: Audits static over-provisioning, reclaimable storage (`₹2/GB/mo`), and computes the exact mathematical Reserved-base + On-Demand-burst split (slots active ≥15h/day > 60% duty cycle are reserved).
6. **Repository Analysis Engine (`app/engines/repository_analysis`)**: Parses untrusted static manifests (`package.json`, `requirements.txt`, `pyproject.toml`, `Dockerfile`, `docker-compose.yml`, `go.mod`, `pom.xml`) without ever executing code.

## 3. Relational Database Schema (PostgreSQL)

Managed via Alembic (`0001_initial_cloudwise_schema` and `0002_scenario_edit_token` — internal migration identifiers preserved for zero-downtime compatibility):
- `scenarios`: UUID primary key, unique indexed `share_slug`, `edit_token_hash` (SHA-256 digest of creator token), `source_module` check constraint, timestamps.
- `scenario_workloads`: 1-to-1 child table (`ON DELETE CASCADE`) with `CheckConstraint`s enforcing positive user counts and non-negative storage, egress, and RPS metrics.
- `scenario_evaluations`: Audit snapshots of deterministic engine outputs (`Numeric(14, 2)` optimal monthly cost + JSON evaluation payload) indexed by `(scenario_id, evaluated_at)`.
- `scenario_comparison_sets` & `scenario_comparison_items`: Normalized many-to-many join tables with `UniqueConstraint(comparison_set_id, scenario_id)`.

## 4. Security & Honesty Guardrails

- **No Fabricated Telemetry**: `STUDENT_ROLL_NUMBER` defaults to `None` until configured by the student; `commit_hash` resolves directly from `.git` metadata or deployment commit SHA variables.
- **No Mock Databases**: When `DATABASE_URL` is unset, `GET /health` reports `configured: false` and `/api/scenarios` returns HTTP `503 DATABASE_UNAVAILABLE` rather than silently substituting local disk or SQLite.
- **Untrusted Repository Handling**: RepoLens restricts remote URLs strictly to `https://github.com/<owner>/<repo>`, enforces 64 KB per-manifest caps, redacts credential patterns, and never clones or executes code.
- **Scenario Mutation Ownership**: `POST /api/scenarios` issues a one-time 256-bit `cwt_*` token to the creator and stores only its SHA-256 digest; `PATCH` and `DELETE` require `X-Scenario-Edit-Token` (`hmac.compare_digest`), keeping public share slugs strictly read-only.
- **Anti-Spoofing Rate Limiting**: Defaults to `CLIENT_IP_MODE=peer` (socket peer IP only, ignoring all forwarding headers). In explicit Render production mode (`CLIENT_IP_MODE=render`), accepts only a single validated `CF-Connecting-IP` IPv4/IPv6 literal arriving via `TRUSTED_PROXY_CIDRS`, never trusts `X-Forwarded-For` or `X-Real-IP`, and fails safely to the peer bucket with a sanitized warning if absent or malformed.
