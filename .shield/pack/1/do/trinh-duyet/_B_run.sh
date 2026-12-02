#!/bin/bash
# Lát B của lăng kính trinh-duyet (Shield vòng 1): đẩy mã sang Mac (/tmp/jigB-src), chạy phép đo <mã> ở đó.
#   loại e2e: dưới tests/e2e_thu.sh (cầu thử cổng 8711, sshd thử Host "srv", tmux thử jig-thu-e2e-8711, Chrome CDP 9222 của Mac, không launch)
#   loại dung: dựng Jig.app thử ở /tmp/jigB-src/build (không --cai, không đụng /Applications), đo bản dựng
#   loại cai: cầu thử từ bản dựng, HOME trống, dịch vụ giả 127.0.0.1:8731 (Jenkins, GitLab, Argo, AWS SSO), cổng cầu 8733
# Một khoá ~/jig-lk/B/khoa: các phép đo của lát B chạy lần lượt. Thoát 0 = bất biến giữ, 1 = bị phá (dòng HONG), 3 = không đo được.
U=${1:?mã đơn vị}; LOAI=${2:-e2e}; CO=${3:-}
G=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)
CF="$HOME/projects/phuonglh/.tailscale/ssh_config"; [ -f "$CF" ] || { echo "KHONG-DO thiếu ssh_config tailscale"; exit 3; }
S=(ssh -F "$CF" -o BatchMode=yes -o ConnectTimeout=15 mac)
"${S[@]}" true </dev/null || { echo "KHONG-DO không nối được Mac"; exit 3; }
"${S[@]}" 'mkdir -p ~/jig-lk/B; for i in $(seq 1 900); do mkdir ~/jig-lk/B/khoa 2>/dev/null && exit 0; [ -n "$(find ~/jig-lk/B/khoa -maxdepth 0 -mmin +30 2>/dev/null)" ] && rmdir ~/jig-lk/B/khoa; sleep 2; done; exit 3' </dev/null || { echo "KHONG-DO khoá lát B bận quá lâu"; exit 3; }
mo() { "${S[@]}" 'rmdir ~/jig-lk/B/khoa 2>/dev/null' </dev/null; }
L=$(mktemp); trap 'rm -f "$L"; mo' EXIT
rsync -az --force --delete --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "ssh -F $CF -o BatchMode=yes -o ConnectTimeout=15" "$G/" mac:/tmp/jigB-src/ || { echo "KHONG-DO không đẩy được mã"; exit 3; }
K=.shield/pack/1/do/trinh-duyet
case $LOAI in
  e2e) LENH="curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo 'KHONG-DO chưa có Chrome CDP 9222'; exit 3; }; UNIT='$U' CAU_TERM='$CO' CAU_SSH_GIU=\${CAU_SSH_GIU:-0} CONG=8711 /bin/bash tests/e2e_thu.sh $K/_B.sh";;
  dung) LENH="UNIT='$U' /bin/bash $K/_B_dung.sh";;
  cai) LENH="curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo 'KHONG-DO chưa có Chrome CDP 9222'; exit 3; }; UNIT='$U' /bin/bash $K/_B_cai.sh";;
  *) echo "KHONG-DO loại lạ $LOAI"; exit 3;;
esac
timeout 1500 "${S[@]}" "cd /tmp/jigB-src && $LENH" </dev/null 2>&1 | tee "$L"
rc=${PIPESTATUS[0]}
grep -q '^HONG' "$L" && exit 1
grep -q '^KHONG-DO' "$L" && exit 3
case $rc in 0) exit 0;; 1) exit 1;; *) exit 3;; esac
