# XÉT PRD chỉ báo tác vụ: phần Secrets (jig-svc-secret), 2026-12-10

Worktree `jig-app-chi-bao` (7f9388d, từ main). Chỉ đọc mã. AC của màn: **AC-481**. Dựa trên hợp đồng `xet/jig-svc-loi.md` §5.1 và
`xet/jig-svc-vo.md` §2 (`JIG.task`, `t.post/get`, `t.tien`, `lo`, `baoHuy`, `huyDuoc`).

## 0. Tóm tắt
- Secrets có **6 thao tác dài người dùng bấm** (bảng §1). Mọi lời gọi AWS và Compare with code chạy trong **tiến trình con**
  (`nguon/aws/client.py:29`, `nguon/aws/sm_ds.py:26`, `man/secret/cau/sm.py:755`), nên sau AC-474 Cancel là **dừng thật** bằng `killpg`.
  Màn không có HTTP nào chạy trong tiến trình cầu.
- Hai thao tác **ghi ra AWS**: Push nhiều secret (lô **ở cầu**, một tiến trình con `upload --execute`) và Push một field từ Fill secrets
  (ghi đơn). Hai chỗ này phải báo theo Q-L2: phần đã ghi xong, cộng một secret «không rõ».
- **Bẫy chính:** skill in `[OK] <key>` bằng `print` không flush (`bo-skill/aws-sm/scripts/aws_sm.py:740`). stdout là pipe, nên Python
  đệm theo khối. SIGKILL thì mất hết dòng `[OK]` đã ghi, và cầu báo «0 of 5 pushed» trong khi AWS đã nhận 2. Sửa ở phía cầu:
  `PYTHONUNBUFFERED=1` trong env của `run_sm` (tệp của mình). Không sửa skill.
- **Bẫy thứ hai:** Compare with code hỏng hay bị giết thì ghi đè kết quả so trước đó bằng `{"loi": "Comparison failed…"}`
  (`man/secret/cau/sm.py:775-776`). Bị huỷ thì phải giữ kết quả cũ.
- Cỡ: **M, không phải S** như PRD §6 ghi. Đề xuất tách AC-481 thành hai AC cỡ S (§3).

## 1. Thao tác dài của màn

`han` lấy theo giới hạn ở cầu. Cột «Huỷ» là cách dừng sau AC-474.

