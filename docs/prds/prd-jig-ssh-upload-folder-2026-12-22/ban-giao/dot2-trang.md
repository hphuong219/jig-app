# Bàn giao đợt 2: phía trang FR-319 (jig-svc-ssh, 2026-12-22)

AC: AC-751 (trang), AC-752, AC-753, AC-754 (hộp), AC-756 (trang), AC-757, AC-758, AC-761. Chưa commit. Chỉ sửa `man/ssh/trang/sh.js` và `sh-lib.js`. Không đổi cầu, không đổi hợp đồng của đợt 1. Không viết và không chạy test; đã qua `node --check`.

## Tệp đã đổi
| Tệp:dòng | Gì |
|---|---|
| `sh-lib.js:120` | `ctxSpec`: thêm `{ id: 'upload-dir', l: 'Upload Folder…' }` ngay sau `Upload Files`. Có ở cả menu chuột phải và `⋯` (`⋯` gọi `ctxItems(x.root, true)`). |
| `sh-lib.js:152-226` | Khối FR-319 thuần, không DOM: `TM_MAX`=2000, `TM_BYTES`=4 GiB, `TM_READ_MS`=5000, câu `TM_MANY`/`TM_BIG`/`TM_BAD` (giống cầu), `isJunk`, `segBad`, `shownName`, `folderProblem(dich, d)`, `pickedFolders(files)`, `walkEntry(root, max)` |
| `sh.js:710` | thêm input thứ hai `<input type="file" webkitdirectory hidden data-dir-in>` (không có `multiple`) |
| `sh.js:720` | `data-dir-in.onchange` → `pickFolder` |
| `sh.js:824-834` | `tree.ondrop`: thư mục (`webkitGetAsEntry().isDirectory`) gom vào `roots` rồi gọi `dropFolders`; **bỏ toast «A folder was skipped»**; nếu không có thư mục thì đi `enqueue` như cũ |
| `sh.js:873` | act `'upload-dir'`: đặt `dataset.upTo`, rồi `click()` input `[data-dir-in]` |
| `sh.js:1394-1401` | `enqueue(files, dir, xn)`: có `xn` thì không hỏi `askWrite` lần nữa (dùng khi thả lẫn tệp và thư mục) |
| `sh.js:1406-1411` | `pump`: nhãn rail đếm tệp của hàng thư mục (`q.n`) |
| `sh.js:1417-1422` | `pumpRun`: hàng `tm` chạy `tmRun`; nếu xong mà st vẫn là `'up'` (màn đóng) thì dừng bơm |
| `sh.js:1450, 1455` | `drawQueue`: hàng thư mục vẽ bằng `tmRow`; Cancel gọi `tmCancel` |
| `sh.js:1460-1611` | Khối mới: `tmPost`, `tmWhy`, `pickFolder`, `dropFolders`, `queueFolders`, `tmCheck`, `tmPlan`, `tmPrep`, `tmSend`, `tmRun`, `tmRead`, `tmEnd`, `tmCancel`, `tmRow` |

## Luồng
1. **Lấy thư mục**
   - Bảng chọn: `pickedFolders` chia tệp theo đoạn đầu của `webkitRelativePath`.
     - Có tệp mà `webkitRelativePath` không có `/` (app cũ chỉ cho chọn tệp) → `{old:true}`, toast warn «This version of Jig can only choose files here. Update Jig…». Không tải gì.
     - 0 tệp → toast info «Nothing to upload: the folder has no files…».
   - Kéo thả: `walkEntry` chạy DFS và gọi `readEntries` lặp tới khi lô rỗng. Lấy mọi thư mục, kể cả thư mục rỗng.
     - Vượt 2000 tệp hay 2000 thư mục thì dừng ngay giữa lúc duyệt, trả `TM_MANY`.
     - Gọi `file()` lấy File; cộng dồn mà vượt 4 GiB thì trả `TM_BIG`.
     - `errorCallback` → toast «Jig could not read this folder on the Mac. Nothing was uploaded.».
     - Một thư mục hỏng thì **không gửi gì** cả lượt thả, kể cả tệp thả kèm.
