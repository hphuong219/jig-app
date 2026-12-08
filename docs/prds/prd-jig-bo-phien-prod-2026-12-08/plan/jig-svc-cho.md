# PLAN jig-svc-cho — Waiting on me, bỏ phiên PROD (FR-236, phần Waiting của FR-240, FR-241), 2026-12-08

Mã đọc trên nhánh `docs/bo-phien-prod-2026-12-08`, commit e5c279c. Số dòng là của commit này. AC làm trước sẽ đẩy số dòng của AC sau: phiên LÀM tìm theo tên hàm hoặc chuỗi được trích.
Phiên này chỉ đọc mã và ghi plan. Không chạy test, app hay e2e. Authority chạy thử ở TEST ở phiên khác (Q-B): xem mục «Authority thử ở TEST» của từng AC.

## 0. Tóm tắt
- **AC của cho:** AC-376 (gộp AC-361), AC-377, AC-378, phần Waiting của AC-389 (làm trong AC-378), phần Waiting của AC-390 (làm rải theo từng AC, chốt ở AC cuối).
- **Tệp của cho sẽ sửa:** `man/cho/cau/approve.py`, `man/cho/cau/board.py`, `man/cho/trang/cho.js`, `man/cho/trang/cho.css` (dòng lý do cạnh hàng), `man/cho/tests/cho_duyet.py`, `man/cho/tests/cho_midnight.test.cjs`, `man/cho/tests/trang_thai.cjs`, `man/cho/tests/TESTS`.
- **Test mồ côi coi là test của đơn vị** (khai vào `man/cho/tests/TESTS` ở AC-390): `tests/e2e_cho_midnight_wk.sh`. Đồ giả của nó `tests/e2e_cho_midnight_gia.py` (skill Jenkins giả, `inputs` ở `:94`) phải thêm `quyen`/C-PROD-1 giả; tệp này không phải test, chủ của nó cần xác nhận (xem §5 Q-P3).
- **Lõi:** không chạm. Không sửa `cau/*`. Gỡ `prod_session` khỏi Waiting chỉ là bỏ import và lời gọi trong `approve.py`.
- **Cách hiểu «dòng PROD»:** theo chốt của lead «phép kiểm áp theo cụm», Waiting coi dòng là PROD khi `b.cum === 'prod'`. Gồm build PROD và build PREPROD khi PREPROD uses = prod (`waiting_read` đã gắn `cum`, `cho_duyet.py:101`). Riêng route cũ `/duyet*` (Q-F) chỉ từ chối env PROD (xem AC-378, Q-P2).
- **Thứ tự:** AC-378 (không cần ai, làm đầu được ngay sau khi có `log_action(nguon=)` của vo AC-371; nếu AC-371 chưa xong thì tách phần Activity làm sau) → AC-376 (sau jenkins AC-359/360/373, setup AC-364, vo AC-369) → AC-377 (sau jenkins AC-374) → chốt AC-390.
  - Cả bốn AC cùng sửa `approve.py`, `cho.js`, `cho_duyet.py`, `cho_midnight.test.cjs`: làm **tuần tự**, không song song.
- **Cỡ cả gói (phần cho):** M. AC-376 M, AC-377 S–M, AC-378 S, AC-389 phần cho S, AC-390 phần cho S.

