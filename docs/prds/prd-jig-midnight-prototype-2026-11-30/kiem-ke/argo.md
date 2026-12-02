# Kiểm kê màn Argo CD của prototype (để viết PRD "map 1:1")

Nguồn: `prototype/screens/argo.js` (558 dòng), `screens/argo.css` (192 dòng), `app.js`, `ui.css`, `theme/midnight.css`, `GOP-Y-JIG.md` §0, §4, bảng chốt. Đối chiếu với Jig 1.22.2 (`factory-agent-jig-ui/cfm-devops-console`, chỉ đọc) và PRD `prd-jig-jenkins-argo-mot-env-2026-11-27` (FR-163 đến FR-166).
Viết tắt: `aj` = `screens/argo.js`, `ac` = `screens/argo.css`, J = gốc Jig 1.22.

---

## A. Bố cục

### A1. Các vùng từ trên xuống (aj:97-112)
1. **Page head** (`JIG.pageHead`): logo Argo 24px trong `.brand-badge`, h1, đoạn sub. Bên phải có chip token `.ag-token` (chấm xanh + chữ) và nút `Refresh` (icon refresh).
2. **Thanh env** `.ag-bar`: bên trái là `JIG.envTabs` (seg có viên trượt `.pill`, chấm màu env). Env lấy từ `ws.envs`: EduAI SIT·PT·UAT·PREPROD, CFM SIT·UAT·PREPROD·PROD. Env đang nhớ không thuộc workspace thì về env đầu (aj:94). Bên phải (`margin-left:auto`) là `.ag-read`: lúc đọc thì spinner + chữ, đọc xong thì badge PROD (nếu là PROD) + giờ đọc.
3. **Ô tóm tắt** `.ag-sum`: lưới `repeat(auto-fit,minmax(140px,1fr))`, mỗi ô là nút bấm để lọc, cao tối thiểu 54px, số to `--fs-2xl`. Thứ tự: Healthy, Progressing, Degraded, OutOfSync, [Missing, chỉ khi > 0], All apps.
4. **Thanh công cụ** `.toolbar.ag-tools`: ô search (300px, hẹp thì 240px) → seg Group `All | Backend | Web` → khoảng trống → số đếm `.ag-count`.
5. **Bảng** `.card.ag-card` (overflow visible): `.row.head` rồi `.list[data-list]`, mỗi app là một `.ag-item`.
6. **Chân trang** `.ag-foot`: icon info + một câu (B1).

### A2. Cột của bảng, đúng thứ tự (aj:111, ac:30, ac:185)
| # | Đầu cột | Nội dung |
|---|---|---|
| 1 | (trống) | nút mở rộng `›`, xoay 90° khi mở |
| 2 | Service | ô vuông 26px có icon (globe = experiences, box = boundaries) + **tên** (đậm, cắt `…`) + dòng nhỏ mono là namespace |
| 3 | Tag | `.tag` bấm được để copy |
| 4 | Health | chấm màu + chữ health; Degraded và Missing có thêm link `Why?` |
| 5 | Sync | badge `Synced` / nút-badge `OutOfSync` / badge `Syncing` có spinner |
| 6 | Pods | `ready/replicas` mono, dưới là một dải vạch nhỏ mỗi pod một vạch (`.ag-pip i` 9×4px) |
| 7 | Last sync | thời gian tương đối (`JIG.ago`) |
| 8 | Actions (căn phải) | [nút `Sync`, chỉ khi OutOfSync] · icon key · icon replay · icon link · icon log · `⋯` |

`grid-template-columns`:
- ≥ 1321px (gồm 1440×900): `26px minmax(170px,1fr) 156px 128px 112px 64px 88px 232px`, gap `--s-4` = 8px.
- ≤ 1320px (gồm 1180×760): `24px minmax(150px,1fr) 140px 118px 104px 52px 76px 222px`, gap `--s-3` = 6px.

Đầu cột `white-space:nowrap`. Mỗi hàng cao tối thiểu `--h-row` 40px. Cả dòng có `cursor:pointer`: bấm vào chỗ trống là mở/đóng chi tiết (aj:545).

### A3. Chi tiết dòng (mở rộng tại chỗ, aj:179-201, ac:92-103)
- Lưới 2 cột `minmax(0,1.7fr) minmax(240px,1fr)` (hẹp: `minmax(0,1fr) minmax(220px,.8fr)`), lề trái 50px, nền `--surface-2`.
- Trái **Pods · ReplicaSet `<rs>`**: mỗi pod một hàng, lưới `10px minmax(0,1fr) 128px 42px 64px auto`: chấm, tên pod (mono, cắt), status, số restart (icon replay), tuổi, rồi nút `Logs` và `Delete`.
- Phải **Resources** (`dl` 2 cột): Deployment, Secret, Made by (ExternalSecret), AWS secret (link bấm để copy), Revision, Synced by.
- **Khung tiến độ** `.ag-prog` nằm giữa dòng và chi tiết khi đang chạy một việc không phải Sync: tiêu đề, "Step i of n" hoặc "Finished", phần trăm, thanh 4px, danh sách bước nằm ngang (`li` ok/run).

### A4. Popover (aj:72-89; đề xuất đưa lên app.js thành `JIG.popover`)
- `position:fixed`, căn mép phải của nút. Gần đáy màn thì bật lên trên (`data-up`). Đóng khi Esc (capture), khi bấm ra ngoài, hoặc khi mở popover khác.
- Menu `⋯`: rộng 230px. Links: rộng 420px, gồm 2 thẻ Service và HTTPRoute.

