#!/usr/bin/env bash
# «سيرفر روبوتات شام على أوبونتو» — يثبّت كل الروبوتات (33 روبوت) على جهاز أوبونتو المحلي كخدمة systemd،
# من غير Docker، ويخلي أوبونتو هو المكان الأساسي (Render و Hugging Face يفضلوا بديل).
#
# طريقة التشغيل (بعد ما تفتح Terminal على أوبونتو):
#   curl -fsSL https://raw.githubusercontent.com/spculculat-oss/Sham-Perfume/main/scripts/robots/ubuntu/setup.sh | sudo bash
# أو لو عندك نسخة من المشروع على الجهاز:
#   sudo bash scripts/robots/ubuntu/setup.sh
#
# المفاتيح ماتتكتبش هنا أبداً؛ صاحب الموقع بيحطها بنفسه في /etc/sham-robots/env عبر «sudo sham-robots keys».
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo 'لازم تشغّل التثبيت بـ sudo (مثلاً: sudo bash setup.sh)'; exit 1; }

REPO="${ROBOTS_REPO:-spculculat-oss/Sham-Perfume}"
BRANCH="${ROBOTS_BRANCH:-main}"
PREFIX="${SHAM_PREFIX:-/opt/sham-robots}"
BASE="${SHAM_BASE:-/var/lib/sham-robots}"
ENV_DIR=/etc/sham-robots
ENV_FILE="${ENV_DIR}/env"
UNIT='sham-robots.service'
USER_NAME='sham-robots'
PORT="${PORT:-10000}"
BIND="${ROBOTS_BIND:-127.0.0.1}"
HEAVY="${ROBOTS_HEAVY:-1}"
NODE_VERSION="${SHAM_NODE_VERSION:-v22.22.3}"
INSTALL_CHROME="${SHAM_INSTALL_CHROME:-0}"

say() { printf '\n== %s ==\n' "$1"; }

. /etc/os-release 2>/dev/null || true
case "${ID:-}" in
  ubuntu|debian) ;;
  *) echo 'التثبيت ده معمول لأوبونتو (أو Debian).'; exit 1 ;;
esac
case "$(uname -m)" in
  x86_64) NODE_ARCH='x64' ;;
  aarch64) NODE_ARCH='arm64' ;;
  *) echo 'المعالج غير مدعوم (محتاج x64 أو arm64).'; exit 1 ;;
esac

# ملفات التثبيت: لو بنشغّل من نسخة المشروع استخدم النسخة المحلية، وإلا اجلبها من main (المستودع عام).
LOCAL_DIR=''
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ] && [ -f "$(dirname "${BASH_SOURCE[0]}")/../boot.sh" ]; then
  LOCAL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi
# GitHub raw CDN can briefly return 404 (or be blocked on a network); the public API serves the same file
# without needing gh auth (the repo is public).
fetch_remote() {
  local path="$1"
  if curl -fsSL --retry 5 --retry-all-errors --retry-delay 2 \
      -H "Accept: application/vnd.github.raw+json" \
      "https://api.github.com/repos/${REPO}/contents/${path}?ref=${BRANCH}"; then
    return 0
  fi
  curl -fsSL --retry 5 --retry-all-errors --retry-delay 2 "https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path}"
}
fetch() {
  local rel="$1" dst="$2"
  if [ -n "$LOCAL_DIR" ] && [ -f "${LOCAL_DIR}/${rel}" ]; then
    cp "${LOCAL_DIR}/${rel}" "$dst"
  else
    fetch_remote "scripts/robots/ubuntu/${rel}" > "$dst"
  fi
}
fetch_boot() {
  if [ -n "$LOCAL_DIR" ] && [ -f "${LOCAL_DIR}/../boot.sh" ]; then
    cp "${LOCAL_DIR}/../boot.sh" "$1"
  else
    fetch_remote "scripts/robots/boot.sh" > "$1"
  fi
}
package_json() {
  if [ -n "$LOCAL_DIR" ] && [ -f "${LOCAL_DIR}/../../../package.json" ]; then
    cat "${LOCAL_DIR}/../../../package.json"
  else
    fetch_remote "package.json"
  fi
}

