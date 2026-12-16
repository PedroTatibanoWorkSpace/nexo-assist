FROM node:24-slim AS base
RUN corepack enable
WORKDIR /repo

FROM base AS pruned
COPY . .
RUN pnpm dlx turbo@2.11.15 prune @nexo/tickets --docker

FROM base AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY --from=pruned /repo/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ .
COPY --from=pruned /repo/tsconfig.base.json ./
RUN pnpm --filter @nexo/tickets build

FROM base AS native
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /native
RUN npm install --omit=dev --no-save better-sqlite3@13.2.0

FROM node:24-slim AS runtime
WORKDIR /app
COPY --from=native /native/node_modules ./node_modules
COPY --from=build /repo/apps/tickets/dist ./dist
COPY --from=build /repo/apps/tickets/drizzle ./drizzle
ENV NODE_ENV=production TICKETS_PORT=4010 TICKETS_DATABASE_PATH=/data/tickets.db
EXPOSE 4010
RUN mkdir -p /data && chown node:node /data
USER node
CMD ["node", "dist/main.js"]
