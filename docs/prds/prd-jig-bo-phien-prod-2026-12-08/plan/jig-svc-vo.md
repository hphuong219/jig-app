# Plan jig-svc-vo (Khung app): bỏ phiên PROD, kèm AC-356

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (e5c279c). Chỉ đọc mã, chưa chạy gì (Authority: phiên này không chạy; Authority tự thử ở TEST).
AC của mình: AC-368, AC-369, AC-370, AC-371, AC-372, phần Khung của AC-390; cộng AC-356 (PRD `prd-jig-aws-sso-lam-moi-2026-12-08`).
Đánh số lại so với báo cáo XÉT: XÉT AC-365 thành AC-368, AC-366 thành AC-369, AC-367 thành AC-370, AC-368 thành AC-371, AC-369 thành AC-372, AC-387 thành AC-390.

## 0. Thứ tự và cái gì mở khoá cái gì

| Bước | AC | Chờ | Mở khoá |
|---|---|---|---|
| 1 | **AC-369** thành phần nút ghi PROD | không chờ gì | Jenkins AC-373/374, Waiting AC-376/377, Argo AC-379/380, Secrets AC-382/383, API AC-387. **Đi đầu tiên.** |
| 2 | **AC-371** Activity: danh tính, 403 | AC-364 (Setup cần có `prod_access.peek`, xem §AC-371) | AC-389 ở cả 5 màn ghi (mỗi màn truyền `nguon=`). **Đi sớm, ngay sau AC-364.** |
| 3 | AC-356 Connections AWS dùng `sts` | AC-355 (Secrets) | AC-370 dùng chung `aws_row` mới |
| 4 | AC-370 Connections «PROD n/m ready» | AC-364; nên sau AC-356 vì cùng tệp | AC-363 (lõi): Connections thôi đọc `prod_session` |
| 5 | AC-372 về env thấp theo thời gian rảnh | `GET /setup/nghi` của Setup (AC-367, đề nghị Setup làm route này sớm, xem §AC-372) | AC-368 (gỡ khối PP cần idle đã ra khỏi khối đó) |
| 6 | AC-368 gỡ chip, toast, mã chết | AC-365 (Setup gỡ `ppDangNhap`, `vePhien`, `W_.PP`), AC-382 (Secrets gỡ `sm.js:371`), AC-392 (Secrets gỡ `secret.js` 1.22), AC-372 | **AC-363** (lõi bỏ route `/phien-prod`): sau AC-368 thì `rg 'phien-prod' ui/ shell.html` mới rỗng |
| 7 | Phần Khung của AC-390 | làm dần trong từng AC ở trên; quét cuối sau AC-368 | AC-391 (lõi quét e2e) |

Mỗi AC một phiên LÀM, một commit mang mã AC. Các AC 1, 2, 3 chạm tệp khác nhau (jig.js, activity.py, connections.py) nên chạy song song được. AC-356 và AC-370 cùng `cau/connections.py`: đi nối tiếp. AC-372 và AC-368 cùng khối `ui/chung.js:189-236`: đi nối tiếp.

---

## AC-369: thành phần nút ghi PROD dùng chung (đi đầu tiên)
**Cỡ: M.** Không chạm lõi. Không chờ ai.

### Tệp:dòng
- `ui/jig.js:146-243` (trong đối tượng `JIG`, sau `toast` `:216-239`): thêm
  - `prodGate(src, quyen, act)` → `{ on, tt, why, fix, fixLabel, of }`. Hàm thuần, không DOM. Luật:
    - `src` null/undefined, hay `src.trang_thai === 'dang_kiem'` → `on:false, tt:'dang_kiem', why:'Checking access…', fix:null`.
    - `trang_thai === 'khong_dung'` → `on:true, tt:'na'` (Project không có PROD).
    - `trang_thai` khác `san_sang` (gồm `chua_kiem`, `thieu`, `tu_choi`, `het_phien`, `loi`) → `on:false, tt:'tat', of:'src', why: src.ly_do` (rỗng thì câu mặc định theo trạng thái), `fix: src.sua` (khuôn `setup:prod:<nguon>`), `fixLabel: nguon==='aws' ? 'Sign in AWS' : nguon==='keycloak' ? 'Edit login' : 'Open Setup'`.
    - `san_sang` và `quyen` undefined (màn không có C-PROD-2, như API) → `on:true, tt:'bat'`.
    - `san_sang` và `quyen.quyen[act] === false` → `on:false, tt:'tat', of:'item', why: quyen.ly_do[act]` hoặc «Your <nguon> account cannot <act> this item.», `fix:null`.
    - `san_sang` và `quyen.quyen[act]` null/undefined → `on:true, tt:'chua_ro', why:'Permission not checked'` (Q-A).
    - còn lại → `on:true, tt:'bat'`.
  - `prodGateAll(list)`: list `[{src, quyen, act}]` → một kết quả cho nút thanh lô; tắt khi có mục tắt, `why` = «n of m selected cannot <act>: <why đầu>», `fix` lấy của mục đầu bị tắt vì nguồn.
  - `prodNote(src, { retry, who })` → SafeHTML: `dang_kiem` thì `.callout.info` «Checking access to <Nguồn> PROD…»; chưa sẵn sàng thì `.callout.err` có `id="pg-<nguon>"`, câu `ly_do`, nút `<button class="btn sm" data-pg-fix="setup:prod:<nguon>">fixLabel</button>`, thêm nút Retry (`data-pg-retry`) khi có `retry`; `san_sang` thì rỗng, hoặc dòng «as <danh_tinh>» khi `who`.
  - `prodBtn({ label, icon, kind, act, src, quyen, id, attrs })` → SafeHTML: bật thì nút thường. Tắt thì có `disabled aria-disabled="true" data-pg-tat`. Lý do của nguồn: `aria-describedby="pg-<nguon>"` trỏ vào callout của `prodNote`. Lý do của mục: thêm `<small class="pg-why" id="<id>-why">` ngay sau nút, `aria-describedby="<id>-why"`. `chua_ro`: nút bật, kèm `<small class="pg-why pg-chua">Permission not checked</small>`. **Không đặt lý do chỉ trong `title`.**
  - `prodCheck({ act, src, quyen, id, attrs })` → ô `.check` cùng luật (biến thể cho ô chọn dòng của Waiting, lô Argo).
  - `openSetup(dich)`: đường duy nhất mở Setup. Gọi `shellCall('jigMoSetup', dich)`; không có shell thì đặt `location.hash = '#setup/' + sub`. `setup:prod:<n>` đổi thành sub `prod-<n>`; id cũ (`c-jenkins`, `c-gd`…) giữ nguyên.
  - Bộ chặn click: hàm nội `pgNghe(doc)` gắn **một lần mỗi document, gắn muộn ở lần đầu gọi `prodBtn`/`prodNote`/`prodCheck`** (header `:1-7` cấm chạm DOM lúc nạp). Pha capture: `click`/`submit` trúng `[data-pg-tat]` thì `preventDefault` + `stopImmediatePropagation`; trúng `[data-pg-fix]` thì `openSetup(giá trị)`.
