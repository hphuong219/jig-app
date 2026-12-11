# PLAN argo-tim-app — jig-svc-argo (AC-550, AC-551, AC-552, AC-556)

2026-12-11. Worktree jig-app-argo-tim, nhánh feat/argo-tim-app (4124e27, từ v2.2.0). Chỉ đọc mã; chưa sửa gì.
Dòng `tệp:dòng` theo 4124e27. AC-381 và N2 AC-511..515 về trước thì số dòng dịch (xem §6).

## 0. Tóm tắt
| AC | Cỡ | Phụ thuộc (làm sau) | e2e (chỉ viết; phiên khác chạy trên Mac) |
|---|---|---|---|
| AC-550 cầu `/argo/tim` | M | AC-381 vào v2.2.0; N2 AC-511, AC-512 | KB.tim550: đếm GET `/api/v1/applications` ở argo.jsonl khi gõ |
| AC-552 cổng đọc riêng, ghi giữ chặn | M | AC-550; N2 AC-511 (assert `argo-tv`), AC-514 (can-i) | không. Bằng chứng là test cầu, chạy thật với Argo giả đếm request |
| AC-551 khối «Other apps» trên trang | M | AC-552; N2 AC-513 (`load()`), AC-515 (debounce) | KB.tim551: khối hiện, Why? chỉ đọc, Logs, không nút ghi, đổi env |
| AC-556 nút «Add this repo to Project» | M | AC-551; AC-553 (vo, `JIG.addRepo`), AC-554 (vo), AC-555 (jenkins) | KB.tim556: nút, tooltip, mở hộp, Cancel thì không đọc lại bảng |

Thứ tự trong PRD: AC-550 → AC-552 → AC-551 → AC-556.
- Không chạm lõi: route GET `project_get`, không gõ env, không vào `confirm.TYPE_ALWAYS`/PLANS/PLAN_ENV.
- Không đổi stack: Python stdlib, JS thuần.
- Không thêm biến cấp module: đệm dùng `runner.memo`, ánh xạ `argo-ngoai` ghi vào `runner.memory` dưới `du_an.guard`, như `runner._settle`. Vì vậy `tests/pham_vi.py` (AC-201) không đòi dòng mới.

### Ba chỗ PRD §4 cần lead sửa chữ (mâu thuẫn với §3/§8)
1. **AC-551, falsifier** «Dòng Other apps có nút … **Why?** … thì sai»: trái FR-291 và Q1-1 b. Sửa thành «có nút Sync, Restart, Hard refresh, Delete, hay ô chọn lô thì sai».
2. **AC-552, nội dung** «vẫn bị từ chối ở … **why, log** …»: trái FR-292 và Q1-8. Sửa thành:
   - **đọc được** ở `/argo/vi-sao`, `/argo/log`, `/argo/log/song`, `/argo/log/tai`, `/argo/hoi`;
   - **từ chối** ở `/argo/sync/mo`, `POST /argo/sync`, `GET /argo/sync`, `/argo/lam-moi`, `/argo/xoa/mo`, `/argo/xoa`, `/argo/ban`, `/argo/links`.
3. **Cổng đọc** (`read_target_doc`, `why(doc=True)`, `argo_log.target(doc)`) chưa thuộc AC nào ở §4. Plan đặt phần này vào **AC-552**, vì cùng FR-292 và cùng bộ test. Cỡ AC-552 lên M.
   Phần `goi_y`/`vao_bang` ở lệnh con thuộc **AC-556**, như §4 ghi. AC-550 chỉ trả `anh`.

---

## 1. AC-550 — Cầu: `GET /argo/tim?env=&q=` (FR-290). Cỡ M

### Sửa ở đâu
- **`argo_token.py:218-235` (`app_table`)**: tách phần chọn dòng thành `rows_of(A, items, env, tag, repos) -> (names, duplicate, none)`. Đây đúng luật `match_apps` + `is_match` theo tag ở `:226-229`. `app_table` gọi lại hàm này, hành vi không đổi.
- **`argo_token.py` (hàm mới `app_find(tag, env, repos)`, đặt cạnh `app_table`)**:
  - `client(env)` (`:333` khuôn `sync_client`/`client`), một `A.req("GET", env, "/api/v1/applications")`, đọc đủ, không `?fields`.
  - Chỉ giữ app có tên mở đầu `<env>-`.
  - Mỗi app trả `ten`, `ns`, `du_an_argo`, `sync`, `health`, `ban` (`revision_of` `:111`), `chu` (≤ `TEXT_RAW`).
  - `anh`: ≤ 5 đường repo của ảnh. Bỏ `@digest`, bỏ `:tag` ở đoạn cuối, bỏ host registry (đoạn đầu có `.`, `:` hay là `localhost`).
  - `cua_du_an`: tên app nằm trong `rows_of(...)` của Project.
  - Trần 3 000 app trong một lần trả, cờ `con_cum`.
  - q **không** đi vào argv.
