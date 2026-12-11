# XÉT: chỉ báo tác vụ đang chạy / đang chờ phản hồi (jig-svc-vo, 2026-12-08)

Mã xét: bản sao origin/main 7f9388d (scratchpad/jig-main). XÉT hiệu năng cũ chuyển sang /tmp/jig-svc-vo-xet-hieu-nang.md.

## 1. Hiện trạng (tệp:dòng)

Thống nhất (khung có sẵn):
- `JIG.poller` + `JIG.liveChip` ui/jig.js:357-377: chip «Reading <source>…» khi đọc nền, vòng đếm ngược. Chỉ Jenkins (jenkins.js:115,553) và Waiting (cho.js:277,313) dùng. Không có thời gian đã chờ, chỉ «Reading Jenkins…» đứng yên tới khi xong.
- `.spin` ui/ui.css:179-180 (vòng quay 14px). Reduced-motion: ui/ui.css:26 ép mọi animation 1ms (spinner đứng yên, không mất), Calm: ui.css:189.
- `def.busy()` → `window.jigDangDo` ui/jig.js:494; shell đọc trực tiếp contentWindow (cùng origin) ở shell.html:462 (`doCua`, `viecDo`), chung.js:54 (hỏi trước khi đổi Project), chung.js:233 (AC-330). NHƯNG nghĩa của busy() là «đừng rời màn», trộn «chưa lưu» với «đang chạy»: Secrets sm.js:79, Setup setup.js:1056, SSH sh.js:1481, Git git.js:204 chỉ báo CHƯA LƯU; Jenkins jenkins.js:95,391,448,459 (busyWhy), Argo argo.js:127, API api.js:695-698 có báo đang chạy. Không dùng lại được làm nguồn «tác vụ đang chạy».
- Dấu running của workspace shell.html:24-26 `.ws-chay`, :388-390, :403, :417 — từ cầu `owner.running()` cau/owner.py:138 qua /workspace (cau/workspaces.py:138), poll 5 s/15 s shell.html:529. Chỉ 4 JobLock: Trigger (jenkins.py:42), Compare with code, Secrets (sm.py:48,50), Tags (mr.py:26). Là dấu cấp workspace, không cấp màn, không có thời gian.
- Connections shell.html:1330-1339: «Checking connections…» chỉ lần đầu; không liên quan tác vụ.

Mỗi màn tự làm một kiểu (đều là spinner trên nút/ô, không thời gian, không nhãn ở khung):
- Git: `STATE.writing` git.js:99-100,350; nút «Approving»/«Merging» git.js:361,389,433; ô pipeline :609.
- Jenkins: «Triggering…» :733, «Checking gate…» :711, `.spin` trạng thái build :76.
- Argo: «Reading Argo…» :409,492,943, badge Syncing/Refreshing :277-278, stepper :315, «Downloading…» :1163.
- Secrets: «Opening browser…» sm.js:212, «Pulling code of N services…» :561, callout «Comparing …» :974.
- API: nút «Sending…» api.js:475, chấm spin theo bước luồng :251.
- Setup: «Saving…/Checking…/Signing in…/Scanning…/Testing…» setup.js:191,241,447,551,597,939.
- Waiting: «Reading…» cho.js:293. SSH: «Connecting to…» sh.js:586, spinner trên tab sh.js:276-278 (s.wait hoặc ket_noi dang/lai), «Saving…» :1088.
=> Rời màn (frame vẫn sống, ẩn) thì không còn dấu nào cho biết màn kia đang chạy gì. Rail chỉ có .count cho Waiting/SSH (shell.html:20,135).

