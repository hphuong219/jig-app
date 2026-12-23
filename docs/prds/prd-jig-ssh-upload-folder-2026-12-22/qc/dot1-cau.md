# QC KIỂM đợt 1 phía cầu FR-319: AC-754 (cầu), AC-755, AC-756 (cầu), AC-759, AC-760

jig-svc-qc, 2026-12-22. Bàn giao: `ban-giao/dot1-cau.md`. Mã: `man/ssh/cau/__init__.py:139,169-170`, `man/ssh/cau/files.py:220-288, 418-656` (chưa commit).
Phiên bị ngắt giữa hồi quy rồi chạy tiếp. Trước khi chạy lại đã so: `files.py`, `__init__.py` và hai tệp test của tôi giống hệt bản nháp falsifier.
Trang đợt 2 (`man/ssh/trang/**`, `ssh_len_thu_muc.test.cjs`) do phiên khác làm, tôi không chạm.

## Kết luận

| AC | Kết quả | Ghi chú |
|---|---|---|
| AC-754 (cầu) | **ĐẠT** | 81 dòng ok (4 shell) |
| AC-755 | **ĐẠT** | 86 dòng ok; mọi ca link và ca đua đều không ghi ra ngoài, không sót `.fa-len.*` |
| AC-756 (cầu) | **ĐẠT** | 8 dòng ok |
| AC-759 | **ĐẠT** | 11 ca trong test mới + 4 ca trong bảng FR-171 (`ssh_xac_nhan.py`) |
| AC-760 | **ĐẠT** (vòng 2) | Vòng 1 KHÔNG ĐẠT vì `tests/ssh_luu.py` AC-32 đỏ (mục lỗi ngay dưới, giữ làm lịch sử). Xem «Vòng 2» |

### Lỗi AC-760: chuỗi tiếng Việt mới trong Python làm đỏ `tests/ssh_luu.py` AC-32

- `python3 tests/ssh_luu.py` (≈ 44 s) cho ra `HONG AC-32 thông báo của phần Python không còn chữ tiếng Việt ['man/ssh/cau/files.py:598', 'man/ssh/cau/files.py:531', 'man/ssh/cau/files.py:539']`, thoát 1.
- Lỗi này có từ đợt này: trên HEAD (bản nháp `git archive HEAD`) AC-32 xanh, `missed = []`.
- Quy luật AC-32: chuỗi tiếng Việt trong mã Python chỉ được phép nếu nằm trong danh sách lý do ghi nhật ký `LOG_FILE` (`tests/ssh_luu.py:223`). Hiện danh sách có `" ghi đè"`, còn các chuỗi mới thì không có.
- Toàn bộ hằng chuỗi vi phạm trong `files.py`:
  - `:531` `' tệp, '`, `' ghi đè'` (dùng trong f-string)
  - `:539` `' tạo thư mục hỏng, có thể còn thư mục dở (số đã tạo không rõ): '`
  - `:551` `'bỏ dở'`
  - `:594` `'xung đột tên'`, `'không mkdir được'`
  - `:598` `'Host trả kết quả lạ'`
  - `:612` `'huỷ'`
- Tất cả là chữ của dòng nhật ký `SSH-LEN-TM`; người dùng thấy chúng ở màn Nhật ký, không thấy trên trang.
- Cách tái hiện: `python3 tests/ssh_luu.py | grep AC-32`.
- Hai cách sửa, cần lead hoặc Authority chọn. QC không tự nới danh sách vì đó là quyết định về chính sách:
  1. Chủ SSH đổi chữ nhật ký sang tiếng Anh, ví dụ `k/n files, B bytes, g overwritten[, cancelled|abandoned]` và `folder creation failed …`. Khi đó test `ssh_len_thu_muc.py` phải sửa theo chữ mới, đó là việc của QC.
  2. Giữ tiếng Việt như hợp đồng trong bàn giao, và QC thêm các chuỗi trên vào `LOG_FILE` của `tests/ssh_luu.py` theo tiền lệ `" ghi đè"` của SSH-LEN.
