# KIỂM đợt 2, phía trang FR-319 (jig-svc-qc, 2026-12-22)

Phạm vi: AC-751 (trang), AC-752, AC-753, AC-754 (hộp), AC-756 (trang), AC-757, AC-758, AC-761. Kèm một ca AC-755 phía trang (tên hỏng thì không gọi cầu), lấy từ phiếu.
Mã đã kiểm: `man/ssh/trang/sh.js` và `man/ssh/trang/sh-lib.js`, theo `git diff` của cây làm việc. Diff khớp bàn giao `ban-giao/dot2-trang.md`.

## Kết luận

Theo các ca của phiếu, mọi AC đều **ĐẠT**: 27/27 xanh, HEAD đỏ 27/27, 12 đột biến phá hành vi đều đỏ, 3 đột biến giữ hành vi vẫn xanh.
**Hồi quy ĐẠT** (chạy lại 2026-12-22 sau khi Authority cho phép): 26 tệp node 552 ca xanh, 0 đỏ; `ranh_gioi.py` xanh; 9 receipt xanh. Xem «Hồi quy» bên dưới.

| AC | Kết quả | Ca (tên test bắt đầu bằng mã AC) |
|---|---|---|
| AC-751 | ĐẠT | `Upload Folder…` đứng ngay sau `Upload Files` ở menu hàng thư mục, menu nền cây và menu `⋯`, cùng trạng thái mờ. Bấm thì `click()` rơi đúng input có `webkitdirectory`: không có `multiple`, không phải `data-file-in`. Đích là thư mục đã bấm. App cũ (không có `webkitRelativePath`, rỗng, hay không có `/`) thì hiện toast «Update Jig», không gọi cầu, không có XHR. |
| AC-752 | ĐẠT | Bảng chọn `A/{x, b/y(0 B), .env, b/c/z, b/c/b, có dấu cách/<NFD>}`. Bước `kiem` gửi đúng `rel` và `co`. Thứ tự là kiem → tao → các `/ssh/len` → xong. Tập `X-Fa-Duong` đúng bằng `duong/rel` (so theo tập, không theo thứ tự). Mỗi tệp đi đúng một XHR, mang `X-Fa-Lo` và Content-Type; thân XHR là đúng File của đường đó. |
| AC-753 | ĐẠT | Entries giả trả lô 100 như WebKit. 250 tệp ngang hàng lên đủ 250, `readEntries` được gọi lặp. Thư mục rỗng và thư mục lồng sâu có trong `dirs`. Không còn toast «skipped». Thả lên hàng tệp thì đích là thư mục chứa nó. Trên PROD, thả lẫn tệp và thư mục chỉ hỏi env một lần; tệp lẻ đi không kèm `X-Fa-Lo`; mọi bước và XHR mang PROD. Hai thư mục thành hai lô. `errorCallback` thì báo lỗi và không gửi gì, kể cả tệp thả kèm. |
| AC-754 (hộp) | ĐẠT | `co:false` thì không có hộp. 30 tệp trùng: đúng một hộp, ba nút, không có hàng `ask` cho từng tệp. Chọn overwrite: chỉ tệp trùng mang `X-Fa-De 1`. Chọn skip: tệp trùng không gửi và có toast đếm số đã bỏ. Cancel: không gọi `tao`, không XHR, gọi `xong huy:true`. Có `A` nhưng 0 tệp trùng: hộp chỉ có Cancel và Merge. |
| AC-755 (trang) | ĐẠT | Tên có `\x01`, đoạn 256 byte UTF-8, hay `..` (kéo thả) thì có toast và không lời gọi cầu nào. Tên 255 byte vẫn gọi `kiem`. |
| AC-756 (trang) | ĐẠT | Đúng 2000 tệp thì được, 2001 thì bị chặn: không gọi cầu, không có hàng. 2000 tệp cộng 5 `.DS_Store` vẫn được (trần đếm sau khi lọc). Đúng 4 GiB thì được, thêm 1 B thì bị chặn. Thư mục kéo vào lặp vô hạn, hay link vòng, thì dừng sau ≤ 21 lần `readEntries` và không gọi cầu. |
| AC-757 | ĐẠT | Lô 100 tệp hiện một hàng `A/ … 2/100 files · %` và một tác vụ trên rail. Cancel giữa tệp thứ 3: XHR bị abort, không XHR nào gửi thêm, gọi `xong huy`, toast «Cancelled after 3 of 100 files…» (k lấy theo `so` của cầu), hàng biến mất, rail rỗng. Cancel lúc «Checking…» thì không gọi `tao`. Cancel lúc `tao` còn treo thì 0 XHR, toast «0 of 3». Có hai thư mục và Cancel cái đang chờ: cái kia vẫn lên đủ. |
| AC-758 | ĐẠT | 500 tệp, đồng hồ giả đứng yên: 1 kiem, 1 tao, 500 `/ssh/len`, 1 xong, và đọc lại cây đúng 1 lần. Đồng hồ trôi 1 s mỗi tệp: số lần đọc lại nằm trong khoảng 50 đến 101 (≤ ⌈500/5⌉+1). |
| AC-761 | ĐẠT | Bảng chọn và kéo thả đều bỏ `.DS_Store` và `._*` ở mọi cấp. Vẫn lên: `._`, `.DS_Store.bak`, `.env`, `.git/`, `node_modules/`, thư mục `._x`. Thư mục chỉ chứa `.DS_Store` vẫn có trong `dirs`. |