Timeout thật:
- Phía trang: KHÔNG có timeout. Không AbortController nào trừ log Argo (argo.js:1096). JIG.get/post (jig.js:420-422) chỉ bắt lỗi mạng → «Jig cannot be reached.». Cầu treo = nút quay mãi.
- Phía cầu: runner.run mặc định 300 s, trả 124 «Not finished after N s: …» (cau/runner.py:28-38); nguon/jenkins/client.py, wf.py, gitlab/client.py giới hạn 30-120 s; argo 90 s (argo.py:26); API TIMEOUT 30 s, luồng 600 s (goi_api.py:28,33); PROD SSO 300 s (prod_session.py:32); Setup 330 s (setup midnight.py:340).
- Hết hạn thật ⇒ cầu trả {loi:"Not finished after …"} ⇒ màn hiện toast/callout err. Tức là có phân biệt (đỏ, có chữ), nhưng trước đó người dùng chỉ thấy spinner im lặng tới 90-300 s, không biết còn bao lâu.

Ba lớp bọc fetch ở chung.js: :14 (header Project/WS), :147 (maKhap sau mọi POST — PV-3), :228 (PROD, jig-lead đang gỡ).

## 2. Phương án

(A) Bọc fetch tự đếm (chung.js): bắt mọi trang không cần chủ màn sửa. Giới hạn: không có nhãn (chỉ suy từ đường: bảng route→nhãn nằm ở vỏ nhưng biết route của 8 màn ⇒ ghép chặt, lệch khi chủ màn đổi route); poll GET mỗi 10 s/30 s (Jenkins, Waiting, /ma/nho ×7 của maKhap, /workspace 5 s, /ket-noi, /phien-prod) sẽ làm rail nháy nếu đếm GET; EventSource SSH (su-kien.js:23), WebSocket pty, stream log Argo (getReader, giữ mở) không đi qua fetch hoặc giữ mở vô hạn ⇒ phải loại trừ. Đụng chung.js đúng chỗ jig-lead đang gỡ (:228).

(B) Màn tự khai: `JIG.task(nhan, fn, {han})` ở ui/jig.js — chạy fn, giữ {nhan, luc, han} trong tập của khung, phát `jig:task` lên khung (cùng origin: shell gọi `contentWindow.jigTasks()` như jigDangDo, không cần postMessage). Nhãn đúng («Approving 3 MRs», «Triggering 4 builds»), poll nền KHÔNG khai thì không nháy, stream dài không khai. Giới hạn: chỉ có nhãn ở chỗ chủ màn bọc; 8 chủ phải sửa.

Đề xuất: (B) làm chính + (A) mỏng làm lưới an toàn: chỉ đếm POST/PUT/DELETE (không GET), bỏ `/ma/`, `/phien-prod`, `/du-an/doi`, `/setup/kiem-het`, chỉ hiện khi kéo > 1 s, nhãn chung «Working…». Màn bọc bằng JIG.task thì không đếm hai lần (task đánh dấu request trong fn). Hoặc tách: giai đoạn 1 chỉ (B) + khung, chưa đụng chung.js, chờ jig-lead gỡ :228 xong.

Hiển thị (vỏ):
- Rail: `.rail-item.dang` — vòng nhỏ quay ở góc icon (như .ws-chay, màu --run), data-tip «Git — Approving 3 MRs · 14 s», aria-label thêm «running: …». Chỉ hiện khi tác vụ > 1 s.
- Màn đang xem: dải trạng thái ở topbar (cạnh Connections) «Approving 3 MRs · waiting for GitLab · 12 s», hiện từ 8 s; đếm giây 1 Hz.
- Ngưỡng: 0-1 s không gì; 1-8 s spinner rail/nút; ≥ 8 s «waiting for <nguồn> · Ns»; quá `han` (nếu màn khai, vd 90 s Argo, 300 s runner) + 15 s ⇒ chuyển warn «No answer after N s — Jig is still waiting» (vẫn không tự huỷ, vì phía trang không có timeout). Lỗi timeout thật vẫn là toast err của màn ⇒ ba trạng thái rõ: chờ (run, quay), chờ lâu (warn), hỏng (err, đứng).
- Reduced-motion/Calm: không quay, thay bằng chấm tĩnh + chữ đếm giây (ui.css:26 đã ép 1ms; thêm luật rõ cho thành phần mới để không còn khung hình nửa vòng).
- Khuôn: ui.css (@layer ui) token --run/--run-soft/--warn; thành phần mới = lệch prototype M-K12 cần Authority gật.

