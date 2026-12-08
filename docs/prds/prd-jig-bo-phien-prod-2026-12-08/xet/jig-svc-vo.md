# XÉT PRD bỏ phiên PROD — jig-svc-vo (Khung app)

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (d80cf54). Chỉ đọc mã, không sửa. Chốt của Authority (bỏ phiên, giữ về env thấp, đổi nguồn sang thời gian rảnh) là quyết định; dưới đây chỉ bàn cách làm và falsifier.

## Tóm tắt
| AC | Cỡ | Chạm chủ khác | Ghi chú chính |
|---|---|---|---|
| AC-365 | S | jig-svc-setup, jig-svc-secret phải gỡ trước hoặc cùng lúc | `secret.js:62,333-381` (trang 1.22 vẫn phục vụ qua `/secret?cu=1`) dùng `PROD_KHOA`, `hoiYeuCau`, `dsYeuCau` của chung.js; `setup.js:307,548-554`, `sm.js:371` dùng `window.PP`, `ppDangNhap`, `ppDangXuat`. Gỡ ở chung.js trước thì các trang đó ném ReferenceError |
| AC-366 | M | không (thêm vào `ui/jig.js`, `ui/ui.css`); 5 màn dùng | Nên làm. Hiện không có helper nào vẽ «nút tắt + lý do + đường sửa» |
| AC-367 | M | jig-svc-jenkins, -argo, -secret, -api viết phép kiểm; jig-svc-setup nhận đích `setup:prod:<nguon>` | Đề xuất bộ tổng hợp C-PROD-1 đặt ở `cau/connections.py` (của mình), các màn đăng ký phép kiểm, không chạm lõi |
| AC-368 | M | mọi màn ghi PROD truyền `nguon=`; không cần lõi | 403 không thể ghi ở lõi (cầu không thấy kết quả của nguồn); ghi qua một helper chung ở `cau/activity.py` |
| AC-369 | S | jig-svc-setup chuyển ô «Return to the lowest env» ra khỏi `prod_session.py` | Nguồn rảnh: mọi khung của cùng một cửa sổ, không gộp giữa các cửa sổ |
| AC-387 (phần vỏ) | S | jig-lead sửa `chu.toml` để nhận các tệp test vỏ | `e2e_dong_phien*` là SSH (AC-180, phiên SSH), không liên quan PROD: bỏ khỏi AC-387 |

---

## AC-365: gỡ chip, lệnh, toast, mã chết
**Chỗ sửa (của mình):**
- `ui/chung.js:150-152`: `PROD_KHOA`, `hoiYeuCau`, `dsYeuCau`.
- `ui/chung.js:189-236`: toàn khối PP. Riêng phần về env thấp `:231-235` thì giữ, viết lại theo AC-369.
- `ui/chung.js:80`, `:81` (`#pp-chip` trong bộ chọn gỡ), `:86`: lời gọi `window.ppVe`.
- `shell.html:43` (CSS `.tb-prod`), `:279-285` (`window.phienProd`), `:680-688` (chip và `docPP` gọi `/phien-prod` mỗi 30 s), `:687` (`phai.append(pp, …)`), `:1041-1043`, `:1052` (lệnh palette), `:1348` (nút trên dòng `phien_prod` của Connections), `:1267` (nhãn `prod-sign-in/out` trong `HD_TT`; xem AC-368 về dòng cũ).
- `cau/connections.py:77-94`, `:122-130`: thay bằng AC-367.

**Phụ thuộc (chủ khác phải gỡ trước hoặc cùng commit):**
- jig-svc-setup: `setup.js:307`, `:533`, `:548-554`, `:1050` (`vePhien`), `:1046` (đích `c-prod`), cùng `man/setup/cau/midnight.py:96-105`, `:620` (đọc `prod_session.IDLE_MIN`, `set_idle_return`).
- jig-svc-secret: `sm.js:371` (`ppDangNhap`); trang 1.22 `secret.js:62`, `:333-336`, `:369-381` dùng `PROD_KHOA`, `hoiYeuCau`, `dsYeuCau`.

**Falsifier cần sửa:**
- Thêm `window\.PP\b|ppDangNhap|ppDangXuat|ppLay|phienProd|/phien-prod|hoiYeuCau|dsYeuCau|PROD_KHOA` vào lệnh `rg`, và quét cả `man/*/trang`. Bỏ `ppVe`/`ppKhung` mà còn sót người gọi `ppDangNhap` thì falsifier hiện tại vẫn xanh.
- Thêm: «mở mọi màn và `/secret?cu=1` không có lỗi JS trong console».

