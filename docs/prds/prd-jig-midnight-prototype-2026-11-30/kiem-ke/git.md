# Kiểm kê màn GitLab (prototype `screens/git.{js,css}`) — để viết PRD «Jig thật map 1:1 prototype»

Nguồn: `archive1/prototype/screens/git.js` (319 dòng), `git.css` (117 dòng), `app.js`, `ui.css`, `theme/midnight.css`, `data.js`; góp ý `GOP-Y-JIG.md` §0, §3; Jig 1.22.2 ở `~/projects/phuonglh/factory-agent-jig-ui/cfm-devops-console`.
Ký hiệu dòng: `git.js:N` = prototype; `jig/git.js:N` = `cau/trang/git.js` của Jig (đã trừ 34 dòng của git.html).

---

## A. Bố cục

**Khung app** (chung): rail trái `--rail-w: 72px`; mục rail «GitLab» (logo GitLab, tip `GitLab ⌘4`); crumb `● <Workspace> / <project> / GitLab`. `.view` padding 20px 24px 32px. Route `#git` (không có màn con, `JIG.sub` không dùng).

**Vùng từ trên xuống** (`git.js:79-93`):
1. `pageHead`: huy hiệu logo GitLab 24px · `h1` **GitLab** · sub = icon folder + `<code>` đường nhóm GitLab của workspace (`ws.gitlabGroup`, vd `aehtechx/agentic-development/eduai/eduai-workshop-adlc`, `classforme`) · actions phải: nút ghost **Open in GitLab** (icon external), nút **Refresh** (icon refresh).
2. Tab gạch chân trượt `JIG.tabs`: **Merge requests** (icon merge) | **Tags** (icon box). Icon tab 16px.
3. Thân `[data-body]`: tab MR hoặc tab Tags.

**Tab Merge requests** (`git.js:105-115`):
- `.toolbar`: thanh lọc phân đoạn `.seg.gl-filter` (pill trượt) 5 nút, mỗi nút kèm số đếm `.gl-count` · khoảng giãn · ô tìm `.search` (icon search, input rộng 300px).
- `.card.gl-card`: hàng đầu cột + danh sách `.list.stagger`.
- Thanh chọn nhiều `.gl-bulk` (sticky đáy, nổi kính mờ) — ẩn khi chưa chọn.

**Cột bảng** (`.gl-row`, `git.css:16`), thứ tự:
| # | Đầu cột | Nội dung ô |
|---|---|---|
| 1 | (checkbox «chọn hết») | checkbox nếu MR chọn được (`needsMe || mergeable`), không thì ô trống |
| 2 | Merge request | dòng 1: repo (đậm nhỏ) · `!iid` (mono) · cờ (Draft / Conflicts / N threads / env) · badge trạng thái (Merged/Closed); dòng 2: tiêu đề 1 dòng cắt `…` (attr `title` = đủ); dòng 3: `<code>src</code> → <code>tgt</code>` |
| 3 | Author | avatar chữ cái 24px (tip = tên) + tên |
| 4 | Pipeline | badge pipeline |
| 5 | Approvals | vạch (`max(need, số đã duyệt)` vạch), `n/need` mono, chồng ≤3 avatar 18px |
| 6 | Updated | `JIG.ago` |
| 7 | Actions (canh phải) | Approve/Approved/Yours/Draft · Merge · nút icon Close |

- 1440×900: `grid-template-columns: 20px minmax(0,1fr) 120px 96px 118px 70px 236px` (gap 12px, padding 8px 16px, min-height 40px).
- ≤1240px (gồm 1180×760): `20px minmax(0,1fr) 40px 92px 96px 56px 214px`; ẩn tên tác giả (chỉ avatar), ẩn chồng avatar người duyệt, đầu cột «Author» `visibility:hidden`, ô tìm 240px (`git.css:108-114`).
- Ước tính bề rộng cột tiêu đề: ~556px ở 1440, ~438px ở 1180. Không cuộn ngang; toolbar `flex-wrap`.
- Hàng: `cursor:pointer`, `tabindex=0`, focus-visible viền trong 2px `--line-focus`; hover tiêu đề đổi màu `--accent-ink`; hàng đã chọn `.sel` nền `--accent-soft`.

