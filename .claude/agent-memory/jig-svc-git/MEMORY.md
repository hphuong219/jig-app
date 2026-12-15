# jig-svc-git — trí nhớ màn Git

## Phản xạ
- 2026-12-02 [AC-345] Helper mà render dùng lúc nạp git.js phải là `function`, không `const` khai sau (TDZ) → bay.md
- 2026-12-02 [AC-347] Sửa bản đệm của mr_detail thì CHÉP trước, không sửa tại chỗ → bay.md
- 2026-12-02 [AC-347] Ghi ở man/git phải xoá cả đệm ngăn kéo (drop_pages) → hop-dong.md
- 2026-12-02 [AC-345] e2e trên Mac: kiểm `ps` xem phiên khác có chạy e2e không rồi mới chạy → thu.md
- 2026-12-02 [AC-347] Không thử falsifier bằng sed lên tệp chung khi phiên khác đang commit → bay.md

## Chỉ mục
- 2026-12-15 [não] bay.md — bẫy đã dính (TDZ, đệm ngăn kéo, sed tệp chung, GraphQL complexity, _OPENER); mở mọi phiên LÀM
- 2026-12-15 [não] hop-dong.md — đệm mr-xem/drop_pages, đệm "mr" của Waiting; mở khi sửa đệm hay route MR
- 2026-12-15 [não] thu.md — đo tay qua cầu, GitLab giả GL_TRE, e2e Mac, sửa nóng app; mở trước khi test hay thử tay
- 2026-12-15 [não] quyet-dinh.md — chưa có
- 2026-12-15 [não] nhat-ky.md — hàng chờ ghi thô, chưa xếp

## Đang dở
- 2026-12-02 [AC-347] Approve từ Waiting (man/cho/cau/mr.py, chủ jig-svc-cho) không gọi gl.drop_pages → ngăn kéo Git cũ ≤60 s. Đã báo lead, chờ.

## Hình học đáy màn
- 2026-12-15 [AC-677] .gl-bulk sticky bottom:0 cao 44 px; Chromium trừ đệm đáy .view 32 px nên thanh hở đáy iframe 32 px. WKWebView chưa đo. Đo nhanh: chrome-headless-shell-1259 + playwright ~/.npm-global (executablePath, vì bản mặc định 1243 không có)
- 2026-12-15 [AC-677] elementFromPoint bỏ qua pointer-events:none, nên không dùng làm falsifier "lớp phủ che nút"; đo bằng rect