### A5. Drawer và modal
- **Why?**: `JIG.drawer` rộng 640px. Trên cùng là lưới 3 ô (Health, Sync, Pods), rồi [Out of sync], [The cause is in the pod], Warning events, hàng nút.
- **Pod logs**: drawer rộng 980px (`min(980px,96vw)`), lớp `.ag-log-drawer`. Body là flex dọc, không cuộn ngoài.
  - Thanh 1: Pod ▾ · Container ▾ · công tắc Previous run · ⟷ · Live · Download · Ask Claude.
  - Thanh 2: search (320px) · số kết quả · ↑ · ↓ · ⟷ · seg Level.
  - Khung log `pre.log` (flex:1, tự cuộn). Mỗi dòng là lưới `96px 50px minmax(0,1fr)` (giờ, LEVEL, message). Nút nổi `Jump to latest` ở giữa đáy.
  - Chân: số dòng · pod ⟷ "Showing the last 200 lines · Show full".
- **Confirm**: `JIG.confirm`, modal rộng `min(520px,92vw)`, cao tối đa 86vh, kiểu danger có ô gõ env.

### A6. Co giãn
- 1440×900: cột rộng như trên. Ô tóm tắt xếp 6 ô một hàng. Drawer log 980px.
- 1180×760: media `max-width:1320px` đổi lưới cột, search 240px, chi tiết dòng 1fr/.8fr. Bảng khoảng 960px nằm vừa vùng view (view có padding 20/24/32), không cuộn ngang. Drawer log vẫn 980px (dưới 96vw). Thanh log `flex-wrap` nên xuống dòng được.
- Không có breakpoint nào khác. Chiều cao 760: bảng cuộn trong `.view`, drawer log co `flex:1`.

---

## B. Nhãn nguyên văn

### B1. Màn chính
| Vị trí | Chuỗi | Điều kiện hiện |
|---|---|---|
| h1 | `Argo CD` | luôn |
| sub | `Apps of <b>{project}</b> on each environment. Jig never prunes; every write asks first.` | luôn |
| chip token | `Signed in`, data-tip `Argo token for {handle} · expires in 6 days` | luôn (giả, không có trạng thái khác) |
| nút | `Refresh` | luôn |
| env tabs aria-label | `Environment` | luôn |
| trạng thái đọc | `Reading Argo…` (spinner) → `Read {HH:MM}` | lúc đọc / xong |
| badge đỏ | `PROD · every write needs the env name` (icon shield) | env = PROD |
| ô tóm tắt | `Healthy`, `Progressing`, `Degraded`, `OutOfSync`, `Missing`, `All apps` (số đứng trước) | Missing chỉ hiện khi > 0; số 0 làm mờ (`data-zero`) |
| search | sr `Search services`; placeholder `Search service or tag…  /` (2 dấu cách trước `/`) | luôn |
| seg Group | aria `Group`: `All` · `Backend` · `Web` | luôn |
| đếm | `{n} apps` hoặc `{v} of {n} apps` | không lọc / đang lọc |
| đầu cột | (trống), `Service`, `Tag`, `Health`, `Sync`, `Pods`, `Last sync`, `Actions` | luôn |
| nút mở rộng | aria `Show pods of {app}`, `aria-expanded` | mỗi hàng |
| icon loại | data-tip `Web experience` / `Backend boundary` | theo group |
| tag | data-tip `Copy tag` | mỗi hàng |
| health | `Healthy` / `Progressing` / `Degraded` / `Missing` + link `Why?` | link chỉ ở Degraded, Missing |
| sync | `Synced` (✓) · `OutOfSync` (⚠) data-tip `Git wants {target}` · `Syncing` (spinner) | theo trạng thái |
| pods | `{r}/{n}`, data-tip `{r} of {n} pods Ready` | luôn; r < n thì chữ vàng |
| last sync | `{ago}`, data-tip `by {handle}` | luôn |
| nút | `Sync` | sync = OutOfSync và không đang sync; khoá khi busy |
| icon key | data-tip + aria `Reload secrets` | khoá khi busy hoặc 0 pod |
| icon replay | data-tip `Restart pods (delete ReplicaSet)`, aria `Restart pods` | khoá khi busy hoặc 0 pod |
| icon link | data-tip + aria `Service links` | luôn bật |
| icon log | data-tip + aria `Pod logs` | khoá khi 0 pod |
| `⋯` | aria `More actions`, `aria-haspopup=menu` | luôn |
| tiến độ | `{title}` · `Step {i} of {n}` / `Finished` · `{pct}%` | khi busy (không phải sync) |
| chi tiết | `Pods` · `ReplicaSet {rs}`; nút `Logs`, `Delete` (Delete khoá khi busy); data-tip `Restarts` | khi mở dòng |
| chi tiết rỗng | `No pods for this app right now.` | 0 pod |
| Resources | `Resources`: `Deployment`, `Secret`, `Made by` (tip `ExternalSecret`), `AWS secret`, `Revision`, `Synced by` (`{h} · {ago}`) | khi mở dòng |
| rỗng do lọc | `No app matches these filters.` + nút `Clear filters` | có app nhưng lọc ra 0 |
| rỗng env | `No Argo apps on {ENV}.` | env không có app |
| chân | `Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.` | luôn |

### B2. Menu `⋯` và Links
| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| menu | `Sync…` (chữ phụ `Synced` khi đã sync) | khoá khi Synced hoặc busy |
| menu | `Why?` (chữ phụ `health & events`) · `Ask Claude` | luôn |
| menu | `Reload secrets…` · `Restart pods…` (chữ phụ `ReplicaSet`) | khoá khi busy hoặc 0 pod |
| menu | `Pod logs` | khoá khi 0 pod |
| menu | `Open in Argo` (icon external) | luôn |
| Links | `Service` · `internal · ClusterIP` · URL · `Copy` · `Copy port-forward` (tip `Open it from your Mac`) | luôn |
| Links | `HTTPRoute` · `external` · URL · `Copy` · `Open` | có route |
| Links | `No HTTPRoute. This service is reachable inside the cluster only.` | không có route |

