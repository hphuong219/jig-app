# Jig

App Mac để gom việc hằng ngày: Trigger Jenkins, Fetch Secrets, SSH. Giao diện tiếng Anh. App mở cửa sổ riêng, chạy cầu ở `127.0.0.1:8301` khi mở và tắt khi thoát. Cầu không có đăng nhập, nên không được mở ra LAN.

Tách từ `factory-agent/web-client`. Màn DevOps của factory-agent (cổng 8300) vẫn đọc `devops.json` do dự án này xuất ra, các màn khác không phụ thuộc nhau.

## Màn hình
| Màn | Làm được gì |
|---|---|
| Trigger Jenkins | Bảng trạng thái, trigger, đánh rc-tag, nâng tag chính thức, xem và approve MR, xem app Argo, lịch sử, đăng nhập Argo. Theo project đang chọn |
| Fetch Secrets | Fetch từ AWS, đối chiếu với mã boundary, điền secret, push lên AWS, mở tệp trong Finder |
| Setup | Chọn và thêm project từ link GitLab, mã xác nhận, token GitLab và Jenkins, đăng nhập Argo, cài công cụ AWS, tạo profile SSO |
| SSH | Host từ `~/.ssh/config`, tối đa 6 phiên, mỗi phiên tối đa 6 tab terminal, duyệt thư mục ở menu trái, sửa tệp, mở nhanh tệp, tìm trong thư mục, tải lên và tải về. Host có tmux thì chương trình trong terminal chạy tiếp khi đứt kết nối, Disconnect hay đóng app; End on Host để tắt hẳn |

## Tệp
| Tệp | Vai trò |
|---|---|
| `devops_cau.py` · `cau/` | Cầu HTTP và ba trang `/jenkins`, `/secret`, `/ssh`. `devops_cau.py` là vỏ (app và test vẫn gọi tên này), mã ở gói `cau/`: `config`, `server` (mọi tuyến đường), `pages` (ghép trang), `jenkins`, `sm`, `argo`, `setup`, `project`, `api`, `ssh/*`. Trang Jenkins, Secret ở `cau/trang/`. Bảng tên → module và phép chứng minh tách không đổi hành vi: `tests/tach_cau.py` (ADR-2) |
| `app/main.swift` · `app/icon.swift` · `build-app.sh` | App native WKWebView: chạy và tắt cầu, tải về, chọn tệp, menu, biểu tượng |
| `shell.html` | Trang chính `/`: thanh icon và thanh bên, nhúng ba trang trên cùng origin, nói chuyện với `/ssh` qua `postMessage` |
| `ssh/` | HTML, CSS, JS của trang `/ssh`. Cầu ghép ba tệp lúc khởi động, sửa thì khởi động lại cầu |
| `ui/` | Token và component dùng chung, cầu nhúng vào mọi trang. Xem `ui/README.md`, trang tham khảo ở `/ui/mau` trên cầu thử |
| `jig_cfg.py` · `jig_move.py` | Chỗ đặt dữ liệu và skill: mọi máy dùng `~/Library/Application Support/Jig/devops` và skill trong app; máy còn `~/Documents/devops-tool-skill` được chép sang một lần (FR-140) |
| `bo-skill/` | Mã ba skill Jenkins, Argo, AWS SM (bản của gói 1.20.0, cùng sha256). `build-app.sh` chép vào app ở `Resources/cau/skills`; chạy từ mã nguồn thì cầu không có skill |
| `du_an.py` | Project là dữ liệu: repo, đường job, repo GitLab, tag AWS. ClassForMe là project có sẵn, project khác lưu ở `<gốc>/du-an.json` |
| `cai_dat.py` · `cai_dat.html` | Logic và trang Setup |
| `jenkins_cfm.py` | Bọc skill Jenkins: job của project, bảng trạng thái, rc-tag, dò job từ link GitLab |
| `doi_chieu_env.py` · `kiem_env.py` | Đối chiếu env trong mã boundary với secret. `kiem_env.py` chép từ `factory-agent/scripts/cfm-env` |
| `devops_xuat.py` | Xuất `devops.json` cho màn DevOps ở 8300, đường ra đổi bằng `CAU_DEVOPS_RA` |
| `argo_sso.py` · `argo_token.py` · `argo_login.cjs` | Đăng nhập Argo. `argo_login.cjs` là đường dự phòng, cần `playwright-core` |
| `ssh_cm/` · `ssh_cm.js` | Nguồn và bản đóng gói CodeMirror 6. Dựng lại trên Mac: `cd ssh_cm && npm ci --ignore-scripts && npm run dung` |

