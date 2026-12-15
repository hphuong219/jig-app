# PRD — Tự đăng nhập GitLab khi mở tab SSH · 2026-12-15

Đầu vào: `yeu-cau.md` (đủ các chốt), `xet/jig-svc-ssh.md` (hiện trạng tệp:dòng, nguyên nhân §2, cơ chế §3), `nguon/gitlab-login-mo-ta.md` (hợp đồng của script `gitlab-login`).

## 1. Mục tiêu và người dùng
- **P-OPS** (personas-jig-2026-11-20) ở màn SSH cả ngày, chạy Claude Code trên Host aeh-cfm. Host dùng chung account nên token GitLab chỉ sống trong env của shell (`eval "$(gitlab-login login)"`, 2 giờ). Hôm nay mỗi tab mới, mỗi tab Claude, mỗi phiên bị kill đều mất login → git trong Claude báo «phiên GitLab hết hạn».
- Mục tiêu: mở tab là có login (mượn của tab anh em hoặc login mới), tab Claude chỉ chạy khi có token, đóng hẳn thì thu hồi — không để token chạm đĩa, argv, nhật ký.

## 2. Quyết định (D-G*)
| Mã | Quyết định | Nguồn |
|---|---|---|
| D-G1 | Login chạy trong shell bọc ngoài của lệnh Host (trong tty của tab, ngoài tmux Host), trước khi tạo/nối phiên; link + mã hiện ngay trong terminal | XÉT §3 |
| D-G2 | Token vào phiên qua `update-environment` đặt **theo phiên** `jig-*` (`set-option -t <phiên>`), không `-g`, không `set-environment -g` | Q2 |
| D-G3 | Mượn token của phiên anh em **cùng prefix** (`show-environment -s -t =<phiên>` qua ống → eval), chỉ khi `GITLAB_LOGIN_EXPIRES` còn ≥ 10 phút; phiên Mac khác (prefix khác, kể cả jig-fork) không bao giờ được đọc | Q3, XÉT §3 |
| D-G4 | Công tắc theo Host «Sign in to GitLab when a terminal opens», mặc định BẬT, lưu `$CAU_SSH_DK/gitlab-login.json` (chỉ `{host:false}`), đổi ở menu tab và menu Host; không đọc/ghi nhãn env, không Setup | Authority |
| D-G5 | Nút «Open GitLab sign-in» kèm user_code từ mốc OSC 2 `jig:gl-…` chỉ nhận trong pha login; trang và cầu đều kiểm `origin === 'https://gitlab.devops.systematicfunctions.com'`, cầu mở bằng `/usr/bin/open` | Authority, XÉT §3 |
| D-G6 | Revoke (`gitlab-login logout`) CHỈ khi phiên Host bị kill: ✕ tab cuối / End on Host; Host không tmux thì Disconnect = tab chết thật → revoke. Detach, Disconnect (có tmux), hết giờ không revoke | Q1 |
| D-G7 | Tab Claude: login thất bại/bỏ → không gõ `claude`, để dòng «Claude was not started: not signed in to GitLab» | Q4 |
| D-G8 | Định dạng stdout/stderr theo `nguon/gitlab-login-mo-ta.md` (stdout chỉ export/unset; thông báo, link, user_code ở stderr); lọc phòng thủ — không tách được thì không có nút, link vẫn hiện trong terminal | Q5 |
| D-G9 | Đổi Workspace/Project không đổi tên phiên (khoá bằng test) | Q6 |
| D-G10 | Login tay trong shell: không chỉ báo hết hạn | Q7 |
| D-G11 | Không sự kiện ở màn Activity; chỉ nhật ký cầu `SSH-GITLAB-*` không token. Không chạm lõi, vo, Setup. Không đẩy PAT Keychain lên Host | Authority |
| D-G12 | e2e dùng gitlab-login giả qua `CAU_GITLAB_LOGIN_LENH` (đường tuyệt đối), không bao giờ chạy `gitlab-login login` thật trong phiên Claude | ràng buộc cứng |

## 3. FR
### FR-301
Màn SSH tự đăng nhập GitLab cho mỗi tab trên Host có `gitlab-login` (công tắc theo Host, mặc định bật): tab mới mượn token còn ≥ 10 phút của phiên anh em cùng Mac hoặc login mới (link + nút «Open GitLab sign-in» đúng host); phiên nhận lại hết hạn có chỉ báo + «Sign in again» (chỉ gõ khi shell rảnh); tab Claude chỉ chạy khi có token; ✕ tab cuối / End on Host thì revoke; token không lên argv, đĩa, nhật ký, trạng thái, không `-g`.