- **`argo_token.py:746` (dispatch)**: thêm `app-tim <tag> <env> <repo…>`, cạnh `app-bang`.
- **`man/argo/cau/argo.py` (hàm mới `tim(env, q, new)`, đặt sau `table()` `:348-376`)**:
  - Kiểm env như `table` (`:350-352`).
  - q: `strip().lower()`. Không khớp `[a-z0-9._-]{3,64}` → `{env, apps: [], ngan: true}`, **0 tiến trình con**.
  - `head` như `table`, gồm `env`, `cum`, `url`, `not_set`, `token` (`:356`). `not_set` → `chua-dat`, không gọi.
  - Đệm `runner.memo("argo-tim:" + cum, 20, fetch, new)`; `cum = to_chuc.cluster(E)`. Lỗi không đệm (`runner._settle`).
  - Lọc ở cầu bằng phép `in` trên chữ thường, không regex:
    - `ten` bỏ tiền tố `<env>-` → `khop: "ten"`;
    - hoặc **đoạn cuối** của một `anh` → `khop: "anh"`, kèm `anh_khop`.
  - Bỏ `cua_du_an`. Xếp: khớp đầu tên → khớp tên → khớp ảnh, rồi theo tên.
  - Cắt 50, `con: true` khi bị cắt. Mọi chuỗi qua `clean()` (`:52`).
  - Không `_remember`/`argo-tv` (N2 AC-511).
  - Ghi `argo-ngoai` thuộc AC-552. AC-550 để móc `_seen(rows, E)` rỗng.
- **`man/argo/cau/__init__.py:31` (ROUTES)**: `("GET", "/argo/tim"): lambda h, q: h._json(argo.tim(q1(q, "env"), q1(q, "q"), "moi" in q))`.
- **`man/argo/cau/__init__.py:41` (SCOPE)**: thêm `"/argo/tim"` vào bộ `project_get`. Không PLANS, không PLAN_ENV.
- **`man/argo/tests/TESTS`**: thêm `man/argo/tests/argo_tim.py`.

### Test biên lai
Tệp mới `man/argo/tests/argo_tim.py`, theo khuôn `argo_cau_midnight.py`:
- Hai Argo giả (nonprod, prod) đếm `GOI`, chạy thật `argo_token.py` và skill `bo-skill/argo`.
- Tệp riêng, để không va với AC-381 và N2 (cả hai đều sửa `argo_cau_midnight.py`).

Mọi `check("AC-550", …)`:
1. q = tên app ngoài Project (`sit-kho-stock-svc`, q `stock`) → ra đúng dòng, có `sync`, `health`, `ban`, `anh`.
2. q = đoạn cuối ảnh mà tên không chứa (app `sit-kho-ledger-x`, ảnh `…/cfm/kho/stockcore:v1`, q `stockcore`) → ra, `khop == "anh"`.
3. Các q không được ra dòng:
   - q là tag ảnh (`v1.2`);
   - q là host registry (`registry.example`);
   - q là nhóm đường ảnh (`cfm`);
   - q `sit` trên SIT.
4. App tiền tố `uat-` không ra trên SIT.
5. q `ab`, q `a%b`, q `x;y`, q 65 ký tự → `apps == []`, số `GET /api/v1/applications` không đổi.
6. 60 app khớp → 50 dòng, `con: true`.
7. Mọi q khác nhau (`sto`, `stoc`, `stock`, `kho`) trong 20 s, cùng cụm và Project → đúng **1** GET. Qua 21 s (đồng hồ giả `time.time`) → GET thứ hai.
8. App đã có trong bảng của Project (`sit-pay-order-svc`) không ra.
   - Hai app cùng đuôi repo, một mang tag Project: app không tag (bị bảng loại) **ra** ở tìm.
9. App > 5 ảnh → `len(anh) == 5`. Không trả host, tag, digest.
10. Env cụm PROD, `ARGO_PROD_URL` rỗng → `chua-dat`, 0 request tới cụm nào.
11. Token PROD (theo AC-381: token bền) → đọc cụm PROD. Cổng nonprod không thấy token PROD.
12. 401 → `loi: dang-nhap`, không đệm: gọi lại → GET thứ hai.
13. Không có dòng Activity mới (Q1-5).
14. `/argo/tim` nằm trong SCOPE `project_get`, ngoài `confirm.TYPE_ALWAYS`/PLANS/PLAN_ENV.

Chuỗi biên lai: `python3 tools/bien_lai.py AC-550 man/argo/tests/argo_tim.py`.

### e2e
Viết, không chạy. Chạy: `SAS_JIG_THU_MUC=jig-check/argo-550 CONG=8692 python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh`.
- **`tests/e2e_argo_midnight_gia.py`**:
  - Thêm app lạ `sit-kho-stock-svc`. Ảnh `registry.example.io/cfm/kho/stock-svc:v2.1@sha256:…` và sidecar `docker.io/istio/proxyv2:1.20`. Spec project `kho`.
  - Thêm `uat-kho-stock-svc`.
  - GET `/api/v1/applications` đã ghi argo.jsonl.
- **`tests/e2e_argo_midnight_wk.js`**: `KB.tim550`. Gõ `s`, `st`, `sto`, `stoc`, `stock` vào `[data-q]` trên SIT. Đọc argo.jsonl: số GET `/api/v1/applications` tăng thêm đúng **1** (bảng không đọc lại).
- **`tests/e2e_argo_midnight_wk.sh`**: gọi khối, đặt cuối (sau `lo326`).

