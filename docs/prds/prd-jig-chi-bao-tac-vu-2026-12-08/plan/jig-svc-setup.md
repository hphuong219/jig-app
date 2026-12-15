# Plan phần Setup (jig-svc-setup): AC-483a, AC-483b, ngày 2026-12-11

Chỉ đọc mã, không sửa mã, không chạy app. Số dòng lấy theo cây **sẽ có** sau khi PR #16 (perf) và PR #17 (bỏ phiên PROD) vào main:
- `man/setup/cau/midnight.py`, `man/setup/trang/setup.js`, `man/setup/cau/__init__.py`, `cau/prod_access.py`: đọc ở `origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c, đã chứa PR #16);
- `cai_dat.py`, `man/setup/cau/setup.py`: hai nhánh không sửa, nên số dòng như ở main (7f9388d).

AC-365 (vẫn thuộc PR #17, chưa làm) gỡ `argo_prod_kept`/`argoSess` và thêm hộp PROD access có nút Check. AC-502 (tăng tốc Nhóm 2) sửa `units`/`check_all`/`view`. Cả hai làm dời dòng. Phiên LÀM tra lại bằng tên hàm.

Hợp đồng dùng: §5.1 bản sửa của `xet/jig-svc-loi.md` (vòng 2), `JIG.task` ở `xet/jig-svc-vo.md` §2 và V1–V9, kết quả huỷ theo Q-L1: `{huy:true, kieu:"huy", loi:"Cancelled."}`.

## 0. Ba điều phiên LÀM phải biết trước

1. **Bốn thao tác dài của Setup chạy trong hộp (`JIG.modal`).** Đó là Find, Find AWS profiles/Count keys và Rescan trong form workspace (`wsForm`, setup.js:878, :895), cùng List accounts trong hộp Profiles… (setup.js:707).
   Lưới an toàn V8 của AC-470 (`xet/jig-svc-vo.md`:195) chặn đúng các thao tác này: trong lúc trang có hộp phủ (`shade>0`), tác vụ không nằm trong `jigTasks()` và đồng hồ dừng.
   Hệ quả: người dùng bấm Find, chuyển sang màn khác bằng rail (rail nằm ngoài iframe), mà rail không báo Setup đang chạy.
   → **Yêu cầu vo (AC-470), câu Q-S7 ở §5:** chỉ dừng đồng hồ khi hộp được mở **sau** lúc tác vụ bắt đầu (tức hộp mã hay hộp xác nhận mở trong `fn`). Tác vụ bắt đầu khi hộp đã mở sẵn thì vẫn đếm.
   Chưa có câu trả lời thì falsifier (1) của AC-483a cho A4–A7 chỉ đo được header `X-Jig-Task` và đường huỷ, không đo được `jigTasks()`.
2. **D-105 và AC-483b nói ngược nhau về Sign in AWS.** D-105 ghi «Sign in AWS, dò profile không khai» (Q-S5, Q-S6 của Secrets). AC-483b và Q1-b (chốt 11/12) ghi chờ trình duyệt (SSO, Argo, Argo PROD) **khai** với `{chan:false}`.
   Plan theo AC-483b, vì đó là chữ sau và cụ thể hơn: «Sign in with SSO» của Setup có khai. Lead xác nhận ở Q-S8.
   «Dò profile» của D-105 là `locate` nền của Secrets. «Find AWS profiles…» của Setup (A6) là nút người dùng bấm, nên vẫn khai.
3. **Lời POST đăng nhập (B1–B3) đi bằng `JIG.post` thường, không đi bằng `t.post`.**
   Lý do: `owner.spawn(_run_argo_prod)` (midnight.py:391) chép ngữ cảnh. Nếu POST mang `X-Jig-Task`, thì sau AC-480a phần `argo_sso.fetch_json` của bước giữ token sẽ bị đăng ký theo `id`.
   Huỷ của B1–B3 chỉ đi qua các route huỷ riêng đã có (§7 của xet lõi giữ nguyên các route này).

## 1. AC-483a — Setup khai thao tác chờ hệ ngoài, Cancel dừng ở cầu (FR-265, FR-263, FR-266, D-104). Cỡ M

### 1.1 Cầu (Python)

| # | Tệp:dòng | Sửa |
|---|---|---|
| a | `man/setup/cau/midnight.py:280-281` (`check_all`, pool) | `list(ex.map(check, todo))` → `runner.pmap(ex, check, todo)`. Sau pool: `runner.cancelled()` thì bỏ `tools.scan_tools`/`_versions.clear()` và trả `{huy:True, kieu:"huy", loi:"Cancelled.", m: view()}`. `prod_access.forget()` (:278) vẫn chạy trước pool: huỷ giữa chừng thì hộp PROD tự kiểm lại ở nền, đúng nghĩa «Check everything đã bắt đầu». |
| b | `midnight.py:223-245` (`_check_argo`) | Bắt `runner.Cancelled` **trước** `(OSError, ValueError)`, trả kết quả huỷ, **không** ghi `_memo[key]`. Trước AC-480a nhánh này là mã chết vô hại (urllib thường chỉ ném `OSError`). |
| c | `midnight.py:247-265` (`check`) | Sau `connections.setup_check(svc)` (:252): `k.get("huy")` hoặc `runner.cancelled()` thì trả kết quả huỷ, không ghi `_memo[svc]`. `_memo` của Argo do (b) lo. |
| d | `midnight.py:288-317` (`save_token`) | `k.get("huy")` thì trả nguyên `k`, không ghi `_memo`, không `prod_access.forget`. Nhánh `argo:np` (:306-308): `setup.setup_argo` huỷ thì không gọi `_check_argo`. |
| e | `man/setup/cau/setup.py:35-39` (`setup_token`) | Sau `connections.try_token` (:35): `runner.cancelled()` thì trả kết quả huỷ **trước** `cai_dat.save_token` (:39). Đây là chốt «huỷ thì không ghi Keychain». Cancel tới sau lúc ghi xong thì trả kết quả thật (FR-266, vế «tới muộn»).  `runner` đã được import (setup.py:14). |
| f | `man/setup/cau/setup.py:53-56` (`setup_argo`) | Bắt `runner.Cancelled` trước `(OSError, ValueError)` (bẫy 4 của xet), trả kết quả huỷ, không `argo_sso.save`. |
| g | `cai_dat.py:362-374` (`aws_list`) | `subprocess.run(..., timeout=60, env=run_env())` → `runner.child_run(cmd, 60, env=run_env())`. Import **trong thân hàm** (`from cau import runner`): `cai_dat.py` còn chạy như script (`aws-ds` ở :371), không được kéo `cau.config` khi chạy riêng. rc 130/131 → trả kết quả huỷ, không đụng `last_items`. `wait_install(60)` (:367) để nguyên: đó là ngừng chờ, ghi rõ ở bảng §1 của xet. |
| h | `cau/prod_access.py:101-112` (`_giam`) | Bọc thân bằng `with runner.task(""):`. `_goi` mở từ `_giam`, nên thừa hưởng `""`. Nhờ đó phép kiểm dùng chung không bao giờ bị Cancel của một người giết (bẫy 2). Không bọc `one`/`view`: chúng không chạy phép kiểm trong luồng của request. |
| i | `midnight.py:496-503` (`_versions_bg.go`) | Bọc thân `go` bằng `with runner.task(""):` (bẫy 2). |

Không đổi: `_run_argo_prod`, `cai_dat._run_login`, `_run_install` (đăng nhập hay cài đặt, có huỷ riêng), `ep_test`/`to_chuc.check` (cắt 5 s), `do_may`, `_ask_version` (3 s, local), `cau/export.py:26` (local, «tuỳ chọn» ở L8: **không làm** trong AC này).

Route (`man/setup/cau/__init__.py:71-74`) không đổi. `{**check(), "m": view()}` vẫn đúng khi `check` trả kết quả huỷ.

### 1.2 Trang (`man/setup/trang/setup.js`)

Mọi chỗ bọc: `JIG.task(nhan, async (t) => …, {nguon, han})`. Lời gọi trong `fn` dùng `t.post`/`t.get`/`t.fetch`. Có `r.huy` thì: không toast `err`, không thêm `st-shake`, gỡ `busy[...]`/nút quay, giữ chữ đã gõ. Câu «Cancelled.» để `JIG.task` báo (`baoHuy` mặc định).

| # | Dòng | Nhãn · `nguon` · `han` | Ghi chú |
|---|---|---|---|
| A1 | 247-256 `checkAll` | «Checking every connection» · «Jenkins, GitLab and Argo» · 40 | `m.huy` thì `take(m.m)`, vẽ lại, không toast «need attention». Lời gọi `{nhe:true}` (:138) **không** bọc. |
| A2 | 495-502 `test` | «Testing <u.name>» · tên dịch vụ · 35 | |
| A3 | 515-526 `save` | «Testing the <u.name> token» · tên dịch vụ · 35 | Huỷ: không ghi `typed[u.key].err` (ô token giữ chữ, không có câu «The token was not saved»). |
| A4 | 712-725 List accounts (trong hộp Profiles…) | «Listing AWS accounts» · «AWS» · 125 | Huỷ: `box` về trạng thái trước bấm. Đóng hộp khi đang chạy thì gọi `jigTaskHuy(t.id)`. |
| A5 | 829-862 `projFinder` | «Finding repos» · «GitLab and Jenkins» · 120 | `projPost` của Find đi qua `t.fetch`. `t.signal` bị abort thì gọi `cancel()` (đường `/du-an/tim/huy` sẵn có). `fn` trả khi `/du-an/tim` trả, không chờ quét mã nền. |
| A6 | 764-778 Find AWS profiles / Count keys | «Finding AWS profiles for <env>» / «Counting secret keys» · «AWS» · 125 | |
| A7 | 949-955 Rescan code | «Rescanning code of <p.ten>» · «GitLab» · 120 | Huỷ: nút trở lại, không `load()`. |
| A8 | nút Check của hộp PROD access (**AC-365**, chưa có trên nhánh) | «Checking PROD access» · «AWS, Jenkins, Argo and Keycloak» · 12 | `fn` = `t.post('/setup/prod/kiem')` rồi poll `t.get('/setup/prod')` tới hết `dang_kiem`. Huỷ chỉ là ngừng chờ (bẫy 2, mục h). |
| C1 | 459-466 Test địa chỉ | «Testing <host>» · host · 5 | Chỉ rail. |
| C2 | 588-598 Check and use, 603-610 Scan again | «Checking <t.n>» / «Scanning tools on this Mac» · «this Mac» · 15 | Chỉ rail. |

- `projPost` (:442) thêm tham số cuối `t`. Có `t` thì gọi `t.fetch` (giữ `X-Jig-Project`, V2), không có thì như cũ. Lời gọi ngoài tác vụ không đổi.
- Không cần thay đổi nào khác ở `setup.html` hay `setup.css`: rail và dải là của khung.

### 1.3 Test (receipt: mọi tệp chứa `AC-483a`)

- **Mới `man/setup/tests/tac_vu_cau.py`.** Đặt `CAU_JENKINS_PY` trỏ tới script giả trước khi import (`cau/runner.py:22` đọc lúc nạp), theo khuôn đầu tệp của `setup_cau.py:24-34` (HOME tạm, `CAU_AWS=/usr/bin/false`). Không import `man.secret.cau` (ranh giới AC-313). Các ca:
  1. `check_all()` trong `runner.task(id)`, script giả `sh -c 'sleep 60 & sleep 60'`, `runner.cancel(id)` sau 0,3 s. Sau 2 s: `os.killpg(pgid, 0)` không ném, hoặc `check_all` chưa trả → đỏ. Kết quả phải có `huy`. **Đổi `pmap` về `ex.map` thì ca này phải đỏ** (thử falsifier trước commit).
  2. `save_token("jenkins:np", …)` bị huỷ trong lúc thử: `keychain` giả (`CAU_KEYCHAIN` hoặc kho thử, như `tests/keychain.py`) có `JENKINS_NONPROD_TOKEN` mới, hoặc `midnight._memo["jenkins"]` đổi → đỏ. Thêm ca huỷ **sau** lúc `try_token` qua (giả `try_token` rồi `cancel` trước `save_token`): Keychain không được có khoá mới.
  3. `prod_access`: đăng ký phép kiểm giả (ngủ 1 s, ghi `runner.task_id()` vào hộp), gọi `one(ws, n, fresh=True)` trong `runner.task(id)`, rồi `cancel(id)`. `task_id()` trong phép kiểm khác `""`, hoặc `_cache` nhận dòng mang `huy`/`loi` thay cho kết quả thật → đỏ.
  4. `_versions_bg`: `_ask_version` giả ghi `runner.task_id()`. Gọi trong `runner.task(id)` mà ghi ra khác `""` → đỏ.
  5. `aws_list()`: giả `aeh_session`/`read_aws`, `CAU_PY` hoặc `.venv` trỏ script ngủ 60 s, huỷ sau 0,3 s. Sau 2 s chưa trả, hoặc trả `loi` thay cho `huy` → đỏ.
  6. `_check_argo("np")` với `argo_sso.fetch_json` giả ném `runner.Cancelled`: ra 500 (ném lên), hoặc `_memo["argo:np"]` bị ghi → đỏ.
- **Mới `man/setup/tests/tac_vu_trang.test.cjs`.** Dùng `setup_dom.cjs` (`mountJig`, `ui/jig.js` thật) và `tests/tac_vu_gia.cjs` (cầu giả của vo, AC-470). Tên mọi test chứa `AC-483a`. Các ca:
  1. Với A1, A2, A3, A5, A6, A7, C1, C2 (cầu giả trễ 5 s): `jigTasks()[0].nhan` khác đúng chữ bảng §1.2, hoặc POST tới cầu thiếu `X-Jig-Task` → đỏ. A5, A6 thiếu `X-Jig-Project` → đỏ. A4–A7 nằm trong hộp: phần `jigTasks()` tuỳ Q-S7 (§0.1).
  2. `jigTaskHuy(id)` lúc A3 đang chờ: có toast lớp `err`, thẻ có `st-shake`, ô token mất chữ, hoặc có câu «The token was not saved» → đỏ.
  3. Huỷ A1: có toast «need attention» hay toast `err` → đỏ.
  4. Huỷ A5: không có POST `/du-an/tim/huy {luot}` → đỏ.
  5. Đóng hộp Profiles lúc A4 đang chờ: không có POST `/tac-vu/huy` → đỏ.
  6. A8 (chỉ khi AC-365 đã vào): huỷ mà còn GET `/setup/prod` sau 2 s → đỏ.
- `setup_dom.cjs:83-90` (fetch giả): nhận `o.signal` (abort thì reject `AbortError`) nếu `tac_vu_gia.cjs` chưa bọc sẵn. Tệp này là của Setup.
- `man/setup/tests/TESTS`: thêm hai dòng.
- Lệnh: `python3 tools/bien_lai.py AC-483a man/setup/tests/tac_vu_cau.py man/setup/tests/tac_vu_trang.test.cjs`. Vòng sửa chạy hẹp: `python3 man/setup/tests/tac_vu_cau.py`, `node --test --test-name-pattern AC-483a man/setup/tests/tac_vu_trang.test.cjs`. Sau đó `make test-man MAN=setup` (bắt `tests/cai_dat.py`, `setup_cau.py`).
- **E2E:** không có e2e riêng. Phiên khác chạy trên Mac một kịch bản thử tay: bấm Check everything khi Jenkins NONPROD trỏ tới host treo (ô địa chỉ là IP không trả lời), chờ dải 8 s, bấm Cancel. Dải phải mất trong ≤ 2 s và không có toast đỏ. Phiên LÀM chỉ viết bước này vào `tests/e2e_*` nếu lead muốn.

### 1.4 Phụ thuộc, thứ tự

- **Phải có trước:**
  - AC-474 (loi): `runner.task`, `pmap`, `child_run`, `cancelled`, `cancel`, `Cancelled`, rc 130/131;
  - AC-470 (vo): `JIG.task`, `t.post/get/fetch`, `jigTasks`, `jigTaskHuy`, `tests/tac_vu_gia.cjs`; cộng Q-S7;
  - AC-476 (vo): thứ tự huỷ V1, kết quả abort `{huy}`;
  - AC-486 (vo): `connections._check`/`setup_check` trả `huy`, không `note`. Không có thì ca 2 (Keychain) vẫn xanh, nhưng chỉ báo Connections đỏ oan;
  - PR #16, PR #17 trong main.
- **Nên có trước** (không chặn):
  - AC-480a (argo, `argo_sso` qua `open_url`): A1, A2 dừng thật phần Argo. Thiếu thì phần Argo chỉ ngừng chờ, mục b vẫn đúng;
  - AC-481a (secret, `nguon/aws/client.py:29` sang `child_run`): A6 dừng thật;
  - AC-365 (chính Setup, PR #17): A8. AC-365 chưa vào thì A8 tách ra làm sau, cùng mã AC-483a.
- **Chồng PRD tăng tốc Nhóm 2:** AC-502 (Setup) sửa `midnight.check_all/units/view`, `cai_dat.py:159`, `keychain.py`. Cùng hàm `check_all`, nhưng khác dòng. Đề nghị AC-502 vào trước (đã qua Q2), AC-483a rebase lên. AC-503 (`keychain._con`) không chạm.
- **Cỡ:** M. Cầu khoảng 40 dòng, trang khoảng 12 chỗ bọc (khoảng 60 dòng), test khoảng 250 dòng.

### 1.5 Khai đơn vị (`.shield/units.toml`)

```toml
[[unit]]
id = "AC-483a"
type = "AC"
fr = ["FR-265", "FR-263", "FR-266"]
round_born = 1
chu = "jig-svc-setup"
title = "Setup khai JIG.task cho Check everything, Test, Test and save, List accounts, Find, Find AWS profiles, Rescan, Check PROD access, Test địa chỉ, Scan; check_all qua runner.pmap; huỷ không ghi _memo, Keychain, prod_access._cache"
scope = ["man/setup/cau/midnight.py", "man/setup/cau/setup.py", "cai_dat.py", "cau/prod_access.py", "man/setup/trang/setup.js", "man/setup/tests/tac_vu_cau.py", "man/setup/tests/tac_vu_trang.test.cjs", "man/setup/tests/setup_dom.cjs", "man/setup/tests/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-483a man/setup/tests/tac_vu_cau.py man/setup/tests/tac_vu_trang.test.cjs"
falsifier = "check_all trong runner.task(id) với jenkins giả sleep 60 có con: huỷ sau 0,3 s mà sau 2 s nhóm còn sống (đổi pmap về ex.map phải đỏ). save_token bị huỷ mà Keychain giả có token mới. Phép kiểm prod_access gọi trong tác vụ mà task_id() khác rỗng. jigTasks() thiếu nhãn hay POST thiếu X-Jig-Task. Huỷ Test and save mà có toast err hay st-shake"
after = ["AC-474", "AC-470", "AC-476", "AC-486"]
```

## 2. AC-483b — chờ trình duyệt và cài đặt hiện ở rail (FR-265, D-105, Q1-b, Q1-c). Cỡ S

### 2.1 Trang (`man/setup/trang/setup.js`), không sửa cầu

Helper mới, đặt cạnh `peek` (:89): `choXong(t, conDang, huy)` lặp `await JIG.sleep(1500); await peek();` tới khi `!conDang()` hoặc `t.signal.aborted`. Abort thì `await huy()`. Lời gọi dùng `JIG.post` thường (§0.3), **không** gắn `X-Jig-Task`.

| # | Dòng | Nhãn · `nguon` · `han` · cờ | Huỷ |
|---|---|---|---|
| B1 | 691-703 `awsSignIn` | «Waiting for AWS sign-in» · «your browser» · 300 · `{chan:false}` | `POST /cai-dat/aws/huy`. Vòng `wait` (:697) thay bằng `choXong`. |
| B2 | 676-682 `argoSignIn` | «Waiting for Argo sign-in» · «your browser» · 300 · `{chan:false}` | Đúng nhánh huỷ sẵn có: `postMessage('huy')` + `/argo/app {trang:'huy'}`, hoặc `/setup/argo/huy`. Vẫn còn cửa sổ `argoWait` 10 s đầu. |
| B3 | 684-689 `argoProdSignIn` | «Waiting for Argo PROD sign-in» · «your browser» · 330 · `{chan:false}` | `/setup/argo-prod/huy`. |
| B4 | 542 `[data-aws-install]` | «Installing AWS tools» · «Homebrew» · 900 · `{huyDuoc:false}` | Không có (Q1-c). `chan` để mặc định (Q1-b chỉ cho đăng nhập; xem Q-S9). |

- Bấm lại nút lúc đang chờ («Cancel sign-in» trên thẻ) vẫn huỷ như cũ. Khi đó `fn` của tác vụ thấy `!conDang()` và tự gỡ, không toast «Cancelled» hai lần (`baoHuy:false`, trang tự báo như hôm nay).
- `tick()` (:660) vẫn chạy cho thẻ. `choXong` chỉ giữ tác vụ sống, không vẽ thêm.

### 2.2 Test (receipt: chứa `AC-483b`)

Thêm vào cùng `man/setup/tests/tac_vu_trang.test.cjs`, tên test chứa `AC-483b`:
1. Bấm Sign in with SSO, `/setup/cho` giả trả `aws.dang:true` trong 10 s: `jigTasks()` rỗng, hoặc phần tử không có `chan:false` → đỏ. Tác vụ còn sau khi `dang` thành false 2 s → đỏ.
2. `jigTaskHuy(id)` lúc B1 chờ: không có POST `/cai-dat/aws/huy` → đỏ. POST `/cai-dat/aws/dang-nhap` mang `X-Jig-Task` → đỏ.
3. B2 (đường cầu) và B3: huỷ mà không có `/setup/argo/huy`, `/setup/argo-prod/huy` tương ứng → đỏ.
4. Install AWS tools: phần tử `jigTasks()` có `huyDuoc` khác `false` → đỏ.
5. `jigDangDo()` khác rỗng lúc chỉ có B1 chạy → đỏ (Q1-b).

Lệnh: `python3 tools/bien_lai.py AC-483b man/setup/tests/tac_vu_trang.test.cjs`. E2E: không.

### 2.3 Phụ thuộc, thứ tự, cỡ
- AC-470 (cờ `chan`, `huyDuoc`), AC-476. Không cần AC-474.
- **Sau AC-483a**, cùng tệp test và `setup.js`, để khỏi xung đột.
- PR #16 phải vào trước (`peek`, `/setup/cho`).
- Cỡ S: khoảng 35 dòng trang, khoảng 80 dòng test.

### 2.4 Khai đơn vị

```toml
[[unit]]
id = "AC-483b"
type = "AC"
fr = ["FR-265"]
round_born = 1
chu = "jig-svc-setup"
title = "Setup: chờ trình duyệt (AWS SSO, Argo, Argo PROD) khai JIG.task {chan:false}, Cancel gọi đường huỷ sẵn có; Install AWS tools khai {huyDuoc:false}"
scope = ["man/setup/trang/setup.js", "man/setup/tests/tac_vu_trang.test.cjs", "man/setup/tests/setup_dom.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-483b man/setup/tests/tac_vu_trang.test.cjs"
falsifier = "Sign in with SSO đang chờ (cho giả dang:true 10 s) mà jigTasks() rỗng hay thiếu chan:false; jigTaskHuy mà không có POST /cai-dat/aws/huy; Install AWS tools có huyDuoc khác false; jigDangDo() khác rỗng khi chỉ B1 chạy"
after = ["AC-483a", "AC-470", "AC-476"]
```

## 3. `pham-vi.md` (lead sửa: `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`)

Không có tên mới ở cấp module, cũng không có chỗ mở luồng mới. Phép quét AC-201 (`tests/pham_vi.py:179-216`) vẫn thấy `ThreadPoolExecutor` ở `check_all`, đã có dòng. Chỉ cần sửa chữ ba dòng sẵn có, để chữ không sai:
- dòng 27 (`midnight._versions_bg()`, `midnight.check_all()`): thêm «`check_all` chạy pool qua `runner.pmap` (mang tác vụ của request: Cancel giết lượt kiểm); `_versions_bg` chạy trong `runner.task("")`, không thuộc tác vụ nào».
- dòng 40 trên nhánh PR #17 (`prod_access._bat_dau()`, `prod_access._giam()`): thêm «`_giam` chạy trong `runner.task("")`: phép kiểm dùng chung không thuộc tác vụ của ai, Cancel không giết».
- dòng 65 (`cai_dat.aws_list()` cùng các mục khác): sau AC-483a, `aws_list` mở con qua `runner.child_run` (nhóm riêng, theo tác vụ). Nếu AC-474 mở rộng phép quét cho `child_run` (`xet/jig-svc-loi.md`:154) thì dòng này vẫn khớp tên. Chỉ sửa chữ mô tả: «List accounts: con `aws-ds` qua `runner.child_run`, Cancel giết».

## 4. Stack
Không đổi. Chỉ dùng mã đã có trong hợp đồng §5.1 (`contextvars` qua `runner`) và `JIG.task` của khung.

## 5. Câu hỏi
- **Q-S7 (vo, AC-470):** lưới an toàn V8 chỉ áp cho hộp mở **trong lúc** tác vụ chạy, không áp cho tác vụ bắt đầu từ trong một hộp đã mở sẵn (Find, Find AWS profiles, Count keys, Rescan, List accounts). Không đổi thì A4–A7 không bao giờ lên rail.
- **Q-S8 (lead):** D-105 «Sign in AWS không khai» chỉ nói Secrets (Q-S5), không nói «Sign in with SSO» của Setup (AC-483b khai). Sửa chữ D-105 cho khỏi ngược.
- **Q-S9 (lead, nhỏ):** Install AWS tools có `chan:false` không? Việc cài là của cả Mac, chạy tiếp qua lần đổi Project. Plan để mặc định (`chan:true`) vì Q1-b chỉ duyệt cho đăng nhập.
