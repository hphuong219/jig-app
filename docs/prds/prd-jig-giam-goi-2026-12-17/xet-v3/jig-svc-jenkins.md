# XÉT PRD v3 — màn Jenkins (jig-svc-jenkins), 2026-12-17

Nhánh `release/2.4.4`, commit caded02. Chỉ đọc mã, PRD và trí nhớ. Không sửa mã, không sửa `prd.md`.
Phần đã xét: §4.1 (AC-690, 691, 692), §4.7 AC-506, §5.1, §5.3, §5.5 (E-JW*), B-11, D-124..D-131, Q1-6..Q1-8, và ba tệp test mồ côi (`tests/gop.py`, `tests/e2e_gop_kho.py`, `tests/pham_vi.py`).

Tổng: **3 CHẶN, 8 NÊN SỬA, 11 NHỎ.**

## A. CHẶN (sửa trước Q1)

**C1. AC-690: falsifier số vòng sẽ đỏ dù làm đúng.**
- PRD ghi «gate > 2 vòng; kế hoạch > 3 vòng», đo với 10 repo và pool ≤ 6.
- Mã: mỗi spec của gate làm 2 GET nối nhau (tag GitLab, rồi `builds` Jenkins, skill `jenkins.py:557-581`). Mỗi repo của kế hoạch làm 3 GET nối nhau (`tham-so` → `trigger` chạy thử → `state`, `man/jenkins/cau/jenkins.py:172-183`).
- 10 repo cần ⌈10/6⌉ = 2 đợt, nên gate có **4** vòng và kế hoạch có **6** vòng. Mức «2» và «3» chỉ đúng khi n ≤ 6.
- Số ước «Sau 1,7–1,9 s» cũng thấp: 2 con + 4×0,15 + 6×0,15 ≈ 2,0–2,3 s. Cổng 3,0 s vẫn đủ xa.
- **Sửa:** «gate > 2·⌈n/6⌉ vòng; kế hoạch > 3·⌈n/6⌉ vòng», hoặc đo số vòng bằng ca 6 repo riêng. Sửa số ước thành ≈ 2,0–2,3 s.

**C2. AC-691: cổng «> 1,3 s» quá sát, falsifier không quyết được (trái D-124).**
- Mô hình khớp số đo cũ (53 lời gọi, 1,95 s): `bang`, 1 lời gọi, cộng `buoc` 26 mục với pool 6 (`wf_cfm.py:91`), mỗi mục 2 lời gọi nối nhau (`:54`, `:59`), cộng 2 con × 0,12 s.
- Sau AC-691 có 20 mục 1 lời gọi và 6 mục `lastSuccessfulBuild` vẫn 2 lời gọi (E-J14). Theo lịch của `tp.map`, `buoc` mất ≈ 0,90 s. Cộng 0,15 + 0,24 thì ra **≈ 1,29 s**. Nếu mỗi con 0,27 s (số PRD dùng ở AC-690) thì ≈ 1,6 s.
- **Sửa:** giữ «> 33 lời gọi» (cổng quyết định được). Bỏ cổng thời gian, hoặc đổi thành «> 6 vòng trong `buoc`»; thời gian ghi `do.md`.

**C3. AC-690: không có falsifier chặn POST hay GET `…/build` trong `ke-hoach-doc`.**
- `ke-hoach-doc` chạy `J.cmd_trigger` của skill (hàm GHI, skill `:586-612`) trong pool. Hàm chỉ không POST khi `a.yes` là False (`:603-605`).
- Bản cũ có hai lớp chặn. `trigger` nằm trong `runner.WRITES` (`cau/runner.py:31`). Mỗi lần chạy thử là một con riêng, không có `--yes` (`jenkins.py:178`).
- Lệnh mới là lệnh đọc nên mất lớp thứ nhất. Một lỗi dựng `Namespace` sẽ thành 10 POST **song song**, trái bất biến «lệnh ghi không song song hoá».
- Trí nhớ cũng ghi: không được GET `{job}/build`, vì Jenkins cũ coi GET đó là chạy build (bay.md:8).
- **Sửa:** thêm vào falsifier của `ke_hoach_song_song.py`: «Jenkins giả nhận POST bất kỳ, hay GET có `/build` hoặc `buildWithParameters`, trong `/ke-hoach` → đỏ». Thêm vào Việc: «`ke-hoach-doc` không nhận `--yes`; `Namespace` dựng với `yes=False` cố định».

