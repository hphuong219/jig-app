# PLAN PRD chỉ báo tác vụ: phần Secrets (jig-svc-secret), 2026-12-11

AC của màn: **AC-481a** (cầu) và **AC-481b** (trang). Nguồn: `xet/jig-svc-secret.md`, `xet/jig-svc-loi.md` §5.1 bản sửa (vòng 2),
`xet/jig-svc-vo.md` §2 và vòng 2 (V1, V3, V9), PRD §3 D-102..D-105, §7 Q-S5, Q-S6 (không khai Sign in AWS và dò profile).

**Gốc số dòng.** Lấy theo `feat/bo-phien-prod-2026-12-08` ở 3ffdc3c. Nhánh này đã chứa PR #16 (`git merge-base --is-ancestor` đúng).
AC-382..AC-386 của PRD bỏ phiên PROD chưa làm và sẽ sửa `midnight.fetch`, `midnight.push_plan`, `midnight.reveal`, `sm.js`.
Vì vậy phiên LÀM tìm chỗ sửa theo **tên hàm** và chuỗi neo ghi dưới đây, không tin số dòng.

**Baseline (3ffdc3c, .203):** `python3 man/secret/tests/sm_midnight.py` XANH (0 hỏng); `node --test man/secret/tests/sm_do.test.cjs` 21/21.

## AC-481a — Cầu Secrets: huỷ thì con chết, khoá nhả, tệp không đổi, Compare không ghi đè, Push trả `xong/tong`

### Sửa
1. `nguon/aws/client.py:23-36` `run_sm`
   - `subprocess.run(...)` (`:29-32`) đổi sang `runner.child_run([py, SM_PY, *params_of], limit, cwd=str(config.ROOT), env=owner.child_env(PATH=config.PATH_ENV, PYTHONUNBUFFERED="1"))`.
     `PYTHONUNBUFFERED` là để dòng `[OK] <key>` của skill (`bo-skill/aws-sm/scripts/aws_sm.py:740`, `print` không flush) còn khi bị `killpg`. Không sửa skill (ghim sha).
   - rc 124 giữ câu «Not finished after …» và nối phần đã đọc.
   - rc 130/131 (`runner.HUY_TRUOC`, `runner.HUY_DO`) trả `(rc, out + err)` **nguyên**: không qua `trim_guide` và không qua nhánh «install boto3».
   - Import `runner` từ `cau`. Bỏ `import subprocess`. Docstring `:1-4` thêm một câu.
2. `nguon/aws/sm_ds.py:22-40`
   - `_run`: đổi `subprocess.run` (`:26-29`) sang `runner.child_run(..., limit, cwd=…, env=owner.child_env(PATH=config.PATH_ENV))`. Không cần `PYTHONUNBUFFERED`, vì `sm_boto` in một JSON ở cuối.
   - `_fail` (`:33`): nhánh đầu tiên là rc 130/131 → `{"loi": "Cancelled.", "huy": True}`. Không gắn `dang_nhap`.
   - `get_values` (`:61-66`): giữ chữ ký `(rc, loi)`. Người gọi đọc rc.
   - Sau AC-516 (tăng tốc 2), `probe` đi qua `_run`, nên tự có Cancel. Không phải sửa thêm.
3. `nguon/aws/sso.py:107-138` `sts`
   - `subprocess.run` (`:120-121`) đổi sang `runner.child_run([aws, "sts", …], STS_LIMIT, env=cai_dat.run_env())`. `stdin` để `None`; Lõi cho `child_run` đóng stdin, cần kiểm lại khi AC-474 xong.
   - **Bẫy mới (XÉT chưa có):** rc 130/131 **không ghi** `_sts_memo`. Nếu ghi, Cancel một Push làm profile mang «Session expired» suốt `STS_TTL` = 60 s.
     Trả `{"rc": rc, …}` mà không nhớ.
