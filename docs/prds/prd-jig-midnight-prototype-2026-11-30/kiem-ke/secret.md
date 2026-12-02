# Kiểm kê màn Secrets (AWS Secrets Manager) — prototype Jig → PRD "map 1:1"

Nguồn: `prototype/screens/secret.js` (375 dòng, đọc hết), `secret.css` (167 dòng, đọc hết), `app.js`, `data.js`, `CONTRACT.md`, `GOP-Y-JIG.md` §0, §5, bảng chốt.
Đối chiếu: `~/projects/phuonglh/factory-agent-jig-ui/cfm-devops-console` (Jig 1.22.2), chỉ đọc. Viết tắt: `sj` = prototype secret.js, `sc` = secret.css, `J/` = gốc Jig.
Không mở trình duyệt nên không có số đo DOM; phần co giãn suy từ CSS.

---

## A. Bố cục

**Từ trên xuống** (`sj:52-60`):
1. `JIG.pageHead`: logo AWS (`amazonaws`, 24px) · h1 **Secrets** · sub `AWS Secrets Manager · project tag <code>project=<smTag></code>` · bên phải nút ghost **AWS console** (icon external).
2. Tab gạch chân trượt (`JIG.tabs`), 5 tab theo thứ tự: **Secrets** (key) · **Compare envs** (share) · **Config matrix** (activity) · **Push to AWS** (download) · **Files on Mac** (folder). Mặc định `list`. Icon tab 16px (`sc:2`).
3. Thân tab (`[data-body]`), dựng lại mỗi khi đổi tab.

Rail: mục `Secrets`, logo AWS, phím ⌘2 (`app.js:73,209`). Breadcrumb: `<ws> / <project> / Secrets`.

**Tab Secrets** (`sj:66-237`):
- **Thẻ profile** `.sm-prof` (card nền gradient): grid `minmax(260px,1.2fr) minmax(0,1fr) auto` (`sc:12`), 3 cột:
  1. Nút chọn `.sm-pick`: ô logo AWS 40×40 · dòng nhỏ viết hoa `AWS profile` · tên profile (fs-lg, cắt …) · chevron (xoay 180° khi mở).
  2. `.sm-meta` 2 dòng: `Environments` + chip env (chấm màu + tên) · `Role · Region` + `<role> · <region>` (mono).
  3. Ô phiên `.sm-sess` rộng cố định 330px: chấm trạng thái · dòng đậm + dòng phụ · nút (icon refresh nếu đã đăng nhập, **Sign in** primary nếu chưa).
- **Menu profile** `.sm-menu` (thả xuống tự dựng, `role=listbox`): ngay dưới thẻ, rộng `min(680px, 100% − 2·s-6)`. Đầu menu `AWS profiles in ~/.aws/config for <ws.name>`. Mỗi option grid `10px minmax(0,1fr) auto 110px 18px` (`sc:44`): chấm phiên | tên đậm + badge `shared` | chip env | nhãn phiên (+ thời gian còn lại nếu ok) canh phải | dấu ✓ nếu đang chọn.
- **Vùng ra** (`[data-out]`), một trong: thẻ khoá `.sm-gate` (chưa đăng nhập) · thẻ đăng nhập `.sm-signin` · skeleton · danh sách.
- **Toolbar danh sách**: ô tìm (`.search`, rộng 300px) · công tắc `Group by env` · (giãn) · nhãn phạm vi `.sm-scope` (icon filter + số + `secrets of <tag>` + phần mờ `· N of other workspaces hidden`).
- **Nhóm env** (`section.card.sm-group`, khi bật Group by env): đầu nhóm `.sm-ghead` = chấm env · tên env (fs-lg) · badge số · đường tệp mono mờ (cắt …) · (giãn) · **Compare** · **Fetch <ENV> to file** (primary). Tắt group: một card, không đầu nhóm, hiện chip env trong từng hàng.
- **Bảng secret** `.sm-row`: cột **Secret | Keys | Updated | Actions**, `grid-template-columns: minmax(0,1fr) 64px 84px 232px` (`sc:76`).
  - Secret: `<tag>/<env>/` mờ + `<svc>` (code, cắt …) · chip env (chỉ khi không group) · badge `fetched <ago>` (ok/warn).
  - Keys: nút nhỏ `🔑 N` (mono).
  - Updated: `JIG.ago`.
  - Actions canh phải: icon **Copy ARN** · ghost **Keys** (eye) · **Fetch** (download).
  - Thanh tiến độ 2px ở đáy hàng `.sm-prog` (hiện khi `.sm-busy`).
- **Drawer key** (`JIG.drawer`, width 660, `sj:240-267`): tiêu đề `<code>name</code>`; sub `profile <id> · N keys on AWS · updated <ago>`; nút đầu **Copy ARN**; ✕. Thân: callout nguồn value (+ nút **Fetch again** / **Fetch**) · ô `Filter keys` (full width) · card các hàng `.sm-krow` grid `minmax(0,1fr) 64px minmax(0,1fr) auto 26px` (`sc:93`), cao tối thiểu 42px: tên key | tag loại | value che / badge `not in local file` | nút **Hold to reveal** | icon copy tên key.

**Tab Compare envs** (`sj:270-301`): card thanh `From` select · nút `⇄` · `To` select · **Compare** primary · đoạn chú thích (xuống dòng riêng). Kết quả: hàng 3 ô số (`must fix`, `review`, `differ as expected`) + công tắc `Show expected differences` (đẩy phải); card bảng `.sm-crow` cột **Secret | Field | <A> | <B> | Finding**, `minmax(0,1fr) minmax(0,1fr) 76px 76px 190px` (`sc:109`).

