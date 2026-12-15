---
title: "Jig: chỉ báo tác vụ đang chạy trên rail và topbar, kèm Cancel"
status: Q1, Q2 duyệt (2026-12-11); chờ PR #16, #17 vào main rồi LÀM. Q2-c: đóng hộp khi tác vụ trong hộp còn chạy thì huỷ tác vụ
created: 2026-12-10
---
# PRD: chỉ báo tác vụ đang chạy, kèm Cancel

**Mã:** FR-260..FR-266, AC-470..AC-486, D-100..D-105.
**Chủ:** jig-svc-vo (khung), jig-svc-loi (huỷ ở cầu), và 8 chủ màn (cho, jenkins, git, argo, secret, api, setup, ssh).
**Lệch prototype Midnight (M-K13; M-K12 đã thuộc `.pg-why` của PRD bỏ phiên PROD)**, nên Authority phải duyệt hình ở Q1.
**Lời Authority và các điều đã chốt:** `yeu-cau.md`. **XÉT sơ bộ:** `xet/jig-svc-vo-so-bo.md`.

## 1. Mục tiêu và người dùng
Persona 1 (DevOps), Persona 2 (backend dev) và Persona 3 (người duyệt) đều có thao tác chờ hệ ngoài 10–300 s: Approve MR, Trigger, Sync, push secret, Compare, Send API. Hôm nay họ chỉ thấy spinner im lặng trên nút. Rời màn thì không còn dấu nào, và không biết Jig còn đang chờ hay đã treo.

Mục tiêu:
1. Luôn biết màn nào đang chạy việc gì và đã chờ bao lâu, kể cả khi đang ở màn khác.
2. Phân biệt rõ ba trạng thái: đang chờ, chờ lâu, đã hỏng.
3. Huỷ được việc chờ lâu. Huỷ phải dừng thật ở cầu, không chỉ ẩn spinner.

Ngoài phạm vi:
- tab terminal SSH «đang chờ lệnh»;
- thanh tiến độ phần trăm;
- tự huỷ khi quá hạn.

## 2. Hiện trạng
Xem `xet/jig-svc-vo-so-bo.md` §1. Tóm tắt:
- Chỉ có `JIG.poller`/`liveChip` là dùng chung, và chỉ Jenkins, Waiting dùng. Các màn khác tự gắn `.spin` lên nút, không có số giây.
- Trang không có timeout. Cầu hết hạn ở 30–300 s tuỳ nguồn (`cau/runner.py:28-38` mặc định 300 s).
- `def.busy()`/`jigDangDo` gộp «chưa lưu» với «đang chạy», nên không dùng lại được.

## 3. Quyết định
- **D-100 Màn tự khai tác vụ.** Dùng `JIG.task(nhan, fn(t), {han=300, nguon, lo, baoHuy, huyDuoc})` trong `ui/jig.js` (phương án B).
  - `t = {id, signal, post, get, fetch, tien(n, tong), huy}`. Trang tự sinh `id` và gửi tới cầu qua header `X-Jig-Task`. Lô ở trang báo tiến độ bằng `t.tien(n, tong)`; lô chạy ở cầu thì trả `{xong, tong}`. `JIG.task` dựng toast «Cancelled. 2 of 5 MRs were already approved.».
  - Chỉ việc người dùng bấm mới khai. Poll nền và đọc nền (`?nen=1` của Waiting AC-459) không khai.
  - Lưới bọc fetch (phương án A, chỉ đếm POST) để sau, làm khi `ui/chung.js:228` đã gỡ (PRD bỏ phiên PROD).
- **D-101 Ngưỡng.** Đo phía trang, 1 Hz:

  | Thời gian | Hiển thị |
  |---|---|
  | 0–1 s | không có gì |
  | 1–8 s | dấu quay ở rail |
  | ≥ 8 s | dải ở topbar «<nhãn> · waiting for <nguồn> · N s», kèm nút Cancel |
  | quá `han` + 15 s | dải chuyển màu warn «No answer after N s — Jig is still waiting», Cancel vẫn còn |

  Lỗi thật vẫn là toast hay callout đỏ của màn.