### Khối units.toml
```toml
[[unit]]
id = "AC-550"
type = "AC"
fr = ["FR-290"]
round_born = 1
chu = "jig-svc-argo"
title = "Cầu GET /argo/tim?env=&q=: lệnh con app-tim (một GET applications đọc đủ, app <env>- của cụm, ảnh rút gọn), đệm argo-tim:<cụm> 20 s, lọc q ở cầu theo tên bỏ tiền tố env và đoạn cuối ảnh, q 3..64 [a-z0-9._-], trần 50 + con, bỏ app có trong bảng Project; chỉ đọc, không Activity"
scope = ["argo_token.py", "man/argo/cau/argo.py", "man/argo/cau/__init__.py", "man/argo/tests/argo_tim.py", "man/argo/tests/TESTS", "tests/e2e_argo_midnight_gia.py", "tests/e2e_argo_midnight_wk.js", "tests/e2e_argo_midnight_wk.sh"]
receipt_cmd = "python3 tools/bien_lai.py AC-550 man/argo/tests/argo_tim.py"
falsifier = "Gõ tên app thuộc repo ngoài Project mà không ra dòng; q là đoạn cuối ảnh mà không ra; q là tag, host registry, nhóm ảnh hay «sit» trên SIT mà ra dòng; app tiền tố env khác ra dòng; q dưới 3 ký tự hay có %/; hay hơn 64 ký tự mà gọi Argo; trả quá 50; hai q khác nhau trong 20 s cùng cụm cùng Project mà GET /api/v1/applications lần hai; app đã trong bảng Project ra lại; Activity có dòng mới"
after = []  # chéo PRD, lead thêm khi các mã này có trong units.toml của v2.2.0: AC-381, AC-511, AC-512
needs = ["machine"]
```

---

## 2. AC-552 — Cổng đọc cho app tìm thấy; ghi giữ chặn FR-165 (FR-292). Cỡ M

### Sửa ở đâu
- **`argo.py`, trong `tim()`** (AC-550 để móc): `_seen(rows, E)` ghi `runner.memory[counter_lock("argo-ngoai")]` dưới `du_an.guard`.
  - Giá trị là `(hạn, {app: (E, lúc)})`. Chỉ các dòng **vừa trả cho trang** (≤ 50).
  - Mỗi mục sống 10 phút (`OUT_TTL = 600`). Trần 200, bỏ mục cũ nhất.
  - `owner.on_change` → `runner.drop_memory` bỏ khoá này khi Project đổi hay sửa repo (`cau/runner.py:251`). AC-556 dựa vào điều này.
- **`argo.py:259` (thêm `read_target_doc(app)` ngay sau `read_target`)**:
  - Gọi `read_target(app)` trước: app của bảng đi y như cũ.
  - Nếu `khong-app` thì tra `argo-ngoai`. Phải đủ cả bốn điều: còn hạn; env thuộc `config.ENV_ORDER` của Project; tên mở đầu `<env>-`; cụm không Not set. Đủ thì trả `(env, None, True)`.
  - Hết hạn → `{"loi": "khong-app", "cau": "Search again to read this app."}`, không gọi Argo.
  - `find_app`, `read_target` **không đổi**.
- **`argo.py:313` (`why(app, new, doc=False)`)**:
  - `doc=False` (mặc định): y như cũ. Đường ghi `argo_xoa.open_plan` `argo_xoa.py:58` và `argo_xoa.cause` `:339` gọi kiểu này.
  - `doc=True`: dùng `read_target_doc`. App ngoài có thêm:
    - khoá đệm `argo-why-ngoai:<app>`;
    - lệnh con `why <env> <app> doc`;
    - `quyen_xoa: None`, `quyen_xoa_cau: ""`, `day_luc: None` (không `last_push`), `ngoai: true`.
- **`argo_token.py:432` (`why_view(env, app, doc=False)`)**: `doc` thì bỏ `can_delete` (`:468`), `quyen_xoa = None`. Bớt 1 request, không đụng đệm can-i của N2 AC-514.
- **`argo_token.py:740` (dispatch `why`)**: nhận tham số thứ tư `doc`.
- **`man/argo/cau/argo_log.py:51` (`target(app, pod, c, doc=False)`)**: `argo.why(app, doc=doc)`.
  - `view` `:124-127`, `follow` `:275-281`, `download` `:174-177` nhận `doc` và chuyển xuống.
  - `download` `:226`: Activity `argo-log-download` giữ như hôm nay. `repo` rỗng với app ngoài, vì `find_app` trả None. Đây là Activity của Download, không phải của lần tìm (Q1-5 giữ).
- **`man/argo/cau/argo_hoi.py:151-159` (`ask`)**: `read_target_doc` + `argo.why(app, doc=True)` + `argo_log.target(…, doc=True)`.
- **`man/argo/cau/__init__.py:24-25, 31, 32, 36`**: các route đọc truyền `doc=True`: `/argo/vi-sao`, `/argo/log`, `/argo/log/song`, `/argo/log/tai`, `/argo/hoi`. Route ghi không đổi.

### Test biên lai
`man/argo/tests/argo_tim.py`, mọi `check("AC-552", …)`. Trước mỗi ca: `tim(SIT, "stock")` để X = `sit-kho-stock-svc` vào `argo-ngoai`.
1. Đọc được X:
   - `why(X, doc=True)` có `ngoai`, `quyen_xoa is None`, `day_luc is None`, có `pods`;
   - `argo_log.view(X, pod, c, doc=True)` ra dòng log;
   - `/argo/log/song` (khuôn AC-291) ra NDJSON;
   - `download(X, …, doc=True)` ra tệp trong HOME tạm (Q1-8);
   - `argo_hoi.ask` được (dùng clipboard và tmux giả như `tests/argo_hoi.py`).
