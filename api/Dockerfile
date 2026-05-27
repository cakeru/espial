FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate
WORKDIR /app

# ── Install all deps (dev + prod) needed for building ────────────────────────
FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .pnpmfile.cjs ./
COPY packages/types/package.json ./packages/types/package.json
COPY apps/api/package.json ./apps/api/package.json
RUN pnpm install --frozen-lockfile

# ── Compile TypeScript and produce a prod-only node_modules via pnpm deploy ──
FROM deps AS build
COPY packages/types ./packages/types
COPY apps/api ./apps/api
RUN pnpm --filter @purrbook/api run build
# pnpm deploy resolves workspace symlinks and strips devDependencies
RUN pnpm --filter @purrbook/api deploy --prod --legacy /app/prod-deploy

# ── Lean production image ─────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

COPY --chown=node:node --from=build /app/prod-deploy/node_modules ./node_modules
COPY --chown=node:node --from=build /app/apps/api/dist           ./dist
COPY --chown=node:node --from=build /app/apps/api/package.json   ./package.json
# migrate.ts resolves migrationsFolder as "./src/db/migrations" relative to CWD
COPY --chown=node:node --from=build /app/apps/api/src/db/migrations ./src/db/migrations

# Ensure the uploads mount-point and all subdirs are writable by the node user
RUN mkdir -p /app/uploads && chmod -R 777 /app/uploads

USER node
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/index.js"]
