# Plan phần Khung (jig-svc-vo): PRD chỉ báo tác vụ, 2026-12-11

**Mã gốc của số dòng.** Mọi `tệp:dòng` dưới đây lấy trên `feat/bo-phien-prod-2026-12-08` @3ffdc3c. Nhánh đó đã chứa PR #16 (perf): `shell.html`, `cau/activity.py`, `cau/connections.py` trùng với `origin/perf/tang-toc-2026-12-08` ở mọi chỗ plan này chạm. Nhánh đó **chưa** có các AC của vo trong PRD bỏ phiên PROD (AC-368..AC-372). Các AC này sẽ dời số dòng ở `shell.html`, `ui/jig.js`, `ui/chung.js`, `cau/activity.py`, `cau/connections.py`. Vì vậy mỗi chỗ sửa ghi kèm tên hàm hoặc mốc chữ, để phiên LÀM tìm lại sau khi rebase.

**Hợp đồng dùng:** `xet/jig-svc-vo.md` «Vòng 2» (JIG.task) và `xet/jig-svc-loi.md` «§5.1 bản sửa». Khuôn `id` theo PRD: `^[a-z0-9][a-z0-9-]{7,63}$`. Trang sinh 16 ký tự `[a-z0-9]`, khớp cả khuôn PRD lẫn `^[a-z0-9]{8,40}$` của vòng 2.

**Stack:** không đổi. JS và CSS thuần, Python stdlib, `node --test` + `tests/dom_gia.cjs` + `t.mock.timers` (`apis: ['setInterval','setTimeout','Date']`). Không dùng jsdom hay `performance.now()`.

## 0. Thứ tự và phụ thuộc chung

| Thứ tự | AC | Cỡ | Chờ trong PRD này | Chờ PRD khác |
|---|---|---|---|---|
| 1 | AC-485 (prototype thêm rail warn, bỏ phương án b) | S | — | — |
| 2 | AC-470 `JIG.task` | M+ | Q1 (xong) | rebase sau PR #16 và PR #17. Nếu AC-369 và AC-368 (bo-phien-prod) đã vào thì càng tốt; không bắt buộc (xem §AC-470 «Va chạm») |
| 3 | AC-471 rail `.chay`, `.tre`, `.rail-tip` | M | AC-470; Authority duyệt khung rail warn của AC-485 | AC-509, AC-510 (tăng tốc Nhóm 2) cùng `shell.html`: đi nối tiếp, không song song |
| 4 | AC-472 dải topbar | M | AC-471 | AC-368 (gỡ chip PROD ở dòng `phai.append`) |
| 5 | AC-473 reduce và Calm | S | AC-471, AC-472 | — |
| 6 | AC-476 Cancel (gồm Cancel trong hộp, Q-S7) | M+ | AC-470, AC-472. Hợp đồng AC-474 (test dùng cầu giả, không chờ lõi merge) | — |
| 7 | AC-486 cầu của Khung | S+ | **AC-474 đã vào** (`runner.HUY_TRUOC`, `HUY_DO`, `cancelled()`, `task("")`) | **AC-371** (cùng `write_res` và `HD_KQ`), **AC-356, AC-370** (cùng `cau/connections.py`): AC-486 đi sau cả ba |

- AC-470 mở khoá 8 màn (AC-477..AC-484): màn bọc được `JIG.task` và viết test bằng `tests/tac_vu_gia.cjs` trước khi cầu huỷ được.
- AC-471, AC-472, AC-473, AC-476 cùng một khối shell mới và cùng khối CSS cuối `ui/ui.css`, nên làm nối tiếp. AC-486 khác tệp nên chạy song song được với AC-471..AC-476, khi AC-474 đã vào.
- **e2e:** PRD §5 chỉ đòi unit hay DOM. Đề xuất **một** e2e WebKit tuỳ chọn, viết ở AC-476: `tests/e2e_tac_vu_wk.sh`, CONG 8493. Phiên khác chạy sau khi AC-474 và một màn (đề xuất API, AC-482) đã vào. Đo trên cầu thật: rail có `.chay` sau 1 s, dải sau 8 s, Cancel trả trong 2 s, tiến trình con chết. Lead quyết có cần không. Nếu không cần thì bỏ, không AC nào của vo phụ thuộc nó.

---

## AC-485 (FR-262, cổng Q1, S): prototype thêm khung rail warn

**Sửa** (chỉ tài liệu, không đụng mã app)
- `docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/prototype.src.html`, các chỗ sửa:
  - Khối M-K13 (`:11-42`): thêm `.rail-item.chay.tre>.tv-vong` (viền `--warn`, đầu vòng `--warn`). Dưới reduce và `.st-calm` thì chấm tĩnh `background:var(--warn)`.
  - Bỏ `.tv-dai.tv-noi` và `.tv-dai.tv-noi>.btn` (`:31-32`). Q-V1 đã chốt (a), nên luật này không chép vào app.
  - Thêm khung mới «4c · Rail warn» vào mảng khung (khoảng `:209`): đang xem Argo, không có dải. Jenkins có `han` 120, đã 140 s, nên rail có `.chay.tre`. Tip cố định «Jenkins — Triggering 4 builds · No answer after 140 s». SSH có tác vụ `huyDuoc:false` cũng `.tre`, để thấy warn ở màn không có dải.
  - Hàm vẽ rail của prototype (quanh `:186`): thêm lớp `tre` khi `giay > han + 15`.
  - Khung 9 (`:226-230`): chỉ giữ pane (a) «Rail only». Bỏ pane (b).
- Dựng lại: `python3 docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py`, ra `prototype.html`.
- Chụp lại (cách chụp ghi trong trí nhớ vo): `anh/4c-rail-warn.png`, `anh/4d-rail-warn-calm.png`. Thay `anh/9-ssh-qv1.png` bằng ảnh chỉ còn (a).

**Test receipt:** không có (cổng Q1). Lead ghi `receipt_cmd` là lệnh dựng (assert không còn placeholder):
- `python3 docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py`

