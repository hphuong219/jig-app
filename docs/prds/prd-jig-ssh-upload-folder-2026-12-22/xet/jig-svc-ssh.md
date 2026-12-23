# XÉT — Upload Folder ở màn SSH (jig-svc-ssh, 2026-12-22)

Yêu cầu: «làm tính năng cho upload folder từ local ở màn ssh đi». Chỉ đọc mã, chưa sửa gì.

## 1. Hiện upload làm thế nào

| Bước | Ở đâu | Ghi chú |
|---|---|---|
| Chọn tệp | `man/ssh/trang/sh.js:710` `<input type="file" multiple hidden data-file-in>`; menu `Upload Files` `sh-lib.js:120` → `sh.js:872` | Chỉ tệp. |
| Bảng chọn native | `app/main.swift:1732-1737` `runOpenPanelWith`: `o.canChooseDirectories = false` (cứng) | **Bảng chọn không cho chọn thư mục**, kể cả khi `<input>` có `webkitdirectory`. Tệp của lõi. |
| Kéo thả từ Finder | `sh.js:822-834`: `webkitGetAsEntry().isDirectory` thì **bỏ**, toast «A folder was skipped. Only files can be uploaded.» | API Entries của WebKit đã có sẵn, chỉ đang bị bỏ qua. |
| Hàng đợi | `sh.js:1392-1449` `enqueue` → `pump` → `pumpRun`: **một POST `/ssh/len` cho mỗi tệp**, tuần tự, XHR có `upload.onprogress`. Cancel thì `xhr.abort()`. Tên trùng thì hiện `Overwrite`/`Skip` trên từng hàng. | Xong mỗi tệp thì `reread(x,[it.dir])` (`sh.js:1430`), tức thêm một lệnh ssh nữa, và `x.open.add(it.dir)`. |
| FR-171 | `enqueue` hỏi `askWrite` **một lần cho cả lô** (`sh.js:1396`); cầu kiểm `X-Fa-Xac-Nhan` (`man/ssh/cau/__init__.py:89-99`) | D-122: không chặn PROD, chỉ gõ tên env. |
| Cầu | `RAW_POST["/ssh/len"]` (`__init__.py:162-165`) → `files.ssh_upload` (`man/ssh/cau/files.py:213-262`) | Thân thô đọc 64 KB một lần, đẩy vào stdin của `ssh … host sh` qua ControlMaster (`remote_run.ssh_commands`, `remote_run.py:41`). `env=remote_run.clean_env()` (AC-747). |
| Trên Host | script ở `files.py:223-227` | Thư mục cha phải **có sẵn** và ghi được; ghi vào tệp tạm `.fa-len.$$` (`set -C`), so đủ byte rồi mới `mv`/`cat >`; ghi đè thì giữ bản cũ để khôi phục. Đích là thư mục thì báo lỗi. |
| Giới hạn | `SSH_UPLOAD_LIMIT = 4 GB` mỗi tệp (`files.py:23`); tên: không `.`/`..`/rỗng, đường ≤1024, không `\0 \n \r` (`valid_path`, `files.py:31`) | Không giới hạn số tệp. Không tạo thư mục cha. Quyền tệp mới: `0666 & ~umask` (không có bit x). |
| Nhật ký | `activity.log_event("SSH-LEN", host path nB)` mỗi tệp (`files.py:260`) | |

Tải **về** thư mục đã có, dùng `tar -czf -` trên Host (`files.py:165`). Vậy Jig đã giả định Host có `tar`.

## 2. Ba cách lấy thư mục trong WKWebView

