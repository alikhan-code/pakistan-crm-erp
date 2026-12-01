# Pakistan CRM & ERP — Web deployment (Docker)
# Node 24: the server uses node:sqlite (built-in, zero native deps),
# so no build tools are needed. bcryptjs / pdfkit / exceljs are pure JS.
FROM node:24-bookworm-slim

WORKDIR /app

# Install production dependencies only (npm ci = clean, lockfile-exact install)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# App code only — the server serves public/ itself (see server/index.js)
COPY server/ ./server/
COPY public/ ./public/

# Data directory (SQLite: master.db + one file per company in tenants/)
RUN mkdir -p /app/data && chown -R node:node /app

# Run as non-root
USER node

ENV NODE_ENV=production \
    PORT=8080 \
    PAKCRM_DATA_DIR=/app/data

EXPOSE 8080

CMD ["node", "server/index.js"]