**units.toml**
```toml
[[unit]]
id = "AC-485"
type = "AC"
fr = ["FR-262"]
chu = "jig-svc-vo"
title = "Prototype M-K13: rail hai màn chạy, dải, warn, rail warn (Q1-a), Cancel, reduced-motion; SSH chỉ rail (Q-V1 a)"
scope = ["docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/prototype.src.html", "docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py", "docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/prototype.html", "docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/anh/*"]
receipt_cmd = "python3 docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py"
falsifier = "prototype không có khung rail warn (.chay.tre) hay còn dải nổi SSH (.tv-noi); Authority chưa duyệt khung rail warn"
```
- Cỡ **S**. Phụ thuộc: không. Phải xong và được Authority duyệt hình rail warn **trước** AC-471.

---

## AC-470 (FR-260, D-100, D-105, M+): `JIG.task`, `jigTasks`, `jigDangDo` gộp tác vụ

**Sửa**
- `ui/jig.js:404` (sau `sleep`, trong đối tượng `JIG`): thêm `task(nhan, fn, opts)`. Đặt ở đây, không đặt gần `toast` (`:216-239`), để không va AC-369 (`prodGate…` thêm sau `toast`).
  - `opts = {han=300, nguon='', lo, baoHuy=true, huyDuoc=true, chan=true}`.
  - `t = {id, signal, get, post, fetch, tien, huy}`:
    - `id` là 16 ký tự base36, lấy từ `crypto.getRandomValues`; không có `crypto` thì dùng `Math.random`.
    - `t.get(path, {du_an})` và `t.post(path, body, {du_an})` gọi `JIG.get/post` với `{signal, task:id, du_an}`.
    - `t.fetch(url, opts)` chép `opts.headers` (object hay `Headers`), thêm `X-Jig-Task` và `signal`. Bị abort thì trả `new Response(JSON kết quả huỷ, {status:200})`, không reject.
    - `t.tien(n, tong)` ghi tiến độ lô và báo shell.
  - Sổ tác vụ của trang là một `Map` id → `{id, nhan, nguon, luc, han, huyDuoc, chan, n, tong, ctrl, dung}`. Bọc `fn` trong `try/finally`: `fn` ném hay trả thì gỡ khỏi sổ và báo shell, rồi ném lại hoặc trả đúng kết quả của `fn`.
  - Hộp phủ (V8, đã sửa theo Q-S7, xem «Câu chủ khác hỏi»): mỗi tác vụ ghi `muc = shade` lúc khai. `jigTasks()` chỉ bỏ tác vụ có `shade > muc`, tức là có hộp mở **đè lên** tác vụ, ví dụ hộp mã hay Touch ID. Đồng hồ chỉ dừng trong khoảng đó: `shadeOn` ghi mốc, `shadeOff` cộng phần chênh vào `luc` của tác vụ có `muc < shade` cũ. Tác vụ khai bên trong `JIG.modal` hay `drawer` (`muc ≥ 1`) vẫn hiện và vẫn đếm giây.
  - Báo shell: `shellCall('jigTaskDoi', W)` mỗi lần sổ đổi (thêm, gỡ, `tien`, hộp mở hay đóng).
- `ui/jig.js:420-422` `get`, `post`: thêm tham số cuối không bắt buộc `{signal, task, du_an}`.
  - `task` có thì thêm header `X-Jig-Task`; `du_an` có thì thêm `X-Jig-Project` (cùng khuôn `daDau` của `chung.js:250`).
  - `AbortError` thì trả kết quả huỷ phía trang:
    - GET: `{huy:true,kieu:'huy',loi:'Cancelled.'}`;
    - POST: thêm `khong_ro:true` và câu Q-L2 có `<nguon>`.
  - Lỗi mạng khác vẫn trả `{loi:'Jig cannot be reached.'}`. Gọi theo chữ ký cũ thì hành vi không đổi.
- `ui/jig.js:494` `W.jigDangDo`: trả `[def.busy(), ...tác vụ có chan!==false → '<nhãn> (still running)']` nối bằng `'; '`.
- `ui/jig.js` (cạnh `:494`, trong `mount`; thêm một bản ngoài `mount` để trang chưa mount vẫn có): `W.jigTasks()` trả mảng sạch `[{id,nhan,nguon,luc,han,huyDuoc,chan,n,tong}]`. `W.jigTaskHuy(id)` để AC-476 điền; ở AC-470 chỉ đặt `t.huy` và `abort`. Cả hai có khi trang chạy không có shell (DOM test của màn).
- `ui/jig.js:139` `pagehide`: thêm việc xoá sổ và báo shell rỗng (`jigTaskDoi`), như cách đang tắt `jigNen`.
- `ui/chung.js:251-252` `layDa(ma,duong,t)`, `guiDa(ma,duong,than,t)`: thêm `t` cuối; có `t` thì gọi `t.fetch` thay `fetch`. `gopDoc` (`:254`) không đổi.
- Chữ hộp hỏi (Q-V2): «discards what you have not saved» đổi thành «discards unsaved or running work» ở hai chỗ:
  - `shell.html:592` `hoiDo`;
  - `ui/chung.js:55` `hoiBoDo`.
- `ui/README.md`: mục «Tác vụ (`JIG.task`)» gồm hợp đồng, luật bọc từng lượt gọi cầu (không bọc hộp), danh sách «không khai» (poll, `?nen=1`, SSE, pty, Sign in AWS, dò profile, ngăn kéo MR), cờ `chan:false` chỉ cho chờ trình duyệt đăng nhập (Q1-b), cách xét `r.huy` trước `r.loi`.
- `tests/tac_vu_gia.cjs` (mới, Q1-k): `cauGia({tre, tra})` dựng fetch giả.
  - Ghi mọi lời gọi cùng header.
  - Trả trễ theo đồng hồ giả.
  - Hiểu `POST /tac-vu/huy {id}`: request đang treo cùng `id` trả `{huy:true,kieu:'huy',…,xong,tong}`, và ghi bia mộ cho request tới sau (`chua_gui:true`).
  - Tuỳ chọn `khongTra` để giả cầu chết.

