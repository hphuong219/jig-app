---
name: hop-dong
description: Điều lõi hứa với app Swift và chủ khác; chỗ chủ khác dựa vào
metadata:
  type: project
---
- 2026-12-02 Swift gọi `/phien-ban` (kiemCau/choCau, mọi e2e *.sh dò cổng) và `/ma/touch-id` (TouchIdNhan): quét JS/HTML thấy «chết» là nhầm.
- 2026-12-02 Trang gọi Touch ID qua webkit.messageHandlers.touchId, không qua URL.
- 2026-12-02 Waiting đọc GitLab qua khoá đệm "mr" (nguon/jenkins/client.py), Git dùng "mr-<state>": cùng dữ liệu đọc hai lần.
- 2026-12-02 bo-skill/jenkins/scripts/jenkins.py (jig-svc-jenkins) mở TLS mới mỗi lời gọi (~0,4 s); giữ kết nối bằng http.client là việc chủ đó.
- 2026-12-15 [AC-636] build-app.sh `--fork` xoá :SUFeedURL trong khối `if (( FORK ))`; batDauNen dựa vào đó để không kiểm nền ở fork.