### B3. Hộp xác nhận (mọi hộp có `typeToConfirm = JIG.env`, nhãn ô `Type <code>{ENV}</code> to confirm`, nút `Cancel` và nút confirm; Enter trong ô gõ = bấm confirm)
| Hộp | title | body (tóm, nguyên văn chỗ quan trọng) | confirm | danger |
|---|---|---|---|---|
| Reload secrets | `Reload secrets of {app}?` | `Pods get the values that are on AWS now. Jig will:` ① `Delete Secret {secret} (made by ExternalSecret {es})` ② `Wait until ExternalSecret makes it again from {aws}` ③ **`Restart {1 pod|n pods} one at a time`**`, waiting for each new pod to be Ready` · [onePodWarn] · [prodWarn] · `Jig cannot undo this.` | `Reload secrets & restart pods` | có |
| Restart (xoá RS) | `Restart pods of {app}?` | `Jig deletes ReplicaSet {rs}. Its `**`{n pods} stop at once`** (1 pod: `stops`)`; Deployment {app} makes a new ReplicaSet with the same tag {tag} and new pods.` Callout: **`The service is unavailable until the new pods are Ready (usually 20–60 s). To restart without downtime, open the row and delete pods one by one.`** · [prodWarn] | `Delete ReplicaSet` | có |
| Delete pod | `Delete pod?` | `Jig deletes pod {pod}. Kubernetes makes a new pod in its place.` · [onePodWarn] · [prodWarn] | `Delete pod` | có |
| Sync | `Sync {app}?` | `Argo applies Git to `**`{ENV}`**`.` · diff `{tag} → {target}` · `Jig never prunes or deletes resources on Sync.` | `Sync` | chỉ khi PROD |
| onePodWarn (callout đỏ) | `This app has one pod, so it is down until the new pod is Ready.` | khi app có 1 pod (Reload, Delete pod; hộp Restart không có câu này) | | |
| prodWarn (callout đỏ, icon shield) | `This is `**`PROD`**`. Users see the restart.` | env = PROD (Reload, Restart, Delete pod; hộp Sync không có) | | |

### B4. Why? (drawer)
| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| title / sub | `Why? · {app}` / `{ns} · read now. Nothing here changes the app.` | luôn |
| tóm | `Health` · `Sync` · `Pods` (`{r}/{n}`) | luôn |
| mục | `Out of sync`: badge `Deployment`, tên, diff tag → target | sync = OutOfSync |
| mục | `The cause is in the pod`: `Pod {pod} is in `**`CrashLoopBackOff`**` (restarted {n} times). Last log line:` + dòng code | có pod CrashLoopBackOff |
| mục | `Warning events · last hour`; rỗng: `No warning events in the last hour.` | luôn |
| event giả | `BackOff` / `Unhealthy` / `Pulled`; Missing: `Deployment {app} does not exist in {ns}` | Degraded / Missing |
| nút | `Ask Claude` (primary) · `Logs of {5 ký tự cuối tên pod}` · `Sync…` · `Open in Argo` (ghost, căn phải) | Logs: có pod crash; Sync…: OutOfSync |

### B5. Pod logs (drawer)
| Vị trí | Chuỗi | Điều kiện |
|---|---|---|
| title / sub | `Pod logs · {app}` (logo k8s) / `{ns} · values that look like passwords or tokens are replaced with [hidden by Jig]` | luôn |
| select | aria `Pod`, `Container` | luôn |
| công tắc | `Previous run`, data-tip `Log of the container before its last restart` | luôn, mặc định tắt |
| nút | `Live` ↔ `Paused` (`aria-pressed`) | mặc định Live |
| nút | `Download` → `Downloading…` (spinner, 900ms) | |
| nút | `Ask Claude` | |
| search | sr `Search log`, placeholder `Search log…` | |
| đếm kết quả | `<b>{i}</b> of {N} lines` / `No line matches` (đỏ) | khi có chữ tìm |
| ↑ / ↓ | aria `Previous match`, tip `Previous · ⇧↵` / aria `Next match`, tip `Next · ↵` | khoá khi 0 kết quả |
| seg | aria `Level`: `All` · `Info+` · `Warn+` · `Error` | mặc định All |
| khung log | aria `Log lines`; nhãn mức `DEBUG`/`INFO`/`WARN`/`ERROR` | |
| rỗng | `No line matches this level.` / `The container has written no log yet.` | lọc ra 0 / log trống |
| nút nổi | `Jump to latest` | sau khi cuộn lên lúc đang Live |
| chân trái | `{n} lines[ at {level}+] · {pod}` | luôn |
| chân phải | `Showing the last 200 lines · ` + link `Show full` → `Showing the whole run · {N} lines` | trước / sau Show full |

### B6. Toast (`JIG.toast`, tự ẩn sau 3,2 giây)
| Chuỗi | Loại | Khi |
|---|---|---|
| `Copied tag: <code>{tag}</code>` | ok | bấm tag |
| `Copied AWS secret name: …` | ok | bấm AWS secret |
| `Copied service URL: …` · `Copied command: …` · `Copied URL: …` | ok | Links |
| `Opened <code>{url}</code> in your browser` | info | Links › Open |
| `Opened <b>{app}</b> in Argo CD` | info | Open in Argo (menu, Why?) |
| `Question about <b>{app}</b>[ · {pod}] copied. Claude Code opened in Terminal.` | info | Ask Claude |
| `<b>{app}</b> · {title} finished. {n}/{n} pods Ready.` | ok | Reload / Restart / Delete pod xong |
| `Argo sync finished. <b>{app}</b> runs <code>{tag}</code>.` | ok | Sync xong |
| `Saved to Downloads: <code>{pod}[-previous].log</code>` | ok | Download xong |

Prototype không có câu lỗi nào cho Argo: không có lỗi đọc, 403, hết phiên, quá giờ, hay thao tác hỏng.

---