**Drawer chi tiết MR** (`git.js:261-284`, `JIG.drawer` rộng 720 → `min(720px,96vw)`):
- Head: title `<repo> !iid`; sub `<src> → <tgt> · opened by <tên> · updated <ago>`; actions (chỉ MR open): Approve/Unapprove (nếu `canApprove`) · Merge (khoá + tip lý do) · **Close** (đỏ) · nút X.
- Thân theo thứ tự: (1) `h3` tiêu đề; (2) hàng meta: badge pipeline · badge `n of need approvals` (xanh nếu đủ) · `Conflicts` · `N unresolved threads` · `· Merge blocked: <lý do>`; (3) thẻ pipeline 4 chặng `build — test — sonar — image`; (4) callout env (nếu MR có biến env mới); (5) **Description**; (6) **Approved by** (chip avatar 22px + tên); (7) **Changes** `N files +add −del` rồi danh sách tệp `minmax(0,1fr) 44px 44px 90px` (đường dẫn · +a · −d · thanh diff tỉ lệ theo tệp lớn nhất).

**Tab Tags** (`git.js:287-318`): lưới `320px minmax(0,1fr)` (không có media query → ở 1180 cột phải ~716px):
- Trái `.card.gl-tagform`: field Version · tiêu đề «Repos» + đếm `x of y` + nút Select all · danh sách checkbox repo (max-height 330px, cuộn) · ghi chú · nút **Build tag list** rộng 100%.
- Phải `.card.gl-tagout`: rỗng → kế hoạch (card-head + list hàng `minmax(0,1fr) 120px 80px minmax(0,1.2fr)`: repo · tag · sha · cảnh báo hoặc `—`; không có hàng đầu cột) + chân (ghi chú + nút Create).

**Hộp thoại**: Merge `JIG.modal` rộng 560; Approve nhiều, Close, Create tags qua `JIG.confirm`.

---

## B. Nhãn nguyên văn

### B1. Đầu trang, tab, lọc, bảng
| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| rail tip | `GitLab ⌘4` | luôn |
| h1 | `GitLab` | luôn |
| sub | `<gitlabGroup>` (code) | luôn |
| nút | `Open in GitLab` | luôn |
| nút | `Refresh` | luôn |
| tab | `Merge requests` · `Tags` | luôn |
| seg aria | `Filter merge requests` | |
| lọc | `Open` · `Needs my approval` · `Mine` · `Merged` · `Closed` + số | luôn |
| ô tìm placeholder / aria | `Search repo, title, author` / `Search merge requests` | |
| đầu cột | `Merge request` · `Author` · `Pipeline` · `Approvals` · `Updated` · `Actions` | |
| checkbox đầu aria | `Select all you can act on` | |
| checkbox hàng aria | `Select <repo> !<iid>` | MR chọn được |
| cờ | `Draft` | `draft` |
| cờ | `Conflicts` (icon alert) | `conflicts` |
| cờ | `<N> threads` | `threads>0` |
| cờ | `env` (icon key), tip `Jig check: new env variables missing in <ENV, ENV>` | `envMissing` |
| badge trạng thái | `Merged` (run) · `Closed` (err) | state |
| nút hàng | `Approve` | `needsMe` |
| nút hàng | `Approved`, tip `Click to remove your approval` | đã duyệt, MR không phải của tôi |
| badge hàng | `Yours`, tip `GitLab does not let you approve your own merge request` | MR của tôi |
| badge hàng | `Draft` | draft (trùng cờ) |
| nút hàng | `Merge` (disabled + tip = lý do khoá) | MR open |
| nút icon | tip `Close merge request`, aria `Close <repo> !<iid>` | MR open |
| nhãn đang chạy | `Approving` · `Removing` · `Merging` (kèm spinner) | trong lúc gửi |
| Updated | `just now` · `<n> min ago` · `<n> h ago` · `<n> d ago` | `<1` / `<60` phút / `<24` h / còn lại |
| Pipeline | `passed` · `failed` · `running` (spinner) · `pending` · `none` | theo `pipe` |
| Approvals | `<n>/<need>` | |

### B2. Lý do khoá Merge (đủ danh sách, theo thứ tự ưu tiên `git.js:47-55`)
1. `Draft — mark as ready first`
2. `Has conflicts — rebase on <tgt>`
3. `Pipeline failed`
4. `Pipeline must pass (running)` / `Pipeline must pass (pending)`
5. `Needs <k> more approval` / `Needs <k> more approvals` (k = need − đã duyệt)
6. `<N> unresolved thread` / `<N> unresolved threads`
Hiện ở: tip trên nút Merge (hàng và drawer) và `· Merge blocked: <lý do>` trong meta drawer.

### B3. Thanh chọn nhiều
`<n>` `selected` · `<a> to approve · <m> ready to merge` · nút `Clear` · `Approve <a>` (disabled nếu 0) · `Merge <m>` (disabled nếu 0) · kbd `⌘↵`.

