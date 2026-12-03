#!/usr/bin/env bash
# «المعلم المحلي» — an open model running on the GitHub Actions runner itself: no key, no account, no paid service.
# It teaches «مدرسة شاهين» (scripts/shaheen-school/run.mts) the questions Shaheen cannot answer by himself yet.
#   - llama.cpp's server (a pinned release, checked by its SHA-256) — OpenAI-compatible at http://127.0.0.1:8080/v1;
#   - an open-weights model in GGUF (default Qwen2.5-7B-Instruct, Apache-2.0: commercial use allowed), checked by
#     its SHA-256 when TEACHER_MODEL_SHA256 is set.
# Outputs (step outputs, never global env, so the regression tests never see a model server): base_url, model.
# School mode falls back to its configured keys or waits; isolated augmentation mode hard-fails before prompts.
set -uo pipefail

LLAMA_BUILD="${LLAMA_BUILD:?}"
LLAMA_SHA256="${LLAMA_SHA256:?}"
MODEL_URL="${TEACHER_MODEL_URL:?}"
MODEL_SHA256="${TEACHER_MODEL_SHA256:-}"
MODEL_NAME="${TEACHER_MODEL_NAME:-qwen2.5-7b-instruct}"
DIR="${RUNNER_TEMP:-/tmp}/teacher"
OUT="${GITHUB_OUTPUT:-/dev/null}"
mkdir -p "$DIR"

fail() {
  if [ -n "${TEACHER_DOCKER_NETWORK:-}" ]; then
    echo "::error title=المعلم المحلي::$1 — التشغيل المعزول اتوقف قبل إرسال أي سؤال."
    exit 1
  fi
  echo "::warning title=المعلم المحلي::$1 — المدرسة هتذاكر بالمفاتيح لو شغالة، أو تستنى المرة الجاية."
  exit 0
}

echo "::group::llama.cpp ${LLAMA_BUILD}"
curl -fsSL --retry 3 -o "$DIR/llama.tgz" \
  "https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA_BUILD}/llama-${LLAMA_BUILD}-bin-ubuntu-x64.tar.gz" || fail "تحميل llama.cpp فشل"
echo "${LLAMA_SHA256}  $DIR/llama.tgz" | sha256sum -c - || fail "بصمة llama.cpp مش مطابقة"
tar -xzf "$DIR/llama.tgz" -C "$DIR" || fail "فك llama.cpp فشل"
SERVER="$(find "$DIR" -type f -name llama-server | head -n 1)"
[ -n "$SERVER" ] || fail "llama-server مش موجود في الحزمة"
chmod +x "$SERVER"
export LD_LIBRARY_PATH="$(dirname "$SERVER")${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
"$SERVER" --version 2>&1 | head -n 3 || true
echo "::endgroup::"

echo "::group::Model ${MODEL_NAME}"
started=$(date +%s)
# TEACHER_MODEL_CACHE (optional): a folder kept between runs (actions/cache) — the hourly school reuses the model
# when its SHA-256 still matches instead of downloading it every hour.
MODEL_FILE="$DIR/model.gguf"
if [ -n "${TEACHER_MODEL_CACHE:-}" ]; then
  mkdir -p "$TEACHER_MODEL_CACHE"
  MODEL_FILE="$TEACHER_MODEL_CACHE/model.gguf"
fi
reuse=""
if [ -s "$MODEL_FILE" ] && [ -n "$MODEL_SHA256" ] && [ "$(sha256sum "$MODEL_FILE" | cut -d' ' -f1)" = "$MODEL_SHA256" ]; then
  reuse="yes"
  echo "Model reused from the cache ($(du -h "$MODEL_FILE" | cut -f1))"
