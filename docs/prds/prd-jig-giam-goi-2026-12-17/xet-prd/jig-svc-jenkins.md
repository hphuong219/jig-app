# XÉT PRD giảm gọi — màn Jenkins (jig-svc-jenkins), 2026-12-17

Nhánh `release/2.4.4` (02c6c6e). Chỉ đọc mã và PRD, không sửa mã. Mỗi mục ghi một trong bốn chữ: **giữ**, **sửa thành …**, **thêm edge …**, **thêm B-…**.

## 0. Tóm tắt
- Có 3 chỗ PRD tự mâu thuẫn hoặc sẽ đỏ dù làm đúng:
  - (a) ngưỡng lạnh «≤ 30 lời gọi» của AC-691 không đạt được nếu `lastSuccessfulBuild` «vẫn đọc như cũ» (tính ra 33);
  - (b) falsifier «khong_tu_duyet.py, jenkins_hang.py đỏ» của AC-690: hai test đó giả `runner.run` theo tên lệnh, nên chắc chắn đỏ cho tới khi thêm đáp giả `ke-hoach-doc`;
  - (c) B-1 (AC-696, đọc `status_table`) mô tả sai, xem §5.
- Có 3 hành vi bị đổi mà PRD ghi «không đổi»:
  - AC-690 làm mất `owner.need_scope()` (bản cũ có nhờ «trigger» nằm trong `runner.WRITES`);
  - AC-690 làm thời hạn chạy thay đổi;
  - AC-691: build bị xoá không còn `doc_loi`, trừ khi giữ đường dự phòng.
- Nên **không sửa** `bo-skill/jenkins/scripts/jenkins.py`. Bảng sha256 trong `bo-skill/README.md` thuộc jig-svc-loi, và `tests/bo_skill.py` giữ bảng đó đúng với tệp. Gate song song làm được trong `jenkins_cfm.py`, bằng cách gọi lại `J.cmd_gate` của skill (xem §1).
- Chủ khác phải đổi gì:
  - đáp giả `ke-hoach-doc` trong `tests/pham_vi.py`, `tests/gop.py` (MỒ CÔI) và các e2e `*_kho`;
  - Git sửa dòng trong AC-696 và câu B-1.
  - Không chạm lõi nếu `build_plan` tự gọi `owner.need_scope()`. Không cần đổi stack.
- AC-506 **còn hiệu lực**. AC-359 và AC-360 đã vào mã. AC-374 đã tách thành AC-602 đến AC-605 và đã vào mã; quyền submit không còn đọc trong `waiting_read`. Số dòng của plan 12-10 đã lệch (xem §4).

## 1. AC-690 — Check gate and build plan

**Tệp:dòng — sửa thành:**
- `man/jenkins/cau/jenkins.py:145-189` `build_plan`:
  - vòng repo ở `:171-186` gồm `job_takes` `:133-142`, `trigger` `:178`, `state` `:183`;
  - gate ở `:166`.
- `man/jenkins/cau/jenkins.py:225-238` `run_batch` (kiểm lại gate).
- `jenkins_cfm.py:991-1043` `main_entry`: thêm lệnh `ke-hoach-doc`, và chặn lệnh `gate` trước `J.main()` ở `:1043`.
- **Bỏ** `bo-skill/jenkins/scripts/jenkins.py:549-604` khỏi phạm vi. Có thể giữ nguyên tệp skill:
  - trước `J.main()`, gán `J.cmd_gate` bằng bản song song;
  - bản đó chạy `J.cmd_gate(Namespace(env, specs=[spec]))` cho từng spec trong pool, với `J.out` trỏ vào bộ đệm riêng của từng luồng;
  - hàm `add("gate", cmd_gate…)` ở skill `:968` đọc tên global lúc chạy `main()`, nên phép gán có tác dụng.
- Nếu vẫn muốn sửa skill: jig-svc-loi phải cập nhật bảng sha ở `bo-skill/README.md`, và `tests/bo_skill.py` phải xanh.