## 3. AC đề xuất (kèm falsifier)

- AC-a (vỏ) JIG.task: `await JIG.task('Approving 3 MRs', fn)` trả kết quả fn; khi fn chạy, `window.jigTasks()` của khung có [{nhan,luc}], fn xong/ném lỗi thì rỗng. Falsifier: test DOM giả ném lỗi trong fn ⇒ tập vẫn còn phần tử thì đỏ.
- AC-b (vỏ) Rail: khung ẩn có task > 1 s ⇒ `.rail-item[data-man=<m>]` có lớp `dang`, tip chứa nhãn và giây; task < 1 s ⇒ không bao giờ có lớp. Falsifier: task 300 ms vẫn làm rail có `dang` (đo bằng MutationObserver) thì đỏ; poll Jenkins 10 s chạy 60 s không làm `dang` xuất hiện.
- AC-c (vỏ) Dải chờ: task ≥ 8 s ⇒ topbar hiện «<nhãn> · Ns», N tăng mỗi giây; quá han+15 s ⇒ lớp warn và chữ «No answer after N s»; task xong ⇒ dải biến mất ≤ 1 s. Falsifier: cầu giả trễ 20 s, sau 10 s chữ không chứa số giây ≥ 9 thì đỏ.
- AC-d (vỏ) Reduced-motion: emulate reduce ⇒ getAnimations() của chỉ báo rỗng hoặc duration ≤ 1 ms, chữ giây vẫn đếm. Falsifier: animation quay còn chạy thì đỏ.
- AC-e (vỏ, tuỳ chọn) Lưới POST: POST không bọc task kéo > 1 s ⇒ rail «Working…»; GET và /ma/ không bao giờ. Falsifier: maKhap (7 GET /ma/nho) làm rail có `dang` thì đỏ.
- AC-f..m (mỗi chủ màn) bọc thao tác dài bằng JIG.task với nhãn và han: Git (writing git.js:350), Jenkins (busyCall jenkins.js:391, trigger :733, gate :711), Argo (sync/refresh, lô), Secrets (fetch/push, Compare :561/:974), API (Send/luồng, han 30/600), Setup (Check all, SSO, Scan), Waiting (approve), SSH (Connecting, Save). Falsifier mỗi màn: thao tác thật với cầu giả trễ 5 s ⇒ rail của màn có nhãn đúng.

## 4. Cỡ, chạm ai
- Phần vỏ (AC-a..d): M (jig.js, shell.html, ui.css, test DOM giả + e2e WebKit). AC-e thêm S nhưng đụng chung.js cùng lúc jig-lead gỡ :228 ⇒ làm sau.
- Nhãn: chạm 8 chủ màn (cho, jenkins, git, argo, secret, api, setup, ssh), mỗi màn S.
- Không chạm lõi, không cần stack mới (CSS/JS thuần). Không cần cầu: thời gian đo phía trang.
- Lệch prototype Midnight mới (M-K12) ⇒ Authority duyệt hình.
=> Lớn hơn S, nhiều chủ ⇒ đường jig-lead (PRD → Plan).

## 5. Prototype
Nên: một trang tĩnh (ui/mau.html hay tệp nháp) với rail có 2 màn đang chạy, dải «waiting for GitLab · 12 s», trạng thái warn, và bản reduced-motion để người dùng duyệt hình và ngưỡng (1 s / 8 s / han+15 s) trước khi giao 8 chủ.

## 6. Cách hiểu khác
- «tab» có thể là tab terminal SSH: đã có spinner khi đang nối (sh.js:276-278) nhưng không có «đang chờ lệnh» hay thời gian. Nếu người dùng chỉ nói SSH ⇒ việc của jig-svc-ssh, cỡ S. Nên hỏi lại.
- Câu hỏi cho người dùng: (1) chỉ báo ở rail, ở topbar, hay cả hai; (2) có muốn nút Cancel khi chờ lâu (cần AbortController + cầu huỷ tiến trình ⇒ chạm lõi runner) hay chỉ báo.
