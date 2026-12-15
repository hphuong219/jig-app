# Bộ não jig-svc-setup

## Phản xạ
- PROD theo nguồn (D-80): trạng thái PROD lấy từ cau/prod_access.py, không còn đăng nhập PROD chung → quyet-dinh.md
- Test chạy trên Mac, không trên .203; python3 Homebrew → thu.md
- Test Setup không import man.secret.cau (ranh giới AC-313) → bay.md
- tests/** và docs/** không thuộc ai: đỏ pham_vi.py thì báo lead → bay.md
- Luật mã bắt buộc phải nhận mã nhớ của Touch ID (AC-385) → bay.md
- Contextvars không qua ThreadPoolExecutor: truyền ws tường minh → bay.md
- Đổi khuôn prod_access hay /setup/nghi là phá hứa với chủ nguồn và vo → hop-dong.md
- Đổi chữ hàng Rain/Lightning thì sửa cả M-ST20 ở hai chỗ → hop-dong.md
- Thêm theme: theo THEME_ORDER, preview cần selector đúng → bay.md
- AC-456 chập chờn khi tải nặng: chạy lại trước khi kết luận → thu.md
- Hỏi người dùng ở workspace nào (CFM/ACN cùng Project) → thu.md
- 2026-12-15 [AC-677] .st-savebar sticky bottom:0 dừng ở mép trong padding .view (Frost 32 px) → lớp đọng shell ≤24 px không che; đo Chromium headless bằng trang tái dựng, chưa đo WKWebView. Hứa vo: trần canvas ≤ 24, padding đáy Frost ≥ 28
- Hook commit: -m, không -F heredoc; không `delete` trong heredoc → bay.md

## Chỉ mục
- quyet-dinh.md: quyết định Authority còn hiệu lực. Mở trước khi đề xuất AC hay khi lời người dùng trái điều đã chốt.
- bay.md: bẫy test, cầu, DOM giả. Mở mọi phiên LÀM; phiên XÉT khi triệu chứng giống.
- hop-dong.md: hứa với chủ khác (prod_access, /setup/nghi, M-ST20, detail jig-theme). Mở khi sửa chỗ chủ khác dựa vào.
- thu.md: chạy test trên Mac, cổng, workspace thật, test chập chờn. Mở trước khi chạy test hay thử tay.
- nhat-ky.md: ghi thô chưa xếp. Không cần đọc.

## Đang dở
- (trống)
