# XÉT PRD chỉ báo tác vụ (jig-svc-vo, 2026-12-10)

Mã xét: worktree `jig-app-chi-bao`, nhánh `feat/chi-bao-tac-vu` = origin/main 7f9388d. Chỉ đọc. Không chạy gì ngoài `git diff`.

## 0. Tóm tắt
- PRD làm được trong phần vỏ, không cần stack mới. Test chạy bằng `node --test` + `tests/dom_gia.cjs` + `t.mock.timers` (Node 24 trên .203, đã dùng `apis: ['setInterval','setTimeout','Date']` ở một test). Không cần jsdom.
- Có **4 lỗi phải sửa trong PRD** trước Plan:
  1. Lớp `dang` trên rail **đã có nghĩa là «màn đang xem»** (shell.html:271 `a.classList.toggle('dang', a.dataset.man === man)`). Dùng `dang` cho «đang chạy» thì mọi màn đang xem đều quay. Đổi thành **`.chay`** (FR-261, AC-471).
  2. **M-K12 đã bị PRD bỏ phiên PROD lấy** cho `.pg-why` (plan/jig-svc-vo.md AC-369 trên origin/feat/bo-phien-prod). Lệch prototype của PRD này phải là **M-K13**.
  3. Falsifier AC-473 dùng `getAnimations()`. DOM giả không có CSS engine, và luật chung ui.css:26 chỉ ép `animation-duration:1ms` cho vòng `infinite`. Kết quả là vòng vẫn «chạy» ở 1 ms (`getAnimations()` không rỗng, nháy). Falsifier phải đổi sang kiểm CSS tĩnh cộng DOM (xem AC-473).
  4. **SSH ẩn topbar** (full-view, shell.html:698-700 `veFull`, `jigFull`). Dải FR-262 không bao giờ hiện ở màn SSH, nên AC-484 không có chỗ bấm Cancel. Cần Authority chọn (Q-V1).
- Calm hiện chỉ áp trong trang của màn (jig.js:497 `body.st-calm`). Shell không đọc `motion`, nên rail và topbar (thuộc shell) không biết Calm. AC-473 phải thêm phần này.

## 1. Đối chiếu FR, D, AC với mã

| Mục | Mã hôm nay | Nhận xét |
|---|---|---|
| FR-260 `JIG.task` | Chưa có. Đối tượng `JIG` ở ui/jig.js:146-430. Shell đọc trang bằng `contentWindow.<hàm>` (shell.html:462 `doCua`), trang gọi shell bằng `shellCall` (jig.js:131, ví dụ `jigNen` :136). | Làm được. Thêm `W.jigTasks` cạnh `W.jigDangDo` (jig.js:494). Không chỉ để shell «đọc» mà trang **báo** shell mỗi lần đổi qua `shellCall('jigTaskDoi')`. Nhờ vậy shell chỉ chạy nhịp 1 Hz khi có tác vụ, và gỡ dải ngay khi xong, không chờ nhịp. Cần thêm `pagehide`: trang tải lại (đổi Project, Workspace: shell.html:470) thì báo rỗng, như `shade` ở jig.js:139. |
| FR-260 trường `man` | `current` của jig.js (:142) là id màn của trang. Setup là `setup`, nhưng rail dùng `cai-dat` (shell.html:144). | Shell không dựa vào `man` của trang. Shell lấy màn từ khung (`frameElement.closest('section.man').id`), cùng cách `jigFull` (shell.html:699). |
| FR-261 rail | `.rail-item` ui.css:33-40. `.count` ở góc trên phải (ui.css:40, shell.html:20,22) của Waiting và SSH. `[data-tip]` ::after (ui.css:186). `.rail-item.on::before` là vạch trái. | Vòng chạy đặt ở **góc trên trái** của icon (`.rail-item>.tv-vong`, phần tử thật, không pseudo), để không đè `.count` và vạch `.on`. Tip: shell ghi `data-tip` mới mỗi giây, giữ tip gốc ở `data-tip-goc`, trả lại khi hết. |
| FR-262 dải | `#tb-phai` (shell.html:158), nạp ở :687 `phai.append(pp, ketNoiNut, hoatDongNut)`. Chip PROD `pp` sẽ bị AC-368 (PRD bỏ phiên PROD) gỡ. | Dải là `#tb-tv` chèn **đầu** `#tb-phai` bằng `phai.prepend`, trong một khối mới riêng. Không sửa dòng :687 để khỏi đụng AC-368. |
| D-101 ngưỡng 1 Hz | Không có đồng hồ chung. `JIG.poller` (jig.js:362) có `setInterval` 1 s riêng. | Đo bằng `Date.now()` (đồng hồ giả của node mock được). **Không dùng `performance.now()`**, vì mock.timers không giả nó. |
| D-101 warn `han+15` | Không có `han` mặc định. | Đề xuất: `han` mặc định 300 (= `runner.run` mặc định, cau/runner.py:28). Không có `nguon` thì chữ là «waiting for an answer». |
| D-102 trang huỷ | `JIG.get/post` (jig.js:420-423) bắt **mọi** lỗi thành `{loi:'Jig cannot be reached.'}`, kể cả AbortError. Bọc fetch ở chung.js:14 giữ `o` (cả `signal`) và giữ header người gọi đặt. | Phải phân biệt AbortError: trả `{huy:true}`. `X-Jig-Task` đi qua bọc chung.js:14 nguyên vẹn (bọc chỉ thêm header còn thiếu). |
| FR-263 2 s | — | Đo được bằng DOM giả: fetch giả treo, bấm Cancel, `ngat()` vài vòng microtask, không cần tick 2 s. |
| FR-264 | ui.css:26 (reduce → 1 ms), ui.css:189 (Calm chỉ `.stagger`, `.view>*`). Shell không có `st-calm`. | Xem AC-473. |
| `jigDangDo` | jig.js:494 chỉ `def.busy()`. Shell hỏi trước khi đổi Project, Workspace qua `viecDo` (shell.html:462-463, chung.js:54-55). | **Đề xuất thêm vào AC-470**: tác vụ đang chạy cũng là «bận». `jigDangDo()` trả `<nhãn> is still running` khi `def.busy()` rỗng. Nếu không làm, đổi Project sẽ tải lại khung, fetch trang chết, dải mất, trong khi cầu vẫn chạy. Đó chính là «im lặng» mà PRD muốn bỏ. AC-330 (PROD idle, chung.js:233) cũng hưởng: đang chạy thì coi như không rảnh. |

