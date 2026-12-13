# Kiểm kê màn Setup — prototype ↔ Jig 1.22.2

Nguồn: `archive1/prototype/screens/setup.{js,css}` (đọc đủ 478 + 299 dòng), `app.js`, `data.js`, `CONTRACT.md`, `GOP-Y-JIG.md` §0.3–0.4, §7.
Ký hiệu dòng: `S:n` = setup.js, `C:n` = setup.css, `A:n` = app.js. Mã Jig ghi đường tương đối từ `cfm-devops-console/`.

---

## A. Bố cục

**Khung chung (A:159-162, S:86-89)**
- Đầu trang `pageHead`: icon `gear`, tiêu đề **Setup**, phụ đề. Bên phải: chỉ báo `x/y ready` (vòng conic `.st-ring` 22px + chữ) và nút **Check everything** (icon refresh).
- Dưới đầu trang là lưới `.st-wrap`: cột trái là nav dọc `.st-nav` (228px, sticky top 0, thẻ bo góc), cột phải là `.st-body` (minmax(0,1fr)), gap `--s-8` (C:21-22).
- Nav: mỗi tab là một nút có ô icon 30×30, tên (b), mô tả nhỏ (small, cắt …) và huy hiệu `.st-nav-badge`. Thanh ink trượt nền `surface-3` cùng vạch accent 3px bên trái (C:23-24). `role=tablist`, `aria-orientation=vertical`.
- Breadcrumb của app: `<ws> / <project> / Setup` (A:183). Phím tắt ⌘, (A:209), tooltip ở rail `Setup ⌘,` (A:169).
- Thanh lưu `.st-savebar` nằm cuối pane, sticky bottom 0, nền kính mờ, viền vàng; chỉ hiện khi tab đang mở có thay đổi chưa lưu (S:122, S:141-142).

**Thứ tự tab, id, hash (S:49-57)**

| # | id | Nhãn | Mô tả (small) | Icon | Hash |
|---|---|---|---|---|---|
| 1 | general | General | Profile and organization | user | `#setup/general` |
| 2 | workspaces | Workspaces | Projects and AWS envs | folder | `#setup/workspaces` |
| 3 | connections | Connections | GitLab, Jenkins, Argo, AWS | link | `#setup/connections` |
| 4 | security | Security | Code and production | lock | `#setup/security` |
| 5 | appearance | Appearance | Theme, size, layout | palette | `#setup/appearance` |
| 6 | tools | Tools | Programs on this Mac | tool | `#setup/tools` |
| 7 | sharing | Sharing | DevOps page | share | `#setup/sharing` |

Tab lúc mở = đoạn sau `/` của hash nếu hợp lệ, không thì tab nhớ `jigp-setup-tab`, mặc định `general` (S:85). Đổi tab dùng `history.replaceState` (không tạo mục lịch sử) và ghi store (S:100-106). Mở `#setup` trần với tab nhớ thì hash **không** được ghi lại thành `#setup/<tab>`.

**Các khối theo tab**
- **General** (S:215-219): thẻ *You* (lưới 2 cột: ô Display name; GitLab handle chỉ đọc kèm badge). Thẻ *Organization* (nút Import ở đầu thẻ; ô Organization name; lưới 2 cột GitLab address | AWS SSO start URL; ngăn bằng gạch đứt; bảng endpoint `.st-ep`).
  - Bảng endpoint (S:201-212, C:228-263): một dòng tiêu đề (logo Jenkins và Argo, chữ đậm, ghi chú nhỏ). Lưới `role=table`: hàng đầu là header (ô trống | NON-PROD | PROD), rồi 2 hàng Jenkins, Argo CD. Cột 1 (120px) là logo 20px cùng tên. Mỗi ô có input mono cao 30px; dòng hành động (trạng thái `aria-live`, nút **Test**, nút icon mở link); dòng lỗi `role=alert`. Ô PROD tô gradient đỏ nhạt, chữ header PROD màu `--env-prod`.
  - Dưới bảng là `.st-ep-note`: hai dòng chip env (NON-PROD / PROD address is used by …). Bên phải là select *PREPROD uses* (chỉ khi workspace có PREPROD).
- **Workspaces** (S:222-229): thẻ *Workspaces* (danh sách hàng workspace; nút New workspace ở đầu thẻ). Thẻ *Projects in <ws>* (hàng project; ô thêm từ link GitLab cùng nút Find; vùng kết quả). Thẻ *AWS environment per env* (lưới 2 cột; mỗi hàng: chip env | select profile | badge).
- **Connections** (S:231, S:275-302): lưới thẻ `auto-fill minmax(380px,1fr)` theo thứ tự GitLab, Jenkins, Argo CD, AWS (S:36-46). GitLab và AWS là thẻ đơn. Jenkins và Argo CD là thẻ tách (`.st-split`) có hai section NON-PROD và PROD.
- **Security** (S:233-239): thẻ *Confirmation code* (hàng trạng thái mã cùng 2 nút; dòng chọn *Remember the code for*). Thẻ *Production* (logo AWS ở tiêu đề; hàng trạng thái PROD cùng nút đỏ; toggle idle; dòng chọn Idle time).
- **Appearance** (S:241-257): 4 thẻ là *Theme* (3 thẻ theme có ảnh xem trước dựng bằng token), *Text and motion* (2 hàng seg cùng ô preview), *Layout* (3 hàng seg), *Terminal* (lưới 2 cột Font | Size, khối `<pre>` preview, nút Reset ở đầu thẻ).
- **Tools** (S:259-263): thẻ *Tools on this Mac* (bảng 5 cột gồm icon, Program, Path, Used for, hành động; nút Scan again ở đầu thẻ). Thẻ *Tools on the rail* (lưới ô `minmax(150px,1fr)`, mỗi ô có icon, tên và switch).
- **Sharing** (S:265-269): một thẻ gồm callout cảnh báo, toggle, danh sách project (tick), dòng Last written.

**Co giãn** (C:291-299; không có breakpoint nào khác)
- 1440×900 (> 1280px): nav rộng 228px, có mô tả nhỏ. Bảng endpoint có cột tên 120px. Thẻ Connections tối thiểu 380px (vùng nội dung ≈1000px nên được 2 cột). Bảng công cụ `34px 150px 1.2fr 1fr 240px`. Map env theo AWS hiển thị 2 cột.
- 1180×760 (≤ 1280px): nav còn 200px, gap `--s-6`, **ẩn mô tả nhỏ** của tab. Map env AWS về 1 cột. Bảng công cụ `30px 120px 1fr 1fr 220px`. Cột tên của bảng endpoint còn 96px, logo đặt trên tên (xếp dọc). Thẻ Connections tối thiểu 340px.
- Lưới 2 cột (`.st-grid2`) và 3 thẻ theme không đổi ở cả hai cỡ. Không cuộn ngang: ô text đều có `min-width:0` và ellipsis.

---

## B. Nhãn nguyên văn

