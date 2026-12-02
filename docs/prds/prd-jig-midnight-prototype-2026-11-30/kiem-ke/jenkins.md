# Kiểm kê màn Jenkins — prototype ↔ Jig 1.22.2

Nguồn: `prototype/screens/jenkins.js` (538 dòng, đọc hết), `screens/jenkins.css` (175 dòng, đọc hết), `app.js`, `data.js`, `CONTRACT.md`, `GOP-Y-JIG.md` §0–2.
Viết tắt: **P** = prototype `screens/jenkins.js:dòng`; **PC** = `screens/jenkins.css:dòng`; **J** = Jig `~/projects/phuonglh/factory-agent-jig-ui/cfm-devops-console`.
Màn này còn xuất `JIG.jk` (P:220-236) để màn Waiting (`cho.js`) dùng chung stepper, guard, poller, approve/reject.

---

## A. Bố cục

**Từ trên xuống** (P:243-248):
1. **Page head** (`JIG.pageHead`): huy hiệu logo Jenkins (đĩa tròn nền sáng, app.js:56) · H1 + sub · bên phải: chip live (vòng đếm ngược) · nút `Refresh` · nút primary `Trigger builds`.
2. **Toolbar** `.jk-bar-top`: trái là env tabs (`JIG.envTabs`, chỉ các env của workspace: EduAI = SIT/PT/UAT/PREPROD, CFM = SIT/UAT/PREPROD/PROD), phải là seg chế độ `Latest builds` | `Compare environments` (pill trượt).
3. **Thân** `[data-body]`, tuỳ chế độ:
   - **Latest builds**:
     - Hàng ô đếm `.jk-stats`: lưới `repeat(--n, minmax(0,1fr))`, n = 5 (UAT/PREPROD/PROD) hoặc 4 (SIT/PT, không có ô Waiting).
     - Card `.jk-list`:
       - card-head: H3, badge env (chấm màu env), sub mờ, công tắc `Triggered by me`, ô tìm.
       - Hàng đầu cột.
       - Thanh Sonar `[data-sonarbar]`, chỉ hiện khi có build fail ở SonarQube.
       - Các hàng; ngay dưới một hàng failed có panel Why mở inline.
   - **Compare environments**: card `.jk-cmp` gồm card-head (H3, sub, công tắc `Only differences`, nút primary promote) và ma trận `.jk-mx`.

**Cột bảng Latest builds** (P:285, PC:41):

| # | Đầu cột | Nội dung |
|---|---|---|
| 1 | (trống) | icon trạng thái tròn 18px, hoặc checkbox chọn replay nếu build fail ở Sonar |
| 2 | `Service` (nút sort) | tên service + nhãn nhóm `web`/`api`; dưới: tag ảnh, nút `#id`, dấu `Replayed #n`/`helm only` |
| 3 | `Pipeline` | stepper các stage + dòng ghi chú trạng thái |
| 4 | `Triggered` (nút sort) | avatar + `You`/tên đầu + "x min ago" |
| 5 | `Actions` (căn phải) | nút theo trạng thái |

- `grid-template-columns`: `20px minmax(170px,1fr) minmax(250px,1.1fr) 112px 336px`.
- `@media (max-width:1300px)`: `20px minmax(150px,1fr) 240px 100px 330px`, ô tìm 200px → 160px (PC:153-156).
- Skeleton dùng lưới riêng `20px 1fr 260px 140px 120px` (P:271).

**Ma trận Compare** (PC:126): `minmax(170px,1.1fr) repeat(n, minmax(0,1fr))`, cột `Service` rồi mỗi env một cột; cột env đang chọn tô `surface-2`.

**Drawer, modal:**
- Drawer log: rộng 720, nút `Open in Jenkins` ở đầu (P:168-194).
- Drawer `Trigger builds on ENV`: rộng 760, 2 bước; danh sách `max-height: calc(100vh - 230px)` (P:492-531, PC:139).
  - Bước 1, lưới hàng: `20px minmax(0,1fr) 150px 190px`.
  - Bước 2, lưới bảng plan: `1.2fr 1.6fr 1.4fr`; lưới xác nhận: `1fr 1fr auto auto`.
- Modal kế hoạch Replay: rộng 740 (P:403).
- Modal `guard` (xác nhận ghi): rộng 560 (P:148-165).
- Modal chung: `max-height: 86vh`, cuộn trong; drawer `min(w, 96vw)` (ui.css:129,140).

**Co giãn** (rail 72px, `.view` padding ngang 24px, hàng padding 16px, gap 12px; tính tay, chưa đo trên trình duyệt):
- **1440×900**: vùng nội dung 1320px, lưới hàng còn 1240px.
  - Cột cố định 20+112+336 = 468, phần còn lại 772 chia 1fr : 1.1fr → Service ≈ 368px, Pipeline ≈ 404px.
  - Stepper 8 bước tối đa 8×22 + 7×26 = 358px nên vừa.
- **1180×760** (rơi vào media ≤1300): lưới còn 980px.
  - Cố định 20+240+100+330 = 690 → Service ≈ 290px.
  - Stepper co thanh nối xuống tối thiểu 6px: 8×22 + 7×6 = 218 < 240.
  - card-head `flex-wrap` nên công tắc và ô tìm xuống dòng khi chật.
  - Cột Actions 330px phải chứa `Why failed?` + `Replay, skip Security Scans` + icon: sát mép, cần đo thật.
- Panel Why: lưới `minmax(260px,1fr) minmax(0,1.4fr)`, thụt trái 52px, log trích `max-height: 180px`.

---

## B. Nhãn nguyên văn

