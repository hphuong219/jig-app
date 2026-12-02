#!/usr/bin/env bash
# chay-tren-mac.sh <kich-ban.mjs> [ten-phien]
#
# Chạy MỘT kịch bản Playwright trên máy Mac rồi kéo ảnh chụp về đây.
#
# Vì sao qua container chứ không cài node lên Mac: Mac là máy CÁ NHÂN của user, và node/npm không
# có trên PATH của phiên SSH. Container `mcr.microsoft.com/playwright` đã có sẵn Chromium arm64.
#
# Vì sao `--network container:netbox`: cụm ứng dụng dùng chung namespace mạng của `netbox`, nên
# TRONG namespace ấy `localhost:3000` · `localhost:5173` · `localhost:8180` mang đúng nghĩa mà
# OIDC issuer chờ đợi. Trình duyệt đứng ngoài sẽ thấy issuer khác và ăn 401 hàng loạt.
set -euo pipefail
KB="${1:?thiếu tệp kịch bản .mjs}"
PHIEN="${2:-$(basename "$KB" .mjs)}"
TS=${JIG_TS:-$HOME/projects/phuonglh/.tailscale}
ANH_VE="${ANH_VE:-$HOME/projects/phuonglh/factory-agent/_shield-trial/anh/$PHIEN}"

cd "$TS"
NETBOX=$(./ts.sh ssh 'export PATH=/usr/local/bin:$PATH; docker ps --filter name=netbox --format "{{.Names}}" | head -1' | tr -d "\r\n")
[ -n "$NETBOX" ] || { echo "✗ không thấy container netbox trên Mac — cụm chưa chạy?"; exit 2; }

rsync -az -e "ssh -F $TS/ssh_config -o BatchMode=yes" "$KB" "mac:cfm-bmv/kich-ban/$PHIEN.mjs"
./ts.sh ssh "export PATH=/usr/local/bin:\$PATH
mkdir -p ~/cfm-bmv/kich-ban ~/cfm-bmv/anh/$PHIEN
docker run --rm --network container:$NETBOX \
  -v \$HOME/cfm-bmv/kich-ban:/kich-ban:ro \
  -v \$HOME/cfm-bmv/anh/$PHIEN:/anh \
  -v \$HOME/cfm-bmv/classforme-viper/deployment/local/keycloak:/realm:ro \
  -w /kich-ban mcr.microsoft.com/playwright:v1.50.0-noble \
  node /kich-ban/$PHIEN.mjs"
rc=$?

mkdir -p "$ANH_VE"
rsync -az -e "ssh -F $TS/ssh_config -o BatchMode=yes" "mac:cfm-bmv/anh/$PHIEN/" "$ANH_VE/" || true
echo "→ ảnh về: $ANH_VE"
ls -1 "$ANH_VE" 2>/dev/null | head -20
exit $rc
