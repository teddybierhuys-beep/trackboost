# ─────────────────────────────────────────────────────────────────────────────
# TrackBoost DEMO image: app + its own PostgreSQL in ONE container.
# Made for a free Render web service. Data is temporary: it is reset to fresh
# demo data every time the container restarts (e.g. after the free instance
# sleeps). NOT for production — production uses a managed database (see docs).
# ─────────────────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The build only needs a syntactically valid URL; no database is contacted.
ENV NEXT_TELEMETRY_DISABLED=1 DATABASE_URL=postgres://build:build@127.0.0.1:5432/build
RUN npm run build && npm prune --omit=dev && npm install --no-save tsx dotenv

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends postgresql postgresql-contrib && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL=postgres://trackboost:trackboost@127.0.0.1:5432/trackboost \
    DEMO_MODE=true PAYMENT_PROVIDER=test EMAIL_PROVIDER=outbox
RUN chmod +x deploy/render-demo/start.sh
EXPOSE 10000
CMD ["deploy/render-demo/start.sh"]
