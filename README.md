# CivicPulse

[![CI](https://github.com/sorgerator/civicpulse/actions/workflows/ci.yml/badge.svg)](https://github.com/sorgerator/civicpulse/actions/workflows/ci.yml)

> A full-stack civic infrastructure issue reporting, community prioritization, and municipal triage platform built with **Node.js**, **Express**, **PostgreSQL**, and **Vanilla ES Modules**.

**Live Demo:** [https://civicpulse-4v54.onrender.com/](https://civicpulse-4v54.onrender.com/) *(Hosted on Render's free tier — the first request may take ~30 seconds to wake up. See [Demo Accounts](#demo-accounts) below to test Citizen and Moderator workflows.)*

CivicPulse empowers residents to pinpoint neighborhood infrastructure problems (roads, street lighting, waste, transit, water, parks) on an interactive OpenStreetMap interface, upvote high-impact reports, and follow transparent, auditable status transitions managed by municipal moderators.

---

## Why CivicPulse?

Municipal reporting tools are often either buried in phone trees or opaque forms where citizens never know if a ticket was seen. CivicPulse solves this with:

- **Interactive Map + Synchronized Feed:** Powered by Leaflet & OpenStreetMap (zero API key required), defaulting to Sarajevo and configurable via environment variables for any city.
- **Role-Based Accounts & Security:** Full citizen & moderator accounts with `crypto.scrypt` password hashing, timing-safe verification, HTTP-only JWT cookies, and Helmet CSP.
- **Enforced Lifecycle State Machine:** Moderators transition issues (`open` → `acknowledged` → `in_progress` → `resolved` / `rejected`) with every change recorded atomically alongside an audit trail entry in PostgreSQL.
- **Live SQL Analytics:** Real-time KPIs for active queue size, resolved count, average resolution time in hours, and category distribution.

---

## Architecture Overview

```mermaid
flowchart LR
    Browser["Browser (HTML5 / CSS3 / Vanilla ES Modules + Leaflet)"]
    Express["Express API (/api/v1)"]
    MW["Middleware (Request ID Logger, Helmet CSP, Cookie Auth, Error Handler)"]
    Ctrl["Controllers (HTTP Adapters)"]
    Svc["Services (State Machine, Auth & Ownership Rules)"]
    Repo["Repositories (Parameterized SQL)"]
    PG[("PostgreSQL")]

    Browser <-->|"JSON + HTTP-only JWT Cookie"| Express
    Express --> MW --> Ctrl --> Svc --> Repo --> PG
```

For deep dives, see:
- [Architecture & ADRs](docs/architecture.md)
- [REST API Reference](docs/api.md)
- [Database Schema & Indexing](docs/database.md)

---

## Quick Start

### Option A: One-Command Docker Compose (Recommended)

**Prerequisites:** Docker & Docker Compose

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Migrations and realistic Sarajevo demo seed data run automatically on startup.

---

### Option B: Local Node.js + PostgreSQL

**Prerequisites:** Node.js 20+ (tested on 24), PostgreSQL 15+

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit DATABASE_URL in .env if your local PostgreSQL credentials differ

# 3. Apply database schema and seed demo data
npm run db:migrate
npm run db:seed

# 4. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Demo Accounts

When `DEMO_MODE=true` (enabled by default for local evaluation), the sign-in dialog includes quick-fill buttons for:

| Role | Email | Password | Capabilities |
|---|---|---|---|
| Citizen | `amina.citizen@civicpulse.ba` | `Citizen123!` | Report issues, edit/delete own issues, toggle upvotes |
| Moderator | `moderator@civicpulse.ba` | `Moderator123!` | All citizen actions + transition issue statuses with audit notes |

---

## API Summary

All endpoints are served under `/api/v1`:

| Method & Endpoint | Auth | Purpose |
|---|---|---|
| `GET /health` | Public | Verify Express & PostgreSQL connectivity |
| `GET /config` | Public | City center coordinates, demo flag, valid state transitions |
| `POST /auth/register` | Public | Register a new `citizen` account (sets HTTP-only cookie) |
| `POST /auth/login` | Public | Authenticate & set HTTP-only JWT cookie |
| `POST /auth/logout` | Public | Clear authentication cookie |
| `GET /auth/me` | Required | Fetch current authenticated user profile |
| `GET /issues` | Optional | Filter, search, sort, and paginate issues with upvote counts |
| `GET /issues/:id` | Optional | Retrieve issue detail + chronological status audit history |
| `POST /issues` | Required | Report a new issue + initial `open` audit log atomically |
| `PATCH /issues/:id` | Owner / Mod | Edit issue details or location |
| `DELETE /issues/:id` | Owner / Mod | Delete an issue |
| `POST /issues/:id/upvote` | Required | Toggle upvote atomically |
| `PATCH /issues/:id/status` | Moderator | Enforce state-machine transition + append audit history |
| `GET /analytics` | Public | Live SQL KPIs, category totals, and top neighborhoods |

---

## Running Tests

CivicPulse uses Node's built-in `node:test` runner with zero external test dependencies:

```bash
# Unit tests only (no PostgreSQL required)
npm run test:unit

# Full suite (unit tests + PostgreSQL HTTP integration tests)
npm test
```

GitHub Actions CI (`.github/workflows/ci.yml`) automatically runs migrations, idempotency seed checks, and the full test suite against PostgreSQL 16 on every push and pull request.

---

## Deployment

CivicPulse ships with a `Dockerfile` and a `render.yaml` Blueprint for zero-config deployment on Render (Node.js Web Service + Managed PostgreSQL). Set `DATABASE_URL`, `DATABASE_SSL=true`, and a strong `JWT_SECRET` (32+ characters) in production.

## License

MIT
