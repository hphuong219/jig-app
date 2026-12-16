# Vận hành

## Cổng, test, shield
- 2026-12-08 Ở jig-app không có ../shield/chu.py; dùng `python3 ../factory-agent/shield/chu.py ai|kiem --goc .`.
- 2026-12-08 [AC-355..394] Chỉ khai đơn vị vào units.toml lúc giao LÀM (chờ ở units-cho.toml); khai sớm làm P-FIT-J-DO đỏ, guard_commit chặn (thay bản 02-12).
- 2026-12-08 Receipt chỉ ghi tệp test có chấm mã AC; test giao chủ qua man/*/tests/TESTS và tests/LOI (tests/** ở ngoài chu.toml).
- 2026-12-02 shield check chạy ~4-5 phút.
- 2026-12-02 [test-mac] Từ AC-335 cổng shield check chạy Mac qua `--cmd "bash mac-check.sh <chủ-AC>"` (rsync → ~/jig-check/<nhãn>, zsh -lc make check).
- 2026-12-02 [?] mac-check.sh nằm ở scratchpad phiên 2acffa04, chưa vào repo (không thấy 15-12); nên đưa vào tools/ (chủ loi).
- 2026-12-02 do_1_1_mac và mac.py tự ssh sang Mac, chạy thẳng từ .203.
- 2026-12-14 sj_dau báo «e2e chưa chạy» cho tests/*.sh dù chạy thật: mac.py chỉ ghi biên bản cho tests/e2e_*.
- 2026-12-15 Hook guard_chu chỉ nhận nhãn XÉT / LÀM MỘT AC; không gọi chủ kiểu LẬP PLAN được, lead tự lập Plan từ báo cáo XÉT.
- 2026-12-02 Bộ quét route mồ côi bằng chuỗi bỏ sót ui/chung.js (nạp qua __CHUNG__) và Swift appendingPathComponent.
- 2026-12-02 [?] Test chập chờn trong make check: tests/ssh_giu.py (AC-114), tests/argo_log.py (AC-259, tên log theo phút); chạy lẻ xanh.

## Git, mã, PR
- 2026-12-14 Danh tính commit jig-app: `git -c user.name="Hoàng Phương" -c user.email=77042020+hphuong219@users.noreply.github.com` (thay bản 03-12).
- 2026-12-03 Global git của máy là người khác, factory-agent dùng email nội bộ: không để lọt vào jig-app.
- 2026-12-03 Hook guard_commit chặn cả `git merge` không có -m mã đơn vị.
- 2026-12-14 Cấp mã AC/FR: kiểm `git log --all` và origin/main trước (main local có thể cũ; AC-362..367 suýt trùng).
- 2026-12-14 `v2.2.0` vừa là tag vừa là nhánh → dùng refs/tags/.
- 2026-12-03 filter-branch: dùng `-- nhánh ^main`; khoảng có main làm mất chữ ký, đổi hash.
- 2026-12-03 Trước khi đẩy thêm vào PR, kiểm PR còn mở (PR #8 bị squash trước khi lead đẩy xong → phải mở PR #9).
- 2026-12-03 [?] Hook guard_twin chặn Edit trong jig-app/; classifier không cho lead ghi twin vào context/DECISIONS.md, Authority tự ghi.

## Phiên và tiến trình
- 2026-12-02 Phiên LÀM từng để vòng `until ! pgrep -f "<lệnh>"` tự khớp chính nó (lặp ~3 giờ); dặn chủ dùng run_in_background.

## Máy Mac
- 2026-12-02 Mac có node 26, python 3.14 qua login shell (zsh -lc).
- 2026-12-02 [?] Mac có 2 ws chứa Project classforme: e1c39cf9 «CFM» (PROD=aeh-prod-saas), cc346573 «ACN» (chưa gán PROD); người dùng hay nhầm.
