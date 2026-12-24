# Thư viện Setup: điều hiếm dùng, không tự nạp

## Mở khi đọc test Setup đỏ, hay bàn với QC về test
- [AC-304] DOM giả không có parentElement: kiểm cha bằng selector con.
- [AC-655] DOM giả chỉ có theme midnight: thẻ theme mới chỉ lộ lệch ở phép đo 1:1.
- [AC-655] Test preview: gán document.styleSheets giả và window.JIG_THEME.
- [AC-661] Listener jig-theme của lần mount trước còn sống; logoLai ném lỗi trên DOM giả khi còn [data-st-br]: bọc try từng listener.
- [AC-662] textContent của hàng giây dính liền: so từng span.
- [AC-335] Test chạm python3, boto3, brew phải giả; CAU_CONG_CU_THU_MUC="" chặn công cụ thật.
- [AC-364] Test prod_access dùng đồng hồ giả pa._now và pa.TIMEOUT ngắn.
- [AC-456] Đã vá 23-12 (commit 9759b60): lỗi ở test chờ theo giờ thật, không do máy nặng. Số đo ở qc/AC-456-ci.md.
- [AC-114] [?] tests/ssh_giu.py từng chập chờn, chủ SSH; gặp lại thì báo QC kèm số lần, đừng chạy lại cho xanh.

## Mở khi cần đo đột biến trong nháp
- [AC-366] Đổi hằng rồi runpy tệp test, không sửa tệp trong repo.
- [AC-671] Đột biến trên bản chép ở `../../jig-nhap/setup/`, lọc ca bằng --test-name-pattern.

## Mở khi phải chạy trên Mac
- [?] python3 ngoài login shell là bản 3.9 cũ: dùng bản Homebrew hoặc zsh -lc.
- [?] Lệnh qua zsh -lc không có nháy đơn hay dấu |: chạy lệnh trần, lọc ở máy gọi.
- [?] Đo 1:1: make do-1-1-mac MAN=setup TRANG_THAI=workspaces CONG=8577, cổng riêng để không đụng agent khác.
- [?] Workspace trên Mac: e1c39cf9 = CFM (có PROD), 5573e2a9 = EDU, cc346573 = ACN (chưa có PROD).
- [?] Kiểm SSO chỉ đọc: aws sts get-caller-identity --profile <tên> >/dev/null; echo $?. Đọc cấu hình thì in tên khoá, không in token.
- [?] mac-check.sh, ssh tailscale từ .203: đường cũ, đừng dùng khi lead chưa nói lại.

## Mở khi đề bài cho phép commit hay thử merge
- [AC-366] Message qua -m, có mã đơn vị; -F từ heredoc bị chặn; lệnh bị chặn thì git add cùng dòng cũng không chạy.
- [AC-661] [?] Heredoc chứa `delete w.x` từng bị chặn: viết tệp bằng Write.
- [?] Thử merge dở: chép cây (bỏ .git) sang `../../jig-nhap/setup/` rồi làm ở đó.

## Mở khi sửa đường đăng nhập Argo
- 2026-12-21 App Mac giao token qua POST /cai-dat/argo (cầu put rồi forget); chỉ argo_sso.py tự put trong tiến trình con.