## B. NÊN SỬA

**N1. E-JW4 trái hợp đồng với Waiting về lỗi cụm PROD.**
- E-JW4 ghi «kèm `loi.jenkins`». Mã hiện nay: lỗi cụm PROD (HttpError hay SystemExit) đi `cum_loi.prod` (`waiting_read.py:102-108`). `loi.jenkins` chỉ chứa lỗi nonprod (hứa với cho ở AC-359, hop-dong.md:5).
- **Sửa E-JW4:** «Lỗi một build: tiền tố tới build lỗi đầu trong cụm đó. Cụm nonprod ghi `loi.jenkins`; cụm prod ghi `cum_loi.prod` (`K.prod_state`), như cũ».
- Thêm falsifier: «build PROD 401 mà `loi.jenkins` có mục, hay `cum_loi.prod` thiếu».

**N2. Gate song song: `need()` chạy trong luồng, nên hướng dẫn in nhiều lần.**
- Gọi lại `J.cmd_gate(Namespace(env, [spec]))` cho từng spec thì mỗi luồng tự dựng `Jenkins("nonprod")` và `GitLab()` (skill `:547`). `GitLab()` gọi `need("GITLAB_PAT")` (`:292-293`), và `need()` thì `guide()` in **thẳng** ra `sys.stderr` (`:216`, không qua `J.out`), rồi `sys.exit(2)`.
- `jenkins_of` không đệm client (`jenkins_cfm.py:151-160`): mỗi lần gọi lại dựng mới và gọi `need()`.
- Hậu quả khi thiếu PAT hay token sai dạng: n bản hướng dẫn, và có thể lẫn dòng ✅/❌.
- **Sửa:** thêm vào E-J9 (hay một E-J mới): «Gate thiếu `GITLAB_PAT` hay token Jenkins sai dạng: đầu ra y cũ, tức hướng dẫn 1 lần, exit 2, không dòng ✅/❌. `GitLab()` và client Jenkins dựng một lần trước pool (D-130), luồng dùng chung».

**N3. `runner.run` cắt cả đầu ra từ `GUIDE_MARK`, nên JSON của `ke-hoach-doc` có thể hỏng ở E-J8.**
- `cai_dat.trim_guide` (`cai_dat.py:192-197`) bỏ **mọi thứ** sau «===== HƯỚNG DẪN CHO USER» (`:38`). `runner.run` gọi nó trên `out + err` của cả lệnh (`cau/runner.py:198`).
- Bản cũ: mỗi repo một con, nên chỉ log của repo đó bị cắt. Bản mới: hướng dẫn nằm trong log của một repo (E-J8, E-J5), mà JSON in một dòng chứa chuỗi đó, nên JSON bị cắt và cả kế hoạch hỏng.
- Bản cũ ghép `out + err` của từng lệnh: stdout trước, stderr sau, không xen nhau.
- **Sửa E-J5 / E-J8:** «`ke-hoach-doc` không in `GUIDE_MARK` thô. Mỗi repo trả stdout và stderr riêng của từng lệnh, rồi `cai_dat.trim_guide(out + err, …)` áp **theo từng lệnh** như `runner.run` cũ (trong con hay ở cầu, chọn một)».

**N4. Lỗi 401/403 đầu tiên: phần tử chưa gửi phải dừng.**
- Bản cũ dừng ở lỗi đầu. Gate thì `raise` → `die` (skill `:571-573`). Kế hoạch thì `return` ở repo hỏng (`jenkins.py:180-181`). Waiting có `PAUSE=True`: 401 ghi tạm ngừng ngay, nên các GET sau cùng cụm bị chặn tại chỗ (`jenkins_cfm.py:126-128`).
- Bản song song với `set_pause` ghi lại theo luồng (E-JW1) không thấy tạm ngừng giữa lượt. Nó gửi tiếp tới n lời gọi bằng token đã bị từ chối.
- **Sửa:** thêm vào E-0.6 hay E-J9 / E-JW1: «Sau 401/403 đầu tiên ở một cụm, phần tử chưa gửi không gửi (cờ dừng theo cụm). Số lời gọi bị từ chối ≤ trần pool».
- Falsifier 12-10 của AC-506 «số lời gọi tăng» cần ghi rõ là ca không lỗi. Ca lỗi được thừa ≤ pool, như B-11.