### B4. Rỗng (`git.js:130`)
| Lọc | Tiêu đề | Phụ |
|---|---|---|
| Needs my approval | `Nothing waits for your approval` | `You are all caught up.` |
| Mine | `You have no open merge requests` | — |
| Merged | `No merged merge requests yet` | — |
| Closed | `No closed merge requests` | — |
| Open, có từ tìm | `No merge request matches` | `Try another word.` |
| Open, không tìm | `No open merge requests` | `in <gitlabGroup>` |
Nút `Clear search` hiện khi có từ tìm (ở mọi lọc). Không có trạng thái lỗi nào.

### B5. Hộp thoại
**Approve nhiều** (`git.js:191`): title `Approve <N> merge request` / `…requests`; body `GitLab records the approval under your account. Approving does not merge.` + danh sách `<repo> !iid <title>`; nút `Cancel` · `Approve <N>` (primary). Không gõ gì.
**Merge** (`git.js:198-207`):
- title: `Merge <repo> !<iid>` (1 MR) / `Merge <N> merge requests`.
- body 1 MR: tiêu đề + `<src> → <tgt>`; nhiều MR: danh sách đánh số `<key> <src> → <tgt>` + `Merged one at a time in this order. Jig stops at the first one that fails.`
- tuỳ chọn (switch): `Squash commits` / `One commit on <tgts>` — mặc định: 1 MR = theo `m.squash` của MR, nhiều MR = tắt; `Delete source branch` / `After the merge succeeds` — mặc định: 1 MR = `m.delSrc`, nhiều MR = bật.
- ô gõ: nhãn `Type <tgts> to confirm`, placeholder `<tgts>` (tgts = các nhánh đích khác nhau, sort, nối `, `). Nút Merge khoá đến khi gõ đúng; Enter gửi.
- chân: `Jig reads each merge request again before sending. A merge cannot be undone.`
- nút `Cancel` · `Merge` / `Merge <N>` (primary, không phải danger).
**Close** (`git.js:231`): title `Close <repo> !<iid>?`; danger; body `<title>` đậm + `The merge request is closed on GitLab, not merged. The branch <src> stays. Anyone can reopen it on GitLab.`; nút `Cancel` · `Close merge request`. Không gõ tên.
**Approve một MR / Unapprove**: KHÔNG có hộp xác nhận (xem G).

### B6. Toast
| Chuỗi | Kiểu | Khi |
|---|---|---|
| `Would open gitlab.com/<group>/-/merge_requests in the browser` | info | Open in GitLab (mô phỏng) |
| `Merge requests read from GitLab just now` | ok | Refresh xong |
| `Approved <key> · <n> of <need>[ · ready to merge]. Approving does not merge.` | ok | approve |
| `Removed your approval from <key>` | info | unapprove |
| `Merged <key> into <tgt>[ · squashed][ · source branch deleted]` | ok | mỗi MR merge xong |
| `Closed <key>` | info | close |
| `Select at least one repo` | warn | Build tag list khi chưa chọn |
| `Created <N> tags` | ok | tạo tag xong |

### B7. Drawer
`<repo> !<iid>` · `<src> → <tgt> · opened by <name> · updated <ago>` · nút `Approve` / `Unapprove` · `Merge` · `Close` · badge `<n> of <need> approvals` · `Conflicts` · `<N> unresolved threads` · `· Merge blocked: <lý do>` · chặng `Build` `Test` `Sonar` `Image` (CSS capitalize) · callout `Jig check · new env variables` + `This merge request reads <VAR, VAR> that <tgt> does not.` + ` Missing in <ENVS> — add it in Secrets before deploying.` hoặc ` Every environment has it.` · mục `Description` / `No description.` · `Approved by` / `Nobody yet` · `Changes` `<N> files` `+<add>` `−<del>`.

### B8. Tab Tags
`Version` · placeholder `auto` · `Leave empty to compute per repo from the latest release tag.` · `Repos` · `<x> of <y>` · `Select all` · `Uses the commit of the latest SIT build.` · `Build tag list` · rỗng `The tag list appears here` / `Nothing is created on GitLab until you confirm.` · `Tags to create` + badge `<N>` + badge `<k> warnings` · cảnh báo mẫu `SIT build is older than develop` · `—` · `Tags cannot be changed once created, and Jig does not delete tags.` · `Create <N> tags` · hộp: title `Create <N> tags on GitLab`, body `Tags cannot be changed or deleted from Jig.`, nhãn gõ `Type TAG to confirm`, nút `Create tags` · trạng thái hàng `Created`.

---

## C. Tập giá trị và hằng số