### B1. Đầu trang, toolbar, ô đếm, bảng

| Vị trí | Chuỗi | Điều kiện hiện |
|---|---|---|
| H1 | `Jenkins` | luôn |
| Sub | `{project} · builds of the environment you pick` | luôn (EduAI: `eduai-workshop-adlc`, CFM: `classforme`) |
| Chip live, data-tip | `Jig reads build status from Jenkins every 10 s` | luôn |
| Chip live, chữ | `Updated just now · next in {n}s` / `Updated {n}s ago · next in {n}s` | bình thường (< 2 s thì `just now`) |
| Chip live | `… · paused` | có `.backdrop` (modal) đang mở |
| Chip live | `Reading Jenkins…` | đang đọc (busy 350 ms) |
| Nút | `Refresh` · `Trigger builds` | luôn |
| Env tabs, aria-label | `Environment` | luôn |
| Seg chế độ | `Latest builds` · `Compare environments` | luôn |
| Ô đếm | `All builds` · `Running` · `Waiting approval` · `Failed` · `Success` | `Waiting approval` chỉ ở UAT/PREPROD/PROD |
| Ô Waiting, data-tip | `Approve these in Waiting` | như trên |
| Card-head | `Latest builds` · badge `{ENV}` · `one row per service · latest trigger first` | Latest builds |
| Công tắc | `Triggered by me` | Latest builds |
| Ô tìm, placeholder | `Filter services` | Latest builds, drawer Trigger |
| Đầu cột | `Service ↑/↓` · `Pipeline` · `Triggered ↓/↑` · `Actions` | mũi tên chỉ ở cột đang sort |
| Nhãn nhóm | `web` (experiences) / `api` (boundaries) | mỗi hàng |
| Tag, data-tip | `Image tag being built` | mỗi hàng |
| `#id`, data-tip | `Build id — open log` | mỗi hàng; bấm mở drawer log |
| Dấu replay | `Replayed #{prev}`, tip `Cause: Replayed #{prev} · {Security Scans\|SonarQube} disabled` | build tạo bởi Replay |
| Dấu helm | `helm only`, tip `Helm job retriggered from #{prev}` | build tạo bởi Retrigger Helm |
| Checkbox | aria `Select {svc} #{id} for replay`, tip `Select to replay several` | build FAILED tại SonarQube (thay icon trạng thái) |
| Icon trạng thái, aria-label | `Running` · `Waiting` · `Failed` · `Rejected` · `Success` | theo trạng thái |
| Bước stepper, data-tip | `{Step} · {done\|running\|waiting\|failed\|skipped\|reused from previous build\|rejected\|not started}` | mỗi bước |
| Ghi chú running | `Step {i}/{n} · {Step} · {m:ss}` | running (n không đếm bước `na`) |
| Ghi chú waiting | badge `Waiting approval` + `{x min ago}` | waiting |
| Ghi chú failed | `Failed at {Step} · {m:ss}` | failed |
| Ghi chú rejected | `Rejected by {name}` (Waiting thêm ` — “{reason}”`) | rejected |
| Ghi chú success | `Deployed · {m:ss}` | success |
| Avatar, data-tip | `{full name}` | mỗi hàng; dưới là `You` hoặc tên đầu, rồi `x min ago` |

### B2. Nút trên hàng (P:308-321)

| Trạng thái | Nút (nhãn · tip) |
|---|---|
| failed | `Why failed?` (aria-expanded) · nút sửa (dưới) · icon `Open in Jenkins` |
| failed tại SonarQube | `Replay, skip Security Scans` (api) / `Replay, skip SonarQube` (web) · tip `Jenkins Replay: same parameters, {X} stage disabled` |
| failed tại Helm Deploy | `Retrigger Helm` (logo Helm) · tip `Run only the Helm deploy job again, same image` |
| failed ở bước khác | `Rebuild` |
| rejected | `Rebuild` · icon log · icon `Open in Jenkins` |
| waiting | link `Review in Waiting` (→ `#cho/jenkins`) · icon log · icon `Open in Jenkins` |
| running / success | icon log (tip `Live log` / `Log`) · icon `Open in Jenkins` |

Hàng failed **không có** icon log riêng: log nằm trong panel Why (`Full log`) và ở nút `#id`.

### B3. Thanh Sonar, panel Why, câu rỗng

| Vị trí | Chuỗi | Điều kiện hiện |
|---|---|---|
| Thanh Sonar | `{n} build(s) failed at SonarQube` + `· rebuilding will not help, the code is the same. Replay them with the scan stage disabled.` | ≥ 1 build hiện ra fail ở Sonar |
| Thanh Sonar, nút | `Select all {n}` / `Clear` · `Replay {k} selected…` | nút Replay disabled khi k = 0 |
| Why, đầu | `Failed at {Step}` (icon của step) | mở Why |
| Why, nội dung | dòng nguyên nhân (đậm) + gạch đầu dòng + gợi ý + log trích (dòng lỗi tô đỏ) | như trên |
| Why, gợi ý Sonar | `Rebuilding fails the same way: the code has not changed. Replay reruns #{id} with its parameters and the {X} stage disabled — the commit then skips the Quality Gate.` | fail ở Sonar |
| Why, gợi ý Helm | `Retrigger Helm deploys the same image again — no rebuild. Check the image exists in ECR first.` | fail ở Helm |
| Why, gợi ý khác | `Fix the code and push, or rebuild if the failure is flaky.` | các bước còn lại |
| Why, nút | `Copy error` · `Full log` | luôn |
| Rỗng | `No builds match.` / `No builds match — you have not triggered any here.` + nút `Clear filters` | lọc ra 0 hàng (có `Triggered by me` thì câu sau) |

