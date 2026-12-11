# XÉT của jig-svc-ssh: PRD chỉ báo tác vụ (AC-484)

Ngày 2026-12-10. Đọc mã ở worktree `jig-app-chi-bao` (main 7f9388d). Không sửa mã, không chạy app.
Điều kiện đầu vào: **Q-V1 đã chốt (prd.md:106)**. SSH chỉ có vòng ở rail. Không có dải nổi, không có Cancel.

## 1. Kết luận
- **Đồng ý AC-484**, với điều kiện tách dòng SSH ra khỏi dòng chung AC-477..AC-484. Ba vế «Cancel dừng», «lô báo phần đã xong» và «đổi `subprocess.run` sang `runner.child_run`» đều **không áp dụng** cho SSH sau Q-V1.
- **Cỡ S.** Chỉ sửa `man/ssh/trang/sh.js` và thêm một test `.cjs`. Cầu không đổi (`man/ssh/cau/**` giữ nguyên).
- **Không chạm lõi**, không chạm stack. Chỉ cần jig-svc-vo làm xong AC-470 (`JIG.task`, `jigTasks()`) và AC-471 (rail `chay`) trước.
- **Không phụ thuộc AC-474 hay AC-475.** SSH gọi `JIG.post` thường, không cần header `X-Jig-Task`, vì không có đường huỷ.

## 2. Thao tác dài của màn SSH (Midnight, `man/ssh/trang/sh.js`)

Hạn ở cầu lấy từ `remote_run.ssh_remote(limit=25)` (`man/ssh/cau/remote_run.py:47-51`), trừ khi bảng ghi khác.

| # | Nút / lối vào | Route | Trang | Cầu, hạn | Nhãn đề xuất | `han` | Khai? |
|---|---|---|---|---|---|---|---|
| 1 | Mở tệp (cây, Go to File, reveal) | `POST /ssh/tep` | sh.js:973, :1188 | files.py, ssh 25 s | `Opening <tên tệp>` | 30 | có |
| 2 | Save / ⌘S | `POST /ssh/luu` (ghi) | sh.js:1090 | ssh 25 s | `Saving <tên tệp>` | 30 | có |
| 3 | Delete (sau hộp xác nhận) | `POST /ssh/xoa` (ghi) | sh.js:845 | `SSH_DELETE_SECONDS=120` (files.py:26, :379) | `Deleting <tên>` | 120 | có. Chỉ bọc `post`, không bọc `JIG.sleep(DEL_GONE_MS)` |
| 4 | Go to File ⌘P, Find Folder | `POST /ssh/tim` kieu ten/thu_muc | sh.js:922 | find, 30 s + 8 s (finder.py:13, :71) | `Listing files in <gốc>` / `Listing folders…` | 40 | có |
| 5 | Find in Folder ⌘⇧F | `POST /ssh/tim` kieu chu | sh.js:942 | grep, 30 s + 8 s | `Searching “<chữ>” in <thư mục>` | 40 | có |
| 6 | Upload (kéo thả, nút) | `POST /ssh/len` (XHR, ghi, lô) | sh.js:1249-1275 `pump` | communicate 120 s sau thân (files.py:248) | `Uploading <n> file(s) to <host>`. Một tác vụ cho cả hàng đợi, `t.tien(xong, tong)` | 3600 | có |
| 7 | Reopen last workspace | `POST /ssh/khoi-phuc` | sh.js:1219 | ≤ 6 × `ssh_open` (workspace.py:190-203) | `Reopening workspace` | 60 | có |
| 8 | Ask Claude | `POST /ssh/hoi-claude` | sh.js:1455 | chờ prompt `WAIT=30` (ask.py:15, :39-47) | `Asking Claude on <host>` | 40 | có |
| 9 | End on Host / đóng tab cuối | `POST /ssh/tat` tren_host | sh.js:343, :421 | ssh 15 s (sessions.py:141) | `Ending session on <host>` | 20 | có |
| 10 | Copy terminal text | `POST /ssh/chep-term` | sh.js:416 | ssh 10 s (copy_paste.py:28) | `Copying terminal text` | 15 | có |
| 11 | Ports: mở, đóng, mở lại tunnel; Look again | `POST /ssh/cong`, `/cong/dong`, `/cong/lai`; `GET /ssh/cong/nghe` | sh.js:487-534 | ssh -O 10 s (ports.py:40, :205) | `Opening port <mac>`, `Looking for ports` | 15 | có, trừ `GET /ssh/cong?kiem=1` |
| 12 | Open a Host | `POST /ssh/mo` | sh.js:247 | tmux 5 s. Đăng nhập diễn ra trong terminal, không trong request này | — | — | **không**: hầu như < 1 s. Tab đã có spin «Connecting…» (sh.js:276, :586), và đó là trạng thái kết nối, thuộc phần ngoài phạm vi (prd.md:22) |
| 13 | Reconnect | `POST /ssh/noi-lai` | sh.js:411 | ngắn | — | — | không, cùng lý do |
| 14 | Prepare download | `POST /ssh/tai-ve`, rồi `GET /ssh/tai` | sh.js:858-860 | `wc -c` 25 s, rồi trình duyệt tự tải | `Preparing download` | 30 | tuỳ chọn. Phần tải là việc của trình duyệt, không khai |