**N5. Còn test giả lệnh theo tên mà §7 và Q1-7 bỏ sót.**
- Các test sau gọi `/ke-hoach` qua skill giả. Skill giả không có `ke-hoach-doc`, nên in «OK», «dry run» hay `NONE`, và kế hoạch hỏng:
  - `tests/e2e_ma_nho.sh` và `.cjs` (`:71-77`, `.cjs:103`), MỒ CÔI;
  - `tests/e2e_gop_cau.sh` và `tests/e2e_gop_wk.js` (`:46-47`, `.js:46,58`), MỒ CÔI.
- `tests/cum_prod.py:205` (chủ jig-svc-argo) kiểm chốt cụm của `gate`, `trigger`, `state`. E-J6 cần thêm ca `ke-hoach-doc` ở đây: PROD chỉ mang token PROD, gate PROD chốt cụm PREPROD.
- **Sửa §7 và Q1-7:** giao `e2e_ma_nho.*` và `e2e_gop_cau.sh` / `e2e_gop_wk.js` cho Jenkins. `cum_prod.py` thì Argo thêm ca, hoặc lead cho Jenkins sửa.
- Đã soát, không cần đổi: `man/jenkins/tests/jenkins_quyen.py:261` (`RUN0` cho lệnh khác) và `tests/ma_nho.py:192` (chỉ `begin` SIT).

**N6. Q1-8 (B-11): L = 300 s cắt trước khi lỗi từng GET kịp hiện.**
- Hạn cũ không phải n × 300 s. Mỗi repo có 30 s cho `tham-so` (`jenkins.py:136`), 300 s cho `trigger` và 300 s cho `state` (`runner.py:186` mặc định).
- Bản mới: mỗi GET 60 s, mỗi repo 3 GET nối nhau. Tệ nhất là ⌈n/6⌉ × 180 s: 10 repo thì 360 s, 20 repo (`REPO_MAX`, `jenkins.py:23`) thì 720 s.
- Với L = 300, Jenkins chậm khoảng 25 s mỗi GET là đủ làm kế hoạch 20 repo ra câu chung «Not finished after 300 s», thay vì câu lỗi của repo hỏng.
- **Sửa Q1-8:** nêu số này cho Authority. Đề xuất L = 720 s (không bao giờ cắt trước hạn GET), hoặc giữ 300 kèm câu hệ quả trên.

**N7. AC-692: «> 1,2 s» sát nếu `replay-xem` vẫn đọc nối tiếp trong một build.**
- `wf.details` với `log=True` làm 3 GET nối nhau mỗi build (wfapi, api/json, consoleText; `wf_cfm.py:54-78`). Tính ra 0,45 s + 1 con.
- `cmd_replay_xem` cũng 3 GET nối nhau (`:107-116`). Tổng ≈ 0,12×2 + 0,9 ≈ 1,14 s, hoặc 1,44 s nếu mỗi con 0,27 s.
- E-J19 ngầm cho 3 GET song song, nhưng Việc không ghi.
- **Sửa Việc:** «trong một build, 3 GET của `replay-xem` song song (chấp nhận 2 GET thừa, E-J19)». Ghi rõ falsifier đo lạnh (đệm `_done` trống). Hoặc đổi cổng thành số vòng: ≤ 1 vòng sau `buoc`.

**N8. Cửa sổ hạn của `tham-so` đổi.**
- Cũ: `tham-so` quá 30 s thì `names=None`, giữ nguyên param, và trigger chạy thử báo lỗi của job (`jenkins.py:136-142`).
- Mới: GET chờ tới 60 s rồi lọc param.
- Ở ca 30–60 s, `muc.params` và `log` khác bản cũ, nên golden đỏ nếu test có ca chậm.
- **Sửa:** ghi vào B-11 («`tham-so` chờ tới 60 s thay vì 30 s»), hoặc giữ hạn 30 s riêng cho GET này.

