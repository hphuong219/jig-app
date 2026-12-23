# QC CHẠY CHECK — đợt giảm gọi + review 2.4.4 (2026-12-21, jig-svc-qc)

Cây: `release/2.4.4`, đầu `1e94ce1`. Máy: Mac của Authority (make 3.x → check-song chạy -j1).
Bản nháp, log: `<scratchpad>/check-2026-12-21/` (chay.py, ket_qua.tsv, log_<AC>.txt, shield_check.txt).

**Tệp này ghi TRƯỚC `shield check`** (hash cây gồm mọi tệp, kể cả tệp này và `.claude/agent-memory/**`): sửa nó sau check là CHECK.json không còn khớp.
Kết quả `shield check` nằm ở `.shield/pack/1/CHECK.json` và trong báo cáo cho lead; lead chép vào mục cuối sau khi commit.

## Cây lúc chạy (chưa commit)
| Tệp | Ai | Xét |
|---|---|---|
| `man/ssh/tests/ssh_gitlab_login.py` | không rõ (có lẽ phiên QC CHECK trước) | **Giữ.** Đúng. Test viết trên .203 (Linux) truyền `"/srv"` làm thư mục tab; Mac không có `/srv` → `cd` hỏng, lệnh Host in «Jig could not open this folder.» và 41 ca AC-642/644/645/674 đỏ giả (make check 03:14Z). Bản sửa dùng `TMP/srv` có thật; so khớp vẫn như cũ. Đỏ có sẵn, không do đợt: `man/ssh/cau`, `nguon/ssh` không đổi từ 053f9f1; câu «could not open» và `"/srv"` có từ 2.0.1/2.4.1. |
| `man/secret/tests/doi_chieu_song_song.py` | như trên | **Giữ.** Đúng. Tiến trình cha lấy `SERVICES` theo Project thật của máy (Mac này có `mock-service`), tiến trình con chạy với HOME tạm → cha đòi repo con không biết, ca «12 repo đều có mã» đỏ (receipt AC-704 đỏ ở phiên trước). Bản sửa đặt HOME, DEVOPS_TOOL_HOME, CAU_TO_CHUC_TEP, CAU_MA_TEP của cha trùng con trước khi nạp devops_cau. Receipt AC-704 nay xanh 5,0 s. |
| `man/setup/tests/argo_cani.py` | jig-svc-qc (phiên này) | Sửa ca đỏ `tests/ranh_gioi.py` (xem dưới). |
| `tests/check_song.py` | jig-svc-qc (phiên này) | Sửa ca đỏ AC-687 trên make 3.81 (xem dưới). |
| `docs/qc/ban-do-test.md` | jig-svc-qc | dòng argo_cani.py |
| `.claude/agent-memory/jig-svc-qc/{bay,thu,MEMORY,nhat-ky}.md` | jig-svc-qc | trí nhớ, ghi trước check |
| `.claude/agent-memory/jig-lead/nhat-ky.md` | jig-lead | có sẵn lúc chạy; lead đừng sửa thêm trước khi commit (vào hash cây) |

Cả bốn tệp test sửa là test (vai QC), không đụng mã màn. Commit cùng commit đóng đợt; mã AC gợi ý: AC-720 (argo_cani), AC-704 (doi_chieu), AC-714 (ssh_gitlab_login), AC-687 (check_song).

## Ca đỏ mới: tests/ranh_gioi.py (AC-313, FR-215)
- Lỗi: `man/setup/tests/argo_cani.py:41` nạp `man.argo.cau.argo` — màn setup nạp mã màn argo. Luật ranh giới áp cả `man/<màn>/tests`.
- Phân loại: **lỗi thật, do đợt, của QC** (test AC-720 do jig-svc-qc viết ở 2d87e0e). Không phải mã màn.
- Sửa (phiên này): bỏ import Argo; đặt và đọc mục can-i thẳng ở khoá runner `"argo-cani"` (`runner.counter_lock`, theo Project) — hợp đồng chung Setup↔Argo.
  Phía Argo (bỏ khoá ấy thì `can_i_get` trả None, `delete_buffer(..., every=True)`) đã kiểm ở `man/argo/tests/argo_cani_luot.py` (AC-734).
- Falsifier lại (bản nháp `check-2026-12-21/fals720`): bỏ dòng `runner.delete_buffer("argo-cani", every=True)` ở `setup.setup_argo` → 3 ca SAI. Đột biến giữ hành vi (tự pop mọi khoá `…|argo-cani` dưới guard) → xanh.
- Sau sửa: `argo_cani.py` xanh 13 ca 0,2 s; `ranh_gioi.py` xanh.

