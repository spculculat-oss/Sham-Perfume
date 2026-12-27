#!/usr/bin/env bash
# أوامر بسيطة لإدارة «سيرفر روبوتات شام» على أوبونتو (يزبّطها setup.sh على /usr/local/bin/sham-robots).
set -euo pipefail

REPO='__REPO__'
BRANCH='__BRANCH__'
PREFIX='/opt/sham-robots'
ENV_FILE='/etc/sham-robots/env'
UNIT='sham-robots.service'
# setup.sh chowns /etc/sham-robots/env to root:sham-robots; keep that group when rewriting it.
SERVICE_GROUP="$(stat -c '%G' "$ENV_FILE" 2>/dev/null || true)"
SERVICE_GROUP="${SERVICE_GROUP:-sham-robots}"
PORT="$(sed -n "s/^PORT='\?\([0-9]*\)'\?.*/\1/p" "$ENV_FILE" 2>/dev/null | head -1)"
PORT="${PORT:-10000}"
BIND="$(sed -n "s/^ROBOTS_BIND='\?\([^']*\)'\?.*/\1/p" "$ENV_FILE" 2>/dev/null | head -1)"
BIND="${BIND:-127.0.0.1}"
URL="http://${BIND}:${PORT}"
# Every robot on this server, in the order the server runs them (scripts/robots/runner.ts → SERVER_WORKFLOWS).
# Kept here so «rotate» works with the server code already installed, without editing any file by hand.
ROBOT_LIST='aistudio-bridge.yml platform-census.yml platform-state.yml product-pages-check.yml shaheen-council.yml shaheen-discover.yml shaheen-doctor.yml shaheen-finance.yml shaheen-finance-shield.yml shaheen-catalog-review.yml shaheen-import.yml shaheen-trade.yml shaheen-weave.yml shaheen-carriers.yml shaheen-synapse.yml shaheen-mind.yml shaheen-inventory.yml shaheen-lab.yml shaheen-localization.yml shaheen-scent.yml shaheen-senses.yml shaheen-brain.yml shaheen-languages.yml shaheen-maneuver.yml shaheen-manus.yml shaheen-news.yml shaheen-patrol.yml shaheen-precheck.yml shaheen-school-clock.yml shaheen-service.yml shaheen-seo.yml shaheen-sales.yml'

need_root() { [ "$(id -u)" -eq 0 ] || { echo 'شغّل الأمر ده بـ sudo (مثلاً: sudo sham-robots keys)'; exit 1; }; }

fetch() {
  local rel="$1" dst="$2"
  local url="https://raw.githubusercontent.com/${REPO}/${BRANCH}/scripts/robots/${rel}"
  # api.github.com works without gh auth for this public repo; raw CDN sometimes 404s right after a merge.
  if ! curl -fsSL --retry 5 --retry-all-errors --retry-delay 2 \
      -H "Accept: application/vnd.github.raw+json" \
      "https://api.github.com/repos/${REPO}/contents/scripts/robots/${rel}?ref=${BRANCH}" -o "$dst" 2>/dev/null; then
    if ! curl -fsSL --retry 5 --retry-all-errors --retry-delay 2 "$url" -o "$dst"; then
      echo "ما قدرناش نجيب ${url} — جرّب تاني بعد دقيقة وتأكد إن الإنترنت شغّال." >&2
      return 1
    fi
  fi
}

help() {
  cat <<EOF
إدارة روبوتات شام على أوبونتو:

  sudo sham-robots status     حالة الخدمة وصفحة الروبوتات
  sudo sham-robots logs       سجل الشغل الحي (Ctrl+C للخروج)
  sudo sham-robots activate   فعّل الخدمة وتأكد إن مفيش إيقاف أو فرامل طوارئ
  sudo sham-robots rotate     شغّل كل الروبوتات بالتناوب (واحد ورا التاني)
  sudo sham-robots run <wf>   شغّل روبوت واحد بس (مثلاً: shaheen-discover.yml لمدرسة شاهين)
  sudo sham-robots token      حط مفتاح GitHub بس (أسهل حاجة — من غير محرر)
  sudo sham-robots keys       تعديل المفاتيح والإعدادات (/etc/sham-robots/env) وإعادة التشغيل
  sudo sham-robots restart    إعادة تشغيل السيرفر
  sudo sham-robots start      تشغيل السيرفر
  sudo sham-robots stop       إيقاف السيرفر (النتايج بتتسجل قبل ما يقف)
  sudo sham-robots update     تحديث ملفات التشغيل من GitHub وإعادة التشغيل
  sudo sham-robots on         تفعيل التشغيل التلقائي مع كل إقلاع للجهاز
  sudo sham-robots off        إيقاف وتعطيل الخدمة (عشان ترجع لـ Render / Hugging Face)
  sham-robots health          فحص سريع إن السيرفر بيرد

صفحة الروبوتات على جهازك: ${URL}
النتايج بتنزل على الموقع في لقطة واحدة يومياً (الساعة 2:30 UTC).
EOF
}

