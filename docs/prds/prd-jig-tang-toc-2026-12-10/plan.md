# Plan: tăng tốc Nhóm 2 (AC-500..AC-520)

Gộp từ `plan/<chủ>.md` (tệp:dòng theo mã đã có Nhóm 1, test, scope, khối khai `units.toml`). Số đo trước đo lại 2026-12-10 trên .203.

## 0. Điều kiện bắt đầu LÀM
- PR #16 (perf/tang-toc-2026-12-08, Nhóm 1) đã merge vào main, nhánh này rebase lên main.
- AC-501 thêm: PR #18 (Check for Updates) đã vào gốc.
- Nhiều AC chờ AC của PRD bỏ phiên PROD (cột «Phụ thuộc»). AC chưa đủ điều kiện thì không giao.

## 1. Bảng

| # | AC | Chủ | Phụ thuộc | Test receipt | e2e (phiên khác) | Cỡ |
|---|---|---|---|---|---|---|
| 1 | AC-500 | loi | PR #16 | `tests/hang_cho.py` (mới, `tests/LOI`) | không | S |
| 2 | AC-501 | loi | PR #18; đi đầu đợt e2e Mac | `tests/bat_bien.py` ac501 | `tests/e2e_pyc.sh` | S |
| 3 | AC-502 | setup | AC-365 | `man/setup/tests/keychain_dem.py` | — | M |
| 4 | AC-502 (Argo) | argo | AC-502 Setup, AC-381 | `man/argo/tests/argo_token_dem.py` | — | S |
| 5 | AC-503 b1 | setup | AC-502 | `man/setup/tests/keychain_con.py` (16 tổ hợp) | — | S |
| 6 | AC-503 (Argo) | argo | AC-503 b1, AC-502 Argo | `argo_token_dem.py` | — | S |
| 7 | AC-504 | git | — | `mr_duyet`, `mr_gop`, `gl_lenh` | có | M |
| 8 | AC-519 | git | AC-504 | như trên + `gia_gitlab` | có | S |
| 9 | AC-505 | git | AC-519 (cùng `gl_cmd.py`) | `gl_lenh` | có | S–M |
| 10 | AC-508 | git | — | `tag.py` | — | S |
| 11 | AC-506 | jenkins | AC-359, AC-360; trước AC-374 | `man/jenkins/tests/waiting_song_song.py` (mới, `--do`) | — | M |
| 12 | AC-507 | jenkins | AC-506, AC-374; trước AC-377 | cùng tệp, ca AC-507 | — | S–M |
| 13 | AC-520 | cho | AC-507, AC-377, AC-378 | `man/cho/tests/cho_duyet.py` | — | S |
| 14 | AC-518 | cho | AC-520 | `cho_duyet.py` | — | S |
| 15 | AC-509 | vo | — | `ws_khung`, `ws_cua_so`, `ket_noi`, `khung_proto`; đo `tests/do_khung_nap.cjs` | `tests/e2e_khung_nap_wk.sh` | M |
| 16 | AC-510 | vo | AC-509 (cùng `shell.html`); chạy lại biên nhận AC-198, 200, 204, 205, 208 | `ws_cua_so`, `ws_khung`, `ws_nap.cjs` | cùng | M |
| 17 | AC-511 | argo | — | `argo_cau_midnight.py`, `tests/argo_sync.py` | có | S–M |
| 18 | AC-512 | argo | AC-511 | `tests/argo_log.py`, `argo_midnight.test.cjs` | có | M |
| 19 | AC-513 | argo | AC-380 | `argo_lo.test.cjs`, `argo_cau_midnight.py` | có | M |
| 20 | AC-514 | argo | AC-380, AC-511 | `tests/argo_xoa.py` | có | M |
| 21 | AC-515 | argo | — | `argo_midnight.test.cjs`, `do_log_tim.cjs` | — | M |
| 22 | AC-516 | secret | AC-382, AC-383 | `sm_midnight.py` (viết lại D-76 S2/S3), đo `do_probe.py` | e2e giả `probe` trả rỗng | M |
| 23 | AC-517 | lead | mọi AC | `do.md` đủ cặp số | — | S |