- **D-102 Cancel dừng thật.** Mỗi tác vụ có `id`.
  - Trang huỷ: gửi `POST /tac-vu/huy {id}` **trước**, đợi POST của tác vụ trả; quá 1,5 s chưa trả mới `abort()` fetch. Mặc định cho mọi tác vụ, không có cờ (vòng 2 vo V1; giữ kết quả `{xong, tong}` của lô chạy ở cầu).
  - Cầu (`cau/runner.py`) giữ `id` trong `ContextVar`; `owner.spawn` tự mang vào luồng nền. `runner.run` chạy con trong nhóm riêng và huỷ bằng `killpg`.
    - Jenkins, GitLab, Argo và AWS gọi mạng trong tiến trình con, nên `killpg` là dừng thật.
    - Chỉ API (`man/api/cau/goi_api.py:310`, `:433`) gọi `urllib` trong cầu, nên cần `runner.open_url` ngắt socket theo `id` (AC-475).
  - Nhớ `id` đã huỷ 30 phút, để Cancel tới trước request mang `id` đó vẫn có hiệu lực. Khuôn `id`: `^[a-z0-9][a-z0-9-]{7,63}$`, sai khuôn trả 400 (lead chốt V7/L7).
  - Kết quả huỷ là `{loi:"Cancelled.", huy:true}`, kèm `khong_ro:true` khi lệnh ghi đã ra ngoài mà chưa có phản hồi và `xong`/`tong` với lô ở cầu. Giữ khoá `loi` để đệm (`runner.py:242`) không lưu kết quả huỷ như thành công (lead chốt Q-L1).
  - Header `X-Jig-Task` (lead chốt Q-L4). `POST /tac-vu/huy` là đường của cả Mac (`mac_post`), trả lời dưới 200 ms, gọi lại vẫn an toàn.
  - Hợp đồng Python và JSON: `xet/jig-svc-loi.md` §5.1 bản vòng 2.
  - Thao tác ghi theo lô (Approve nhiều MR, Trigger nhiều build, Sync nhiều app, push nhiều secret) chỉ dừng phần chưa gửi. Màn báo rõ phần nào đã ghi xong: «Cancelled. 2 of 5 MRs were already approved.».

- **D-103 Lô bị huỷ có ba nhóm.** `ok` (đã ghi xong), `khong_ro` (bị giết lúc đang gửi) và `chua_gui`. Câu báo không gộp `khong_ro` vào «chưa xong»: «Cancelled. 2 of 5 MRs were already approved. 1 may have been approved — check GitLab.». Lô mà cầu chạy nền sau khi POST trả (Jenkins Trigger: gửi, autoapprove, theo dõi 2 giờ) thì tác vụ chỉ phủ **pha gửi**; trang đọc `gui_xong`, `xong`, `tong` từ `/viec`.
- **D-104 Cầu: ai thuộc tác vụ.**
  - Luồng nền dùng chung (đệm `prod_access`, `_versions_bg`, autoapprove, dò profile, Compare tự chạy) bọc `with runner.task("")` để rời tác vụ; Cancel muộn không giết chúng.
  - `runner.submit`/`runner.pmap` thay `ThreadPoolExecutor` thô, để luồng con mang `id` (thử trên Python 3.14: `ex.map` không mang).
  - `runner.child_run(env=…)`; khi huỷ (131) hay hết giờ (124) trả phần đầu ra đã đọc; con Python chạy với `PYTHONUNBUFFERED=1`.
  - `runner.open_url` biến mọi ca huỷ (`RemoteDisconnected`, `IncompleteRead`, thân cụt không `Content-Length`) thành `Cancelled`, không bao giờ trả thân cụt như thành công.
  - `kill_group` công khai; Popen không có nhóm riêng thì `p.kill()`.
  - Activity: rc 130 ghi `huy` (nhãn «Cancelled»), rc 131 ghi `khong_ro`. Không ghi `loi`. `connections`, `project.rescan`, `sm_done` hỏi `cancelled()` trước khi ghi.
