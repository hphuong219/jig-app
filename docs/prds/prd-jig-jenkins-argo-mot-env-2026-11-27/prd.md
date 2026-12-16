---
title: "Jig: Jenkins và Argo theo một env, giờ build, commit, log deploy, xoá pod và nạp lại secret"
status: đã làm (1.21.1 đến 1.22.2), chờ đo trên SIT
created: 2026-11-27
updated: 2026-11-30
---

# PRD: Jenkins Status và Argo theo một env; giờ build; commit, health, log khi deploy hỏng

> **Đọc nhanh.**
> - **Cho ai:** người dùng Jenkins và Argo trong Jig: P-OPS, P-DEV (`../personas-jig-2026-11-20.md`). Đây là góp ý của một người dùng thật, Phương chuyển lại ngày 27/11.
> - **Giải quyết:**
>   - Jenkins Status bỏ ma trận mọi env, chỉ hiện một env. Có giờ build, xếp mới nhất lên đầu, để người vừa trigger thấy ngay service của mình.
>   - Argo cũng chỉ hiện một env. Có thêm giờ deploy gần nhất, commit, health, và khung *Why? / Logs* đọc được log của pod để biết deploy hỏng vì sao.
>   - Trong khung đó, xoá được pod, xoá được Secret do ExternalSecret sinh ra, và *Reload secrets* (xoá Secret rồi lần lượt xoá pod) để pod nhận giá trị mới sau khi Push secret (FR-166).
> - **Mã:** FR-159 đến FR-166. AC-244 đến AC-259 là số dự kiến; FR-147 đến FR-158, AC-224 đến AC-243 đã dành cho PRD Tests (nháp). Chỉ khai vào `units.toml` khi Phương đồng ý.
> - **Trạng thái:** Phương chốt cả năm câu ở §9 ngày 30/11. Đã làm hết FR-159 đến FR-166 và chuyển động ở §6: 1.21.1 (Jenkins), 1.21.2 (Argo, Why?), 1.21.3 (Pod logs, Actions), 1.21.4 (Ask Claude, phím), phát hành 1.22.0; 1.22.1 sửa Ask Claude (dán câu hỏi vào Claude); 1.22.2 chuyển động §6 và đo §5 (§10).
>   Còn mở: đo trên SIT với token Argo thật (§10), công tắc *Motion* ở Setup (§10), khai đơn vị vào `units.toml`.
> - **Prototype:** `prototype.html` (dựng từ `prototype.src.html` bằng `dung_prototype.py`, nhúng nguyên `ui/token.css` và `ui/thanh-phan.css`). Bản trên Mac: `~/Downloads/Jig-jenkins-argo-prototype.html`.

## 1. Yêu cầu gốc
Góp ý của người dùng, Phương chuyển ngày 27/11:
> **Jenkins:** em đừng show tất cả các môi trường ra, cho cái filter 1 môi trường SIT, UAT thôi. Thêm cột thời gian build và cho sort theo tgian build này để a theo dõi các service a vừa trigger.
> **Argo:** Filter 1 môi trường, tgian lên gần nhất (sort) - cái này thì k quan trọng lắm ít dùng. Parse thêm thông tin commit, tag, Trạng thái health của từng service, đọc được cả console log nữa thì ngon (để deploy là biết lỗi do gì).

**Phương chốt (27/11):**
1. Mặc định hiện một env, nhưng giữ cách so env (nút *Compare environments* mở lại ma trận cũ), để không mất vạch «PT khác SIT» và nút *Trigger repos where PT differs from SIT*.
2. Bộ lọc là thanh env dùng chung (FR-101), cho chọn mọi env của Project, mỗi lần một env, không chỉ SIT và UAT.
3. Viết PRD trước, duyệt rồi mới làm.

Phương, 27/11 (sau khi xem prototype): «thêm chức năng xoá pod, và xoá secret-pod». Phương chốt 30/11: «xoá secret-pod» đúng là *Reload secrets* (xoá Secret do ExternalSecret dựng từ AWS Secrets Manager để nó được dựng lại với giá trị mới, rồi xoá pod để pod đọc lại). Ai cũng được xoá, quyền dựa vào token Argo mà Jig đang dùng (§9 câu 4, 5).

Argo bị tạm dừng phát triển từ 9/11 (`lo-trinh-2026-11-06.md`), nhưng FR-127 (Sync) đã làm ở 1.17. PRD này mở lại Argo theo góp ý trên.