- `shell.html` (khối `:643-655`, cạnh `jigSetup` `:649`): thêm `window.jigMoSetup = (dich) => { … }`: đặt hash `#setup/<sub>`, `sang('cai-dat')`, rồi `jigSetup((w, f) => w.moO ? (w.moO(sub || dich), true) : false)`.
- Thay 4 đường cũ mở Setup bằng `jigMoSetup`/`JIG.openSetup`:
  - `shell.html:1160` (Appearance);
  - `shell.html:1341` (`sua` của Connections);
  - `ui/cong-cu.js:44` (`moSetupO`: hash + `setTimeout`);
  - `ui/chung.js:84` (nút `+`, `top.location.hash='cai-dat'`), `:88` (Open Setup của «Finish setup first»).
  - `man/argo/trang/argo.js:386` là của Argo: đề nghị jig-svc-argo đổi sang `JIG.openSetup` trong AC-379 (không bắt buộc).
- `ui/ui.css` (sau `.callout` `:155-157`): `.pg-why{display:block;font-size:var(--fs-sm);color:var(--err-ink)}`, `.pg-why.pg-chua{color:var(--muted)}`. Ghi lệch prototype **M-K12** vào đầu tệp (`:4`): prototype để lý do trong `title` (`prototype.src.html:160`), ta đặt chữ thấy được cạnh nút.
- `ui/README.md:41-49`: thêm dòng cho `prodGate`, `prodGateAll`, `prodNote`, `prodBtn`, `prodCheck`, `openSetup`, `[data-pg-tat]`, `[data-pg-fix]`.

### Test đơn vị
`tests/khung_prod.test.cjs` (mới; dựng như `tests/khung_midnight.test.cjs:1-31`, dùng `tests/dom_gia.cjs`). Tên test bắt đầu `AC-369 `:
1. `dang_kiem` → `on:false`, chữ «Checking access…»; `src` null cũng vậy.
2. `san_sang` + `quyen.build=null` → `on:true`, có «Permission not checked» trong HTML của `prodBtn`.
3. `tu_choi` → `on:false`, `why` = `ly_do`, `fix` khớp `/^setup:prod:/`; `prodNote` có `[data-pg-fix^="setup:prod:"]`; nút có `aria-describedby` trỏ đúng id của phần tử chứa `ly_do`.
4. `san_sang` + `quyen.build=false` → `on:false`, `.pg-why` cạnh nút chứa lý do của mục.
5. Không có `quyen` (API) + `san_sang` → `on:true`.
6. `khong_dung` → `on:true`.
7. Lý do không chỉ nằm trong `title`: HTML nút tắt không có `title` mang `why`, mà có phần tử thấy được chứa `why`.
8. Bộ chặn: vẽ nút tắt, gỡ `disabled` bằng tay, bấm → handler của màn không chạy. Vẽ lại (innerHTML lần hai) vẫn tắt.
9. `prodGateAll`: 3 mục, 1 tắt vì quyền → tắt, câu «1 of 3 selected…».
10. `prodCheck` tắt có `disabled` và `.pg-why`.
11. `openSetup('setup:prod:jenkins')` gọi `top.jigMoSetup` đúng một lần với đích đó; không có shell thì hash là `#setup/prod-jenkins`.
12. Nguồn: `rg` trong test đọc `ui/cong-cu.js`, `ui/chung.js`, `shell.html`: không còn `location.hash='cai-dat'` kèm `setTimeout(...moO` (bốn đường cũ đã gộp).

