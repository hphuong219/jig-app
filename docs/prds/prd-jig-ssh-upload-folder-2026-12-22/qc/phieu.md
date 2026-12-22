# Phiếu test: Upload Folder ở màn SSH (FR-319, AC-751..762)

Lập: jig-svc-qc, 2026-12-22. Nguồn: prd.md, plan.md, xet/jig-svc-ssh.md, xet/jig-svc-loi.md. Q1 đã chốt: 2000 tệp / 4 GB, chỉ gộp, bỏ `.DS_Store`/`._*`, giữ tệp đã lên khi Cancel, một dòng nhật ký mỗi lô, T = 60 s.
Phiếu này chưa có test nào được viết. Mỗi AC sẽ được viết test lúc KIỂM, sau khi chủ màn bàn giao.

## 0. Cách kiểm chung (dùng lại, không dựng lại)

| Lớp | Công cụ | Có sẵn | Dùng cho |
|---|---|---|---|
| Trang (sh.js) trong node | `man/ssh/tests/sh_nap.cjs` (DOM giả `tests/dom_gia.cjs`, fetch, setInterval giả) cộng XHR giả kiểu `ssh_tac_vu.test.cjs:133` | có | menu, input, kéo thả với **Entries API giả** (`webkitGetAsEntry`, `createReader().readEntries` trả lô 100), hộp gộp, trần, hàng đợi, Cancel, đếm POST |
| Cầu + script Host chạy tại chỗ | kiểu `tests/ssh_cay.py` (sh thật trong HOME tạm, `CAY_SH=bash/zsh/dash`) | có cho `ssh_remote` | không đủ: upload đi qua `remote_run.ssh_commands` + `Popen` stdin |
| **ssh giả chạy tại chỗ** | `tests/gia_ssh.py` **(mới, dùng chung)**: tạo `config.SSH_BIN` giả, bỏ đối số `-o`, `cd $HOME` tạm, `exec ${GIA_SH:-sh} -c "<lệnh cuối>"`, ghi một dòng mỗi lần gọi vào tệp đếm | chưa | mọi ca script Host (symlink, tệp tạm, mkdir, trùng tên) và đếm số lệnh ssh của một lô. Vì sao mới: `ssh_bien_app.py` có ssh giả nhưng chỉ ghi env, không chạy lệnh; `ssh_cay.py` thay hàm, không qua Popen stdin |
| WebKit thật, bảng chọn được thay | `tests/wk_tab.swift` + kiểu `e2e_ssh_midnight_wk.sh` | có (thiếu lệnh chọn) | thêm lệnh `chon <thư mục>` vào bộ lái: delegate `runOpenPanelWith` trả thẳng `[URL thư mục]`. WebKit tự duyệt cây như khi người dùng chọn thật → đo được tệp ẩn, thư mục rỗng, symlink local mà không cần điều khiển NSOpenPanel |
| Host thật qua ssh | `tests/e2e_thu.sh` (sshd thử loopback không root, cầu thử, tmux thử) | có | đầu cuối: sha256, symlink, Cancel giữa chừng, đo 500 tệp |
| Cấu hình NSOpenPanel | swiftc dịch riêng một vùng `MARK:` của `app/main.swift` | có cách (wk_tab dịch `MARK: tab-moi-nut`) | AC-762: đọc `canChooseDirectories/canChooseFiles` trên NSOpenPanel tạo nhưng không hiện. **Cần jig-svc-loi bọc phần cấu hình bảng chọn trong `// MARK: bang-chon` … `// MARK: het-bang-chon`** (một hàm nhận `NSOpenPanel` và `WKOpenPanelParameters`), không thì chỉ còn thử tay |

Không kiểm được bằng máy, phải thử tay trên Mac: bấm NSOpenPanel thật, kéo thư mục thật từ Finder (WKWebView không nhận kéo thả giả có Entries thật; Playwright Chrome chỉ giả được tệp, không giả được thư mục).

