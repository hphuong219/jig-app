# PLAN PRD giảm gọi v3.2 — màn Secrets — jig-svc-secret (2026-12-17)

Chỉ đọc mã, không sửa. Nhánh `release/2.4.4` @ dbd6f7c. Số dòng đã soát lại trên nhánh này; phiên LÀM tìm theo **tên hàm** nếu AC trước đã đẩy dòng.
AC: AC-698..AC-705, AC-516. Q1-2 = (c): chỉ nhật ký cầu, không chạm vo. Đã áp mục NHỎ S1..S9 của `xet-v3/jig-svc-secret.md` (ghi `[S#]` tại chỗ).
Không cần thứ gì ngoài `docs/stack.md` cho mọi AC (stdlib `concurrent.futures`, `threading`, `contextvars`, `importlib`; boto3 đã có trong venv).

## 0. Thứ tự, tệp chung, việc của chủ khác

**Thứ tự đề nghị** (tệp trùng nên xếp tuần tự trong màn):
1. AC-704 (độc lập, chỉ `doi_chieu_env.py`) — làm được ngay, không có e2e.
2. AC-705 (`sso.py` phần đăng nhập) — làm được ngay.
3. AC-698 → AC-699 (`sm.py`, `midnight.py`, `sm_boto.py`, `sm_ds.py`). Phần `tests/pham_vi.py` của AC-699 **sau Jenkins AC-690**; phần `tests/e2e_gop_cau.sh`, `tests/e2e_gop_kho.py:89` sau Jenkins, `git add -p`.
4. AC-700 (`midnight.push_plan`, `sm_ds.permissions`) — sau AC-698 (cùng `push_plan`).
5. AC-702 (`sm_boto list`, `sm_ds`) — sau AC-699, AC-700 (cùng `sm_ds.py`, `sm_boto.py`).
6. AC-701 (`sso.py` sts/profiles, `midnight.profiles`, `sm.js`) — sau AC-705 (cùng `sso.py`).
7. AC-516 (`sso.remember`, `sm_boto probe`, `midnight._locate*`) — sau AC-701 (`remember` phải theo thế hệ sts của AC-701).
8. AC-703 — sau **Setup AC-715** (`cau/export.py`).
- Mọi AC có e2e (698, 699, 700, 701, 516, 703) chạy e2e **sau lõi AC-712** (và AC-501 cùng đợt e2e Mac đầu).

**Tệp chung / chủ khác phải làm (không phải tệp của tôi):**
| Việc | Chủ | Vì sao / khi nào |
|---|---|---|
| `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`: dòng mới mỗi AC (liệt kê ở từng AC, mục «pham-vi.md») | lead (cho phép sửa đúng dòng khi giao LÀM) | `tests/pham_vi.py:186-225` quét AST; thiếu dòng là đỏ |
| `.shield/chu.toml` `[[chu]] jig-svc-secret` `tep`: thêm `tests/sm_prod.py`, `tests/e2e_secret_midnight_gia.py`, `tests/e2e_prod_cau.sh`, `tests/e2e_prod_wk.js`, `tests/e2e_prod_kho.py`, `tests/e2e_prod_wk.sh` | lead (Q1-7, bước Plan) | đang MỒ CÔI (`chu.py ai`); `e2e_prod_wk.sh` là vỏ của `.js`, đi cùng |
| `tests/pham_vi.py` phần AC-699 (vá `sm_ds.BOTO_PY` sau import, fake `so`) | Jenkins sửa trước ở AC-690, Secrets sau (Q1-7) | tệp hai chủ |
| `tests/e2e_gop_cau.sh:71-91`, `tests/e2e_gop_kho.py:89` phần dry-run | Jenkins làm phần mình trước; Secrets thêm fake `so`, `git add -p` | §7 |
| AC-713 danh sách miễn trừ / loại trừ: (1) `nguon/aws/sso.py` `sso.start` (Thread trần, đã ghi ở D-129); (2) `doi_chieu_env.py` **là tiến trình con** [S7] — đề nghị đưa vào danh sách loại trừ như `sm_boto.py`, nếu không `ex.map` ở `main`, `main_node` bị bắt | jig-svc-loi | AC-713 có `doi_chieu_env.py` trong phạm vi quét mà nó chạy ngoài cầu |
| `cau/export.py` khoá «đang chạy/chạy thêm» | Setup AC-715 | AC-703 chỉ gọi, không sửa |
| Chạy lại sau AC-703: `tests/cai_dat.py:1222-1272` (vá `D.run_export` theo tên rồi trả lại; lượt nền có thể gọi bản thật sau khi trả) | mồ côi/lead | nếu chập chờn thì bên giữ tệp thêm chờ luồng nền; tôi báo kết quả |

**Khai test (§4.8):** mọi test mới đặt ở `man/secret/tests/` và khai ở `man/secret/tests/TESTS` (đích `kt/man/...` tự sinh, không sửa Makefile). Không thêm test mới ở `tests/`. Tệp `tests/sm_prod.py` đã có đích `kt/tests/sm_prod.py` và dòng trong TESTS. Script đo `man/secret/tests/do_giam_goi.py` **không** khai (như `man/argo/tests/do_tang_toc.py`), chạy tay, ghi `do.md`.
**Cổng trong check:** chỉ đếm lời gọi, số tiến trình, số luồng đồng thời, t0 tương đối (D-124). Ngưỡng giây ở falsifier đo bằng `do_giam_goi.py`, ghi `do.md`.

---

