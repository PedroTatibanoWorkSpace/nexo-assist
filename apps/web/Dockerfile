FROM node:24-slim AS base
RUN corepack enable
WORKDIR /repo

FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11.15 prune @nexo/web --docker

FROM base AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=pruned /repo/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ .
COPY --from=pruned /repo/tsconfig.base.json ./
RUN pnpm --filter @nexo/web build

FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 APP_DATABASE_PATH=/data/app.db
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/drizzle ./apps/web/drizzle
WORKDIR /app/apps/web
EXPOSE 3000
RUN mkdir -p /data && chown node:node /data
USER node
CMD ["node", "server.js"]