Hồi quy bắt buộc mọi lần KIỂM của PRD này: `man/ssh/tests/ssh_tac_vu.test.cjs` (AC-484 tác vụ upload), `ssh_xac_nhan.py` + `ssh_xac_nhan.test.cjs` (FR-171), `ssh_bien_app.py` (AC-747, ssh ngầm của route mới cũng phải `clean_env`), `tests/cay.test.cjs` (AC-46 của Explorer 1.22 phải giữ nguyên «folder was skipped» nếu shell.html không đổi), `tests/duong_ghi_cau.py`/`duong_ghi.test.cjs` (route mới qua chốt phạm vi), `tests/ranh_gioi.py`, `tests/pham_vi.py` nếu thêm cache/hằng cấp module, `tests/luong_cau.py` nếu cầu tạo luồng.

Tệp test mới dự kiến (khai trong `man/ssh/tests/TESTS`):
- `man/ssh/tests/ssh_len_thu_muc.test.cjs`: trang (check, ước 2-4 s).
- `man/ssh/tests/ssh_len_thu_muc.py`: cầu + script Host qua `tests/gia_ssh.py` (check, ước 3-6 s; chạy cả `GIA_SH=bash` và `dash` nếu máy có).
- `tests/gia_ssh.py`: giả lập dùng chung (không phải test).
- `tests/e2e_ssh_len_thu_muc_wk.sh` (+ vỏ `_mac.sh` gọi `e2e_thu.sh`, xem bay.md «T: unbound variable»): WebKit thật + sshd thử (Mac, receipt qua `mac.py e2e`, ước 40-60 s).
- `tests/do_len_thu_muc.py`: script đo 500 tệp nhỏ qua sshd thử → `do.md` (không phải cổng).
- `tests/bang_chon_mac.sh`: dịch vùng `MARK: bang-chon` và kiểm cấu hình (Mac, ước 10 s vì swiftc).

## AC-762 (lõi, phần Swift của AC-751)

- Hành vi: input `webkitdirectory` → bảng chọn cho chọn thư mục, không cho chọn tệp lẻ; input thường (Secrets Choose file, API import, Explorer ⇪ Upload Files) giữ như cũ: chọn tệp, thư mục mờ. `allowsMultipleSelection` vẫn chuyển tiếp.
- Ca biên: input thường có `multiple` vẫn nhiều tệp; webkitdirectory không có `multiple` vẫn một thư mục.
- Falsifier: `canChooseDirectories = false` cứng (mã trước AC) → ca thư mục đỏ; đột biến `canChooseDirectories = true` cứng → ca input thường đỏ (F2). Đột biến giữ hành vi: viết lại bằng `if p.allowsDirectories {…} else {…}` → phải còn xanh.
- Dùng lại: cách dịch vùng MARK của `e2e_ssh_midnight_wk.sh`. Viết mới: `tests/bang_chon_mac.sh` (WKOpenPanelParameters không tạo tay được; dùng lớp con ghi đè `allowsDirectories`/`allowsMultipleSelection`, gọi hàm cấu hình, đọc thuộc tính NSOpenPanel, không `runModal`). Nếu lõi không chịu tách MARK: chỉ thử tay, ghi rõ.
- Tầng: Mac (cần swiftc, AppKit) — không vào check của .203. Giá ~10 s.
- Chạy thì đảm bảo: bảng chọn mở đúng loại cho cả hai kiểu input, không ai lỡ tay làm Secrets/API chọn được thư mục. Không chạy thì mất: một dòng Swift sai làm hỏng nút chọn tệp của bốn màn mà không test nào biết.
- Thử tay (Authority, app đã dựng lại): Upload Folder… → chọn thư mục, nút Open sáng, tệp lẻ mờ; Secrets Choose file… và API import vẫn chọn tệp, thư mục mờ.

## AC-751 (trang: menu, input, app cũ)