### B4. Kế hoạch Replay và guard (P:394-420, 148-165)

| Vị trí | Chuỗi |
|---|---|
| Title kế hoạch | `Replay plan · {n} build(s) on {ENV}` |
| Lead | `Jenkins Replay reruns each build with its exact parameters and an edited pipeline script. The job has no parameter to skip scans, and a plain rebuild fails the same way. Nothing is sent yet.` |
| Mỗi build | `{svc}` `#{id}` badge `FAILED at SonarQube` · `→ expected #{(newer\|\|id)+1}` |
| Mỗi build | `Disable` + chip gạch ngang `Security Scans` hoặc `SonarQube` + `Node pipeline · SonarQube and Trivy run in parallel inside` / `static web pipeline` |
| Mỗi build | diff script: dòng `+    when { expression { false } }` trên nền xanh |
| Cảnh báo build mới hơn | `Job already has a newer build #{newer}. Replay reruns the old parameters of #{id} but checks out the current HEAD of the branch.` (chỉ khi `j.newer`) |
| Callout | `These commits skip the Quality Gate. Their image or artifact goes on to {ENV} without passing SonarQube.` |
| Callout, thêm cho web | `Static web: a SUCCESS build caches the artifact, so later builds of the same commit — UAT included — reuse it and skip Sonar too.` |
| Nút | `Cancel` · `Approve replay…` / `Approve replay of {n}…` (primary) |
| Guard, title / confirm | `Replay {n} build(s) on {ENV}` / `Replay {n}` |
| Guard, body | `POST {build}/replay/run for:` + danh sách `{svc} #{id} — skip {X}` + `Runs without the SonarQube Quality Gate. This cannot be undone.` |
| Guard Helm | title `Retrigger Helm {svc} #{id} on {ENV}`, confirm `Retrigger Helm`, body `Starts a new build of {svc} [tag] running only the Helm Deploy job with the same image. Earlier stages are reused.` |
| Guard Rebuild | title `Rebuild {svc} #{id} on {ENV}`, confirm `Rebuild`, body `Starts a new build of {svc} [tag] from Checkout with the same parameters.` |

Các ô của guard:
- Callout đỏ `PRODUCTION · Jenkins PROD`: chỉ khi env là PROD.
- Ô lý do `Reason (kept in Jig Activity; Jenkins does not record it)`, maxlength 200: chỉ khi `reason:true`. Màn Jenkins không bật, Waiting dùng khi Reject.
- `Type {ENV} to confirm`: chỉ khi PREPROD/PROD (`HIGH`). typeToConfirm = tên env.
- `Confirmation code` (password): luôn có, kèm `<small>Prototype: any 4+ characters`.
- Nút: `Cancel` và nút confirm `kind: ok` (xanh). Màn Jenkins không gọi guard với `danger`.
- Enter = bấm confirm khi nút đã bật.

### B5. Drawer log, drawer Trigger, Compare

| Vị trí | Chuỗi |
|---|---|
| Drawer log | title `{svc} #{id}`, sub `{ENV} · {tag} · triggered by {name}`, nút `Open in Jenkins`, nút đóng aria `Close` |
| Dòng log | `[Pipeline] stage { ({Step}) }` · `{Step} finished in {dur}s` · `{Step} running…` · `Stage "{Step}" skipped due to when conditional (Replayed #{n})` · `Reused from #{n}` · `Deploy {svc} {tag} to {ENV}? — Proceed or Abort` · khi xong `— {STATUS} —` |
| Drawer Trigger | title `Trigger builds on {ENV}` (env tô màu), sub `Pick services and tags. Nothing is sent to Jenkins until you confirm.` / `Promote the tags running on {SRC}` |
| Bước 1 | `Filter services` · `Select all` · `Clear` · mỗi hàng `now {tag}` + select tag · `{n} selected` · `Check gate and build plan` (disabled khi 0) |
| Bước 2, đang chạy | `Checking gate for {n} service(s) against GitLab…` + skeleton |
| Bước 2, xong | `Gate passed for {n}. Review the plan, then type the env name and your code.` |
| Bước 2, bảng | `Repo` · `Param` (`IMAGE_TAG={tag}`) · `Warnings` (`Tag already on {ENV} — rebuilds the same image` / `—`) |
| Bước 2, xác nhận | callout `PRODUCTION · Jenkins PROD` (PROD) · `Environment name` (placeholder `{ENV}`) · `Confirmation code` · `Back` · `Trigger {n}` (danger) · `Prototype: type {ENV} and any 4+ characters.` · lúc gửi `Triggering…` |
| Compare | `Compare environments` · `latest build tag per env · highlighted when it differs from the env on its left` · `Only differences` |
| Compare, nút | `Trigger {n} where {ENV} differs from {SRC}` / `Pick a later env to promote` + tip `{ENV} is the first env — nothing to promote from` |
| Compare, ô | tip `{ENV} · #{id} · {status}` |
| Compare, rỗng | `All environments run the same tags.` |

### B6. Toast

| Chuỗi | Kiểu |
|---|---|
| `Replayed {svc} #{n}, … · {SonarQube\|scan stages\|Security Scans} skipped` | ok |
| `{Retrigger Helm\|Rebuild} started · {svc} #{n}` | ok |
| `Triggered {n} build(s) on {ENV}` | ok |
| `Error copied: <code>{cause}</code>` | ok |
| `Opening <code>https://jenkins.{ws}.internal/job/{ENV}/job/{svc}/{id}/</code>` | info |