## AC-698 — Save and push một field chỉ dry-run secret đó · S
**Tệp:dòng**
- `man/secret/trang/sm.js:1036` `JIG.post('/sm/day-thu', { env: E })` → `{ env: E, keys: [s.key] }`. Tab Push (`drawPush`) giữ `{ env }` (dry-run cả tệp).
- `man/secret/cau/__init__.py:39` route `/sm/day-thu`: truyền `d.get("keys")` vào `midnight.push_plan(env, keys)`.
- `man/secret/cau/midnight.py:423-437` `push_plan(env, keys=None)`: kiểm `keys` — `None` thì như cũ; khác thì phải là `list` đúng 1 phần tử `str`, khớp `SECRET_NAME` (`:35`), có trong `aws_secrets_<env>.json` hiện tại; sai → `{"loi": "Invalid request."}` (E-S1). Truyền `keys` cho `sm.sm_push_plan`.
- `man/secret/cau/sm.py:362-389` `sm_push_plan(env, profile, known=False, keys=None)`: thêm `"--keys", ",".join(keys)` vào lời gọi `upload` (`:373`; skill có `--keys`, `aws_sm.py:815`). Sau khi đọc plan: có `keys` mà tập `secret_key` của `items` khác `keys` → `{"loi": "Some keys are not in this file. Reload the page."}` (câu đã có ở `sm.py:640`; E-S2: key mất khỏi tệp giữa `/sm/luu` và `/sm/day-thu` thì báo lỗi, không ra «AWS already has this value»).
- `/sm/day-lap` (`__init__.py:52`) không đổi chữ ký [S8].
**Bước:** route → `push_plan` kiểm → `sm_push_plan --keys` → kiểm plan khớp keys → trang gửi `keys`.
**Test đơn vị**
- Mới: `man/secret/tests/sm_day_thu.py` (khai TESTS, chuỗi `AC-698`): skill `aws_sm.py` **thật** (bản ghim) chạy với gói `boto3`/`botocore` giả trên `PYTHONPATH` (khuôn `sm_boto_song_song.py:43-60`; `AWS_EC2_METADATA_DISABLED=true` [S5]), tệp 36 secret, đếm `get_secret_value`. Ca: (a) keys 1 secret → đúng 1 GetSecretValue, `muc` và `push_plans[ma]["khoa"]` chỉ có key đó; (b) field khác cùng secret lệch → `mm.them/doi/bot` có field đó (trang báo «other fields differ»); (c) secret khác AccessDenied → vẫn có plan (B-3, đỏ trên mã cũ); (d) E-S1: 2 key, key lạ, key ngoài tệp, kiểu sai → «Invalid request.»; (e) E-S2: xoá key khỏi tệp sau khi kiểm (vá `sm.aws.run_sm` ghi plan thiếu key) → câu lỗi, không `muc` rỗng.
- Sửa: `man/secret/tests/sm_dien.test.cjs:275` → `{ env: 'SIT', keys: ['eduai/sit/ai-store'] }`.
- Chạy lại: `sm_midnight.py`, `sm_dung.test.cjs`, `tests/sm_prod.py`, `tests/sm_dien.py`, `tests/pham_vi.py` (dùng `/sm/day-lap`).
**pham-vi.md:** không (không thêm luồng hay biến module).
**e2e:** giả trên Mac: `tests/e2e_secret_midnight_wk.sh` (Save and push SIT). Thật (Authority, nonprod): §Thử thật.
**Phụ thuộc:** e2e sau AC-712. **Đổi hành vi:** B-3 (có lợi).
**units.toml:** `id = "AC-698"`, `chu = "jig-svc-secret"`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_day_thu.py && node --test man/secret/tests/sm_dien.test.cjs'"`

## AC-699 — dry-run Push song song (`sm_boto so`) · M
**Tệp:dòng**
- `nguon/aws/sm_boto.py`: docstring `:1-23` thêm `so`; hàm mới `cmd_so(a)` sau `cmd_who` (`:217-226`); `main()` `:229-250` thêm subparser `so` riêng (không qua vòng `for n in (...)` vì vùng khác): `--skill` (bắt buộc) [S4], `--profile`, `--file`, `--keys` (tuỳ), `--region` mặc định **như skill** `AWS_REGION → AWS_DEFAULT_REGION → ap-southeast-1` (`aws_sm.py:757`), không theo vùng profile (N8).
  - `cmd_so`: nạp skill bằng `importlib.util.spec_from_file_location` từ `--skill` (skill thiếu/không nạp được → in câu, rc 1; E-S6). Lấy từ skill: `_current_value`, `_field_diff`, `canon`, `is_empty`, `sha256_file`, `caller_identity`, `session`, `now`, `write_json`, `PLANS_DIR`, `load_json`, `split_csv`, `boto`.
  - Trình tự y `cmd_upload` (`aws_sm.py:655-704`): `load_json(file)`, `keys`/`selected`/`not_in_file`; `caller_identity(profile, region)` ở luồng chính (SystemExit 2/3/4 giữ nguyên rc, E-S5); client dựng **một lần trước pool** (`session(...).client("secretsmanager")`, E-S7, D-130).
  - Pool `ThreadPoolExecutor(LUONG)` (= 8), chỉ cho `_current_value`; `ex.map` giữ thứ tự (E-0.1); mỗi phần tử bọc bắt `SystemExit` trong luồng (D-130); lỗi đầu tiên theo thứ tự tên ném lại ở luồng chính, `shutdown(wait=True, cancel_futures=True)` (như `cmd_get` `:154-161`) → rc ≠ 0 (E-S3: cả lệnh hỏng, không status từng secret).
  - Vòng quyết định status **chép lại** `aws_sm.py:670-690`: NOT_FOUND/SKIP_EMPTY/UNCHANGED/UPDATE, chuỗi `detail` nguyên văn (gồm « [GHI RỖNG]»), `allow_empty=False` (bản cũ không truyền), `current_sha256 = sha256(canon(cur))` (NOT_FOUND → `sha256("null")`, E-S4), `binary`.
  - Plan `{"kind","created_at": now(),"profile","region","account","file": abspath,"file_sha256","items"}` ghi `os.path.join(PLANS_DIR, "upload_plan.json")` bằng `write_json` (E-S5). stdout: bản tóm `DRY-RUN … | UPDATE=n …` và dòng `not_in_file` như skill (B-10).
