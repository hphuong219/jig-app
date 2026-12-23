# Bàn giao đợt 1 — phía cầu FR-319 (jig-svc-ssh, 2026-12-22)

AC: AC-754 (cầu), AC-755, AC-756 (cầu), AC-759, AC-760. Chưa commit. Chưa đụng trang (đợt 2). Không viết hay chạy test; chỉ `py_compile` và `sh/bash/dash/zsh -n` trên script Host sinh ra.

## Tệp đã đổi
| Tệp:dòng | Gì |
|---|---|
| `man/ssh/cau/__init__.py:139` | route `POST /ssh/len-thu-muc` bọc `typed_write` (mọi bước: kiem, tao, xong) |
| `man/ssh/cau/__init__.py:169-170` | `BODY_MAX["/ssh/len-thu-muc"]` ≈ 24.8 MB (2×2000 mục × (6·1024+64) + 64 KB); mặc định 64 KB không đủ |
| `man/ssh/cau/files.py:10` | `import threading` |
| `man/ssh/cau/files.py:32-37` | hằng `SSH_BATCH_*`; biến module `ssh_batches` (dict), `ssh_batch_lock` (Lock) |
| `man/ssh/cau/files.py:220-234` | `script_upload_batch`: script Host cho một tệp của lô (cd -P, so pwd -P với gốc, chặn ghi xuyên link) |
| `man/ssh/cau/files.py:237-288` | `ssh_upload`: header mới `X-Fa-Lo`; có thì kiểm `batch_file_check`, dùng `script_upload_batch`, không ghi `SSH-LEN`, đếm vào lô (`batch_file_done`) |
| `man/ssh/cau/files.py:418-643` | khối FR-319: `shown_name`, `valid_segment`, `batch_plan`, `script_folder_check`, `script_folder_create`, `batch_marks`, `batch_problem`, `batch_log`, `batch_purge`, `batch_check`, `batch_create`, `batch_finish`, `batch_file_check`, `batch_file_done`, `ssh_upload_folder` |

Dòng phạm vi (báo lead, SSH ngoài quét `tests/pham_vi.py`): `files.ssh_batches` — mã lô → lô thư mục đang tải, cả Mac, theo Host, không theo Project (như `files.ssh_fetch`); khoá `files.ssh_batch_lock`. Không mở luồng mới; ssh đi `remote_run.ssh_remote` (clean_env) hay `Popen(..., env=remote_run.clean_env())` sẵn có.

## Hợp đồng route (cho đợt 2 trang)

Mọi yêu cầu là JSON `POST /ssh/len-thu-muc`, luôn kèm `host` và `xac_nhan` (tên env khi Host PREPROD/PROD; env thấp bỏ trống). Thiếu/sai `xac_nhan` ở PREPROD/PROD → `{"loi": "Type PROD to confirm. Nothing was sent.", "can_go_env": "PROD"}`, không lệnh ssh nào (cả ba bước).

### 1. `buoc: "kiem"` — chỉ đọc
Vào:
```json
{"host": "h", "buoc": "kiem", "dich": "/srv/app", "ten": "A",
 "dirs": ["b/c", "rong"], "files": [{"rel": "x", "co": 12}, {"rel": "b/y", "co": 0}, {"rel": ".env", "co": 5}],
 "xac_nhan": ""}
```
- `dich`: thư mục đích tuyệt đối (thư mục đang chọn trong cây). `ten`: tên thư mục gốc local (`A`). `rel`: đường tương đối DƯỚI `A` (không có `A/` đầu), ngăn bằng `/`. `co`: `File.size` (int ≥ 0).
- `dirs`: thư mục (kể cả rỗng) dưới `A`; thư mục cha của mọi tệp cầu tự thêm, trang không bắt buộc gửi.
- Trần: `files` ≤ 2000, `dirs` ≤ 2000, tổng `co` ≤ 4 GiB (4·1024³). Đúng 2000 / đúng 4 GiB thì nhận.