## 1. Hợp đồng Waiting đọc từ chủ khác (giả định khi lập plan)
Nếu chủ nguồn chốt tên khác, phiên LÀM đổi theo, không đổi ý.
- **C-PROD-1 của Jenkins:** đọc qua `cau.prod_access.view(ws)` (setup AC-364), lấy mục `nguon == "jenkins"`. Không gọi `client.prod_ready()` trực tiếp, đúng §3 PRD. `view()` không chặn: lần đầu ra `dang_kiem`.
- **Lỗi cụm PROD trong JSON của `waiting_read`** (jenkins AC-359/360): khoá riêng, giả định `loi["jenkins_prod"]`, tách khỏi `loi["jenkins"]` (nonprod). Thiếu token PROD không làm hỏng nonprod hay GitLab.
- **`quyen` theo build** (jenkins AC-374): mỗi build `cum == "prod"` có `quyen: {submit: true|false|null}`, `ly_do: {submit: "<câu>"}`. Build nonprod không có `quyen` (coi là không áp dụng).
- **Thành phần trang** (vo AC-369): `JIG.prodGate(src, quyen, "submit")` trả `{bat, ly_do, dich, note}`; biến thể cho ô chọn và nút thanh lô; `JIG.openSetup(dich)`; dòng lý do nối bằng `aria-describedby`, không chỉ `title`/`data-tip`.
- **Activity** (vo AC-371): `activity.log_action(..., nguon="jenkins")` tự điền `danh_tinh`; `write_res` trả `tu_choi` cho 401/403.
- **Xoá đệm khi lưu token** (setup AC-365): Waiting nghe `prod_access.forget`, hoặc tự đọc lại vì `view()` hết hạn sau 60 s/15 s. Waiting không giữ đệm C-PROD-1 riêng.

---

## AC-376 — Jenkins PROD chưa sẵn sàng: tắt dòng PROD, một dòng lỗi mỗi Project, số đếm không «?» (gộp AC-361) — cỡ M
**Phụ thuộc:** jenkins AC-359, AC-360 (khoá lỗi cụm PROD riêng; Waiting không chết khi thiếu token PROD), jenkins AC-373 (phép kiểm đăng ký vào `prod_access`), setup AC-364 (`prod_access.view`), vo AC-369 (`JIG.prodGate`, biến thể ô chọn và nút lô, `JIG.openSetup`). Đích `setup:prod:jenkins` cần setup AC-365 để cuộn tới dòng; thiếu thì vẫn mở Setup.

**Tệp:dòng sẽ đổi:**
- `man/cho/cau/board.py`
  - `:18` import thêm `prod_access` từ `cau`.
  - `:44-53` `split()`: tách lỗi cụm PROD (`loi["jenkins_prod"]`) ra trường `prod_loi` của phần Jenkins, **không** đưa vào `loi`. Mỗi lỗi mang `du_an`, `ten`, `cum: "prod"`.
  - `:89-106` `view()`:
    - gọi `prod_access.view(ws)` một lần, lấy mục jenkins → trả `prod: {trang_thai, ma, ly_do, sua, danh_tinh, luc}` ở mức workspace;
    - `prod_loi`: **một mục mỗi Project** dùng cụm PROD (Project có env PROD hoặc PREPROD uses = prod) khi C-PROD-1 khác `san_sang`/`khong_dung`; câu lấy từ C-PROD-1 (`Jenkins PROD: <ly_do>`), dự phòng bằng lỗi `jenkins_prod` của `waiting_read`. Gộp trùng theo `du_an`;
    - `chua_dat` (AC-268) giữ, nhưng khi C-PROD-1 có `ma == "chua_dat"` thì chỉ còn một dòng (không vẽ cả Not set lẫn `prod_loi`);
    - `:105` `dem`: «?» chỉ khi có lỗi trong `loi` (nonprod, GitLab). `prod_loi` không làm «?». Số đếm là số build đọc được (build PROD không đọc được thì không đếm).