case "${1:-help}" in
  status)
    systemctl status "$UNIT" --no-pager -l || true
    echo
    echo "صفحة الروبوتات: ${URL}"
    if [ "$(id -u)" -eq 0 ]; then
      if grep -qE "^ROBOTS_GITHUB_TOKEN='[^']{20,}'" "$ENV_FILE" 2>/dev/null; then
        echo 'مفتاح GitHub: متحطّ — النتايج بتنزل على الموقع في لقطة واحدة كل يوم'
      else
        echo 'مفتاح GitHub: لسه متحطّش — النتايج تتجمع على الجهاز بس. شغّل: sudo sham-robots token'
      fi
      if grep -qE "^SHAM_ADMIN_TOKEN='[^']{10,}'" "$ENV_FILE" 2>/dev/null; then
        echo 'رمز الإدارة (بوابة الإنترنت): متحطّ — الروبوتات متصلة ببوابة الموقع الحيّة'
      else
        echo 'رمز الإدارة (بوابة الإنترنت): لسه متحطّش — مدرسة شاهين هتشتغل بقواعد البوابة جوه الروبوت'
      fi
    else
      echo 'للتحقق من مفتاح GitHub واللقطة اليومية شغّل: sudo sham-robots status'
    fi
    json="$(curl -fsS "${URL}/status" 2>/dev/null || true)"
    if [ -n "$json" ]; then
      printf '%s' "$json" | node -e '
        let s=""; process.stdin.on("data",d=>s+=d).on("end",()=>{
          try {
            const j=JSON.parse(s), p=j.snapshot||{};
            const at=p.lastAt ? "آخر لقطة "+p.lastAt.slice(0,16).replace("T"," ")+" UTC" : "لسه ماتنزلتش";
            console.log("اللقطة اليومية: "+at+" · ملفات مستنية "+(p.pending||0)+(p.error ? " · "+p.error : ""));
          } catch { /* the status page is still starting up */ }
        })'
    fi
    ;;
  activate)
    need_root
    systemctl enable --now "$UNIT"
    if grep -qE "^ROBOTS_GITHUB_TOKEN='[^']{20,}'" "$ENV_FILE" 2>/dev/null; then
      echo '✅ مفتاح GitHub متحطّ — النتايج هتتنزل على الموقع في اللقطة اليومية.'
    else
      echo '⚠️ مفتاح GitHub لسه متحطّش — شغّل: sudo sham-robots token'
    fi
    # Owner switches and the State's pauses stay under the owner's control: read them from main, never edit them here.
    controls_json="$(curl -fsSL --max-time 15 -H "Accept: application/vnd.github.raw+json" "https://api.github.com/repos/${REPO}/contents/src/data/owner/controls.json?ref=${BRANCH}" 2>/dev/null || true)"
    orders_json="$(curl -fsSL --max-time 15 -H "Accept: application/vnd.github.raw+json" "https://api.github.com/repos/${REPO}/contents/src/data/owner/state-orders.json?ref=${BRANCH}" 2>/dev/null || true)"
    if [ -n "$controls_json" ] && [ -n "$orders_json" ]; then
      CONTROLS="$controls_json" ORDERS="$orders_json" node -e '
        const c=JSON.parse(process.env.CONTROLS||"{}"), o=JSON.parse(process.env.ORDERS||"{}");
        const paused=[...new Set([...(Array.isArray(c.paused)?c.paused:[]),...(Array.isArray(o.paused)?o.paused:[])])];
        if (c.frozen) console.log("⚠️ فرامل الطوارئ شغّالة من مكتب صاحب الموقع — لازم ترفعها الأول من الموقع.");
        else if (paused.length) console.log("⚠️ روبوتات موقوفة بأمر: "+paused.join("، ")+" — راجع مكتب صاحب الموقع أو أوامر دولة المنصة.");
        else console.log("✅ مفيش إيقاف ولا فرامل طوارئ: كل الروبوتات مفعّلة على مواعيدها.");
      '
    else
      echo '⚠️ ما قدرناش نقرأ مفاتيح الموقع من GitHub دلوقتي — اتأكد من مكتب صاحب الموقع إن مفيش فرامل طوارئ.'
    fi
    ;;
  rotate)
    need_root
    # The server reads ROBOTS_RUN_NOW once at start, in order, one robot at a time, with owner/State gates before each run.
    if grep -q '^ROBOTS_RUN_NOW=' "$ENV_FILE" 2>/dev/null; then
      sed -i "s|^ROBOTS_RUN_NOW=.*|ROBOTS_RUN_NOW='${ROBOT_LIST}'|" "$ENV_FILE"
    else
      printf "ROBOTS_RUN_NOW='%s'\n" "$ROBOT_LIST" >> "$ENV_FILE"
    fi
    chown "root:${SERVICE_GROUP}" "$ENV_FILE"
    chmod 0640 "$ENV_FILE"
    # If the server is already up, restart so it reads the new one-shot list; if it is still booting,
    # leave it alone — the booting server will read the list as soon as it starts.
    ready=0
    for _ in $(seq 1 60); do
      if curl -fsS --max-time 3 "${URL}/status" 2>/dev/null | grep -q '"ok":true'; then ready=1; break; fi
      sleep 2
    done
    if [ "$ready" -eq 1 ]; then
      systemctl restart "$UNIT"
      ready=0
      for _ in $(seq 1 60); do
        if curl -fsS --max-time 3 "${URL}/status" 2>/dev/null | grep -q '"ok":true'; then ready=1; break; fi
        sleep 2
      done
    fi
    if [ "$ready" -eq 1 ]; then
      # One-shot only: remove it so a later restart does not repeat the whole rotation.
      sed -i '/^ROBOTS_RUN_NOW=/d' "$ENV_FILE" 2>/dev/null || true
      chown "root:${SERVICE_GROUP}" "$ENV_FILE" 2>/dev/null || true
      chmod 0640 "$ENV_FILE" 2>/dev/null || true
      echo '✅ اتصفّت كل الروبوتات في الطابور: هتشتغل واحد ورا التاني بالتناوب، وكل واحد بيعدّي على مفاتيحك وأوامر دولة المنصة قبل ما يبدأ.'
      echo 'شوف التقدم بـ: sham-robots logs   أو افتح صفحة الروبوتات على جهازك.'
    else
      # Keep the pending list so the booting server picks it up automatically on its first start.
      echo '⚠️ السيرفر لسه بيتجهز — قائمة الروبوتات اتسجّلت وهتشتغل تلقائياً أول ما يبقى جاهز.'
    fi
    ;;
  run)
    need_root
    target="${2:-}"
    case " ${ROBOT_LIST} " in
      *" ${target} "*) ;;
      *) echo "اسم روبوت مش معروف: ${target}. مثال: sudo sham-robots run shaheen-discover.yml" >&2; exit 1 ;;
    esac
    if grep -q '^ROBOTS_RUN_NOW=' "$ENV_FILE" 2>/dev/null; then
      sed -i "s|^ROBOTS_RUN_NOW=.*|ROBOTS_RUN_NOW='${target}'|" "$ENV_FILE"
    else
      printf "ROBOTS_RUN_NOW='%s'\n" "$target" >> "$ENV_FILE"
    fi
    chown "root:${SERVICE_GROUP}" "$ENV_FILE"
    chmod 0640 "$ENV_FILE"
    ready=0
    for _ in $(seq 1 60); do
      if curl -fsS --max-time 3 "${URL}/status" 2>/dev/null | grep -q '"ok":true'; then ready=1; break; fi
      sleep 2
    done
    if [ "$ready" -eq 1 ]; then
      systemctl restart "$UNIT"
      ready=0
      for _ in $(seq 1 60); do
        if curl -fsS --max-time 3 "${URL}/status" 2>/dev/null | grep -q '"ok":true'; then ready=1; break; fi
        sleep 2
      done
    fi
    if [ "$ready" -eq 1 ]; then
      sed -i '/^ROBOTS_RUN_NOW=/d' "$ENV_FILE" 2>/dev/null || true
      chown "root:${SERVICE_GROUP}" "$ENV_FILE" 2>/dev/null || true
      chmod 0640 "$ENV_FILE" 2>/dev/null || true
      echo "✅ اتصفّ الروبوت ${target}: هيشتغل دلوقتي ويعدّي على مفاتيحك وأوامر دولة المنصة."
      echo 'شوف التقدم بـ: sham-robots logs   أو افتح صفحة الروبوتات على جهازك.'
    else
      echo "⚠️ السيرفر لسه بيتجهز — الروبوت ${target} اتسجّل وهيشتغل تلقائياً أول ما يبقى جاهز."
    fi
    ;;
  health) curl -fsS "${URL}/health"; echo ;;
  logs) exec journalctl -u "$UNIT" -f -n 80 --no-pager ;;
  start|stop|restart) need_root; systemctl "$1" "$UNIT" ;;
  on) need_root; systemctl enable --now "$UNIT" ;;
  off) need_root; systemctl disable --now "$UNIT" ;;
  token)
    need_root
    echo 'الصق مفتاح GitHub (ROBOTS_GITHUB_TOKEN) واضغط Enter — المفتاح مش هيظهر على الشاشة:' >&2
    IFS= read -r -s token_value || true
    echo >&2
    token_value="$(printf '%s' "$token_value" | tr -d '\r\n')"
    if ! printf '%s' "$token_value" | grep -qE '^[A-Za-z0-9_.-]{20,}$'; then
      echo 'المفتاح مش صحيح (المفروض يبدأ بـ github_pat_ أو ghp_ وبطول أكتر من 20 حرف) — ماتغيرش حاجة.' >&2
      exit 1
    fi
    if grep -q '^ROBOTS_GITHUB_TOKEN=' "$ENV_FILE"; then
      sed -i "s|^ROBOTS_GITHUB_TOKEN=.*|ROBOTS_GITHUB_TOKEN='${token_value}'|" "$ENV_FILE"
    else
      printf "ROBOTS_GITHUB_TOKEN='%s'\n" "$token_value" >> "$ENV_FILE"
    fi
    chown "root:sham-robots" "$ENV_FILE"
    chmod 0640 "$ENV_FILE"
    systemctl restart "$UNIT"
    echo '✅ اتسجل المفتاح واتعاد تشغيل الروبوتات. النتايج هتتنزل على الموقع في اللقطة اليومية.'
    ;;
  keys)
    need_root
    "${EDITOR:-nano}" "$ENV_FILE"
    systemctl restart "$UNIT"
    echo 'اتحفظت الإعدادات واتعاد تشغيل السيرفر.'
    ;;
  update)
    need_root
    fetch 'boot.sh' "${PREFIX}/boot.new"
    fetch 'ubuntu/sham-robotsctl.sh' "${PREFIX}/ctl.new"
    fetch 'ubuntu/sham-robots.service' "${PREFIX}/unit.new"
    fetch 'ubuntu/env.example' "${PREFIX}/env.example"
    mv -f "${PREFIX}/boot.new" "${PREFIX}/boot.sh"
    chmod 755 "${PREFIX}/boot.sh"
    sed -e "s|__REPO__|${REPO}|g" -e "s|__BRANCH__|${BRANCH}|g" "${PREFIX}/ctl.new" > "${PREFIX}/sham-robotsctl.sh"
    rm -f "${PREFIX}/ctl.new"
    chmod 755 "${PREFIX}/sham-robotsctl.sh"
    mv -f "${PREFIX}/unit.new" "/etc/systemd/system/${UNIT}"
    systemctl daemon-reload
    systemctl restart "$UNIT"
    echo 'اتحدّثت ملفات التشغيل واتعاد تشغيل السيرفر.'
    ;;
  help|*) help ;;
esac
