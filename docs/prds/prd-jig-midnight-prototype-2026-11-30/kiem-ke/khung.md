# Kiểm kê KHUNG CHUNG prototype Jig (Midnight) ↔ Jig 1.22.2

Nguồn: `prototype/` = `scratchpad/archive1/prototype` (CONTRACT.md, index.html, app.js, data.js, ui.css, theme/midnight.css, icons-brand.js).
Jig = `~/projects/phuonglh/factory-agent-jig-ui/cfm-devops-console` (shell.html, ui/token.css, ui/thanh-phan.css, app/phim.js, app/main.swift, cau/trang/chung.js, cau/pages.py, tests/ui_kiem.py).
Ký hiệu: **[QĐ]** = chênh lệch cần chủ dự án quyết trước khi viết FR "1:1".

---

## 1. Rail

### 1.1. Prototype (app.js:68-76, 165-174; ui.css:18-30)
Thứ tự DOM trong `nav.rail#rail` (dọc, 72 px `--rail-w`, nền `--rail`, viền phải `--line`):

| # | Phần tử | id / href | Nhãn | Icon | Tooltip `data-tip` | Phím |
|---|---|---|---|---|---|---|
| 0 | `button.rail-ws#ws-btn` | — | chữ cái đầu tên ws | ô màu `--ws` | `<Name> — switch workspace` | — |
| 1 | `a.rail-item` | `#cho` | Waiting | nét `hourglass` | `Waiting` | **không có** |
| 2 | 〃 | `#jenkins` | Jenkins | `brand('jenkins')` → **huy hiệu tròn nền sáng** | `Jenkins ⌘1` | ⌘1 |
| 3 | 〃 | `#git` | **GitLab** | brand gitlab | `GitLab ⌘4` | ⌘4 |
| 4 | 〃 | `#argo` | **Argo CD** | brand argo | `Argo CD ⌘6` | ⌘6 |
| 5 | 〃 | `#secret` | Secrets | brand amazonaws | `Secrets ⌘2` | ⌘2 |
| 6 | 〃 | `#ssh` | SSH | nét `terminal` | `SSH ⌘3` | ⌘3 |
| 7 | 〃 | `#api` | API | brand postman | `API ⌘5` | ⌘5 |
| — | `div.rail-sep` (flex:1, đẩy phần dưới xuống đáy) | | | | | |
| 8 | `a.rail-item` | `#find` | Find | nét `search` | `Find any action ⌘⇧P` | ⌘⇧P |
| 9 | `a.rail-item` | `#setup` | Setup | nét `gear` | `Setup ⌘,` | ⌘, |