## 2. Hiện trạng (đọc mã 27/11, `jig-fr123` `6a9d1f7`)
| Điều | Ở đâu | Hệ quả |
|---|---|---|
| *Latest builds* là ma trận: mỗi repo một hàng, mỗi env một cột; ô có kết quả, `#số`, tag, *Why?* | `cau/trang/jenkins.js` `veBangVe`, `jenkins.html` `#bang-tt` | Muốn xem SIT phải dò một cột giữa bốn |
| Giờ bắt đầu của build đã đọc, chưa hiện | `jenkins_cfm.table()`: `luc = lastBuild.timestamp` | Thêm cột giờ không tốn thêm lời gọi Jenkins |
| Chưa đọc thời gian chạy và người trigger | cây `tree` của `table()` chỉ có `number,result,building,timestamp,displayName,url,actions[parameters]` | Thêm `duration`, `causes[userId,userName]` vào cùng lời gọi |
| *Latest builds* không tự làm mới, chỉ đọc lúc mở và khi bấm *Refresh*; cầu giữ đệm 30 giây | `jenkins.js` dòng cuối chỉ `setInterval(veCho,60000)`; `cau/jenkins.status_table` `memo("bang", 30, …)` | Người vừa trigger phải tự bấm Refresh |
| Vạch xanh khi tag PT khác SIT, nút trigger theo chỗ lệch | `khac()`, `#bang-chon` ở `jenkins.js` | Phải giữ qua *Compare environments* (§1 mục 1) |
| Thanh env dùng chung có ở Secrets và API; trang Jenkins (Trigger) còn dùng nút env riêng (`lamSeg`), Status và Argo chưa có (sửa 30/11 khi làm 1.21.1: bản 27/11 ghi nhầm là Trigger đã có) | `lamThanhEnv` ở `cau/trang/chung.js` (FR-101) | Dùng lại, không viết bộ lọc mới |
| Argo cũng là ma trận repo × env; ô có health, sync, image tag, link, *Sync…*; bộ lọc *All / Needs attention* | `cau/trang/argo.js` `veArBang` | |
| Argo đọc một lời gọi cho mọi app, trường: tên, sync, health, `operationState.finishedAt`, `summary.images` | `argo_token.FIELDS`, `one_app`, `app_list` | Giờ deploy đã có (`luc`), chỉ nằm trong tooltip. Chưa có revision, câu health |
| Hộp Sync đã đọc chi tiết app: revision, tin commit và tác giả của revision (API `revisions/{rev}/metadata`), pha và câu của lần sync cuối, resource sync hỏng | `argo_token.detail`, `app_view` | Khung *Why? / Logs* dùng lại phần đọc này |
| Skill Argo đọc được `resource-tree`, `managed-resources` | `bo-skill/argo/scripts/argo.py` `enumerate_kind` | Có sẵn đường đọc Pod và câu health của từng resource |
| Skill Argo đã có lệnh ghi `delete --kind Pod/Secret`: không `--yes` thì chỉ in kế hoạch; `--yes` bắt buộc kèm `--names` đúng danh sách đã duyệt, danh sách đổi thì thoát mã 5; xoá không `force`, không `orphan` | `bo-skill/argo/scripts/argo.py` `_write_targets`, `cmd_delete`; `TREE_KINDS = ("Pod", "Secret")` (Pod và Secret do ExternalSecret sinh lúc chạy, chỉ có ở resource-tree) | FR-166 đi qua đúng lệnh này, không gọi API xoá riêng |
| Jig chỉ đọc Argo nonprod; env của cụm prod ghi `khong_doc` | `app_list`: `scope("nonprod")` | Không có PROD trong PRD này |
| Workspace nhiều Project: Status và Argo gộp, có cột Project | `gopDs`, `envGop` (FR-135) | Một env vẫn phải đúng với workspace gộp |

## 3. Yêu cầu

### FR-159: Jenkins Status theo một env
- **Cho** người dùng mở Jenkins › Status, **thì** dưới hàng mục có thanh env dùng chung (FR-101), env đang chọn là env Jig đang nhớ (chung với Trigger, Secrets, Argo; trong workspace có mã thì nhớ theo workspace).
- **Cho** env đang chọn là SIT, **thì** *Latest builds* là một danh sách, mỗi repo một hàng, chỉ build mới nhất ở SIT. Các cột:
  - *Repo*;
  - *Result* (nhãn như nay);
  - *Build* (`#số`, link sang Jenkins);
  - *Tag* (RC_TAG, hay IMAGE_TAG khi không có RC);
  - *Started* (FR-160);
  - *Duration*;
  - *By*.

  Nút *Why?* giữ như nay.
- **Cho** đổi env trên thanh, **thì** danh sách đổi ngay theo dữ liệu đã đọc, không gọi lại Jenkins (cầu đã đọc mọi env một lượt).
- **Cho** repo không có job ở env đó, **thì** hàng ghi «— no build on SIT», xếp cuối.
- **Cho** env là PROD, **thì** thanh đỏ như FR-101. Jig đọc build PROD như nay (FR-122).
- **Cho** trang Jenkins, **thì** một thanh env dùng chung cho Status và Trigger (Trigger bỏ nút env riêng, như Secrets); History có bộ lọc env riêng nên thanh ẩn ở History. Đang có kế hoạch Trigger chờ xác nhận thì không đổi env, thanh ghi *A trigger plan is waiting for your confirmation* (làm 30/11).
- **Cho** *Builds awaiting approval*, **thì** không lọc theo env (§9 câu 1, Phương chốt 30/11). Đó là việc chờ người duyệt ở mọi env, đã có cột Env.
- **Cho** workspace nhiều Project, **thì** danh sách có cột *Project* như nay. Project không có env đang chọn thì không có hàng, và dòng dưới bảng ghi *Pay Core has no PT*.

