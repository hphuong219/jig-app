#!/bin/bash
# xoa-cu.sh — FR-215: mã chia theo màn, nhiều tệp đã dời khỏi cau/ và gốc. Thư mục dựng ~/cfm-devops-console trên Mac nhận mã bằng rsync không --delete,
# nên chỗ cũ của tệp đã dời còn nằm đó và `cp cau/*.py` của build-app.sh sẽ chép lại module cũ vào gói. deploy.sh và phat-hanh.sh gọi tệp này trước khi dựng.
# Danh sách dùng chung cho cả hai: chỉ đúng các đường đã dời hay đã bỏ (không còn trong repo), không đụng tệp khác chỉ có trên Mac.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf cau/trang cau/ssh ssh
rm -f cau/jenkins.py cau/waiting.py cau/sm.py cau/matrix.py cau/tep_tay.py cau/api.py cau/setup.py cau/request.py cau/role.py \
  cau/argo.py cau/argo_hoi.py cau/argo_log.py cau/argo_xoa.py goi_api.py cai_dat.html trang_api.html
