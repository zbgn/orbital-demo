# syntax=docker/dockerfile:1.7

FROM node:22.16.0-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /workspace/frontend

FROM base AS deps
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /workspace/frontend/node_modules ./node_modules
COPY frontend ./
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]

FROM base AS builder
ENV NODE_ENV=production
COPY --from=deps /workspace/frontend/node_modules ./node_modules
COPY frontend ./
RUN npm run build

FROM base AS prod-deps
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

FROM base AS prod
ENV NODE_ENV=production
RUN useradd --system --create-home --uid 10001 appuser

COPY --from=prod-deps /workspace/frontend/node_modules ./node_modules
COPY --from=builder /workspace/frontend/.next ./.next
COPY --from=builder /workspace/frontend/public ./public
COPY --from=builder /workspace/frontend/package.json ./package.json
COPY --from=builder /workspace/frontend/next.config.mjs ./next.config.mjs

USER appuser
EXPOSE 3000
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0", "--port", "3000"]