4. `man/secret/cau/sm.py`
   - `sm_push_plan` (`:438-468`): sau `aws.run_sm` (`:449`), rc 130/131 → `{"loi": "Cancelled.", "huy": True}`. `with plan_file(plan)` đã nhả khoá.
   - `sm_push` (`:471-506`), sau `:499-504`:
     - rc 130/131 thì vẫn `note_pushed` và `log_event` như hiện nay (`:500-502`).
     - `log_action("push", …)` ghi trạng thái `"huy"` khi rc 130, `"khong_ro"` khi rc 131 (D-104), không ghi `"loi"`.
     - Trả thêm `huy: True, xong: len(ok ∩ selected), tong: len(selected)`.
     - rc 131 và còn key chưa `[OK]` thì thêm `khong_ro: True` và `dang`. `dang` là key **đầu tiên** theo thứ tự `plan["items"]`, nằm trong `selected` mà không có trong `ok`, tức key skill đang ghi lúc bị giết.
     - `loi` là câu D-103: «Cancelled. k of n secrets were already pushed to ENV. 1 may have been pushed — run Push to AWS again to see what AWS has.» (bỏ vế «may» khi không có `khong_ro`).
     - `push_plans.pop` (`:487`) giữ nguyên: mã kế hoạch dùng một lần, nên sau Cancel phải dựng lại danh sách (dry-run tự thấy key đã lên nhờ `current_sha256`).
   - `_run_compare` (`:741-778`):
     - Popen (`:755`) thêm `start_new_session=True`, rồi gọi `runner.watch(p)` ngay sau Popen.
     - `threading.Timer(COMPARE_TTL, p.kill)` (`:757`) đổi thành `functools.partial(runner.kill_group, p)`, để cháu không còn sống sót.
     - Kiểm `runner.cancelled()` ở đầu hàm (sau `project.scanned()` của `run_compare` `:737`, vì `join` luồng Find không huỷ được) và sau `p.wait()`.
       Bị huỷ thì `raise` một lớp riêng `_Huy`. `except _Huy`: **không** ghi `found`, `tmp.unlink(missing_ok=True)`, rồi `log_event("DOI-CHIEU", env, mode_flag, file.name, "huy")`.
       `finally` (`:776-778`) giữ nguyên, nên `compare_lock` luôn được nhả.
     - Nhánh `except (OSError, ValueError, RuntimeError)` (`:774-775`) cũng hỏi `runner.cancelled()` trước khi ghi đè (FR-266: không ghi đè kết quả cũ).
   - `start_compare` (`:781-792`): không đổi. Khi gọi từ `POST /sm/doi-chieu`, luồng `owner.spawn` mang `id` của request, nên Cancel giết được.
5. `man/secret/cau/midnight.py`
   - `fetch` (`:262-325`):
     - Ngay sau `listed = secrets(pid)` (`:273-275`): `listed.get("huy")` thì trả nguyên. Dòng này đã có sẵn qua nhánh `loi`; chỉ cần kiểm bằng test.
     - Nhánh `rc or not tmp.is_file()` (`:291-293`): rc 130/131 → `log_action("fetch", "huy", …)`, trả `{"loi": "Cancelled. The file is unchanged.", "huy": True}`. Không gắn `dang_nhap`.
     - `sm.start_compare(e, "build")` (`:325`, tự so sau Fetch) bọc `with runner.task(""):`. Lý do: Cancel tới muộn (bia mộ 30 phút) không được giết lượt so dùng chung (D-104).
   - `push_plan` (`:328-342`): sau `profiles()` (`:333`), `runner.cancelled()` → `{"loi": "Cancelled.", "huy": True}`. Lý do: `sts` có thể bị giết trong `profiles()`, rồi profile hiện `status != "ok"` và trang hiện thẻ khoá sai.
   - `_locate_one` (`:76-94`): bọc thân bằng `with runner.task(""):`. Đây là dò profile dùng chung (D-104, Q-S6); Cancel C (dựng danh sách Push) không được giết nó, và không được đặt `_loc_err`.
     Sau AC-516, hàm đổi thành `_locate_one(envs)` một luồng mỗi lượt: vẫn bọc như vậy.
   - Docstring đầu tệp, nếu có liệt kê hàm công khai: thêm câu «huỷ được theo tác vụ (AC-481a)».