## AC-366: thành phần nút ghi PROD dùng chung — NÊN LÀM
**Hiện có gì:**
- `JIG.guard` (`ui/jig.js:278-325`) là hộp xác nhận **sau khi bấm** (gõ env, mã, Touch ID). Nó không quyết nút có bật hay không.
- Design system có `.btn:disabled` (`ui/ui.css:69`), `.callout.err|warn|info` (`ui/ui.css:155-157`), `JIG.toast` có action (AC-331).
- Không có helper nào cho «tắt vì lý do X, sửa ở Y». Lớp khoá cũ `ppVe` là mã chết: nó tìm `input[data-ma]`, còn hộp Midnight dùng `data-c`.
- Mở Setup tại một mục hiện có **bốn cách khác nhau**:
  - `ui/cong-cu.js:44`: hash + `setTimeout` + `moO`;
  - `shell.html:651`: `jigSetup`, chờ iframe nạp;
  - `man/argo/trang/argo.js:386`: hash `#setup/<tab>`;
  - `ui/chung.js:88`: chỉ hash.

**Đề xuất API (ES module, `ui/jig.js`):**
```js
// Quyết định thuần, test được không cần DOM
JIG.prodGate(src /* C-PROD-1 | null */, quyen /* C-PROD-2 obj | undefined */, act /* 'build' | 'replay' | 'sync' | 'delete' | 'read' | 'write' | 'submit' | 'send' */)
  → { on: boolean, tt: 'dang_kiem'|'tat'|'bat', why: string, fix: 'setup:prod:<nguon>'|null, fixLabel: 'Open Setup'|'Sign in AWS' }
// Luật: src null / dang_kiem → tắt «Checking access…»; trạng thái ≠ san_sang → tắt, why = src.ly_do, fix = src.sua;
//       san_sang + quyen[act] === false → tắt, why = quyen.ly_do; quyen[act] == null → tắt «Permission not checked yet»; còn lại bật.
//       dang_kiem quá hạn (mặc định 20 s, luc cũ) → 'loi' «Access check timed out» + Retry.

// Vẽ (trả SafeHTML, như các helper khác)
JIG.prodNote(src, { retry })   // MỘT callout đầu vùng: Checking…/lý do + nút sửa; san_sang thì rỗng (hoặc dòng «as <danh_tinh>»)
JIG.prodBtn({ label, icon, kind, act, src, quyen, attrs })   // <button disabled aria-disabled aria-describedby=…> + <small class="pg-why"> khi lý do là của riêng mục
JIG.openSetup(dich)            // một đường duy nhất: top.chuyen('cai-dat') + jigSetup(w => w.moO(dich)); thay 4 cách đang có
```
Kèm thêm:
- Một bộ nghe click ở pha capture, gắn một lần: `[data-pg-fix]` → `openSetup`; nút có `data-pg-tat` thì chặn click/submit (lưới dự phòng khi màn vẽ lại mà lỡ bỏ `disabled`).
- CSS `.pg-why` (cỡ chữ `--fs-sm`, màu `--err-ink`), đánh mã lệch prototype là M-K12.

**Luật hiển thị:**
- Lý do của **nguồn** (thiếu token, 401) đặt ở **một** callout `prodNote` đầu vùng. Nút trỏ tới callout qua `aria-describedby`.
- Lý do của **mục** (job B không có Build) đặt inline cạnh nút của mục đó. Tránh trường hợp 50 dòng lặp cùng một câu «token rejected».
- Không dùng `title` làm nơi duy nhất chứa lý do: WebKit không hiện tooltip trên nút `disabled`, trình đọc màn hình không đọc nó. Prototype đang dùng `title` (`prototype.src.html:160`), là lệch có chủ đích.

**Nếu mỗi màn tự vẽ thì có rủi ro:**
1. Năm màn hiểu `dang_kiem`/`null` khác nhau. Chỉ cần một màn bật nút khi đang kiểm là vỡ D-78, «nút bật nghĩa là bấm là chạy được».
2. Năm câu chữ và năm kiểu nút sửa; đường mở Setup tăng từ 4 cách lên thêm nữa, và chỉ cách `jigSetup` chờ iframe nạp.
3. Lý do chỉ nằm trong `title`, nên không ai đọc được.
4. Màn vẽ lại hay sự kiện `input` (như `guard.ok()`) bật lại nút: không có lưới chặn chung.
5. Test DOM nhân năm lần, và lệch 1:1 với prototype ở từng màn.

