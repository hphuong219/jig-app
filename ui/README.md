# ui: phần chung của Jig (Midnight)

Một nguồn cho màu, chữ, khoảng cách, component và helper của mọi trang (PRD Jig Midnight §4.1, FR-167 đến FR-170). Không framework, không bước build.

| Tệp | Chứa gì |
|---|---|
| `theme/midnight.css`, `theme/frost.css` | **Nguồn màu duy nhất** (FR-167). `midnight.css`: token của `prototype/theme/midnight.css`, lệch M-K8, M-K5 (`--t-*`, `--tm-*`) và M-K12 (đen trung tính, giữ nhấn indigo). `frost.css`: theme Frost (zinc đen, nhấn trắng, tuyết), cùng bộ khoá màu, cộng token trang trí `--fr-*`. Hợp đồng theme ở mục «Theme» dưới đây |
| `theme-dau.js` | Script đầu `<head>` cầu chèn vào mọi trang HTML (`cau/pages.dau`, gọi từ `cau/server.py _send`): đặt `data-theme` trước lần vẽ đầu, nghe đổi theme, chuyển mượt |
| `ui.css` | Component của `prototype/ui.css` trong `@layer ui` (`.btn` `.badge` `.seg` `.tabs` `.card` `.row` `.callout` `.skel` `.empty` `[data-tip]` `.modal` `.drawer` `.toast` `.selbar` (thanh chọn nhiều, M-K11)…), cộng component prototype đặt trong màn mà nhiều màn dùng: `.jk-live` (chip đọc tự động), `.jk-steps` (stepper), `.jk-f` `.jk-prod` (hộp guard), `.ag-pop` `.ag-menu` (popover). Màn không khai lại các lớp này |
| `jig.js` | **ES module** helper (FR-169), API như `prototype/CONTRACT.md` cộng phần Jig cần. Cầu phục vụ ở `/ui/jig.js` |
| `brand.js` | 9 logo simple-icons (CC0) của `prototype/icons-brand.js`; 9 màu hãng là ngoại lệ duy nhất của luật không mã màu thô |
| `chung.js` | Phần nền 1.22 (trước là `ui/jig.js`, gốc `cau/trang/chung.js`): header Project, workspace (FR-133), nhớ env, mã nhớ, Touch ID. Cầu chèn ở `__CHUNG__` của mọi trang. Màn dựng lại vẫn nạp để có các phần này; luật riêng của màn trong đó dời dần về màn |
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
| `JIG.pageHead({ brandName \| iconName, title, sub, actions })` | huy hiệu 40×40, logo 24 (Frost: 48×48 bo 16, svg 24) |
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

## Theme (PRD theme Frost 2026-12-14, D-F1…D-F9)

