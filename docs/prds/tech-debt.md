# Tech-debt Jig

Lead giữ. Mỗi mục: mã gợi ý, chủ đề xuất, nguồn, cỡ. Mở thành AC khi Authority chọn làm.
Cập nhật 2026-12-22: đợt 1 xong AC-737..746, 748, 750 (release/2.4.4). Chờ Authority: AC-747 SSH env, việc nhỏ QC (bo_do, 2 test chập chờn, AC-128/129 retired), S-6, AC-C2 gỡ route Waiting (PRD).

## Công cụ cổng (sau khi bỏ máy .203)
| Mục | Chủ đề xuất | Nguồn | Cỡ |
|---|---|---|---|
| AC-737: `.sas-jig/shield/mac.py` chạy e2e tại chỗ khi đang ở Mac (không ssh tailscale), vẫn ghi biên bản; sửa biên lai AC-717 theo đó | qc (hoặc loi) | mac.py:2,27 giả định chạy từ .203 | S |
| Giao chủ ba tệp mồ côi `.sas-jig/shield/mac.py`, `.sas-jig/sword/sj_dau.py`, `.sas-jig/shield/bo_do.py` → sửa chu.toml, `chu.py sinh` | Authority chọn (đề xuất qc) | chu kiem | — |
| Biên bản e2e AC-732 (`tests/e2e_sm_sso_that_mac.sh`) — chạy sau AC-737 | qc | qc/AC-732.md | — |
| Receipt AC-717 đỏ do môi trường (e2e Mac từ xa) | qc | qc/check.md | — |
| AC-736 kéo rộng: từ mốc 2.4.3 cổng phat-hanh kéo 115 đơn vị (60 ✗ e2e) vì tệp chung trong scope (`app/main.swift`, `cau/runner.py`, `Makefile`, `CHANGELOG.md`); cân bỏ `Makefile`, `CHANGELOG.md` khỏi «tệp nguồn». Từ mốc 2.4.4 kéo 0 | qc | qc/AC-736.md | S |
| `bo_do.py` TEP_DO bỏ sót receipt `man/<màn>/tests/x.py` (P-FIT-J-DO) | qc | trí nhớ lead 2026-12-02 | S |

## Còn lại từ review 2.4.4 (review/tong-hop.md)
| Mục | Chủ | Cỡ |
|---|---|---|
| C-P1: MR vừa merge hiện lại ở Waiting tới 45 s (`cho.js:112`) | cho | S |
| Jenkins lượt nền: một job 403 tạm ngừng cả cụm 15 phút (`jenkins_cfm.py:162-163`) — Authority chọn hành vi | jenkins | S |
| S-2: `sso._sts_bay` không gỡ khi ngoại lệ (`sso.py:155-164`) | secret | S |
| Drawer Why? hiện «cannot delete» của token cũ tới 10 s — đăng nhập/dán token không bỏ `argo-why:*` (chạm setup) | argo + setup | S |
| Nhánh `probe` giả trong `tests/e2e_gop_cau.sh` (AC-516) | jenkins | S |
| PRD gom single-flight + thế hệ về `cau/dem.py` (≥6 bản ở các màn) | loi | L |
| Mức nhẹ: loi R-3..R-8; setup P1 tệp tạm LAN, P2 Save chờ lượt nền, P3 mã chết; secret S-4..S-7; jenkins P2..P5, G1 chữ AC-692; git P2 phép đo E-G1, P3; cho P2..P7 | theo review/<chủ>.md | S |
| `tests/cum_prod.py:233` «trigger chạy thử» nói quá điều test kiểm | jenkins/qc | S |

## Kiểm tay chưa làm cho 2.4.4 (Authority bỏ qua khi phát hành)
- e2e Mac: Git E-G1, Setup E-K8, Argo, Jenkins, Secrets PROD giả, Waiting 4 bước Merge, AC-501, AC-717.
- `make loi-jenkins-argo` (>10 phút).
- AC-732 điều kiện (b): AWS thật có từ chối refreshToken dùng lần hai không (bước đo ở ban-giao/AC-732.md).