Không đổi: `/sm/dang-nhap` (Sign in, có Cancel riêng, Q-S5), `/sm/profile` (poll nền), mọi route đọc hay ghi tệp cục bộ, route 1.22 còn giữ (`/sm/fetch`, `/sm/day-lap`, `/sm/do`, `/sm/lap`). Các route 1.22 tự có `killpg` vì đi qua `client.run_sm`.

### Test receipt (phải chứa chuỗi `AC-481a`)
- **Mới:** `man/secret/tests/sm_huy.py`, chỉ thư viện chuẩn, theo khuôn `sm_midnight.py`: thư mục tạm, `CAU_AWS_PY` trỏ skill giả, `CAU_AWS_BOTO_PY` trỏ `sm_boto` giả, `CAU_DOI_CHIEU_PY` trỏ `doi_chieu_env` giả, `AWS_CONFIG_FILE` giả, `aws` giả có `sts`.
  Huỷ bằng `runner.cancel(id)` từ luồng khác, trong khi luồng gọi chạy dưới `with runner.task(id)`. Không chạy cầu HTTP.
  Mỗi ca xảy ra thì AC sai:
  1. Skill giả `upload --execute` in `[OK] a`, `[OK] b` (không flush) rồi chạy `sleep 60` dưới nó (cháu). Huỷ ở 0,5 s. Sai nếu: 2 s sau `sm_push` chưa trả; `ok != [a, b]`; thiếu `huy`; `xong != 2`; `tong != 5`; thiếu `khong_ro`; `dang != c`; ma trận `.jig` không có `a`, `b` trong `da_day`; còn tiến trình `sleep` của nhóm.
     Chạy lại với `client.run_sm` đã bỏ `PYTHONUNBUFFERED` (vá trong test) thì phải ra `ok == []`, để chứng minh ca này đo đúng thứ cần đo.
  2. Sau ca 1, `sm.sm_lock` còn giữ (`acquire(blocking=False)` là False), hoặc `plan_file` của `plans/upload_plan.json` còn khoá.
  3. `sm_boto get` giả chạy `sleep 60`, rồi huỷ `fetch`. Sai nếu: `aws_secrets_sit.json` đổi một byte; còn tệp `.jig-lay-*`; kết quả không có `huy`; có `dang_nhap`; `sm.compare_lock` bị lấy (lượt so mới được mở); Activity có dòng `fetch … loi`.
  4. `doi_chieu_env` giả mở cháu `sleep 60`. Huỷ sau 0,3 s. Sai nếu: 2 s sau `os.killpg(pgid, 0)` không ném `ProcessLookupError`; tệp kết quả so của env khác bản trước khi so (byte); `compare_lock` còn giữ; `compare_running` còn nội dung.
  5. Huỷ trước (bia mộ), rồi gọi `sm_push`. Skill giả ghi một tệp đánh dấu khi chạy: tệp đó có thì sai, và kết quả không có `huy` hay `xong != 0` cũng sai.
  6. `aws sts` giả `sleep 30`, gọi `push_plan` trong tác vụ, huỷ ở 0,3 s. Sai nếu: kết quả là `khoa` thay vì `huy`; hay `sso._sts_memo` có mục rc 130/131.
  7. Tác vụ X gọi `profiles()` làm `_locate` chạy nền với `locate` giả `sleep 2`, rồi huỷ X. Sai nếu luồng dò bị giết (`aws.measured` không được ghi sau 3 s), hay `_loc_err` có câu lỗi.
  8. Cancel tới muộn: `fetch` xong thật rồi mới `runner.cancel(id)`. Sai nếu kết quả có `huy`, hay lượt tự so (đã bọc `task("")`) bị giết.
