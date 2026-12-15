# Plan jig-svc-vo: prod-theo-nguon (D-80, FR-243, FR-245). AC-411, AC-418

Đọc trên nhánh `feat/bo-phien-prod-2026-12-08` (00a0a44). Chỉ đọc mã, chưa chạy gì.
Nền: lead chốt «env Project bỏ PROD; mỗi màn có danh sách env riêng = env thấp + PROD nếu `co`; hàm chung ở du_an + `JIG.withProd` ở trang; cờ tới trang qua hàng C-PROD-1 `co`; không chạm `cau/routes.py`». Mặc định đã duyệt: Project cũ chỉ có PROD giữ, env thấp rỗng; Add host SSH luôn có PROD; tab PROD hiện muộn chấp nhận; nhớ PROD theo cửa sổ được, không nhớ lâu dài.
XÉT: `xet/prod-theo-nguon-jig-svc-vo.md`. Lưu ý: XÉT đề xuất «ENV_ORDER luôn có PROD». Lead chốt ngược lại: ENV_ORDER chỉ còn env thấp, màn kiểm bằng `envs_man(co)`. Plan này theo lead.

---

## 0. Hợp đồng chung cho các màn (chốt ở AC-411)

### 0.1 Cầu: `du_an.py`
```python
PROD = "PROD"

def envs_low() -> list[str]:
    """Env thấp của Project trong phạm vi (ENV_ORDER bỏ PROD). Có thể RỖNG (Project cũ chỉ có PROD)."""

def envs_man(co: bool) -> list[str]:
    """Danh sách env của một màn: envs_low() + ["PROD"] nếu co. Không bao giờ có hai PROD. Không gọi mạng, không đọc prod_access."""
```
- `co` do màn tự tính: `prod_access.cau_hinh(ws, nguon)` (AC-410) hoặc `to_chuc.cluster_url(nguon, "prod")`. Lý do: `du_an` là tầng thấp, không được import `prod_access`, vì `prod_access` đã import `du_an`.
- Trước bước lật (§0.4) `ENV_ORDER` còn có thể chứa PROD. `envs_low`/`envs_man` đã khử, nên màn dùng sớm được.
- Kiểm env ghi: `if env not in du_an.envs_man(co): từ chối`. Không dùng `config.ENV_ORDER` cho việc này nữa.
- `ENV_ORDER[0]` có thể không còn phần tử (Project chỉ có PROD). Chỗ đang dùng `[0]` phải có nhánh rỗng: `jenkins_cfm.py:645` (jig-svc-jenkins), `man/git/cau/mr.py:229` (jig-svc-git).
- Ngay từ AC-411, trước bước lật (theo yêu cầu của plan Jenkins):
  - `SM_ENV` = env thấp viết thường + `"prod"`. Không đổi nghĩa so với nay; Secrets cần điều này.
  - `ENV_JENKINS["prod"] = "PROD"` **luôn luôn**. Nay khi Project không khai PROD nó là env cao nhất (thường PREPROD). Thư mục SM `prod` phải ánh xạ build của env PROD, không trượt sang PREPROD.
  - `AUTO_APPROVE` = (env thấp − DEV, SIT) ∪ {"PROD"}. Ai dùng nó cho PROD:
    - `nguon/jenkins/client.py:178`: `duoc` của dòng build PROD;
    - `jenkins_cfm.py:528`: Waiting on me lọc build;
    - `waiting_read.py:38`: approval_envs.

    Giữ PROD trong tập này thì approve PROD hoạt động như Project có PROD hôm nay. Tự duyệt sau Trigger vẫn bị `MANUAL_APPROVE` chặn trước (`man/jenkins/cau/jenkins.py:236` return trước `:240`).
  - `_bases()` (`du_an.py:512-514`, dùng bởi `of_build`, `of_project`, `jenkins_cfm.cluster_of_url:229`) lặp `envs_man(True)`, không lặp `ENV_ORDER`. Đây chỉ là nhận dạng URL. Cụm PROD chưa có địa chỉ thì `to_chuc.cluster_url` rỗng, nên PROD tự rơi (giữ FR-172). Nhờ đó View/Replay/Rebuild PROD và `cluster_of_url` vẫn nhận build PROD sau bước lật.
