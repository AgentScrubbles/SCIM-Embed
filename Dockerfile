FROM node:22-slim AS scim-builder

WORKDIR /scim
COPY scim/package.json scim/package-lock.json* ./
RUN npm install
COPY scim/ ./
# Build SCIM (webpack produces build/SCIM.js, build/Worker/SaveParser/*.js, build/detailedModels.json)
RUN npm run build

FROM node:22-slim AS asset-downloader

RUN apt-get update && apt-get install -y --no-install-recommends curl grep sed coreutils findutils && rm -rf /var/lib/apt/lists/*
WORKDIR /assets
COPY download-assets.sh /download-assets.sh
RUN bash /download-assets.sh /assets

FROM node:22-slim AS app-builder

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:22-slim

# Install Playwright dependencies for Chromium
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npx playwright install --with-deps chromium

WORKDIR /app

# Copy built SCIM
COPY --from=scim-builder /scim/build/ /app/scim/build/

# Copy downloaded assets
COPY --from=asset-downloader /assets/ /app/assets/

# Copy app
COPY --from=app-builder /app/dist/ /app/dist/
COPY --from=app-builder /app/node_modules/ /app/node_modules/
COPY public/ /app/public/
COPY package.json /app/

ENV PORT=8090
ENV SCIM_BUILD_DIR=/app/scim/build
ENV PUBLIC_DIR=/app/public
ENV ASSETS_DIR=/app/assets
ENV SAVEGAME_LOCATION=/savegames
ENV SNAPSHOT_DIR=/snapshots
ENV ENABLE_SNAPSHOTS=true
ENV CHECK_INTERVAL_MS=120000

EXPOSE 8090

CMD ["node", "dist/index.js"]