Thêm vào `tests/LOI`: `tests/khung_prod.test.cjs  # AC-369, AC-372: nút ghi PROD dùng chung, về env thấp khi rảnh`.

### e2e để Authority thử ở TEST
`tests/e2e_khung_prod_wk.sh` (mới, WebKit trên Mac, theo khuôn `tests/e2e_pp_toast_wk.sh`). Chạy được sau khi Jenkins AC-373 dùng thành phần: Jenkins PROD giả trả 401 → có callout lý do, nút Trigger tắt, bấm Open Setup thì Setup › Connections cuộn tới `[data-prod-row=jenkins]` và focus nút sửa. Mang theo phần đo AC-332 của `e2e_pp_toast_wk.sh` (computed style `.check:disabled`, `.selbar`).

### units.toml đề xuất
```toml
id = "AC-369"
chu = "jig-svc-vo"
scope = ["ui/jig.js", "ui/ui.css", "ui/README.md", "ui/cong-cu.js", "ui/chung.js", "shell.html", "tests/khung_prod.test.cjs", "tests/e2e_khung_prod_wk.sh", "tests/LOI"]
receipt_cmd = "python3 tools/bien_lai.py AC-369 tests/khung_prod.test.cjs"
falsifier = "dang_kiem bật; san_sang+quyen null tắt hoặc thiếu «Permission not checked»; tu_choi thiếu lý do thấy được hoặc thiếu data-pg-fix setup:prod:*; quyen false bật; API san_sang tắt; gỡ disabled bằng tay mà click tới handler"
needs = ["machine"]
```

### Cần chủ khác
- jig-svc-setup (AC-365): `moO` nhận `prod-<nguon>` (mở Connections, cuộn, focus nút sửa), vì `jigMoSetup` gọi `w.moO('prod-jenkins')`.
- Mỗi màn ghi PROD dùng `JIG.prodBtn`/`prodCheck`/`prodNote`/`prodGateAll` trong AC màn của mình. Kiểm «màn nào chưa dùng» nằm ở AC của màn.

---

## AC-371: Activity ghi danh tính và 403 (đi sớm)
**Cỡ: M.** Không chạm lõi (403 không ghi được ở `cau/server.py`, xem XÉT).

### Tệp:dòng
- `cau/activity.py:20`: thêm `LOOKS_LIKE_HEX = re.compile(r"(?<![0-9A-Fa-f])[0-9A-Fa-f]{32,36}(?![0-9A-Fa-f])")` (token Jenkins là 34 hex; sha git 40 hex không trúng, sha ngắn cũng không). Thêm dạng `user:<hex>`.
- `cau/activity.py:23-24` `log_text`: lọc thêm hex.
- `cau/activity.py:35`: `STATUS_FIELDS` thêm `"danh_tinh"`.
- `cau/activity.py:36`: `STATUS_KIND` **giữ** `prod-sign-in`, `prod-sign-out` (dòng cũ vẫn đọc được). Không ai ghi mới sau khi Setup xoá `prod_session.py` (AC-367). Thêm `argo-refresh` nếu Argo cần (đã đề nghị ở PRD argo-lo); không thêm các kiểu lỗi sẵn có (§7 PRD, ngoài phạm vi).
- `cau/activity.py:41-56` `log_action(action_name, result, *, nguon=None, danh_tinh=None, **f)`:
  - mọi trường qua bộ lọc token (JWT + hex), không chỉ `log_text`;
  - `nguon` thuộc `jenkins|argo|aws|keycloak` và `danh_tinh` chưa có thì lấy từ `prod_access.peek(nguon)` (bộ đệm C-PROD-1, không gọi mạng, không chặn). Nạp muộn trong hàm như `connections.py:79` đang làm;
  - `danh_tinh` qua lọc token và cắt 120 ký tự;
  - ghi thêm `"nguon"` vào dòng.
- `cau/activity.py:59-60` `write_res`: `classify` ra `het_han` hay `quyen` thì trả `"tu_choi"`. Mọi người gọi hiện có (`rg write_res`: cho/mr.py, cho/approve.py, jenkins.py, git/mr.py) chỉ đưa thẳng vào `log_action`, nên không vỡ luồng. Git 401/403 cũng ra `tu_choi`: đúng nghĩa, Git không phải đổi mã.
- `cau/activity.py:102` `read_actions`: thêm `danh_tinh`, `nguon` vào khoá đọc.
- `cau/activity.py:132-133` `log_csv`: thêm cột `Identity`.
- `shell.html:1267` `HD_TT`: đổi nhãn `'prod-sign-in': 'PROD sign-in (old)'`, `'prod-sign-out': 'PROD sign-out (old)'` (falsifier AC-368 cấm chuỗi «Sign in to PROD» trong `shell.html`).
- `shell.html:1268` `HD_KQ`: thêm `tu_choi: 'Refused'`.
- `shell.html:1295-1297`: sau kết quả, có `danh_tinh` thì thêm `<span class="hd-ai">as <b>…</b></span>`; `tu_choi` dùng lớp `nang`. `hdLoc` (`:1277`) cho lọc theo `danh_tinh`.

