#!/usr/bin/env bash
# أوامر بسيطة لإدارة «سيرفر روبوتات شام» على أوبونتو (يزبّطها setup.sh على /usr/local/bin/sham-robots).
set -euo pipefail

REPO='__REPO__'
BRANCH='__BRANCH__'
PREFIX='/opt/sham-robots'
ENV_FILE='/etc/sham-robots/env'
UNIT='sham-robots.service'
PORT="$(sed -n "s/^PORT='\?\([0-9]*\)'\?.*/\1/p" "$ENV_FILE" 2>/dev/null | head -1)"
PORT="${PORT:-10000}"
BIND="$(sed -n "s/^ROBOTS_BIND='\?\([^']*\)'\?.*/\1/p" "$ENV_FILE" 2>/dev/null | head -1)"
BIND="${BIND:-127.0.0.1}"
URL="http://${BIND}:${PORT}"

need_root() { [ "$(id -u)" -eq 0 ] || { echo 'شغّل الأمر ده بـ sudo (مثلاً: sudo sham-robots keys)'; exit 1; }; }

fetch() {
  local rel="$1" dst="$2"
  curl -fsSL --retry 3 "https://raw.githubusercontent.com/${REPO}/${BRANCH}/scripts/robots/${rel}" -o "$dst"
}

help() {
  cat <<EOF
إدارة روبوتات شام على أوبونتو:

  sudo sham-robots status     حالة الخدمة وصفحة الروبوتات
  sudo sham-robots logs       سجل الشغل الحي (Ctrl+C للخروج)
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
  status) systemctl status "$UNIT" --no-pager -l || true; echo; echo "صفحة الروبوتات: ${URL}" ;;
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