**Falsifier cần sửa:**
- Đổi «tu_choi mà thiếu lý do» thành «tu_choi mà nút không có `aria-describedby` trỏ tới phần tử chứa `ly_do`, hoặc không có `[data-pg-fix="setup:prod:*"]` trong vùng».
- Thêm: `quyen.build === null` mà nút bật; `dang_kiem` quá 20 s mà vẫn «Checking…» không có Retry; bấm nút `data-pg-tat` (bỏ `disabled` bằng tay) mà handler của màn chạy.
- Thêm phần «các màn dùng thành phần»: `rg "prodGate|prodBtn" man/{jenkins,cho,argo,secret,api}/trang` thiếu một màn thì sai. Mục này kiểm ở AC của từng màn, không ở AC-366.

## AC-367: Connections «PROD n/m ready»
**Hiện tại:**
- `cau/connections.py:77-94`: `prod_rows` đọc `prod_session.view()`.
- `:122-127`: lúc mở app đã gọi kiểm Jenkins PROD (`setup_check("jenkins_prod")`, FR-122). Hôm nay đã có gọi mạng tới Jenkins PROD lúc mở app, mỗi 5 phút, chỉ khi app đang hiện.
- Shell gọi `/ket-noi?kiem=1` lúc mở, khi app hiện lại, và mỗi 5 phút (`shell.html:1335-1372`). App ẩn thì không gọi (`:1336`).

**Đề xuất nguồn (không chạm lõi):**
- `cau/connections.py` (đang là «trạng thái kết nối dùng chung», Setup đã import nó: `man/setup/cau/midnight.py:43,119,241`) giữ:
  - sổ đăng ký `PROD = {nguon: fn(check: bool, now: bool) -> C-PROD-1}`;
  - `register_prod(nguon, fn)`;
  - bộ nhớ đệm theo `(du_an, nguon)`;
  - hàm `prod_view(check, now) -> list[C-PROD-1]`.
- Mỗi chủ nguồn gọi `connections.register_prod(...)` trong `man/<màn>/cau/__init__.py`: Jenkins (AC-370), Argo (AC-376), Secrets/AWS (AC-379), API/Keycloak (AC-384). `routes.owners()` (`cau/routes.py:26-29`) nạp mọi màn lúc mở cầu, nên đăng ký xong trước request đầu. Cầu không import ngược vào man.
- Hộp PROD access của Setup (AC-364) gọi `connections.prod_view()`. Màn của nguồn đọc cùng bộ đệm, nên mở Jenkins PROD ngay sau Connections không gọi lại.
- Bộ đệm phải xoá khi lưu hay quên token. Setup đã làm vậy cho `state` ở `midnight.py:402-404`; thêm `connections.forget_prod(nguon)`.
- `/ket-noi` trả thêm một dòng `{"ma":"prod","ten":"PROD","chu":"PROD 2/4 ready","sua":"setup:prod","rieng":true, "nguon":[…]}`. Dòng `rieng` không làm đỏ hay vàng chỉ báo chung (giữ luật `headline`, `:97-98`). Persona Dev không có token PROD thì không bị báo đỏ cả app.
- Bấm dòng: `sua(r)` (`shell.html:1341`) gọi `moO('setup:prod')`. jig-svc-setup phải nhận đích này trong `MO_O`/`moO` (`setup.js:1039-1046`).

**D-71 và gọi mạng lúc mở app:**
- D-71 là «không tự **chọn** env PROD» (env, viền đỏ). Một phép kiểm chỉ đọc ở nền không đưa người dùng vào PROD, nên không trái chữ D-71.
- Về tinh thần «không chạm PROD khi chưa có ý», đề xuất:
  - **Jenkins PROD, Argo PROD:** kiểm ở nền theo nhịp 5 phút có sẵn, chỉ khi Project bật PROD (`du_an.py:317`) và máy có token. Chỉ là GET đọc, như hôm nay đã làm với Jenkins PROD.
  - **AWS PROD:** lúc mở app chỉ đọc hạn SSO trong cache (`sso_expiry`, `:39-46`), không mạng, giống `aws_row`. `sts` thật chỉ chạy khi mở Secrets ở PROD, mở hộp PROD access, hay bấm Check now.
  - **Keycloak PROD:** **không** kiểm ở nền. Mỗi lần kiểm là một password grant, tạo phiên và sự kiện đăng nhập ở IdP PROD, đọc `client_secret`. Trạng thái `chua_kiem` (đề nghị thêm vào C-PROD-1, hoặc dùng `dang_kiem` kèm `luc=0`) được tính vào m nhưng không vào n, nhãn «PROD 2/4 ready · 1 not checked».
  - **Không có token:** `thieu` ngay, không mạng. Persona Dev mở app không gọi gì tới PROD.