say '١) تجهيز الأدوات الأساسية (git، Python، gh، curl)'
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
install -d -m 0755 /usr/share/keyrings
curl -fsSL --retry 3 https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /usr/share/keyrings/githubcli-archive-keyring.gpg
chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
  > /etc/apt/sources.list.d/github-cli.list
apt-get update -qq
# نفس حزمة الأدوات الموجودة في Dockerfile / space-setup.sh عشان كل روبوت يشتغل بنفس الظروف.
apt-get install -y --no-install-recommends git ca-certificates python3 python3-requests python3-pip gh curl unzip
rm -rf /var/lib/apt/lists/*

say '٢) تثبيت Node 22 و Bun المثبّت في المشروع'
if ! node -v 2>/dev/null | grep -q '^v22\.'; then
  TARBALL="node-${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz"
  curl -fsSL --retry 5 "https://nodejs.org/dist/${NODE_VERSION}/${TARBALL}" -o "/tmp/${TARBALL}"
  tar -xJf "/tmp/${TARBALL}" -C /usr/local --strip-components=1
  rm -f "/tmp/${TARBALL}"
fi
BUN_VERSION="$(package_json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).packageManager.split("@")[1]))')"
if ! bun --version 2>/dev/null | grep -q "^${BUN_VERSION}\$"; then
  npm install -g "bun@${BUN_VERSION}"
  npm cache clean --force
fi
echo "Node: $(node -v) · Bun: $(bun --version) · gh: $(gh --version | head -1)"

CHROME_BIN="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
if [ -z "$CHROME_BIN" ] && [ "$INSTALL_CHROME" = '1' ]; then
  if [ "$(uname -m)" = 'x86_64' ]; then
    say 'تثبيت Google Chrome لفحوصات المتصفح'
    curl -fsSL --retry 3 https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/google-chrome.deb
    apt-get update -qq && apt-get install -y /tmp/google-chrome.deb
    rm -f /tmp/google-chrome.deb /var/lib/apt/lists/*
    CHROME_BIN="$(command -v google-chrome || true)"
  else
    echo 'Chrome الرسمي مش متاح على arm64 — ثبّت Chromium يدوي لو محتاج فحوصات المتصفح.'
  fi
fi

say '٣) إنشاء مستخدم الخدمة ومجلدات العمل والذاكرة'
if ! id -u "$USER_NAME" >/dev/null 2>&1; then
  useradd --system --home-dir "$BASE" --create-home --shell /bin/bash "$USER_NAME"
fi
mkdir -p "$PREFIX" "$BASE/work" "$BASE/state" "$BASE/cache/teacher" "$ENV_DIR"
chown -R "${USER_NAME}:${USER_NAME}" "$BASE"

say '٤) تثبيت ملفات التشغيل والخدمة'
fetch_boot "${PREFIX}/boot.sh"
chmod 755 "${PREFIX}/boot.sh"

cat > "${PREFIX}/start.sh" <<EOF
#!/usr/bin/env bash
# يقرأ مفاتيح صاحب الموقع من الملف الخاص به ثم يشغّل boot.sh (اللي بيحدّث نسخة الموقع من GitHub ويشغّل السيرفر).
set -a
. '${ENV_FILE}'
set +a
exec bash '${PREFIX}/boot.sh'
EOF
chmod 755 "${PREFIX}/start.sh"

fetch 'sham-robotsctl.sh' "${PREFIX}/sham-robotsctl.raw"
sed -e "s|__REPO__|${REPO}|g" -e "s|__BRANCH__|${BRANCH}|g" "${PREFIX}/sham-robotsctl.raw" > "${PREFIX}/sham-robotsctl.sh"
rm -f "${PREFIX}/sham-robotsctl.raw"
chmod 755 "${PREFIX}/sham-robotsctl.sh"
ln -sf "${PREFIX}/sham-robotsctl.sh" /usr/local/bin/sham-robots

fetch 'sham-robots.service' "/etc/systemd/system/${UNIT}"
fetch 'env.example' "${PREFIX}/env.example"

if [ ! -f "$ENV_FILE" ]; then
  cp "${PREFIX}/env.example" "$ENV_FILE"
  say 'اتعمل ملف المفاتيح /etc/sham-robots/env (فاضي — حط مفاتيحك بنفسك)'
else
  echo 'ملف المفاتيح موجود بالفعل — ماتلمسش القيم اللي فيه.'
fi
# اضبط إعدادات الجهاز من متغيرات التثبيت، من غير ما نقرأ أو نغيّر أي مفتاح.
sed -i \
  -e "s|^PORT='.*'|PORT='${PORT}'|" \
  -e "s|^ROBOTS_BIND='.*'|ROBOTS_BIND='${BIND}'|" \
  -e "s|^ROBOTS_HEAVY='.*'|ROBOTS_HEAVY='${HEAVY}'|" \
  -e "s|^ROBOTS_WORK_DIR='.*'|ROBOTS_WORK_DIR='${BASE}/work'|" \
  -e "s|^ROBOTS_STATE_DIR='.*'|ROBOTS_STATE_DIR='${BASE}/state'|" \
  -e "s|^TEACHER_MODEL_CACHE='.*'|TEACHER_MODEL_CACHE='${BASE}/cache/teacher'|" \
  -e "s|^CHROME_PATH='.*'|CHROME_PATH='${CHROME_BIN}'|" \
  -e "s|^HOME='.*'|HOME='${BASE}'|" \
  "$ENV_FILE"
chown "root:${USER_NAME}" "$ENV_FILE"
chmod 0640 "$ENV_FILE"

say '٥) تشغيل الخدمة'
systemctl daemon-reload
systemctl enable --now "$UNIT"

if [ "$HEAVY" = '1' ]; then HEAVY_LINE='الخطوات التقيلة شغّالة (ROBOTS_HEAVY=1)'; else HEAVY_LINE='الخطوات التقيلة متسابة (ROBOTS_HEAVY=0)'; fi
if [ -n "$CHROME_BIN" ]; then CHROME_LINE="اتلاقي المتصفح: ${CHROME_BIN}"; else CHROME_LINE='لو عايز فحوصات المتصفح ثبّت Chrome أو أعد التثبيت بـ SHAM_INSTALL_CHROME=1'; fi

cat <<EOF

✅ اتثبّت «سيرفر روبوتات شام» على أوبونتو (كل الـ 33 روبوت على مواعيدهم).

الخطوة الجاية (لازم تعملها بنفسك):
  1) sudo sham-robots keys
     حط ROBOTS_GITHUB_TOKEN (ومفاتيح Gemini / SHAM_ADMIN_TOKEN لو عندك) من Render أو Hugging Face أو GitHub Secrets.
     المفاتيح بتتسجل في /etc/sham-robots/env بس، وماتتبعتش لحد.
  2) sudo sham-robots restart
  3) افتح http://${BIND}:${PORT}  أو  sham-robots status  أو  sham-robots logs

أوامر مفيدة: sham-robots status | logs | keys | restart | update | off
ملاحظات:
  - نتايج الروبوتات بتتنزل على الموقع في لقطة واحدة كل يوم الساعة 2:30 UTC.
  - ${HEAVY_LINE}؛ ${CHROME_LINE}.
  - الرام الموصى بها 8 جيجا (4 جيجا لو ROBOTS_HEAVY=0)، والمساحة حوالي 20 جيجا لنموذج «المعلم المحلي».
  - سيب الجهاز شغّال ومتصل بالإنترنت؛ إيقافه من «مكتب صاحب الموقع» (freeze / pause) شغال زي ما هو.
EOF