- Ngoài lỗi này, AC-760 đúng hành vi:
  - mỗi lô ghi đúng một dòng;
  - không có dòng SSH-LEN cho từng tệp;
  - dòng nhật ký không chứa tên tệp hay nội dung tệp;
  - ghi đúng các trường hợp huỷ, bỏ dở (hết hạn, hay bị đẩy khỏi 20 lô) và tạo hỏng (chỉ một dòng);
  - Upload Files lẻ vẫn ghi SSH-LEN.

## Test đã thêm hoặc sửa (chưa commit)

| Tệp | Gì | Tầng | Giá |
|---|---|---|---|
| `tests/gia_ssh.py` (mới, giả lập dùng chung) | ssh giả: bỏ `-o`, chạy lệnh cuối bằng `<shell> -c` trong HOME giả, stdin/stdout/mã thoát đi thẳng. Đếm số lần gọi, ghi env của từng lần | — | — |
| `man/ssh/tests/ssh_len_thu_muc.py` (mới, khai trong `man/ssh/tests/TESTS`) | 220 ca qua route thật (`ROUTES`, `RAW_POST`). Các ca script Host chạy với sh, /bin/bash (3.2), dash, zsh (`LTM_SHELLS=` để chọn shell) | check | ≈ 4,9 s |
| `man/ssh/tests/ssh_xac_nhan.py` (mở rộng) | thêm `/ssh/len-thu-muc` vào bảng ca FR-171, gắn nhãn AC-759 | check | +0 s |

Các ca chính:

**AC-759**
- `kiem`, `tao`, `xong` trên host PROD mà không gõ env → `can_go_env`, 0 lệnh ssh.
- PREPROD gõ sai env → từ chối.
- Mã lô PROD gửi kèm host env thấp (ở `tao` và ở `/ssh/len`) → hết hạn, không tạo gì.

**AC-755**
- Tên hỏng → `ten_hong`, 0 lệnh ssh. Các loại đã thử: `..`, `\n`, `\r`, 0x01, 0x7f, đoạn rỗng, `.`, 256 byte tiếng Việt, đường > 1024 ký tự, surrogate lẻ, rel rỗng, rel trùng, tên gốc hỏng.
- Tên đúng 255 byte được nhận và lên Host thật.
- Link có sẵn bị chặn ở `kiem`: `A/b`, chính `A`, link sâu `A/b/c`, link tương đối trỏ trong cây, tệp đích là link.
- Ba ca đua, dựng tất định (test đổi cây giữa hai yêu cầu):
  - kiem→tao: trả `lien_ket` và chưa `mkdir` thư mục con nào;
  - tao→`/ssh/len`: thư mục cha hay chính `A` thành link thì báo «points outside»;
  - tệp đích thành link khi ghi đè thì báo «A link with this name».
- `dich` có link ở cấp trên (kiểu `/tmp`) vẫn lên đúng chỗ.

**AC-756**
- 2001 tệp, 2001 thư mục, hay 4 GiB + 1 → bị chặn, 0 lệnh ssh.
- Đúng 2000 tệp và đúng 4 GiB thì nhận.
- Tên hỏng được kiểm trước tổng byte.
- Thân `kiem` lớn nhất hợp lệ (2000 + 2000 đường tiếng Việt ~1020 ký tự, 10,9 MB) lọt `BODY_MAX` và được cấp mã.

