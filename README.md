# ⬡ NeuralDash Studio

> Visual dashboard builder with live data editing. Drag widgets. Edit data inline. Share instantly.

---

## 🧱 Tech Stack

| Layer      | Technology                                        |
|------------|---------------------------------------------------|
| Frontend   | Next.js 14, React 18, TypeScript, TailwindCSS    |
| Animations | Framer Motion                                     |
| Charts     | Apache ECharts (`echarts-for-react`)              |
| Canvas     | `react-grid-layout`                               |
| Tables     | TanStack Table v8                                 |
| State      | Zustand + React Query                             |
| Backend    | Node.js, Express, TypeScript                      |
| Database   | PostgreSQL 15 (self-hosted; Docker Compose included) |
| Realtime   | Socket.IO (WebSocket)                             |
| Auth       | JWT + bcrypt (stateless)                          |
| Mobile     | Capacitor.js (Android / iOS wrapper)              |
| Monorepo   | Turborepo                                         |

---

## 📁 Folder Structure

```
neuraldash-studio/
├── apps/
│   ├── web/                   # Next.js 14 frontend
│   │   └── src/
│   │       ├── app/           # App Router pages
│   │       ├── components/
│   │       │   ├── canvas/    # Dashboard canvas + toolbar + widget picker
│   │       │   ├── layout/    # AppShell, Sidebar, Topbar, RightPanel, CommandPalette
│   │       │   ├── spreadsheet/ # SpreadsheetEditor (Excel-like)
│   │       │   ├── widgets/   # 12 widget components + WidgetRenderer
│   │       │   ├── rules/     # Rule builder UI
│   │       │   └── ui/        # Shared primitives (Button, Input, Modal…)
│   │       ├── hooks/         # useChartData, usePieData, useMetricData…
│   │       ├── lib/           # api.ts, echarts.ts, utils.ts
│   │       ├── stores/        # Zustand stores (dashboard, UI, dataset, theme)
│   │       └── styles/        # globals.css with CSS vars theme system
│   ├── api/                   # Node.js + Express API
│   │   └── src/
│   │       ├── modules/       # auth, dashboards, widgets, datasets, rules, templates, exports, users
│   │       ├── middleware/    # auth.ts, validate.ts, errorHandler.ts
│   │       ├── config/        # env.ts (Zod), database.ts (pg Pool)
│   │       └── services/      # websocket.ts, ruleEngine (inside rules module)
│   └── mobile/                # Capacitor.js wrapper
├── database/
│   ├── schema.sql             # Full PostgreSQL schema + RLS + seed templates
│   └── migrations/            # node-pg-migrate files
├── packages/
│   └── types/                 # Shared TypeScript types (@neuraldash/types)
├── docker-compose.yml         # Local dev: Postgres + API + Web
├── .env.example
└── turbo.json
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Docker + Docker Compose (for local Postgres)
- npm 10+

### 1. Clone and install

```bash
git clone https://github.com/yourorg/neuraldash-studio.git
cd neuraldash-studio
npm install
```

### 2. Configure environment

```bash
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
# Edit both files — set DATABASE_URL and JWT secrets
```

### 3. Start PostgreSQL

```bash
docker compose up postgres -d
# Wait for health check: docker compose ps
```

### 4. Run schema migration

```bash
# The schema.sql is auto-applied by Docker on first boot.
# For subsequent migrations:
cd apps/api && npm run db:migrate
```

### 5. Start dev servers

```bash
# From root — starts all apps in parallel via Turborepo
npm run dev