## 4. AC (chi tiết falsifier: `xet/jig-svc-ssh.md` §4)
| AC | Nội dung | Falsifier chính | Cỡ |
|---|---|---|---|
| AC-641 | Công tắc theo Host, mặc định BẬT, `$CAU_SSH_DK/gitlab-login.json` chỉ `{host:false}`, menu tab + menu Host, không nhãn env | Host PROD/DEV mặc định khác BẬT; tắt ở Jig mà jig-fork cũng tắt; tắt rồi tab mới vẫn chạy gitlab-login | S |
| AC-642 | Tab mới: mượn token phiên anh em còn ≥ 10 phút, không thì login trước khi vào shell; Host không có gitlab-login im lặng; Ctrl+C/từ chối/hết 5 phút/lỗi mạng vẫn vào shell kèm dòng nhắc | 3 tab liên tiếp gọi giả 3 lần; `gitlab-login status` ở tab 2 thoát 1; Host không có lệnh mà tab lỗi/chờ; Ctrl+C đóng tab; token còn 9 phút vẫn được mượn | M |
| AC-643 | Phiên nhận lại: còn hạn giữ nguyên; hết hạn/chưa login → chỉ báo «GitLab sign-in expired» + «Sign in again»; bấm thì hỏi Host (FR-90): shell rảnh → gõ đúng `eval "$(gitlab-login login)"`; đang chạy chương trình → câu «Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again», không gõ. Không bao giờ tự gõ khi chưa bấm. Chỉ báo hiện cả ở tab mới (login hỏng, token quá hạn) — Authority duyệt 2026-12-15 | EXPIRES quá khứ không chỉ báo; còn hạn vẫn chỉ báo; bấm khi pane chạy claude giả mà chữ lọt vào; tự gõ khi chưa bấm | M |
| AC-644 | Tab Claude (kể cả Skip Permissions AC-639 và đường không tmux mac_tmux.py:247-273): gõ `claude` chỉ sau mốc login thành công hoặc đã mượn token; thất bại → không gõ, dòng «Claude was not started: not signed in to GitLab». Host không có lệnh `gitlab-login` (hoặc có CLAUDECODE) thì vẫn gõ `claude` như cũ (Authority duyệt 2026-12-15) | Giả chờ 30 s mà `JIG-CLAUDE-GIA` hiện trước export; giả thoát 1 mà claude giả chạy; trong claude giả không thấy tên GITLAB_LOGIN_EXPIRES | M |
| AC-645 | Nút «Open GitLab sign-in» + user_code chỉ ở pha login và origin đúng; POST /ssh/gitlab-mo, cầu kiểm lại; ẩn khi xong/lỗi/quá expires_in | Hiện nút với `http://…`, `…com.evil.io`, `https://x@…`, `:8443`, mốc in sau khi vào shell; POST host lạ mà /usr/bin/open giả bị gọi | S |
| AC-646 | Token không trong argv (Mac, Host), `show-environment -g` của `-L jig`, tệp dưới `$CAU_SSH_DK`, nhật ký cầu, jig-thao-tac.jsonl, /ssh/trang-thai, trang; không gọi keychain.py | grep token giả có trong argv/tệp/JSON; phiên prefix khác có GITLAB_LOGIN_TOKEN; keychain.py bị gọi | S |
| AC-647 | ✕ tab cuối / End on Host: revoke mỗi token khác nhau của các phiên Mac này rồi mới kill; Host không tmux: Disconnect cũng revoke; Detach/Disconnect (tmux)/hết giờ không; nhật ký `SSH-GITLAB-THOAT host ok|loi`. Host không tmux: mỗi tab token riêng, tab chết kiểu nào (✕ không cuối, hết giờ) cũng logout token của nó — Authority duyệt 2026-12-15 | End on Host mà giả không nhận logout; Detach tab cuối có logout; ✕ tab không cuối có logout; Host không trả lời mà báo «signed out» | M |
| AC-648 | Đổi Project/Workspace không đổi tên phiên, không login lại; jig-fork login riêng, không mượn của Jig | Sau đổi Workspace `list-sessions` có tên mới; fork đọc được phiên `jig-<mac_id Jig>-…` | S |
| AC-649 | e2e `man/ssh/tests/e2e_gitlab_login.sh` với gitlab-login giả: tab 1 login, tab 2 mượn, tab Claude chờ token, Detach mở lại còn hạn, EXPIRES quá khứ có chỉ báo, End on Host logout, argv sạch | Đột biến bỏ bước mượn mà e2e xanh (giả gọi 2 lần) | M |
| AC-667 | «Sign in again» (AC-643) login thành công thì `GITLAB_LOGIN_*` và `GIT_CONFIG_*` được ghi vào env của chính phiên đó (`set-environment -t =<phiên>`, không `-g`, không argv), để End on Host / ✕ tab cuối (AC-647) thu hồi được token mới; login hỏng thì env phiên không đổi. Authority chọn 2026-12-15. **NỢ: chưa làm, chưa khai đơn vị (Authority 2026-12-15)** | Sau Sign in again rồi End on Host mà giả không nhận logout token mới; token mới xuất hiện trong argv hoặc `show-environment -g`; login hỏng mà env phiên bị ghi đè | S |

