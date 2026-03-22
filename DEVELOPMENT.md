# NeuralDash Studio — Local Development Guide

Everything you need to run, build, and develop the project locally.
No paid services required. PostgreSQL runs via Docker Compose.

---

## Prerequisites

| Tool | Minimum version | Check |
|------|----------------|-------|
| Node.js | 20.x | `node --version` |
| npm | 10.x (ships with Node 20) | `npm --version` |
| Docker | 24.x | `docker --version` |
| Docker Compose | 2.x (plugin) | `docker compose version` |
| Git | any | `git --version` |

> **No PostgreSQL installation needed locally** — Docker Compose starts it for you.

---

## Quick Start (all services via Docker)

```bash
# 1. Clone
git clone <repo-url>
cd neuraldash-studio

# 2. Install all workspace dependencies from the monorepo root
npm install

# 3. Set up environment files
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local

# 4. Generate real JWT secrets and update apps/api/.env
#    (the default placeholder secrets will fail the Zod validation on startup)
openssl rand -base64 48  # copy output → JWT_SECRET
openssl rand -base64 48  # copy output → JWT_REFRESH_SECRET

# 5. Start Postgres + API + Web via Docker
docker compose up --build

# 6. In a separate terminal, run the database migration + seed
npm run db:migrate
npm run db:seed
```

Open **http://localhost:3000** and log in with `demo@neuraldash.io` / `demo1234`.

---

## Recommended: Run natively (faster hot-reload)

Docker Compose is the easiest path, but for active development the native
approach gives faster restarts and better error output.

### Step 1 — Start only Postgres in Docker

```bash
docker compose up postgres -d
```

This starts Postgres on `localhost:5432` and keeps it running in the background.

### Step 2 — Set up environment files

```bash
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
```

Edit `apps/api/.env` — at minimum, set real JWT secrets:

```bash
# Generate in your terminal:
openssl rand -base64 48
```

Replace both `JWT_SECRET` and `JWT_REFRESH_SECRET` placeholder values.

### Step 3 — Install dependencies

```bash
npm install
```

This installs all packages across all workspaces from the monorepo root.

### Step 4 — Run database migration

```bash
npm run db:migrate
```

This runs `node-pg-migrate` against your local Postgres instance and creates
all tables, indexes, RLS policies, and seed templates.

### Step 5 — Seed demo data

```bash
npm run db:seed
```

Creates:
- Demo user: `demo@neuraldash.io` / `demo1234` (plan: pro)
- 2 sample datasets (Monthly Revenue, User Signups)
- 1 sample dashboard with 6 connected widgets
- 1 sample alert rule

### Step 6 — Start API and Web

```bash
npm run dev
```

This runs both `apps/api` and `apps/web` in parallel via Turborepo.

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| API | http://localhost:4000 |
| API health | http://localhost:4000/health |

---

## Individual service commands

```bash
# API only
npm run dev --workspace=apps/api
# or
cd apps/api && npm run dev

# Web only
npm run dev --workspace=apps/web
# or
cd apps/web && npm run dev

# Type-check all packages
npm run type-check

# Lint API
npm run lint --workspace=apps/api
```

---

## Database commands

All database commands must have `DATABASE_URL` set (either via `apps/api/.env`
or as an environment variable).

```bash
# Run pending migrations
npm run db:migrate

# Seed demo data (safe to run multiple times — uses ON CONFLICT DO NOTHING)
npm run db:seed

# Connect to local Postgres directly
docker compose exec postgres psql -U neuraldash -d neuraldash

# Reset the database entirely
docker compose down -v          # removes the postgres_data volume
docker compose up postgres -d   # recreates with clean schema
npm run db:migrate
npm run db:seed
```

---

## Environment variables reference

### `apps/api/.env`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | no | `development` | Node environment |
| `PORT` | no | `4000` | API listen port |
| `DATABASE_URL` | **yes** | — | PostgreSQL connection string |
| `JWT_SECRET` | **yes** | — | Access token secret (≥32 chars) |
| `JWT_REFRESH_SECRET` | **yes** | — | Refresh token secret (≥32 chars) |
| `JWT_EXPIRES_IN` | no | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | no | `7d` | Refresh token TTL |
| `CORS_ORIGINS` | no | `http://localhost:3000` | Allowed origins (comma-separated) |
| `BCRYPT_ROUNDS` | no | `10` | Password hashing rounds |
| `UPLOAD_DIR` | no | `/tmp/neuraldash-uploads` | CSV upload temp directory |
| `MAX_FILE_SIZE` | no | `52428800` | Max upload size in bytes (50 MB) |

### `apps/web/.env.local`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | no | `http://localhost:4000/api/v1` | API base URL (browser-visible) |
| `NEXT_PUBLIC_WS_URL` | no | `http://localhost:4000` | WebSocket server URL |

---

## Build for production

```bash
# Build all packages
npm run build

# Or build individually
npx turbo run build --filter=@neuraldash/api
npx turbo run build --filter=@neuraldash/web
```

### Docker production build

Build contexts must be the **monorepo root** (so Dockerfiles can access `packages/types`):

```bash
# API
docker build -f apps/api/Dockerfile -t neuraldash-api .

# Web (pass API URL as build arg)
docker build \
  -f apps/web/Dockerfile \
  --build-arg NEXT_PUBLIC_API_URL=https://your-api.example.com/api/v1 \
  -t neuraldash-web .
```

Or use Docker Compose for the full stack:

```bash
docker compose up --build
```

---

## Android (Capacitor)

```bash
# Install mobile deps
cd apps/mobile && npm install

# Build the web app first
cd apps/web && npm run build

# Copy web assets to the Android project
cd apps/mobile
CAPACITOR_SERVER_URL=http://10.0.2.2:3000 npm run sync:android

# Open in Android Studio
npm run open:android
```

For a physical device, replace `10.0.2.2` with your machine's LAN IP:

```bash
CAPACITOR_SERVER_URL=http://192.168.1.x:3000 npm run sync:android
```

---

## Monorepo structure

```
neuraldash-studio/
├── apps/
│   ├── api/            Express + PostgreSQL backend  (port 4000)
│   ├── web/            Next.js 14 frontend            (port 3000)
│   └── mobile/         Capacitor Android wrapper
├── database/
│   ├── schema.sql      Full schema (applied by Docker Compose on first run)
│   ├── migrations/     node-pg-migrate migration files
│   └── seeds/          Demo data seed script
├── packages/
│   └── types/          Shared TypeScript types (@neuraldash/types)
├── .env.example        Template — copy to apps/api/.env and apps/web/.env.local
├── docker-compose.yml  Local dev: Postgres + API + Web
└── turbo.json          Turborepo task graph
```

---

## Common issues

### `JWT_SECRET must be at least 32 chars`
The API validates all env vars on startup via Zod. Replace the placeholder
values in `apps/api/.env` with real secrets (`openssl rand -base64 48`).

### `PostgreSQL connection failed`
Make sure the Postgres container is running: `docker compose up postgres -d`.
Then verify: `docker compose ps` — it should show `healthy`.

### `Cannot find module '@neuraldash/types'`
Run `npm install` from the **monorepo root**, not from inside an app folder.
The workspace symlinks are created at the root level.

### `next: command not found` or similar
Again, run `npm install` from the monorepo root. Then `cd apps/web && npm run dev`.

### Port already in use
```bash
# Kill whatever is on port 4000 or 3000
lsof -ti:4000 | xargs kill -9
lsof -ti:3000 | xargs kill -9
```