**Số lời gọi — sửa thành:**
- `findjobs` đã bị thay bằng mẫu URL (`jenkins_cfm.py:28-33`), nên không có GET thư mục. «5n» đúng: gate làm 2 GET mỗi repo, `tham-so`, `trigger` và `state` mỗi lệnh 1 GET.
- Falsifier «> 1 GET `job/api/json` mỗi repo» chỉ đạt khi tự dựng lại chữ in của `cmd_trigger` (`:586-612`) và `state_text` (`:391-396`). Dựng lại như vậy dễ lệch chữ so với skill.
- Đề nghị một trong hai:
  - (i) ghi rõ trong AC: một wrapper chỉ sống trong một tiến trình, GET trước `job/api/json` với tree hợp (`property[parameterDefinitions[name]]` + `BUILD_TREE`), rồi trả bản đó cho `jk.get` của `cmd_trigger`, `cmd_state`, `job_params` khi trùng URL. Chữ in vẫn là của skill;
  - (ii) nới thành «≤ 3 GET mỗi repo, song song, trong 1 tiến trình». Thời gian vẫn dưới 2,0 s: 10 repo ≈ 2 vòng × 3 × 0,15 s.

**Falsifier:**
- **Sửa thành:** «sau khi thêm đáp giả `ke-hoach-doc`, mọi assert cũ của `khong_tu_duyet.py`, `jenkins_hang.py`, `jenkins_ghi_prod.py` giữ nguyên mà đỏ thì sai». Lý do: các test này giả `runner.run` theo tên lệnh, nên với lệnh lạ chúng trả về chuỗi không phải JSON:
  - `jenkins_hang.py:152,174,188`;
  - `khong_tu_duyet.py:17`;
  - `jenkins_ghi_prod.py:92-100`.
- **Giữ:** > 2,0 s. Mã hiện tại ≈ 11 s (SUY), nên sẽ đỏ.
- **Giữ:** khoá `ma` sinh ngẫu nhiên, test golden phải loại nó ra.

**Thêm edge:**
- **E-J10 (phạm vi Project, FR-133).** Hiện nay `trigger` chạy thử nằm trong `runner.WRITES` (`cau/runner.py:31`), nên `/ke-hoach` gọi `owner.need_scope()` (`runner.py:189-190`). `ke-hoach-doc` là lệnh đọc nên mất bước kiểm này.
  - Sửa: `build_plan` tự gọi `owner.need_scope()` trước `ke-hoach-doc`. Không thêm vào `runner.WRITES`, vì đó là lõi.
  - Falsifier: `/ke-hoach` gọi ngoài phạm vi Project mà chạy được. Hồi quy: `tests/pham_vi.py:544,601,890`, `tests/gop.py:186`.
- **E-J11 (thời hạn).** Bản cũ: mỗi tiến trình con có hạn 300 s (`runner.py:186`), tổng có thể tới n × 300 s. Bản mới: một tiến trình, hạn L.
  - Đặt L ≥ 300 s. Thời gian chờ của mỗi GET giữ 60 s như skill (`http` `:65`).
  - Ghi vào §6 là đổi hành vi, vì Jenkins rất chậm có thể làm hỏng cả kế hoạch ở chỗ bản cũ chỉ chậm. Hoặc ghi rõ L = 300 là chấp nhận.
- **E-J12 (chữ log y hệt).** `log` của bản cũ là gate, rồi với mỗi repo: `"\n"` + stdout+stderr của `trigger` chạy thử + đầu ra `state` (`:179`, `:184`). Gồm cả:
  - câu `[LỖI] HTTP 404 <url>: <body>` từ `die()` của skill `J.main` (`:1003-1009`);
  - hướng dẫn token đã qua `cai_dat.trim_guide` khi `need()` thoát.
  - Bản mới phải ra từng byte như cũ, kể cả khi job 404 và khi `state` không có build («QUEUED? …»).
- **E-J13 (dừng ở repo hỏng).** Bản cũ không đọc các repo sau repo đầu tiên bị chặn (`is_value` `:174-177`, `trigger` rc≠0 `:180-181`). Bản mới đọc song song hết rồi ghép theo thứ tự, dừng ở mục hỏng đầu tiên.
  - `log`, `chan`, `ly_do` phải giống hệt, gồm cả phần log của các repo đứng trước.
  - Có thêm GET đọc ở các repo sau. Người dùng không thấy, nhưng phải ghi ra.