## Receipt từng AC (tuần tự, timeout 600 s mỗi lệnh) — 41 đơn vị + 3 test chung
Mọi receipt **xanh** trừ AC-717. Tổng ≈ 10 phút.

| AC | rc | giây | | AC | rc | giây | | AC | rc | giây |
|---|---|---|---|---|---|---|---|---|---|---|
| 712 | 0 | 1,0 | | 697 | 0 | 12,2 | | 718 | 0 | 15,8 |
| 501 | 0 | 0,1 | | 704 | 0 | 5,0 | | 719 | 0 | 15,8 |
| 713 | 0 | 0,3 | | 705 | 0 | 45,0 | | 720 | 0 | 0,2 |
| 715 | 0 | 0,6 | | 698 | 0 | 3,9 | | 733 | 0 | 0,1 |
| 502 | 0 | 2,9 | | 699 | 0 | 22,8 | | 734 | 0 | 0,1 |
| 503 | 0 | 4,6 | | 700 | 0 | 71,1 | | 730 | 0 | 1,0 |
| 714 | 0 | 12,7 | | 702 | 0 | 17,5 | | 731 | 0 | 29,2 |
| 690 | 0 | 16,8 | | 701 | 0 | 61,4 | | 732 | 0 | 1,1 |
| 691 | 0 | 5,6 | | 516 | 0 | 62,3 | | 735 | 0 | 0,1 |
| 692 | 0 | 5,7 | | 703 | 0 | 0,2 | | pham_vi | 0 | 14,4 |
| 506 | 0 | 29,3 | | 708 | 0 | 7,8 | | luong_cau | 0 | 0,3 |
| **717** | **1** | 0,1 | | 710 | 0 | 4,1 | | gop | 0 | 2,6 |
| 694 | 0 | 17,0 | | 707 | 0 | 6,8 | | | | |
| 693 | 0 | 15,7 | | 706 | 0 | 7,4 | | | | |
| 695 | 0 | 15,8 | | 513 | 0 | 8,2 | | | | |
| 716 | 0 | 4,7 | | 514 | 0 | 26,4 | | | | |

- **AC-717 đỏ — môi trường, không phải mã.** Receipt là e2e Mac từ xa (`.sas-jig/shield/mac.py e2e tests/e2e_git_midnight_wk.sh`): rsync sang `mac:` qua `~/projects/phuonglh/.tailscale/ssh_config` — tệp không có trên máy này, rsync thoát 255 trước khi chạy test. Tầng `Mac`, không thuộc `make check`. Cần chạy trên máy có cấu hình tailscale (hay Authority thử tay) trước phát hành.
- AC-516 receipt xanh nhưng probe `tests/e2e_gop_cau.sh` (nhánh probe) vẫn chưa có — việc còn treo từ giao-viec.

## shield check lần 1 (03:38Z → 03:49Z, 681 s) — ĐỎ
Chạy trên cây có ba sửa test ở bảng đầu (chưa có sửa check_song). CHECK.json tree 20d31d3a…, exit 2.
Mọi test tới đó xanh: ssh_gitlab_login.py (0 ca hỏng), doi_chieu_song_song.py, argo_cani.py, ranh_gioi.py, ssh_giu.py, argo_log.py.
`tests/tach_cau.py` không nằm trong check-song (chỉ kiểm cú pháp ở check-tinh) nên không đỏ.
Đỏ duy nhất: `tests/check_song.py` ca «make con chạy -j$(CHECK_J) -O». make dừng ở đó (không -k): `node --test tests/*.test.cjs`, `.sas-jig/shield/do.py` chưa chạy.
- Phân loại: **đỏ có từ trước, môi trường Mac, lỗi của test.** Mac có GNU Make 3.81; Makefile cố ý chọn `-j1` (không -O) khi make 3.x (dòng SONG_CO, có từ 053f9f1).
  Test đòi chuỗi `-j3 -O` bất kể bản make. `tests/check_song.py` không đổi từ 3f16bd6 (AC-687, trước đợt).
- Sửa (QC): test hỏi `make --version`; make 3.x thì đòi `-j1 kiem-song`, make ≥ 4 giữ nguyên `-j3 -O kiem-song`.
  Falsifier (bản nháp `check-2026-12-21/fals687`): đặt `SONG_CO := -j$(CHECK_J) -O` bất kể bản make → 8 ca HONG trên Mac. Cây thật: xanh.

## shield check lần 2
Lệnh: `python3 .shield/core/shield.py check` (= `make check`), chạy một lần sau mục trên. Kết quả: xem báo cáo cho lead và `.shield/pack/1/CHECK.json`.