## Cài và triển khai
- Người dùng: cài DMG, `brew install python tmux awscli`, mở Setup. Từ FR-89 terminal chạy bằng PTY của cầu; `ttyd` chỉ cần khi lui về bằng `CAU_TERM=ttyd`. Không cần folder skill, không cần Terminal.
- Dựng app: Command Line Tools (`swiftc`), Python 3. `build-app.sh` chép mã skill từ `bo-skill/` vào app theo đuôi tệp, `phat-hanh.sh` từ chối bản không có skill hoặc có tệp secret.
- Từ `.203`: `./deploy.sh` đẩy mã sang `~/cfm-devops-console`, dựng app và chép vào `/Applications`. App đang mở thì thoát rồi mở lại.
- Trên Mac: `./build-app.sh` chỉ dựng ở `build/`, thêm `--cai` để chép vào `/Applications`.
- Mở app lần đầu: nếu dịch vụ cũ `fa.cau-jenkins` còn giữ cổng 8301, app hỏi trước khi gỡ. macOS hỏi quyền đọc Documents, và hỏi lại sau mỗi lần dựng vì app ký ad-hoc.
- Đặt mã xác nhận ở màn Setup.
- Đóng cửa sổ chỉ ẩn app, cầu và việc Jenkins vẫn chạy. Cmd+Q thoát hẳn, có cảnh báo nếu còn tệp chưa lưu, terminal hoặc việc Jenkins.

## Dữ liệu
`~/.config/fa-cau/`: mã xác nhận, token Argo, kết quả đối chiếu, socket SSH. Nhật ký: `~/Library/Logs/fa-cau-jenkins.log`. Secret nằm trong skill, không nằm trong dự án này.

## Luật an toàn
- Không in, chép hay commit value secret, `devops.env`, token. Nhật ký chỉ ghi tên key, đường dẫn, cỡ tệp.
- Fetch, push, trigger, đánh tag, approve MR cần người dùng tự nhập mã xác nhận.
- Cầu chỉ nghe `127.0.0.1`. POST phải có Origin của cầu và Content-Type JSON. Trang khác không nhúng được.
- Terminal nói WebSocket `/ssh/pty` với chính cầu, cần cookie phiên và Origin của cầu. Ở cờ lui `CAU_TERM=ttyd`: `ttyd` chỉ bật khi mở phiên, ở `127.0.0.1:8303-8308`, đường dẫn ngẫu nhiên, tự tắt sau 4 giờ.
- Trên Host, Jig chỉ dùng tmux có sẵn với socket riêng `-L jig` và không đọc `~/.tmux.conf`. Phiên mang mã của Mac (`~/.config/fa-cau/may-id`), Jig chỉ nhận và tắt phiên của chính Mac này. Phiên chạy tiếp sau Disconnect và mốc 4 giờ cho tới khi đóng tab, End on Host, hay thoát shell. Tắt bằng `CAU_SSH_GIU=0`.

## BMV

Dự án dùng BMV bản chép ở `.bmv/`, nguồn gốc ở `factory-agent/bmv/`. Sổ đơn vị: `.bmv/units.toml`, mỗi đơn vị có `receipt_cmd` chạy được.

```bash
make check                              # cú pháp, bất biến AD, test AC. Chạy được trên .203, không cần trình duyệt
make check CHECK_J=1                    # AC-687: test chạy song song (mặc định nproc/2, tối đa 8); CHECK_J=1 là tuần tự, thêm -k để chạy hết rồi báo
sh tools/cong-cu.sh                     # một lần mỗi máy: Biome 2.6.4 và esbuild 0.28.2 ghim sha512, đặt ở ~/.local/bin (make check cần)
make fmt                                # định dạng JS màn SSH (ssh/js/*.js) bằng Biome; make check kiểm lại
python3 .bmv/core/bmv.py check --round 1   # như trên và ghi CHECK.json, hook đòi tệp này trước khi commit
python3 .bmv/core/bmv.py next --round 1    # đơn vị còn thiếu biên lai nào
```

Kịch bản bấm thật `tests/e2e_ssh.cjs`, `tests/e2e_khung.cjs`, `tests/e2e_moi.cjs` và `tests/e2e_gon.cjs` chạy trên Mac với Chrome headless, nhắm cầu thử cổng 8311 (`T=<thư mục thử> node tests/e2e_ssh.cjs`, tương tự với tệp còn lại), không nằm trong `make check`. Không trỏ vào cầu thật 8301.

Commit phải mang mã đơn vị, ví dụ `AC-1: ...`. Bộ dò catalog và fitness của BMV viết cho Go và Postgres, nên kết quả sạch ở đây không chứng minh gì cho Python, JS, Swift. Thêm bề mặt mới thì thêm đơn vị và phép đo vào `tests/`.

## Đóng góp và phát hành
Báo lỗi, đề xuất: mở issue theo mẫu. Quy trình branch, PR, CI, phát hành: [CONTRIBUTING.md](CONTRIBUTING.md). Lỗi bảo mật: [SECURITY.md](SECURITY.md). Thay đổi theo phiên bản: [CHANGELOG.md](CHANGELOG.md).
