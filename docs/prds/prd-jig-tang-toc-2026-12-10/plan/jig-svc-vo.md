# Plan jig-svc-vo: AC-509, AC-510 (Khung) — 2026-12-10

Mã gốc của plan: `shell.html` trên `origin/perf/tang-toc-2026-12-08` (Nhóm 1, PR #16). So với main 7b71290 chỉ lệch từ :529 (+2 dòng của AC-460). Mọi `shell.html:n` dưới đây là số dòng Nhóm 1.
Q1-7 (SSH nạp ngay) và Q1-8 (chấp nhận trạng thái đang nạp, không thêm chỉ báo) đã chốt 2026-12-10, nên plan không thêm thành phần giao diện nào.
Test nền (main): `node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs` 83/83 xanh.

## Thứ tự và phụ thuộc
- Sau khi PR #16 merge và nhánh rebase (prd §7). Không chờ AC nào khác của PRD này. AC-501 (lõi, e2e Mac) nên vào trước khi chạy e2e của hai AC này.
- Làm AC-509 rồi tới AC-510: AC-510 dựa vào việc khung chưa nạp được nạp ở `napKhung`, và giả định Secrets, API, Setup có thể ở trạng thái chưa nạp.
- PRD bỏ phiên PROD: `jigMoSetup` (AC-369) phải gọi `window.jigSetup`. Làm trước hay sau AC-509 đều được, AC vào sau giữ ràng buộc này. AC-368 gỡ `pp.onclick` (:684), dòng đó đã đi qua `jigSetup` nên không xung đột nghĩa.
- Chỉ báo tác vụ (AC-470): `jigDangDo` tính cả tác vụ, nên `doCua` thấy tác vụ và khung có tác vụ được giữ. Không phụ thuộc thứ tự.
- Không chạm lõi. Không cần chủ khác. Không đổi stack.

## Đo trước (D-110)
Script đo mới `tests/do_khung_nap.cjs`, chạy bằng `node tests/do_khung_nap.cjs`. Nó dùng khung thử `tests/ws_nap.cjs` (chạy trọn script của shell trên DOM giả) và in JSON gồm:
- `mo`: các khung có `src` lúc mở app;
- `doi_da`: các khung nạp lại khi đổi Project (đứng ở Secrets, đã mở Git, API, Setup);
- `doi_ws`: tương tự khi đổi Workspace;
- `ssh`: số lần SSH nạp lại sau hai lần đổi.

Số đo trước, ĐO 2026-12-10 bằng nguyên mẫu của script này trên main:
- `mo` = `ct jk sm ap cd ssh`, tức 6 khung, 7 tài liệu tính cả shell.
- `doi_da` = `ct jk gt sm ap cd`, tức 6 khung (Argo chưa mở; đã mở thì 7).
- Byte HTML lúc mở app: 1,34 MB (ĐO byte ở XÉT).
- Số đo sau ghi vào `do.md` (AC-517).

## AC-509 (FR-274, M) — Secrets, API, Setup nạp khi mở lần đầu
**Sửa**
- `shell.html:285-286`:
  - `LUOI = ['/git', '/argo', '/secret', '/api', '/cai-dat']`;
  - sửa chú thích FR-126 thành: Waiting, Jenkins, SSH nạp ngay (Q1-7).
  - Dòng dựng iframe ở :707 đã đọc `LUOI` nên không sửa.
- `shell.html:1039` `moSetup`: đổi thành `denCongCu('cai-dat'); window.jigSetup((w) => w.moDau && (w.moDau(), true))`.
- `shell.html:1343` `sua`: đổi thành `dong(false); chuyen('cai-dat'); window.jigSetup((w) => w.moO && (w.moO(r.sua), true))`.
- Bỏ không sửa:
  - `jigSetup` (:651) đã chờ `load` khi trang chưa có hàm. Khung chưa nạp có `contentWindow` là about:blank, nên `lam` trả sai rồi chờ `load`; `napKhung` trong `chuyen` gán `src` trước đó.
  - `nap()` (:467) với khung chưa nạp chỉ đổi `data-src`.
  - `doCua` của khung chưa nạp trả rỗng, nên không tính là việc dở.
- `ui/cong-cu.js:44 moSetupO`: mã chết. Gỡ ở AC-369 (PRD bỏ phiên PROD), không gỡ ở AC này.

**Test receipt** (tệp chứa chuỗi `AC-509`)
- `tests/ws_khung.test.cjs`: thêm các ca sau.
  - `AC-509 mở app ở #jenkins: chỉ ct, jk, ssh có src; gt ar sm ap cd còn data-src`.
  - `AC-509 đổi Project khi Secrets chưa mở: data-src mang Project mới, mở Secrets nạp đúng một lần`.
  - `AC-509 ⌘, khi Setup chưa nạp: moDau gọi sau load` (bắn `taiXong('cd')`, kiểm `moDau` được gọi đúng một lần).
- `tests/ket_noi.test.cjs`:
  - ca `AC-509 Fix in Setup khi Setup chưa nạp: moO(<mục>) gọi sau load`;
  - khung giả của ca :24-25 cần thêm `window.jigSetup` (đoạn FR-104 chạy với `window = {}`), hoặc stub `jigSetup` gọi `lam(cd.contentWindow, cd)`. Ca :57 giữ nguyên ý.
- `tests/khung_proto.test.cjs:227`: regex FB:124 đang ghim nguyên văn `moSetup`, nên sửa regex theo dòng mới và giữ ý «vào phần tử đầu».
- Các ca cũ sẽ đổi vì `sm ap cd` không còn nạp lúc mở. Sửa chuỗi mong đợi, giữ ý:
  - `tests/ws_cua_so.test.cjs:22, :49, :70`: `'ct jk sm ap cd'` → chỉ khung đã nạp.
  - `tests/ws_khung.test.cjs:194`.
  - `tests/ws_cua_so.test.cjs:138` (cửa sổ phụ, giữ nguyên).
  - Có ca cũ cần Secrets/API/Setup đã nạp thì gọi `t.ctx.chuyen('secret')` ở đầu ca. Không nới khẳng định.
- Lệnh: `node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs tests/ket_noi.test.cjs tests/khung_proto.test.cjs && node tests/do_khung_nap.cjs`

**Falsifier đo** (`do_khung_nap.cjs` thoát mã ≠ 0 khi sai)
- `mo` khác `ct jk ssh`.
- Gỡ `/secret`, `/api` hay `/cai-dat` khỏi `LUOI` thì ca AC-509 đỏ.
- Trả `moSetup`/`sua` về gọi thẳng thì ca ⌘, và Fix in Setup đỏ.

**e2e** (phiên khác chạy, phiên LÀM chỉ viết)
- Viết `tests/e2e_khung_nap_wk.sh`: WebKit Mac, theo khuôn `e2e_pp_toast_wk.sh`, kịch bản JS trong heredoc, CONG riêng 8495.
- Mở app ở `#jenkins`, rồi đếm `performance.getEntriesByType('navigation'|'resource')` của mọi khung. Sai nếu:
  - có hơn 4 tài liệu;
  - có request `/setup/*` hay `/api/*` (trừ `/cai-dat/trang-thai`);
  - mở API lần đầu mà không đúng 1 `/api/trang` + 1 `/api/bien`;
  - ⌘, hay Connections › Fix in Setup lúc Setup chưa nạp mà không tới đúng mục.
- Chạy kèm `tests/e2e_ws_wk.sh` (AC-205 :125 đọc `data-src`, hợp với nạp lười).

**Scope đơn vị** (`.shield/units.toml`)
```
id = "AC-509"; chu = "jig-svc-vo"; fr = ["FR-274", "FR-126"]
scope = ["shell.html", "tests/ws_khung.test.cjs", "tests/ws_cua_so.test.cjs", "tests/ket_noi.test.cjs", "tests/khung_proto.test.cjs", "tests/ws_nap.cjs", "tests/do_khung_nap.cjs", "tests/e2e_khung_nap_wk.sh", "docs/prds/prd-jig-tang-toc-2026-12-10/prd.md"]
receipt_cmd = "node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs tests/ket_noi.test.cjs tests/khung_proto.test.cjs && node tests/do_khung_nap.cjs"
falsifier = "mở app ở Jenkins mà khung nào ngoài Waiting, Jenkins, SSH có tài liệu, hay có request /setup/* (trừ /cai-dat/trang-thai) hoặc /api/*; ⌘, hay Fix in Setup lúc Setup chưa nạp mà không tới đúng mục; đổi Project trước khi mở Secrets mà Secrets nạp Project cũ"
needs = ["machine"]
```
- Cỡ M.

## AC-510 (FR-274, M) — đổi Project/Workspace chỉ nạp lại màn đang hiện, Waiting, Jenkins
**Sửa** (mọi chỗ trong `shell.html`)
- Thêm hàm `tha(k, f)` cạnh `nap` (:465-472). Hàm này đưa khung ẩn về trạng thái chưa nạp:
  - `KH` ghi `{url, da: daCua, ws: wsCua, giu: false, dangNap: false}`;
  - `f.setAttribute('data-src', duongKhung(TRANG[k]))`;
  - `f.src = 'about:blank'`.
  - `load` của about:blank đi vào `daNap`, gặp `chuaNap` nên thoát, nên không có vòng lặp.
  - Tài liệu cũ bị gỡ nên `maKhap` (ui/chung.js:130) không còn gửi request mang header Project cũ.
- Thêm luật chọn chung, `capKhung` và `napMoi` cùng dùng: một khung lệch được xử lý theo một trong ba cách.
  - **Nạp lại** (`nap`) khi `k ∈ {ct, jk}`, hoặc khung là của màn đích.
  - **Giữ** (đường `giu` sẵn có) khi `doCua(f)` khác rỗng.
  - **Trả về** (`tha`) trong các trường hợp còn lại.
  - Setup với `caSetup` sai vẫn không đụng, như nay.
- `napMoi` (:601) nhận thêm `dich` (tên màn), áp luật trên, và giữ `buoc` cho ct/jk/đích:
  - khi chưa có workspace, `lech()` không thấy đổi Project, nên phải ép như :642;
  - với khung khác, `buoc` nghĩa là trả về kể cả khi `lech()` sai.
- `doi` (:602-626): tính màn đích trước `napMoi`.
  - Hiện :625 tính đích sau. Đưa biểu thức `[muc && …, wsNho(k.dang.ma).cong_cu].find(moDuoc) || dauHien()` lên một biến, truyền cho `napMoi`, rồi `sang(dich, true)`.
  - Lý do: màn đích bị trả về trước rồi được nạp lại thì đếm 2 lần, và đứng ở Secrets mà đổi sang Git thì thành 4 khung.
- `doiDa` (:628-644): `dich = document.body.dataset.man`. Các nhánh `hoi === false` ở :604, :632 cũng truyền `dich`.
- `capKhung` (:485-489, đổi từ Setup hay cửa sổ khác): áp cùng luật với `dich = document.body.dataset.man`.
- SSH ngoài `TRANG` nên không đổi.
- `jigNapLai` (:491, Setup gọi): không đổi ở AC này. Nó nạp lại theo danh sách Setup đưa và không đổi header, nên không thuộc falsifier. Ghi vào «để sau».
- `chuyen` → `capMan` → `napKhung` sẵn có nạp khung đã bị trả về khi mở, theo Project mới. Không sửa.
- Q1-8: lần mở đầu màn ẩn sau khi đổi Project thấy trạng thái đang nạp của trang. Không thêm chỉ báo.

**Test receipt** (tệp chứa chuỗi `AC-510`)
- `tests/ws_cua_so.test.cjs`:
  - ca `AC-510 đứng ở Secrets (đã mở Git, API, Setup) đổi Project: nạp lại đúng ct jk sm; gt ap cd về data-src mang Project mới; mở API nạp một lần với Project mới`;
  - ca `AC-510 chưa có workspace, đổi Project rồi mở API: không còn tài liệu cũ, data-src mang địa chỉ mới`;
  - ca `AC-510 đổi Workspace từ Secrets sang màn nhớ Git: ≤ 3 khung nạp, Git nạp đúng một lần`;
  - ca `AC-510 khung ẩn có việc dở (doi khác rỗng) được giữ và báo như nay`. Ca AC-205 :96 vẫn phải xanh nguyên văn.
  - ca `AC-510 hai lần đổi Project: SSH nạp 0 lần`.
  - Sửa các ca cũ có khẳng định «nạp lại đủ khung», giữ ý FR-133 (màn khác không mất chỗ đang xem nếu có việc dở). Danh sách ca:
    - `tests/ws_khung.test.cjs:194` (AC-198): `'ct jk gt sm ap cd'` → `'ct jk ap'` (đích là api) cộng khẳng định `gt sm cd` về `data-src`.
    - `tests/ws_cua_so.test.cjs:22, :45-50, :62-66` (jigNapLai, giữ nguyên), `:67-70`, `:218`, `:231`.
- `tests/ws_nap.cjs` (khung thử): `khungUrl` ưu tiên `_cw.den` nên sau `tha` rồi `napKhung` vẫn trả địa chỉ cũ. Sửa: setter `src` của iframe xoá `_cw.den`, và gán `src = 'about:blank'` không đếm `nap`. Chỉ đổi khung thử, không nới khẳng định.
- `tests/do_khung_nap.cjs`: thêm phần đếm `doi_da`, `doi_ws`, `ssh`, và kiểm `maKhap` giả.
  - Sau khi đổi, bắn POST trên mọi khung còn tài liệu. Nếu có request mang `X-Jig-Project` cũ thì sai.
  - Kiểm này thực hiện ở mức shell: khung ẩn phải không còn tài liệu, tức `data-src` có mặt.
- Lệnh: `node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs && node tests/do_khung_nap.cjs`

**Falsifier đo**
- `doi_da` có hơn 3 khung.
- `doi_ws` có hơn 3 khung.
- Khung ẩn không việc dở mà không có `data-src`.
- `ssh` khác 0.
- Gỡ `tha` (trả về `nap` cũ) thì `doi_da` = 6 và ca AC-510 đỏ.

**e2e** (phiên khác chạy)
- Mở rộng `tests/e2e_khung_nap_wk.sh` của AC-509: đứng ở Secrets, mở Git, API, Setup, rồi đổi Project hai lần (Bảng lệnh Switch project to …). Sai nếu:
  - có hơn 3 navigation;
  - `/ssh` nạp lại, hoặc tab terminal mất;
  - mở API thấy Project cũ;
  - có request mang `X-Jig-Project` cũ sau khi đổi.
- Chạy kèm `tests/e2e_ws_wk.sh` (SM-WC1, AC-205).

**Biên nhận phải chạy lại** (lead): sửa `ws_khung` và `ws_cua_so` là sửa test biên nhận của các AC cũ, nên chạy lại `receipt_cmd` của:
- **AC-198**: `node --test tests/ws_khung.test.cjs`;
- **AC-205**: `node --test tests/ws_cua_so.test.cjs tests/gop_jenkins.test.cjs && python3 tools/bien_lai.py FR-133 man/git/tests/git_midnight.test.cjs`;
- cùng các AC dùng chung hai tệp: AC-200 (`ws_khung` + `ws_trang`), AC-204 (`pham_vi.py` + `ws_cua_so`), AC-208 (`ws_app` + `ws_cua_so`).
- Tiêu đề và falsifier của AC-205 («đổi Project làm màn khác nạp lại, mất bộ lọc hay chỗ đang xem») vẫn đúng. Khung ẩn không việc dở được trả về thay vì nạp lại; chỗ đang xem của khung ẩn không việc dở mất như hôm nay (hôm nay nó bị nạp lại). Lead xem có cần ghi chú FR-133 trong prd workspace hay không. Ý tôi: không cần, vì hành vi người dùng thấy không đổi.

**Scope đơn vị**
```
id = "AC-510"; chu = "jig-svc-vo"; fr = ["FR-274", "FR-133"]
scope = ["shell.html", "tests/ws_khung.test.cjs", "tests/ws_cua_so.test.cjs", "tests/ws_nap.cjs", "tests/do_khung_nap.cjs", "tests/e2e_khung_nap_wk.sh", "docs/prds/prd-jig-tang-toc-2026-12-10/prd.md"]
receipt_cmd = "node --test tests/ws_khung.test.cjs tests/ws_cua_so.test.cjs && node tests/do_khung_nap.cjs"
falsifier = "đổi Project hay Workspace mà > 3 khung nạp lại; khung ẩn không việc dở còn tài liệu của Project cũ (gửi được request mang X-Jig-Project cũ); mở Secrets hay API sau đó thấy Project cũ; SSH nạp lại hay mất tab sau hai lần đổi; khung có việc dở không được giữ"
needs = ["machine"]
```
- Cỡ M.

## pham-vi.md (docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md)
Không cần khai dòng nào. AC-509/510 chỉ đổi trạng thái JS của shell (map `KH` đã có) và không thêm luồng, tiến trình, bộ nhớ hay đường mới ở cầu. Q1-6 đã chốt không xoay vòng, nên không có dòng cho `cau/activity.py`.

## Việc cho lead
- `tests/ws_nap.cjs`, `ket_noi.test.cjs`, `khung_proto.test.cjs` báo MỒ CÔI theo chu.py. Cần thêm mẫu vào `.shield/chu.toml` để chúng thuộc jig-svc-vo.
- Hai AC cùng sửa `shell.html` và `ws_cua_so`, nên làm lần lượt, không song song.

## Đổi stack
Không.

## Để sau
- `jigNapLai` áp cùng luật trả về.
- PV-3 `maKhap` (prd §6).
