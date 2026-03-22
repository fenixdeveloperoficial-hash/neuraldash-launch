# ─── Build stage ──────────────────────────────────────────────────────────────
# Build context must be the monorepo root:
#   docker build -f apps/api/Dockerfile .
# (docker-compose.yml sets context: . and dockerfile: apps/api/Dockerfile)
FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json ./
COPY packages/types/package.json  ./packages/types/
COPY apps/api/package.json        ./apps/api/

# Install all workspace deps from root
RUN npm ci

# Copy source files
COPY packages/types/src  ./packages/types/src
COPY apps/api/src        ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/

# Build TypeScript
WORKDIR /app/apps/api
RUN npm run build

# ─── Production stage ─────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 nodeuser

WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder --chown=nodeuser:nodejs /app/apps/api/dist       ./dist
COPY --from=builder --chown=nodeuser:nodejs /app/apps/api/node_modules ./node_modules
COPY --from=builder --chown=nodeuser:nodejs /app/apps/api/package.json ./

USER nodeuser
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4000/health || exit 1

CMD ["node", "dist/server.js"]

