# XÉT jig-svc-ssh — bỏ tự đăng nhập GitLab, thay bằng nút; «Open GitLab sign-in» chưa điền mã · 2026-12-15
Nhánh feat/ssh-gitlab-login-2.4.1 @8159eea (worktree ~/projects/phuonglh/jig-app-gl-241). Chưa sửa gì. (Bản XÉT cũ của FR-301 đã có ở PRD xet/jig-svc-ssh.md.)

## 1. Nguyên nhân / chỗ phải đổi
### 1a. Tự đăng nhập khi mở tab
- Gọi login khi mở tab: man/ssh/cau/host_tmux.py:204 (`else b || k; fi`), :198 (Host không tmux: `k;`).
- Công tắc Host (mặc định BẬT): host_tmux.py:168-171, workspace.py:296-319, menu sh.js:267,271-278,484.
- Tab Claude chờ token: host_tmux.py:176-184,207-209,216 (W/Q/CLAUDE_NOT_STARTED); mac_tmux.py:272,288-326.
- Nút có sẵn: sh.js:389-408 (ghBtn/signInAgain, chỉ khi @jig_gh hết hạn/0) → mac_tmux.py:350-376 gõ `eval "$(gitlab-login login)"` vào shell rảnh; route mac_tmux.py:402.
- Giới hạn của đường gõ-vào-shell khi nó thành đường DUY NHẤT:
  (1) login chạy TRONG tmux Host: OSC 2 không tới Mac → không mốc gl-ma → không có nút Open; terminal không có addon web-links (vendor/ chỉ fit, unicode11) nên link in ra không bấm được.
  (2) token chỉ ở env shell, không ở env phiên → tab sau không mượn được, End on Host không thu hồi (= AC-667 nợ).
### 1b. Mở trang mà mã chưa điền
- /usr/local/bin/gitlab-login:340-341 in `    <verification_uri_complete>` rồi `  hoặc mở <verification_uri> và nhập mã:  <user_code>` (đường Claude :311-312 cũng vậy).
- Bộ lọc Jig CỐ Ý bỏ dòng link đầy đủ: host_tmux.py:52-58 (GITLAB_CODE_AWK «Dòng link đầy đủ (một trường) không khớp"), :96-97 (h()). Mốc gl-ma mang uri trần → sh.js:384-387 POST /ssh/gitlab-mo {url: g.uri} → mở …/oauth/device không ?user_code=.
- Kiểm origin AC-645 không chặn query: workspace.py:324-332, sh-lib.js:201-204; test ssh_gitlab_login.py:1803-1804 đã cho …?user_code=… qua cầu. Giả trong test đã in uric (:203, e2e_gitlab_login.sh:65) mà bộ lọc không dùng.
- uric = verification_uri?user_code=<mã> theo RFC 8628 §3.3.1 (Doorkeeper device grant). CHƯA kiểm được trang /oauth/device của máy này có điền ô mã từ query không (cần đăng nhập web) → Q5.

## 2. AC đề xuất (mã tạm từ AC-672; AC-667 giữ cho nợ)
AC-672 Mở tab không tự đăng nhập GitLab (M): tab mới, tab Claude, Host không tmux: không bao giờ gọi `gitlab-login login` khi chưa bấm nút. Bỏ k ở host_tmux.py:198,204; mượn im lặng tuỳ Q2.
  Falsifier: mở 3 tab trên Host có giả mà gl-n > 0; có mốc gl-bat-dau; cần Ctrl+C mới vào shell.
AC-673 Nút «Sign in to GitLab» trên tab chưa có token (M): Host có gitlab-login (có mốc jig:gh-) và tab không token/hết hạn → chỉ báo «Not signed in to GitLab» + nút (hết hạn giữ «GitLab sign-in expired»/«Sign in again»); chỉ chạy khi bấm; đường theo Q1.
  Falsifier: Host không có gitlab-login mà nút hiện; token còn hạn mà nút hiện; gitlab-login chạy khi chưa bấm; bấm khi pane chạy claude giả mà chữ lọt vào; login bằng nút xong tab mới không mượn được (Q2); End on Host mà giả không nhận logout token mới.
AC-674 «Open GitLab sign-in» mở link đã có mã (S): h() giữ dòng một trường https://… ngay trước dòng «… nhập mã: X»; dùng khi origin đúng VÀ user_code của nó == X; không có/lệch thì ghép <verification_uri>?user_code=X (Q5). Cầu + trang vẫn kiểm origin; mã vẫn hiện trên nút.
  Falsifier: giả in uric mà open giả nhận uri trần; uric có user_code KHÁC mã mà vẫn dùng; uric https://evil… mà nút hiện; không uric mà link ghép sai.
Sửa/bỏ AC cũ: AC-641 mất nghĩa (bỏ menu + POST /ssh/gitlab-login + gitlab_tat, hoặc đổi nghĩa, Q3); AC-642 bỏ login khi mở tab, mượn tuỳ Q2; AC-643 gộp vào AC-673; AC-644 tab Claude không chờ login (Q4) — nếu gõ ngay thì bỏ W/Q/CLAUDE_NOT_STARTED, ssh_claude_nguy.py về khuôn AC-639; AC-645 giữ, nút Open xuất hiện sau khi bấm (chỉ với Q1=A); AC-646/647/648 giữ; AC-649 viết lại e2e; AC-667 hết cần nếu Q1=A, bắt buộc nếu Q1=B.

## 3. Cỡ, phạm vi
Tổng L (lệnh Host, cầu, trang, ssh_gitlab_login.py, ssh_claude_nguy.py, e2e) → PRD/Plan. AC-674 tách làm riêng được (S).
Chỉ màn SSH (man/ssh/cau/{host_tmux,mac_tmux,terminal,workspace}.py, man/ssh/trang/{sh.js,sh-lib.js}, test). Không lõi, không chủ khác, không đổi stack.

## 4. Câu hỏi Authority
Q1 Bấm nút đăng nhập đường nào? Đề xuất A: cầu chạy lại lệnh của tab với pha đăng nhập (chỉ khi shell rảnh, FR-90): login ở sh ngoài như nay → nút Open có mã chạy; token vào env phiên (update-environment theo phiên + respawn) → tab sau mượn, End on Host thu hồi, hết nợ AC-667. Giá: shell tab đó khởi động lại (về thư mục tab, xoá màn). B: gõ eval "$(gitlab-login login)" vào shell như Sign in again: giữ shell, nhưng không có nút Open (phải capture-pane tách link), token không vào phiên → phải làm AC-667, tab sau không mượn.
Q2 Tab mới còn tự mượn im lặng token ≥10 phút của tab anh em? Đề xuất CÓ (không link/mã/chờ nào hiện ra).
Q3 Công tắc AC-641? Đề xuất bỏ khỏi menu; nút chỉ hiện ở Host có gitlab-login.
Q4 Tab Claude/Skip khi chưa có token? Đề xuất gõ claude ngay như AC-639 (mang token mượn nếu có), bỏ «Claude was not started».
Q5 Không có dòng uric thì ghép ?user_code=? Đề xuất có. Authority thử tay một lần …/oauth/device?user_code=ABCD trên trình duyệt đã đăng nhập GitLab: không điền sẵn thì AC-674 chỉ còn «nút chép mã».
Q6 Thứ tự? Đề xuất AC-674 trước (S, độc lập), rồi AC-672+673 qua PRD.