**Test receipt** `tests/khung_tac_vu.test.cjs` (mới; import `ui/jig.js` trên DOM giả như `tests/khung_midnight.test.cjs:15-31`). Tên ca chứa `AC-470`:
1. `JIG.task` trả đúng kết quả `fn`; `jigTasks()` có một phần tử lúc chạy; `fn` ném thì `jigTasks()` rỗng và lỗi được ném lại.
2. `t.id` khớp `/^[a-z0-9][a-z0-9-]{7,63}$/` và `/^[a-z0-9]{8,40}$/`; hai tác vụ có hai `id` khác nhau.
3. `t.post('/x',{}, {du_an:'pay'})` thì fetch giả thấy cả `X-Jig-Project: pay` lẫn `X-Jig-Task`. `guiDa('pay','/x',{},t)` và `layDa('pay','/x',t)` mang `X-Jig-Task` (nạp `ui/chung.js` bằng `vm`).
4. Abort: `t.fetch` không reject và trả Response JSON có `huy`; `t.post` trả object có `huy`, `khong_ro` và `loi`; `JIG.post` bị abort không trả «Jig cannot be reached.».
5. `jigDangDo()` có «(still running)» khi chạy; `chan:false` thì không có.
6. V5: khung SSH giả có `jigDangDo()` khác rỗng mà `hoiDo('Switching project')` vẫn gọi `confirm`, thì sai (chạy đoạn `hoiDo` của shell).
7. V8: `fn` mở `JIG.confirm` 10 s rồi `t.post` 2 s. Trong lúc hộp mở `jigTasks()` khác rỗng thì sai; sau đó tuổi tác vụ ≥ 8 s thì sai.
7b. Q-S7: tác vụ khai **trong** `JIG.modal` đang mở (`muc=1`). `jigTasks()` rỗng trong lúc modal mở, hay tuổi không tăng, thì sai. Thêm một `JIG.confirm` đè lên modal thì tác vụ đó ẩn, và hiện lại khi confirm đóng.
8. `JIG.poller` có `run` kéo 3 s thì `jigTasks()` rỗng suốt 3 s (vế poller của AC-471 đặt ở đây vì thuộc trang).
9. `pagehide` thì shell giả nhận `jigTaskDoi` với sổ rỗng.

Test cũ phải sửa theo chữ hộp hỏi mới (cùng commit):
- `tests/ws_khung.test.cjs:209` (ca FR-130);
- `tests/ws_trang.test.cjs:332` (ca AC-197).

Chạy lại biên nhận của các AC có ca trong hai tệp đó (AC-197, AC-198, AC-200, AC-204, AC-205, AC-208).

Lệnh:
- `python3 tools/bien_lai.py AC-470 tests/khung_tac_vu.test.cjs`
- `node --test tests/ws_khung.test.cjs tests/ws_trang.test.cjs tests/khung_midnight.test.cjs`

**units.toml**
```toml
[[unit]]
id = "AC-470"
type = "AC"
fr = ["FR-260"]
chu = "jig-svc-vo"
title = "JIG.task(nhan, fn, opts): t.id/get/post/fetch/tien/huy, jigTasks, jigDangDo gộp tác vụ (chan), dừng đồng hồ khi có hộp; tests/tac_vu_gia.cjs cho màn"
scope = ["ui/jig.js", "ui/chung.js", "ui/README.md", "shell.html", "tests/khung_tac_vu.test.cjs", "tests/tac_vu_gia.cjs", "tests/ws_khung.test.cjs", "tests/ws_trang.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-470 tests/khung_tac_vu.test.cjs"
falsifier = "fn ném lỗi mà jigTasks() còn phần tử; t.id sai khuôn lõi; t.post {du_an} thiếu X-Jig-Project hay X-Jig-Task; abort làm t.fetch reject hay JIG.post trả «Jig cannot be reached.»; hộp xác nhận mở mà tác vụ vẫn đếm giây"
```
- **chu.toml** (lead): thêm `tests/tac_vu_gia.cjs` và `tests/khung_tac_vu.test.cjs` vào `tep` của jig-svc-vo cùng lúc khai đơn vị (Q1-k; khai sớm thì chu.py báo MẪU RỖNG).
- **Va chạm**
  - AC-369 (bo-phien-prod) thêm vào cùng đối tượng `JIG` sau `toast`; khối `task` đặt sau `sleep` nên chỉ va khi trùng ngữ cảnh 3 dòng.
  - AC-368 gỡ khối PP `ui/chung.js:189-236`; chỗ sửa ở `:55` và `:251-252` nằm ngoài khối đó.
  - AC-372 (idle PROD theo cửa sổ, `jigBan`) cần tính tác vụ đang chạy là «bận». Nếu AC-372 vào trước, `jigBan` phải hỏi `jigDangDo` hay sổ tác vụ của shell (AC-471); ghi trong commit AC-471.
  - AC-510 (Nhóm 2) «giữ khung lệch khi `doCua(f)` khác rỗng»: tác vụ `chan` giờ làm khung được giữ, đúng ý Q-V2. Tác vụ `chan:false` (Setup) thì khung bị trả về và tác vụ mất khỏi rail, đúng Q1-b.
- Cỡ **M+**.

---

## AC-471 (FR-261, Q1-a, M): rail `.chay`, `.tre`, tip cố định

**Sửa**
- `shell.html`: khối IIFE mới `// ── FR-260..264: chỉ báo tác vụ` đặt **trước** `// ── FR-104` (`:1326`). Đặt sau thì `tests/ket_noi.test.cjs:9` (cắt shell từ mốc FR-104 tới `</script>` cuối) sẽ chạy cả khối này.
  - `window.jigTaskDoi(w)`: lấy màn từ `w.frameElement.closest('section.man').id` (cùng cách `jigFull`, `:701`), đọc `w.jigTasks()`, cập nhật `Map` màn → tác vụ.
  - Nhịp 1 Hz chỉ chạy khi có tác vụ; hết tác vụ thì `clearInterval`. Tuổi tính bằng `Date.now()`.
  - Rail của màn có tác vụ > 1 s nhận lớp `chay` và phần tử `<span class="tv-vong">` (phần tử thật, không pseudo).
  - Quá `han`+15 s thì thêm lớp `tre`.
  - Tip: shell giữ tip gốc ở `data-tip-goc`, rồi ghi `data-tip` mới «<Màn> — <nhãn> · N s», hay «… · No answer after N s» khi `tre`. Có nhiều tác vụ thì lấy tác vụ lâu nhất, thêm «+n».
  - `aria-label` thêm «running: <nhãn>» (hay «no answer yet»). Hết tác vụ thì trả lại tip và nhãn gốc.
  - Không đụng `.dang`, `.on` (`:270`).
  - `.rail-tip` cố định (M-K13): shell vẽ một `div.rail-tip` cạnh mục rail đang rê hay focus. Nghe `pointerover`, `focusin` của `.rail`; cập nhật mỗi nhịp.
  - Tên màn của tip: dùng `NHAN` của khối topbar (`:673`). Đưa `NHAN` ra phạm vi chung hoặc chép một bản; chọn bản chép để khỏi đụng khối topbar mà AC-368 cũng sửa.
