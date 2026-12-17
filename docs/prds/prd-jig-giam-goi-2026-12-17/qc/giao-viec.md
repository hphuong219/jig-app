# Giao việc đầu tiên cho jig-svc-qc — đợt giảm gọi (2026-12-17)

Lead viết. Authority tự chạy QC: `claude --agent jig-svc-qc` trong thư mục `jig-app`, dán một trong hai đề bài dưới.

## Trạng thái cây lúc giao
- Nhánh `release/2.4.4`. 16 AC đã commit (b14aefd … 50fe6d6, dc1f12e), **chưa push**.
- Trong cây, **chưa commit**: AC-503, 690, 691, 692, 506 (Jenkins), 703 (**đang staged trong index**), 700, 699, 702, 701, 516 (Secrets), 707, 706+513, 514, 718, 719 (Argo), 716 (Git), cùng phần sửa neo `tests/jk_argo_loi.py` (phiếu `commit/jk_argo_loi-neo.md` nếu phiên Argo đã ghi xong).
- Phiếu commit từng AC và patch tách tệp chung: `../commit/` (luật ở `../commit/README.md`). Chuỗi Secrets phải commit theo thứ tự 703 → 700 → 699 → 702 → 701 → 516, mỗi phiếu ghi phần cần trừ; Argo 707 → 706 → 514 → 718 → 719; Jenkins 690 → 691 → 692 → 506.
- Lệnh kiểm biên lai từng AC: trường `receipt_cmd` trong `.shield/units.toml`.
- Lead cũng vừa sinh lại `.claude/agents/jig/*.md`, `CLAUDE.md` và sửa `.shield/chu.toml` (thêm `[qc]`). Các tệp này nằm trong hash cây; lead commit chúng ở commit đóng đợt. Chạy check sau khi mọi tệp đã đứng yên.

## Đỏ đã biết (không do đợt này)
- `tests/tach_cau.py`: `git show b1f37e6:…` không có trên máy này.
- Hay chập chờn: `tests/ssh_giu.py`, `tests/argo_log.py` — đỏ thì chạy lại riêng tệp.
- `tests/jk_argo_loi.py` **không** nằm trong `make check` (chỉ kiểm cú pháp ở `check-tinh`); chạy đủ chỉ qua `make loi-jenkins-argo`, > 10 phút.

## Đề bài 1 — chạy cổng
```
Kiểu: LÀM — CHẠY CHECK
Đợt giảm gọi: docs/prds/prd-jig-giam-goi-2026-12-17/. Đọc qc/giao-viec.md.
Chạy receipt từng AC chưa commit (tuần tự, có timeout), test chung tests/pham_vi.py, tests/luong_cau.py, tests/gop.py,
rồi python3 .shield/core/shield.py check một lần. Phân loại mọi ca đỏ, ghi qc/check.md.
Không sửa mã màn, không commit, không đụng index. Check xanh thì không sửa tệp nào nữa và báo lại.
```

## Đề bài 2 — duyệt test và cổng check
```
Kiểu: XÉT — DUYỆT TEST và CHECK
Đợt giảm gọi: docs/prds/prd-jig-giam-goi-2026-12-17/. Đọc qc/giao-viec.md và qc/thoi-gian-test-lead.tsv.
Duyệt test mới/đổi của đợt (git diff 053f9f1 -- tests man/*/tests) và danh sách test của make check.
Ghi docs/qc/duyet-2026-12-17.md và dựng docs/qc/ban-do-test.md.
```

## Điều lead đã thấy (đầu vào cho đề bài 2, cần QC kiểm lại)
- Khoảng 7000 dòng test thêm trong đợt; 27 tệp chính chạy tuần tự hết 230 s, đều xanh (`qc/thoi-gian-test-lead.tsv`).
- Test chậm vì trễ giả bằng `sleep` để chứng minh chạy song song: `waiting_song_song.py` 26 s, `sm_quyen_song_song.py` 25 s, `ke_hoach_song_song.py` 19 s, `sm_boto_song_song.py` 17 s, `gl_lenh.py` 17 s, `argo_token_dem.py` 16 s.
- Test đọc mã nguồn dò chuỗi (gãy khi sửa mã không đổi hành vi): `sm_midnight.py`, `tests/sm_prod.py`, `tests/keychain.py`, `tests/jk_argo_loi.py` (C1 gãy vì AC-691).
- Test thủ tục trong check gây đỏ chéo giữa chủ: `tests/pham_vi.py` (mỗi biến module một dòng tài liệu), `tests/luong_cau.py` (số vi phạm khớp đúng số miễn trừ), biên lai đòi tệp test nhắc mã AC (lead đã sửa receipt AC-695, 699, 718, 719).
- Cùng cơ chế «single-flight + thế hệ» được viết lại ít nhất 6 bản: `runner._Memory`, `board.gen`, `keychain._gen`, `sm_ds._quyen_the_he`/`_remember`, `sso._sts_bay`/`_sts_the_he`, đệm can-i Argo — mỗi bản một bộ test riêng. Đề nghị: một khối chung ở lõi, test một lần.
- `tests/e2e_gop_cau.sh` chưa có nhánh `probe` (AC-516).

## Thêm 2026-12-17 sau xét chéo
- AC-720 (Setup, `man/setup/cau/setup.py` `setup_argo` bỏ đệm `argo-cani`): đã commit, CHƯA có test, chưa có đơn vị trong units.toml (luật P-FIT-J-DO đòi receipt trỏ test có thật). QC viết `man/setup/tests/argo_cani.py` theo bàn giao trong `commit/AC-720.md` (hai Project cho every=True, ca lỗi giữ đệm, hồi quy `_keep_argo_prod`, `forget`); báo lead thêm đơn vị AC-720 kèm receipt.
- `man/secret/tests/sm_xuat_nen.py` ca (e) chỉ quét sm.py, midnight.py: thêm `man/secret/cau/xuat_nen.py` (nơi `_export_bg` nay nằm).
- Receipt đã rút về chỉ test nhắc mã (AC-695, 699, 706, 708, 710, 718, 719); test phụ trước đây đi kèm (cho_duyet, bo_skill, argo_why, argo_sync, argo_lo, keychain) vẫn chạy trong make check.
- `tests/cum_prod.py` check «trigger chạy thử» nói quá: skill giả không có cmd_trigger (Argo xét chéo); đổi tên hoặc thêm điều kiện.