2. Lệnh con `why … doc` không gửi `POST …/can-i` (đếm GOI).
3. Từ chối X, mỗi lời gọi → `loi in ("khong-app",)` và **0** POST/PUT/PATCH/DELETE tới Argo giả:
   - `sync_plan(X)`, `sync_state(X)`, `hard_refresh(X)`;
   - `argo_xoa.open_plan(X, v)` với `v ∈ {secret, pod, rs}`;
   - `revision(X, sha)`, `links(X)`;
   - `why(X)` với doc mặc định.
4. Qua route thật: `routes.ROUTES[("POST","/argo/sync/mo")]`, `/argo/lam-moi`, `/argo/xoa/mo` qua handler giả (khuôn AC-323 `server._foreign_plan`) → không `ok`, không kế hoạch.
5. Đồng hồ giả +601 s → `why(X, doc=True)` ra `khong-app` kèm «Search again to read this app.», 0 GET thêm.
6. `with du_an.scope("pb")` (Project khác, khuôn AC-323) → `why(X, doc=True)` ra `khong-app`.
7. Sau `tim()`, khoá `argo-tv` (N2 AC-511) không có X. Nếu AC-511 chưa về thì kiểm không có khoá `argo-tv` nào mới.
8. Quét mã:
   - `argo_xoa.py`, `sync_plan`, `hard_refresh`, `revision`, `links` không chứa `read_target_doc` hay `doc=True`;
   - `find_app` không đọc `argo-ngoai`.
9. Trần 200: 5 lần `tim` khác nhau, mỗi lần 50 dòng → `argo-ngoai` có ≤ 200 mục, mục cũ nhất bị bỏ.

Chuỗi biên lai: `python3 tools/bien_lai.py AC-552 man/argo/tests/argo_tim.py`.
Test cũ phải còn xanh: `tests/argo_why.py`, `tests/argo_log.py`, `tests/argo_hoi.py`, `tests/argo_xoa.py`, vì chữ ký có tham số mặc định.

### e2e
Không có e2e riêng. AC-551 KB.tim551 đi qua Why?/Logs thật của X.

### Khối units.toml
```toml
[[unit]]
id = "AC-552"
type = "AC"
fr = ["FR-292"]
round_born = 1
chu = "jig-svc-argo"
title = "Cổng đọc riêng cho app tìm thấy: argo-ngoai (chỉ tim() nạp dòng vừa trả, 10 phút, trần 200, theo Project), read_target_doc, why(doc=True) không can-i/không day_luc; vi-sao, log, log/song, log/tai, hoi đọc được; sync/mo, sync, lam-moi, xoa/mo, xoa, ban, links giữ từ chối (FR-165)"
scope = ["man/argo/cau/argo.py", "man/argo/cau/argo_log.py", "man/argo/cau/argo_hoi.py", "man/argo/cau/__init__.py", "argo_token.py", "man/argo/tests/argo_tim.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-552 man/argo/tests/argo_tim.py"
falsifier = "App chỉ thấy qua /argo/tim mà POST /argo/sync/mo, /argo/lam-moi, /argo/xoa/mo (secret, pod, rs) trả ok hay kế hoạch, hay có POST/PUT/PATCH/DELETE tới Argo; /argo/vi-sao của app đó trong 10 phút trả khong-app; quyen_xoa khác null hay day_luc có; quá 10 phút vẫn đọc được; Project khác đọc được; argo-tv có app đó; why lệnh con doc gửi can-i"
after = ["AC-550"]  # chéo PRD: AC-511, AC-514
```

---

## 3. AC-551 — Trang: khối «Other apps» (FR-291). Cỡ M

### Sửa ở đâu (`man/argo/trang/argo.js`)
- **`:22-30` (hằng đầu tệp)**: `OTH`. Mỗi câu một khoá:
  - `title` «Other apps»;
  - `doc` «Searching Argo for other apps…»;
  - `none(E,q)` «No other app on E matches “q”.»;
  - `con` «Only the first 50 apps are shown. Type more to narrow.»;
  - `note` «Read only. Sync and Restart stay on apps of this project.».
  - Lỗi dùng `why_()`/`LOI` (`:23-24`), sẵn có.
- **`:131` (sau `const D`)**: `const T = { turn: 0, k: null, ma: '', E: '', q: '' }`.
- **`:150` (sau `[data-card]`)**: `<div class="card ag-oth" data-oth hidden></div>`.
  - Mỗi dòng: `<div class="ag-oth-row" data-oth-app="…">`. **Không** `.ag-item`, `.ag-row`, `data-app`, `.check`.
  - Phím `:1246-1260` và `list.querySelectorAll('.ag-item')` không bắt nhầm, vì khối nằm ngoài `[data-list]`.
- **Hàm mới `findOther(fresh)`, đặt cạnh `load()` `:401`**:
  - Thoát sớm khi: `st.q.length < 3`, khi `st.mode === 'cmp'`, khi Project không có env đang chọn. Ẩn khối, `++T.turn`, **không gọi**.
  - Còn lại: `const my = ++T.turn, E = JIG.env, ma = W.JIG_DU_AN || (many()?.[0]?.ma) || ''`.
  - Gọi **một** `get(ma, /argo/tim?env=E&q=…)`, kể cả Workspace nhiều Project.
  - Về muộn (`my !== T.turn`, `JIG.env !== E`, `!el.isConnected`) → bỏ.
  - `T.k = k`, `T.ma = ma`, rồi `drawOther()`.
