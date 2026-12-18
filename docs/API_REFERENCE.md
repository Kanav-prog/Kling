# CLOUDWISE — REST API Reference

Base URL (local): `http://localhost:8000`
Interactive OpenAPI Specification: `http://localhost:8000/docs`

All error responses use a uniform envelope:

```json
{
  "error": {
    "code": "REQUEST_VALIDATION_ERROR",
    "message": "Incoming request payload failed schema validation.",
    "details": [],
    "request_id": "9f2c1b4e8a10"
  }
}
```

---

## 1. `GET /health`

Returns service operational status, Problem Statement 2 metadata, student roll number (when configured), authentic Git commit SHA, and live PostgreSQL connectivity status.

### Example Response (`200 OK`)

```json
{
  "status": "ok",
  "service": "CLOUDWISE API",
  "version": "0.1.0",
  "environment": "development",
  "problem_number": 2,
  "roll_number": null,
  "roll_number_configured": false,
  "commit_hash": "82bb5cce4acceec2be05721cd3536140de173157",
  "commit_hash_resolved": true,
  "database": {
    "configured": false,
    "connected": false,
    "dialect": "postgresql",
    "latency_ms": null,
    "detail": "DATABASE_URL not configured"
  },
  "timestamp": "2026-12-18T20:00:00Z"
}
```

---

## 2. `GET /api/system/catalog`

Returns the centralized Problem Statement 2 operational parameters (`70%` target utilization, `1` minimum instance, `1h` scale-up delay, `720` monthly hours) and the official ABES Cloud rate card in INR (`₹`).

---

## 3. `POST /api/estimate`

Computes deterministic monthly cost breakdowns across On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise, alongside explainable service/deployment recommendations, elasticity simulation preview, and 36-month break-even trajectory.

### Request Body

```json
{
  "users": 320,
  "hourly_traffic_rps": [
    32, 26, 22, 20, 24, 42,
    85, 145, 215, 265, 295, 315,
    290, 275, 295, 310, 280, 235,
    195, 160, 120, 88, 58, 40
  ],
  "storage_gb": 250,
  "data_out_gb": 120,
  "requires_os_control": false,
  "requires_campus_data": false
}
```

---

## 4. `POST /api/elasticity/simulate`

Executes the 24-hour auto-scaling state machine for a chosen tier (`paas`, `iaas_small`, `iaas_medium`, `iaas_large`) and returns hourly demand, desired vs active instances, scale-up lag queue, headroom absorption, SLA breaches, 720-hour compute spend, **Fixed vs. Elastic provisioning comparison**, and **over-provisioning waste** (`fixed_overprovisioning_waste_inr`, `elastic_overprovisioning_waste_inr`).

---

## 5. `POST /api/cloudopt/analyze`

Audits an existing infrastructure configuration and returns current vs optimized monthly spend, prioritized savings findings, and optimal Hybrid Reserved-base + On-Demand-burst instance counts.

---

## 6. `POST /api/repolens/analyze`

Accepts either `github_url` (`https://github.com/<owner>/<repo>`) or `manifest_files` (`[{ "path": "...", "content": "..." }]`) and returns static component detection plus a synthesized `EstimateResponse`.

---

## 7. Scenario Studio Endpoints (`/api/scenarios`)

Requires `DATABASE_URL` configured for Neon PostgreSQL (returns `503 DATABASE_UNAVAILABLE` when unconfigured or unreachable):
- `GET /api/scenarios` — List recent saved scenarios (read-only metadata; never exposes edit tokens).
- `POST /api/scenarios` — Evaluate and persist a scenario (`201 Created`). Returns one-time `edit_token` (`cwt_*`) to the creator while storing only its SHA-256 hex digest in PostgreSQL.
- `GET /api/scenarios/share/{share_slug}` — Retrieve full scenario evaluation via read-only shareable slug.
- `GET /api/scenarios/{scenario_id}` — Retrieve scenario by UUID (read-only).
- `PATCH /api/scenarios/{scenario_id}` — Update scenario title, description, visibility, or workload. **Requires `X-Scenario-Edit-Token` header** (`401` if missing, `403` if invalid).
- `DELETE /api/scenarios/{scenario_id}` — Delete scenario (`204 No Content`, cascades to workloads, evaluations, and comparison items). **Requires `X-Scenario-Edit-Token` header** (`401` if missing, `403` if invalid).
- `POST /api/scenarios/comparisons` — Persist a named side-by-side comparison set (`2..4` distinct scenario UUIDs) with a read-only `cmp-*` shareable slug.
- `GET /api/scenarios/comparisons/{share_slug}` — Retrieve a persisted comparison set and its full scenario evaluations.