### FR-160: Giờ build, thời gian chạy, người trigger; xếp theo giờ
- **Cho** danh sách một env, **thì** mặc định xếp theo *Started* giảm dần: build mới nhất lên đầu, build đang chạy (BUILDING) luôn trên cùng.
- **Cho** người dùng bấm đầu cột *Repo*, *Started* hay *Duration*, **thì** xếp theo cột đó; bấm lần nữa thì đảo chiều. Đầu cột có mũi tên và `aria-sort`. Cách xếp nhớ theo cửa sổ (sessionStorage), mở lại Jig thì về mặc định.
- **Cho** cột *Started*, **thì** hiện dạng tương đối («2 min ago», «3 h ago», quá 24 giờ thì «26 Nov 14:05»), rê chuột thấy giờ đầy đủ theo giờ của Mac. Build đang chạy hiện «running 4 min».
- **Cho** cột *Duration*, **thì** lấy `duration` của build đã xong. Build đang chạy thì «~6 min left» theo `estimatedDuration` khi Jenkins có số này, không có thì để trống.
- **Cho** cột *By*, **thì** lấy `causes.userName` (Started by user …). Build do SCM, timer hay upstream thì ghi «Git push», «timer», «upstream». Không đọc được thì để trống.
- Ba trường mới đọc trong cùng lời gọi `table()` (thêm `duration,estimatedDuration` và `causes[userId,userName]` vào `tree`), không thêm lời gọi Jenkins.

### FR-161: Theo dõi build vừa trigger
- **Cho** build bắt đầu trong 30 phút gần nhất, **thì** hàng được tô nhẹ (token `--accent-soft`, không mã màu) và có chấm «new».
- **Cho** danh sách có ít nhất một build BUILDING, hay người dùng vừa trigger từ Jig trong 15 phút, **thì** *Latest builds* tự đọc lại mỗi 15 giây. Không còn build chạy thì mỗi 60 giây. Cửa sổ Jig ẩn hay Status không phải tab đang mở thì không đọc.
- **Cho** người dùng bật *Triggered by me*, **thì** chỉ còn hàng có *By* là chính người dùng, theo `userId` của token Jenkins mà Jig đang dùng (`/me/api/json`, đọc một lần mỗi phiên).
- **Cho** build vừa xong (BUILDING → SUCCESS, FAILURE…) trong lúc đang xem, **thì** hàng nháy một lần và đọc màn hình báo «auth-service #128 on SIT: SUCCESS» (`role=status`). Thông báo macOS khi build xong giữ như nay, chỉ cho build trigger từ Jig.

### FR-162: Compare environments
- **Cho** người dùng bấm *Compare environments* ở đầu *Latest builds*, **thì** hiện lại ma trận như 1.21: mọi env là cột, vạch xanh khi tag env sau khác env đầu, nút *Trigger repos where PT differs from SIT*. Có nút *Back to SIT* (env đang chọn).
- **Cho** đang ở ma trận, **thì** thanh env vẫn hiện nhưng chỉ đánh dấu, không lọc. Câu dưới thanh ghi *Comparing all environments*.
- Chế độ ma trận nhớ theo cửa sổ như cách xếp (FR-160).

### FR-163: Argo theo một env, giờ deploy, câu health
- **Cho** người dùng mở Argo, **thì** có thanh env dùng chung như Jenkins (cùng env đang nhớ). Bảng chỉ còn app của env đó. Các cột:
  - *Repo*;
  - *App* (link sang Argo);
  - *Health*;
  - *Sync*;
  - *Tag*;
  - *Commit* (FR-164);
  - *Last deploy*;
  - nút *Sync…* và *Why?* (FR-165).
- **Cho** cột *Last deploy*, **thì** lấy `status.operationState.finishedAt`, hiện dạng tương đối như FR-160, xếp được. Mặc định xếp theo *Repo* (góp ý nói giờ deploy ít dùng).
- **Cho** health không phải Healthy, **thì** dưới nhãn có câu health của Argo (`status.health.message`, hay câu của resource không khoẻ đầu tiên trong resource-tree), tối đa 120 ký tự, rê chuột thấy đủ.
- **Cho** bộ lọc *All / Needs attention*, **thì** giữ, áp trên env đang chọn.
- **Cho** env thuộc cụm prod, **thì** bảng ghi *Jig reads Argo nonprod only* như nay, không có hàng.
- **Cho** *Compare environments*, **thì** Argo cũng có nút này, mở lại ma trận repo × env như 1.21.

### FR-164: Commit của service và revision của manifest
Argo deploy theo hai thứ khác nhau: image (mã của service) và revision Git của manifest. Cột *Commit* hiện cả hai, gọn trên một dòng.
- **Commit của service:** suy từ image tag của app (`summary.images` khớp tên repo).
  - Tag dạng 8 đến 40 ký tự hex: đó là commit. Hiện 8 ký tự, link tới commit trên GitLab của repo.
  - Tag dạng khác (`rc-…`, `v…`): tra tag trên GitLab (đường đọc tag sẵn có của `jenkins_cfm.tag_view`) để có commit. Giữ đệm theo cặp (repo, tag), vì tag không đổi commit.
  - Không tra được: «commit unknown», rê chuột thấy lý do (repo không có link GitLab, tag không có trên GitLab, GitLab từ chối).
  - Rê chuột thấy tiêu đề commit và tác giả.