### Test đơn vị
- `tests/nhat_ky_prod.py` (mới, HOME tạm như `tests/ket_noi.py:12-20`, `CAU_THAO_TAC` tạm). Mỗi `check("AC-371", …)`:
  1. Bộ đệm C-PROD-1 giả (`prod_access.peek` thay bằng lambda trả `{danh_tinh: "ops@jenkins"}`), `log_action("trigger", "ok", env="PROD", nguon="jenkins")`: dòng có `danh_tinh == "ops@jenkins"`.
  2. `ghi_chu` chứa `"11" + "a"*32` (34 hex) và `user:` + 34 hex: không lọt vào tệp.
  3. `ref` là sha 40 hex: giữ nguyên.
  4. `write_res(1, "HTTP 403")` → `tu_choi`; `"HTTP 401"` → `tu_choi`; `rc=124` → `khong_ro`; `rc=0` → `ok`.
  5. Dòng `prod-sign-in` cũ trong tệp vẫn có trong `read_actions({})`.
  6. `log_csv` có cột Identity.
  7. `danh_tinh` truyền tay mang JWT: bị lọc.
- `tests/hoat_dong.test.cjs` (shell Activity): ca `AC-371` dòng `tu_choi` hiện «Refused» và «as ops@jenkins»; lọc theo danh tính; dòng `prod-sign-in` cũ hiện «PROD sign-in (old)».
- Thêm `tests/nhat_ky_prod.py  # AC-371` vào `tests/LOI`.

### e2e để Authority thử ở TEST
Khi một màn đã làm AC-389: ghi PROD với token thiếu quyền thật (Jenkins job không có Build) → mở Activity (⌘⇧A) thấy dòng «Refused» kèm «as <user Jenkins>»; mở `jig-thao-tac.jsonl` không thấy token. Không có e2e riêng cho AC-371.

### units.toml đề xuất
```toml
id = "AC-371"
chu = "jig-svc-vo"
scope = ["cau/activity.py", "shell.html", "tests/nhat_ky_prod.py", "tests/hoat_dong.test.cjs", "tests/LOI"]
receipt_cmd = "python3 tools/bien_lai.py AC-371 tests/nhat_ky_prod.py tests/hoat_dong.test.cjs"
falsifier = "ghi dòng PROD nguon=jenkins mà thiếu danh_tinh; token Jenkins 34 hex trong thông điệp lọt vào Activity; 403 ra loi thay vì tu_choi"
```

### Cần chủ khác
- **jig-svc-setup (AC-364):** thêm `prod_access.peek(nguon=None, ws=None)` trả mục C-PROD-1 đang có trong bộ đệm (hoặc None), **không** chạy phép kiểm, không chặn. AC-370 cũng dùng hàm này. Không có `peek` thì AC-371 phải gọi `view()`, mà `view()` có thể spawn phép kiểm mỗi lần ghi nhật ký.
- Mỗi màn ghi (AC-389, trong AC-375/378/381/386/388): truyền `nguon=`, ghi cả đường lỗi, dùng `write_res` hoặc `ket_qua="tu_choi"`.

---

## AC-356: Connections AWS dùng cùng phép kiểm `sts` (PRD aws-sso-lam-moi)
**Cỡ: S.** Chờ AC-355 (jig-svc-secret đặt hàm ở `nguon/aws/sso.py`, hiện chưa có; `rg 'def sts' nguon/aws/sso.py` rỗng).

### Tệp:dòng
- `cau/connections.py:54-67` `aws_row(s)`: ở nhánh `left <= 0` (`:63-64`), trước khi trả «SSO sign-in expired», gọi hàm `sts` của AC-355 (có memo 60 s của chính nó) cho profile thuộc `s["aws_phien"]`. Chọn profile: phần tử đầu của `nguon.aws.sso.profiles()` (`sso.py:58-77`) có `session == s["aws_phien"]`. Nếu AC-355 đặt hàm nhận thẳng session thì gọi bằng session. rc=0 thì đọc lại `sso_expiry` (botocore vừa ghi lại cache) và đi tiếp nhánh ok/vua; rc≠0 thì giữ «SSO sign-in expired».
- `cau/connections.py:39-46` `sso_expiry`: giữ (Setup `midnight.py:202` gọi). Không chép lại đọc cache: nếu AC-355 có hàm đọc hạn chung thì gọi hàm đó.
- Setup gọi `aws_row` ở `man/setup/cau/midnight.py:200`, `:251`, nên Setup tự được cùng kết quả, không phải sửa.

### Test đơn vị
`tests/ket_noi.py` thêm ca `AC-356` (tệp đang in `FR-104 …`; thêm hàm `kiem` nhận mã):
1. Cache quá hạn (`sso(-60)`), `sts` giả rc=0 và ghi lại cache +60 phút → dòng AWS không `loi`, chữ không có «expired».
2. Cache quá hạn, `sts` giả rc≠0 → `loi`, «SSO sign-in expired».
3. Hai `view()` liền nhau với cache quá hạn → `sts` giả gọi đúng một lần (memo của AC-355).
4. `connections.py` không tự gọi `subprocess`/`aws sts` (đọc nguồn: chỉ gọi hàm của `nguon/aws/sso.py`).

### e2e để Authority thử ở TEST
Trên Mac có SSO thật: chờ access token quá 1 giờ (hoặc sửa `expiresAt` trong cache về quá khứ), mở app: chỉ báo Connections không đỏ AWS, `~/.aws/sso/cache/<sha>.json` có `expiresAt` mới.