## C. Tập giá trị và hằng số
- **Health enum** (aj:64): Healthy (dot/badge `ok`), Progressing (`run`), Degraded (`err`), Missing (không màu), Suspended (`warn`, có trong map nhưng không bao giờ sinh ra và không có ô tóm tắt). Màu chữ: `.h-Healthy` ok-ink, `.h-Progressing` run-ink, `.h-Degraded` err-ink, `.h-Missing` ink-3. Không có `Unknown`.
- **Sync enum**: Synced, OutOfSync, và trạng thái tạm `Syncing` (busy.kind = sync). Missing thì luôn OutOfSync.
- **Ô tóm tắt / lọc**: một bộ lọc health. Bấm lại ô đang chọn thì bỏ lọc. Ô `OutOfSync` lọc theo `sync`, các ô khác lọc theo `health`. Lọc kết hợp AND với Group và search.
- **Search**: chuỗi con, không phân biệt hoa thường, trên `name + ' ' + tag`. Chỉ tô `<mark>` trong tên. Phím `/` nhảy vào ô search.
- **Group**: `boundaries` = Backend, `experiences` = Web.
- **Sắp xếp**: không có. Thứ tự là thứ tự danh sách repo của workspace.
- **Pods ready**: `ready/replicas`. Vạch: `on` (ready, xanh), `bad` (CrashLoopBackOff, đỏ), `wait` (vàng-xanh run, nhấp nháy). Replicas giả: bff-* = 3, web = 1, còn lại 1 hoặc 2.
- **Trạng thái pod**: Running, CrashLoopBackOff, ContainerCreating, Terminating.
- **Svc internal**: `http://{app}.{ns}.svc.cluster.local:{port}`, port giả 80 (web) / 3000 (backend). Không có context path.
- **Port-forward**: `kubectl -n {ns} port-forward svc/{app} {8080 nếu port 80, còn lại = port}:{port}`.
- **HTTPRoute external**: `https://{host}{path}`. Host: PROD là `{domain}`, env khác là `{env}.{domain}`. Web: `workshop-web`/`cfm-web` dùng host gốc, web khác dùng `{tên bỏ -web}.{host}`. Backend: `api.{host}`, path `/{app}/`. Web path `/`. Ba service giả không có route (`NO_ROUTE`).
- **Namespace giả**: `{smTag}-{env lower}`. ReplicaSet `{app}-{9 ký tự}`, pod `{rs}-{5 ký tự}`. Secret `{app}-env`, ExternalSecret `{app}-external-secret`, AWS `{smTag}/{env}/{app}`.
- **Log level**: debug=0, info=1, warn=2, error=3. Seg: All ≥ 0, Info+ ≥ 1, Warn+ ≥ 2, Error = 3.
- **Tail**: mở drawer thì có 4 dòng khởi động + 120 dòng giả (chữ ghi "last 200 lines"). `Show full` thêm 300 dòng vào đầu. Bộ đệm live giữ tối đa 600 dòng.
- **Live tail**: `setInterval(tick, 900)`, mỗi tick thêm 1-3 dòng. Chỉ tự cuộn xuống đáy khi đang Live, không có chữ tìm, và đang ở cách đáy < 30px.
- **Giờ trên dòng log**: `toISOString()` cắt `HH:MM:SS.mmm`, tức là UTC.
- **Chữ che**: `password=[hidden by Jig]`, `DATABASE_URL=[hidden by Jig]` trong dữ liệu giả.
- **Thời gian giả**: skeleton 450-700ms; mỗi bước của việc 900-1600ms; Sync 1600ms; Progressing tự thành Healthy sau 7000ms; giữ khung tiến độ 2200ms sau khi xong; Download 900ms; tải lại log 400ms.
- **Lần sync cuối**: `JIG.ago` cho ra `just now`, `{n} min ago`, `{n} h ago`, `{n} d ago`.
- **Ngưỡng**: popover cách mép 8px. Không có ngưỡng nghiệp vụ nào (trần chờ, số pod tối đa, …).

---

## D. Luồng và trạng thái

**Đọc / đổi env / Refresh**
- `load()` chạy khi vào màn, khi đổi env và khi bấm Refresh.
  - Đóng popover, rồi hiện `Reading Argo…`, 7 hàng skeleton và 5 ô tóm tắt skeleton.
  - Chờ 450-700ms. Màn đã rời đi thì dừng.
  - Hiện giờ đọc (và badge PROD nếu là PROD), vẽ tóm tắt và bảng.
- Bộ lọc (q, health, group) **không** reset khi đổi env. Dòng đang mở (`st.open`) giữ theo tên.
- Cache theo `ws/env` nên kết quả thao tác giả còn nguyên khi quay lại env cũ. Refresh gọi `load(false)`, không xoá cache.
- Đổi workspace ở rail thì router dựng lại màn.

**Mở dòng**: bấm `›` hoặc vùng trống của dòng thì bật/tắt `st.open` và vẽ lại riêng dòng đó (`redrawRow`, không chạy lại stagger).

**Thao tác ghi**: mọi thao tác chạy qua `runSteps`.
- Lúc chạy: `busy`, health = Progressing, nền dòng ánh run, khung tiến độ, khoá Reload/Restart/Sync/Delete pod của dòng đó. Logs và Links vẫn dùng được.
- Xong: flash, toast, health = Healthy, lastSync ≈ 0. Khung tiến độ ở lại 2,2 giây rồi mất.
- Không có nhánh hỏng.

**Reload secrets** (mục "Refresh secret key" của góp ý)
- Mở từ icon key hoặc menu.
- Hộp B3, gõ tên env.
- Các bước: `Delete Secret` → `Wait for ExternalSecret` → `Restart pod 1/n` … `Restart pod n/n` → `Ready`.
- Mỗi bước restart: pod cũ Terminating, rồi đổi tên, Running, ready. Lần lượt từng pod.

**Delete ReplicaSet (Restart pods)**
- Mở từ icon replay hoặc menu `Restart pods…`.
- Hộp có câu gián đoạn 20-60 s, nút `Delete ReplicaSet`.
- Các bước: `Delete ReplicaSet` (mọi pod Terminating cùng lúc) → `New ReplicaSet created` (RS mới có tên mới, pod ContainerCreating) → `Pod 1/n Ready` … `Pod n/n Ready`.
- Title khung tiến độ: `Restart pods`.