### Falsifier đo được không

| AC | Đo bằng DOM giả + đồng hồ giả? | Sửa đề xuất |
|---|---|---|
| AC-470 | Được: `import ui/jig.js` như tests/khung_midnight.test.cjs:15-31. | Thêm ca: `fn` nhận `{id, signal}`; `id` khớp `/^[a-z-]+-[0-9a-z]{6,}$/`; `t.post` gửi header `X-Jig-Task: id`; `jigDangDo()` trả nhãn khi chạy. |
| AC-471 | Được, nhưng **không có MutationObserver** trong dom_gia. | Đổi falsifier: mock `Date`+`setInterval`, bước 100 ms, mỗi bước kiểm `.rail-item[data-man=git]` có `.chay` không. Tác vụ 300 ms không lần nào có thì đạt. Bỏ vế «poll Jenkins 10 s» (poll không qua `JIG.task` nên luôn đạt, vô nghĩa). Thay bằng: `JIG.poller` có `run` kéo 3 s thì `jigTasks()` rỗng suốt 3 s. Thêm vế «màn đang xem vẫn giữ `.dang`/`.on`, `.chay` là lớp riêng». |
| AC-472 | Được: chạy khối shell mới bằng `new Function(...)` như tests/ket_noi.test.cjs:9-28, khung giả có `contentWindow.jigTasks`. | Giữ hai vế. Đổi «mất trong ≤ 1 s» thành mạnh hơn: «xong thì dải mất **không cần tick đồng hồ**» (trang báo `jigTaskDoi`). Thêm vế: tác vụ chạy ở màn khác thì không có `#tb-tv` dù ≥ 8 s. |
| AC-473 | **Không** đo được `getAnimations()`. | Đổi thành hai vế: (a) test đọc `ui/ui.css`: trong `@media (prefers-reduced-motion:reduce)` và dưới `.st-calm` có luật cho `.tv-vong` mang `animation:none` (không chỉ 1 ms) và kiểu chấm tĩnh; (b) DOM: shell có `html.st-calm` khi `jig-giao-dien.motion==='calm'` (lúc nạp và khi sự kiện `storage`), và chữ giây vẫn tăng khi bật Calm. Đo hình thật (vòng đứng yên) để Authority nhìn ở prototype (AC-485), không có e2e. |
| AC-476 | Được: fetch giả ghi lại lời gọi. | Thêm: fetch đang treo phải bị abort (`signal.aborted`); kết quả của `t.post` là `{huy:true}`, không phải `{loi}`; màn nhận toast `info` «Cancelled.», không phải `err`. |

## 2. Hợp đồng `JIG.task` (đề xuất chốt)

```js
const r = await JIG.task('Approving 3 MRs', async (t) => {
  // t.id      'git-m3k9x2a1'   trang tự sinh: `${man}-${base36}`, [a-z0-9-]{1,64}
  // t.signal  AbortSignal
  // t.post(path, body) / t.get(path)   như JIG.post/get + header X-Jig-Task + signal; bị huỷ → {huy:true}
  // t.fetch(url, opts)                  cho trang còn gọi fetch thô (Setup, SSH): thêm header và signal
  // t.tien(n, tong)                     lô: n mục đã ghi xong trên tong
  // t.huy                               boolean, đã bấm Cancel
}, { han: 90, nguon: 'GitLab', lo: { one: 'MR', many: 'MRs', done: 'approved' }, baoHuy: true });
```

