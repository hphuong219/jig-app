# Vận hành

## Cổng, test, shield
- 2026-12-08 Ở jig-app không có ../shield/chu.py; dùng `python3 ../factory-agent/shield/chu.py ai|kiem --goc .`.
- 2026-12-08 [AC-355..394] Chỉ khai đơn vị vào units.toml lúc giao LÀM (chờ ở units-cho.toml); khai sớm làm P-FIT-J-DO đỏ, guard_commit chặn (thay bản 02-12).
- 2026-12-08 Receipt chỉ ghi tệp test có chấm mã AC; test giao chủ qua man/*/tests/TESTS và tests/LOI (tests/** ở ngoài chu.toml).
- 2026-12-14 sj_dau báo «e2e chưa chạy» cho tests/*.sh dù chạy thật: mac.py chỉ ghi biên bản cho tests/e2e_*.
- 2026-12-15 Hook guard_chu chỉ nhận nhãn XÉT / LÀM MỘT AC; không gọi chủ kiểu LẬP PLAN được, lead tự lập Plan từ báo cáo XÉT.
- 2026-12-02 Bộ quét route mồ côi bằng chuỗi bỏ sót ui/chung.js (nạp qua __CHUNG__) và Swift appendingPathComponent.

## Git, mã, PR
- 2026-12-14 Danh tính commit jig-app: `git -c user.name="Hoàng Phương" -c user.email=77042020+hphuong219@users.noreply.github.com` (thay bản 03-12).
- 2026-12-03 Global git của máy là người khác, factory-agent dùng email nội bộ: không để lọt vào jig-app.
- 2026-12-03 Hook guard_commit chặn cả `git merge` không có -m mã đơn vị.
- 2026-12-14 Cấp mã AC/FR: kiểm `git log --all` và origin/main trước (main local có thể cũ; AC-362..367 suýt trùng).
- 2026-12-14 `v2.2.0` vừa là tag vừa là nhánh → dùng refs/tags/.
- 2026-12-03 Trước khi đẩy thêm vào PR, kiểm PR còn mở (PR #8 bị squash trước khi lead đẩy xong → phải mở PR #9).

## Phiên và tiến trình
- 2026-12-02 Phiên LÀM từng để vòng `until ! pgrep -f "<lệnh>"` tự khớp chính nó (lặp ~3 giờ); dặn chủ dùng run_in_background.

## Máy Mac
- 2026-12-02 Mac có node 26, python 3.14 qua login shell (zsh -lc).
- 2026-12-02 [?] Mac có 2 ws chứa Project classforme: e1c39cf9 «CFM» (PROD=aeh-prod-saas), cc346573 «ACN» (chưa gán PROD); người dùng hay nhầm.

## Phát hành
- 2026-12-22 Khoá ký chỉ mở được qua terminal: Authority tự chạy ./phat-hanh.sh; lead tag, push tag, tải tệp lên bản draft, rồi đặt Latest.
- 2026-12-22 Dặn Authority «đợi báo rồi mới chạy»; so bản dựng với cây đã commit trước khi tag (2.4.5 từng dựng nhầm mã chưa QC).
- 2026-12-23 Trước check dài: `make check-tinh`, tests/bat_bien.py, tests/ranh_gioi.py; một bản chỉ một lượt check dài.
- 2026-12-23 Thêm AC sau khi bump VERSION → hỏi Authority «ra ngay hay chờ», kèm giờ mới.
- 2026-12-22 Cổng `sj_dau.py phat-hanh` phải kèm `--tu <commit squash của bản trước trên main>`.
- 2026-12-22 sj_dau đòi FR là tiêu đề `### FR-n` và unit có `title`; tiêu đề commit ghi rời từng mã AC.
- 2026-12-23 Repo chỉ cho squash merge → nhánh sau cắt từ main mới; commit cũ không còn là tổ tiên của HEAD.
- 2026-12-15 guard_commit bắt cả chữ «commit» trong heredoc của lệnh Bash → ghi tệp đó bằng Write.
- 2026-12-22 FR-320..323 đã bị nhánh feat/theme-autumn dùng: cấp mã phải xem cả nhánh remote.
