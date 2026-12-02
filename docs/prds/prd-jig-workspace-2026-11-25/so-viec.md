# Sổ việc: Workspace, Jig 1.18 → 1.20

Lập 25/11/2026 theo Phương: «làm theo đề xuất của bạn. tạo sổ việc cho 1.18->1.20 rồi e2e lúc phát hành 1.20 thôi». PRD: `prd.md`.

**Luật của sổ**
- Trạng thái: `chờ` · `đang làm` · `mã xong` (đã commit, `make check` và `shield check` rc=0) · `đo xong` (e2e xanh, chỉ có sau W20-9) · `chặn` (ghi lý do).
- `mã xong` **không phải** xong giao diện. Chỉ W20-9 và W20-10 mới cho phép báo xong.
- 1.18 và 1.19 là mốc mã, không đóng gói, không phát hành; `VERSION` giữ 1.17.0 tới W20-11. Phát hành một lần ở 1.20.0.
- Kịch bản e2e viết cùng từng việc, chạy ở W20-9. Không sửa `.shield/units.toml`.
- Mỗi commit tối đa 30 tệp mã, message mang mã AC.

## Trước 1.18
| Mã | Việc | Trạng thái |
|---|---|---|
| W17-1 | Đóng terminal một lần bấm (FR-80): e2e 42/42 xanh, commit `9ca25cc` | đo xong |
| W17-2 | 1.17.0 (FR-126, FR-127, FR-80): phát hành riêng theo Phương 25/11, dựng từ `9ca25cc` (đã xanh 42/42), không gồm mã workspace | xong, `b99a7f1` |
| W0-1 | PRD, sổ việc | mã xong |
| W0-2 | Prototype bấm được, Phương xem | Phương duyệt 25/11 («oke chia sub-agent rồi làm đồng thời đi») |

## 1.18: tạo, chọn, lọc
| Mã | AC | Việc | Tệp chính | Test | Cần | Trạng thái |
|---|---|---|---|---|---|---|
| W18-1 | AC-194 | Kho workspace: đọc, ghi, kiểm, tệp hỏng, Project bị xoá | `cau/workspaces.py` (mới) | `tests/workspace.py` | W0-1 | mã xong |
| W18-2 | AC-194 | Đường cầu `/workspace` (đọc, tạo, sửa, xoá), nhật ký | `cau/workspaces.py`, `cau/server.py`, `cau/activity.py` | `tests/workspace.py` | W18-1 | mã xong |
| W18-2b | AC-194 | Thêm Project từ form workspace: không đổi Project đang dùng, không chờ job | `du_an.py`, `cau/project.py` | `tests/workspace.py` | W18-2 | mã xong |
| W18-3 | AC-195 | `POST /workspace/doi`: khoá, đổi Project, ghi, trả nguyên trạng khi hỏng | `cau/workspaces.py`, `cau/project.py` | `tests/workspace.py` | W18-2 | mã xong |
| W18-4 | AC-196 | Waiting và số đếm theo workspace, *N more*, nguồn ngoài lỗi | `cau/waiting.py` | `tests/workspace.py`, `tests/cho_toi.py` | W18-2 | mã xong |
| W18-5 | AC-197 | Hàng tab Project theo workspace; một Project thì dời Connections, Activity; API nạp lại khi đổi | `cau/trang/chung.js`, trang của từng Công cụ | `tests/workspace.test.cjs` | W18-3, W0-2 | mã xong |
| W18-6 | AC-198 | Ô và menu workspace ở thanh bên, Bảng lệnh, ẩn Công cụ | `shell.html`, `ui/token.css` | `tests/workspace.test.cjs` | W18-3, W0-2 | mã xong |
| W18-7 | AC-199 | Setup › Workspaces, *Add a project…* trong form | `cai_dat.html` | `tests/workspace.test.cjs` | W18-2, W0-2 | mã xong |
| W18-8 | AC-200 | Nhớ riêng từng workspace, không tự vào PROD | `chung.js`, `shell.html` | `tests/workspace.test.cjs` | W18-5, W18-6 | mã xong |
| W18-9 | | Kịch bản `e2e_ws_wk.sh` phần 1.18 (viết, chưa chạy) | `tests/` | | W18-8 | mã xong |