- `man/cho/trang/cho.js`
  - `:42` `jobOf`: thêm `prodSide = b.cum === 'prod'`.
  - Thêm hàm `pick(j)` (gần `:42`): `j.duoc && (!j.prodSide || JIG.prodGate(DATA.prod, j.quyen, 'submit').bat)`. Mọi chỗ đang lọc `j.duoc` để chọn dùng `pick`: `:82` (tích sẵn build mới: dòng PROD tắt không được tích sẵn), `:329` (`can`), `:345` (chọn tất cả), `:364` (ô chọn của hàng).
  - `:92-95` `apply`: `jErr` chỉ xét lỗi nonprod. Lỗi cụm PROD: giữ build PROD cũ (từ `prev`) nhưng chúng đi qua `pick` nên tắt. Bỏ lỗi `prod_loi` khỏi nhánh giữ cả nguồn.
  - `:156-163` `problems('Jenkins')`: vẽ thêm `DATA.prod_loi` của Project đang hiện (lọc theo env đang chọn thuộc cụm PROD), dùng `JIG.prodNote` + nút Open Setup `data-setup="prod-jenkins"`; tên Project in đậm khi workspace nhiều Project (khuôn `:159`). Dòng `het_han|quyen|thieu|tu_choi` của lỗi nonprod giữ đích `connections`.
  - `:209` `wire`: `data-setup` đi qua `JIG.openSetup('setup:prod:jenkins')` khi giá trị bắt đầu bằng `prod-`; các giá trị khác giữ `goShell('#setup/…')`.
  - `:340-350` thanh lô: khi env đang chọn thuộc cụm PROD và C-PROD-1 khác `san_sang` thì Approve và Reject tắt với lý do bằng chữ (biến thể nút lô của AC-369; `dang_kiem` → «Checking access…»). Lý do hiện thành dòng chữ trên thanh, không chỉ `data-tip` (`:343`).
  - `:364` hàng PROD tắt: ô chọn `disabled` + `aria-describedby` trỏ tới dòng lý do ngắn trong `.ch-pnote` (`:366`).
- `man/cho/trang/cho.css`: lớp cho dòng lý do của hàng và thanh (`.ch-why`), dùng token màu sẵn có; không thêm màu mới.

**Test đơn vị:**
- `man/cho/tests/cho_duyet.py` §2 (sau `:197`), tên ca bắt đầu bằng `AC-376`:
  - `waiting_src.read` giả trả `loi: {"jenkins_prod": "JIG_LOI het_han …"}` + build nonprod + MR; `prod_access.view` giả trả jenkins `thieu`/`thieu_token`: `dem` là số, không «?»; `loi` rỗng; `prod_loi` đúng 1 mục cho Project; không có dòng GitLab.
  - Workspace 2 Project cùng dùng cụm PROD: `prod_loi` có 2 mục, mỗi Project 1 (F-4 của XÉT).
  - C-PROD-1 `chua_dat`: chỉ một dòng (không trùng với `chua_dat` cũ).
  - `prod_access.view` gọi một lần cho mỗi `board.view()`.
- `man/cho/tests/cho_midnight.test.cjs`, thêm `test('AC-376 …')` (cạnh `:435`):
  - DOC có build PROD và UAT, `prod: {trang_thai: 'thieu', sua: 'setup:prod:jenkins', ly_do: …}`, `prod_loi` một mục: ở env PROD ô chọn hàng `disabled`, chọn tất cả `disabled`, Approve/Reject `disabled` với lý do bằng chữ trong DOM (không chỉ `data-tip`); đúng một `.ch-loi` chứa «Jenkins PROD:»; có nút Open Setup, bấm thì shell nhận `#setup/prod-jenkins`; rail không «?».
  - `dang_kiem`: Approve tắt, có chữ «Checking access…».
  - `san_sang`: ô chọn hàng PROD bật (không làm hỏng ca `:435`).
  - Env UAT trong cùng DOC: chọn và Approve bình thường.
- `man/cho/tests/trang_thai.cjs:23`: build PROD thêm `quyen: {submit: true}`; DOC thêm `prod` `san_sang` để trạng thái P4 `jk-prod` (`:76`) giữ 1:1 với prototype.

