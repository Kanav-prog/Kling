# CLOUDWISE — Environment Variables & Free-Tier Deployment Guide

CLOUDWISE is engineered exclusively for zero-cost tiers (**Vercel Hobby**, **Render Free**, and **Neon Free**) with zero paid APIs or credit-card-gated dependencies.

---

## 1. Backend Environment Variables (`backend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `APP_NAME` | No | `CLOUDWISE API` | Service display name in `/health` and OpenAPI. |
| `APP_ENV` | No | `development` | One of `development`, `staging`, `production`, `test`. |
| `CORS_ORIGINS` | Yes (Prod) | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed frontend origins (include your Vercel URL). |
| `STUDENT_ROLL_NUMBER` | **Yes (Submission)** | *(unset)* | Your actual university roll number returned by `GET /health`. |
| `PROBLEM_NUMBER` | No | `2` | Official Problem Statement identifier (`2`). |
| `GIT_COMMIT_SHA` | Optional | Auto-detected | Overrides `.git` commit detection if container build strips `.git`. |
| `DATABASE_URL` | **Yes (Cloud DB)** | *(unset)* | Neon PostgreSQL connection string (`postgresql+psycopg://...?sslmode=require`). Both `postgres://` and `postgresql://` schemes are automatically normalized to `postgresql+psycopg://`. |
| `MAX_REQUEST_BODY_BYTES` | No | `524288` | Maximum HTTP request payload size (512 KB). |
| `GITHUB_API_TOKEN` | Optional | *(unset)* | Optional read-only public token to raise GitHub REST API rate limits for RepoLens URL mode. |

---

## 2. Frontend Environment Variables (`frontend/.env.local`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | `http://localhost:8000` | Base URL of the FastAPI backend (set to your Render service URL in Vercel). |
| `NEXT_PUBLIC_APP_URL` | No | `http://localhost:3000` | Canonical frontend origin for shareable URLs. |

---

## 3. Free-Tier Cloud Deployment Steps

### Step A — Neon Free PostgreSQL
1. Create a free project on Neon (PostgreSQL 16/17) — no credit card required.
2. Copy the pooled or direct connection string (`postgresql://...neon.tech/neondb?sslmode=require`).
3. Put it in `backend/.env` as `DATABASE_URL=...`, verify connectivity, and run migrations:
   ```bash
   cd backend
   .venv/bin/python -m app.core.db_check
   .venv/bin/alembic upgrade head
   ```

### Step B — Render Free Web Service (Backend)
- **Root Directory**: `backend`
- **Build Command**: `pip install -r requirements.txt && alembic upgrade head`
- **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path**: `/health`
- Configure `DATABASE_URL`, `STUDENT_ROLL_NUMBER`, and `CORS_ORIGINS` in Render Environment settings.

### Step C — Vercel Hobby (Frontend)
- **Root Directory**: `frontend`
- **Framework Preset**: Next.js
- Set `NEXT_PUBLIC_API_BASE_URL` to your deployed Render `https://<service>.onrender.com` URL.