**Delete pod**
- Mở từ nút `Delete` ở hàng pod trong chi tiết dòng.
- Các bước: `Delete pod` → `Wait for new pod` → `Ready`.
- Title khung tiến độ: `Delete a pod`.

**Sync**
- Mở từ nút `Sync` trên dòng (chỉ khi OutOfSync), menu `Sync…`, nút `Sync…` trong Why?, hoặc nút-badge `OutOfSync` (nút này mở **Why?**, không mở Sync).
- Hộp gõ env, cả ở SIT.
- Lúc chạy: badge `Syncing`, health Progressing, chờ 1,6 giây. Xong: tag = target, Synced, `syncedBy` = mình, flash, toast.

**Why?**
- Mở từ link `Why?` (Degraded/Missing), badge `OutOfSync`, hoặc menu `Why?` (mọi health).
- Drawer mở ngay, dữ liệu dựng ngay, không có trạng thái đang đọc.
- Nút trong drawer: Ask Claude; Logs (đóng drawer, mở log ở pod crash); Sync… (đóng drawer, mở hộp Sync); Open in Argo (toast).

**Ask Claude**: menu, Why? và drawer log. Chỉ có toast, có kèm pod khi gọi từ log hoặc Why? có pod crash.

**Open in Argo**: menu và Why?, chỉ toast. Bảng không có link sang Argo.

**Links**: popover. Copy svc / port-forward / ext qua `JIG.copy` (clipboard + toast). `Open` chỉ toast. Nút link luôn bật, cả khi 0 pod.

**Copy tag / AWS secret**: bấm thì copy + toast.

**Log**
- Mở: icon log hoặc menu `Pod logs` (pod đầu), nút `Logs` ở hàng pod (đúng pod đó), hoặc Why? (pod crash).
- Đổi pod hoặc container: skeleton 10 dòng, 400ms, sinh lại dữ liệu. Container giả cố định `[app, istio-proxy]`.
- Previous run bật: tự tắt Live, tải lại, thêm dòng `Process exited with code 1 (OOMKilled?)`.
- Live: nút bật/tắt. Lăn chuột lên khi đang Live thì Paused và hiện `Jump to latest`. Bấm nút đó thì Live lại, cuộn xuống đáy.
- Search:
  - Gõ thì tô `<mark>`, viền trái dòng trúng, đếm **số dòng trúng**, tự nhảy tới kết quả đầu.
  - Enter = kế, Shift+Enter = trước, ↑/↓ xoay vòng. Kết quả đang chọn `.cur` được `scrollIntoView` giữa khung, cuộn mượt.
  - Có chữ tìm thì không tự cuộn xuống đáy.
  - Lọc level xong thì chỉ số kết quả về 0.
- Download: nút khoá, `Downloading…` 900ms, toast tên tệp.
- `Show full`: chèn 300 dòng vào đầu, đổi chữ ở chân.
- Đóng drawer: interval tự dừng ở tick kế (kiểm `isConnected`).
- Mở drawer xong 350ms thì focus vào ô search log.

**PROD**
- `body.prod` cho viền đỏ 2px quanh `.main` (ui.css:42). Badge đỏ trên thanh env.
- Callout prodWarn trong Reload, Restart, Delete pod. Sync ở PROD là hộp danger.
- Gõ tên env thì giống mọi env (đã bắt gõ ở mọi env).
- Không có token, phiên hay URL riêng cho PROD.

**Trạng thái khác**
- Skeleton: B1. Rỗng: B1. Lỗi: không có.
- Disabled theo busy và số pod. Không có trạng thái khoá vì thiếu quyền.

**Phím tắt**
- `/` focus search, trừ khi đang ở input hoặc có modal/drawer mở.
- Esc đóng popover (capture), drawer, modal.
- ⌘6 mở màn Argo (rail). Log: Enter / ⇧Enter.
- Không có ↑↓ hay Enter trên bảng.

**Nhớ**
- `JIG.store` (localStorage `jigp-`) nhớ `env` (cả PROD), `ws`, `last`.
- Màn Argo không nhớ bộ lọc, group, dòng mở hay trạng thái log, không dùng hash con (`#argo/...`).

---

## E. Animation
| Class / keyframes | Thời lượng | Khi nào |
|---|---|---|
| `.view>*` viewIn (translateY 6px) | `--d-3` 320ms | vào màn |
| `.stagger>*` rowIn, trễ `--i`×28ms | 320ms | vẽ bảng (gỡ class sau 700ms); `redrawRow` tắt animation |
| `.ag-stat` rowIn | 320ms | vẽ ô tóm tắt; hover nhấc -1px (spring `--d-2`) |
| `.ag-stat::after` gạch 2px scaleX | 320ms | ô đang chọn |
| `agBeat` (vòng sáng quanh chấm) | 2s **vô hạn** | ô Degraded khi > 0 |
| `.seg .pill`, `.tabs .ink` trượt | ui.css | đổi env |
| `.skel` shimmer | ui.css | đang đọc |
| `.ag-exp svg` xoay 90° | 200ms | mở dòng |
| `agDrop` (opacity + translateY -6px) | 320ms | mở chi tiết, hiện khung tiến độ; `Jump to latest` 200ms |
| `.ag-bar-track i` shimmer 1.6s **vô hạn** + width 320ms | | thanh tiến độ đang chạy (xong thì nền ok, tắt shimmer) |
| `agPop` scale .4→1 (spring) | 320ms | dấu ✓ của bước xong |
| `.spin` | ui.css | bước đang chạy, Syncing, Reading Argo…, Downloading… |
| `.flash` (nền accent-soft → trong) | 1.2s | dòng xong việc, Sync xong, Progressing tự hết |
| `.ag-pip i.wait` pulse 1.2s **vô hạn** | | pod chưa ready |
| `.ag-live.on .ag-live-dot` pulse 1.4s **vô hạn** | | Live đang bật |
| `agLine` (nền accent-soft, opacity .2→1) | .9s | dòng log mới vào |
| `agPopIn` (translateY -4px, scale .97) | 200ms | popover |
| modal pop / drawer slideIn / backdrop fade / toastIn | `--d-2` 200ms | ui.css |
| transitions màu dot, pip, tag hover | 120-320ms | |
| `scrollIntoView` smooth | | nhảy tới kết quả tìm |
- `prefers-reduced-motion`: ui.css:15 ép mọi animation/transition về 1ms.

