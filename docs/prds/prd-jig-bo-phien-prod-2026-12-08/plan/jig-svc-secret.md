# PLAN jig-svc-secret — bỏ phiên PROD ở Secrets, AWS SSO làm mới, PKCE (2026-12-08)

Mã đọc ở nhánh `docs/bo-phien-prod-2026-12-08` @ e5c279c. Số dòng của commit này; AC làm trước đẩy dòng của AC sau, phiên LÀM tìm theo tên hàm/chuỗi trích.
Authority (Q-B): phiên LÀM chỉ implement + test giả (aws CLI giả, boto3 giả), KHÔNG gọi AWS thật; Authority tự thử ở TEST (mục cuối).
Receipt theo khuôn đang dùng: `python3 tools/bien_lai.py AC-n <tệp test>`.

## 0. Tóm tắt
- **AC của mình:** AC-355 (PRD sso-lam-moi), AC-357 (PRD sso-pkce), AC-382, AC-383, AC-384, AC-385, AC-386, AC-392; phần Secrets của AC-389 (gộp vào AC-386) và AC-390.
- **Thứ tự đề xuất** (mọi AC cùng sửa `sm.js` hoặc `midnight.py` ⇒ **tuần tự**, không song song):
  1. **AC-355** → (vo AC-356 sau đó).
  2. **AC-357** (sửa `sso.py` `_run`/`start` ngay sau AC-355, cùng tệp).
  3. **AC-392** (bỏ trang 1.22) — trước vo AC-368; làm sớm để AC-384/385 khỏi phải che ở `secret.js`.
  4. **AC-382** — sau AC-355 (hàm `sts`) và Setup **AC-364** (`cau/prod_access.py`); trang cần vo **AC-369** (`JIG.prodGate/prodBtn/openSetup`).
  5. **AC-383** — sau AC-382.
  6. **AC-384** → **AC-385** (cùng `goi_y.py`, `sm.py:594`, hộp Add missing).
  7. **AC-386** (+ AC-389 phần Secrets) — **cuối cùng**: gỡ chốt phiên chỉ sau khi đã che value (AC-384), tránh khoảng hở value PROD lọt ra trang. Cần vo **AC-371** (`log_action(nguon=)`). Phải xong **trước** Setup AC-367 (xoá `cau/prod_session.py`).
  8. **AC-390** phần mình: test đi kèm từng AC ở trên; mục riêng ở cuối chỉ gom danh sách `TESTS` và tệp xoá.
- **Lõi:** không sửa tệp lõi. `cau/server.py`, `cau/prod_session.py` là của loi/setup.
- **Chủ khác phải làm (§ cuối):** setup AC-364 (chữ ký `register`), vo AC-356/369/371/368, loi giữ route `/sm/*` mà `tests/pham_vi.py`, `tests/e2e_prod_kho.py` dùng; các chủ `tests/LOI` sửa test nhắc `secret.js` (AC-392).
- **Ghi chú PRD:** AC-367 ghi «`_who()` chuyển sang Secrets (AC-381)» — số cũ; đúng là **AC-382**.
- **Cỡ cả gói:** L. Từng AC: 355 M, 357 S, 392 L (vì test), 382 M, 383 M, 384 L, 385 S, 386 S(+389).

---

## AC-355 — `sts` khi cache SSO quá hạn (FR-228) · cỡ M
**Phụ thuộc:** không. vo AC-356 đi sau (gọi hàm ở đây).

**Tệp:dòng:**
- `nguon/aws/sso.py`
  - thêm `sts(profile, fresh=False) -> {"rc", "arn", "account", "luc"}`: chạy `cai_dat.aws_cli() sts get-caller-identity --profile P --output json`, timeout 8 s, env `cai_dat.run_env()`. Chỉ đọc `Arn`, `Account` từ stdout; stderr bỏ, không log. Memo 60 s theo profile (dict + lock, `fresh` bỏ memo). rc≠0: `arn=""`. Timeout → rc=124.
  - thêm `forget(profile=None)`: xoá memo (gọi khi Sign in xong `_run` pha `xong`, khi `moi`, khi lệnh boto3 trả rc=3).
  - thêm `session_ok(session) -> (bool, left|None)` cho vo AC-356: chọn profile đầu của sso-session đó trong `profiles()`, gọi `sts`. (Connections hiện đi theo session, không theo profile — `cau/connections.py:39-55`.)
  - `state()` `:47-55` giữ thuần (đọc cache). Thêm `_refreshable(key)` đọc **chỉ sự có mặt** của khoá `refreshToken` trong tệp cache (không giữ value).
  - `profiles()` `:58-71`: thêm tham số `check=()` (tập profile cần kiểm); profile trong `check` có status `expired`/`none`-có-tệp → `sts(id)`; rc=0 thì status `ok`, `left=None` (không biết hạn phiên SSO ⇒ không hiện số), `expires=0`. Profile `ok` mà cache có `refreshToken` → `left=None` luôn (mốc 1 giờ của access token không phải hạn phiên).
  - `start()` `:80-94`: chạy ở luồng nền: `sts(profile, fresh=True)` trước; rc=0 → `login.update(pha="xong")`, KHÔNG Popen `sso login`.
  - `view()` `:143-153`: `left` có thể None.