**Falsifier cần sửa:**
- Thêm: «mở app với Keycloak PROD đã cấu hình mà cầu gọi token endpoint của Keycloak PROD thì sai»; «app ẩn mà có phép kiểm PROD chạy thì sai»; «Project không bật PROD mà dòng PROD vẫn hiện thì sai»; «dòng PROD `tu_choi` làm chỉ báo chung đỏ thì sai».
- Câu «2 trên 4 sẵn sàng → PROD 2/4 ready» giữ nguyên. Cần thêm ca `khong_dung` (m=3 → «PROD 2/3 ready»).

## AC-368: Activity ghi danh tính và 403
**Hiện tại:**
- `log_action` (`cau/activity.py:41-56`) chỉ nhận `STATUS_FIELDS` (`:35`). `nguoi` là tài khoản macOS (`:47`).
- 23 chỗ gọi ở 10 tệp của 6 màn. Chỉ một phần đi qua `write_res` (`:59-60`), mà `write_res` chỉ trả `ok|loi|khong_ro`; `runner.classify` (`cau/runner.py:115-139`, lõi) đã phân được `het_han`/401 và `quyen`/403.

**403 ghi ở đâu:**
- **Không ghi được ở lõi.** `cau/server.py:_post` (`:111-135`) chỉ thấy request vào và câu trả lời của handler. Mã 401/403 nằm trong output của skill hay HTTP trong handler của màn. Hook `after_post` của `routes.collect` (`cau/routes.py:34`) cũng không biết nguồn, đích hay danh tính. Vì vậy không cần jig-svc-loi.
- **Một chỗ chung ở `cau/activity.py` (của mình):**
  - `write_res(rc, out, source)` trả thêm `"tu_choi"` khi `classify` ra `quyen` hoặc `het_han`. Ghi chú «HTTP 403/401» tự thêm vào `ghi_chu`.
  - `log_action(..., nguon="jenkins"|"argo"|"aws"|"keycloak"|"gitlab")`: activity tự điền `danh_tinh` từ bộ đệm C-PROD-1 của `connections` (AC-367), nên màn không phải tự mang danh tính đi.
  - Thêm `danh_tinh` vào `STATUS_FIELDS` và vào cột CSV (`:132-133`).
  - Shell (`shell.html:1267-1306`) vẽ «as <danh_tinh>» và nhãn `tu_choi`: «Refused (403)».
- **Mỗi màn phải** (chủ màn làm, trong AC của mình):
  1. truyền `nguon=` ở mọi `log_action` của PROD, và của PREPROD chạy trên cụm PROD (Argo);
  2. bảo đảm **đường lỗi** cũng ghi. Hiện có đường trả lỗi trước `log_action`, ví dụ `man/jenkins/cau/jenkins.py:403` tự phân `kieu`, `man/api/cau/api.py:74` dùng `ma_http`;
  3. dùng `write_res` hoặc truyền `ket_qua="tu_choi"`.
- **Danh tính không bao giờ là token:**
  - `danh_tinh` chỉ lấy từ trường tên mà phép kiểm đã tách ra: Jenkins `me.id`, Argo `userinfo.username`, `sts` Arn, Keycloak `preferred_username`.
  - `log_text` chỉ lọc dạng JWT (`:20`). Thêm lọc chuỗi hex hay base64 từ 24 ký tự trở lên, vì API token của Jenkins là hex 32-34 ký tự, không có dấu chấm.

**Dòng `prod-sign-in/out` cũ:**
- Nhật ký là chỉ-ghi-nối (FR-38). Bỏ hai kiểu khỏi `STATUS_KIND` thì `read_actions` (`:101`) **ẩn luôn dòng lịch sử**, tức mất vết kiểm toán.
- Đề xuất: ngừng **ghi** (hàm ghi nằm trong `prod_session.py`, xoá theo AC-363), nhưng giữ **đọc** với nhãn «Sign in to PROD (old)».
- Falsifier «còn kiểu prod-sign-in thì sai» sửa thành «có dòng `prod-sign-in` mới sinh sau bản này thì sai».