- `ui/ui.css`: cuối `@layer ui` (trước `}` ở `:247`), chép nguyên khối M-K13 của prototype (sau AC-485). Gồm:
  - `.rail-item>.tv-vong`;
  - `html.rail-icon …`;
  - `.rail [data-tip]:hover::after{content:none}`;
  - `.rail-tip`;
  - `.rail-item.chay.tre>.tv-vong`.

  Thêm ghi chú lệch **M-K13** vào đầu tệp (`:4`, cạnh M-K12 của AC-369).
- Nếu AC-372 đã vào: `jigBan` hỏi thêm `window.jigTaskCo()` (shell có tác vụ `chan` đang chạy).

**Test receipt** `tests/khung_tac_vu.test.cjs`. Chạy khối shell mới bằng `new Function(...)` như `tests/ket_noi.test.cjs:9-28`, với khung giả có `contentWindow.jigTasks` và `frameElement.closest`. Tên ca chứa `AC-471`:
1. Đồng hồ giả, bước 100 ms: tác vụ 300 ms mà có bước nào `.rail-item[data-man=git]` có `chay`, thì sai.
2. Tác vụ 1,5 s: ở 1,1 s có `chay` và `.tv-vong`; tip có «Approving 3 MRs» và «1 s».
3. Màn đang xem giữ `.dang` và `.on` khi màn khác có `chay`; `.chay` không bao giờ thay `.dang`.
4. `han` 10: ở 24 s có `tre` thì sai; ở 26 s không có `tre` thì sai; tip có «No answer after 26 s».
5. Hai tác vụ cùng màn thì tip có «+1»; hết tác vụ thì `data-tip` trở về «GitLab ⌘4», mất `.tv-vong`, `aria-label` trở về gốc.
6. Không có tác vụ thì không có `setInterval` nào đang chạy (đếm bằng mock).
7. Test đọc `ui/ui.css`: có `.rail [data-tip]:hover::after{content:none}` và `.rail-tip{position:fixed`.

Lệnh:
- `python3 tools/bien_lai.py AC-471 tests/khung_tac_vu.test.cjs`
- `node --test tests/ket_noi.test.cjs tests/khung_proto.test.cjs` (không vỡ)

**units.toml**
```toml
[[unit]]
id = "AC-471"
type = "AC"
fr = ["FR-261"]
chu = "jig-svc-vo"
title = "Rail: .chay sau 1 s với vòng, tip «Màn — nhãn · N s» (+n), aria-label; .tre khi quá han+15 s (Q1-a); .rail-tip cố định (M-K13); .dang không đổi"
scope = ["shell.html", "ui/ui.css", "tests/khung_tac_vu.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-471 tests/khung_tac_vu.test.cjs"
falsifier = "tác vụ 300 ms mà có bước 100 ms nào rail có chay; màn đang xem mất .dang; han 10 mà ở 26 s không có tre hay ở 24 s đã có; tip không có nhãn và giây"
```
- Phụ thuộc: AC-470; AC-485 đã duyệt. Đi nối tiếp với AC-509/AC-510 (cùng `shell.html`, khác khối). Cỡ **M**.

---

## AC-472 (FR-262, D-101, M): dải topbar

**Sửa**
- `shell.html`, khối FR-260..264 (AC-471):
  - Dải `#tb-tv` (`.tv-dai`) gồm `.tv-vong`, `.tv-chu` «<nhãn>[ · k of n] · waiting for <nguon> · N s» (không có `nguon` thì «waiting for an answer») và nút Cancel (`.btn sm`; ẩn khi `huyDuoc:false`).
  - Gắn bằng `phai.prepend` vào `#tb-phai` (`:158`). Không sửa dòng `phai.append(pp, …)` (`:689`), là chỗ AC-368 gỡ `pp`.
  - Chỉ hiện khi **màn đang xem** (`document.body.dataset.man`) có tác vụ ≥ 8 s.
  - `chuyen` sang màn khác thì gỡ dải: nghe trong `jigTaskDoi` và trong nhịp, so `dataset.man`.
  - Quá `han`+15 s thì thêm lớp `warn`, chữ đổi thành «<nhãn> · No answer after N s — Jig is still waiting». Cancel vẫn còn.
  - Xong thì `jigTaskDoi` báo, dải gỡ ngay, không chờ nhịp.
  - Màn SSH (`full-view`) không có topbar nên không có dải (Q-V1 a); không vẽ `.tv-noi`.
- `ui/ui.css`: phần `.tv-dai`, `.tv-dai>.tv-vong`, `.tv-chu`, `.tv-dai>.btn`, `.tv-dai.warn` của khối M-K13 (không chép `.tv-noi`).

**Test receipt** `tests/khung_tac_vu.test.cjs`. Tên ca chứa `AC-472`:
1. Đồng hồ giả: ở 7,9 s không có `#tb-tv`; ở 10 s chữ có «10 s» (falsifier PRD: không có số ≥ 9 thì sai); `#tb-tv` đứng trước nút Connections.
2. `han` 90: ở 106 s có `.warn` và «No answer after 106 s»; ở 104 s chưa có.
3. Trang báo xong (`jigTaskDoi` với sổ rỗng) thì `#tb-tv` mất **mà không cần tick** đồng hồ.
4. Tác vụ ở màn khác ≥ 8 s thì không có `#tb-tv`. Chuyển sang màn đó thì có ngay ở nhịp kế.
5. `huyDuoc:false` thì dải không có nút Cancel.
6. `body.full-view` (SSH) thì không có `#tb-tv`.

