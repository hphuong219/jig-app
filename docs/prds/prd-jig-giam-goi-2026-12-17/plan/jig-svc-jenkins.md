# PLAN jig-svc-jenkins — giảm gọi (AC-690, AC-691, AC-692, AC-506), 2026-12-17

Dựa trên PRD v3.2 (dbd6f7c, Q1 duyệt theo đề xuất, Q1-8 = 720 s), `ky-thuat-q1.md`, `xet-v3/jenkins.md` (mục NHỎ áp ở đây), `xet-v3/jenkins-q18.md`.
Mã đọc: `release/2.4.4`, HEAD dbd6f7c. Viết tắt: `S:` = `bo-skill/jenkins/scripts/jenkins.py` (không sửa, D-131), `C:` = `man/jenkins/cau/jenkins.py`, `K:` = `jenkins_cfm.py` (gốc repo).
Stack: không đổi (chỉ `concurrent.futures`, `threading`, `argparse`, `json` của stdlib, đã dùng trong `K:`).

## 0. Tóm tắt
| AC | Tệp chính | Test receipt (mới) | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-690 | `K:` `main_entry` + 2 hàm mới; `C:133-189` `build_plan`, `C:225-238` `run_batch` (không đổi lời gọi gate) | `man/jenkins/tests/ke_hoach_song_song.py` | không phụ thuộc mã lõi; thứ tự theo lead (lõi AC-712 trước mọi AC có e2e) | M (sát L) |
| AC-691 | `K:304-361` `table`; `nguon/jenkins/wf_cfm.py:46-84`; `nguon/jenkins/wf.py:78-109`; `man/jenkins/cau/bang.py:137` | `man/jenkins/tests/bang_mot_vong.py` | sau AC-690 (cùng `K:`) | M |
| AC-692 | `C:321-390` `_replay_items`; `wf_cfm.py:104-120` + lệnh mới; `wf.py:119-123` | `man/jenkins/tests/replay_song_song.py` | sau AC-691 (cùng `wf_cfm.py`, `wf.py`) | S–M |
| AC-506 | `nguon/jenkins/waiting_read.py:68-110,151-171`; `K:82-100` bộ ghi tạm ngừng theo luồng | `man/jenkins/tests/waiting_song_song.py` | sau AC-690, AC-691 (cùng `K:`) | M |

Thứ tự đề nghị: **AC-690 → AC-691 → AC-692 → AC-506** (một chủ, làm nối tiếp). AC-690 đi đầu vì `tests/pham_vi.py` phải xong trước Secrets AC-699 (Q1-7).
Không AC nào cần `runner` có thế hệ (AC-712): không đệm mới ở cầu, không đường bỏ đệm mới.

### Mục NHỎ của XÉT v3 đã áp vào plan (§10)
- NHỎ 1: tệp là `jenkins_cfm.py` gốc repo; `pin` ở `K:1043`, `J.main()` ở `K:1044`.
- NHỎ 3: `ke-hoach-doc` không vào `READS` (`K:987`).
- NHỎ 4: Rebuild (`C:497`) đi qua `ke-hoach-doc` với 1 repo có `param_swap` (E-J20); chạy lại `jenkins_hang.py`, `jenkins_ghi_prod.py`.
- NHỎ 5: golden E-JW2 so thứ tự **list**, dict so theo khoá.
- NHỎ 6: test AC-506 tên `waiting_song_song.py`, khai `man/jenkins/tests/TESTS`; chạy lại `waiting_cum.py`, `waiting_quyen.py`, `cho_duyet.py`.
- NHỎ 7, 8: AC-691 golden so `bang` của `status_table` và `hang` của `/bang`; đo lạnh bằng `status_table(new=True)`.
- Bẫy `make check -j` (D-124): mọi test mới chỉ assert số lời gọi, số vòng (mốc giờ phía dịch vụ giả); thời gian chỉ in ở chế độ `--do`, ghi `do.md`.

---

## 1. AC-690 — Check gate and build plan gom và song song — M (sát L)

