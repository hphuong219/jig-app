# Cấu hình theo máy: kiểm kê (FR-83, AC-170)

Phương góp ý 17/11: Jig đang lấy nguyên mẫu từ máy Mac của Phương. Giá trị nào dò được thì dò, không dò được thì người dùng nhập ở Setup.
Kiểm kê trên nhánh `jig-cauhinh` (gốc 8618e33), ngày 17/11/2026.

Ghi chú chung
- App mở từ Finder hay launchd có `PATH=/usr/bin:/bin:/usr/sbin:/sbin`. Không có `/opt/homebrew/bin` (Apple Silicon) hay `/usr/local/bin` (Intel).
- Thứ tự dò dùng chung cho mọi công cụ dòng lệnh: biến `CAU_*` → đường người dùng nhập ở Setup → cache `~/.config/fa-cau/cong-cu.json` (chỉ khi tệp còn chạy được) → `PATH` của tiến trình → `/opt/homebrew/bin`, `/usr/local/bin`, `/opt/local/bin`, `~/.local/bin` → login shell `$SHELL -lc 'command -v X'`, hạn 3 s, kết quả ghi cache.
- Mức hỏng: **chặn** = tính năng không dùng được; **lặng** = chạy sai mà không báo; **nhẹ** = chỉ thiếu tiện ích.

## A. Công cụ dòng lệnh

| Giá trị | Chỗ trong mã | Hôm nay lấy từ đâu | Dò tự động | Không dò được: ô ở Setup | Mức hỏng nếu sai |
|---|---|---|---|---|---|
| tmux | `cau/config.py:20` | `CAU_TMUX`, không có thì `/opt/homebrew/bin/tmux` cố định | Được: thứ tự chung | Hàng «tmux», «Not found», ô đường dẫn, nút Check, gợi ý `brew install tmux` | Chặn: màn SSH không mở được terminal, Phiên không giữ được. Mac Intel hỏng ngay |
| ttyd | `cau/ssh/terminal.py:18`, báo lỗi ở `cau/ssh/sessions.py:53` | `CAU_TTYD`, không có thì `/opt/homebrew/bin/ttyd` | Được: thứ tự chung | Hàng «ttyd», như tmux, gợi ý `brew install ttyd` | Chặn: bấm Host báo «ttyd is not installed» dù đã cài ở `/usr/local` |
| node | `cau/argo.py:21` | `CAU_NODE`, không có thì `/opt/homebrew/bin/node` | Được: thứ tự chung, thêm `~/.nvm/versions/node/*/bin`, `~/.volta/bin`, `~/.local/share/mise/shims` | Hàng «node» | Nhẹ: chỉ nút «Dùng cửa sổ riêng» đăng nhập Argo (kèm playwright-core). Đường chính qua app Swift không cần node |
| aws | `cai_dat.py:103` | `CAU_AWS`, không có thì `shutil.which` trong `PATH_ENV` | Được: đã dò trong `PATH_ENV`, chuyển sang bộ dò chung để có login shell và ô nhập | Hàng «aws» | Chặn tab Secret khi aws ở chỗ lạ (pipx, `~/.local/bin`) |
| brew | `cai_dat.py:29` | `CAU_BREW`, không có thì `/opt/homebrew/bin/brew` | Được: `/opt/homebrew/bin/brew` rồi `/usr/local/bin/brew` | Hàng «Homebrew» chỉ hiện, ô nhập có | Chặn nút «Install AWS tools» trên Mac Intel: báo «Homebrew not found» dù có |
| `PATH_ENV` cho tiến trình con | `jig_cfg.py:16`, dùng ở `cau/argo.py:40`, `cau/sm.py:53,586`, `cau/export.py:27`, `cau/project.py:71`, `cai_dat.py:54` | Cố định `/opt/homebrew/bin:/usr/local/bin:` + `PATH` | Được: thêm thư mục của mọi công cụ đã dò (vd aws ở `~/.local/bin`) | Không cần ô riêng: theo các hàng ở trên | Lặng: skill gọi `aws` không thấy, báo lỗi của skill |
| python3 mở cầu | `app/main.swift:37` | Thử `/opt/homebrew/bin/python3`, `/usr/local/bin/python3`, `/usr/bin/python3`, `!` ép mở | Được: `CAU_PYTHON` → đường người dùng nhập (cache chung) → danh sách cũ → `$SHELL -lc 'command -v python3'` hạn 3 s. `/usr/bin/python3` chỉ dùng được khi `xcode-select -p` có | Cầu chưa chạy thì chưa có trang: hộp thoại của app «Python 3 not found», nút «Choose…» (NSOpenPanel) và «Quit». Đường chọn ghi vào cache | Chặn: không có python thì app văng (force unwrap); `/usr/bin/python3` khi chưa có CLT bật hộp cài Xcode |
| ssh | `cau/config.py:21` | `CAU_SSH_BIN`, không có thì `/usr/bin/ssh` | Hệ thống, luôn có trên macOS. Vẫn qua bộ dò để hiện ở Setup | Hàng «ssh», chỉ hiện | Chặn màn SSH, gần như không xảy ra |
| pbcopy, ifconfig, lsof | `cau/ssh/copy_paste.py:19`, `cau/ssh/network.py:23-24` | `CAU_*`, không có thì đường hệ thống | Không cần: đường cố định của macOS | Không có ô | Nhẹ |
| git | `kiem_env.py:660` | `git` trong `PATH` | Chỉ chạy dưới tay người dùng, không qua app | Không có ô | Nhẹ |
| tmux trên Host | `cau/ssh/host_tmux.py:70-118` | `command -v tmux` trên Host | Đã dò trên Host | Không phải máy Mac, không thuộc FR-83 | — |