### B0. Khung, đầu trang, thanh lưu, huy hiệu

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Tiêu đề / phụ đề | `Setup` / `Everything Jig needs on this Mac. Tokens stay in the macOS Keychain.` | luôn |
| Chỉ báo | `<b>{ready}</b>/{total} ready` | luôn |
| Nút | `Check everything` → `Checking…` (spin, disabled) | bấm, 1100 ms |
| Toast | `{n} item(s) need attention` (warn) / `Everything is ready` (ok) | sau Check everything |
| Nav aria | `Setup sections` | — |
| Huy hiệu tab | chấm vàng nhấp nháy, title `Unsaved changes` | tab có thay đổi chưa lưu |
| Huy hiệu tab | số, title `{n} need attention` | Connections, Tools có lỗi và không dirty |
| Thanh lưu | `Unsaved changes` → `1 unsaved change` / `{n} unsaved changes`; `Revert`; `Save changes` → `Saving…` | dirty |
| Toast | `Changes reverted` (info); `Saved {n} change(s)`; `Fix the address marked in red first.` (err) | Revert / Save / Save bị chặn |
| Nhãn ô dirty | `EDITED` (`::after` của label); toggle: ` ·  edited` | ô đã sửa |
| Bảng lệnh ⌘⇧P | `Open Setup`, `Setup → Appearance`, `Setup → Tools` | A:193 |

### B1. General

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ You | `You` · `Shown in activity logs and on merge requests you approve.` | — |
| Ô | `Display name` (input); `GitLab handle` → `@{handle}` + badge `from GitLab` | — |
| Thẻ Organization | `Organization` · `Addresses every project of the organization uses. Workspaces may override them.` | — |
| Nút đầu thẻ | `Import from file…` | — |
| Ô | `Organization name`; `GitLab address` (logo GitLab); `AWS SSO start URL` (logo AWS) | — |
| Bảng | `Jenkins & Argo CD endpoints` · `One address for NON-PROD envs, one for PROD.` | — |
| Header cột | `NON-PROD` + small `SIT, PT, UAT…`; `PROD` + small `No PROD env in this workspace` | small của PROD chỉ hiện khi ws không có PROD |
| Hàng | `Jenkins`, `Argo CD` | — |
| Placeholder | `https://jenkins.nonprod.example.com`, `https://jenkins.prod.example.com`, `https://argocd.nonprod.example.com`, `https://argocd.prod.example.com` | ô rỗng |
| aria | `{Jenkins/Argo CD} {NON-PROD/PROD} address`; nút mở `Open {n} {PART}`; tip `Open in browser` | — |
| Trạng thái ô | `Not set` (faint) | ô rỗng, chưa Test |
| | `Testing…` (spin) | đang Test |
| | `✓ Reachable · {ms} ms` | Test ok |
| | `✗ Could not reach the host (DNS lookup failed).` | Test lỗi (mock) |
| Lỗi kiểm dạng | `No spaces in an address.` / `Use https:// at the start.` / `Add a host name, like https://jenkins.example.com` | khi gõ (S:167) |
| Nút | `Test` | disabled khi rỗng hoặc lỗi; nút mở cũng vậy |
| Toast mở | `Opens {url} in your browser` (info) | bấm mở |
| Chip env | `NON-PROD address is used by` + chip; rỗng thì `no env` | — |
| | `PROD address is used by` + chip; không có thì `No PROD env in {ws}. You can still fill it in for other workspaces.` | — |
| Select | `PREPROD uses` · `NON-PROD` / `PROD` | ws có PREPROD |
| Modal Import | tiêu đề `Import organization addresses`; `Pick a jig-org.json your DevOps team shared. Jig shows the changes before saving.`; vùng thả `Drop jig-org.json here` / `or click to choose`; nút `Cancel`, `Use sample file` | bấm Import |
| Toast | `2 addresses changed. Review, then Save.` (info) | sau Use sample file |

### B2. Workspaces

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ | `Workspaces` · `A workspace groups projects that share tools and secrets. Switch from the rail.` | — |
| Hàng | avatar chữ đầu; `{name}`; badge `Current`; dòng mono `{gitlabGroup}`; chip env; nút `Edit` | Current chỉ hàng đang dùng |
| Nút đầu thẻ | `New workspace` | — |
| Modal | `New workspace`; label `Name`, placeholder `e.g. Payments`; `You can add projects to it afterwards.`; `Cancel` / `Create` | — |
| Toast | `Workspace created (prototype: not kept)`; `Edit workspace opens here` | mock |
| Thẻ | `Projects in {ws}` · `Each project is a GitLab group. Jig reads its repos, Jenkins jobs and Argo apps.` | — |
| Hàng project | `{project}`; `{gitlabGroup} · {n} repos · AWS tag {smTag}`; nút `Rescan` → `Rescanning…`; nút xoá tip `Remove from workspace` | — |
| Toast | `No new repos since yesterday` | sau Rescan |
| Confirm xoá | `Remove {project}?`; `Jig forgets this project in {ws}. Nothing changes in GitLab.`; nút `Remove` (danger); gõ `Type {project} to confirm` | — |
| Toast | `Removed (prototype: restored on reload)` (info) | — |
| Ô thêm | `Add a project from a GitLab link`; placeholder `https://gitlab.corp.example/group/project`; nút `Find` (Enter cũng chạy) | — |
| Lỗi | `Paste a GitLab group or project link, like https://gitlab.corp.example/group/project` | link sai |
| Kết quả | skeleton 2 vạch → `{name}` + badge `Found` + `6 repos · 4 Jenkins jobs · 3 Argo apps`; nút `Add to {ws}` | sau 800 ms |
| Toast | `{name} added to {ws}` | — |
| Thẻ | `AWS environment per env` · `Which AWS profile Jig uses to read secrets of {ws}.` | — |
| Hàng | chip env; select profile (mọi `{smTag}-{env}` của mọi ws); badge `Signed in` / `Separate sign-in` (PROD) | — |

### B3. Connections

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ GitLab | `GitLab`; link `gitlab.corp.example ↗`; badge trạng thái; `Signed in as @{handle}`, `Scopes api, read_repository`, `Expires 2027-02-14`; `Personal access token` + ô chỉ đọc đã che; `Replace` / `Add token` | — |
| Thẻ AWS | `AWS`; link portal; `Signed in as SSO · AdministratorAccess`; `Session Session ends 18:40`; `Profiles 4 env profiles`; nút `Sign in with SSO` → `Waiting for browser…`, `Test connection`, `Profiles…` | không có ô token |
| Toast AWS | `AWS SSO: signed in`; mốc `Signed in just now`, `Session ends HH:MM` (+8 h) | — |
| Modal Profiles | `AWS profiles`; mỗi hàng: chip env, `{smTag}-{env}`, badge `Ready` / `Separate sign-in` (PROD) | — |
| Thẻ tách | `Jenkins` / `Argo CD`; link `Edit endpoints in General` | — |
| Section | tag `NON-PROD` / `PROD`; chip env dùng section đó; PROD mà ws không có PROD: `Not used in {ws}` (mờ .6) | — |
| Badge trạng thái | `Testing…` / `Not set` / `Connected` / `Not set up` / `Needs attention` | xem D |
| Rỗng (chưa có URL) | `No {PART} address for {name} yet.` + nút `Set in General →` | URL đã lưu rỗng |
| URL | `{host} ↗` (mono, title = URL đầy đủ) | có URL |
| Lỗi | callout đỏ `{err}`; mock Argo NON-PROD: `Token expired 2 h ago. Sign in again.` | ok=false |
| Meta | `Signed in as` / `Expires` | có who/exp |
| Token | `API token` (Jenkins) / `argocd.token` (Argo), PROD thêm ` (PROD, kept apart)`; placeholder `Not set`; `Replace` / `Add token` | — |
| Chân | `Test connection` (primary khi ok=false; disabled khi chưa có token); `Forget` (chỉ khi có token); `Checked 4 min ago` / `Checked just now` | — |
| Modal token | `{logo} Replace|Add {name} token`; PROD: callout `This token is for PROD ({url}). Jig keeps it apart from NON-PROD tokens.`; Jenkins: `User ID`; ô `{tokenLabel}` placeholder `Paste token` cùng nút mắt `Show token`; gợi ý GitLab `Needs api scope. Create one in GitLab → Preferences → Access tokens.`, còn lại `Saved to the macOS Keychain. Never written to disk.`; lỗi `This does not look like a token. Check for missing characters.`; nút `Cancel` / `Save and test` (danger khi PROD) | — |
| Confirm Forget | `Forget {name} token?`; `Jig removes it from the Keychain. Screens that need {name} stop working until you add a new one.`; `Forget token` (danger) | — |
| Toast | `{name}: connected` / `{name}: {err}` / `{name} token removed` | — |