## 1.19: độc lập thật
| Mã | AC | Việc | Tệp chính | Test | Cần | Trạng thái |
|---|---|---|---|---|---|---|
| W19-1 | AC-201 | `du_an.scope`, proxy `SERVICES`, `ENV_ORDER`, `SM_ENV`, `ENV_JENKINS`, `AUTO_APPROVE`; hành vi không đổi | `du_an.py` | `tests/pham_vi.py` | W18-3 | mã xong |
| W19-2 | AC-201 | Rà mọi chỗ mở luồng, tiến trình con, bộ nhớ toàn cục; lập bảng từng chỗ ở PRD | `cau/*.py` | `tests/pham_vi.py` | W19-1 | mã xong |
| W19-3 | AC-202 | Header `X-Jig-Project`: đọc, ghi; đường ghi thiếu hay sai thì từ chối | `cau/server.py`, `chung.js` | `tests/pham_vi.py` | W19-2 | mã xong |
| W19-4 | AC-203 | Bộ đệm và kế hoạch mang Project, so khi gửi (409) | `cau/jenkins.py`, `sm.py`, `argo.py`, `runner.py` | `tests/pham_vi.py` | W19-3 | mã xong |
| W19-5 | AC-204 | Job không khoá việc chuyển, dấu *running*, câu báo nêu Project | `cau/project.py`, `shell.html` | `tests/pham_vi.py`, `workspace.test.cjs` | W19-4 | mã xong |
| W19-6 | AC-205 | Đổi Project, workspace không nạp lại màn khác, không xoá kế hoạch | `chung.js`, `shell.html` | `workspace.test.cjs` | W19-4 | mã xong |
| W19-7 | AC-201 | Hai Project trùng tên repo, 1 000 yêu cầu đồng thời, 0 lẫn (SM-W3) | `tests/` | `tests/pham_vi.py` | W19-4 | mã xong |
| W19-8 | | Kịch bản e2e phần 1.19 (viết, chưa chạy) | `tests/` | | W19-6 | mã xong |

## 1.20: gộp, cửa sổ riêng, phát hành
| Mã | AC | Việc | Tệp chính | Test | Cần | Trạng thái |
|---|---|---|---|---|---|---|
| W20-1 | AC-206 | Đọc gộp Jenkins (Status, Latest builds, History) | `cau/jenkins.py`, `jenkins.js` | `tests/gop.py` | W19-7 | mã xong |
| W20-2 | AC-206 | Đọc gộp Git (Merge requests) | `cau/jenkins.py`, `git.js` | `tests/gop.py` | W19-7 | mã xong |
| W20-3 | AC-206 | Đọc gộp Argo | `cau/argo.py`, `argo.js` | `tests/gop.py` | W19-7 | mã xong |
| W20-4 | AC-207 | Duyệt, merge, Sync: một Project mỗi lần, tên Project ở hộp | trang của từng Công cụ | `tests/gop.test.cjs` | W20-1..3 | mã xong |
| W20-5 | AC-207 | Thanh chọn Project ở Trigger, Tags, Secrets, API | trang của từng Công cụ | `tests/gop.test.cjs` | W20-4 | mã xong |
| W20-6 | AC-208 | Cửa sổ riêng: app, cầu, viền PROD theo cửa sổ | `app/main.swift`, `shell.html` | `tests/workspace.test.cjs` | W19-6 | mã xong |
| W20-12 | AC-209 | Đóng nhiều Tab tệp (FR-138, ngoài Workspace; Phương thêm 25/11 vào 1.20) | `ssh/js/tep.js`, `tabs.js`, `cua-so.js`, `shell.html` | `tests/dong_nhieu_tep.test.cjs` | | mã xong |
| W20-7 | | Kịch bản e2e phần 1.20, có ca hồi quy SM-WC1 (không tạo workspace) | `tests/` | | W20-6 | mã xong |
| W20-8 | | Rà giao diện theo từng phần tử: bảng đối chiếu prototype ‖ app, hai theme | `doi-chieu.md` | | W20-7 | đo xong |
| W20-9 | | **E2E đủ bộ trên Mac** (gồm mọi kịch bản 1.17 → 1.20) | | 42 + mới | W20-8 | đo xong |
| W20-10 | | Sửa ca đỏ, chạy lại, biên bản, shield rc=0 | | | W20-9 | đo xong |
| W20-11 | | `VERSION` 1.20.0, `phat-hanh.sh`, kiểm gói, dọn Mac và .203 | | | W20-10, Phương đồng ý | chờ |

## Cần Phương
Không có câu nào đang chặn.