**Tab Config matrix** (`sj:304-325`): toolbar (chú thích · (giãn) · công tắc `Errors only` · nút **Compare with code**). Dưới: grid 2 cột `minmax(0,1fr) 320px` (`sc:115`): trái card ma trận, hàng `minmax(150px,1fr) repeat(<số env>,76px)` (`sc:117`), đầu **Service | <env>…** (viết hoa, chấm env); ô là nút 30px cao có glyph. Phải: panel chi tiết `position:sticky; top:0`.

**Tab Push to AWS** (`sj:328-358`): toolbar = `JIG.envTabs` (env của workspace) · (giãn) · chú thích. Card `Changes to write` + badge số + `profile <id>`; hàng `.sm-prow` `20px minmax(0,1fr) auto` (`sc:136`): checkbox | Secret | Changes (badge canh phải); chân card: chú thích trái, **Push to AWS** (danger) phải.

**Tab Files on Mac** (`sj:361-374`): toolbar chú thích · (giãn) · **Compare selected** (disabled). Card bảng `.sm-frow` cột **[✓] | Env | File | Kind | Time | Keys | [🗑]**, `20px 90px minmax(0,1fr) 80px 90px 50px 32px` (`sc:140`). Dưới: card `Differences` hàng `.sm-drow` `minmax(0,1fr) auto auto auto`.

**Modal**: chỉ `JIG.confirm` (Fetch, Push, Delete backup). **Drawer**: chỉ drawer key.

**Co giãn** — một breakpoint `@media (max-width:1240px)` (`sc:146-152`), tính theo chiều rộng viewport:
- **1180×760** (có áp breakpoint): thẻ profile thành `minmax(240px,1fr) auto` — picker + ô phiên ở hàng 1, `.sm-meta` xuống hàng 2 trải hết bề ngang, hai dòng meta nằm ngang (gap s-9). Bảng secret `minmax(0,1fr) 58px 76px 222px`. Đường tệp ở đầu nhóm **ẩn**. Panel chi tiết ma trận còn 260px.
- **1440×900**: bố cục đầy đủ như trên. Tên secret, đường tệp, ARN, value cắt bằng ellipsis, không cuộn ngang. Tooltip trong hàng key và cột Actions neo phải (`sc:167`) để khỏi tràn.

---

## B. Nhãn nguyên văn