- `man/secret/cau/midnight.py`
  - `profiles()` `:136-154`: gọi `sso.profiles(check=<profile của workspace>)` (chỉ profile thuộc `m`, không kiểm mọi profile trong ~/.aws/config). `new=True` → `sso.forget()`.
  - `secrets()` `:212`, `push_plan()` `:326`: không đổi luật (đọc status đã sửa). `secrets()` khi `sm_ds` trả `dang_nhap` (rc=3) → `sso.forget(pid)`.
- `man/secret/trang/sm.js` `:11-13`, `:169`, `:229`: `leftLabel/validFor` nhận `null` → «Signed in» không số; toast Sign in xong không ghi «valid for».

**Test đơn vị (aws giả):** `man/secret/tests/sm_midnight.py` — aws giả `:88-104` thêm nhánh `sts get-caller-identity` (env `AWS_STS=ok|het|treo`; `ok` in `{"Arn":"arn:aws:sts::111:assumed-role/AWSReservedSSO_Dev_abc/u@x","Account":"111"}` và ghi lại cache `expiresAt` +60 phút; ghi argv vào `aws_cli.log`). Ca:
- cache quá hạn + `AWS_STS=ok`: `/sm/ds` trả danh sách; `aws_cli.log` không có `sso login`; `left` là None.
- `AWS_STS=het`: profile `expired`, trang «Session expired»; Sign in chạy `sso login`.
- hai lần `profiles()` trong 60 s → một dòng `sts` trong log (memo); `moi` → hai.
- grep `aws.log`, Activity, mọi phản hồi cầu: không có chuỗi `tok`/refreshToken giả.
- Trang: `sm_trang.test.cjs` thêm ca `leftLabel(null)`.

**e2e (Authority ở TEST):** profile SSO thật, chờ quá 1 giờ sau đăng nhập, mở Secrets: không có «Session expired», danh sách lên, không mở trình duyệt.
**receipt_cmd:** `python3 tools/bien_lai.py AC-355 man/secret/tests/sm_midnight.py`
**scope:** `nguon/aws/sso.py`, `man/secret/cau/midnight.py`, `man/secret/trang/sm.js`, `man/secret/tests/sm_midnight.py`, `man/secret/tests/sm_trang.test.cjs`

---

## AC-357 — Sign in AWS bằng PKCE, device code khi CLI < 2.22 (FR-229) · cỡ S
**Phụ thuộc:** AC-355 (cùng `sso.py`, `start` đã đổi).

**Tệp:dòng:**
- `nguon/aws/sso.py`
  - thêm `_cli_version(aws) -> tuple` (`aws --version`, memo theo đường dẫn aws, timeout 5 s; đọc `aws-cli/X.Y.Z`; không đọc được → coi là cũ ⇒ device code).
  - `start()` `:90-92`: `device = _cli_version(aws) < (2, 22)`; `lenh` chỉ có `--use-device-code` khi `device`; `login["pkce"] = not device`.
  - `_run()` `:100`: argv thêm `--use-device-code` chỉ khi `device`. PKCE: không tìm mã; có dòng output đầu tiên (hay ngay sau Popen) → `pha="wait"`. Giữ nguyên Cancel, trần 300 s, bỏ output.
  - `view()`: trả `pkce`.
  - docstring `:1-7` sửa.
- `man/secret/trang/sm.js` `:203-240` (`signIn`, `showSigning`): `r.pkce`/`s.pkce` → không vẽ `.sm-code`, chữ «Finish sign-in in your browser»; không PKCE giữ như AC-294.

**Test đơn vị:** `man/secret/tests/sm_midnight.py` (đây là nơi có test AC-294, `:322-364`; PRD ghi `tests/sm_dang_nhap.py` — tệp đó không có). aws giả: `--version` theo env `AWS_VER` (mặc định giữ 2.15.0 cho ca AC-294 cũ). Ca: `AWS_VER=2.43.3` → argv trong `aws_cli.log` không có `--use-device-code`, `view()` không có `ma`, có `pkce`; `2.15.0` → có cờ, có mã; ca Cancel/300 s (`:339-364`) vẫn xanh ở cả hai. Trang: `sm_do.test.cjs` thêm ca `pkce` không có `.sm-code`.
**e2e (Authority ở TEST):** Mac CLI 2.43.3: Secrets › Sign in mở trình duyệt, không có mã XXXX-XXXX, xong thì danh sách lên.
**receipt_cmd:** `python3 tools/bien_lai.py AC-357 man/secret/tests/sm_midnight.py`
**scope:** `nguon/aws/sso.py`, `man/secret/trang/sm.js`, `man/secret/tests/sm_midnight.py`, `man/secret/tests/sm_do.test.cjs`, `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` (dòng AC-294 `:557`, FR-201 `:417` — nếu lead cho chủ sửa)

---

## AC-392 — bỏ trang Secrets 1.22 `/secret?cu=1` · cỡ L (vì test của nhiều chủ)
**Phụ thuộc:** không về mã. Phải xong **trước hoặc cùng** vo AC-368 (trang này dùng `PROD_KHOA` của `ui/chung.js:150`).