Không thấy lỗi mã. Các mục «chưa chắc» trong bàn giao được test như sau:
- hai thư mục thì hai lô: đã test;
- k lấy `max` với `r.so`: đã test;
- mục «mờ khi chỉ đọc» không áp dụng: màn Midnight không có chế độ chỉ đọc, và `ctxSpec` không làm mờ cả hai mục Upload. Test chỉ đòi hai mục cùng trạng thái.

## Test đã thêm hay sửa

- **Mới:** `man/ssh/tests/ssh_len_thu_muc.test.cjs`, 27 ca. Tầng **check** (khai trong `man/ssh/tests/TESTS`). Chạy 3,9 s trên Mac, phần lớn là 0,2 s của ca thư mục vô hạn cộng thời gian nạp module.
  - Giả lập: `sh_nap.cjs` dùng lại; XHR giả (tự trả, hay để test trả); cầu `/ssh/len-thu-muc` giả theo hợp đồng đợt 1; Entries API giả trả lô 100.
  - Không có trễ thật: «đang chờ» là Promise chưa trả; đồng hồ là `Date.now` giả.
- **Sửa:** `man/ssh/tests/ssh_midnight.test.cjs:380,384,387`. Danh sách menu FR-206 có thêm `'Upload Folder…'` sau `'Upload Files'`, cả ở menu hàng và menu `⋯`. Tên test vẫn mang AC-299.
- Không đụng tệp của phiên QC phía cầu: `tests/gia_ssh.py`, `ssh_len_thu_muc.py`, `ssh_xac_nhan.py`.

Lệnh:
```
node --test man/ssh/tests/ssh_len_thu_muc.test.cjs        # 27 pass, 3,9 s
python3 tools/bien_lai.py AC-75n man/ssh/tests/ssh_len_thu_muc.test.cjs
```

## Falsifier

Dựng cây nháp bằng rsync cây làm việc vào `scratchpad/ac753/cay`, bỏ `.git` và `.claude`. Script: `scratchpad/ac753/dot_bien.py`. Cây làm việc không bị đụng.