- **Bộ khoá bằng nhau.** Mỗi `ui/theme/<id>.css` khai `html[data-theme="<id>"]` và ĐÚNG bộ khoá màu của `midnight.css` (kể cả `--t-*`, 21 `--tm-*`); thiếu khoá thì màu Midnight lọt sang qua `:root`. Không khai lại font, `--s-*`, `--r-*`, `--d-*`, `--ease`. Riêng Frost (F-V1-Q4, Authority 2026-12-15 Q4 «đổi cả cỡ như zip») có thêm MỘT khối hình học thứ hai chỉ gồm `--fs-*` (12/13/14/16/20/24), `--h-btn`, `--h-input` (38), `--rail-w` (80). `tests/ui_kiem.py` kiểm bộ khoá (F-V1, cả khối hình học) và tương phản (AC-56) cho từng theme. Token trang trí riêng của một theme mang tiền tố của nó (`--fr-*` của Frost) và không có ở theme khác: dùng kèm dự phòng, vd `var(--fr-kpi-shadow, var(--shadow-1))`.
- **Ghép và đặt theme.** Cầu ghép mọi `ui/theme/*.css` (midnight trước) sau `@layer ui, man, theme;` vào `__MIDNIGHT__`, `__CSS__`, shell. Script đầu `<head>` đọc `localStorage['jig-giao-dien']`: `ten_theme` (id có tệp, mặc định `midnight`) → `html[data-theme]`; `motion: 'calm'` → `html.jig-calm`; `snow === false` → `html.jig-tuyet-tat`; `snow_dong === true` → `html.jig-tuyet-dong` (AC-670, C-T1/C-T3: tuyết đọng đáy khung, khoá bool mặc định `false`, `gdSua` chỉ nhận đúng `true`); trang màn nằm trong `#view` của shell → `html.jig-trong`. `data-theme="midnight"` viết trong HTML chỉ là giá trị trước khi script chạy. `window.JIG_THEME = { ds, doc(), ap(g?, muot?) }`.
- **Theme phái sinh (D-S13, PRD theme Storm 2026-12-15, AC-653):** `ui/theme-dau.js` có bảng cứng `GOC = { storm: 'frost' }`, `window.JIG_THEME.goc(id)` trả gốc (`'frost'` cho `storm`, id cho theme khác). Lưu `ten_theme: 'storm'`; trên `<html>` đặt `data-theme="frost"` (bảng màu, hình học, mọi luật `[data-theme="frost"]` của màn dùng lại nguyên) + `data-troi="storm"`; theme không phái sinh không có `data-troi`. Frost ↔ Storm không bật `jig-doi-theme` (màu không đổi). `ui/theme/storm.css` không có khối token màu, chỉ token trang trí `--st-rain`, `--st-bolt`, `--st-flash` dưới `html[data-theme="frost"][data-troi="storm"], html[data-theme="storm"]` (vế 2 cho thẻ xem trước của Setup) và luật mưa, sét; `tests/ui_kiem.py` không kiểm bộ khoá của nó. Storm không có tuyết (shell không tạo `.fr-tuyet` khi có `data-troi`). Khoá `jig-giao-dien` của Storm (C-ST3, giữ trong `gdSua`): `rain` (mặc định `true`) → `html.jig-mua-tat` khi tắt, `lightning` (mặc định `false`) → `html.jig-set` khi bật, `set_min`/`set_max` (giây, nguyên, kẹp 5–600, mặc định 25/60, min > max đổi chỗ). Màn cần luật riêng cho Storm: `html[data-troi="storm"] .<tiền tố>-x`.
- **Đổi theme:** `JIG.setTheme(id)` → `true`/`false` (id không có tệp: không ghi, không đổi). Ghi `ten_theme` (giữ khoá khác), áp ở document gọi và mọi khung cùng origin (shell, iframe); cửa sổ tách, cửa sổ phụ nhận qua sự kiện `storage`. Không nạp lại khung. Đổi `snow`, `motion` thì ghi thẳng `jig-giao-dien` (Setup `lookSet`): mọi document khác nhận `storage`.
- **Chuyển mượt (D-F7):** mỗi document bật `html.jig-doi-theme` ~400 ms (transition màu nền, chữ, viền, bóng, fill, stroke, outline). Reduced-motion, Calm, trang ẩn: đổi tức thì. Gradient (`--bg-grad`, `--accent-grad`), ảnh rim và bảng màu xterm đổi một bước; cỡ, bo, đệm của Frost làm bố cục nhảy một nhịp (Q4 chấp nhận).
- **Sự kiện `jig-theme`** (window của từng document, khi theme, snow, snow_dong, rain, lightning, set_min, set_max hay motion đổi): `detail = { theme, goc, snow, snow_dong, rain, lightning, set_min, set_max, motion, doi }` (`doi`: bảng màu, tức `data-theme`, đổi; `theme` là id đã lưu, vd `storm`, `goc` là `data-theme`). Mọi khoá liệt kê được (AC-660): `JSON.stringify`/spread của detail có đủ mười khoá (AC-670 thêm `snow_dong` ngay sau `snow`, cả nhánh dự phòng của `JIG.setTheme`). Màn có thứ không đi theo CSS (xterm: `term.options.theme` từ `--tm-*`; icon dựng bằng `brandTheo`) nghe sự kiện này. `ui/jig.js` tự vẽ lại `[data-brand-theo]` và icon của mọi `.jk-step`. `ui/chung.js` `gdDoc()` cũng trả `ten_theme`, `snow`, `snow_dong`, `motion`.
- **Tuyết (D-F2; V2-3 thay D-F3: tuyết rơi SAU thẻ như zip):** một lớp `div.fr-tuyet` do shell tạo trong `#view`, **dưới** iframe của màn (`z-index:0`, `section.man` `z-index:1`), `pointer-events:none`, `aria-hidden`; chỉ khi Frost + `snow !== false` + không Calm + không reduced-motion; Midnight không có phần tử nào. Ẩn ở màn SSH. Ở Frost, trang màn (`html.jig-trong`) có `html, body` nền **trong suốt** (`@layer theme`, thắng CSS màn); shell vẽ nền: `body` chấm 18 px (`--fr-dots`) dưới rail /90, `.main` `--bg-grad` (snowy-panel-gradient phủ chung đầu trang và vùng màn). **Màn:** đừng đặt nền cho `html`, `body`, `.view` ở Frost; thẻ, băng, bảng giữ nền đục (`--surface`, `--surface-2`…) để tuyết chỉ hiện giữa các khối; phần tử trong suốt (vd Explorer SSH 80 %) sẽ thấy nền panel. Cửa sổ tách, trang 1.22 mở riêng giữ `--bg-grad` của mình. Màn không vẽ tuyết riêng.
- **Hình học Frost** (`ui/ui.css` khối Frost, Q4): cột nội dung `body>.view:not(.full)` tối đa 1152 px gồm lề 32, căn trái (padding phải `max(32px, 100% - 1120px)`); rail 80, mục 64×56 chữ 12/500, không vạch trái, icon 20; đầu trang ô icon 48 bo 16 (svg 24), h1 24/32, dòng phụ 14/20; khoảng giữa khối 24 (`.page-head`, `.toolbar`, `.tabs`; `.selbar` 16); `.btn` viên 38 chữ 14/500 icon 18, `.btn.sm` viên 26 12/500, `.btn.primary` trắng đặc + `--fr-btn-glow` (rê: mờ .9), `.btn.danger/.ok` nền container đặc viền tone/40; `.card` bo 24, `.card-head` 16/24 h3 20/28, `.card-pad` 24; `.seg` bo 16 (mục 12), `.seg[aria-label=Environment]` viên; `.tabs` cách 24, gạch trắng không glow; `.input/.select` cao 38 bo 12 nền `--fr-sunken`, viền giữ `--line-control` (M-K8); ô tìm viên; `.badge` 12/500 có viền màu trạng thái 30 %; `.tag` nền lõm chữ `--ink-2`; `.row.head` 12/500 `--ink-2`; `.modal` bo 24 viền `--fr-hi-border`, không dải chân, nút chân 30 px; `.drawer` chỉ rim, đầu 48; `.toast` nền đặc theo loại (ok/err) bo 16 12/500; `.empty` vòng icon 48, `>b` 20/600; `.ag-pop` bề mặt glow-violet; stepper vòng 20 đơn sắc theo trạng thái nối 12×1; `.jk-av`, `.gl-av` trung tính. CSS màn (`@layer man`) đè được tất cả; màn tự đặt cỡ riêng (KPI, cao hàng, cột bảng) cho khớp cột 1088.
- **Trang trí Frost có sẵn**: `.card` (rim + vân + `--fr-card-grad`, bóng `--fr-card-shadow`), `.drawer` (chỉ rim), `.modal` (rim + vân + `--fr-hi-grad`, `--fr-hi-shadow`); **thẻ lồng** (`.card .card`, `.drawer .card`, `.modal .card`) phẳng: không rim, vân, gradient, bóng, bo 16. `.topbar` (`--fr-header-bg` /80, `--fr-header-shadow`, `z-index:4` để bóng nổi trên vùng màn), `.rail` (`--fr-rail-shadow`).
- **Rim tuyết, vân băng (V2-1, V2-2):** path SVG nguyên văn của zip (`SnowbankRim` dải liền .82 cao 10 px kéo giãn hết bề rộng; `FrostVeins` nét `#D4D4D8` .8 px mờ .25, ô 160×112 góc trên phải) thành data URI trong `frost.css`. Ba ảnh cùng khung «100 % × 112 px ở đầu thẻ» nên thay nhau được trong cùng MỘT lớp nền: `--fr-deco-img` (rim + vân), `--fr-rim-img` (chỉ rim), `--fr-veins-img` (chỉ vân); đi kèm `--fr-deco-size` (`100% 112px`), `--fr-deco-pos` (`0 0`), `--fr-deco-rep` (`no-repeat`), mỗi biến một mục. Ảnh nằm trong nền nên luôn ở SAU chữ, nút. **Tắt trên một thẻ:** `--fr-deco-img: none` (gradient, bóng giữ nguyên). **Chỉ rim (bỏ vân khi góc phải có nút, ô tìm):** `--fr-deco-img: var(--fr-rim-img)`. **Tắt cả gradient:** `background-image: none`. Trên pseudo-element dùng lớp `background` đủ cỡ: `--fr-rim`, `--fr-veins`, `--fr-deco`. (Bản cũ: `--fr-rim-a/-b` răng cưa và bộ 10 mục đã bỏ; `--fr-deco-img:none` trước đây làm lệch 4 danh sách và mất gradient.)
- **Biến `--fr-*` cho màn** (trong `frost.css`): `--fr-card-grad`, `--fr-card-shadow`, `--fr-hi-grad`, `--fr-hi-shadow`, `--fr-hi-border` (`#2E2B4A` viền thẻ nổi, hộp thoại), `--fr-hi-bg` (nền container tím, bước đang chạy), `--fr-kpi-grad`, `--fr-kpi-shadow` (`.stitch-kpi`, đáy tối dần như zip), `--fr-btn-glow`, `--fr-merge` (`#A78BFA` nút Merge/Send), `--fr-on-merge` (chữ trên nút đó), `--fr-merge-glow`, `--fr-ok-bg` (`#102A22`), `--fr-err-bg` (`#2D161A`), `--fr-sunken` (`#09090B` ô nhập, mã, giếng tối), `--fr-header-bg`, `--fr-header-shadow`, `--fr-rail-shadow`, `--fr-dots`, `--fr-toast-shadow`, `--fr-scroll`, `--fr-scroll-hover`, rim/vân ở trên, `--fr-snow`.
- **Icon theo theme:** `brandTheo(n, size, opts)` (`ui/jig.js`): Frost → icon nét đơn sắc của `FROST_ICO` (jenkins tool, gitlab merge, argo box, amazonaws key, postman globe, sonarqube activity, helm pod, kubernetes pod, gnubash terminal) có `width/height = size`; theme khác → `brand(n, size, opts)` y prototype. Màn dùng nó thay `brand()` ở chỗ cần đơn sắc và tự vẽ lại khi `jig-theme` (hay bọc trong phần tử `data-brand-theo` của `pageHead`). `JIG.stageIcon` đã theo theme; `JIG.stepper` ở Frost vẽ icon theo trạng thái (✓ `check`, ↑ `upload` chạy, ✕ `x`, đồng hồ chờ, todo/skip để trống cho gạch CSS).
- **Màn thêm trang trí Frost:** viết trong CSS của màn (`@layer man`), selector `html[data-theme="frost"] .<tiền tố>-x`, chỉ dùng `var(--…)` (mã màu thô chỉ được ở `ui/theme/`, `tests/kiem_mau.py`), không SVG viết tay hay `data:image/svg` trong `man/*/trang` (`tests/kiem_icon.py`; ảnh rim/vân lấy qua biến), không thêm phần tử (đo 1:1). Ví dụ:
  ```css
  html[data-theme="frost"] .jk-stat{border-radius:16px;background-image:var(--fr-kpi-grad);box-shadow:var(--fr-kpi-shadow)}
  html[data-theme="frost"] .sm-table{--fr-deco-img:none}                       /* bảng không rim, giữ gradient */
  html[data-theme="frost"] .ap-req{--fr-deco-img:var(--fr-rim-img)}            /* rim, không vân (nút ở góc phải) */
  html[data-theme="frost"] .gl-merge{background:var(--fr-merge);border-color:var(--fr-merge);color:var(--fr-on-merge);box-shadow:var(--fr-merge-glow)}
  html[data-theme="frost"] .sm-prof::before{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--fr-deco);pointer-events:none}
  ```
  Hoạt ảnh của màn tự đổi màu theo token; keyframe riêng của theme đặt tên mới trong `ui/theme/<id>.css`, không định nghĩa lại keyframe của prototype.

## Kiểm
`make check` chạy: `tests/ui_kiem.py` (AC-56, AC-116, AC-260: token Midnight đúng prototype trừ lệch có mã, tương phản mọi theme, sàn của trang 1.22; F-V1 bộ khoá Frost; F-V6 Midnight trung tính), `tests/kiem_mau.py` (`make kiem-mau`), `tests/kiem_icon.py` (trong `make ranh-gioi`: chỉ bộ icon prototype, không SVG tay, không emoji trong `man/*/trang`, nợ 1.22 ở `tests/kiem_icon_no.json` chỉ được giảm), `tests/khung_midnight.test.cjs` (AC-262; F-V2 `JIG.setTheme`, F-L2 `theme-dau.js`). Đo 1:1 với prototype: `make do-1-1 MAN=<màn> [TRANG_THAI=…]` (`tests/proto/`).