### 1.1 Tệp:dòng
**`jenkins_cfm.py` (của tôi)**
- `K:987` `READS`: không thêm `ke-hoach-doc`.
- `K:990-1044` `main_entry`:
  - nhánh mới `ke-hoach-doc` **trước** `pin` (`K:1043`): `plan_read(json.loads(sys.argv[2]))`, `sys.exit(0)`. PAUSE giữ False (không nằm trong danh sách `K:992`, E-J10).
  - nhánh `gate`: ngay trước `J.main()` (`K:1044`), khi `sys.argv[1] == "gate"` thì `J.cmd_gate = gate_par` (D-131: `main()` tra tên lúc chạy, S:968).
- Hàm mới (đặt sau `pin`, `K:264-269`):
  - `_Luong` = `threading.local()` cấp module (một biến, cần dòng pham-vi): giữ `argv`, `out`, `err`, `idx` của luồng.
  - `_ArgvTL(list)`: `__getitem__`, `__len__`, `__iter__` trả `argv` của luồng (không có thì `argv` gốc). **Chọn thay cho vá `argparse.ArgumentParser.parse_args`** mà PRD ghi: tương đương với skill thật (argparse đọc `sys.argv[1:]`, `sys.argv[0]`), và chạy được cả skill giả của `tests/cum_prod.py:200` (đọc thẳng `sys.argv[1]`, `[2]`). Xin lead nhận cách này (§5 Q-1).
  - `_DongTL`: proxy `sys.stdout`/`sys.stderr` theo `_Luong` (`write`, `flush`; còn lại `__getattr__` về luồng thật, kể cả `reconfigure` S:936-937). Chỉ cài trong lúc chạy pool, gỡ trong `finally`. Bắt được `out` (S:45), `die` (S:40), `guide_fill` (S:213) mà không gán lại từng hàm (D-130).
  - `_Chan(client, cut)`: bọc client đã dựng; trước **mỗi** `get` kiểm `_Luong.idx > cut.v` thì ném `_Bo` (phần tử bị bỏ, E-J7, E-0.6); `post` luôn ném `_CamGhi` (lớp chặn thứ hai, C3 của XÉT; `Guarded` cho `post` đi thẳng, `K:120`).
  - `_chay_lenh(argv) -> {"rc", "out", "err"}`: đặt `_Luong.argv/out/err`, gọi `J.main()`; bắt `SystemExit` (rc = `e.code`, như `table()` `K:322`), `WrongCluster` (in `error_kind`, rc 1, như `K:1053-1056`), lỗi lạ (traceback vào err, rc 1), `_Bo` (trả None). Sau parse ép `yes=False`: argv của `trigger` không bao giờ có `--yes`, và `assert` trên `Namespace` qua bọc `J.cmd_trigger` (một dòng, không chép chữ skill).
  - `plan_read(d)`: d = `{"env", "muc": [{"ten", "params", "swap": bool}]}`.
    1. `which = to_chuc.cluster(env)`; `pin(which)` (E-J6); dựng client **một lần** ở luồng chính: `jk = jenkins_of(which)`; lỗi dựng (`NotSet`, `SystemExit` của `need()`) → trả kết quả `trigger` của repo 1 (out/err thô, rc 2 hay 1), không repo nào khác (Q1-8 2d). `J.Jenkins = lambda *a, **k: _Chan(jk, cut)`. **Không** dựng `GitLab()` (Q1-8 2c).
    2. Pool `KE_HOACH_PAR = 6`; mỗi repo nối tiếp: `tham-so` (bằng `job_params` `K:595` chạy trong future con `result(timeout=30)`; quá hạn hay lỗi → `names = None`, giữ params như `C:136-142`) → lọc params như `C:139-141` → `trigger` qua `_chay_lenh(["trigger", env, ten, *params])` → nếu rc ≠ 0 thì cập nhật `cut = min(cut, i)` dưới khoá, không chạy `state` → `dich` như `C:182` → `state` qua `_chay_lenh`.
    3. In một dòng JSON `ensure_ascii=True`: `{"muc": [{"ten", "params", "dich", "trigger": {rc,out,err}, "state": {rc,out,err} | null} | null …]}` (null = bị bỏ vì sau `cut`). `GUIDE_MARK` không xuất hiện thô nhờ `ensure_ascii`.
  - `gate_par(a)`: luồng chính gọi `cmd_gate` gốc với `specs=[]` (kiểm env, dựng Jenkins và GitLab qua memo, `need()` in hướng dẫn đúng 1 lần, Q1-8 2b); gán `J.Jenkins`/`J.GitLab` trả client đã dựng bọc `_Chan`; pool 6, mỗi spec gọi `cmd_gate` gốc với `specs=[spec]` trong `_DongTL`; ghép stdout theo thứ tự spec; `HttpError` (401/403, S:569-570) của spec hỏng đầu là `cut`: in các dòng trước `cut`, rồi `raise` lại ở luồng chính để khối `except` của `J.main` in «[LỖI] HTTP …» và exit 4 (E-J9). rc = 1 nếu có spec trả 1.