- Chữ ký chốt (lead): `du_an.envs_man(co: bool) -> list[str]`. Khoá đăng ký C-PROD-1 là `prod_access.register(nguon, fn, ..., co=)` (Setup AC-410). Màn lấy `co` qua `prod_access.cau_hinh(ws, nguon)`, hoặc tự tính từ cấu hình như ví dụ dưới.

Ví dụ ở cầu:
```python
# Jenkins (AC-412)  man/jenkins/cau/jenkins.py, bang.py, nguon/jenkins/waiting_read.py
def envs():  return du_an.envs_man(client.prod_configured())          # = to_chuc.cluster_url("jenkins","prod") có
if env not in envs(): return {"loi": f"Environment {env} is not allowed here."}       # thay :132, bang.py:127
def approval_envs(): return [e for e in envs() if e in P.AUTO_APPROVE]               # thay waiting_read.py:38
# Argo (AC-413)  man/argo/cau/argo.py:25,128,383,466
def envs():  return du_an.envs_man(bool(to_chuc.cluster_url("argo", "prod")))
# API (AC-415)  man/api/cau/api.py:57,64
def envs():  return du_an.envs_man(True)
# Secrets (AC-416)  man/secret/cau/midnight.py:36-37 (project_envs)
return du_an.envs_man(_has_prod())       # SM_ENV vẫn giữ "prod"
# Waiting (AC-414)  man/cho/cau/board.py
co = jenkins_co or argo_co;  envs = du_an.envs_man(co)
# SSH (Add host, luôn PROD)  man/ssh/cau/__init__.py:68
envs = json.dumps(du_an.envs_man(True))  # thay [.. for e in config.ENV_ORDER]
```

### 0.2 Trang: `ui/jig.js`
```js
JIG.withProd(envs, co) -> string[]
//  Thuần. Trả [...envs bỏ 'PROD', 'PROD'] nếu coOf(co), ngược lại envs bỏ 'PROD'. Không đổi mảng vào.
//  co: boolean | hàng C-PROD-1 ({nguon, co, ...}) | mảng hàng (đúng khi MỘT hàng có co===true) | null/undefined (= false).

JIG.envTabs({ envs, prod, onChange, busy }) -> seg   // envs: env thấp (ctx.envs); prod: cùng dạng co ở trên; undefined = chưa biết
seg.setProd(co)    // thêm/bớt tab PROD khi hàng C-PROD-1 về muộn; cùng dạng co
seg.envs()         // danh sách đang vẽ (W.envDs đọc qua đây)

JIG.sstore.get(k, d) / JIG.sstore.set(k, v)   // như JIG.store nhưng sessionStorage, khoá 'jig-m-'+k; v null thì xoá
JIG.envMem(key) -> { get(ws), set(ws, e) }    // nhớ env của thanh riêng (Waiting)
//  get: sessionStorage 'jig-m-<key>-<ws>' trước; sau đó localStorage 'jig-m-<key>-<ws>', bỏ nếu là PROD
//  set: luôn ghi sessionStorage; ghi localStorage chỉ khi e !== 'PROD' (giữ env thấp gần nhất cho lần mở app sau)
```
Luật envTabs và mount (D-71, «giữ PROD trong cùng cửa sổ»):
- `mount()` (`ui/jig.js:606-608`):
  - `ctx.envs` = JIG_ENVS bỏ PROD. JIG_ENVS rỗng thì là `[]`: dùng `Array.isArray`, không rơi về `ENVS`.
  - Env nhớ đọc qua `legacy().envNho()` (chung.js:41, sessionStorage `jig-env-prod` theo workspace). Nếu là PROD thì **giữ `JIG.env='PROD'`**, không kéo về env thấp. Danh sách của màn quyết, không phải mount.