- **Lọc** (`git.js:60-66`): `open` = state opened · `me` = `needsMe` = opened ∧ ¬draft ∧ ¬mine ∧ ¬approvedByMe · `mine` = opened ∧ author = tôi · `merged` · `closed`. Mặc định `open`. Đếm tính trên toàn bộ MR của workspace (không theo từ tìm).
- **Trạng thái MR**: `opened` | `merged` | `closed`. Cờ phụ: `draft`, `conflicts`, `threads` (số), `envMissing` (danh sách env).
- **Pipeline** (`PIPE`, `git.js:57`): `success`→badge ok «passed» · `failed`→err «failed» · `running`→run «running» + spinner · `pending`→trung tính «pending» · khác→«none».
- **Badge trạng thái**: Merged = `.badge.run`, Closed = `.badge.err`.
- **Approve/unapprove** (`git.js:42-45`): `canApprove` = opened ∧ ¬draft ∧ ¬mine. Đã duyệt → nút «Approved», bấm lại = bỏ duyệt (ngay, không hỏi). Mine → «Yours», không duyệt được.
- **Số approval cần** `need`: theo MR (dữ liệu mẫu 1 hoặc 2). Vạch `on` màu warn khi chưa đủ, đủ (`by ≥ need`) → màu ok + glow, `n/need` màu ok.
- **Mergeable** = opened ∧ không có lý do khoá (B2). Thứ tự kiểm cố định như B2.
- **Chọn được** = `needsMe ∨ mergeable`. Chọn hết = mọi MR chọn được trong danh sách đang lọc+tìm. Không có giới hạn 20.
- **Sort**: `upd` tăng dần = cập nhật gần nhất lên đầu (`git.js:128`). Merged/Closed cùng luật.
- **Tìm**: chứa (không phân biệt hoa thường) trong `repo title src tgt <tên tác giả> !iid`.
- **Ngưỡng warn**: không có ngưỡng thời gian; «warn» chỉ là màu vạch approval chưa đủ, cờ `N threads`, cờ `env`, cảnh báo tag.
- **Thời gian mô phỏng**: skeleton lần đầu 450ms, Refresh 650ms, approve 550ms/MR, merge 900ms/MR, close 450ms, plan tag 700ms, tạo tag 220ms/repo; toast 3200ms.
- **Tag**: version trống → mỗi repo tăng patch của tag SIT (`MOCK.tag`), sha 7 ký tự; nhập version → dùng chung. Gõ `TAG`.
- **Avatar**: chữ cái đầu; màu `--ws-1..5` chọn theo tổng mã ký tự handle mod 5.

---

## D. Luồng và trạng thái

