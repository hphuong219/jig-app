# XÉT jig-svc-ssh: tự đăng nhập GitLab khi mở tab SSH (ssh-gitlab-login, AC-641..649, FR-301)

Ngày 2026-12-15. Đọc mã theo origin/main: `git diff origin/main -- man/ssh nguon/ssh app/phim.js app/terminal_ime.js` rỗng, nên nhánh feat/frost-tuyet-set giống hệt main.
Thư mục PRD không có trên đĩa. Trí nhớ jig-svc-ssh không có nội dung AC-641..649 hay Q1; trí nhớ lead (MEMORY.md:82) chỉ ghi «chờ Authority chọn phương án».
Số AC dưới đây là **số tạm** do tôi đặt, không chép từ PRD.

## 1. Hiện trạng mã

- **Tên phiên tmux trên Host:** `jig-<mac_id>-<session_name(host)>-<số pane ở Mac>`.
  - Prefix và tên: man/ssh/cau/host_tmux.py:55-61.
  - mac_id đọc từ `$CAU_SSH_DK/../may-id` (host_tmux.py:37-52; cau/config.py:80).
  - Mặc định là `~/.config/fa-cau/may-id`. jig-fork dùng `CAU_SSH_DK=~/.config/jig-fork/ssh` (build-app.sh:83), nên mac_id **khác** và prefix khác.
  - Tên phiên **không** chứa Project/Workspace. Màn SSH là màn của cả Mac (man/ssh/cau/__init__.py:69).
- **Server tmux trên Host** là `-L jig` (host_tmux.py:20). Mọi Mac cùng account Linux dùng chung server này; chỉ prefix tách phiên của từng Mac. Tuỳ chọn được đặt lại `-g` mỗi lần mở qua `o()` (host_tmux.py:23-24, 80).
- **Mở tab:** cả /ssh/mo và tab + đều chạy `terminal_command` (terminal.py:56-77), lệnh Host lấy từ `script_host_tmux` (host_tmux.py:64-97).
  - Shell của phiên mới do tmux server sinh ra: `new-session -d` không kèm lệnh (host_tmux.py:87). Nó **không** kế thừa env của shell ssh bên ngoài.
- **Nhận lại phiên cũ:** host_tmux.py:83-85. Đổi tên phiên cũ nhất đang không ai nối (ADOPTABLE, dòng 33) sang tên của tab mới.
  - host_tmux_adopt (host_tmux.py:183-207) mở thêm tab cho các phiên còn lại khi mở lại Host.
  - ssh_restore (workspace.py:190) nhận lại Phiên Mac nếu còn, không thì dựng tab mới (tab mới lại nhận phiên Host theo dòng 83-85).
- **Tab Claude bằng nút:** sh.js:322/343 [data-claude] → POST /ssh/tab lam=claude → mac_tmux.claude_tab (mac_tmux.py:227-244).
  - Luôn tạo phiên **mới**, không nhận phiên cũ (host_tmux.py:83, nhánh `claude`).
  - Chờ pane có chữ, tối đa 10 giây (host_tmux.py:91), rồi send-keys `claude` (dòng 92).
  - Host không có tmux: Mac gõ `claude` sau mốc shell, chờ tối đa CLAUDE_WAIT=20 giây; hết giờ thì vẫn gõ (mac_tmux.py:247-273).
- **Đóng tab:**
  - ✕ ở tab không phải tab cuối: kill phiên Host của tab đó (mac_tmux.py:328-330).
  - ✕ ở **tab cuối**: `/ssh/tat tren_host:true` = End on Host, kill mọi phiên của Mac này trên Host (sh.js:393; sessions.py:135).
  - Detach ở tab cuối, Disconnect, hay hết giờ: `ssh_close`, phiên Host **vẫn sống** (sh.js:403, 412; sessions.py:148).
  - API cấm đóng tab cuối bằng lam=dong (mac_tmux.py:322).
- **Công tắc theo Host:** chưa có. Mã hiện chưa có dòng nào về gitlab-login.
  - Chỗ hợp với lối có sẵn là một tệp JSON trong `config.SSH_CONTROL_DIR`, như cong-luu.json/lenh-luu.json (workspace.py:19-21). jig-fork tự tách vì có CAU_SSH_DK riêng.
  - Giao diện: một mục trong termMenu (sh.js:419-430) và trong menu Host. Không cần Setup.

## 2. Vì sao «phiên cũ mất login»

Token chỉ nằm trong env của đúng shell đã chạy `eval "$(gitlab-login login)"` và các con của shell đó.