- `nguon/aws/sm_ds.py`: hàm mới `plan_upload(profile, file, keys, skill) -> (rc, log)` gọi `_run("so", "--skill", skill, "--profile", …, "--file", …, *keys, limit=240)` [S3: giữ trần 240 s của `run_sm`]; log = stdout+stderr, «install boto3» → câu «AWS tools are not installed. Open Setup.» như `client.run_sm:34-35`.
- `man/secret/cau/sm.py:371-375`: trong `with plan_file(plan)` thay `aws.run_sm("upload", …)` bằng: `Path(aws.SM_PY).is_file()` sai → `rc, log = 127, config.MISSING_SKILL` (như `run_sm:24-25`); đúng → `sm_ds.plan_upload(profile, str(file), keys, aws.SM_PY)`. Câu «Could not compare with AWS…» (`:375`, [S1]) và «Plan file does not match…» (`:378`) giữ nguyên. Áp cho cả `/sm/day-lap` [S8].
- `--execute` (`sm_push`) vẫn đi skill, không đổi.
**Test đơn vị**
- Mới: `man/secret/tests/sm_so_golden.py` (khai TESTS, chuỗi `AC-699`): boto3 giả trễ 100 ms (module giả, `AWS_EC2_METADATA_DISABLED=true` [S5]), 36 secret có đủ NOT_FOUND/rỗng/UNCHANGED/UPDATE/binary/chờ xoá.
  - golden: chạy skill `upload` (dry-run) và `sm_boto so` trên **cùng** boto3 giả, cùng `DEVOPS_TOOL_HOME` tạm; so plan bỏ `created_at` — có và không có `--keys`; `plan["region"]` bằng nhau khi profile có `region` khác mặc định;
  - tự chứng: chép skill sang thư mục tạm, sửa một chuỗi `detail` (vd «giống AWS -> bỏ qua»), chạy golden trên bản sao → **phải lệch** (falsifier D-131);
  - E-S3: một secret AccessDenied → cả hai rc ≠ 0; E-S5: `caller_identity` SSO hỏng → cùng rc 3; E-S6: `--skill` trỏ tệp không có → rc ≠ 0 và `sm_push_plan` trả «Could not compare»;
  - số luồng đồng thời tối đa = 8 (đếm trong boto3 giả); thứ tự `items` như tệp khi trễ ngẫu nhiên ngược (E-0.1);
  - DRIFT oan: plan của `so` rồi skill `upload --execute --plan` trên cùng boto3 giả → `[OK]`, không `[DRIFT]`.
- Sửa test giả theo E-S7 (thêm fake `so`, giữ assert cũ):
  - `tests/sm_prod.py:39-44` (giả skill): thêm boto giả xử lý `so` (ghi `plans/upload_plan.json` như nhánh `upload` cũ), vá `sm_ds.BOTO_PY` sau import;
  - `tests/pham_vi.py:262,565-569` (sau Jenkins AC-690): vá thuộc tính `sm_ds.BOTO_PY` sau import (không đặt env `CAU_AWS_BOTO_PY`, vì `sso.BOTO_PY` cũng đọc biến này); fake `so` giữ `M`, `acc-<M>`, ghi cùng tệp plan để ca đua AC-203 `:667-683` còn nghĩa;
  - `tests/e2e_gop_cau.sh:71-91` (sau Jenkins, `git add -p`), `tests/e2e_gop_kho.py:89` (chỉ nếu assert đọc tên lệnh);
  - `tests/e2e_prod_cau.sh:21` `prod_va`: vá thêm `sm_ds.BOTO_PY`; `boto.py` giả học `so`;
  - `tests/e2e_prod_wk.js:41-44`: **ngoại lệ D-124 có ghi** → «1 lần `so`, 0 lần skill `upload` không `--execute`» (boto giả ghi `['boto', …, 'so']` vào `sk.jsonl`);
  - `tests/e2e_prod_kho.py:68-69`: assert giữ, chạy qua fake mới;
  - `boto_gia.py` trong `tests/e2e_secret_midnight_gia.py:31-…`: thêm `so`.
  - Không đụng `tests/khung_huy.py`, `tests/sm_dien.py` (không giả dry-run).
- Chạy lại: `tests/bo_skill.py` (skill không đổi), `sm_midnight.py`, `sm_day_thu.py`.
**pham-vi.md:** dòng mới `sm_boto.cmd_so()` — pool `LUONG` trong tiến trình con chạy trong venv; cả tiến trình một Project; nạp hàm skill ghim bằng importlib; test `man/secret/tests/sm_so_golden.py`. (`sm_ds.plan_upload` đi qua `_run` đã có dòng.)
**e2e:** giả trên Mac: `tests/e2e_prod_wk.sh`, `tests/e2e_secret_midnight_wk.sh`, `tests/e2e_gop_wk.sh` (chung Jenkins). Không e2e nào chạy `sm_boto` thật.
**Phụ thuộc:** AC-698; Jenkins AC-690 (cho `tests/pham_vi.py`, `e2e_gop_*`); e2e sau AC-712. **Đổi hành vi:** B-10.
**units.toml:** `id = "AC-699"`, `chu = "jig-svc-secret"`, `after = ["AC-698", "AC-690"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_so_golden.py && python3 tests/sm_prod.py && python3 tests/pham_vi.py && python3 tests/bo_skill.py'"`