- Mở rộng `man/secret/tests/sm_midnight.py`: không thêm ca. Chạy lại để chắc `child_run` không đổi chữ lỗi cũ (rc 3, 124, «install boto3»).
- `man/secret/tests/TESTS`: thêm dòng `man/secret/tests/sm_huy.py  # AC-481a: …`.
- Lệnh: `python3 tools/bien_lai.py AC-481a man/secret/tests/sm_huy.py man/secret/tests/sm_midnight.py`. Test hẹp trong vòng sửa: `python3 man/secret/tests/sm_huy.py`.
- Ở .203 được, chỉ cần Python ≥ 3.9 và `setsid`/`killpg` của Linux. Phiên LÀM chạy thêm một lần trên Mac qua `mac-check.sh` (`killpg` trên macOS).

### E2E
Không có e2e riêng cho phần cầu: falsifier đo bằng tiến trình thật, chỉ khác là skill giả. E2E nằm ở AC-481b.

### Phụ thuộc, thứ tự, cỡ
- **Trước:** AC-474 (Lõi: `task`, `cancel`, `cancelled`, `child_run` có `env=` và trả đầu ra một phần, `watch`, `kill_group` an toàn, `HUY_TRUOC`/`HUY_DO`).
  Không cần AC-475, vì Secrets không gọi urllib trong cầu.
- **Mềm:** AC-486 (vo: `STATUS_KIND` có `huy`, `khong_ro`). Thiếu nó thì dòng Activity `push huy` vẫn ghi, chỉ chưa hiện ở màn Activity.
- **PRD bỏ phiên PROD:** làm sau AC-383, AC-384, AC-386 (sửa `midnight.fetch`, `push_plan`, gỡ `prod_session.gate`), tức sau khi PR #17 vào main và rebase.
- **Tăng tốc Nhóm 2:** AC-516 sửa cùng `_locate_one` và `sm_ds`. Thứ tự đề nghị: **AC-516 trước** (Q2 đã duyệt, nhánh có sẵn), rồi AC-481a bọc `task("")` lên hàm mới.
  Nếu AC-481a vào trước, AC-516 phải giữ khối `with runner.task("")` khi viết lại `_locate_one`. Ghi câu này vào plan của AC-516.