**e2e Authority chạy ở TEST (Mac):** `tests/e2e_cho_midnight_wk.sh`, thêm **lượt 3**: Jenkins PROD có địa chỉ, `JENKINS_PROD_TOKEN` trống (skill giả `e2e_cho_midnight_gia.py` cho cụm PROD báo thiếu token):
- K11: env PROD: một `.ch-loi` «Jenkins PROD: …» + `[data-setup=prod-jenkins]`; `.ch-jrow [data-c]` của PROD `disabled`; `[data-apv]` `disabled`; số rail là số (không «?»); không có dòng «GitLab token is missing».
- K12: bấm Open Setup → hash shell `#setup/prod-jenkins`.
- Ảnh: `cum-prod-thieu-token.png`.
- **Authority thử ở TEST với Jenkins thật:** máy thiếu `JENKINS_PROD_TOKEN`, mở Waiting: đúng 1 dòng Jenkins PROD mỗi Project, nonprod và GitLab đọc bình thường; thêm token ở Setup › PROD access rồi Refresh: dòng mất, hàng PROD chọn được.

**receipt_cmd:** `python3 tools/bien_lai.py AC-376 man/cho/tests/cho_midnight.test.cjs man/cho/tests/cho_duyet.py`
**scope:** `["man/cho/", "tests/e2e_cho_midnight_wk.sh", "tests/e2e_cho_midnight_gia.py"]`
**units.toml:** ghi «gộp AC-361» ở `title`; AC-361 đánh dấu thay bằng AC-376.

---

## AC-377 — `quyen.submit` theo build: false thì không chọn được, null thì chọn được kèm «Permission not checked», POST kiểm lại, 403 thì học — cỡ S–M
**Phụ thuộc:** AC-376 (hàm `pick`, dòng lý do); jenkins AC-374 (trường `quyen`, `ly_do` trên build cụm PROD trong JSON của `waiting_read`; skill giả có `submitter`/`whoAmI`); vo AC-369 (ca `null` → bật kèm «Permission not checked»).

**Tệp:dòng sẽ đổi:**
- `man/cho/cau/board.py`
  - Thêm `learned: dict[str, dict[tuple[str, str], str]]` (Project → (url, id) → lý do), cạnh `cache` `:28`. Xoá trong `drop()` `:33-35` và khi C-PROD-1 đổi `luc`/danh tính (đổi token).
  - Thêm `learn_denied(code, url, id_input, ly_do)`: ghi vào `learned` rồi `forget(code, "jenkins")`.
  - `:52` `split()`: build có `(url, id)` trong `learned` → `quyen.submit = False`, `ly_do.submit` = câu đã học. Đè lên `null`/`true` của lượt đọc sau, vì `waiting_read` là tiến trình con không nhớ gì (nếu không, lần đọc kế tiếp lại bật dòng đó).
  - Nếu jenkins AC-374 cung cấp đệm học-403 dùng chung (ví dụ `client.learn_403`), dùng của jenkins và bỏ `learned`. Phiên LÀM hỏi plan jenkins trước.
- `man/cho/cau/approve.py`
  - `:157-160` `answer_waiting`, sau kiểm `duoc`: build `cum == "prod"` có `(b.get("quyen") or {}).get("submit") is False` → mục đó `{"loi": "<ly_do.submit> Nothing was sent."}`, không gửi. `null` thì gửi (Q-A). Áp cho cả proceed và abort.
  - Đè bằng `board.learned` trước khi kiểm (lượt đọc mới lúc POST không có phần học).
  - `:166-177` `send_answer`: `k["kieu"] == "quyen"` (403) → `board.learn_denied(du_an.code(), url, id, "Jenkins PROD refused this step for your account (403).")`; `het_han` (401) → `prod_access.forget("jenkins")` để C-PROD-1 kiểm lại ra `het_phien`. Chỉ với build cụm PROD.