- **D-105 Cái gì không phải tác vụ.** Hộp xác nhận (mã, Touch ID) không tính: màn chỉ bọc từng lượt gọi cầu; lúc có hộp phủ thì đồng hồ tác vụ dừng. Poll nền, SSE, pty, đọc nền, dò profile, ngăn kéo MR không khai. Chờ đăng nhập trên trình duyệt (Sign in AWS SSO, Argo, Argo PROD) có khai, với `{chan:false}` (AC-483b). Thao tác không huỷ được (SSH, Ask Claude, Install AWS tools) khai với `huyDuoc:false`: có trên rail, không có Cancel.

## 4. Yêu cầu chức năng
- **FR-260 `JIG.task`.** Chạy `fn` và trả kết quả của `fn`. Trong lúc chạy, khung giữ `{id, nhan, nguon, luc, han, man}`. `fn` xong hay ném lỗi thì gỡ. Shell đọc qua `contentWindow.jigTasks()`, cùng origin.
- **FR-261 Rail.** Màn có tác vụ chạy quá 1 s thì `.rail-item` của màn đó có lớp `chay` (lớp `dang` đã có nghĩa «màn đang xem», shell.html:271) (vòng nhỏ quay ở góc icon, màu `--run`). Tip là «<Màn> — <nhãn> · N s», `aria-label` thêm «running: <nhãn>». Có nhiều tác vụ thì hiện tác vụ lâu nhất kèm «+n».
- **FR-262 Dải topbar.** Khi màn đang xem có tác vụ chạy từ 8 s, topbar hiện dải bên cạnh Connections, có nút Cancel. Tác vụ đang chạy ở màn khác thì không hiện dải; chỉ rail báo.
- **FR-263 Cancel.** Bấm Cancel thì huỷ theo D-102. Trong 2 s phải có kết quả: dải biến mất, màn hiện «Cancelled» (không phải lỗi đỏ), và với lô thì kèm phần đã xong.
- **FR-264 Reduced-motion và Calm.** Không quay mà dùng chấm tĩnh (`animation:none`, không chỉ 1 ms). Số giây vẫn đếm. Shell đọc `jig-giao-dien.motion` để biết Calm (hiện chỉ trang của màn đọc).
- **FR-265 Từng màn khai.** 8 màn bọc thao tác dài bằng `JIG.task`, có nhãn, `han` và `nguon` đúng, và nối Cancel vào đường huỷ của cầu. Danh sách thao tác, nhãn, thao tác nào dừng thật và thao tác nào chỉ «ngừng chờ» (Q-L2): bảng §1–§2 của `xet/jig-svc-<màn>.md`. SSH chỉ rail, mọi thao tác `huyDuoc:false` (Q-V1). Màn có lô mới phải báo phần đã xong (D-103).
- **FR-266 Không giết oan, không báo sai.** Kết quả bị huỷ không bao giờ hiện thành lỗi đỏ («Jig cannot be reached», «Gate not passed», «Token is missing…»), không ghi đè dữ liệu cũ (kết quả Compare, danh sách profile), không đánh đỏ Connections. Cancel tới muộn mà cầu đã xong thật thì không toast «Cancelled».