Ra khi được:
```json
{"ma": "<mã lô>", "duong": "/srv/app/A", "co": true, "trung": ["x", "b/y"], "so_trung": 2, "so_tep": 3, "so_thu_muc": 3, "byte": 17}
```
- `co`: `dich/A` đã có (là thư mục thật). `false` thì trang không hỏi, đi thẳng `tao`.
- `trung`: `rel` tệp đã có trên Host (sắp xếp). Hộp «Merge and overwrite N» dùng `so_trung`.
- Đường gửi `/ssh/len` cho tệp `rel` là đúng `duong + "/" + rel`.

Lỗi (không tạo gì, không cấp `ma`):
| Khi | Ra |
|---|---|
| thân sai kiểu, `co` không phải int ≥ 0, `dich` không tuyệt đối/có `.`/`..` | `{"loi": "Invalid request."}` |
| > 2000 tệp hay > 2000 thư mục | `{"loi": "This folder has more than 2000 files or 2000 folders. …", "tran": 2000}` |
| tên hỏng: đoạn rỗng, `.`, `..`, ký tự < 0x20 hay 0x7f, > 255 byte UTF-8, surrogate lẻ, đường `dich/ten/rel` > 1024 ký tự, `rel` trùng | `{"loi": "Some names cannot be used on the Host …", "ten_hong": [≤50 tên, ký tự điều khiển hiện `\xNN`], "so_hong": n}` — kiểm trước tổng byte |
| tổng > 4 GiB | `{"loi": "This folder is larger than 4 GB in total. …", "tran_byte": 4294967296}` |
| cùng tên vừa là tệp vừa là thư mục trong lô (tệp `b` và `b/y`) | `{"loi": "Some names are both a file and a folder in what you chose. …", "xung_dot": [...]}` |
| `dich/A` là symlink | `{"loi": "This folder is a link on the Host. Jig does not write through links, …", "lien_ket": ["."], "so_lien_ket": 1}` |
| thư mục hay tệp trong cây có sẵn là symlink (bất kỳ link nào, kể cả trỏ vào trong cây) | `{"loi": "Some folders or files on the Host are links. …", "lien_ket": [rel…], "so_lien_ket": n}` |
| `dich/A` là tệp | `{"loi": "A file with this name already exists in this folder. …", "xung_dot": ["."]}` |
| chỗ cần thư mục là tệp, hay chỗ cần tệp là thư mục | `{"loi": "Some names are a file on one side and a folder on the other. …", "xung_dot": [rel…]}` |
| `dich` mất, không quyền ghi `dich` (khi `A` chưa có), Phiên đóng, ssh lỗi | `{"loi": "<câu dễ đọc>"}` |

### 2. `buoc: "tao"` — sau khi người dùng chọn
Vào: `{"host": "h", "buoc": "tao", "ma": "<mã>", "de": "ghi_de" | "bo_qua", "xac_nhan": ""}`. `de` bắt buộc khi `co` là true; `co` false thì bỏ qua (`bo_qua`).
Ra: `{"ok": true, "duong": "/srv/app/A", "goc": "<pwd -P của A trên Host>", "de": "ghi_de"|"bo_qua"}`. Gọi lại khi đã tạo → trả lại y vậy, không chạy ssh.
Lỗi: `{"loi": "Choose to overwrite or skip existing files."}` (thiếu `de` khi `co`); các lỗi `lien_ket`/`xung_dot` như trên (cây đổi sau `kiem`: kiểm lại hết trước khi tạo thư mục con nào); `{"loi": "Could not create a folder on the Host. …", "khong_tao": [rel]}`; mã hết hạn / host khác mã → `{"loi": "This upload has expired. …", "het_han": true}`.
**Cancel ở hộp hỏi: KHÔNG gọi `tao`** (gọi `xong` với `huy: true` để cầu quên lô; không gọi cũng được, lô hết hạn sau 15 phút). Không tạo gì, không ghi nhật ký.