---

## F. Đối chiếu Jig 1.22.2
| Khả năng (D) | Tình trạng |
|---|---|
| Bảng một env, thanh env chung | **CÓ**: `cau/trang/argo.js:95` (`lamThanhEnv`), `amDs` :106, `amVe` :114; cầu đọc mọi env một lượt `cau/argo.py:39` `argo_list` (đệm 20 s :55), `GET /argo/app` `cau/server.py:193`. Cột khác prototype (G). |
| Ô tóm tắt bấm để lọc | **CÓ MỘT PHẦN**: Jig có chip đếm không bấm được (`argo.js:121`) + seg `All / Needs attention` (`argo.html`). Lọc theo từng health và theo Group Backend/Web là MỚI. |
| Search service/tag, phím `/` | **MỚI** (Jig không có ô tìm trên bảng Argo). |
| Cột Pods `ready/replicas` + vạch | **MỚI**. `app_list` (`argo_token.py:124`) không đọc pod. Skill có `Net.pods` đếm Healthy/tổng (`bo-skill/argo/scripts/argo.py` dòng ~536) nhưng mỗi app tốn một lời gọi resource-tree. |
| Chi tiết dòng: pods + Resources | **CÓ MỘT PHẦN**: pod rows `argo_token.py:321` `pod_rows` (tên, ns, health, restart, tuổi, containers; trần `POD_MAX=20` :307), Secret/ExternalSecret/AWS `secret_rows` :339. Đọc qua Why? (`cau/argo.py:376`, đệm 10 s). Thiếu tên ReplicaSet, node, status dạng `CrashLoopBackOff`/`ContainerCreating` (chỉ có health + câu). |
| Refresh secret key (Reload secrets) | **CÓ** (chỉ nonprod): `cau/argo_xoa.py:20` (`nap`), `open_plan` :45, `run` :104, `work` :173 (xoá Secret → chờ ≤60 s → từng pod chờ Ready ≤180 s, poll 3 s :22-24), `POST /argo/xoa/mo`, `/argo/xoa`, `GET /argo/xoa/tien-do` (`server.py:273,275,205`). Trang `argo.js:280-343`. Jig có thêm `Delete Secret only` và "The cause is not the pod" (:235) mà prototype không có. |
| Delete ReplicaSet | **MỚI**. Jig `restart` (`argo_xoa.py:20,86`) = xoá **từng pod** lần lượt, không xoá RS. Skill chỉ đọc `TREE_KINDS = ("Pod","Secret")` từ resource-tree (`bo-skill/argo/scripts/argo.py:31,290`). Kind khác đọc từ managed-resources, mà ReplicaSet không nằm ở đó, nên `delete --kind ReplicaSet` sẽ báo "không có resource". `argo_token.delete_job` chỉ nhận `Secret`/`Pod` (`argo_token.py:458`). Cần thêm ReplicaSet vào TREE_KINDS, thêm kind ghi mới, bước chờ "RS mới + n pod Ready", và câu can-i. |
| Delete pod | **CÓ**: `argo_xoa.py` kind `pod` (:81-84); nút `Delete pod…` ở Unhealthy resources, thanh log, Actions (`argo.js:279`). |
| Sync | **CÓ** (chỉ nonprod): `cau/argo.py:112` `sync_plan`, :138 `sync_run` (gõ env :146, mã xác nhận :151, một lần gửi :154), `argo_token.py:498` `sync_app` (đọc lại, không prune); trang theo dõi operation tối đa 5 phút (`argo.js:70-75`). |
| Why? | **CÓ MỘT PHẦN** (khác bố cục): `cau/argo.py:376` `why` + `argo_token.py:266` `why_view`: Last sync, Unhealthy resources, Warnings 1 giờ, pods, secrets, `quyen_xoa`; `GET /argo/vi-sao` (`server.py:201`); ngăn `argo.js:188`. Jig đọc khi mở (có "Reading … from Argo…", lỗi, Try again); prototype dựng ngay. "Out of sync" kèm diff tag→target: Jig đưa resource lệch vào hộp Sync, không đưa vào Why?. |
| Ask Claude | **CÓ**: `cau/argo_hoi.py:137` `ask`, `POST /argo/hoi` (`server.py:271`); gõ sẵn câu hỏi vào Claude Code trong Terminal, không bấm Enter; trang `argo.js:355`. |
| Open in Argo | **CÓ**: link `amLink` (`argo.js:93`), tên app trên bảng là link (`:143`), nút trong Why? (:190). Chỉ URL nonprod. |
| Xem/copy link svc + HTTPRoute | **MỚI** ở Jig. Skill có `routes` (`bo-skill/argo/scripts/argo.py:656` `cmd_routes`, `class Net` :484 đọc **managed-resources** liveState, `svc_url` :541 có context path, `routes_of` :526 cho ra `http://{host}{prefix}`). Cần lệnh đọc mới ở `argo_token.py` + endpoint. Không đọc từ resource-tree như góp ý ghi (resource-tree không có spec). |
| Copy port-forward | **MỚI**, góp ý không yêu cầu (G). |
| Copy tag / AWS secret | **MỚI** (nhỏ, chỉ ở trang). |
| Log: chọn pod/container | **CÓ**: `argo.js:236-239` (mặc định pod hỏng, không có thì pod mới nhất), `cau/argo_log.py:50` `target`. |
| Log: Previous run | **CÓ**: `argo_log.py:98` (`prev`), bật sẵn khi pod có restart (`argo.js:236`). |
| Log: live tail / follow | **MỚI**. `argo_token.py:377` cứng `"follow": "false"`; `argo_log.view` đọc hết rồi trả một lần, không đệm. PRD FR-165 và §7 ghi "không follow". Cần luồng NDJSON giữ mở (SSE hoặc poll `sinceTime`) + giết tiến trình con khi đóng drawer, và phải che từng dòng. |
| Log: search + đếm + nhảy | **CÓ MỘT PHẦN**: Jig có `Filter lines` (ẩn dòng không khớp, đếm "x of N lines match", `argo.js:243,250-254`). Tô sáng, giữ mọi dòng và nhảy ↑/↓/Enter là MỚI. |
| Log: lọc level | **CÓ MỘT PHẦN**: Jig chỉ tô màu dòng theo regex (`AM_LOI_RE`, `AM_CANH_RE` `argo.js:229`). Seg All/Info+/Warn+/Error là MỚI. Log thật là chữ thô, mức phải đoán bằng regex (không có DEBUG/INFO chắc chắn). |
| Log: cột giờ | **MỚI**: Argo trả `timeStampStr` theo dòng nhưng `log_stream` chỉ in `content` (`argo_token.py` ~395). |
| Log: download | **CÓ**: `argo_log.py:146` `download` (che, ~/Downloads, trần 200 MB, tên `{pod}_{c}[_previous]_{env}_{yyyymmdd-hhmm}.log` :129), `POST /argo/log/tai` (`server.py:267`), toast có `Show in Finder` (:207). |
| Log: Show full | **CÓ**: `argo_log.py:22` (50 000 dòng / 10 MB), `argo.js:240,248`. |
| Log: Copy, Wrap, Refresh | **CÓ** ở Jig (`argo.js:240`), prototype **không có**. |
| Che secret | **CÓ**: `cau/argo.py:61` `clean`, `argo_log.py:40` `hide`. |
| PROD: token/client theo cụm | **CÓ MỘT PHẦN**. Đã có: `argo_token.py:34` `TOKEN_VAR` mỗi cụm một biến, `read_token("prod")` chỉ lấy từ biến của phiên PROD (:37-41), `prod_session._argo_part` đăng nhập Argo PROD bằng SSO khi Setup có `argo_prod` URL (`cau/prod_session.py:184`), `argo_env` :124, `cau/argo.py:71` `child_env`. Nhưng mọi đường đọc/ghi của tab Argo đều chặn PROD: `app_list` `scope("nonprod")` (`argo_token.py:132-136`), `sync_client` từ chối cụm prod (:175-177), `read_target` → `"prod"` (`cau/argo.py:327`), `argo_xoa.run` → `refusal("prod")` (:114), trang ẩn Actions ở prod (`argo.js:200-201`) và ghi "Jig reads Argo nonprod only" (`:134`). MỚI: client chọn cụm theo env cho list/why/log/xoa/sync/routes, URL Argo PROD từ Setup › General, gỡ `role.prod_gate`/`khoa_prod` (`cau/role.py:125`, theo góp ý §7). |
| Mã xác nhận (Confirmation code) | **CÓ** ở Jig (`codes.check_code`), prototype **không có** ô mã (G). |
| Sync theo dõi tới khi xong | **CÓ** ở Jig (`argo.js:71`, tối đa 5 phút); prototype giả 1,6 giây. |
| Phím ↑↓ Enter s trên bảng | **CÓ** ở Jig (`argo.js:347-351`), prototype **không có**. |
| Compare environments | **CÓ** ở Jig (`argo.js:96,104`), prototype **không có**. |
| Cột Commit (FR-164) | **CÓ** ở Jig (`cau/argo.py:277`, `argo.js:154-183`), prototype **không có**. |
| Nhiều Project trong workspace | **CÓ** ở Jig (cột Project, `gopDs`), prototype không có. |