| Cách | Chạy được không | Được gì, mất gì |
|---|---|---|
| **a. `<input webkitdirectory>` + bảng chọn native** | Được, nếu lõi đổi **một dòng** `main.swift:1735`: `o.canChooseDirectories = p.allowsDirectories` (và `o.canChooseFiles = !p.allowsDirectories`). WebKit tự duyệt cây rồi trả `File` có `webkitRelativePath`. | Có tệp ẩn. **Không thấy thư mục rỗng.** Symlink: WebKit đi theo hay bỏ thì chưa rõ, phải đo trên Mac. Không có mode tệp. |
| **b. Kéo thả thư mục (Entries API)** | Được, không chạm lõi: `webkitGetAsEntry()` → `createReader().readEntries()`. | **Bẫy: `readEntries` trả theo lô (WebKit/Chrome lô 100), phải gọi lặp tới khi rỗng.** Có thư mục rỗng. Không có mode tệp. |
| c. Swift trả đường dẫn local cho cầu, cầu tự chạy `tar c \| ssh tar x` | Chạy được, nhưng phải thêm message handler Swift và route nhận đường dẫn local | Giữ mode, symlink, thư mục rỗng, nhanh nhất. **Mở bề mặt mới**: trang xin cầu đọc một đường local bất kỳ rồi đẩy lên Host, nên cần vé do Swift cấp. Chạm lõi nhiều. Kéo thả cũng không cho đường dẫn. **Không đề xuất cho v1.** |

Đề xuất v1: làm cả **a** (một dòng lõi) và **b** (không chạm lõi), cùng một đường chuyển lên Host.

## 3. Đường chuyển lên Host

| Cách | Hợp với màn không | Nhận xét |
|---|---|---|
| **A. Dùng lại `/ssh/len` mỗi tệp, thêm một bước "kiểm trước" tạo cây thư mục** | Hợp nhất | Giữ nguyên ghi nguyên tử từng tệp, tiến độ, Cancel, FR-171, ControlMaster, `clean_env`. Giá: một exec ssh mỗi tệp qua mux, ước 50–150 ms/tệp trên LAN, tức khoảng 1–3 phút cho 1000 tệp nhỏ. Chưa đo. |
| B. Trang tự dựng tar ustar/pax thành `Blob` (ghép header với `File` theo kiểu lười, không chép vào RAM), một POST, Host `tar -x` | Được, không cần thư viện | Nhanh với nhiều tệp nhỏ. Nhưng: mất ghi nguyên tử từng tệp (Cancel để lại tệp dở); tên dài cần header pax (busybox kém); `tar -x` đi theo symlink thư mục đã có trên Host (rủi ro ở §4); `-k` giữ tệp cũ khác nhau giữa các bản tar. Để v2 nếu A chậm. |
| scp -r / rsync | Không | Cầu không có tệp local (trình duyệt giữ). rsync có thể không có trên Host. |

**Đề xuất A**, gồm:
1. Trang gom danh sách `{rel, File}` cùng các thư mục (lấy cả thư mục rỗng khi kéo thả).
2. Kiểm ở trang trước khi gửi gì:
   - mỗi đoạn tên phải qua `valid_new_name` (`files.py:270`), đường ≤1024;
   - số tệp ≤ N, tổng dung lượng ≤ 4 GB;
   - bỏ `.DS_Store` và `._*` (chờ chốt).
3. Route mới **`POST /ssh/len-thu-muc`** (JSON, đi qua `typed_write`), gửi `{host, dich, ten, dirs[], files[]}`. Danh sách đi qua stdin, ngăn bằng NUL. Host:
   - kiểm `dich` ghi được;
   - báo `dich/ten` đã có chưa, và danh sách tệp trùng;
   - chặn symlink (xem §4);
   - sau khi người dùng chọn: `mkdir -p` mọi thư mục.

   Gộp kiểm và tạo vào một route (`buoc: "kiem" | "tao"`) cũng được.
4. Từng tệp đi qua `/ssh/len` như cũ, kèm `X-Fa-De` theo lựa chọn ở bước trùng.
5. Hàng đợi có **một hàng cho mỗi thư mục**: `A/ — 37/120 files · 45%`, Cancel. Không hiện 120 hàng.
6. `reread` chạy **một lần khi xong**, hay tối đa mỗi vài giây. Không chạy sau mỗi tệp như `sh.js:1430` đang làm: làm thế thì số lệnh ssh gấp đôi.

