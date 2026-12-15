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

## AC-510 (FR-274): đổi Project/Workspace chỉ nạp lại màn đang hiện, Waiting, Jenkins

Đo 2026-12-11 trên .203, `node tests/do_khung_nap.cjs`: đứng ở Secrets, đã mở Git, API, Setup; trước = shell.html của 201662d (AC-509).

| đo | trước | sau |
|---|---|---|
| đổi Project: khung nạp lại | `ct jk gt sm ap cd` (6) | `ct jk sm` (3) |
| đổi Workspace (đích Git): khung nạp lại | `ct jk gt sm ap cd` (6) | `ct jk gt` (3) |
| khung ẩn còn tài liệu Project cũ | `gt ap cd sm ap cd` | (không) |
| mở API sau khi đổi | — | `ap` nạp một lần, Project mới |
| SSH nạp lại | 0 | 0 |

Khung có việc dở chỉ được giữ khi đổi từ Setup hay cửa sổ khác (`capKhung`); đổi bằng `doi`/`doiDa` thì người dùng đã đồng ý bỏ việc dở ở hộp «Switch anyway?» (lead chấp nhận 2026-12-11).

## AC-519 (FR-272): Approve lô gửi song song tối đa 4 trong gl_cmd

Đo 2026-12-11 trên .203, `python3 man/git/tests/do_toc.py approve`: GitLab giả, GL_TRE = 0,15 s cho cả lời gọi đọc lẫn ghi, 30 MR mở.

| ca | trước (1d3da3a) | sau |
|---|---|---|
| approve 20 | 8,04 s, 120 lời gọi | 3,12–3,13 s, 120 lời gọi |
| approve 1 | 0,86 s | 0,87–0,89 s |
| merge 1 | — | 0,57 s, 3 lời gọi |

Số «trước» 4,97–5,00 s ở mục AC-504 đo khi lời gọi ghi chưa chịu GL_TRE; so với 8,04 s mới cùng điều kiện. Còn đo trên Mac với GitLab thật (approve 2–4 MR).

## AC-511 (FR-275): ánh xạ app → (repo, env) sống 10 phút; thao tác một app không gọi app-ds

Đo 2026-12-11 trên .203, `python3 man/argo/tests/do_tang_toc.py AC-511` (ĐẾM, Argo giả 0,15 s/request, đệm bảng đã nguội). Mỗi ô: trước → sau.

| thao tác | GET danh sách app | app-ds | tiến trình con | security | ms |
|---|---|---|---|---|---|
| Why? | 1→0 | 1→0 | 2→1 | 12→6 | 1223→1029 |
| Links | 1→0 | 1→0 | 2→1 | 12→6 | 445→234 |
| Sync mở | 1→0 | 1→0 | 2→1 | 12→6 | 615→378 |
| Hard refresh | 1→0 | 1→0 | 2→1 | 12→6 | 431→215 |
| Restart mở | 1→0 | 1→0 | 4→3 | 24→18 | 2082→1932 |
| lô Sync: mở app 1 | 1→0 | 1→0 | 2→1 | — | 593→367 |
| lô Sync: mở app 2 | 1→0 | 1→0 | 2→1 | — | 581→372 |

`luc` của mục ánh xạ = lúc Argo trả bảng (hạn đệm trừ ttl), làm mới mỗi khi bảng thấy lại app.

## AC-512 (FR-275): mở log không kéo Why? đầy đủ

Đo 2026-12-11 trên .203, `python3 man/argo/tests/do_tang_toc.py AC-512` (app 20 pod, Argo giả 0,15 s/request).

| | request Argo (kể cả `/logs`) | tiến trình con | thời gian |
|---|---|---|---|
| trước: Why? đầy đủ rồi log | 26 | 2 | 1558 ms |
| sau, đệm lạnh: `/argo/log/c` rồi `/argo/log` | 2 + 1 | 2 | 371 + 209 ms |
| sau, đệm nóng: đổi container hay Previous run | 1 | 1 | — |

## AC-515 (FR-275): Show full — tìm có debounce, cuộn ảo

Đo 2026-12-11 trên .203, `node man/argo/tests/do_log_tim.cjs` (50 000 dòng, DOM giả, chỉ dựng chuỗi, không gồm layout WebKit).

| lúc | trước | sau |
|---|---|---|
| mở Show full | 9,05 MB, 50 000 `.ag-ln`, 75 ms | 0,11 MB, 600 `.ag-ln`, 19 ms |
| mỗi phím | 10,1–11,0 MB, 50 000 `.ag-ln`, 74–102 ms | 0,12–0,13 MB, 600 `.ag-ln`, 4–15 ms |
| 5 phím liền | 5 lần dựng, 47,9 MB, 290 ms | 1 lần dựng, 0,11 MB, 15 ms |

Số khớp trước và sau giống hệt. Log ≤ 2 000 dòng giữ đường cũ (không debounce). Còn đo 1:1 (log, log-tim, log-muc) và e2e KB.log515 trên Mac.

## AC-505 (FR-272): Open qua lô GraphQL, discussions song song

Đo 2026-12-11 trên .203, `python3 man/git/tests/do_toc.py open` (GitLab giả, GL_TRE 0,15, 60 MR mở, `/git/mr/ds?state=opened&moi=1`, 3 lần).

| | lời gọi | giây |
|---|---|---|
| trước (HEAD, REST từng MR) | 182 | 3,90–3,92 |
| sau (GraphQL pool 2 + discussions song song) | 63 | 1,50–1,53 |

Ngưỡng ≤ 65 lời gọi, ≤ 1,8 s. Item không có `detailed_merge_status` (GitLab cũ) vẫn đọc REST. e2e Git chạy lại trên Mac (Open giờ đi GraphQL).
