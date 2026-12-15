# Plan màn API (jig-svc-api): PRD chỉ báo tác vụ, 2026-12-11

AC của màn: **AC-482** (FR-265, D-104, D-105; kèm FR-263, FR-266). XÉT: `../xet/jig-svc-api.md`. Hợp đồng Lõi: `../xet/jig-svc-loi.md` «§5.1 bản sửa» (dòng 411+) và JSON ở §5.1.

**Mã nền của plan.** `origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c). Nhánh này đã chứa PR #16 (perf, `43e823d` AC-457 sửa `api.js`). Số dòng dưới đây lấy ở đó.
- AC-387 và AC-388 (API, PRD bỏ phiên PROD) **chưa làm**. Khi làm, chúng dời số dòng của đúng các hàm AC-482 sửa:
  - AC-387 tách `get_kc_card` thành `kc_grant` + `get_kc_card`, thêm `KC_TIMEOUT = 8`, `kc_state`, tệp mới `man/api/cau/kc_prod.py`;
  - AC-388 sửa `run_flow` (`buoc_ke`, `ke_ma`), `need_confirm`, `guard`, `runFlow`.
- Phiên LÀM dò lại theo **tên hàm**, không theo số dòng.
- PRD tăng tốc Nhóm 2 (`jig-app-tang-toc-2`, `plan/`) **không có plan cho API** và không chạm `man/api/`. Không chồng.

## AC-482: Send và Run flow khai `JIG.task`; huỷ dừng thật ở cầu; luồng báo phần đã xong

### Chữ AC dùng khi LÀM
Lấy nguyên chữ đề xuất ở `xet/jig-svc-api.md` §2, sửa ba chỗ theo điều lead đã chốt sau đó:
- kết quả huỷ theo §5.1: `{huy:true, kieu:"huy", loi:"Cancelled…"}`; ghi đã ra thì thêm `khong_ro:true`; huỷ trước khi gửi thì thêm `chua_gui:true`;
- trang huỷ theo D-102: `/tac-vu/huy` trước, abort sau 1,5 s. Vì vậy trang nhận được kết quả lô của cầu;
- Q1-j: huỷ request **đọc** ở mọi env không ghi Activity.

### Cầu: `man/api/cau/goi_api.py`
- **`:13-25` (import):** thêm `from cau import runner`. `man/` được nạp `cau/`. `tests/cong_cu_moi.py:17-18` đã đặt gốc repo vào `sys.path`, nên vẫn nạp được. Dòng này phải chạy lại trong vòng sửa.
- **Câu huỷ (hằng mới, gần `:28`):**
  - `CANCEL_READ = "Cancelled."`
  - `CANCEL_UNSENT = "Cancelled. Nothing was sent."`
  - Hàm `cancel_sent(method, path_tpl, env)` trả câu Q-L2: «Cancelled. {METHOD} {đường mẫu} was sent to {ENV}; Jig stopped waiting. Check {ENV} before sending it again.»
  - Chỉ đưa ra đường mẫu, không đưa giá trị đã thay.
- **`get_kc_card` `:293-322`** (sau AC-387 là `kc_grant`):
  - `:310`: `urllib.request.urlopen(...)` đổi thành `runner.open_url(..., timeout=…, context=…)`.
  - Thêm `except runner.Cancelled:` **trước** `:313`. Nhánh này:
    - trả `("", CANCEL_UNSENT)` với cờ huỷ. Sau AC-387 là `kieu="huy"`; trước AC-387 thì trả bộ ba hoặc đặt cờ cục bộ;
    - **không** ghi `kc_card` (`:321`);
    - sau AC-387 cũng **không** ghi `kc_state`. Nếu ghi memo `loi` thì PROD tắt Send 60 s chỉ vì người dùng bấm Cancel;
    - không thử lại (Brute Force Detection).
  - Sau khối `try`, thêm `if runner.cancelled(): return (huỷ)`. Đây là lưới thứ hai cho ca token đọc xong đúng lúc Cancel tới.
- **`send` `:384-460`:**
  - Đầu hàm, trước `clean_request`: `if runner.cancelled(): return {huy, kieu, chua_gui, loi: CANCEL_UNSENT, mau}`. Ca này phủ bước luồng tới sau Cancel. Bia mộ của `id` do `server.py` của Lõi chặn trước route.
  - `:424-427` (nhánh `kc`): `get_kc_card` báo huỷ thì trả `{huy, kieu:"huy", chua_gui:true, loi, mau}`. Không có `da_gui`, nên `write_api` không ghi `khong_ro`.
  - `:433`: `urllib.request.urlopen` đổi thành `runner.open_url`.
  - Thêm `except runner.Cancelled:` **trước** `:435` (`Cancelled` không kế thừa `OSError`, nhưng đặt trước cho chắc):
    - request đọc trả `{huy, kieu, loi: CANCEL_READ, mau}`;
    - request ghi trả `{huy, kieu, khong_ro:true, da_gui:true, ghi:true, loi: cancel_sent(...), mau}`. Theo §5.1: với lệnh ghi, `Cancelled` từ `open_url` được tính là `khong_ro`, kể cả khi chưa `connect` xong. Bảo thủ: không nói «chưa gửi» khi không chắc.
  - Ngay sau khối `try` (`:441`, trước khi tính `ms`): `if runner.cancelled():` trả như nhánh trên. Lưới cho ca thân cụt nếu `open_url` của Lõi sót một đường.
  - `:437`, `:439` giữ nguyên chữ. Lõi đã hứa: tác vụ đã huỷ thì mọi lỗi lúc mở hay đọc ra `Cancelled`, nên huỷ không còn rơi vào «Could not connect».
- **`run_flow` `:501-539`:**
  - Vòng `:525`: đầu mỗi bước `if runner.cancelled(): break`. Bước chưa tới không gửi.
  - Sau `send` (`:529`): bước có `k.get("huy")` thì ghi vào `b`:
    - `huy:true`;
    - `khong_ro` (nếu có);
    - `chua_gui` (nếu có);
    - `loi` là câu huỷ.
    Rồi `after_each` (`:533-534`; với bước ghi `khong_ro` thì Activity có dòng `khong_ro` qua `api.write_api:75`), rồi `break`.
  - Trả (`:539`), nhánh huỷ. Không có `ok`, để trang đi nhánh huỷ chứ không coi là chạy xong:
    ```
    {huy:true, kieu:"huy", loi:"Cancelled. k of n requests ran[, w wrote data][. 1 may have written data — check ENV].",
     buoc, xong:k, tong:n, ghi_xong:w, khong_ro:bool, ids, them, bien_chay}
    ```
    - `xong` là số bước đã có phản hồi (`ma_http` khác `None`).
    - `ghi_xong` là số bước ghi (`not is_read`) đã có phản hồi.
    - Bước đang bay bị huỷ không tính vào `xong`.
  - Nhánh không huỷ: thêm `xong`, `ghi_xong` vào kết quả `ok`. Vô hại, và trang dùng chung được.
  - `FLOW_SECONDS` giữ nguyên. `han` phía trang là `min(660, 60·n)`.

### Cầu: `man/api/cau/api.py`
- `write_api` `:71-76`:
  - giữ nhánh `da_gui` → `khong_ro`, đã đúng cho ghi bị huỷ sau khi gửi;
  - thêm nhánh `k.get("huy") and k.get("ghi") is not False and k.get("chua_gui")` với request ghi: `activity.log_action("api-call", "huy", …)`. Đây là trạng thái `huy` của **AC-486**. Câu ghi chú là «Cancelled before sending». **Chỉ làm nếu AC-486 đã có trạng thái `huy` và nhãn «Cancelled»**; nếu chưa thì bỏ nhánh này, không mượn `loi`.
  - Request đọc bị huỷ không ghi (Q1-j).
- `send` trả `chua_gui` cho cả đọc lẫn ghi. Muốn biết request có phải ghi thì `send` trả thêm `ghi: not read` trong mọi kết quả huỷ.
- `api_send` `:83`, `api_flow` `:79`: không đổi. Ngữ cảnh tác vụ do `server.py` (AC-474) mở quanh route.

### Trang: `man/api/trang/api.js`
- **`send()` `:479-507`.** Bọc **từng lượt POST**, không bọc `guard`:
  - `:487`:
    ```
    k = await JIG.task(`Sending ${w.pp} ${name}`, (t) => t.post(url, payload), { han: 60, nguon: `${env} API` })
    ```
    Nhãn dùng `GQL` thay cho `POST` khi `w` là GraphQL (`gql` như cây), cắt 60 ký tự.
  - `:493` (lượt `/api/gui` sau hộp): bọc như trên, là một tác vụ **mới**. `guard` ở `:484`, `:490` nằm ngoài cả hai tác vụ.
  - Ngay sau mỗi lượt: `if (k && k.huy)`, xét **trước** `k.loi`:
    - đặt chấm về trạng thái trước (`S.stt[id]` cũ, không phải `err`);
    - `S.err = ''`, **giữ `S.last`** (FR-266: không ghi đè kết quả cũ);
    - `S.huy = { msg: k.loi, warn: !!k.khong_ro }`, rồi `drawRes()`.
    - Không toast `err`, không `loadVars()` (trừ `khong_ro`: biến chạy có thể đã đổi, nên gọi `loadVars()`).
  - Cancel tới muộn mà cầu đã xong thật thì `k` không có `huy`, và đi đường thường (FR-266).
- **`drawRes()` `:509`:** dòng đầu (sau nhánh `loading`), nếu có `S.huy` thì vẽ `<div class="callout ${warn?'warn':'info'} ap-huy">…</div>` trên response cũ hoặc trên ô trống.
  - Không dùng `.callout.err`.
  - `S.huy` bị xoá khi `send`/`runFlow` mới bắt đầu (`:485`, `:552`), khi đổi env (`:120`) và khi chọn request khác.
- **`runFlow()` `:550-571`:**
  - `:556` (`/api/luong/doc`) và `:560` (`/api/luong`) mỗi lượt một
    ```
    JIG.task(`Running flow ${name}`, (t) => t.post(...), { han: Math.min(660, 60 * ids.length), nguon: `${env} API` })
    ```
  - `guard` ở `:558` nằm ngoài.
  - Nhánh mới, trước `if (k && k.ok)`, là `else if (k && k.huy)`:
    - `S.flow.k = k`;
    - chấm theo `k.buoc`: bước xong thì `ok`/`err` như cũ, bước `khong_ro` thì `warn`, bước chưa chạy thì về `''`;
    - toast `info` (hay `warn` khi `k.khong_ro`) với `k.loi`. Câu có số `xong`, `tong`, `ghi_xong` do cầu viết;
    - `loadVars()`.
- **`drawFlow()` `:573-596`:** nhánh `k.huy`, đặt trước `!k.ok` (`:576`):
  - badge `cancelled` (lớp `warn` nếu `khong_ro`, không thì trung tính);
  - dòng tóm tắt `k.loi`;
  - danh sách bước như nhánh `ok`, với bước đang bay ghi «result unknown» (`khong_ro`) hay «cancelled», và bước chưa tới ghi «not sent».
  - Tái dùng `step()` bằng cách tách `step` khỏi nhánh `ok`.
  - Không vẽ `.callout.err`.
- **`busy()` `:701-704`:** bỏ vế `S.sending || S.flow.running ? 'a request still running in API'`, vì `jigDangDo` (AC-470, `xet/jig-svc-vo.md:145`) đã cộng tác vụ. `envBusy` (`:142`) **giữ**: chặn đổi env trong màn, không liên quan khung.
- **`api.css`:** thêm `.ap-huy` nếu `.callout.info`/`.warn` của `ui/ui.css` chưa đủ (khoảng cách trong card Response). Chỉ trong `@layer man`.

### Kiểm thử đơn vị (receipt: tên phép thử chứa `AC-482`)
**`man/api/tests/api_cau.py`.** Server giả `Gia` (`:40-57`) thêm các đường:
- `/treo-dau`: accept, không gửi dòng trạng thái;
- `/treo-than-cl`: gửi `Content-Length: 1000` và 10 byte, rồi treo;
- `/treo-than-eof`: gửi 200 không có `Content-Length` và 10 byte, rồi treo;
- `/dem`: đếm accept;
- token Keycloak treo (`/realms/r/protocol/openid-connect/token`, có bộ đếm POST).

Gọi `goi_api.send`/`run_flow` trong `with runner.task("ac482xxxx…")`, rồi `runner.cancel(id)` từ luồng khác sau 0,3 s. Falsifier 1–7 của `xet/jig-svc-api.md` §2:
1. `AC-482 thân không Content-Length`: kết quả có `ok` hay `than`, hoặc quá 2 s chưa trả, thì sai.
2. `AC-482 thân cụt Content-Length`: ném lỗi, hoặc thiếu `huy:true`, thì sai.
3. `AC-482 treo trước dòng trạng thái`: `loi` bắt đầu bằng «Could not connect» thì sai.
4. `AC-482 ghi đã gửi`: POST qua đường `/api/gui` của `Handler`, có `X-Jig-Task`, huỷ sau khi server giả nhận thân. Thiếu `khong_ro`/`da_gui`, hay Activity (HOME tạm) không có dòng `api-call` `khong_ro`, thì sai.
5. `AC-482 bia mộ`: `cancel(id)` trước, rồi `send` GET và POST cùng `id`. `/dem` đếm khác 0 thì sai.
6. `AC-482 Keycloak huỷ`: `kc_card` có khoá `(code, env)` thì sai. Sau AC-387 thêm: `kc_state` có memo thì sai. Server token đếm 2 POST thì sai.
7. `AC-482 luồng GET, POST treo, GET`:
   - server giả nhận bước 3 thì sai;
   - kết quả thiếu `xong==1`, `tong==3`, `ghi_xong==0`, hay bước 2 không có `khong_ro`, thì sai;
   - `ok` có mặt thì sai.

Thêm:
- 7b. `AC-482 luồng huỷ giữa hai bước`: chỉ có `chua_gui`, không có `khong_ro`.
- 7c. `AC-482 huỷ đọc không ghi Activity` (Q1-j).
- 7d. Nếu AC-486 có `huy`: `AC-482 ghi huỷ trước khi gửi` ghi Activity `huy`.

Ca 4 cần `server.py` của AC-474 mở tác vụ theo header. Thử qua `Handler` giả sẵn có ở `:68-90`, thêm header vào `H.__init__`.

**`man/api/tests/api_trang.test.cjs`.** DOM giả, cầu giả trễ được. Dùng `jigTasks()` (vo cấp, V9; cầu giả `tests/tac_vu_gia.cjs` của AC-476):
8. `AC-482 Send khai tác vụ`: cầu giả `/api/doc` trễ 5 s, đồng hồ giả. `jigTasks()` không có phần tử nhãn bắt đầu «Sending GET», hay fetch thiếu header `X-Jig-Task`, thì sai.
   - `AC-482 hộp không phải tác vụ`: request ghi ở SIT. Trong lúc hộp mã đang mở, `jigTasks()` khác rỗng thì sai. Với `/api/doc` trả `can_xn`: giữa hai lượt (hộp mở) `jigTasks()` khác rỗng thì sai, và hai lượt phải có hai `X-Jig-Task` khác nhau.
   - `AC-482 Run flow khai tác vụ`: nhãn «Running flow …», `han == min(660, 60·n)`.
9. `AC-482 huỷ không đỏ`:
   - `/api/gui` trả `{huy, khong_ro, loi}`: có `.callout.err`, chấm `err`, hay `S.last` cũ bị xoá thì sai; thiếu `.callout.warn` chứa «was sent» thì sai.
   - `/api/luong` trả `{huy, buoc:[2 bước], xong:2, tong:5, ghi_xong:1, loi}`: thông báo hay card không chứa «2», «5», «1», hoặc có `.callout.err`, thì sai.
   - `/api/doc` trả `{huy}`: chấm không về trạng thái cũ thì sai.
   - `AC-482 busy không nhắc hai lần`: đang gửi mà `busy()` có «still running» thì sai.

Lệnh (vòng sửa, hẹp):
```
python3 man/api/tests/api_cau.py
node --test --test-name-pattern='AC-482' man/api/tests/api_trang.test.cjs
python3 tests/cong_cu_moi.py          # import runner trong goi_api không làm gãy
```
`receipt_cmd = "python3 tools/bien_lai.py AC-482 man/api/tests/api_cau.py man/api/tests/api_trang.test.cjs"`

Hồi quy: các phép thử AC-307, AC-387, AC-388, AC-457 trong hai tệp phải vẫn qua (`make test-man MAN=api`).

### E2E (phiên LÀM chỉ viết, phiên khác chạy trên Mac)
`tests/e2e_api_midnight_srv.py` thêm đường `/treo` (giữ kết nối 60 s, ghi `srv.log`). `tests/e2e_api_midnight_wk.sh` thêm ca `AC-482`:
- Send GET `/treo`: ở 9 s, topbar có dải «Sending GET … · waiting for SIT API» và rail API có `chay`. Bấm Cancel thì trong 2 s dải mất, card Response có callout info «Cancelled.», không có callout đỏ, và `srv.log` ghi kết nối đã đóng.
- Send POST `/treo` ở SIT (qua hộp mã): trong lúc hộp mở thì không có dải và rail không quay. Sau Cancel có callout warn «was sent to SIT», và Activity có dòng `khong_ro`.
- Run flow 3 bước, bước 2 `/treo`: Cancel thì `srv.log` không có bước 3, và toast nêu «1 of 3».

Hai tệp e2e đang MỒ CÔI (`chu.py ai`). Chúng nằm trong scope đơn vị như AC-387 đã làm.

### Phụ thuộc, thứ tự, cỡ
- **Phải xong trước:**
  - Lõi: **AC-474** (sổ `id`, `runner.task`, `cancelled`, `Cancelled`, `server.py` mở tác vụ theo `X-Jig-Task`, bia mộ) và **AC-475** (`runner.open_url`).
  - Khung: **AC-470** (`JIG.task`, `jigTasks`), **AC-476** (`t.post` giữ `X-Jig-Project`, `/tac-vu/huy` trước, abort sau 1,5 s, `tests/tac_vu_gia.cjs`).
  - **AC-486** chỉ cho nhánh Activity `huy` (mục 7d). Thiếu thì bỏ mục đó, không chặn AC-482.
- **PRD bỏ phiên PROD:** **AC-387, AC-388 phải vào trước** (cùng `get_kc_card`/`kc_grant`, `run_flow`, `send()`, `runFlow()`, `guard`). Làm AC-482 trên main **sau khi PR #17 có AC-387/388** và nhánh này đã rebase.
  - Nếu PR #17 vào main **không** có AC-387/388 thì vẫn làm được trên mã hiện tại. Khi đó AC-387/388 làm sau phải giữ `open_url` và nhánh `Cancelled` trong `kc_grant`. Nêu trong plan của PRD kia.
- **PR #16 (perf):** đã ở trong nền. Chồng chữ nhỏ ở `send()`/`drawRes()` (AC-457), đã tính.
- **PRD tăng tốc Nhóm 2:** không chạm API.
- **Thứ tự trong PRD này:** 474 → 475 → 470 → 476 (→ 486) → **482**. Không AC nào khác của PRD phụ thuộc AC-482.
- **Cỡ: M.** Khoảng 60 dòng cầu, 50 dòng trang, 12 phép thử mới (8 cầu, 4 trang có nhiều khẳng định), 1 ca e2e.

### Khai đơn vị `.shield/units.toml`
```toml
[[unit]]
id = "AC-482"
type = "AC"
fr = ["FR-265", "FR-263", "FR-266"]
round_born = 1
chu = "jig-svc-api"
title = "API: Send và Run flow khai JIG.task từng lượt POST (không bọc hộp xác nhận); goi_api qua runner.open_url; huỷ trả huy/khong_ro/chua_gui, luồng trả xong/tong/ghi_xong"
scope = ["man/api/", "tests/cong_cu_moi.py", "tests/e2e_api_midnight_wk.sh", "tests/e2e_api_midnight_srv.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-482 man/api/tests/api_cau.py man/api/tests/api_trang.test.cjs"
falsifier = "Server giả thân không Content-Length, huỷ: send trả ok hay than thì sai. Treo trước dòng trạng thái, huỷ: loi «Could not connect» thì sai. POST đã gửi, huỷ: thiếu khong_ro hay Activity không có dòng khong_ro thì sai. Keycloak treo, huỷ: kc_card/kc_state có memo hay 2 lần POST token thì sai. Luồng GET, POST treo, GET: server nhận bước 3, hay thiếu xong/tong/ghi_xong thì sai. Hộp mã đang mở mà jigTasks() khác rỗng thì sai. Kết quả huy mà trang có .callout.err hay chấm err thì sai"
after = ["AC-474", "AC-475", "AC-470", "AC-476", "AC-387", "AC-388"]
```
`tests/cong_cu_moi.py` vào scope chỉ để chạy lại, không sửa. Bỏ khỏi scope nếu shield không cho tệp chỉ đọc.

### `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
- **Không cần dòng mới.** AC-482 không mở luồng, pool hay tiến trình con, và không thêm biến toàn cục. Socket đang mở theo `id` nằm trong sổ của `runner` (Lõi khai ở AC-474/475).
- Đề nghị sửa dòng `:120` (`goi_api.kc_card, goi_api.run_vars, goi_api.lock`; sau AC-387 có thêm `kc_state`), cột mô tả thêm: «lời gọi Keycloak bị huỷ (AC-482) không ghi `kc_card`, `kc_state`». Cột test thêm `man/api/tests/api_cau.py` (AC-482).

### Stack
Không đổi. Cầu dùng `cau.runner` (thư viện chuẩn). Trang dùng `JIG.task` của khung. Test dùng `http.server` và `node --test` + `tests/dom_gia.cjs` có sẵn.

### Câu hỏi còn mở (nhỏ, không chặn)
- **Q-API-8 (lead):** «Check again» Keycloak PROD trong callout API (AC-387; grant tới 8 s) có khai `JIG.task` không? Đề nghị **không** trong AC-482:
  - `han` 8 s gần bằng ngưỡng dải;
  - phép kiểm C-PROD-1 thuộc đệm `prod_access` (D-104: chạy trong `runner.task("")`);
  - nhãn và Cancel của nó do Setup lo (AC-483a).
  Tuy vậy, mã grant đi qua `open_url` nên huỷ được nếu sau này khai.
- **Q-API-9 (AC-486/vo):** request ghi bị huỷ **trước** khi gửi có ghi Activity `huy` không? Đề nghị: có, theo D-104 (rc 130 → `huy`). Request đọc thì không (Q1-j).