2. **Lọc rác (AC-761)**: `isJunk` chỉ áp cho **tệp**.
   - Bị bỏ: `.DS_Store`, `._<ít nhất 1 ký tự>`.
   - Vẫn lên: `._` trơn, `.DS_Store.bak`, thư mục tên `._x`.
   - Bảng chọn: tệp rác bị bỏ nhưng thư mục chứa nó vẫn vào `dirs`, nên thư mục chỉ có `.DS_Store` vẫn được tạo (rỗng). Trần đếm **sau** khi lọc.
3. **Kiểm ở trang (AC-755/756)**: `folderProblem` theo thứ tự trần số → tên hỏng (liệt kê ≤ 5 tên, `\xNN`) → tổng byte.
   - Luật giống `valid_new_name` của cầu: rỗng, `.`, `..`, `/`, <0x20, 0x7f, >255 byte UTF-8, surrogate lẻ, đường `dich/ten/rel` >1024 code point, `rel` trùng.
   - Hỏng → toast err `A/: <câu>`, **0 lời gọi cầu**, và không hỏi env.
4. **`askWrite` một lần** cho cả lượt (mọi thư mục cùng tệp thả kèm). Env thấp thì không có hộp.
5. **`tmPrep`** (cho mỗi thư mục, lần lượt):
   - Đẩy hàng `st:'chk'` («Checking…» + Cancel), rồi gọi `kiem`.
   - `kiem` lỗi → gỡ hàng, toast `A/: <loi> <≤5 tên>`. Tên `.` trong `lien_ket`/`xung_dot` hiện thành `A`.
   - `co:true` → hiện **một** `JIG.modal`:
     - `so_trung > 0`: `Cancel` / `Merge, skip existing` (primary, được focus mặc định) / `Merge and overwrite N` (danger).
     - `so_trung = 0`: `Cancel` / `Merge`.
     - Cancel hay Esc → `xong huy:true`, gỡ hàng, không toast, **không gọi `tao`**.
   - Xong bước này thì hàng chuyển `st:'up'` và gọi `pump`.
6. **`tmRun`** (trong `pumpRun`, theo thứ tự hàng đợi):
   - Gọi `tao`. Trả `het_han` (lô chờ quá 15 phút) → `kiem` lại một lần rồi `tao` lại. Lựa chọn cũ giữ nguyên; chưa hỏi thì là `bo_qua`, nên không bao giờ ghi đè im lặng.
   - Rồi gửi từng tệp qua `POST /ssh/len` với các header:
     - `X-Fa-Lo: ma`;
     - `X-Fa-Duong = encodeURIComponent(duong + "/" + rel)`;
     - `X-Fa-De: 1` chỉ khi `ghi_de` và tệp nằm trong `trung`;
     - `bo_qua`: tệp trùng **không gửi**.
   - Kết quả từng tệp:
     - `ton_tai` → coi là bỏ qua (`n--`);
     - `loi` → dừng lô, hàng `err` «Stopped after k of n files. <loi>».
7. **Đọc lại cây (AC-758)**: không đọc sau mỗi tệp.
   - Trong vòng gửi: chỉ khi `now() - seen >= 5000`, `seen` tính từ lúc `tao` xong.
   - Thêm một lần ở `tmEnd`.
   - Mỗi lần là một `reread` gồm `dir` và các thư mục đang mở bên trong `duong`.
   - Tệp lẻ (Upload Files) **vẫn** đọc lại sau mỗi tệp như trước: không đổi.