1. **Vào màn**: dựng head + tabs, skeleton 6 hàng (khung đúng cột) 450ms rồi vẽ. Bỏ chọn mọi MR (`ui.sel` mới mỗi lần render).
2. **Đổi lọc**: pill trượt, xoá lựa chọn, vẽ lại danh sách (stagger). **Gõ tìm**: lọc tức thì, giữ lựa chọn.
3. **Approve một MR** (nút hàng hoặc drawer): nút → spinner `Approving` → thêm tôi vào người duyệt, `upd=0`, bỏ khỏi lựa chọn. Nếu đang ở lọc `Needs my approval` → hàng trượt ra (gl-leave) rồi vẽ lại; lọc khác → thay hàng tại chỗ, vạch approval bật `gl-pop`, nếu thành mergeable thì nút Merge nhấp nháy glow 2 lần. Đếm lọc nảy (gl-bump). Toast.
4. **Bỏ approve**: bấm «Approved» (hàng) hoặc «Unapprove» (drawer) → spinner `Removing` → bỏ tôi khỏi danh sách, hàng thay tại chỗ, toast info. Không hỏi.
5. **Approve hàng loạt**: tick → thanh bulk → `Approve <a>` hoặc ⌘↵ → confirm → approve lần lượt từng MR (luồng 3, mỗi MR một toast).
6. **Merge một MR**: nút Merge chỉ bật khi không có lý do khoá (tip lý do khi khoá) → modal Merge (squash/delete, gõ nhánh đích) → hàng `gl-busy`, nút `Merging` → state merged → hàng trượt ra nền tím nhạt → toast.
7. **Merge hàng loạt**: `Merge <m>` (chỉ MR mergeable trong lựa chọn) → modal nhiều MR, một bộ tuỳ chọn cho tất cả → merge tuần tự theo thứ tự hiển thị, mỗi MR một toast. Không có nhánh thất bại.
8. **Close MR**: nút icon (hàng) / Close (drawer) → confirm danger → hàng `gl-busy` 450ms → state closed → trượt ra nền đỏ nhạt → toast info. MR chuyển sang lọc Closed.
9. **Drawer**: bấm hàng (trừ checkbox, nút, vùng tip trong cột Actions) hoặc Enter khi hàng focus. Nút trong drawer đóng drawer trước rồi chạy luồng tương ứng ở hàng. MR merged/closed: drawer không có nút hành động. Esc / bấm nền / X đóng.
10. **Pipeline trong drawer**: 4 chặng giả suy từ trạng thái tổng (success → cả 4 ok; failed → build ok, test err; running → build ok, test run; pending → tất cả xám).
11. **Cảnh báo env**: có `m.env` → callout; `envMissing` → callout warn kèm env thiếu; không thiếu → callout info «Every environment has it.». Hàng có cờ `env` chỉ khi thiếu.
12. **Tag**: chọn repo (Select all bật/tắt toàn bộ), nhập version tuỳ chọn → Build tag list → skeleton theo số repo 700ms → bảng kế hoạch (badge số, badge warnings) → `Create <N> tags` → confirm gõ TAG → từng hàng spinner → `Created` + flash → nút Create biến mất, toast.
13. **Refresh**: nút disabled + icon xoay, skeleton 650ms, vẽ lại, toast. **Open in GitLab**: chỉ toast.
14. **Skeleton**: 6 hàng (ô 16px, 2 vạch 40%/70%, 70/60/50px, nút 120×26). Tags: các vạch 18px.
15. **Rỗng**: B4. **Lỗi**: không có.
16. **Phím tắt**: ⌘4 tới màn; ⌘↵ = Approve các MR đã chọn mà `needsMe` (bỏ qua khi có hộp thoại); Enter trên hàng = mở drawer; Enter trong ô gõ của modal = gửi; Esc đóng modal/drawer. Không có ⌘A.
17. **Nhớ gì**: không ghi `JIG.store`, không ghi hash. Trong bộ nhớ (mất khi tải lại): dữ liệu MR theo workspace (`STATE[ws.id]`), `ui.tab`, `ui.filter`, `ui.q` (giữ khi đi màn khác rồi quay lại, dùng chung giữa workspace). Lựa chọn xoá mỗi lần render và khi đổi lọc.
18. **Đồng bộ với Waiting**: `JIG.gl` (`git.js:71-73`) chia sẻ cùng mảng MR cho `cho.js`; approve/merge ở Waiting thấy ngay ở GitLab và số trên rail Waiting = MR `needsMe` + build chờ.
19. **Đổi workspace**: màn dựng lại với dữ liệu workspace mới; nhóm GitLab theo workspace.

---

## E. Animation

| Class / keyframe | Thời lượng, easing | Khi chạy |
|---|---|---|
| `.view>*` viewIn (fade + 6px lên) | 320ms `--ease` | vào màn |
| `.tabs .ink` trượt | 320ms | đổi tab MR/Tags |
| `.seg .pill` trượt | 320ms | đổi lọc |
| `.skel` shimmer | 1.3s linear lặp | skeleton |
| `.stagger>*` rowIn (fade + 4px) | 320ms, trễ `--i × 28ms` | vẽ danh sách MR, danh sách tệp drawer, hàng kế hoạch tag |
| `.gl-rot` spin | 0.8s linear lặp | icon Refresh lúc tải |
| `.gl-bump` glBump scale 1→1.35→1 | 320ms `--ease-spring` | số đếm lọc đổi |
| `.gl-pop` (vạch on cuối + `n/need`) | 320ms spring | sau approve (hàng thay tại chỗ) |
| `.gl-ready` glReady glow | 1.4s × 2 | approve làm MR thành mergeable |
| `.gl-bars i` transition nền/viền | 320ms | đổi màu vạch |
| `.gl-busy` | tĩnh: pointer-events none, nền surface-2 | lúc merge/close |
| `.gl-leave` glLeave: mờ + trượt phải 28px (0–45%) rồi gập chiều cao | 460ms | MR rời danh sách (approve ở lọc `me`, merge, close) |
| `.gl-leave-merged` nền `--run-soft` · `.gl-leave-closed` nền `--err-soft` | cùng 460ms | merge / close |
| `.gl-bulk` glUp vào (14px lên) | 320ms spring; ra 200ms reverse, ẩn sau 180ms | có / hết lựa chọn |
| drawer slideIn 40px + fade | 320ms; đóng 200ms | mở/đóng drawer |
| backdrop fade; modal pop | 200ms | hộp thoại |
| toast toastIn; out | vào 200ms, ở 3200ms, ra 200ms | toast |
| `.flash` nền accent-soft → trong | 1.2s | hàng tag vừa tạo |
| `.gl-count`, `.gl-opt`, `.gl-close` hover | 120–200ms transition | hover/chọn |
| `prefers-reduced-motion` | mọi animation/transition 1ms | ui.css:15 |

