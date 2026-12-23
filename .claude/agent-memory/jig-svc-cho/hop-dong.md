# Hợp đồng với chủ khác
- 2026-12-08 [AC-373..375] Đọc Jenkins của Waiting ở nguon/jenkins/waiting_read.py, waiting_src.py, client.py: chủ là jig-svc-jenkins. Đọc quyền hay token PROD phải xin jenkins.
- 2026-12-08 [AC-374] Jenkins input: không submitter thì cần Job/Build; có submitter thì so tên/nhóm (admin luôn được); abort kiểm như proceed. Submitter chưa lấy được: xem Q-W1.
- 2026-12-21 [AC-697] Merge/Close ở Waiting gọi gl.drop_pages() (bỏ mr-opened/merged/closed, mr, mr-xem-*); màn Git merge KHÔNG gọi board.forget → AC-750 nối qua drop_gen.
- 2026-12-22 [tech-debt] Route cũ /thay-doi, /cho-duyet, /duyet, /duyet/tu-choi không còn người gọi thật; chỉ test và .shield/pack/1/do/trinh-duyet/_B_cai.cjs (e2e lõi) dựa vào. Gỡ phải kéo lõi+QC.
- 2026-12-22 /cho-toi còn dùng ở shell.html:868 (số menu workspace): KHÔNG gỡ.
- 2026-12-22 [AC-739] approve.py drop_table bỏ đệm Jenkins theo khoá "bang" starts=True (memo status_table của nguon/jenkins/client.py:72). Jenkins đổi tên khoá thì phải báo cho.
- 2026-12-22 [AC-750] Git ghi MR không gọi board.forget; board so gl.drop_gen(mã) với khoá "drop_gen" trong cache[mã] để đọc lại gitlab. Đổi tên/chữ ký drop_gen phải báo cho.