- `man/cho/trang/cho.js`
  - `pick(j)` (từ AC-376): `JIG.prodGate(DATA.prod, j.quyen, 'submit')`. `false` → ô chọn tắt, lý do `ly_do.submit` hiện ngay cạnh hàng (`.ch-pnote` `:366`). `null` → ô chọn bật, chữ «Permission not checked» cạnh hàng.
  - `:82` tích sẵn: dòng `false` không tích sẵn; dòng `null` tích sẵn như dòng bật khác (theo FR-177 «build mới tích sẵn»). Nêu ở Q-P1 nếu Authority muốn `null` không tích sẵn.
  - Sau POST (`:405-413`): mục bị từ chối vì quyền thì hàng vẽ lại tắt ngay ở lượt đọc kế tiếp (cầu đã `forget`). Trang gọi `C.refresh` một lần khi `bad` có lỗi quyền.

**Test đơn vị:**
- `man/cho/tests/cho_duyet.py`, ca `AC-377`:
  - build X (`quyen.submit: True`), Y (`False`), Z (`None`), cùng env PROD, cụm prod. POST lô X, Y, Z gõ đúng «PROD»: X và Z gửi, Y trả lỗi và không gửi (kiểm `lam`). Cả với `abort` kèm lý do.
  - `send_answer` giả trả 403 (`runner.run` giả in `HTTP Error 403`) cho Z → `board.learned` có Z; lần `board.view()` sau Z có `quyen.submit is False` dù `waiting_src.read` vẫn trả `None`; POST Z lần hai không gửi.
  - 401 → `prod_access.forget("jenkins")` được gọi.
  - `board.drop` xoá `learned`.
- `man/cho/tests/cho_midnight.test.cjs`, `test('AC-377 …')`: DOC PROD `san_sang`, X true, Y false (lý do «Only release-approvers can approve this step.»), Z null: X, Z chọn được; Y `disabled`, lý do có trong DOM cạnh hàng Y, có `aria-describedby`; Z có chữ «Permission not checked»; chọn tất cả chỉ chọn X, Z; Reject cũng không gồm Y.

**e2e Authority chạy ở TEST:** `tests/e2e_cho_midnight_wk.sh` lượt 1, env PROD: skill giả trả 2 build PROD, #8 `submitter` có user, #9 `submitter` nhóm khác. K5 viết lại: #8 chọn được, #9 tắt kèm lý do; Approve #8 (gõ PROD, mã 1234) gửi `answer` bằng client cụm PROD; không có lời gọi `answer` cho #9.
- **Authority thử ở TEST với Jenkins thật:** một build PROD có `submitter` gồm mình, một build không gồm mình: build sau tắt, lý do nêu ai duyệt được. Đường đọc `submitter` không đọc được (ra `null`): dòng bật kèm «Permission not checked»; bấm Approve bị 403 → toast «… Nothing was approved.», dòng tắt sau Refresh, Activity có dòng 403 kèm danh tính.

**receipt_cmd:** `python3 tools/bien_lai.py AC-377 man/cho/tests/cho_midnight.test.cjs man/cho/tests/cho_duyet.py`
**scope:** `["man/cho/", "tests/e2e_cho_midnight_wk.sh", "tests/e2e_cho_midnight_gia.py"]`

---

## AC-378 — Bỏ gate phiên PROD ở Waiting; route cũ `/duyet*` từ chối build PROD (kèm phần Waiting của AC-389) — cỡ S
**Phụ thuộc:** không cần AC nào để bỏ gate (chỉ là xoá lời gọi; lõi AC-362 bỏ chặn ở server độc lập). Phần Activity (AC-389) cần vo AC-371 (`log_action(nguon=)`, `write_res` ra `tu_choi`). AC-371 chưa xong thì làm phần bỏ gate trước, phần Activity làm cùng AC-377. Setup AC-367 xoá `cau/prod_session.py` **sau** AC này.