### units.toml đề xuất
```toml
id = "AC-356"
chu = "jig-svc-vo"
scope = ["cau/connections.py", "tests/ket_noi.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-356 tests/ket_noi.py"
falsifier = "cache quá hạn, sts rc=0 mà dòng AWS đỏ hoặc ghi expired; connections tự chạy aws sts thay vì gọi hàm của AC-355"
```

---

## AC-370: Connections «PROD n/m ready»
**Cỡ: M.** Chờ AC-364 (`prod_access.view`, `peek`). Nên làm sau AC-356 (cùng tệp).

### Tệp:dòng
- `cau/connections.py:77-94` `prod_rows`: xoá, thay bằng `prod_row(check)`:
  - `check` (trang đang hiện) thì `prod_access.view(ws)` (không `fresh`; tôn trọng cache 60 s/15 s của Setup, Keycloak để `chua_kiem` theo luật của Setup); không `check` thì `prod_access.peek()`.
  - Bỏ mục `khong_dung`. Không còn mục nào (Project không có PROD) thì không có dòng.
  - `n` = số `san_sang`, `m` = số còn lại. Chữ: `"PROD n/m ready"`; có `chua_kiem` thì thêm `" · k not checked"`.
  - Dòng: `{"ma": "prod", "ten": "PROD", "chu": …, "rieng": True, "tt": "ok" nếu n==m, "cho" nếu có dang_kiem, còn lại "vua", "sua": <sua của nguồn đầu tiên chưa san_sang, theo thứ tự NGUON>}`.
  - Nạp muộn `from cau import prod_access` trong hàm (như `:79` cũ).
- `cau/connections.py:122-127`: xoá nhánh `setup_check("jenkins_prod")`. Connections không còn tự kiểm Jenkins PROD. `setup_check("jenkins_prod")` (`:136-143`) giữ cho Setup.
- `cau/connections.py:130`: `rows += prod` thành `rows.append(prod_row(check))` khi có.
- `cau/connections.py:1-3`, `:134`: sửa docstring, bỏ chữ «phiên PROD».
- `ws` truyền vào `view()` theo chữ ký Setup chốt ở AC-364 (Project đang chọn trong phạm vi request, `du_an.code()`).
- `shell.html:1348`: bỏ nhánh `r.ma === 'phien_prod'`. Dòng `prod` chưa đủ thì nút «Open Setup» gọi `window.jigMoSetup(r.sua)` (của AC-369). Nếu AC-369 chưa vào thì `sua(r)` `:1341`.
- `headline` `:97-98` giữ: dòng `rieng` không làm đỏ hay vàng chỉ báo chung.

### Test đơn vị
- `tests/ket_noi.py` thêm ca `AC-370`, `prod_access` giả (thay `view`/`peek` bằng lambda, đếm lời gọi):
  1. 4 nguồn, 2 `san_sang` → dòng `chu == "PROD 2/4 ready"`.
  2. 1 `khong_dung`, 2 `san_sang` → «PROD 2/3 ready».
  3. Keycloak `chua_kiem` → «PROD 2/4 ready · 1 not checked».
  4. `sua` là `setup:prod:<nguồn đầu tiên chưa sẵn sàng>`.
  5. Mọi nguồn `khong_dung` → không có dòng `prod`.
  6. `view(True)` không gọi `setup_check("jenkins_prod")` (runner giả không nhận `jenkins_prod`), không gọi `sts`.
  7. `view(False)` chỉ gọi `peek`, không gọi `prod_access.view`.
  8. Dòng `prod` không `tu_choi`-đỏ tiêu đề (`headline` vẫn «All connected»).
- `tests/cum_prod.py:128-130`: ca FR-101 «DevOps chưa đăng nhập PROD…» viết lại thành ca AC-370 «Connections không còn dòng Jenkins PROD riêng; dòng PROD đọc prod_access». `:131-134` (chốt chặn cụm của `setup_check`) giữ.
- `tests/ket_noi.test.cjs` (shell): ca `AC-370`: dòng `prod` vẽ chữ của cầu, có nút Open Setup gọi `jigMoSetup('setup:prod:argo')`; không còn nút «Sign in to PROD…».

### e2e để Authority thử ở TEST
Mở app trên Mac có token Jenkins PROD hợp lệ, Argo PROD hết hạn, không cấu hình Keycloak: hộp Connections có «PROD 1/2 ready» (hoặc theo số nguồn thật); bấm Open Setup thì tới dòng Argo trong hộp PROD access. Log của Keycloak PROD không có lượt grant nào lúc mở app.

### units.toml đề xuất
```toml
id = "AC-370"
chu = "jig-svc-vo"
scope = ["cau/connections.py", "shell.html", "tests/ket_noi.py", "tests/ket_noi.test.cjs", "tests/cum_prod.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-370 tests/ket_noi.py tests/cum_prod.py tests/ket_noi.test.cjs"
falsifier = "2/4 sẵn sàng mà dòng khác «PROD 2/4 ready»; connections gọi setup_check(jenkins_prod) hay sts riêng; view không check mà gọi prod_access.view"
```

### Cần chủ khác
- jig-svc-setup (AC-364): `prod_access.peek` như ở AC-371; thứ tự `NGUON` cố định (`jenkins, argo, aws, keycloak`) để «nguồn đầu tiên» ổn định; `view()` không fresh **không** chạy Keycloak (để `chua_kiem`).

---