### B4. Security

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ | `Confirmation code` · `You type this code to trigger, approve or reject builds, merge, tag, push, edit secrets and send write requests to production. Jig stores only a hash.` | — |
| Hàng | `Code is set`; `Last changed 12 d ago · remembered for {n} min after you type it`; `Change code`; `Forgot code` | — |
| Select | `Remember the code for` · `Ask every time` / `5 min` / `15 min` / `1 hour` | — |
| Modal đổi | `Change confirmation code`; `Current code`; `New code, 10 or more characters` + thước mạnh; `Repeat`; `Codes do not match.` / `{k} more characters.`; `Cancel` / `Save code` | Jig từ AC-463 lệch có chủ ý: nhãn `New code`, không thước, không `{k} more characters.`; >200 ký tự báo `Use 1 to 200 characters.` (xem G) |
| Confirm quên | `Reset the confirmation code?`; `Jig opens a window outside this page to set a new code. Builds and merges ask for the new code afterwards.`; `Reset code` | — |
| Modal đặt lại | `Set a new confirmation code` (không có Current code) | — |
| Toast | `Confirmation code saved` | — |
| Thẻ Production | `{logo AWS} Production`; có PROD: `Production uses a separate sign-in: the AWS SSO role for prod, Jenkins PROD and Argo PROD. Jig never reuses nonprod tokens for PROD.`; không có: `{ws} has no PROD environment. These settings apply to workspaces that do.` | — |
| Hàng PROD | `Not signed in to PROD` · `Reads still work. Writes ask for a PROD sign-in.` · `Sign in to PROD…` (danger) | disabled khi ws không có PROD; hàng mờ .55 |
| Confirm | `Sign in to PROD`; `Opens the AWS SSO prod role, Jenkins PROD and Argo PROD sign-in. Every write still asks for your code.`; gõ `PROD`; nút `Sign in to PROD` | — |
| Đang | `Signing in…` (1200 ms) | — |
| Đã vào | `Signed in to PROD until HH:MM` (+1 h) · `Writes to production are on for this Mac.` · nút `Sign out of PROD`; toast `Signed in to PROD` (warn) | — |
| Ra | toast `Signed out of PROD` (info) | — |
| Toggle | `Return to the lowest env when idle on PROD` · `Leaves PROD and signs out after the time below without activity.` | — |
| Select | `Idle time` · `5 min` / `15 min` / `30 min` | — |

### B5. Appearance

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ | `Theme` · `Every color comes from one theme file. New themes drop in without touching any screen.` | — |
| Thẻ theme | `Midnight` · `Deep navy, indigo glow` + badge `In use`; `Daylight` · `Light, high contrast` + `Coming soon`; `Phosphor` · `Green-on-black, mono first` + `Coming soon` | — |
| Toast | `Theme applied`; theme chưa có: `{Name} is on the way. Themes are a single CSS file.` (info) | — |
| Thẻ | `Text and motion` · `Applies at once to the whole app.` | — |
| Hàng | `Text size` · `Scales every label and table.` · `Small` / `Default` / `Large` | — |
| Hàng | `Motion` · `Calm keeps state changes, drops decorative movement.` · `Full` / `Calm` | — |
| Preview | badge `Running`; tag `v1.9.2-a0daa5e`; `The quick brown fox approves build #412.` | — |
| Thẻ | `Layout` · `Where the tool rail and side panels sit.` | — |
| Hàng | `Rail labels` · `Icon-only gives the screen more room.` · `Icon and label` / `Icon only` | — |
| Hàng | `Rail side` · `Left` / `Right` | — |
| Hàng | `Side panels` · `Lists in SSH and API.` · `Left` / `Right` | — |
| Thẻ | `{icon terminal} Terminal` · `Used by SSH terminals.`; nút `Reset to default` | — |
| Ô | `Font` · `JetBrains Mono` / `SF Mono` / `Menlo` / `Fira Code`; `Size` · `11 px` / `12 px` / `13 px` / `14 px` / `16 px` | — |
| Preview | `khoalv@sit-app-01:~/eduai$ tail -f logs/bff-workshop.log` / `10:42:07 INFO  GET /health 200 3ms` + con trỏ nhấp nháy | — |
| Toast | `Text size changed`; `Motion: full|calm`; `Rail: icon only` / `Rail: icon and label`; `Rail moved left|right`; `Side panels: left|right`; `Appearance reset` | — |

### B6. Tools

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ | `Tools on this Mac` · `Jig looks for these programs on start. Missing ones only turn off the feature that needs them.`; nút `Scan again` → `Scanning…` | — |
| Header bảng | `Program` · `Path` · `Used for` | — |
| Hàng | tên mono; dòng phiên bản hoặc `—`; đường dẫn hoặc `not found on PATH`; Used for | — |
| Trạng thái | `Found` (ok) / `Missing` (warn, hàng nền vàng) / `Not needed` (ttyd) / spin | — |
| Nút | Found: icon thư mục, tip `Use another path`; Missing: `Install`, `Set path…` | — |
| Modal Install | `Install {n}`; `Run this in Terminal, then press Scan again.`; khối lệnh; `Close` / `Copy command` | — |
| Toast | `Command copied: {cmd}` | — |
| Modal path | `Path to {n}`; `Full path` (mặc định path hiện tại hoặc `/usr/local/bin/{n}`); `Jig runs {n} --version to check it.`; `Cancel` / `Check and use` | — |
| Toast | `{n} found at {path}`; sau quét `{k} tool(s) still missing` (warn) / `All tools found` | — |
| Thẻ | `Tools on the rail` · `Choose which tools show on the rail. Setup is always there.` | — |
| Ô | `Waiting`, `Jenkins`, `GitLab`, `Argo CD`, `Secrets`, `SSH`, `API` + switch; aria `Show {n} on the rail` | ô tắt mờ .7 |

### B7. Sharing

| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| Thẻ | `Share with the DevOps page` · `This Mac has the factory-agent DevOps page. When sharing is on, Jig writes secret names, field names and counts of the ticked projects after each Fetch or Save.` | — |
| Callout | `That page has no sign-in: anyone on the network can read these names. Secret values are never shared.` | — |
| Toggle | `Share secret names with the DevOps page` · `Writes to ~/factory-agent/devops/jig.json` | — |
| Danh sách | `PROJECTS TO SHARE`; mỗi hàng: tick, chấm màu, `{project}`, `{ws}` | mờ .4, không bấm được khi toggle tắt |
| Dòng | `Last written: never` | tĩnh |

---

## C. Tập giá trị và hằng số