## B. Ứng dụng và thư mục của người dùng

| Giá trị | Chỗ trong mã | Hôm nay lấy từ đâu | Dò tự động | Không dò được: ô ở Setup | Mức hỏng nếu sai |
|---|---|---|---|---|---|
| Google Chrome.app | `app/main.swift:569-570`, `argo_sso.py:87` | Swift: bundle id `com.google.Chrome` qua NSWorkspace (đúng), rồi `/Applications`, `~/Applications`. Python: chỉ hai thư mục đó | Được: Python dò thêm `mdfind "kMDItemCFBundleIdentifier == 'com.google.Chrome'"` hạn 3 s | Hàng «Google Chrome», chỉ hiện «Not found — Argo opens in your default browser» | Nhẹ: không có Chrome thì `open` mở trình duyệt mặc định; nút tab Chrome không đọc được cookie |
| Hồ sơ Chrome (cookie Argo) | `app/main.swift:626` | Cố định `~/Library/Application Support/Google/Chrome` | Được: có tệp `Local State` thì dùng | Không có ô: thiếu thì app tự rơi về cửa sổ Argo riêng | Nhẹ |
| playwright-core | `cau/argo.py:59`, `argo_login.cjs:6` | `CAU_PLAYWRIGHT`, `node_modules` cạnh cầu, hoặc `~/cfm-bmv/bug-sheet/node_modules/playwright-core` (máy Phương) | Không dò rộng; giữ ba chỗ | Hàng «playwright-core», chỉ hiện | Nhẹ: chỉ đường dự phòng của Argo |
| Thư mục skill (`DEVOPS_TOOL_HOME`, `$SK`) | `jig_cfg.py:13-30`, `build-app.sh:20-28` | `DEVOPS_TOOL_HOME`, `~/Library/Application Support/Jig/devops`, `~/Documents/devops-tool-skill` | Đã dò (AC-60). Bản phát hành đóng skill trong app | Không thêm ô: thiếu skill thì Setup đã báo (`skill: false`) | Chặn Jenkins, Argo, Secret khi bản dựng thiếu skill; đã có báo |
| `~/.ssh/config` | `cau/ssh/machines.py:18` | `CAU_SSH_CONFIG`, không có thì `~/.ssh/config` | Chuẩn của ssh, không đổi | Không có ô | Không có Host thì màn SSH trống, đã có khuôn rỗng |
| `~/.aws/config`, `~/.aws/sso/cache` | `cai_dat.py:143`, `cai_dat.py:283` | `AWS_CONFIG_FILE` hoặc mặc định | Chuẩn của AWS CLI | Không có ô | — |
| Tệp xuất cho màn DevOps factory-agent | `devops_xuat.py:22` | `CAU_DEVOPS_RA`, không có thì `~/cfm-bmv/web-client/devops/devops.json` (máy Phương) | Chỉ hiện mục khi thư mục đó có (`has_receiver`) | Không thêm ô: máy khác không có màn đó, mục tự ẩn | Không hỏng, mục ẩn |
| Nhật ký, tệp mã, khoá app, token Argo | `cau/activity.py:16`, `cau/config.py:17`, `cau/setup.py:19`, `argo_sso.py:28` | `~/Library/Logs`, `~/.config/fa-cau/*`, tạo khi cần | Theo `HOME`, máy nào cũng đúng | Không có ô | — |

