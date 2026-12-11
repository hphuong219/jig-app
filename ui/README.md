# ui: phần chung của Jig (Midnight)

Một nguồn cho màu, chữ, khoảng cách, component và helper của mọi trang (PRD Jig Midnight §4.1, FR-167 đến FR-170). Không framework, không bước build.

| Tệp | Chứa gì |
|---|---|
| `theme/midnight.css` | **Nguồn màu duy nhất** (FR-167): token của `prototype/theme/midnight.css`, lệch M-K8 (`--ink-3` #828BA5, `--line-control` #636D8C) và M-K5 (`--t-*`, `--tm-*`). Theme mới = chép tệp này thành `theme/<tên>.css`, đổi selector `html[data-theme="<tên>"]` |
| `ui.css` | Component của `prototype/ui.css` trong `@layer ui` (`.btn` `.badge` `.seg` `.tabs` `.card` `.row` `.callout` `.skel` `.empty` `[data-tip]` `.modal` `.drawer` `.toast` `.selbar` (thanh chọn nhiều, M-K11)…), cộng component prototype đặt trong màn mà nhiều màn dùng: `.jk-live` (chip đọc tự động), `.jk-steps` (stepper), `.jk-f` `.jk-prod` (hộp guard), `.ag-pop` `.ag-menu` (popover). Màn không khai lại các lớp này |
| `jig.js` | **ES module** helper (FR-169), API như `prototype/CONTRACT.md` cộng phần Jig cần. Cầu phục vụ ở `/ui/jig.js` |
| `brand.js` | 9 logo simple-icons (CC0) của `prototype/icons-brand.js`; 9 màu hãng là ngoại lệ duy nhất của luật không mã màu thô |
| `chung.js` | Phần nền 1.22 (trước là `ui/jig.js`, gốc `cau/trang/chung.js`): header Project, workspace (FR-133), nhớ env, phiên PROD, mã nhớ, Touch ID. Cầu chèn ở `__CHUNG__` của mọi trang. Màn dựng lại vẫn nạp để có các phần này; luật riêng của màn trong đó dời dần về màn |
| `token.css`, `thanh-phan.css`, `trang.css`, `cong-cu.css`, `cong-cu.js`, `mau.html` | Nợ 1.22 cho trang chưa dựng lại: tên token cũ là bí danh của token Midnight (không còn mã màu), component `j-*`. Màn dựng lại không dùng |

## Trang của một màn dựng theo prototype

```html
<!doctype html><html lang="en" data-theme="midnight"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jig</title>
<style>__MIDNIGHT__</style>
<style>@layer man{__PAGE_CSS__}</style>
</head><body><main class="view" id="view"></main>
<script>__CHUNG__</script>
<script type="module">__PAGE_JS__</script>
</body></html>
```

- `cau/pages.page_file(PAGE_DIR, "<màn>", <tệp css của màn>)` ghép `__PAGE_CSS__`, `__PAGE_JS__`; `pages.tool_page` điền `__MIDNIGHT__` (theme + `ui.css`), `__CHUNG__` (page_head: `JIG_DU_AN`, `JIG_WS`, `JIG_ENVS`, rồi `chung.js`). CSP chỉ cho style nội tuyến nên CSS nằm trong trang; script module nạp được từ `'self'`.
- `<màn>.js` mở đầu `import { JIG, html, icon, brand } from '/ui/jig.js';` rồi `JIG.screen('<màn>', { render(el, ctx) {…}, show() {…}, busy() {…} })`. Tệp có `import` là module: tên khai ở cột 0 không tính là toàn cục (`make ranh-gioi`); chỉ được thêm `JIG.<màn>`.
- CSS của màn: tệp CSS viết thẳng (trang bọc nó trong `@layer man{…}` như trên, nên phần chung `@layer ui` không đè được), mọi selector mang tiền tố màn (`.ch-` `.jk-` `.gl-` `.ag-` `.sm-` `.sh-` `.ap-` `.st-`).
- Shell nạp mỗi màn bằng iframe (như 1.22), `#view` của shell là `.view.full`; lề và cuộn nằm trong `main.view#view` của trang màn. `render` ném lỗi thì `jig.js` hiện thẻ lỗi tại chỗ.

## API `ui/jig.js`

Xuất: `JIG`, `html`, `raw`, `esc`, `$`, `icon`, `brand`, `LINE`, `BRAND`, `NAV`, `ENVS`, `ENV_C`, `HIGH`, `APPROVAL`, `store`, `sstore`, `SafeHTML`. `window.JIG` là chính `JIG`.

| Hàm | Ghi chú |
|---|---|
| `JIG.screen(id, { render(el, ctx), show?(), busy?() })` | `ctx = { ws, project, envs, sub }` (`envs` = `JIG_ENVS`; rỗng là rỗng; còn PROD của Project tới AC-422, màn theo nguồn đưa qua `withProd`; PROD nhớ của cửa sổ giữ ở `JIG.env`, danh sách của màn quyết); `show` khi shell mở lại màn; `busy()` trả câu việc dở (shell hỏi trước khi đổi workspace) |
| `icon(name, cls?)` → SafeHTML | 51 icon của `LINE` (42 của `app.js` + 9 của `screens/ssh.js`: up, back, jump, more, file, upload, hide, pencil, edit), viewBox 24, stroke 1.8, currentColor |
| `brand(name, size=22, { mono, tile })` → SafeHTML | jenkins thường: huy hiệu tròn `--brand-tile`, glyph 78 %; helm dùng `tile` |
| `html\`…${x}…\`` → SafeHTML; `raw(s)` | giá trị chèn được escape; SafeHTML và mảng giữ nguyên |
| `JIG.envTabs({ envs, prod, onChange, busy })` → `.seg` | pill trượt, `aria-label=Environment`; `busy()` trả lý do thì giữ env, toast; nối shell (`envDang`, `nhanEnv`, `envDs`, viền PROD), nhớ env theo workspace qua `chung.js`; sự kiện `jig:env`. AC-411 (D-80): có khoá `prod` (kể cả `undefined` = chưa biết) thì danh sách = `withProd(envs, prod)`; không có khoá `prod` thì vẽ đúng `envs` như cũ. `seg.setProd(co)` thêm, bớt tab PROD khi hàng C-PROD-1 về muộn; `seg.envs()` danh sách đang vẽ. **Chỉ bấm của người dùng và `nhanEnv`/`chonEnvTay` của shell mới ghi nhớ env**; tab PROD chưa có hay bị bớt thì về env thấp đầu im lặng (phát `jig:env`, không ghi nhớ) nên PROD nhớ của cửa sổ còn cho màn khác; tab PROD về sau mà người dùng chưa bấm tab nào thì chọn lại PROD. Env thấp rỗng, không nhớ PROD: `JIG.env === ''`, màn vẽ trạng thái trống |
| `JIG.withProd(envs, co)` → `string[]` | AC-411, hàm thuần: `envs` bỏ PROD, thêm đúng một `'PROD'` cuối nếu `co`. `co`: `true`/`false`, hàng C-PROD-1 (`co === true`), mảng hàng (một hàng `co === true` là đủ), `null`/`undefined` = không. Không đổi mảng vào |
| `JIG.envMem(key)` → `{ get(ws), set(ws, e) }` | AC-411: nhớ env của thanh riêng (Waiting). `get`: sessionStorage `jig-m-<key>-<ws>` trước, rồi localStorage cùng khoá (bỏ nếu PROD). `set`: luôn sessionStorage; localStorage chỉ khi không phải PROD |
| `JIG.env`, `JIG.setEnv(e)` | env của trang |
| `JIG.tabs(items, { active, onChange })` → `{ el, select }` | items `{ id, label, icon? }`; label là chuỗi (escape) hay `html\`\`` |
| `JIG.modal({ title, body, actions, danger, width, onMount })` → Promise | Esc, bấm nền (kể cả nền phủ rail của shell) → `null` |
| `JIG.confirm({ title, body, confirm, danger, typeToConfirm })` → Promise<bool> | gõ đúng (phân biệt hoa thường) mới bật; Enter bấm |
| `JIG.guard({ title, body, confirm, danger, env, reason, code, prod })` → Promise<{reason, code, env}\|null> | hộp ghi Jenkins, Waiting: PROD callout đỏ + nút danger; gõ env ở PREPROD, PROD; `code: true\|'optional'\|false`; `reason: true\|'required'` (≥ 3 ký tự). Gửi cầu `xac_nhan` (env gõ), `ma_xn` (mã) |
| `JIG.drawer({ title, sub, width=760, actions, onClose })` → `{ el, root, close }` | Esc (không khi có hộp trên), bấm nền, `[data-close]` |
| `JIG.popover(anchor, html, { width=260, onClick })`, `JIG.closePop()` | `.ag-pop`; `[data-act]` gọi `onClick(act, nút)`, `data-keep` giữ mở |
| `JIG.toast(msg, type='ok', { action, ms })` → phần tử | `ok` `err` `warn` `info`, `role=status`, 3,2 giây (`JIG.TOAST_MS`). AC-331: `action: { label, onClick }` thêm nút `.btn ghost sm` và nút đóng, giữ tới khi bấm (bấm gọi `onClick` một lần rồi tắt; đóng thì không gọi); `ms` số là hạn riêng, `0` hay `Infinity` không tự tắt; `t.dong()` tắt từ ngoài |
| `JIG.copy(text, label='Copied')` | |
| `JIG.liveChip(tip)` + `JIG.poller(host, giây, run, { source, paused })` → `{ now, reset, stop }` | «Updated just now · next in Ns», «· paused» khi có hộp, ngăn kéo hay `paused()`, «Reading <source>…»; không đọc khi trang ẩn hay màn không hiện |
| `JIG.stepper(steps)`, `JIG.stageIcon(name)` | steps `[{ n, st, ic? }]`, st: done run wait fail skip reuse rej todo na |
| `JIG.pageHead({ brandName \| iconName, title, sub, actions })` | huy hiệu 40×40, logo 24 |
| `JIG.ago(phút)` | just now, N min ago, N h ago, N d ago |
| `JIG.sub()`, `JIG.setSub(s)` | đoạn sau `/` của hash shell (`#setup/tools`) |
| `JIG.get(path, o?)`, `JIG.post(path, body, o?)` | JSON; header Project, workspace do `chung.js` gắn; lỗi mạng → `{ loi }`. `o = { signal, task, du_an }` (AC-470): `task` → `X-Jig-Task`, `du_an` → `X-Jig-Project`; bị abort → kết quả huỷ, không phải «Jig cannot be reached.» |
| `JIG.task(nhan, fn, opts)` → kết quả của `fn` | tác vụ hiện trên rail và dải của shell; xem «Tác vụ» dưới đây |
| `JIG.ws()`, `JIG.fullView(on)`, `JIG.store.get/set`, `JIG.sstore.get/set`, `JIG.sleep` | `store` khoá `jig-m-*` ở localStorage; `sstore` cùng khoá ở sessionStorage (của riêng cửa sổ), `set(k, null)` xoá |
| `JIG.prodGate(src, quyen, act)` → `{ on, tt, why, fix, fixLabel, of, nguon }` | AC-369 (FR-234), hàm thuần. `src` = C-PROD-1 của nguồn (`cau/prod_access.py`), `quyen` = C-PROD-2 của mục `{ quyen: {act}, ly_do: {act} }` (hay `{ act }` trần), không có (API) = không áp dụng. `dang_kiem`/`null` → tắt «Checking access…»; `khong_dung` → bật (`na`); trạng thái khác `san_sang` → tắt, `why` = `ly_do`, `fix` = `sua` (`setup:prod:<nguon>`), `of: 'src'`; `quyen[act] === false` → tắt, `of: 'item'`; `null` → bật, `tt: 'chua_ro'` «Permission not checked» (Q-A). `kiem_lai` không đổi gì |
| `JIG.prodGateAll([{ src, quyen, act }])` | nút thanh lô (Waiting, lô Argo): một mục tắt thì tắt, «n of m selected cannot <act>: <lý do>»; rỗng → tắt «Nothing selected.» |
| `JIG.prodNote(src, { retry, who })` → SafeHTML | callout `id="pg-<nguon>"`: `.callout.info` «Checking access to …» khi đang kiểm; `.callout.err` lý do + nút `[data-pg-fix]` (Open Setup / Sign in AWS / Edit login) + Retry `[data-pg-retry]` khi có `retry` (hàm gọi lại; mọi Retry phát `jig:pg-retry`); sẵn sàng: rỗng hay «as <danh_tinh>» khi `who`. **Màn dùng `prodBtn` phải vẽ `prodNote` của nguồn**: nút tắt vì nguồn chỉ trỏ `aria-describedby` vào callout này |
| `JIG.prodBtn({ label, icon, kind, act, src, quyen, id, attrs, gate })` → SafeHTML | nút ghi PROD. Tắt: `disabled aria-disabled="true" data-pg-tat`; lý do mục: `<small class="pg-why" id="<id>-why">` ngay sau nút, `aria-describedby`. `chua_ro`: bật kèm «Permission not checked». Không bao giờ chỉ để lý do trong `title`. `gate` = kết quả có sẵn (`prodGateAll`). `attrs` `{ tên: giá trị }` (escape) hay chuỗi HTML tin được |
| `JIG.prodCheck({ act, src, quyen, id, attrs, checked, gate })` → SafeHTML | ô `.check` chọn dòng cùng luật `prodBtn` |
| `JIG.openSetup(dich)` | đường duy nhất mở Setup tại một mục: shell `jigMoSetup(dich)` (chờ khung Setup nạp lười rồi `moO`); `setup:prod:<n>` → `#setup/prod-<n>`; id cũ (`c-gd`, `c-jenkins`) giữ; không có shell thì đặt hash |
| `[data-pg-tat]`, `[data-pg-fix]`, `[data-pg-retry]` | bộ chặn pha capture gắn muộn một lần mỗi document (lần đầu gọi `prodBtn`/`prodNote`/`prodCheck`): click trúng `[data-pg-tat]` bị chặn kể cả khi ai gỡ `disabled` hay màn vẽ lại; `[data-pg-fix]` gọi `openSetup` |
| `JIG.addRepo({ repo, ung_vien, ma, app, env, anh })` → Promise | AC-553 (FR-291): hộp thêm một repo vào Project; xem «Thêm repo» dưới đây |

## Thêm repo (`JIG.addRepo`, FR-291, AC-553)

```js
const r = await JIG.addRepo({ repo: 'order-api', ung_vien: ['order'], ma: 'pay', app: 'pay-order-sit', env: 'SIT', anh: ['reg/aeh/order-api:1.2'] });
if (r.ok) { await load(true); … } else if (r.huy) … else /* r.loi, r.cau */ …   // không bao giờ reject
```

- Kết quả: `{ ok: true, ma, repo, gitlab, so }` (`repo` là tên thật GitLab trả, có thể khác hoa thường gợi ý; `so` số repo của Project) | `{ huy: true }` (Cancel, Esc, bấm nền; không ghi gì) | `{ loi, cau }` (cầu từ chối lần Add cuối, câu đã hiện trong hộp; `cau` là nguyên trả lời của cầu).
- Đầu vào: `repo` gợi ý (sửa được); `ung_vien` ≤ 5 tên khác, hiện thành nút; `ma` Project đích chọn sẵn (thiếu: `jigDuAn()` của shell, rồi `JIG_DU_AN`); `app`, `env`, `anh` chỉ để hiện dòng ngữ cảnh. Không mã xác nhận, không Touch ID (Q1-7).
- Project đích chỉ trong `JIG.ws().du_an` của cửa sổ (All projects: chỉ `ma`). Đổi Project đích hay sửa tên thì kết quả cũ bỏ, phải Find lại.
- Find: `POST /du-an/tim { link, luot, ma }` với `X-Jig-Project` = Project đích, bọc `JIG.task('Finding a repo in GitLab')`; tiến độ thật từ `GET /du-an/tim/tien-do?luot=` mỗi 1 s. Cancel, Esc, đổi tên, đổi Project lúc đang Find → `POST /du-an/tim/huy { luot }` rồi abort; `pagehide` gửi bằng `fetch(keepalive)`.
- `nhieu`: danh sách `ung_vien` (đường GitLab), bấm một thì Find lại bằng `link` của nó. `khong-ten` và lỗi khác: câu của cầu, hộp vẫn mở.
- Add tắt (lý do ở chân hộp) khi: đang Find, chưa có kết quả, dòng không có job Jenkins, đã trong Project, một dòng đã trong Project mà không có job (gửi sẽ gỡ nó), nhiều dòng mà chưa chọn.
- Add: `POST /du-an/cap-nhat { repos, ma }`, `X-Jig-Project` = Project đích; `repos` = repo chọn ∪ mọi dòng `trong` của lượt (cầu gỡ repo trong lượt quét mà không được chọn). Đang ghi: Cancel, ô tên, Project khoá; đóng hộp lúc đang ghi thì kết quả là của lần ghi.
- Xong: toast «<repo> added to <Project>», `top.jigNapLai(ds)` với `ds` = khung đã nạp trong `ct jk gt ar sm ap` trừ khung gọi và khung có `jigDangDo()`; ngoài shell thì bỏ. Activity do cầu ghi (`DU-AN cap-nhat`).
- Gọi lần hai lúc hộp mở: cùng promise. CSS `.addrepo*` (M-K14). Test: `tests/them_repo.test.cjs`; e2e `tests/e2e_them_repo_wk.sh` (Mac).

## Tác vụ (`JIG.task`, FR-260, AC-470)

```js
const r = await JIG.task('Approving 3 MRs', async (t) => {
  const k = await t.post('/git/duyet', { iid }, { du_an: 'pay' });   // header X-Jig-Task (+ X-Jig-Project khi có du_an)
  return k;                                                           // task trả đúng thứ fn trả
}, { han: 90, nguon: 'GitLab', lo: { one: 'MR', many: 'MRs', done: 'approved' }, baoHuy: true, huyDuoc: true, chan: true });
if (r.huy) … else if (r.loi) … else …                                // xét huy TRƯỚC loi: kết quả huỷ vẫn có loi
```

- `t = { id, signal, huy, get(path, {du_an}), post(path, body, {du_an}), fetch(url, opts), tien(n, tong) }`. `id` 16 ký tự `[a-z0-9]` (khuôn lõi `runner.TASK_ID`), không mang tên màn.
- `t.fetch` giữ mọi header người gọi đặt (object hay `Headers`), thêm `X-Jig-Task` và `signal`; bị abort (cả lúc đọc thân) thì trả `Response` 200 JSON kết quả huỷ, không reject. Lỗi mạng khác ném như `fetch`.
- `layDa(ma, duong, t)`, `guiDa(ma, duong, than, t)` của `chung.js`: có `t` thì đi qua `t.fetch`.
- Kết quả huỷ phía trang (cùng khuôn với cầu, `xet/jig-svc-loi.md` §5.1): GET `{huy:true, kieu:'huy', loi:'Cancelled.'}`; ghi bị abort khi cầu chưa trả thêm `khong_ro:true` và câu Q-L2 «Cancelled. Jig stopped waiting, but <nguon> may already have done it. Check <nguon> before trying again.».
- `fn` trả hay ném thì tác vụ rời sổ (lỗi được ném lại). Shell được báo qua `top.jigTaskDoi(window)` mỗi lần sổ đổi (khai, `tien`, hộp mở hay đóng, xong, `pagehide`).
- `window.jigTasks()` → `[{ id, nhan, nguon, luc, han, huyDuoc, chan, n, tong }]`, `window.jigTaskHuy(id)`: có cả khi trang chạy không có shell (DOM test). Test của màn dùng cầu giả `tests/tac_vu_gia.cjs` (`cauGia({ tre, tra, khongTra, huyKq })`).
- `window.jigDangDo()` = `busy()` của màn rồi `«<nhãn> (still running)»` của mỗi tác vụ có `chan`, nối `'; '`. Màn không tự viết thêm câu «request still running» trong `busy()`.
- **Bọc từng lượt gọi cầu, không bọc hộp.** Hộp mở **đè lên** tác vụ (hộp mã, Touch ID: mức hộp lớn hơn lúc khai) thì tác vụ ẩn khỏi `jigTasks()` và đồng hồ dừng; tác vụ khai bên trong `JIG.modal`/`drawer` vẫn hiện và đếm.
- **Không khai:** poll (`JIG.poller`), đọc `?nen=1`, SSE, pty, nút Sign in AWS, dò profile, ngăn kéo MR.
- `chan:false` chỉ cho chờ trình duyệt đăng nhập (Q1-b): vẫn lên rail, không vào `jigDangDo` (đổi Project không hỏi, khung bị nạp lại thì tác vụ mất khỏi rail).
- `huyDuoc:false`: không có Cancel (SSH). Thứ tự Cancel (POST `/tac-vu/huy` trước, abort sau 1,5 s) và toast «Cancelled…» theo `lo`: AC-476.

## Kiểm
`make check` chạy: `tests/ui_kiem.py` (AC-56, AC-116, AC-260: token Midnight đúng prototype, tương phản, sàn của trang 1.22), `tests/kiem_mau.py` (`make kiem-mau`), `tests/kiem_icon.py` (trong `make ranh-gioi`: chỉ bộ icon prototype, không SVG tay, không emoji trong `man/*/trang`, nợ 1.22 ở `tests/kiem_icon_no.json` chỉ được giảm), `tests/khung_midnight.test.cjs` (AC-262). Đo 1:1 với prototype: `make do-1-1 MAN=<màn> [TRANG_THAI=…]` (`tests/proto/`).