**Tệp:dòng:**
- `man/secret/cau/__init__.py` `:13` (`PAGE_SM`), `:20-28` (`page` bỏ nhánh `cu`, xoá `page_1_22`). `GET /secret?cu=1` trả màn Midnight (lối vào cũ chuyển sang Midnight, đúng PRD).
- Xoá `man/secret/trang/secret.js`, `secret.html`, `secret.css`.
- `man/secret/README.md` `:7`, `:21`; `jig_check.py:62` (chú thích nhắc `secret.js`).
- `man/secret/tests/ranh_gioi_no.json` `:92-113`: bỏ mục `secret.js|*`.
- **Route cầu giữ nguyên** trong AC này (`/sm/sso`, `/sm/tep`, `/sm/do`, `/sm/lap`, `/sm/day-lap`, `/sm/fetch`): tuy chỉ `secret.js` gọi, test lõi `tests/pham_vi.py:458,569-580,843,914-920` và `tests/e2e_prod_kho.py:27-45` còn dùng. Gỡ route là AC sau, cùng jig-svc-loi. (PRD ghi «và route chỉ trang này dùng» — đề nghị lead chốt hoãn; falsifier của AC-392 không đòi gỡ route.)

**Test:**
- Của mình (trong `man/secret/tests/TESTS`), dựng trên `secret.js` ⇒ **xoá** hoặc chuyển: `tests/fill_nap.test.cjs`, `tests/secret_trang.test.cjs`, `tests/env_chung.test.cjs`, `tests/chon_het.test.cjs`, `tests/cmp_trang.test.cjs`, `tests/ma_tran_trang.test.cjs`; `tests/cmp_loi.py:33-40` (L16-L24 đột biến `secret.js`) bỏ các ca đó. Hành vi còn giá trị (Fill, ma trận, Compare) đã có bản Midnight trong `sm_dien.test.cjs`, `sm_dung.test.cjs`, `sm_do.test.cjs` — phiên LÀM đối chiếu từng test trước khi xoá, ca nào chưa có bản Midnight thì chép sang `sm_do.test.cjs`.
- Test mới: `sm_trang.test.cjs` ca AC-392: `page()` với `q={"cu":["1"]}` trả trang Midnight; tệp `secret.js` không còn; `rg 'PROD_KHOA|cu=1' man/secret ui shell.html` rỗng (phần `ui/` chỉ xanh sau vo AC-368 — test của mình chỉ quét `man/secret`).
- **Của chủ khác** (nằm trong `tests/LOI`, `man/setup/tests/TESTS`) — đề nghị lead giao, phải cùng đợt không thì `make check` đỏ: `tests/post_trang.test.cjs:13,38,43`, `tests/nut_ghi.test.cjs:18-19,28`, `tests/duong_ghi.test.cjs:180-181,208,298`, `tests/ranh_gioi_loi.py:35`, `tests/khung_proto.test.cjs:24,42`, `tests/gop.py:136-148`, `tests/nguon_cau.py:12-13`, `tests/nguon_cau.cjs:8`, `tests/kiem_icon_no.json:2,10`.

**e2e:** `tests/e2e_secret.sh`, `tests/e2e_secret_midnight_wk.sh` (Mac) chạy lại xanh; mở `/secret?cu=1` ra màn Midnight.
**receipt_cmd:** `python3 tools/bien_lai.py AC-392 man/secret/tests/sm_trang.test.cjs`
**scope:** `man/secret/cau/__init__.py`, `man/secret/trang/secret.*`, `man/secret/README.md`, `jig_check.py`, `man/secret/tests/**`, `tests/fill_nap.test.cjs`, `tests/secret_trang.test.cjs`, `tests/env_chung.test.cjs`, `tests/chon_het.test.cjs`, `tests/cmp_trang.test.cjs`, `tests/ma_tran_trang.test.cjs`, `tests/cmp_loi.py`

---

## AC-382 — C-PROD-1 cho AWS PROD (`nguon/aws/prod.py`) · cỡ M
**Phụ thuộc:** AC-355 (hàm `sts`), Setup **AC-364** (`cau/prod_access.py`: `register(nguon, fn)`; mình cần chốt chữ ký `fn(ws) -> dict C-PROD-1`), vo **AC-369** (thành phần nút). Đi trước vo AC-368 ở phần chữ «Sign in to PROD» của `sm.js`.

**Tệp:dòng:**
- `nguon/aws/prod.py` (mới):
  - `prod_ready(ws) -> C-PROD-1` với `nguon="aws"`, `sua="setup:prod:aws"`:
    - Project của `ws` không có PROD (đọc env Project theo `ws` truyền vào, không dựa contextvars) và `env_profile` không có khoá PROD → `khong_dung`;
    - profile PROD = `env_profile.profile_for(ws,"PROD")`, chưa có thì `aws.measured["prod"]`; không có → `thieu`, `ma="chua_dat"`, «No AWS profile is set for PROD»;
    - chưa có AWS CLI/boto3 (`cai_dat.aws_cli()`) → `thieu`, «Install the AWS tools in Setup»;
    - `sso.sts(profile)` rc=0 → `san_sang`, `danh_tinh` = «profile · <tên ngắn từ ARN>»; rc=124/lỗi mạng → `loi`, «AWS did not answer. Try again.»; rc≠0 khác → `het_phien`, «AWS sign-in has expired for <profile>».
    - Kiểm ở nền khi mở app: PRD (lead chốt) «AWS: chỉ đọc hạn trong cache SSO» ⇒ `prod_ready(ws, nen=True)` chỉ dùng `sso.state()` (cache), không chạy `sts`; mở PROD trong Secrets hay bấm Check thì chạy `sts`. Cần Setup AC-364 truyền cờ này (hay `fresh`).
  - `who(arn) -> str`: chép `cau/prod_session.py:154-166` (`_who`) sang đây (AC-367 cần).
  - Đăng ký: `prod_access.register("aws", prod_ready)` ngay khi nạp `nguon/aws/prod.py`; `man/secret/cau/midnight.py` import nó để chắc được nạp.
