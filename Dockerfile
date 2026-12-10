FROM node:lts-alpine AS base

WORKDIR /app

RUN npm install --global pnpm@12.25.1

# pnpm-workspace.yaml blocks Puppeteer's install script (allowBuilds), so no stage downloads
# Chrome during the install. Only the e2e stage installs it, explicitly.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS development

COPY . .

EXPOSE 5173

CMD ["pnpm", "dev", "--host", "0.0.0.0"]

FROM base AS build

ARG VITE_APP_VERSION
ENV VITE_APP_VERSION=$VITE_APP_VERSION

COPY . .
RUN pnpm build:host

FROM node:lts-alpine AS production

WORKDIR /app

COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server/ ./
COPY --from=build /app/package.json ./package.json

EXPOSE 8080 8081

CMD ["node", "server.js"]

# End-to-end tests with Puppeteer. Chrome does not run on Alpine, so this stage uses Debian.
# The slim image has no git, which keeps the postinstall hook setup from failing without .git.
# Same Node major as the e2e job in CI.
FROM node:26-slim AS e2e

WORKDIR /app

ENV PUPPETEER_CACHE_DIR=/opt/puppeteer

RUN npm install --global pnpm@12.25.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
# unzip extracts the Chrome download; --install-deps adds Chrome's system libraries.
RUN apt-get update \
  && apt-get install --yes --no-install-recommends unzip \
  && pnpm exec puppeteer browsers install chrome --install-deps \
  && rm -rf /var/lib/apt/lists/*

COPY . .
RUN pnpm build:host

CMD ["pnpm", "test:e2e"]