- **Revision của manifest:** `status.sync.revision`, 8 ký tự. Rê chuột thấy tin commit và tác giả qua `revisions/{rev}/metadata`, đã dùng ở hộp Sync. Giữ đệm theo revision, vì revision không đổi nội dung.
- **Cho** commit của service khác commit của build Jenkins mới nhất ở cùng env, **thì** có nhãn vàng *not the latest build* và link sang build đó. Thường nghĩa là build xong mà chưa deploy, hay deploy bản cũ.
- Đọc commit không chặn bảng: bảng hiện trước, cột *Commit* điền dần, mỗi ô «…» tới khi có.

### FR-165: Why? / Logs của một app
- **Cho** người dùng bấm *Why?* ở một app (mọi health, không chỉ khi hỏng), **thì** mở khung bên dưới hàng (hay bảng bên phải khi cửa sổ rộng) với bốn phần, đọc khi mở, không đọc sẵn:
  1. **Last sync:** pha, câu của Argo, lúc bắt đầu và xong, ai sync, resource sync hỏng (đã có ở `argo_token.detail`).
  2. **Unhealthy resources:** từ `resource-tree`, mọi node có health khác Healthy: kind, tên, health, câu. Ví dụ «Pod auth-7f9c… Degraded: CrashLoopBackOff», «Deployment auth Progressing: exceeded its progress deadline».
  3. **Warnings:** events loại Warning của app trong 1 giờ gần nhất (`/api/v1/applications/{app}/events`): lúc, resource, lý do, câu, số lần. Ví dụ «BackOff · Back-off restarting failed container», «Failed · Failed to pull image …».
  4. **Pod logs:**
     - chọn pod (mặc định pod không khoẻ đầu tiên, không có thì pod mới nhất) và container;
     - mặc định 200 dòng cuối (`/api/v1/applications/{app}/logs?podName=…&container=…&tailLines=200`); tiêu đề ghi *last 200 of N lines*;
     - *Show full* (Phương chốt 30/11) đọc cả log của lần chạy đang chọn (không `tailLines`), tối đa 50 000 dòng hay 10 MB; vượt trần thì giữ phần cuối và ghi *Showing the last 50 000 of N lines. Download has the whole log.* Log ≤ 200 dòng thì nút khoá, kèm câu *The whole log is already shown.* Bộ lọc dòng áp cho cả log;
     - *Download* (Phương chốt 30/11) lưu cả log của pod, container và lần chạy đang chọn vào `~/Downloads/<pod>_<container>[_previous]_<env>_<yyyymmdd-hhmm>.log`, trần 200 MB (vượt thì giữ phần cuối, dòng đầu tệp ghi đã cắt). Tên trùng thì thêm `-2`, `-3`.
       - Tệp đã che secret như phần hiện trên trang; mỗi giá trị bị che thành `[hidden by Jig]`. Hai dòng đầu ghi env, app, pod, container, lần chạy, giờ đọc, và câu *Values that look like passwords or tokens are replaced with [hidden by Jig].*
       - Cầu đọc luồng của Argo, che từng dòng rồi ghi thẳng ra tệp; log không đi qua trang. Xong thì toast có *Show in Finder*.
       - Activity ghi một dòng `argo-log-download`: env, app, pod, container, tên tệp, số dòng, số giá trị đã che, người làm. Không có nội dung log;
     - *Previous run* lấy log của lần container vừa chết (`previous=true`), bật sẵn khi pod có restart;
     - *Refresh*;
     - *Copy* chép phần đang hiện;
     - không theo dõi liên tục (không `follow`).
- **Cho** log, events hay câu health, **thì** trước khi hiện, cầu che chuỗi giống token, mật khẩu, khoá (bộ lọc của `cau/ssh/ask.py`, dùng cho *Ask Claude* ở SSH). Ngoài tệp *Download* do người dùng bấm, log không ghi xuống đĩa, không vào Activity, không vào bản xuất.
- **Cho** Pod logs, *Show full* và *Download*, **thì** ai dùng Jig cũng thấy, Jig không chặn theo vai; quyền thật do token Argo mà Jig đang dùng quyết (§9 câu 3, Phương chốt 30/11).
- **Cho** token Argo mà Jig đang dùng thiếu quyền `logs, get` (Argo trả 403), **thì** phần Pod logs ghi *Your Argo account cannot read logs of this app (permission logs, get).*, ba phần kia vẫn hiện. Thiếu quyền events thì cùng cách.
- **Cho** khung đang mở, **thì** có *Ask Claude* như ở SSH (FR-107, `ssh/js/hoi-claude.js`, `cau/ssh/ask.py`): dựng câu hỏi từ bốn phần đã che, mở Claude Code của người dùng. Câu hỏi không có value secret.
  - Làm (1.22.1): Jig không có phiên terminal cục bộ, nên cầu chạy `claude` trong một phiên tmux riêng (socket `fa-cau-hoi`) ở `~/.config/fa-cau/ask-claude` (câu tin cậy thư mục chỉ hỏi lần đầu), mở Terminal gắn vào phiên đó, chờ ô nhập rồi dán câu hỏi bằng bracketed paste như SSH. Jig không bấm Enter. Chưa thấy ô nhập sau 60 giây, Terminal không mở, không có tmux hay claude: chép clipboard và nói rõ. Đóng Terminal thì phiên tự huỷ.