- `man/secret/cau/midnight.py`: `secrets()` `:207-225` và `push_plan()` `:320-334` khi env là PROD trả thêm `prod` = mục `aws` của `prod_access.view(ws)` (để trang vẽ lý do mà không gọi riêng).
- `man/secret/cau/__init__.py` `:34-62`: route `GET /sm/prod` → `prod_access.view(ws)` lọc `aws` (trang Secrets mở PROD đọc; `fresh` khi `moi`). SCOPE `project_get`.
- `man/secret/trang/sm.js`:
  - nút Fetch theo hàng `:310`, «Fetch PROD to file» `:299`, Push `:1074` (`data-push`), «Save and push» của Fill `:909-947`: dùng `JIG.prodBtn`/`JIG.prodGate(src, quyen, act)` khi env PROD; lý do bằng chữ, nút Sign in AWS (gọi `signIn()` sẵn có, `:205`) hay `JIG.openSetup('setup:prod:aws')`.
  - **xoá** nút «Sign in to PROD…» ở ngăn kéo Keys `:368-371` (ngăn kéo đọc tệp trên Mac, không gọi AWS; Sign in AWS đã có ở thẻ profile `:160`, `:250-251`).
  - chữ `:3`, `:93` (chú thích nhắc phiên PROD).

**Test đơn vị:** `man/secret/tests/sm_midnight.py`: aws giả `AWS_STS=ok|het|treo`; `prod_ready` ra `san_sang`/`het_phien`/`loi`/`thieu`/`khong_dung` đúng; ép `sso.sts` thành hàm đếm: `prod_ready` không gọi `sts` bằng đường khác (falsifier «gọi sts bằng đường khác hàm AC-355»); chế độ nền không gọi `sts`. Trang: `sm_do.test.cjs` cầu giả `/sm/prod`: `het_phien` → Fetch/Push tắt có lý do + Sign in AWS; `san_sang` → bật; `sm_trang.test.cjs`: `sm.js` không còn chuỗi «Sign in to PROD».
**e2e (Mac, giả):** mới `man/secret/tests/e2e_sm_prod_wk.sh` (khuôn `e2e_sm_loc_wk.sh`, cầu thử `tests/e2e_ws_cau.sh`, aws giả `AWS_STS`): PROD `het_phien` → nút Fetch tắt, lý do nằm trong DOM (không chỉ `title`); `ok` → bật.
**Authority ở TEST:** profile aeh-prod-saas thật: (a) đã đăng nhập → PROD `san_sang`, danh tính đúng role; (b) `aws sso logout` → Fetch/Push PROD tắt, Sign in AWS đưa về `san_sang` không cần mở lại app.
**receipt_cmd:** `python3 tools/bien_lai.py AC-382 man/secret/tests/sm_midnight.py`
**scope:** `nguon/aws/prod.py`, `nguon/aws/sso.py`, `man/secret/cau/midnight.py`, `man/secret/cau/__init__.py`, `man/secret/trang/sm.js`, `man/secret/trang/sm.css`, `man/secret/tests/**`

---

## AC-383 — C-PROD-2 theo secret (`doc`, `ghi`) · cỡ M
**Phụ thuộc:** AC-382 (C-PROD-1 phải `san_sang` mới tính quyền; ARN role từ `sts` của AC-355). Không phụ thuộc chủ khác ngoài AC-369 đã có.

**Tệp:dòng:**
- `nguon/aws/sm_boto.py`
  - `cmd_list` `:102-109`: `AccessDeniedException` → `keys=None`, `doc=False`; lỗi khác NotFound → `doc=None`; đọc được → `doc=True`. Không thêm lời gọi AWS.
  - lệnh mới `quyen --profile P --region R --arn A [--arn A2…]`: `sts.get_caller_identity` → tên role từ `assumed-role/<r>/` → `iam.get_role(RoleName=r)` lấy ARN đầy đủ (có path `/aws-reserved/sso.amazonaws.com/`) → `iam.simulate_principal_policy(PolicySourceArn, ActionNames=["secretsmanager:PutSecretValue"], ResourceArns=[…])` một lần (phân trang). `allowed` → true; `explicitDeny`/`implicitDeny` → false, lý do «Role <r> cannot write this secret (PutSecretValue denied by IAM policy)» hay «…by an organization policy» khi `OrganizationsDecisionDetail.AllowedByOrganizations` là false. `iam:GetRole`/`SimulatePrincipalPolicy` bị từ chối hay lỗi → mọi ARN `null` (Q-A: bật kèm «Permission not checked»). In JSON `{arn: {ghi, ly_do}}`, `role_arn`. Không bao giờ gọi `PutSecretValue`.
  - `cmd_get` `:122-135`: `AccessDeniedException` cho tên N → không dừng cả lô; rc mới **5**, stdout JSON `{"tu_choi": [N…]}` (không ghi tệp ra khi có tên bị từ chối; giữ «The file is unchanged»).
  - `main` `:143-159`: thêm subparser `quyen`.