- Hành vi: menu chuột phải (hàng thư mục và nền cây) và menu `⋯` có `Upload Folder…` ngay cạnh `Upload Files`; bấm thì gọi `click()` trên một input có `webkitdirectory` (không phải input `data-file-in` cũ); onchange với `files` mang `webkitRelativePath` `A/...` đưa vào đường lô thư mục với đích là thư mục đang chọn.
- Ca biên: Explorer chưa mở Host hay đang ở chế độ chỉ đọc thì mục mờ như `Upload Files`; app cũ (bảng chọn mờ thư mục, hay trả tệp có `webkitRelativePath` rỗng) → trang báo cần cập nhật app, không tải tệp lẻ như thư mục.
- Falsifier: thiếu thuộc tính `webkitdirectory` (ca đọc thuộc tính trên input thật mà menu bấm vào, không dò chuỗi trong sh.js); menu chỉ có một trong hai chỗ.
- Dùng lại: `sh_nap.cjs`, cách mở menu trong `ssh_tac_vu.test.cjs`/`ssh_hanh_vi.test.cjs`. Viết mới: ca trong `ssh_len_thu_muc.test.cjs`. Có thể thêm trạng thái `upload-folder` vào `man/ssh/tests/trang_thai.cjs` (ảnh chụp, không cổng).
- Tầng: check. Giá < 1 s.
- Đảm bảo: người dùng thấy được lối vào và lối đó mở đúng bảng chọn thư mục. Không chạy thì mất: menu đổi tên/rơi mất mà không ai biết đến lúc thử tay.

## AC-752 (bảng chọn: giữ cấu trúc, tệp ẩn, sha256)

- Hành vi: `A/{x, b/y, .env, b/c/z}` lên thành `dich/A/x`, `dich/A/b/y`, `dich/A/.env`, `dich/A/b/c/z`, nội dung khớp từng byte; bước `tao` tạo `A`, `A/b`, `A/b/c` trước mọi `/ssh/len`.
- Ca biên: tên có dấu cách, tiếng Việt NFC/NFD (Finder trả NFD), tệp 0 byte, thư mục chỉ có tệp ẩn, tên tệp trùng tên thư mục ở cấp khác.
- Falsifier (PRD): làm phẳng (mọi tệp thẳng vào `dich`), bỏ tệp ẩn, mất cấp `b/c`. Đột biến giữ hành vi: đổi thứ tự gửi tệp → còn xanh (so tập, không so thứ tự).
- Dùng lại: XHR giả của `ssh_tac_vu.test.cjs`; `tests/e2e_thu.sh`. Viết mới:
  - `ssh_len_thu_muc.test.cjs`: từ `files` có `webkitRelativePath`, tập `X-Fa-Duong` của các `/ssh/len` và `dirs[]` của bước `tao` đúng cây.
  - `ssh_len_thu_muc.py`: bước `tao` + từng `/ssh/len` qua ssh giả tại chỗ → cây thật trong thư mục tạm, sha256 khớp.
  - `e2e_ssh_len_thu_muc_wk.sh`: WebKit thật chọn thư mục mẫu qua delegate thay, lên sshd thử, so sha256. **Đo luôn** WebKit có trả `.env` qua webkitdirectory không (xet lõi nghi ngờ); nếu không trả thì AC-752 «tệp ẩn» không đạt qua bảng chọn, báo lead.
- Tầng: check (node + py); Mac (e2e WebKit + sshd). Giá: check ~2 s; e2e ~40 s.
- Đảm bảo: cây trên Host giống hệt cây local. Không chạy thì mất: lỗi ghép đường (làm phẳng, sai cấp, mất dotfile) chỉ lộ khi người dùng deploy thiếu tệp.
- Thử tay: chọn một thư mục thật có `.env` và thư mục con qua NSOpenPanel thật.

## AC-753 (kéo thả Finder)