- **Trả về** đúng kết quả của `fn`. `fn` ném lỗi thì ném lại, sau khi đã gỡ khỏi `jigTasks()` (dùng `finally`).
- **`id`**: trang sinh bằng `crypto.randomUUID()` khi có, nếu không thì `Date.now().toString(36)+Math.random()`. Đi tới cầu qua header **`X-Jig-Task`**, không đi trong thân, để mọi route nhận được mà không đổi khuôn JSON.
- **Huỷ**: shell gọi `contentWindow.jigTaskHuy(id)`. Trang làm ba việc theo thứ tự: `ctrl.abort()`, rồi `POST /tac-vu/huy {id}` (không qua `t.post`, không mang signal đã huỷ), rồi đánh dấu `t.huy=true`. Gọi `jigTaskHuy` hai lần chỉ gửi một POST.
- **Báo kết quả huỷ** (FR-263): khi `fn` xong mà `t.huy` là true và `baoHuy !== false`, `JIG.task` hiện `JIG.toast(..., 'info')`:
  - không có `lo`: «Cancelled.»
  - có `lo` và đã gọi `tien`: «Cancelled. 2 of 5 MRs were already approved.» (`n===1` thì «was»). `n===0`: «Cancelled. No MRs were approved.»
  - cầu trả `{huy:true, da_gui:true}`: thêm «The request was already sent to <nguon>; check its result.»
  - Màn tự báo theo kiểu riêng thì đặt `baoHuy:false`.
- **`opts`**: `han` (giây, mặc định 300), `nguon` (chữ người đọc), `lo`, `baoHuy`. **Không** có `opts.huy` như PRD viết: huỷ luôn có, vì mọi tác vụ có `id`. Màn không muốn cho huỷ thì đặt `{ huyDuoc: false }`, khi đó dải không có nút. Dành cho Q «một request ghi đơn đã gửi», chờ lõi trả lời.
- **Không khai**: poll, đọc nền (`?nen=1`), stream (EventSource SSH, WebSocket pty, log Argo). Ghi vào `ui/README.md`.
- **`JIG.get/post`** thêm tham số thứ ba không bắt buộc `{signal, task}` (tương thích ngược). AbortError thì trả `{huy:true}`.

### Cần từ cầu (gửi jig-svc-loi)
1. Đọc header `X-Jig-Task` ở **mọi** route (GET và POST). Gắn `id` vào ngữ cảnh của luồng xử lý, ví dụ `contextvars` hay `threading.local` trong `server.Handler`, để `runner.run`, `runner.live` và HTTP trong `nguon/*` tự đăng ký theo `id`. Các route không phải đổi chữ ký. Header không hợp lệ (`[A-Za-z0-9-]{1,64}`) thì bỏ qua, không lỗi.
2. `POST /tac-vu/huy {id}`: trả `{ok:true, co:<có tác vụ đó không>}` trong < 200 ms, gọi lại vẫn an toàn. Không qua mã xác nhận, Touch ID, chặn PROD. Phải chạy được khi request dài đang giữ một luồng (server đã là `ThreadingHTTPServer`, cau/main.py:35).
3. **Đua**: Cancel có thể tới cầu **trước** request mang `id` đó. Cầu nhớ `id` đã huỷ khoảng 60 s, và request tới muộn mang `id` đó thì trả `{huy:true}` ngay, không chạy.
4. Request bị huỷ trả **HTTP 200 `{huy:true}`**, không có `loi`. Thêm `da_gui:true` khi một lệnh ghi đã ra hệ ngoài mà chưa có trả lời. Lô chạy **ở cầu** (một POST nhiều mục) trả thêm `{xong:n, tong:m}` để `JIG.task` dựng câu như lô ở trang.
5. Trang abort fetch thì socket đóng. Cầu ghi trả lời vào socket đã đóng (BrokenPipe, ConnectionReset) thì im lặng, không ghi lỗi.
6. Cho mình biết route nào chạy lô ở cầu, route nào là một lệnh ghi đơn. Từ đó chốt `huyDuoc` mặc định của từng màn ở Plan.

## 3. Lô ghi: báo phần đã xong
- **Lô ở trang** (vòng gọi từng mục, ví dụ Approve nhiều MR ở git.js): trong vòng, `if (t.huy) break;` trước mỗi mục, và `t.tien(++n, tong)` sau mỗi mục ghi xong. Dải hiện «Approving 5 MRs · 2 of 5 · waiting for GitLab · 14 s». Câu huỷ lấy `n` cuối cùng.
- **Lô ở cầu** (một POST): cầu trả `{huy:true, xong, tong}`. `JIG.task` đọc `xong/tong` từ kết quả cuối của `fn` nếu `fn` trả nguyên object đó, hoặc màn gọi `t.tien(r.xong, r.tong)` trước khi trả.
- Chọn `tien(n, tong)` thay vì `fn` trả từng bước (generator). Lý do: không bắt 8 màn viết lại vòng thành generator, và `tien` dùng được cho cả hai kiểu lô.

## 4. Đụng nhánh khác, thứ tự
- `git diff origin/main origin/feat/bo-phien-prod-2026-12-08 -- shell.html ui/` và `… origin/perf/tang-toc-2026-12-08 …` **giống hệt nhau**: chỉ shell.html:526-531 (AC-460, nhịp `/workspace` khi app ẩn). Không trùng chỗ nào mình định sửa.
- Va chạm thật nằm ở phần **chưa lên origin** của PRD bỏ phiên PROD (plan/jig-svc-vo.md trên origin/feat/bo-phien-prod):
  - AC-369 thêm `prodGate…` vào jig.js:146-243 (sau `toast`), CSS vào ui.css sau `.callout`, và lấy **M-K12**.
  - AC-368 gỡ chip `#tb-prod` và `docPP` (shell.html:680-688, đúng dòng `phai.append`), và gỡ khối PP trong chung.js:189-236.