| # | Thao tác (nút) | Trang `sm.js` | Route → cầu | Ở cầu chạy gì | `han`, `nguon` | Nhãn đề xuất | Huỷ |
|---|---|---|---|---|---|---|---|
| A | **Fetch** secret đã chọn (tab Secrets, sau hộp gõ env) | `:333` | `POST /sm/fetch-mot` → `midnight.fetch` `midnight.py:254-317` | `sm_ds.get_values` (con `sm_boto get`, `sm_ds.py:26`, giới hạn 120 s). Con xong thì gộp tệp cục bộ, rồi `start_compare` nền (`:317`) | 120, `AWS` | «Fetching N <ENV> secrets» | **Thật**: là đọc AWS. Giết con thì `rc≠0`, tệp không đổi (nhánh `:283-285`), `tmp` bị xoá ở `finally`. Không có `da_gui` |
| B | **Refresh** danh sách secret (nút retry `:259`, sau Sign in `:230`) | `:256` | `GET /sm/ds?moi=1` → `midnight.secrets` `:207-215` → `sm_ds.list_secrets` | con `sm_boto list` (pool luồng trong con, PR #16) | 120, `AWS` | «Loading secrets from <profile>» | **Thật**. Kết quả có `loi` nên `runner.memo` không đệm (Q-L1) |
| C | **Push to AWS: dựng danh sách** (mở tab Push, Retry) `:1065`; bước 2 của Fill `:933` | `:1065`, `:933` | `POST /sm/day-thu` → `midnight.push_plan` `:320-334` → `sm.sm_push_plan` `sm.py:438-468` | con `aws_sm upload` dry-run (`client.py:29`, 240 s) | 240, `AWS` | «Comparing the <ENV> file with AWS» | **Thật**: dry-run chỉ đọc. Lưu ý `plan_file(plan)` (`sm.py:448`) giữ khoá tệp kế hoạch chung; huỷ phải nhả khoá (đã có `with`) |
| D | **Push to AWS: ghi** N secret (`Push to AWS` sau hộp gõ env) | `:1082` | `POST /sm/day` → `sm.sm_push` `sm.py:471-506` | **một** con `upload --execute`; skill lặp từng key: đọc value hiện tại, so drift, `put_secret_value`, in `[OK]` (`aws_sm.py:725-741`) | 240, `AWS` | «Pushing N secrets to <ENV>», `lo:{one:'secret',many:'secrets',done:'pushed'}` | **Lô ở cầu**. `killpg` dừng phần chưa gửi. Key đang `put` lúc bị giết là «**ngừng chờ**» (Q-L2). Trả `{huy, khong_ro, xong:len(ok), tong:len(chon), ok, hong}` |
| E | **Fill secrets: lưu rồi push một field** (hộp sửa field) | `:931-940` | ba POST nối nhau: `/sm/luu` (tệp cục bộ, nhanh) → `/sm/day-thu` (C) → `/sm/day` (D, một key) | như C rồi D | 240, `AWS` | «Pushing <service> to <ENV>» | Huỷ ở bước `/sm/luu` hay C: **thật**, tệp đã lưu, chưa gửi AWS (câu «Saved to the file, not pushed» đã có ở `:930-936`). Huỷ ở bước D: **chỉ ngừng chờ** (ghi đơn, Q-L2) |
| F1 | **Compare with code** một env (ngăn kéo Fill › Compare with code, nút `[data-cgo]`, `[data-cnow]`) | `:961-976` | `POST /sm/doi-chieu` → `sm.start_compare` `:781-792` trả ngay, `owner.spawn(run_compare)`; trang poll `GET /sm/doi-chieu` mỗi 1,5 s | `project.scanned()` nếu còn repo chưa quét (`sm.py:732-738`, tệp của vo), rồi Popen `doi_chieu_env.py` (`sm.py:755`, watchdog 300 s `:757`); con gọi GitLab/Jenkins bằng luồng trong con | 300, `GitLab and Jenkins` | «Comparing <ENV> with code» | **Thật** khi Popen có `start_new_session=True` và `runner.watch(p)`: luồng nền mang `id` nhờ `copy_context` (loi §0.4). Lượt poll sau Cancel nhận `{huy}` từ cầu, vòng dừng. Phần `project.scanned()` đang `join` luồng quét của Find (`cau/project.py:141-144`) thì **không huỷ được** tới khi luồng đó xong (≤ `SCAN_TTL`) |
| F2 | **Compare with code** cả ma trận (tab Config matrix, `runB`) | `:559-571` | lặp env ở **trang**: mỗi env một F1 | như F1 | 300 × số env, `GitLab and Jenkins` | «Comparing code for N environments», `lo:{one:'environment',many:'environments',done:'compared'}` | **Lô ở trang**: `if (t.huy) break` trước mỗi env, `t.tien(done.length, run.length)` sau mỗi env |

**Không khai `JIG.task`** (dưới 1 s, hay nền):
- Đọc tệp cục bộ: `/sm/so-env`, `/sm/so`, `/sm/tep2`, `/sm/ma-tran`, `/sm/vi-tri`, `/sm/gia-tri`.
- Ghi tệp cục bộ: `/sm/them-thieu`, `/sm/luu` (đứng một mình), `/sm/xoa`, `/sm/bo-qua`, `/sm/dan`, `/sm/finder`.
- **Dò profile (`locate`)**: `GET /sm/profile?moi=1` (`sm.js:41`, `:55`, `:166`, `:226`) trả ngay. `locate` chạy nền mỗi env một luồng
  (`midnight.py:97-112`), trang poll mỗi 4 s (`watchDo`, `sm.js:30-37`). Đây là poll nền: D-100 nói không khai.
- **Sign in (SSO)**: đã có Cancel riêng tại chỗ (`sm.js:212-213`, `/sm/dang-nhap/huy`). Việc đang chờ là người dùng thao tác trên trình
  duyệt, không phải chờ hệ ngoài. Lõi §7 cũng đề nghị giữ. Xem Q-S5.
- Trang 1.22 (`secret.js`, `/secret?cu=1`): PR #17 (AC-392) gỡ trang này. Không khai. Route của nó (`/sm/fetch`, `/sm/day-lap`…) gọi qua
  `client.run_sm`, nên vẫn tự được `killpg` sau khi đổi sang `child_run`.
- `jig_check.py`, `jig_mr.py`: CLI, không chạy trong cầu. Ngoài phạm vi.

**Thao tác ghi «chỉ ngừng chờ» (Q-L2):** chỉ có D (key đang `put` lúc bị huỷ) và E (bước `/sm/day`). Mọi chỗ khác hoặc là đọc AWS, hoặc là ghi tệp
cục bộ xảy ra **sau** khi con đã thoát.

## 2. Đổi ở cầu (sau AC-474)

1. `nguon/aws/client.py:29`: `subprocess.run` → `runner.child_run(..., env=owner.child_env(PATH=…, PYTHONUNBUFFERED="1"))`.
   - rc `HUY_TRUOC/HUY_DO` (130/131) trả như rc khác, kèm text là phần stdout/stderr đã đọc được. **Cần Lõi xác nhận** `child_run` trả
     phần đầu ra đã có khi bị `killpg` (`communicate` sau kill), không trả chuỗi rỗng. Thiếu điều này thì D không đếm được phần đã xong.
2. `nguon/aws/sm_ds.py:26`: tương tự. `_fail` (`:33-41`) thêm nhánh rc 130/131 → `{"loi":"Cancelled.","huy":True}`. Không gắn `dang_nhap`.
3. `sm.sm_push` (`sm.py:499-506`): `rc` là 130/131 thì vẫn `note_pushed` và ghi Activity cho các key `[OK]` (đã làm sẵn theo `log`), rồi
   trả thêm `huy:True, xong:len(ok), tong:len(selected)`, và khi rc 131 thì thêm `khong_ro:True` cùng câu «Cancelled. k of n secrets were
   already pushed to <ENV>. Jig stopped while writing the next one: run Push to AWS again to see what AWS has.» Dry-run lần sau tự thấy
   key nào đã lên (so `current_sha256`), nên không cần tự đoán.
   Activity `push` thêm trạng thái `huy` (cần vo cho vào `STATUS_KIND` nếu muốn hiện; xem §4).
4. `sm._run_compare` (`sm.py:741-778`):
   - kiểm `runner.cancelled()` sau `run_compare` → `project.scanned()` và trước Popen;
   - Popen thêm `start_new_session=True` + `runner.watch(p)`; watchdog đổi `p.kill` → `runner.kill_group(p)` (cháu không mồ côi);
   - bị huỷ thì **không** ghi `found` (giữ kết quả so cũ), xoá `tmp`, ghi Activity `DOI-CHIEU … huy`.
5. `midnight.fetch` (`:282-285`): rc 130/131 → trả `{huy:True, loi:"Cancelled. The file is unchanged."}`. **Không** gọi `start_compare`.
6. `midnight._locate_one` (`:76-94`, nền): nếu `runner.cancelled()` thì không đặt `_loc_err`, để không hiện «locate failed» chỉ vì bị huỷ.
   Cần vì tác vụ C gọi `profiles()` (`midnight.py:325`) → `env_map` → `_locate` → `owner.spawn`: luồng dò mang `id` của C, nên Cancel C giết
   cả lượt dò dùng chung. Cách khác: chạy `_locate` ngoài tác vụ (như mục 8).
7. `sso.sts` (PR #17, AC-355, `subprocess.run` ở `nguon/aws/sso.py:120` của nhánh đó) → `child_run`, vì `push_plan` gọi `profiles()`, và
   `profiles()` có thể gọi `sts` (≤ `STS_LIMIT`) trong tác vụ C.
8. **Auto-compare sau Fetch** (`midnight.py:317`): `owner.spawn` mang `id` của Fetch vào luồng so. Fetch xong thì tác vụ đã gỡ khỏi trang,
   không ai bấm Cancel cho `id` đó nữa, nên vô hại. Nhưng một Cancel tới muộn (bia mộ) sẽ giết luôn lượt so. Đề xuất chạy lượt so này
   ngoài tác vụ (`with runner.task(""):` quanh `start_compare`), nếu Lõi cho phép đặt `id` rỗng.

## 3. AC-481: đúng, đủ, falsifier

**Chữ hiện tại** («thao tác dài khai `JIG.task` đúng nhãn; Cancel dừng; lô báo phần đã xong»; falsifier DOM với cầu giả trễ 5 s) **chưa đủ**
cho Secrets:
- Cầu giả ở test DOM không bắt được hai bẫy thật của màn: mất dòng `[OK]` vì stdout bị đệm, và Compare ghi đè kết quả cũ. Cả hai nằm ở cầu.
  Cần falsifier Python với **skill giả** (đã có khuôn `aws` giả ở `man/secret/tests/sm_midnight.py`, `CAU_AWS_PY`, `CAU_AWS_BOTO_PY`,
  `CAU_DOI_CHIEU_PY`).
- «Cancel dừng» phải đo bằng tiến trình chết, không chỉ bằng toast.
- Không có vế «không lẫn Cancelled với lỗi đỏ» và «huỷ không làm hỏng trạng thái» (khoá `sm_lock`, `compare_lock`, tệp secret).

**Đề xuất tách:**

**AC-481a (secret, cầu, S–M).** Lời gọi AWS và Compare with code của Secrets chạy qua `runner.child_run`/`watch`. Bị huỷ thì tiến trình
chết, trạng thái không hỏng, và Push báo đúng phần đã ghi.
Falsifier (`man/secret/tests/sm_huy.py`, thư viện chuẩn, skill giả). Mỗi dòng xảy ra thì sai:
1. Skill giả `upload --execute` in `[OK] a`, `[OK] b` rồi `sleep 60`. Huỷ ở 0,5 s. Sau 2 s `sm_push` chưa trả; hoặc trả mà `ok != [a, b]`,
   thiếu `huy:true`, `xong != 2`, `tong != 5`, thiếu `khong_ro`; hoặc `.jig/matrix` không có `a`, `b` trong `da_day`.
   (Bỏ `PYTHONUNBUFFERED` thì `ok == []`: dòng này phải đỏ.)
2. Sau dòng 1, `sm_lock` còn giữ (lần `sm_push` kế báo «already running»), hay `plans/upload_plan.json` còn bị khoá.
3. `sm_boto get` giả `sleep 60`, huỷ Fetch: `aws_secrets_sit.json` đổi một byte nào, còn tệp `.jig-lay-*`, kết quả không có `huy`, hay có `dang_nhap`,
   hay có lượt so mới được mở.
4. `doi_chieu_env.py` giả mở cháu `sleep 60`. Huỷ sau 0,3 s: 2 s sau `os.killpg(pgid, 0)` không ném `ProcessLookupError`; tệp kết quả so
   của env đó khác bản trước khi so; `compare_lock` còn giữ.
5. Huỷ trước (bia mộ) rồi `POST /sm/day`: skill giả ghi tệp đánh dấu khi chạy, và tệp đó có.

**AC-481b (secret, trang, S).** Sáu thao tác A–F2 ở §1 khai `JIG.task` với nhãn, `han`, `nguon` như bảng. Kết quả `huy` hiện «Cancelled», không
phải callout hay toast đỏ.
Falsifier (`man/secret/tests/sm_do.test.cjs`, `dom_gia` + cầu giả trễ 5 s). Mỗi dòng xảy ra thì sai:
1. Bấm Push 5 secret: `jigTasks()` không có phần tử `nhan === 'Pushing 5 secrets to SIT'`, hay POST `/sm/day` không mang `X-Jig-Task`.
2. Cầu giả trả `{huy, khong_ro, xong:2, tong:5}`: toast không chứa «2 of 5», hay có toast `err`, hay hàng secret còn `.spin`.
3. F2 với 3 env, huỷ khi env 2 đang poll: có POST `/sm/doi-chieu` cho env 3, hay câu không nói «1 of 3 environments».
4. Fetch bị huỷ (`{huy, loi}`): hàng còn `.sm-busy`, hay toast `err` (trang hiện xét `r.loi` trước, `sm.js:334`: đúng chỗ phải đổi thứ tự).
5. E bị huỷ ở bước `/sm/day`: câu không nói rõ «Saved to the file», và «may already be on AWS».
6. Mở màn, đọc danh sách lần đầu, poll locate (`watchDo`), poll Compare: `jigTasks()` có phần tử (D-100: không khai nền).

Mọi chỗ trang đang xét `r.loi` phải xét `r.huy` trước: `sm.js:259`, `:334`, `:965`, `:972`, `:1067`, `:1083`, `:932-940`.

## 4. Cỡ, chạm lõi, chủ khác, stack, nhánh khác
- **Cỡ:** AC-481a S–M (cầu 5 tệp của mình, khoảng 40 dòng; test khoảng 150 dòng). AC-481b S (7 chỗ trong `sm.js`, test DOM). Gộp lại là M.
  PRD §6 ghi «mỗi màn cỡ S»: với Secrets, ghi sai.
- **Lõi (trước):** AC-474 phải xong trước. Cần Lõi xác nhận ba điều trong hợp đồng §5.1:
  1. `child_run` nhận `env=` và trả **phần đầu ra đã đọc** khi bị huỷ;
  2. `runner.kill_group` (hay tên khác) công khai cho watchdog;
  3. cách chạy một đoạn **ngoài** tác vụ (§2 mục 8).
- **vo:** `JIG.task` (AC-470, AC-476) phải xong trước AC-481b. Hai điều nhờ vo:
  - **Cancel tới muộn:** cầu đã chạy xong, trả kết quả thật (không `huy`), mà `t.huy` là true. Hiện hợp đồng (`xet/jig-svc-vo.md` §2) vẫn toast
    «Cancelled.». Với Fetch hay Push, như vậy là nói sai sự thật: tệp đã đổi, hay AWS đã nhận. Đề nghị: chỉ toast «Cancelled» khi kết quả
    cuối có `huy:true`.
  - `cau/activity.py` `STATUS_KIND`: thêm trạng thái `huy`, nếu muốn Activity hiện việc Push hay Fetch bị huỷ.
  - `cau/project.py:141-144` (`scanned` chờ luồng Find): không huỷ được. Chấp nhận, ghi vào giới hạn.
- **Mồ côi (lead):** `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` có dòng cho `aws.run_sm`, `sm_ds._run`, `sm._run_compare`: phải sửa
  chữ khi đổi sang `child_run`/`watch`. `tests/pham_vi.py:202-203` (loi §4: mở rộng phép quét cho `child_run`). Test mới
  `man/secret/tests/sm_huy.py` khai ở `man/secret/tests/TESTS` (của mình).
- **Stack:** không đổi. `PYTHONUNBUFFERED` là biến môi trường của Python.
- **Skill:** không sửa `bo-skill/aws-sm` (ghim sha). Nếu Authority muốn skill tự `flush=True`, đó là việc riêng.
- **Chồng nhánh:**
  - PR #17 (bỏ phiên PROD): sửa `midnight.py` (`fetch`, `push_plan`: bỏ `prod_session.gate`), `sso.py` (thêm `sts` bằng `subprocess.run`, `:120`),
    `sm.js` (11 dòng), `sm_do.test.cjs`, `sm_midnight.py`. AC-481 phải rebase sau PR #17 và đổi luôn `sso.sts` sang `child_run`.
  - PR #16 (tăng tốc): `nguon/aws/sm_boto.py` (pool luồng trong con: `killpg` vẫn giết hết), `midnight.py` 3 dòng. Không xung đột khối.
  - Plan AC-516 (tăng tốc 2, chưa có nhánh): thêm `probe` vào `sm_boto` và gọi qua `sm_ds._run`. Sau AC-481a thì tự đi qua `child_run`.
  - Trên main vẫn còn `secret.js` (1.22). Không khai gì ở đó.

## 5. Câu hỏi mới
- **Q-S5 (Authority):** Sign in AWS (chờ người dùng ở trình duyệt, đã có Cancel tại chỗ) có hiện ở rail không? Đề xuất: **không** khai
  `JIG.task`, giữ Cancel tại chỗ như Lõi §7. Nếu muốn rail báo thì khai với `huyDuoc:false`, và Cancel vẫn ở thẻ phiên.
- **Q-S6 (Authority):** dò profile (`locate`, khoảng 12 s, chạy nền mỗi env một luồng, trang poll) có hiện ở rail không? Đề xuất: **không**
  (D-100 không khai poll nền). Trang đã có chữ «Finding…» theo từng env (`DANG_DO`).
- **Q-S7 (lead, gửi vo):** Cancel tới muộn (xem §4, vo): toast «Cancelled» chỉ khi kết quả có `huy`.