## C. NHỎ
1. AC-690 Tệp: `nguon/jenkins/jenkins_cfm.py:991-1043` sai đường. Tệp là `jenkins_cfm.py` ở gốc repo; `main_entry` ở `:990-1044`.
2. AC-690 «Trước»: PRD suy từ 0,27 s mỗi con. Số đo của tôi trên .203 là ≈ 0,12 s mỗi con (nhat-ky). Mô hình 31 con + 50 GET nối nhau ra ≈ 12–16 s, không phải 11 s. Chọn một số mỗi con dùng chung cho mọi ước tính.
3. AC-690 Việc: ghi rõ `ke-hoach-doc` **không** thêm vào `READS` (`jenkins_cfm.py:987`). Nếu thêm, HttpError lên tới `__main__` thành một dòng JIG_LOI, exit 1, và mất log theo repo của E-J5.
4. Rebuild (quyet-dinh.md:3-4): `build_plan(env, [spec], params, GATE_KEYS)` (`jenkins.py:497`) đi qua `ke-hoach-doc` với 1 repo. Có `param_swap` nên bỏ `tham-so`: 2 GET. Nên có một dòng edge (gated = GATE_KEYS, `is_value` giữ ở cầu). Test đã phủ: `jenkins_hang.py` (Rebuild) và `jenkins_ghi_prod.py`.
5. E-JW2 «golden so `sort_keys` cho dict» lệch chữ với falsifier kế thừa 12-10 «JSON khác thứ tự». Thứ tự khoá dict không ai thấy: `waiting.py:45`, `board.py:55` đọc theo khoá. Ghi rõ «thứ tự» nghĩa là thứ tự list.
6. AC-506 chưa nêu tên test đo. Plan 12-10 đặt tên `man/jenkins/tests/waiting_song_song.py`. Nêu tên và khai ở `man/jenkins/tests/TESTS`. Danh sách chạy lại nên thêm `waiting_cum.py` (C-PROD-1, `cum_loi.prod`) và `waiting_quyen.py` (AC-603), không chỉ `cho_duyet.py`. Cả hai đã có trong TESTS.
7. AC-691 falsifier ghi «JSON `hang` khác… `rc`, `sha`, `so` (Secrets đọc ở `sm.py:667-680`)». Secrets đọc `status_table` (khoá `bang`), không đọc `hang`. Nên ghi «JSON `bang` của `status_table` và `hang` của `/bang`».
8. Đo «lạnh» của AC-691 phải gọi `status_table(new=True)`. Nút Refresh không gửi `moi=1` nên trả đệm 8 s (nhat-ky.md:3).
9. §5.9 gộp nhiều mã sang nhiều mã, không chỉ 1:1. Ánh xạ thật từ XÉT v2 của tôi:

   | v2 | v3 |
   |---|---|
   | E-J10 | E-J1 |
   | E-J11 | B-11, Q1-8 (không có dòng E-J) |
   | E-J12 | E-J5 |
   | E-J13 | E-J7 |
   | E-J14 | E-J8 |
   | E-J15 | E-J6 |
   | E-J16 | E-J9 |
   | E-J17 | E-J10 (cùng với PAUSE) |
   | phần thêm vào E-J2 | E-J3 |
   | E-J18..E-J22 | E-J11..E-J15 |
   | E-J9 | E-J16 |
   | E-J23..E-J25 | E-J17..E-J19 |
   | E-C3 | E-JW1 |
   | E-C4 | E-JW2 |
   | E-C5 | E-JW3 |
   | E-C1, E-C6 | E-JW5 |

   **Không mất ý nào.** E-J2 và E-J4 của v3 (`param_swap`, luật param) chắc lấy từ v1, mà chữ v1 đã mất nên không đối chiếu được.
10. B-1 và B-1b ở XÉT v2 (AC-696) đã xử lý: AC-696 ra ngoài phạm vi, và lý do ở §8 đúng ý tôi.
11. D-131 khớp trí nhớ (bay.md:15). Cách gán `J.cmd_gate` trước `J.main()` chạy được, vì `add("gate", cmd_gate…)` (skill `:968`) đọc tên global lúc `main()` chạy.

## D. Đối chiếu tệp:dòng trong PRD
| PRD dẫn | Mã | Kết quả |
|---|---|---|
| `jenkins.py:145-189` build_plan | `:145-189` | đúng |
| `jenkins.py:225-238` run_batch gate | `:225-238` | đúng |
| `jenkins.py:166-176` GATE_LINE | `:166-177` | đúng |
| `nguon/jenkins/jenkins_cfm.py:991-1043` | `jenkins_cfm.py:990-1044` (gốc) | **sai đường** (NHỎ 1) |
| `jenkins_cfm.py:309-356` table | tree `:309-310`, ô `:351-356` | đúng |
| `wf.py:78-109` details | `:78-109`; lưu ý `ask` ở `:88` chỉ chuyển url/log/log_neu, phải chuyển thêm dữ liệu bảng | đúng |
| `wf_cfm.py:46-84` read_one | `:46-84` | đúng |
| `bang.py:137` | `:137` (dựng `items`) | đúng |
| `jenkins.py:321-389` replay | `_replay_items` `:321-390` | đúng |
| `wf_cfm.py:104-120`, `wf.py:119-123` | đúng | đúng |
| `waiting_read.py:68-171` | `read_jenkins` `:68-110` … `read` `:164-171` | đúng |
| `client.check_gate` (E-J9) | `nguon/jenkins/client.py:414-423` | đúng |
| `gia_jenkins.py` `last()` (E-J15) | `:124-128`, cause cố định, không `shortDescription` | đúng |