- Hành vi: thả thư mục → như AC-752 và tạo cả thư mục rỗng; thả lẫn tệp + thư mục → cả hai lên (tệp vào đích, thư mục thành `dich/A/...`); thư mục 250 tệp ngang hàng → đủ 250; không còn toast «folder skipped».
- Ca biên: `readEntries` trả lô 100 rồi lô rỗng (phải lặp); thư mục lồng sâu; thả hai thư mục cùng lúc (hai lô hay một lô — chủ màn nêu, test theo bàn giao); `readEntries` gọi lỗi (errorCallback) → báo, không gửi nửa cây; thả lên hàng tệp → đích là thư mục chứa (giữ AC-46).
- Falsifier (PRD): toast «folder skipped» còn; gọi `readEntries` một lần → chỉ 100 tệp. Entries giả trả đúng lô 100 như WebKit.
- Dùng lại: đối tượng thả giả kiểu `tests/cay.test.cjs:215` (cho shell.html) chuyển sang `sh_nap.cjs` (sh.js `tree.ondrop`). Viết mới: Entries API giả (`FileSystemDirectoryEntry` có `createReader`, `FileSystemFileEntry.file(cb)`) trong `ssh_len_thu_muc.test.cjs`.
- Tầng: check. Giá < 1 s.
- Đảm bảo: kéo thả không mất tệp, không bỏ thư mục rỗng. Không chạy thì mất: lỗi lô 100 chỉ lộ với thư mục lớn, im lặng thiếu tệp.
- Thử tay (bắt buộc): kéo thư mục thật từ Finder (có thư mục rỗng, có 250 tệp) vào cây; kéo lẫn tệp + thư mục. Máy không giả được kéo thả Finder thật.

## AC-754 (đích đã có: một hộp)

- Hành vi: `dich/A` chưa có → không hỏi. Đã có → **một** hộp nêu số tệp trùng, ba nút `Merge and overwrite N` / `Merge, skip existing` / `Cancel`; overwrite → các `/ssh/len` trùng mang `X-Fa-De: 1`; skip → không gửi tệp trùng; Cancel → không gọi bước `tao`, không `/ssh/len` nào.
- Ca biên: `A` có nhưng 0 tệp trùng (hộp vẫn hỏi, N = 0, nút overwrite không cần); `dich/A` là **tệp** chứ không phải thư mục → từ chối; tệp trùng tên với thư mục trên Host (`A/b` là tệp) → báo trước khi tạo.
- Falsifier (PRD): mỗi tệp trùng thành một hàng Overwrite/Skip; ghi đè im lặng; Cancel vẫn tạo thư mục.
- Dùng lại: hộp `JIG.confirm`/`askWrite` qua `S.nutHop` của `ssh_tac_vu.test.cjs`. Viết mới: ca trang trong `.test.cjs`; ca cầu `buoc: kiem` trả đúng `co`/danh sách trùng trên cây thật (ssh giả tại chỗ) trong `.py`.
- Tầng: check. Giá ~1 s.
- Đảm bảo: không bao giờ ghi đè mà không hỏi, chỉ hỏi một lần. Không chạy thì mất: ghi đè dữ liệu trên Host (kể cả PROD).

## AC-755 (tên hỏng, symlink thoát)

- Hành vi:
  - tên có `..`, ký tự điều khiển (`\n`, `\r`, `\0`, 0x01-0x1f), đoạn > 255 byte UTF-8, đường > 1024 → từ chối cả lô **trước khi** gọi `tao`, liệt kê tên hỏng;
  - cầu kiểm lại độc lập (trang gửi thẳng route với `../x` → từ chối, không tạo gì);
  - Host có `dich/A/b → <tmp>/ngoai`: gộp `A/b/y` bị từ chối, `<tmp>/ngoai/y` không xuất hiện.