## AC-372: về env thấp theo thời gian rảnh của cửa sổ
**Cỡ: M.** Chờ `GET /setup/nghi` của Setup.

### Thiết kế
- **Mốc rảnh theo cửa sổ.** Shell giữ `nghiMoc` (ms). `window.jigThaoTac()` đặt lại mốc. Shell nghe `keydown`, `pointerdown`, `input`, `wheel` của chính nó. Mỗi khung (chung.js) gọi `top.jigThaoTac()` ở các sự kiện đó; không có shell thì giữ mốc tại chỗ.
- **Bận không tính là rảnh.** Shell có `window.jigBan()`: hỏi `jigDangDo()` của **mọi** iframe `section.man iframe` trong cửa sổ, có lý do nào khác rỗng thì coi là bận; ném lỗi thì coi là không bận (giữ AC-330).
- **Cấu hình.** Shell đọc `GET /setup/nghi` → `{bat, phut}` lúc mở, khi `visibilitychange` sang hiện, và mỗi 60 s khi đang ở PROD. Lỗi đọc thì giữ giá trị đã biết. Chưa biết lần nào thì mặc định `{bat:true, phut:15}` (Q-G). Setup lưu xong có thể gọi `top.jigNghiLai()` để đọc ngay.
- **Nhịp 30 s** chạy trong khung đang hiện (`ppDangXem` giữ). Thay `ppKiemNghi` bằng `window.nghiKiem()`:
  - env khác PROD, hay `bat` false → thôi;
  - bận → đặt lại mốc, thôi;
  - rảnh ≥ `phut−1` phút và chưa cảnh báo → toast `warn` qua `JIG.toast(…, 'warn', {action:{label:'Stay on PROD', onClick: top.jigThaoTac}, ms:0})`: «No activity on PROD for N min. Jig switches back to <ENV> in 1 min.». Trang không có JIG thì `top.baoNho`;
  - rảnh ≥ `phut` → `chonEnvTay(env thấp nhất)`, tắt toast, báo «Back to <ENV> after N min idle on PROD.» như cũ;
  - có thao tác (mốc mới) → tắt toast cảnh báo ở nhịp sau.

### Tệp:dòng
- `ui/chung.js:231-236`: viết lại theo thiết kế. Bỏ đọc `PP.ve_thap`, `PP.nghi_phut`. Bỏ `window.ppLay()` cùng `addEventListener('focus', …ppLay)` ở `:236` **chỉ khi AC-368 cùng đi**; nếu AC-368 chưa đi thì để `:236` cho AC-368 gỡ.
- `ui/chung.js:207` (`ppNhip`): nhịp idle không còn phụ thuộc `PP.ve_thap`. Đặt nhịp idle riêng, `setInterval(window.nghiKiem, 30000)` một lần.
- `shell.html` (khối workspace `:200-240` hoặc khối mới ngay sau `veProd` `:278`): `nghiMoc`, `jigThaoTac`, `jigNghiMoc`, `jigBan`, `jigNghiCfg`, `jigNghiLai`, bộ nghe sự kiện của shell, đọc `/setup/nghi`.

### Test đơn vị
`tests/khung_prod.test.cjs`, ca `AC-372` (chuyển từ `tests/phien_prod.test.cjs:195-237`, đổi nguồn cờ từ `/phien-prod` sang `/setup/nghi`, harness `mo()` `:14-57` mang sang và bỏ phần PP). Ca `AC-330` giữ tên, chuyển sang tệp mới:
1. Bật, 16 phút không thao tác ở PROD → về env thấp, có «Back to SIT after 15 min idle on PROD».
2. `/setup/nghi` lỗi, chưa đọc được lần nào → mặc định bật 15 phút.
3. `bat:false` → 20 phút vẫn ở PROD.
4. Hai khung, khung B (UAT) gõ phím mỗi phút suốt 20 phút, khung A đang hiện ở PROD → không bị đẩy về (mốc chung của cửa sổ qua `top.jigThaoTac` giả).
5. `AC-330` bận 16 phút → không đổi env, không toast. Hết bận 15 phút → về.
6. `AC-330` `jigDangDo` ném lỗi = không bận.
7. Khung khác (không phải khung đang hiện) bận → không bị đẩy về.
8. Ở phút 14,5 có toast «Stay on PROD»; bấm nút → 2 phút sau vẫn ở PROD; phải đủ 15 phút từ lúc bấm mới về.
9. `phut:5` → về sau 5 phút.
- `tests/ws_khung.test.cjs` hoặc `tests/ws_cua_so.test.cjs` (shell qua `tests/ws_nap.cjs`): ca `AC-372` `jigThaoTac` đặt lại mốc, `jigBan` gom `jigDangDo` của mọi khung.

### e2e để Authority thử ở TEST
Trên Mac, Setup › Security đặt 5 phút. Mở Jenkins ở PROD, sang tab Secrets (UAT) gõ liên tục 6 phút, quay lại Jenkins: vẫn PROD. Để yên 4 phút: có toast «Stay on PROD». Bấm nút, để yên 4 phút nữa: vẫn PROD. Để yên tới 5 phút: về env thấp. Có thể chạy nhanh bằng `phut=1` nếu Setup cho số đó (không thì sửa `setup.json` tay).

