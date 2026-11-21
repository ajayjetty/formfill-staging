# FormFill in a container: the command, the web screen, and LibreOffice for PDF output.
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends libreoffice-writer fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
COPY web ./web
RUN npm run build && npm prune --omit=dev
# Forms, maps, accounts, the log and filled files live here. Mount a volume on it.
ENV FORMFILL_DATA_DIR=/data FORMFILL_HOST=0.0.0.0 FORMFILL_PORT=4173 HOME=/tmp
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 4173
ENTRYPOINT ["node", "dist/cli.js"]
# With no account the server refuses to listen beyond the container: add one first (see docs/DEPLOY.md).
CMD ["web"]