- Cách tránh va, để thứ tự không còn cứng:
  - `JIG.task` đặt sau `sleep` (jig.js:404), không đặt gần `toast`.
  - CSS mới đặt ở **cuối** `@layer ui` của ui.css.
  - Khối shell mới là một IIFE riêng `// ── FR-260..264` đặt trước khối FR-104 (shell.html:1324), gắn dải bằng `phai.prepend`.
  - Lệch prototype đánh M-K13.
  - Lưới bọc fetch (phương án A) hoãn tới sau AC-368, như D-100 đã ghi.
- **Thứ tự đề xuất**: perf vào main → bo-phien-prod vào main (ít nhất AC-369, AC-368) → rebase `feat/chi-bao-tac-vu` → LÀM. Nếu cần làm trước thì vẫn được, nhờ các chỗ đặt trên, chỉ phải rebase một lần, xung đột nhỏ ở ui/README.md. Prototype (AC-485) không đụng mã, làm ngay được.

## 5. Prototype (AC-485)
- **Đặt tệp**: `docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/prototype.src.html`, `…/prototype/dung_prototype.py`. Đầu ra là `…/prototype/prototype.html`, commit cả ba.
- **Cách dựng**: `python3 docs/prds/prd-jig-chi-bao-tac-vu-2026-12-08/prototype/dung_prototype.py`. Khuôn theo `docs/prds/prototype-bo-phien-prod-2026-12-08/dung_prototype.py`, khác ở phần nhúng:
  - `/*__MAU__*/` ← `ui/theme/midnight.css`
  - `/*__UI__*/` ← `ui/ui.css` (có `@layer ui`: rail, topbar, `.btn`, `.toast`, `.spin` thật). Không nhúng token.css hay thanh-phan.css của 1.22.
  - `/*__ICON__*/` ← script đọc `LINE` của `ui/jig.js` và `BRAND` của `ui/brand.js` bằng regex, chỉ lấy icon và logo rail dùng (hourglass, terminal, search, gear, x, alert, info, check; jenkins, gitlab, argo, amazonaws, postman), sinh `const ICON={…}` cho prototype.
  - `assert` không còn placeholder.
  - CSS thành phần mới (`.rail-item>.tv-vong`, `.tv-dai`, `.tv-dai.warn`, luật reduce và Calm) viết trong một khối `/* M-K13 đề xuất: chép vào ui.css khi LÀM */`, để AC-471..473 chép nguyên.
- **Khung** (thanh chọn ở trên cùng, viewport 1280×800, rail và topbar dựng bằng class thật của ui.css và shell.html):
  1. **Hai màn chạy**: đang xem Argo (không có dải). Rail: GitLab có vòng, tip «GitLab — Approving 3 MRs · 14 s». Jenkins có vòng, tip «Jenkins — Triggering 4 builds · 41 s +1». Waiting giữ `.count`, để thấy vòng không đè số.
  2. **1–8 s**: đang xem Git ở 4 s. Chỉ có vòng ở rail, nút của màn có `.spin`, chưa có dải.
  3. **Dải 12 s**: đang xem Git. Dải «Approving 3 MRs · waiting for GitLab · 12 s» + [Cancel], giây đếm thật 1 Hz (có nút dừng đồng hồ để chụp).
  4. **Warn**: «Syncing 4 apps · No answer after 106 s — Jig is still waiting» (han 90), màu `--warn-soft`/`--warn-ink`, Cancel còn.
  5. **Cancel → Cancelled**: bấm Cancel thì nút thành «Cancelling…» khoảng 600 ms, dải mất, toast info «Cancelled. 2 of 5 MRs were already approved.». Danh sách 5 MR: 2 dòng Approved, 3 dòng không đổi.
  6. **Hỏng** (để so ba trạng thái): toast err của màn «Not finished after 90 s: argo sync» và không còn dải.
  7. **Reduced-motion / Calm**: ô chọn bật lớp `html.tv-giam` (giả lập media vì trang không ép được media). Vòng thành chấm tĩnh `--run`, giây vẫn đếm. Luật `@media (prefers-reduced-motion:reduce)` thật vẫn có trong tệp, nên bật ở macOS cũng thấy.
  - Thêm: chế độ rail icon (`html.rail-icon`) để xem vòng ở rail hẹp 58 px.

## 6. AC phần vỏ: cỡ, thứ tự

