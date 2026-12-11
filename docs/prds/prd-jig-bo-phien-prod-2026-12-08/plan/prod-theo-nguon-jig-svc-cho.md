# PLAN jig-svc-cho — «PROD theo nguồn» phía Waiting on me (AC-414, FR-243), 2026-12-11

Mã đọc trên nhánh `feat/bo-phien-prod-2026-12-08`, HEAD 00a0a44. Phiên này chỉ đọc mã, không chạy test hay app.
AC-376..378 của cho chưa làm (`approve.py:48`, `:141` còn `prod_session.gate`), nên số dòng dưới đây sẽ lệch khi tới lượt AC-414: phiên LÀM tìm theo tên hàm hoặc chuỗi được trích.
XÉT: `xet/prod-theo-nguon-jig-svc-cho.md`. Q1-gate đã duyệt các mặc định: chỉ có Argo PROD thì tab PROD có, phần Jenkins báo Not set (Q-414-1); nhớ PROD theo cửa sổ (sessionStorage) được, nhớ lâu dài không bao giờ PROD, D-71 giữ (Q-414-2); có URL thì Project không có job PROD vẫn đọc, ra rỗng (Q-414-3, theo jenkins Q2).

## 0. Kiểm `cho.js:126-131` với mặc định đã duyệt: CHƯA KHỚP
- `pickEnv` (`cho.js:126-131`) đọc `JIG.store.get('cho-env-<ws>')`. `JIG.store` là **localStorage** (`ui/jig.js:124-127`, khoá `jig-m-…`), tức nhớ lâu dài. Chọn PROD (`cho.js:322`) ghi PROD vào đó, nên mở lại app vẫn chọn PROD. Điều này trái với «nhớ lâu dài không bao giờ PROD».
- Thêm một đường ghi nữa ở `cho.js:202` (`switchWs`, «Open in <WS>» một build PROD): cũng ghi PROD vào localStorage của workspace đích.
- Dự phòng `cho.js:130`: `envs.find((e) => shown(e).length) || envs[0]` sẽ **tự chọn PROD** khi chỉ PROD có build chờ, hoặc khi PROD là env duy nhất. Điều này trái với «mở màn không tự chọn PROD» (D-71).
- Test đang khẳng định hành vi cũ: `cho_midnight.test.cjs:448-450` (localStorage `"PROD"` → chọn PROD, «env nhớ theo workspace») và `:461-462`.

## AC-414 — Tab PROD của Waiting theo nguồn (Jenkins PROD hoặc Argo PROD đã cấu hình); PROD chỉ nhớ theo cửa sổ — cỡ S

**Nội dung AC (đã sửa từ nháp, khớp Q1-gate):** Thanh env ở tab Jenkins của Waiting có PROD (đứng cuối) khi và chỉ khi `prod_access.cau_hinh(ws, "jenkins")` hoặc `cau_hinh(ws, "argo")` của workspace đang dùng trả True. Không xét Project.envs hay cờ `prod`.
- Chỉ có Argo PROD: tab PROD hiện nhưng rỗng, kèm «Jenkins PROD: Not set. Add its address in Setup › General. [Open Setup]», và không gọi Jenkins PROD.
- Có URL Jenkins PROD nhưng token hỏng: tab vẫn hiện, dòng PROD khoá theo AC-376/377.
- PROD chỉ được nhớ trong sessionStorage (theo cửa sổ). localStorage không bao giờ giữ PROD. Màn không tự chọn PROD khi chưa có lựa chọn của người dùng trong cửa sổ đó.