- **Kiểm URL endpoint** (S:167): rỗng là hợp lệ (Not set). Có khoảng trắng → lỗi. Không bắt đầu bằng `https://` → lỗi. Không khớp `^https://[^/\s]+\.[^/\s]+` (tên máy phải có dấu chấm) → lỗi. Path, query, cổng **không** bị kiểm. Kiểm khi gõ (trim). Save chặn nếu ô `general.ep.*` dirty còn lỗi. Ô GitLab address, AWS SSO URL, Organization name **không** kiểm.
- **Test endpoint (mock)**: mất 600–1100 ms. Lỗi khi URL chứa `example.com|invalid|localhost`. Ok thì ms ngẫu nhiên trong 80–200. Gõ lại trong lúc đang Test thì kết quả bị bỏ.
- **Mặc định đã lưu** (S:60-69): `general.name=Khoa Le Van`, `general.org=AEH TechX`, `general.gitlab=https://gitlab.corp.example`, `general.sso=https://aeh.awsapps.com/start`; `ep.jenkins.np=https://jenkins.corp.example`, `ep.jenkins.prod=https://jenkins-prod.corp.example`, `ep.argo.np=https://argocd.corp.example`, `ep.argo.prod=''`, `ep.preprod='np'`; `workspaces.<ws>.<ENV>=<smTag>-<env>`; `tools.rail.{cho,jenkins,git,argo,secret,ssh,api}=true`; `security.idle=true`, `security.idleMin='15'`, `security.remember='15'`; `sharing.on=false`, `sharing.p.eduai-workshop-adlc=true`, `sharing.p.classforme=false`.
- **Appearance mặc định** (S:6-8): `theme=midnight, size=md, railIcon=false, railSide=left, sideSide=left, motion=full, termFont='JetBrains Mono', termSize=13`. Hệ số cỡ chữ: sm .92, md 1, lg 1.1, áp lên `--fs-xs..2xl` (gốc 11.5/12.5/13.5/15/18/22 px).
- **Map env → cụm**: env ≠ PROD dùng NON-PROD; PROD dùng PROD; PREPROD đi theo select `PREPROD uses` (mặc định NON-PROD). Env theo workspace: EduAI `SIT, PT, UAT, PREPROD` (không có PROD), CFM `SIT, UAT, PREPROD, PROD`.
- **Đơn vị kết nối** (S:164): GitLab, AWS mỗi thứ 1. Jenkins và Argo mỗi thứ 2 (np, prod). Phần prod chỉ được **tính** khi ws có PROD. URL của đơn vị lấy từ **bản đã lưu** (không lấy nháp). Một đơn vị ready = `ok===true && url` có.
- **Danh sách công cụ** (S:23-34): `python3` (Starting Jig, `brew install python`), `git` (Tags, push, merge requests, `xcode-select --install`), `ssh` (SSH, `Comes with macOS.`), `tmux` (SSH terminals that survive restarts, `brew install tmux`), `aws` (Fetch Secrets, AWS SSO, `brew install awscli`; mock thiếu), `kubectl` (Pod logs from Argo CD, `brew install kubectl`), `node` (Argo sign-in window, `brew install node`), `brew` (Installing the tools above, `Get it from brew.sh`), `claude` (Ask Claude on a host (SSH), `npm install -g @anthropic-ai/claude-code`; mock thiếu, tới lần **Scan again thứ hai** mới thấy), `ttyd` (Only with CAU_TERM=ttyd, optional).
- **x/y ready** (S:181-183): total = số đơn vị được tính + số công cụ không optional (9). ready = số đơn vị ready + số công cụ có path. Mock EduAI: **10/13** (Argo NON-PROD lỗi; thiếu aws, claude). Mock CFM: **10/15** (thêm Jenkins PROD chưa test, Argo PROD chưa có URL). Vòng tròn = round(ready/total·100)%.
- **Huy hiệu tab**: connections = số đơn vị được tính mà chưa ready (EduAI 1, CFM 3). tools = số công cụ thiếu (2). Dirty đè lên số.
- **Mã xác nhận**: ít nhất 10 ký tự. Thước: rộng `len·8%`, đỏ < 10, vàng 10–13, xanh ≥ 14. Lưu được khi `len ≥ 10`, hai ô khớp, và (lúc đổi) ô Current không rỗng. *Jig từ AC-463: 1..200 ký tự, bỏ thước; hai luật sau giữ nguyên (xem G).*
- **Token**: mở nút lưu khi trim ≥ 12 ký tự. Token mới hiển thị che `••••` (GitLab có tiền tố `glpat-`).
- **Thời lượng mock**: Save 650 ms, Check everything 1100, Test 900–1400, SSO 1400, Sign in PROD 1200, Rescan 900, Find 800, Scan 1000, Set path 700 ms.

---

## D. Luồng và trạng thái

1. **Dirty → Save/Revert** (S:75-76, 125-159): mọi ô mang `data-k="<tab>.<khoá>"`, input đẩy giá trị vào `S.draft`. Tab dirty khi có khoá của tab mà draft ≠ saved. Khi dirty: viền vàng cùng nhãn EDITED trên ô, chấm vàng trên tab, thanh lưu hiện kèm số thay đổi. **Revert** chỉ bỏ nháp của tab đang mở. **Save** chỉ lưu khoá của tab đang mở: kiểm endpoint, khoá nút 650 ms, ghi vào `jigp-setup` (chỉ khoá khác mặc định), áp rail, vẽ lại, flash các thẻ, toast.
2. **Rời tab khi chưa lưu**: **không hỏi**. Nháp còn trong bộ nhớ (cả khi rời Setup sang màn khác rồi quay lại) và chấm vàng vẫn trên tab cũ. Tải lại trang thì mất nháp.
3. **Appearance không qua Save**: áp và lưu `jigp-look` ngay khi đổi (S:417). Đổi theme, Font hay Size thì vẽ lại tab. Reset (đặt ở thẻ Terminal) xoá **toàn bộ** look.
4. **Test endpoint ở General**: các trạng thái idle (rỗng thì `Not set`), busy, ok, lỗi. Ô đổi thì kết quả Test bị xoá. Ok: hiệu ứng pulse xanh. Lỗi: rung. Kết quả nằm trong `EPT` (bộ nhớ). Test dùng giá trị đang gõ, chưa cần Save.
5. **Test connection ở Connections**: busy (badge spin, vẽ lại cả lưới). Kết quả ok: badge `Connected`, đổi `last`, có who/exp. Mock Argo NON-PROD: lần đầu luôn lỗi, sau khi Replace token thì ok. Toast theo kết quả. Badge (`stOf`): busy → Testing…; URL rỗng → Not set; ok → Connected; ok null → Not set up; còn lại → Needs attention. Viền trên của thẻ tách: đỏ nếu có phần lỗi (có URL), xanh nếu cả hai phần ok, còn lại xám.
6. **"Not set" dẫn về General**: `Set in General →` chuyển tab General, cuộn tới đúng ô `general.ep.<id>.<k>`, focus ô và pulse. `Edit endpoints in General` cuộn tới bảng.
7. **Token**: Add/Replace mở modal (PROD: viền đỏ, nút danger). Lưu xong: che token, ok=null rồi **tự Test**. Forget: hỏi confirm, xoá token, trạng thái về Not set up. Test bị khoá khi chưa có token.
8. **AWS**: Sign in with SSO (chờ trình duyệt rồi ok, cập nhật hạn phiên). Profiles… chỉ để xem.
9. **Sign in PROD** (S:406-414): nút bị khoá khi ws không có PROD (lý do chỉ có ở phụ đề thẻ). Bấm thì confirm gõ `PROD`, Signing in…, rồi trạng thái live (hàng viền đỏ phát sáng, chấm đỏ, tới HH:MM). Bấm lần nữa để Sign out (không hỏi). Trạng thái này nằm ở DOM, **không lưu**: rời tab là mất.
10. **Mã xác nhận**: Change cần mã cũ. Forgot thì confirm, rồi modal không có ô mã cũ. Remember, Idle, Idle time đi qua Save của tab.
11. **Workspaces**: New, Edit, Remove, Add project đều là mock (toast, không lưu). Select profile AWS đi qua Save.
12. **Tools**: Scan again (mọi hàng spin, 1000 ms). Install mở modal có lệnh để Copy. Set path: Check and use, spin 700 ms, rồi Found. Toggle rail đi qua Save; Save xong mới ẩn/hiện mục trên rail (class `st-hide-<id>` trên body). Setup và Find luôn hiện.
13. **Sharing**: toggle tắt thì danh sách tick bị khoá ngay (theo nháp, chưa cần Save). Lưu qua Save.
14. **Check everything**: không đổi trạng thái thật nào, chỉ đếm lỗi rồi toast. Có đơn vị kết nối lỗi mà đang ở tab khác thì nhảy sang Connections.
15. **Rỗng / lỗi / disabled kèm lý do**: Endpoint rỗng: `Not set`. Section PROD khi ws không có PROD: `Not used in {ws}`. Test, mở link khoá khi rỗng hoặc sai dạng (không có title lý do). Sign in PROD khoá kèm lý do ở phụ đề thẻ. Theme Coming soon: `aria-disabled`, bấm thì rung và toast.
16. **Nhớ** (localStorage, tiền tố `jigp-`): `setup` (khoá đã lưu khác mặc định), `setup-tab`, `look`; app nhớ `env`, `ws`, `last`, `theme`. Bộ nhớ trang (mất khi tải lại): nháp, EPT, toolState. connState dựng lại mỗi lần render Setup, tức mỗi lần vào màn hay đổi workspace.
17. **Ảnh hưởng toàn app**: Appearance đổi `html[data-theme]`, `--fs-*`, class body `st-rail-icon` (rail 58px, ẩn chữ), `st-rail-right` (rail sang phải), `st-calm` (tắt animation stagger/view). `sideSide`, `termFont`, `termSize` chỉ được lưu, **không** màn nào đọc. Tab Tools ẩn mục rail theo `tools.rail.*`, toàn cục, không theo workspace. Áp ngay lúc tải mọi màn (S:19-20, S:73-74).
18. **Bàn phím**: trong nav, ↑/↓ đổi tab, Home/End nhảy đầu cuối, có quay vòng. Không có ←/→. Hash `#setup/<tab>` gõ từ bảng lệnh: màn nghe `hashchange` và chuyển tab.