---

## G. Phần chỉ là mô phỏng, chỗ vênh, chỗ tự mâu thuẫn

### G1. Mô phỏng, Jig thật không làm như vậy
- Mọi dữ liệu là giả: `FORCE`, namespace `{smTag}-{env}`, port 80/3000, domain `eduai.aehtechx.io`/`classforme.vn`, `NO_ROUTE`, tên RS/pod băm, node `ip-10-20-…`, container `istio-proxy` cố định, events BackOff/Unhealthy/Pulled, dòng `ECONNREFUSED 10.20.4.18:5432`, `Process exited with code 1 (OOMKilled?)`, log NestJS/Prisma sinh ngẫu nhiên.
- Progressing tự thành Healthy sau 7 giây. Mọi việc luôn thành công và luôn trả "n/n pods Ready". Sync xong thì tag = target ngay.
- Chip `Signed in · expires in 6 days` cố định. Open in Argo và Open ext chỉ là toast. Ask Claude chỉ là toast.
- Download chỉ là toast. Tên tệp `{pod}[-previous].log` khác khuôn thật của Jig.
- Show full chèn 300 dòng giả. Chữ "last 200 lines" nhưng sinh 124 dòng.
- Refresh không bỏ cache (`load(false)`, tham số `fresh` không bao giờ true). `attention`, lớp `.ag-detail.in` và `Suspended` không được dùng.
- Đổi tên RS khi xoá RS: ngoài đời Deployment dựng lại RS **cùng tên** (cùng `pod-template-hash`), nên bước `New ReplicaSet created` và tên RS mới là sai thực tế. Nếu Deployment có RS cũ (revisionHistory), phải chọn đúng RS đang có replicas > 0.
- Giờ log là UTC (`toISOString`), không phải giờ máy.