## E. Falsifier trên mã hiện tại
| AC | Falsifier | Trên mã hiện tại |
|---|---|---|
| 690 | > 2 con; tổng > 3,0 s | **đỏ**: 1 + 3n con, ước > 10 s |
| 690 | > 3 GET mỗi repo | xanh hiện nay (đúng 3 GET mỗi repo, kể cả `tham-so`). Chỉ là hồi quy |
| 690 | số vòng gate và kế hoạch | **đỏ hiện nay, nhưng cũng đỏ sau khi làm đúng** (C1) |
| 690 | golden `muc`/`log`/`chan`/`ly_do`; ngoài phạm vi chạy được | xanh hiện nay (hồi quy). Phạm vi đang giữ nhờ `WRITES`, sẽ mất nếu không có E-J1 |
| 690 | assert cũ của 6 test | xanh hiện nay. Đỏ ngay khi thêm lệnh nếu chưa có đáp giả (bay.md:14); thiếu 4 tệp (N5) |
| 691 | lạnh > 33 lời gọi | **đỏ**: 53 |
| 691 | > 1,3 s | đỏ hiện nay (1,95 s); sau khi làm thì không quyết được (C2) |
| 691 | poll 4 build > 5 lời gọi | **đỏ**: 1 + 4×2 = 9 (wfapi + api/json mỗi build) |
| 691 | `dau`/`tu_choi`/`doc_loi`, 4 test cũ | xanh hiện nay (hồi quy) |
| 692 | > 2 con | **đỏ**: 1 `buoc` + 6 `replay-xem` = 7 |
| 692 | > 1,2 s | đỏ hiện nay; sau khi làm thì sát (N7) |
| 692 | thứ tự lỗi, khuôn một URL | xanh hiện nay (hồi quy) |
| 506 | > 1,5 s (12-10) | **đỏ**: 5,26 s (đo 12-10) |
| 506 | PROD 401 mất nonprod; `cho_duyet.py` | xanh hiện nay (hồi quy) |