## 2. Làn song song và đường găng
- Làn không chờ PRD PROD (giao ngay khi PR #16 merge): Lõi AC-500; Git 504 → 519 → 505, 508; Khung 509 → 510; Argo 511 → 512, 515.
- Làn chờ PRD PROD: Setup 502 → 503 (sau AC-365); Argo 502/503 (sau AC-381), 513, 514 (sau AC-380); Jenkins 506 (sau AC-359/360) → 507 (sau AC-374) → Waiting 520 (sau AC-377/378) → 518; Secrets 516 (sau AC-382/383).
- Đường găng: PRD PROD AC-359/360 → AC-506 → AC-374 → AC-507 → AC-377/378 → AC-520 → AC-518.
- Cùng worktree thì LÀM tuần tự (shield check bắt tệp dở của phiên khác). Các làn chạy song song chỉ khi tách worktree.

## 3. Lead quyết khi lập Plan (2026-12-10)
- AC-507 tách: AC-507 (jenkins) và AC-520 (cho) — mỗi đơn vị một chủ.
- AC-518 falsifier đổi thành > 0,45 s (pool 4 lý thuyết 0,30 s); FR-273.
- Pool AC-506: 6 mỗi cụm (nguyên mẫu 0,75 s). `doc-url` lúc POST bỏ qua tạm ngừng 15 phút; chấp nhận +1 lời gọi khi chưa có danh tính trong đệm. Đệm 60 s là C-PROD-1, đệm submit 10 phút là Q1-11.
- AC-513 giữ 1 GET app mỗi lần đổi bước để health «Progressing» vẫn cập nhật (FR-193).
- AC-516 e2e: bản AWS giả trả rỗng cho `probe`, giữ nguyên AC-293.
- AC-503 falsifier: mỗi tên ≤ 1; nonprod ≤ 4; prod ≤ 5 (bước 1).

## 4. Khai báo
- `units.toml`: khai lười — mỗi AC khai khi giao LÀM, khối khai lấy từ `plan/<chủ>.md`.
- `pham-vi.md` (lead sửa khi giao AC tương ứng): `keychain._co/_lock` (502), `_con/_con_bat` (503); `gl_cmd.mr_rows()` (504), `gl_cmd mr-duyet` pool 4 (519), sửa dòng Open (505); `waiting_read.read_jenkins()/read()` pool, `jenkins_cfm._PAUSE_LOCK/_PAUSE_REC/set_pause()`, sửa dòng `table()`, `waiting_src.read_urls()` (506/507); `approve.answer_waiting()` pool (518); `sm_boto.cmd_probe()`, `sm_ds.probe()`, sửa `midnight._locate()`, `sso.remember()` (516); khoá `argo-tv`, `argo-cani` (511, 514, để đọc). Route mới GET `/argo/log/c` (512) khai vào `MAC_GET` nếu `tests/pham_vi.py` đòi.
- Tệp test mồ côi trong scope: `tests/cai_dat.py`, `tests/gop.py`, `tests/e2e_gop_kho.py` (504/519); `tests/fake_security.py` (503).

## 5. Q2 — Authority duyệt cả bốn (2026-12-10: «duyệt Plan, Stack và cả ba điểm»)
- Q2-1: duyệt Plan này và Stack (`stack.md`: không đổi).
- Q2-2: AC-508 — tag tạo ngoài Jig hiện ở drawer Trigger chậm tối đa 60 s (tạo trong Jig thì hiện ngay).
- Q2-3: AC-501 — thêm biến `CAU_PYC_THU_MUC` chỉ trong bản `--kiem` để e2e không đụng thư mục pyc thật.
- Q2-4: `chu.toml` — giao `tests/ws_nap.cjs`, `tests/ket_noi.test.cjs`, `tests/khung_proto.test.cjs` (mồ côi) cho jig-svc-vo.
