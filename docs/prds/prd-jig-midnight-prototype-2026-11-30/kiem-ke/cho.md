# Kiểm kê màn Waiting (prototype `screens/cho.js` + `cho.css`) → PRD «Jig map 1:1 prototype»

Nguồn: prototype `archive1/prototype` (cho.js 230 dòng, cho.css 83 dòng, helper `JIG.jk` ở jenkins.js:147-235, `JIG.gl` ở git.js:39-73, khung app.js). Đối chiếu Jig **1.22.2** (`factory-agent-jig-ui/cfm-devops-console`). Ký hiệu `cho.js:n` = dòng trong prototype; `J:` = mã Jig.

## A. Bố cục

**Từ trên xuống** (khung app: rail 72px trái + topbar crumb + `.view` padding 20/24/32px, cuộn dọc):
1. Topbar crumb: `● <Workspace> / <project> / Waiting` (app.js:183).
2. Page head (cho.js:45-48): huy hiệu icon hourglass 40×40 · h1 `Waiting on me` · sub · bên phải nút `Refresh`.
3. Hàng tab gạch chân trượt (`JIG.tabs`), đúng 2 tab theo thứ tự: **GitLab** (logo 16px) · **Jenkins** (logo Jenkins 16px trong đĩa sáng). Mỗi tab có ô số `.ch-n` (vàng; `zero` = xám).
4. Thân `[data-body]` theo tab:
   - **Tab Jenkins** (drawJk, cho.js:108-122):
     a. Hàng `.ch-jtop` (flex, wrap): thanh chọn env `.seg.ch-envseg` (pill trượt; mỗi nút: chấm màu env + tên env + ô số) · chú thích mờ `Only … have an Approval step` · khoảng giãn · chip đọc tự động (vòng đếm ngược + chữ) ở mép phải.
     b. Thanh hành động `.ch-bar` (sticky top −20px, nền kính mờ, viền, bóng): checkbox chọn tất cả · `n of N selected on [ENV]` · gợi ý mờ · giãn · nút `Reject n` (danger) · nút `Approve n on ENV` (ok, xanh).
     c. Card `.ch-env` (viền trái 3px màu env; PROD thêm vòng đỏ) chứa các hàng build. **Không có hàng đầu cột.**
   - **Tab GitLab** (drawGl, cho.js:175-201):
     a. Thanh `.ch-bar`: checkbox chọn tất cả · `n of N selected` / `All approved — …` · gợi ý mờ · giãn · link-nút ghost `Open GitLab screen` · nút `Approve n selected` (ok).
     b. Card có hàng đầu cột (`.row.head`, chữ hoa nhỏ) + các hàng MR.
5. Toast góc màn (app.js:107), hộp xác nhận modal (backdrop mờ), ngăn kéo log bên phải (720px).

**Cột bảng** (`.row` = grid, gap 12px, padding 8px 16px, min-height 40px):

