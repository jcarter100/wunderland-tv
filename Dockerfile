# syntax=docker/dockerfile:1
# Production image for WUNDERLAND TV (Next.js 15 + better-sqlite3), same layout as Wunderland Music.
# All runtime data (SQLite DB + uploaded videos/thumbnails/avatars) is written to $DATA_DIR — mount a persistent volume there (Railway: /data).

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- deps: install all packages ----
# better-sqlite3 downloads a prebuilt native binary for Node 22/glibc. Only if that fails do we install a C++ toolchain
# and compile it from source (keeps the build independent of apt mirrors in the common case).
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund \
 || (apt-get update -o Acquire::Retries=5 \
     && apt-get install -y --no-install-recommends -o Acquire::Retries=5 python3 make g++ \
     && rm -rf /var/lib/apt/lists/* \
     && npm ci --no-audit --no-fund)

# ---- build: compile the Next.js app, then drop dev dependencies ----
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# ---- runtime ----
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/data
COPY --from=build /app/package.json /app/next.config.mjs /app/cache-handler.mjs ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
# Admin/maintenance scripts, e.g. `node scripts/make-admin.mjs --email you@example.com` over `railway ssh`.
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/.next ./.next
RUN rm -rf .next/cache && mkdir -p /data
# Runs as root so it can write to a freshly mounted Railway volume (volumes are mounted root-owned).
EXPOSE 3000
# next start honours $PORT (Railway injects it). Migrations + channel seeding run on boot (src/instrumentation.ts).
CMD ["node", "node_modules/next/dist/bin/next", "start"]