## C. Giá trị của tổ chức (không phải của máy)

Các giá trị dưới đây đúng cho mọi người dùng Jig ở AEH, không đổi theo máy. FR-83 không làm ô nhập cho chúng. Phương chốt 18/11: bốn địa chỉ đầu nhập được ở Setup, mục *Organization* (FR-84, AC-171), xem cột cuối.

| Giá trị | Chỗ trong mã | Hôm nay | Đổi được bằng |
|---|---|---|---|
| Jenkins nonprod | `to_chuc.py` (mặc định), dùng ở `du_an.py`, `cai_dat.links()`, skill qua `export_env` | `jenkins.nonprod.tooling.systematicfunctions.com` | Setup *Jenkins URL*; thứ tự: biến `JENKINS_NONPROD_URL` > Setup > dòng `JENKINS_NONPROD_URL` trong `devops.env` > mặc định |
| GitLab | `to_chuc.py`, dùng ở `cai_dat.links()`, skill qua `export_env` | `gitlab.devops.systematicfunctions.com` | Setup *GitLab URL*; thứ tự: biến `GITLAB_URL` > Setup > dòng `GITLAB_URL` trong `devops.env` > mặc định |
| Argo CD | `to_chuc.py`, dùng ở `argo_sso.py`, `cau/argo.py`, `argo_login.cjs` (nhận `ARGO_URL` từ cầu), skill qua `export_env` | `argocd.int.nonprod.tooling.corp.example` | Setup *Argo URL*; thứ tự: biến `ARGO_URL`, `ARGO_NONPROD_URL` > Setup > dòng `ARGO_NONPROD_URL`, `ARGO_URL` trong `devops.env` > mặc định |
| AWS Identity Center | `to_chuc.py`, dùng ở `cai_dat.aws_url()` (sso-session); vùng ở `cai_dat.py` | `identitycenter.amazonaws.com/ssoins-722335c2fecafee3`, vùng `us-east-1`/`ap-southeast-1`, phiên `aeh` | Setup *AWS access portal URL*; thứ tự: biến `AWS_SSO_START_URL` > Setup > dòng cùng tên trong `devops.env` > mặc định. Vùng và tên phiên chưa đổi được |
| Project ClassForMe, nhóm GitLab | `du_an.py:24-29`, `doi_chieu_env.py:33` | `aehtechx/agentic-development/classforme…` | Màn Project thêm project khác (FR-39) |
| Tên user | — | Không thấy tên user nào của Phương trong mã | — |

## Phạm vi AC-170

Làm: A (tmux, ttyd, node, aws, brew, ssh, `PATH_ENV`), python3 ở `app/main.swift`, Chrome.app trong `argo_sso.py`, hàng chỉ-hiện cho Chrome và playwright-core.
Không làm: C (giá trị của tổ chức), hồ sơ Chrome, các đường chuẩn của ssh/AWS.
