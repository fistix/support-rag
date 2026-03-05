FROM node:20-alpine AS base
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml* turbo.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api

RUN corepack prepare pnpm@9.15.0 --activate
RUN pnpm install
RUN pnpm --filter supportrag-api build

EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