**Phụ thuộc (phải xong trước):**
- setup **AC-410**: `prod_access.cau_hinh(ws, nguon)` (không gọi mạng), tính cả devops.env (Q1-P7). `dung()` đổi sang tính theo `co`, không theo Project PROD. Thiếu phần này thì `DATA.prod` của Waiting thành `khong_dung` và prodGate sai.
- vo **AC-411**: Project.envs bỏ PROD. Waiting **không** dùng `JIG.envTabs`/`JIG.withProd` vì thanh env của Waiting là thanh riêng (`cho.js:311-314`). Nếu vo thêm helper sessionStorage chung (vd `JIG.sstore`) thì Waiting dùng helper đó; không có thì Waiting tự viết hàm nhỏ trong `cho.js`, có cùng tiền tố `jig-m-`.
- jenkins **AC-412**: `waiting_read.approval_envs()` thêm PROD khi `cau_hinh(ws, "jenkins")` (theo `jenkins.envs()`), không theo Project.envs. `owner_of` (`waiting_read.py:41-45`) và chỗ dùng `P.ENV_ORDER` ở `:174` phải nhận env PROD, không thì build PROD không có chủ. Không có URL thì không gọi Jenkins PROD (FR-246).
- argo **AC-413**: chỉ cần `cau_hinh(ws, "argo")` đúng nghĩa (đi qua setup AC-410). Waiting không gọi Argo.
- cho **AC-376, AC-377, AC-378**: làm trước, cùng các tệp. AC-414 dùng lại `pick(j)`/`DATA.prod` của AC-376, không dựng khoá mới.

**Tệp:dòng sẽ đổi:**
- `man/cho/cau/board.py`
  - `:18`: import `prod_access` từ `cau` (AC-376 đã thêm thì bỏ qua).
  - `:97-115` `view()`, ngay sau `ws = workspaces.active()`:
    - `jk_co = prod_access.cau_hinh(ws["ma"], "jenkins")`, `ar_co = prod_access.cau_hinh(ws["ma"], "argo")`, `co = jk_co or ar_co`.
    - `:107`: tập `have` = env từ waiting_read, bỏ `"PROD"`; nếu `co` thì thêm `"PROD"`. Như vậy PROD chỉ do nguồn quyết. waiting_read lỡ trả PROD (jenkins chưa đổi) mà `co` False thì PROD vẫn bị bỏ.
    - `:112` `chua_dat`: thêm `"PROD"` khi `co and not jk_co`. Khi `not co` thì bỏ `"PROD"` khỏi `chua_dat` (không có tab thì không có câu Not set).
    - Trả thêm `"prod_co": {"co": co, "jenkins": jk_co, "argo": ar_co}` để trang và test biết lý do, không phải đoán.
    - Không thêm đệm, luồng hay biến toàn cục (`cau_hinh` không gọi mạng; nó được gọi mỗi lần `view()`).
    - `PREPROD` và cụm PROD giữ nguyên như hôm nay (Q1-gate: PREPROD trên cụm PROD chưa có URL thì giữ Not set, `chua_dat` của waiting_read).
- `man/cho/trang/cho.js`
  - Thêm hàm nhớ env ngay trên `render` (gần `:69`):
    - `envGet(ws)`: đọc sessionStorage `jig-m-cho-env-<ws>` trước, sau đó tới `JIG.store` (localStorage). Giá trị đọc được từ localStorage mà là `'PROD'` thì bỏ qua (dọn dữ liệu cũ đã ghi trước bản này).
    - `envSet(ws, e)`: luôn ghi sessionStorage. Ghi localStorage chỉ khi `e !== 'PROD'`. Khi `e === 'PROD'` thì không xoá giá trị nonprod đã có trong localStorage, để lần mở app sau về env nonprod gần nhất.
  - `:126-131` `pickEnv`:
    - `k = envGet(ws)`;
    - dự phòng tìm trong `envs.filter((e) => e !== 'PROD')`: env đầu có build, nếu không có thì env đầu;
    - nếu chỉ có PROD thì `env = null`: tab Jenkins vẽ thanh env, không chọn tab nào, kèm câu «Pick an environment» (xem Q-414-4).
  - `:322` `selectEnv`: `JIG.store.set(...)` → `envSet(ws.ma, env)`.
  - `:202` `switchWs`: `JIG.store.set('cho-env-' + ma, x.env)` → `envSet(ma, x.env)`. Đổi workspace nạp lại iframe nhưng vẫn trong cùng cửa sổ, nên sessionStorage còn và PROD vừa bấm vẫn được chọn.
  - `:161` câu Not set: giữ nguyên chữ. Phần board đã đưa PROD vào `chua_dat` khi chỉ có Argo.
  - Viền PROD (`:149-153`) và card `.ch-env.prod` (`:352`): không đổi.