---

## E. Animation (tôn trọng `prefers-reduced-motion` toàn cục ở ui.css:15; `Calm` chỉ tắt `.stagger>*`, `.view>*`, `.stagger-child`)

| Đối tượng | Hiệu ứng | Thời lượng |
|---|---|---|
| Pane mỗi lần đổi tab | `stIn`: opacity 0→1, translateX 8px→0 | `--d-3` 320 ms, `--ease` |
| Ink của nav | trượt top/height | 320 ms |
| Ô icon tab đang chọn | đổi nền, viền, màu | 200 ms |
| Thẻ trong pane | `rowIn` (translateY 4px); thẻ 2/3/4 trễ 50/100/150 ms | 320 ms |
| Hàng workspace / thẻ theme / hàng tool | `rowIn` trễ i·40 / i·60 / i·25 ms | 320 ms |
| Thanh lưu | `stBar`: translateY 14px→0, ease-spring | 320 ms |
| Chấm dirty trên tab | `pulse` lặp | 1.6 s |
| Thẻ kết nối hover | nhích -1px cùng bóng; logo xoay -4° và scale 1.05 (spring) | 200 / 320 ms |
| Viền trên thẻ kết nối | ok/err phát sáng; `st-c-run` quét gradient `stScan` lặp (chỉ thẻ đơn GitLab, AWS) | 1 s |
| Test ok / lỗi | `stOk` vòng sáng xanh 0→14px / `stShake` ±5px | 0.9 s / 0.42 s |
| Trạng thái và lỗi ô endpoint | `fade` | 200 ms |
| Sau Save | `.flash` nền accent-soft → trong | 1.2 s |
| Rail đổi cỡ / bên | transition grid-template-columns, width | 320 ms |
| Thước mã | width, màu | 320 / 200 ms |
| Con trỏ terminal preview | `stBlink` steps | 1.05 s |
| Danh sách Sharing | opacity | 200 ms |
| Thêm project | skeleton 2 vạch, rồi kết quả `stagger` | 800 ms |
| Vòng `x/y ready` | transition background (conic, thực tế không nội suy được) | 320 ms |

---

## F. Đối chiếu Jig 1.22.2 (`factory-agent-jig-ui/cfm-devops-console`)

**Hiện trạng chung**: Setup của Jig là **một trang cuộn dài** (`cai_dat.html`), gồm các khối c-vai, c-gd, c-cong-cu, c-to-chuc, c-duan, c-ws, c-ma, c-gitlab, c-jenkins, c-argo, c-aws, c-prod, c-xuat (cai_dat.html:275). Không có tab, mỗi khối tự có nút Save hoặc Check. Hash của shell chỉ có `#cai-dat`, không có tab con (shell.html:299).

