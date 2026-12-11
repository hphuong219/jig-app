# XÉT PRD tăng tốc Nhóm 2: jig-svc-setup (AC-502, AC-503, nạp muộn AC-509)

Ngày 2026-12-10. Đọc trên worktree `jig-app-tang-toc-2` (7f9388d = origin/main), đối chiếu với Nhóm 1 (`origin/perf/tang-toc-2026-12-08`, AC-456) và PRD bỏ phiên PROD (`origin/feat/bo-phien-prod-2026-12-08`, tới 3ffdc3c AC-364). Không sửa mã.

## 0. Số đo lại (ĐO, `security` giả `tests/fake_security.py`, có đủ 5 token)

Kịch bản: `/tmp/claude-1005/s/774504533134/scratchpad/do-kc/do.py <gốc repo>`. Kết quả giống nhau trên main và nhánh bỏ phiên PROD:

| Đường | `security` | ms (.203) |
|---|---|---|
| GET `/setup/m` (`midnight.view`), lần 1 và lần 2 | 9 và 9 | 150–160 |
| `/ket-noi` (`connections.view(False)`) | 4 | 65 |
| `midnight.units()` | 6 | 95 |
| `cai_dat.status()` | 3 | 46–60 |
| tiến trình con chỉ `to_chuc.export_env()` | 4 | 102–114 (rỗng: 38) |
| tiến trình con Argo (`export_env` + `argo_token.status` + `scope`), nonprod hay prod | **6** | 139–147 |

PRD ghi tiến trình con Argo là 4 lần. Đo được 6, vì `argo_token.status()` và `scope()` mỗi hàm gọi `read_token()` thêm một lần (`argo_token.py:70-79`, `:59-66`).

## 1. AC-502: sửa chữ, cỡ M

**Đồng ý hướng đi. Sửa chữ và falsifier như sau.**

Tệp:dòng hiện hành (main 7f9388d):
- `keychain.py:107-126` (`get`, `has`): thêm đệm `{tên: (có, exp)}`, TTL **20 s** (đặt một số cố định để falsifier đo được). `put` (`:129`) và `delete` (`:149`) xoá mục của tên đó. `get` cũng cập nhật đệm từ value vừa đọc. Thêm hàm `info(name) -> {"co", "exp"}` (exp lấy từ JWT nếu value có dạng JWT, còn lại None) và `forget(name=None)`. Không đệm khi gặp `KeychainError` (Deny, Keychain bị khoá): mở khoá xong là thấy ngay, không phải chờ hết TTL.
- `cai_dat.py:70-72` (`has_token`): dùng `keychain.has`, đã có đệm.
- `cai_dat.py:159` (`migrate_argo_file`): gọi `keychain.forget("ARGO_NONPROD_TOKEN")` vô điều kiện. **Bẫy:** `argo_sso.py:96` chạy ở tiến trình con và tự `keychain.put` ngoài cầu, nên đệm của cầu không biết token đã đổi. `nguon/argo/login.py:96` luôn gọi `migrate_argo_file()` khi rc=0, nên đặt lệnh xoá đệm ở đây là đủ, không phải sửa tệp của Argo. Đường app (`/cai-dat/argo`, `app/main.swift` `guiTokenArgo`) ghi qua cầu nên đã đúng.
- `man/setup/cau/midnight.py`:
  - `:159` `units` dùng đệm;
  - `:172-175`: `argo_token.status` và `read_token` khi đã hết hạn chỉ để có chữ «2 h ago». Đổi sang exp lấy từ `keychain.info`;
  - `:185-190`: `keychain.get("ARGO_PROD_TOKEN")` chỉ để lấy exp. Đổi sang `info`, và thêm biến thể theo exp cho `_argo_left` và `_expired` (`:128`, `:141`);
  - `:702`: bỏ lần `cai_dat.status()` thứ hai (đọc `chuyen` từ `s` của `units` hoặc gọi `jig_cfg.move_line()`);
  - `:255` `check_all(stale_only=False)`, tức Check everything: gọi `keychain.forget()` trước. Người dùng sửa Keychain bằng tay rồi bấm Check thì Jig phải thấy ngay.
- jig-svc-argo, `argo_token.py:70-79` (`status`): nonprod đọc `keychain.info`, chưa có token thì vẫn đọc tệp cũ `FILE`. prod giữ thứ tự: biến môi trường trước, `info` sau. Nhờ vậy `connections.argo_row` (`cau/connections.py:71`, của jig-svc-vo) hết 1 lần `security` mà không phải sửa `connections.py`.