| Vị trí | Chuỗi | Hiện khi |
|---|---|---|
| Page head sub | `AWS Secrets Manager · project tag project=<smTag>` | luôn |
| Page head | `AWS console` | luôn |
| Tab | `Secrets` · `Compare envs` · `Config matrix` · `Push to AWS` · `Files on Mac` | luôn |
| Picker | `AWS profile` (viết hoa qua CSS) · `<profile id>` | luôn |
| Meta | `Environments` · `Role · Region` · `<role> · <region>` | luôn |
| Ô phiên (ok) | `Signed in` · `<h>h <m>m left` hoặc `<m>m left` · tip nút refresh `Check the session again` | status ok |
| Ô phiên (expired) | `Session expired` · `Sign in again` · nút `Sign in` | status expired |
| Ô phiên (none) | `Not signed in` · `Sign in to read secrets` · nút `Sign in` | status none |
| Ô phiên (đang đăng nhập) | `Opening browser…` → `Waiting for approval in the browser` · dòng phụ mono `aws sso login --profile <id>` · nút `Cancel` | trong lúc Sign in |
| Menu | `AWS profiles in ~/.aws/config for <ws.name>` · badge `shared` | mở menu; badge khi profile dùng chung |
| Menu option | `Signed in` + `<left>` / `Session expired` / `Not signed in` | mỗi profile (dòng phụ chỉ khi ok) |
| Thẻ đăng nhập | h3 `Opening the AWS sign-in page…` (pha open) / `Approve the request in your browser` (pha wait) · `Check that the browser shows this code, then click Allow.` · mã 9 ký tự dạng `XXXX-XXXX` · `Profile <id> · role <role>` | Sign in |
| Thẻ khoá | h3 `Your session for <id> has expired` (expired) / `Sign in to <id>` (none) · `Jig needs an AWS SSO session for <id> to list the secrets of <ENV>, <ENV>. It reads names only, never values.` · nút `Sign in` | profile chưa ok |
| Toolbar | placeholder `Search secret or key name` (aria `Search secrets`) · `Group by env` | đã đăng nhập |
| Phạm vi | `<n> secrets of <tag>` + `· <k> of other workspaces hidden` | phần sau chỉ khi k>0 |
| Phạm vi tip | `<k> secrets of other workspaces in this account are hidden` / `Every secret in this account belongs to this workspace` | hover |
| Rỗng tìm | `No secret matches “<q>”` · `Search looks at secret names and key names.` · `Clear search` | tìm không ra |
| Đầu nhóm | `<ENV>` · `<n>` · `~/devops-tool/resources/<ws.project>/<env>/aws_secrets_<env>.json` · `Compare` · `Fetch <ENV> to file` | Group by env bật |
| Đầu bảng | `Secret` · `Keys` · `Updated` · `Actions` | luôn |
| Badge fetched | `fetched <ago>`; tip `Local file misses <n> key(s) — fetch again` (warn) / `Local file is up to date` (ok) | secret đã có trong tệp |
| Hàng | tip `See key names` (nút số key) · tip `Copy ARN`, aria `Copy ARN of <name>` · `Keys` · `Fetch` | luôn |
| Confirm Fetch — title | `Fetch <svc> (<ENV>) to file` / `Fetch <n> <ENV> secrets to file` | một / nhiều secret |
| Confirm Fetch — body | `Jig reads <name>` hoặc `<n> secrets` ` from <profile> and writes the values to` · `<đường tệp>` · `The current file is kept as a .backup- copy. Values go straight to the file and are never shown on this page.` | |
| Confirm Fetch — nút | `Cancel` · `Fetch` (danger nếu PROD/PREPROD, còn lại primary) · `Type <ENV> to confirm` (typeToConfirm = ENV, **mọi env**) | |
| Toast | `Fetched <svc>` hoặc `<n> secrets` ` · <ENV> → aws_secrets_<env>.json` | Fetch xong |
| Drawer | `<name>` · `profile <id> · <n> keys on AWS · updated <ago>` · `Copy ARN` | mở Keys |
| Callout (đã fetch) | `Values from the local file · fetched <ago>` · `<đường tệp>` · `Press and hold Hold to reveal to see one value; it hides when you let go. Jig reads the local file, not AWS.` | đủ key |
| Callout (thiếu key) | như trên, dòng phụ `<n> keys are on AWS but not in the local file. Fetch again to get them.` / `1 key is on AWS but not in the local file. Fetch again to get it.` · nút `Fetch again` | tệp thiếu key |
| Callout (chưa fetch) | `Not fetched yet` · `Values are read from the local file <đường tệp>. Fetch first to reveal them.` · nút `Fetch` (primary) | chưa có trong tệp |
| Drawer | placeholder `Filter keys` · tag loại `URL` / `number` / `secret` / `JSON` / `text` · mask `••••••••••••` (12 chấm) · badge `not in local file` | |
| Hold | `Hold to reveal` · aria `Hold to reveal <KEY>` · tip khoá `Fetch first — values are read from the local file` / `Not in local file — fetch again` · tip `Copy key name` | |
| Toast copy | `ARN copied: <arn>` · `Key name copied: <KEY>` | |
| Compare | `From` · `To` · `⇄` (tip `Swap`, aria `Swap environments`) · `Compare` | |
| Compare note | `Compares the newest secret file of each environment on this Mac, field by field. Values are read only to compare and never shown: you see field names, the kind of value and what looks wrong.` | |
| Compare kết quả | `must fix` · `review` · `differ as expected` · `Show expected differences` · đầu `Secret` `Field` `<A>` `<B>` `Finding` · ô secret `<tag>/…/<svc>` · kind `—` | sau Compare |
| Finding | `missing in <B>` (err) · `only in <B>` (warn) · `<B> value points to <A>` (err) · `kind differs` (warn) · `differs as expected` (ok) | |
| Toast | `Choose two different environments` (warn) | A = B |
| Matrix | `Each cell is the latest Compare with code of that environment. Values are not shown.` · `Errors only` · `Compare with code` · đang chạy `Pulling code of <n> services…` · đầu `Service` | |
| Ô ma trận tip | `OK` (✓) · `missing` (✕) · `breaks a rule` (khiên) · `review` (⚠) · `pushed, deploy to load` (đồng hồ) · `not compared yet` (`—`) | |
| Chi tiết ô | rỗng `Click a cell to see what is wrong and where to fix it.` · ok `Every variable the code reads is set and passes its rules.` · chưa so `This environment has not been compared with code yet.` · mục `read by code at src/config.ts:<n>, not in the file` (err) / `points to another environment` (warn) / `pushed, the service must be redeployed` (run) · nút `Fill in Secrets` · `Ignore with a reason` | bấm ô |
| Toast | `Would open Fill secrets for <svc> · <ENV>` · `Would add an entry to .jig/ignore.json` · `Compared code with the secret files of <ENV, ENV…>` | |
| Push | `Only updates existing secrets. Never creates or deletes one.` | luôn |
| Push khoá | `<ENV> needs profile <id>` · `Sign in to <id> on the Secrets tab first.` · `Go to Secrets` (`?` khi không có profile nào giữ env) | profile chưa ok |
| Push rỗng | `The file matches AWS` · `Nothing to push for <ENV>.` | không thay đổi |
| Push bảng | `Changes to write` · `<n>` · `profile <id>` · aria `Select all` · `Secret` · `Changes` · badge `+<n> added` · `~<n> changed` · `−<n> removed` · chân `Field names only; values are not shown.` · `Push to AWS` | |
| Confirm Push | title `Push <n> secrets to <ENV>` · body `Writes the selected changes with profile <id>. Services load new values on their next deploy.` · nút `Push to AWS` (danger) · typeToConfirm `<ENV>` | |
| Push xong | badge `pushed` · toast `Pushed <n> secrets to <ENV> · deploy to load` · toast `Select at least one secret` (warn) | |
| Files | `Each environment keeps one current file and one backup, newest first. Values are not shown.` · `Compare selected` · tip `Select exactly two files` · đầu `Env` `File` `Kind` `Time` `Keys` · badge `current` (info) / `backup` · tip `Delete backup` · aria `Select <file>` / `Delete <file>` | |
| Confirm Delete | title `Delete backup file?` · body `<file> is removed from this Mac. The current file of <ENV> stays.` · nút `Delete` (danger, **không** typeToConfirm) | |
| Files kết quả | `Differences` · `<a> → <b>` · `+<n>` · `−<n>` · `~<n> changed value` · toast `Deleted <file>` | |
| Toast khác | `Would open the Secrets Manager console for the selected account` (info) · `<id> is signed in · <left>` · `Sign-in cancelled` (info) · `Signed in to <id> · session valid for 8h` | |
| Tên tệp | `aws_secrets_<env>.json` · `aws_secrets_<env>.backup-2026-11-2<d>-0930.json` | |

