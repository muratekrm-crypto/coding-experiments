# syntax=docker/dockerfile:1.7
# NEXUS API + worker image (same image, different command).
FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile --filter @nexus/server...

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/server ./apps/server
RUN pnpm --filter @nexus/server build \
 && pnpm --filter @nexus/server deploy --prod --legacy /out

FROM node:22-alpine AS runtime
RUN addgroup -S nexus && adduser -S nexus -G nexus && apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=nexus:nexus /out/node_modules ./node_modules
COPY --from=build --chown=nexus:nexus /out/package.json ./package.json
COPY --from=build --chown=nexus:nexus /repo/apps/server/dist ./dist
COPY --from=build --chown=nexus:nexus /repo/apps/server/migrations ./migrations
RUN mkdir -p /app/storage && chown nexus:nexus /app/storage
USER nexus
EXPOSE 4000 4001
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "--enable-source-maps", "dist/main.js"]
