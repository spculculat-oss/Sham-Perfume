#!/usr/bin/env bash
# «سيرفر الروبوتات» — the start of the server (Render render.yaml / Dockerfile, a Hugging Face Space, or Ubuntu
# under systemd via scripts/robots/ubuntu/setup.sh).
# Takes a copy of the site from GitHub (public: no key needed to read it), installs its libraries, then keeps the
# robots' server running (scripts/robots/server.mts). Exit 75 = the server updated its own code: start again.
# While the libraries install, a tiny page answers /health so the host knows the server is coming up.
set -u
REPO="${ROBOTS_REPO:-spculculat-oss/Sham-Perfume}"
WORK="${ROBOTS_WORK_DIR:-/work}"
PORT="${PORT:-10000}"

# Keep the placeholder's stdout/stderr off the parent's pipes and record its PID directly:
# using `pid=$(placeholder)` would block until the background node exits, hanging boot forever.
placeholder() {
  node -e "require('http').createServer((q,s)=>{s.writeHead(q.url==='/status'?503:200,{'Content-Type':'text/plain; charset=utf-8','Access-Control-Allow-Origin':'*'});s.end('سيرفر الروبوتات بيتجهز…')}).listen(${PORT},process.env.ROBOTS_BIND||'0.0.0.0')" >/dev/null 2>&1 &
  PLACEHOLDER_PID=$!
}

echo "[boot] preparing $WORK from github.com/${REPO}"
until [ -d "$WORK/.git" ]; do
  timeout 180 git clone -q --depth=50 --single-branch --branch main "https://github.com/${REPO}.git" "$WORK" && break
  echo "[boot] clone failed or timed out, retrying in 30s"; rm -rf "$WORK"; sleep 30
done
cd "$WORK" || exit 1
git config user.name "Sham robots server"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

while true; do
  placeholder
  pid=$PLACEHOLDER_PID
  # Never leave an orphan 503 placeholder if systemd stops boot.sh mid-install.
  trap 'kill "$pid" 2>/dev/null || true' EXIT
  # Skip bun install when the already-installed node_modules match the current lockfile:
  # avoids hanging on the package registry after a reboot or a self-update (exit 75).
  lock_sig="$(sha256sum package.json bun.lock 2>/dev/null | sha256sum | cut -d' ' -f1)"
  if [ -x node_modules/.bin/tsx ] && [ -n "$lock_sig" ] && [ "$lock_sig" = "$(cat .boot-install.sha 2>/dev/null || true)" ]; then
    echo '[boot] dependencies already installed for this lockfile — skipping bun install'
  else
    echo '[boot] installing dependencies (bun install --frozen-lockfile)…'
    installed=0
    for attempt in 1 2 3; do
      timeout 600 bun install --frozen-lockfile && { installed=1; break; }
      echo "[boot] install failed (attempt $attempt)"; sleep 20
    done
    [ "$installed" -eq 1 ] && printf '%s\n' "$lock_sig" > .boot-install.sha
  fi
  kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null
  trap - EXIT
  echo '[boot] starting scripts/robots/server.mts…'
  node --import tsx scripts/robots/server.mts
  code=$?
  echo "[boot] server stopped (exit $code)"
  [ "$code" -eq 75 ] && continue
  [ "$code" -eq 0 ] && exit 0
  sleep 15
done