| Bảng | Thứ tự cột | grid-template-columns ≥1301px | ≤1300px (media query) |
|---|---|---|---|
| Jenkins `.ch-jrow` | ☐ · Service (+tag, #id, badge new) · Pipeline (stepper + note) · Người trigger · Thời gian chờ · Actions (Log, Open) | `20px minmax(150px,1fr) 250px minmax(120px,160px) 96px 64px` | `20px minmax(140px,1fr) 236px 120px 84px 64px` |
| GitLab `.ch-grow` | ☐/✓ · Merge request · Author · Pipeline · Approvals · Waiting · Actions (canh phải) | `20px minmax(220px,1fr) 104px 96px 92px 84px 220px` | `20px minmax(180px,1fr) 84px 92px 80px 92px 210px` |
| Skeleton | 4 hàng: ô vuông 16 · 2 vạch (40%/65%) · 3 vạch | `20px 1fr 220px 120px 140px` | như trên |

**Co giãn** (tính từ CSS; vùng nội dung = cửa sổ − 72 rail − 48 padding):
- **1440×900**: nội dung ≈1320px; ≥1301 nên dùng cột rộng. Jenkins cột 1fr ≈630px, cột người 160px; GitLab cột tiêu đề ≈580px. `.ch-jtop` một hàng.
- **1180×760**: nội dung ≈1060px; media `max-width:1300px` bật. Jenkins cột 1fr ≈440px; GitLab cột tiêu đề ≈375px (min 180), cột Approvals 80px (số + chấm), Actions 210px (Approve + Merge + icon). Tiêu đề, tên người cắt bằng ellipsis; `.ch-bar` và `.ch-jtop` wrap xuống dòng khi thiếu chỗ; không cuộn ngang (CONTRACT). `.ch-pnote` và `.ch-age` `nowrap`.

## B. Nhãn nguyên văn

| Vị trí | Chuỗi | Điều kiện hiện |
|---|---|---|
| Rail | `Waiting` · tip `Waiting` · badge số | badge chỉ khi số > 0 (app.js:168, cho.js:13) |
| Crumb | `<WS> / <project> / Waiting` | luôn |
| Page head | `Waiting on me` | luôn |
| Page head sub | `Approvals in <WS> that need you — act right here.` | luôn |
| Nút đầu trang | `Refresh` → khi chạy `Reading…` (spinner, disabled) | bấm Refresh |
| Tab | `GitLab` · `Jenkins` + số | luôn |
| Env seg aria | `Approval environment` | tab Jenkins |
| Env nút | `<ENV>` + số (vd `UAT 2`) | mỗi env có Approval |
| Chú thích env | `Only UAT, PREPROD, PROD have an Approval step` (EduAI: `Only UAT, PREPROD have …`) | tab Jenkins |
| Chip đọc tip | `Jig reads builds awaiting approval every 30 s` | tab Jenkins |
| Chip đọc chữ | `Updated just now · next in Ns` / `Updated Ns ago · next in Ns` / `… · paused` / `Reading Jenkins…` | theo poller (jenkins.js:205-209) |
| Bar Jenkins aria | `Select all builds on <ENV>` | có build |
| Bar Jenkins | `<n> of <N> selected on [ENV]` | có build |
| Gợi ý bar (PREPROD/PROD) | 🔒 `type <ENV> and your code to approve` | env ∈ HIGH |
| Gợi ý bar (UAT) | `approved builds continue to Helm Deploy` | env ∉ HIGH |
| Nút | `Reject <n>` / `Approve <n> on <ENV>` (n rỗng khi 0, disabled) | có build |
| Hàng build | `<svc>` · badge `new` · tag · `#<id>` | `new` chỉ lần vẽ ngay sau lượt đọc mang build mới |
| Hàng build | `Paused at Approval · next: Helm Deploy` | mọi hàng |
| Hàng build | tip từng bước stepper `<Step> · <done/running/waiting/…>`; avatar tip `<Full name>`; tên đầy đủ | mọi hàng |
| Hàng build | `🕒 <ago>` (`just now` / `N min ago` / `N h ago` / `N d ago`) | vàng khi ≥ 60 phút |
| Hàng build nút | tip+aria `Log` · `Open in Jenkins`; checkbox aria `Select <svc> #<id>` | mọi hàng |
| Hàng rời (người khác xử lý) | badge `Approved by <Name>` (xanh) / `Rejected by <Name>` (đỏ) | lượt đọc thấy build đã được xử lý |
| Rỗng env | `No builds waiting for approval on <ENV>` | env không còn build |
| Rỗng env (dòng 2) | `Builds paused at Approval on <ENV> show up here. Jig checks again every 30 s.` | như trên |
| Rỗng env nút | `<n> waiting on <ENV2> ›` (mỗi env khác có build) | env khác có build |
| Bar GitLab aria | `Select all to approve` (disabled khi không còn MR cần approve) | có MR |
| Bar GitLab | `<n> of <N> selected` / `All approved — merge the ones that are ready` | còn / hết MR cần approve |
| Gợi ý bar GitLab | `approving does not merge · <gitlabGroup>` | có MR |
| Nút GitLab | `Open GitLab screen` (→ #git) · `Approve <n> selected` | có MR |
| Đầu cột GitLab | `Merge request` · `Author` · `Pipeline` · `Approvals` · `Waiting` · `Actions` (cột 1 trống) | có MR |
| Hàng MR | tiêu đề (title attr = đầy đủ) · `<repo> !<iid>` · `<src> → <tgt>` · `<n> thread(s)` · `conflicts` | threads/conflicts khi có |
| Hàng MR | tên (first name) · badge pipeline `passed`/`failed`/`running`(spinner)/`pending` · `<x>/<need>` + chấm | luôn |
| Hàng MR | `🕒 <ago>` | vàng khi ≥ 120 phút |
| Hàng MR (cần tôi) | checkbox aria `Select <repo> !<iid>` · nút `Approve` | needsMe |
| Hàng MR (vừa approve) | ✓ tip `You approved` · badge `Approved` | approve trong phiên |
| Nút Merge | `Merge`; tip lý do khoá hoặc `Ready to merge` | luôn; disabled khi có lý do |
| Lý do khoá Merge (thứ tự) | `Draft — mark as ready first` · `Has conflicts — rebase on <tgt>` · `Pipeline failed` · `Pipeline must pass (running\|pending)` · `Needs <n> more approval(s)` · `<n> unresolved thread(s)` | git.js:47-55 |
| Icon link | tip+aria `Open in GitLab screen` (→ #git) | mọi hàng MR |
| Rỗng GitLab | `Nothing waiting on you in GitLab` · `No merge request needs your approval.` · nút `Open GitLab` | không MR |
| **Hộp Approve build** | title `Approve <N> build(s) on <ENV>` · body `These builds continue to Helm Deploy on <ENV>:` + list `<svc> <tag> #<id>` · nút `Approve <N>` (xanh) · `Cancel` | bấm Approve |
| **Hộp Reject build** | title `Reject <N> build(s) on <ENV>` (đỏ) · body `These builds are aborted at Approval on <ENV>:` + list · ô `Reason (kept in Jig Activity; Jenkins does not record it)` (maxlength 200, **không bắt buộc**) · nút `Reject <N>` (đỏ) | bấm Reject |
| Hộp build, PROD | callout đỏ `PRODUCTION · Jenkins PROD` | env = PROD |
| Hộp build, gõ env | `Type <ENV> to confirm` | env ∈ {PREPROD, PROD}, cả Approve lẫn Reject |
| Hộp build, mã | `Confirmation code` (password) · `Prototype: any 4+ characters` | luôn |
| **Hộp Approve MR (lô)** | title `Approve <N> merge request(s)` · body `GitLab records the approval under your account. Approving does not merge.` + list `<repo !iid> <title>` · nút `Approve <N>` · `Cancel` | nút bar; **không mã** |
| **Hộp Merge** | title `Merge <repo !iid>` · body `<title>` + `` `src` → `tgt`. A merge cannot be undone. `` · nút `Merge` · `Cancel` | nút Merge; **không mã, không gõ nhánh** |
| Toast | `Read GitLab and Jenkins just now` (ok) | xong Refresh |
| Toast | `<N> new build(s) waiting on <ENV> — selected for you` (warn) | lượt đọc có build mới ở env đang xem |
| Toast | `<svc> #<id> was approved\|rejected by someone else` (info) | build người khác xử lý |
| Toast | `Approved <N> on <ENV> — deploying with Helm. View in Jenkins` (link #jenkins) / `Rejected <N> on <ENV>` (warn) | xong Approve/Reject |
| Toast | `Approved <N> merge request(s) · <K> ready to merge` / `Merged <repo !iid> into <tgt>` | xong approve/merge MR |
| Ngăn kéo log | title `<svc> #<id>` · sub `<ENV> · <tag> · triggered by <Name>` · nút `Open in Jenkins` · dòng `Deploy <svc> <tag> to <ENV>? — Proceed or Abort` | nút Log |
| Toast mở Jenkins | `Opening <url>` | nút Open (mô phỏng) |

## C. Tập giá trị và hằng số

- **Tab**: `gitlab`, `jenkins` (thứ tự hiển thị GitLab → Jenkins); mặc định **jenkins** (store `cho-tab`), hash `#cho/<tab>` thắng store.
- **Env có Approval**: `APPR = {UAT, PREPROD, PROD}` giao với env của workspace (EduAI: UAT, PREPROD; CFM: UAT, PREPROD, PROD). SIT/PT không bao giờ hiện.
- **Env cần gõ tên**: `HIGH = {PREPROD, PROD}`; mã xác nhận **luôn** đòi (≥4 ký tự trong mô phỏng). PROD thêm callout + viền đỏ.
- **Env mặc định khi mở**: store `cho-env-<wsId>` nếu còn hợp lệ → env đầu tiên có build chờ → env đầu danh sách.
- **Chu kỳ đọc**: 30 s (`poller(host,30,…)`); poller đếm mỗi 1 s; tạm dừng khi có `.backdrop` (bất kỳ hộp nào mở); mô phỏng trễ đọc 350 ms.
- **Ngưỡng vàng thời gian chờ**: build ≥ 60 phút kể từ lúc dừng ở Approval (`since`); MR ≥ 120 phút kể từ lần cập nhật (`upd`).
- **Sort**: Jenkins theo `since` tăng dần (chờ lâu nhất trên cùng), tính lại mỗi lượt đọc; GitLab theo `upd` giảm dần (cập nhật lâu nhất trên cùng).
- **Số**: tab GitLab = số MR `needsMe` (mở, không draft, không của tôi, tôi chưa approve); tab Jenkins = tổng build còn `waiting` trong ảnh chụp lần đọc gần nhất, mọi env có Approval; ô env = số của env đó; rail = GitLab + Jenkins (ẩn khi 0; tab/env hiện `0` xám). Build tôi vừa duyệt trừ ngay, không đợi lượt đọc.
- **Pipeline (stepper)**: 8 bước cố định `Checkout, Build, Unit Test, SonarQube, Security Scans, Docker Push, Approval, Helm Deploy`.
- Không giới hạn số mục mỗi lô.

## D. Luồng và trạng thái

1. **Mở màn**: skeleton 4 hàng **420 ms** (chỉ lần render đầu, không khi đổi env/tab) → vẽ có stagger. Lần đầu chụp danh sách (`take`) thì mọi build đang chờ được **tích sẵn**.
2. **Chọn**: build mới vào hàng chờ (chưa từng thấy, tập `seen`) → tích sẵn; mục đã bỏ tích giữ nguyên bỏ tích qua mọi lượt đọc. Checkbox tất cả: tích/bỏ toàn bộ env đang xem; `indeterminate` khi một phần. Cả hàng là `<label>` nên bấm hàng = đổi tích. Lựa chọn nhớ theo workspace trong bộ nhớ (đi màn khác quay lại vẫn còn; tải lại trang mất). MR **không** tích sẵn.
3. **Approve/Reject build**: chỉ mục đang tích của env đang xem → hộp `guard` (C). Xác nhận → hàng trượt ra (420 ms) → gửi → vẽ lại, số giảm, toast. Hủy/Esc/bấm nền = không làm gì.
4. **Lượt đọc 30 s / Refresh** (refreshJk, cho.js:72-92): giữ lựa chọn; build mới tích sẵn + toast `… selected for you` + hàng `ch-new` có badge `new`; build người khác đã xử lý: hàng mờ, checkbox bỏ tích + khóa, thay nút bằng badge `Approved/Rejected by <Name>`, giữ **1,5 s** rồi trượt ra, kèm toast `… by someone else`. Chỉ xét env đang xem cho hiệu ứng; env khác chỉ đổi số.
5. **GitLab**: Approve từng hàng (ngay, không hỏi) hoặc lô (hộp xác nhận). MR vừa approve ở lại danh sách (`stay`) với ✓ + badge `Approved` + nút Merge, hàng nháy `flash`. Merge khóa (disabled) kèm tip lý do; merge được → hộp xác nhận → trượt ra → toast.
6. **Refresh**: nút chuyển `Reading…`, gọi lượt đọc ngay (bỏ qua nếu đang đọc), vẽ lại tab GitLab, toast.
7. **Rỗng**: Jenkins theo env, có nút nhảy sang env khác còn build (bấm = chọn env đó); GitLab rỗng có nút `Open GitLab`.
8. **Viền đỏ PROD**: tab Jenkins với env PROD → `body.prod` (viền đỏ cả app) + card `.ch-env.prod`; đổi env/tab cập nhật ngay.
9. **Store/hash**: `jigp-cho-tab`, `jigp-cho-env-<wsId>` (localStorage); hash `#cho/gitlab|jenkins` (replaceState). Env chọn ở Waiting **không** ghi vào env chung (`JIG.env`).
10. **Đổi workspace** (rail) → dựng lại màn với dữ liệu workspace mới; lựa chọn riêng theo workspace.
11. **Log / Open**: Log mở ngăn kéo log build; Open mở URL Jenkins (mô phỏng bằng toast).

## E. Animation

| Class / cơ chế | Thời lượng | Khi chạy |
|---|---|---|
| `.ch-bump` (scale 1.35 ở 40%, spring) | 450 ms | số rail/tab/env đổi giá trị |
| `.tabs .ink`, `.seg .pill` trượt left/width | 320 ms | đổi tab, đổi env |
| `.skel` shimmer | 1,3 s lặp; hiện 420 ms | render đầu |
| `.stagger` rowIn (dịch 4px + mờ), trễ `i×28ms` | 320 ms | sau skeleton, đổi tab, đổi env (không khi tích/đọc lại) |
| `.ch-leave` (mờ + dịch phải 24px tới 40%, rồi thu chiều cao về 0) | 420 ms | Approve/Reject/Merge xong xác nhận; hàng «người khác xử lý» sau 1,5 s |
| `.ch-gone` (nội dung opacity .45) + `.ch-gnote` pop | 320 ms | hàng bị người khác xử lý |
| `.ch-new` (trượt từ −8px, nền vàng nhạt mờ dần) + `.ch-newb` pop | 1,4 s | build mới sau lượt đọc |
| `.flash` (nền accent mờ dần) | 1,2 s | MR vừa approve |
| `.ch-okring` pop | 320 ms | khuôn rỗng Jenkins |
| `.jk-step.s-wait` jkBeat (bước Approval nhịp) | 1,6 s lặp | mọi hàng build |
| Chip đọc: vòng `stroke-dashoffset` linear; `busy` quay; `held` vàng | 1 s/nhịp; quay 0,8 s | đếm ngược / đang đọc / hộp mở |
| `.ch-pips i` đổi màu | 320 ms | số approval MR đổi |
| Toast vào/ra; tự tắt sau 3,2 s; modal pop; backdrop fade | 320 / 200 ms | toast, hộp |
| `prefers-reduced-motion` → mọi animation/transition 1 ms | — | ui.css:15 |

## F. Đối chiếu Jig 1.22.2

| Khả năng (D) | Trạng thái |
|---|---|
| Màn Waiting riêng + số trên rail/Dock | **CÓ**: `shell.html:114` (#rail-cho), `shell.html:260` railCho, `cau/trang/cho.js:42-44` soDock; `GET /cho-toi` → `cau/waiting.py:114` view (`dem`, «?» khi nguồn lỗi). |
| 2 tab GitLab / Jenkins có số | **CÓ MỘT PHẦN**: `/cho-toi` đã tách `build[]`, `mr[]`; trang hiện một danh sách trộn (`cho.js:59-63`), không tab, không số theo tab. |
| Approve/Reject ngay trên Waiting | **MỚI**: Waiting 1.22 chỉ đọc, nút `Review…` chuyển sang hộp duyệt của Jenkins/Git (`cho.js:15,56`; `waiting.py:1-2`; FR-50 tiêu chí 3 nói «danh sách không có nút duyệt» → PRD mới phải thay tiêu chí này). |
| Thanh chọn env có Approval + số | **MỚI**. Tập env: Jig dùng `AUTO_APPROVE = envs − {DEV, SIT}` (`du_an.py:26,89`) nên **PT vẫn tính là có Approval** → phải thêm PT vào `NOT_APPROVABLE`. |
| PROD trong Waiting | **MỚI**: `jenkins_cfm.py:346` `cho-toi` chỉ đọc cụm `nonprod`. `/cho-duyet` đọc cả hai cụm (`jenkins_cfm.py:426` vòng `to_chuc.cluster`). |
| Trường mỗi build: tag, #id, người trigger, thời gian chờ | **CÓ MỘT PHẦN**: `jenkins_cfm.py:360-361` (`rc_tag`/`image_tag`, `so`, `ai`, `cua_toi`, `luc`). `luc` = **giờ build bắt đầu**, không phải giờ dừng ở Approval → cần đọc thời điểm input (wfapi) nếu muốn đúng như prototype. |
| Stepper pipeline trong hàng | **MỚI** cho danh sách chờ (Jig có stage của một build qua `/build`, `cau/trang/jenkins.js` buildKhoi `bk-st`, không có trong `/cho-duyet`). |
| Log / Open in Jenkins | **CÓ**: `GET /log` → `jenkins.py:433` view_log; URL build có sẵn (`b.url`). Ngăn kéo log trong Waiting là **MỚI** (UI). |
| Mặc định tích build | **MỚI**: Jig `choTick` rỗng (`cau/trang/jenkins.js:64`). |
| Chọn tất cả / một phần | **CÓ MỘT PHẦN**: `#cho-het` (`jenkins.html:6`) ở màn Jenkins, tối đa 20, loại PROD, build thiếu secret, gate chưa qua. Prototype không loại gì, không giới hạn. |
| Approve nhiều, một mã | **CÓ**: `POST /duyet/nhieu` → `jenkins.py:253` approved_many (1–20 mục, mỗi mục kiểm lại; `server.py:354`). |
| Reject nhiều | **MỚI**: Jig chỉ Reject từng build `POST /duyet/tu-choi` → `jenkins.py:238` (docstring approved_many: «Không có Reject hàng loạt»). |
| Lý do Reject | **CÓ** (bắt buộc ≥3 ký tự, `jenkins.py:235-243`, ghi Activity). Prototype để **tùy chọn** → vênh, xem G. |
| Gõ tên env PREPROD/PROD khi duyệt build | **MỚI**: hộp `#dy-xn` (`jenkins.html:7`) chỉ có mã + lý do. Callout PROD **CÓ** (`cau/trang/jenkins.js:178` dyDai `PRODUCTION · Jenkins PROD`). |
| Mã xác nhận | **CÓ**: `codes.check_code` trong `jenkins.py:226,244,258,319,343,369`. |
| Đọc lại 30 s | **MỚI**: Jig cầu đọc `/cho-toi` mỗi 300 s (`waiting.py:19`, tối thiểu 60), trang hỏi mỗi 60 s (`cho.js:68`); `/cho-duyet` memo 20 s (`jenkins.py:164`), màn Jenkins hỏi mỗi 60 s (`jenkins.js:152`). |
| Chip đếm ngược, tạm dừng khi hộp mở | **MỚI** (Jig chỉ ghi `read at HH:MM · every N min`, `cho.js:60`). |
| Giữ lựa chọn qua lần đọc | **CÓ** ở màn Jenkins (`jenkins.js:85` veChoVe chỉ xóa tick của mục đã rời/không đủ điều kiện). |
| Build mới tích sẵn + toast + badge new | **MỚI** (cần tập `seen` theo workspace). |
| Build người khác xử lý: ghi chú tên rồi rời | **MỚI**. Jig hiện chỉ biến mất ở lần đọc sau; POST trúng thì báo `This build is no longer waiting for approval.` (`jenkins.py:197`). Tên người xử lý: cầu chưa đọc. |
| MR cần tôi approve | **CÓ**: `cho-toi` lọc `!nhap && !da_duyet && duoc` (`jenkins_cfm.py:366-367`); `/mr` đủ trường (`jenkins.py:271`, `jenkins_cfm.py:265-273`: pipeline, nguoi_duyet, can, xung_dot, gop, quyen_gop). |
| Approve MR từng cái / lô | **CÓ**: `POST /mr/duyet` → `jenkins.py:314` (1–20, **đòi mã**, khớp `sha`). Prototype không đòi mã → vênh. |
| Merge + lý do khóa | **CÓ MỘT PHẦN**: `POST /mr/gop` → `jenkins.py:340` (đòi mã **và gõ nhánh đích**), lý do từ `detailed_merge_status` (`jenkins.py:331` MERGE_REASON, `git.js:15` GOP_NGAN; Jig ẩn nút, ghi `Merge: <lý do>`, `git.js:46`). Prototype tự suy lý do + nút disabled có tip. Số thread `<n> threads` là **MỚI** (Jig chỉ biết trạng thái `discussions_not_resolved`). |
| MR vừa approve ở lại để Merge ngay | **MỚI** (`/cho-toi` loại MR đã duyệt). |
| Refresh | **CÓ**: `#ct-moi` → `/cho-toi?moi=1` (`cho.html:5`, `cho.js:45`; chặn gọi lại trong 20 s `waiting.py:21`). Toast `Read GitLab and Jenkins just now` **MỚI**. |
| Skeleton 420 ms | **MỚI**. |
| Rỗng + nút nhảy env khác | **MỚI** (Jig `trangThaiDs` `rong` + `Check again`, `cho.js:62`; `chung.js:15`). |
| Viền đỏ PROD | **CÓ**: `shell.html:88` `body.prod::after`, `shell.html:247` veProd đọc `envDang()` của trang → Waiting phải trả env đang chọn khi ở tab Jenkins (**MỚI** phần nối). |
| Nhớ tab/env theo workspace, hash `#cho/<tab>` | **MỚI**. |
| Lọc theo workspace | **CÓ**: `waiting.py:114-129` (FR-131) + dòng `N more in other workspaces` (`cho.js:27-36`). |
| Khóa PROD theo vai / phiên PROD | **CÓ**: `role.prod_gate` (`cau/role.py:125`), gọi trong `jenkins.py:200`. GOP-Y mục 0.4 bỏ giới hạn vai → PRD phải quyết. |

## G. Chỉ là mô phỏng / vênh / mâu thuẫn

**Mô phỏng, Jig thật KHÔNG làm**
- Đồng nghiệp ngẫu nhiên duyệt/từ chối (45% mỗi lượt khi ≥2 build, 25% là reject) — cho.js:74-79.
- `tick()` 1 s đẩy build chạy dần tới Approval; dữ liệu từ `MOCK`, `CFM_SVC`, seed theo ws/env.
- `Prototype: any 4+ characters` (mã thật kiểm bằng `codes.check_code`); trễ đọc 350 ms; `Open in Jenkins` chỉ toast URL giả `https://jenkins.<ws>.internal/...`; log là dòng giả.
- Stepper 8 bước cố định; Jig thật phải lấy stage từ wfapi của từng job (tên, số bước khác nhau).
- `APPR` hằng cứng; Jig lấy từ cấu hình Project (`AUTO_APPROVE`).
- Rail cập nhật sau **mọi cú click** (cho.js:18) — mẹo của prototype, không làm thế ở Jig.
- CSS chết: `.ch-upd`, `.ch-glist`, `.ch-env .card-head`; hàm `empty('jenkins')` không bao giờ gọi.

**Vênh với GOP-Y-JIG.md**
- GOP-Y 0.4 «mọi thao tác ghi đều có popup xác nhận»: nút `Approve` từng MR ghi ngay, **không hỏi** (cho.js:195). Hộp Approve MR lô và hộp Merge **không đòi mã** (Jig 1.22 đòi mã; Merge còn đòi gõ nhánh đích).
- GOP-Y mục 1 «ghi chú implement» nêu «lý do reject» là thứ Jig đã có (bắt buộc ≥3 ký tự); prototype để lý do tùy chọn.
- GOP-Y 0.4 nói gõ tên env «như Jig đang làm»: với duyệt build Jig 1.22 **chưa** đòi gõ env (chỉ mã) → đây là việc mới, không phải giữ nguyên.
- GOP-Y «SIT/PT không có bước Approval» ↔ Jig tính PT có Approval (`du_an.py:26`).
- GOP-Y «số trên rail = MR + build chờ approve»: Jig hiện **không tính PROD** (cụm nonprod), và có trạng thái «?» khi nguồn lỗi; prototype không có khuôn lỗi/«?» nào (không lỗi đọc, không `could not be read`, không `N more in other workspaces`).

**Prototype tự mâu thuẫn / thiếu so với an toàn đang có**
- Hàng «người khác xử lý» ghi `Approved by <Name>` nhưng toast cùng lúc ghi `by someone else`.
- Viền đỏ ở tab GitLab theo `JIG.env` toàn cục (env chọn ở màn khác), không liên quan gì tới MR → có thể đỏ vô cớ (cho.js:68).
- Gợi ý bar chỉ nói `type <ENV> and your code to approve`, nhưng Reject ở PREPROD/PROD cũng bắt gõ env.
- Nút khi 0 mục: `Approve  on PROD` / `Approve  selected` (hai dấu cách, số rỗng).
- Refresh toast nói đã đọc GitLab, nhưng poller 30 s chỉ đọc Jenkins; tab GitLab không tự đọc lại.
- CONTRACT yêu cầu skeleton 400–700 ms khi đổi env; prototype chỉ có skeleton lần mở đầu.
- Hộp duyệt prototype **bỏ** những thứ Jig 1.22 đang có: kết quả gate (`check_gate`, nút Approve khóa khi gate chưa qua), cảnh báo thiếu secret (`secThieu`, `Approve anyway…`), «thay đổi sắp duyệt» (FR-53 `/thay-doi`), build nhiều input/có tham số (`Answer in Jenkins`), giới hạn 20 mục, «Pick items from one project» khi workspace nhiều Project, PROD không cho chọn lô. PRD phải nói rõ giữ hay bỏ từng cái; map 1:1 nghĩa đen sẽ gỡ lớp an toàn.
- Thời gian chờ prototype tính từ lúc dừng ở Approval; dữ liệu Jig hiện là giờ build bắt đầu.
- Danh sách GitLab chỉ gồm MR cần tôi + MR vừa approve trong phiên: MR tôi approve trước đó mà chưa merge không bao giờ hiện để Merge ở đây.