- Ca biên:
  - link ở cấp sâu (`A/b/c → …`) và link chính `dich/A → …`;
  - link tương đối trỏ trong cây (`A/b → ./c`): chủ màn nêu chặn hay cho, test theo;
  - **đua**: link xuất hiện sau bước `kiem`, trước `/ssh/len` → `/ssh/len` của lô (kiểm `pwd -P` dưới gốc, `X-Fa-Goc`) vẫn từ chối;
  - 255 byte đúng → nhận, 256 → từ chối (đếm byte, không đếm ký tự: tên tiếng Việt).
- Falsifier (PRD): tạo thư mục rồi mới báo lỗi tên; script chỉ `[ -d ]` nên ghi vào `<tmp>/ngoai`. Ca đua dựng tất định: ssh giả chạy hook giữa hai lời gọi (tạo link sau lần gọi `kiem`, theo tệp đếm), không trễ thật.
- Dùng lại: `valid_tree`/`valid_new_name` của cầu được kiểm qua route, không gọi thẳng. Viết mới: `ssh_len_thu_muc.py` (ssh giả tại chỗ, chạy với `sh`, `bash`, `dash` nếu có: `cd -P`/`pwd -P` khác nhau giữa shell); ca trang (tên hỏng → 0 lời gọi cầu) trong `.test.cjs`; e2e sshd thử một ca link thoát.
- Tầng: check (tại chỗ, đủ để bắt lỗi script vì script chạy y như trên Host); Mac e2e (ssh thật, shell đăng nhập thật). Không cần Host thật của công ty. Giá check ~1-2 s.
- Đảm bảo: Jig không ghi ra ngoài thư mục người dùng chọn, kể cả khi Host có symlink (ví dụ trỏ `~/.ssh`). Không chạy thì mất: lỗ ghi đè tệp ngoài ý muốn trên Host PROD.

## AC-756 (trần 2000 tệp / 4 GB)

- Hành vi: > 2000 tệp hay tổng > 4 GB → báo ngay, **0** lời gọi cầu (không `kiem`, không `/ssh/len`).
- Ca biên: đúng 2000 → chạy; 2001 → chặn; tổng đúng 4 GB → chạy, +1 byte → chặn; trần đếm **sau** khi lọc `.DS_Store`/`._*` (chủ màn nêu; test theo bàn giao); kéo thả: trần chặn giữa lúc duyệt Entries (không đọc hết thư mục khổng lồ hay link vòng).
- Falsifier (PRD): lô 2001 tệp bắt đầu tải; trần chỉ theo từng tệp. File giả chỉ mang `size` (không cấp 4 GB thật).
- Dùng lại: không. Viết mới: ca trong `.test.cjs`. Đề nghị (hỏi lead): cầu cũng chặn `files[]` > 2000 ở route để trang gửi thẳng không vượt — nếu chủ làm thì thêm ca `.py`.
- Tầng: check. Giá < 1 s.
- Đảm bảo: thư mục khổng lồ hay link vòng không làm treo trang và không đẩy hàng nghìn lệnh ssh. Không chạy thì mất: chọn nhầm `~` là treo app.

## AC-757 (một hàng mỗi thư mục, Cancel)

- Hành vi: hàng đợi có một hàng `A/ — k/n files · %`; Cancel → XHR đang chạy `abort()`, **không** XHR nào `send` sau Cancel, toast «Cancelled after k of n files. Uploaded files stay on the Host.»; trên Host không còn `.fa-len.*`; tệp đã lên giữ nguyên (Q5).
- Ca biên: Cancel trước tệp đầu (k = 0); Cancel lúc đang ở bước `tao`; hai thư mục trong hàng đợi, Cancel một cái thì cái kia vẫn chạy; tác vụ JIG.task (AC-484) rời sổ sau Cancel.
- Falsifier (PRD): tệp vẫn lên sau Cancel; sót tệp tạm; hàng đợi vẽ n hàng.
- Dùng lại: XHR giả + `motTacVu` của `ssh_tac_vu.test.cjs`. Viết mới:
  - trang: ca trong `.test.cjs` (đếm `send` sau Cancel, đếm hàng `.sh-q` hay tương đương);
  - Host: `ssh_len_thu_muc.py` gửi `/ssh/len` qua cầu thật (ThreadingHTTPServer) với ssh giả tại chỗ, gửi nửa thân, **chờ tệp `.fa-len.*` xuất hiện** (điểm hẹn bằng tệp, có hạn), đóng socket → không còn `.fa-len.*`, đích không đổi;
  - e2e sshd thử: Cancel giữa một tệp lớn qua WebKit thật, ssh thật (ssh thật đóng kênh có thể khác ssh giả: SIGHUP/SIGPIPE thay vì EOF).