- **Cho** app không có pod (CronJob chưa chạy, scale 0), **thì** phần Pod logs ghi *No pods for this app right now.*
- Không có thao tác ghi trong khung: không restart pod, không xoá pod, không sync (Sync vẫn ở nút riêng, FR-127).

### FR-166: Xoá pod, xoá Secret do ExternalSecret sinh, nạp lại secret cho pod
Trong khung *Why? / Logs* (FR-165) có phần **Actions**, ba việc:
- **Reload secrets:** xoá Secret của app, chờ ExternalSecret dựng lại từ AWS Secrets Manager, rồi xoá từng pod một: pod mới Ready mới xoá pod kế tiếp. Dùng sau khi sửa và Push tệp secret ở Secrets.
- **Delete Secret only:** chỉ xoá Secret. Pod đang chạy giữ giá trị cũ tới khi khởi động lại; xong thì có nút *Restart pods…*.
- **Delete a pod:** chọn một pod; Kubernetes dựng pod mới từ ReplicaSet. Hàng Pod ở *Unhealthy resources* và thanh của *Pod logs* cũng có *Delete pod…* mở thẳng việc này với pod đó.

**Luật:**
- **Cho** người dùng bấm một việc, **thì** khung hiện **kế hoạch** trước, đọc từ lệnh `delete` không `--yes` của skill:
  - tên Secret, namespace, ExternalSecret và đường AWS Secrets Manager;
  - từng pod sẽ xoá theo thứ tự;
  - câu cảnh báo: pod nhận giá trị đang có trên AWS; app một pod thì sập tới khi pod mới Ready; Jig không hoàn tác được.

  Nút ghi chỉ bật khi đã gõ đúng tên env và mã xác nhận, như Sync (FR-127).
- **Cho** Secret không do ExternalSecret sinh (resource-tree không có `parentRefs` kind ExternalSecret), **thì** *Reload secrets* và *Delete Secret* khoá, kèm câu: *Secret … was made by hand, not by ExternalSecret. Deleting it would lose it, so Jig does not.*
- **Cho** đang chạy, **thì** khung hiện từng bước với trạng thái (đang làm, xong, thời gian): xoá Secret; Secret có lại; xoá pod; pod mới Ready.
  - Bước chờ có trần: Secret 60 giây, mỗi pod 3 phút.
  - Quá trần thì dừng, không xoá pod kế tiếp, và nói rõ đã làm tới đâu.
- **Cho** xoá pod của app đang CrashLoopBackOff mà pod mới cũng crash, **thì** khung nói *The cause is not the pod* kèm lý do đọc được từ log, và gợi ý sửa secret rồi *Reload secrets*.
- **Cho** danh sách pod hay Secret đổi giữa lúc xem kế hoạch và lúc bấm (skill thoát mã 5), **thì** không xoá gì, hiện lại kế hoạch mới.
- **Cho** mỗi việc, **thì** Activity ghi một dòng `argo-delete`: env, app, loại, tên resource, người làm, kết quả. Không có value secret.
- **Cho** env thuộc cụm prod, **thì** không có phần Actions (Jig chỉ đọc Argo nonprod). Không chặn theo vai của Jig: ai cũng thấy và bấm được, quyền thật do token Argo mà Jig đang dùng quyết (Phương chốt 30/11, §9 câu 4).
- **Cho** mở khung *Why? / Logs*, **thì** cầu hỏi Argo một lần `GET /api/v1/account/can-i/applications/delete/<project>/<app>` bằng chính token đó. Trả `no` thì nút của Actions khoá kèm câu *Your Argo token cannot delete resources of this app.* `[ASSUMPTION]` RBAC Argo nonprod cấp quyền xoá resource qua hành động `delete` của `applications`; đo trên SIT trước.
- **Cho** Argo trả 403 giữa chừng (quyền đổi sau khi mở khung), **thì** dừng ngay, không làm bước kế tiếp, nói rõ đã làm tới đâu.
- **Cho** ô *Last pushed from Jig* có dữ liệu (Activity có `push` của repo và env này), **thì** dòng *Reload secrets* ghi *Last pushed from Jig 6 min ago by …*, để người dùng biết AWS đã có giá trị mới chưa.