- Thứ tự: AC-474 → (PR #16, PR #17, AC-516 vào main) → **AC-481a** → AC-481b.
- Cỡ **M**: 5 tệp mã của mình, khoảng 60 dòng; `sm_huy.py` khoảng 250 dòng. XÉT đã báo S–M; sau khi thấy thêm bẫy `sts` memo và ca 6–8 thì là M.

### Khai đơn vị (`.shield/units.toml`)
```toml
[[unit]]
id = "AC-481a"
type = "AC"
fr = ["FR-266"]
round_born = 1
chu = "jig-svc-secret"
title = "Cầu Secrets huỷ được theo tác vụ: AWS (client.run_sm, sm_ds._run, sso.sts) qua runner.child_run, Compare qua watch/kill_group; huỷ không hỏng khoá, tệp, kết quả so; Push trả xong/tong/khong_ro"
scope = ["nguon/aws/client.py", "nguon/aws/sm_ds.py", "nguon/aws/sso.py", "man/secret/cau/sm.py", "man/secret/cau/midnight.py",
         "man/secret/tests/sm_huy.py", "man/secret/tests/sm_midnight.py", "man/secret/tests/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-481a man/secret/tests/sm_huy.py man/secret/tests/sm_midnight.py"
falsifier = "Skill giả in [OK] a, [OK] b rồi treo; huỷ ở 0,5 s: sau 2 s sm_push chưa trả, ok != [a,b], xong != 2, tong != 5, thiếu khong_ro, hay còn tiến trình của nhóm thì sai; bỏ PYTHONUNBUFFERED mà ok vẫn [a,b] thì test hỏng. sm_lock hay compare_lock còn giữ, aws_secrets_<env>.json đổi một byte, kết quả so cũ bị ghi đè, sts nhớ rc 130/131, hay Cancel muộn giết lượt tự so sau Fetch thì sai"
after = ["AC-474"]
```
`fr`: PRD đặt AC-481a vào D-104, FR-266. Trong `units.toml` hiện chưa đơn vị nào ghi mã D- ở `fr`, nên ở đây chỉ ghi FR-266.

### Dòng cần khai trong `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
- `:50` `client.run_sm()`: «`owner.child_env`, kèm `--project` …» thêm «; chạy qua `runner.child_run` (nhóm tiến trình riêng, `killpg` khi huỷ tác vụ, AC-481a), `PYTHONUNBUFFERED=1` để còn dòng `[OK]` khi bị giết».
- `:51` `sm_ds._run()`: thêm «; qua `runner.child_run` (AC-481a)».
- `:20` và `:52` `sm.run_compare()`, `sm._run_compare()`: «`Timer` chỉ giết tiến trình con» đổi thành «Popen `start_new_session` + `runner.watch` (huỷ theo tác vụ); `Timer` gọi `runner.kill_group` (cả nhóm, AC-481a); bị huỷ thì không ghi kết quả so».
- `:57` `midnight._locate()`, `midnight._locate_one()`: thêm «; thân chạy trong `runner.task("")` (rời tác vụ, Cancel không giết lượt dò dùng chung, AC-481a)».
- `:71` `sso.sts()`: thêm «; qua `runner.child_run`, rc 130/131 không nhớ (AC-481a)».
- `midnight.fetch()`: hiện **không** có dòng riêng. Lượt tự so sau Fetch (`with runner.task("")` quanh `sm.start_compare`) dùng lại dòng `sm.run_compare()`. Nếu phép quét của Lõi (AC-474) đòi khai mỗi chỗ `runner.task("")`, thì thêm dòng `midnight.fetch()` «tự so sau Fetch rời tác vụ».
- **Cần Lõi xác nhận (AC-474):** phép quét `tests/pham_vi.py:202` có nhận `child_run(..., env=cai_dat.run_env())` ở `sso.sts` (dòng «cả Mac», không phải `owner.child_env`) không. Nếu không nhận, cần ngoại lệ cho dòng `:71`, vì `sts` là của máy, không thuộc Project.

### Stack
Không đổi. Chỉ dùng thư viện chuẩn (`functools`, `subprocess`, `os.killpg`) và biến môi trường `PYTHONUNBUFFERED` của Python. Không sửa `bo-skill/aws-sm`.

## AC-481b — Trang Secrets: Fetch, Refresh, Push, Fill, Compare khai `JIG.task`

### Sửa: `man/secret/trang/sm.js` (chỉ tệp này)
Nhãn, `han`, `nguon` theo bảng §1 của XÉT. Mọi lời gọi bên trong `fn` đổi `JIG.post/get` → `t.post/t.get`. Ở mọi chỗ, xét `r.huy` **trước** `r.loi`.
Hộp gõ env (`JIG.confirm`) đứng **ngoài** `JIG.task`, đúng D-105.

| # | Chỗ (chuỗi neo) | Bọc | Có `huy` thì |
|---|---|---|---|
| A | Fetch `:334-336` (`'/sm/fetch-mot'`) | `JIG.task('Fetching N ENV secrets', …, {han:120, nguon:'AWS'})` quanh POST và GET `/sm/ds` theo sau | bỏ `.sm-busy`, không toast `err`, không đụng `cur.status`. Toast `info` do `JIG.task` dựng |
| B | Refresh `:257` (`'/sm/ds?profile='`) | chỉ khi `fresh` (nút retry `:259`, sau Sign in): `JIG.task('Loading secrets from <profile>', …, {han:120, nguon:'AWS'})`. Lần đọc đầu (`fresh` false) **không** khai (D-100) | giữ danh sách đang hiện (`listed`) nếu có. Không có thì vẽ `errCard('Cancelled.', true)` mà không có lớp `err` |
| C | Push › dựng danh sách `:1066` (`'/sm/day-thu'` trong `run()`) | `JIG.task('Comparing the ENV file with AWS', …, {han:240, nguon:'AWS'})` | thẻ trung tính «Cancelled» có nút Retry, không phải `errCard` đỏ |
| D | Push › ghi `:1083` (`'/sm/day'`) | `JIG.task('Pushing N secrets to ENV', …, {han:240, nguon:'AWS', lo:{one:'secret', many:'secrets', done:'pushed'}})`. `fn` trả nguyên `r` (`xong`, `tong`, `khong_ro`) | ba nhãn từng hàng: `r.ok` → «pushed»; `r.dang` → badge warn «may have been pushed»; còn lại → «not sent». Không `run()` tự động. `JIG.task` dựng toast «Cancelled. 2 of 5 secrets were already pushed. 1 may have been pushed — …» |
| E | Fill › lưu rồi push `:932-941` (`'/sm/luu'` → `'/sm/day-thu'` → `'/sm/day'`) | **một** `JIG.task('Pushing <service> to ENV', …, {han:240, nguon:'AWS', baoHuy:false})` quanh cả ba POST (sau `JIG.confirm`) | huỷ ở `/sm/luu` hay `/sm/day-thu`: `msg('info', 'Saved to the file, not pushed (cancelled).')`. Huỷ ở `/sm/day` có `khong_ro`: «Saved to the file. Jig stopped while pushing: it may already be on AWS. Check Push to AWS.» Không gọi `stop()` (toast `err`) |
| F1 | Compare with code `runCode` `:962-967` + vòng `readCode` `:968-980` | tách: `runCode` gọi `JIG.task('Comparing ENV with code', …, {han:300, nguon:'GitLab and Jenkins'})` gồm `t.post('/sm/doi-chieu')`, rồi vòng `t.get` mỗi 1,5 s cho tới khi `!v.dang` hoặc `t.huy`. Xong thì gọi `readCode()` một lần để vẽ. `readCode` khi mở ngăn kéo (đang có lượt so do Fetch chạy) vẫn là poll nền, không khai | `[data-cstat]` hiện callout `info` «Cancelled. The previous result is kept.», `b.disabled = false` |
| F2 | Config matrix `runB.onclick` `:560-574` | `JIG.task('Comparing code for N environments', …, {han:300*N, nguon:'GitLab and Jenkins', lo:{one:'environment', many:'environments', done:'compared'}})`. Trong vòng: `if (t.huy) break` trước mỗi env; vòng poll dùng `t.get` và thoát khi `t.huy`; `t.tien(done.length, run.length)` sau mỗi env | bỏ `.sm-scan`, trả nút, `await read()`. Không toast `warn` «skipped» cho env chưa chạy. Câu «1 of 3 environments» do `JIG.task` dựng |

- Chỗ khác xét `r.loi` mà nằm trong các luồng trên (`:211`, `:477`, `:590`, `:846`, `:1126`, `:1132`) **không** đổi: chúng không phải tác vụ.
- Không khai: `watchDo` (poll locate), `/sm/profile`, Sign in (`signIn`, đã có Cancel riêng), đọc tệp cục bộ (Q-S5, Q-S6, D-100).
- `huyDuoc`: mọi thao tác trên đều huỷ được (mặc định). E ở bước `/sm/day` vẫn cho Cancel theo Q-L2.

### Test receipt (phải chứa chuỗi `AC-481b`)
- Mở rộng `man/secret/tests/sm_do.test.cjs`, dùng `tests/tac_vu_gia.cjs` (vo, AC-470) làm cầu giả trễ: ghi header `X-Jig-Task`, hiểu `POST /tac-vu/huy`.
  Mỗi ca xảy ra thì AC sai:
  1. Push 5 secret: `jigTasks()` không có phần tử `nhan === 'Pushing 5 secrets to SIT'`, hay POST `/sm/day` thiếu `X-Jig-Task`.
  2. Cầu giả trả `{huy, khong_ro, xong:2, tong:5, ok:[a,b], dang:c, loi}`: toast không chứa «2 of 5»; có toast `err`; hàng còn `.spin`; `c` không có badge «may have been pushed»; có GET hay POST `/sm/day-thu` tự gửi sau đó.
  3. F2 với 3 env, huỷ khi env 2 đang poll: có POST `/sm/doi-chieu` cho env 3; câu không có «1 of 3 environments»; có toast `warn` «skipped».
  4. Fetch bị huỷ (`{huy, loi}`): hàng còn `.sm-busy`; có toast `err`; `cur.status` đổi thành `expired`.
  5. E bị huỷ ở `/sm/day` (`{huy, khong_ro}`): `msg` không chứa «Saved to the file» và «may already be on AWS»; có toast `err`.
  6. Mở màn, đọc danh sách lần đầu, poll locate (`watchDo`), mở ngăn kéo Compare đang có lượt so nền: `jigTasks()` có phần tử (D-100).
  7. Cancel tới muộn: cầu giả trả kết quả thường sau khi `jigTaskHuy` đã gọi. Màn không hiện kết quả thật (Fetch: không có toast «Fetched», hàng không `flash`) thì sai.
- `man/secret/tests/sm_trang.test.cjs`: thêm một ca tĩnh: chuỗi «Pushing », «Comparing », «Fetching » nằm trong lời gọi `JIG.task(` của `sm.js`. Bắt trường hợp ai đó gỡ bọc mà test DOM vẫn qua do đường khác.
- Bẫy đã biết khi viết test (MEMORY): `setTimeout(…,0)` cần `await cho(30)`; `click()` của `dom_gia` không nổi bọt; bỏ `NODE_TEST_CONTEXT` khỏi env con.
- Lệnh: `python3 tools/bien_lai.py AC-481b man/secret/tests/sm_do.test.cjs man/secret/tests/sm_trang.test.cjs`. Test hẹp: `node --test man/secret/tests/sm_do.test.cjs`.

### E2E (phiên khác chạy; phiên LÀM chỉ viết)
- **Mới:** `man/secret/tests/e2e_sm_huy_wk.sh`, WebKit, theo khuôn `e2e_sm_loc_wk.sh`: cầu thử `tests/e2e_ws_cau.sh` có shell thật (rail, dải).
  Cầu chạy với `CAU_AWS_BOTO_PY` trỏ `sm_boto` giả: `get` treo 30 s, `list` trả 3 secret SIT.
  1. Bấm Fetch 2 secret SIT, gõ `SIT`.
  2. Ở giây thứ 8 trở đi, dải topbar có «Fetching 2 SIT secrets · waiting for AWS» và nút Cancel; rail Secrets có `.chay`.
  3. Bấm Cancel. Trong 2 s: dải mất, toast «Cancelled», không có toast `err`, `resources/<tag>/sit/aws_secrets_sit.json` không đổi (so sha), không còn tiến trình `sm_boto` giả (`pgrep -f`).
- `mac.py` chỉ nhận `tests/e2e_*`, nên chạy qua `mac-check.sh <nhãn> CONG=… /bin/bash man/secret/tests/e2e_sm_huy_wk.sh`. `KHO=1` chạy khô ở .203.
- Cần AC-471, AC-472, AC-476 (rail, dải, Cancel) đã có trên nhánh.

### Phụ thuộc, thứ tự, cỡ
- **Trước:** AC-470 (`JIG.task`, `jigTasks`, `jigTaskHuy`, `t.post/get/tien`, `tests/tac_vu_gia.cjs`), AC-476 (thứ tự huỷ, toast theo kết quả), AC-481a. E2E cần thêm AC-471, AC-472.
- **PRD bỏ phiên PROD:** AC-384, AC-386 sửa `sm.js` (gỡ nút «Sign in to PROD…» và nhánh `pp`). Làm sau, rồi rebase.
- **PR #16:** không đụng `sm.js`. **Tăng tốc Nhóm 2:** plan AC-516 không đụng `sm.js`. Không chồng.
- Cỡ **S** (sát M): 7 chỗ trong một tệp; F1 phải tách vòng poll ra khỏi `readCode`; 7 ca DOM, 1 ca tĩnh, 1 e2e.

### Khai đơn vị (`.shield/units.toml`)
```toml
[[unit]]
id = "AC-481b"
type = "AC"
fr = ["FR-265", "FR-266"]
round_born = 1
chu = "jig-svc-secret"
title = "Trang Secrets: Fetch, Refresh, Push (dựng danh sách, ghi), Fill push, Compare with code (một env, ma trận) khai JIG.task; huỷ hiện Cancelled, không đỏ, lô báo phần đã xong"
scope = ["man/secret/trang/sm.js", "man/secret/tests/sm_do.test.cjs", "man/secret/tests/sm_trang.test.cjs", "man/secret/tests/e2e_sm_huy_wk.sh"]
receipt_cmd = "python3 tools/bien_lai.py AC-481b man/secret/tests/sm_do.test.cjs man/secret/tests/sm_trang.test.cjs"
falsifier = "Cầu giả (tests/tac_vu_gia.cjs): Push 5 mà jigTasks() không có 'Pushing 5 secrets to SIT' hay /sm/day thiếu X-Jig-Task thì sai; kết quả {huy,khong_ro,xong:2,tong:5} mà toast không có «2 of 5», có toast err, hay hàng còn .spin thì sai; ma trận 3 env huỷ ở env 2 mà còn POST /sm/doi-chieu env 3 thì sai; Fetch huỷ mà hàng còn .sm-busy thì sai; mở màn, poll locate hay poll Compare nền mà jigTasks() có phần tử thì sai"
after = ["AC-470", "AC-476", "AC-481a"]
```

### `pham-vi.md`
Không có dòng nào: chỉ đổi trang.

### Stack
Không đổi.

## Yêu cầu chéo phát hiện khi lập plan (lead chuyển)
- **Lõi (AC-474):** `runner._refresh` (`cau/runner.py:206-235`, làm mới đệm nền, AC-349) mở bằng `owner.spawn`, nên mang `id` của request đã gọi `memo`.
  `midnight.fetch` gọi `secrets(pid)`, có `cu_toi_da=600`. Cancel Fetch (hay bia mộ của nó) sẽ giết lượt làm mới nền, và `go()` bỏ luôn bản đệm cũ.
  Đề nghị: thân `go()` chạy trong `with task("")`.
  Cùng loại: `single_flight` cho request B (`id` khác) chờ lượt của request A. A bị huỷ thì B nhận `{huy}` dù B không bấm Cancel. Đề nghị Lõi nêu cách xử lý (B chạy lại khi kết quả lượt chung là `huy`).
- **Lõi (AC-474):** xác nhận `child_run(..., stdin=None)` không để con thừa hưởng stdin của cầu (`sso.sts` đang dùng `DEVNULL`). Xác nhận thêm phép quét `pham_vi.py` với `env=cai_dat.run_env()` (xem trên).
- **AC-516 (plan tăng tốc 2, cũng của mình):** khi viết lại `_locate_one(envs)`, giữ hoặc thêm `with runner.task("")`. Lead ghi chú vào plan đó nếu AC-516 vào sau AC-481a.