### units.toml đề xuất
```toml
id = "AC-372"
chu = "jig-svc-vo"
scope = ["ui/chung.js", "shell.html", "tests/khung_prod.test.cjs", "tests/ws_khung.test.cjs", "tests/ws_nap.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-372 tests/khung_prod.test.cjs"
falsifier = "16 phút rảnh (bật) mà không về; gõ trong iframe khác mỗi phút 20 phút mà bị đẩy về; bận 16 phút bị đẩy về; bấm Stay on PROD vẫn bị đẩy về; chưa lưu mà mặc định tắt"
```
Sửa unit AC-330 (`.shield/units.toml:2559-2567`): `scope` và `receipt_cmd` trỏ sang `tests/khung_prod.test.cjs`.

### Cần chủ khác
- **jig-svc-setup:** `GET /setup/nghi` → `{"bat": bool, "phut": int}`. Chưa lưu thì `bat:true, phut:15`. Người đã tắt ở bản cũ (cờ `ve_thap` trong tệp của `prod_session`) thì giữ tắt: Setup chuyển cờ cũ sang `setup.json` một lần. **Đề nghị Setup làm route này sớm** (trong AC-365, hoặc tách phần đầu của AC-367), vì AC-367 là bước cuối của PRD mà AC-372 phải đi trước AC-368. Câu chữ ở Setup (`setup.js:314`, «…and signs out…») sửa lại vì không còn gì để sign out.

---

## AC-368: gỡ chip, lệnh, toast, mã chết
**Cỡ: S** (chủ yếu xoá; nhiều dòng nhưng không có logic mới).

### Tệp:dòng
- `shell.html`:
  - `:36`, `:667` chú thích nhắc chip phiên PROD; `:43` CSS `.tb-prod`;
  - `:279-283` `window.phienProd`;
  - `:680-685` chip `#tb-prod` và `docPP`; `:687` bỏ `pp` khỏi `phai.append(…)`; `:688` `docPP(); setInterval(docPP…)`, `visibilitychange`;
  - `:1041-1043` `PPS`, `docPP` của bảng lệnh, `docPP()` trong `moLenh`; `:1052` ba lệnh Sign in/Renew/Sign out;
  - `:1348` nhánh `phien_prod` (nếu AC-370 chưa gỡ).
- `ui/chung.js`:
  - `:80`, `:86` `window.ppVe&&window.ppVe()`; `:81` `#pp-chip` trong bộ chọn gỡ;
  - `:92` chú thích «ghi PROD cần phiên PROD»;
  - `:149-152` `PROD_KHOA`, `hoiYeuCau`, `dsYeuCau` (sau AC-392);
  - `:189-230` toàn khối PP: `PP`, `ppCo`, `ppCon`, `ppLaProd`, `ppKhung`, `ppChu`, `ppDong`, `ppChip`, `ppNhip`, `ppVe`, `ppLay`, `ppKhap`, `ppDangNhap`, `ppDangXuat`, `ppToast`, `ppTuChoi`, bộ bọc `fetch` `:228`, `ppChan` `:229-230`;
  - `:236` `window.ppLay()` và `focus` → `ppLay` (nếu AC-372 chưa gỡ).

### Test đơn vị
- `tests/phien_prod.test.cjs`: **xoá tệp** sau khi AC-372 đã chuyển các ca idle sang `tests/khung_prod.test.cjs`. 10 ca FR-101/AC-329 (`:60`, `:74`, `:83`, `:90`, `:105`, `:119`, `:133`, `:146`, `:162`, `:182`) bỏ theo D-77. Ca nguồn `:239` thành ca âm ở tệp mới.
- `tests/khung_prod.test.cjs` ca `AC-368` (ca âm): đọc `ui/` và `shell.html`, không khớp `tb-prod|PROD_KHOA|ppVe|ppKhung|ppToast|ppTuChoi|ppDangNhap|ppDangXuat|ppLay|window\.PP\b|phienProd|hoiYeuCau|dsYeuCau|can_phien_prod|Sign in to PROD|phien-prod`. Chạy `chung.js` trong vm (harness cũ) với stub fetch đếm URL: không có lời gọi `/phien-prod`.
- `tests/ws_trang.test.cjs:91`: bỏ nhánh giả `/phien-prod`. `:288-292` (AC-197 «phiên PROD vẫn hiện chip … trước Connections») thành ca AC-368 «hàng mục không có `#pp-chip`, Connections vẫn ở đúng chỗ».
- `tests/ws_nap.cjs:51`: bỏ nhánh `/phien-prod`.
- `tests/gop_jenkins.test.cjs:95`: bỏ nhánh `/phien-prod`.
- `tests/khung_midnight.test.cjs:111`: đổi chữ toast thử «PROD session needed» sang chữ trung tính (không bắt buộc).
- `tests/e2e_pp_toast_wk.sh`: xoá (phần AC-332 đã sang `tests/e2e_khung_prod_wk.sh` ở AC-369).
- `tests/LOI`: bỏ `tests/phien_prod.test.cjs`.

### e2e để Authority thử ở TEST
Mở từng màn (Waiting, Jenkins, Git, Argo, Secrets, SSH, API, Setup) và Bảng lệnh: console không có `ReferenceError`; topbar không có chip PROD session; gõ «prod» trong Bảng lệnh không có «Sign in to PROD». Chạy lại `tests/e2e_cho_midnight_wk.sh`, `tests/e2e_khong_gian.sh` (khung chung) để thấy không vỡ.

