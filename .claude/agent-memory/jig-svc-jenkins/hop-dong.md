# Hợp đồng với chủ khác — màn Jenkins

## Với Waiting (jig-svc-cho)
- 2026-12-08 [AC-359] Lỗi cụm PROD ở `waiting_read` đi khoá `cum_loi.prod` (khuôn C-PROD-1); `loi.jenkins` chỉ còn lỗi nonprod. ⟨đọc waiting_read.py::read_jenkins⟩
- 2026-12-08 [AC-603] Build PROD có `quyen.submit`, `ly_do.submit`, `quyen_luc` (`luc` là giờ build). ⟨đọc client.py::submit_overlays⟩
- 2026-12-23 [AC-739, 744] Khoá đệm `bang` bị bỏ ở ba nơi: `man/jenkins/cau/jenkins.py`, `nguon/jenkins/wf.py`, `man/cho/cau/approve.py`. Đổi khoá thì sửa cả ba, báo cho. ⟨đọc cả ba⟩
- 2026-12-24 [AC-787] `mr_one` trả `pipeline` = None khi thiếu trường `head_pipeline` hay có pipeline mà không có trạng thái; `""` khi không có pipeline. Waiting khoá theo None. ⟨đã đo, GitLab giả⟩

## Với Setup và lõi
- 2026-12-08 [AC-373] Giữ khuôn `kiem jenkins_prod` (ok, ten, ma HTTP, mang, sai_cum), chỉ thêm khoá: `cau/connections.py` đọc, Setup gọi. ⟨đọc connections.py::_check⟩
- 2026-12-08 [AC-373] C-PROD-1 đi lệnh riêng `kiem san_sang` (`ma` là chuỗi), không nhét vào `kiem jenkins_prod`. ⟨đọc jenkins_cfm.py::check⟩
- 2026-12-08 [AC-373] `prod_access.register("jenkins", …)` ở `man/jenkins/cau/__init__.py`, vì `cau/` và `nguon/` không được nạp `man/`. ⟨đọc tệp đó⟩
- 2026-12-08 [AC-359] Không thêm kiểu vào `runner.BRIDGE_ERROR` (lõi).
- 2026-12-22 [AC-712, 730] Khoá gộp lượt của `runner.memo` gồm thế hệ: `delete_buffer(…, starts=True)` đủ để Refresh sau ghi mở lượt mới. ⟨đọc runner.py::delete_buffer⟩

## Với Git và Argo
- 2026-12-02 [AC-342] Drawer Trigger đọc GET `/tags?repo=` (route của git, mới nhất trước), 4 lời gọi cùng lúc; GitLab lỗi thì callout ở `[data-tgl]`. ⟨đọc jenkins.js::readTags⟩
- 2026-12-22 `tests/cum_prod.py` thuộc argo dù kiểm `jenkins_cfm`; `tests/e2e_gop_cau.sh` thuộc jenkins. ⟨đọc chu.toml⟩

## Trong màn
- 2026-12-23 [AC-412] (thay bản 08-12) Mở màn luôn gọi `/jenkins/quyen` không env để biết có tab PROD; `?env=` chỉ gọi khi env ở cụm prod. ⟨đọc jenkins.js::readCo⟩