- **E-J14 (token cụm đích).** PROD thiếu hay sai dạng token: bản cũ `tham-so` thoát 2 (giữ param), rồi `trigger` rc 2 cho ra «the job rejected these params» kèm hướng dẫn. Bản mới phải ra cùng `chan`, `ly_do`, `log`.
  - Dựng client một lần ở luồng chính, trước pool, để `SystemExit` của `need()` không chết trong luồng (E-0.2).
- **E-J15 (cụm).** `ke-hoach-doc` gọi `pin(to_chuc.cluster(env))` như `trigger`, `state` (`jenkins_cfm.py:264-268`): bỏ token của cụm kia khỏi biến môi trường.
  - Gate vẫn là tiến trình riêng, chốt theo cụm của `GATE_SRC` (`cluster_of_args` `:252-256`). Ví dụ: PROD đọc PREPROD, có thể ở cụm nonprod.
  - Không gộp gate với `ke-hoach-doc` trong một tiến trình: hai cụm trong một tiến trình thì `pin()` không dùng được.
- **E-J16 (gate song song, lỗi giữa chừng).** Một spec gặp 401 hay 403 từ GitLab hay Jenkins (`cmd_gate` `:571-573` ném lên `J.main`): bản cũ đã in các dòng ✅/❌ trước đó, rồi `die(...)` exit 4.
  - Bản mới in đúng phần đầu theo thứ tự spec, rồi ném lỗi của spec đầu tiên hỏng.
  - Lý do: `run_batch` `:229` phân biệt «Could not recheck» với «Gate changed» bằng chuyện đã có dòng ✅/❌ hay chưa.
  - Bên gọi gate còn có `nguon/jenkins/client.check_gate` (`client.py:414-422`, Waiting, 1 spec dạng `nhóm/đường:ref`). Kết quả phải như cũ: `glproj` nhận đường có «/», `name = rsplit("/")`.
- **E-J17 (trùng repo).** Hai spec cùng repo (`build_plan` không khử trùng): vẫn ra 2 dòng gate, 2 mục, đúng thứ tự. Điều kiện `len(item) == len(specs)` (`:168`) giữ nguyên.
- **E-J1 đến E-J6: giữ.** E-J2 thêm: thư mục env thiếu thì `findjobs` vẫn trả URL (không GET), lỗi nằm ở GET job, câu lấy theo E-J12.
- **E-0.3:** không thêm luồng trong cầu. Pool chỉ nằm trong tiến trình con có một `JIG_DU_AN`, nên không cần `copy_context()`. Ghi rõ để phiên LÀM không thêm luồng ở cầu.
- **E-0.5:** PAUSE tắt cho `ke-hoach-doc` (không thêm vào danh sách `:992`). `set_pause(base, 0)` trong luồng đã có `_PAUSE_LOCK` (`:82-99`, AC-602). Đủ an toàn.

**Đổi hành vi — sửa thành:** «không đổi chữ và JSON. Đổi: (1) GET đọc thêm ở repo sau repo hỏng; (2) hạn L thay cho n × 300 s (E-J11)». Hai điểm này đưa vào §6, gán B-10.

## 2. AC-691 — bảng bỏ GET `api/json` từng build

**Tệp:dòng — sửa thành:**
- Tree nằm ở `jenkins_cfm.py:309-310`. Tree hiện **đã có** `actions[parameters[name,value],causes[_class,userId,userName]]`. Chỉ thiếu `_class` của action và `shortDescription` của cause, nên tree mới là `actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]`.
- `table()` thêm khoá `nguyen_nhan` và `ngat` cho từng ô (`:351-356`). Hai khoá này tính bằng **chung một hàm** với `wf_cfm.read_one` `:60-66`, gồm cả nhánh Jenkins cũ không có `_class`.
- `bang.rows` `:137`: đưa `so`, `kq`, `nguyen_nhan`, `ngat` của ô bảng vào `items`.
- `wf_cfm.read_one` `:46-84`: mục có dữ liệu bảng thì bỏ GET `:59`.
- `wf.details` `:78-109` giữ nguyên chữ ký. Các bên gọi khác vẫn đi đường cũ vì không có dữ liệu bảng: `bang.why` `:160`, `bang.compare` `:191`, `_replay_items` `jenkins.py:336`.