- `nguon/aws/sm_ds.py`
  - `:53-57` giữ trường `doc`.
  - `permissions(profile, region, arns, role_arn) -> {arn: {...}}`: memo 10 phút theo (profile, role_arn); `forget(profile=None)`; `learn(profile, name|arn, act, val, why)` ghi đè ngay (AccessDenied → false; Push thành công → true).
  - `get_values` `:61-66`: trả thêm danh sách `tu_choi` khi rc=5.
- `man/secret/cau/midnight.py`
  - `secrets()` `:215-225`: env PROD và C-PROD-1 `san_sang` → gọi `sm_ds.permissions` (chạy nền qua `owner.spawn`, lượt đầu trả `ghi: null` + cờ `dang_kiem_quyen`, trang đọc lại); mỗi secret PROD có `quyen: {doc, ghi}`, `ly_do`. C-PROD-1 khác `san_sang` → mọi `quyen` null, lý do từ C-PROD-1.
  - `fetch()` `:265-285`: tên có `doc:false` → từ chối trước khi gọi AWS («Your role cannot read <n>»); rc=5 → `learn(doc=False)` từng tên, trả lỗi kèm tên.
  - `push_plan()` `:333`: gắn `quyen.ghi`/`ly_do` vào từng `muc` (map tên→ARN từ đệm `sm-ds:<profile>`); lưu `profile` vào kế hoạch.
  - `new=True` (`moi`) → `sm_ds.forget(profile)`.
- `man/secret/cau/sm.py`
  - `sm_push_plan` `:466`: `push_plans[code]` thêm `profile`.
  - `sm_push` `:471-506`: `selected` có `ghi:false` (theo cache) → từ chối «not allowed»; sau `upload --execute`: key có `AccessDenied` trong log → `learn(ghi=False)`; key `[OK]` → `learn(ghi=True)`.
- `man/secret/trang/sm.js`: hàng Fetch (`:310`, Fetch all `:299` bỏ secret `doc:false` và nói rõ số bị bỏ), hàng Push (`:1072`, checkbox tắt + lý do cạnh hàng), «Save and push» của Fill (`:933-941`) theo `quyen.ghi` qua `JIG.prodGate`.

**Test đơn vị (boto3 giả trong `sm_midnight.py` `:80-87`):** boto3 giả trả AccessDenied cho `get_secret_value` S2 và `simulate_principal_policy` deny Put cho S1:
- S1 đọc được, không ghi được: `quyen.ghi=false`, Push S1 bị cầu từ chối; trang: checkbox S1 tắt (falsifier PRD).
- S2 `doc:false`: Fetch S2 bị từ chối; Fetch all không gửi S2.
- boto3 giả đếm lời gọi: không có `put_secret_value` trong cả lượt mở PROD; hai lần mở trong 10 phút → một lần `simulate_principal_policy`.
- `iam.get_role` AccessDenied → `ghi: null`, nút bật kèm «Permission not checked».
- Push giả trả AccessDenied cho S3 → lần `push_plan` sau S3 `ghi:false`.
- trang: `sm_do.test.cjs` cầu giả `/sm/ds` có `quyen`.
**e2e (Mac, giả):** `e2e_sm_prod_wk.sh` thêm ca S1/S2.
**Authority ở TEST:** (a) role PROD thật có `iam:GetRole` + `iam:SimulatePrincipalPolicy` không (permission set hẹp thường không) → nếu không, mọi Push PROD hiện «Permission not checked»; (b) SCP của account aeh-prod-saas có hiện trong `OrganizationsDecisionDetail` không; (c) secret dùng CMK KMS: simulate không tính key policy — Push thật có thể 403 dù `ghi:true`, khi đó học `false`.
**receipt_cmd:** `python3 tools/bien_lai.py AC-383 man/secret/tests/sm_midnight.py`
**scope:** `nguon/aws/sm_boto.py`, `nguon/aws/sm_ds.py`, `man/secret/cau/midnight.py`, `man/secret/cau/sm.py`, `man/secret/trang/sm.js`, `man/secret/trang/sm.css`, `man/secret/tests/**`, `tests/sm_prod.py`

---

## AC-384 — value PROD che mặc định ở 5 đường, Show từng field · cỡ L
**Phụ thuộc:** AC-392 (khỏi che ở `secret.js`). Đi **trước** AC-386.
Đề nghị lead xem có tách **AC-384b = Fill (`/sm/truong`)** không: Fill là phần nặng nhất (trang tính `tooShort`, `planPaste`, nháp trên `gt`).