- `envTabs`:
  - Danh sách vẽ = `withProd(envs, prod)`.
  - `JIG.env` là PROD mà danh sách chưa có PROD (prod false/undefined): chọn env thấp **im lặng** (đặt `JIG.env`, phát `jig:env`, **không** gọi `legacy().envGhi`), và đặt cờ nội `muonProd=true`.
  - Env thấp rỗng thì `JIG.env=''`, không chọn tab nào. Màn phải vẽ trạng thái trống khi `JIG.env===''`.
- `seg.setProd(true)`: thêm tab PROD cuối. Nếu `muonProd` và người dùng chưa bấm tab nào từ lúc tạo thanh, thì chọn lại PROD (`pick('PROD', false)`, gọi `onChange`). Đây là khôi phục lựa chọn đã có trong cửa sổ, không phải tự chọn.
- `seg.setProd(false)`: bớt tab PROD. Đang ở PROD thì sang env thấp đầu **im lặng** (không ghi nhớ, `muonProd=true`) và gọi `onChange(low)`.
- Chỉ bấm của người dùng (`pick(e, true)`) và `nhanEnv`/`chonEnvTay` của shell mới ghi nhớ qua `envGhi`. Nhờ vậy: API PROD → Jenkins (chưa có tab hoặc không URL) → API vẫn PROD.
- Cửa sổ mới: sessionStorage trống, `prodNho()` = null. Shell `wsBoProd` (shell.html:224-232) đã bỏ PROD khỏi localStorage ⇒ không bao giờ mở ở PROD.

Ví dụ ở trang:
```js
// Jenkins / Argo: nguồn một hàng
const seg = JIG.envTabs({ envs: ctx.envs, prod: undefined, onChange });   // vẽ ngay, tab PROD muộn
const k = await JIG.get('/setup/prod');                                    // hay hàng prod mà màn đã đọc cho prodGate
seg.setProd(k.hang?.find((h) => h.nguon === 'jenkins'));                   // Argo: nguon === 'argo'
// màn đã có hàng sẵn trước khi vẽ: JIG.envTabs({ envs: ctx.envs, prod: hangJenkins })
// API: luôn có
JIG.envTabs({ envs: JIG.withProd(ctx.envs, true), onChange })   // hoặc { envs: ctx.envs, prod: true }
// Waiting: thanh riêng (cho.js:311-314), hai nguồn
const ds = JIG.withProd(ctx.envs, [hangJenkins, hangArgo]);
const mem = JIG.envMem('cho-env');  let e = mem.get(ws);  if (!ds.includes(e)) e = ds.find((x) => x !== 'PROD') || '';
// bấm tab: mem.set(ws, e)
// Secrets: danh sách env đến từ cầu (k.envs đã gồm PROD khi có profile/tệp) — không cần withProd; giữ luật «JIG.env chỉ dùng khi có trong ENVS».
// SSH: cầu đưa JIG_ENVS đã có PROD (envs_man(True)); hộp Add host dùng nguyên.
```

### 0.3 Không chạm
- `cau/routes.py:202` (lõi) vẫn sinh `JIG_ENVS = config.ENV_ORDER`. Sau bước lật nó tự hết PROD.
- `cau/prod_access.py` (Setup): AC-410 phải đổi `dung()` (`:56-66`). Hiện hàm này đọc «Project có PROD» từ `du_an.find(c)["envs"]`. Sau bước lật điều kiện đó luôn sai.

### 0.4 Đề nghị chia AC-411 làm hai bước (lead quyết)
Nếu làm một commit: `State` bỏ PROD thì cầu Jenkins/Argo/API từ chối mọi ghi PROD ngay. Các test màn đang `du_an.apply({... "envs": [.., "PROD"]})` cũng đỏ (tests/argo_sync.py:133, argo_xoa.py:218, argo_why.py:128, argo_log.py:149, argo_hoi.py:156, cum_prod.py:49), và đỏ tới khi AC-412..416 vào.
- **AC-411 (hợp đồng, gần như cộng thêm; hành vi chỉ đổi ở `ENV_JENKINS["prod"]`, `AUTO_APPROVE` có PROD, `_bases` nhận PROD):** `envs_low`, `envs_man`, `JIG.withProd`, `envTabs({prod})`/`setProd`, `sstore`, `envMem`, mount giữ PROD nhớ. Màn làm AC-412..416, 419 và SSH dựa trên đây, không lệ thuộc thứ tự.
- **AC-421 (lật, đề nghị mã mới trong dải):** `read()` bỏ khoá `prod` và PROD trong envs; `State` lọc PROD; `valid()` nhận envs rỗng. Đi **sau** 410, 412, 413, 414, 415, 416, 419 và SSH.

