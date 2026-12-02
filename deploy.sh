#!/usr/bin/env bash
# deploy.sh — chạy trên .203: đẩy mã sang ~/cfm-devops-console trên Mac, dựng app và chép vào /Applications. App đang mở thì thoát rồi mở lại để nhận bản mới.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; TS=${JIG_TS:-$HOME/projects/phuonglh/.tailscale}; E="ssh -F $TS/ssh_config -o BatchMode=yes"
# --force: thư mục bên Mac được thay bằng symlink (như .bmv thành link tới .shield) thì rsync xoá được thư mục cũ dù còn tệp. Không có --delete: tệp chỉ có trên Mac vẫn giữ.
rsync -az --force --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "$E" "$D/" mac:cfm-devops-console/
# FR-215: xoá chỗ cũ của tệp đã dời (rsync không --delete), danh sách chung ở xoa-cu.sh, phat-hanh.sh dùng cùng tệp.
$E mac '~/cfm-devops-console/xoa-cu.sh'
$E mac '~/cfm-devops-console/build-app.sh --cai'