**Lỗi sẵn có (ngoài phạm vi, nên sửa cùng):**
- `STATUS_KIND` thiếu `reveal`, `compare-env`, `paste-fill` (Secrets) và `unapprove-mr`, `close-mr` (Git). Các dòng này được ghi rồi bị `read_actions` lọc mất, Activity không hiện.
- `argo-refresh` đã được jig-svc-argo đề nghị ở PRD argo-lo.

**Falsifier cần sửa:**
- Thêm: «Argo PREPROD trên cụm PROD bị 403 mà không có dòng kèm danh tính»; «dòng 401 (token hết hạn) không ghi»; «`danh_tinh` khớp regex token hex 32 ký tự».
- Câu «grep Activity thấy chuỗi token» cần nói rõ token giả dùng trong test là gì: Jenkins hex 34, JWT Argo, `client_secret` Keycloak.

## AC-369: về env thấp theo thời gian rảnh
**Hiện tại:**
- Mỗi khung (iframe) tự đếm `ppNghi` theo sự kiện `keydown`/`pointerdown`/`input`/`wheel` của chính nó (`ui/chung.js:235`).
- Chỉ khung đang hiện mới kiểm (`ppDangXem`, `:232`). Nhịp 30 s chỉ chạy khi `PP.ve_thap`, cờ lấy từ `/phien-prod` (`:207`, `:213`). Đang bận thì tính là có thao tác (AC-330, `:233`).
- Cài đặt nằm ở Setup › Security: `setup.js:314-315`, ô «Return to the lowest env when idle on PROD» và «Idle time» 5/15/…. Lưu qua `man/setup/cau/midnight.py:96-105,608-620` vào `prod_session.set_idle_return` và `prod_session.IDLE_MIN`, mà `prod_session.py` bị xoá theo AC-363.

**Nguồn «rảnh», đề xuất:**
- **Phạm vi một cửa sổ** (shell và mọi iframe của cửa sổ đó). PROD đã nhớ theo cửa sổ (`sessionStorage jig-env-prod`, AC-200), nên rảnh cũng tính theo cửa sổ.
- Mỗi khung báo lên `window.top.jigThaoTac()`, shell giữ một mốc. Như vậy thao tác ở topbar, bảng lệnh, Setup, hay ở một màn khác trong cùng cửa sổ đều tính.
- Khi người dùng sang màn UAT 20 phút rồi quay lại màn đang PROD, mốc cũ theo từng khung (như hiện nay) sẽ đá ngay ở nhịp 30 s đầu, dù người dùng vẫn đang làm việc. Đó là lỗi cần tránh.
- **Nhiều cửa sổ** (FR-137): mỗi cửa sổ tự đếm, không gộp.
- App ẩn hay Mac ngủ vẫn tính là rảnh. Mốc là `Date.now()`, nên nhịp đầu sau khi app hiện lại sẽ về env thấp: đúng ý.

**Cài đặt bật/tắt và mặc định (Q-1):**
- Giữ ô ở Setup › Security (jig-svc-setup), lưu ở tệp cài đặt của Setup (`midnight.py read()`/`idle_min`) thay cho `prod_session`.
- Trả về trang qua `/cai-dat/trang-thai` (của Setup) dưới dạng `nghi_prod: {bat, phut}`. chung.js đã đọc đường này lúc nạp (`gopTai`/`veThieu`, `:86-88`), nên không thêm request nào. Bỏ luôn request `/phien-prod` mà mỗi khung đang gọi lúc nạp và mỗi lần `focus`.
- **Mặc định:** đề nghị Authority chọn **bật**. Trước đây phiên PROD tự hết sau khoảng 1 giờ; bỏ phiên thì đây là chốt theo thời gian duy nhất còn lại. Nếu giữ tắt như `prod_session.py:94` thì câu chữ ở Setup (`setup.js:314`, «…and signs out…») cũng phải sửa vì không còn gì để sign out.

**Lệch prototype:**
- Prototype (`prototype.src.html:279`) có hộp «Idle on PROD … [Stay on PROD]», tức một cảnh báo trước khi chuyển. AC-369 không nói tới. Cần chốt: có cảnh báo (ví dụ 60 s trước, nút Stay on PROD) hay chuyển im như AC-330 hiện nay. Đề xuất: toast warn có action «Stay on PROD» lúc còn 1 phút, dùng `JIG.toast` của AC-331.

**Falsifier cần sửa:**
- Thêm: «thao tác ở màn khác cùng cửa sổ 20 phút rồi quay lại màn PROD mà bị đẩy về ngay thì sai»; «tắt ở Setup mà vẫn đẩy về thì sai»; «trang còn gọi `/phien-prod` thì sai».
- Câu «khi bật» trong falsifier đầu cần nói rõ mặc định.