---

## F. Đối chiếu Jig 1.22.2

| Khả năng (D) | Jig 1.22.2 |
|---|---|
| Đọc MR đang mở của cả nhóm GitLab, sort cập nhật mới trước | **CÓ**: `GET /mr` (`cau/server.py:158`) → `cau/jenkins.py:271 mr_list` (memo 20s, `:282`) → `jenkins_cfm.py:276 mr_read`, `MR_FILTER` `:257` (opened, per_page 100) |
| Pipeline, approvals n of need, tên người duyệt, nháp, xung đột, tác giả, updated | **CÓ**: `jenkins_cfm.py:260 mr_one` (`head_pipeline.status`, `/approvals`, `draft`, `has_conflicts`, `author.name`, `updated_at`). Avatar/handle: **CÓ MỘT PHẦN** — chỉ đọc `name`, cần thêm `username`/`avatar_url` |
| Pipeline đủ trạng thái GitLab (`created`, `canceled`, `skipped`, `manual`…) | **CÓ MỘT PHẦN**: Jig in nguyên chuỗi status; prototype chỉ có 4 + none |
| Lọc Open | **CÓ** (chỉ có danh sách này) |
| Lọc Needs my approval | **CÓ MỘT PHẦN**: dữ liệu `da_duyet`, `duoc`, `nhap` có; luật giống Waiting (`jenkins_cfm.py:342 waiting_on_me`); thiếu UI lọc |
| Lọc Mine | **MỚI**: cần username người dùng (`GET /user`) và `author.username` |
| Lọc Merged / Closed | **MỚI**: `mr_read` chỉ `state=opened`; cần đọc `state=merged`/`closed` (giới hạn số, khoảng thời gian) |
| Số đếm trên lọc, ô tìm | **MỚI** |
| Số thread chưa resolve | **MỚI**: chỉ biết gián tiếp qua `detailed_merge_status=discussions_not_resolved`; số cụ thể cần `/discussions` |
| Approve một MR / nhiều MR (≤20), kèm sha, đọc lại trước khi gửi | **CÓ**: `POST /mr/duyet` (`cau/server.py:378`) → `cau/jenkins.py:314 approved_mr`, `:285 approve_one_mr`, `APPROVE_MAX=20` (`:190`); ghi `jenkins_cfm.py:375 mr_approve`; UI `jig/git.js:25 mrMo`, `:54` |
| Hộp xác nhận approve | **CÓ MỘT PHẦN**: Jig có hộp inline + Confirmation code cho cả 1 MR; prototype chỉ hỏi khi nhiều MR |
| Bấm lại để bỏ approve | **MỚI**: endpoint `POST …/unapprove`, chưa có trong Jig |
| Chọn từng hàng, chọn hết, ⌘↵ | **CÓ**: `jig/git.js:13` (tick), `:71 lamChonHet`, ⌘A `:74`, ⌘↵ `:77` (FR-121). Prototype chọn hết gồm cả MR mergeable: **CÓ MỘT PHẦN** |
| Merge một MR (gõ nhánh đích, đọc lại, sha) | **CÓ**: `POST /mr/gop` (`cau/server.py:382`) → `cau/jenkins.py:340 merge_mr`, `:391 merge_one`; `jenkins_cfm.py:390 mr_merge`; UI `jig/git.js:20 gopMo`, `:48-53` (AC-110) |
| Merge nhiều MR tuần tự, dừng ở MR hỏng | **CÓ**: `POST /mr/gop-nhieu` (`cau/server.py:380`) → `cau/jenkins.py:358 merge_many`, `MERGE_MAX=20` (AC-112) |
| Lý do khoá Merge | **CÓ MỘT PHẦN**: Jig hiện chữ `Merge: <lý do>` dưới nút từ `detailed_merge_status` (`GOP_NGAN` `jig/git.js:15`, `MERGE_REASON` `cau/jenkins.py:331`), ẩn nút thay vì disabled+tip; prototype tự suy 6 lý do |
| Squash / Delete source branch lúc merge | **MỚI**: `mr_merge` chỉ gửi `sha`, cố ý giữ cài đặt của MR (docstring `jenkins_cfm.py:391`); cần gửi `squash`, `should_remove_source_branch` và đọc mặc định `squash`/`force_remove_source_branch` của MR |
| Close MR | **MỚI**: `PUT …/merge_requests/:iid` `state_event=close` + kiểm quyền |
| Drawer chi tiết | **MỚI** toàn bộ UI. Dữ liệu: description có sẵn trong lời gọi chi tiết MR ở `mr_one` nhưng không trả ra (**CÓ MỘT PHẦN**); người duyệt **CÓ** (tên); tệp thay đổi +/− **MỚI** (`/diffs`); chặng pipeline **MỚI** (`/pipelines/:id/jobs`) |
| Cảnh báo env thiếu biến | **CÓ MỘT PHẦN**: `jig_mr.py` (FR-99, «đã làm 23/11, chưa phát hành», mới thử GitLab giả) chạy trong CI, viết một note có dấu `MARK` (`jig_mr.py:33`, bảng `Service | Variable | Missing in | Default in code` ở `:165 render`, câu `:96` khi hết thiếu). Trang chưa đọc note; cần endpoint đọc note `MARK` (`find_note` `:75` làm mẫu) và tách bảng |
| Refresh | **CÓ**: `/mr?moi=1` (`jig/git.js:28-29`), nút `Refresh` (git.html:5) |
| Open in GitLab | **CÓ MỘT PHẦN**: Jig có link từng MR (`m.url`, `jig/git.js:44`); nút mở trang MR của nhóm **MỚI** |
| Rỗng / lỗi / thiếu một phần | **CÓ** (Jig mạnh hơn prototype): `jig/git.js:36-42` — `Could not read merge requests.`, `Could not read: <repo>.`, `No GitLab link: …`, `Showing only the latest 100 for: …`, `No open merge requests in <nhóm>.` + Retry/Check again (`trangThaiDs`, `chung.js:15`) |
| Nhiều project trong workspace (FR-135/136) | **CÓ**: gộp danh sách, cột project, lọc project, approve/merge một project mỗi lần (`jig/git.js:7-11`, `:34`) — prototype không có |
| Waiting dùng chung MR | **CÓ**: `/cho-toi` → `cau/waiting.py`, `waiting_on_me`; `window.moMuc` mở hộp approve (`jig/git.js:79`) |
| Tags: kế hoạch, cảnh báo, gõ TAG + mã | **CÓ**: `POST /tag/ke-hoach` (`cau/server.py:247` → `cau/jenkins.py:624 build_tag`), `POST /tag/chay` (`:249` → `:671 run_tag`); UI `jig/git.js:61-68`. Ref từng repo **CÓ** (`veRepo`, `jig/git.js:3`) nhưng prototype bỏ |
| Skeleton, stagger, rời hàng, bump, bulk bar nổi, drawer | **MỚI** (Jig chỉ có câu `Reading GitLab…`) |
| Nhớ tab | **CÓ**: `manCu('mr')` (`chung.js:48`); lọc/tìm **MỚI** |