- Tầng: check (trang + cầu tại chỗ); Mac e2e. Giá check ~1-2 s.
- Đảm bảo: Cancel thật sự dừng và không để rác trên Host. Không chạy thì mất: Cancel giả (tệp vẫn lên), rác `.fa-len.*` rải trong thư mục dự án.

## AC-758 (số lệnh ssh, tốc độ)

- Hành vi: một lô n tệp gọi cầu `1 kiem + 1 tao + n /ssh/len`, đọc lại cây ≤ ⌈t/5 s⌉ + 1 lần cuối; không `reread` sau mỗi tệp.
- Ca biên: n = 1; n = 50 với đồng hồ giả không trôi → đúng 1 lần đọc lại cuối; đồng hồ giả trôi 12 s giữa lô → ≤ 3 lần; lô Upload Files cũ (không thư mục) giữ hành vi cũ hay cũng gom (chủ nêu).
- Falsifier (PRD): `reread` sau mỗi tệp (≈ 2n).
- Cổng đếm, không đo giây: trang đếm POST theo URL (`/ssh/len`, `/ssh/len-thu-muc`, đường đọc cây); cầu đếm số lần ssh giả được gọi cho cả lô (tệp đếm của `gia_ssh.py`). Đồng hồ: `sh_nap.cjs` đã giả `setInterval`; nếu trang gom bằng `Date.now()` thì test giả `Date.now`.
- Số giây: `tests/do_len_thu_muc.py` — 500 tệp nhỏ qua sshd thử loopback (Mac), ghi `do.md`; T = 60 s trên LAN đo thử tay với Host thật (loopback nhanh hơn LAN, không thay được).
- Tầng: check (đếm); đo: script, không cổng. Giá check < 1 s; đo ~30-60 s.
- Đảm bảo: thư mục 1000 tệp không thành 2000 lệnh ssh. Không chạy thì mất: chậm gấp đôi mà vẫn «đúng».

## AC-759 (PREPROD/PROD gõ env một lần)

- Hành vi: Host PROD → `askWrite` một lần cho cả thư mục; `kiem`, `tao` và mọi `/ssh/len` mang `xac_nhan`/`X-Fa-Xac-Nhan`; gửi thẳng `/ssh/len-thu-muc` không `xac_nhan` → `can_go_env`, **0** lời gọi ssh, không tạo thư mục; env thấp không hỏi.
- Ca biên: gõ sai env → không gọi gì; PREPROD như PROD; Cancel ở hộp env → 0 lời gọi.
- Falsifier (PRD): route không bọc `typed_write`. Đột biến: bọc `kiem` mà quên `tao` → ca `tao` thẳng đỏ.
- Dùng lại: mở rộng `man/ssh/tests/ssh_xac_nhan.py` (thêm route mới vào bảng ca FR-171) và `ssh_xac_nhan.test.cjs` (một lần hỏi cho lô thư mục); `tests/duong_ghi_cau.py` phải thấy route mới qua chốt phạm vi.
- Tầng: check. Giá < 1 s thêm.
- Đảm bảo: D-122 giữ cho đường ghi mới. Không chạy thì mất: tạo cây thư mục trên PROD không gõ env.

## AC-760 (nhật ký một dòng mỗi lô)