## AC-700 — PROD kiểm quyền ghi song song với dry-run · S
**Tệp:dòng**
- `nguon/aws/sm_ds.py:107-136` `permissions`: single-flight theo `(profile, role_arn)`. Bảng `_quyen_bay: dict[(profile, role), (g0, Event, holder)]` dưới `_quyen_khoa`; thế hệ `_quyen_the_he: dict[profile, int]` tăng ở `forget()` (`:171-176`, cả nhánh `None`). Người đến sau cùng khoá **và cùng thế hệ** thì chờ `Event` (không giữ `_quyen_khoa` lúc chờ, D-129) rồi nhận kết quả, hoặc ngoại lệ ném lại (y bản tuần tự). Lượt bắt đầu trước `forget` không ghi `_quyen` (so `g0` dưới khoá trước `e["ghi"].update`) và người đến sau `forget` không gộp vào nó (E-S8). `check_later` (`:139-152`) giữ `_quyen_chay`, gọi `permissions` nên tự hưởng single-flight.
- `man/secret/cau/midnight.py:423-437` `push_plan`: khi `E == "PROD"` và `pr["prod"]` sẵn sàng, **trước** `sm.sm_push_plan` gọi `owner.spawn(_rights_early, p, pr["prod"])`. `_rights_early` = `secrets(p["id"])` (đệm memo) → hàng PROD → `_rights(..., wait=True)` → bắt mọi ngoại lệ, ghi `activity.log_event("QUYEN loi", type(e).__name__)` (không `log_action`, D-129). `_push_rights` (`:440-454`) **không đổi**: nó gọi `_rights(wait=True)` → `permissions` gộp vào lượt đang chạy. Không chờ luồng khi giữ `sm_lock` (push_plan không giữ; `sm_push_plan` giữ `plan_file`, không liên quan).
- E-S8: plan hỏng hay `khoa` → `_push_rights` không chạy, luồng sớm vẫn ghi đệm quyền; không ghi `chan` vào job không có (giữ `job is not None`, `:452`).
**Test đơn vị**
- Mới: `man/secret/tests/sm_quyen_song_song.py` (khai TESTS, chuỗi `AC-700`; tách khỏi `sm_midnight.py` vì tệp đó nằm ở `KT_DAI`): `sm_ds._run` giả — `quyen` ngủ 1 s, đếm tiến trình; `sm.aws.run_sm`/`plan_upload` giả ngủ 1 s.
  - t0: `quyen` bắt đầu trước khi dry-run xong (cổng tương đối, không giây);
  - đúng 1 tiến trình `quyen` cho một `/sm/day-thu` PROD; 2 request đồng thời → 1;
  - `muc[].quyen.ghi` bằng bản tuần tự (chạy cả hai chế độ, so JSON);
  - `ghi=false` → mục `chon=False` và có trong `chan` (falsifier C2 đã sửa);
  - luồng quyền ném ngoại lệ → mục mang `ghi: null` và câu y bản tuần tự (bản tuần tự: ngoại lệ lan tới `push_plan`; so hai chế độ cùng kết quả);
  - Refresh (`sm_ds.forget`) giữa lượt `quyen` → request sau chạy lượt mới, lượt cũ không ghi `_quyen`.
- Chạy lại: `sm_midnight.py` (AC-383), `tests/sm_prod.py`, `e2e_sm_prod_wk.sh` (giả).
**pham-vi.md:** `midnight.push_plan()` (`owner.spawn` kiểm quyền PROD sớm, mang Project của request), `sm_ds._quyen_bay`, `sm_ds._quyen_the_he` (cùng `_quyen_khoa`).
**e2e:** giả trên Mac: `tests/e2e_prod_wk.sh`, `man/secret/tests/e2e_sm_prod_wk.sh`. Không đo PROD thật (Q-B).
**Phụ thuộc:** AC-698 (cùng `push_plan`); AC-699 nếu làm sau (đường dry-run giả `plan_upload`). **Đổi hành vi:** không.
**units.toml:** `id = "AC-700"`, `chu = "jig-svc-secret"`, `after = ["AC-698"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_quyen_song_song.py && python3 man/secret/tests/sm_midnight.py'"`

## AC-701 — mở màn không hỏi nối tiếp · M (S–M)
**Tệp:dòng**
- (b) `man/secret/trang/sm.js:112` (trong `render`, trước `await readProfiles()`): nếu `JIG.ws().ma` và `JIG.store.get('sm-prof-' + JIG.ws().ma)` có → `PRE = { ws, id, p: JIG.get('/sm/ds?profile=…') }` (E-S9: thiếu `JIG.ws().ma` thì không gọi sớm). `load()` `:289-302`: lần đầu, `!fresh`, `PRE.id === p.id`, `PRE.ws === JIG.ws().ma`, `p.status === 'ok'`, `p === cur` → dùng `await PRE.p`; mọi ca khác bỏ `PRE` rồi GET như cũ (E-S11, E-0.9). Biến module `PRE` ở `:22`.
- (c) `nguon/aws/sso.py:83-106` `profiles(check)`: lượt 1 tính `st` mọi profile và gom danh sách cần sts; lượt 2 hỏi sts song song `ThreadPoolExecutor(min(8, n))`, `submit(contextvars.copy_context().run, sts, name)` (mẫu D-129); mỗi `sts` có trần 8 s nên `with` không treo quá timeout cũ (E-S12); lượt 3 điền kết quả theo thứ tự cũ.
- (c) `sso.py:115-145` `sts`: single-flight theo profile. `_sts_bay: dict[profile, (g0, Event, holder)]`, `_sts_the_he: dict[profile, int]` + bộ đếm chung cho `forget(None)`; dưới `_sts_lock`. `fresh=True` luôn chạy lượt mới (không gộp lượt cũ) nhưng người không fresh đến sau có thể gộp vào lượt fresh cùng thế hệ; `forget()` (`:160-166`) tăng thế hệ → lượt đang chạy không ghi `_sts_memo`, request đến sau không gộp (E-S10: Sign in → `prod_ready`, `forget_prod`). `sts_peek` (`:148-152`) giữ nghĩa chỉ đọc bản nhớ ≤ 60 s.
- (d) `man/secret/cau/midnight.py`: `ContextVar` `_nho_profiles` (mặc định `None`); trình quản ngữ cảnh `_mot_lan()` tái nhập (đã đặt thì không đặt lại) bọc `fetch` (`:343`), `push_plan` (`:423`), `secrets` (`:265`); `profiles(new=False)` (`:151-174`) trả bản đã nhớ nếu có, `new=True` bỏ qua. **Chỉ ở `midnight`**; `sso.profiles`, `_token_fresh` (`:218-221`), `session_ok` luôn đọc cache (N3). `sso.start` (`:214`) giữ `threading.Thread` trần, vào miễn trừ AC-713 (D-129).
- Hợp đồng `sso.profiles/sts/forget/session_ok` với vo (`cau/connections.py:73,78`), Setup (`man/setup/cau/midnight.py:234,252`), `nguon/aws/prod.py:91,114-119` giữ nguyên chữ ký và nghĩa.
**Test đơn vị**
- Mới: `man/secret/tests/sm_mo_man.py` (khai TESTS, chuỗi `AC-701`):
  - 3 profile quá hạn, `sts` giả (vá `subprocess.run` của `sso`) ngủ 1 s: số `who` đồng thời = 3, tổng tiến trình = 3; t0 tương đối (giây → `do.md`);
  - 2 luồng gọi `sts(p)` cùng lúc → 1 `who`; `fresh=True` lúc có lượt cũ → 2 `who`; `forget()` giữa lượt → lượt cũ không ghi, `sts(p)` sau đó chạy lượt mới (E-S10);
  - một `fetch` (vá `sm_ds.get_values`) đếm `cai_dat.read_aws`: mọi profile còn hạn ≤ 1; có profile quá hạn ≤ 2;
  - profile gỡ khỏi `AWS_CONFIG_FILE` → không còn trong `/sm/profile`; đổi workspace (`workspaces.active`) → không hiện secret workspace cũ;
  - một profile treo 8 s không chặn profile khác (E-S12).