---

## G. Mô phỏng (Jig thật không làm) và chỗ vênh

**G1. Chỉ là mô phỏng, Jig thật không làm như vậy**
- Toàn bộ `SEED` (MR mẫu, `need`, `threads`, `env`, `envMissing`, `files`, `desc`), `MOCK.people/me` (Khoa Le Van làm «tôi»), avatar chữ cái màu theo tổng mã ký tự.
- `squash: i % 2 === 0`, `delSrc: true` là mặc định giả; thật phải đọc từ MR.
- 4 chặng `build/test/sonar/image` suy từ trạng thái tổng là bịa; thật phải lấy job/stage từ pipeline.
- Hằng thời gian (450/550/650/900/700/220ms) là `JIG.sleep`; thật chờ phản hồi GitLab.
- Merge/close/tag không bao giờ hỏng; câu «Jig stops at the first one that fails» không có nhánh minh hoạ.
- Toast `Would open gitlab.com/…` — thật mở trình duyệt theo `GITLAB_URL` (không phải gitlab.com).
- Danh sách repo Tags của CFM gõ cứng (`cfm-api`, `cfm-web`, `cfm-admin`, `cfm-payment`, `cfm-classsee-adapter`); tag kế tiếp = tăng patch của `MOCK.tag`; cảnh báo `SIT build is older than develop` chọn theo `i % 6 === 4`.
- `STATE` trong bộ nhớ (merged/closed giữ khi đi màn khác) — thật đọc lại GitLab.