## 5. Tiêu chí nghiệm thu
| AC | Chủ | FR | Điều phải đúng | Falsifier (unit hay DOM, không E2E) |
|---|---|---|---|---|
| AC-470 | vo | FR-260 | `JIG.task` trả kết quả `fn`; `jigTasks()` có phần tử khi chạy, rỗng khi xong hay lỗi | `fn` ném lỗi mà `jigTasks()` còn phần tử thì sai |
| AC-471 | vo | FR-261 | Rail có `chay` khi tác vụ > 1 s, không bao giờ khi < 1 s; tip có nhãn và giây; `.dang` của màn đang xem không đổi | `dom_gia.cjs` + đồng hồ giả, bước 100 ms: tác vụ 300 ms mà có bước nào rail có `chay` thì sai; `JIG.poller` chạy 3 s mà `jigTasks()` không rỗng thì sai; màn đang xem mất `.dang` thì sai |
| AC-472 | vo | FR-262, D-101 | Dải từ 8 s, giây tăng; quá `han` + 15 s thì warn; xong thì mất trong ≤ 1 s | Đồng hồ giả: ở 10 s chữ không có số ≥ 9 thì sai; quá `han` + 15 s mà không có lớp warn thì sai |
| AC-473 | vo | FR-264 | Reduced-motion và Calm: vòng thành chấm tĩnh, giây vẫn đếm; shell biết Calm | Test đọc `ui/ui.css`: dưới `prefers-reduced-motion:reduce` hay `.st-calm` mà `.tv-vong` không có `animation:none` thì sai; DOM: `jig-giao-dien.motion==='calm'` mà shell không có `html.st-calm` (lúc nạp và khi `storage`), hay giây ngừng đếm thì sai |
| AC-474 | loi | D-102 | Runner có sổ tác vụ theo `id`; `POST /tac-vu/huy` kill cả nhóm tiến trình; trả `{huy:true}` | Lệnh giả `sleep 60` kèm con: sau huỷ 2 s còn tiến trình nào của nhóm thì sai; trả `loi` thay cho `huy` thì sai; thêm falsifier 9–10 của `xet/jig-svc-loi.md` vòng 2 (`runner.task("")`, `kill_group`) |
| AC-475 | loi | D-102 | HTTP đang chờ trong `nguon/*` ngắt được theo `id` | Server giả treo 60 s: sau huỷ 2 s lời gọi chưa trả thì sai; falsifier 5–10 vòng 2 (thân cụt, `IncompleteRead`, `RemoteDisconnected`) |
| AC-476 | vo | FR-263, D-102 | Cancel gửi `/tac-vu/huy` trước, abort sau 1,5 s; `t.get/post` nhận `du_an`, giữ `X-Jig-Project`; abort trả Response `{loi, huy:true}`; `jigTasks()` có cả khi không có shell (`tests/tac_vu_gia.cjs`) | Cầu giả: bấm Cancel mà POST `/tac-vu/huy {id}` đi sau abort thì sai; header thiếu `X-Jig-Project` thì sai |
| AC-477 | cho | FR-265, D-103 | Approve/Reject build, Approve MR, Merge và Refresh khai `JIG.task`; lô báo ba nhóm | Chữ và falsifier: `xet/jig-svc-cho.md` §2 |
| AC-478 | jenkins | FR-265, D-103, FR-266 | Plan, Trigger (pha gửi), Replay, Helm, Rebuild khai; huỷ không hiện «Gate not passed»/«Batch stopped» | `xet/jig-svc-jenkins.md` §3 (9 falsifier) |
| AC-479 | git | FR-265, D-103, FR-266 | 10 thao tác khai; 3 lô ở cầu dừng có chủ đích, trả `xong/tong`; câu huỷ không kèm «Nothing was …» | `xet/jig-svc-git.md` §3 (8 falsifier) |
| AC-480a | argo | D-104, FR-266 | Cầu Argo: việc xoá nền dừng ≤ 2 s; `refusal()` không biến huỷ thành «cannot be reached»; `argo_sso` qua `open_url` | `xet/jig-svc-argo.md` (phần cầu) |
| AC-480b | argo | FR-265, D-103 | Trang Argo: 16 thao tác khai; `get/post` không biến AbortError thành `mang`; lô Sync đếm theo app đã gửi | `xet/jig-svc-argo.md` (phần trang) |
| AC-481a | secret | D-104, FR-266 | Cầu Secrets: huỷ thì con chết, khoá nhả, tệp không đổi, Compare không ghi đè, Push trả `xong/tong` đúng | `xet/jig-svc-secret.md` §3 (skill giả) |
| AC-481b | secret | FR-265 | Trang Secrets: Fetch, Refresh, Push, Fill, Compare khai | `xet/jig-svc-secret.md` §3 (DOM) |
| AC-482 | api | FR-265, D-104, D-105 | 4 thao tác khai; bọc từng POST, không bọc hộp xác nhận; luồng báo `xong`, `tong`, `ghi_xong` | `xet/jig-svc-api.md` §2 (9 falsifier) |
| AC-483a | setup | FR-265, D-104 | Check everything, Test, List accounts, Find, Rescan, Check PROD access, Scan khai; `check_all` qua `runner.pmap` | `xet/jig-svc-setup.md` |
| AC-483b | setup | FR-265, D-105 | Chờ trình duyệt (SSO, Argo, Argo PROD) khai `{chan:false}`; Install AWS tools `huyDuoc:false` | `xet/jig-svc-setup.md` |
| AC-484 | ssh | FR-265, D-105 | 11 thao tác khai `huyDuoc:false`; đóng ⌘P/⌘⇧F gọi `/ssh/huy-tim` | `xet/jig-svc-ssh.md` §3 |
| AC-486 | vo | D-104, FR-266 | Cầu của khung: Activity ghi `huy`/`khong_ro`; `connections`, `rescan`, `sm_done` không ghi khi bị huỷ | `xet/jig-svc-vo.md` vòng 2 V3, V4 |
| AC-485 | vo | FR-262 | Có prototype tĩnh được Authority duyệt (rail có 2 màn chạy, dải, warn, Cancel, reduced-motion) | — (cổng Q1) |