Nếu lead giữ một AC: gộp §AC-421 vào AC-411 và giao AC-411 cùng đợt với 412..416 (test màn đỏ giữa các commit).

---

## AC-411: hợp đồng env theo màn (FR-243). Cỡ M

### Tệp:dòng
- `du_an.py`:
  - đầu tệp `:27` thêm `PROD = "PROD"`;
  - sau proxy `:199-202`, thêm `envs_low()`, `envs_man(co)` (§0.1);
  - `:92` `env_jenkins["prod"] = "PROD"` (bỏ `p["envs"][-1]`);
  - `:93` `auto_approve = (set(p["envs"]) - NOT_APPROVABLE) | {"PROD"}`;
  - `:512-514` `_bases()` lặp `envs_man(True)`;
  - chú thích `:25-26` (D-17) sửa thành D-80.
- `ui/jig.js`:
  - `:124-127` thêm `export const sstore` (sessionStorage, cùng khuôn `store`);
  - đối tượng JIG `:184`: xuất `sstore`;
  - trong JIG (cạnh `envTabs` `:211`): `withProd(envs, co)`, `envMem(key)`, hàm nội `coOf(co)`;
  - `envTabs` `:211-235` viết lại theo §0.2:
    - danh sách sửa được;
    - `seg.setProd`, `seg.envs`;
    - cờ `muonProd`, `daBam`;
    - đường chọn im lặng `datEnvIm(e)`: `JIG.env=e`, phát `jig:env`, `shellCall('veProd')`, không gọi `envGhi`;
    - `W.envDs` đọc `seg.envs()`;
    - `W.nhanEnv('PROD')` khi chưa có tab thì đặt `muonProd=true`.
  - `mount` `:606-608`:
    - `Array.isArray(W.JIG_ENVS)` (rỗng vẫn nhận);
    - `ctx.envs` bỏ PROD;
    - env nhớ PROD thì giữ `JIG.env='PROD'`.
- `ui/README.md:33,57`: thêm `withProd`, `envTabs({prod})`/`setProd`, `sstore`, `envMem`; chép luật «chỉ bấm của người dùng mới ghi nhớ».

### Test receipt
- `tests/du_an_prod.py` (mới, Python). Ca tên `AC-411`:
  - `envs_man(False)` == env thấp;
  - `envs_man(True)` == env thấp + PROD;
  - Project được `apply` với envs có PROD vẫn ra **đúng một** PROD;
  - Project envs `["PROD"]`: `envs_low()==[]`, `envs_man(True)==["PROD"]`;
  - trong `du_an.scope("tool")` ra env của tool (không lẫn Project);
  - Project không khai PROD (ClassForMe, SIT..PREPROD): `ENV_JENKINS["prod"]=="PROD"` (không phải `"PREPROD"`), `"PROD" in AUTO_APPROVE`, `"PREPROD"` vẫn trong AUTO_APPROVE;
  - `to_chuc` có URL Jenkins PROD (env giả `JENKINS_PROD_URL` hay ghi đè to_chuc): URL build `url_job(base_prod,"PROD",repo)+"12/"` → `of_build == ("PROD", repo)`; không URL PROD → `None` (FR-172 giữ);
  - vá `socket.socket` ném lỗi: vẫn chạy (không mạng).