Toast khi đọc lại, tối đa 3 cái, thừa thì `{k} more builds changed` (info):
- `{svc} #{id} is waiting for approval` (warn)
- `{svc} #{id} deployed to {ENV}` (ok)
- `{svc} #{id} failed at {Step}` (err)
- `{svc} #{id} was rejected` (warn)
- `{svc} #{id} is running again` (info)

---

## C. Tập giá trị và hằng số

**Trạng thái build** (P:139-145, PC:46-54, 484):

| Trạng thái | Icon | Nền hàng | Ô đếm | Chấm Compare |
|---|---|---|---|---|
| `running` | spinner | gradient `--run` 7% | Running | `run` |
| `waiting` | hourglass vàng | gradient `--warn` 6% | Waiting approval | `warn` |
| `failed` | ✕ đỏ có glow | gradient `--err` 6% | Failed | `err` |
| `rejected` | ⊗ xám | không | **gộp vào Failed** | không màu |
| `success` | ✓ xanh | không | Success | `ok` |

**Trạng thái bước** (PC:68-79): `todo` (mờ, xám), `run` (viền run, vòng quay, scale 1.12), `done` (xanh), `wait` (vàng, nhịp đập), `fail` (đỏ có glow), `rej` (xám), `skip` (viền đứt, gạch chéo), `reuse` (viền xanh nhạt, mờ 0.6), `na` (ẩn khỏi stepper).
- Thanh nối `on` (xanh) khi bước trước là done/reuse/skip.
- Thanh `flow` (shimmer) khi bước sau đang chạy.

**Pipeline 8 bước** (P:7-16), tên · thời lượng mô phỏng:
1. Checkout · 4 s
2. Build · 9 s
3. Unit Test · 7 s
4. SonarQube · 7 s
5. Security Scans · 6 s
6. Docker Push · 5 s
7. Approval · 0 s
8. Helm Deploy · 9 s

Approval đứng ngay trước Helm Deploy. Icon: Checkout = logo GitLab, SonarQube = logo Sonar, Helm Deploy = logo Helm.

**Env:**
- `APPR = {UAT, PREPROD, PROD}`: có bước Approval. SIT/PT đánh `na` cho bước Approval, không có ô Waiting, không có build waiting/rejected.
- `HIGH = {PREPROD, PROD}`: guard bắt gõ tên env.
- PROD: callout `PRODUCTION · Jenkins PROD`; cả app viền đỏ (`body.prod`).

**Chu kỳ và thời gian:**
- Poll trạng thái 10 s (P:466). Waiting dùng chính poller này với 30 s.
- Chip vẽ lại mỗi 1 s; lượt đọc giả 350 ms.
- Chữ "x min ago" làm mới mỗi 30 s (P:534).
- Skeleton khi đổi env 420–680 ms (P:265). Kiểm gate giả 900 ms, Trigger giả 700 ms.
- Toast sống 3,2 s. Log live thêm 1 dòng/giây.
- Ngưỡng `JIG.ago`: < 1 phút `just now`, < 60 `N min ago`, < 24 h `N h ago`, rồi `N d ago`.
- Không có ngưỡng "warn sau bao lâu" cho build chạy lâu hay chờ duyệt lâu.

**Sort** (P:242, 293, 306):
- Mặc định `{k:'at', dir:-1}`: lần trigger mới nhất lên đầu.
- Bấm `Service`: lần đầu A→Z, bấm lại đảo. Bấm `Triggered`: lần đầu mới→cũ, bấm lại đảo.
- **Không** ghim build running lên đầu, không có cột hay sort theo Duration.
- Sau Replay / Trigger / Rerun thì về mặc định và filter về `all`.

**Lọc:**
- Ô đếm: `all`, hoặc theo trạng thái; `failed` gồm cả rejected.
- `Triggered by me`: so `handle` với `MOCK.me`.
- Ô tìm: `svc.includes(q.toLowerCase())`. Số trên ô đếm theo mine + tìm, không theo ô đang chọn.

**Nhận diện bước hỏng** (P:115-121): `failStep` = bước có `st:'fail'`. Mock không đọc log; luật thật theo GOP-Y §2:
- Sonar: log có `Quality Gate failed` hoặc `sonarScan: expected a non-empty readable LCOV report`.
- Helm: stage Helm Deploy hỏng.
- `canReplay` = failed và bước hỏng là `sonar`. Build đang chạy không replay được.
- Bỏ stage: pipeline Node (`api`) tắt `Security Scans` (Sonar + Trivy song song); static web (`web`) chỉ tắt `SonarQube`, Trivy vẫn chạy (P:435).

**Loại nguyên nhân WHY** (P:25-38) và nút gợi ý:

| Khoá | Nguyên nhân (một dòng) | Nút |
|---|---|---|
| `lcov` (sonar, id lẻ) | `sonarScan: expected a non-empty readable LCOV report` | Replay, skip … |
| `sonar` | `SonarQube Quality Gate failed` | Replay, skip … |
| `helm` | `helm upgrade timed out: pods not ready` (ImagePullBackOff) | Retrigger Helm |
| `test` | `3 unit tests failed` | Rebuild |
| `scan` | `Trivy found 2 HIGH vulnerabilities` | Rebuild |
| `build` (mặc định) | `TypeScript compile error` | Rebuild |

**Số mặc định:**
- Mỗi service một hàng. Kịch bản mock: EduAI 18 service, CFM 8 service (`cfm-gateway` … `cfm-admin-web`).
- Mock sinh 2–3 build running, 2–3 waiting, 3 failed (sonar, helm, sonar), thêm test + rejected khi ≥ 12 service.
- Khoảng 1/3 build là của "tôi"; khoảng 65% giữ tag của env trước.
- Không có trần số build replay hay trigger một lần (Jig: `REPO_MAX = 20`, `APPROVE_MAX = 20`).