## 5. Màn bị chạm
- **ssh** (chủ duy nhất): man/ssh/cau/{host_tmux.py, mac_tmux.py, sessions.py, workspace.py, __init__.py}, pty (móc mốc gl), man/ssh/trang/sh.js (+css), test py/cjs, e2e mới.
- Không lõi, không vo, không Setup, không đổi stack. Tổng cỡ **L**.

## 6. Vòng 2 — bỏ tự đăng nhập, thay bằng nút (2026-12-15)
Nguồn: `yeu-cau.md` §Vòng 2, `xet/vong2/jig-svc-ssh.md`. Authority chọn theo đề xuất cả Q1–Q6.

### Quyết định vòng 2 (thay D-G1, D-G4, D-G7, D-G10 ở chỗ mâu thuẫn)
| Mã | Quyết định | Nguồn |
|---|---|---|
| D-G13 | Mở tab (thường, Claude, Host không tmux) KHÔNG BAO GIỜ gọi `gitlab-login login` khi người dùng chưa bấm nút | yêu cầu vòng 2 |
| D-G14 | Nút «Sign in to GitLab» (hết hạn: «GitLab sign-in expired» + «Sign in again») chỉ hiện ở tab trên Host có `gitlab-login` mà tab không có token còn hạn. Bấm: cầu hỏi Host (FR-90); shell rảnh → chạy lại lệnh của tab có pha đăng nhập (login ở sh ngoài như D-G1, token vào env **phiên** theo D-G2, respawn); pane bận → câu «Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again», không làm gì. Giá: shell của tab khởi động lại | Q1 = A |
| D-G15 | Tab mới vẫn mượn im lặng token còn ≥ 10 phút của phiên anh em cùng prefix (D-G3); không có thì vào shell ngay, không login | Q2 |
| D-G16 | Bỏ công tắc theo Host (D-G4): gỡ menu, route `POST /ssh/gitlab-login`, khoá `gitlab_tat`; tệp `gitlab-login.json` cũ bị bỏ qua | Q3 |
| D-G17 | Tab Claude/Skip Permissions gõ `claude` ngay như AC-639 (mang token mượn nếu có); bỏ chờ token và dòng «Claude was not started» (thay D-G7) | Q4 |
| D-G18 | (Authority thử tay 2026-12-15: `/oauth/device?user_code=` tự điền ô mã) «Open GitLab sign-in» mở link đã có mã: dùng dòng `verification_uri_complete` gitlab-login in ra nếu origin đúng và `user_code` trong link trùng mã; không có/lệch thì ghép `<verification_uri>?user_code=<mã>`. Cầu + trang vẫn kiểm origin (D-G5) | Q5 |
| D-G19 | Thứ tự: AC-674 trước (S, độc lập), rồi AC-672 → AC-673 → AC-675 | Q6 |

### AC vòng 2
| AC | Nội dung | Falsifier chính | Cỡ |
|---|---|---|---|
| AC-674 | «Open GitLab sign-in» mở link có mã theo D-G18; mã vẫn hiện trên nút | giả in uric mà open giả nhận uri trần; uric có user_code KHÁC mã mà vẫn dùng; uric `https://evil…` mà nút hiện; không uric mà link ghép sai | S |
| AC-672 | Mở tab không tự đăng nhập (D-G13), vẫn mượn im lặng (D-G15); bỏ công tắc (D-G16); tab Claude gõ ngay (D-G17). Test AC-641/642/644 và ssh_claude_nguy.py sửa theo | mở 3 tab trên Host có giả mà giả bị gọi login; có mốc gl-bat-dau khi chưa bấm; còn menu/route công tắc; tab Claude chưa có token mà không gõ `claude` | M |
| AC-673 | Nút «Sign in to GitLab»/«Sign in again» theo D-G14; gộp AC-643; sau login có nút Open (AC-645/674); token vào env phiên nên tab sau mượn được và End on Host thu hồi được (AC-667 hết nợ) | Host không có gitlab-login mà nút hiện; token còn hạn mà nút hiện; gitlab-login chạy khi chưa bấm; bấm khi pane chạy claude giả mà chữ lọt vào; login bằng nút xong tab mới không mượn; End on Host mà giả không nhận logout token mới | M |
| AC-675 | Viết lại e2e `e2e_gitlab_login.sh` theo vòng 2: mở tab không login, bấm nút → login → Open có mã, tab 2 mượn, tab Claude gõ ngay, End on Host logout, argv sạch | đột biến bỏ bước mượn hoặc tự login khi mở tab mà e2e xanh | M |

AC cũ: AC-641 bỏ (D-G16); AC-642, AC-644 sửa theo AC-672; AC-643 gộp vào AC-673; AC-645/646/647/648 giữ; AC-649 thay bằng AC-675; AC-667 tan (D-G14 đưa token vào phiên).
Màn bị chạm: chỉ ssh. Không lõi, không chủ khác, không đổi stack. Tổng **L**.
