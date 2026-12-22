# PRD — Upload Folder ở màn SSH (2026-12-22)

Yêu cầu: `yeu-cau.md`. Nguồn: `xet/jig-svc-ssh.md`.

## Mục tiêu và người dùng
DevOps/Developer đang mở một Host ở màn SSH muốn đưa cả một thư mục từ Mac lên Host, giữ cấu trúc, mà không phải nén tay rồi gõ lệnh. Hiện chỉ tải được từng tệp; kéo thư mục vào thì bị bỏ («A folder was skipped»).

## FR
### FR-319 Upload Folder

- chọn thư mục (bảng chọn macOS hoặc kéo thả từ Finder) và tải cả cây lên thư mục đang chọn trên Host, giữ thư mục con (rỗng thì chỉ khi kéo thả); **chưa tải tệp/thư mục ẩn (tên bắt đầu bằng dấu chấm) và symlink, màn nói rõ điều đó** (thu hẹp 2026-12-22); một hộp hỏi khi đích đã có; một hàng tiến độ và Cancel cho cả thư mục; chặn tên hỏng và symlink thoát ra ngoài; PROD gõ env một lần.

## AC (mỗi AC kèm falsifier; chi tiết ở xet/jig-svc-ssh.md §5)
| AC | Nội dung | Falsifier | Chủ |
|---|---|---|---|
| AC-751 (U1) | Explorer có `Upload Folder…` (menu chuột phải và `⋯`); bảng chọn macOS chọn được thư mục | main.swift `canChooseDirectories=false` → thư mục mờ | ssh + loi |
| AC-752 (U2) | `A/{x,b/y,b/c/z}` lên thành `dich/A/...`, sha256 khớp (tệp ẩn: xem AC-763) | làm phẳng, mất cấp | ssh |
| AC-753 (U3) | Kéo thả thư mục từ Finder như U2, tạo cả thư mục rỗng, lẫn tệp+thư mục, 250 tệp ngang hàng đủ | toast «folder skipped»; readEntries một lần → 100 tệp | ssh |
| AC-754 (U4) | Đích có sẵn: một hộp cho cả thư mục (Merge and overwrite N / Merge, skip existing / Cancel) | hỏi từng tệp; ghi đè im lặng; Cancel vẫn tạo thư mục | ssh |
| AC-755 (U5) | Tên `..`/ký tự điều khiển/>255 byte từ chối cả lô trước khi tạo; symlink trên Host thoát ra ngoài thì từ chối | tạo rồi mới báo; ghi xuyên symlink | ssh |
| AC-756 (U6) | Quá trần số tệp / tổng dung lượng báo ngay, không gọi cầu | lô vượt trần vẫn chạy | ssh |
| AC-757 (U7) | Một hàng đợi mỗi thư mục, `k/n files` và %; Cancel dừng, không sót tệp tạm | tệp vẫn lên sau Cancel; n hàng | ssh |
| AC-758 (U8) | Số lệnh ssh ≈ n + bước kiểm/tạo + đọc lại cây ≤ ⌈t/5 s⌉; 500 tệp nhỏ trong T giây | đọc lại cây sau mỗi tệp (~2n) | ssh |
| AC-759 (U9) | PREPROD/PROD gõ env một lần; route mới không có xac_nhan thì không tạo gì | route không bọc typed_write | ssh |
| AC-760 (U10) | Nhật ký một dòng mỗi lô, không nội dung tệp | 1000 dòng SSH-LEN | ssh |
| AC-761 (U11) | (nếu chốt) `.DS_Store`, `._*` không lên Host | tệp rác macOS trên Host | ssh |
| AC-763 | Mỗi lượt Upload Folder (bảng chọn và kéo thả) luôn báo «Files and folders whose names start with a dot, and symlinks, are not uploaded.»; thư mục chỉ có tệp ẩn không bị báo «no files» | bỏ câu ở một đường; chỉ hiện khi có tệp bị skip; thư mục chỉ có `.env` vẫn báo «no files» | ssh |

## Màn bị chạm
- SSH (`man/ssh/**`): toàn bộ, route mới `/ssh/len-thu-muc`.
- Lõi: một dòng `app/main.swift:1735` (`canChooseDirectories = p.allowsDirectories`) → dựng lại app; e2e mọi màn mất bằng chứng.
- Không chạm vo, không đổi stack.

## Ghi chú từ XÉT lõi (xet/jig-svc-loi.md)
- Lõi đổi 2 dòng: `canChooseDirectories = p.allowsDirectories`, `canChooseFiles = !p.allowsDirectories`. Input file khác (Secrets, API, Explorer ⇪) không đổi hành vi.
- Bảng chọn (webkitdirectory) không trả thư mục rỗng → thư mục con rỗng chỉ tạo được qua kéo thả (AC-753); AC-752 không đòi thư mục rỗng.
- Tệp ẩn qua bảng chọn: QC kiểm thực tế trên Mac (WebKit có thể bỏ dotfile).
- App cũ + cầu mới: bảng chọn mờ thư mục → trang báo cần cập nhật app thay vì im lặng.
- Bảng NSOpenPanel không điều khiển được bằng DOM: AC-751 kiểm tĩnh + thử tay.

## Cỡ
M (đa phần SSH), lõi XS.

## Câu hỏi mở (Q1) — đề xuất của lead in đậm
1. Đích trùng tên: **chỉ gộp (Merge overwrite / skip / Cancel)**, chưa có «Upload as A 2».
2. Trần: **2000 tệp, tổng 4 GB**.
3. **Bỏ `.DS_Store`, `._*`**; `.git`, `node_modules` **không cảnh báo** (vẫn lên).
4. Mất bit thực thi ở v1: **chấp nhận**.
5. Cancel giữa chừng: **giữ tệp đã lên** (báo số đã lên).
6. Nhật ký: **một dòng mỗi lô**.
7. 500 tệp nhỏ trên LAN: **T = 60 giây**.

## Thu hẹp 2026-12-22 (Authority: «Làm đi»)
- e2e WebKit (qc/e2e.md): WebKit không đưa tệp ẩn và symlink của Mac cho trang, cả hai đường. 2.4.6 báo rõ (AC-763), chưa tải tệp ẩn. AC-752, AC-753 không còn đòi tệp ẩn.
- Giới hạn chấp nhận trong 2.4.6 (Authority 2026-12-22 «oke»): chọn qua bảng chọn một thư mục CHỈ có tệp ẩn thì màn im lặng, vì WebKit bắn `cancel` như khi bấm Cancel. AC-763 không đòi ca này; sửa cùng phần tải tệp ẩn.
- Về sau (XÉT lõi 2026-12-22, cỡ M, loi + ssh): app tự duyệt và trả thêm URL từng tệp ẩn cho WebKit kèm danh sách đường tương đối. Khi làm phải hỏi: `.git` tính vào trần 2000 tệp thế nào; có hỏi trước khi gửi `.env` không.