---

## D. Luồng và trạng thái

1. **Mở màn / đổi env:**
   - Env của workspace không chứa `JIG.env` thì về env đầu.
   - Body hiện skeleton (5 hoặc 4 ô đếm, 7 hàng) 420–680 ms, rồi vẽ có stagger.
   - Đổi env: `S.open` (panel Why đang mở) bị xoá, ảnh chụp trạng thái chụp lại, poller reset. `rsel` không xoá mà tự lọc ở thanh Sonar.
2. **Refresh**: `poll.now()` → chip `Reading Jenkins…` 350 ms → `softRefresh`.
3. **Tự đọc 10 s** (`softRefresh`, P:449-465):
   - So trạng thái với lần đọc trước; hàng đổi trạng thái nháy `jk-flash`, kèm toast (tối đa 3 + "more").
   - Số trên ô đếm đổi thì nhảy `jk-pop`.
   - Chuột **trong vùng hàng** (`[data-rows]:hover`): thay từng hàng tại chỗ, giữ thứ tự; chuột rời thì xếp lại (một lần `mouseleave`).
   - Ở Compare: không vẽ lại khi chuột trên ma trận.
   - **Tạm dừng** khi modal (`.backdrop`) mở; drawer không làm dừng. Dừng hẳn khi rời màn.
4. **Đồng hồ**: mỗi giây chỉ sửa `m:ss` của build running (`tickRow`). Stepper và ghi chú bước chỉ đổi ở lượt đọc 10 s.
5. **Ô đếm**: bấm thì lọc (`aria-pressed`). Bấm ô `Waiting approval` thì sang `#cho/jenkins`, không lọc.
6. **Why failed?**: bật/tắt panel inline dưới hàng; nhiều panel mở cùng lúc được. `Copy error` chép một dòng nguyên nhân. `Full log` mở drawer log.
7. **Replay bỏ Sonar**, hai bước:
   - Từ nút trên hàng, hoặc tick nhiều hàng rồi `Replay {k} selected…`.
   - **Kế hoạch** (modal, chưa gửi gì): stage bị tắt, diff script, dự kiến số build `#n`, cảnh báo Quality Gate, cảnh báo cache cho web, cảnh báo đã có build mới hơn.
   - **Duyệt** (guard): luôn cần mã xác nhận; PREPROD/PROD gõ thêm tên env.
   - Kết quả: mỗi build replay đè hàng cũ bằng build mới `running`. Bước Sonar (và Security Scans với api) là `skip`, hàng có dấu `Replayed #prev` và hiệu ứng `jk-new`. Bỏ chọn, sort về mặc định, toast.
8. **Retrigger Helm**: guard → build mới, mọi bước trước Helm là `reuse`, chạy từ Helm, dấu `helm only`.
9. **Rebuild** (failed khác Sonar/Helm, hoặc rejected): guard → build mới chạy từ Checkout, cùng tag.
10. **Trigger builds** (drawer):
    - Bước 1: tick service, chọn tag. Danh sách tag là tập tag đang có ở các env của service đó.
    - Bước 2: kiểm gate (giả, luôn qua) → bảng plan → gõ đúng tên env (**mọi env**, kể cả SIT) và mã ≥ 4 ký tự.
    - Bấm `Trigger {n}`: `Triggering…` 700 ms, đóng drawer, về Latest builds, toast. `Back` về bước 1 và giữ lựa chọn.
11. **Compare**:
    - Ô tô vàng khi tag khác env **ngay bên trái**. `Only differences` ẩn hàng không lệch.
    - Nút promote mở drawer Trigger dựng sẵn các service lệch giữa env đang chọn và env trước nó, với tag của env trước.
    - Env đầu tiên: nút disabled kèm tip.
12. **Drawer log**: in các stage đã qua. Build running thì thêm 1 dòng/giây tới khi xong, rồi in log lỗi (nếu fail) và `— STATUS —`. Esc hoặc bấm nền để đóng.
13. **Disabled kèm lý do:**
    - `Replay … selected…` khi chưa tick.
    - `Check gate and build plan` khi 0 service.
    - Nút confirm guard tới khi đủ mã (và tên env với PREPROD/PROD).
    - `Trigger {n}` tới khi đúng env và đủ mã.
    - Nút promote ở env đầu (tip `… nothing to promote from`).
14. **Phím:**
    - Trên màn: Enter trong guard và ô mã Trigger để gửi; Esc đóng modal/drawer.
    - Toàn app: ⌘1 Jenkins, ⌘⇧P Find. Không có ↑/↓, Enter, `s` trên bảng.
15. **Nhớ** (localStorage, tiền tố `jigp-`):
    - `env` (chung các màn), `jk-mode` (builds/compare), `jk-mine`, `jk-sort`.
    - Không nhớ ô đang lọc, ô tìm, Only differences, panel đang mở. Hash chỉ dùng `#jenkins`; ô Waiting dẫn `#cho/jenkins`.
16. **Lỗi**: prototype không có trạng thái lỗi đọc Jenkins, mất kết nối, thiếu token, hay env không có job.

---

## E. Animation