**Ngưỡng — sửa thành (mâu thuẫn số):**
- Số đo 20 repo: 26 wfapi (20 + 6 `lastSuccessfulBuild`) và 27 api/json (20 + 6 + 1 bảng).
- Nếu `lastSuccessfulBuild` «vẫn đọc như cũ» thì sau khi sửa còn 26 + 6 + 1 = **33 > 30**. Falsifier sẽ đỏ dù làm đúng.
- Chọn một:
  - (i) `lastSuccessfulBuild` cũng bỏ api/json (chỉ cần `stages`; đặt `dang=False`). Còn 27 lời gọi, giữ ngưỡng 30. **Sửa E-J8** cho khớp;
  - (ii) giữ E-J8 và đổi ngưỡng thành ≤ 33.
- Poll 4 build chạy: 1 + 4 = 5. **Giữ.**

**Thêm edge:**
- **E-J18 (khuôn đệm `_done`).** Mục lấy từ bảng phải vào `wf._done` với **đúng khuôn** của bản cũ: `so`, `dang`, `kq`, `tt`, `stages`, `nguyen_nhan`, `ngat`.
  - Ánh xạ: `kq` của bảng là `"BUILDING"` thì thành `kq: ""`, `dang: True` (bản cũ lấy `result or ""`, `:67`).
  - Lý do: Why failed? (`bang.why` `:164`), Compare và Replay sau đó đọc lại đệm này.
  - Falsifier: mở bảng, rồi Why failed?, Replay plan cho cùng build mà JSON khác bản cũ.
- **E-J19 (build bị xoá, sửa E-J7).** Bản cũ: wfapi 404 bị nuốt (`:55-58`), rồi api/json 404 thành `{"loi"}`, hàng có `doc_loi` (`bang.py:111-112`). Nếu bỏ api/json thì hàng mất `doc_loi`: đổi hành vi.
  - Luật: **wfapi 404 thì GET api/json như cũ.** Job freestyle không có wfapi cũng đi đường này, nên ra như cũ.
- **E-J20 (bảng đệm cũ hơn wfapi).** Bảng có thể cũ tới 8 s (`client.py:26`), wfapi thì mới.
  - Bảng nói BUILDING mà build đã xong: bản mới không đệm, không đọc log. Lượt sau sẽ sửa.
  - Hàng vẫn theo `kq` của bảng như hiện nay, nên JSON `hang` không đổi. Ghi để test golden không đòi `log` ở ca này.
- **E-J21 (bảng không có khoá mới).** Ô bảng **thiếu** khoá `nguyen_nhan` (khác `[]`) thì GET api/json như cũ. Hai nguồn đưa ra ô như vậy:
  - skill giả của các test khác: `tests/pham_vi.py:250`, `tests/gop.py:55`, `tests/e2e_gop_kho.py`;
  - bản `jenkins_cfm` cũ.
  - Không có luật này thì các test đó thấy `nguyen_nhan` rỗng, và hàng Replayed hay Rejected sai.
- **E-J22 (Jenkins giả của tôi).** `man/jenkins/tests/gia_jenkins.py:124-128` `last()` trả cause cố định «Started by user Tester» và không có `InterruptedBuildAction`.
  - Phải trả giống `api/json` của build (`:254-258`: `cause`, `ngat`). Nếu không, `jenkins_hang.py:61,66` (Replayed, Rejected) đỏ, hoặc xanh giả.
  - Thêm một assert chuỗi tree có `_class` và `shortDescription`, vì Jenkins giả bỏ qua `tree=`.
- **E-J9: giữ.** Đo thêm `status_table("")` (Compare, Secrets, Git đọc mọi env), không chỉ một env.

**Bên dùng `status_table` (E-0.12):**
- Chỉ thêm khoá.
- Secrets `man/secret/cau/sm.py:662,675` chỉ đọc `rc`, `sha`, `so`. Git `man/git/cau/mr.py:182` (PRD ghi `:234`, sai dòng) chỉ đọc `sha`, `kq`.
- `bang.compare` `:193` chuyển nguyên bảng lên trang, nên trang nhận thêm khoá. `jenkins.js` không đọc khoá lạ.
- Kết luận: **giữ «không đổi hành vi»**, với điều kiện có E-J19.

## 3. AC-692 — Replay plan song song

**Tệp:dòng — giữ:**
- `man/jenkins/cau/jenkins.py:321-389`: vòng ở `:340-387`, `replay_view` ở `:373`.
- `nguon/jenkins/wf_cfm.py:104-120`.
- `nguon/jenkins/wf.py:119-123`.

