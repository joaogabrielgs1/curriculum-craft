FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app

FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared/src ./packages/shared/src
COPY apps/api/src ./apps/api/src
COPY apps/api/drizzle ./apps/api/drizzle

RUN pnpm --filter @curriculum-craft/shared build \
  && pnpm --filter @curriculum-craft/api build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

# Camada LaTeX enxuta (TinyTeX + pacotes PT-BR/EN pré-instalados para compilação 100% offline)
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl libfontconfig1 perl xz-utils \
  && curl -fsSL "https://yihui.org/tinytex/install-bin-unix.sh" | sh \
  && /root/bin/tlmgr install \
       geometry parskip microtype enumitem titlesec tools \
       hyperref bookmark xurl babel-english babel-portuges \
       ec lm collection-fontsrecommended \
  && /root/bin/tlmgr path add \
  && apt-get purge -y --auto-remove curl \
  && rm -rf /var/lib/apt/lists/* /tmp/*

ENV PATH="/root/bin:$PATH"

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --prod --frozen-lockfile

COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/drizzle ./apps/api/drizzle
COPY apps/api/docker-entrypoint.sh ./docker-entrypoint.sh

RUN chmod +x ./docker-entrypoint.sh && mkdir -p /app/data/pdfs

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.API_PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