- **`drawOther()`**:
  - Loại thêm tên đã có trong `D.rows` (mọi Project).
  - Dòng gồm: tên, badge Sync, badge Health, `short(ban)` (`:53`), `anh_khop` khi `khop==='anh'`, `Why?` (`data-o=why`), `Open in Argo` (`<a>` `appUrl(k.url, ten)` `:56`), chỗ nút Add (AC-556).
  - `con` → câu `OTH.con`. Rỗng → `OTH.none`. Lỗi `dang-nhap` → câu `LOI` kèm nút Sign in sẵn có (`signIn`).
- **`:1243` (input)**: sau `refilter()` gọi `findOther` qua debounce 300 ms. Dùng helper debounce của N2 AC-515 nếu đã có; không có thì viết cục bộ, kèm lượt `T.turn`.
- **`:172` (`envTabs.onChange`)**: `T.k = null`, ẩn khối, rồi `findOther()`. Không đặt trong `load()`.
- **`:505` (đổi mode)**: `cmp` → ẩn khối và `++T.turn`. Về `latest` có q ≥ 3 → `findOther()`.
- **`:1241` (Refresh)**: ngoài `load(true)`, gọi `findOther(true)` khi q ≥ 3 và `!LO.dang`.
- **`load()` `:403-440`**: **không** gọi `/argo/tim`. Cuối hàm chỉ `drawOther()`, vẽ lại từ `T.k` để loại theo `D.rows` mới, 0 request.
- **`why(a)` `:938-1005`**: `a.ngoai` (dòng Other apps dựng `{ten, ns, ngoai: true, p: {ma: T.ma}, url, pods: []}`):
  - không vẽ nút `Sync…` `:983`, `Delete pod…` `:967`, khối `<h4>Actions</h4>` `:985-987`;
  - sub «read only, outside this project»;
  - nút `Logs` luôn có khi `k.pods.length`. Bấm thì `logs({...a, ns: k.pods[0].ns, pods: k.pods.map(p => ({ten: p.ten, ready: p.health === 'Healthy', khoi_dong: p.khoi_dong, containers: p.containers}))})`;
  - `Ask Claude`, `Open in Argo` giữ.
- **`logs(a)` `:1013-1170`**: không đổi đường gọi. Header `X-Jig-Project` lấy từ `a.p.ma` = `T.ma`. Download giữ (Q1-8).
- **`man/argo/trang/argo.css` (cuối tệp, phần Jig thêm)**: `.ag-oth`, `.ag-oth-row`. Dùng `.card`, `.badge`, `.btn ghost sm` sẵn có.
- **`man/argo/tests/TESTS`**: thêm `man/argo/tests/argo_tim.test.cjs`.

### Test biên lai
Tệp mới `man/argo/tests/argo_tim.test.cjs`, DOM giả. Chép harness của `argo_lo.test.cjs`: cầu giả `traLoi[p](body, o)`, đếm `goi` kèm header, đồng hồ giả. Chạy `--test-force-exit`. Mọi test tên chứa `AC-551`:
1. Gõ `st` → 0 lời gọi `/argo/tim`. Gõ `sto`, chờ 300 ms → đúng 1.
2. Gõ nhanh `sto` → `stock` → chỉ lời gọi cuối được vẽ. Lời `sto` về muộn sau `stock` không đè.
3. Workspace 3 Project (`gopDs` giả) → `/argo/tim` 1 lần mỗi chữ, header = Project cửa sổ. Khối không có tên nằm trong `D.rows` của bất kỳ Project nào.
4. `load()`, Refresh khi q < 3, đổi bước job (JOBS) → 0 `/argo/tim` thêm.
5. Đổi env SIT → UAT: khối SIT biến ngay. Kết quả SIT về muộn không vẽ. Gọi lại với `env=UAT`.
6. `st.mode = 'cmp'` → khối ẩn, 0 lời gọi.
7. Dòng Other apps:
   - không có `[data-a=sync]`, `restart`, `hard`, `more`, `.check`, `data-app`, `.ag-item`;
   - có `Why?`, có `a[href$="/applications/sit-kho-stock-svc"]`.
8. Why? của X:
   - không có `Sync…`, `Delete pod…`, `Delete Secret…`, `Restart pods one by one`, `<h4>Actions`;
   - có `Logs`;
   - `/argo/vi-sao` mang header = `T.ma`.
9. Phím ↓/Enter/x khi khối có dòng → `st.sel` chỉ chạy trên bảng, `why()` mở app của bảng, `st.pick` không có X.
10. Ba câu khác nhau: đang tải, rỗng, lỗi (`dang-nhap` → câu `LOI` + nút Sign in).

Chuỗi biên lai: `python3 tools/bien_lai.py AC-551 man/argo/tests/argo_tim.test.cjs`.

### e2e (`tests/e2e_argo_midnight_wk.js` KB.tim551)
1. SIT, gõ `stock` → `[data-oth] .ag-oth-row` có `sit-kho-stock-svc`. Không có `[data-a]` ghi trong khối.
2. Bấm Why? → ngăn kéo không có `Actions`. Bấm Logs → có dòng log.
3. Đổi UAT → khối hiện `uat-kho-stock-svc`, không còn `sit-…`.
4. Compare → khối ẩn.
5. argo.jsonl: 0 POST/DELETE tới `kho-stock`.