| Ca | Mã | Kết quả |
|---|---|---|
| Tab mới (+), kể cả mở Host lần đầu | Phiên mới, shell do tmux server sinh (host_tmux.py:87) | Không có token |
| Nhận lại phiên cũ (Detach/Disconnect/hết giờ rồi mở lại) | rename + attach (83-85, 97) | Shell cũ còn token tới GITLAB_LOGIN_EXPIRES. Quá 2 giờ thì helper báo «phiên GitLab hết hạn» |
| Phiên Host đã bị kill (✕ tab, ✕ tab cuối = End on Host), Host khởi động lại, server tmux chết | Tạo phiên mới | Mất login |
| Jig ↔ jig-fork | mac_id khác (build-app.sh:83 → host_tmux.py:37) | Prefix khác, fork không thấy phiên của Jig, luôn là shell mới |
| Đổi Workspace/Project | Tên phiên không phụ thuộc (host_tmux.py:55) | Theo mã **không** đổi tên phiên. Nếu người dùng thấy mất login sau khi đổi Workspace thì nguyên nhân là ca khác (phiên mới hoặc token hết hạn). Đề nghị hỏi lại cách tái hiện |
| Tab Claude bằng nút | Luôn tạo phiên mới (83, 88-93) | Claude chạy trong shell chưa login. claude đang chạy giữ env cũ: login lại ở shell khác không cứu được nó |
| Tab đã chạy hơn 2 giờ | Không refresh (mô tả §5.5) | Hết hạn dù vẫn là cùng phiên |

## 3. Cơ chế đề xuất (để AC có chỗ bám)

- **Login trong shell bọc ngoài, trước khi tạo hay nối phiên.** Chạy `eval "$(gitlab-login login)"` trong /bin/sh của lệnh Host, phần nằm trong tty của tab, ngoài tmux Host.
  - stderr hiện link và mã ngay trong terminal.
  - Token đi vào phiên mới qua `update-environment` của tmux: client gửi env qua socket, không qua argv, chỉ vào env của **phiên đó**.
  - Đây là tuỳ chọn `-g update-environment` (danh sách tên biến), **không phải** `set-environment -g`. Cần Authority xác nhận (Q2).
  - Lưu ý: attach từ client thiếu biến sẽ gỡ biến khỏi phiên, nên shell bọc ngoài phải nạp env của phiên trước khi attach.
- **Dùng lại login còn hạn giữa các tab.** Shell bọc ngoài đọc `show-environment -s -t =<phiên anh em cùng prefix>` qua ống rồi `eval`. Không argv, không đĩa.
  - Chỉ lấy khi GITLAB_LOGIN_EXPIRES còn ≥ N phút (Q3).
  - Phiên của Mac khác (người khác dùng chung account) không bao giờ được đọc, vì khác prefix.
- **Nút «Open GitLab sign-in».** Shell bọc ngoài lọc stderr của gitlab-login rồi phát mốc OSC 2 riêng `jig:gl-…` (hex của uri và user_code), cách FR-63/FR-114 đang làm.
  - Mốc chỉ được nhận khi pane đang ở pha login: sau mốc `gl-bat-dau`, trước mốc `shell` hoặc `tmux`.
  - Chương trình trong tmux Host không tới được tiêu đề pane Mac (set-titles off, host_tmux.py:27), nên không giả được mốc.
  - Trang và cầu đều kiểm `new URL(u).origin === 'https://gitlab.devops.systematicfunctions.com'`, rồi mở bằng /usr/bin/open (lối argo_sso.py:105).
- **Logout.** Script Host chạy qua remote_run:
  - lấy token từ env của một phiên bằng show-environment → eval;
  - `gitlab-login logout >/dev/null` (stdout là ống, need_eval qua);
  - `set-environment -u -t` từng phiên.

## 4. AC đề xuất (số tạm)

**AC-641 Công tắc theo Host (S)**
- Mỗi Host có «Sign in to GitLab when a terminal opens», mặc định BẬT.
- Lưu ở `$CAU_SSH_DK/gitlab-login.json`, chỉ chứa `{host: false}` cho Host đã tắt.
- Đổi được trong menu chuột phải của tab và menu Host. Không đọc và không ghi nhãn env.
- Falsifiers:
  - Host gắn nhãn PROD hay DEV mà mặc định khác BẬT là sai.
  - Tắt ở Jig mà jig-fork cũng tắt (chung tệp) là sai.
  - Tắt rồi mở tab mới mà vẫn chạy gitlab-login là sai.

**AC-642 Tab mới tự login hoặc dùng lại login còn hạn (M)**
- Công tắc BẬT và Host có `gitlab-login`:
  - đã có phiên anh em cùng prefix còn hạn ≥ N phút thì shell của tab mới có token đó, **không** hỏi lại;
  - không có thì chạy login trước khi vào shell, link và mã hiện trong terminal.