- `tests/khung_prod.test.cjs` thêm ca `AC-411` (DOM giả `tests/dom_gia.cjs`):
  1. `withProd(['SIT'], false)` = `['SIT']`; `withProd(['SIT','PROD'], true)` = `['SIT','PROD']`; mảng hàng `[{co:false},{co:true}]` → có PROD; `null` → không.
  2. mount với `JIG_ENVS=['SIT','PROD']` → `ctx.envs` không có PROD; `JIG_ENVS=[]` → `ctx.envs=[]` (không rơi về ENVS).
  3. sessionStorage trống, localStorage `jig-env`=PROD (đã bị shell bỏ hay chưa): sau mount và `envTabs({prod:true})`, `JIG.env !== 'PROD'`.
  4. **(falsifier API↔Jenkins)** prodNho=PROD: mount API (`prod:true`) → PROD. Mount Jenkins `prod:undefined` → SIT im lặng, sessionStorage `jig-env-prod` còn PROD. `setProd(hangJenkins co:true)` → PROD. Mount lại API → PROD. Biến thể Jenkins không URL (`setProd(false)`): quay lại API vẫn PROD.
  5. `setProd(false)` khi đang PROD → `JIG.env` = env thấp đầu, `onChange` gọi một lần, sessionStorage vẫn PROD.
  6. `setProd(true)` sau khi người dùng đã bấm SIT → không tự sang PROD.
  7. env thấp rỗng + `prod:true` không có nhớ → không tab nào `aria-selected=true`, `JIG.env===''`.
  8. `envMem('cho-env')`: `set(ws,'PROD')` → sessionStorage PROD, localStorage giữ env thấp cũ; `get` khi sessionStorage trống và localStorage PROD → `undefined`.
- Lệnh: `python3 tools/bien_lai.py AC-411 tests/du_an_prod.py tests/khung_prod.test.cjs`
- `tests/pham_vi.py:72-74` sửa kỳ vọng (`jk.prod` → `"PROD"`, `tu` thêm `"PROD"`), `tests/cai_dat.py:174` tương tự: vì ENV_JENKINS/AUTO_APPROVE đổi ở AC-411.
- Hẹp trong vòng sửa: `python3 tests/du_an_prod.py`, `node --test tests/khung_prod.test.cjs tests/khung_midnight.test.cjs`, `python3 tests/pham_vi.py`, `python3 tests/cai_dat.py`, `python3 man/jenkins/tests/waiting_cum.py` (of_build, approve).

### Falsifier
- (a) `withProd` ra hai PROD, hoặc `withProd(x, false)` còn PROD: sai.
- (b) `envs_man(True)` thiếu PROD hay có hai PROD; `envs_man` gọi mạng hay import `prod_access`: sai.
- (c) Chọn PROD ở API, sang Jenkins (có URL, tab về muộn) rồi quay lại API trong cùng cửa sổ mà mất PROD: sai. Biến thể Jenkins không URL: cũng sai.
- (d) Cửa sổ mới (sessionStorage trống) mà mount hoặc envTabs ra `JIG.env==='PROD'`: sai.
- (e) `setProd(false)` khi đang PROD mà `JIG.env` vẫn PROD, hoặc mất nhớ PROD của cửa sổ: sai.
- (f) `JIG_ENVS=[]` mà `ctx.envs` là `ENVS` mặc định: sai.
- (g) Project không khai PROD, có URL Jenkins PROD: `of_build(<URL build PROD của repo>)` là None, hoặc `cluster_of_url` ra `nonprod`: sai.
- (h) Project đó: `ENV_JENKINS["prod"]` khác `"PROD"` (vd `"PREPROD"`): sai.
- (i) Project đó: build PROD chờ một input không tham số mà `duoc` false hoặc không vào Waiting on me: sai. Trigger PROD mà Jig tự approve: sai (MANUAL_APPROVE).

### e2e (chỉ nêu)
Sau AC-412/415: `tests/e2e_khung_prod_wk.sh` thêm kịch bản chọn PROD ở API → Jenkins → API trên WebKit (Mac), Jenkins giả có URL PROD. Kiểm `#env-chung [aria-selected=true]` mỗi bước, và mở cửa sổ phụ thì không ở PROD.