Falsifier đề xuất, thay chữ của PRD (`security` giả, `prod_access` không đăng ký nguồn nào):
- `/setup/m` lạnh: > 5 lần (một lần mỗi tên) là sai. Trước: 9.
- `/setup/m` lần 2 trong TTL: > 0 là sai. PRD ghi «> 1»; không có lý do để chừa 1 lần.
- `/ket-noi` ngay sau một `/setup/m`, trong TTL: > 0 là sai.
- Sau `forget('gitlab')`, `/setup/m` chưa thấy `token: false` là sai. Sau Test and save, chưa thấy `token: true` là sai.
- argo_sso giả ghi token qua `security` giả rồi thoát với rc=0: ngay khi `argo_lock` nhả mà `/setup/m` chưa thấy `argo.np.token: true` là sai.
- Bật `FAKE_SECURITY_DENY=all`, gọi `/setup/m`, tắt cờ rồi gọi lại: lần sau chưa thấy token là sai, tức lỗi đã bị đệm.
- Check everything mà không đọc lại Keychain (đếm 0) là sai.
- Xoá mục bằng `security` giả từ ngoài cầu: sau TTL + 1 s `/setup/m` vẫn báo `token: true` là sai.
- Trong đệm (duyệt mọi giá trị của đối tượng đệm) có chuỗi trùng một token là sai (D-111).

Chồng chéo:
- **PRD bỏ phiên PROD:** AC-365 sửa đúng `units():158-200` (bỏ `prod_session.view()`, `pp`, nhánh `session`) và `view():688-702` (`plan/jig-svc-setup.md:132-138` của PRD đó). AC-502 phải làm sau, trên nền AC-365, hoặc cùng tay tôi trong một lượt. Phần sửa `keychain.py` và `cai_dat.py` thì độc lập.
- Các phép kiểm C-PROD-1 của Jenkins (AC-378) và Argo (AC-379) vẫn phải đọc value để gọi HTTP. Đã có TTL_TOT 60 s và mỗi lúc chỉ một lượt nên không đáng lo. Chúng nên dùng `keychain.has` (có đệm) cho nhánh `thieu_token`. Thứ tự đúng sẵn: `put` xoá đệm trước, rồi `midnight.save_token` mới gọi `prod_access.forget`.
- **Nhóm 1 AC-456:** `waiting()` nằm ngay sau `units()` ở `midnight.py`. Chỉ lệch chữ, không lệch nghĩa. `/setup/cho` không đọc Keychain, AC-502 làm lần `load()` cuối vòng chờ cũng rẻ.

Cỡ M (PRD ghi S–M). Không chạm lõi, không cần thêm stack.
- Chạm chủ khác: jig-svc-argo sửa `argo_token.status`, cỡ S.
- Test mới ở `man/setup/tests/` (ca đếm `security`).
- e2e: nếu có kịch bản ghi `keychain-thu.json` từ ngoài cầu rồi đòi thấy ngay, kịch bản đó phải chờ TTL hoặc gọi Check. Tôi chỉ thấy các e2e đọc tệp này (`tests/e2e_chuyen_wk.sh:52`, `tests/e2e_cai_dat.sh:36`). Lead cần soát lại.
- `pham-vi.md` §3 (bộ nhớ của tiến trình cầu) cần thêm một dòng: `keychain._co`, `keychain._lock` (tên cuối cùng chốt lúc LÀM), phạm vi cả Mac, nội dung «cờ có/không và exp theo tên token, TTL 20 s, không value», test `man/setup/tests/<mới>.py`. Không thêm dòng này thì `tests/pham_vi.py:213` (AC-201) đỏ, vì `keychain.py` nằm trong danh sách quét (`:178`).

## 2. AC-503: sửa chữ, cỡ M, chờ Q1-2