Falsifier «rail có nhãn» của các màn đo bằng `jigTasks()` và header `X-Jig-Task`, vì test DOM của màn không có rail (V9).

## 6. Màn bị chạm
- **Khung** (jig-svc-vo): `ui/jig.js`, `shell.html`, `ui/ui.css`.
- **Lõi** (jig-svc-loi): `cau/runner.py`, route `/tac-vu/huy`, cách ngắt HTTP trong `nguon/*` (chung). Khai `pham-vi.md` cho sổ tác vụ.
- **8 màn (cỡ sau XÉT):** cho S (M nếu tính Refresh), jenkins M, git M, argo 480a M + 480b M, secret 481a + 481b (tổng M), api M, setup 483a M + 483b S, ssh S. Khung: AC-470 M+, 471 M, 476 M, 486 S. Lõi: AC-474 M, 475 M.
- **Đụng nhánh khác:**
  - PRD bỏ phiên PROD sửa `shell.html` và `ui/chung.js:228`.
  - PR #16 (perf) sửa `shell.html` (AC-460) và nhiều trang màn.

  Phần LÀM của nhánh này phải rebase sau khi hai nhánh kia vào main.

## 7. Câu hỏi mở
- Q1-H **CHỐT 2026-12-10:** Authority «duyệt giao diện và ba ngưỡng» (prototype/prototype.html; 1 s rail, 8 s dải topbar có Cancel, han+15 s cảnh báo).
- Q-L2 **CHỐT 2026-12-10 (đồng ý):** lệnh ghi đơn đã gửi mà chưa có phản hồi (ví dụ Merge một MR). Lõi đề xuất vẫn cho Cancel: thôi chờ, dừng tiến trình, báo «sent, result unknown — check <nguồn>», không tự thử lại. Không giới hạn riêng cho PROD (Q-L3).
- Chạm thêm: jenkins, git, argo, secret, api, setup đổi `subprocess.run` sang `runner.child_run` (gộp vào AC của từng màn; bảng ở `xet/jig-svc-loi.md` vòng 2 L8; SSH không đổi). `pham-vi.md`, `tests/pham_vi.py`, `tests/LOI` do lead và Lõi khai trong AC-474.
- Q-V1 **CHỐT 2026-12-10 (a):** Authority «a, SSH chỉ dùng rail» — SSH không có dải nổi, không có Cancel. Câu gốc: màn SSH ẩn topbar (shell.html:698-700), nên dải và Cancel không hiện ở SSH. Cách xử lý: SSH chỉ có rail; hoặc dải nổi riêng cho SSH; hoặc Cancel ở chỗ khác.
- Q-V2 **CHỐT 2026-12-10 (có):** Authority «có, đổi Project thì hỏi lại» — tác vụ đang chạy tính vào `jigDangDo`, đổi Project khi còn tác vụ chạy thì hỏi trước khi bỏ việc.