- `K:1-18` docstring: thêm dòng lệnh `ke-hoach-doc`.

**`man/jenkins/cau/jenkins.py` (của tôi)**
- `C:133-142` `job_takes`: giữ hàm (không còn bên gọi trong `build_plan`; xoá nếu `rg` không thấy bên gọi khác — hiện chỉ `C:172`).
- `C:145-189` `build_plan`:
  - đầu hàm `owner.need_scope()` (E-J1; trước đây có nhờ `trigger` ∈ `runner.WRITES`, `cau/runner.py:31`).
  - `C:171-185`: tính `is_value` cho mọi repo trước (không I/O), chỉ gửi các repo đứng trước repo `is_value` hỏng đầu; gọi `runner.run("ke-hoach-doc", json.dumps({...}), limit=KE_HOACH_L)` với `KE_HOACH_L = 720` (Q1-8).
  - ghép lại đúng như cũ: mỗi repo `log += "\n" + trim(trigger)`; rc ≠ 0 → `chan` «the job rejected these params» (`C:181`); `log += trim(state)`; `trung` như `C:184`. `trim(x) = cai_dat.trim_guide(x.out + x.err, "Jenkins or GitLab token is missing or rejected. Open Setup.")` theo **từng lệnh** (E-J5, N3) — chỉ gọi hàm của `cai_dat.py` (chủ Setup), không sửa.
  - rc 124 (quá 720 s): `chan` với câu `runner.run` trả («Not finished after 720 s: ke-hoach-doc …»), B-11. JSON hỏng → `runner.classify`.
- `C:225-238` `run_batch`: **không đổi mã**; gate song song nằm trong con `gate` nên bước kiểm lại tự nhanh. POST vẫn tuần tự `C:239+` (D-125).

### 1.2 Test đơn vị
- **`man/jenkins/tests/ke_hoach_song_song.py`** (mới; chứa `AC-690`; khai `man/jenkins/tests/TESTS`). Skill thật + Jenkins giả `man/jenkins/tests/gia_jenkins.py` (thêm trễ `cham=0.15`, ghi `(t_bd, t_xong, phương thức, đường)` mỗi yêu cầu) + GitLab giả tối thiểu trong tệp. 10 repo, UAT. Ca:
  1. số con ≤ 2 (đếm `runner.child_run`); ≤ 3 GET mỗi repo; vòng gate ≤ 2·⌈n/6⌉ = 4, vòng kế hoạch ≤ 3·⌈n/6⌉ = 6 (vòng = cụm mốc giờ phía giả, Q1-8 mục 6);
  2. Jenkins giả nhận POST bất kỳ, hay GET có `/build` hoặc `buildWithParameters`, trong `/ke-hoach` → đỏ;
  3. golden: `muc`, `log`, `chan`, `ly_do` y từng byte bản tuần tự (bản cũ chạy bằng `git show HEAD~:man/jenkins/cau/jenkins.py` nạp tạm, hoặc golden chụp sẵn trong tệp), bỏ `ma`; gồm luồng xong ngược thứ tự (E-0.1);
  4. thiếu `GITLAB_PAT` / token Jenkins sai dạng: hướng dẫn 1 lần, exit 2, không dòng ✅/❌; `need()` ≤ 1 lần mỗi cụm;
  5. SIT, `GITLAB_PAT` rỗng: kế hoạch y cũ;
  6. repo 404: log có «[LỖI] HTTP 404 …», exit 4 (E-J3, E-J5);
  7. `trigger` repo 4 hỏng: log repo 1..3 đủ; `tham-so` 401 không cắt; 401 ở spec đầu gate: lời gọi bị từ chối gate ≤ 6, kế hoạch ≤ 12;
  8. repo 3 có hướng dẫn token trong log: JSON đúng, repo khác còn (E-J8);
  9. hai spec cùng repo (E-J10); Rebuild 1 repo `param_swap` = 2 GET (E-J20); luật param (E-J4: thiếu, thừa, có mặc định);
  10. `/ke-hoach` ngoài phạm vi Project → chặn (E-J1);
  11. `client.check_gate` (Waiting, 1 spec) ra y cũ (E-J9).
  - Chế độ `--do`: in giây trước/sau (10 repo, trễ 0,15 s) để ghi `do.md`; không assert thời gian.
