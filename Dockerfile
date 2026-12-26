# The online world: game server + web client in one small image.
#   docker build -t fate . && docker run -p 2567:2567 -v fate-data:/data fate
FROM node:24-slim AS build
WORKDIR /app
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1 PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
COPY packages/client/package.json packages/client/
COPY packages/desktop/package.json packages/desktop/
COPY packages/name-engine/package.json packages/name-engine/
COPY packages/server/package.json packages/server/
COPY packages/shared/package.json packages/shared/
COPY packages/skill-forge/package.json packages/skill-forge/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json tsconfig.json ./
COPY packages packages
RUN npm run build && node packages/desktop/scripts/build.mjs --minify --server-only \
 && find packages/client/dist packages/desktop/dist -name '*.map' -delete

FROM node:24-slim
WORKDIR /app
COPY --from=build /app/packages/desktop/dist/server ./server
COPY --from=build /app/packages/client/dist ./client
ENV NODE_ENV=production FATE_HOST=0.0.0.0 FATE_PORT=2567 FATE_DATA_DIR=/data FATE_STATIC_DIR=/app/client \
    FATE_STORE=sqlite FATE_DEV=0 TZ=Asia/Jerusalem
VOLUME /data
EXPOSE 2567
CMD ["node", "--disable-warning=ExperimentalWarning", "server/fate-server.mjs"]
