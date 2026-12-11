# Số đo PRD tăng tốc 2026-12-10

## AC-500 (FR-270): hàng chờ kết nối 128

Đo 2026-12-11 trên .203, `python3 tools/do_hang_cho.py` (server stdlib, handler rỗng, chậm nhất mỗi vòng, 5 vòng, ms):

| hàng chờ | đồng thời | số đo |
|---|---|---|
| 5 (trước) | 20 | 1063, 2038, 1233, 1214, 1214 |
| 5 (trước) | 40 | 3517, 1282, 2030, 1481, 2071 |
| 128 (sau) | 20 | 27, 7, 10, 6, 6 |
| 128 (sau) | 40 | 10, 12, 10, 10, 10 |

Cầu thật (`tests/hang_cho.py`, 20 GET /phien-ban × 5 vòng): bỏ dòng mới thì chậm nhất 1013–1071 ms (đỏ); có dòng mới thì ≤ 500 ms (xanh, ca động đạt).

## AC-509 (FR-274, FR-126): mở app chỉ nạp Waiting, Jenkins, SSH

Đo 2026-12-11 trên .203, `node tests/do_khung_nap.cjs` (trọn script shell.html trên DOM giả `tests/ws_nap.cjs`, workspace có đủ 7 Công cụ, mở ở `#jenkins`; trước = `SHELL_HTML=<shell.html của 6d6375d>`):

| đo | trước | sau |
|---|---|---|
| khung có tài liệu lúc mở app | `ct jk sm ap cd ssh` (6 khung, 7 tài liệu cả shell) | `ct jk ssh` (3 khung, 4 tài liệu) |
| đã mở Git, API, Setup, đứng ở Secrets | `ct jk gt sm ap cd ssh` | `ct jk gt sm ap cd ssh` |
| đổi Project: khung nạp lại | `ct jk gt sm ap cd` | `ct jk gt sm ap cd` (thu hẹp ở AC-510) |
| đổi Workspace: khung nạp lại | `ct jk gt sm ap cd` | `ct jk gt sm ap cd` (AC-510) |
| SSH nạp lại sau hai lần đổi | 0 | 0 |

Byte HTML và số request lúc mở app trên WebKit: chưa đo, `tests/e2e_khung_nap_wk.sh` (CONG 8495) đo khi chạy trên Mac.

## AC-504 (FR-272): Approve, Merge, Merge nhiều chỉ kiểm và đọc lại đúng các MR đã tick

Đo 2026-12-11 trên .203, `python3 man/git/tests/do_toc.py approve` và `merge`: cầu thật, gl_cmd.py và jenkins_cfm.py thật, GitLab giả, GL_TRE = 0,15 s/lời gọi, 30 MR mở.

| ca | trước: lời gọi | trước: giây | sau: lời gọi | sau: giây | ngưỡng |
|---|---|---|---|---|---|
| approve 1 | 65 | 2,65 | 6 | 0,70–0,75 | ≤ 7, ≤ 1,2 s |
| approve 20 | 141 | 16,59 | 120 | 4,97–5,00 | ≤ 125, ≤ 12 s |
| merge 1 | 62 | 1,98 | 3 | 0,41–0,43 | ≤ 4, ≤ 0,8 s |

Trước: kiểm trước đọc cả nhóm (`jenkins_cfm mr-ds`, 2n+1 lời gọi với n = 30 MR mở), đọc lại mỗi MR một tiến trình `mr-mot` nối tiếp.
Sau: kiểm trước một tiến trình `gl_cmd mr-mot --kiem p:i …` (chi tiết + approvals mỗi MR, song song); đọc lại một tiến trình `mr-mot p:i …` cho mọi MR đã approve.
approve 20 nhanh hơn ước của plan (≈ 11 s) vì ghi qua `jenkins_cfm mr-duyet` trên .203 chỉ ≈ 0,15–0,2 s/tiến trình.