---

## C. Tập giá trị và hằng số

- **Trạng thái phiên** (`sj:43`): `ok` → `['ok','Signed in', left]`; `expired` → `['warn','Session expired','Sign in again']`; `none` → `['err','Not signed in','Sign in to read secrets']`. Màu chấm/viền: ok xanh, warn vàng, err đỏ, đang chạy `run`.
- **Thời gian còn lại** (`sj:42`): phút `m`; `m ≥ 60` → `${⌊m/60⌋}h ${m%60}m left`, ngược lại `${m}m left`. **Tĩnh**: không đếm lùi, không tự đổi sang expired. Sau Sign in đặt cứng 480 phút (8h).
- **Profile mock** (`sj:10-23`): EduAI `eduai-nonprod` (SIT, PT; ok 5h40m) · `eduai-uat` (UAT; expired) · `eduai-preprod` (PREPROD; none) · `aeh-shared-dev` (SIT; ok 75m; shared). CFM `cfm-nonprod` (SIT, UAT; ok 2h10m) · `cfm-preprod` (PREPROD; none) · `cfm-prod` (PROD; expired) · `aeh-shared-dev`. Mỗi profile có `acct` (chỉ dùng dựng ARN, không hiện), `role`, `region` `ap-southeast-1`.
- **Env workspace** (`data.js`): EduAI `SIT, PT, UAT, PREPROD`; CFM `SIT, UAT, PREPROD, PROD`. Env của profile là tập con. Compare/Matrix/Push/Files dùng env của workspace; tab Secrets dùng env của profile.
- **Lọc theo tag**: secret "của dự án" = tag `ws.smTag` (`eduai`, `cfm`); tên `<tag>/<env lower>/<svc>`. Profile `shared`: chỉ 1/3 service của dự án (`i%3==0`), cộng 2 tag khác × 4 service bị ẩn → `hidden = 8`.
- **Service**: EduAI = 15 repo nhóm `boundaries`; CFM = 6 tên cố định (`cfm-api`…`cfm-notification`).
- **Key**: 14 tên trong `KEYS`, mỗi secret 5–13 key (3 key đầu luôn có). **Loại** (`sj:27`): `/URL|DSN|ORIGINS|BROKERS/`→URL; `/MS$|PORT/`→number; `/KEY|SECRET|PASSWORD/`→secret; `/FLAGS/`→JSON; còn lại text.
- **Đã fetch sẵn** (`sj:165`): ~1/3 secret đã có trong tệp từ khoảng 2 ngày trước; 1/3 trong số đó thiếu 2 key cuối.
- **Hold to reveal**: **không có ngưỡng giữ** (pointerdown là hiện ngay), **không có hẹn giờ tự che**. Che lại ngay khi `pointerup` / `pointerleave` / `pointercancel` / `blur` / `keyup`. Phím: Space/Enter `keydown` hiện, `keyup` che. Value hiện màu warn, `title` = value khi đang hiện.
- **Sort**: không có điều khiển sort. Thứ tự: nhóm theo `cur.envs`, trong nhóm theo thứ tự service. Compare: thứ tự service × key (9 service × 10 key đầu), lọc bỏ `ok` khi tắt "Show expected"; độ trễ stagger chặn ở i=20. Matrix: thứ tự service. Push: thứ tự service. Files: theo env của workspace, mỗi env `current` rồi `backup` (mâu thuẫn với "newest first", xem G).
- **Thời gian giả** (ms): nạp danh sách lần đầu 650 / lần sau 250 · Sign in 900 (mở trình duyệt) + 2200 (chờ duyệt) · Recheck 600 · Fetch 1 secret 900, nhiều secret 260/secret · Compare 700 · Matrix compare 1400 · Push dry-run 550, 300/secret · Files compare 500 · xoá hàng 300 · toast 3200 · menu đóng 150.
- **Skeleton**: danh sách = thanh 280×34 + 160×22 + 7 hàng (55% / 40px / 60px / 150×26); Compare 6 thanh 20px; Push 5 hàng 60%; Files 1 khối 60px.

---

## D. Luồng và trạng thái