- `man/cho/README.md:4`: «PROD của workspace» → «PROD khi Jenkins hoặc Argo PROD đã cấu hình (D-80); PROD chỉ nhớ theo cửa sổ».

**Test đơn vị (mở rộng, tên ca mang `AC-414`):**
- `man/cho/tests/cho_duyet.py` (§ board.view; giả `prod_access.cau_hinh` và `waiting_src.read`):
  - ca 1, chỉ Argo: `cau_hinh` jenkins=False, argo=True; waiting_read trả `envs ["UAT","PREPROD"]`, không có PROD. Kỳ vọng: `envs[-1] == "PROD"`, `"PROD" in chua_dat`, `prod_co == {co: True, jenkins: False, argo: True}`.
  - ca 2, không nguồn nào: cả hai False; waiting_read giả vẫn trả PROD (mô phỏng du-an.json `"prod": true` cũ, jenkins chưa đổi). Kỳ vọng: không có `"PROD"` trong `envs` lẫn `chua_dat`.
  - ca 3, Jenkins có URL nhưng token hỏng: jenkins=True; waiting_read trả `loi` cụm PROD (khoá của AC-376). Kỳ vọng: `"PROD" in envs`, `"PROD" not in chua_dat`.
  - ca 4: `cau_hinh` được gọi với đúng mã workspace của `workspaces.active()`, đúng một lần cho mỗi nguồn trong mỗi `view()`.
- `man/cho/tests/cho_midnight.test.cjs`:
  - viết lại `:447-464` theo D-80 (bỏ chữ D-17, «workspace có PROD»). Store giả phải tách localStorage và sessionStorage: hàm `mo` hiện chỉ có `store`, cần thêm `sstore` trong W giả;
  - `test('AC-414 chỉ Argo PROD …')`: DOC `envs [UAT,PREPROD,PROD]`, `chua_dat ['PROD']`, `prod_co {co:true,jenkins:false,argo:true}`. Bấm PROD thì có `.ch-loi` khớp «Jenkins PROD: Not set», `.ch-jempty b` = «No builds waiting for approval on PROD»;
  - `test('AC-414 PROD chỉ nhớ theo cửa sổ …')`:
    - localStorage `"PROD"`, sessionStorage rỗng → env được chọn khác PROD;
    - bấm PROD → sessionStorage có `"PROD"`, localStorage vẫn là env nonprod cũ;
    - mở lại màn trong cùng W (sessionStorage giữ) → PROD được chọn;
    - W mới, chỉ còn localStorage → không chọn PROD;
  - `test('AC-414 không tự chọn PROD …')`: chỉ PROD có build (UAT 0, PROD 1), không có gì được nhớ → env được chọn ≠ PROD. DOC chỉ `envs ['PROD']` → không tab nào `aria-selected=true`;
  - `test('AC-414 Open in <WS> build PROD …')`: `switchWs` với `x.env='PROD'` → sessionStorage `cho-env-w2` = PROD, localStorage `cho-env-w2` không phải PROD;
  - sửa `:132`, `:440` (đang đọc `kho[...]` của localStorage) nếu helper đổi khoá. Env nonprod vẫn phải nằm trong localStorage.
- `man/cho/tests/trang_thai.cjs`: DOC của P4 `jk-prod` thêm `prod_co`. Trạng thái mở PROD lấy từ sessionStorage giả, không lấy từ localStorage (giữ 1:1 với prototype).