| Class / keyframes | Thời lượng | Khi nào |
|---|---|---|
| `.stagger>*` → `rowIn` | 320 ms, trễ 28 ms × i | ô đếm, hàng, hàng ma trận khi vẽ có `anim` (mở màn, đổi env, đổi chế độ, bấm ô đếm) |
| `.skel` → `shimmer` | 1,3 s vô hạn | skeleton đổi env, bước kiểm gate |
| `.jk-pop` → `jkPop` | 450 ms spring, scale 1.25 | số trên ô đếm đổi |
| `.jk-flash` → `jkFlash` | 1,4 s, nền accent-soft → trong | hàng đổi trạng thái lúc đọc lại |
| `.jk-new` → `jkNew` | 1,4 s, trượt từ −10px + viền trái accent | hàng build mới (Trigger, Replay, Helm, Rebuild) |
| `.jk-why` → `jkOpen` | 320 ms, `grid-template-rows` 0fr→1fr | mở panel Why |
| `.jk-step.s-run::before` → `spin` | 1 s vô hạn | bước đang chạy |
| `.jk-step.s-wait` → `jkBeat` | 1,6 s vô hạn | bước Approval đang chờ |
| `.jk-bar.flow` → `shimmer` | 1 s vô hạn | thanh nối vào bước đang chạy |
| `.jk-step` transition | 320 ms (màu, bóng, scale spring) | bước đổi trạng thái |
| `.jk-ring .fg` | `stroke-dashoffset` 1 s linear | vòng đếm ngược của chip live |
| `.jk-live.busy .jk-ring` → `spin` | 0,8 s | đang đọc |
| `.jk-stat:hover` | 200 ms spring, `translateY(-1px)` | rê chuột lên ô đếm |
| `.jk-sonarbar` → `rowIn` | 320 ms | thanh Sonar hiện |
| Chung (ui.css) | modal `pop` 320 ms · drawer `slideIn` 320 ms · toast `toastIn` 320 ms · view `viewIn` 320 ms · pill env và seg trượt | mở và đóng |

Reduced motion: ui.css ép mọi animation và transition xuống 1 ms (ui.css:15).

---

## F. Đối chiếu Jig 1.22.2