## Nhật ký
- 25/11: lập sổ. E2e 42/42 cho phần trước 1.18. W18-1 đến W18-4 (phần cầu) mã xong: 45 phép thử, 11 lỗi cài cố ý đều bị bắt. Prototype gửi ở `~/Downloads/Jig-workspace-prototype.html` trên Mac.
- 25/11: Phương xem prototype, hỏi thiếu thêm Project lúc tạo workspace. Thêm vào FR-129, prototype, và phần cầu (W18-2b).
- 25/11: phát hành 1.17.0 (`b99a7f1`). Prototype cập nhật *Add a project…*.
- 25/11: Phương duyệt prototype, cho chia agent. Bốn nhánh cùng lúc: `jig-ws-a` (Khung), `jig-ws-b` (trang), `jig-ws-c` (Setup), `jig-ws-d` (phạm vi Project ở cầu); ranh giới và tên gọi chung ở `hop-dong.md`.
- 25/11: gộp A, B, C, D vào `jig-fr123`, `make check` 739/739. Gộp lộ lỗi trùng tên `wsTu` (trang Setup chết), đã sửa, thêm `tests/ws_ghep.test.cjs`. SM-W3: 1 000 yêu cầu, 0 lẫn. Phương cho làm tiếp đợt 2 (`hop-dong.md` mục 6 đến 11): nhánh a, b, c, d, e. Phương thêm FR-138 (đóng nhiều Tab tệp) vào 1.20, nhánh `jig-ws-g`.
- 25/11: gộp A2, B2, C2, D2, E, G (`0b24f56`, 932/932, shield rc=0). Phương: «gộp xong B2 với D2 thì chạy e2e luôn» nên W20-9 chạy trước W20-8. Không vá 1.17.1 (lỗi Push to AWS và API sửa cùng 1.20). E2e lượt 1: 39/46 xanh, 7 đỏ (`b2_bam`, `cai_dat`, `ma_nho_mac`, `dong_tep_wk`, `vai_wk`, `ws_wk`, `gop_wk`); mỗi ca có kết luận lỗi sản phẩm, kịch bản hay chập chờn.
- 25/11: `make check` từng ghi vào `~/.config/fa-cau/ssh` thật (`ssh_luu.py`, `ssh_cay.py`, `ssh_su_kien.py`); đã chuyển sang thư mục tạm, đo lại bằng móc ghi tệp: 0 lần ghi. Hai tệp `dut-web-hw%1`, `%2` đã xoá theo Phương.
- 26/11: Phương báo ba lỗi thật của 1.17: terminal Move to New Window kẹt ở cửa sổ chính sau Rename; Fill secrets trống sau Fetch (project khác CFM, hay env chưa Compare); Trigger, Status bị 401 sau khi thoát rồi mở lại app (token cũ trong devops.env dùng chung đè token mới ở Keychain). Cả ba sửa trong 1.20 (`edfd7bf`, `d8b63f8`, `f7f1398`, `9f17a9c`), có test tái hiện đỏ trên mã cũ.
- 26/11: W20-8, W20-10: sửa L-01 và 10 lệch mức 2 nặng nhất theo `doi-chieu.md` (f1 `8aaba22`, f2 `6b9cd89`, f3 `9c99ab2`), bốn lệch mức 4 giữ như 1.17; còn lại ghi nợ 1.21. SM-WC1 chấp nhận đúng một đổi có chủ ý ở máy không workspace: Fill hiện đủ field khi chưa Compare (`f94c284`).
- 26/11: W20-9: e2e lượt 2 44/47 (đỏ do kịch bản, đã sửa); lượt 3 trên `7d5289d`: **48/48 xanh**, biên bản ở `.shield/sas-jig/bien-ban/`. `make check` 1004/1004, shield rc=0. W20-11 chờ Phương đồng ý.
- 26/11: việc 1.21 đã có nhánh, chưa gộp: PROD dùng được Fill (FR-139, AC-210, `jig-ws-d`); Compare cho project khác (`jig-ws-a`, `jig-ws-c`, Phương chốt 8 câu); thư mục dữ liệu chung cho mọi máy (FR-140, AC-211, `jig-ws-m` `820d3d1`).
- 27/11: 1.21 gộp vào `jig-fr123`: PROD Fill (FR-139, `688262f`), thư mục dữ liệu chung và skill trong repo `bo-skill/` (FR-140, `3bc4a15`, `24f60b3`), Compare cho Project khác (FR-141 đến FR-146, `b5df880`), nợ giao diện (`6333fd2`, LỆCH 377 → 198); khai AC-194 đến AC-223 trong units.toml. E2e đầy đủ trên `6333fd2`: **51/51 xanh**. Phát hành 1.21.0.
- 27/11: 1.21 trả nợ giao diện Workspace (agent ui, nối lại sau khi .203 khởi động lại 02:10; nhánh `jig-ws-ui`): chữ thân 1.4 như prototype (đo trước trên 18 màn mỗi workspace, chỉ thấp 1 px mỗi dòng), L-04, L-07, L-09, L-11 đến L-17, L-24, L-27, L-28, L-29, L-35 (`c7f512a`, `3fe6f88`, `bd3caf5`, `6630d9d`, `1aa8803`); L-00 xếp và bảy lệch Phương chốt giữ 27/11 thành C-11 đến C-17 (`2681eae`). Lượt đo 27/11: LỆCH 377 → 198, mức 2 173 → 54, mức 3 84 → 5; bảng ở `doi-chieu.md` §8. test node 1 005/1 005, shield (`make check`) rc=0; e2e `ws_wk` (CAY_117) 117/117, `gop_wk` 62/62, `cho_wk` xanh.