### 3. Từng tệp: `POST /ssh/len` như cũ + header `X-Fa-Lo: <mã>`
- `X-Fa-Duong` = `encodeURIComponent(duong + "/" + rel)`; `X-Fa-Host`, `X-Fa-Xac-Nhan` như cũ.
- `X-Fa-De: 1` CHỈ cho tệp trong `trung` khi đã chọn `ghi_de`; ngược lại `0`. Bỏ qua (bo_qua): đừng gửi tệp trong `trung`.
- Ra: `{"ok": true}` | `{"ton_tai": true}` (tệp xuất hiện sau `kiem`, chưa ghi; trang coi như bỏ qua) | `{"loi": …}`:
  - `This upload has expired…` (mã sai/hết hạn/host khác), `Invalid request.` (chưa `tao`, hay `X-Fa-De: 1` không hợp lệ), `This file is not part of the folder being uploaded.`, `This file changed on the Mac after it was chosen…` (Content-Length khác `co` đã khai);
  - từ Host: `This folder now points outside the uploaded folder (a link on the Host). Nothing was written.`, `A link with this name exists on the Host. Nothing was written through it.`, `A folder with this name already exists.`, `Transfer was incomplete…`.
- Không ghi dòng `SSH-LEN` cho tệp có `X-Fa-Lo`. Không `X-Fa-Lo` thì y như trước (Upload Files lẻ giữ `SSH-LEN`).

### 4. `buoc: "xong"` — hết lô hay Cancel
Vào: `{"host": "h", "buoc": "xong", "ma": "<mã>", "huy": true|false, "xac_nhan": ""}`.
Ra: `{"ok": true, "so": k, "tong": n, "byte": B, "ghi_de": g}` (mã đã quên: `{"ok": true, "so": 0}`).
Nhật ký (AC-760), một dòng khi lô đã qua `tao`: `SSH-LEN-TM <host> <dich/A> <k>/<n> tệp, <B> byte, <g> ghi đè[, huỷ]`. `k`, `B`, `g` do cầu đếm từ `/ssh/len` thành công (một tệp gửi lại chỉ đếm một lần), không lấy từ trang. Lô qua `tao` mà bị bỏ (15 phút không yêu cầu, hay bị đẩy khỏi 20 lô) → cùng dòng với `, bỏ dở`. Lô chưa `tao` (Cancel ở hộp, lỗi ở kiem) → không dòng.

## An toàn (AC-755) — cách làm
- Tên: `batch_plan` (files.py:434) kiểm trước mọi lệnh ssh; mỗi đoạn qua `valid_new_name`; tên hỏng liệt kê.
- Bước `kiem` (files.py:476): `-L` trên đích và trên MỌI thư mục, tệp của lô đã có → từ chối cả lô. Chặn mọi link, cả link trỏ vào trong cây (chọn đơn giản và chắc).
- Bước `tao` (files.py:490): đọc danh sách thư mục, `cd -P` vào `dich`, tạo/kiểm `A`, `cd -P ./A`, so `pwd -P` với `pwd -P của dich`/A (link chen vào giữa mkdir và cd → từ chối), rồi lượt 1 kiểm hết (link/xung đột → dừng trước khi tạo thư mục con nào), lượt 2 `mkdir` từng cấp, kiểm `-L` ngay trước mỗi cấp. In `G <pwd -P>` → cầu giữ làm `goc`.
- `/ssh/len` của lô (files.py:220): `cd -P` vào thư mục cha, `pwd -P` phải nằm dưới `goc`; mọi thao tác sau đó tính theo `.` (inode thật) nên đường đổi thành link sau đó cũng không kéo việc ghi ra ngoài; tệp đích là link → từ chối (không `cat >` xuyên link); tệp tạm `./.fa-len.$$` như cũ, `trap` xoá khi đứt.
- Mã lô gắn host: `tao`/`xong`/`/ssh/len` với host khác host của lô → hết hạn. Vì `typed_write` kiểm env theo `host` của thân, không thể dùng mã lô PROD với host env thấp để né gõ env.