| Khả năng (D) | Jig 1.22.2 |
|---|---|
| Thanh env, danh sách một env | **CÓ**: `lamThanhEnv` `cau/trang/chung.js:95`; `cau/trang/jenkins.js:19`; lọc `dsMot` `jenkins.js:213`. Cầu đọc mọi env một lượt: `jenkins_cfm.py:152-179` `table()`. Đổi env không gọi lại Jenkins (khác prototype: prototype có skeleton 420–680 ms) |
| Sort theo lần trigger mới nhất | **CÓ**: `jkSx` `jenkins.js:217` (mặc định `bat` giảm dần, **BUILDING luôn trên cùng**, thêm sort `Duration`). Prototype không ghim running, không có Duration: phải chốt bên nào |
| Ô đếm bấm để lọc | **CÓ MỘT PHẦN**: chip `running` / `not passed` / `succeeded` `jenkins.js:237`, không bấm được, không có All, không có Waiting |
| Triggered by me | **CÓ**: nút `jenkins.js:222,235`; `/toi` `cau/server.py:148` → `cau/jenkins.py:104` → `jenkins_cfm.py:142` (`/me/api/json` mỗi cụm). Prototype là công tắc; Jig là nút có số đếm |
| Ô `Filter services` | **MỚI** |
| Tag, `#id`, người trigger, "x ago" | **CÓ**: `jenkins_cfm.py:173-178` (`sha`=IMAGE_TAG, `rc`, `luc`, `started_by` `:129`); `jenkins.js:247` (tag = `rc‖sha`, `#số` là link sang Jenkins; nút `Why?` `:251`). Khác: prototype `#id` mở drawer log. `jkRel` `jenkins.js:207` quá 24 h hiện ngày giờ, prototype hiện `N d ago` |
| Avatar, `You` | **CÓ**: `jkAi` `jenkins.js:227` (chữ `you`; máy hiện ⎇/⏱/↳ cho Git push, timer, upstream; prototype không có loại "máy") |
| Stepper mọi hàng, `Step i/n · {Step} · m:ss` | **MỚI**. Stage chỉ đọc cho một build lúc mở: `build_view` `jenkins_cfm.py:410-420` (wfapi/describe). `table()` không đọc stage (`jenkins_cfm.py:156`). Jig có `running N min` và `~N min left` + thanh tiến độ theo `estimatedDuration` `jenkins.js:264-266` (`capNhatGio` `:265`); prototype không có |
| Nhãn `Waiting approval` + `Review in Waiting`; approve dời sang Waiting | **MỚI**. Jig 1.22 duyệt ngay trên trang Jenkins: `#cho` `cau/trang/jenkins.html:6`, `veCho` `jenkins.js:84`, `/duyet`, `/duyet/nhieu`, `/duyet/tu-choi` `server.py:354-358` → `cau/jenkins.py:222,238,253`. Waiting (`cau/trang/cho.js:55`) chỉ đọc `/cho-duyet` |
| Ẩn Waiting ở SIT/PT | **MỚI**. Jig: `NOT_APPROVABLE = {"DEV","SIT"}` `du_an.py:26`, **PT vẫn duyệt được**, gate PT dùng image_tag `cau/jenkins.py:117` |
| Why failed? | **CÓ MỘT PHẦN**: `why_failed` `cau/jenkins.py:444-451` (stage hỏng đầu + 40 dòng log cuối, đánh dấu `ERROR_LINE` `:440`), mở trong dialog `#bx` qua `xemBuild` `jenkins.js:120`, `buildKhoi` `:96-104`; có `Open in Jenkins` và `Ask Claude about this failure` `:103`. Thiếu: panel inline, một dòng nguyên nhân, gạch đầu dòng, gợi ý theo loại, `Copy error` |
| Nhận diện hỏng ở SonarQube / Helm | **MỚI** (chưa có regex Quality Gate/LCOV/helm timeout) |
| Replay bỏ Security Scans (một hay nhiều) | **MỚI**. `bo-skill/jenkins/scripts/jenkins.py` không có lệnh replay (`cmd_*` `:436-727`). Khuôn kế hoạch → duyệt dùng lại `owner.Plans` `cau/jenkins.py:36`, `PLAN_TTL = 600` `cau/config.py:17`, `codes.check_code` `:226` |
| Retrigger Helm | **MỚI** (không có endpoint, chưa rõ "Helm job" là job riêng hay stage) |
| Rebuild một chạm | **MỚI**. Gần nhất: kế hoạch Trigger cùng tag, `/ke-hoach` `server.py:243` → `build_plan` `cau/jenkins.py:472` |
| Drawer log, log chảy live | **CÓ MỘT PHẦN**: `/log` `server.py:181` → `view_log` `cau/jenkins.py:433` (150 dòng cuối, `--errors`). Theo dõi build vừa trigger có poll `/build` `jenkins.js:114` (`tbDoc`). Log live từng dòng: **MỚI** |
| Open in Jenkins | **CÓ**: link `x.url` `jenkins.js:247`, `…/console` `:103` |
| Tự đọc 10 s | **CÓ MỘT PHẦN**: 15 s khi có BUILDING hoặc vừa trigger, 60 s khi không, dừng khi ẩn, `jenkins.js:268-273`. Cầu đệm `/bang` 30 s `cau/jenkins.py:100`. 10 s cố định thì phải hạ đệm hoặc gọi `?moi=1` (PRD §6: tối đa 2 lời gọi/phút/thư mục) |
| Chip live vòng đếm | **CÓ**: `jkSong` / `jkDh` `jenkins.js:221`, `veSongBang` `:269` (`Updated … · next read in N s`). Khác chữ (`next in`); trạng thái `paused` khi modal mở và `Reading Jenkins…`: **MỚI** |
| Giữ vị trí hàng khi chuột trong bảng | **CÓ**: `pointerenter/leave` `jenkins.js:225`, giữ thứ tự `:244`, câu `A build just finished. Rows keep their place…` `:255`; giữ cả khi focus bàn phím (`jkPhim.trong()`) |
| Hàng đổi trạng thái nháy + báo | **CÓ MỘT PHẦN**: `jkSang` `jenkins.js:259` (ô sáng lần lượt 40 ms theo màu kết quả, vẽ ✓/✕ `:230`); `role=status` `repo #n on E: KQ` `:239`; thông báo macOS cho build trigger từ Jig `:113`. Toast hiện ra trên màn: **MỚI** |
| Tô build mới | **CÓ khác luật**: Jig tô mọi build bắt đầu trong 30 phút + chip `new` `jenkins.js:246`; prototype chỉ `jk-new` cho build vừa tạo từ Jig |
| Compare environments | **CÓ**: ma trận `#bang-tt` `jenkins.html:10`, nút `jkSo` (`Back to {E}`) `jenkins.js:222,233`, promote `#bang-chon` `jenkins.html:8` (`Trigger repos where PT differs from SIT`). `Only differences`: **MỚI**. Luật tô khác (xem G) |
| Trigger theo kế hoạch | **CÓ**: form `jenkins.html:14-31`, `/ke-hoach` `server.py:243` → `build_plan` `cau/jenkins.py:472`, `/chay` `server.py:245` → `begin` `:700`; gõ tên env cho mọi env + mã `jenkins.js:35-38`; `PRODUCTION · Jenkins PROD` `jenkins.html:26`; cảnh báo trùng `already SUCCESS on {env}` `jenkins.js:32`; plan hết hạn 10 phút |
| Mã xác nhận, gõ tên env | **CÓ**: `codes.check_code` (`cau/jenkins.py:226,244,258`). Với Replay/Helm/Rebuild ở PREPROD/PROD: **MỚI** ở cầu |
| PROD ghi được, không theo vai | **CÓ MỘT PHẦN**: còn `role.prod_gate` `cau/jenkins.py:200`, `cau/role.py:125`, `role.refuse_prod` `server.py:240` (phiên PROD). GOP-Y §0.4 và §7 bỏ vai: phải gỡ |
| Cụm NON-PROD / PROD theo env | **CÓ**: `to_chuc.cluster` `jenkins_cfm.py:159`, `jenkins_of` `:85`, `cluster_of_url` `:95`, `clusters()` `cau/jenkins.py:85`. URL từ Setup › General: **MỚI** |
| Workspace nhiều Project (cột Project) | **CÓ** `jenkins.js:240`; prototype không có cột này |
| Repo không có build ở env | **CÓ** `{n} repos have no build on {E}: …` `jenkins.js:252`; prototype không có |
| Phím ↑/↓, Enter, `s` | **CÓ** `phimBang` `chung.js:186`, `jenkins.js:279-284` (`jkPhim` `:282`); prototype không có |
| Nhớ chế độ, sort, mine | **CÓ khác chỗ lưu**: Jig `sessionStorage 'jig-jk-xem'` `jenkins.js:205-206` (theo cửa sổ, PRD FR-160); prototype localStorage (nhớ qua lần mở) |
| Activity cho mọi lệnh ghi | **CÓ**: `activity.log_action` `cau/jenkins.py:207`. Replay/Helm/Rebuild phải ghi; prototype không thể hiện |

---

## G. Chỉ là mô phỏng, và chỗ vênh