- Chỗ sửa: `keychain.py:163-177` (`export_env`), gọi từ `to_chuc.py:301`.
- **Sửa số «trước»:** tiến trình con Argo đọc 6 lần, không phải 4 (xem §0). Với Cách 1, nếu chỉ gom `export_env` thì Argo vẫn còn 1 + 2 = 3 lần, falsifier «> 1» vẫn đỏ.
- **Đề xuất thêm, chỉ trong `keychain.py`:** sau khi `export_env()` chạy, `get()` trong cùng tiến trình con trả value đã đọc (một biến `keychain._con`). Bỏ được 2 lần đọc của `read_token` mà không phải sửa Argo. Cầu không bao giờ gọi `export_env`, nên `_con` của cầu luôn rỗng, đúng D-111 và FR-100. Value này vốn đã có trong `os.environ` của tiến trình con đó.
- `ARGO_PROD_TOKEN` vẫn nằm trong `NO_EXPORT` (D-18) và không được gom. Tiến trình Argo của cụm prod vì vậy còn một lần đọc riêng.
- Falsifier đề xuất:
  - Tiến trình con Jenkins, Secrets hay Argo nonprod đếm > 1 lần `security` là sai. Argo prod > 2 là sai.
  - `ARGO_PROD_TOKEN` có trong `os.environ` của tiến trình con là sai (giữ nguyên `tests/keychain.py:90`).
  - Trong cầu, `keychain._con` khác rỗng là sai.
  - Với Cách 1, thiếu 1 hay 2 trong 4 mục (ở vị trí bất kỳ) mà value lọt sang tên khác là sai. Thử cả 16 tổ hợp có/không.
- Cách 1 phải đo trên Mac trước. Đo bằng một keychain tạm (`security create-keychain`, đặt `JIG_KEYCHAIN`), không đụng Keychain thật. Ba điều cần đo:
  1. `security -i` có in dấu nhắc `security> ` ra stdout khi stdin không phải tty không.
  2. Mục thiếu chỉ báo ở stderr, nên với `-w` stdout không cho biết dòng nào thuộc tên nào. Thứ tự giữa stdout (có đệm khi đi qua ống) và stderr không tin được. Muốn ghép đúng có thể phải bỏ `-w`: dùng `-g` rồi đọc `"acct"<blob>=` ở stdout, `password:` ở stderr, nhưng vẫn vướng chuyện thứ tự giữa hai luồng.
  3. Mã thoát của `-i` khi một lệnh bên trong hỏng (`keychain.py:5` đã ghi là không chắc).
- `tests/fake_security.py` hiện chỉ hiểu `add` trong `-i`, phải dạy thêm `find-generic-password`. Tệp thuộc `tests/**`, không có chủ, nên lead giao.
- Cỡ M. Không chạm lõi.
  - Cách 1 kèm `_con`: chỉ đụng `keychain.py`.
  - Cách 2 (`export_env(names=…)`): chạm `jenkins_cfm.py:20` (jig-svc-jenkins), `doi_chieu_env.py:27` và `quet_kha_nang.py:271` (jig-svc-secret), `argo_token.py:717` (jig-svc-argo), cùng `tests/to_chuc.py:172` (đang khoá đúng chuỗi `to_chuc.export_env()`).
  - `pham-vi.md` §3: thêm dòng `keychain._con`, ghi «chỉ có trong tiến trình con sau export_env; cầu không gọi nên rỗng».
- Không chồng với Nhóm 1. Với PRD bỏ phiên PROD: AC-379 đọc `ARGO_PROD_TOKEN` trong cầu, không qua `export_env`, nên không vướng.

## 3. AC-509: Setup chịu được nạp muộn, kèm hai điều kiện ở shell

Phía Setup không phải sửa gì:
- Hàng đợi một lời gọi ở `man/setup/trang/setup.html:10-14` (`dataset.setupCho`, `ready()` ở `setup.js:125-133`) giữ được `moO`, `moWorkspaces`, `moDau` gọi tới trước khi trang sẵn sàng.
- Hash `#setup/<tab>` được đọc lúc `render()` (`setup.js:99`).
- Trạng thái rail ẩn shell tự đọc từ storage (`shell.html:296`).
- `jigVePhien` không chạy khi trang chưa nạp. Không sao, vì nạp sau sẽ đọc mới.
- `kiem-het` nhẹ (`setup.js:131`) chỉ chạy khi mở Setup. Chỉ báo Connections tự kiểm qua `/ket-noi`, nên không mất gì.