**Tệp:dòng:**
- **#1 `/sm/gia-tri`** — `midnight.reveal` `:228-251`, route `__init__.py:39`: thêm tham số `field`. Env PROD: bắt buộc `field`, trả `{gt: {field: v}}` đúng một field; Activity `reveal` ghi `doi_tuong="<secret>:<field>"`. Không có `field` ở PROD → `{"an": true, "keys": [...]}` (tên field, không value). Env khác giữ nguyên.
- **#2 `/sm/so-env`, #3 `/sm/so`** — `goi_y.show` `goi_y.py:36-45`: bên là PROD → không gắn `va`/`vb`, gắn `an_a`/`an_b: true`; không sinh `goi_y` khi nguồn là PROD. (Thay chốt `prod_session.gate` `:39`.) `sm.py:296-311` dòng Activity «values shown» tự đúng.
- **#4 Add missing** — `sm.js:447-475`: PROD nguồn → `goc=null`, ô «Hidden · Show» + nút Show từng hàng gọi `/sm/gia-tri?env=prod&secret=&field=&dich=<env>` (cầu trả thêm `goi_y` khi field không bí mật — dùng cho AC-385). Thay chữ «Sign in to ${S} to see it» `:458`.
- **#5 `/sm/truong` (Fill)** — `sm.py:509-553`: env PROD → mỗi field `gt: null`, `an: true`, `ngan` = số byte nếu thiếu theo `min_byte` (cầu tính, thay `tooShort` của trang), `co` giữ. Trang `sm.js`:
  - `:715` đọc; `:747`, `:785`, `:823` dùng `f.ngan` khi `f.an`;
  - `:785-807` ô value: rỗng + placeholder «hidden · Show»; nút Show gọi `/sm/gia-tri` (field đó) rồi điền ô và `f.gt`; nháp: `f.an && i.value === ''` = không đổi;
  - `planPaste` `:645-660`: `cur` không biết khi `an` → không có nhánh «skipped: same value already» ở PROD; hàng có `co` đi theo ô «overwrite». (Không thêm route so value; nếu lead muốn giữ «same value» ở PROD thì cần route POST so ở cầu — thêm cỡ.)
- Chữ `sm.js:407` («Values of PROD are shown only while you are signed in to PROD») đổi thành «PROD values are hidden. Show one field at a time.»; `:433` chú thích.
- Keys drawer `sm.js:350-378` (PROD): mỗi hàng «••••» + Show; Copy value chỉ hiện sau Show của hàng đó.

**Test đơn vị:**
- `man/secret/tests/sm_midnight.py`: tệp PROD giả; `reveal("prod", s)` không `field` → không value; có `field=A` → chỉ A; Activity có tên field.
- `tests/cai_dat.py`-style cho cầu (của mình): mới trong `tests/sm_prod.py`: `sm_compare_env("uat","prod")` không có `vb`/`goi_y` từ PROD; `sm_compare` khác env cùng luật; `sm_fields("prod")` mọi `gt` null, `ngan` đúng.
- `sm_do.test.cjs`: DOM của ngăn kéo Keys, Compare envs, Add missing, Fill ở PROD không chứa value giả («PROD-VAL-…») trước Show; Show A → chỉ A hiện (falsifier PRD).
**e2e (Mac, giả):** `e2e_sm_prod_wk.sh`: tệp `resources/<tag>/prod` giả, quét `document.documentElement.outerHTML` và phản hồi 5 route tìm chuỗi value giả trước Show.
**Authority ở TEST:** với tệp PROD thật đã Fetch: mở Keys, Compare UAT↔PROD, Add missing, Fill PROD — không thấy value nào tới khi bấm Show; Activity ghi tên field.
**receipt_cmd:** `python3 tools/bien_lai.py AC-384 man/secret/tests/sm_do.test.cjs`
**scope:** `man/secret/cau/midnight.py`, `man/secret/cau/goi_y.py`, `man/secret/cau/sm.py`, `man/secret/cau/__init__.py`, `man/secret/trang/sm.js`, `man/secret/trang/sm.css`, `man/secret/tests/**`, `tests/sm_prod.py`

---

## AC-385 — field bí mật PROD không chép/gợi ý; field thường chỉ sau Show (Q-D) · cỡ S
**Phụ thuộc:** AC-384 (Show từng field, route `/sm/gia-tri` có `field`, `dich`).

**Tệp:dòng:**
- `man/secret/cau/goi_y.py`: thêm sổ «đã Show» theo Project: `seen(env, secret_short, field)`, `mark(...)`, TTL 15 phút (đặt ở `goi_y` vì cả `midnight` và `sm` đã nạp nó; `sm` nạp `midnight` sẽ vòng).
- `midnight.reveal` (PROD, có `field`): `goi_y.mark(...)`; khi có `dich` và field **không** bí mật (`is_secret` hay `sm.SECRET_NAME`) → trả `goi_y = swap_env(v, "prod", dich)`; bí mật → không `goi_y`.
- `sm.py:594` `sm_add_missing`: nguồn `prod`, `cach == "chep"`: field bí mật → từ chối vô điều kiện «Secret fields of PROD are not copied to other environments. Type a value.»; field thường chưa `seen` → «Show the PROD value of <f> first.». Bỏ `prod_session.gate(source)` ở dòng này.
- `sm.js:447-475`: `addReady` — nguồn PROD: bí mật chỉ nhận `moi` có chữ, không nút Show (khỏi chép tay value bí mật sang env khác); thường: `chep` chỉ bật sau Show, ô điền sẵn `goi_y` sau Show.