- Sửa: `man/secret/tests/trang_thai.cjs` (E-0.11, thêm đáp giả `/sm/ds` gọi sớm); `sm_dung.test.cjs`/`sm_trang.test.cjs` thêm ca: có `sm-prof-<ws>` → `/sm/ds` gửi trước khi `/sm/profile` trả; profile đã nhớ `expired` → kết quả sớm bị bỏ; thiếu `JIG.ws().ma` → không gọi sớm.
- Chạy lại: `sm_midnight.py:550-566` (AC-665 `who == 1`), `tests/ket_noi.py` (vo), `man/setup/tests/setup_cau.py` (Setup), `make do-1-1 MAN=secret` (E-0.11).
**pham-vi.md:** `sso.profiles()` (pool sts ≤ 8, mỗi việc `copy_context`; cả Mac), `sso._sts_bay`, `sso._sts_the_he`, `midnight._nho_profiles` (ContextVar theo request, chỉ danh sách profile, không token).
**e2e:** giả trên Mac: `tests/e2e_secret_midnight_wk.sh`, `man/secret/tests/e2e_sm_loc_wk.sh`, `tests/e2e_prod_wk.sh` (dùng `sso.*`). Thật: §Thử thật.
**Phụ thuộc:** AC-705 (cùng `sso.py`); e2e sau AC-712. AC-713 cần miễn trừ `sso.start`. **Đổi hành vi:** không.
**units.toml:** `id = "AC-701"`, `chu = "jig-svc-secret"`, `after = ["AC-705"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_mo_man.py && python3 man/secret/tests/sm_midnight.py && node --test man/secret/tests/sm_dung.test.cjs'"`

## AC-702 — liệt kê chỉ đọc lại secret đã đổi · M
**Tệp:dòng**
- `nguon/aws/sm_boto.py:89-132` `cmd_list`: cờ mới `--nho -` đọc stdin JSON `{arn: [stamp, keys]}`. `stamp` = `LastChangedDate.isoformat()` (đủ micro giây), vắng thì `CreatedDate`, vắng cả hai → `""` = chưa biết (E-S13). Secret có `stamp` khác rỗng và khớp bản nhớ → dùng `keys` nhớ, **không** GetSecretValue, `doc=None` (không đệm `doc`, E-S14). Còn lại đọc như cũ trong pool `keys_of` (`:117-129`). Mỗi hàng thêm khoá `stamp` (chỉ thêm khoá). Không thêm `Filters` (§8).
- `nguon/aws/sm_ds.py:34-41` `_run`: thêm tham số `stdin: str | None` (`input=`). `:55-71` `list_secrets`: gửi bản nhớ của profile; đọc `stamp` từng hàng rồi **xoá** khỏi kết quả trả (khuôn trả giữ nguyên); ghi lại `{arn: (stamp, keys)}` chỉ khi `keys` là list và `stamp` khác rỗng (`keys=None` không đệm, E-S14). Đệm `_ten_khoa: dict[profile, dict]` dưới `_ten_khoa_lock`, trần 4 000 mục mỗi profile và 32 profile (quá thì bỏ cả profile cũ nhất); có thế hệ theo profile (dùng chung `_quyen_the_he` của AC-700): lượt list bắt đầu trước `forget` không ghi lại.
- `sm_ds.forget(profile)` (`:171-176`) bỏ cả `_ten_khoa`. Refresh của trang (`midnight.secrets(new=True)` `:267-268`) đã gọi `sm_ds.forget(pid)` rồi `runner.memo(..., new)` → bỏ cả đệm ARN lẫn `sm-ds`.
- E-S15: lượt nền AC-451 (`cu_toi_da=600`, `midnight.py:275`) đi qua `list_secrets` nên tự dùng đệm ARN.
**Test đơn vị**
- Mở rộng `man/secret/tests/sm_boto_song_song.py` (chuỗi `AC-702`, đã khai TESTS): boto3 giả có `LastChangedDate` micro giây.
  - lượt list thứ hai liền nhau (cùng bản nhớ) → 0 GetSecretValue; kết quả bằng lượt đầu trừ `doc` (None);
  - secret đổi → đọc lại, keys mới; hai Put trong cùng giây (khác micro giây) → đọc lại;
  - xoá rồi tạo lại cùng tên (ARN mới) → đọc; vắng `LastChangedDate` → `CreatedDate`; vắng cả hai → đọc;
  - stdout và bản nhớ không có value (quét chuỗi value giả).