Lệnh: `python3 tools/bien_lai.py AC-472 tests/khung_tac_vu.test.cjs`

**units.toml**
```toml
[[unit]]
id = "AC-472"
type = "AC"
fr = ["FR-262"]
chu = "jig-svc-vo"
title = "Dải topbar #tb-tv: màn đang xem có tác vụ ≥ 8 s, giây tăng 1 Hz, warn khi quá han+15 s, gỡ ngay khi xong; màn khác và SSH không có dải"
scope = ["shell.html", "ui/ui.css", "tests/khung_tac_vu.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-472 tests/khung_tac_vu.test.cjs"
falsifier = "ở 10 s chữ dải không có số ≥ 9; quá han+15 s không có lớp warn; xong mà dải còn tới nhịp sau; tác vụ ở màn khác mà có dải"
```
- Phụ thuộc: AC-471. AC-368 nên vào trước (dòng `:689`), không bắt buộc. Cỡ **M**.

---

## AC-473 (FR-264, S): reduced-motion và Calm

**Sửa**
- `ui/ui.css`: phần reduce và Calm của khối M-K13. Có `@media (prefers-reduced-motion:reduce){… .tv-vong{animation:none!important; …chấm…}}`, `.st-calm …`, và `.tre` thành chấm `--warn`.
  - Bẫy đã ghi trong trí nhớ: luật chung `:26` là `*{animation-duration:1ms!important}` trong `@layer ui`. Khối mới phải nằm **trong** `@layer ui` và dùng `animation:none!important` với selector cụ thể hơn `*`.
- `shell.html:7` (script đầu trang) và `gdRail` (`:320-335`): đặt `html.st-calm` theo `jig-giao-dien.motion==='calm'` lúc nạp. `storage` (`:335`, đã nghe `jig-giao-dien`) gọi lại `gdRail` nên tự cập nhật.
  - Luật CSS viết `.st-calm …`, không gắn `body`, để khớp cả `html.st-calm` của shell lẫn `body.st-calm` của trang (`ui/jig.js:497`).
- Giây vẫn đếm: JS không đọc Calm hay reduce.

**Test receipt** `tests/khung_tac_vu.test.cjs`. Tên ca chứa `AC-473`:
1. Đọc `ui/ui.css`: trong `@media (prefers-reduced-motion:reduce)` và dưới `.st-calm` có luật cho `.tv-vong` mang `animation:none` (có `!important`), cho cả `.rail-item>.tv-vong`, `.tv-dai>.tv-vong` và `.tre`. Chỉ có `animation-duration` thì sai. Khối nằm trong `@layer ui`.
2. DOM: kho có `jig-giao-dien={"motion":"calm"}` thì sau khi chạy script đầu và `gdRail`, `html` có `st-calm`; bắn sự kiện `storage` đổi về `full` thì mất `st-calm`.
3. Bật Calm, tác vụ 12 s: chữ dải tăng từ «12 s» lên «13 s» sau một tick.

Lệnh: `python3 tools/bien_lai.py AC-473 tests/khung_tac_vu.test.cjs`

**units.toml**
```toml
[[unit]]
id = "AC-473"
type = "AC"
fr = ["FR-264"]
chu = "jig-svc-vo"
title = "Reduced-motion và Calm: .tv-vong (cả .tre) animation:none thành chấm tĩnh trong @layer ui; shell đặt html.st-calm lúc nạp và khi storage; giây vẫn đếm"
scope = ["ui/ui.css", "shell.html", "tests/khung_tac_vu.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-473 tests/khung_tac_vu.test.cjs"
falsifier = "dưới reduce hay .st-calm mà .tv-vong không có animation:none; motion calm mà shell không có html.st-calm lúc nạp hay khi storage; Calm làm giây ngừng đếm"
```
- Phụ thuộc: AC-471, AC-472 (có `.tv-dai`). Cỡ **S**. Hình đứng yên chỉ kiểm bằng mắt ở prototype (AC-485).

---

## AC-476 (FR-263, D-102, M): Cancel

**Sửa**
- `ui/jig.js` khối `task` (AC-470): viết đủ `W.jigTaskHuy(id)`.
  1. Đặt `t.huy=true`, báo shell (nút thành «Cancelling…», disabled).
  2. Gửi `POST /tac-vu/huy {id}` bằng fetch gốc, không mang signal của tác vụ.
  3. Không abort ngay: chờ fetch của tác vụ tự trả.
  4. Quá `CHO_HUY=1500 ms` từ lúc bấm, hoặc POST huỷ hỏng, thì mới `ctrl.abort()`.
  5. Gọi hai lần chỉ gửi một POST.
  - `huyDuoc:false` thì `jigTaskHuy` không làm gì.
- `ui/jig.js` khối `task`, báo kết quả (V3). Khi `fn` xong mà kết quả `r && r.huy` và `baoHuy!==false`, gọi `JIG.toast(…, 'info')`:
  - không có `lo`: «Cancelled.»;
  - có `lo` thì lấy `n` từ `r.xong ?? t.n` và `tong` từ `r.tong ?? t.tong`: «Cancelled. k of n <many> were already <done>.» (k=1 thì «was»; k=0 thì «Cancelled. No <many> were <done>.»);
  - `r.khong_ro` thì thêm câu Q-L2 «<nguon> may already have done it. Check <nguon> before trying again.».
  - Kết quả thường (cầu đã xong trước khi Cancel tới) thì **không** toast, dù `t.huy` là true.
- `shell.html` khối FR-260..264: nút Cancel của `#tb-tv` gọi `w.jigTaskHuy(id)` trên đúng khung của tác vụ. Nút đổi chữ thành «Cancelling…», disabled.
- `ui/README.md`: thứ tự huỷ; cách màn có lô ở trang dùng `if (t.huy) break` và `t.tien`; `fn` trả kết quả huỷ của cầu hay `{huy:true}` khi tự break.