| Khả năng (D) | Đối chiếu |
|---|---|
| Tab dọc, hash `#setup/<tab>`, nhớ tab | **MỚI** (đổi cả id màn: `cai-dat` → `setup`?) |
| `x/y ready` + Check everything | **CÓ MỘT PHẦN**: `n of N ready` cùng progress theo bước của vai (cai_dat.html:21, 312) và nút `Check again` (#lai). Công thức theo vai (BUOC_MUC, cai_dat.html:300), không theo đơn vị kết nối và công cụ. Thiếu vòng %, thiếu nhảy sang Connections |
| Dirty / Save / Revert chung theo tab | **MỚI**. Jig chỉ có Save riêng của Organization (cai_dat.html:213-216) và cờ đang gõ `tcGo` (248); không có Revert, không có huy hiệu dirty |
| Display name, Organization name, GitLab handle | **MỚI** (Jig không lưu tên hiển thị hay tên tổ chức; handle chỉ có trong kết quả kiểm GitLab `k.ten`) |
| GitLab address, AWS SSO URL | **CÓ**: `to_chuc.FIELDS` gitlab, aws (to_chuc.py:31-43), Save `/cai-dat/to-chuc` (setup.py:170) |
| Bảng endpoint 2×2 NON-PROD/PROD | **CÓ MỘT PHẦN**: các ô `jenkins`, `argo`, `jenkins_prod`, `argo_prod` có sẵn (to_chuc.py:32-40) nhưng hiện thành danh sách hàng (cai_dat.html:198-207), không phải bảng. Ô PROD rỗng nghĩa là **dùng chung địa chỉ nonprod** (`cluster_url`, to_chuc.py:201-203; placeholder `Empty: PROD uses the nonprod address`) |
| Kiểm hợp lệ URL | **CÓ** ở cầu, chặt hơn prototype: `normalize` (to_chuc.py:58-89) cấm path, query, user@, dài quá 300, và **không** bắt tên máy phải có dấu chấm. Câu chữ khác prototype (xem G) |
| Test ô endpoint | **CÓ**: `/cai-dat/to-chuc/kiem` gọi `to_chuc.check`, một GET không token, ≤ 5 s, nhận ra Jenkins/Argo (to_chuc.py:302-353). Câu trả lời dạng `Jenkins 2.x answered (HTTP 200).`, không có `Reachable · N ms` |
| Mở link | **CÓ MỘT PHẦN**: có link tạo token (`cai_dat.links()`, cai_dat.html:137), không có nút mở cho từng ô |
| Chip "env nào đi link nào", PREPROD → NON-PROD/PROD | **MỚI**. Map cứng: chỉ `PROD` đi prod (`to_chuc.cluster`, to_chuc.py:196-198). Chọn PREPROD → PROD cần sửa `cluster()` và mọi chỗ gọi (jenkins_cfm.py:99,110,145,159,310,426; argo_token.py:77,90,136,177; cau/argo.py:75,327; cau/argo_xoa.py:114; cau/jenkins.py:89) |
| Import from file (jig-org.json) | **MỚI** (FR-43 Hồ sơ tổ chức chưa làm; FR-96 ghi «bước 2 chưa có nhập tệp») |
| Workspaces: danh sách, New/Edit, màu | **CÓ**: khối c-ws (cai_dat.html:72-78), `cau/workspaces.py`. Jig đòi tên, màu, Project (≥1), Công cụ (≥1); prototype chỉ hỏi tên |
| Projects in ws: Rescan, Remove, Add từ link GitLab | **CÓ MỘT PHẦN**: khối c-duan, gồm tìm từ link, bảng Repo/Jenkins/Argo/AWS keys, `Save as a new project instead` (cai_dat.html:63-70) và `quet_kha_nang.py` (mức Compare). Remove có (`#n-da-xoa`, cai_dat.html:171, `/du-an/xoa` server.py:394) nhưng hỏi bằng `confirm()` của trình duyệt, không bắt gõ tên. Rescan: gần nhất là `/du-an/quet-ma` (quét lại mã, FR-141, server.py:396) |
| AWS profile theo env | **CÓ MỘT PHẦN**: Jig tự dò env → profile bằng `locate` (cau/sm.py:28). Setup › AWS có List accounts, tick, Add profiles (cai_dat.py:362-404). Không có bảng select theo env, không có badge Signed in |
| Connections: thẻ GitLab (token, Test) | **CÓ**: c-gitlab (cai_dat.html:87-90), `/cai-dat/token`, `/cai-dat/kiem` (setup.py:48-83). Thiếu Scopes, Expires |
| Jenkins NON-PROD / PROD tách token | **CÓ**: `JENKINS_NONPROD_TOKEN`, `JENKINS_PROD_TOKEN` trong Keychain (keychain.py:24; cai_dat.py:35). Khối PROD giấu trong `<details>` (cai_dat.html:96-99). Test có `setup_check("jenkins_prod")`, kèm chặn sai cụm `sai_cum` (setup.py:79-80) |
| Argo NON-PROD | **CÓ**: Sign in to Argo bằng trình duyệt (cai_dat.html:101), dự phòng dán `argocd.token` (setup.py:86-102). Token nằm trong Keychain `ARGO_NONPROD_TOKEN` |
| **Token Argo PROD** | **CÓ MỘT PHẦN**: chỉ lấy được **trong phiên PROD**, giữ ở bộ nhớ tiến trình cầu (prod_session.py:4-5, 184-206; argo_token.py:39-41). **Không có trong Keychain** (keychain.py:24 thiếu `ARGO_PROD_TOKEN`), không Test, không Replace hay Forget. **Mọi đường ghi Argo đều từ chối cụm prod**: Sync (argo_token.py:177), xoá (cau/argo_xoa.py:114), read_target (cau/argo.py:327) |
| Forget token | **MỚI** (không có route; `keychain.delete` có sẵn ở keychain.py:144) |
| "Not set" dẫn về General | **MỚI** |
| AWS SSO sign-in, Profiles | **CÓ**: `/cai-dat/aws/dang-nhap`, `/aws/huy`, `/aws/ds`, `/aws/them`, cài AWS tools (server.py:438-446) |
| Mã xác nhận đổi / quên | **CÓ**: c-ma (cai_dat.html:80-85), codes.py:76-105 (đổi phải có mã cũ; reset qua app kèm Touch ID hoặc mật khẩu máy). Nhãn `New code, 10 or more characters`, `Repeat`, `Save code` trùng prototype |
| Remember the code for 0/5/15/60 | **CÓ MỘT PHẦN**: Jig nhớ **cố định 4 giờ** (codes.py:24), có nút `Forget code`. Thiếu tuỳ chọn và `Last changed` (tệp mã chỉ có muoi, bam) |
| Sign in to PROD (AWS prod role, Jenkins PROD, Argo PROD) | **CÓ**: prod_session.py (sign_in, sign_out, view), c-prod (cai_dat.html:113-116, 343-354). Jig **không** bắt gõ PROD khi đăng nhập, phiên dài theo permission set (1–12 h). `ONLY_OPS` chặn mọi vai khác DevOps (prod_session.py:252-253) |
| Idle → về env thấp, Idle time 5/15/30 | **CÓ MỘT PHẦN**: có ô tick, **cố định 15 phút** (`IDLE_MIN`, prod_session.py:31). Mặc định tắt với ops (prod_session.py:92-95) |
| Appearance: theme thẻ xem trước | **CÓ MỘT PHẦN**: Jig có `auto` (Same as macOS) / `light` / `dark` (cai_dat.html:332; chung.js:172) do app áp qua `webkit.messageHandlers.giaoDien` (shell.html:295). Chưa có Midnight hay hệ theme theo tệp |
| Cỡ chữ | **CÓ MỘT PHẦN**: 90/100/110/**125** (`Size of everything`), app zoom. Prototype có 3 mức .92/1/1.1 |
| Motion Full/Calm | **MỚI** (Jig chỉ có reduced-motion ở ui/token.css:71) |
| Nhãn rail / vị trí rail / thanh bên | **CÓ**: `rail` chu/icon, `rail_ben`, `ben` (Explorer position) (chung.js:172; shell.html:285-297). Jig còn có **Order in the tool bar** (FR-125, kéo thả) mà prototype không có |
| Font terminal và cỡ | **CÓ**: 10 font, có dò font có trên máy, cỡ 11–20 (chung.js:171, cai_dat.html:322-335). Prototype có 4 font, 5 cỡ |
| Tools: found/missing, đường dẫn, lệnh cài, Set path | **CÓ**: c-cong-cu (cai_dat.html:53-56, 179-194), `do_may.TOOLS` (do_may.py:26-33), `setup_tool_check` (setup.py:160). Jig có **7** công cụ (tmux, ttyd, ssh, aws, brew, node, python3), **thiếu git, kubectl, claude**, không hiện phiên bản. Nút `Look again` ≈ `Scan again` |
| Tools on the rail (bật/tắt toàn cục) | **CÓ MỘT PHẦN, khác mô hình**: rail = công cụ của **vai** giao với công cụ của **workspace** (shell.html:261-265, 304-310; workspaces.py:85,106,142). Không có công tắc toàn cục |
| Sharing | **CÓ**: c-xuat (cai_dat.html:118-122), export.py. Tệp thật là `~/cfm-bmv/web-client/devops/devops.json` (devops_xuat.py:22), chỉ hiện khi máy có màn DevOps (`has_receiver`). Có nút `Turn off and remove the file` |
| Setup theo bước (FR-96) | **CÓ**, prototype **không có**: hộp `Set up Jig · Step n of 4`, Back, Next, Skip for now, Compare with code now (cai_dat.html:25-29, 271-314). Bước 1 là `Your role` |

### F1. Chọn vai (FR-109) và `cau/role.py`: mọi nơi cần gỡ

- **Setup UI**: cai_dat.html:6-8 (CSS `.vai*`), 31-35 (khối `c-vai`, h2 `What do you mainly do?`, câu `Jig turns on only the tools you need…`, radiogroup `Your role`), 257-269 (VAI_TA, veVai, chonVai, apVai, `Turn on <tool>`), 271 (bước `Your role`), 273 (bước Sign in thêm Argo và công cụ khi `vai==='ops'`), 289 (`/vai/xong` khi xong bước), 298 (`apDungVai`), 300-314 (BUOC_MUC theo vai), 326-327 (`off for your role` trong Order), 343-353 (`vai_ops` ở khối Production), 464 (`lay('/vai')` lúc mở).
- **Shell**: shell.html:263 (`… is off for your role. Turn it on in Setup › Your role.`), 304-326 (`window.VAI`, dauHien, `apDungVai`, man_dau, `fetch('/vai')`), 513 (`VAI.xong`), 969 (bảng lệnh: `Sign in to PROD` chỉ khi `PPS.vai_ops`).
- **Cầu**: cau/server.py:105-106 (GET `/vai`), 240 (`role.refuse_prod`), 255-256 và 448-449 (`role.refuse_write`), 412-423 (POST `/vai`, `/vai/cong-cu`, `/vai/xong`); cau/routes.py:29; cau/jenkins.py:200 (`role.prod_gate`); cau/argo.py:118, 148 (`role.prod_gate`); cau/connections.py:79 (`khoa_prod` → bỏ dòng PROD); cau/prod_session.py:36 (`ONLY_OPS`), 37 (đường tệp theo `CAU_VAI_TEP`), 92-95 (`idle_return(role_code)`), 108-116 (`vai_ops`), 250-253 (chặn sign_in); cau/workspaces.py:19, 85, 106, 142 (`role.TOOLS`, cần chuyển hằng sang chỗ khác); cau/request.py:31 (`role.ROLE_FILE`).
- **`khoa_prod`** ở trang: cau/trang/cong_cu.js:20-21 (`VAI_J`, `khoaPJ`); cau/trang/jenkins.js:91-92, 162-166 (khoá dòng PROD, `Copy request for DevOps`); cau/trang/cho.js:36, 58; cau/trang/secret.js:57, 326-327, 341, 364-378 (`khoaProdEnv`, `PROD_KHOA`); cau/trang/chung.js:87-112 (`chiXem`, `Viewing PRODUCTION · read only`), 149 (`PROD_KHOA`).
- **`chi_doc_secret`**: cau/role.py:52, 105-109; cau/trang/secret.js:326-327, 362-364 (`CHI_DOC`, class `chi-doc`); cau/trang/chung.js:112.
- **Chuỗi phụ thuộc vai, gỡ kèm hoặc đổi**: `PROD_LOCK` / `Copy request for DevOps` cùng `cau/request.py` (`/yeu-cau…`, server.py:108, 409-411). Cờ **xong Setup** của FR-96 đang nằm trong `vai.json` (role.py:92-99): bỏ role thì phải giữ cờ này ở chỗ khác, nếu còn giữ chế độ bước.
- **Phải GIỮ khi gỡ vai**: `role.prod_gate` còn gánh **chốt phiên PROD** (`prod_session.refusal()`, role.py:125-131). Bỏ `khoa_prod` mà vẫn giữ Sign in PROD thì cần chuyển `prod_gate` và `refuse_prod` (bảng `PROD_WRITE`, role.py:116) sang prod_session.py hoặc server.py.
- **Test sẽ vỡ**: tests/vai.py, e2e_vai_wk.sh, e2e_prod_kho.py, e2e_prod_wk.js, khung_proto.test.cjs (42-49, 192-230), argo_xoa.py:208-215 (AC-258), cum_prod.py:110-111, giao_dien.test.cjs:144, ws_setup.test.cjs:27, ws_nap.cjs:50, ws_trang.test.cjs:41, 239, workspace.py:47, pham_vi.py:469-473; Makefile:38.

### F2. URL cụm Jenkins/Argo nonprod/prod đang ở đâu
- Cấu hình: `to_chuc.FIELDS` có `jenkins` (`JENKINS_NONPROD_URL`, mặc định `https://jenkins.nonprod.tooling.systematicfunctions.com`), `argo` (`ARGO_URL`/`ARGO_NONPROD_URL`, mặc định `https://argocd.int.nonprod.tooling.corp.example`), `jenkins_prod` (`JENKINS_PROD_URL`, rỗng), `argo_prod` (`ARGO_PROD_URL`, rỗng) (to_chuc.py:31-43). Thứ tự lấy: biến môi trường → `~/.config/fa-cau/to-chuc.json` (Setup ghi) → `devops.env` của skill → mặc định (to_chuc.py:5-9).
- Chọn cụm theo env: `to_chuc.cluster(env)` và `cluster_url(service, which)` (to_chuc.py:196-203). Tiến trình con nhận URL qua `export_env()` (to_chuc.py:247-254).
- `p.k.cum` của màn Jenkins: cầu trả `cum: clusters()` (cau/jenkins.py:85-101), trang hiện `Reading from Jenkins nonprod … · Jenkins PROD …` (cau/trang/jenkins.js:52, 57, 212).

---

## G. Mô phỏng (Jig thật không làm) và chỗ vênh

**Chỉ là mock trong prototype**
- Mọi dữ liệu kết nối (who, scopes, expires, `Checked 4 min ago`), kết quả Test (lỗi theo chuỗi `example.com|invalid|localhost`, ms ngẫu nhiên), Argo NON-PROD «lần đầu luôn lỗi», `claude` «lần quét thứ hai mới thấy» với đường `/Users/khoa/...`, `Last changed 12 d ago`, `Last written: never`, `6 repos · 4 Jenkins jobs · 3 Argo apps`, `No new repos since yesterday`, `4 env profiles`, AWS badge `Signed in`/`Ready` tĩnh.
- Toast mang chữ `(prototype: not kept)` và `(prototype: restored on reload)`. `Edit workspace opens here`. `Opens … in your browser`. `Use sample file` của Import. Check everything không gọi gì.
- Phiên PROD sống trong DOM (rời tab là mất). Token giả che `••••`. Chuỗi mặc định `corp.example`, `AEH TechX`, `Khoa Le Van`.

**Vênh với GOP-Y-JIG.md**
1. §0.3 «không bao giờ dùng token NON-PROD gọi cụm PROD» và «PROD chưa điền URL thì Not set» khác Jig: ô PROD rỗng hiện nay **dùng chung URL nonprod** (cluster_url). Cần chốt: rỗng thì chặn PROD, hay giữ «dùng chung URL nhưng token riêng».
2. §0.4 / §7 «mọi người ghi được, kể cả PROD» vẫn giữ Security › `Sign in to PROD…`, tức phiên PROD còn. Phải tách chốt phiên khỏi role.py (F1). Prototype bắt gõ `PROD` khi đăng nhập, Jig không bắt.
3. §4 «Argo PROD được ghi»: prototype có token Argo PROD **bền** (Keychain, Replace/Forget/Test) còn Jig chỉ có token trong phiên, ở bộ nhớ. Cần chốt mô hình lưu.
4. §7 «Tools: công cụ nào hiện trên rail» (toàn cục) chồng lên **Workspace › Công cụ** (FR-131, PRD workspace §31, §63). Prototype không có chọn công cụ theo workspace. Map 1:1 nghĩa là bỏ `cong_cu` của workspace, hoặc phải chốt khác.
5. §7 ghi Appearance «nhãn/vị trí rail, thanh bên» nhưng **không** nhắc thứ tự rail (FR-125 đang có). Prototype không có Order, nên map 1:1 là gỡ FR-125. Cần chốt.
6. Setup theo bước (FR-96) không còn trong prototype; §7 không nhắc. Map 1:1 là bỏ chế độ bước, cờ `xong`, `Skip for now`, `Compare with code now`.

**Vênh với Jig hiện tại (cần chốt bên nào thắng)**
- Câu lỗi URL khác nhau (prototype `No spaces in an address.` so với Jig `Remove the spaces from the address.` v.v.). Prototype **cho** path, query, user@ còn Jig cấm. Prototype bắt tên máy có dấu chấm, Jig không bắt.
- Theme: prototype có Midnight (+2 Coming soon), **không có Light, Dark hay Same as macOS** như Jig. Cỡ chữ mất mức Extra large (125).
- Nhớ mã: prototype cho chọn 0/5/15/60 phút (mặc định 15), Jig cố định 4 giờ. Prototype không có `Forget code`.
- Idle PROD: prototype mặc định **bật** và chọn được 5/15/30, Jig cố định 15 phút và mặc định tắt với ops.
- Argo: prototype không có nút **Sign in to Argo** (SSO qua trình duyệt) mà chỉ có dán `argocd.token`, ngược với luồng chính của Jig. Câu lỗi mock `Sign in again.` cũng không có nút để làm việc đó.
- Danh sách công cụ: prototype có thêm git, kubectl, claude và hiện phiên bản. `aws` ở prototype dùng `brew install awscli`, Jig có nút `Install AWS tools` dựng venv kèm boto3.
- Sharing: đường tệp `~/factory-agent/devops/jig.json` khác `devops.json` thật. Prototype luôn hiện tab, Jig ẩn khi máy không có màn DevOps. Prototype không có `Turn off and remove the file`.
- Workspace: prototype coi mỗi ws chỉ có **một project** (`W.project`). Jig cho nhiều Project mỗi workspace và có `All projects`.

- **Mã xác nhận 1..200 ký tự (AC-463, 2026-12-11, đã chốt — Jig thắng prototype và AC-63 của 1.22).** Authority 2026-12-11: «bỏ require chiều dài của confirm code», rồi «oke, tối thiểu 1 ký tự». Màn Setup (POST /cai-dat/ma, cau/codes.py setup_set_code) và lệnh `dat-ma` (codes.set_code) nhận 1..200 ký tự; rỗng và >200 vẫn bị từ chối; hai ô phải khớp, đổi mã vẫn phải gõ mã cũ không rỗng. Bỏ nhãn `New code, 10 or more characters`, thước màu và `{k} more characters.` (B4, C ở trên là của prototype). Rủi ro đã nhận: (1) khoá sai 5 lần / 15 phút chỉ đếm trong bộ nhớ tiến trình cầu, khởi động lại cầu là đếm lại, nên mã ngắn dò được nhanh hơn qua cầu; (2) ai lấy được tệp băm (`ma.json`, scrypt có muối) thì dò mã ngắn ngoại tuyến rất nhanh. Người dùng tự chọn độ dài; Jig không cảnh báo.
- **~~All projects có ô PROD theo từng Project (AC-465, 2026-12-11)~~ — đã gỡ ở AC-417 (M-ST18).** Prototype và M-ST15 chỉ cho chip PROD ở form All projects; Jig thêm ô PROD cạnh mỗi Project ở `Projects in Jig`, dấu theo `envs` của Project, không có ô chung. Save gửi `POST /du-an/prod` chỉ cho Project có ô khác trạng thái đang có, lưu hay xoá `workspaces.all.PROD`, nạp lại các màn. Đã lưu `all.PROD` mà chưa Project nào có PROD: chỉ tự bật khi All projects có đúng một Project (như AC-461), nhiều Project thì không đoán. Đo 1:1 không so tab workspaces (setup_proto.test.cjs, M-ST15) nên không cần dòng miễn trừ.
- **Không còn ô PROD ở form Workspace và All projects (AC-417, FR-245, D-80 Authority 08/12; M-ST18, PRD midnight §9).** Prototype và M-ST15 có ô tick PROD (New, Edit) và chip PROD (All projects); Jig bỏ cả hai cùng ô PROD theo từng Project của AC-465 và luật «Save tự bật PROD» của AC-461. Project không còn cờ PROD: màn nào có nguồn PROD cấu hình (URL Jenkins, Argo PROD; profile AWS PROD; Keycloak PROD) thì có PROD. Hàng profile AWS PROD luôn có ở form và ở hộp Profiles…, không đoán theo tag, liệt kê mọi profile; chọn «—» gửi `workspaces.<id>.PROD` rỗng; profile PROD đổi (đặt hay xoá) thì nạp lại các màn. Save không gọi `POST /du-an/prod` (route gỡ ở AC-420). Miễn trừ đo 1:1: `tests/proto/mien_tru.json` khoá M-ST18 (hàng PROD, «Separate profile» ở hộp Profiles…).

**Tự mâu thuẫn hoặc lỗi trong prototype**
- Section **PROD** của thẻ Jenkins/Argo **không bao giờ hiện chip PROD**: bộ lọc loại `PROD` (S:281). Chip PROD chỉ đúng ở General (S:206).
- `Side panels` (sideSide), Font và Size terminal được lưu nhưng **không màn nào đọc** (applyLook không đụng, S:9-17).
- `Reset to default` nằm ở thẻ Terminal nhưng xoá **toàn bộ** Appearance.
- General có ô `GitLab address` và `AWS SSO start URL`, nhưng thẻ GitLab/AWS ở Connections dùng URL cứng (S:37, 45). Hai ô này không kiểm dạng, không có Test.
- Appearance áp ngay, còn mọi tab khác qua Save/Revert. Tab Appearance không có dirty.
- Rời tab không hỏi. Nháp nằm im ở tab khác chỉ có chấm vàng báo. Save chỉ lưu tab đang mở.
- Hai lối vào: `#setup` với tab nhớ không ghi lại hash. Ẩn công cụ trên rail không chặn ⌘-phím tắt hay hash tới công cụ đó.
- Thẻ tách Jenkins/Argo không bao giờ có viền `run` khi đang Test (worst chỉ ra err/ok/idle). Thẻ đơn thì có.
- Nút `Test`, mở link và `Sign in to PROD…` disabled **không kèm title lý do**, khác luật «khoá kèm lý do bằng chữ» đang dùng ở Jig.
- Comment S:151 còn câu «Đổi vai là đổi bộ công cụ trên rail: xác nhận» (vai đã bỏ). Comment C:79 ghi «General: thẻ vai» nhưng chỉ chứa `.st-drop`.
- Badge `Current` và chip env của workspace lấy từ `MOCK`. Select profile liệt kê profile của **mọi** workspace (`eduai-*` lẫn `cfm-*`), ngược ý «không lẫn workspace» ở GOP-Y §5.