## AC-387: test mồ côi (phần Khung và các tệp được nêu)
| Tệp | Làm gì | Ai giữ |
|---|---|---|
| `tests/phien_prod.test.cjs` (14 test) | **Xoá 10:** FR-101 `:60`, `:74`, `:83`, `:90`, `:105`, `:119`, `:133`; AC-329 `:146`, `:162`, `:182`. **Viết lại 3** theo AC-369: `:195` idle, `:207` bận, `:230` `jigDangDo` ném lỗi, đổi nguồn cờ từ `/phien-prod` sang `nghi_prod` và thêm ca nhiều khung. **Đổi 1:** `:239` (sources) thành test âm của AC-365. Đổi tên thành `tests/khung_prod.test.cjs`, thêm test DOM của AC-366 | jig-svc-vo |
| `tests/ws_nap.cjs` | Giữ. Chỉ bỏ nhánh giả `/phien-prod` (`:51`). Là khung thử chung của `ws_khung.test.cjs`, `ws_cua_so.test.cjs` (shell) | jig-svc-vo |
| `tests/ws_trang.test.cjs` | Giữ (test workspace FR-131, AC-200 của chung.js). Bỏ giả `/phien-prod` (`:91`), viết lại ca `:289` (đang giả `co:true` phiên PROD) | jig-svc-vo |
| `tests/e2e_pp_toast_wk.sh` | Xoá phần AC-329. Phần đo AC-332 (`.check:disabled`, `.selbar`) chuyển sang e2e mới của AC-366 (`tests/e2e_khung_prod_wk.sh`: mở Jenkins PROD với Jenkins giả 401, thấy callout, nút tắt, Open Setup tới đúng dòng) | jig-svc-vo |
| `tests/e2e_prod_wk.sh`, `tests/e2e_prod_wk.js` | Kịch bản Secrets PROD (Fetch, Fill, Push). Viết lại phần «không phiên thì bị chặn» thành «sts giả rc≠0 thì Fetch tắt kèm Sign in AWS» (AC-379) | jig-svc-secret |
| `tests/e2e_dong_phien.cjs`, `.sh`, `_mac.sh` | **Không thuộc PRD này.** Đây là AC-180, Disconnect phiên **SSH**, không có `can_phien_prod`. Bỏ khỏi danh sách AC-387 | jig-svc-ssh (nhận chủ, không sửa) |

Thêm ngoài danh sách của PRD:
- `tests/khung_midnight.test.cjs:111` chỉ có chữ «PROD session needed» trong toast thử, vô hại; có thể đổi chữ.
- `tests/ket_noi.test.cjs` (Connections) cần ca «PROD n/m ready».
- Các tệp `ws_khung`, `ws_cua_so`, `ket_noi`, `khung_midnight`, `dom_gia.cjs` hiện cũng báo MỒ CÔI theo `chu.py ai`, dù `units.toml` có scope chứa chúng. jig-lead thêm mẫu `tests/{ws_*,khung_*,ket_noi*,phien_prod*,dom_gia}*` vào phần jig-svc-vo trong `.shield/chu.toml`. `units.toml` AC-329 và AC-330 (`:2547-2566`) phải được đánh dấu thôi dùng hoặc trỏ sang tệp mới.

## Câu hỏi cho Authority / jig-lead
- **Q-1** (AC-369): mặc định bật hay tắt? Đề nghị bật (lý do ở trên). Có cảnh báo «Stay on PROD» như prototype không?
- **Q-3** (AC-367): Keycloak PROD không kiểm ở nền lúc mở app, chỉ kiểm khi mở API PROD, hộp PROD access hay Check now. Nhận trạng thái thêm `chua_kiem` trong C-PROD-1?
- **Q-4** (AC-368): giữ đọc dòng `prod-sign-in/out` cũ trong Activity (không ghi mới)?
- **Q-5** (AC-366): đặt C-PROD-1 `sua` theo khuôn `setup:prod:<nguon>`, cùng `JIG.openSetup()` là đường duy nhất mở Setup. jig-svc-setup nhận đích này trong `moO`.
- **Q-6:** thứ tự. AC-366 và sổ đăng ký AC-367 phải xong trước AC-370/376/379/384 (các màn dùng chúng). AC-365 đi sau hoặc cùng AC-363 (Setup) và Secrets gỡ `sm.js:371`, `secret.js`.