**Test đơn vị:**
- `tests/sm_prod.py` (cầu thẳng): Add missing UAT nguồn PROD, `PROD_TOKEN` `chep` → từ chối, tệp UAT không có value; `LOG_LEVEL` `chep` chưa Show → từ chối; sau `reveal(prod, api, LOG_LEVEL)` → nhận.
- `sm_do.test.cjs`: hộp Add missing nguồn PROD: hàng thường chưa Show có nút Add tắt và ô rỗng; hàng bí mật không có Show.
- Nội dung khẳng định mới cho **`tests/cai_dat.py:1296`** (Setup sửa, mình đưa):
  ```python
  assert rp.get("loi") and "not copied" in rp["loi"] and not rp.get("can_phien_prod") and "PROD_TOKEN" not in uat_file.read_text(), "field bí mật PROD không chép sang env khác, vô điều kiện (D-79, AC-385)"
  rl = D.sm_add_missing({"env_a": "uat", "env_b": "prod", "dich": "uat", "dau": {"uat": kp["tep_a"]["dau"], "prod": kp["tep_b"]["dau"]}, "them": [{"secret": "api", "field": "CHUNG", "cach": "chep"}]}, "dung")
  assert "Show the PROD value" in rl.get("loi", ""), "field thường PROD chưa Show thì không chép (Q-D)"
  ```
  (đổi `CHUNG` cho khớp field thường có ở PROD mà UAT thiếu trong dữ liệu của test đó; dữ liệu `:1293` có `CHUNG` cả hai bên ⇒ Setup thêm một field thường chỉ ở PROD, vd `PROD_ONLY_LEVEL`.)
**e2e (Mac, giả):** `e2e_sm_loc_wk.sh` KB.them thêm ca nguồn PROD.
**receipt_cmd:** `python3 tools/bien_lai.py AC-385 tests/sm_prod.py`
**scope:** `man/secret/cau/goi_y.py`, `man/secret/cau/midnight.py`, `man/secret/cau/sm.py`, `man/secret/trang/sm.js`, `man/secret/tests/**`, `tests/sm_prod.py`

---

## AC-386 — bỏ chốt phiên ở Secrets, giữ gõ PROD + mã; + AC-389 phần Secrets · cỡ S
**Phụ thuộc:** AC-384, AC-385 (đã thay `goi_y.py:39`, `sm.py:594`); vo **AC-371** (`log_action(nguon=)`, `write_res` → `tu_choi`). Phải xong **trước** Setup AC-367 (xoá `cau/prod_session.py`). Lõi AC-362 làm riêng (`server.py`), không cần thứ tự với AC này.

**Tệp:dòng:**
- `man/secret/cau/midnight.py:25` bỏ `prod_session` khỏi import; `:233-235` (reveal), `:262-264` (fetch), `:328-330` (push_plan) xoá chốt. Giữ `confirm.typed(env, d, always=True)` `:259`.
- `man/secret/cau/goi_y.py:9` bỏ import (dòng `:39` đã đổi ở AC-384).
- `man/secret/cau/sm.py:20` bỏ import; `:317` `sm_delete` giữ `codes.check_code`, bỏ `prod_session.gate`; `:482` (gõ env của Push) giữ.
- Chú thích nhắc phiên PROD: `midnight.py:7`, `:229`, `:328`; `sm.py:239`, `:317`; `sm.js:3`, `:93`.
- **AC-389 phần Secrets:** `log_action(..., nguon="aws")` ở `midnight.fetch` `:284`, `:309`; `sm.sm_push` `:503`; `midnight.reveal` (PROD); `sm_delete`, `sm_save`, `sm_add_missing` khi env PROD. AccessDenied ở Fetch (rc=5, AC-383) và Push (log có AccessDenied) → thêm một dòng `ket_qua="tu_choi"` kèm danh tính (vo AC-371 tự điền từ cache C-PROD-1).

**Test đơn vị:** `tests/sm_prod.py` viết lại `ca_vai` `:193-200`: không còn `prod_session.refuse_write`; ép `prod_session` vắng (sys.modules giả không có) → `man/secret/cau/*` vẫn nạp được; Fetch PROD với aws giả `sts` ok, quyền đủ, gõ «PROD» → đi qua; không gõ → từ chối; `sm_push` sai env gõ → từ chối; `sm_delete` PROD thiếu mã → từ chối. AC-389: Push giả AccessDenied → Activity có dòng `tu_choi` có `danh_tinh`.
**e2e:** `tests/e2e_secret.sh` (Mac) phần FR-101 `:80-…` viết lại theo D-78.
**receipt_cmd:** `python3 tools/bien_lai.py AC-386 tests/sm_prod.py`
**scope:** `man/secret/cau/midnight.py`, `man/secret/cau/goi_y.py`, `man/secret/cau/sm.py`, `man/secret/trang/sm.js`, `man/secret/tests/**`, `tests/sm_prod.py`, `tests/e2e_secret.sh`, `tests/e2e_secret.cjs`

---