- **Sửa đáp giả theo tên lệnh** (assert cũ giữ nguyên; D-124): `man/jenkins/tests/khong_tu_duyet.py`, `jenkins_hang.py`, `jenkins_ghi_prod.py` — thêm đáp `ke-hoach-doc` dựng từ đáp `tham-so`/`trigger`/`state` sẵn có (hàm nhỏ trong mỗi tệp, hoặc helper chung `man/jenkins/tests/gia_ke_hoach.py` của tôi).
- **Tệp mồ côi giao tôi (Q1-7)**: thêm nhánh `ke-hoach-doc` vào skill giả, nhánh này gọi lại chính skill giả cho `trigger`/`state` (`subprocess.run([sys.executable, __file__, "trigger", …])`) để chữ in và nhật ký gọi y cũ:
  - `tests/pham_vi.py:245-260` (skill giả), các ca `:544,601,890,924-925,939,979` không đổi;
  - `tests/gop.py:47-62`; `tests/e2e_gop_kho.py` (skill giả do `e2e_gop_cau.sh` dựng);
  - `tests/e2e_gop_cau.sh:44-47` (phần `/ke-hoach`; phần dry-run của Secrets để Secrets sửa sau, `git add -p`); `tests/e2e_gop_wk.js:46,58` chỉ kiểm lại, sửa nếu đếm lời gọi skill;
  - `tests/e2e_ma_nho.sh:60-80`, `tests/e2e_ma_nho.cjs:103`.
- **`tests/cum_prod.py`** (chủ jig-svc-argo): thêm ca `ke-hoach-doc` PROD (mọi yêu cầu tới Jenkins giả chỉ mang token PROD, không POST) và gate PROD chốt cụm PREPROD. **Cần Argo đồng ý** hoặc Argo tự thêm (§4).
- Khai make check (§4.8): test mới ở `man/jenkins/tests/` → chỉ `TESTS`. `tests/pham_vi.py`, `tests/gop.py`, `tests/cum_prod.py` đã có đích Makefile (`:101-108`) và tên ở `tests/LOI`. e2e (`e2e_gop_*`, `e2e_ma_nho.*`) không vào check.
- Chạy lại: `tests/pham_vi.py`, `tests/gop.py`, `tests/cum_prod.py`, `tests/bo_skill.py` (skill không đổi sha), `make test-man MAN=jenkins`, `make test-man MAN=cho` (check_gate).
- **Dòng `pham-vi.md`** (lead thêm cùng commit):
  - `| jenkins_cfm.plan_read(), jenkins_cfm.gate_par() (AC-690) | Project | pool KE_HOACH_PAR / 6 trong tiến trình con ke-hoach-doc, gate: cả tiến trình một Project (JIG_DU_AN), một cụm (pin); client dựng một lần trước pool; stdout/stderr theo luồng | man/jenkins/tests/ke_hoach_song_song.py |`
  - `| jenkins_cfm._Luong (AC-690) | tiến trình con | threading.local giữ argv, đầu ra, chỉ số của luồng trong pool ke-hoach-doc, gate | man/jenkins/tests/ke_hoach_song_song.py |`

### 1.3 e2e
- Không viết e2e mới. Hồi quy Mac (Authority chạy): `tests/e2e_gop_wk.sh`, `tests/e2e_ma_nho_mac.sh` sau khi sửa skill giả.
- **Authority thử thật (nonprod/TEST, chỉ đọc):** Jenkins › Trigger, UAT, 10 repo có rc-tag → Check gate and build plan: ghi giây trước/sau vào `do.md`; kiểm Jenkins không có build mới (không POST).