### Đo 1:1 (M-A13)
Trạng thái `rong` (`man/argo/tests/trang_thai.cjs:193`) gõ `khong-co-app-nao`, nên khối hiện câu rỗng hay lỗi. Không thêm trạng thái mới.
Thử: `MAN=argo TRANG_THAI=rong CONG=8663 bash tests/proto/do_1_1_mac.sh`, chạy trên Mac.

### Khối units.toml
```toml
[[unit]]
id = "AC-551"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-argo"
title = "Trang Argo: khối «Other apps» dưới bảng khi ô tìm ≥ 3 ký tự (debounce 300 ms, một /argo/tim mỗi chữ dù nhiều Project, bỏ kết quả về muộn, ẩn ở Compare, đổi env bỏ khối cũ); dòng chỉ có Sync/Health/revision/ảnh khớp, Why? chỉ đọc, Logs, Open in Argo; load() không gọi /argo/tim"
scope = ["man/argo/trang/argo.js", "man/argo/trang/argo.css", "man/argo/tests/argo_tim.test.cjs", "man/argo/tests/TESTS", "tests/e2e_argo_midnight_wk.js", "tests/e2e_argo_midnight_wk.sh", "tests/e2e_argo_midnight_gia.py", "tests/proto/mien_tru.json"]
receipt_cmd = "python3 tools/bien_lai.py AC-551 man/argo/tests/argo_tim.test.cjs"
falsifier = "Dòng Other apps có Sync, Restart, Hard refresh, Delete, ô chọn lô hay data-app; Why? của app tìm thấy có Sync…, Delete pod…, Delete Secret… hay Actions; gõ 2 ký tự mà gọi /argo/tim; kết quả chữ cũ đè chữ mới; Workspace nhiều Project gọi /argo/tim hơn một lần mỗi chữ; load()/Refresh khi q<3 gọi /argo/tim; đổi env còn khối env cũ; Compare mà hiện khối; ↑↓/Enter/x trúng dòng Other apps; Why?/log gửi header Project khác Project đã tìm"
after = ["AC-552"]  # chéo PRD: AC-513, AC-515
needs = ["machine"]
```

---

## 4. AC-556 — Nút «Add this repo to Project» (FR-291, Q1-4, Q1-7). Cỡ M

### Sửa ở đâu
- **`argo_token.py` `app_find` (AC-550)**, thêm hai trường:
  - `goi_y`: đoạn cuối (đã bỏ tag, digest) của ảnh **đầu tiên** mà tên app bỏ `<env>-` **kết thúc bằng** nó. Không ảnh nào khớp thì rỗng. Không lấy ảnh đầu bừa (FR-35, `:97-99`), không đoán từ tên app.
  - `vao_bang`: `goi_y in names` với `names = rows_of(A, items, env, tag, [goi_y])`, tính trên danh sách đầy đủ.
- **`argo.py` `tim()`**: chuyển `goi_y` qua `clean(…, 100)` và phải khớp `du_an.REPO_NAME`, không khớp thì rỗng. Chuyển `vao_bang` dạng bool.
- **`argo.js` `drawOther()` (AC-551)**:
  - `goi_y` rỗng hay `typeof JIG.addRepo !== 'function'` → không có nút.
  - `vao_bang` false → nút tắt, `data-tip` «Jig would still not list this app: its name does not end with <goi_y>, or another app has the project tag.».
  - `LO.dang` → tắt, tip `LO_BUSY`.
  - Nhãn `Add this repo to Project…`, `data-o=add`.
- **`argo.js` (hàm mới `addRepo(x)`)**:
  1. `const r = await JIG.addRepo({...})`, tham số ở §4.1.
  2. `r.ok` → `await load(true)` **một lần**, rồi `findOther(true)`.
  3. App vẫn không có trong `D.rows` → `JIG.toast("<repo> is in <Project> now, but Jig still does not list <app>: its name does not end with <repo>, or another app has the project tag.", 'warn')`.
  4. `r.huy`, `r.loi` → không làm gì. Hộp đã tự hiện lỗi.
  - Argo **không** POST `/du-an/*`.

### 4.1 Hợp đồng với vo (AC-553 `JIG.addRepo`)
Gọi:
```js
JIG.addRepo({
  ten: x.goi_y,            // tên repo chọn sẵn; người dùng sửa được trong hộp
  ung_vien: [...],         // ≤ 5 đoạn cuối ảnh của app, khử trùng, goi_y đứng đầu, sidecar để cuối; chỉ để chọn nhanh
  du_an: T.ma,             // Project đã gọi /argo/tim; hộp chọn sẵn Project này, chỉ cho Project của workspace cửa sổ
  nguon: 'argo', app: x.ten, env: JIG.env,   // chỉ để hiện «from Argo app <app> on <env>»; vo không dùng để ghi
})
```
Nhận về Promise, **không bao giờ reject**:
- `{ ok: true, repo, du_an }`: `repo` là tên đã thêm thật, có thể khác `goi_y` nếu người dùng sửa. `du_an` là Project đích.
- `{ huy: true }`: đóng hộp hay Cancel. Hộp tự gửi `/du-an/tim/huy` nếu đang Find.
- `{ loi, cau }`: hộp đã hiện câu. Argo không toast lại.