## 4. AC (dự kiến)
| AC | FR | Nội dung | Ca biên | Test dự kiến |
|---|---|---|---|---|
| AC-244 | FR-159 | Status có thanh env chung; danh sách một env; đổi env không gọi lại Jenkins | repo không có job ở env; PROD đỏ; workspace nhiều Project, Project không có env; *Builds awaiting approval* không lọc | `tests/status_env.test.cjs`, e2e Jenkins giả |
| AC-245 | FR-160 | Cột Started, Duration, By; xếp mặc định mới nhất, BUILDING trên cùng; bấm đầu cột xếp và đảo | build không có `timestamp`; `causes` là SCM, timer, upstream; `estimatedDuration` âm (Jenkins trả -1); giờ qua nửa đêm và quá 24 giờ | `tests/status_env.test.cjs`, `tests/jenkins_bang.py` |
| AC-246 | FR-160 | `table()` đọc thêm `duration`, `estimatedDuration`, `causes` trong cùng một lời gọi mỗi thư mục | số lời gọi Jenkins không tăng (đếm ở Jenkins giả) | `tests/jenkins_bang.py` |
| AC-247 | FR-161 | Tô 30 phút; tự đọc lại 15 giây khi có BUILDING, 60 giây khi không; không đọc khi cửa sổ ẩn | *Triggered by me* theo `userId` của token; build xong khi đang xem thì báo một lần | `tests/status_env.test.cjs` (đồng hồ giả), e2e |
| AC-248 | FR-162 | *Compare environments* mở lại đúng ma trận 1.21, vạch xanh, nút trigger theo chỗ lệch; *Back to …* | nhớ theo cửa sổ; DOM ma trận như 1.21 (so với 1.21) | `tests/status_env.test.cjs`, e2e |
| AC-249 | FR-163 | Argo có thanh env, bảng một env, *Last deploy* xếp được, câu health | env cụm prod; *Needs attention* trên một env; app không có `finishedAt` | `tests/argo_env.test.cjs`, e2e Argo giả |
| AC-250 | FR-164 | Commit của service từ tag hex và tag `rc-`; revision manifest kèm tin commit; đệm theo tag và revision | tag không có trên GitLab; repo không có link GitLab; nhiều image trong app; nhãn *not the latest build* | `tests/argo_commit.py` (GitLab, Argo giả) |
| AC-251 | FR-165 | Why? đọc bốn phần khi mở; Pod logs 200 dòng, chọn pod và container, *Previous run* | pod có restart thì bật sẵn *Previous run*; app không có pod; log rất dài một dòng (cắt 2 000 ký tự mỗi dòng) | `tests/argo_why.py`, e2e |
| AC-252 | FR-165 | Che secret trong log, events, câu health trước khi tới trang | token GitLab, AWS, JWT, `password=` trong log; không ghi đĩa trừ *Download*, tệp *Download* cũng đã che; không vào Activity | `tests/argo_why.py` (soi phản hồi, thư mục tạm và tệp *Download*) |
| AC-253 | FR-165 | Thiếu quyền logs hay events: câu riêng, phần khác vẫn hiện | Argo trả 403 cho logs, 200 cho tree | `tests/argo_why.py` |
| AC-254 | FR-159 đến FR-165 | Người không đổi gì (một Project, không workspace): Trigger, Secrets, History không đổi DOM; hộp Sync không đổi | SM-JA-C1 | `tests/e2e_ws_wk.sh` so DOM |
| AC-255 | FR-159 đến FR-166 | Lỗi cố ý bị bắt hết | dự kiến 20 lỗi cài | `make loi-jenkins-argo` |
| AC-256 | FR-166 | Kế hoạch đọc từ `delete` không `--yes`; ghi chỉ khi gõ đúng env và mã; chạy đúng `--yes --names` của kế hoạch | danh sách đổi (mã 5): không xoá gì, hiện kế hoạch mới; mã sai; env cụm prod: không có Actions | `tests/argo_xoa.py` (Argo giả) |
| AC-257 | FR-166 | *Reload secrets*: xoá Secret, chờ dựng lại, xoá pod lần lượt, chờ Ready từng pod | Secret không do ExternalSecret: khoá, không gọi xoá; Secret không quay lại sau 60 s: dừng trước pod đầu; pod mới không Ready sau 3 phút: dừng, không xoá pod sau | `tests/argo_xoa.py`, e2e Argo giả |
| AC-258 | FR-166 | Activity ghi `argo-delete` không có value; quyền theo token Argo của Jig, không theo vai | `can-i` trả `no`: nút khoá, cầu từ chối dù trang gửi thẳng; 403 giữa *Reload secrets*: dừng trước bước kế | `tests/argo_xoa.py` (Argo giả trả `can-i: no`, 403) |
| AC-259 | FR-165 | *Show full* và *Download* của Pod logs | log ≤ 200 dòng: *Show full* khoá; log 60 000 dòng: hiện 50 000 dòng cuối kèm câu, *Download* có đủ 60 000; tệp đã che, đúng khuôn tên, trùng tên thêm `-2`; hỏng giữa chừng: không để tệp dở trong Downloads; Activity không có nội dung log | `tests/argo_why.py` (Argo giả), e2e |

## 5. Thước đo
| Mã | Thước đo | Nay | Đích | Cách đo |
|---|---|---|---|---|
| SM-JA1 | Số lần bấm để thấy trạng thái service vừa trigger ở SIT | 1 (Refresh) và dò một cột giữa bốn | 0: hàng trên cùng, tự làm mới | đếm ở e2e |
| SM-JA2 | Độ trễ từ khi Jenkins báo build xong tới khi Status đổi nhãn | tới lần bấm Refresh | ≤ 60 giây (D-F3, 2026-12-16; trước: ≤ 20 giây) | e2e với Jenkins giả, đồng hồ thật |
| SM-JA3 | Số lời gọi Jenkins mỗi lượt đọc Status | một mỗi thư mục env | không tăng | đếm ở Jenkins giả (AC-246) |
| SM-JA4 | Số lần bấm từ bảng Argo tới câu lỗi của lần deploy hỏng | phải mở Argo UI hay kubectl | ≤ 2 (*Why?*, rồi đọc) | e2e Argo giả có pod CrashLoopBackOff |
| SM-JA5 | Secret lọt ra trang hay tệp *Download* qua log, events | — | 0 | AC-252 |
| SM-JA6 | Thời gian từ Push secret ở Jig tới khi mọi pod chạy với giá trị mới | làm tay qua Argo UI hay kubectl, chưa đo | ≤ 2 phút; app 2 pod không lúc nào 0 pod Ready | e2e Argo giả (đếm pod Ready theo thời gian), một lần thử trên SIT |
| SM-JA-C1 (đối trọng) | Người dùng trigger theo chỗ lệch PT ≠ SIT: số lần bấm thêm | 0 | ≤ 1 (*Compare environments*) | đếm ở e2e |