### 1.4 Tệp chung với chủ khác
- `tests/pham_vi.py` (tôi trước, Secrets AC-699 sau); `tests/e2e_gop_cau.sh`, `tests/e2e_gop_kho.py:89` (Secrets sửa sau tôi, `git add -p`); `tests/cum_prod.py` (Argo).
- `cai_dat.trim_guide` (Setup): chỉ gọi.

### 1.5 units.toml
`id = "AC-690"; type = "AC"; fr = ["FR-313"]; chu = "jig-svc-jenkins"; after = []; scope = ["jenkins_cfm.py", "man/jenkins/**", "tests/pham_vi.py", "tests/gop.py", "tests/e2e_gop_kho.py", "tests/e2e_gop_cau.sh", "tests/e2e_gop_wk.js", "tests/e2e_ma_nho.sh", "tests/e2e_ma_nho.cjs"]; receipt_cmd = "python3 tools/bien_lai.py AC-690 man/jenkins/tests/ke_hoach_song_song.py"`

---

## 2. AC-691 — bảng bỏ GET `api/json` từng build — M

### 2.1 Tệp:dòng
- **`K:309-310`** tree bảng: `actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]`.
- **`K:` hàm mới `causes_of(actions) -> (nguyen_nhan, ngat)`**: dời nguyên khối `wf_cfm.py:56-62` (start/stop, Jenkins cũ không `_class`) sang `K:` để hai bên dùng chung (wf_cfm đã `import jenkins_cfm as K`).
- **`K:351-356`** ô bảng: thêm `nguyen_nhan`, `ngat` (chỉ thêm khoá; khoá cũ giữ y).
- **`nguon/jenkins/wf_cfm.py:46-84`** `read_one`: item có `bang` (`so`, `kq`, `nguyen_nhan`, `ngat`) thì bỏ GET `api/json` (`:55`), dựng `so`, `dang = kq == "BUILDING"`, `kq = "" if BUILDING else kq` từ bảng (E-J11). wfapi 404 → GET `api/json` như cũ (E-J12). Item thiếu `nguyen_nhan` → đường cũ (E-J14). `lastSuccessfulBuild` không có `bang` → đường cũ. `:56-62` gọi `K.causes_of`.
- **`nguon/jenkins/wf.py:84-89`** `details`: `ask` chuyển thêm `bang` khi item có (hiện chỉ url/log/log_neu, `:88`). Chữ ký giữ; `_done` nhận mục đúng khuôn.
- **`man/jenkins/cau/bang.py:137`** `rows`: item thêm `"bang": {so, kq, nguyen_nhan, ngat}` lấy từ ô bảng (`have`). `why`, `compare`, `_replay_items` không đổi (đi đường cũ).
- **`man/jenkins/tests/gia_jenkins.py:124-128`** `last()`: thêm `shortDescription` cho cause, `InterruptedBuildAction` khi build có `ngat`, ghi lại tham số `tree=` để assert chuỗi tree có `_class`, `shortDescription` (E-J15). Chỉ thêm khoá.

### 2.2 Test đơn vị
- **`man/jenkins/tests/bang_mot_vong.py`** (mới; `AC-691`; khai TESTS). 20 repo, Jenkins giả đếm lời gọi:
  1. lạnh `status_table(new=True)` + `bang.rows`: ≤ 33 lời gọi; `buoc` ≤ 6 vòng (mốc giờ phía giả);
  2. poll 4 build đang chạy: ≤ 5 lời gọi;
  3. golden: `bang` của `status_table` (khoá cũ y từng byte, chỉ thêm `nguyen_nhan`, `ngat`), `hang` của `/bang` y cũ kể cả `rc`, `sha`, `so`;
  4. Replayed còn `dau`; Rejected còn `tu_choi`; build bị xoá (wfapi 404) còn `doc_loi`; BUILDING → `kq ""`, `dang True`; Why failed?, Compare, Replay sau khi `_done` lấy từ bảng ra y cũ;
  5. ô thiếu `nguyen_nhan` → có GET `api/json`;
  6. `--do`: giây và cỡ phản hồi bảng 20 repo, `status_table("")` (E-J16) → `do.md`.