**Thêm edge:**
- **E-J23 (thứ tự lỗi).** Vòng cũ trả **lỗi đầu tiên theo thứ tự build**. Lỗi có thể đến từ hai chỗ: kiểm trên `det` (không gọi mạng, `:341-372`), hay `replay_view`, `R.disable` (`:373-384`).
  - Bản mới chỉ gọi `replay-xem` cho các build đứng trước build đầu tiên trượt bước kiểm trên `det`. Sau đó ghép theo thứ tự.
  - Ví dụ: build 1 `replay-xem` lỗi, build 2 trượt bước kiểm. Kết quả vẫn là lỗi của build 1.
- **E-J24 (giữ lệnh một URL).** `replay-xem <url>` một URL giữ nguyên khuôn in, vì `man/jenkins/tests/jenkins_replay.py` (khai ở `nguon/jenkins/TESTS:6`) gọi trực tiếp.
  - Nhiều URL thì đi lệnh mới (vd `replay-xem-nhieu`) hoặc in một dict theo URL.
- **E-J25 (không có script).** Trang replay không có textarea thì bản cũ trả `loi_script` và **không** GET job hay build (`:109-111`). Nếu chạy cả ba GET song song thì có thêm 2 GET thừa ở ca này: chấp nhận, ghi ra.
  - Lỗi riêng của một build vẫn là `{repo}: {loi}` như cũ.
- Helm (`kind == "helm"`) chỉ có 1 build: không đổi. Đây là test hồi quy, không phải đích tối ưu.

**Đổi hành vi — giữ:** không.

## 4. AC-506 (kế thừa) — `waiting_read` song song

**Còn hiệu lực — giữ.**
- AC-359, AC-360 đã vào mã (commit 72de53c, `run_part` `nguon/jenkins/waiting_read.py:151-161`).
- AC-374 đã tách thành AC-602 đến AC-605 và vào mã (a9eba66). Quyền submit nay gắn ở cầu (`client.submit_overlays`), không đọc trong `waiting_read` (docstring `:11`).
- Vì vậy điều kiện «AC-506 trước AC-374» (PRD 12-10 `:113`) không còn áp dụng.
- AC-507 (`doc-url`) **không** nằm trong D-127. Đừng làm kèm.

**Tệp:dòng — sửa thành (plan 12-10 đã lệch):**
- `read_jenkins` `:68-110`, `read_gitlab` `:113-133`, `unresolved` `:136-148`, `run_part` `:151-161`, `read` `:164-171`, `main` `:209-216`.
- `_PAUSE_LOCK` **đã có** (`jenkins_cfm.py:82`, AC-602). Plan 12-10 §1.1 chỉ còn bộ ghi theo luồng (`recorded`/`replay`).
- Kiểm token PROD trước bằng `K.token_state` (`:80-82`): giữ ở luồng chính, trước pool.

**Thêm edge:**
- **E-C3 (tạm ngừng theo thứ tự).** `PAUSE=True` ở `doc` (`:212`). Bản cũ: cụm gặp 401 thì dừng vòng, không gọi tiếp.
  - Bản song song: luồng A gặp 401 và `set_pause(base, 401)`, rồi luồng B cùng cụm GET thành công và gọi `set_pause(base, 0)` (`jenkins_cfm.py:135`). **Tạm ngừng bị xoá.**
  - Phải ghi lại theo luồng rồi phát theo thứ tự tuần tự, cắt ở lỗi đầu tiên (như AC-453 `:324-345`).
  - Falsifier: 1 build 401 xen giữa các build 200 cùng cụm, mà `jenkins-tam-ngung.json` không còn mục của cụm đó.
- **E-C4 (thứ tự khoá JSON).** `loi` là dict, key `jenkins` đứng trước `gitlab` như bản tuần tự. Khi Jenkins ∥ GitLab, mỗi bên ghi vào dict riêng rồi ghép theo thứ tự cũ. Test golden so từng byte.
- **E-C5 (`cho_tu` trùng).** `build.sort(cho_tu)` (`:160`) là sắp ổn định. Đầu vào phải cùng thứ tự với bản cũ: cụm theo `sorted`, build theo `sorted(J.running)`. Test có hai build cùng `cho_tu`.
- **E-C6 (luồng lồng nhau).** `K.mr_read` đã có pool 6 riêng (`jenkins_cfm.py:483`). Chạy cùng pool Jenkins thì tổng kết nối tới GitLab vẫn ≤ 8 (D-125). Ghi rõ không thêm pool cho `unresolved`.
- **E-C1: giữ.** Thêm: `SystemExit` ném ra trong luồng phải đi qua `future.result()` tới `run_part`. Không để `ThreadPoolExecutor` nuốt mất.