1. **Vào màn**: `ui = {tab:'list', q:'', group:true, open:{}}` ở mức module (giữ qua đổi tab và đổi workspace trong phiên, mất khi reload). Đổi workspace ở rail → dựng lại; `STATE[ws.id]` giữ trạng thái đăng nhập, cache, tệp đã fetch theo workspace.
2. **Chọn profile**: mặc định = `store 'sm-prof-<ws.id>'` → profile đầu tiên có status ok → profile đầu. Bấm picker mở/đóng menu; focus vào option đang chọn; ↑/↓ vòng quanh, Esc đóng và trả focus, bấm ngoài thì đóng. Chọn profile khác: lưu `jigp-sm-prof-<ws>`, vẽ lại thẻ, hiệu ứng `sm-swap`, gọi `load()`.
3. **Recheck** (khi ok): icon xoay 600ms → toast `<id> is signed in · <left>`. Không đổi trạng thái.
4. **Sign in** (nút ở ô phiên hoặc thẻ khoá): mã cố định theo profile (1 trong `WXKD-PLQM`, `HRTV-ZMCA`, `QPLN-8FJS`). Ô phiên thành `run` (spinner, `Opening browser…`, `aws sso login --profile <id>`, `Cancel`); vùng ra thành thẻ đăng nhập pha `open` (vòng quay 1.1s) → sau 900ms pha `wait` (chữ đổi, vòng 1.8s, màu accent-2) → sau 2200ms: status ok, left 480, ô phiên nháy `sm-sess-done`, toast `Signed in to <id> · session valid for 8h`, nạp danh sách. **Cancel** bất cứ lúc nào: huỷ token, vẽ lại, nạp lại (về thẻ khoá), toast `Sign-in cancelled`. Không có timeout, không có lỗi. Chỉ profile đang chọn được đăng nhập.
5. **Chưa đăng nhập**: thẻ khoá, không gọi danh sách.
6. **Liệt kê SM**: skeleton → danh sách. Tìm theo tên secret hoặc tên key (không phân biệt hoa thường), đếm cập nhật ngay. Rỗng → thẻ rỗng + `Clear search`. Group by env bật/tắt.
7. **Keys drawer**: mở từ nút số key hoặc `Keys`. Ba trạng thái nguồn (chưa fetch / đủ / thiếu). Lọc key theo chuỗi (đổi thành chữ hoa rồi so `includes`). Hàng thiếu: badge thay cho mask, Hold khoá kèm tip. Chưa fetch: mask mờ (`.off`), Hold khoá. `Fetch` / `Fetch again` đóng drawer rồi chạy Fetch secret đó. Copy ARN, copy tên key.
8. **Hold to reveal**: chỉ đọc từ "tệp đã fetch" (mock sinh value giả tại trang theo loại). Giữ = hiện, thả = che. Không gọi gì.
9. **Fetch**: theo hàng (1 secret) hoặc theo nhóm (cả env). Luôn qua `JIG.confirm` + gõ tên env; danger với PROD/PREPROD. Chạy tuần tự: hàng `.sm-busy` (nền accent, thanh chạy, Actions mờ, không bấm được), cuộn tới hàng; xong thay hàng mới có `flash`, badge `fetched just now`. Toast. Cancel trong hộp → không làm gì.
10. **Compare** ở đầu nhóm: đặt `ui.cmpFrom = env`, chuyển sang tab Compare envs và tự chạy so.
11. **Compare envs**: From mặc định `cmpFrom` hoặc env đầu; To = env đầu khác From. ⇄ đổi chỗ (không tự chạy). A = B → toast warn. Skeleton 700ms → 3 ô đếm + bảng; công tắc hiện cả dòng `ok`.
12. **Config matrix**: mở là có ô (không skeleton). `Errors only` lọc service có ít nhất một ô err. Bấm ô → viền focus, panel chi tiết (flash). `Compare with code`: nút disabled + spinner + chữ tiến độ, mọi ô nhấp nháy theo cột, 1400ms, toast. Nút trong chi tiết chỉ toast "Would…". Không có điều hướng bằng phím mũi tên.
13. **Push to AWS**: env = `JIG.env` nếu thuộc workspace, không thì env đầu. Đổi env ở envTabs → **đổi env toàn app** (`JIG.setEnv`, PROD viền đỏ). Mỗi lần vào tab / đổi env: skeleton 550ms. Profile = profile đầu tiên của workspace có env đó; chưa ok → thẻ khoá + `Go to Secrets`. Có thay đổi → bảng, mọi hàng tick sẵn, `Select all` đổi cả bảng. Push: không tick gì → toast warn; confirm danger + gõ env; từng hàng spinner 300ms → badge `pushed` + flash; toast.
14. **Files on Mac**: danh sách giả 2 tệp mỗi env. Tick đúng 2 → bật `Compare selected`; kết quả 500ms. Xoá chỉ ở bản backup: confirm danger (không gõ env) → hàng trượt ra 300ms → vẽ lại, toast.
15. **AWS console**: chỉ toast.
- **Disabled kèm lý do**: Hold (2 lý do ở B); Compare selected (`Select exactly two files`); nút Matrix lúc chạy; nút confirm khi chưa gõ đúng env. Fetch/Push không bao giờ disabled trên trang.
- **Phím**: ⌘2 vào màn; ↑/↓/Esc trong menu profile; Esc đóng modal/drawer; Enter trong ô typeToConfirm; Space/Enter giữ để reveal.
- **Nhớ**: `localStorage jigp-sm-prof-<ws.id>`; `jigp-env` (qua Push envTabs); `jigp-last`. Hash chỉ `#secret` (không có `#secret/<tab>`), tab và ô tìm không được nhớ qua reload.

---

## E. Animation

| Class / keyframe | Thời lượng | Khi chạy |
|---|---|---|
| `.tabs .ink` (app) | transition | đổi tab |
| `sm-swap` / `smSwap` (glow → shadow-1) | `--d-3` 320ms | đổi profile |
| `sm-chev` rotate 180° | transition `--d-2` 200ms | mở/đóng menu |
| `sm-menu` / `smMenu` (translateY −6px, scale .98 → 0) | 200ms vào, 150ms ra (reverse) | mở/đóng menu |
| `.sm-opt` `rowIn` | 320ms, trễ `i·30ms` | các option menu |
| `sm-rot` (spin) | .8s linear lặp | nút Recheck, 600ms |
| `.sm-sess` transition border/background | 320ms | đổi trạng thái phiên |
| `sm-sess-done` / `smDone` (nền ok-soft + vòng lan 8px) | 900ms | đăng nhập xong |
| `.sm-gate`, `.sm-signin` `rowIn` | 320ms | hiện thẻ khoá / thẻ đăng nhập |
| `.sm-signin-ring` spin | 1.1s (open), 1.8s (wait) lặp | đang đăng nhập |
| `.sm-code span` `pop` (spring) | 320ms, trễ `i·40ms` | hiện từng ký tự mã |
| `.skel` `shimmer` | 1.3s linear lặp | đang tải |
| `.stagger>*` `rowIn` (translateY 4px) | 320ms, trễ `i·28ms` | hàng bảng, ô đếm, key drawer, hàng ma trận |
| `.sm-busy .sm-prog i` / `smBar` | .9s lặp | hàng đang Fetch |
| `.flash` | 1.2s | hàng vừa fetch, hàng vừa push, panel chi tiết ma trận |
| `.sm-val.on` `fade` | 200ms | value hiện khi giữ (màu đổi transition 200ms) |
| `.sm-hold.on` | tức thời | nút đang giữ (nền warn-soft) |
| `.sm-mx-c:hover` scale 1.06 | transition 120ms | hover ô ma trận |
| `sm-scan` / `smScan` (opacity 1→.25→1) | .7s × 2, trễ `(i % số env)·60ms` | Compare with code |
| `sm-out` (`rowIn` reverse) | 320ms | xoá backup |
| drawer `slideIn` / modal `pop` / backdrop `fade` / toast `toastIn` (app) | 320 / 320 / 200 / 200ms | mở hộp |

