---
name: hop-dong
description: Điều lõi hứa với app Swift và chủ khác; chỗ chủ khác dựa vào
metadata:
  type: project
---
- 2026-12-02 Swift gọi `/phien-ban` (kiemCau/choCau, mọi e2e *.sh dò cổng) và `/ma/touch-id` (TouchIdNhan): quét JS/HTML thấy «chết» là nhầm. ⟨đọc main.swift⟩
- 2026-12-02 Trang gọi Touch ID qua webkit.messageHandlers.touchId, không qua URL. ⟨đọc main.swift::TouchIdNhan⟩
- 2026-12-23 Đệm GitLab ở nguon/gitlab/client.py: khoá "mr" và "mr-<state>"; sau lệnh ghi gọi drop_pages() bỏ cả hai (thay bản 02-12). ⟨đọc client.py::drop_pages⟩
- 2026-12-21 [AC-730] Đệm runner: bỏ mục phải qua delete_buffer/pop/clear để tăng thế hệ; đừng gỡ mục lẻ khỏi _the_he (lượt cũ sẽ ghi lại). ⟨đọc runner.py::_gen⟩
- 2026-12-22 [AC-745] Người chờ single_flight nhận bản chép lỗi cùng kiểu, cùng args: màn khác vẫn bắt lỗi theo kiểu. ⟨đọc runner.py::_waiter_error⟩
- 2026-12-15 [AC-636] build-app.sh `--fork` xoá :SUFeedURL trong khối `if (( FORK ))`; batDauNen dựa vào đó để không kiểm nền ở fork. ⟨đọc build-app.sh⟩