| Bản | Kết quả |
|---|---|
| HEAD (sh.js, sh-lib.js trước AC) | 27/27 ĐỎ |
| M1 `readEntries` chỉ gọi một lần | ĐỎ: AC-753 (250 tệp), AC-756 (vô hạn) |
| M2 làm phẳng `X-Fa-Duong` (chỉ còn basename) | ĐỎ: AC-752, AC-753 ×2, AC-754 |
| M3 lọc mọi dotfile | ĐỎ: AC-752 (.env), AC-761 ×2, AC-755 |
| M4 đọc lại cây sau mỗi tệp | ĐỎ: AC-758 ×2 |
| M5 Cancel không dừng vòng gửi | ĐỎ: AC-757 |
| M6a trần `>= 2000` | ĐỎ: AC-756 (2000) |
| M6b bỏ trần tổng byte | ĐỎ: AC-756 (4 GiB) |
| M7 overwrite gắn `X-Fa-De 1` cho mọi tệp | ĐỎ: AC-754 |
| M8 Cancel ở hộp mà vẫn `tao` | ĐỎ: AC-754 Cancel |
| M9 input không có `webkitdirectory` | ĐỎ: AC-751 |
| M10 trần chỉ kiểm sau khi duyệt xong | ĐỎ: AC-756 (vô hạn) |
| M11 Upload Folder chỉ có ở `⋯` | ĐỎ: AC-751 ×2 |
| M12 bỏ hộp gộp | ĐỎ: AC-754 ×5 |
| G1 (giữ hành vi) gửi tệp ngược thứ tự | XANH 27/27 |
| G2 (giữ hành vi) viết lại `isJunk` bằng regex khác | XANH 27/27 |
| G3 (giữ hành vi) vòng `readEntries` viết bằng `while` | XANH 27/27 |

## Hồi quy: ĐẠT (2026-12-22)

Lượt đầu bị auto mode chặn. Authority trả lời lead: «oke, cho chạy hồi quy đi». Chạy tại chỗ trên cây làm việc (HEAD `2f9fb31` cộng diff chưa commit). Hash `sh.js`, `sh-lib.js`, `files.py`, `__init__.py` trước và sau loạt chạy giống nhau.

| Lệnh | Kết quả |
|---|---|
| `node --test <tệp>` cho 25 tệp `.cjs` trong `man/ssh/tests/TESTS` | 539 đạt, 0 đỏ, 5 bỏ qua |
| `node --test tests/duong_ghi.test.cjs` | 13 đạt, 0 đỏ |
| `python3 tests/ranh_gioi.py` | xanh (8 màn, không nạp chéo) |
| `bien_lai.py AC-754 …ssh_len_thu_muc.py …ssh_len_thu_muc.test.cjs` | xanh: 81 dòng ok + 6 test |
| `bien_lai.py AC-755` (cùng hai tệp) | xanh: 86 dòng ok + 1 test |
| `bien_lai.py AC-756` (cùng hai tệp) | xanh: 8 dòng ok + 3 test |
| `bien_lai.py AC-751` / `752` / `753` `…ssh_len_thu_muc.test.cjs` | xanh: 3 / 1 / 5 test |
| `bien_lai.py AC-757` / `758` / `761` `…ssh_len_thu_muc.test.cjs` | xanh: 4 / 2 / 2 test |

- Không có ca đỏ nên không phải so với HEAD; không sửa test nào ở lượt này.
- 5 ca bỏ qua đều ở `tests/cong_cu_trang.test.cjs` (AC-170 ×4, AC-185). Đó là ca trang Setup 1.22 đã ghi rõ «gỡ ở bước Ghép», tệp không đổi so với HEAD, không liên quan FR-319.
- Lượt này không chạy lại các test `.py` khác của màn SSH (`ssh_luu.py`, `ssh_cay.py`, `pham_vi.py`, `luong_cau.py`…). Kết quả của chúng ở `qc/dot1-cau.md`; CHẠY CHECK cuối đợt sẽ chạy lại.

## e2e WebKit thật (Mac): dời sang tầng phát hành

`tests/e2e_ssh_len_thu_muc_wk.sh` chưa viết. Lý do:
- bộ lái `wk_tab.swift` chưa có lệnh `chon <thư mục>`;
- cần sshd thử, và mất cỡ 40-60 s;
- app phải dựng lại có AC-762.