**Test receipt** `tests/khung_tac_vu.test.cjs` (dùng `tests/tac_vu_gia.cjs`). Tên ca chứa `AC-476`:
1. Cầu giả: bấm Cancel thì POST `/tac-vu/huy {id}` có thứ tự trước abort; `id` đúng là `X-Jig-Task` của request treo.
2. Cầu giả trả `{huy:true,xong:2,tong:5}` 200 ms sau POST huỷ: `signal.aborted` là true thì sai; toast `info` không có «2 of 5 MRs were already approved» thì sai.
3. Cầu giả không trả: 1,6 s sau chưa abort thì sai. Kết quả `t.post` có `huy` và `khong_ro`; toast không phải `err`.
4. Từ lúc bấm tới lúc dải mất ≤ 2 s đồng hồ giả (FR-263).
5. Cầu giả trả kết quả thường sau khi đã bấm Cancel: có toast «Cancelled» thì sai; dải vẫn mất.
6. Bấm Cancel hai lần chỉ có một POST `/tac-vu/huy`.
7. Header: request của tác vụ thiếu `X-Jig-Project` khi trang có Project (bọc `chung.js:14`) thì sai.
8. `jigTasks()` và `jigTaskHuy` dùng được khi không có shell (`window.top === window`).

Lệnh: `python3 tools/bien_lai.py AC-476 tests/khung_tac_vu.test.cjs`

e2e tuỳ chọn (§0): `tests/e2e_tac_vu_wk.sh`. Phiên LÀM chỉ viết; phiên khác chạy trên Mac sau AC-474 và AC-482.

**units.toml**
```toml
[[unit]]
id = "AC-476"
type = "AC"
fr = ["FR-263"]
chu = "jig-svc-vo"
title = "Cancel: POST /tac-vu/huy trước, abort sau 1,5 s; toast Cancelled theo r.huy (k of n, khong_ro), không toast khi cầu đã xong; nút Cancelling…"
scope = ["ui/jig.js", "ui/README.md", "shell.html", "tests/khung_tac_vu.test.cjs", "tests/tac_vu_gia.cjs", "tests/e2e_tac_vu_wk.sh"]
receipt_cmd = "python3 tools/bien_lai.py AC-476 tests/khung_tac_vu.test.cjs"
falsifier = "POST /tac-vu/huy đi sau abort; cầu trả {huy,xong,tong} trong 1,5 s mà fetch vẫn bị abort hay toast thiếu «k of n»; cầu chết mà 1,6 s chưa abort; cầu đã xong mà vẫn toast Cancelled; thiếu X-Jig-Project"
```
- Phụ thuộc: AC-470, AC-472; hợp đồng AC-474 (`/tac-vu/huy`, khuôn kết quả). Cỡ **M**.

---

## AC-486 (D-104, FR-266, S+): cầu của Khung không ghi sai khi bị huỷ

**Sửa**
- `cau/activity.py:60-61` `write_res`: xét `rc` **trước** `classify`, vì `classify` trả `kieu:"huy"` cho cả 130 và 131.
  - `rc==runner.HUY_TRUOC` (130) thì trả `"huy"`.
  - `rc==runner.HUY_DO` (131) thì trả `"khong_ro"`.
  - Sau đó mới tới nhánh `tu_choi` của AC-371 và luật cũ.
- `shell.html:1270` `HD_KQ`: thêm `huy: 'Cancelled'`.
- `shell.html:1299`: lớp của `huy` là trung tính (`kq j-hieu`, không `nang`).
- `cau/connections.py:179-193` `_check`: ngay sau `runner.run`, nếu `rc in (HUY_TRUOC, HUY_DO)` hay `runner.cancelled()` thì trả `{huy:True,kieu:'huy',loi:'Cancelled.'}`. Phải trả trước khi đọc JSON; hôm nay ca này rơi vào «Token is missing or was rejected.» ở `:186`.
- `cau/connections.py:149-170` `setup_check`:
  - `k.get('huy')` thì **không** `note()`, nên `state` và `checked_at` giữ nguyên.
  - Người chờ ké (`not mine`, `:159-161`) nhận `kq` có `huy` thì tự gọi lại `_check(item)` một lần, chạy như người làm chính: không vào `busy` lần hai, rồi `note` kết quả của mình.
  - `try_token` (`:173-176`) trả nguyên kết quả huỷ.
- `cau/project.py:109-124` `rescan`: sau `scan_code` (`:117`), nếu `runner.cancelled()` thì trả `{huy:True,kieu:'huy',loi:'Cancelled. Nothing was changed.'}`.
  - Kiểm này phải đứng **trước** kiểm `k.get("loi")`, vì `scan_code` bị giết vẫn trả phần repo đã xong mà không có `loi`.
  - Không `store_khuon`, không `log_event`.
- `cau/project.py:312-333` `sm_done`: sau mỗi `aws.run_sm` (`:317`, `:326`), nếu `runner.cancelled()` thì trả kết quả huỷ.
  - Không ghi `aws.measured[env]` (`:319` hôm nay ghi `set()` khi không khớp, tức là xoá profile đã đo).
- **Mới so với XÉT vòng 2:** Find (`cau/project.py:155-290`) bị huỷ qua `/tac-vu/huy`. Setup gửi `POST /du-an/tim` bằng `t.fetch`, nên `X-Jig-Task` theo vào `run_live` và theo vào `Find._scan` (luồng mở qua `owner.spawn`, có mang ngữ cảnh). Có hai lỗ:
  - `searched` (`:~272`): `rc` 130/131 hay `runner.cancelled()` thì gọi `f.stop()` và trả `{loi:'Cancelled.',huy:True}`. Hôm nay ca này đọc JSON hỏng rồi báo lỗi.
  - `Find.scan` (`:~196`): thân `_scan` bọc `with runner.task(""):`, để quét mã của Project **đã lưu** chạy nốt như `find_stop` hứa (`chay_not`). Quét chưa lưu vẫn dừng nhờ `/du-an/tim/huy` (`f.stop()` giết `procs`), là đường Setup gọi kèm.
  - Thiếu bọc thì Cancel giết quét và `_scan` ghi `store_rows` với kết quả cụt.

