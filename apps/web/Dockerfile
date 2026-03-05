FROM node:20-alpine AS base
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml* turbo.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN corepack prepare pnpm@9.15.0 --activate
RUN pnpm install
RUN pnpm --filter supportrag-web build

EXPOSE 3000
CMD ["pnpm", "--filter", "supportrag-web", "start", "--", "-p", "3000"]