## 4. An toàn

- **Đích nằm ngoài thư mục đang xem.** Đích luôn là `dich/ten/rel`. Cầu ghép rồi kiểm `valid_tree`; mọi đoạn của `rel` phải qua `valid_new_name`, nên `..`, `/`, ký tự điều khiển và tên quá 255 byte đều bị từ chối **trước khi ghi bất cứ gì**.
- **Symlink trên Host (rủi ro thật).** Gộp vào `dich/A` đã có, mà trong đó `A/b → /etc` hay `→ ~/.ssh`, thì `/ssh/len` với `dich/A/b/y` sẽ ghi ra ngoài. Script hiện tại chỉ kiểm `[ -d "$d" ] && [ -w "$d" ]`, mà cả hai đều theo link. Bước kiểm phải:
  - với mỗi thư mục trong danh sách đã có trên Host: `[ -L ]` thì từ chối;
  - hoặc so `cd -P` có còn nằm dưới `$(cd -P dich/A)` không.

  Thêm vào đó, `/ssh/len` của lô thư mục nên gửi kèm gốc (`X-Fa-Goc`) để script kiểm lại `pwd -P` của thư mục cha trước khi `mv`. Lý do: bước kiểm và bước ghi cách nhau một khoảng, link có thể xuất hiện ở giữa.
- **Symlink phía local.** Trình duyệt không cho biết tệp nào là link. Link vòng tới thư mục cha có thể làm danh sách phình ra, nên trần số tệp là chốt chặn.
- **PROD (D-122).** Không chặn. Gõ tên env **một lần cho cả thư mục**; bước kiểm và mọi POST tệp đều mang `xac_nhan`.
- **Ghi đè.** Không bao giờ ghi đè mà không hỏi; tệp ghi đè vẫn giữ cách khôi phục bản cũ như hiện tại.

## 5. AC đề xuất (kèm falsifier)

| AC | Phát biểu đo được | Falsifier (cách làm sai mà test phải bắt) |
|---|---|---|
| U1 | Menu chuột phải và menu `⋯` của Explorer có `Upload Folder…` cạnh `Upload Files`. Bảng chọn macOS cho chọn thư mục (nút Open sáng khi chọn một thư mục). | `main.swift` vẫn `canChooseDirectories=false`: thư mục mờ. Hay input thiếu `webkitdirectory`: chọn được tệp, không chọn được thư mục. |
| U2 | Local `A/{x, b/y, .env, b/c/z}` lên Host thành `dich/A/x`, `dich/A/b/y`, `dich/A/.env`, `dich/A/b/c/z`, sha256 khớp từng tệp. | Làm phẳng (mọi tệp nằm thẳng trong `dich`); bỏ tệp ẩn; mất cấp `b/c`. |
| U3 | Kéo thả thư mục từ Finder vào cây cho kết quả như U2, và **tạo cả thư mục con rỗng**. Thả lẫn tệp và thư mục thì cả hai đều lên. Thư mục có 250 tệp ngang hàng lên đủ 250. | Toast «A folder was skipped» vẫn còn. `readEntries` chỉ gọi một lần, nên chỉ lên 100 tệp. |
| U4 | `dich/A` chưa có thì không hỏi. Đã có thì hỏi **một hộp cho cả thư mục**, nêu số tệp trùng, với `Merge and overwrite N` / `Merge, skip existing` / `Cancel`. Không hỏi lại từng tệp. | Mỗi tệp trùng thành một hàng Overwrite/Skip; ghi đè im lặng; Cancel vẫn tạo thư mục. |
| U5 | Tên có `..`, ký tự điều khiển hay đoạn quá 255 byte: từ chối cả lô **trước khi** tạo thư mục, liệt kê tên hỏng. Host có `dich/A/b → /tmp/ngoai`: gộp `A/b/y` bị từ chối, `/tmp/ngoai/y` không xuất hiện. | Tạo thư mục rồi mới báo lỗi tên. Script chỉ `[ -d ]`, nên `y` được ghi vào `/tmp/ngoai`. |
| U6 | Quá N tệp hay quá 4 GB tổng thì báo ngay, không gọi cầu. | Lô 2001 tệp bắt đầu tải; trần chỉ đặt theo từng tệp. |
| U7 | Hàng đợi có một hàng cho mỗi thư mục, hiện `k/n files` và %. Cancel: không có tệp nào bắt đầu sau Cancel, không còn `.fa-len.*` trên Host, toast «Cancelled after k of n files. Uploaded files stay on the Host.» | Còn tệp tiếp tục lên sau Cancel; sót tệp tạm; hàng đợi vẽ n hàng. |
| U8 | Số lệnh ssh của một lô bằng n tệp + bước kiểm/tạo + tối đa ⌈thời gian/5 s⌉ lần đọc lại cây. 500 tệp nhỏ xong trong T giây trên LAN (chờ chốt T). | `reread` sau mỗi tệp, nên số ssh xấp xỉ 2n. |
| U9 | Host PREPROD/PROD: gõ env một lần. Gửi bước kiểm/tạo thẳng mà không có `xac_nhan` thì không tạo thư mục nào. | Route mới không bọc `typed_write`. |
| U10 | Nhật ký thao tác có **một dòng cho mỗi lô** `SSH-LEN-TM host dich/A n tệp, B byte, k ghi đè, huỷ?`, không có nội dung tệp. Dòng từng tệp: chờ chốt. | 1000 dòng `SSH-LEN`; có tên tệp trong dòng tóm tắt dài vô hạn. |
| U11 | (nếu chốt) `.DS_Store` và `._*` không lên Host. | Tệp rác macOS xuất hiện trên Host. |