**Không khai** (đúng D-100 và xet/jig-svc-vo.md:61):
- `/ssh/trang-thai` (poll, sh.js:106);
- SSE `/ssh/su-kien`;
- WebSocket `/ssh/pty`;
- đọc lại cây mỗi 10 s `/ssh/thu-muc-nhieu` (sh.js:1307-1318; nút refresh tay dùng chung `refresh()`, cũng không khai);
- `saveWs` `/ssh/khong-gian` (sh.js:1235);
- `watchPorts` `GET /ssh/cong?kiem=1` (sh.js:125);
- hỏi tab đang chạy `lam:'chay'` (sh.js:336);
- `/ssh/xem-phu` (sh-lib.js:283, :309). Phần này nằm trong sh-lib (không DOM), đọc theo lô 4 luồng. Để sau.

**Huỷ được thật không:** câu này không đặt ra với SSH, vì không có Cancel. Đánh giá để ghi lại:
- `/ssh/tim` đã có đường huỷ riêng (`/ssh/huy-tim` → `ssh_cancel_search`, finder.py:30-37). Nó giết ssh, và script trên Host tự dừng khi stdin đóng (finder.py:20-27).
- Upload đã có Cancel riêng ở hàng đợi chân Explorer (`xhr.abort`, sh.js:1285). Host thấy thiếu byte thì tự xoá tệp tạm (files.py:232-235).
- Các lệnh còn lại đi qua ssh có ControlMaster (`ControlMaster=no` + ControlPath). Giết client có làm phiên con trên master dừng lệnh ở máy xa hay không thì không chắc (đúng như xet/jig-svc-loi.md:116 nêu).
- Thao tác ghi chỉ có thể «ngừng chờ» (Q-L2): Save và Delete. Không có Cancel nên không phát sinh.
- Hai đường huỷ riêng (tìm, upload) **giữ nguyên**, không nối vào `/tac-vu/huy`.

## 3. AC-484: đúng, đủ, đo được không

Dòng chung AC-477..AC-484 (prd.md:76) **sai cho SSH**:
- «Cancel dừng» mâu thuẫn với Q-V1.
- «huỷ giữa lô mà thông báo không nêu số đã xong» không có chỗ xảy ra (không Cancel ở dải). Upload đã tự báo từng tệp trong hàng đợi.
- «Cầu giả trễ 5 s: rail không có nhãn đúng»: harness SSH (`man/ssh/tests/sh_nap.cjs`) nạp `ui/jig.js` thật, nhưng không có shell và rail. Đo rail là việc của AC-471. AC-484 nên đo `jigTasks()` của trang.

Chữ đề xuất (một dòng riêng):

| AC | Chủ | FR | Điều phải đúng | Falsifier (DOM, không E2E) |
|---|---|---|---|---|
| AC-484 | ssh | FR-265, Q-V1 | Thao tác bấm dài của SSH (mở tệp, Save, Delete, Go to File, Find in Folder, Upload, Reopen workspace, Ask Claude, End on Host, Copy terminal, Ports) khai `JIG.task` với nhãn có tên tệp hay Host, `nguon` là tên Host, `huyDuoc:false`. Poll, SSE, pty, đọc lại cây 10 s và `saveWs` không khai. Đóng hộp Go to File hay Find in Folder thì tác vụ tìm kết thúc và cầu nhận `/ssh/huy-tim`. | `sh_nap` + `JIG.post` giả trễ 5 s + đồng hồ giả. Sai khi: trong lúc `/ssh/luu` chờ mà `jigTasks()` không có phần tử `man:'ssh'` với nhãn chứa tên tệp; xong mà `jigTasks()` còn phần tử; một phần tử SSH có `huyDuoc!==false`; chạy 3 nhịp đọc lại cây (`/ssh/thu-muc-nhieu` trễ 5 s) mà `jigTasks()` có phần tử; upload 3 tệp mà nhãn không có «3 files»; đóng hộp tìm khi `/ssh/tim` còn chờ mà sau 1 s `jigTasks()` còn tác vụ tìm, hoặc không có POST `/ssh/huy-tim`. |