**Test receipt** `tests/khung_huy.py` (mới; giả `runner.run`, `runner.cancelled`, `aws.run_sm`, `scan_code`; không gọi mạng). Mỗi phép kiểm chấm chuỗi `AC-486`:
1. `write_res(131, …)=='khong_ro'`, `write_res(130, …)=='huy'`, `write_res(0, …)=='ok'`. Có đầu ra `JIG_LOI` hay rc 131 mà ra `loi` thì sai.
2. `runner.run` giả trả `(131,'')`: `setup_check` gọi `note(…, False, …)` hay đổi `checked_at` thì sai. `_check` trả «Token is missing…» thì sai.
3. Hai luồng cùng `setup_check('gitlab')`, lượt chính bị huỷ: người chờ ké nhận `huy` thì sai; nó phải gọi `_check` lần hai và `note` kết quả thường.
4. `rescan` bị huỷ (scan giả trả một phần, `cancelled()` True): `du_an.store_khuon` được gọi hay có `log_event` thì sai.
5. `sm_done('sit','', tag)` bị huỷ: `aws.measured['SIT']` đổi thì sai.
6. `searched` bị huỷ (rc 131): không có `huy:True`, hay `f.stopped` vẫn False, thì sai. `Find` đã `keep` một Project rồi tác vụ bị huỷ: `_scan` không chạy nốt (`store_rows` không được gọi) thì sai.
7. `shell.html`: `HD_KQ.huy==='Cancelled'`, và dòng `ket_qua:'huy'` không có lớp `nang`. Kiểm ở `tests/hoat_dong.test.cjs`, tên ca chứa `AC-486`.

Lệnh: `python3 tools/bien_lai.py AC-486 tests/khung_huy.py tests/hoat_dong.test.cjs`, rồi chạy lại `python3 tests/ket_noi.py`, `python3 tests/cai_dat.py`, `python3 tests/cmp_khuon.py`.

**units.toml**
```toml
[[unit]]
id = "AC-486"
type = "AC"
fr = ["FR-266"]
chu = "jig-svc-vo"
title = "Cầu của Khung: Activity rc 130→huy, 131→khong_ro (Cancelled trung tính); connections không note khi huỷ, người chờ ké kiểm lại; rescan, sm_done, Find không ghi khi huỷ"
scope = ["cau/activity.py", "cau/connections.py", "cau/project.py", "shell.html", "tests/khung_huy.py", "tests/hoat_dong.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-486 tests/khung_huy.py tests/hoat_dong.test.cjs"
falsifier = "write_res(131)=='loi' hay write_res(130)!='huy'; dòng huy có lớp nang; setup_check bị huỷ mà note False; rescan bị huỷ mà store_khuon; sm_done bị huỷ mà measured đổi; Find bị huỷ mà ghi kết quả cụt"
```
- Phụ thuộc:
  - **AC-474** đã vào: dùng `HUY_TRUOC`, `HUY_DO`, `cancelled()`, `task("")`; test import `runner` thật.
  - **AC-371** (cùng `write_res`, `HD_KQ`, dòng `:1299`); **AC-356, AC-370** (cùng `connections.py`): AC-486 đi sau.
  - `sm_done` chỉ **dừng thật** khi AC-481a đã đổi `nguon/aws/client.py:29` sang `child_run`. Thiếu nó thì AC-486 vẫn đúng chữ, chỉ chưa dừng.
- Cỡ **S+**: S theo XÉT vòng 2, cộng phần Find.

---

## Khai `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)

AC-470..AC-476 chỉ là trạng thái JS của trang và shell: không thêm luồng, tiến trình, bộ nhớ hay đường nào ở cầu. Route `/tac-vu/huy` và sổ tác vụ thuộc AC-474 (Lõi khai). AC-486 cần sửa 4 dòng có sẵn (số dòng trên bo-phien-prod):

- §1 `:37` `connections.check_due()`: thêm vế «lượt `setup_check` bị huỷ (tác vụ của Setup) không ghi `note`; luồng chờ ké nhận `huy` thì tự kiểm lại một lần (AC-486)». Phép thử: `tests/ket_noi.py`, `tests/khung_huy.py`.
- §3 `:113` `connections.state`, `checked_at`: thêm «không đổi khi lượt kiểm bị huỷ (AC-486)». Phép thử: `tests/khung_huy.py`.
- §3 `:95` `client.measured`: thêm «`project.sm_done` không ghi khi bị huỷ (AC-486)». Phép thử: `tests/khung_huy.py`.
- §1, thêm dòng mới (hoặc sửa `:97` `project.finds`): «`Find._scan` (`owner.spawn`) | Project | thân bọc `runner.task("")`: quét mã của Project đã lưu chạy nốt khi Cancel tác vụ; quét chưa lưu dừng qua `/du-an/tim/huy` (AC-486)». Phép thử: `tests/khung_huy.py`, `man/setup/tests/tim_du_an.py`.

## Cần chủ khác (không chặn, nhắc lại)
- **jig-svc-api (AC-482):** bỏ vế «request still running» khỏi `busy()` (`api.js:695-698`), vì `jigDangDo` đã nhắc tác vụ đang chạy.
- **jig-svc-setup (AC-483a):** Find gọi qua `t.fetch` và vẫn gọi `/du-an/tim/huy` khi `t.signal` abort; cầu (AC-486) chỉ là lưới an toàn. `projPost` đi qua `t.fetch` để giữ `X-Jig-Project`.
- **jig-svc-jenkins (AC-478):** `KQ` riêng (`man/jenkins/trang/jenkins.js:23`) thêm `huy`.
- **Lead:** chu.toml thêm `tests/tac_vu_gia.cjs`, `tests/khung_tac_vu.test.cjs`, `tests/khung_huy.py` vào `tep` của jig-svc-vo khi khai đơn vị. Các test chung AC-470 sửa (`tests/ws_khung.test.cjs`, `tests/ws_trang.test.cjs`, `tests/khung_midnight.test.cjs`, `tests/dom_gia.cjs`) đang báo MỒ CÔI theo chu.py (trí nhớ vo 2026-12-08), nên cần mẫu chủ. `chu.py` không có ở `../shield` trong worktree này, nên chưa kiểm lại được.