| Thứ tự | AC | Việc | Tệp | Cỡ | Chờ |
|---|---|---|---|---|---|
| 1 | AC-485 | Prototype (cổng Q1) | docs/prds/…/prototype/* | S | — |
| 2 | AC-470 | `JIG.task`, `jigTasks`, `jigTaskHuy`, `jigTaskDoi`, `t.post/get/fetch/tien`, `JIG.get/post` nhận `{signal,task}`, `jigDangDo` tính tác vụ, `pagehide` | ui/jig.js, ui/README.md, tests/khung_tac_vu.test.cjs (mới) | M | Q1 duyệt. **Mở khoá 8 màn** (AC-477..484 bọc được trước khi cầu huỷ được) |
| 3 | AC-471 | Rail `.chay`, vòng, tip, aria-label, «+n», nhịp 1 Hz chỉ khi có tác vụ | shell.html (khối mới), ui/ui.css | S | AC-470 |
| 4 | AC-472 | Dải topbar, warn, gỡ ngay khi xong | shell.html, ui/ui.css | M | AC-471 (cùng khối) |
| 5 | AC-473 | Reduce và Calm: `animation:none`, chấm tĩnh, shell đọc `motion` | ui/ui.css, shell.html | S | AC-471 |
| 6 | AC-476 | Cancel: nút trong dải → `jigTaskHuy` → abort + `POST /tac-vu/huy`, toast Cancelled, câu lô | shell.html, ui/jig.js | S | AC-472. Hợp đồng `/tac-vu/huy` chốt với lõi (AC-474). Test dùng cầu giả nên không chờ lõi merge. |

Tổng phần vỏ: khoảng M+. Không chạm lõi (chỉ cần hợp đồng §2), không cần stack mới (JS/CSS thuần, `node --test`). Vì PRD không chạy e2e, AC-473 và hình M-K13 chỉ được kiểm bằng mắt ở prototype.

## 7. Câu hỏi
- **Q-V1 (Authority)**: màn SSH ẩn topbar. Chọn một: (a) dải nổi ở đáy màn SSH (shell vẽ, không phải topbar); (b) SSH chỉ có vòng rail, Cancel nằm trong màn SSH (AC-484); (c) không khai tác vụ SSH.
- **Q-V2 (lead)**: đồng ý đưa «tác vụ đang chạy» vào `jigDangDo` (hỏi trước khi đổi Project, Workspace)? Đề xuất: có.
- **Q-V3 (lead)**: sửa PRD: `dang` → `chay` (FR-261, AC-471), M-K12 → M-K13, falsifier AC-471/472/473 như §1, bỏ `huy` khỏi `opts` (thay bằng `huyDuoc`).

## Vòng 2 (yêu cầu chéo)

Ngày 2026-12-10. Trả lời `xet/yeu-cau-cheo.md` mục «Gửi vo». Q-V2 đã chốt: tác vụ đang chạy tính vào `jigDangDo`. Mã đối chiếu: worktree `jig-app-chi-bao` (= origin/main 7f9388d), chỉ đọc.

### Hợp đồng `JIG.task` sau vòng 2 (thay §2 ở chỗ khác nhau)

```js
const r = await JIG.task('Approving 3 MRs', async (t) => {
  // t.id     16 ký tự [a-z0-9] (khuôn lõi ^[a-z0-9]{8,40}$, V7); KHÔNG mang tên màn
  // t.signal AbortSignal
  // t.get(path, {du_an})  / t.post(path, body, {du_an})   → JSON; header X-Jig-Task (+ X-Jig-Project nếu có du_an); bị huỷ → kết quả huỷ, không ném
  // t.fetch(url, opts)    → Response; giữ mọi header người gọi đặt, thêm X-Jig-Task + signal; bị abort → Response 200 JSON kết quả huỷ
  // t.tien(n, tong)       lô ở trang
  // t.huy                 true sau khi bấm Cancel
}, { han: 90, nguon: 'GitLab', lo: { one: 'MR', many: 'MRs', done: 'approved' }, baoHuy: true, huyDuoc: true, chan: true });
```

- **Kết quả huỷ phía trang** cùng khuôn với cầu (xet/jig-svc-loi.md §5.1), giữ khoá `loi` để trang đang rẽ theo `loi` không coi huỷ là thành công: GET `{huy:true,kieu:'huy',loi:'Cancelled.'}`; POST bị abort ở trang (cầu chưa trả) `{huy:true,kieu:'huy',khong_ro:true,loi:'Cancelled. Jig stopped waiting, but <nguon> may already have done it. Check <nguon> before trying again.'}`. Màn xét `huy` trước `loi`.
- **`JIG.get/post`** (ui/jig.js:420-423) nhận tham số cuối không bắt buộc `{signal, task, du_an}`; AbortError → kết quả huỷ như trên, lỗi mạng khác vẫn `{loi:'Jig cannot be reached.'}`.
- **`jigDangDo`** (ui/jig.js:494) = `[def.busy(), ...tác vụ có chan!==false → '<nhãn> (still running)']` nối `'; '`. Màn có câu «request still running» riêng trong `busy()` (API api.js:695-698) bỏ vế đó, để câu hỏi không nhắc hai lần. Chữ hộp hỏi ở shell.html:590 và chung.js:55 đổi «discards what you have not saved» thành «discards unsaved or running work».
- **`W.jigTasks()`** có cả khi trang chạy không có shell (DOM test): trả `[{id,nhan,nguon,luc,han,huyDuoc,chan,n,tong}]`. **`W.jigTaskHuy(id)`** gọi được từ test.

### V1 — thứ tự huỷ: NHẬN, mặc định, không cờ
- `jigTaskHuy(id)`: (1) đặt `t.huy=true`, nút dải thành «Cancelling…» (disabled); (2) `POST /tac-vu/huy {id}` bằng fetch gốc (không mang signal của tác vụ); (3) **không abort ngay**: chờ fetch của tác vụ tự trả (cầu đã `killpg` và trả `{huy,xong,tong}`); (4) quá `CHO_HUY = 1500 ms` tính từ lúc bấm, hoặc POST huỷ hỏng (cầu chết), thì mới `ctrl.abort()`. 1,5 s chứ không 3 s để giữ FR-263 (kết quả trong 2 s); cầu hứa trả `/tac-vu/huy` dưới 200 ms nên dư.
- Không thêm `choKetQua`: không có tác vụ nào cần abort sớm hơn, một đường duy nhất dễ test.
- Chỗ sửa: khối `JIG.task` mới sau `sleep` (ui/jig.js:404); hàm huỷ trong cùng khối.
- Falsifier (thêm vào AC-476): cầu giả trả `{huy:true,xong:2,tong:5}` 200 ms sau POST huỷ → `signal.aborted` là true thì sai, toast không có «2 of 5» thì sai; cầu giả không trả gì → 1,6 s sau chưa abort thì sai; POST huỷ phải đi **trước** abort (thứ tự ghi trong fetch giả).

### V2 — header Project, `du_an`, abort không ném: NHẬN
- `t.get/t.post` nhận `{du_an}` → thêm `X-Jig-Project` (dùng lại `daDau`, ui/chung.js:250). Không có `du_an` thì như hôm nay: bọc fetch của chung.js:14 thêm header Project của trang (bọc chỉ thêm header còn thiếu, nên header người gọi đặt thắng).
- `t.fetch(url, opts)`: chép `opts.headers` (object hay `Headers`), thêm `X-Jig-Task`, gắn `signal`. Abort → `new Response(JSON.stringify(kết quả huỷ), {status:200, headers:{'Content-Type':'application/json'}})`, nên code đang `(await fetch()).json()` (Setup `projPost`, Git) chạy tiếp không cần try mới. Không ném lỗi «mạng».
- `layDa(ma,duong,t)` / `guiDa(ma,duong,than,t)` (ui/chung.js:251-252) thêm tham số cuối `t`: có thì gọi `t.fetch` thay `fetch`. Git chỉ đổi lời gọi, không phải viết lại. `gopDoc` (chung.js:254) không đổi: đó là đọc gộp, không khai tác vụ.
- AC đổi: AC-470 (vẫn **M**). Falsifier thêm: `t.post('/x',{}, {du_an:'pay'})` mà fetch giả không thấy cả `X-Jig-Project: pay` lẫn `X-Jig-Task` thì sai; `guiDa('pay','/x',{},t)` không mang `X-Jig-Task` thì sai; abort mà `t.fetch` reject thì sai.

### V3 — Activity ghi rc 131 là `khong_ro`, thêm `huy`: NHẬN (không dùng `dung` của Argo)
- `cau/activity.py:59-60` `write_res`: `rc==0` → `ok`; `rc==runner.HUY_DO` (131, đã mở tiến trình) → `khong_ro`; `rc==runner.HUY_TRUOC` (130, chưa gửi) → `huy`; còn lại như cũ. Xét `rc` trước `classify`, vì `classify` trả `kieu:"huy"` cho cả hai (lõi §1.2).
- Mục lô **chưa gửi** thì màn không gọi `log_action` (không có gì xảy ra ở hệ ngoài). `huy` chỉ dùng khi route đã gọi mà rc 130.
- Bảng Activity: `HD_KQ` (shell.html:1268) thêm `huy: 'Cancelled'`; lớp ở shell.html:1297 cho `huy` là trung tính (không `nang`). Jenkins có `KQ` riêng (man/jenkins/trang/jenkins.js:23): jig-svc-jenkins thêm `huy` trong AC-478.
- **«Cancel tới muộn mà cầu đã xong thật thì không toast Cancelled»**: `JIG.task` quyết theo **kết quả**, không theo `t.huy`: toast «Cancelled…» chỉ khi `r && r.huy`. Cầu đã xong (kết quả thường) thì không toast, màn hiện kết quả như mọi khi, dải tắt.
- Lô ở trang: sau Cancel, `t.post` của mục kế nhận `{huy,chua_gui}` từ bia mộ của cầu; `fn` trả kết quả đó (hay `{huy:true}` khi tự `break`). Ghi vào ui/README.md.
- AC: **AC-486 (mới, vo, cầu)** — xem bảng cuối. Falsifier: `write_res(131,…)=='loi'` thì sai; `write_res(130,…)!='huy'` thì sai; dòng `huy` hiện lớp `nang` (đỏ) thì sai; cầu giả trả kết quả thường sau khi đã bấm Cancel mà có toast «Cancelled» thì sai (ca này thuộc AC-476).

### V4 — `connections._check`, `project.rescan`, `sm_done`: NHẬN
- `cau/connections.py:152-154` `_check`: sau `runner.run`, `rc in (HUY_TRUOC, HUY_DO)` hay `runner.cancelled()` → trả `{huy:True,kieu:'huy',loi:'Cancelled.'}` trước khi đọc JSON (hôm nay rơi vào :158-159 «Token is missing or was rejected.»).
- `setup_check` (:136-143): `k.get('huy')` thì **không** `note()` và không đặt `checked_at`, để Connections giữ trạng thái cũ. Người chờ ké (`busy[item]` của PR #16, chưa có ở nhánh này) nhận kết quả `huy` của người khác thì tự gọi lại `_check` một lần (theo quy tắc `single_flight` của lõi §1.2). `try_token` (:146-149) trả nguyên kết quả huỷ.
- `cau/project.py:109-125` `rescan`: sau `scan_code`, `runner.cancelled()` → `{huy:True,kieu:'huy',loi:'Cancelled. Nothing was changed.'}`, không `store_khuon`, không `log_event` (hôm nay huỷ sẽ ra «Could not scan the code…»).
- `cau/project.py:312-333` `sm_done`: sau mỗi `aws.run_sm`, `runner.cancelled()` → trả kết quả huỷ; **không** ghi `aws.measured[env]` (:322 hôm nay ghi `set()` khi không khớp, tức huỷ sẽ xoá danh sách profile đã đo).
- Phụ thuộc: AC-474 (lõi: `cancelled()`, `HUY_*`); `aws.run_sm` sang `child_run` là của secret (AC-481), thiếu nó thì `sm_done` vẫn đúng chữ nhưng không dừng thật.
- AC: gộp vào **AC-486**. Falsifier: `runner.run` giả trả `(131,'')` mà `setup_check` gọi `note(…, False, …)` thì sai; `rescan` bị huỷ mà `du_an.store_khuon` được gọi thì sai; `sm_done` bị huỷ mà `aws.measured[env]` đổi thì sai.

### V5 — chỉ khung trong `khungDs()`, cờ `{chan:false}`: NHẬN; cờ cần Authority gật
- **SSH:** đúng sẵn, không phải sửa. `viecDo` của shell (shell.html:461-463) chỉ duyệt `TRANG` (không có `ssh`), `viecDo` của chung.js:54 cũng chỉ liệt kê 7 khung, không có SSH. Thêm falsifier vào AC-470: khung SSH giả có `jigDangDo()` khác rỗng mà `hoiDo('Switching project')` gọi `confirm` thì sai. Theo trí nhớ: không thêm `ssh` vào `TRANG`.
- **Setup `{chan:false}`:** đề xuất **có cờ**, nghĩa hẹp: tác vụ vẫn lên rail và dải, chỉ **không** vào `jigDangDo` (nên không gây hộp hỏi khi đổi Project, Workspace, không chặn ⌘R ở shell.html:1035, không tính bận cho idle PROD). Khung Setup vẫn bị nạp lại khi đổi Project, Workspace (shell.html:622, :640 gọi `napMoi(true)`), tác vụ mất khỏi rail (`pagehide` báo rỗng), còn việc ở cầu (`aws sso login`) chạy tiếp như hôm nay. Không thêm cơ chế giữ khung (đắt hơn, đụng FR-133).
  - Dùng cho: chờ trình duyệt đăng nhập (AWS SSO, Argo, Argo PROD). Không dùng cho việc ghi.
  - **Hỏi Authority (Q-V4):** cờ `chan:false` là ngoại lệ của Q-V2 «đổi Project thì hỏi lại». Đề xuất: đồng ý, chỉ cho chờ đăng nhập qua trình duyệt.
- AC: AC-470 (M, không đổi cỡ).

### V6 — rail báo warn khi quá `han`+15 s: đề xuất CÓ, cần Authority gật
- Đề xuất: `.rail-item.chay.tre` cho **mọi màn** (không riêng SSH): vòng đổi sang màu `--warn` (đứng yên khi reduce/Calm như AC-473), tip «<Màn> — <nhãn> · No answer after N s», `aria-label` thêm «no answer yet». Lý do: SSH chỉ có rail (Q-V1), và mục tiêu 2 (phân biệt chờ, chờ lâu, hỏng) phải đúng ở cả màn đang không xem. Một luật cho mọi màn thì dễ test hơn ngoại lệ SSH.
- Chỗ sửa: khối shell mới của AC-471 (trước khối FR-104), CSS cuối `@layer ui` của ui/ui.css; bản M-K13 trong prototype thêm một khung «rail warn».
- **Hỏi Authority (Q-V5):** prototype đã duyệt (Q1-H) chưa có rail warn. Đề xuất: duyệt thêm khung rail warn trong prototype (AC-485 sửa nhỏ) trước khi LÀM AC-471.
- AC: AC-471 thêm vế warn, cỡ **S → M**. Falsifier: đồng hồ giả, `han` 10, ở 26 s `.rail-item` không có `tre` thì sai; ở 24 s có `tre` thì sai.

### V7 — khuôn `id`: NHẬN khuôn của lõi `^[a-z0-9]{8,40}$`
- Bỏ khuôn `[a-z-]+-…` (có tên màn) ở §2 và falsifier AC-470 §1. `id` = 16 ký tự base36 từ `crypto.getRandomValues` (fallback `Math.random` chỉ khi không có `crypto`). Shell không cần tên màn trong `id`: nó lấy màn từ khung (`frameElement.closest('section.man')`).
- Falsifier AC-470: `t.id` không khớp `/^[a-z0-9]{8,40}$/` thì sai. Không cần lõi đổi gì (L7 trả lời cùng ý).

### V8 — hộp xác nhận (mã, Touch ID) không tính vào tác vụ: NHẬN
- Luật (ghi ui/README.md và đề nghị thêm vào FR-265): bọc **từng lượt gọi cầu**, không bọc hộp. Đúng cách API đề xuất (xet/jig-svc-api.md:21).
- Lưới an toàn trong `JIG.task` (rẻ, S): trong lúc trang có hộp phủ (`shade>0`, ui/jig.js:135-137) thì tác vụ của trang **không** nằm trong `jigTasks()` và đồng hồ tạm dừng (`luc` dời theo thời gian hộp mở). Màn lỡ bọc cả hộp thì rail và dải không đếm thời gian người dùng gõ mã.
- AC-470 thêm falsifier: `fn` mở `JIG.confirm` 10 s rồi `t.post` 2 s → trong lúc hộp mở `jigTasks()` khác rỗng thì sai; sau đó tuổi tác vụ ≥ 8 s (có dải) thì sai.

### V9 — test DOM của màn: NHẬN, vo cấp công cụ
- `W.jigTasks()` và `W.jigTaskHuy(id)` có sẵn khi màn chạy trong DOM giả không có shell (import ui/jig.js như tests/khung_midnight.test.cjs:15-31).
- Thêm `tests/tac_vu_gia.cjs` (trong AC-470): `cauGia({tre, tra})` dựng fetch giả ghi mọi lời gọi kèm header, trả trễ theo đồng hồ giả, hiểu `POST /tac-vu/huy` (làm request đang treo cùng `id` trả `{huy:true,…}`, ghi bia mộ cho request tới sau). Màn dùng nó để có falsifier chung: `jigTasks()[0].nhan` đúng chữ, fetch giả thấy `X-Jig-Task`, huỷ giữa lô thì câu có «k of n».
- Falsifier «rail có nhãn» của AC-477..484 đổi thành: `jigTasks()` có nhãn đúng **và** request tới cầu giả mang `X-Jig-Task`. Rail chỉ test ở AC-471 (vo).
- Lead: khai `tests/tac_vu_gia.cjs` vào scope AC-470 trong units.toml và mẫu chủ trong `.shield/chu.toml` (tệp test chung đang báo MỒ CÔI theo chu.py).

### AC phần vỏ sau vòng 2

| AC | Đổi | Cỡ cũ → mới | Chờ |
|---|---|---|---|
| AC-470 | khuôn `id` lõi (V7); `t.get/post {du_an}`, `t.fetch` trả Response, kết quả huỷ có `loi` (V2); `layDa/guiDa` nhận `t`; `jigDangDo` gộp tác vụ, cờ `chan` (V5); dừng đồng hồ khi có hộp (V8); `tests/tac_vu_gia.cjs` (V9); chữ hộp hỏi shell.html:590, chung.js:55 | M → M+ | Q1 (đã duyệt); Q-V4 cho `chan` |
| AC-471 | rail warn `.tre` (V6) | S → M | Q-V5 (Authority), AC-470 |
| AC-472 | không đổi | M | AC-471 |
| AC-473 | thêm: vòng `.tre` cũng đứng yên dưới reduce/Calm | S | AC-471 |
| AC-476 | thứ tự huỷ: POST trước, abort sau 1,5 s (V1); toast theo kết quả, không theo `t.huy` (V3) | S → M | AC-472; hợp đồng AC-474 |
| AC-485 | thêm khung «rail warn» nếu Q-V5 gật | S (đã làm) → S | Q-V5 |
| **AC-486 (mới, cầu)** | `activity.write_res` 130→`huy`, 131→`khong_ro`; `HD_KQ` + lớp ở shell.html:1268,1297; `connections._check`/`setup_check` không `note` khi huỷ; `project.rescan`, `sm_done` hỏi `cancelled()` trước khi ghi | — → S | AC-474 (lõi) |

Không chạm lõi ngoài hợp đồng §5.1 của lõi (chỉ dùng `HUY_TRUOC`, `HUY_DO`, `cancelled()`). Không cần stack mới.

### Câu hỏi vòng 2
- **Q-V4 (Authority):** cho cờ `{chan:false}` (không tính vào `jigDangDo`) chỉ với việc chờ đăng nhập qua trình duyệt? Đề xuất: có.
- **Q-V5 (Authority):** rail đổi màu warn khi quá `han`+15 s, cho mọi màn? Đề xuất: có, duyệt thêm một khung prototype.
- **Q-V6 (lead):** AC-486 là mã cho phần cầu của vo (activity, connections, project); PRD hiện chỉ ghi dải AC-470..AC-486 mà chưa có dòng AC-486. Đồng ý dùng?