- Mở rộng `man/secret/tests/sm_midnight.py` hay tệp mới `man/secret/tests/sm_ds_nho.py` (khai TESTS; chọn tệp mới để không kéo dài `KT_DAI`): `sm_ds.list_secrets` → Refresh (`secrets(new=True)`) đọc lại `doc`; secret bị từ chối không vào đệm; trần kích thước; `forget` giữa lượt list → lượt cũ không ghi đệm.
**pham-vi.md:** `sm_ds._ten_khoa`, `sm_ds._ten_khoa_lock` (cả Mac theo profile; chỉ ARN, mốc đổi, tên key; không value, không `doc`).
**e2e:** giả trên Mac: `tests/e2e_secret_midnight_wk.sh` — `boto_gia.py` phải nhận cờ `--nho -` (đọc stdin, có thể bỏ qua nội dung); không nhận thì argparse giả hỏng và list đỏ. Thật: §Thử thật.
**Phụ thuộc:** AC-699, AC-700 (cùng `sm_boto.py`, `sm_ds.py`). **Đổi hành vi:** B-5. **Câu hỏi Q-S-a** (cuối tệp).
**units.toml:** `id = "AC-702"`, `chu = "jig-svc-secret"`, `after = ["AC-700"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_boto_song_song.py && python3 man/secret/tests/sm_ds_nho.py'"`

## AC-703 — xuất DevOps chạy nền · S
**Tệp:dòng**
- `man/secret/cau/sm.py`: hàm mới `export_later()` (đặt ở `sm.py`, vì `sm.py` không nạp được `midnight.py` [S6]): `owner.spawn(_export_bg)`; `_export_bg` bọc `with runner.task(""):`, gọi `export.run_export()` **theo tên module lúc chạy** (E-S18), kết quả `"loi"` hay ngoại lệ → `activity.log_event("XUAT", "loi", …)` (Q1-2 = c; không `log_action`).
- `sm.py:589` (`sm_add_missing`) và `:650` (`sm_save`): bỏ `export.run_export()` trong `try`; dựng `res = {...}` trong `try`, sau khối `finally: sm_lock.release()` (`:592-593`, `:652-653`) gọi `export_later()` rồi `return res`. Chỉ đường thành công (các `return {"loi"…}` sớm không tới).
- `man/secret/cau/midnight.py:411` (`fetch`): bỏ dòng trong `try`; gọi `sm.export_later()` sau khối `finally` (`:414-417`), trước `return` ở `:418-420` (đường lỗi đã `return` trong `try`).
- Chống chạy chồng: `cau/export.run_export` (AC-715). Push không gọi xuất (giữ).
**Test đơn vị**
- Mới: `man/secret/tests/sm_xuat_nen.py` (khai TESTS, chuỗi `AC-703`): vá `export.run_export` ngủ 3 s.
  - `fetch` (vá `sm_ds.get_values`), `sm_save`, `sm_add_missing` trả trước khi xuất xong (t0: kết quả về khi lượt xuất chưa xong; giây → `do.md`);
  - Fetch thứ hai ngay sau Fetch đầu **không** bị «already running» (đỏ trên mã cũ);
  - Cancel tác vụ của request (`runner.cancel(id)`) không dừng lượt xuất (`task("")`);
  - `run_export` trả `"loi"` hay ném → có dòng `XUAT … loi` trong nhật ký cầu;
  - không chạy chồng: dựa vào AC-715 — test chỉ kiểm Secrets gọi `export.run_export` (không gọi `devops_xuat` trực tiếp); ca chồng thật ở test của Setup AC-715.
- Sửa: `man/secret/tests/sm_repo_dung.py:106-113` chờ luồng xuất nền trước khi trả bản vá (vá `owner.spawn` chạy đồng bộ trong khối, hoặc join luồng trả về).
- Chạy lại: `tests/sm_prod.py`, `tests/cai_dat.py` (mồ côi; báo nếu chập chờn), `tests/ma_tran.py`.
**pham-vi.md:** `sm.export_later()`, `sm._export_bg()` (`owner.spawn` + `runner.task("")`, mang Project của lượt gọi cuối, E-S16; không token).
**e2e:** giả trên Mac: `tests/e2e_secret_midnight_wk.sh` (Fetch, Save). Bật chia sẻ thật: §Thử thật.
**Phụ thuộc:** **Setup AC-715** (`cau/export.py`). **Đổi hành vi:** B-6.
**units.toml:** `id = "AC-703"`, `chu = "jig-svc-secret"`, `after = ["AC-715"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_xuat_nen.py && python3 man/secret/tests/sm_repo_dung.py'"`