**receipt_cmd:** `python3 tools/bien_lai.py AC-414 man/cho/tests/cho_midnight.test.cjs man/cho/tests/cho_duyet.py`

**Falsifier (cho units.toml):** «Chỉ URL Argo PROD (không Jenkins PROD, Project không cờ): không có `.ch-envseg [data-env=PROD]` hoặc thiếu câu Jenkins PROD: Not set thì sai; không nguồn nào mà du-an.json còn `"prod": true` và có tab PROD thì sai; có URL Jenkins PROD, token hỏng mà mất tab PROD thì sai; chọn PROD rồi mở cửa sổ mới (chỉ còn localStorage) mà PROD được chọn, hay localStorage chứa `"PROD"`, thì sai; chưa nhớ gì mà chỉ PROD có build và màn tự chọn PROD thì sai».

Falsifier phụ thuộc jenkins (đo ở e2e, không ở test đơn vị của cho):
- skill giả ghi nhận lời gọi tới Jenkins PROD khi chỉ có Argo PROD → sai;
- có URL Jenkins PROD, Project không cờ, có build PROD chờ mà tab PROD không hiện build → sai.

**E2E (chỉ nêu, Authority chạy ở TEST, chạy nền trên Mac):** `tests/e2e_cho_midnight_wk.sh` dùng Jenkins giả hai cụm (`tests/e2e_cho_midnight_gia.py`). Cần thêm ba ca: «chỉ Argo URL», «không URL», «Jenkins URL không cờ Project». Ca chỉ Argo cần devops.env giả có URL Argo PROD và không có URL Jenkins PROD. `e2e_cho_midnight_gia.py` không thuộc cho: nhờ jenkins hoặc lead xác nhận việc sửa (giống Q-P3 của plan cũ).

**scope units.toml:** `["man/cho/**"]`. Nếu lead muốn e2e là test của đơn vị thì thêm `"tests/e2e_cho_midnight_wk.sh", "tests/e2e_cho_midnight_gia.py"` (tệp sau cần chủ xác nhận).
**after:** `["AC-410", "AC-411", "AC-412", "AC-413", "AC-376", "AC-377", "AC-378"]`. **needs:** `["machine"]` (cho e2e).

**Dòng pham-vi lead phải thêm:** không có dòng mới ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`. AC-414 không mở luồng, không tạo tiến trình con, không thêm bộ nhớ toàn cục: `cau_hinh` được gọi đồng bộ trong `board.view()`, dòng `:23` và `:111` giữ nguyên. Phạm vi workspace dựa trên `workspaces.active()`, là thứ đã có sẵn. Lead chỉ cần thêm mục `[[unit]] AC-414` vào `.shield/units.toml` như trên.

**Stack:** không có gì ngoài `docs/stack.md` (sessionStorage là API của trình duyệt). **Lõi:** không chạm.

**Cỡ:** S, nếu AC-410/411/412 xong trước: `board.py` khoảng 10 dòng, `cho.js` khoảng 15 dòng. Riêng phần test, cỡ M (cần store giả hai tầng trong `cho_midnight.test.cjs`).

## Câu hỏi còn treo
- **Q-414-4:** Waiting chỉ có env PROD (Project không có env Approval nonprod, nhưng có nguồn PROD) và chưa nhớ gì trong cửa sổ. Plan để `env = null` (không chọn tab nào, kèm câu «Pick an environment») cho đúng «không tự chọn PROD». Nếu Authority muốn chọn PROD luôn trong trường hợp chỉ có một env thì bỏ nhánh này. Hôm nay trường hợp này hiếm.
- **Gửi vo:** nếu AC-411 thêm helper nhớ theo cửa sổ dùng chung (sessionStorage) thì báo tên để Waiting dùng chung, không tự viết hàm riêng.