- **Logo** (icons-brand.js, simple-icons CC0, khoá `window.BRAND` → màu `c`): amazonaws `#FF9900`, argo `#EF7B4D`, gitlab `#FC6D26`, gnubash `#4EAA25`, helm `#0F1689`, jenkins `#D24939`, kubernetes `#326CE5`, postman `#FF6C37`, sonarqube `#4E9BCD`. SVG 24×24 một `path`, `fill = c` (hoặc `currentColor` khi `mono`).
- **Jenkins**: `brand('jenkins')` không mono/tile → `span.ico.brand-disc` tròn `size×size`, nền `var(--brand-tile)` (#E8ECF8), SVG bên trong `round(size×0.78)` (app.js:56). Áp ở mọi chỗ gọi brand jenkins (rail 22 px, pageHead 24 px).
- **Helm** (`tile:true`): `span` vuông `(size+8)`, `border-radius:6px` (số thô, = `--r-2`), nền `--brand-tile` (app.js:58). Không dùng ở rail; dùng trong pipeline màn Jenkins.
- **Ô mục**: 60×≥54 px, `--r-4`, nhãn 10.5 px/500, `--ink-2`; hover nền `--surface-2` + chữ `--ink`, icon nhấc `translateY(-1px) scale(1.08)` spring 200 ms; `.on` nền `--surface-3` + vạch trái 3 px `--accent-grad` + `--glow` (left:-6px, top/bottom 12px). Logo khi không `.on`: `filter:saturate(.75) brightness(.92)`.
- **Số Waiting** `span.count`: tuyệt đối top 4/right 8, cao 16, `--r-full`, nền `--accent`, chữ `--on-accent` 10 px/700. Dựng ở `renderRail` nếu `JIG.waitingCount(ws)>0`; `cho.js:10-18` cập nhật sau **mỗi hashchange và mỗi click** (setTimeout 0): =0 thì gỡ; khác số cũ thì thêm `.ch-bump` (cho.css:5: `chBump .45s --ease-spring`, scale 1.35 ở 40%) — bump cả khi **giảm** và lần xuất hiện đầu. Số = MR cần tôi approve + build chờ approve (GOP-Y §1).
- **Ô workspace** `.rail-ws`: 44×44, `--r-4`, nền màu ws (`--ws-1` EduAI, `--ws-2` CFM), chữ `--ink-inv` `--fs-lg`/700, `--shadow-1`, hover `scale(1.06)` spring. Bấm → `JIG.modal` **"Switch workspace"**, body `Each workspace has its own projects, tools and secrets.`, mỗi ws một nút (chấm màu + tên), ws hiện tại `kind:'primary'`, không nút Cancel (Esc/bấm nền = huỷ). Chọn → lưu `jigp-ws`, dựng lại rail + màn, toast `Switched to <Name>` (chọn lại ws đang dùng cũng toast).
- **Phím** (app.js:207-210, listener `window`): ⌘⇧P palette; ⌘1 jenkins, ⌘2 secret, ⌘3 ssh, ⌘4 git, ⌘5 api, ⌘6 argo, ⌘, setup. `preventDefault`, không loại trừ ô nhập.
- **Router**: hash `#<id>[/sub]`, mặc định và id lạ → `jenkins`; `#find` mở palette trên màn cuối (`jigp-last`) rồi `replaceState` về màn đó.
- **Biến thể từ Setup › Appearance/Tools** (setup.js:6-16, setup.css:4-14): `st-rail-icon` (rail 58 px, ô 44×44, ẩn nhãn), `st-rail-right`, `st-hide-<id>`, cỡ chữ sm/md/lg (nhân `--fs-*` 0.92/1/1.1), Motion Full/Calm.

### 1.2. So với rail Jig 1.22 (shell.html:112-122, 16-36, 284-305, 1066-1090; app/phim.js:14)

| Mục | Prototype | Jig 1.22 | Ghi chú |
|---|---|---|---|
| Thứ tự | ws · Waiting · Jenkins · GitLab · Argo CD · Secrets · SSH · API · ⟂ · Find · Setup | (ws khi `html.co-ws`) · Waiting · Jenkins · Git · Argo · Secrets · SSH · API · Find · Setup · nút thu `#menu-nut` (`.dau-menu`, hàng 11) | **Thứ tự trùng** (`RAIL_MA = cho, jenkins, git, argo, secret, ssh, api`). Prototype không có nút thu rail **[QĐ]** |
| Nhãn | GitLab, Argo CD | Git, Argo | **[QĐ]** đổi nhãn (kéo theo palette "Go to Git", `TEN_CONG_CU`) |
| Tooltip | `data-tip` CSS, `"Jenkins ⌘1"`, `"Secrets ⌘2"`, `"Waiting"` | `title` native, `"Jenkins (⌘1)"`, `"Fetch Secrets (⌘2)"`, `"Waiting on me"` (+ số) | khuôn chuỗi khác; `data-tip` chỉ hiện khi hover, không khi focus bàn phím |
| Icon | logo hãng màu (Jenkins huy hiệu, AWS, GitLab, Argo, Postman); nét cho Waiting/SSH/Find/Setup | toàn bộ nét đơn sắc `currentColor`; Jenkins là hình bánh răng (`.dac` tô đặc) | phải thêm brand SVG + `--brand-tile` |
| Phím | ⌘1 Jenkins, ⌘2 Secrets, ⌘3 SSH, ⌘4 Git, ⌘5 API, ⌘6 Argo, ⌘, Setup, ⌘⇧P Find; Waiting không phím | **giống hệt** (LENH shell.html:1065-1090; phim.js bắt ở pha capture cả trong iframe terminal) | Không chênh. Prototype không cần bắt trong iframe |
| Find | `a href="#find"`, không in phím | `button#rail-tim`, in `<kbd>⌘⇧P</kbd>` dưới icon (ẩn ở rail-icon) | **[QĐ]** có in kbd hay không |
| Hash Setup | `#setup` | `#cai-dat` | chỉ là id nội bộ |
| Kích thước | rail 72, ô 60×54, chữ 10.5 px, icon 22 | rail 52 (`--rong-ray`; 44 rail-icon, 50 rail-icon+ws), ô 48×44 (`cao-nut+k-6` × `cao-nut+k-5`), chữ 12 px, icon 20 | **[QĐ]**: 10.5 px phạm sàn FR-61 (≥12 px, AC-116); AC-144 ghim `--rong-ray:52px` |
| Mục đang chọn | nền `--surface-3`, vạch 3 px gradient + glow, left −6 | nền `--select`, chữ `--accent-ink`, vạch 3 px `--accent`, left −2 | |
| Số Waiting | `.count` 16 px, accent, 10 px/700, bump .45 s ×1.35 mọi lần đổi | `#n-cho.cho-n` 16 px, accent, 12 px/600, không bump; `?` khi nguồn đọc lỗi; title kèm câu | nghiên cứu animation #14: bump **chỉ khi tăng**, 1.15, 200 ms **[QĐ]** |
| Số SSH | không có | `#n-ssh` (xanh `--ok`, đỏ `.hk-n`) + mũi `›` | **[QĐ]** bỏ hay giữ |
| Ô workspace | luôn có; ô màu 44 px, **một** chữ cái; bấm mở **modal** | chỉ khi đã tạo ws (SM-WC1); `.j-ws` 28 px **hai** chữ + tên dưới (`.chu`), chấm chạy `.ws-chay` (`--vua`); bấm mở **menu nổi** `.ws-menu` (role=menu, ↑↓ Home End Esc): mỗi ws (ô màu, tên, Project, "n waiting", running), `hr`, `Open in new window`, `New workspace…`, `Manage workspaces…`; có "All projects" | **[QĐ] lớn**: modal vs menu; prototype thiếu số chờ/ws, All projects, New/Manage |
| Ẩn/sắp xếp | ẩn qua `st-hide-*` | FR-125 `thu_tu`, rail-icon, rail-phai, ben-phai; FR-109 ẩn theo vai (GOP-Y §7 yêu cầu bỏ vai) | |

---

## 2. Topbar, crumb, PROD, palette

### 2.1. Topbar (index.html:22; app.js:183; ui.css:31-35)
- `header.topbar` cao 48, padding 0 `--s-7`, viền dưới `--line`, nền `--glass` + `backdrop-filter:blur(12px)`.
- `#crumb` (`--fs-sm`, `--ink-2`, gap `--s-3`): `span.dot` (màu ws) · **`<b>`Tên ws`</b>`** · `/` (`.faint`) · project (`ws.project`, vd `eduai-workshop-adlc`, `classforme`) · `/` · **`<b>`Nhãn màn`</b>`** (nhãn NAV; màn không có trong NAV → `Setup`).
- Bên phải: `.grow` + `span.badge.info` **"Prototype · mock data"** (chỉ prototype, §8).
- `JIG.fullView(true)` (chỉ SSH) ẩn topbar, `#view.full` bỏ padding.
- **Jig 1.22 không có topbar/crumb** (rg `topbar|crumb` trong shell.html chỉ 2 chỗ không liên quan). Mỗi trang có "hàng Project" (`hangDuAn`, chung.js:67-81) + hàng mục `.nav`, cuối hàng là chip **Connections** `.j-kn` (FR-104) và nút **Activity** (FR-106). **[QĐ]**: thêm topbar? Connections/Activity/chip "PROD session · n min left" (FR-101) đặt đâu — prototype không có chỗ cho chúng.

### 2.2. Viền PROD
| | Prototype | Jig 1.22 |
|---|---|---|
| Kích hoạt | `body.prod` khi `JIG.env==='PROD'` (setEnv, mỗi route) — env **toàn cục**, nên mọi màn (cả SSH, Setup, Waiting) đều viền khi env nhớ là PROD | `body.prod` qua `veProd()` chỉ khi trang đang xem có thanh env hiện và đang ở PROD (shell.html:247) |
| Vẽ | `body.prod .main{box-shadow:inset 0 0 0 2px var(--env-prod)}` — 2 px, **chỉ vùng main** (rail không viền) | `body.prod::after{position:fixed;inset:0;z-index:100;border:3px solid var(--nang)}` — 3 px, **cả cửa sổ** |
| Thanh env | `.seg` thường, không đổi màu, không câu; màn tự thêm `callout err` "PRODUCTION · Jenkins PROD" (jenkins.js:150) | `.j-env.prod` cả thanh đỏ `--nang` + "You are working on PRODUCTION" |
| Nhớ PROD | `jigp-env` localStorage → mở lại vào thẳng PROD | không tự vào PROD (`wsBoProd`, chung.js:41-45): mở app/đổi ws bỏ PROD; PROD nhớ ở sessionStorage của cửa sổ |
**[QĐ]**: GOP-Y §0.2 nói "giữ như FR-101" → đề xuất giữ hành vi Jig (3 px cả cửa sổ, không tự vào PROD), chỉ đổi màu sang `--env-prod`.

### 2.3. Palette lệnh (app.js:192-205)
- Mở: ⌘⇧P hoặc rail Find. `JIG.modal` title **"Find any action"**, rộng 560, không footer.
- Ô `input.input` placeholder **"Type a command…"**, focus sau 30 ms.
- Mục (theo thứ tự): `Go to Waiting`, `Go to Jenkins`, `Go to GitLab`, `Go to Argo CD`, `Go to Secrets`, `Go to SSH`, `Go to API`, `Open Setup`, `Setup → Appearance` (`#setup/appearance`), `Setup → Tools` (`#setup/tools`). Mỗi mục `a.row` (1 cột, bo 8 px), không in phím tắt.
- Lọc: `includes` không phân biệt hoa thường. **Enter → mục đầu tiên** đang hiện; click → đi theo href. Không có ↑/↓ chọn mục, không có lệnh ngữ cảnh. Esc/bấm nền đóng.
- Jig `.bang` (shell.html:85-105, 135, 1040-1134): `role=dialog` "Command palette", cố định top 10vh, 560 px, ~45 lệnh (Go to…, SSH, Appearance, Refresh ⌘R, Keyboard Shortcuts, Activity, Sign in to PROD…), cột phím `kbd`, chế độ lệnh/phím, xếp hạng `xepLenh`, ↑↓. Nghiên cứu animation §4: palette **không** hoạt ảnh — prototype có `pop` spring 320 ms. **[QĐ]**: 1:1 nghĩa là giữ tập lệnh Jig trong vỏ hình của prototype?

---

## 3. Helper UI (`window.JIG`, app.js)

| Helper | Hợp đồng | Chi tiết đo được | Jig 1.22 tương ứng |
|---|---|---|---|
| `toast(msg, type='ok')` | `ok`·`err`·`warn`·`info` | `.toasts` fixed phải/dưới `--s-7`, xếp cột gap `--s-4`; `.toast role=status` icon (ok=check, err/warn=alert, info=info; màu `--ok/--err/--warn/--info`) + msg **HTML** (innerHTML); 260–420 px, nền `--glass` blur 12. **Hiện 3200 ms**, rồi `.out` 200 ms, gỡ ở 220 ms. Vào `toastIn` 320 ms spring | `baoNho(t)` (shell.html:160-163): chỉ **chữ** (textContent), không loại/icon; nền `--ink` chữ `--surface`; 4000 ms (chưa có ws) / 5200 ms xếp chồng `bottom:60px`, max 360/380 |
| `copy(text,label='Copied')` | clipboard + toast ok `"<label>: <code>text</code>"` | | không có helper chung |
| `modal({title, body, actions, danger, width, onMount})` → Promise<value\|null> | | `.backdrop` z80 `--overlay` blur 4; `.modal` `min(520px,92vw)` (hoặc `width`), max-h 86vh, `--r-5`, `--shadow-3`, `pop` 320 ms spring; head `h2 --fs-xl`, `danger` → tiêu đề `--err-ink`; foot phải, nền `--surface-2`. **Esc → null; bấm nền → null**; nút → `value`. Focus đầu: `.btn.primary/.danger/.ok` rồi `.btn`. Không bẫy focus, không trả focus khi đóng | `<dialog>` riêng từng trang (vd `#bx` jenkins.html:44) + hộp tại chỗ `.j-hoi` + `haiLan` (bấm 2 lần trong 3 s) |
| `confirm({title, body, confirm='Confirm', danger, typeToConfirm})` → Promise<bool> | nút `Cancel` (ghost) + `confirm` (danger\|primary) | Có `typeToConfirm`: `.field` nhãn **"Type `<code>X</code>` to confirm"**, `input.input[data-gate]`; nút xác nhận `disabled` tới khi `value.trim() === X` (**phân biệt hoa thường**); focus ô sau 50 ms; **Enter trong ô = bấm nút khi đã bật**. Không gate: focus nút xác nhận, Enter là nút native | Jig ghi qua **mã xác nhận** `input[data-ma]` (password, FR-88 nhớ mã) + **Touch ID** (FR-102) + gõ tên env ở PROD. Prototype **không có ô mã** **[QĐ]**: bỏ mã, hay thêm ô mã vào confirm |
| `drawer({title, sub, width=760, actions})` → `{el, root, close}` | | `.drawer-wrap` z75 `--overlay` (không blur); `.drawer` phải, `min(var(--w),96vw)` (CSS dự phòng 720, JS mặc định **760**); `slideIn` 40 px 320 ms; head `h2 --fs-lg` + sub `--fs-sm` muted + actions + nút `ghost icon` `aria-label=Close`. **Esc đóng, bấm nền đóng**, `[data-close]` đóng; ra 200 ms. Dùng: 760 (git:264, jenkins:169/496, argo:402), 640 (argo:375), 660 (secret:242). Lỗi biên: Esc gắn ở `window` cho cả modal lẫn drawer → modal mở trên drawer thì một Esc đóng cả hai | `.hd` (Activity) 440 px; không có drawer chung |
| `envTabs({envs=ENVS, onChange})` → `.seg` | `ENVS = SIT, PT, UAT, PREPROD`; màn truyền `ws.envs` (CFM: SIT, UAT, PREPROD, PROD) | `role=tablist aria-label=Environment`; `button[role=tab][data-env][aria-selected]` + `.env-dot --c:var(--env-x)` + tên; `.pill` tuyệt đối trượt bằng `left/width` transition 320 ms; ResizeObserver. Bấm → `setEnv` (lưu, `body.prod`, sự kiện `jig:env`) + `onChange`. Không ←/→ | `.j-env` (chung.js:95-114): nhãn "Environment", `button[aria-pressed]` mono chữ hoa, khung `.j-env-tro` trượt bằng **transform** WAAPI `--tg-cham`; từ chối đổi khi đang chạy việc (`ban()`), PROD đỏ |
| `tabs(items,{active,onChange})` → `{el, select}` | items `{id,label,icon?}` | `.tabs role=tablist`, `button[role=tab][data-id][aria-selected]` cao 40; `.ink` gạch 2 px `--accent-grad`+glow trượt `left/width` 320 ms | `.j-tabs/.j-tab` (cao `--cao-thanh` 38), chọn = `inset 0 2px --accent`, không trượt; `.j-tab--nho` |
| `pageHead({brandName\|iconName, title, sub, actions})` → HTML | | `.page-head` flex gap `--s-5`, mb `--s-6`; `.brand-badge` 40×40 `--r-4` `--surface-2`+viền, logo 24; `h1 --fs-2xl` (22 px); `p` sub `--fs-sm --ink-2`; `.actions` dồn phải. 7/8 màn dùng (trừ SSH) | Jig không có tiêu đề trang (trang mở bằng hàng Project/nav) **[QĐ]** |
| `ago(min)` (đầu vào: **phút**) | | `<1 → "just now"`; `<60 → "${round(min)} min ago"`; `<24 h → "${round(h)} h ago"`; còn lại `"${round(d)} d ago"`. Biên: 59.6 → "60 min ago", 23.6 h → "24 h ago" | `jkRel/amRel(ms)` (jenkins.js:207, argo.js:87): `<45 s` just now; min `round`; h **floor**; ≥24 h → **ngày giờ en-GB** **[QĐ]** |
| `fullView(on)` | | `#view.full` (padding 0, overflow hidden, con cao 100%, tắt viewIn) + `body.full-view` ẩn topbar; route reset mỗi lần đổi màn | SSH Jig vốn chiếm cả vùng (không topbar) |
| khác | `sleep`, `sub()` (đoạn sau `/`), `rerender()`, `setEnv`, `ENV_C`, `esc`, `$`, `icon(name)` (44 icon nét, stroke 1.8), `store` | | icon Jig: `.j-ic--*` mask (18 icon trong token) + SVG nội tuyến |

Tần suất dùng trong screens/*.js (để ưu tiên): toast 82 (tham số tường minh: info 31, warn 7, ok 6, err 3), data-tip 69, stagger 28, skel 24, `.spin` 31, confirm 23, typeToConfirm 11, modal 15, drawer 6, envTabs 4 (jenkins, argo, secret, api), tabs 4 (cho, git, secret, api).

---

## 4. Component `ui.css` ↔ `ui/thanh-phan.css`

Nền: body `--fs-md` 13.5 px/1.5 `--font` (Inter…), nền `--bg-grad`, `overflow:hidden`; focus `outline 2px --line-focus, offset 2px`. Jig: 14 px/1.4 system-ui, nền `--bg`, focus `2px --accent offset -1px`.

| Prototype | Biến thể / trạng thái | Kích thước | Jig | Chênh |
|---|---|---|---|---|
| `.btn` | mặc định nền `--surface-2` viền `--line-strong`; `:hover` `--surface-3`+viền `--accent`; `:active` `translateY(1px) scale(.98)`; `:disabled` .45 not-allowed | `--h-btn` 32, pad `--s-5`, `--r-3`, `--fs-sm`/500, svg 15 | `.j-nut` (+`--phu`) | Jig không có `:active`; Jig chữ 14 px, bo `--r-2` |
| `.btn.primary` | `--accent-grad`, chữ `--on-accent`/600; hover `--glow` + brightness 1.06 | | `.j-nut--chinh` (nền `--accent` đặc, hover opacity .88) | gradient + glow |
| `.btn.danger` | nền `--err-soft` viền `--err` chữ `--err-ink`; hover nền `--err` chữ `--ink-inv` | | `.j-nut--nguy` / `.nguy` (đặc `--nang` ngay) | tông nhẹ → đặc khi hover |
| `.btn.ok` | `--ok-soft`/`--ok`/`--ok-ink`; hover đặc | | **không có** | thiếu |
| `.btn.ghost` | trong suốt, `--ink-2`; hover `--surface-2` + viền `--line` | | `.j-nut--lang` | ~tương đương |
| `.btn.sm` | | 26 px, `--fs-xs`, `--r-2` | **không có** | 26 < sàn 32/28 FR-61 **[QĐ]** |
| `.btn.icon` (`.icon.sm`) | vuông | 32 (26) | `.j-nut--icon` (32) | `.icon.sm` 26 < 28 |
| `.btn-group` | gap `--s-2` | | không có | |
| `.badge` `.ok .warn .err .info .run` | nền `*-soft`, chữ `*-ink`; mặc định `--idle-soft` | cao 22, pill, `--fs-xs`/600 sans | `.j-hieu --ok --vua --nang --tin` (+ bí danh `.kq.SUCCESS…`) | Jig mono, không có `run` (tím) và `info` riêng |
| `.tag` | mono, `--surface-3`, viền `--line` | 22, `--r-2` | không có (gần `.j-hieu`) | |
| `.dot` `.ok .warn .err .run` | 8 px; ok/err có glow; run `pulse` 1.4 s vô hạn | | không có chung (`.j-kn::before`, `.da-cham`) | |
| `.kbd`, `kbd` | viền đáy 2 px, mono 10.5 px | | `.j-phim` (mono 12 px muted, không khung) | |
| `.tabs` + `.ink` | hover/`[aria-selected=true]` → `--ink` | nút 40 | `.j-tabs`/`.j-tab`/`.j-tab--nho`/`.j-tab-x` | xem §3 |
| `.seg` + `.pill` | | nút 30, khung pad 3, `--r-4` | `.j-seg` (`aria-pressed`, nền `--accent` khi chọn), `.j-env` | ARIA khác: `aria-selected` vs `aria-pressed` |
| `.env-dot` | `--c` | 7 px | không có | |
| `.card` `.card-pad` `.card-head` | `--surface`, `--r-5`, `--shadow-1` | head pad `--s-5 --s-6`, h3 `--fs-lg` | `.j-the` (`--r-3`, không bóng) | |
| `.grid`, `.list` | | | không có | |
| `.row` `.row.head` `.row.sel` | grid (màn tự đặt cột); hover `--surface-2`; `.sel` `--accent-soft`; head chữ hoa `--ink-3` `--fs-xs` | `min-height --h-row` **40**, head 34 | `.j-hang` (flex, **28**, `.dang`/`aria-current`) và `.j-bang` (table th/td) | prototype dùng div grid, Jig dùng `<table>` cho bảng |
| `.stagger>*`, `.flash` | xem §6 | | không có | |
| `.input`, `.select` | focus viền `--accent` + vòng 3 px `--accent-soft`; placeholder `--ink-3` | `--h-input` **34**, `--r-3` | `.j-o` (32, viền `--vien-dk` 3:1, hover viền muted, focus outline 2 px, `:disabled`), `select.j-o`, `textarea.j-o`, `.j-o--mono` | prototype thiếu `:disabled`, viền `--line-strong` chỉ 1.63:1 |
| `.search` | icon trái 15 px, input 260 px | | không có (có `.j-ic--tim`) | |
| `.field` (label, small) | | | không lớp chung (`label{}`, `.truong` ở ui/trang.css) | |
| `.check` | tự vẽ 17 px, `:checked`, `:indeterminate` | | checkbox native | |
| `.switch` | 34×20, núm spring | | không có | |
| `.callout` (mặc định warn) `.err` `.info` | | pad `--s-5`, `--fs-sm` | `.j-bao --nang --ok --vua` (+ `.bao.*`) | prototype không có `ok`; Jig không có `info` |
| `.log` (+`mark`, `.l-err .l-warn .l-info .l-ts`) | nền `--bg`, mono `--fs-xs`/1.65 | | không có (`pre` ở trang.css, `.hd-xem pre`) | |
| `.skel`, `.spin`, `.empty` | §6; `.empty` icon 40 px opacity .6 | spin 14 | `.j-rong` (khung gạch đứt); `.quay` riêng jenkins.css | |
| `[data-tip]` | `::after` trên phần tử, fade 120 ms, chỉ hover | | `title` native | a11y: không focus/keyboard |
| `.toolbar`, `.page-head` | | | không có | |
| `.backdrop` `.modal(-head/-body/-foot)` `.modal.danger` | | | `<dialog>` từng trang | |
| `.drawer-wrap` `.drawer(-head/-body)` | | | `.hd` (shell) | |
| `.toasts` `.toast` `.toast.out` | | | `.bao-nho`, `.bao-noi-ds` (shell) | |
| — | | | **Chỉ Jig**: `.j-ic`, `.j-menu` (+`.nguy`, `aria-pressed` ✓), `.j-hoi(--noi)`, `.j-kn`, `.j-env*`, `.j-ws[data-mau]`, `.j-tab-x`, `.j-bang`, scrollbar webkit | prototype cần thêm menu nổi (ws, chuột phải SSH) |

Kích thước token: `--h-row` 40 ↔ `--cao-hang` 28; `--h-btn` 32 ↔ `--cao-nut` 32; `--h-btn-sm` 26 ↔ — ; `--h-input` 34 ↔ (`.j-o` dùng `--cao-nut` 32); `--rail-w` 72 ↔ `--rong-ray` 52; topbar 48 ↔ `--cao-thanh` 38. **[QĐ]** độ đặc: hàng 40 làm bảng Jenkins/Argo dài gấp ~1.4.

---

## 5. Token `theme/midnight.css` ↔ `ui/token.css`

### 5.1. Nhóm token Midnight (`:root, html[data-theme="midnight"]`, `color-scheme:dark`)
- **Bề mặt**: `--bg` `--bg-grad` (2 radial + nền) `--rail` `--surface` `--surface-2` `--surface-3` `--overlay` `--glass`
- **Viền**: `--line` `--line-strong` `--line-focus`
- **Chữ**: `--ink` `--ink-2` `--ink-3` `--ink-inv`
- **Nhấn**: `--accent` `--accent-2` `--accent-hover` `--accent-soft` `--accent-ink` `--on-accent` `--accent-grad`
- **Ý nghĩa** (×3: màu, `-soft`, `-ink`): `--ok*` `--warn*` `--err*` `--info*` `--run*`; `--idle` `--idle-soft`
- **Env**: `--env-sit` `--env-pt` `--env-uat` `--env-preprod` `--env-prod` (PROD = đỏ = `--err`)
- **Workspace**: `--ws-1`…`--ws-5`
- **Logo**: `--brand-tile`
- **Bóng/sáng**: `--shadow-1..3` `--glow` `--glow-ok` `--glow-run` `--glow-err`
- **Khác**: `--scroll` `--skeleton-a` `--skeleton-b` `--selection`
- **Không màu**: `--font` `--mono` · `--fs-xs/sm/md/lg/xl/2xl` (11.5/12.5/13.5/15/18/22) · `--s-1..9` (2/4/6/8/12/16/20/24/32) · `--r-1..5` (4/6/8/12/16) `--r-full` · `--h-row` `--h-btn` `--h-btn-sm` `--h-input` · `--rail-w` · `--ease` `--ease-spring` · `--d-1..3` (120/200/320 ms)

### 5.2. Đối chiếu tên

| Loại | Cặp (prototype ↔ Jig) |
|---|---|
| **Trùng tên, trùng nghĩa** | `--bg` `--surface` `--surface-2` `--line` `--line-strong` `--ink` `--accent` `--accent-ink` `--accent-soft` `--on-accent` `--ok` `--ok-soft` `--mono` `--ws-1..5` (giá trị khác; Jig 7 màu, không đỏ, chữ `--on-ws` trắng — prototype dùng `--ink-inv` tối) · `--r-1..4` (**cùng giá trị** 4/6/8/12) |
| **Cùng nghĩa, khác tên** | `--ink-2`↔`--muted` · `--ink-3`↔`--faint` · `--err`/`--err-soft`↔`--nang`/`--nang-soft` · `--warn`/`--warn-soft`↔`--vua`/`--vua-soft` · `--ink-inv`↔`--on-nang`/`--on-ok` · `--shadow-1..3`↔`--bong-1..3` · `--scroll`↔`--sb` · `--font`↔`--font-than` · `--fs-xs/sm/md/lg/xl`↔`--co-nho/phu/than/tua/so` (11.5↔12, 12.5↔12.5, 13.5↔14, 15↔15, 18↔18) · `--s-1..6`↔`--k-1..6` (**cùng giá trị**) · `--h-btn`↔`--cao-nut` · `--h-row`↔`--cao-hang` (40↔28) · `--rail-w`↔`--rong-ray` · `--d-1/2/3`↔`--tg-nhanh/vua/cham` (120/200/320 ↔ 80/140/200) · `--ease`↔`--em-vao` · `--line-focus`↔(Jig dùng `--accent`) · `--surface-3`≈`--hover`/`--code` · `.row.sel`/`.rail-item.on` nền ↔ `--select` |
| **Chỉ prototype** | `--bg-grad` `--rail` `--surface-3` `--overlay` `--glass` `--accent-2` `--accent-hover` `--accent-grad` mọi `*-ink` của ý nghĩa · cả nhóm `--info*` `--run*` `--idle*` · `--env-*` · `--brand-tile` · `--glow*` · `--skeleton-a/b` · `--selection` · `--r-5` `--r-full` · `--fs-2xl` · `--s-7..9` · `--h-btn-sm` `--h-input` · `--ease-spring` |
| **Chỉ Jig** | `--hover` `--code` `--code-bg` `--vien-dk` (viền điều khiển 3:1) `--on-nang` `--on-ok` `--on-ws` `--ws-6` `--ws-7` `--sb-dam` `--xem-nen` · **`--t-*`** (9 màu tô mã) · **`--tm-*`** (21 màu terminal xterm/ttyd, AC-58) · `--cao-thanh` `--cao-phu` `--cao-ic` `--rong-ben` `--rong-nav` · `--ic-*` (18 icon mask) · `--tg-nhay` `--em-ra` `--dich` |

### 5.3. Light/dark — chênh lệch cần quyết **[QĐ]**
1. **Chế độ**: Jig có light (mặc định) + dark qua `prefers-color-scheme`; app đặt `NSApp.appearance` theo Setup (`auto|light|dark`, main.swift:283-305) để thanh tiêu đề, menu, terminal theo. Prototype chỉ **Midnight tối**, chọn bằng `html[data-theme]` + `jigp-theme`/`look.theme`; Setup có thẻ Midnight (on), Daylight, Phosphor (soon). Cần chốt: Midnight thay cả hai chế độ, hay là theme tối thứ ba; khi Midnight thì app phải ép `darkAqua`; còn `auto` không.
2. **Terminal và tô mã**: Midnight thiếu `--tm-*` (21) và `--t-*` (9) → SSH/editor không có màu Midnight; ui_kiem AC-58 đòi đủ 21 khoá.
3. **Tương phản** (tính từ giá trị hex): `--ink-3` trên `--bg` 4.48, `--surface` 4.14, `--surface-3` 3.53 → **dưới 4.5** (dùng cho placeholder, `.row.head` 11.5 px, `.empty`, crumb `/`); `--line-strong` trên `--surface` 1.63 — viền ô nhập dưới 3:1 (AC-116 đòi `--vien-dk`). `--ink`/`--ink-2`/`--accent-ink` đạt (≥7).
4. **Sàn cỡ chữ FR-61/AC-116** (thân ≥14, còn lại ≥12): `--fs-md` 13.5, `--fs-xs` 11.5, rail 10.5, count 10, kbd 10.5; thêm 32 chỗ cỡ <12 px ghi thẳng trong ui.css (3) và screens/*.css (29).
5. **Font**: token ghi `"Inter"`/`"JetBrains Mono"` nhưng prototype **không nạp font** nào → trên Mac sẽ rơi về system-ui/ui-monospace trừ khi máy đã cài. Jig: CSP chỉ `style-src 'unsafe-inline'`, không tải font ngoài → phải đóng gói hoặc bỏ.
6. **Cỡ giao diện**: prototype nhân `--fs-*` (sm .92/md 1/lg 1.1); Jig dùng `pageZoom` (`co`) của WKWebView.

---

## 6. Animation chung

| Hiệu ứng | Prototype | Jig / nghiên cứu animation 25/11 | Chênh |
|---|---|---|---|
| Vào màn | `.view>*` `viewIn` 320 ms `--ease`, Y 6 px + opacity, mỗi lần route | §4: **không** trượt/mờ khi ⌘1…⌘6 (iframe, terminal cần phím ngay) | ngược |
| Stagger | `.stagger>*` `rowIn` 320 ms, Y 4 px, trễ `--i × 28 ms` (màn khác tự đặt 25/30/40/60 ms) | luật §5.3-2,3: không keyframes trên nội dung trong `.man`; chỉ động khi giá trị đổi; tải lần đầu không động | ngược |
| Skeleton | `.skel` shimmer 1.3 s linear **vô hạn**; CONTRACT: 400–700 ms khi đổi env | §4: **không** shimmer (tốn pin, WCAG 2.2.2); Jig dùng câu trạng thái FR-110 (đang đọc/rỗng/lỗi); §3 #4: vạch 2 px sau 400 ms (`--tg-cho` 1.2 s) | ngược **[QĐ]** |
| Flash | `.flash` nền `--accent-soft`→trong 1.2 s | #6 "đích ở đây": `--tg-nhay` 900 ms, giữ 200 ms đầu, chỉ màu | 1.2 s vs 0.9 s |
| Spin | `.spin` 14 px 0.8 s vô hạn (màu `--run`) | `.quay` jenkins.css; luật §5.3-4: không hoạt ảnh vô hạn trên phần tử bấm được | |
| Pulse | `.dot.run` 1.4 s vô hạn | quầng chấm `--tg-quang` 600 ms × 3 (hữu hạn) | |
| Bump | `.ch-bump` 450 ms spring ×1.35, mọi lần đổi số (cả giảm, cả lần đầu) | #14: chỉ khi **tăng**, ×1.15, 200 ms, WAAPI | |
| Tab ink / pill env | `left`+`width` transition 320 ms | cấm động `width/left`; Jig trượt bằng `transform` WAAPI `--tg-cham` 200 ms | |
| Modal | backdrop fade 200; `pop` 320 ms spring (Y 10, scale .97); ra 200 ms | palette không động; thoát tức thì (trừ toast 80 ms) | |
| Drawer | `slideIn` X **40 px** 320 ms; ra 200 ms | dời ≤ 16 px; Activity/Explorer vào `--tg-vua` 140 ms | 40 > 16 |
| Toast | `toastIn` 320 ms spring (Y 12, scale .96); ra 200 ms | vào `--tg-vua` 140 ms, ra 80 ms | |
| Hover | nút/hàng transition 120 ms; icon rail nhấc ×1.08 spring; `.rail-ws` ×1.06; `.btn:active` nhấn | #16: hover **tức thì** (chỉ 80 ms lúc rời nếu muốn) | |
| Switch/check | núm spring 200 ms | — | |
| Chuyển trạng thái (running→success) | trong screens/*.css (jkPop .45 s, chNew 1.4 s, glLeave 460 ms, smDone 900 ms…) | `--tg-cham` 200 ms đổi màu; Jenkins `jk-ve calc(--tg-cham×1.8)` | ngoài phạm vi khung, nhưng 47 thời lượng thô |
| Reduced motion | `@media (prefers-reduced-motion:reduce)` ép mọi `animation/transition-duration:1ms!important`. Setup Motion **Full / Calm** (`st-calm` chỉ tắt `.stagger`, `.view>*`) | `--tg-vua` 80 ms, `--dich:0` (không dời, vẫn đổi màu); `html[data-dong=giam\|tat]`; Setup Motion **System / Reduced / Off**; `dongMuc()` | Lỗi biên prototype: hoạt ảnh **vô hạn** (spin, shimmer, pulse) với 1 ms vẫn lặp → nháy; không có mức Off; Calm ≠ Reduced |

Token thời gian: `--d-1` 120 ↔ `--tg-nhanh` 80 · `--d-2` 200 ↔ `--tg-cham` 200 (cùng số, khác vai) · `--d-3` 320 ↔ không có (trần 200 ms nếu chặn thao tác) · `--ease-spring` ↔ không có (§4 "lò xo" thuộc danh sách KHÔNG) · không có `--dich`, `--em-ra`, `--tg-nhay` ở prototype.
**[QĐ] lớn**: "1:1 animation" đụng thẳng nghiên cứu 25/11 §4 và luật §5.3. Phải chọn một trong hai làm chuẩn cho từng dòng bảng trên.

---

## 7. Kiểm luật "không mã màu thô"

Lệnh: `rg -n '#[0-9a-fA-F]{3,8}\b|rgba?\(' screens/*.css screens/*.js ui.css` (thêm app.js, `hsl(`/`oklch(`/tên màu: không có).

| File:dòng | Khớp | Kết luận |
|---|---|---|
| screens/setup.js:249 | `approves build #412.` | dương tính giả (số build trong câu xem trước font) |

→ **0 vi phạm màu** trong ui.css, screens/*.css, screens/*.js, app.js.
Ngoài phạm vi lệnh nhưng liên quan:
- **icons-brand.js**: 9 mã hex thương hiệu (`"c":"#D24939"`…), app.js:56-57 đưa vào `fill=`. Mẫu `SAMPLES` của Jig tests/ui_kiem.py:16 sẽ bắt (`#hex` theo sau `"`) → cần mục `ALLOWED` có lý do, hoặc chuyển thành token `--brand-<tên>` trong theme.
- **Số thô không phải màu** (luật §5.3-5 của nghiên cứu: mọi ms từ token): ui.css 6 chỗ (pulse 1.4 s, flash 1.2 s, shimmer 1.3 s, spin .8 s, stagger 28 ms, reduced 1 ms); screens/*.css **47** chỗ (ssh 7, setup 10, secret 9, jenkins 8, argo 5, cho 3, git 3, api 2). Cỡ chữ thô <12 px: ui.css 3, screens 29. Bo góc thô: ui.css `3px`, `5px`, `2px`; app.js:58 `border-radius:6px` nội tuyến.

---

## 8. Chỉ là của prototype — Jig thật không làm

- Badge topbar **"Prototype · mock data"** (index.html:22).
- `window.MOCK` (data.js): 2 workspace EduAI/CFM (project, `smTag`, `gitlabGroup`, envs), 18 service, `people`, `me` (Khoa Le Van), `MOCK.tag(i,env)` sinh tag giả. Mock riêng từng màn trong screens/*.js; `JIG.gl`, `JIG.jk` chia dữ liệu giả giữa màn.
- `JIG.store` → localStorage **`jigp-*`**: `env`, `ws`, `last`, `theme`, `look`, `setup`, `setup-tab`, `cho-tab`, `cho-env-*`, `jk-mine`, `jk-mode`, `jk-sort`, `sh-hide`, `sh-w`, `sm-prof-*`, `api-*`. Jig có khoá riêng (`jig-giao-dien`, `jig-ws-<mã>`, `jig-env`, sessionStorage `jig-ws-dang`, `jig-env-prod`…) — không dùng `jigp-`.
- Mô phỏng bằng `setTimeout`/`JIG.sleep` (80–1400 ms) thay lời gọi cầu; số Waiting tính ở client và đọc lại sau **mỗi click** (Jig: `/cho-toi` từ cầu, `railCho`).
- Kiến trúc một tài liệu: mọi màn nạp chung index.html, đăng ký `JIG.screen(id)`, CSS tiền tố từng màn. Jig: mỗi Công cụ một iframe ghép lúc khởi động (cau/pages.py, `__CHUNG__`, CSP nội tuyến) → helper `JIG.*` phải chia đôi: phần ở shell (rail, palette, toast, viền PROD) và phần ở chung.js (modal/confirm/drawer/envTabs/tabs/ago).
- Route giả `#find`; CONTRACT.md (đường rsync, cổng 8765, mục "Dùng thử").
- Toast "Switched to …" khi chọn lại ws đang dùng; nút ws luôn hiện (Jig ẩn khi chưa có ws, SM-WC1).

---

## 9. Đề xuất đo "1:1" cho khung chung

Nguyên tắc: đo DOM đã render + computed style ở **cả hai bên trên Mac** (trình duyệt chỉ chạy trên Mac; prototype qua Chrome CDP `:9224`, Jig qua `tests/wk_*.swift`/WKWebView hoặc mở trang cầu trong Chrome Mac nếu cầu phục vụ được — [SUY], cần thử). Một script thăm dò chung (JS thuần, không phụ thuộc framework) trả JSON; so bằng bảng ánh xạ selector dưới đây. Ảnh chụp cặp ở 1180×760 và 1440×900 (CONTRACT) làm bằng chứng kèm, như `shield-hunter-prototype`.

| Khía cạnh | Prototype | Jig | Thuộc tính so (dung sai) |
|---|---|---|---|
| Thứ tự rail | `#rail > .rail-item[data-id]` | `aside .rail .muc[data-man], #rail-tim` | mảng id sau ánh xạ (`setup`↔`cai-dat`, `find`↔`rail-tim`): bằng hệt |
| Nhãn rail | `.rail-item > span:not(.count)` | `.muc .chu` | `textContent` bằng hệt |
| Tooltip | `[data-tip]` | `[title]` | chuỗi theo khuôn đã chốt (`Label ⌘n` hay `Label (⌘n)`) |
| Logo | `.rail-item svg.brand path[fill]`, `.brand-disc` | (mới) | `fill` = màu hãng; Jenkins có nền tròn `--brand-tile`, tỉ lệ 0.78 |
| Kích thước rail | `.rail`, `.rail-item`, `.rail-item .ico` | `.rail`, `.muc`, `.ic` | `getBoundingClientRect` w/h: ±0 px |
| Mục đang chọn | `.rail-item.on` (+`::before`) | `a.muc.dang` (+`::before`) | `background-color`, `color`, `::before` width/left/background (±0) |
| Số Waiting | `.rail-item[data-id=cho] .count` | `#n-cho` | text, font-size, background, vị trí; `getAnimations()` khi số tăng/giảm |
| Ô workspace | `#ws-btn.rail-ws` → `.backdrop .modal` | `#rail-ws` → `#ws-menu[role=menu]` | role, nhãn mục, thứ tự, mục hiện tại (`.primary` ↔ `aria-current`) |
| Phím | gửi ⌘1…⌘6, ⌘,, ⌘⇧P | như vậy | `location.hash`/màn hiện; palette mở |
| Crumb | `#crumb` | (nếu làm) | `innerText` khuôn `WS / project / Screen` |
| PROD | `body.prod .main` box-shadow | `body.prod::after` border | sau khi chọn PROD: màu = `--env-prod`, độ dày, vùng phủ (main hay cả cửa sổ) |
| Palette | `.modal input[data-q]`, `[data-l] a` | `#bang-o`, `#bang-ds` | danh sách mục khi ô trống, kết quả lọc "set", hành vi Enter (mục đầu), Esc |
| Toast | `.toasts .toast` | `.bao-noi-ds .bao-nho` | MutationObserver: thời gian sống (3200/5200), icon theo loại, `role=status` |
| Modal/confirm | `.backdrop .modal[role=dialog]` | `dialog`/`.j-hoi` | tiêu đề, thứ tự & nhãn nút, phần tử được focus, `disabled` của nút trước/sau gõ đúng tên env, Enter/Esc/bấm nền |
| Drawer | `.drawer-wrap .drawer` | (mới) | rộng (760/640/660), Esc, bấm nền |
| envTabs | `.seg[role=tablist] button[data-env]` | `#env-chung.j-env button[data-env]` | thứ tự env, trạng thái chọn (`aria-selected` ↔ `aria-pressed` — nên thống nhất), màu chấm |
| Component | `.btn.primary` … | `.j-nut--chinh` … | vector computed style mỗi trạng thái (thường/hover/focus-visible/disabled/active) qua CDP `CSS.forcePseudoState`; bảng ánh xạ lớp ở §4 |
| Token | `getComputedStyle(html).getPropertyValue('--x')` | như vậy | đề xuất Jig **dùng đúng tên token Midnight** (hoặc bí danh `--ink-2: var(--muted)`) để so giá trị trực tiếp: chuỗi màu bằng hệt |
| Chuyển động | `document.getAnimations()` sau mỗi kích hoạt | như vậy | `duration`, `easing`, keyframes, `iterations`; chạy thêm với `prefers-reduced-motion` giả lập |

Gợi ý thực thi: (1) chốt các mục **[QĐ]** trước, ghi thành bảng "chuẩn" (prototype hay Jig thắng); (2) Jig thêm `data-id` giống prototype lên rail/nút để script không cần ánh xạ; (3) một tệp `probe.js` chạy ở cả hai, kết quả diff tự động; (4) giữ `tests/ui_kiem.py` làm cổng tĩnh (màu thô, ms thô, sàn cỡ, tương phản theme Midnight).