**G2. Vênh với GOP-Y-JIG.md / CONTRACT.md**
- §0.4 «mọi thao tác ghi đều có popup xác nhận» và CONTRACT «Thao tác ghi luôn qua `JIG.confirm`»: **Approve một MR và Unapprove không có hộp xác nhận** (`git.js:177-189`, `:248`, drawer `:281`). Chỉ Approve nhiều MR mới hỏi.
- §3 «Cần mới… chọn squash/delete source branch»: prototype làm, nhưng merge nhiều MR áp **một** bộ tuỳ chọn cho tất cả (mặc định squash tắt dù MR bật), trái câu Jig 1.22 «each with its own squash and delete-branch settings».
- §3 «Merge khoá kèm tooltip lý do (draft, conflict, pipeline failed/running, thiếu approval, thread chưa resolve)»: prototype khớp 5 nhóm này nhưng thiếu các lý do GitLab thật mà Jig đã có: `need_rebase`, `blocked_status`, `requested_changes`, `checking/unchecked/preparing/approvals_syncing`, «not allowed for your account» (`quyen_gop`). Comment `git.js:46` «theo đúng thứ tự GitLab báo (Jig: GOP_NGAN)» sai: GitLab trả một giá trị `detailed_merge_status`, không phải chuỗi kiểm theo thứ tự.
- §3 «drawer… cảnh báo env thiếu biến của `jig_mr.py`»: `jig_mr.py` chỉ chạy trong CI và chỉ viết note khi có biến thiếu (hoặc sửa note cũ thành «No new env variables are missing…»); trạng thái info «Every environment has it.» chỉ có khi note đã từng được viết. Callout prototype không nói nguồn (note CI) hay commit đã kiểm.
- Mã xác nhận (Confirmation code / Touch ID) của Jig 1.22 không xuất hiện ở bất kỳ hộp nào của màn GitLab; GOP-Y không nói bỏ. PRD cần chốt giữ hay bỏ.
- Hộp Merge dùng nút primary (xanh); Jig 1.22 dùng `j-nut--nguy` (đỏ) cho Merge. Close MR không có typeToConfirm dù §0.4 chỉ đòi gõ tên env cho restart/xoá/PREPROD/PROD (hợp lệ).

**G3. Prototype tự mâu thuẫn hoặc tụt so với Jig 1.22**
- «Yours» + tip «GitLab does not let you approve your own merge request»: luật `!mine` là giả định; GitLab cho phép tác giả tự duyệt nếu project bật. Jig dùng `user_can_approve` và hiện `Cannot approve`. Thật phải theo `duoc`.
- Nhãn bỏ duyệt không thống nhất: hàng ghi `Approved` (tip «Click to remove your approval»), drawer ghi `Unapprove`.
- `Draft` hiện hai lần trên một hàng (cờ dòng 1 và badge cột Actions), cộng tiêu đề «Draft: …».
- Tìm ở lọc khác Open mà rỗng vẫn hiện câu của lọc (vd «Nothing waits for your approval») kèm nút `Clear search`, không nói «không khớp».
- Không có trạng thái lỗi/thiếu một phần/«latest 100»/«No GitLab link» mà Jig 1.22 đã có — phải giữ.
- Không có link mở từng MR trên GitLab (hàng và drawer); Jig 1.22 có, FR-106 đòi «Open in GitLab» trong hộp MR.
- Không có workspace nhiều project (FR-135/136): không cột/lọc project, không ràng buộc «một project mỗi lần».
- Không có giới hạn 20 cho chọn/approve/merge hàng loạt (Jig `APPROVE_MAX`, `MERGE_MAX`), không có ⌘A; chọn hết gồm cả MR chỉ mergeable (Jig chỉ gồm MR duyệt được).
- `need = 0` (không có luật approval): prototype hiện `n/0` và vạch xanh; Jig hiện chỉ `n`.
- Tags: bỏ ô ref từng repo của 1.22 (dù comment `git.js:286` nói «giữ khả năng của Jig 1.22»); không kiểm `Version must look like v1.2.3.`; không có lỗi hàng (`Commit not found.`, `Repo has no rc-tag yet. Enter a version.`, `<ver> already has a release tag…`) và cảnh báo thật (`Commit already tagged …`, `Not the latest SIT build, the UAT gate may block it`, `SIT build <kq>/still running, the UAT gate will block it`); không có kết quả hỏng từng tag (`Failed tags: n. See the table.`). Câu ghi chú ngắn hơn Jig («…For another commit, enter a ref under the repo name.» bị bỏ). Nút Select all không đổi nhãn khi đã chọn hết.
- Bảng kế hoạch tag không có hàng đầu cột (Jig có `Repo | New tag | Commit | Warnings`).
- Close: hiện cho mọi MR open, không xét quyền (GitLab đòi quyền sửa MR).