- Host không có lệnh `gitlab-login` (Mac, máy khác): im lặng, như hôm nay.
- Bỏ qua được bằng Ctrl+C. Từ chối, hết 5 phút hay lỗi mạng thì vẫn vào shell, kèm một dòng nhắc lệnh login tay.
- Falsifiers:
  - Mở 3 tab liên tiếp mà gitlab-login giả được gọi 3 lần là sai.
  - `gitlab-login status` trong tab 2 thoát 1 là sai.
  - Host không có gitlab-login mà tab hiện lỗi hay chờ là sai.
  - Bấm Ctrl+C mà tab đóng là sai.

**AC-643 Phiên nhận lại (M)**
- Phiên còn hạn: giữ nguyên, không login.
- Phiên **hết hạn** hoặc chưa từng login:
  - hàng tab hiện chỉ báo «GitLab sign-in expired» với nút «Sign in again»;
  - bấm thì Jig hỏi Host (FR-90 `chay`). Shell đang rảnh: gõ đúng lệnh cố định `eval "$(gitlab-login login)"` vào tab đó, nút «Open GitLab sign-in» hiện như AC-645. Đang chạy chương trình (vd claude): nói rõ «Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again», không gõ gì.
- Jig **không tự gõ** vào phiên nhận lại.
- Falsifiers:
  - Phiên nhận lại có EXPIRES quá khứ mà không có chỉ báo là sai.
  - Phiên còn hạn mà vẫn hiện chỉ báo là sai.
  - Bấm nút khi pane đang chạy claude giả mà chữ lọt vào pane là sai.
  - Tự gõ lệnh khi chưa bấm là sai.

**AC-644 Tab Claude chỉ chạy sau khi có token (M)**
- Nhánh claude của host_tmux.py:88-93: gõ `claude` chỉ sau mốc login thành công, hoặc sau khi đã mượn được token còn hạn.
- Login thất bại hoặc bị bỏ: **không** gõ claude, để shell kèm dòng «Claude was not started: not signed in to GitLab». Q4 quyết có cho «start anyway» không.
- Áp cho cả Skip Permissions (AC-639) và đường không tmux (mac_tmux.py:247-273, bỏ «hết giờ vẫn gõ» khi công tắc BẬT).
- Falsifiers:
  - gitlab-login giả chờ 30 giây mà dòng `JIG-CLAUDE-GIA` hiện trước khi giả trả export là sai.
  - Giả thoát 1 mà claude giả vẫn chạy là sai.
  - Trong claude giả không thấy GITLAB_LOGIN_EXPIRES (in tên biến, không in giá trị) là sai.

**AC-645 Nút «Open GitLab sign-in» (S)**
- Chỉ hiện khi pane đang ở pha login và uri có origin **đúng** `https://gitlab.devops.systematicfunctions.com`.
- Nút kèm user_code, mở trình duyệt mặc định bằng cầu (POST /ssh/gitlab-mo); cầu kiểm lại origin.
- Ẩn khi login xong, lỗi, hay quá expires_in.
- Falsifiers (mỗi cái hiện nút là sai):
  - `http://gitlab.devops…`
  - `https://gitlab.devops.systematicfunctions.com.evil.io/…`
  - `https://x@gitlab.devops…`
  - `https://gitlab.devops…:8443/…`
  - mốc `jig:gl-` in **sau** khi vào shell (printf OSC 2 trong tab không tmux)
  - POST thẳng tới cầu với host lạ mà /usr/bin/open giả bị gọi

**AC-646 Token không ra khỏi Host, không lên argv, không -g (S, chạy cùng các AC trên)**
- Token không có trong:
  - argv của mọi tiến trình trên Mac hay Host. Đo bằng tmux giả và gitlab-login giả ghi argv, cùng `ps` trong e2e;
  - `show-environment -g` của server `-L jig`;
  - tệp nào dưới `$CAU_SSH_DK`, nhật ký cầu, jig-thao-tac.jsonl, /ssh/trang-thai, trang.
- Không đọc Keychain hay PAT để đẩy lên Host.
- Falsifiers:
  - grep chuỗi token giả trong argv, các tệp và JSON trạng thái mà có là sai.
  - Phiên của prefix Mac khác có GITLAB_LOGIN_TOKEN là sai.
  - keychain.py bị gọi trong luồng này là sai.