## 6. Quyết định kỹ thuật đề xuất
- **Một env là cách xem, không là cách đọc:** cầu vẫn đọc mọi env một lượt (`table()`, `app_list`), trang lọc. Đổi env không gọi lại Jenkins hay Argo; giữ đệm 30 giây (Jenkins) và 20 giây (Argo) như nay.
- **Thanh env:** `lamThanhEnv` (FR-101) với `sel` là ô chọn env ẩn của trang. Status và Argo không có việc ghi nên không có `ban()`.
- **Tự đọc lại:** trang hẹn giờ, gọi `/bang` thường, không `?moi=1`, nên đọc lại 15 giây vẫn đi qua đệm 30 giây của cầu. Khi có BUILDING, trang gọi `?moi=1` mỗi 30 giây; số lời gọi Jenkins tối đa 2 mỗi phút mỗi thư mục. `document.hidden` hay tab khác thì dừng.
- **`/me` của Jenkins:** đọc qua skill jenkins trong tiến trình con như mọi lệnh đọc (`runner.run`), giữ trong bộ nhớ của cầu theo cụm. Token không qua trang.
- **Commit từ tag:** lệnh đọc mới của `jenkins_cfm.py` (`tag-commit repo tag…`, nhiều cặp một lượt) dùng GitLab của skill. Cầu giữ đệm theo (repo, tag) trong bộ nhớ.
- **Why? / Logs:** lệnh đọc mới của `argo_token.py`:
  - `why env app` trả bốn phần, mỗi phần có `loi` riêng;
  - `logs env app pod container previous [full]` trả 200 dòng cuối, hay cả log khi có `full` (trần 50 000 dòng, 10 MB); mỗi dòng tối đa 2 000 ký tự; đọc hết luồng NDJSON của Argo rồi trả một lần;
  - `log-tai env app pod container previous` đọc luồng không `tailLines`, che từng dòng, ghi vào tệp tạm cạnh đích rồi đổi tên (không để tệp dở trong Downloads), trần 200 MB; trả tên tệp, số dòng, số giá trị đã che.

  Bộ lọc secret chạy ở cầu, trước khi trả trang. Tiến trình con chỉ mang token Argo nonprod như `app_list`.
- **Xoá (FR-166):** lệnh ghi mới của `argo_token.py`, cùng tiến trình con và token Argo nonprod như `sync_app`:
  - `xoa-ke-hoach env app kind` gọi skill `delete` không `--yes`, trả danh sách tên;
  - `xoa env app kind names` gọi lại với `--yes --names` đúng danh sách đó;
  - `nap-secret env app names` chạy tuần tự Secret → chờ → từng pod, và báo tiến độ qua kênh sự kiện của cầu.

  Kiểm ExternalSecret bằng `parentRefs` của node Secret trong resource-tree. `[ASSUMPTION]` ExternalSecret operator dựng lại Secret ngay khi Secret bị xoá (Secret có owner là ExternalSecret). Đo trên SIT trước; nếu không, thêm bước gắn annotation `force-sync` lên ExternalSecret qua API patch resource của Argo.
- **Chuyển động** (prototype có công tắc System / Reduced / Off): theo `nghien-cuu-animation-2026-11-25.md` §5. Token thời lượng 80/140/200/900 ms, chỉ opacity, translate, scale, rotate, màu; không shimmer, không hoạt ảnh vô hạn trừ vòng quay của việc đang chạy.
  - Hàng không đổi chỗ khi chuột đang ở trong bảng: thứ tự mới áp khi chuột rời bảng (nghiên cứu N7).
  - Build xong: các ô sáng lần lượt theo màu kết quả, dấu ✓/✕ được vẽ.
  - Chỉ báo env trượt; thanh PROD đỏ có ngay, không chuyển màu.
- **SM-WC1:** người không đổi env vẫn thấy env đang nhớ. Phần tử mới (thanh env của Status, cột mới, khung Why?) tạo bằng JS, không thêm vào HTML gốc của Trigger, History.
- **Bàn phím:**
  - ↑/↓ đi giữa các hàng của danh sách;
  - Enter mở build (Jenkins) hay *Why?* (Argo);
  - `s` xếp theo *Started* hay *Last deploy*.

  Các phím khai vào bảng phím chung (FR-55).