# Or individually:
cd apps/api && npm run dev   # → http://localhost:4000
cd apps/web && npm run dev   # → http://localhost:3000
```

---

## 🏗️ Key Features

### Dashboard Canvas
- Infinite drag-and-drop canvas powered by `react-grid-layout`
- Snap-to-grid with configurable grid size
- 12 widget types: Bar, Line, Area, Pie, Donut, Radar, Heatmap, Funnel, Metric Card, Progress Bar, Gauge, Data Table
- Widget properties panel (Data, Style, Rules, Export tabs)
- Real-time layout sync via WebSocket

### Spreadsheet Editor
- Excel-like cell editing with `TanStack Table`
- Column types: Text, Number, Boolean, Date, Formula
- Sorting, filtering, global search
- CSV import/export
- Paginated rows (100/page) with virtualization
- Formula bar

### Theme System
- Full CSS variable-based theming
- 5 built-in presets (Dark, Ocean Blue, Emerald, Rose Gold, Slate Light)
- Custom color picker for all 7 theme tokens
- Persisted in `localStorage` via Zustand

### Rule Engine (Deterministic)
- IF/THEN rules with AND/OR logic
- Operators: `>`, `<`, `>=`, `<=`, `==`, `!=`, `contains`
- Aggregation modes: `sum`, `avg`, `min`, `max`, `last`, `count`, `delta_pct`
- Actions: `highlight`, `warn`, `hide`, `badge`, `pulse`
- Real-time evaluation via WebSocket broadcast

### Sharing
- Public share links with unique tokens
- Embed via `<iframe src="/public/:token" />`

---

## 📡 API Reference

| Method | Endpoint                        | Auth | Description             |
|--------|---------------------------------|------|-------------------------|
| POST   | /api/v1/auth/register           | No   | Register new user       |
| POST   | /api/v1/auth/login              | No   | Login, returns JWT pair |
| POST   | /api/v1/auth/refresh            | No   | Rotate access token     |
| GET    | /api/v1/auth/me                 | Yes  | Get current user        |
| GET    | /api/v1/dashboards              | Yes  | List dashboards         |
| POST   | /api/v1/dashboards              | Yes  | Create dashboard        |
| GET    | /api/v1/dashboards/:id          | Yes  | Get dashboard + widgets |
| PATCH  | /api/v1/dashboards/:id          | Yes  | Update dashboard        |
| DELETE | /api/v1/dashboards/:id          | Yes  | Delete dashboard        |
| POST   | /api/v1/dashboards/:id/duplicate| Yes  | Clone dashboard         |
| POST   | /api/v1/dashboards/:id/share    | Yes  | Generate share token    |
| GET    | /api/v1/widgets/:dashboardId    | Yes  | List widgets            |
| POST   | /api/v1/widgets                 | Yes  | Create widget           |
| PATCH  | /api/v1/widgets/:id             | Yes  | Update widget           |
| PATCH  | /api/v1/widgets/bulk            | Yes  | Bulk position update    |
| DELETE | /api/v1/widgets/:id             | Yes  | Delete widget           |
| GET    | /api/v1/datasets                | Yes  | List datasets           |
| POST   | /api/v1/datasets                | Yes  | Create dataset          |
| GET    | /api/v1/datasets/:id/rows       | Yes  | Get paginated rows      |
| PATCH  | /api/v1/datasets/:id/cell       | Yes  | Update single cell      |
| POST   | /api/v1/datasets/:id/rows       | Yes  | Add rows                |
| DELETE | /api/v1/datasets/:id/rows       | Yes  | Delete rows             |
| POST   | /api/v1/datasets/:id/import     | Yes  | Import CSV/JSON         |
| POST   | /api/v1/datasets/:id/columns    | Yes  | Add column              |
| DELETE | /api/v1/datasets/:id/columns/:colId | Yes | Delete column      |
| GET    | /api/v1/rules/:widgetId         | Yes  | List rules              |
| POST   | /api/v1/rules                   | Yes  | Create rule             |
| POST   | /api/v1/rules/evaluate          | Yes  | Run rule engine         |
| GET    | /api/v1/templates               | No   | List templates          |
| POST   | /api/v1/templates/:id/apply     | Yes  | Apply template          |
| POST   | /api/v1/exports                 | Yes  | Queue export job        |
| GET    | /api/v1/public/:token           | No   | Get public dashboard    |

---

## 🌐 WebSocket Events

```
Client → Server:
  dashboard:join      { dashboardId }
  dashboard:leave     { dashboardId }
  widget:moved        { dashboardId, widgetId, x, y }
  widget:resized      { dashboardId, widgetId, w, h }
  cell:updated        { dashboardId, datasetId, row, col, value }
  cursor:move         { dashboardId, x, y }

Server → Clients:
  widget:moved        { widgetId, x, y, userId }
  widget:resized      { widgetId, w, h, userId }
  cell:updated        { datasetId, row, col, value, userId }
  rule:triggered      { ruleId, widgetId, message }
  dashboard:updated   { dashboardId }
```

---

## 📱 Mobile (Capacitor)

```bash
cd apps/mobile

# Install Capacitor
npm install @capacitor/core @capacitor/android

# Build web app for mobile
cd ../web && npm run build

# Sync to Android
npx cap sync android

# Open in Android Studio
npx cap open android

# Build release APK
npx cap build android --release
```

---

## 🔒 Security

- **JWT**: 15-minute access tokens + 7-day refresh tokens (rotated on use)
- **bcrypt**: cost factor 12 for password hashing
- **Helmet.js**: security headers (CSP, HSTS, X-Frame-Options)
- **Rate limiting**: 15 req/min on auth, 300 req/min globally
- **PostgreSQL RLS**: row-level isolation per user
- **Zod validation**: all API inputs validated before processing
- **Parameterized queries**: no raw SQL string concatenation

---

## 📄 License

MIT © NeuralDash Studio 2025