Argo cần vo bảo đảm:
- (a) Resolve `ok` **sau** khi `/du-an/cap-nhat` trả ok. Lúc đó cầu đã `owner.forget`/`drop_memory`, nên `argo-bang:*`, `argo-tim:*`, `argo-ngoai` của Project đã bỏ.
- (b) **Không** nạp lại khung đang gọi (`jigNapLai` trừ khung gọi). Argo tự `load(true)`.
- (c) Hộp đặt trên `JIG.modal`, nên `document.querySelector('.backdrop')` chặn phím bảng Argo trong lúc mở (`:1251`).
- (d) Toast «<repo> added to <Project>» do hộp hiện. Activity `DU-AN cap-nhat` do cầu của vo ghi. Argo không ghi Activity (Q1-5).

### Test biên lai
`man/argo/tests/argo_tim.py`, mọi `check("AC-556", …)`:
1. `sit-pay-order-svc` ảnh `reg.x/cfm/order-svc:v1` → `goi_y == "order-svc"`.
2. Ảnh sidecar `istio/proxyv2` không thành `goi_y`.
3. App không ảnh nào khớp đuôi tên → `goi_y == ""`.
4. Hai app cùng đuôi, app khác mang tag Project → `vao_bang` false.
5. Không trường hợp nào trên → `vao_bang` true.

`man/argo/tests/argo_tim.test.cjs`, mọi test tên chứa `AC-556`. Dùng `JIG.addRepo` giả có ghi tham số:
1. `goi_y` rỗng → không có nút. `vao_bang` false → nút `disabled` kèm `data-tip`.
2. Bấm → `JIG.addRepo` nhận `{ten: 'stock-svc', du_an: T.ma, …}`. Workspace 2 Project, tìm ở Project B → `du_an === 'B'`.
3. `ok` → `/argo/bang` đúng 1 lần mỗi Project, `/argo/tim` thêm 1. App lên `D.rows` thì không còn ở khối.
4. `huy` → 0 `/argo/bang`.
5. Không có `post()` nào tới `/du-an/`.
6. Cầu giả vẫn không có app trong bảng sau `ok` → toast cảnh báo có tên app và repo.
7. Trước khi `load(true)` xong, dòng X không có nút Sync/Restart.

Chuỗi biên lai: `python3 tools/bien_lai.py AC-556 man/argo/tests/argo_tim.py man/argo/tests/argo_tim.test.cjs`.

### e2e (KB.tim556)
1. Gõ `stock` → nút `Add this repo to Project…` có trên `sit-kho-stock-svc`.
2. Bấm → hộp `JIG.addRepo` (của vo) mở, ô tên là `stock-svc`.
3. Cancel → argo.jsonl không thêm GET `/api/v1/applications`.

Luồng Add đủ (Find và lưu) dựa vào Find giả của vo (`tests/e2e_ws_kho.py`, MỒ CÔI) nên **không** đưa vào e2e Argo. Nếu lead muốn e2e đủ luồng thì giao vo/lead thêm scope.

### Khối units.toml
```toml
[[unit]]
id = "AC-556"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-argo"
title = "Nút «Add this repo to Project…» trên dòng Other apps: goi_y = đoạn cuối ảnh mà tên app kết thúc bằng nó (không sidecar, không đoán), vao_bang theo luật bảng; gọi JIG.addRepo (vo), ok thì load(true) một lần rồi tìm lại; app vẫn không vào bảng thì nói lý do; Argo không POST /du-an/*"
scope = ["argo_token.py", "man/argo/cau/argo.py", "man/argo/trang/argo.js", "man/argo/trang/argo.css", "man/argo/tests/argo_tim.py", "man/argo/tests/argo_tim.test.cjs", "tests/e2e_argo_midnight_wk.js", "tests/e2e_argo_midnight_wk.sh", "tests/proto/mien_tru.json"]
receipt_cmd = "python3 tools/bien_lai.py AC-556 man/argo/tests/argo_tim.py man/argo/tests/argo_tim.test.cjs"
falsifier = "goi_y khác order-svc với app sit-pay-order-svc ảnh reg.x/cfm/order-svc:v1; sidecar istio/proxyv2 thành goi_y; app không ảnh khớp đuôi mà goi_y khác rỗng; app khác cùng đuôi mang tag Project mà vao_bang true; nút hiện khi goi_y rỗng; Argo gửi POST /du-an/*; ma gửi JIG.addRepo khác Project đã tìm; sau ok gọi /argo/bang hơn một lần mỗi Project hay không gọi lại /argo/tim; huy mà đọc lại bảng; sau ok app không vào bảng mà trang im lặng"
after = ["AC-551", "AC-553", "AC-554", "AC-555"]
needs = ["machine"]
```

---

## 5. Lead cần khai (tệp MỒ CÔI hay của lead)