**Tệp:dòng sẽ đổi:**
- `man/cho/cau/approve.py`
  - `:10` bỏ `prod_session` khỏi import.
  - `:48-50` `answer_build` (route cũ `/duyet`, `/duyet/tu-choi`, `/duyet/nhieu` không `hanh_dong`): thay gate bằng từ chối PROD theo Q-F:
    `if confirm.norm(b.get("env")) == "PROD": return {"loi": "Approve PROD builds on Waiting on me. Nothing was sent.", "url": url}`.
    Nonprod giữ nguyên đường cũ (gate, `duoc`).
  - `:141-143` `answer_waiting`: bỏ gate. Giữ `:137-140` (gõ env, `confirm.typed`), mã ở server (`confirm.CODE["/duyet/nhieu"] == "always"`), `:155` cùng env, `:157` `duoc`.
  - `:128` docstring: bỏ `can_phien_prod?`.
  - `:2`, `:121-122` comment: cập nhật (không còn «phiên PROD»).
  - **AC-389, phần Waiting:** `:169` `send_answer` và `:55` `answer_build` truyền `nguon="jenkins"` vào `activity.log_action` khi build `cum == "prod"` (gồm PREPROD trên cụm PROD). `write_res(rc, out)` đã chạy trước khi phân loại, nên lần 403 cũng ghi một dòng.
- `man/cho/__init__.py:2-4` docstring nếu còn nhắc phiên (hiện không nhắc; chỉ kiểm lại).
- `man/cho/trang/cho.js`: không có chỗ nào gọi `/phien-prod` hay đọc `can_phien_prod` (`rg` sạch ở commit này). Không sửa.

