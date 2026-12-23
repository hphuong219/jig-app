# Yêu cầu — tự đăng nhập GitLab khi mở tab SSH · 2026-12-15

PRD gốc từng được nhắc ở trí nhớ lead (2026-12-15 [ssh-gitlab-login]) nhưng thư mục không có trên đĩa → viết lại từ:
- XÉT của jig-svc-ssh: `xet/jig-svc-ssh.md` (bản chép của `~/projects/phuonglh/jig-ssh-gitlab-login-xet.md`).
- Mô tả script: `nguon/gitlab-login-mo-ta.md` (bản chép của `~/projects/phuonglh/gitlab-login-mo-ta.md`).

## Authority đã chốt từ trước
- Dùng lại login còn hạn.
- Công tắc theo từng Host, mặc định BẬT, không dính nhãn env (lưu JSON dưới SSH_CONTROL_DIR, không đụng Setup).
- Nút «Open GitLab sign-in» kèm user_code, chỉ hiện khi verification_uri đúng `https://gitlab.devops.systematicfunctions.com` (cầu kiểm lại).
- Logout (revoke) khi đóng tab cuối.

## Người dùng chốt 2026-12-15 (nguyên văn ý)
- Q1: revoke CHỈ khi phiên Host bị kill (✕ tab cuối / End on Host); Detach, Disconnect không revoke.
- Q2: cho dùng update-environment nhưng đặt THEO PHIÊN jig-* (không -g, account Linux dùng chung).
- Q3: chỉ dùng lại token còn ≥ 10 phút.
- Q4: login thất bại thì tab Claude KHÔNG chạy claude.
- Q5: định dạng stdout/stderr lấy theo gitlab-login-mo-ta.md (stdout chỉ export/unset; thông báo + link + user_code ở stderr); gitlab-login giả cho e2e bám đúng tài liệu đó.
- Q6: mã hiện tại đổi Workspace không đổi tên phiên (man/ssh/cau/__init__.py:69) → AC-648 khoá bằng test; không có ca tái hiện riêng.
- Q7: chấp nhận không có chỉ báo hết hạn khi người dùng tự login tay trong shell.
- Không hiện sự kiện ở màn Activity (giữ không chạm lõi/vo).

## Ràng buộc cứng
Không đẩy PAT Keychain lên Host; không `set-environment -g`; token không lên argv, không vào tệp, nhật ký, trạng thái; không chạy `gitlab-login login` trong phiên Claude (script từ chối khi có CLAUDECODE) — e2e dùng gitlab-login giả.

## Cách làm
Nhánh `feat/ssh-gitlab-login` ở worktree `~/projects/phuonglh/jig-app-gitlab-login` (từ origin/main d5c892d). Đi Plan → giao jig-svc-ssh LÀM từng AC. Không push, không merge main; xong báo Authority để build jig-fork thử trên Host dùng chung.

## Vòng 2 — 2026-12-15 (Authority, nguyên văn)
«tính năng login vào gitlab chuyển lại không auto-login khi mở terminal nữa. để là nút login là được thêm nữa khi mở trang vẫn chưa fill code vào gitlab»
Sau XÉT (`xet/vong2/jig-svc-ssh.md`): «theo đề xuất cả sáu câu».