## 7. Cố ý không làm
- **Exec vào pod, scale, sửa manifest, xoá resource khác ngoài Pod và Secret do ExternalSecret sinh**; **theo dõi log liên tục** (`follow`). Xoá pod và nạp lại secret chuyển sang FR-166 theo Phương 27/11.
- **Argo PROD:** Jig chỉ đọc Argo nonprod (như 1.21).
- **Console log của build Jenkins:** đã có ở *Why?* của Jenkins (`xemBuild`), không đổi.
- **Lọc *Builds awaiting approval* theo env:** không (§9 câu 1, Phương chốt 30/11).
- **Lịch sử nhiều build của một repo** trong Status: đã có ở History.

## 8. Thứ tự đề xuất
1. **1.21.1, Jenkins:** FR-159 đến FR-162. Người dùng cần ngay, dữ liệu gần như có sẵn.
2. **1.21.2, Argo:**
   - FR-163 và FR-164;
   - FR-165, phần Last sync, Unhealthy resources, Warnings.
3. **1.21.2 hay 1.22:** FR-165 phần Pod logs. Phải đo trước: API logs của Argo nonprod (phiên bản, quyền `logs, get` của tài khoản người dùng thường) bằng một lần đọc thử trên Mac với token của Phương.

## 9. Câu đã chốt
1. ~~**Builds awaiting approval có lọc theo env không?**~~ **Đã chốt 30/11:** không lọc. Danh sách này là việc chờ duyệt ở mọi env, ít hàng, đã có cột Env; lọc thì người duyệt dễ sót build ở env khác.
2. ~~**Pod logs: bao nhiêu dòng và có tải xuống không?**~~ **Đã chốt 30/11:** mặc định 200 dòng cuối, thêm *Show full* và *Download* (FR-165, AC-259); vẫn không theo dõi liên tục.
3. ~~**Ai được xem Pod logs?**~~ **Đã chốt 30/11:** ai cũng xem được, quyền dựa vào token Argo mà Jig đang dùng, như việc xoá (FR-165).
4. ~~**Ai được xoá pod, Secret?**~~ **Đã chốt 30/11:** ai cũng được xoá, quyền dựa vào token Argo mà Jig đang dùng; Jig không chặn theo vai (FR-166).
5. ~~**«Xoá secret-pod»**~~ **Đã chốt 30/11:** đúng là *Reload secrets* (FR-166).

## 10. Kết quả đo và việc còn mở (30/11, 1.22.2)
Đo trên Mac, WebKit thật, cầu thật, Jenkins, GitLab và Argo giả trên loopback (`tests/e2e_jk_argo_wk.sh`, 51 mục xanh):

| Mã | Đích | Đo được | Ghi chú |
|---|---|---|---|
| SM-JA1 | 0 lần bấm | 0: build vừa trigger đứng trên cùng, tự đổi nhãn | |
| SM-JA2 | ≤ 20 giây | 8,5 giây (hai lượt chạy) | Theo thiết kế §6 (đọc lại 15 giây qua đệm 30 giây, `?moi=1` tối đa mỗi 30 giây), ca xấu nhất là khoảng 30 giây: build xong ngay sau một lượt `?moi=1`. Muốn chắc ≤ 20 giây thì phải đọc mới mỗi 15 giây khi có BUILDING, tức 4 lời gọi mỗi phút mỗi thư mục, quá trần 2 ở §6. Chờ Phương chọn |
| SM-JA3 | không tăng | một lời gọi mỗi thư mục env | `tests/jenkins_bang.py` |
| SM-JA4 | ≤ 2 lần bấm | 1 (*Why?*) | |
| SM-JA5 | 0 | 0 trên trang và trong tệp *Download* | |
| SM-JA6 | ≤ 2 phút; app 2 pod không lúc nào 0 pod Ready | 10,9 giây; ít nhất 1 pod Ready suốt lượt | Argo giả dựng Secret sau 0,6 giây, pod Ready sau 1,2 giây; trên SIT sẽ chậm hơn, phải đo lại |
| SM-JA-C1 | ≤ 1 lần bấm | 1 (*Compare environments*) | |

Chuyển động §6 (1.22.2): token thời lượng và `data-dong` (giam, tat) ở `ui/token.css` theo nghiên cứu §5.1, hàm `dongMuc`, `dongChay` ở `chung.js`; chỉ báo env trượt 200 ms rồi gỡ; build xong thì ô sáng lần lượt theo màu kết quả, dấu ✓/✕ được vẽ. macOS bật Reduce Motion thì không dời, chỉ màu; Off thì tô đứng 900 ms rồi tắt.

Còn mở:
- **Công tắc *Motion* ở Setup › Appearance** (nghiên cứu §5.2, câu 1 ở §7 của nghiên cứu chưa chốt): mã đã đọc `data-dong` trên `<html>` nhưng chưa có chỗ chọn; nay theo Reduce Motion của macOS.
- **Đo trên SIT với token Argo thật:** quyền `logs, get` và `can-i delete` của token người dùng thường; ExternalSecret có dựng lại Secret ngay khi bị xoá không (`[ASSUMPTION]` ở FR-166 và §6); SM-JA6 trên app hai pod thật.
- **Khai FR-159 đến FR-166, AC-244 đến AC-259 vào `.shield/units.toml`:** chờ Phương ký (thì B).

> **2026-12-16:** chu kỳ đọc lại đổi thành 45 s, SM-JA2 ≤ 60 s — xem `prd-jig-ssh-mat-focus-2026-12-16/prd.md` «Đợt 2» (D-F1..F3).
