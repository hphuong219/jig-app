# CHẠY CHECK — đợt tech-debt 2026-12-22

- Nhánh: release/2.4.4, HEAD 0e6ce22 (AC-737..746, 748, 750 đã commit).
- Máy: Mac, cây chính /Users/phuonglh/jig-app (.203 không còn).
- Trước khi chạy: không phiên con nào sửa cây; không tiến trình test sót (chỉ cầu của Jig.app đã cài đang chạy).
  Cây khác HEAD chỉ ở trí nhớ agent và .shield/pack/1/OPEN.md, TOUCHED.md.
- Lệnh: `python3 .shield/core/shield.py check` (một lần; shield gọi `make check` = check-tinh rồi check-song).

## Kết quả
Tệp này ghi TRƯỚC khi chạy check: hash cây gồm cả docs/ và .claude/agent-memory, ghi sau check thì hash lệch lúc commit.
Kết quả chính thức (exit, thời gian, hash cây) nằm ở `.shield/pack/1/CHECK.json`; ts phải sau 0e6ce22.
Nếu check đỏ, mục dưới được bổ sung với danh sách đỏ và phân loại, rồi phải chạy lại check.

## Lần 1 — 2026-12-22 09:09 (+07), HEAD 0e6ce22 — ĐỎ
- `make check` exit 2, 721 s (CHECK.json ts 2026-12-22T02:21:29Z, tree 0b335e32…). Mac make 3.81, -j1.
- Mọi đích trong KT xanh trừ đích cuối `kt/sas-jig-do` (make dừng ở đây, nhưng nó là đích cuối nên không test nào bị bỏ chạy).
  node-man: 993 test, 839 pass, 0 fail, 154 skip.

### Đỏ duy nhất — do đợt này, AC-746
- `python3 .sas-jig/shield/do.py .` → `ĐỎ P-FIT-J-DO: .shield/units.toml:5702: AC-746: receipt_cmd không chạy tệp test nào và không có phép kiểm`.
- Nguồn: [[unit]] AC-746 thêm ở commit 2267f3c; receipt_cmd (units.toml:5709) là `grep -q … SECURITY.md && grep -q …` — luật
  `.sas-jig/shield/bo_do.py:136-139` đòi receipt trỏ tệp tests/… hay có chữ assert/kiem/test.
- Tất định: chạy lẻ do.py lại đỏ đúng ca này (exit 1). Không phải chập chờn, không có từ trước (đơn vị mới của đợt).
- Chủ: units.toml do jig-lead giữ (AC-746 chủ jig-svc-loi, AC tài liệu). Không phải mã màn, không phải test của QC.
- Đề xuất sửa (giữ nguyên phép đo): `receipt_cmd = "python3 -c \"t=open('SECURITY.md',encoding='utf-8').read(); assert 'PYTHONPYCACHEPREFIX' in t and 'Rủi ro đã biết và chấp nhận' in t; print('ok AC-746')\""`.
  Falsifier giữ nguyên (SECURITY.md ở 64ba2b9 → assert đỏ).

### Nhắc (không chặn)
- P-JG-TIMEOUT-1 11 chỗ, P-J-READ-ERR-1 2 chỗ (man/ssh/trang/js), P-FIT-J-DO-NGUOC 22 (e2e cũ chấm AC không khai) — có từ trước.

### Ghi chú cây
- Trong lúc check chạy, docs/prds/tech-debt.md bị sửa (dòng «Cập nhật 2026-12-22…», không phải QC). Cây lúc commit phải là cây của lần check sau.
- Sau khi sửa units.toml phải chạy lại `shield.py check` (lần 2).