8. **`tmEnd`** (đúng một lần, cờ `it.end`):
   - Gọi `xong` (`huy` = đã Cancel).
   - `k = max(số tệp trang đã thấy ok, r.so của cầu)`.
   - Huỷ → toast info «Cancelled after k of n files. Uploaded files stay on the Host.».
   - Xong → hàng «Done · k files», gỡ sau `DONE_MS`. Có tệp bị bỏ qua thì thêm toast ok «A/: k files uploaded. m already on h were skipped.».
9. **Cancel (AC-757)**, `tmCancel`:
   - đặt `huy`, gọi `xhr.abort()`, gỡ hàng ngay;
   - vòng gửi kiểm `it.huy` ngay trước mỗi `tmSend` (đồng bộ tới `send`), nên không tệp nào bắt đầu sau Cancel;
   - đang `kiem` → `tmPrep` thấy `huy` rồi gọi `tmEnd`;
   - đang chờ trong hàng (chưa chạy) → gọi `tmEnd` ngay;
   - đang `tao` → sau khi `tao` trả thì `tmEnd(huy)`. Thư mục đã tạo vẫn còn; cầu ghi «, huỷ» 0/n.

## Hàng đợi (DOM)
Hàng thư mục là `.sh-qi[data-tm][data-qi]`. Trong đó:
- `.sh-qn` chứa `A/`, cộng `→ <đích>` khi đích không phải gốc cây;
- `.sh-qt` chứa `k/n files · p%`;
- nút `[data-qa="cancel"]`;
- thanh `.sh-qbar`.

`p` = (byte đã xong + byte đang gửi) / tổng byte sẽ gửi. Tổng = 0 thì `p` tính theo `k/n`. Lớp của hàng: `up` (cả lúc `chk`), `done`, `err`.

## Hành vi đổi so với trước
- Thả thư mục trước đây bị bỏ kèm toast warn. Nay lên cả cây.
- Menu có thêm một mục. `man/ssh/tests/ssh_midnight.test.cjs:384,387` khẳng định nguyên danh sách menu, nên **sẽ đỏ**. QC cần thêm `'Upload Folder…'` sau `'Upload Files'`.
- Nhãn rail AC-484: lượt có hàng thư mục đếm theo số tệp của thư mục.

## Chỗ chưa chắc
- Thả hai thư mục cùng lúc: hai lô, hai hàng. Hộp gộp hỏi lần lượt.
- Màn đóng (`el` rời DOM) giữa lô: hàng giữ `st:'up'`, không gọi `xong`, và không tự chạy tiếp (giống tệp lẻ hiện nay). Lần `pump` sau sẽ `tao` lại (cầu trả `goc` cũ) và gửi các tệp chưa có trong `it.ok`. Quá 15 phút thì cầu bỏ lô và ghi «bỏ dở».
- Cancel đúng lúc cầu đã ghi xong tệp đang gửi: trang lấy `r.so` từ `xong` nên k đúng theo cầu.
- `kiem` lỗi `can_go_env` (gõ env sai): chỉ toast câu của cầu.
- Tick 10 s (FR-208) vẫn đọc các thư mục đang mở như cũ, độc lập với lô. Khi đếm lệnh ssh cho AC-758, nên dừng tick hay chỉ đếm `reread` của lô.
- Tệp ẩn qua bảng chọn (`.env`) và symlink local: tuỳ WebKit, phải đo trên Mac.
- `node --check` qua. Chưa chạy trên WebKit thật.