- Chạy lại: `jenkins_hang.py`, `jenkins_bang_song_song.py`, `jenkins_midnight.test.cjs`, `man/secret/tests/sm_cmp_jenkins.py`, `man/git/tests/tag.py`, `tests/skill_replay.py` (dùng `gia_jenkins`), `tests/jenkins_bang.py`, `tests/pham_vi.py`, `tests/gop.py`, `tests/e2e_gop_kho.py` (E-J14).
- pham-vi.md: không cần dòng mới (không thêm luồng, không thêm biến module).

### 2.3 e2e
- Không. **Authority thử thật:** Jenkins › Status, 20 repo, Refresh lạnh (mở lại app): ghi số lời gọi/giây vào `do.md`.

### 2.4 Tệp chung: không (Secrets, Git chỉ chạy lại test).

### 2.5 units.toml
`id = "AC-691"; type = "AC"; fr = ["FR-313"]; chu = "jig-svc-jenkins"; after = ["AC-690"]; scope = ["jenkins_cfm.py", "nguon/jenkins/wf_cfm.py", "nguon/jenkins/wf.py", "man/jenkins/**"]; receipt_cmd = "python3 tools/bien_lai.py AC-691 man/jenkins/tests/bang_mot_vong.py"`

---

## 3. AC-692 — Replay plan song song — S–M

### 3.1 Tệp:dòng
- **`nguon/jenkins/wf_cfm.py`**: tách thân `cmd_replay_xem` (`:104-120`) thành `replay_one(u) -> dict` (3 GET: `replay/`, `job api/json`, `build api/json` chạy song song trong pool 3; trang không có script thì vẫn trả `loi_script`, chấp nhận 2 GET thừa, E-J19). `cmd_replay_xem(u)` in `replay_one(u)` y khuôn cũ (E-J18). Lệnh mới `replay-xem-nhieu`: stdin `[url…]` (≤ `REPO_MAX`), pool 6 → `{url: dict | {"loi"}}`; lỗi một build bắt trong luồng như `read_one` (`:82-83`). `main` `:219+` thêm nhánh; docstring `:3-15`.
- **`nguon/jenkins/wf.py:119-123`**: thêm `replay_views(urls) -> dict` (một `run("replay-xem-nhieu", stdin=…, limit=90)`); `replay_view` giữ.
- **`C:321-390`** `_replay_items` (kind `replay`): tách kiểm thuần trên `det` (`C:340-354`) thành hàm `_kiem(u)`; lượt 1 tìm build đầu trượt kiểm; gọi `wf.replay_views(urls[:đầu_trượt])` một lần; lượt 2 đi như cũ theo thứ tự URL dùng kết quả đã có → lỗi trả về là lỗi đầu theo thứ tự build (E-J17). Helm (1 build) không đổi.

### 3.2 Test đơn vị
- **`man/jenkins/tests/replay_song_song.py`** (mới; `AC-692`; khai TESTS): 6 build, `_done` trống, Jenkins giả trễ 0,15 s: ≤ 2 con, ≤ 1 vòng sau `buoc`; `diff`, `bam`, câu chặn y cũ; build 3 trượt kiểm `det` → không GET replay của build 4..6; build 2 lỗi `replay-xem` + build 3 trượt kiểm → trả lỗi build 2; `replay-xem <url>` một URL khuôn cũ; `--do` → `do.md`.
- Chạy lại: `jenkins_replay.py`, `tests/skill_replay.py`.
- **Dòng `pham-vi.md`**: `| wf_cfm.cmd_replay_nhieu(), wf_cfm.replay_one() (AC-692) | Project | pool 6 build × 3 GET trong tiến trình con wf_cfm: cả tiến trình một Project (JIG_DU_AN), client theo cụm của từng URL | man/jenkins/tests/replay_song_song.py |`

### 3.3 e2e
- Không. **Authority thử thật:** Replay plan 6 build hỏng ở SonarQube (TEST), chỉ dựng kế hoạch, không gửi.

