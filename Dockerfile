# syntax=docker/dockerfile:1
# Two images come out of this file: `runner` (the website) and `seed` (starter content and the first admin).
# They are built in CI only (deploy/build-images.sh), never on the live server.
FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM base AS manifests
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM manifests AS deps
RUN pnpm install --frozen-lockfile

# Needs no database and no secrets.
FROM deps AS builder
COPY . .
RUN pnpm build

# Packages for the seed. The compiler and the other C library's binaries are only needed to build, so they go.
FROM manifests AS seed-deps
RUN pnpm install --frozen-lockfile --prod \
  && rm -rf node_modules/.pnpm/@next+swc-* node_modules/.pnpm/*linuxmusl* node_modules/.pnpm/typescript@*

# Layers that both images share. The fixed user id 1001 owns the volumes: uploads, and customers' encrypted documents.
FROM base AS app-base
ENV NODE_ENV=production
RUN groupadd --system --gid 1001 app && useradd --system --uid 1001 --gid app app \
  && mkdir -p /app/media /app/private-documents && chown app:app /app/media /app/private-documents && chmod 700 /app/private-documents

FROM app-base AS seed
ENV MEDIA_DIR=/app/media NODE_OPTIONS=--no-deprecation HOME=/tmp
COPY --from=seed-deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
USER app
ENTRYPOINT ["node_modules/.bin/payload", "run", "src/seed/index.ts", "--"]

FROM app-base AS runner
ENV PORT=3000 HOSTNAME=0.0.0.0 MEDIA_DIR=/app/media DOCUMENTS_DIR=/app/private-documents
COPY --from=builder --chown=app:app /app/.next/standalone ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
