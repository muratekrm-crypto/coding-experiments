# syntax=docker/dockerfile:1.7
# NEXUS web (Next.js standalone server).
FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile --filter @nexus/web...

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
RUN pnpm --filter @nexus/web build

FROM node:22-alpine AS runtime
RUN addgroup -S nexus && adduser -S nexus -G nexus && apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=nexus:nexus /repo/apps/web/.next/standalone ./
COPY --from=build --chown=nexus:nexus /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=nexus:nexus /repo/apps/web/public ./apps/web/public
USER nexus
EXPOSE 3000
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/web/server.js"]