### 3.4 units.toml
`id = "AC-692"; type = "AC"; fr = ["FR-313"]; chu = "jig-svc-jenkins"; after = ["AC-691"]; scope = ["nguon/jenkins/wf_cfm.py", "nguon/jenkins/wf.py", "man/jenkins/**"]; receipt_cmd = "python3 tools/bien_lai.py AC-692 man/jenkins/tests/replay_song_song.py"`

---

## 4. AC-506 — `waiting_read doc` song song — M

### 4.1 Tệp:dòng
**`jenkins_cfm.py`**
- `K:82-100` `set_pause`: `_PAUSE_LOCK` đã có (AC-602). Thêm `_PAUSE_REC = threading.local()`: có `_PAUSE_REC.log` (khác None) thì chỉ ghi `(base, code)` rồi trả; hàm `recorded(fn, *a) -> (giá trị, lỗi, log)` (bắt `BaseException`, kể cả `SystemExit`, `NotSet`) và `replay(log)`. Không đổi `table()` (AC-453 giữ nguyên, tránh đụng receipt cũ).

**`nguon/jenkins/waiting_read.py`**
- `:68-110` `read_jenkins` tách:
  - `read_cum(which, cum_envs) -> (builds, loi, cum_loi, log)`: token PROD kiểm ở **luồng chính** trước pool (`:77-79` giữ); `jenkins_of` một lần; `/me` ∥ `J.running` (lỗi `/me` ưu tiên như thứ tự cũ); lọc `owner_of`; pool `WAIT_PAR = 6` theo thứ tự `sorted` URL; mỗi build: `J.inputs` → `api/json` → `stages` nối tiếp, chạy trong `K.recorded`.
  - **Cắt** theo chỉ số nhỏ nhất `cut` (dưới khoá, kiểm trước mỗi GET bằng bọc client như `_Chan` của AC-690): (a) lỗi ném ra (`api/json`, `/me`, `running`), (b) **bản ghi tạm ngừng 401/403** ở luồng đó — vì `J.inputs` (S:399-403) và `stages` (`:50-55`) nuốt `HttpError`; bản cũ chỉ dừng được nhờ tệp tạm ngừng chặn các GET sau (`K:126-128`). Build `< cut` giữ, build ở `cut` giữ theo kết quả của chính nó, build `> cut` bỏ (E-JW1, E-JW4, E-0.6). Phát lại `log` tạm ngừng theo thứ tự tới `cut`.
  - `read_jenkins(out)`: pool 2 cụm; ghép theo thứ tự cụm đã sắp (nonprod trước, `:72`) rồi URL (E-JW3); lỗi nonprod → `loi.jenkins`, lỗi prod → `cum_loi.prod` (`K.prod_state`, hợp đồng AC-359); cụm này ném lỗi lạ thì cụm kia vẫn ghép, rồi mới ném lại cho `run_part` (E-JW5, golden ghi ngoại lệ). Không kiểm quyền submit; khuôn build giữ `cum`, `duoc`.
- `:164-171` `read`: `which == "all"` thì `run_part("jenkins")` ∥ `run_part("gitlab")` (pool 2), mỗi bên ghi dict riêng rồi ghép theo thứ tự cũ. `unresolved` (`:136-148`) giữ tuần tự.
- `:1-14` docstring.

### 4.2 Test đơn vị
- **`man/jenkins/tests/waiting_song_song.py`** (mới; `AC-506`; khai TESTS, và `nguon/jenkins/TESTS` để `make test-man MAN=cho` chạy). Skill giả trễ 0,15 s, 2 cụm, 8 chờ + 6 chạy, 2 build cùng `cho_tu`:
  1. số lời gọi ≤ 34 (ca không lỗi); vòng ≤ ước của pool (mốc giờ phía giả);
  2. `build` đúng thứ tự list bản tuần tự (dict so theo khoá, E-JW2); thứ tự giữ qua 2 lượt poll;
  3. cụm PROD `SystemExit`/401 → build nonprod đủ, `cum_loi.prod` có, `loi.jenkins` không có mục PROD (E-JW4);
  4. luồng A 401 (ở `inputs`, bị nuốt), luồng B sau đó 200 → tạm ngừng còn, build sau A không gửi, số lời gọi bị từ chối ≤ 6 (E-JW1, E-0.6);
  5. nonprod `ValueError` → prod vẫn có, `loi.jenkins = ODD` (E-JW5);
  6. `doc all`: GitLab trễ → tổng ≈ max, không cộng (đo bằng mốc giờ);
  7. 50 luồng `set_pause` → `PAUSE_FILE` JSON hợp lệ, không còn `.tmp`.
  - `--do` → `do.md` (trước đo 12-10: 34 lời gọi, 5,26 s).
