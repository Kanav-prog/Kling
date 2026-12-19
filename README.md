# KLING — Intelligent Cloud Infrastructure & Cost Optimization Platform

KLING is a deterministic cloud architecture, financial cost modelling, 24-hour auto-scaling simulation, repository topology inspection, and infrastructure optimization platform built for **Problem Statement 2**.

## Product Surface & Modules

| Surface / Module | Route | Purpose |
| :--- | :--- | :--- |
| **Marketing Website** | `/` | Public KLING landing page featuring interactive workspace preview, Bento capability cards, workflow architecture, deterministic engine metrics, and direct entry into the platform. |
| **Workspace Overview** | `/overview` | Analytics command center with infrastructure telemetry (`GET /health`), cost overview, savings opportunities, recent cloud scenarios, official ABES Cloud rate card ledger, and unit-cost visualizations. |
| **Cloud Architect** | `/architect` | Workload builder (users, 24h diurnal RPS curve, storage, egress, OS control, campus data residency), explainable service/deployment recommendations, 5-model monthly cost comparison, and 36-month break-even analysis. |
| **Elasticity Lab** | `/elasticity` | 24-hour auto-scaling state-machine simulator enforcing 70% target utilization, minimum 1 instance, 1-hour scale-up delay, and 720 monthly hours. |
| **RepoLens** | `/repolens` | Zero-execution static repository & manifest analyzer (`package.json`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`) synthesizing deployment topologies and INR cost estimates. |
| **CloudOpt** | `/cloudopt` | Existing deployment waste audit, storage reclamation, and mathematical Hybrid Reserved-base + On-Demand-burst commitment optimization. |
| **Scenario Studio** | `/scenarios` | Neon PostgreSQL cloud scenario storage, shareable read-only URLs, creator-token mutation ownership, side-by-side scenario comparison matrix, and Markdown report export. |

---

## Repository Structure

```text
Cloudwise/
├── backend/
│   ├── alembic/                    # Alembic PostgreSQL migration environment & versions
│   ├── app/
│   │   ├── ai/                     # Downstream advisory narrative formatter (never computes numbers)
│   │   ├── api/routes/             # FastAPI REST endpoints (/health, /api/estimate, etc.)
│   │   ├── core/                   # Settings, centralized ABES rate card, DB session, logging, security
│   │   ├── engines/                # 6 pure, stateless, deterministic domain engines
│   │   │   ├── breakeven/          # 36-month CapEx vs OpEx crossover analyzer
│   │   │   ├── cost/               # Exact Decimal 5-model INR cost calculator
│   │   │   ├── elasticity/         # 24-hour auto-scaling & 1h scale-up lag simulator
│   │   │   ├── optimization/       # Right-sizing & Reserved+Burst arbitrage engine
│   │   │   ├── recommendation/     # Explainable service & deployment model advisor
│   │   │   └── repository_analysis/# Static untrusted manifest parser
│   │   ├── models/                 # SQLAlchemy 2.x PostgreSQL declarative models
│   │   ├── modules/                # Feature orchestrators (RepoLens, CloudOpt)
│   │   ├── repositories/           # Transactional PostgreSQL data-access layer
│   │   ├── schemas/                # Pydantic v2 request/response schemas
│   │   └── services/               # Stateless application services
│   ├── tests/                      # Automated Pytest unit, schema & API test suite
│   ├── .env.example
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                    # Next.js 15 App Router (/ marketing site + (workspace)/* dashboard)
│   │   ├── components/             # KLING dark SaaS UI primitives, brand mark & AppShell
│   │   ├── features/               # Marketing landing & 6 module views (Overview, Architect, Elasticity, RepoLens, CloudOpt, Scenarios)
│   │   ├── hooks/                  # Telemetry & scenario staging hooks
│   │   ├── lib/                    # Typed API client, INR formatters, portable URL codec, edit-token vault
│   │   ├── styles/                 # Canonical KLING dark design tokens (#090909, #111113, #E56B35) & globals
│   │   └── types/                  # TypeScript API contracts
│   ├── e2e/                        # Real-browser Playwright Chrome E2E verification suite
│   ├── .env.example
│   ├── next.config.mjs
│   ├── package.json
│   └── tsconfig.json
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_REFERENCE.md
│   └── DEPLOYMENT_AND_ENV.md
└── .gitignore
```

---

## Local Development Quick Start

### 1. Configure Environment Files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Edit `backend/.env` to set:
- `STUDENT_ROLL_NUMBER=<your_actual_university_roll_number>`
- `DATABASE_URL=postgresql+psycopg://<user>:<password>@<endpoint>.neon.tech/<dbname>?sslmode=require` (when connecting Neon PostgreSQL)

### 2. Start the FastAPI Backend (`http://localhost:8000`)

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Interactive OpenAPI Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

### 3. Apply PostgreSQL Migrations (Once `DATABASE_URL` is Set)

```bash
cd backend
source .venv/bin/activate
python -m app.core.db_check
alembic upgrade head
```

### 4. Start the Next.js Frontend (`http://localhost:3000`)

```bash
cd frontend
npm run dev
```

- Public Marketing Homepage: `http://localhost:3000/`
- Application Workspace Overview: `http://localhost:3000/overview`

### 5. Run Automated Verification Suites

```bash
# Backend Pytest suite
cd backend && .venv/bin/pytest -v

# Frontend strict TypeScript check, production build & Playwright Chrome E2E suite
cd frontend && npm run typecheck && npm run build && npm run test:e2e
```

---

## Documentation Index

- [Architecture & Domain Engine Boundaries](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API_REFERENCE.md)
- [Environment Variables & Free-Tier Deployment Guide](docs/DEPLOYMENT_AND_ENV.md)