### units.toml
```toml
[[unit]]
id = "AC-411"
type = "AC"
fr = ["FR-243"]
round_born = 1
chu = "jig-svc-vo"
title = "Hợp đồng env theo màn: du_an.envs_low/envs_man(co), JIG.withProd, envTabs({prod}) + seg.setProd, JIG.sstore/envMem; mount giữ PROD nhớ theo cửa sổ"
scope = ["du_an.py", "ui/jig.js", "ui/README.md", "tests/du_an_prod.py", "tests/khung_prod.test.cjs", "tests/pham_vi.py", "tests/cai_dat.py", "tests/e2e_khung_prod_wk.sh", "tests/LOI"]
receipt_cmd = "python3 tools/bien_lai.py AC-411 tests/du_an_prod.py tests/khung_prod.test.cjs tests/pham_vi.py"
falsifier = "withProd ra hai PROD hay withProd(x,false) còn PROD; envs_man gọi mạng; chọn PROD ở API, sang Jenkins (tab muộn hoặc không URL) rồi về API cùng cửa sổ mà mất PROD; cửa sổ mới đứng ở PROD; setProd(false) lúc ở PROD mà JIG.env vẫn PROD; JIG_ENVS=[] mà ctx.envs là ENVS; Project không khai PROD có URL Jenkins PROD mà of_build(build PROD) None, ENV_JENKINS prod khác PROD, hay build PROD chờ mà duoc false"
after = ["AC-410"]
needs = ["machine"]
```
`after` AC-410 chỉ để có `co` trong hàng C-PROD-1 cho ví dụ. Phần mã của AC-411 không cần 410; lead bỏ được nếu muốn mở sớm cho các màn.
`tests/LOI` thêm: `tests/du_an_prod.py  # AC-411, AC-421, AC-418: env Project bỏ PROD, envs_man`.

### Phụ thuộc, cỡ, stack
- Chờ: không chờ mã của ai (AC-410 chỉ cho ví dụ).
- Mở khoá: AC-412, 413, 414 (dùng `envMem`), 415, 416, 419, SSH.
- Cỡ M: jig.js khoảng 60 dòng, du_an khoảng 10 dòng, test là phần lớn.
- Stack: không có gì ngoài `docs/stack.md`. Lõi: không chạm.

---

## AC-421 (đề nghị): lật env Project bỏ PROD (FR-243, FR-245 phần đọc). Cỡ S

### Tệp:dòng
- `du_an.py:259-260` `read()`: bỏ khoá `prod`. Mỗi Project trong `ds` có `envs` lọc `"PROD"`.
- `du_an.py:278-281` `valid()`: bỏ `bool(p["envs"])`, chỉ giữ «là list, mọi phần tử trong KNOWN_ENVS». Không thế thì Project cũ chỉ có PROD (envs rỗng sau lọc) **biến mất** ở lần đọc sau khi `write()` đã ghi `[]`.
- `du_an.py:287` `all_items()`: ClassForMe dùng `CFM["envs"]` nguyên, không đọc `d["prod"]`.
- `du_an.py:90-93` `State`:
  - `env_order` = envs lọc PROD (chặn cả đường `apply()` mà test hay dùng). `env_jenkins`/`auto_approve`/`_bases` đã đổi ở AC-411.
- `du_an.py:350-351` (`set_repos`): chú thích bỏ «set_prod».
- `ui/jig.js` mount đã lọc từ AC-411. Không đổi gì thêm.
- `write()` không cần đổi: `read()` đã bỏ `prod`, nên lần ghi sau tệp tự sạch.

### Test receipt
- `tests/du_an_prod.py`, ca `AC-421`:
  - du-an.json `{"prod": true, "ds":[{.., "envs":["SIT","PROD"]}, {.., "ma":"cu", "envs":["PROD"]}]}` → `read()` không lỗi; `all_items()` không Project nào có PROD;
  - Project `cu` còn, `envs==[]`;
  - sau `set_unused`/`set_repos` (một lần ghi): tệp không còn khoá `prod`, không còn `"PROD"` trong envs, Project `cu` vẫn đọc được;
  - `ENV_ORDER` không có PROD;
  - chạy lại ca (g)(h) của AC-411 sau lật: `of_build` build PROD vẫn ra `("PROD", repo)`, `ENV_JENKINS["prod"]=="PROD"`.
