# Đối chiếu UI zip ↔ Jig Frost — màn Git (`man/git`) và Argo (`man/argo`)

Kiểu: XÉT (chỉ chẩn đoán, chưa sửa mã). Viết bởi `jig-svc-git` + `jig-svc-argo`, 2026-12-14.
Lời người dùng: «đối chiếu lại tất cả các màn với ui đã dựng trong zip và sửa cho giống về UI» + bổ sung «chú ý hiệu ứng CHIỀU SÂU và GRADIENT».

**Nguồn thiết kế:** `../zip/design/GitLab.html`, `../zip/design/Argo_CD.html` (đo bằng getComputedStyle), `../zip/src/views/{GitLabView,ArgoCdView}.tsx`,
`../zip/src/components/GlobalModals.tsx`, `../zip/src/index.css` (cho trạng thái phụ không có trong design/*.html: Tags, hộp Merge, Why?, log, Compare).
**Jig Frost:** mock `mock-w3` cổng 8341, `localStorage['jig-giao-dien']={"ten_theme":"frost"}`, Chromium headless 1440×900.
**Số đo thô (chạy lại được):** scratchpad `dc-ga/zip.cjs` → `dc-ga/zip.json`, `dc-ga/jig.cjs` → `dc-ga/jig.json`, ảnh trạng thái phụ ở `dc-ga/anh/*.png`
(`/tmp/claude-1006/s/006117871004/scratchpad/dc-ga/`). Ảnh màn chính: `doi-chieu/zip/{git,argo}.png`, `doi-chieu/jig/frost-{git,argo}.png`.

Loại: **A** = chỉ CSS dưới `html[data-theme="frost"]`, thêm ở cuối khối Frost của CSS màn (`git.css` sau dòng 149, `argo.css` sau dòng 257), không đổi DOM, Midnight không đổi.
**B** = đổi DOM/JS (Midnight bị chạm). **C** = khác nội dung/tính năng của Jig, không chép. Cỡ S/M/L. Mọi giá trị dưới đây chỉ dùng `var(--…)` (mã màu thô chỉ ở `ui/theme/`).

Lưu ý tệp đang dở: `man/argo/cau/argo.py`, `man/argo/tests/argo_cau_midnight.py` có thay đổi chưa commit của người khác; `argo.css:246-257` và `git.css:138-149`
là khối Frost (W3) chưa commit. Sửa A chỉ **thêm luật sau** các khối đó, không sửa dòng cũ.

---

## 0. Phần chung ảnh hưởng đặc biệt tới Git/Argo (để nhóm chung quyết, không làm ở màn)

| Chỗ | zip | Jig Frost | Ảnh hưởng riêng ở Git/Argo |
|---|---|---|---|
| Cột nội dung | `main max-w-6xl p-8` → thẻ rộng **1088 px**, x=112 | thẻ rộng **1320 px** | Bảng MR và bảng app thưa hẳn; KPI Argo 258 px/ô thay vì 175 px |
| Bo góc `.card` | `rounded-xl` = **24 px** (config zip: sm 6, md 12, lg 16, xl 24) | 16 px | Thẻ bảng MR, bảng app, Compare |
| **`.card` lồng trong `.drawer`** | zip KHÔNG BAO GIỜ đặt rim/vân/bóng lên hộp lồng (hộp Pods/Resources: nền `#16171B` + viền `#27282E`, không bóng) | mọi `.card` (cả trong ngăn kéo) nhận rim tuyết + vân + bóng 3 lớp (`ui.css:254-255`) | **Lỗi thấy rõ nhất ở hai màn**: ngăn kéo MR (thẻ chặng pipeline `git.js:546`, thẻ tệp `git.js:551`) và Why? (Unhealthy resources, Out of sync, Warning events, Actions — mỗi thẻ cao ~40 px mà mang rim 10 px + vân đè chữ «1 min ago», nút «Delete pod…», thanh diff). Đề nghị chung: `html[data-theme="frost"] .drawer .card{--fr-deco-img:none;box-shadow:none}` ở `ui.css`. Nếu nhóm chung không làm thì màn tự thêm (G13, R14) |
| `.badge` | mọi chip trạng thái có **viền 1 px màu trạng thái 30–40 %** + nền container đặc (`#102A22`, `#2D161A`) | `.badge` không viền, nền màu 12 % trong suốt | Pipeline (Git), Synced/OutOfSync (Argo). Màn có cách A riêng (G7, R7) nhưng nên làm chung |
| `.modal` | `max-w-md` 448 px, bo 24, viền `#2E2B4A` (glow-violet), nút pill `rounded-full` | 560 px, bo 16, viền `#32333B` | Hộp Merge, hộp Sync/Restart/Reload |
| `.seg`, `.search .input`, `.row.head`, `.tabs`, nút đầu trang | seg/ô tìm `rounded-full` cao 30–34, viền `#27282E`; th 12px/500 `#A1A1AA` | seg bo 12, ô tìm bo 8 viền `--line-control #78787F` (sáng — cố ý cho 3:1), th 11.5/600 `--ink-3` tracking .06em | Bộ lọc Git (G12 tự xử phần riêng), env/Latest/Group của Argo |
| `.ag-pop`/`.ag-menu` (ui.css) | bề mặt nổi của zip = `.stitch-glow-violet` (gradient 165deg + quầng trắng + inset sáng .14) | kính `rgba(19,19,22,.85)` blur 14, viền `#32333B`, chỉ `0 24px 64px #000000C7`, không inset/gradient | Menu ⋯, popover Links của Argo; Jenkins cũng dùng → làm chung |
| `.gl-av`, `.gl-pipe` ở `ui.css:247-248` | — | — | Git và Waiting cùng dùng: G5, G7 làm ở `git.css` sẽ lệch với Waiting; nên làm chung |

---

## 1. Màn Git

### 1.1 Danh sách MR (design/GitLab.html, đo getComputedStyle)

| # | Chỗ | zip | Jig Frost hiện | Cách sửa (selector, tệp:dòng) | Loại | Cỡ |
|---|---|---|---|---|---|---|
| G1 | Mật độ hàng | `td` pad **16px 24px**; hàng **97 px** (tiêu đề 1 dòng), 117–123 px (2 dòng); 3 dòng cách nhau **4 px** | `.gl-row` pad 8px 16px → **79 px**; `.gl-main` gap 2px (`git.css:19,23`) | `html[data-theme="frost"] .gl-row:not(.head){padding-top:var(--s-6);padding-bottom:var(--s-6)}` `html[data-theme="frost"] .gl-main{gap:var(--s-2)}` (pad ngang là `.row` chung). `leave()` đo `offsetHeight` vào `--h` (`git.js:471`) nên glLeave vẫn đúng | A | S |
| G2 | Dòng nhánh | `src > main` chữ trơn **13px** mono `#A1A1AA`, không chip | chip nền `--surface-2` bo 4, **10.6px**, icon chevron (`git.css:30-31`) | `html[data-theme="frost"] .gl-branch code{background:none;padding:0;font-size:var(--fs-sm)}` | A | S |
| G3 | Dòng repo | `repo !iid` một màu 12px/500 `#A1A1AA` | repo 11.5/600 `--ink-2`, `!iid` mono `--ink-3` (`git.css:26-27`) | `html[data-theme="frost"] .gl-repo{font-weight:500}` `html[data-theme="frost"] .gl-iid{color:var(--ink-2)}` | A | S |
| G4 | Tiêu đề MR | 14px/**400** `#F4F4F5`, xuống 2 dòng | 13.5/**500**, một dòng cắt «…» (`git.css:28`) | độ đậm: `html[data-theme="frost"] .gl-title{font-weight:400}`. Xuống dòng: **không** chép (C — Jig có `title=` và giữ hàng đều) | A | S |
| G5 | Avatar | 24px **đơn sắc**: nền `#27282E`, viền `#27282E`, chữ `#F4F4F5` 12px/500 | màu theo người (vd cam: nền mix 22 %, viền 45 %, chữ `--c`) 9.6px/700 (`ui.css:247`) | `html[data-theme="frost"] .gl-av{background:var(--surface-3);border-color:var(--line);color:var(--ink);font-weight:500}` (chỉ ghi đè thuộc tính, `--c` inline không cần đụng). Nên đặt ở `ui.css` để Waiting giống (chạm `jig-svc-vo`) | A | S |
| G6 | Tên tác giả | 14px `#F4F4F5` | 12.5px `--ink-2` (`git.css:34`) | `html[data-theme="frost"] .gl-author{color:var(--ink)}` | A | S |
| G7 | Chip Pipeline | `passed`: nền `#102A22` + viền `rgba(52,211,153,.3)`; `failed`: `#2D161A` + `rgba(248,113,113,.3)`; `running`: nền `#2E2B4A` viền `rgba(167,139,250,.4)`; `none`: nền `#16171B` viền `#27282E`; 12px/500, cao 21, **không chấm** | `.badge` nền 12 % không viền, có chấm/spinner, cao 22 | `html[data-theme="frost"] .gl-pipe{box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 30%,transparent)}` (chấm giữ: C). Xem §0 `.badge` | A | S |
| G8 | Cột Approvals | chỉ «0/0» mono 13px `#34D399` | vạch + số + chồng avatar người duyệt | giữ (tính năng Jig) | C | — |
| G9 | Nút Approve | 67×26, pad 4px 8px, **bo 12**, nền `#102A22` đặc, viền `rgba(52,211,153,.4)`, chữ `#6EE7B7` 12/500, không icon | 87×26, bo 6, viền `#34D399` **đặc 100 %**, nền ok 12 %, icon ✓ | `html[data-theme="frost"] .gl-acts .btn.ok{border-color:color-mix(in srgb,var(--ok) 40%,transparent);border-radius:var(--r-4)}` (icon giữ) | A | S |
| G10 | Nút Merge | nền tím `#A78BFA` (action-merge), chữ `#09090B`, không quầng, bo 12 | trắng gradient `--accent-grad` + quầng `--fr-btn-glow`, icon, bo 6 | D-F8 đã chốt nút chính trắng → không chép tím (xem Câu hỏi Q1). Bo 12 nếu muốn: `html[data-theme="frost"] .gl-acts .btn{border-radius:var(--r-4)}` | C | — |
| G11 | Nút ×Close, «Yours», «Draft», Merge mờ .45 khi bị chặn, ô chọn ở đầu bảng, seg Project | không có | có | giữ | C | — |
| G12 | Bộ lọc Open/Needs/Mine/Merged/Closed | seg **tròn hẳn** (bo 9999, pad 4, cao 34, nền `#16171B`); mục chọn = **viên trắng `#FFF` chữ `#09090B`** + `.stitch-btn-glow`; số nằm trong nhãn | seg bo 12; viên trượt `.pill` nền `--surface-3` viền `--line-strong`; chữ sáng; chỉ chip số trắng + glow (G-F3, `git.css:141`) | `html[data-theme="frost"] .gl-filter,html[data-theme="frost"] .gl-filter button,html[data-theme="frost"] .gl-filter .pill{border-radius:var(--r-full)}` `html[data-theme="frost"] .gl-filter .pill{background:var(--accent);border-color:transparent;box-shadow:var(--fr-btn-glow)}` `html[data-theme="frost"] .gl-filter button{transition:color var(--d-3)}` `html[data-theme="frost"] .gl-filter button[aria-selected=true]{color:var(--on-accent)}` và **thay** luật G-F3 (`git.css:141`) bằng chip số chìm: `…[aria-selected=true] .gl-count{background:color-mix(in srgb,var(--on-accent) 14%,transparent);color:var(--on-accent);box-shadow:none}`. Bẫy: chữ đổi màu tức thì còn viên trượt chạy `--d-3` → nhãn mới tối trên nền tối ~200 ms; transition màu cùng thời lượng che được. Đo tương phản lại (chip số ≥ 4.5:1) | A | M |

### 1.2 Trạng thái phụ (không có trong design/GitLab.html; đối chiếu `GitLabView.tsx`, `GlobalModals.tsx`)

| # | Chỗ | zip | Jig Frost hiện | Cách sửa | Loại | Cỡ |
|---|---|---|---|---|---|---|
| G13 | Ngăn kéo MR: thẻ lồng | (zip không có ngăn kéo; hộp lồng của zip luôn trơn: nền `#16171B`, viền `#27282E`, không bóng) | thẻ chặng pipeline 687×53 và thẻ tệp 687×72 mang rim + vân + bóng `0 22px 48px -14px #000000D1, 0 8px 20px -6px #0000008C, inset 0 1px 0 #FFFFFF17`; vân đè chữ «Sonar» và thanh diff (ảnh `dc-ga/anh/git-drawer.png`) | chung (§0) hoặc tại màn: `html[data-theme="frost"] .drawer .card{--fr-deco-img:none;box-shadow:none}` | A | S |
| G14 | Ngăn kéo MR, tuỳ chọn hộp Merge (Squash/Delete, gõ nhánh) | zip: mở dòng hiện «Diff summary» + link; hộp Merge = ConfirmActionModal một câu | ngăn kéo 720 px, hộp Merge 560 px có `.gl-opt` | giữ (khung `.drawer`/`.modal` là chung) | C | — |
| G15 | Thanh chọn `.gl-bulk`: chiều sâu | zip chỉ dùng quầng trắng cho nút chính (`.stitch-btn-glow` .24) và hộp nổi (`.stitch-glow-violet` .12) | `box-shadow: 0 8px 24px #000000A6, 0 6px 22px -4px #FFFFFF5C, 0 0 14px #FFFFFF2E` = quầng trắng .36 quanh cả thanh 1320 px (`git.css:67`, `--glow` của Frost) | `html[data-theme="frost"] .gl-bulk{background-image:var(--fr-hi-grad);box-shadow:var(--fr-hi-shadow)}` | A | S |
| G16 | Thanh chọn: nội dung | nút viên xanh «Approve selected (n)» cạnh ô tìm | thanh nổi n selected · Approve n · Merge n · ⌘↵ | giữ | C | — |
| G17 | Tab Tags | bảng tag đã có (TAG/REPO/COMMIT/MESSAGE/CREATED) + nút «New tag» trắng + hộp tạo | form lập danh sách tag theo repo + thẻ kết quả | giữ | C | — |
| G18 | Chip tên tag (Tags, `.gl-tagrow .tag`) | `code` nền `#09090B`, viền `#27282E`, 13px mono, pad 2px 6px | `.tag` nền `--surface-3`, 11.5px | `html[data-theme="frost"] .gl-tagrow .tag{background:var(--bg);border-color:var(--line);font-size:var(--fs-sm)}` (cùng luật R6) | A | S |

Test Git bị chạm: không (mọi mục A chỉ thêm luật frost; `git_midnight.test.cjs` không đọc CSS; đo 1:1 `tests/proto` chạy Midnight).
Chạy lại sau khi sửa: `node --test man/git/tests/git_midnight.test.cjs`, `THEME=frost node mock-w3/thu/git.cjs` (G-F1…G-F5, tương phản chip số G12).

---

## 2. Màn Argo

### 2.1 Danh sách app (design/Argo_CD.html, đo getComputedStyle)

| # | Chỗ | zip | Jig Frost hiện | Cách sửa (selector, tệp:dòng) | Loại | Cỡ |
|---|---|---|---|---|---|---|
| R1 | **KPI: viền theo trạng thái** | Healthy `rgba(52,211,153,.25)`, Progressing `#2E2B4A`, Degraded `rgba(248,113,113,.25)`, OutOfSync `rgba(251,191,36,.25)`, Missing `#27282E`, All `rgba(255,255,255,.4)` + nền `#27282E`; rê → 50 % | mọi ô `--line #27282E`; All đang chọn viền trắng 55 % (`argo.css:13,20`) | `html[data-theme="frost"] .ag-stat:is(.ok,.err,.warn):not(.skel):not([aria-pressed=true]){border-color:color-mix(in srgb,var(--c) 25%,transparent)}` `html[data-theme="frost"] .ag-stat.run:not(.skel):not([aria-pressed=true]){border-color:color-mix(in srgb,var(--c) 22%,var(--surface))}` `html[data-theme="frost"] .ag-stat:is(.ok,.run,.err,.warn):not(.skel):hover{border-color:color-mix(in srgb,var(--c) 50%,transparent)}` `html[data-theme="frost"] .ag-stat.all:not([aria-pressed=true]){border-color:color-mix(in srgb,var(--accent) 40%,transparent);background-color:var(--surface-3)}`. Phải loại `[aria-pressed=true]`: luật frost (0,4,1) thắng `.ag-stat[aria-pressed=true]` (0,2,0) ở `argo.css:20` | A | S |
| R2 | KPI: kích thước | 175×**66**, pad **16**, bo **16**, số **24px/600**, nhãn 12px/500 | 258×54, pad 8/16, bo 12, số 22px/650, nhãn 12.5 (`argo.css:13,15`) | `html[data-theme="frost"] .ag-stat{padding:var(--s-6);border-radius:var(--r-5)}` `html[data-theme="frost"] .ag-stat b{font-size:24px;font-weight:600}` (áp cả `.skel` để nạp không nhảy). Bề ngang 175 px phụ thuộc cột nội dung chung | A | S |
| R3 | KPI: gradient | `linear-gradient(180deg, rgba(38,38,42,.88), rgba(20,20,23,.94))` trên `rgba(30,31,35,.9)` → đỉnh rgb(37,37,41), **đáy rgb(20,21,24)** | `--fr-kpi-grad` = trắng 7 %→2 % trên `#16171B` → đỉnh rgb(38,39,43), **đáy rgb(27,28,31)**: phẳng hơn, thiếu độ «lõm» đáy | đúng nhất: đổi token `--fr-kpi-grad` ở `ui/theme/frost.css:96` cho điểm cuối tối (vd `#00000033`) — tệp chung (`jig-svc-vo`). Tại màn: `html[data-theme="frost"] .ag-stat:not(.skel){background-image:linear-gradient(180deg,color-mix(in srgb,var(--accent) 7%,transparent),color-mix(in srgb,var(--bg) 45%,transparent))}` | A | S |
| R4 | **Dòng Degraded** | `tr` nền `rgba(45,22,26,.2)` (≈ rgb(33,29,33) trên thẻ), rê `.3`; ô loại nền `#2D161A`, viền `rgba(248,113,113,.4)`, icon `#F87171` | không tô; `.ag-kind` luôn `--surface-3` | `html[data-theme="frost"] .ag-item:not(.busy):has(.ag-health.h-Degraded)>.ag-row{background:color-mix(in srgb,var(--err) 6%,transparent)}` `html[data-theme="frost"] .ag-item:has(.ag-health.h-Degraded) .ag-kind{background:var(--err-soft);color:var(--err);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--err) 40%,transparent)}`; kiểm cùng luật rê `argo.css:257` và `.flash` (frFlash chỉ đổi background-color) | A | S |
| R5 | Ô loại (`.ag-kind`) | 28×28, bo 12, **viền 1px `#27282E`** | 26×26, bo 6, không viền (`argo.css:47`) | `html[data-theme="frost"] .ag-kind{border-radius:var(--r-3);box-shadow:inset 0 0 0 1px var(--line)}` (giữ 26 px cho hàng không đổi cao) | A | S |
| R6 | Chip tag + commit | `code` **13px** mono, nền **`#09090B`**, viền `#27282E`, pad 2px 6px, cao 26, bo 6; commit 13px `#A1A1AA` | `.tag` 11.5px nền `--surface-3 #27282E` cao 22; `.ag-cm` 10.5px `--ink-3` (`argo.css:196`) | `html[data-theme="frost"] .ag-tag,html[data-theme="frost"] .ag-cmp .tag{background:var(--bg);border-color:var(--line);font-size:var(--fs-sm)}` `html[data-theme="frost"] .ag-cm{font-size:var(--fs-xs);color:var(--ink-2)}` | A | S |
| R7 | Chip Synced / OutOfSync | Synced: nền `#102A22`, viền `rgba(52,211,153,.3)`, icon ✓; OutOfSync: nền **`#27282E`**, viền `rgba(251,191,36,.4)`, chữ **`#FBBF24`**, icon ⚠ | Synced: nền ok 12 % không viền; `.ag-oos` nền warn 12 %, chữ `#FCD34D`, rê `0 0 0 1px --warn` (`argo.css:59-60`) | `html[data-theme="frost"] .ag-row .badge.ok{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ok) 30%,transparent)}` `html[data-theme="frost"] .ag-oos{background:var(--surface-3);color:var(--warn);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--warn) 40%,transparent)}` `html[data-theme="frost"] .ag-oos:hover{box-shadow:inset 0 0 0 1px var(--warn)}` | A | S |
| R8 | Nút Sync trên dòng | nền `#27282E`, viền `rgba(251,191,36,.5)`, chữ `#FBBF24` 12/500, cao 22, bo 12, không quầng | nền warn 12 %, viền `#FBBF24` đặc, chữ `#FCD34D`, cao 26, bo 6 (`argo.css:70-71`) | `html[data-theme="frost"] .ag-sync{background:var(--surface-3);border-color:color-mix(in srgb,var(--warn) 50%,transparent);color:var(--warn);border-radius:var(--r-4)}` `html[data-theme="frost"] .ag-sync:hover{background:var(--warn);border-color:var(--warn);color:var(--ink-inv)}` (luật frost thắng `.ag-sync:hover` gốc nên phải khai lại) | A | S |
| R9 | Chip «Signed in» | nền `#102A22`, viền `rgba(52,211,153,.3)`, chữ `#6EE7B7` | `.ag-token` nền `--surface`, viền `--line`, chữ `--ink-2`, chấm xanh (`argo.css:6`) | `html[data-theme="frost"] .ag-token:has(>.dot.ok){background:var(--ok-soft);border-color:color-mix(in srgb,var(--ok) 30%,transparent);color:var(--ok-ink)}` (Not signed in / Not set giữ nguyên; `drawToken` `argo.js:377-383`) | A | S |
| R10 | Health, Why? | «Healthy» **12px**/500; chấm 8px không quầng; «Why?» gạch chân 12/500 **`#A1A1AA`** | 13.5/500; chấm có `--glow-ok`; Why? 11.5/600 `--accent-ink #D4D4D8` (`argo.css:51,55`) | `html[data-theme="frost"] .ag-health{font-size:var(--fs-sm)}` `html[data-theme="frost"] .ag-why{color:var(--ink-2);font-weight:500}` (quầng chấm là `.dot` chung) | A | S |
| R11 | **Dòng mở: chiều sâu đảo** | dòng mở không đổi nền (trừ Degraded); chi tiết nền `rgba(9,9,11,.9)` ≈ rgb(11,11,13) — **khoang lõm TỐI hơn thẻ**; hộp Pods/Resources nền `#16171B`, viền `#27282E`, **bo 16**, Resources pad 16 | dòng mở + `.ag-detail` nền `--surface-2 #1E1F23` — **nổi SÁNG hơn thẻ**; hộp bo 8, pad 12 (`argo.css:38,95,99,105`) | `html[data-theme="frost"] .ag-detail{background:color-mix(in srgb,var(--bg) 90%,transparent)}` `html[data-theme="frost"] .ag-item.open>.row{background:transparent}` (R4 vẫn tô Degraded) `html[data-theme="frost"] .ag-d-pods .list,html[data-theme="frost"] .ag-d-res dl{border-radius:var(--r-5)}` `html[data-theme="frost"] .ag-d-res dl{padding:var(--s-6)}`. Không chạm `.ag-detail{padding-left:74px}` (test regex) | A | S |
| R12 | Hàng pod | trạng thái «Running» **xanh `#6EE7B7`**; «Delete» là link chữ **đỏ `#FCA5A5`**; hàng 36 px, tên 13px | Running `muted`; Logs/Delete là `.btn ghost sm` xám; hàng 40 px, tên 11.5px (`argo.js:325,328`) | `html[data-theme="frost"] .ag-pod .muted{color:var(--ok-ink)}` `html[data-theme="frost"] .ag-pod [data-a=delpod]:not(:disabled){color:var(--err-ink)}` | A | S |
| R13 | Đầu bảng app | th 12px/500, chữ **`rgba(244,244,245,.85)`** (sáng hơn đầu bảng Git) | `.row.head` `--ink-3 #92929A` 11.5/600 (chung) | `html[data-theme="frost"] .ag-card .row.head{color:color-mix(in srgb,var(--ink) 85%,transparent)}` (phần cỡ chữ/tracking để nhóm chung) | A | S |
| R16 | Chú thích cuối | câu 14px + icon 16; dòng «1 repo has no app…» 12px | `.ag-foot` 11.5px, icon 13 (`argo.css:109-110`) | `html[data-theme="frost"] .ag-foot:not(.ag-none){font-size:var(--fs-sm)}` `html[data-theme="frost"] .ag-foot svg{width:16px;height:16px}` | A | S |
| R18 | Khác nội dung | không cột Project, ô chọn đầu bảng có; dòng có Sync trong design chỉ còn Sync + ⋯ (src: Sync + 4 icon); 6 KPI (luôn có Missing) | cột Project (L2), Sync + đủ icon, Missing chỉ khi > 0 (`argo.js:199`), «not the latest build», cột xếp được | giữ | C | — |

### 2.2 Trạng thái phụ (đối chiếu `ArgoCdView.tsx`, `GlobalModals.tsx`)

| # | Chỗ | zip | Jig Frost hiện | Cách sửa | Loại | Cỡ |
|---|---|---|---|---|---|---|
| R14 | Why?: thẻ lồng | (hộp Why? zip chỉ có chữ, không hộp lồng) | Unhealthy resources / Out of sync / Warning events / Actions: thẻ `.card` cao ~40 px mang rim + vân + bóng 3 lớp; vân đè «1 min ago», «Delete pod…» (ảnh `dc-ga/anh/argo-why.png`) | như G13 (chung hoặc `argo.css`): `html[data-theme="frost"] .drawer .card{--fr-deco-img:none;box-shadow:none}`. Tuỳ chọn: 3 ô tóm tắt `.ag-why-sum>div` dùng `background-image:var(--fr-kpi-grad);box-shadow:var(--fr-kpi-shadow)` cho cùng kiểu KPI | A | S |
| R15 | Log: cỡ chữ | thân log nền `#09090B`, **13px** mono, dòng cách 6 px, số dòng 2 chữ số `#71717A` | `.ag-lg` nền `--bg #0B0B0D` (đúng), **11.5px**, dòng 19 px | tuỳ chọn: `html[data-theme="frost"] .ag-lg{font-size:var(--fs-sm)}` (cuộn dùng `scrollHeight`, `argo.js:1056-1138`, không có hằng cao dòng) | A | S |
| R17 | Compare environments: chấm env ở đầu cột | đầu cột env có chấm 6 px màu `--env-*` trước tên; cột đầu «SERVICE» pad 24; ô trống «—» màu `#71717A` | đầu cột chữ trơn (`argo.js:501` `<span>${esc(e)}</span>`) | thêm `<span class="dot" style="background:var(--env-${e.toLowerCase()})">` (hoặc `data-env` + CSS) vào span đầu cột ở `argo.js:501`; Midnight cũng có chấm. Không thấy test khoá đầu cột Compare (grep `man/argo/tests`); chạy `argo_midnight`, `argo_lo`, `make do-1-1 MAN=argo` để chắc | B | S |
| R19 | Why? | hộp nhỏ 448 px `.stitch-glow-violet`, tiêu đề «Health check details» + 1 câu, nút Close | ngăn kéo 640 px đủ Last sync, Unhealthy resources, events, Actions | giữ | C | — |
| R20 | Menu ⋯ | zip chỉ có nút `more_horiz`, không menu | `.ag-pop` 8 mục | giữ; khung pop xem §0 | C | — |
| R21 | Log viewer | hộp giữa `max-w-3xl` `.stitch-card` + rim | ngăn kéo 980 px có chọn pod/container, tìm, mức, Live | giữ (khung `.drawer` chung đã có rim) | C | — |
| R22 | Thanh chọn `.selbar` | không có | thanh n selected · Sync/Restart/Reload/Hard refresh | giữ (`.selbar` chung) | C | — |

Test Argo bị chạm: mục A — không (chỉ thêm luật sau `argo.css:257`; `argo_midnight.test.cjs:145` đọc nguyên văn hai hằng lưới, `argo_lo.test.cjs:353-356` đọc `.ag-row{grid-template-columns:50px `,
`.ag-detail{padding-left:74px}`, `@media (max-width:1320px){.ag-detail{padding-left:70px}}` — không được sửa các dòng đó, và luật frost mới không chứa chuỗi `.ag-detail{padding-left:`).
Mục B (R17): `argo.js` (Midnight đổi), chạy `node --test --test-force-exit man/argo/tests/argo_midnight.test.cjs man/argo/tests/argo_lo.test.cjs` và đo 1:1.
Thử tay: `THEME=frost node mock-w3/thu/argo.cjs` (A-F1…A-F5, flash phải dời chuột).

---

## 3. Chiều sâu và gradient (bổ sung theo yêu cầu) — giá trị nguyên văn

zip: getComputedStyle trên `design/*.html` (Tailwind CDN), lớp `.stitch-*` = `src/index.css` nguyên văn. Jig: getComputedStyle trên mock Frost.

| Bề mặt | zip (nguyên văn) | Jig Frost (nguyên văn) | Khác |
|---|---|---|---|
| Thẻ bảng MR / bảng app (`.stitch-card`) | nền `rgba(30,31,35,.95)` + `linear-gradient(165deg, rgba(38,38,42,.9) 0%, rgba(20,20,23,.96) 100%)`; bóng `rgba(0,0,0,.82) 0 22px 48px -14px, rgba(0,0,0,.55) 0 8px 20px -6px, rgba(255,255,255,.09) 0 1px 0 inset`; `backdrop-filter: blur(12px)`; bo 24; viền `#27282E` | nền `#16171B` + rim/vân + `linear-gradient(165deg, #FFFFFF12 0%, #FFFFFF05 45%, #FFFFFF00 100%)`; bóng **giống hệt**; không blur; bo 16 | Màu thực đỉnh/đáy: zip rgb(37,37,41)→rgb(20,20,23), Jig rgb(38,39,43)→rgb(22,23,27): tương đương. Chỉ còn bo góc (chung) |
| Rim tuyết / vân băng | SVG: dải trắng `fill-opacity .82` cao 10 px; vân 160×112 `stroke #D4D4D8 .8px` `opacity .25` | gradient: rim `#FFFFFFD1` + `#FFFFFF73` cao 10 px; vân 8 nét `#D4D4D847` | tương đương; lỗi là đặt lên thẻ lồng (G13, R14) |
| KPI (`.stitch-kpi`) | nền `rgba(30,31,35,.9)` + `linear-gradient(180deg, rgba(38,38,42,.88) 0%, rgba(20,20,23,.94) 100%)`; bóng `rgba(0,0,0,.68) 0 12px 26px -10px, rgba(255,255,255,.08) 0 1px 0 inset`; **viền màu trạng thái** (R1); bo 16 | nền `#16171B` + `linear-gradient(#FFFFFF12, #FFFFFF05)`; bóng **giống hệt**; viền `#27282E` mọi ô; bo 12; chấm có quầng `0 0 12px #34D39980` | đáy Jig sáng hơn 7 đơn vị (R3); thiếu viền trạng thái (R1); zip chấm không quầng |
| Ô «All apps» | nền `#27282E` + cùng gradient; viền `rgba(255,255,255,.4)` | đang chọn: nền mix 9 % trắng, viền trắng 55 % | gần; R1 thêm trạng thái không chọn |
| Hàng | rê `rgba(39,40,46,.5)` ≈ rgb(35,35,40); Degraded `rgba(45,22,26,.2)` | rê `rgba(255,255,255,.07)` ≈ rgb(46,47,50) (G-F4, cố ý để thấy trên gradient đầu thẻ); Degraded không tô | rê Jig sáng hơn (giữ, đã chốt ở G-F4); R4 |
| Khoang chi tiết dòng Argo | `rgba(9,9,11,.9)` — lõm tối; hộp con `#16171B` bo 16, không bóng | `--surface-2 #1E1F23` — nổi sáng; hộp con `#16171B` bo 8 | đảo chiều sâu (R11) |
| Viền màu trạng thái | Approve `rgba(52,211,153,.4)`; Synced `.3`; OutOfSync `rgba(251,191,36,.4)`; Sync `.5`; Signed in `.3`; Conflicts `rgba(248,113,113,.3)`; kind Degraded `.4` | Approve/Sync viền **đặc 100 %**; chip không viền | G7, G9, R7, R8, R9, R4 |
| Quầng quanh nút/chip | chỉ nút/viên trắng: `.stitch-btn-glow` = `rgba(255,255,255,.24) 0 6px 20px -4px, rgba(0,0,0,.55) 0 3px 8px` (viên bộ lọc đang chọn Git; nút New tag/Create tag; nút xác nhận primary). Nút Merge tím, Approve, Sync: **không quầng** | `--fr-btn-glow` (giống hệt) trên `.btn.primary` (Merge, Ask Claude…) và chip số bộ lọc; **thêm** quầng `--glow` (`0 6px 22px -4px #FFFFFF5C, 0 0 14px #FFFFFF2E`) quanh `.gl-bulk`; chấm trạng thái có quầng màu | G12 (đưa quầng về viên chọn), G15 (bỏ quầng trắng của thanh chọn) |
| Hộp nổi (`.stitch-glow-violet`: Merge/Sync confirm, Why?, Find) | `linear-gradient(165deg, rgba(46,46,52,.92) 0%, rgba(20,20,23,.96) 100%)`; bóng `rgba(255,255,255,.12) 0 16px 38px -12px, rgba(0,0,0,.84) 0 22px 48px -14px, rgba(255,255,255,.14) 0 1px 0 inset`; viền `#2E2B4A`; bo 24 | `.modal`: `--fr-hi-grad` + bóng `--fr-hi-shadow` (giống hệt) + `0 24px 64px #000000C7`; viền `#32333B`; bo 16. `.ag-pop`: không gradient, không inset | viền/bo của `.modal`, khung `.ag-pop` — chung (§0) |
| Ngăn kéo (Pod logs, Why?, MR) | log viewer zip = hộp `.stitch-card` (bóng 3 lớp như thẻ) | `.drawer`: rim + `--fr-card-grad`, bóng `0 24px 64px #000000C7` | tương đương (chung) |

---

## 4. Tổng

- **Git:** A 12 (G1–G7, G9, G12, G13, G15, G18) · B 0 · C 6 (G8, G10, G11, G14, G16, G17).
- **Argo:** A 16 (R1–R16) · B 1 (R17) · C 5 (R18–R22).
- **Cả hai:** A 28 · B 1 · C 11. Toàn bộ A cộng lại cỡ **M** (hai khối luật frost ~45 dòng), B cỡ S.
- Thứ tự đề xuất: (1) thẻ lồng trong ngăn kéo (G13/R14, nên làm chung); (2) KPI Argo R1–R3; (3) chiều sâu dòng mở + Degraded R11/R4; (4) bộ lọc Git G12 + mật độ hàng G1; (5) chip/nút viền màu G7, G9, R6–R9; còn lại là tinh chỉnh chữ.
- Không chạm lõi, không cần thứ ngoài `docs/stack.md`. Chạm chủ khác chỉ khi chọn làm chung: `ui/ui.css` (G5, G7, G13/R14, `.ag-pop`), `ui/theme/frost.css:96` (R3) — `jig-svc-vo`.
- Chưa ghi trí nhớ màn (đề bài cấm sửa tệp trong repo ngoài báo cáo này). Điều nên ghi lần sau: «`.card` lồng trong `.drawer` nhận rim/vân ở Frost — bỏ bằng `--fr-deco-img:none`»; script đo `dc-ga/{zip,jig}.cjs`.

## 5. Câu hỏi

- **Q1.** Nút Merge: zip dùng màu riêng `action-merge` tím `#A78BFA` (khác nút chính trắng). D-F8 chốt «nút chính trắng, không dùng tím của zip». Merge có giữ trắng (G10 = C) hay theo zip đổi tím riêng cho Merge (khi đó là A, `html[data-theme="frost"] .gl-row .btn.primary[data-act=merge]{background:var(--run);…}`)?
- **Q2.** Mật độ hàng Git (G1): theo zip hàng cao 97 px thay vì 79 px → 7 MR không còn vừa một màn 900 px. Có chấp nhận?
- **Q3.** Thẻ lồng trong ngăn kéo (G13/R14) và viền chip `.badge` (§0): nhóm chung làm ở `ui.css` hay mỗi màn tự thêm?
