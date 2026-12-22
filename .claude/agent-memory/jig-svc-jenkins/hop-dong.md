# Hợp đồng với chủ khác — màn Jenkins
- 2026-12-02 [AC-342] Drawer Trigger đọc GET /tags?repo= (route jig-svc-git, mới nhất trước), 4 gọi song song; lỗi GitLab = callout trong [data-tgl]; option «Other ref…» đổi thành input gõ tay.
- 2026-12-08 [AC-373] Giữ khuôn `kiem jenkins_prod` (connections._check; Setup midnight.py:288 đọc ok/ten/ma HTTP/mang/sai_cum, vao): chỉ THÊM khoá.
- 2026-12-08 [AC-373] C-PROD-1 đi lệnh riêng `kiem san_sang` (ma là chuỗi), không nhét vào `kiem jenkins_prod`.
- 2026-12-08 [AC-359] Hứa với cho: lỗi cụm PROD ở waiting_read đi khoá `cum_loi.prod` (khuôn C-PROD-1); `loi.jenkins` chỉ còn lỗi nonprod.
- 2026-12-08 [AC-359] Build PROD có `quyen.submit`, `ly_do.submit`, `quyen_luc` (build đã có `luc`). Không thêm kiểu vào runner.BRIDGE_ERROR (lõi).
- 2026-12-08 [AC-373] prod_access.register('jenkins', client.prod_ready) ở man/jenkins/cau/__init__.py (cau/ và nguon/ không được nạp man/).
- 2026-12-08 [AC-373] Trang chỉ gọi /jenkins/quyen khi cluster().cum=='prod' → so_dom.cjs/trang_thai.cjs (SIT..PREPROD) không cần đáp giả.
- 2026-12-22 tests/cum_prod.py thuộc jig-svc-argo (chu.toml), không phải jenkins dù kiểm jenkins_cfm; tests/e2e_gop_cau.sh thì của jenkins.
- 2026-12-22 [AC-712] Khoá single-flight của runner.memo gồm thế hệ: delete_buffer(..., starts=True) đủ để Refresh sau ghi mở lượt mới (P5 không cần loi).