**AC-647 Logout khi đóng tab cuối (M)**
- ✕ ở tab cuối và «End on Host» (cả hai đều kill phiên trên Host): trước khi kill, cầu gọi logout (revoke) cho **mỗi token khác nhau** trong các phiên của Mac này, rồi mới kill.
- Detach, Disconnect và hết giờ **không** revoke, vì phiên còn sống để nhận lại (Q1).
- Host không có tmux: Disconnect là tab cuối chết thật, nên cũng revoke.
- Nhật ký cầu ghi `SSH-GITLAB-THOAT host ok|loi`, không ghi token.
- Falsifiers:
  - End on Host mà gitlab-login giả không nhận `logout` là sai.
  - Detach tab cuối mà có logout là sai.
  - ✕ tab không phải tab cuối mà có logout (token còn dùng chung) là sai.
  - Host không trả lời mà End on Host vẫn báo «signed out» là sai.

**AC-648 jig-fork và Workspace (S, chủ yếu là test)**
- Đổi Project hay Workspace không đổi tên phiên và không chạy login lại.
- jig-fork mở Host đã có phiên của Jig thì login riêng, không mượn token của Jig (khác prefix).
- Falsifiers:
  - Sau khi đổi Workspace, `list-sessions` có tên mới là sai.
  - fork đọc được phiên `jig-<mac_id của Jig>-…` là sai.

**AC-649 e2e (M)**
- `man/ssh/tests/e2e_gitlab_login.sh` dùng gitlab-login giả (CAU_GITLAB_LOGIN_LENH, đường tuyệt đối, như CAU_CLAUDE_LENH host_tmux.py:108), export trước khi gọi e2e_thu.sh, nên không sửa e2e_thu.sh.
- Đi các ca:
  - tab 1 login;
  - tab 2 mượn;
  - tab Claude chờ token;
  - Detach rồi mở lại còn hạn;
  - EXPIRES quá khứ thì có chỉ báo;
  - End on Host thì logout;
  - argv sạch.
- Falsifier: đột biến bỏ bước mượn token thì e2e đỏ (giả bị gọi 2 lần).

## 5. Câu hỏi mở

- **Q1** (không biết Q1 của PRD là gì; đây là câu tôi thấy cần chốt). «Đóng tab cuối» là ✕ tab cuối hoặc End on Host, có kill phiên Host. Detach, Disconnect và hết giờ giữ phiên để nhận lại.
  - Khuyên: chỉ revoke khi phiên bị kill.
  - Nếu revoke cả lúc Disconnect thì phiên nhận lại cầm token đã thu hồi mà EXPIRES chưa qua: `status` vẫn báo còn hạn, git báo «Authentication failed». Đó lại chính là «phiên cũ mất login».
- **Q2** Cho dùng `set -g update-environment` thêm GITLAB_LOGIN_* và GIT_CONFIG_* trên server `-L jig` dùng chung không? Đây là danh sách tên, không phải giá trị.
  - Khuyên: có.
  - Không cho thì mỗi tab phải login riêng, vì không còn đường đưa env vào shell do tmux sinh mà không qua argv hay đĩa.
- **Q3** Mượn token khi còn ít nhất bao nhiêu phút? Khuyên 10 phút; dưới mức đó thì login mới.
- **Q4** Tab Claude khi login thất bại: không chạy claude, hay hỏi «Start Claude without GitLab»? Khuyên: không chạy, để dòng hướng dẫn.
- **Q5** Định dạng stderr của gitlab-login (link nào, verification_uri hay _complete; mã in thế nào) do admin giữ, có thể đổi.
  - Khuyên: lọc phòng thủ. Không tách được thì không hiện nút, link vẫn hiện trong terminal.
  - Cần một mẫu stderr thật (không có token) để viết giả.
- **Q6** «Đổi Workspace làm mất login»: mã không đổi tên phiên theo Workspace. Xin bước tái hiện, hoặc chấp nhận AC-648 chỉ là test chặn hồi quy.
- **Q7** Phiên login tay (người dùng tự eval trong shell): Jig không thấy EXPIRES của shell đó (chỉ thấy env của phiên tmux). Chấp nhận không có chỉ báo hết hạn cho ca này? Khuyên: chấp nhận.

## 6. Cỡ và phạm vi

- **Tổng: L.** host_tmux.py (script Host thêm pha login, mượn token, mốc), mac_tmux.py, sessions.py (logout trước kill), workspace hay tệp công tắc, pty.py (móc mốc gl), sh.js (công tắc, chỉ báo, nút), route mới trong man/ssh/cau/__init__.py, test py/cjs, e2e mới.
- **Lõi:** không cần. Route nằm trong man/ssh. Mở URL bằng /usr/bin/open từ cầu như argo_sso. LSEnvironment của fork đã đủ.
- **Chủ khác:** không bắt buộc. Muốn hiện SSH-GITLAB-* ở màn Activity thì cần lõi (STATUS_KIND) và vo (HD_TT); khuyên chỉ ghi nhật ký cầu. Setup không đụng.
- **Stack:** không thêm gì. Dùng tmux, sh, awk, python có sẵn.