Vế cuối (đóng hộp tìm) là phần **thêm** so với hôm nay. Hiện Midnight không gọi `/ssh/huy-tim`: `rg huy-tim man/ssh/trang/sh.js` không ra dòng nào. Đóng hộp ⌘P vẫn để `find` chạy tới 38 s. Nếu khai `JIG.task` mà không sửa chỗ này, rail sẽ quay «Listing files» sau khi người dùng đã đóng hộp, tức rail báo sai. Sửa nằm trong `sh.js` (onClose của modal ở sh.js:907-929, :931-953), vẫn cỡ S.

## 4. Xung đột với hành vi đang có
- **Q-V2 (`jigDangDo`) không được tính SSH.** Khung SSH không nằm trong `TRANG`/`khungDs()` (shell.html:460-463), nên đổi Project không nạp lại SSH. Nếu jig-svc-vo cộng `jigTasks()` của **mọi** iframe vào hộp hỏi đổi Project, thì upload hay Save ở SSH sẽ bật hộp hỏi vô cớ. Yêu cầu vo: chỉ cộng tác vụ của khung trong `khungDs()`. Nếu không thì SSH phải trả `jigDangDo` không kể tác vụ (sh.js:1481, :1486 giữ nguyên `busy`).
- **Warn quá `han` + 15 s chỉ có ở dải** (D-101). SSH không có dải, nên vế này không bao giờ hiện ở SSH. `han` của SSH chỉ còn tác dụng nếu vo cho rail đổi màu warn. PRD chưa nói rail có warn hay không: cần nói rõ, xem câu hỏi.
- Spin sẵn có trên nút Save (sh.js:1088), ô tìm (sh.js:913, :941), hàng đợi upload và tab «Connecting…» **giữ nguyên**. Vòng ở rail chỉ thêm, không thay.
- Rail SSH đã có `.count` ở góc trên phải (vo xet: ui.css:40). Vòng đặt ở góc trên trái theo vo, nên không đè.
- Cửa sổ tách `/ssh/tach` là trang 1.22, không qua shell: không khai, ngoài phạm vi.
- Gõ env (FR-171, `askWrite`, sh.js:33): hộp xác nhận nằm **trước** `JIG.task`, vì thời gian chờ người gõ không phải chờ hệ ngoài.

## 5. Chồng với PR #16 và PR #17
- `origin/feat/bo-phien-prod-2026-12-08` mang cùng thay đổi SSH với PR #16 (cùng 5 tệp, cùng diff). Không có gì riêng cho SSH.
- PR #16 sửa sh.js ở `render` (kéo cột, :58), SSE và poll (:88-110, thêm `frameHidden()`), `drawTree`/`dirSig` (:656-700), `tick` và `refresh(manual)` (:1303-1318). Thêm `man/ssh/tests/ssh_tang_toc.test.cjs` và dòng ở `tests/TESTS`.
- Chỗ AC-484 sửa (`connect` không đổi, `goToFile`/`findIn`, `openFile`, Save, Delete, `pump`, `reopenWs`, Ask Claude, Ports) **không trùng khối** với PR #16. Chỉ `tests/TESTS` có khả năng xung đột chữ một dòng.
- Phải rebase sau khi PR #16 vào main, theo prd.md §6.

## 6. Điều lead phải sửa trong PRD
1. Tách AC-484 khỏi dòng AC-477..AC-484 (prd.md:76) và dùng chữ ở §3.
2. prd.md:105: bỏ `ssh` khỏi danh sách «đổi `subprocess.run` sang `runner.child_run`». xet/jig-svc-loi.md:254 đã ghi điều kiện «nếu AC-484 có Cancel», và Q-V1 đã chốt không.
3. prd.md:106: chữ cái của Q-V1 lệch với xet/jig-svc-vo.md:122, nơi (a) là «dải nổi ở đáy màn SSH». Ghi rõ «SSH chỉ có rail, không dải, không Cancel» trong FR-262 hay FR-265, để Plan của vo không theo nhãn (a) của vo.
4. FR-265 «nối Cancel vào đường huỷ của cầu»: thêm ngoại lệ SSH (`huyDuoc:false`).
5. Q-V2: ghi rõ chỉ tính khung bị nạp lại khi đổi Project, nên SSH không tính.

## 7. Câu hỏi mới
- **Q-S1 (Authority / vo):** rail có đổi màu warn khi tác vụ quá `han` + 15 s không? Nếu không, ở SSH người dùng không bao giờ thấy «chờ lâu», trái mục tiêu 2 (prd.md:16). Đề xuất: tip rail thêm «No answer after N s».
- **Q-S2 (Authority):** khai Upload thành một tác vụ dài (có thể hàng chục phút với tệp lớn) có chấp nhận được không, khi vòng ở rail quay suốt? Đề xuất: có, vì người dùng rời màn SSH sẽ không còn thấy hàng đợi ở chân Explorer.
