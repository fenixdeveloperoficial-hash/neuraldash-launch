# NeuralDash Studio — Final Architecture & Operations Guide

## 1. Product Overview

NeuralDash Studio is a production-grade, open-architecture Business Intelligence platform that combines:

- **Power BI–style canvas editor** with drag-and-drop, resize, and snap grid
- **Excel-like spreadsheet editor** for direct inline data editing
- **12 chart widget types** powered by Apache ECharts (Canvas renderer)
- **Deterministic rule engine** for automated threshold alerting
- **Advanced sharing system** with public links, embeds, and QR codes
- **Full export pipeline** (PNG, PDF, CSV, JSON)
- **Capacitor mobile app** for Android/iOS
- **5 ready-to-use templates** (Startup, Marketing, SaaS, Ecommerce, Finance)

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTS                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │  Browser     │  │  Mobile App  │  │  Embedded iFrame     │   │
│  │  (Next.js)   │  │  (Capacitor) │  │  /embed/:token       │   │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘   │
└─────────┼─────────────────┼──────────────────────┼──────────────┘
          │  HTTP/WS        │                      │
┌─────────┼─────────────────┼──────────────────────┼──────────────┐
│         ▼                 ▼                      ▼              │
│                    API GATEWAY LAYER                             │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  Express.js API  +  Socket.IO  (Node.js 20)             │    │
│  │  ├── /api/v1/*   (REST endpoints)                       │    │
│  │  └── ws://       (Real-time: widget moves, cell edits)  │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                  │
│                    SERVICE LAYER                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │  Auth Service│  │  Rule Engine │  │  Export Service      │   │
│  │  JWT + bcrypt│  │  Deterministic│  │  html2canvas + jsPDF │   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
│                                                                  │
│                    DATA LAYER                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  PostgreSQL 15                                            │   │
│  │  ├── Row-Level Security (RLS)                            │   │
│  │  ├── JSONB columns (widget config, dataset rows, theme)  │   │
│  │  ├── GIN indexes on dataset_rows.data                    │   │
│  │  └── auto-updated_at trigger on all tables               │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Final Optimized Folder Structure

```
neuraldash-studio/
├── .github/
│   └── workflows/ci.yml               # CI: lint → test → docker → deploy
├── apps/
│   ├── web/                           # Next.js 14 App Router
│   │   ├── src/
│   │   │   ├── app/                   # Route segments
│   │   │   │   ├── auth/
│   │   │   │   │   ├── login/page.tsx
│   │   │   │   │   └── register/page.tsx
│   │   │   │   ├── dashboard/
│   │   │   │   │   ├── page.tsx       # Dashboard list
│   │   │   │   │   └── [id]/page.tsx  # Canvas editor
│   │   │   │   ├── datasets/
│   │   │   │   │   ├── page.tsx       # Dataset list
│   │   │   │   │   └── [id]/page.tsx  # Spreadsheet editor
│   │   │   │   ├── templates/page.tsx
│   │   │   │   ├── settings/page.tsx
│   │   │   │   ├── public/[token]/page.tsx   # View-only
│   │   │   │   ├── embed/[token]/page.tsx    # iFrame embed
│   │   │   │   ├── layout.tsx
│   │   │   │   └── page.tsx                 # → /dashboard
│   │   │   │
│   │   │   ├── components/
│   │   │   │   ├── canvas/
│   │   │   │   │   ├── DashboardCanvas.tsx   # react-grid-layout editor
│   │   │   │   │   ├── CanvasToolbar.tsx
│   │   │   │   │   └── WidgetPicker.tsx      # 12-widget modal
│   │   │   │   │
│   │   │   │   ├── export/
│   │   │   │   │   ├── AdvancedExportPanel.tsx  # PNG/PDF/CSV/JSON
│   │   │   │   │   └── Modals.tsx
│   │   │   │   │
│   │   │   │   ├── layout/
│   │   │   │   │   ├── AppShell.tsx         # 3-panel layout
│   │   │   │   │   ├── Sidebar.tsx          # Collapsible nav
│   │   │   │   │   ├── Topbar.tsx           # Search, save, share
│   │   │   │   │   ├── RightPanel.tsx       # Widget inspector (4 tabs)
│   │   │   │   │   └── CommandPalette.tsx   # Cmd+K search
│   │   │   │   │
│   │   │   │   ├── mobile/
│   │   │   │   │   └── MobileDashboardViewer.tsx  # Pinch/pan viewer
│   │   │   │   │
│   │   │   │   ├── performance/
│   │   │   │   │   ├── LazyWidget.tsx        # IntersectionObserver lazy load
│   │   │   │   │   └── VirtualTable.tsx      # @tanstack/react-virtual
│   │   │   │   │
│   │   │   │   ├── rules/
│   │   │   │   │   ├── RuleEnginePanel.tsx   # Visual rule builder
│   │   │   │   │   └── RuleBuilder.tsx
│   │   │   │   │
│   │   │   │   ├── sharing/
│   │   │   │   │   └── AdvancedSharePanel.tsx # Link/Embed/QR/Settings
│   │   │   │   │
│   │   │   │   ├── spreadsheet/
│   │   │   │   │   └── SpreadsheetEditor.tsx  # Excel-like editor
│   │   │   │   │
│   │   │   │   ├── ui/
│   │   │   │   │   └── index.tsx             # Modal, Tooltip, Spinner...
│   │   │   │   │
│   │   │   │   ├── widgets/
│   │   │   │   │   ├── WidgetRenderer.tsx    # Route → component
│   │   │   │   │   ├── WidgetStylePanel.tsx  # Gradient/anim/glow editor
│   │   │   │   │   ├── BarChartWidget.tsx
│   │   │   │   │   ├── ChartWidgets.tsx      # Line/Area/Pie/Donut/Radar
│   │   │   │   │   ├── SpecialWidgets.tsx    # Metric/Progress/Gauge/Heatmap/Funnel
│   │   │   │   │   ├── DataTableWidget.tsx
│   │   │   │   │   └── ChartSkeleton.tsx
│   │   │   │   │
│   │   │   │   └── Providers.tsx             # QueryClient + Theme + Toaster
│   │   │   │
│   │   │   ├── hooks/
│   │   │   │   ├── useAuth.ts               # JWT auth + route guard
│   │   │   │   ├── useAnalytics.ts          # KPI, funnel, sparkline hooks
│   │   │   │   ├── useChartData.ts          # Dataset → ECharts transformer
│   │   │   │   ├── useQueries.ts            # 15 typed React Query hooks
│   │   │   │   └── useWebSocket.ts          # Socket.IO real-time sync
│   │   │   │
│   │   │   ├── lib/
│   │   │   │   ├── api.ts                   # Axios + JWT refresh interceptor
│   │   │   │   ├── echarts.ts               # ECharts theme & base configs
│   │   │   │   ├── formulaEngine.ts         # 30+ Excel functions parser
│   │   │   │   └── utils.ts                 # cn(), formatNumber(), etc.
│   │   │   │
│   │   │   ├── stores/
│   │   │   │   ├── index.ts                 # useDashboardStore, useUIStore
│   │   │   │   └── themeStore.ts            # 5 presets + custom colors
│   │   │   │
│   │   │   └── styles/
│   │   │       └── globals.css              # CSS vars, Tailwind, animations
│   │   │
│   │   ├── public/manifest.json             # PWA manifest
│   │   ├── next.config.js
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── Dockerfile
│   │
│   ├── api/                                # Express + Socket.IO API
│   │   ├── src/
│   │   │   ├── app.ts                      # Express factory (Helmet, CORS, rate limit)
│   │   │   ├── server.ts                   # HTTP + WS bootstrap
│   │   │   ├── config/
│   │   │   │   ├── database.ts             # pg Pool + transaction helper
│   │   │   │   └── env.ts                  # Zod-validated env
│   │   │   ├── middleware/
│   │   │   │   ├── auth.ts                 # JWT verify + requireAuth
│   │   │   │   ├── errorHandler.ts         # Zod + PG + AppError handler
│   │   │   │   └── validate.ts             # Zod schema middleware
│   │   │   ├── modules/
│   │   │   │   ├── auth/                   # register, login, refresh, /me
│   │   │   │   ├── dashboards/             # CRUD + duplicate + share + public
│   │   │   │   ├── widgets/                # CRUD + bulk update
│   │   │   │   ├── datasets/               # CRUD + cell edit + CSV import
│   │   │   │   ├── rules/                  # CRUD + rule engine evaluate
│   │   │   │   ├── templates/              # list + apply
│   │   │   │   ├── exports/                # job queue + poll
│   │   │   │   └── users/                  # profile CRUD
│   │   │   └── services/
│   │   │       └── websocket.ts            # Socket.IO rooms + events
│   │   ├── tsconfig.json
│   │   └── Dockerfile
│   │
│   └── mobile/                             # Capacitor Android/iOS
│       ├── android/                        # Native Android project
│       ├── capacitor.config.ts
│       └── package.json
│
├── database/
│   ├── schema.sql                          # Full schema + RLS + seed templates
│   ├── migrations/
│   │   └── 001_initial_schema.ts           # node-pg-migrate
│   └── seeds/
│       └── index.ts                        # Demo user + data + dashboard
│
├── packages/
│   └── types/src/index.ts                  # 25+ shared TypeScript interfaces
│
├── scripts/
│   └── build-mobile.sh                     # Capacitor build automation
│
├── docker-compose.yml                      # Postgres + API + Web
├── turbo.json                              # Turborepo pipeline
├── package.json                            # Workspace root
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Example Dashboards

### Startup Metrics Dashboard
Widgets: MRR metric card → Active Users card → Churn Rate card → Revenue Growth line chart → Signups bar chart → Traffic donut chart

**Setup:**
1. Create dataset "Monthly Revenue" with columns: month, revenue, target, expenses
2. Import `monthly-revenue.csv` via the Import CSV button
3. Use template "Startup Metrics" → auto-wires all widgets

### Marketing Analytics Dashboard
Widgets: Conversion funnel → Sessions area chart → Channel mix pie → Campaign performance bar

**Setup:**
1. Dataset "Campaign Data" with columns: channel, sessions, leads, conversions, spend
2. Apply template "Marketing Analytics"
3. Connect funnel widget to `conversions` field

### Ecommerce Dashboard
Widgets: Revenue metric → Orders metric → AOV metric → Monthly target progress bar → Revenue trend area → Product category donut → Orders data table

---

## 5. Running the Project

### Prerequisites
```bash
node --version   # v20+
docker --version # any recent version
```

### Quick Start (Docker)
```bash
# 1. Clone
git clone https://github.com/yourorg/neuraldash-studio
cd neuraldash-studio

# 2. Configure
cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
# Edit JWT_SECRET and JWT_REFRESH_SECRET (must be 32+ chars)

# 3. Start everything
docker compose up -d

# 4. Seed demo data
docker compose exec api npm run db:seed

# 5. Open browser
open http://localhost:3000
# Login: demo@neuraldash.io / demo1234
```

### Local Development (no Docker)
```bash
# 1. Install all packages
npm install

# 2. Start PostgreSQL (if not using Docker)
docker run -d -p 5432:5432 \
  -e POSTGRES_DB=neuraldash \
  -e POSTGRES_USER=neuraldash \
  -e POSTGRES_PASSWORD=neuraldash_dev \
  postgres:15-alpine

# 3. Run schema
psql $DATABASE_URL < database/schema.sql

# 4. Dev servers (parallel via Turborepo)
npm run dev
# → API:  http://localhost:4000
# → Web:  http://localhost:3000

# 5. Seed
cd apps/api && npm run db:seed
```

### Mobile Build
```bash
# Build Next.js static export + sync to Android
./scripts/build-mobile.sh

# Open Android Studio
cd apps/mobile && npx cap open android

# Or run directly on device
npx cap run android
```

---

## 6. Performance Optimization Details

### Frontend
| Technique | Implementation |
|---|---|
| Lazy widget loading | `LazyWidget.tsx` — IntersectionObserver, loads only visible widgets |
| React memoization | `MemoizedWidget` — custom `areEqual`, skips re-render on unrelated store changes |
| Virtualized tables | `VirtualTable.tsx` — `@tanstack/react-virtual`, renders only DOM rows in viewport |
| Code splitting | Next.js dynamic imports for `html2canvas`, `jsPDF`, ECharts |
| React Query cache | 5-min stale time for dashboard list, 30s for chart data |
| Canvas renderer | ECharts `renderer: 'canvas'` — 5× faster than SVG on mobile |
| Bundle optimization | Turborepo build cache, Next.js `optimizePackageImports` for lucide-react/echarts |

### Backend
| Technique | Implementation |
|---|---|
| Connection pooling | pg Pool, max 20 connections |
| GIN indexes | `dataset_rows.data JSONB` — fast full-text search |
| Composite indexes | `(dataset_id, row_index)` — O(1) row access |
| Bulk widget update | Single `PATCH /widgets/bulk` instead of N individual calls |
| JSONB updates | Cell edits use `jsonb_set` — update one key without full row replace |
| Paginated rows | 100 rows/page default, max 500 — never loads full dataset |

---

## 7. Security Architecture

```
Request                Auth Middleware         PostgreSQL RLS
  │                        │                       │
  ▼                        ▼                       ▼
  ┌────────────┐       ┌─────────┐         ┌──────────────┐
  │ JWT Bearer │──────▶│ Verify  │────────▶│ SET app.     │
  │ Token      │       │ RS256   │         │ user_id      │
  └────────────┘       └────┬────┘         └──────┬───────┘
                            │                     │
                       ┌────▼────┐         ┌──────▼───────┐
                       │ Rate    │         │ RLS Policy:  │
                       │ Limit   │         │ user_id =    │
                       │ 300/min │         │ current_user │
                       └─────────┘         └──────────────┘
```

- **Access tokens**: 15-minute TTL, RS256 signed
- **Refresh tokens**: 7-day TTL, rotated on every use
- **bcrypt**: cost factor 12 (≈250ms hash time)
- **Helmet.js**: HSTS, CSP, X-Frame-Options, X-Content-Type
- **RLS**: All user-owned tables have PostgreSQL Row-Level Security
- **Zod**: All API inputs validated before reaching service layer
- **SQL**: 100% parameterized queries, zero string concatenation

---

## 8. Deployment Options (All Free Tier)

| Service | Free Tier | Use For |
|---|---|---|
| Vercel | 100GB bandwidth/mo | Next.js web app |
| Render.com | 750 compute hours/mo | Express API + WebSocket |
| Supabase | 500MB DB, 2GB transfer | PostgreSQL |
| Cloudflare | Unlimited CDN | Static assets |
| GitHub Container Registry | 500MB | Docker images |
| GitHub Actions | 2000 min/mo | CI/CD pipeline |

### Production deploy
```bash
# Trigger via GitHub Actions on push to main
git push origin main

# Or manual:
# API → Render auto-deploy from GHCR image
# Web → Vercel auto-deploy from git
```

---

## 9. Advanced Features Summary

### Template System
5 built-in templates with real widget configs, pre-wired field mappings, and category tags.
Apply via Templates gallery → "Use Template" → enters with all widgets placed.

### Sharing System
- Public share link: `/public/:token`
- iFrame embed: `/embed/:token?theme=dark&zoom=1&hideHeader=true`
- Embed customization: theme (dark/light/transparent), zoom, primary color, background color
- QR code support (install `qrcode.react`)
- Access controls (allow/deny export, data source visibility)

### Rule Engine
Visual condition builder with:
- Multiple conditions (AND/OR logic)
- 7 aggregation modes (last, sum, avg, min, max, count, delta_pct)
- 6 operators (>, <, >=, <=, ==, !=)
- 5 actions (highlight, warn, badge, pulse, hide)
- Live evaluate button + WebSocket broadcast
- Triggered rules persist to `triggered_rules` table (90-day retention)

### Widget Styling
- Solid color or gradient backgrounds (4 directions)
- Glow effect with color + intensity
- Backdrop blur (glass morphism)
- 5 animations (pulse, float, glow, shimmer, none)
- 6 chart color schemes (Brand, Warm, Cool, Mono, Neon, Pastel)
- Per-widget opacity, border, border-radius, padding

### Formula Engine
30+ Excel-compatible functions including:
`SUM`, `AVG`, `MIN`, `MAX`, `COUNT`, `ROUND`, `IF`, `AND`, `OR`, `NOT`,
`CONCAT`, `LEN`, `LEFT`, `RIGHT`, `MID`, `UPPER`, `LOWER`, `TRIM`,
`VALUE`, `TEXT`, `ISBLANK`, `NOW`, `TODAY`, `YEAR`, `MONTH`, `DAY`,
`SQRT`, `POWER`, `MOD`, `ABS`, `INT`, `FLOOR`, `CEIL`, `PI`

Column references: `=[ColumnName]`
Example: `=([revenue] - [expenses]) / [revenue] * 100`