## F. Trí nhớ đối chiếu PRD v3
| Nguồn | Đã ghi | PRD v3 nói | Xử lý chưa | Đề nghị |
|---|---|---|---|---|
| quyet-dinh.md:2 | FR-176: duyệt build rời màn Jenkins | AC-506 chỉ đọc ở `nguon`, không đưa duyệt về | không xung đột | — |
| quyet-dinh.md:3-5; MEMORY.md:29-30 | Rebuild: cầu tự đọc param gốc; gate chỉ kiểm RC_TAG/IMAGE_TAG (GATE_KEYS) | không có edge Rebuild | phủ ngầm qua `jenkins_hang.py`, `jenkins_ghi_prod.py` | NHỎ 4 |
| quyet-dinh.md:6-7; MEMORY.md:35 | MANUAL_APPROVE: `run_batch` không tự duyệt | `run_batch` chỉ đổi bước kiểm lại gate; `khong_tu_duyet.py` có trong falsifier | đã xử lý | — |
| quyet-dinh.md:8 | D-77: tab PROD chưa 200 thì tắt kế hoạch | không đụng | không xung đột | — |
| quyet-dinh.md:9; MEMORY.md:40 | lệnh quyền ngoài PAUSE | `ke-hoach-doc` tắt PAUSE (E-J10); khớp `jenkins_cfm.py:992` | đã xử lý | — |
| quyet-dinh.md:10-12 | AC-374/603: quyền submit đệm ở cầu | §8 để AC-507/520 ngoài; AC-506 không đọc submit | đã xử lý | — |
| quyet-dinh.md:13; MEMORY.md:44 | AC-684: POLL 45, ARGO_MS 30 đã làm | AC-691 đo poll; không đổi nhịp | không xung đột | — |
| bay.md:7; MEMORY.md:34 | đường đọc mới trước guard thì thêm đáp giả vào `so_dom.cjs` và `trang_thai.cjs` | E-0.11; AC-690..692 không đổi chuỗi request của trang | không áp dụng | — |
| bay.md:8; MEMORY.md:38 | không GET `{job}/build` (Jenkins cũ chạy build) | không có falsifier «không POST, không GET build» cho `ke-hoach-doc` | **chưa** | **C3** |
| bay.md:9; MEMORY.md:42 | kiểm token bằng `J.token()`, không `need()` (exit 2 + in hướng dẫn) | E-J8 dựng client trước pool cho `ke-hoach-doc`; gate song song thì chưa nói | **một nửa** | **N2** |
| bay.md:10 | `runner.memo` không đệm lỗi; C-PROD-1 tự đệm trong `client.py` | AC-712 đổi memo; C-PROD-1 không qua memo | không xung đột | — |
| bay.md:11-12 | `argoTick` / `getClientRects`; đồng hồ giả; `ARGO_MS` | AC-706/709 chạy lại `jenkins_argo.test.cjs` (§5.8) | đã xử lý | — |
| bay.md:13 | `WRITES` có «trigger» nên `/ke-hoach` được `need_scope`; lệnh đọc mới phải tự gọi | E-J1, D-129 | đã xử lý | — |
| bay.md:14 | nhiều test giả `runner.run` / skill theo tên; lệnh mới cần đáp giả | D-124 và falsifier liệt kê 6 tệp | **thiếu tệp** | **N5** |
| bay.md:15 | sửa skill phải đổi sha (loi); gán hàm skill trước `J.main()` thì không cần | D-131 | đã xử lý | — |
| bay.md:16 | `gia_jenkins.last()` cause cố định, không InterruptedBuildAction, bỏ qua `tree=`, nên có thể xanh giả | E-J15 | đã xử lý | — |
| hop-dong.md:3-4; MEMORY.md:37,41 | khuôn `kiem jenkins_prod`; C-PROD-1 qua `kiem san_sang` | không đụng | không xung đột | — |
| hop-dong.md:5; MEMORY.md:42 | lỗi cụm PROD ở `waiting_read` đi `cum_loi.prod`; `loi.jenkins` chỉ nonprod | E-JW4 chỉ nói `loi.jenkins` | **trái chữ** | **N1** |
| hop-dong.md:6 | build PROD có `quyen.submit`…; không thêm kiểu vào `runner.BRIDGE_ERROR` | AC-506 không đụng `submit_overlays` | chưa nêu test chạy lại | NHỎ 6 (`waiting_quyen.py`) |
| hop-dong.md:7-8 | `prod_access.register`; `/jenkins/quyen` chỉ khi PROD | không đụng | không xung đột | — |
| MEMORY.md:23,46 | test mới phải khai ở `man/jenkins/tests/TESTS`, `nguon/*/TESTS` không chạy trong check | AC-711 ghi đúng luật này | đã xử lý | thêm tên test AC-506 (NHỎ 6) |
| nhat-ky.md:2 | đo .203: 20 repo lạnh 53 lời gọi 1,95 s; mỗi con ≈ 0,12 s | AC-691 «Trước» dùng đúng số; AC-690 dùng 0,27 s mỗi con | **lệch số** | NHỎ 2; ảnh hưởng C2, N7 |
| nhat-ky.md:3 | Refresh không gửi `moi=1` nên trong 8 s trả đệm | không nêu | chưa | NHỎ 8 |
| MEMORY.md:22,25 | đo 1:1 drawer Trigger trên WebKit còn dở | ngoài PRD | không áp dụng | — |

## G. Chủ khác, lõi, stack
- **Lõi:** không cần đổi, nếu N3 làm bằng cách `trim_guide` theo lệnh trong con hay ở cầu (màn tự gọi `cai_dat.trim_guide`). Không đổi `runner.run`.
- **jig-svc-argo:** thêm ca `ke-hoach-doc` vào `tests/cum_prod.py`, hoặc cho phép Jenkins sửa (N5).
- **lead:** giao `tests/e2e_ma_nho.*`, `tests/e2e_gop_cau.sh`, `tests/e2e_gop_wk.js` (N5).
- **jig-svc-cho:** chỉ chạy lại `cho_duyet.py` sau AC-506. Hợp đồng `cum_loi.prod` giữ nguyên (N1).
- **Stack:** không đổi; chỉ `concurrent.futures` và `threading`.