### `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`
- §3 «Bộ nhớ của tiến trình cầu»: không bắt buộc, vì không có biến module mới. Đề nghị hai dòng, như N2 làm:
  ```
  | `argo.tim()` khoá `argo-tim:<cụm>` (`runner.memo`, 20 s) | Project | danh sách gọn của cụm (tên, sync, health, revision, ảnh rút gọn, cua_du_an/goi_y/vao_bang theo tag và repo của Project), không token; chỉ `tim()` đọc, `find_app`/`read_target` không đọc; `owner.on_change` bỏ khi Project đổi repo | `man/argo/tests/argo_tim.py` (AC-550) |
  | `argo` khoá `argo-ngoai` (`runner.memory`, ghi dưới `du_an.guard`) | Project | app → (env, lúc thấy): chỉ `tim()` nạp đúng dòng vừa trả cho trang, sống 10 phút, trần 200; chỉ `read_target_doc` đọc (đường đọc vi-sao, log, log/song, log/tai, hoi); đường ghi không đọc | `man/argo/tests/argo_tim.py` (AC-552) |
  ```
- §2 «Tiến trình con»: không cần dòng mới. `app-tim` và `why … doc` đi qua `argo.child()`, đã có ở `:53`.
- Route GET mới `/argo/tim`: không có bảng route nào ngoài `__init__.py` SCOPE (`project_get`). Nếu lead muốn ghi thì một câu ở §3 như trên là đủ.

### `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` §9 (sau dòng M-A12 `:734`)
```
| M-A13 | Argo | ô tìm chỉ lọc bảng; không có khối app ngoài Project | khối «Other apps» dưới bảng khi ô tìm ≥ 3 ký tự: tên, Sync, Health, revision, ảnh khớp, Why? chỉ đọc, Open in Argo, Add this repo to Project…; câu đang tìm, rỗng, cắt 50, lỗi; Why? của app ngoài không có Actions | Authority 11/12 (PRD argo-tim Q1-6 a), theo design system |
```

### `tests/proto/mien_tru.json` (thêm khoá `"M-A13"`, cần có trong scope AC-551/556)
Regex đề xuất. Câu chốt lúc LÀM. Thử offline bằng `so.py` vá `exemptions()` trên `build/do-1-1/argo/argo-rong.json` (cách đã dùng ở AC-321).
```json
"M-A13": [
  "^chi_app \\| anatomy \\| +\\| [^|]*>div\\.ag-oth\\.card(>.*)?$",
  "^chi_app \\| nhãn \\| +\\| (Other apps|Searching Argo for other apps…|No other app on [A-Z]+ matches “[^|]*”\\.|Only the first 50 apps are shown\\. Type more to narrow\\.|Read only\\. Sync and Restart stay on apps of this project\\.|Why\\?|Open in Argo|Add this repo to Project…|Search again to read this app\\.)$",
  "^chi_app \\| icon \\| +\\| (search|external|info|alert)@[^|]*ag-oth[^|]*$"
]
```
Dòng thứ ba chỉ thêm nếu đo `rong` báo icon trong khối. Không miễn chữ `chi_proto` (khuôn M-A12, lead chốt 02/12).

### Scope MỒ CÔI cần lead thêm vào các AC trên
- `tests/e2e_argo_midnight_gia.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_wk.sh`.
- `tests/proto/mien_tru.json`.
- `.sh` gọi khối `KB.*` (bẫy AC-328), nên phải có trong scope.

## 6. Chỗ va với nhánh khác
**AC-381** (`d4da124`, feat/bo-phien-prod-2026-12-08, chưa vào v2.2.0):
- Sửa `argo.py` `child_env` (`:60-67`, bỏ `prod_session.argo_env`), thêm `type_env`/`write_source`, sửa `find_app` `:113`, `sync_plan`, `sync_run`.
- Sửa `__init__.py` PLAN_ENV; `argo.js` `:22-25`, `load()` `:405-425`, `runBatch`.
- Sửa `argo_cau_midnight.py` (+133), `argo_lo.test.cjs`, `e2e_argo_midnight_gia.py`, `e2e_argo_midnight_wk.sh`.
- `tim()` đọc PROD bằng `child_env`, tức token bền, Q1-3. Vì vậy **AC-550 làm sau khi AC-381 vào v2.2.0**, rebase nhánh trước. Nếu không, test 11 của AC-550 phải đặt phiên PROD giả, và sẽ đổi khi AC-381 về.

**N2 AC-511** (jig-app-tang-toc-2, chưa commit; diff `argo.py` ở `:38-96`, `:96-160`, `:373-430`):
- Sửa `argo_list`, `find_app`, `table` (`_remember` sau `:376`).
- `tim()` đặt **sau** `table()`, `read_target_doc` **sau** `read_target`, nên chỉ va chữ ở vùng kề.
- AC-552 test 7 cần `argo-tv` thật.

**N2 AC-512:** dòng dispatch `argo_token.py:729-757` (`log-dich`) và ROUTES `__init__.py`. Va dòng kề, rebase dễ.

**N2 AC-513:** `load()`, `follow()`, `runBatch` (`argo.js:403-440`, `:550`, `:817-836`). AC-551 chỉ thêm một dòng `drawOther()` cuối `load()` và móc `onChange`. Nhờ `load()` không gọi `/argo/tim`, e2e N2 «0 GET applications trong lúc job» không đỏ.

**N2 AC-514:** đệm can-i `argo-cani`. AC-552 bỏ can-i cho `why … doc`, nên không đụng đệm. Chỉ va dòng `argo_token.py:468`.

**N2 AC-515:** debounce ô tìm log `:1191`. AC-551 dùng lại helper nếu có.

**vo AC-553/554, jenkins AC-555:** AC-556 chờ cả ba. AC-550..552 không chờ.

## 7. Stack
Không đổi. Không thư viện, ngôn ngữ hay công cụ mới.