## 6. Cỡ và chạm ai

- **Cỡ: M.** Phần SSH gồm `sh.js` (menu, input thứ hai, kéo thả, hàng đợi theo lô, `reread` gom), `sh-lib.js:120`, route mới ở `man/ssh/cau/__init__.py`, và script kiểm/tạo cùng kiểm gốc ở `files.py`.
- **Chạm lõi: có, một dòng** ở `app/main.swift:1735`. Bảng chọn thư mục đi qua delegate WKWebView chung, không làm được trong phần SSH. Không đổi thì vẫn làm được kéo thả (b), nhưng mất mục menu. Đổi dòng này cũng ảnh hưởng mọi `<input>` khác trong app: chỉ input có `webkitdirectory` mới thấy khác (`p.allowsDirectories`), input thường giữ như cũ. Đổi Swift thì phải dựng lại app.
- **Chủ khác (vo):** không. Hộp hỏi dùng `JIG.confirm` hay `askWrite` có sẵn.
- **Stack:** không thêm gì. Entries API và `webkitdirectory` là API của WebKit; không cần thư viện tar (đường A).
- Thử tay trên Mac là bắt buộc (bảng chọn native, kéo thả từ Finder). .203 không thử được hai thứ này.

## 7. Câu Authority cần chốt

1. Tên `A` đã có ở đích: chỉ có gộp (Merge overwrite / Merge skip / Cancel), hay thêm `Upload as "A 2"`?
2. Trần: N tệp (đề xuất 2000, bằng `SSH_MAX_FILE`) và tổng 4 GB, có được không?
3. Bỏ `.DS_Store` và `._*`? Thư mục `.git` và `node_modules` có cần cảnh báo hay cho bỏ không?
4. Bit thực thi bị mất (trình duyệt không cho biết mode): chấp nhận cho v1? Nếu không chấp nhận thì phải theo đường c (chạm lõi nhiều, cỡ L).
5. Cancel giữa chừng: giữ các tệp đã lên (đề xuất), hay xoá phần đã lên (nguy hiểm khi đang gộp vào thư mục có sẵn)?
6. Nhật ký: chỉ một dòng cho mỗi lô, hay giữ cả dòng từng tệp?
7. Ngưỡng tốc độ T cho U8, hay chỉ đo rồi ghi lại, nếu chậm thì làm đường B ở v2?