**Jig thật KHÔNG làm:**
- Toàn bộ `seedData` (rng/hash, kịch bản run/wait/fail, ~1/3 là của tôi, 65% giữ tag env trước), `tick()` mỗi giây làm build tự tiến, `failAt` cho một build cố ý hỏng ở Sonar, `CFM_SVC` đặt tạm.
- Mọi `JIG.sleep`: skeleton 420–680 ms, busy 350 ms, kiểm gate 900 ms, Trigger 700 ms.
- Gate luôn "passed" trong mock.
- Dòng log ngẫu nhiên (`Uploading layer sha256:…`), `WHY` cố định, chọn `lcov` theo `id` lẻ, `j.newer` ngẫu nhiên.
- `openJenkins` chỉ hiện toast `Opening …` với URL bịa `https://jenkins.{ws}.internal/…`: Jig thật phải mở link thật.
- `<small>Prototype: any 4+ characters` và `Prototype: type {ENV} and any 4+ characters.`: mã thật kiểm ở cầu.
- Số build replay dự kiến `(newer||id)+1`: thật phải lấy `nextBuildNumber`.
- Lý do reject in vào `note` của job: Jenkins không lưu, chỉ Activity lưu.
- Đổi env có skeleton: Jig không gọi lại Jenkins khi đổi env, nên không cần skeleton (chỉ khi lần đọc đầu).

**Vênh với GOP-Y, PRD, Jig, hoặc tự mâu thuẫn:**
1. **PT có Approval ở Jig 1.22** (`NOT_APPROVABLE = {DEV, SIT}`, `du_an.py:26`), còn GOP-Y và prototype nói SIT/PT không có. Cần xác nhận pipeline PT thật trước khi ẩn ô Waiting ở PT.
2. **Chuyển duyệt sang Waiting** trái FR-159 của PRD 27/11 («*Builds awaiting approval* không lọc theo env», nằm ở trang Jenkins). PRD mới phải thay FR này.
3. **Chu kỳ 10 s cố định** (GOP-Y) khác FR-161 (15/60 s thích ứng), và đụng đệm cầu 30 s. Prototype cũng không dừng khi cửa sổ ẩn (Jig có dừng).
4. **Sort**: prototype không ghim BUILDING lên trên và bỏ cột Duration, `~N min left`, thanh tiến độ ước lượng của FR-160. Cần chốt bỏ hay giữ.
5. **Chuyển động** trái PRD §6 (không shimmer, không hoạt ảnh vô hạn trừ vòng quay của việc đang chạy): prototype dùng shimmer ở skeleton và `jk-bar.flow`, nhịp đập vô hạn `jkBeat`, nháy cả hàng `jkFlash` thay vì ô sáng lần lượt.
6. **SIT trong drawer Trigger**: prototype cho chọn tag và chạy "gate" ở SIT. Jig thật: `SIT has no gate: building HEAD main` và SIT không nhận ref (`cau/jenkins.py:487-490`). Drawer cũng thiếu các phần của Jig: `Advanced: set params instead of the gate` (`jenkins.html:18`), `Notify me when a build finishes`, khối Builds/Log theo dõi lô.
7. **Tab History** (Activity log, Trigger batches, `jenkins.html:36-42`) và **Ask Claude** trong Why không có trong prototype, dù GOP-Y chỉ nói "Giữ các tính năng 1.22: Triggered by me, Compare, trigger theo kế hoạch". Cần hỏi: bỏ hay giữ.
8. **Compare**: prototype tô khi khác env **bên trái liền kề**; FR-162 và Jig: «vạch xanh khi tag env sau khác env đầu». Prototype có seg chế độ riêng; Jig là nút `Compare environments` / `Back to {E}` và câu `Comparing all environments…`.
9. **Guard**: GOP-Y §0.4 nói "Thao tác nguy hiểm (restart, xoá, PREPROD/PROD) phải gõ tên env", prototype khớp ở PREPROD/PROD. Nhưng:
   - Nút confirm luôn xanh (`ok`), kể cả PROD; drawer Trigger thì dùng `danger`.
   - Drawer Trigger bắt gõ env ở mọi env, còn Replay/Helm/Rebuild ở SIT/UAT chỉ cần mã: hai luật trên một màn.
10. **Ô đếm `Failed` gộp rejected**, nhưng hàng rejected có icon xám và không có Why. Lọc Failed ra cả hàng không "fail".
11. **Hàng failed không có icon Log riêng** (các trạng thái khác đều có); log chỉ vào qua `#id` hoặc `Full log`.
12. **Retrigger Helm** chưa định nghĩa ở Jenkins thật: mock coi như build mới có các bước trước là `reuse`, chạy từ Helm, nhưng GOP-Y nói "Helm job", tức có thể là job riêng. Cần đặc tả.
13. **Poller tạm dừng chỉ khi modal mở**: drawer Trigger/log không làm dừng, và đọc lại có thể vẽ lại hàng sau drawer. `rsel` không xoá khi đổi env (tự lọc ở `sonarBar`).
14. **Thiếu so với Jig**: cột Project (workspace nhiều Project), dòng `N repos have no build on E`, mọi trạng thái lỗi (không đọc được Jenkins, thiếu token, cụm PROD chưa đặt URL), phím ↑/↓/Enter/`s`, loại người trigger "Git push/timer/upstream".
15. **Lưu trạng thái**: prototype dùng localStorage (`jk-mode`, `jk-sort`, `jk-mine`); FR-160/162 chốt sessionStorage theo cửa sổ.
16. **CSS chết**: `.jk-appr`, `.jk-arow`, `.jk-appr-empty`, `.jk-id-t` (PC:29-35, 59) là phần duyệt cũ, không còn dùng trên màn này. Không đưa vào PRD.
17. Badge `Prototype · mock data` không nằm trong `jenkins.js`/`jenkins.css` (nếu có thì ở khung chung, không thuộc màn này).