`prefers-reduced-motion`: ui.css ép mọi animation/transition còn 1ms.

---

## F. Đối chiếu Jig 1.22.2

Ghi chú nền: Jig 1.22 có **7 mục**: `Overview` (Config matrix) · `Fetch` · `Compare with code` · `Compare environments` · `Fill secrets` · `Push to AWS` · `Secret files` (`J/cau/trang/secret.html:3`). Prototype có 5 tab, đổi tên 2 tab và bỏ 2 tab (xem G).

| Khả năng (D) | Trạng thái |
|---|---|
| Danh sách profile + trạng thái phiên | **CÓ MỘT PHẦN**: `GET /sm/sso` → `sm.sm_sso` (`cau/sm.py:73-82`) gọi `aws_sm.py profiles` rồi `check-auth` từng profile, đệm 30s (`runner.memo("sso",30,…)`), trả `{profile, account, ok}` + danh sách sso_session. Thiếu: role/region (skill có in, `sm_sso` bỏ cột 2 và 4), phân biệt `expired` với `none` (skill chỉ có `SSO_NOT_LOGGED_IN`, `aws_sm.py:133-136`), thời gian còn lại (đọc `expiresAt` của `~/.aws/sso/cache`, hiện chỉ `cai_dat.py:420` đọc để liệt kê account), env của profile, lọc profile theo workspace, nhớ profile theo workspace. |
| Env của profile | **CÓ MỘT PHẦN**: `POST /sm/do` → `sm_measure` (`sm.py:340`) chạy `locate --env` (đếm secret theo tiền tố tên `^<env>[/-]`, `aws_sm.py:282-319`) và ghi `measured[env]`; mỗi lần chỉ một env. Muốn có map profile → env thì phải chạy `locate` cho mọi env hoặc lấy từ cấu hình Workspaces (GOP-Y §7). |
| Recheck | **CÓ**: `GET /sm/sso?moi=1`; trang 1.22 có nút `Recheck` (`secret.js:27-29`). |
| Sign in (device code, chờ, huỷ) | **CÓ MỘT PHẦN**: `POST /cai-dat/aws/dang-nhap` → `cai_dat.aws_login` (`cai_dat.py:324-351`) chạy `aws sso login --sso-session <tên>` trong luồng nền, timeout 300s; `POST /cai-dat/aws/huy` huỷ (`cai_dat.py:354`); trạng thái qua `status()["aws"]` = `{dang, loi}`. Thiếu: chạy từ màn Secrets (1.22 chỉ ở Setup, câu `AWS sign-in has expired. Sign in again in Setup before fetching.`); **mã thiết bị**: output đang bỏ vào DEVNULL có chủ đích ("Output có thể chứa mã thiết bị nên không lưu"), nên phải thêm `--use-device-code` và đường đọc mã mà không ghi log; pha open/wait; đăng nhập theo profile (thực tế là theo sso-session, cùng session là được cả nhóm). |
| Liệt kê SM theo tag project trên cả account | **MỚI**. Hiện có: `match` (`aws_sm.py:478-560`) liệt kê secret theo **tên env** rồi khớp service, khớp tag **`ProvisionedBy`** theo đoạn đường (`tag_project_hit`, `:473`), gắn `tag:OTHER_PROJECT`; chỉ dùng khi lập kế hoạch Fetch (`sm_plan`, `sm.py:350`). Cần mới: list toàn account theo tag, ARN, LastChangedDate, đếm secret của project khác bị ẩn. |
| Số key và tên key trên AWS | **MỚI**, và phải đọc value: field JSON chỉ thấy qua `GetSecretValue`. `match` chỉ biết `has_value` từ `SecretVersionsToStages`. Muốn giữ "value không đi qua trang" thì cầu đọc value, chỉ trả tên field. |
| Badge `fetched <ago>` + "Local file misses N key(s)" | **CÓ MỘT PHẦN**: `GET /sm/tep` → `sm_file` (`sm.py:110`) có lúc ghi tệp, số key, tóm tắt tệp mới nhất; `matrix.state_read()["fetch"]`. Thiếu: lúc fetch theo từng secret, so tên field AWS với tệp (mới). |
| Fetch | **CÓ MỘT PHẦN**: `POST /sm/lap` → `sm_plan` (`sm.py:350`, bảng key Secret/Type/Service/Match/Value, tick chọn) rồi `POST /sm/fetch` → `sm_fetch` (`sm.py:378`): gõ tên env, PROD hỏi mã xác nhận, kế hoạch 10 phút dùng một lần, khoá `sm_lock`, đổi tệp cũ thành `.backup-<time>`, AWS giống tệp thì không xoay, tự chạy Compare with code sau đó. Khác prototype: Fetch theo **env**, bỏ bước xem danh sách key; Fetch **một hàng** là mới. Nếu dùng `drop` hiện có thì tệp mới chỉ còn secret đó và **mất các secret khác**, nên cần chế độ gộp vào tệp. |
| Keys drawer + Hold to reveal | **MỚI** (xem phần dưới). |
| Compare envs | **CÓ**: `POST /sm/so-env` → `sm_compare_env` / `env_count` (`sm.py:257-324`). 1.22 có nhiều hơn: 8 loại kết luận (`only in`, `empty on one side`, `same secret value`, `mentions another environment`, `different kind`, `same value`, `differs as expected`; `secret.js:40-42`), ô tìm, thêm field thiếu (`POST /sm/them-thieu`, `sm.py:583`). Prototype chỉ có 5 kết luận, không có ô tìm, không thêm field. |
| Config matrix | **CÓ**: `GET /sm/ma-tran` → `matrix.matrix` (`cau/matrix.py:52`); chi tiết `GET /sm/vi-tri` (`matrix.py:166`); `POST /sm/bo-qua` Ignore (`matrix.py:222`); chạy so `POST /sm/doi-chieu` → `start_compare` (`sm.py:774`). 1.22 có thêm `◌ set, not checked`, chú giải, phím mũi tên + Enter, Open code, Ask Claude, `Ignore on <ENV> only`. Nút "Compare with code cho mọi env một lượt" là **MỚI**: `compare_lock` chỉ cho một lượt (`sm.py:782`), chạy theo từng env, có chế độ `build` hoặc `main`. |
| Push to AWS | **CÓ**: `POST /sm/day-lap` → `sm_push_plan` (dry-run `upload`, `sm.py:446`), `POST /sm/day` → `sm_push` (`sm.py:477`): gõ env + mã xác nhận, cảnh báo `Will delete on AWS:` / `Will overwrite with empty on AWS:` và **bỏ tick sẵn** những hàng đó; chọn profile do `locate` chứng minh. Prototype tự dry-run khi mở tab, tick sẵn hết, lấy profile đầu tiên. |
| Files on Mac | **CÓ**: `GET /sm/tep` (`sm.py:110`), so 2 tệp `POST /sm/so` (`sm.py:195`), xoá `POST /sm/xoa` (`sm.py:327`, chỉ `.backup-`/`.fetch-`/bản thừa, hỏi mã xác nhận). 1.22 có thêm cột `Mode` (quyền tệp), bản dựng tay `.tay-`, nhãn thừa, sắp theo mtime giảm dần. |
| AWS console | **MỚI** (mở URL console theo account/region). |
| Khoá ghi theo vai | 1.22: `role.refuse_write` (`cau/role.py:104-109`, `chi_doc_secret`); GOP-Y §7 bỏ. Prototype không có khoá theo vai (khớp GOP-Y). |
| Phạm vi Project/workspace | Đường đọc mới (giá trị, danh sách SM) phải vào `PROJECT_GET` (`cau/routes.py:37-40`), đường ghi mới (sign-in ở màn Secrets) vào `PROJECT_POST` hoặc `MAC_POST`, theo `tests/pham_vi.py`. |

