# Isolated service: the Vercel API must not run a long-lived MCP process or CPU-heavy FFmpeg jobs.
FROM node:22-trixie-slim

ENV NODE_ENV=production \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    FFMPEG_SKILL_ROOT=/app/node_modules/ffmpeg-skill

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates ffmpeg python3 \
 && rm -rf /var/lib/apt/lists/* \
 && python3 --version \
 && ffprobe -version \
 && python3 -c "import re,subprocess; s=subprocess.check_output(['ffmpeg','-version'],text=True); m=re.search(r'ffmpeg version n?(\d+)\.(\d+)',s); assert m and tuple(map(int,m.groups())) >= (6,1), 'FFmpeg 6.1+ is required by ffmpeg-skill'"

WORKDIR /app
COPY media-worker/package.json media-worker/package-lock.json ./
RUN npm ci --ignore-scripts --omit=dev --no-audit --no-fund \
 && npm cache clean --force
COPY media-worker/server.mjs media-worker/tickets.mjs ./

USER node
EXPOSE 10000
CMD ["node", "server.mjs"]