- Hành vi: một lô n tệp ghi **đúng một** dòng `SSH-LEN-TM host dich/A n tệp, B byte, k ghi đè[, huỷ]`; không dòng `SSH-LEN` từng tệp của lô; không nội dung tệp, không liệt kê tên tệp (dòng có độ dài chặn trên, không theo n). Upload Files lẻ vẫn ghi `SSH-LEN` như cũ.
- Ca biên: lô bị Cancel → một dòng có «huỷ» và số đã lên; lô hỏng ở `tao` → một dòng hay không dòng (chủ nêu); tên thư mục rất dài.
- Falsifier (PRD): 1000 dòng `SSH-LEN`; tên tệp trong dòng tóm tắt.
- Dùng lại: cách thay `activity.log_event` của `ssh_cay.py`. Viết mới: ca trong `ssh_len_thu_muc.py` (đếm dòng, kiểm nội dung tệp mẫu có chuỗi đặc biệt không lọt vào dòng).
- Tầng: check. Giá < 1 s.
- Đảm bảo: nhật ký đọc được và không rò nội dung. Không chạy thì mất: nhật ký ngập dòng, hay rò dữ liệu `.env` vào log.

## AC-761 (bỏ rác macOS)

- Hành vi: `.DS_Store` và `._*` không lên Host, ở mọi cấp, cả bảng chọn lẫn kéo thả; `.env`, `.git/`, `node_modules/` vẫn lên (Q3: không cảnh báo).
- Ca biên: `._` đúng hai ký tự, `.DS_Store.bak` (vẫn lên), thư mục tên `._x` (chủ nêu), thư mục chỉ chứa `.DS_Store` → vẫn tạo thư mục rỗng (kéo thả).
- Falsifier (PRD): tệp rác lên Host. Đột biến: lọc cả `.env` (lọc mọi dotfile) → ca `.env` đỏ.
- Dùng lại: không. Viết mới: ca trong `.test.cjs`; e2e Mac kiểm Host không có `.DS_Store` sau khi thư mục mẫu do Finder tạo.
- Tầng: check. Giá < 1 s.
- Đảm bảo: Host sạch rác Mac. Không chạy thì mất: rác `.DS_Store` trong repo/deploy trên Host.

## Thử tay của Authority trên Mac (sau khi dựng lại app 2.4.x có AC-762)

1. Explorer → chuột phải thư mục → `Upload Folder…` → bảng chọn: thư mục chọn được, tệp mờ. Chọn thư mục có `.env`, `b/c/z` → lên đủ, `.env` có trên Host.
2. Kéo thư mục từ Finder (có thư mục rỗng, có ≥ 250 tệp) vào cây → đủ, thư mục rỗng có trên Host.
3. Kéo lẫn 1 tệp + 1 thư mục → cả hai lên.
4. Thả lại cùng thư mục → một hộp Merge; thử cả ba nút.
5. Host PROD (hay PREPROD) → gõ env một lần.
6. Thư mục ~200 MB → Cancel giữa chừng → toast đúng; `ls -a` trên Host không còn `.fa-len.*`.
7. Secrets `Choose file…`, API import: vẫn chọn tệp, thư mục mờ.
8. 500 tệp nhỏ lên Host LAN thật: bấm giờ, ghi `do.md` (T = 60 s).

## Ghi chú cho lead

- AC-762 chạm `app/main.swift` → mọi màn mất bằng chứng e2e Mac; tính vào đợt dựng lại (2.4.5 đang dở ký).
- Cần jig-svc-loi bọc cấu hình bảng chọn trong vùng `MARK:` để `bang_chon_mac.sh` dịch riêng; không có thì AC-762 chỉ có thử tay.
- `tests/wk_tab.swift` thêm lệnh `chon <thư mục>` là việc của QC, không chạm lõi.
- Đề nghị cầu cũng chặn số tệp ở route (AC-756) để trang gửi thẳng không vượt trần.
