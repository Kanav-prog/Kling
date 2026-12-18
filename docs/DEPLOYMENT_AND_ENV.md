# CLOUDWISE — Production Environment Variables & Free-Tier Deployment Guide

CLOUDWISE is engineered exclusively for zero-cost tiers (**Vercel Hobby**, **Render Free**, and **Neon Free**) with zero paid APIs or credit-card-gated dependencies.

---

## 1. Exact Production Environment Variable Matrix

### A. Render Free Web Service — Backend ONLY (`Root Directory: backend`)

> **Security Rule**: `DATABASE_URL` and any optional backend credentials must ONLY be configured on Render (backend). Never add `DATABASE_URL` or any secret to Vercel or prefix secrets with `NEXT_PUBLIC_`.

| Variable | Value in Render | Notes |
| :--- | :--- | :--- |
| `APP_NAME` | `CLOUDWISE API` | Service identifier returned by `GET /health`. |
| `APP_ENV` | `production` | Sets production runtime mode. |
| `LOG_LEVEL` | `INFO` | Structured JSON stdout logging. |
| `STUDENT_ROLL_NUMBER` | `<YOUR_ACTUAL_ROLL_NUMBER>` | **Required before submission** — returned verbatim by `GET /health`. Never leave empty in production. |
| `PROBLEM_NUMBER` | `2` | Official Problem Statement 2 identifier. |
| `DATABASE_URL` | `postgresql+psycopg://<user>:<pass>@<ep>.neon.tech/<db>?sslmode=require` | Copy from local `.env.local` (`broad-flower-23724418`). Both `postgres://` and `postgresql://` schemes auto-normalize to `postgresql+psycopg://`. |
| `CORS_ORIGINS` | `https://<your-project>.vercel.app` | Exact deployed Vercel HTTPS origin (comma-separate if adding custom domains; no trailing slash). |
| `MAX_REQUEST_BODY_BYTES` | `524288` | Enforces 512 KB request payload ceiling (`413 Payload Too Large`). |
| `RATE_LIMIT_ENABLED` | `true` | Enables per-IP sliding-window rate limits (`429` + `Retry-After`). |
| `RATE_LIMIT_SCENARIO_WRITE_PER_MINUTE` | `20` | Protects `POST`, `PATCH`, and `DELETE` scenario mutations. |
| `RATE_LIMIT_SCENARIO_READ_PER_MINUTE` | `120` | Protects PostgreSQL-backed `GET /api/scenarios*` endpoints. |
| `RATE_LIMIT_REPOLENS_PER_MINUTE` | `15` | Protects GitHub/manifest inspection endpoint. |
| `RATE_LIMIT_COMPUTE_PER_MINUTE` | `60` | Protects `/api/estimate`, `/api/elasticity/simulate`, `/api/cloudopt/analyze`. |
| `CLIENT_IP_MODE` | `render` | **Render Web Service only** (defaults to `peer` locally). Trusts a single validated `CF-Connecting-IP` header arriving via Render's internal load-balancer CIDRs (`TRUSTED_PROXY_CIDRS`); never trusts `X-Forwarded-For` or `X-Real-IP`, and fails safely with a sanitized warning if missing or malformed. |
| `TRUSTED_PROXY_CIDRS` | `127.0.0.1/32,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16` | Default internal/loopback proxy ingress networks permitted to supply `CF-Connecting-IP` when `CLIENT_IP_MODE=render`. |
| `GITHUB_API_TOKEN` | *(optional)* | Optional public read-only GitHub PAT to raise RepoLens rate limits from 60 to 5,000 req/hr. |

- **Render Build Command**: `pip install -r requirements.txt && alembic upgrade head`
- **Render Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Render Health Check Path**: `/health` (Render automatically injects `RENDER_GIT_COMMIT`, which `GET /health` resolves as `commit_hash`).

---

### B. Vercel Hobby — Frontend ONLY (`Root Directory: frontend`)

| Variable | Value in Vercel | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | `https://<your-render-service>.onrender.com` | Public HTTPS URL of your deployed Render FastAPI service (no trailing slash). |
| `NEXT_PUBLIC_APP_URL` | `https://<your-project>.vercel.app` | Canonical frontend URL used when generating shareable links. |

---

## 2. Scenario Ownership & Cold-Start Behavior

- **Creator Edit Tokens**: `POST /api/scenarios` generates a 256-bit `cwt_*` edit token, stores **only its SHA-256 hex digest** in `scenarios.edit_token_hash`, and returns the raw token once to the creator browser (`localStorage`). `PATCH` and `DELETE` require `X-Scenario-Edit-Token`; public share URLs (`/scenarios?share=<slug>` and `/scenarios?compare=<slug>`) are strictly read-only.
- **Cold-Start Handling**: Render Free and Neon Free suspend idle compute. The frontend uses a 35-second timeout, surfaces a `"Waking cloud engine from cold standby..."` telemetry status after 2.5s, and recycles backend SQLAlchemy connections every 300s (`pool_recycle=300`, `pool_pre_ping=True`).