## Gợi ý ca test (QC chọn)
1. **AC-751:** mở menu chuột phải (hàng thư mục và nền) và `⋯`: có `Upload Folder…` ngay sau `Upload Files`. Bấm vào thì `click()` rơi trên input có thuộc tính `webkitdirectory` (đọc thuộc tính trên input thật). Onchange với File không có `webkitRelativePath` → toast «Update Jig», 0 POST.
2. **AC-752:** File giả có `webkitRelativePath` `A/x`, `A/b/y`, `A/.env`, `A/b/c/z`. Kiểm `kiem.files[].rel` = {x, b/y, .env, b/c/z}, `co` = size. Tập `X-Fa-Duong` = `duong/…`, có `X-Fa-Lo`.
3. **AC-753:** Entries API giả: thư mục 250 tệp, `readEntries` trả lô 100, 100, 50, rồi []. Kết quả đủ 250 `/ssh/len`. Có thư mục rỗng `rong` → nằm trong `kiem.dirs`. Thả lẫn tệp `t.txt` + thư mục: `t.txt` đi `/ssh/len` không có `X-Fa-Lo`, và chỉ hỏi env một lần (PROD). Không còn toast «skipped». `errorCallback` → 0 POST.
   - Đột biến: gọi `readEntries` một lần → 100.
4. **AC-754:** `kiem` trả `co:false` → không modal. `co:true, trung:[x]`:
   - modal ba nút;
   - overwrite → `/ssh/len` của x mang `X-Fa-De:1`, các tệp khác mang `0`;
   - skip → không POST nào cho x;
   - Cancel → 0 `tao`, 0 `/ssh/len`, có `xong huy:true`.
5. **AC-756/755 trang:** 2000 tệp → có gọi `kiem`; 2001 → toast, 0 POST. Tổng đúng 4 GiB → gọi; +1 → chặn (File giả có `size`). Tên `a\x01`, đoạn 256 byte → 0 POST. Với Entries: trần chặn giữa lúc duyệt (thư mục giả vô hạn → dừng sau 2001 mục).
6. **AC-757:**
   - Cancel trong lúc XHR giả thứ 3 chưa onload → không `send` nào sau đó; toast đúng câu (`k` lấy `max` với `so` của `xong` giả).
   - Cancel lúc «Checking…» → không `tao`.
   - Hai hàng thư mục, Cancel một → hàng kia vẫn chạy.
   - Số `.sh-qi` = 1 cho lô 100 tệp.
7. **AC-758:** lô 500 tệp, `Date.now` giả không tăng → số POST `/ssh/thu-muc-nhieu` của lô = 1 (ở `tmEnd`). Cho `Date.now` tăng 1 s mỗi tệp → ≤ ⌈t/5⌉+1.
8. **AC-761:** `.DS_Store`, `b/._y` không vào `files`. `._`, `.DS_Store.bak`, `.git/x`, `node_modules/m` vẫn vào. Thư mục chỉ có `.DS_Store` → `dirs` có nó (bảng chọn) hay có thư mục (kéo thả).
- Đơn vị thuần: `sh-lib.js` export `pickedFolders`, `walkEntry`, `folderProblem`, `isJunk`, `segBad`, nạp thẳng trong node không cần DOM.

## Thử tay trên Mac (app đã dựng có AC-762)
1. Explorer → chuột phải một thư mục → `Upload Folder…` → chọn thư mục mẫu `A/{x, b/y, .env, b/c/z, .DS_Store}` → Upload. Trên Host có `A/x`, `A/b/y`, `A/b/c/z`, và `.env` (nếu WebKit trả). Không có `.DS_Store`. Cây hiện `A` với nhãn new.
2. Kéo `A` từ Finder thả lên một thư mục trong cây (có thêm thư mục rỗng `A/rong`): `A/rong` được tạo, không có toast «skipped».
3. Làm lại bước 2: hộp «A already exists on h» với `Merge and overwrite 3` / `Merge, skip existing` / `Cancel`. Thử từng nút. Với skip: toast «… were skipped».
4. Thư mục chứa ~200 MB → Cancel giữa chừng → toast «Cancelled after k of n files…». `ls -a` trên Host không còn `.fa-len.*`.
5. Host PROD: gõ `PROD` một lần cho cả thư mục.
6. Thư mục > 2000 tệp (ví dụ `node_modules` lớn) → toast trần ngay, không có hàng đợi.
7. App cũ (chưa có AC-762): `Upload Folder…` → bảng chọn chỉ chọn được tệp → toast «Update Jig…».