**AC-754**
- Đích chưa có / đã có, danh sách `trung`.
- `tao` thiếu `de` → từ chối. Cancel trước `tao` → không tạo gì, không ghi dòng nào.
- `bo_qua`/`ghi_de` với `X-Fa-De` hợp lệ và không hợp lệ.
- Gọi `tao` lần 2 → 0 lệnh ssh.
- Tệp ngoài lô, sai cỡ, mã sai → từ chối.
- Xung đột tệp/thư mục: trên Host (`.`, `b`, `tepb`) và ngay trong lô.
- Cây đúng từng byte (sha256) với tên có dấu cách, `-x`, `\`, `*`, NFD, `.env`, tệp 0 byte, tệp 70 KB, thư mục rỗng.

**AC-760**: như phần Kết luận.

**AC-747**: 3 lệnh ssh của lô (`kiem`, `tao`, `/ssh/len`) không mang `PYTHONPYCACHEPREFIX`, `JIG_SO`.

**AC-758** (cầu): lô 1 tệp gọi đúng 3 lệnh ssh; `xong` không gọi ssh.

## Falsifier

Chạy trên bản nháp `scratchpad/ac755` (rsync cây làm việc, chỉ đổi `files.py`/`__init__.py`). Không đụng cây làm việc, không đụng index.

**HEAD** (`git archive HEAD` + hai test): cả `ssh_len_thu_muc.py` và `ssh_xac_nhan.py` đỏ với `KeyError ('POST', '/ssh/len-thu-muc')`, vì route chưa có.

**Đột biến: mọi đột biến đều làm test đỏ**

| Đột biến | Test đỏ ra sao |
|---|---|
| M1 bỏ `typed_write` | 12 HONG AC-759; `ssh_xac_nhan.py` 4 HONG |
| M2 `kiem` bỏ `-L` | 17 HONG AC-755 |
| M3 `tao` chỉ một lượt | HONG «chưa mkdir a1» |
| M4 bỏ so `pwd -P` với gốc | HONG «points outside», `ngoai/y` bị ghi |
| M5 bỏ chặn tệp đích là link | HONG, ghi xuyên link |
| M6 bỏ trần 2000 | HONG |
| M7 lô vẫn ghi SSH-LEN | HONG |
| M8 bỏ `BODY_MAX` | HONG 413 |
| M9 tạo hỏng ghi mỗi lần | HONG |
| M10 cho ghi đè mọi tệp | 17 HONG |
| M11 bỏ so host của mã lô | 4 HONG AC-759 |
| M12 trần byte lệch 1 | HONG |
| M13 tên 256 byte lọt | HONG |
| M14 gửi lại đếm hai lần | HONG |
| M15 Cancel trước tao vẫn ghi dòng | HONG |
| M16 `tao` không đòi chọn | 21 HONG |
| M17 `/ssh/len` lô không `clean_env` | HONG AC-747 |
| M18 kiểm tổng byte trước tên hỏng | HONG |

**Đột biến giữ hành vi: test vẫn xanh như phải thế**
- P1 `[ ! -L ] ||` → `if [ -L ]; then …; fi`: xanh.
- P2 mã lô `token_hex`: xanh.

Script: `scratchpad/ac755/dot_bien.py`.

## Hồi quy (cây làm việc, có cả trang đợt 2 chưa commit)

| Lệnh | Kết quả |
|---|---|
| `node --test man/ssh/tests/ssh_tac_vu.test.cjs` | xanh, 4,7 s |
| `python3 man/ssh/tests/ssh_xac_nhan.py` | xanh, 0,1 s |
| `node --test man/ssh/tests/ssh_xac_nhan.test.cjs` | xanh, 4,6 s |
| `python3 man/ssh/tests/ssh_bien_app.py` | xanh, 3,7 s |
| `node --test tests/duong_ghi.test.cjs` (dựng `tests/duong_ghi_cau.py`, `/ssh/len-thu-muc` nằm trong nhóm «mac») | xanh, 0,4 s |
| `python3 tests/ranh_gioi.py` | xanh |
| `python3 tests/luong_cau.py` | xanh, không luồng mới |
| `python3 tests/pham_vi.py` | xanh, 14,5 s |
| `node --test tests/cay.test.cjs` | xanh |
| `python3 tests/ssh_cay.py` | xanh |
| `python3 tests/ssh_luu.py` | **đỏ AC-32**, lỗi của AC-760 nêu trên. Các ca khác xanh. 44 s |

**Dòng phạm vi.** Xác nhận: `tests/pham_vi.py:187` bỏ `man/ssh/cau/*.py` khỏi bảng quét, giống 1.22. `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` không có dòng SSH nào, kể cả `ssh_fetch`. Vì vậy không cần thêm dòng cho `files.ssh_batches`/`ssh_batch_lock`, hoặc nếu lead muốn ghi cho đủ thì chỉ là tài liệu, không có test nào đòi.

## Receipt

Đều xanh trên cây làm việc:
- `python3 tools/bien_lai.py AC-754 man/ssh/tests/ssh_len_thu_muc.py`: 81 dòng ok
- `python3 tools/bien_lai.py AC-755 man/ssh/tests/ssh_len_thu_muc.py`: 86 dòng ok
- `python3 tools/bien_lai.py AC-756 man/ssh/tests/ssh_len_thu_muc.py`: 8 dòng ok
- `python3 tools/bien_lai.py AC-759 man/ssh/tests/ssh_len_thu_muc.py man/ssh/tests/ssh_xac_nhan.py`: xanh
- `python3 tools/bien_lai.py AC-760 man/ssh/tests/ssh_len_thu_muc.py`: 32 dòng ok. Receipt này xanh, nhưng `make check` sẽ đỏ ở `ssh_luu.py` AC-32 cho tới khi sửa.

## Chưa kiểm được ở tầng check (để e2e Mac hay thử tay)

- **Link chen vào trong một lệnh `tao`** (giữa `mkdir A` và `cd -P ./A`): cần móc vào giữa script, ssh giả không làm được. Phần so `pwd -P` của `tao` chưa có ca riêng.
- **Host không phân biệt hoa thường** (APFS, «Chỗ chưa chắc» của bàn giao): chưa đo. Host Linux không bị.
- **ssh thật đóng kênh khi Cancel** (SIGHUP thay vì EOF), **thời gian 2000 thư mục**: để `e2e_ssh_len_thu_muc_wk.sh` / `do_len_thu_muc.py`.

## Vòng 2: AC-760 ĐẠT (2026-12-22)

Chủ SSH đổi chữ nhật ký `SSH-LEN-TM` sang tiếng Anh. So `files.py` với bản vòng 1: chỉ khác chữ ở :531, :539, :551, :594, :598, :612; `__init__.py` không đổi.

**Test đã sửa:** chữ kỳ vọng của AC-760 trong `man/ssh/tests/ssh_len_thu_muc.py`. Ca «tao hỏng vì link» nay so đúng cả dòng thay vì dò từng mẩu. `LOG_FILE` trong `tests/ssh_luu.py` không đổi.

| Lệnh (cây làm việc) | Kết quả |
|---|---|
| `python3 tests/ssh_luu.py` | xanh, 42,7 s; AC-32 `missed = []` |
| `python3 man/ssh/tests/ssh_len_thu_muc.py` | xanh, 4,8 s |
| `python3 man/ssh/tests/ssh_xac_nhan.py` | xanh, 0,1 s |
| `bien_lai.py AC-754 …ssh_len_thu_muc.py` | xanh, 81 dòng ok |
| `bien_lai.py AC-755 …ssh_len_thu_muc.py` | xanh, 86 dòng ok |
| `bien_lai.py AC-756 …ssh_len_thu_muc.py` | xanh, 8 dòng ok |
| `bien_lai.py AC-759 …ssh_len_thu_muc.py …ssh_xac_nhan.py` | xanh, 11 + 4 dòng ok |
| `bien_lai.py AC-760 …ssh_len_thu_muc.py` | xanh, 32 dòng ok |

**Falsifier** (bản nháp `scratchpad/ac760v2`, script `db.py`; bản nháp chưa đột biến xanh cả hai tệp):

| Đột biến | `ssh_luu.py` | `ssh_len_thu_muc.py` |
|---|---|---|
| V1 chữ cũ `tệp, … byte, … ghi đè` (:531) | đỏ AC-32 | đỏ AC-760 (10) |
| V2 chữ cũ `bỏ dở` (:551) | đỏ AC-32 | đỏ AC-760 (2) |
| V3 chữ cũ `huỷ` (:612) | đỏ AC-32 | đỏ AC-760 (4) |
| V4 bỏ dòng ghi khi tạo hỏng | không chạy | đỏ AC-760 (12) |
| V5 không gọi `batch_create_failed` khi link/xung đột/mkdir hỏng | không chạy | đỏ AC-760 (12) |
| P1 giữ hành vi (ghép đuôi kiểu khác) | xanh | xanh |

**Chưa có ca so đúng chữ:** lý do `name conflict` (:594), `unexpected Host output` (:598) và lỗi ssh khi `tao`.

**Phía trang:** `node --test` và ba receipt ghép đã chạy sau đó, xanh hết; xem «Hồi quy» trong `qc/dot2-trang.md`.

## Khối unit (bản chốt, mỗi mã một khối)

`tools/bien_lai.py` nhận nhiều tệp và mọi tệp phải xanh. `AC-754`, `AC-755`, `AC-756` ghép hai phía: receipt ghép nguyên lệnh xanh cả ba (2026-12-22).

```toml
[[unit]]
id = "AC-754"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Đích đã có: một hộp Cancel / Merge, skip existing / Merge and overwrite N; overwrite chỉ tệp trùng; Cancel không tao; cầu đòi chọn, từ chối xung đột tệp/thư mục"
receipt_cmd = "python3 tools/bien_lai.py AC-754 man/ssh/tests/ssh_len_thu_muc.py man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "trang: bỏ hộp, X-Fa-De 1 mọi tệp, Cancel vẫn tao → đỏ; cầu: tao không đòi chọn, cho ghi đè mọi tệp → đỏ"

[[unit]]
id = "AC-755"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Tên hỏng chặn trước mọi lệnh ssh (trang và cầu); mọi symlink trong cây bị từ chối; link chen giữa chừng không kéo việc ghi ra ngoài"
receipt_cmd = "python3 tools/bien_lai.py AC-755 man/ssh/tests/ssh_len_thu_muc.py man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "kiem bỏ -L, tao một lượt, bỏ so pwd -P với gốc, ghi xuyên link, tên 256 byte lọt → đỏ; viết lại phép thử -L giữ hành vi → xanh"

[[unit]]
id = "AC-756"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Trần 2000 tệp / 2000 thư mục / 4 GiB chặn ở trang trước mọi lời gọi cầu và ở cầu trước mọi lệnh ssh; kéo thả dừng giữa lúc duyệt"
receipt_cmd = "python3 tools/bien_lai.py AC-756 man/ssh/tests/ssh_len_thu_muc.py man/ssh/tests/ssh_len_thu_muc.test.cjs"
falsifier = "trang: trần >= 2000, bỏ trần byte, trần chỉ sau khi duyệt → đỏ; cầu: bỏ trần 2000, trần byte lệch 1, bỏ BODY_MAX → đỏ"

[[unit]]
id = "AC-759"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "kiem, tao, xong ở PREPROD/PROD phải gõ env, thiếu thì 0 lệnh ssh; mã lô PROD đi với host env thấp thì hết hạn"
receipt_cmd = "python3 tools/bien_lai.py AC-759 man/ssh/tests/ssh_len_thu_muc.py man/ssh/tests/ssh_xac_nhan.py"
falsifier = "bỏ typed_write ở route → đỏ; bỏ so host của mã lô → đỏ"

[[unit]]
id = "AC-760"
fr = ["FR-319"]
chu = "jig-svc-ssh"
title = "Một dòng SSH-LEN-TM mỗi lô (k/n files, bytes, overwritten, cancelled, abandoned, create folders failed một lần); không SSH-LEN từng tệp, không tên tệp, không nội dung"
receipt_cmd = "python3 tools/bien_lai.py AC-760 man/ssh/tests/ssh_len_thu_muc.py"
falsifier = "bỏ dòng ghi khi tạo hỏng → đỏ; tạo hỏng ghi mỗi lần → đỏ; lô vẫn ghi SSH-LEN từng tệp → đỏ; chữ nhật ký tiếng Việt cũ → tests/ssh_luu.py AC-32 đỏ"
```

Các mã `AC-751`, `752`, `753`, `757`, `758`, `761` có khối ở `qc/dot2-trang.md`. Hai khối trùng `AC-754`, `AC-756` ở đó đã gỡ.