Ca e2e này còn phải đo: WebKit có trả `.env` qua `webkitdirectory` không (AC-752), Cancel trên ssh thật (AC-757), Host sạch `.DS_Store` (AC-761). Làm trước khi phát hành bản có FR-319.

## Khối unit

`AC-754`, `AC-755`, `AC-756`, `AC-759`, `AC-760`: khối chốt nằm ở `qc/dot1-cau.md`. Tệp này chỉ giữ `AC-751`, `752`, `753`, `757`, `758`, `761`. Mỗi mã đúng một khối; chưa khối nào có trong `.shield/units.toml`.

```toml
[[unit]]
id = "AC-751"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Explorer: Upload Folder… ngay sau Upload Files (menu hàng, nền, ⋯) bấm input webkitdirectory; app cũ thì báo cập nhật, không tải"
receipt_cmd = "python3 tools/bien_lai.py AC-751 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "input không webkitdirectory → đỏ; mục chỉ ở ⋯ → đỏ; HEAD → đỏ"

[[unit]]
id = "AC-752"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Bảng chọn giữ cấu trúc: kiem đúng rel/co, /ssh/len vào duong/rel kèm X-Fa-Lo, tệp ẩn, 0 byte, NFD"
receipt_cmd = "python3 tools/bien_lai.py AC-752 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "làm phẳng X-Fa-Duong → đỏ; lọc mọi dotfile → đỏ; đổi thứ tự gửi → xanh"

[[unit]]
id = "AC-753"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Kéo thả thư mục: readEntries lặp tới lô rỗng (250 tệp đủ), thư mục rỗng, lẫn tệp hỏi env một lần, errorCallback không gửi nửa cây"
receipt_cmd = "python3 tools/bien_lai.py AC-753 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "readEntries một lần → chỉ 100 tệp, đỏ; toast skipped (HEAD) → đỏ"

[[unit]]
id = "AC-757"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Một hàng mỗi thư mục; Cancel abort XHR, không tệp nào sau Cancel, xong huy, toast Cancelled after k of n"
receipt_cmd = "python3 tools/bien_lai.py AC-757 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "vòng gửi không kiểm huy → đỏ"

[[unit]]
id = "AC-758"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Lô n tệp: 1 kiem + 1 tao + n /ssh/len + 1 xong; đọc lại cây ≤ ⌈t/5 s⌉ + 1, không sau mỗi tệp"
receipt_cmd = "python3 tools/bien_lai.py AC-758 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "đọc lại sau mỗi tệp → đỏ"

[[unit]]
id = "AC-761"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Bỏ .DS_Store và ._* ở mọi cấp (bảng chọn, kéo thả); .env, .git, node_modules, ._ trơn vẫn lên"
receipt_cmd = "python3 tools/bien_lai.py AC-761 man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "lọc mọi dotfile → đỏ; viết lại isJunk giữ hành vi → xanh"
```

## Thử tay cho Authority (Mac, app dựng lại có AC-762)

1. Explorer → chuột phải một thư mục → `Upload Folder…`. Bảng chọn cho chọn thư mục, tệp mờ. Chọn `A/{x, b/y, .env, b/c/z, .DS_Store}`. Trên Host phải có đủ, có `.env` (nếu WebKit trả), không có `.DS_Store`.
2. Kéo `A` từ Finder thả vào cây (có thư mục rỗng `A/rong` và ≥ 250 tệp). Phải lên đủ, có `A/rong`, không có toast «skipped».
3. Kéo một tệp và một thư mục cùng lúc: cả hai đều lên.
4. Thả lại cùng thư mục: hiện một hộp Merge. Thử cả ba nút; chọn skip thì có toast «… were skipped».
5. Host PROD: chỉ gõ `PROD` một lần cho cả thư mục.
6. Thư mục ~200 MB → Cancel giữa chừng. Toast «Cancelled after k of n files…»; `ls -a` trên Host không còn `.fa-len.*`.
7. Thư mục > 2000 tệp: toast trần ngay, không có hàng đợi.
8. 500 tệp nhỏ lên Host LAN: bấm giờ, ghi `do.md` (T = 60 s).