- Chạy lại: `waiting_cum.py`, `waiting_quyen.py`, `jenkins_bang_song_song.py`, `jenkins_prod_tu_choi.py`, `man/cho/tests/cho_duyet.py`.
- **Dòng `pham-vi.md`**:
  - `| waiting_read.read_jenkins(), waiting_read.read_cum(), waiting_read.read() (AC-506) | Project | pool 2 cụm × WAIT_PAR build, Jenkins∥GitLab trong tiến trình con waiting_read: cả tiến trình một Project (JIG_DU_AN); set_pause ghi lại theo luồng rồi phát theo thứ tự cụm, build | man/jenkins/tests/waiting_song_song.py |`
  - `| jenkins_cfm._PAUSE_REC, jenkins_cfm.recorded() (AC-506) | tiến trình con | bộ ghi tạm ngừng theo luồng | man/jenkins/tests/waiting_song_song.py |`

### 4.3 e2e
- Không viết. Hồi quy Mac (Authority/cho): `tests/e2e_cho_midnight_wk.sh`. **Authority thử thật:** mở Waiting on me ở nonprod khi có build chờ, ghi giây vào `do.md`.

### 4.4 Tệp chung: không (Waiting chỉ chạy lại `cho_duyet.py`; hợp đồng `cum_loi.prod` giữ).

### 4.5 units.toml
`id = "AC-506"; type = "AC"; fr = ["FR-273"]; chu = "jig-svc-jenkins"; after = ["AC-690", "AC-691"]; scope = ["nguon/jenkins/waiting_read.py", "jenkins_cfm.py", "man/jenkins/tests/**", "nguon/jenkins/TESTS"]; receipt_cmd = "python3 tools/bien_lai.py AC-506 man/jenkins/tests/waiting_song_song.py"`

---

## 5. Cần chủ khác, câu hỏi
- **Lead:** sửa `.shield/chu.toml`: `tests/gop.py`, `tests/e2e_gop_kho.py`, `tests/e2e_gop_cau.sh`, `tests/e2e_gop_wk.js`, `tests/e2e_ma_nho.sh`, `tests/e2e_ma_nho.cjs`, `tests/pham_vi.py` → jig-svc-jenkins (Q1-7). Thêm các dòng `pham-vi.md` ở 1.2, 3.2, 4.2 cùng commit từng AC.
- **jig-svc-argo:** đồng ý cho tôi thêm ca `ke-hoach-doc` vào `tests/cum_prod.py`, hoặc tự thêm (1.2).
- **jig-svc-secret:** sửa phần dry-run `e2e_gop_cau.sh`, `e2e_gop_kho.py:89` sau AC-690; `pham_vi.py` sau AC-690.
- **jig-svc-loi:** không cần (không đổi `runner.run`, không đổi skill, `tests/bo_skill.py` giữ sha).
- **Q-1 (lead):** dùng `sys.argv` theo luồng (`_ArgvTL`) thay cho vá `parse_args` như chữ PRD AC-690 — tương đương với skill thật, chạy được skill giả của `cum_prod.py`. Đồng ý?
- **Q-2 (lead):** AC-691 thêm `nguyen_nhan`, `ngat` vào ô `bang` của `status_table` (Secrets, Git đọc theo khoá). Tôi hiểu falsifier «khác bản cũ» là khoá cũ y từng byte (bất biến §1 «chỉ thêm khoá»). Đúng?
- **Phát hiện mới (AC-506, ghi vào E-JW1 nếu lead muốn):** `J.inputs` và `stages` nuốt `HttpError`; điểm cắt phải lấy cả từ bản ghi tạm ngừng 401/403, không chỉ từ ngoại lệ.
- Stack: không đổi.