### G2. Vênh với GOP-Y-JIG.md
- §4 gọi là "**Refresh secret key**", prototype ghi "**Reload secrets**" (giống Jig). PRD cần chốt một tên.
- §4: hộp phải nói rõ "bao gồm cả việc restart pod". Prototype có (bước ③ và nút `Reload secrets & restart pods`).
- §4 ghi chú: "đọc Service và HTTPRoute từ **resource-tree**". resource-tree không có spec (hostnames, ports, PathPrefix). Skill đọc managed-resources (F).
- §4: "lần sync gần nhất". Prototype đặt cột `Last sync`, Jig 1.22 gọi `Last deploy` (cùng nguồn `operationState.finishedAt`).
- §0.4 chỉ bắt gõ env cho thao tác nguy hiểm (restart, xoá, PREPROD/PROD). Prototype bắt gõ env cho **mọi** Sync, cả SIT. CONTRACT ghi "nguy hiểm cao dùng typeToConfirm". Cần chốt Sync ở SIT/PT có phải gõ env không.
- §0.3 / §4: PROD dùng URL + token Argo PROD riêng. Prototype không thể hiện cụm nào cả: không chip token PROD, không "Not set", không yêu cầu đăng nhập PROD.
- Bảng chốt #1: "Delete từng pod vẫn giữ trong chi tiết dòng". Prototype đúng (nút `Delete` ở hàng pod). Nhưng menu và icon gọi việc xoá RS là "Restart pods", trùng tên với `Restart pods` của Jig 1.22 (xoá từng pod, `argo_xoa.py` kind `restart`). Hai nghĩa khác nhau dưới một nhãn.
- Góp ý §4 không nhắc `Copy port-forward`. Đó là nút thêm của prototype, giả định người dùng có `kubectl` + quyền cụm.
- Góp ý §4 giữ "Why?" của 1.22. Prototype tách Pod logs và Actions ra khỏi Why? (Actions lên dòng, logs có drawer riêng). Jig 1.22 gộp cả bốn phần + Actions vào một ngăn.

### G3. Vênh với PRD FR-163 đến FR-166
- **FR-163**:
  - Cột của PRD là Repo, App (link), Health, Sync, Tag, Commit, Last deploy, Sync…, Why?. Prototype không có Repo tách riêng, không link app, **không có Commit**, thêm Pods, đổi "Last deploy" thành "Last sync".
  - Prototype không sắp xếp được (PRD: mặc định theo Repo, `s` theo Last deploy).
  - Không có câu health dưới nhãn (≤120 ký tự).
  - Không có `All / Needs attention` (thay bằng ô tóm tắt), không có `Compare environments`.
  - Env cụm prod: PRD ghi "Jig reads Argo nonprod only", không có hàng. Prototype hiện đủ hàng và cho ghi.
- **FR-164**: prototype bỏ hẳn cột Commit và nhãn `not the latest build`. Ở Resources, "Revision" hiện **tag image**, không phải revision Git của manifest.
- **FR-165**:
  - PRD: "không theo dõi liên tục (không `follow`)" (cả §6 câu 2 và §7). Prototype mặc định **Live** 900ms.
  - PRD: Why? mở cho mọi health. Prototype chỉ có link ở Degraded/Missing (menu thì có cho mọi health).
  - PRD bắt có Copy, Refresh, Wrap (Jig có); prototype không có.
  - PRD: "Filter lines" + "x of N lines match". Prototype là search tô sáng + nhảy.
  - PRD: "Previous run bật sẵn khi pod có restart". Prototype luôn tắt.
  - PRD: khung Why? "Không có thao tác ghi". Prototype cũng không, nhưng Jig 1.22 (FR-166) đã thêm Actions vào ngăn.
  - Phần Last sync (pha, ai, lúc bắt đầu/xong, resource hỏng) và Unhealthy resources: prototype không có.
  - Lỗi 403 logs/events ("Your Argo account cannot read logs of this app (permission logs, get).") không có trong prototype.
- **FR-166**:
  - PRD: "env thuộc cụm prod thì không có phần Actions". Prototype cho Reload, Restart, Delete pod ở PROD. Điều này khớp góp ý (chốt #2) nhưng **ngược PRD**, phải thay luật.
  - Không có `Delete Secret only` (và nút `Restart pods…` sau khi xong).
  - Không có khoá theo can-i ("Your Argo token cannot delete resources of this app.").
  - Không có khoá Secret làm tay, không có chọn một trong nhiều Secret, không có "Last pushed from Jig …".
  - Không có trần 60 s / 180 s, không có "The cause is not the pod", không có kế hoạch mới khi danh sách đổi.
  - Không có ô **Confirmation code**.
- **§6 chuyển động**: PRD ghi "không shimmer, không hoạt ảnh vô hạn trừ vòng quay". Prototype dùng shimmer (skeleton, thanh tiến độ) và bốn hoạt ảnh vô hạn: `agBeat`, pip `wait`, chấm Live, shimmer thanh tiến độ.
- **§7**: "Argo PROD: Jig chỉ đọc Argo nonprod" ngược với góp ý (chốt #2). PRD mới phải gỡ dòng này.

### G4. Prototype tự mâu thuẫn
- Sub ghi "Apps of … **on each environment**" trong khi bảng chỉ có một env.
- Chân trang ghi "Reload secrets and **Restart** write to the cluster", còn nút và menu gọi là "Restart pods" / "Delete ReplicaSet".
- Hộp Restart: callout nói "open the row and delete pods one by one" (không gián đoạn), nhưng không có câu onePodWarn. Hộp Reload thì có.
- Badge PROD ghi "every write needs the env name", trong khi mọi env đều đã phải gõ tên env.
- Hộp Sync ở PROD là danger nhưng không có prodWarn. Ba hộp kia có.
- Nút-badge `OutOfSync` (tip "Git wants …") mở **Why?**, không mở Sync. Nút `Sync` cạnh đó mới mở Sync.
- Nút Links bật cả khi app Missing / 0 pod. Logs thì khoá.
- Chi tiết dòng có nút `Delete` pod nhưng trên dòng không có icon xoá pod riêng. Menu `⋯` không có Delete pod.