Điều kiện cho jig-svc-vo, nên ghi vào falsifier của AC-509:
1. `shell.html:1037` (`moSetup`, tức ⌘,) và `:1341` (`sua`, nút Fix in Setup của Connections) gọi thẳng `contentWindow.moO?.()` hay `moDau?.()`. Khi khung còn là about:blank thì lời gọi mất mà không báo gì. Hai chỗ này phải đi qua `window.jigSetup` (`:649`), như `:651`, `:682`, `:1160` đang làm.
   - Falsifier thêm: mở app ở Jenkins, bấm Fix in Setup ở dòng GitLab của Connections mà Setup không mở tới thẻ GitLab là sai. ⌘, lần đầu mà con trỏ không nằm trong Setup là sai.
2. `jigSetup` chờ sự kiện `load` của khung. vo phải gán `src` trong `chuyen('cai-dat')` trước khi gọi `jigSetup`; gán sau cũng được, miễn là có gán.
3. `jigNapLai` (Setup gọi qua `reloadTools`, `setup.js:210`, `:519`, `:590`, `:942`, `:954`, `:1002`) không được ép nạp khung chưa từng mở. Việc này thuộc AC-510.

Chữ falsifier: shell tự gọi `/cai-dat/trang-thai` lúc mở app (`shell.html:573`, `:616`). Đó là việc của shell, nên chỉ tính request do khung Setup gửi (`/setup/*`, hoặc `/cai-dat/*` gửi từ iframe Setup).

**Màn hiện khác lúc nạp (báo Authority theo PRD):** lần đầu mở Setup sẽ thấy khung xương 2 thẻ (`setup.js:101-103`) trong lúc chờ tài liệu và `/setup/m`, chừng 100–300 ms trên Mac (SUY). Hiện nay Setup đã được vẽ sẵn nên mở ra là có ngay. Có AC-502 thì `/setup/m` lần đầu sẽ rẻ: shell vừa gọi `/cai-dat/trang-thai` và `/ket-noi` làm ấm đệm, nên còn 0–2 lần `security`.

## 4. Q1

- **Q1-1:** đồng ý là **không**. Cờ có/không và exp đã đủ để `/setup/m` khi đệm ấm về 0 lần `security`. Các đường cần value (Test and save, `_check_argo`, phép kiểm C-PROD-1) đều có TTL riêng hoặc do người bấm, nên không phải đường nóng.
- **Q1-2:** đề nghị Authority gật theo hai bước.
  1. Làm ngay phần `_con` (chỉ `keychain.py`): tiến trình con Argo từ 6 xuống 4 lần, không rủi ro định dạng.
  2. Cách 1 (`security -i`) chỉ làm khi đo trên Mac bằng keychain tạm cho thấy ghép được đúng tên với value trong cả 16 tổ hợp có/không. Không ghép được thì chọn Cách 2 (chạm 3 chủ). Khi đó falsifier là «≤ số token skill dùng», không phải ≤ 1.
- **D-112:** đúng với Setup. Vòng chờ (`/setup/cho` của AC-456) không gọi `prod_access`. `/setup/m` gọi `prod_access.view` thì chỉ đọc đệm, và chỉ kiểm nền khi đệm quá 60 s, mỗi (nguồn, ws) một lượt. Nên ghi rõ ý này trong D-112. Nếu sau này hộp PROD access cần poll trạng thái `dang_kiem`, hãy thêm `prod_access.peek()` vào `/setup/cho` (không kích kiểm), đừng poll `/setup/m`.

## 5. Lead cần sửa trong PRD

1. AC-502:
   - cỡ M;
   - TTL 20 s;
   - falsifier theo §1 (lạnh ≤ 5, ấm = 0, đăng nhập argo_sso thấy ngay, không đệm lỗi, Check xoá đệm, đệm không có value);
   - ghi `cai_dat.migrate_argo_file` là chỗ xoá đệm sau đăng nhập Argo;
   - làm sau AC-365 của PRD bỏ phiên PROD (cùng `units`/`view`).
2. AC-503:
   - «trước» của Argo là 6 lần;
   - thêm `keychain._con`;
   - falsifier tách Argo prod (≤ 2) và thêm ca 16 tổ hợp;
   - `tests/fake_security.py` (không có chủ) cần hiểu `find` trong `-i`.
3. AC-509:
   - thêm `shell.html:1037`, `:1341` qua `jigSetup`;
   - thêm falsifier Fix in Setup / ⌘, lần đầu;
   - nói rõ `/cai-dat/trang-thai` của shell không tính.
4. `pham-vi.md` §3: thêm dòng `keychain._co`, `keychain._lock`, `keychain._con`.
