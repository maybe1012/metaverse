FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci --workspace=apps/server --include-workspace-root

COPY apps/server apps/server
RUN npm run prisma:generate --workspace=apps/server && npm run build --workspace=apps/server

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
RUN npm ci --omit=dev --workspace=apps/server --include-workspace-root

COPY --from=builder /app/apps/server/dist apps/server/dist
COPY --from=builder /app/apps/server/prisma apps/server/prisma
COPY --from=builder /app/node_modules/@prisma apps/server/node_modules/@prisma

EXPOSE 3001
CMD ["node", "apps/server/dist/index.js"]