**Nguyên tắc "value không đi qua trang", hiện giữ ở:**
- `file_count` (`sm.py:170-192`): "Chỉ trả tên field. Value đọc để so trong tiến trình này, không đi ra ngoài."
- `env_count` (`sm.py:257-312`): chỉ trả tên, loại value, nhận xét, "không value, không băm".
- `sm_add_missing` (`sm.py:583-637`): chép value đọc ngay trong cầu, field bí mật không chép giữa env.
- `sm_paste_log` (`sm.py:640`), `sm_push_plan` (chỉ tên field qua `parse_diff`), matrix.
- PRD: FR-18 (`docs/prds/prd-cfm-devops-console-2026-11-06/prd.md:241-242`): "Giá trị secret không hiện trên giao diện ngoài luồng đã có." · C6 (`prd-jig-de-xuat-2026-11-20/prd.md:93`) · FR-103 "Không gửi value ra trang" (`:170`).
- **Ngoại lệ đã có**: `GET /sm/truong` → `sm_fields` (`sm.py:515-559`) trả **value thật** (`gt`) của tệp hiện tại cho Fill secrets ("chỉ cầu nối 127.0.0.1 phục vụ, trang che field secret, không ghi nhật ký"); trang che bằng `-webkit-text-security` (`.an`) + nút Show/Hide (`secret.js:147-148`).

**Hold to reveal cần đổi những gì:**
1. GOP-Y viết "không vi phạm nguyên tắc", nhưng thực tế value vẫn đi từ cầu vào WebView. Phải sửa FR-18 để ghi rõ đây là ngoại lệ thứ hai, cạnh Fill secrets.
2. Endpoint mới `GET` (ví dụ `/sm/gia-tri?env=&secret=&field=`), thuộc `PROJECT_GET`. Chỉ đọc `env_new_file(env)`, không gọi AWS, trả **một** field. Không ghi value vào nhật ký (có thể ghi tên field). `Cache-Control: no-store`.
3. Trang: chỉ gọi khi `pointerdown`/`keydown`, không gọi sẵn, không đệm. Khi thả thì xoá value khỏi DOM và biến. Value về sau khi đã thả thì bỏ đi. Prototype hiện value ngay tức thì nên cần quyết thêm trạng thái chờ.
4. Phải chốt: có hỏi mã xác nhận hoặc PROD có luật riêng không (Fill secrets hiện không hỏi). Có cần trần thời gian tự che không: prototype **không có**.
5. Muốn có "not in local file" thì cầu phải biết tên field trên AWS (GetSecretValue phía cầu, chỉ trả tên) hoặc dùng kết quả của lần lập kế hoạch Fetch gần nhất.