- Các câu kỹ thuật của Lõi (khoá `id`, ngắt urllib, ghi đơn chưa phản hồi, PROD) đã trả ở `xet/jig-svc-loi.md` và Q-L2, Q-L3.

**Lead chốt sau XÉT vòng 2 (2026-12-10):**
- Q-L1: kết quả huỷ `{loi:"Cancelled.", huy:true}`, ghi đã ra mà chưa phản hồi thì thêm `khong_ro:true`; nhớ `id` 30 phút; Activity `huy`/`khong_ro`. Không dùng `{loi:"huy"}` vì `loi` là câu cho người đọc.
- V7/L7: khuôn `id` của Lõi vòng 2.
- V1/Q-API-6: huỷ cầu trước, abort sau 1,5 s, là mặc định.
- Q-C1: Refresh của Waiting khai `JIG.task`, gộp vào AC-477.
- Q-G2: Approve bị huỷ lúc đang gửi dùng câu chung của Q-L2. Q-G3: ngăn kéo MR không khai.
- Q-S5, Q-S6: Sign in AWS và dò profile không khai.
- Q-A2: Ask Claude `huyDuoc:false`. Q-A3: xoá bị huỷ ghi `huy` (AC-486), không mượn `dung`. Q-A4: lô Sync đếm theo app đã gửi tới Argo.
- Q-V6: dùng AC-486 cho phần cầu của Khung.
- Q-G1 (AC-479 trước hay sau AC-519 của PRD tăng tốc Nhóm 2): xếp ở Plan.

**Q1-a..k CHỐT 2026-12-11:** Authority «oke» với cả 11 đề xuất dưới đây (b = không hỏi lại khi đổi Project, tức cờ `{chan:false}`).
- Q1-a (V5, Q-S1 ssh): rail đổi màu warn khi quá `han`+15 s, ở mọi màn (SSH không có dải nên chỉ thấy ở rail). Đề xuất: có, kèm thêm một khung prototype.
- Q1-b (Q-V4, Q-S2 setup): cờ `{chan:false}` cho tác vụ chờ trình duyệt đăng nhập, để đổi Project không hỏi lại. Đề xuất: có.
- Q1-c (Q-S1 setup): Install AWS tools không có Cancel (giết brew/pip giữa chừng để lại `.venv` dở). Đề xuất: không Cancel.
- Q1-d (Q-A1): Cancel lúc Sync đang chạy chỉ ngừng chờ, không gọi Terminate trong Argo. Đề xuất: không terminate.
- Q1-e (Q-J1): Trigger lô chỉ hiện trên rail lúc đang gửi, không hiện suốt 2 giờ theo dõi. Đề xuất: có.
- Q1-f (Q-J2, D-103): câu báo «Cancelled. k of n builds were already triggered. X may have been triggered — check Jenkins.». Đề xuất: duyệt.
- Q1-g (Q-C3): sau huỷ, mục «không rõ kết quả» tự đọc lại ngay một lần. Đề xuất: có.
- Q1-h (Q-G4): Create tags bị huỷ giữa chừng thì người dùng bấm Build lại, không có «resume». Đề xuất: đúng.
- Q1-i (Q-S2 ssh): Upload lớn để vòng rail quay hàng chục phút. Đề xuất: chấp nhận.
- Q1-j (Q-API-7): huỷ request đọc ở PROD không ghi Activity. Đề xuất: không ghi.
- Q1-k (Q-V6): `chu.toml` giao `tests/tac_vu_gia.cjs` (cầu giả cho test các màn) cho jig-svc-vo. Đề xuất: có.
- Q1-k: thêm `tests/tac_vu_gia.cjs` vào `tep` của jig-svc-vo cùng lúc khai đơn vị AC-476 (tệp chưa có, khai sớm thì chu.py báo MẪU RỖNG).