fi
if [ -z "$reuse" ]; then
  rm -f "$MODEL_FILE"
  curl -fSL --retry 3 --retry-delay 5 -o "$MODEL_FILE" "$MODEL_URL" 2>&1 | tail -n 2 || fail "تحميل النموذج فشل"
  actual="$(sha256sum "$MODEL_FILE" | cut -d' ' -f1)"
  if [ -n "$MODEL_SHA256" ]; then
    [ "$actual" = "$MODEL_SHA256" ] || { rm -f "$MODEL_FILE"; fail "بصمة النموذج مش مطابقة (${actual})"; }
  else
    echo "::notice title=المعلم المحلي::بصمة النموذج ${actual} — ثبّتها في TEACHER_MODEL_SHA256"
  fi
  echo "Downloaded $(du -h "$MODEL_FILE" | cut -f1) in $(( $(date +%s) - started ))s"
fi
echo "::endgroup::"

THREADS="$(nproc)"
if [ -n "${TEACHER_DOCKER_NETWORK:-}" ]; then
  # Optional isolated mode for the manual OmniRoute augmentation job. The internal Docker network
  # has no internet route; the model file and verified llama.cpp binary are mounted read-only.
  case "$TEACHER_DOCKER_NETWORK" in *[!a-zA-Z0-9_.-]*|'') fail "اسم شبكة Docker مش صالح" ;; esac
  SERVER_DIR="$(dirname "$SERVER")"
  docker run -d --name shaheen-llama --network "$TEACHER_DOCKER_NETWORK" \
    --publish 127.0.0.1:8080:8080 --memory=8g --cap-drop=ALL --security-opt=no-new-privileges \
    --read-only --tmpfs /tmp:rw,nosuid,nodev,noexec,size=128m \
    --mount "type=bind,source=$MODEL_FILE,target=/models/model.gguf,readonly" \
    --mount "type=bind,source=$SERVER_DIR,target=/llama,readonly" \
    --workdir /llama --env LD_LIBRARY_PATH=/llama --env HOME=/tmp \
    --entrypoint /llama/llama-server "${TEACHER_CONTAINER_IMAGE:-ubuntu:24.04}" \
    -m /models/model.gguf --host 0.0.0.0 --port 8080 -c "${TEACHER_CONTEXT:-2048}" -t "$THREADS" -np 1 \
    > "$DIR/docker-id" || fail "تعذر تشغيل المعلم المحلي في شبكة Docker المعزولة"
  for _ in $(seq 1 120); do
    if curl -fs http://127.0.0.1:8080/health >/dev/null 2>&1; then
      echo "::notice title=المعلم المحلي::جاهز داخل شبكة Docker المعزولة — ${MODEL_NAME}"
      { echo "base_url=http://shaheen-llama:8080/v1"; echo "model=${MODEL_NAME}"; } >> "$OUT"
      exit 0
    fi
    if [ "$(docker inspect -f '{{.State.Running}}' shaheen-llama 2>/dev/null || echo false)" != true ]; then
      docker logs --tail 20 shaheen-llama 2>/dev/null || true
      fail "المعلم المحلي وقف وهو بيبدأ"
    fi
    sleep 3
  done
  docker logs --tail 20 shaheen-llama 2>/dev/null || true
  fail "المعلم المحلي ما بقاش جاهز خلال 6 دقايق"
fi

nohup "$SERVER" -m "$MODEL_FILE" --host 127.0.0.1 --port 8080 -c "${TEACHER_CONTEXT:-6144}" -t "$THREADS" -np 1 \
  > "$DIR/server.log" 2>&1 &
echo $! > "$DIR/server.pid"
for _ in $(seq 1 120); do
  if curl -fs http://127.0.0.1:8080/health >/dev/null 2>&1; then
    echo "::notice title=المعلم المحلي::جاهز — ${MODEL_NAME} على ${THREADS} أنوية، من غير مفتاح ولا حساب"
    { echo "base_url=http://127.0.0.1:8080/v1"; echo "model=${MODEL_NAME}"; } >> "$OUT"
    exit 0
  fi
  if ! kill -0 "$(cat "$DIR/server.pid")" 2>/dev/null; then tail -n 20 "$DIR/server.log"; fail "السيرفر وقف وهو بيبدأ"; fi
  sleep 3
done
tail -n 20 "$DIR/server.log"
fail "السيرفر ما بقاش جاهز خلال 6 دقايق"
