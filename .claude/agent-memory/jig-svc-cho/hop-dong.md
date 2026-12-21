# Hợp đồng với chủ khác
- 2026-12-08 [AC-373..375] Đọc Jenkins của Waiting ở nguon/jenkins/waiting_read.py, waiting_src.py, client.py: chủ là jig-svc-jenkins. Đọc quyền hay token PROD phải xin jenkins.
- 2026-12-08 [AC-374] Jenkins input: không submitter thì cần Job/Build; có submitter thì so tên/nhóm (admin luôn được); abort kiểm như proceed. Submitter chưa lấy được: xem Q-W1.
- 2026-12-21 [AC-697] Merge/Close ở Waiting gọi gl.drop_pages() (bỏ mr-opened/merged/closed, mr, mr-xem-*); màn Git merge KHÔNG gọi board.forget → Waiting cũ tới CYCLE.