**Câu hỏi còn treo từ 12-10 (Q-P1):** D-125 ghi «Jenkins ≤ 6 luồng». Đó là **mỗi cụm** (12 đồng thời, ≈ 0,75 s) hay **tổng** (3 mỗi cụm, ≈ 1,0–1,1 s)? Cùng câu hỏi này áp cho AC-690 nếu sau này gộp cụm.

## 5. B-1 (AC-696, Git) — đụng `status_table` của tôi
- **Sửa thành:** «gate UAT vẫn kiểm thật lúc tạo tag» là **sai**.
  - `run_tag` (`man/git/cau/mr.py:222-245`) không chạy gate.
  - Gate UAT chạy lúc Trigger UAT (`build_plan` `:166`, `run_batch` `:227` kiểm lại ngay trước POST).
  - Falsifier thứ hai của AC-696 phải viết lại: «Trigger UAT sau đó vẫn chạy gate thật».
- **Thêm B-1b.**
  - Ref để trống thì commit tag lấy `sha` của build SIT trong bảng (`mr.py:184-185`). Bảng cũ tới 8 s nghĩa là **commit được gắn tag** có thể là commit cũ hơn, không chỉ là cảnh báo «Not the latest SIT build» bị trễ.
  - `True` thành `False` cũng bỏ `JIG_KIEM_LAI` (`client.recheck` `:59-61`): Build tag list sẽ chịu tạm ngừng 15 phút sau khi token bị từ chối.
  - Hai điểm này cần đưa vào Q1-3.
- **Sửa dòng:** `mr.py:182`, không phải `:234`.

## 6. Chủ khác, lõi, stack
| Ai | Đổi gì | Vì sao |
|---|---|---|
| lead (tệp MỒ CÔI) | `tests/pham_vi.py:244-256`, `tests/gop.py:55-61` thêm nhánh `C == "ke-hoach-doc"` in JSON giống kế hoạch; e2e `tests/e2e_gop_kho.py` cũng vậy | skill giả trả «OK» cho lệnh lạ, nên `/ke-hoach` hỏng và các assert ở `pham_vi.py:890,924,979` đỏ |
| jig-svc-loi | không gì, nếu chọn cách §1 (không sửa skill) | sửa skill thì phải cập nhật bảng sha ở `bo-skill/README.md` |
| jig-svc-git | sửa B-1, dòng `:182`, falsifier gate (§5) | — |
| stack | không | chỉ `concurrent.futures`, `threading` |

## 7. Bảng tổng hợp đề nghị sửa PRD
| Mục | Đề nghị |
|---|---|
| AC-690 tệp | bỏ `bo-skill/...:549-604`; thêm `jenkins_cfm.py:991-1043` |
| AC-690 «1 GET mỗi repo» | ghi cách (i) wrapper tree hợp, hay nới (ii) ≤ 3 GET song song |
| AC-690 falsifier test cũ | «sau khi thêm đáp giả, assert cũ giữ nguyên» |
| AC-690 edge | thêm E-J10 đến E-J17 |
| AC-690 hành vi | thêm B-10: GET thừa sau repo hỏng, hạn L thay n × 300 s |
| AC-691 tree | chỉ thêm `_class` (action) và `shortDescription` (cause) |
| AC-691 ngưỡng | ≤ 30 chỉ đạt khi `lastSuccessfulBuild` bỏ api/json (sửa E-J8), không thì ≤ 33 |
| AC-691 edge | thêm E-J18 đến E-J22; E-J7 thay bằng E-J19 |
| AC-692 edge | thêm E-J23 đến E-J25 |
| AC-506 | còn hiệu lực; sửa số dòng; thêm E-C3 đến E-C6; Q-P1 |
| B-1 | sửa câu gate; thêm B-1b; dòng `:182` |