- Lệnh: `python3 tools/bien_lai.py AC-421 tests/du_an_prod.py tests/pham_vi.py`
- Phải xanh lại (không phải receipt): `tests/cai_dat.py`, `tests/cum_prod.py`, `tests/argo_*.py` (sau AC-413 các test này đã chuyển sang `co`).

### Falsifier
- du-an.json có `"prod": true` hoặc envs có PROD mà `ctx.envs`/`JIG_ENVS`/`ENV_ORDER` có PROD: sai.
- Project cũ `envs:["PROD"]` biến mất khỏi danh sách, trước hay sau một lần ghi: sai.
- Sau một lần ghi mà tệp còn khoá `prod`: sai.
- Project không cờ, Jenkins có URL PROD: POST ghi PROD bị từ chối «not allowed»: sai (đo ở test màn AC-412; ở đây chỉ nêu).

### units.toml
```toml
[[unit]]
id = "AC-421"
type = "AC"
fr = ["FR-243", "FR-245"]
round_born = 1
chu = "jig-svc-vo"
title = "Env Project bỏ PROD: du_an.read bỏ khoá prod và PROD trong envs, State lọc PROD, ENV_JENKINS prod=PROD, Project cũ chỉ PROD giữ với env thấp rỗng"
scope = ["du_an.py", "tests/du_an_prod.py", "tests/pham_vi.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-421 tests/du_an_prod.py tests/pham_vi.py"
falsifier = "prod:true hay envs có PROD mà ENV_ORDER/JIG_ENVS có PROD; Project envs [PROD] mất khỏi danh sách trước hay sau một lần ghi; sau lần ghi tệp còn khoá prod"
after = ["AC-411", "AC-412", "AC-413", "AC-414", "AC-415", "AC-416", "AC-419", "<AC SSH>"]
```

---

## AC-418: gỡ cờ PROD của Project (FR-245). Cỡ S

### Tệp:dòng
- `du_an.py:317-336`: xoá `set_prod`.
- `cau/project.py:407-420`: xoá `prod_set`.
- `cau/project.py:432`: chú thích bỏ «set_prod», thành «PROD theo nguồn (D-80)».
- Giữ `:433-434`: Project chỉ có job PROD thì vẫn từ chối.
- Dòng activity `DU-AN prod` cũ vẫn đọc được: `cau/activity.py` không có mã riêng cho nó, không đổi gì.

### Thứ tự với lõi (đề nghị đổi)
`cau/core.py:77` gọi `project.prod_set` trong lambda. Gỡ hàm trước khi gỡ route thì `POST /du-an/prod` ra 500 (AttributeError) chứ không phải 404. Đề nghị **AC-420 (lõi) đi trước AC-418**, hoặc cùng đợt, kế tiếp nhau.

### Test của Setup
`man/setup/tests/tim_du_an.py:141-147` gọi `project.prod_set`. Tệp này của Setup. Đề nghị **jig-svc-setup xoá trong AC-417**: AC-417 đã thôi gửi `/du-an/prod`, nên test đó hết nghĩa. Như vậy AC-418 không chạm tệp của chủ khác. Nếu lead muốn để trong AC-418 thì thêm tệp vào scope và cần dòng pham-vi (xem cuối).

### Test receipt
- `tests/du_an_prod.py`, ca `AC-418`:
  - `not hasattr(du_an, "set_prod")`, `not hasattr(project, "prod_set")`;
  - `rg`-tương-đương: đọc `du_an.py`, `cau/project.py`, `cau/core.py` không còn `prod_set`/`set_prod`;
  - Project chỉ có job PROD: `added()` vẫn trả lỗi «only have a PROD job».
- Lệnh: `python3 tools/bien_lai.py AC-418 tests/du_an_prod.py`
- Hẹp: `python3 man/setup/tests/tim_du_an.py` phải xanh (sau AC-417).

### Falsifier
- `du_an.set_prod` hay `project.prod_set` còn tồn tại: sai.
- `POST /du-an/prod` ra 500: sai (thứ tự với AC-420). Ra 200: sai (AC-420).
- du-an.json cũ có `"prod": true` mà đọc lỗi: sai (đã đo ở AC-421, ca chạy lại trong receipt này).