## Nợ cũ còn mở
- ssh (S): bộ hẹn `script_timer` (`man/ssh/cau/mac_tmux.py`), lượt `hen` đọc mốc hỏng cả hai lần thì thoát, chuỗi hẹn đứt, Phiên không tự đóng. Có từ trước AC-768 (trước đó hỏng một lần là đứt). Sửa: hẹn lại thay vì thoát.
- QC: `tests/e2e_tach.sh` tìm `#ssh-khung` của trang 1.22 nên hỏng sẵn (FR-90 không có e2e WebKit chạy được); có kịch bản nháp 9/9 ở lượt AC-765 vòng 2, cần đưa vào repo. `tests/ranh_gioi_loi.py` đỏ sẵn 23/24 vì bản chép bỏ `docs/` (setup_proto ENOENT); không nằm trong make check.
- ssh (S): trang cũ `/ssh/cu` vẫn rút ngắn hạn Phiên không hỏi (`man/ssh/trang/js/lenh-shell.js:102`); hết hạn lúc Jig đã thoát thì không có dải lý do (AC-765, bàn giao AC-764-767).
- loi + ssh (M): Upload Folder tải cả tệp ẩn (PRD upload-folder, mục «Thu hẹp»).
- loi (S, chờ Authority): `build-app.sh:74-75` thiếu `NSLocalNetworkUsageDescription`, hộp Local Network không nói lý do (XÉT 2026-12-22).
- ssh (S, chờ Authority): ssh thoát 255 tới Host cùng mạng con thì `man/ssh/cau/terminal.py:77` chưa gợi ý kiểm Privacy & Security > Local Network (câu «có thể», vì không phân biệt được với Host tắt).
- QC: bộ lái `tests/e2e_cua_so_ws_mac.sh` không dịch (SPUUpdater giả ở `wk_cua_so_ws.swift:100` thiếu `sessionInProgress`, `canCheckForUpdates`); hỏng sẵn trên HEAD (qc/AC-762.md). Chú thích main.swift:1734 còn tên `bang_chon_mac.sh` (loi).
- AC-667 (SSH): token từ «Sign in again» vào env phiên, End on Host thu hồi được.
- ~~Waiting: approve từ Waiting thiếu `gl.drop_pages()`~~ Hết 2026-12-22: Waiting không còn Approve MR; Close `mr.py:38`, Merge `mr.py:87` có drop_pages (tech-debt/xet/jig-svc-cho.md).
- ~~Toast đã đóng còn trong DOM 220 ms, ppToast coi như còn hiện (vo).~~ Hết 2026-12-22: f0cdf8e (AC-368) gỡ ppToast; CAM368 cấm quay lại (tech-debt/xet/jig-svc-vo.md).
- Route chết sau Midnight: `/thay-doi` + bí danh `/cho-duyet`, `/duyet*` (cho) — AC-C2 cỡ M, chạm loi/qc/jenkins, cần thu hồi Q-F (tech-debt/xet/jig-svc-cho.md). `/phien-prod/ve-thap` đã gỡ ở AC-367 (bo_vai.py chặn).
- Test chập chờn: `tests/ssh_giu.py`, `tests/argo_log.py`; `tests/tach_cau.py` đỏ (mốc b1f37e6 không có); `pty_cau` AC-186 dưới bash 3.2.
- Nợ test Midnight: AC-197/200/202, AC-207, FR-107, FR-110.
- Skill Jenkins `token()` gọi `tokens()` trong pool khi chưa có devops.env và key không ở biến → tạo devops.env mẫu (có từ trước AC-743). Sửa phải đụng skill (D-131) — Authority quyết (tech-debt/ban-giao/AC-743.md).
- 2026-12-23 [AC-769] SSH Preview: tệp .md lặp rất nhiều chú thích HTML (`a<!--x-->` 20.000 lần, 176 KB) làm màn đứng 1–3 giây, chậm bậc hai ở bước WebKit phân tích HTML, có sẵn từ trước 2.4.7. Cỡ S, jig-svc-ssh.
- 2026-12-23 [AC-769] SSH Preview: link Markdown thường `[x](https://…)` không có target nên bấm không mở ra trình duyệt; heading không có id nên mục lục `#…` không nhảy. Có sẵn từ trước. Cỡ S, jig-svc-ssh.
- 2026-12-23 [AC-770] Compare: gặp lời gọi có tên giống key env mà không nhận ra hàm thì hiện «có thể là env, chưa nhận ra», thay vì im lặng bỏ qua. Authority chọn để sau 2.4.7. jig-svc-secret.
- 2026-12-23 [AC-771] Compare còn sót 3 key của marketplace-web: MKT_TEMP_STORE_ROUTE, MARKETPLACE_S9_GALLERY_MAX_ITEMS, MARKETPLACE_S9_GALLERY_MAX_VIDEOS (kiểu đọc khác). jig-svc-secret.
- 2026-12-23 [cổng] `.sas-jig/shield/mac.py` tep_giao chỉ đọc dòng `cp` của build-app.sh, không thấy man/ và nguon/ (chép bằng rsync): e2e chạy trước khi đổi man/ vẫn báo «khớp mã». `phat-hanh` phải dùng `--tu <commit squash bản trước trên main>`. jig-svc-qc.