## Câu chủ khác hỏi

### V-G3 (Git): N trong «N may have been approved — check GitLab» lấy từ đâu
**Chọn `r.khong_ro_n` trong kết quả của `fn`.** Không thêm tham số thứ ba cho `t.tien`.

Lý do:
- `t.tien` báo tiến độ **lúc đang chạy** (dải «2 of 5»). Số mục «không rõ» chỉ biết **sau khi huỷ**: mục đang gửi trả `khong_ro`, hay cầu giết lúc đang ghi. Lúc đó không còn gì để `tien` báo.
- Toast huỷ dựng **theo kết quả** (V3: toast theo `r.huy`, không theo `t.huy`). Đặt N trong kết quả thì một nguồn duy nhất cho cả hai kiểu lô:
  - Lô ở cầu: route trả `{huy, xong, tong, khong_ro_n}`. Thêm khoá vào kết quả của route màn; không đổi §5.1 của Lõi (`khong_ro` boolean vẫn giữ nghĩa cũ).
  - Lô ở trang: `fn` đếm số `t.post` trả `khong_ro`, rồi trả `{huy:true, xong:k, tong:n, khong_ro_n:m}`.

Hợp đồng (ghi vào ui/README.md ở AC-476):
- `khong_ro_n`: số nguyên ≥ 0. Không có mà `r.khong_ro === true` thì coi là 1. Không có cả hai thì 0.
- `k = r.xong ?? t.n`, `n = r.tong ?? t.tong`. Phần «chưa gửi» = `n − k − m`, không in.
- Câu, dùng `lo = {one, many, done}` và `nguon`:
  - `m = 0`: «Cancelled. k of n <many> were already <done>.» (như cũ).
  - `m ≥ 1`: thêm « m may have been <done> — check <nguon>.», ví dụ «Cancelled. 2 of 5 MRs were already approved. 1 may have been approved — check GitLab.». Không gộp `m` vào k.
  - Không có `lo` mà `r.khong_ro`: câu Q-L2 như cũ.
- Thêm ca vào test AC-476:
  - `{huy,xong:2,tong:5,khong_ro_n:1}` mà toast không đúng nguyên câu trên thì sai;
  - `khong_ro_n:0` mà có «may have» thì sai;
  - `{huy,khong_ro:true,xong:2,tong:5}` mà không có «1 may have been» thì sai.
- Cỡ: thuộc AC-476, vẫn **M**. AC-470 không đổi.

### Q-S7 (Setup): năm thao tác chạy trong `JIG.modal` không lên rail và không có Cancel
Đúng là có lỗi. Thêm một chỗ nặng hơn câu hỏi: khi trang mở modal thì shell phủ `jig-nen` lên cả rail và topbar (`shell.html:693-695`), và bấm nền là **đóng modal**. Vì vậy, kể cả khi bỏ V8 thì nút Cancel ở dải topbar vẫn không bấm được. Cách xử lý gồm hai phần.

1. **V8 chỉ ẩn tác vụ bị hộp đè lên** (AC-470):
   - Tác vụ ghi `muc = shade` lúc khai. Ẩn và dừng đồng hồ chỉ khi `shade > muc`.
   - Tác vụ khai trong modal (`muc = 1`) vẫn lên rail và đếm giây. Rail và dải có thể bị nền làm tối, nhưng vẫn thấy.
   - Mục đích ban đầu của V8 vẫn giữ: hộp mã hay Touch ID mở **trong lúc** tác vụ chạy thì không đếm.
   - Không cần cờ mới.
2. **Hộp tự hiện Cancel** (AC-472 dựng dải, AC-476 nối nút):
   - `JIG.modal` và `drawer` ghi phần tử của mình vào ngăn xếp hộp theo mức `shade`.
   - Tác vụ có `muc ≥ 1` chạy ≥ 8 s thì **trang** (không phải shell) chèn `.tv-dai.tv-hop` vào hàng nút của hộp ở mức đó (`.modal-foot`, hay `drawer-head` với ngăn kéo). Dải gồm cùng chữ, cùng warn, và nút Cancel gọi `jigTaskHuy(id)`.
   - Shell không vẽ dải topbar cho tác vụ `muc ≥ 1`, vì nó nằm dưới nền.
   - Nhịp 1 Hz của trang chỉ chạy khi có tác vụ như vậy.
   - Đóng hộp (Esc, bấm nền, Close) khi tác vụ của mức đó còn chạy thì gọi `jigTaskHuy` cho các tác vụ có `huyDuoc !== false`. Không vậy thì việc ở cầu chạy mồ côi mà không ai thấy. Đây là hành vi mới: **cần Setup xác nhận**. Find hôm nay đã gọi `/du-an/tim/huy` khi đóng, nên hợp.
   - CSS `.tv-dai.tv-hop` (đứng trong luồng, không nổi) thêm vào khối M-K13. Đây là lệch prototype nhỏ (prototype chưa có khung modal). Đề xuất chụp thêm khung «Find trong modal» khi làm AC-485. Nếu lead muốn Authority nhìn trước thì AC-485 thêm một khung.

Falsifier (đặt ở khung_tac_vu.test.cjs):
- AC-470 ca 7b (V8 theo mức).
- AC-472: tác vụ trong modal ở 10 s mà modal không có `.tv-dai.tv-hop` có «10 s» thì sai; có `#tb-tv` ở topbar thì sai.
- AC-476: bấm Cancel trong hộp mà không có `POST /tac-vu/huy`, hoặc đóng modal khi tác vụ còn chạy mà không có `POST /tac-vu/huy`, thì sai.

Cỡ:
- AC-470 vẫn **M+**: chỉ đổi luật V8 sang so mức, vài dòng.
- AC-472 vẫn **M**: thêm nhánh `muc ≥ 1` dựng dải trong hộp.
- AC-476 **M → M+**: nút Cancel trong hộp, và đóng hộp thì huỷ.

## Đổi stack
Không.