### e2e (chỉ nêu)
Không cần e2e riêng. Ca e2e Setup của AC-417 (Save workspace không gửi `/du-an/prod`) là đủ.

### units.toml
```toml
[[unit]]
id = "AC-418"
type = "AC"
fr = ["FR-245"]
round_born = 1
chu = "jig-svc-vo"
title = "Gỡ du_an.set_prod và project.prod_set (cờ PROD của Project)"
scope = ["du_an.py", "cau/project.py", "tests/du_an_prod.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-418 tests/du_an_prod.py"
falsifier = "du_an.set_prod hay project.prod_set còn; cau/core.py còn tham chiếu prod_set (POST /du-an/prod ra 500); du-an.json cũ có prod:true mà đọc lỗi; Project chỉ có job PROD thêm được"
after = ["AC-415", "AC-417", "AC-420", "AC-421"]
```

---

## Việc chủ khác (để lead giao)
- **jig-svc-ssh (chưa có AC trong bảng):** `man/ssh/cau/__init__.py:68` đổi sang `du_an.envs_man(True)`. Không đổi thì sau AC-421 hộp Add host mất PROD, trái mặc định đã duyệt. Đề nghị mã **AC-422**, cỡ S, sau AC-411, trước AC-421.
- **jig-svc-jenkins (AC-412):**
  - `jenkins_cfm.py:645` `ENV_ORDER[0]` phải chịu được env thấp rỗng.
  - `waiting_read.approval_envs` (`:38`) theo `envs()` của màn, không theo `ENV_ORDER`. Sau bước lật ENV_ORDER không còn PROD, nên PROD sẽ rơi khỏi danh sách duyệt nếu vẫn lặp ENV_ORDER.
  - Ba điểm Jenkins nêu cho vo đã nằm trong AC-411:
    - `_bases`/`of_build` nhận PROD;
    - `AUTO_APPROVE` có PROD;
    - `ENV_JENKINS["prod"]="PROD"`.
- **jig-svc-git:** `man/git/cau/mr.py:229` `config.ENV_ORDER[0]` → IndexError với Project chỉ có PROD. Cần nhánh rỗng. Chưa có AC: đề nghị gộp vào AC-421 bằng một dòng của Git, hoặc một AC S cho Git.
- **jig-svc-secret (AC-416):** từ AC-411 `ENV_JENKINS["prod"]` là `"PROD"` (nay là env cao nhất khi Project không khai PROD). So build của prod (`sm.py:687,696`, `matrix.py:110`) với Project không có job PROD sẽ ra `main`. Đây là ý của plan Jenkins: thư mục SM `prod` luôn ánh xạ build PROD. Secrets cần biết.
- **jig-svc-setup:**
  - AC-410: `prod_access.dung()` (`cau/prod_access.py:56-66`) thôi đọc «Project có PROD»;
  - AC-417: xoá `man/setup/tests/tim_du_an.py:141-147`;
  - AC-419: `setup.js` hasProd.
- **jig-svc-cho (AC-414):** dùng `JIG.envMem('cho-env')` thay `envGet`/`envSet` tự viết. `JIG.sstore` có nếu cần thô.
- **jig-svc-loi (AC-420):** đi trước AC-418 (xem trên). Không cần đổi `cau/routes.py`.

## Dòng chu.toml / pham-vi lead cần thêm
- chu.toml: không cần. `tests/**` đã ở `ngoai`; mọi tệp mã của AC-411/418/421 thuộc jig-svc-vo.
- pham-vi:
  - `envs_low`/`envs_man` là hàm đọc `state()`, không phải biến cấp module mới, nên không cần dòng ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`.
  - Nếu lead để `man/setup/tests/tim_du_an.py` trong scope AC-418: cần một dòng cho phép jig-svc-vo sửa tệp test của Setup trong đơn vị này.
  - Nếu SSH/Git làm phần của mình trong AC-421 thay vì AC riêng: dòng tương tự cho `man/ssh/cau/__init__.py:68`, `man/git/cau/mr.py:229`.