## AC-390 — test của phiên PROD, phần Secrets · cỡ S (rải trong các AC trên)
| Tệp | Việc | Trong AC |
|---|---|---|
| `tests/sm_prod.py` | viết lại `:61` (bỏ import `prod_session`), `ca_vai` `:193-200` theo D-78; thêm ca AC-384/385 | AC-386 (và 384, 385) |
| `man/secret/tests/sm_trang.test.cjs:64-67` | thay bằng: ngăn kéo Keys không có «Sign in to PROD…», không `can_phien_prod`, không `ppDangNhap` | AC-382 |
| `man/secret/tests/sm_do.test.cjs:53-55`, `:395-450` | cầu giả bỏ `S.phien`; ca Add missing nguồn PROD và Keys PROD theo Show (AC-384/385) | AC-384 |
| `man/secret/tests/e2e_sm_hold_wk.sh` | **xoá** (AC-333 đã bị thay từ D-GH-4) | AC-382 |
| `tests/e2e_prod_wk.sh`, `tests/e2e_prod_wk.js:18,59` | viết lại: không `/phien-prod/*`; dựa aws giả `sts` | AC-386 |
| `tests/e2e_secret.sh:80+`, `tests/e2e_secret.cjs:76` | bỏ `ppDangNhap`; ca PROD theo D-78 | AC-386 |
| `tests/e2e_vai_wk.sh:45,61` | ca 24: PROD không còn `can_phien_prod`; khẳng định gõ «PROD» vẫn bắt buộc | AC-386 |
| `tests/cai_dat.py:1296` | nội dung khẳng định ở AC-385 — **Setup sửa** | (Setup) |

- `man/secret/tests/TESTS`: thêm `tests/e2e_prod_wk.sh`, `tests/e2e_secret.sh`, `tests/e2e_vai_wk.sh`, `man/secret/tests/e2e_sm_prod_wk.sh` (dòng chú thích như mẫu); bỏ các tệp xoá ở AC-392. `tests/sm_prod.py` đã có.
- Falsifier `rg 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|gate_cluster|Sign in to PROD'` trên phần mình: rỗng sau AC-386 + bảng trên.
- Không đổi: `tests/secret_trang.test.cjs:43`, `tests/env_chung.test.cjs:19`, `tests/chon_het.test.cjs:32` (`phien: []` là sso-session) — nhưng ba tệp này bị xoá ở AC-392.

---

## Việc cần chủ khác (đưa jig-lead)
- **jig-svc-setup AC-364:** chốt `register(nguon, fn)` với `fn(ws, nen=False)` (hay `fresh`) để AWS ở nền chỉ đọc cache SSO, mở PROD/Check mới chạy `sts`. `prod_access.forget("aws")` gọi `nguon.aws.prod.forget()` (→ `sso.forget`, `sm_ds.forget`). Hộp PROD access › Sign in AWS: dùng `POST /sm/dang-nhap` (`sso.start`, PKCE sau AC-357) hay `cai_dat.aws_login` (`cai_dat.py:324`) — **một đường**; mình đề nghị `sso.start` vì đã có `sts` trước khi mở trình duyệt.
- **jig-svc-setup AC-367:** `_who` lấy từ `nguon.aws.prod.who`. Sửa `tests/cai_dat.py:1296` theo nội dung ở AC-385.
- **jig-svc-vo AC-356:** gọi `nguon.aws.sso.session_ok(session)` (AC-355) ở `cau/connections.py:39-55`. **AC-369** trước AC-382. **AC-371** trước AC-386. **AC-368** sau AC-392 và AC-382. Lỗi sẵn có: `cau/activity.py` STATUS_KIND thiếu `reveal`, `compare-env`, `paste-fill` (PRD §7).
- **jig-svc-loi / chủ `tests/LOI`:** khi AC-392 vào, sửa `tests/post_trang.test.cjs`, `tests/nut_ghi.test.cjs`, `tests/duong_ghi.test.cjs`, `tests/ranh_gioi_loi.py`, `tests/khung_proto.test.cjs`, `tests/gop.py`, `tests/nguon_cau.py`, `tests/nguon_cau.cjs`, `tests/kiem_icon_no.json` (dòng ở mục AC-392). Gỡ route `/sm/lap`, `/sm/day-lap`, `/sm/fetch`, `/sm/do`, `/sm/sso`, `/sm/tep` là AC sau (cần `tests/pham_vi.py`, `tests/e2e_prod_kho.py`).
- **Lead:** sửa số AC trong AC-367 (`AC-381` → `AC-382`); chốt có tách AC-384b (Fill) không; chốt giữ Copy value ở ngăn kéo Keys cho field bí mật PROD sau Show (mình đề nghị giữ: là xem, không phải chép sang env khác).

## Authority thử ở TEST (gom)
1. AC-355: quá 1 giờ sau đăng nhập SSO, Secrets không báo hết phiên, không mở trình duyệt.
2. AC-357: Sign in trên CLI 2.43.3 không hiện mã.
3. AC-382: aeh-prod-saas đăng nhập/đăng xuất → PROD `san_sang`/`het_phien`, danh tính đúng.
4. AC-383: role PROD có `iam:GetRole`/`SimulatePrincipalPolicy` không; secret dùng CMK; SCP.
5. AC-384/385: Fetch PROD thật rồi đi 5 đường, không value trước Show; chép field thường PROD sang UAT chỉ sau Show; field bí mật không chép được.
6. AC-386: Fetch/Push PROD đủ quyền, gõ «PROD» + mã → chạy; không còn hộp Sign in to PROD.

## Stack
**Không đổi stack.** `sts`/`iam` dùng boto3 đã có trong venv bộ tool và AWS CLI đã có; JS ES module, Python stdlib, `node --test`.