## AC-704 — Compare with code dùng pool GitLab 8 · S
**Tệp:dòng**
- `doi_chieu_env.py:142` và `:196`: `ThreadPoolExecutor(4)` → `ThreadPoolExecutor(8)` (hằng mới `POOL = 8  # D-126 GitLab ≤ 8`, viết hoa nên không vào bảng biến module).
- `doi_chieu_env.py:133-138` (`main_node.one`) và `:185-189` (`main.one`): thêm `SystemExit` vào bộ bắt (D-130, [S7]) → `{"repo", "loi"}`. Ghi rõ trong commit: trước đây `die()` của skill trong một repo làm cả lệnh thoát; ca này hiện không xảy ra (`GitLab.get` ném `HttpError`, `jenkins.py:291+`), nên kết quả golden không đổi.
**Test đơn vị**
- Mới: `man/secret/tests/doi_chieu_song_song.py` (khai TESTS, chuỗi `AC-704`): chạy `doi_chieu_env.py` thật với skill jenkins giả (khuôn `tests/jig_check.py:148-177`), 12 repo, archive giả trễ 300 ms; đếm đồng thời tối đa = 8; kết quả JSON bằng bản pool 4 (chạy hai lần, vá hằng qua biến môi trường thử hoặc so với kết quả cố định); một repo `SystemExit` → repo đó có `loi`, 11 repo kia đủ; 429 ở một repo không làm hỏng cả lượt (chặn lùi). Giây (có đệm ≤ 0,75 s, lạnh ≤ 1,4 s, từ «Pulling code» tới dòng kế) → `do_giam_goi.py`, `do.md`.
- Chạy lại: `tests/jig_check.py`, `tests/cmp_loi.py`, `tests/cmp_cfm_them.py`, `tests/to_chuc.py:172` (chuỗi `to_chuc.export_env()` còn).
**pham-vi.md:** không (dòng `doi_chieu_env.main()`, `doi_chieu_env.main_node()` đã có, `pham-vi.md:35`).
**e2e:** không cần e2e giả. RAM (E-S19): Authority đo trên Mac (§Thử thật).
**Phụ thuộc:** không. AC-713 cần loại `doi_chieu_env.py` (tiến trình con). **Đổi hành vi:** không.
**units.toml:** `id = "AC-704"`, `chu = "jig-svc-secret"`, `receipt_cmd = "sh -c 'python3 man/secret/tests/doi_chieu_song_song.py && python3 tests/jig_check.py'"`

## AC-705 — Sign in nhớ phiên bản AWS CLI · S
**Tệp:dòng**
- `nguon/aws/sso.py:203-207` (`start`): khoá `(os.path.realpath(aws), st_mtime_ns, st_size)`; `_ver_nho: dict[tuple, tuple]` (một mục là đủ, ghi đè) dưới khoá riêng `_ver_lock`; kết quả `(0, 0)` không nhớ; `stat` hỏng → chạy như cũ, không nhớ.
- Hàm mới `forget_version()` (cho test; **không** gọi trong `forget()`, vì `_run` gọi `forget()` sau mỗi lần đăng nhập thành công `:270`, sẽ làm mất nhớ).
**Test đơn vị**
- `man/secret/tests/sm_midnight.py:123-129,424,446` (AC-357): sau mỗi lần đổi `AWS_VER` gọi `sso.forget_version()`; mọi `check` AC-357 giữ nguyên chữ.
- Thêm ca `AC-705` trong `sm_midnight.py` (cạnh AC-357): hai lần Sign in liền nhau → `aws --version` chạy 1 lần (đếm bằng log của aws giả; thêm dòng ghi `--version` vào `aws_cli.log`); đổi đích symlink (tạo `aws2`, trỏ lại symlink) → chạy lại; `(0,0)` (in rác) → lần sau chạy lại.
**pham-vi.md:** `sso._ver_nho`, `sso._ver_lock` (cả Mac; chỉ đường, mtime, cỡ tệp `aws` và cặp phiên bản).
**e2e:** không cần.
**Phụ thuộc:** không. **Đổi hành vi:** không.
**units.toml:** `id = "AC-705"`, `chu = "jig-svc-secret"`, `receipt_cmd = "python3 man/secret/tests/sm_midnight.py"`