### units.toml đề xuất
```toml
id = "AC-368"
chu = "jig-svc-vo"
scope = ["shell.html", "ui/chung.js", "tests/khung_prod.test.cjs", "tests/phien_prod.test.cjs", "tests/ws_trang.test.cjs", "tests/ws_nap.cjs", "tests/gop_jenkins.test.cjs", "tests/khung_midnight.test.cjs", "tests/e2e_pp_toast_wk.sh", "tests/LOI"]
receipt_cmd = "python3 tools/bien_lai.py AC-368 tests/khung_prod.test.cjs tests/ws_trang.test.cjs"
falsifier = "rg 'tb-prod|PROD_KHOA|ppVe|ppKhung|ppToast|can_phien_prod|Sign in to PROD|phien-prod|ppDangNhap|window.PP|hoiYeuCau' ui/ shell.html còn kết quả; một trang còn gọi /phien-prod"
```
Đánh dấu `retired = true` cho unit AC-329 (`.shield/units.toml:2547-2557`), ghi chú «D-77: bỏ phiên PROD, PRD bo-phien-prod».

### Cần chủ khác (phải xong trước, kẻo trang ném ReferenceError)
- jig-svc-setup (AC-365): gỡ `setup.js:545-554` (`W_.ppDangNhap`, `W_.ppDangXuat`), `:1050` `vePhien` (`W_.PP`), đích `c-prod` ở `:1039`, `:1046`. Lưu ý: commit AC-365 làm đỏ ca `tests/phien_prod.test.cjs:239` (ca này đòi `setup.js` có «Sign in to PROD…»). Setup bỏ các khẳng định về `setup.js` ở dòng đó trong cùng commit, hoặc lead xếp AC-368 cùng đợt.
- jig-svc-secret: AC-382 gỡ `sm.js:371` (`window.ppDangNhap`); AC-392 gỡ `secret.js` 1.22 (`PROD_KHOA`, `hoiYeuCau`, `dsYeuCau`).
- jig-svc-loi: AC-363 (bỏ route `/phien-prod`) **đi sau** AC-368.

---

## AC-390: phần Khung
**Cỡ: S** (làm dần trong các AC trên; một lượt quét cuối).

| Tệp (PRD §5) | Làm gì | Trong AC |
|---|---|---|
| `tests/phien_prod.test.cjs` | xoá 10 ca, chuyển 3 ca idle (AC-372) + ca AC-330, đổi ca nguồn thành ca âm; rồi xoá tệp, thay bằng `tests/khung_prod.test.cjs` | AC-372, AC-368 |
| `tests/ws_nap.cjs` | bỏ nhánh `/phien-prod` `:51` | AC-368 |
| `tests/ws_trang.test.cjs:91`, `:288-292` | bỏ giả `/phien-prod`; ca chip thành ca âm | AC-368 |
| `tests/e2e_pp_toast_wk.sh` | xoá; phần AC-332 sang `tests/e2e_khung_prod_wk.sh` | AC-369, AC-368 |
| `tests/gop_jenkins.test.cjs:95` | bỏ nhánh `/phien-prod` | AC-368 |
| `tests/cum_prod.py:128-130` | viết lại cho AC-370 | AC-370 |

Danh sách test: chủ Khung không có `man/vo`, nên mọi tệp giữ lại nằm trong `tests/LOI`. Cuối đợt `tests/LOI` có `tests/khung_prod.test.cjs`, `tests/nhat_ky_prod.py`, không còn `tests/phien_prod.test.cjs`. `tests/ws_nap.cjs`, `tests/dom_gia.cjs` là khung thử (không phải test), không vào danh sách.

Lượt quét cuối (sau AC-368, trước AC-391): `rg 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|gate_cluster|Sign in to PROD' ui/ shell.html cau/connections.py cau/activity.py tests/{khung_*,ws_*,ket_noi*,hoat_dong*,gop_jenkins*,cum_prod*,nhat_ky_prod*}` phải rỗng. Phần còn lại của câu `rg` trong AC-390 là của chủ khác.

receipt_cmd cho phần Khung: dùng receipt của AC-368, AC-370, AC-372 (không có unit riêng). Nếu lead muốn unit AC-390 chung thì `receipt_cmd` là lệnh `rg` ở trên, đảo kết quả (rỗng là xanh).

---

## Authority thử ở TEST (gom lại)
1. AC-369: Jenkins PROD với token 401 → callout, nút tắt, Open Setup tới đúng dòng (sau AC-373). `tests/e2e_khung_prod_wk.sh`.
2. AC-371: một lần ghi PROD bị 403 thật → Activity có «Refused · as <user>»; tệp nhật ký không có token.
3. AC-356: SSO có access token quá hạn mà phiên còn làm mới được → Connections không đỏ AWS.
4. AC-370: «PROD n/m ready» đúng với token thật; mở app không có lượt grant Keycloak.
5. AC-372: rảnh, bận, Stay on PROD, nhiều khung (kịch bản ở §AC-372).
6. AC-368: mở mọi màn và Bảng lệnh, console không có lỗi JS; không còn chip hay lệnh phiên PROD.

## Stack
Không đổi stack. Chỉ JS thuần trong `ui/`, `shell.html`; Python chuẩn trong `cau/`; test `node --test` và script Python như hiện có.