## Chỗ chưa chắc
- Host đĩa không phân biệt hoa thường (Host macOS): `A` có sẵn tên `a` → `pwd -P` trả `.../a`, so chuỗi ở `tao` lệch → báo «link». Host Linux không bị. Chưa đo.
- `tao` hỏng giữa chừng (M: không quyền mkdir ở cấp sâu) có thể đã tạo `A` và vài cấp; lô không có `goc` nên không ghi dòng nhật ký. Muốn ghi thì báo.
- Script `kiem`/`tao` chạy một lệnh ssh với tới 4000 dòng stdin (~4 MB tối đa); hạn 60 s. `tao` gọi `mkdir` ngoài cho mỗi thư mục chưa có (fork), 2000 thư mục ≈ vài giây. Chưa đo.
- Trần 4 GiB so với tổng `co` khai báo; `/ssh/len` bắt Content-Length đúng bằng `co` nên trang không vượt được.
- Lọc `.DS_Store`/`._*` (AC-761) làm ở trang; cầu không lọc, nhận nếu trang gửi.

## Gợi ý ca test cho QC (theo qc/phieu.md; ssh giả tại chỗ)
1. AC-759: `kiem`, `tao`, `xong` không `xac_nhan` với host PROD → `can_go_env`, tệp đếm ssh giả = 0, không thư mục nào. Đột biến: bỏ `typed_write` ở `__init__.py:139`.
2. AC-759 né: `kiem` hợp lệ trên host PROD lấy `ma`, gửi `tao` với `host` env thấp + cùng `ma` → `het_han`, không tạo.
3. AC-755 tên: `rel` `"../x"`, `"a/\n"`, `"a//b"`, đoạn 256 byte (tên tiếng Việt đếm byte), 255 byte đúng → nhận; đường > 1024; → `ten_hong`, 0 lời gọi ssh.
4. AC-755 link: Host có `dich/A/b -> <tmp>/ngoai`; lô có `b/y` → `kiem` trả `lien_ket: ["b"]`; `<tmp>/ngoai/y` không có. Link ở `dich/A` → `lien_ket: ["."]`. Link sâu `A/b/c`.
5. AC-755 đua: sau `kiem` sạch, hook ssh giả thay `A/b` bằng link trước `tao` → `tao` trả `lien_ket`, không mkdir; thay sau `tao` trước `/ssh/len` (X-Fa-Lo) → lỗi «points outside», `<tmp>/ngoai/y` không có, không sót `.fa-len.*`. Tệp đích là link (`A/x -> /tmp/ngoai/x`) với `X-Fa-De: 1` → «A link with this name…», đích ngoài không đổi.
6. AC-756 cầu: 2001 tệp hay 2001 thư mục → `tran`; tổng 4 GiB+1 → `tran_byte`; đúng 2000 / đúng 4 GiB → qua (dùng `co` giả, không cần byte thật). 0 lời gọi ssh khi vượt.
7. AC-754: `A` chưa có → `co: false`, `tao` không cần `de`; `A` có, 2 tệp trùng → `trung` đúng; `tao` thiếu `de` → lỗi, không mkdir; `xong huy` trước `tao` → không thư mục mới, không dòng nhật ký. `bo_qua` + `X-Fa-De: 1` cho tệp trùng → `Invalid request.`; `ghi_de` + `X-Fa-De: 1` cho tệp KHÔNG trong `trung` → `Invalid request.`. `A` là tệp → `xung_dot ["."]`; `A/b` là tệp khi lô cần `b/` → `xung_dot ["b"]`.
8. AC-760: lô 3 tệp → đúng một dòng `SSH-LEN-TM … 3/3 tệp, B byte, g ghi đè`, 0 dòng `SSH-LEN`; nội dung tệp mẫu (chuỗi đặc biệt) và tên tệp không có trong dòng; `xong huy` sau 1 tệp → `1/3 tệp … , huỷ`. Upload Files lẻ (không `X-Fa-Lo`) vẫn có `SSH-LEN`.
9. AC-747: lời gọi ssh của `kiem`/`tao`/`/ssh/len` lô không mang biến app (mở rộng `ssh_bien_app.py`).
10. Shell: chạy script `kiem`/`tao`/tệp lô với `sh`, `bash` (3.2 trên Mac), `dash`: tên có dấu cách, `-x` đầu gạch ngang, `\`, `*`, tiếng Việt NFD.
11. Body: thân `kiem` 2000 tệp + 2000 thư mục tên dài ~1000 ký tự lọt qua `BODY_MAX` (không 413).

## Bổ sung nhật ký tao hỏng (AC-760, lead chốt 2026-12-22)
- `batch_create_failed` (files.py:534) gọi từ `batch_create`: lệnh ssh của `tao` lỗi/hết hạn, trả L/X/M, hay `G` lạ → một dòng `SSH-LEN-TM <host> <dich/A> tạo thư mục hỏng, có thể còn thư mục dở (số đã tạo không rõ): <lý do ngắn>`; lý do: lỗi cầu, `link`, `xung đột tên`, `không mkdir được`, `Host trả kết quả lạ`. Không tên tệp/thư mục con, không nội dung.
- Số thư mục đã tạo: không biết (script không báo) nên ghi «không rõ».
- Mỗi lô tối đa một dòng hỏng (cờ `v["hong"]`, gọi lại `tao` hỏng nữa không ghi thêm). Lô hỏng không có `goc` nên `xong` và purge «bỏ dở» không ghi dòng nào → không ghi hai lần. Nếu gọi lại `tao` rồi thành công thì cuối lô vẫn có dòng thường (hai dòng: hỏng + kết).
- Chưa tính: lỗi ssh ở `kiem` (chỉ đọc) không ghi. `tao` hỏng ở lượt kiểm 1 (chưa mkdir con nào, nhưng `A` có thể đã tạo) cũng ghi vì không phân biệt được.
- Ca QC: Host giả không cho mkdir cấp sâu → đúng 1 dòng hỏng; gọi `tao` lần 2 hỏng → vẫn 1; `xong` sau đó → 0 dòng thêm; không có tên tệp trong dòng.

## Vòng 2: chữ nhật ký (AC-760, 2026-12-22)
Chỉ đổi chữ trong `man/ssh/cau/files.py`; `__init__.py` không có chuỗi nào phải đổi. Mã `SSH-LEN-TM`, thứ tự trường, số dòng ghi, hành vi giữ nguyên. Thay cho chữ cũ nêu ở các mục trên. « ghi đè» của `SSH-LEN` (:288) giữ nguyên.

| files.py | Cũ | Mới |
|---|---|---|
| :531 | `<k>/<n> tệp, <B> byte, <g> ghi đè` | `<k>/<n> files, <B> bytes, <g> overwritten` |
| :539 | `tạo thư mục hỏng, có thể còn thư mục dở (số đã tạo không rõ): <lý do>` | `create folders failed, partial folders may remain (count unknown): <lý do>` |
| :551 | `, bỏ dở` | `, abandoned` |
| :594 | `xung đột tên` | `name conflict` |
| :594 | `không mkdir được` | `mkdir failed` |
| :598 | `Host trả kết quả lạ` | `unexpected Host output` |
| :612 | `, huỷ` | `, cancelled` |

Lý do `link` (:594) và lỗi cầu (:589) không đổi. `files`/`bytes` luôn số nhiều, kể cả khi bằng 1.
QC: sửa chữ kỳ vọng trong test AC-760 theo bảng, chạy lại `tests/ssh_luu.py` ca AC-32. Chỉ mới `py_compile`, chưa chạy test.