## AC-516 — dò profile mọi env trong một tiến trình `sm_boto probe` · M (kế thừa 12-10, sửa E-S20, E-S21)
Plan gốc: `docs/prds/prd-jig-tang-toc-2026-12-10/plan/jig-svc-secret.md` (mục AC-516) — **còn đúng về thiết kế**, chỉ đổi số dòng và hai điểm dưới đây.
**Tệp:dòng (số dòng mới)**
- `nguon/aws/sm_boto.py`: `cmd_probe(a)` sau `cmd_get` (`:135-169`); subparser `probe` trong `main` (`:229-250`): `--profile`/`--region` `action="append"`, `--envs`. Pool `LUONG` theo profile; mỗi profile 1 `sts.get_caller_identity`, thành công thì 1 lượt `list_secrets` (paginate, `Filters` name = các env — như `cmd_locate` của skill `aws_sm.py:282-311`, mỗi env một giá trị, ≤ 10), đếm theo `env_of`. SSO hỏng → `st:"sso"`; `ClientError` list → `loi_list`; client dựng trong luồng theo profile (mỗi profile một Session, D-130 «một lần trước pool» áp theo từng profile: ghi rõ trong docstring).
- `nguon/aws/sm_ds.py`: `probe(items, envs) -> dict` sau `get_values` (`:74-85`), `_run("probe", …, limit=240)`; lỗi → `{"loi"}` qua `_fail`, che `\b\d{12}\b`.
- `nguon/aws/sso.py`: `remember(profile, arn, account)` sau `sts` (`:115-145`). **E-S20:** chỉ ghi khi `arn` khác rỗng (rc=0); **không đè** lượt mới hơn: nhận `luc0` (lúc lượt dò bắt đầu) và thế hệ `g0` (AC-701), chỉ ghi khi `_sts_the_he` còn bằng `g0` và mục hiện có (nếu có) cũ hơn `luc0`.
- `man/secret/cau/midnight.py:90-108` `_locate_one(envs: list)`; `:111-126` `_locate`: một `owner.spawn` mỗi lượt cho cả `todo`; `LOCATE_TTL` chú thích `:70`. **E-S21:** tập env đưa vào `probe` = đúng `envs` mà `env_map` (`:129-148`) đưa vào `_locate` hôm nay (env của Project trừ PROD, `:143`); không thêm, không bớt PROD.
- `sm.sm_measure` (`sm.py:326-337`) và `/sm/do` giữ nguyên.
**Test đơn vị**
- `man/secret/tests/sm_midnight.py` khối D-76 (tìm theo chuỗi `D-76 S3`, `D-76 S2`): đổi giả từ `sm.sm_measure` sang `sm_ds.probe`; ca (a) 4 env → 1 lần `probe`; (e) Setup đã gán → 0; S3 viết lại: mọi env cùng câu lỗi, account che, `aws.measured` cũ giữ; S2: Refresh lúc đang dò → đúng một lượt thêm; (d) sau dò, `sso.sts(p)` không chạy aws giả; `remember(p, "", "")` không ghi; E-S20: `sts(p, fresh=True)` xong **sau** khi lượt dò bắt đầu → `remember` không đè; `forget()` giữa lượt dò → `remember` không ghi.
- `man/secret/tests/sm_boto_song_song.py` ca `AC-516`: 3 profile × 4 env → 1 tiến trình, mỗi profile 1 sts + 1 paginate; bảng profile→env bằng `cmd_locate` của skill trên cùng dữ liệu giả (golden); `st:"sso"`, `loi_list`; stdout không value, không tên secret.
- E-S21 e2e giả: `boto_gia.py` (`tests/e2e_secret_midnight_gia.py`) và `boto.py` của `tests/e2e_prod_cau.sh` học `probe`.
**pham-vi.md:** `sm_boto.cmd_probe()` (pool `LUONG`, tiến trình con); sửa chữ dòng `midnight._locate()`, `midnight._locate_one()` (`pham-vi.md:63`: «một luồng mỗi lượt cho mọi env, `sm_ds.probe`»). `sso.remember` không thêm biến module.
**e2e:** giả trên Mac: `tests/e2e_secret_midnight_wk.sh`, `man/secret/tests/e2e_sm_loc_wk.sh`. Thật: §Thử thật (workspace chưa gán profile).
**Phụ thuộc:** AC-701 (thế hệ sts). Còn treo: «locate PROD khi Setup chưa gán» (D-76 PROD) — giữ y `_locate` hiện nay, không mở rộng. **Đổi hành vi:** D-76 S3 viết lại (mọi env cùng câu lỗi) — đã duyệt 12-10.
**units.toml:** `id = "AC-516"`, `chu = "jig-svc-secret"`, `after = ["AC-701"]`, `receipt_cmd = "sh -c 'python3 man/secret/tests/sm_midnight.py && python3 man/secret/tests/sm_boto_song_song.py'"`

---

## Đo (AC-711)
- `man/secret/tests/do_giam_goi.py` (không khai check): mỗi AC một chế độ, cầu và AWS giả trễ 0,15 s (boto 0,1 s như PRD), in cặp trước/sau để lead ghi `do.md`: 698 (số GetSecretValue, giây), 699 (36 secret: giây), 700 (`/sm/day-thu` PROD giây), 701 (`/sm/profile` 3 profile quá hạn, số `read_aws`), 702 (GetSecretValue lượt 2), 703 (`/sm/fetch-mot` khi xuất 3 s), 704 (12 repo có đệm/lạnh), 705 (số `aws --version`), 516 (số tiến trình, sts). «Trước» chạy trên commit cha bằng `git worktree` tạm trong scratchpad.

## Việc Authority cần thử thật (Mac, **nonprod**, không PROD — Q-B)
1. AC-698/699: Secrets › Fill › Set value and push một field ở SIT; ghi thời gian từ bấm tới toast; xác nhận chỉ secret đó được ghi (Activity). Push to AWS cả tệp SIT: so plan với lần trước.
2. AC-701: mở màn Secrets lạnh (profile đã nhớ, phiên còn) và khi phiên quá hạn; ghi thời gian tới khi thấy danh sách. Sign in rồi mở PROD row (chỉ trạng thái, không ghi).
3. AC-702: mở danh sách SIT hai lần liền; Refresh; ghi thời gian.
4. AC-703: bật chia sẻ DevOps (nếu máy có màn DevOps), Fetch SIT: Fetch trả ngay; tệp chia sẻ có, JSON đọc được.
5. AC-704: Compare with code SIT lạnh và có đệm; đo RAM đỉnh của `doi_chieu_env.py` (E-S19, `/usr/bin/time -l`).
6. AC-705: Sign in hai lần liền.
7. AC-516: workspace chưa gán profile ở Setup, Refresh danh sách profile; ghi thời gian «đang dò».
8. e2e giả trên Mac (tôi chạy qua `mac-check.sh`): `tests/e2e_secret_midnight_wk.sh`, `man/secret/tests/e2e_sm_loc_wk.sh`, `tests/e2e_prod_wk.sh`, `man/secret/tests/e2e_sm_prod_wk.sh`; `make do-1-1 MAN=secret` (AC-701).

## Câu hỏi cho lead (nhỏ, không chặn Plan)
- **Q-S-a (AC-702, E-S14):** không đệm `doc` ⇒ secret dùng đệm ra `doc: null`. «Thu hồi quyền» chỉ hiện ở Fetch (rc 5 → học `doc=False`) hoặc Refresh, **không** ở lượt list kế tiếp như E-S14 viết (lượt list không gọi GetSecretValue cho secret không đổi). Trang chỉ xét `doc === false` (`sm.js:60`) nên `null` thay `true` không thấy trên trang. Đề nghị sửa chữ E-S14: «quyền cấp thêm hiện ở lượt list kế; thu hồi hiện ở Fetch hay Refresh». Đồng ý?
- **Q-S-b (AC-516):** `probe` dùng `Filters` name (như `locate` của skill). §8 chỉ bỏ `Filters` ở AC-702. Giữ cho AC-516?
