# Build context is the monorepo root (see docker-compose.yml), because
# npm workspaces need the root package.json + lockfile to resolve deps.
FROM node:20-alpine AS base
WORKDIR /repo

COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN npm install --workspaces --include-workspace-root

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN npm run db:generate --workspace=apps/api
RUN npm run build --workspace=apps/api

EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
