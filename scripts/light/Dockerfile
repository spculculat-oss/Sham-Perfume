# syntax=docker/dockerfile:1
# «الروبوتات الخفيفة» — Northflank Sandbox (0.5 vCPU / 1 GB): the site is never cloned and nothing is installed.
#
# Northflank builds this file from the repository; the build context is tiny because `.dockerignore` sends it only
# `scripts/light/`. That is the whole reason this image starts in seconds on a small box: no bun, no node_modules,
# no site copy — the jobs are plain HTTPS requests.
#
# Port: expose here with EXPOSE (Northflank detects it) and set the same port when you add the public port.
# Override PORT when Northflank asks for a different one.
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PORT=8080 \
    LIGHT_SITE_URL=https://sham-perfume-49bf.vercel.app \
    LIGHT_EVERY_MIN=1
WORKDIR /app
COPY scripts/light/ ./scripts/light/
# Node 22 runs a TypeScript entry file directly; this server imports nothing but Node's own modules.
USER node
EXPOSE 8080
CMD ["node", "scripts/light/server.mts"]