---

## G. Chỉ là mô phỏng / vênh / tự mâu thuẫn

**Mô phỏng, Jig thật không làm:**
- Mọi `JIG.sleep` (thời lượng ở C). Jig thật chờ theo kết quả thật.
- `PROFILES`, `CFM_SVC`, `KEYS`, `hash()`, `mk()`, `secretsIn()`; tag `lms`; ARN dựng từ `acct`; trạng thái "đã fetch sẵn" theo hash; value giả `fake()` (`sj:243`) sinh ngay tại trang.
- Mã thiết bị lấy từ danh sách 3 mã; phiên 8h đặt cứng; thời gian còn lại đứng yên.
- Kết luận Compare, ô ma trận, `src/config.ts:<n>`, thay đổi Push, danh sách tệp và Differences: đều sinh từ hash.
- Toast "Would open…" (AWS console, Fill in Secrets, Ignore with a reason).
- `STATE` chỉ sống trong bộ nhớ trang: reload là mất tệp đã fetch, mất đăng nhập.
- Đường tệp `~/devops-tool/resources/<ws.project>/<env>/…`. Jig thật dùng `config.ROOT/resources/<du_an.tag()>/<env>/` (`sm.py:88`), tên env viết thường.

**Vênh với GOP-Y-JIG.md:**
1. §5 "chỉ hiển thị tên profile": picker đúng như vậy, nhưng meta vẫn hiện `Role · Region`. Chấp nhận được, nhưng PRD phải ghi rõ.
2. §5 "Giữ các tab 1.22: Compare envs, Config matrix, Push to AWS, Files on Mac": danh sách của chính GOP-Y đã thiếu `Fetch`, `Compare with code`, `Fill secrets` của 1.22. Prototype gộp Fetch vào tab Secrets, biến Compare with code thành một nút ở Matrix và **bỏ Fill secrets**, trong khi nút `Fill in Secrets` ở Matrix vẫn trỏ tới Fill secrets ("Would open Fill secrets…"). Cần chốt: bỏ hẳn hay giữ Fill secrets, Compare with code (2 chế độ build/main), Add missing fields, Paste JSON, Generate.
3. §0.4 "mọi thao tác ghi có popup; nguy hiểm thì gõ tên env": prototype bắt gõ env khi Fetch ở **mọi** env (chặt hơn), còn Delete backup không gõ (khớp). **Mã xác nhận** (Setup › Security vẫn giữ theo §7) không xuất hiện ở đâu trong prototype, trong khi 1.22 hỏi mã khi Push, Delete, Fetch PROD và Save. Cần chốt.
4. §5 "lọc theo tag project": prototype ghi `project=<smTag>`, còn skill thật khớp tag `ProvisionedBy` theo đoạn đường và đặt tên secret theo `<env>/…`, không theo `<tag>/<env>/<svc>`. Cần chốt key tag và khuôn tên.
5. §5 / §7 "profile AWS cho từng env" nằm ở Setup › Workspaces, nhưng Secrets lại lấy env từ chính profile (mock) và Push lấy "profile đầu tiên có env". Cần một nguồn duy nhất.

**Tự mâu thuẫn trong prototype:**
6. Thẻ khoá nói `It reads names only, never values`, trong khi cột Keys và "N keys on AWS" buộc phải đọc value (GetSecretValue), còn Hold to reveal thì hiện value.
7. Comment `sj:135` nói các profile cùng phiên SSO cũng được đăng nhập, nhưng code chỉ đặt profile đang chọn. Dòng phụ ghi `aws sso login --profile`, còn Jig thật dùng `--sso-session`.
8. Fetch một hàng ghi "writes the values to `aws_secrets_<env>.json`" mà không nói secret khác trong tệp có còn không. Toast cũng chỉ ghi tên tệp env.
9. Files: câu "newest first" trong khi thứ tự là theo env, mỗi env current rồi backup. Mỗi env 1 backup, nhưng Jig thật còn `.fetch-`, `.tay-`, bản thừa.
10. Push: câu "Never creates or deletes one" đúng ở mức secret, nhưng badge `−N removed` (xoá field) vẫn được tick sẵn, không cảnh báo; 1.22 cảnh báo và bỏ tick những hàng này.
11. Push dùng `JIG.envTabs` nên đổi `JIG.env` của **cả app** (bật viền đỏ PROD) ngay trong một tab con; các tab khác của Secrets không theo env toàn app.
12. Ma trận: một nút so **mọi env cùng lúc**, trong khi 1.22 chỉ chạy một lượt, theo một env, có chọn chế độ. Ô `missing` và `breaks a rule` dùng chung một câu chi tiết.
13. `Compare selected`: sau lần tick đầu `data-tip` có thể thành `''`, nên hover hiện một bong bóng tooltip rỗng (ui.css `[data-tip]:hover::after`).
14. Tìm key trong drawer đổi chuỗi tìm thành chữ hoa trước khi so, còn tìm ở danh sách thì đổi thành chữ thường. Cả hai đều dùng được, chỉ là không đồng nhất.
15. typeToConfirm dùng tên env viết hoa (`SIT`), còn cầu 1.22 so với tên viết thường (`confirm != env`, `sm.py:391`). PRD cần chốt chữ hoa hay thường khi gõ.