**Test đơn vị:**
- `man/cho/tests/cho_duyet.py:230-234` viết lại thành ca `AC-378`:
  - Không monkeypatch `approve.prod_session` nữa. Lô PROD gõ «PROD» (không có phiên nào): mục PROD được gửi (`lam` có #8).
  - Lô PROD có lẫn một mục UAT: mục UAT trả «This build is on UAT, not PROD. Nothing was sent.», không có trong `lam`.
  - Gõ sai «PROD»: `can_go_env == "PROD"`, không gửi.
  - Route cũ: `approve.answer_build(items, url_prod, …)` với build env PROD → lỗi «Approve PROD builds on Waiting on me», `runner.run` không được gọi; build UAT qua route cũ vẫn gửi (`goi` có `answer`).
  - `"prod_session" not in (G / "man/cho/cau/approve.py").read_text()`.
- AC-389: `send_answer` với build `cum: "prod"`, `runner.run` giả trả rc≠0 + `HTTP Error 403`: dòng cuối của Activity giả (`T / "tt.jsonl"`) có `danh_tinh` (giá trị giả của AC-371) và kết quả `tu_choi`. Build UAT: không có trường `nguon`.

**e2e Authority chạy ở TEST:** `tests/e2e_cho_midnight_wk.sh` lượt 1, K5A/K5B (`:67-72`, `:122-123`) viết lại: Approve PROD (gõ PROD, mã 1234) **đi qua**, `answer` gửi bằng client `https://jkp`, hàng rời, số rail giảm; không còn chuỗi «Production needs its own sign-in», không có `.pp-nut`. Câu mô tả đầu tệp `:3`, `:8` bỏ «FR-173 phiên PROD».
- **Authority thử ở TEST với Jenkins thật:** Approve một build PROD trên Waiting mà không bấm Sign in to PROD (nút không còn): đi qua khi token và quyền đủ; Activity có dòng approve kèm danh tính. Trang Jenkins 1.22 (nếu còn mở được) duyệt build PROD: bị từ chối với câu dẫn sang Waiting.

**receipt_cmd:** `python3 tools/bien_lai.py AC-378 man/cho/tests/cho_duyet.py`
**scope:** `["man/cho/", "tests/e2e_cho_midnight_wk.sh"]`

---

## AC-389 — Activity kèm danh tính, phần Waiting
Không có đơn vị riêng (PRD: mỗi chủ làm trong AC màn). Làm trong AC-378 như trên; ca 403 ở AC-377 kiểm lại dòng 403 có danh tính.
**Phụ thuộc:** vo AC-371. **Cỡ:** S.

---

## AC-390 — Test phiên PROD, phần Waiting — cỡ S
**Phụ thuộc:** AC-376, AC-377, AC-378 xong.

**Việc:**
- `man/cho/tests/cho_duyet.py:230-234`: đã viết lại ở AC-378. Bỏ chữ «phiên PROD» ở mô tả đầu tệp `:7`.
- `tests/e2e_cho_midnight_wk.sh`: đã viết lại ở AC-376/377/378 (lượt 1 K5, lượt 3 mới).
- `man/cho/tests/TESTS`: thêm `tests/e2e_cho_midnight_wk.sh`. Nếu bộ chạy `make test-man` không chạy được `.sh` cần Mac, ghi dòng này kèm chú thích «e2e, chỉ Mac» theo khuôn của chủ khác; phiên LÀM xem cách `TESTS` của màn khác khai e2e WK.
- Kiểm (không chạy, chỉ `rg`): `rg 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|Sign in to PROD' man/cho tests/e2e_cho_midnight_wk.sh tests/e2e_cho_midnight_gia.py tests/cho_toi.py tests/thay_doi.py` không còn kết quả.
- `tests/prod_session.py:74`, `:123`, `:152`, `:171`, `:263` (khẳng định gate của `approve.answer_build`): tệp do setup xoá ở AC-367. Waiting không giữ lại ca nào; ca tương đương đã nằm trong `cho_duyet.py` (AC-378).

**receipt_cmd:** `python3 tools/bien_lai.py AC-390 man/cho/tests/cho_duyet.py man/cho/tests/cho_midnight.test.cjs` (phần cho; AC-390 nhiều chủ, lead gộp biên lai).
**scope:** `["man/cho/tests/", "tests/e2e_cho_midnight_wk.sh"]`

---

## 5. Câu hỏi và việc cần chủ khác
- **Q-P1 (Authority, nhỏ):** dòng PROD có `quyen.submit = null` có tích sẵn khi build mới vào hàng chờ (như dòng bật khác) không? Plan: **có**, vì Q-A coi `null` là bật. Không tích sẵn thì đổi một điều kiện ở `cho.js:82`.
- **Q-P2 (lead):** route cũ `/duyet*` từ chối env PROD (đúng Q-F). PREPROD trên cụm PROD qua route cũ hôm nay không gõ env và không bị gate (gate chỉ xét env PROD). Có từ chối luôn cụm PROD ở route cũ không? Plan: **chỉ env PROD**, không đổi hành vi PREPROD.
- **Q-P3 (lead):** `tests/e2e_cho_midnight_gia.py` (skill Jenkins giả của e2e Waiting) mồ côi. Cho nhận sửa nó trong AC-376/377 (thêm thiếu token PROD, `submitter`), hay jenkins giữ vì nó là skill giả của `nguon/jenkins`?
- **jig-svc-jenkins (AC-359/360/374):** chốt tên khoá lỗi cụm PROD (`loi["jenkins_prod"]` là giả định) và khuôn `quyen`/`ly_do` trên build; cho biết có đệm học-403 dùng chung không (AC-377 dùng nếu có).
- **jig-svc-vo (AC-369, AC-371):** biến thể ô chọn và nút thanh lô của `prodGate` trả gì để Waiting gắn `disabled` + dòng lý do; `log_action(nguon=)` và `write_res` → `tu_choi`.
- **jig-svc-setup (AC-364/365):** `prod_access.view(ws)` gọi từ `man/cho/cau/board.py` (man nạp cau: hợp lệ theo `tests/ranh_gioi.py`); `forget("jenkins")` gọi được từ Waiting sau 401.

## Stack
Không đổi stack. Chỉ Python stdlib, JS ES module, `node --test`, bộ lái WebKit `tests/wk_tab.swift` sẵn có.
