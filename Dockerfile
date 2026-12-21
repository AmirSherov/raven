# syntax=docker/dockerfile:1
# One image = frontend + API + database (SQLite on a volume). Build: docker compose up -d --build

# ---- 1. build the React frontend ----
FROM node:22-alpine AS web
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.mjs ./
COPY public ./public
COPY src ./src
RUN npm run build

# ---- 2. runtime: FastAPI serves the API and the built frontend ----
FROM python:3.12-slim AS app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_NO_CACHE_DIR=1 DATA_DIR=/data
WORKDIR /srv
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/app ./app
COPY backend/seed ./seed
COPY --from=web /web/dist ./static
RUN useradd --system --uid 10001 --home /srv raven && mkdir -p /data && chown raven /data
USER raven
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).status == 200 else 1)"
# Single worker: SQLite is fastest with one writer process, and request handlers run in a thread pool.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers ${WEB_CONCURRENCY:-1} --proxy-headers --forwarded-allow-ips='*' --no-server-header"]
