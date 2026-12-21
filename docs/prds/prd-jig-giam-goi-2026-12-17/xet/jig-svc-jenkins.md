# XÉT chậm — màn Jenkins (jig-svc-jenkins), 2026-12-17

Nhánh `release/2.4.4` (02c6c6e). Không sửa mã.
Script đo (chỉ trong scratchpad, không commit): `/tmp/claude-1005/s/117961302090/scratchpad/do/do_hang.py`, `do_hang20.py`, `do_plan.py`. Các script này chạy cầu thật, `jenkins_cfm.py`/`wf_cfm.py` thật và skill thật, nói với Jenkins giả trên loopback (`man/jenkins/tests/gia_jenkins.py`), mỗi GET trễ thêm TRE giây. Đo trên .203, không có TLS, Keychain giả.
- Một tiến trình con `jenkins_cfm` trên .203 tốn 0,06–0,08 s lúc chưa có Keychain. Với `fake_security` (4 lần đọc token) thì 0,12 s.
- Trên Mac, mỗi tiến trình con gọi thêm 4 lần `/usr/bin/security` (`jenkins_cfm.py:20` → `keychain.export_env` `keychain.py:163`). Chi phí đó SUY, chưa đo.

## Đã làm, không đề xuất lại
- POLL đổi 10 → 45 s (AC-684, `jenkins.js:13`). SM-JA2 nới tới ≤ 60 s (cùng AC-684).
- argoTick không đọc khi màn ẩn (D-F5, `jenkins.js:219` đã kiểm `getClientRects`). ARGO_MS đổi 15 → 30 s (`jenkins.js:18`). Trí nhớ cũ của tôi về hai điểm này đã lỗi thời.
- Bảng đọc song song các thư mục env, TABLE_PAR 6 (AC-453, `jenkins_cfm.py:301-341`).
- Chỉ tải consoleText khi hỏng ở stage quét (AC-452).
- `/tags` đệm 60 s ở cầu (AC-508, `man/git/cau/mr.py:148`).
- C-PROD-1 và quyền job đọc từ đệm, kiểm ở nền (AC-373, AC-605).

## 1. Từng tính năng: request, thứ tự, đệm, số lời gọi

### 1.1 Mở màn, tab Status (`load`, `jenkins.js:291`)
- Song song nhau:
  - `/cai-dat/trang-thai`;
  - `/toi` (`client.me`: memo 1 giờ, 1 GET `/me` mỗi cụm);
  - chuỗi `load`.
- `load` chạy nối tiếp ba bước:
  1. `readCo` gọi `/jenkins/quyen` không env (chỉ đọc tệp, không mạng) (`:254`).
  2. `readEnv` gọi `/jenkins/hang?env=` (`:264`), mỗi Project một lời, các Project song song.
  3. `readPa` (`:346`) chỉ gọi khi env thuộc cụm prod. Nó đọc đệm, không chờ Jenkins.
- Ở cầu, `bang.rows` (`bang.py:124`) chạy **hai tiến trình con nối tiếp**:
  1. `status_table` (`client.py:64`, memo 8 s theo env) chạy `jenkins_cfm bang ENV`: 1 GET tree mỗi thư mục env.
  2. `wf.details` (`wf.py:88`) chạy `wf_cfm buoc`, pool 6 (`wf_cfm.py:91`).
- Trong `buoc`, mỗi build làm **2 GET nối tiếp**: `wfapi/describe` (`wf_cfm.py:54`) rồi `api/json` (`:59`). Build hỏng ở stage quét làm thêm consoleText.
- Job chưa biết danh sách stage thì đọc thêm `lastSuccessfulBuild` (2 GET nữa).
- Build đã xong được đệm theo URL trong bộ nhớ cầu (`wf._done`). Đệm mất khi tắt app.
- Trang chỉ hiện skeleton cho tới khi **cả hai** tiến trình con xong.

Số đo, 20 repo (14 success, 2 failed, 4 đang chạy):

| Trường hợp | Số lời gọi | TRE 0,15 s | TRE 0,4 s |
|---|---|---|---|
| Lạnh (mở lần đầu sau khi bật app, hay env chưa đọc) | 53 (26 wfapi, 27 api/json) | 1,95 s | 4,71 s |
| Lượt poll (đệm build xong đã ấm) | 9 | 0,72 s | 1,46 s |

- Bộ 4 repo của test: SIT lạnh 18 lời gọi, 1,04 s; UAT lạnh 15 lời gọi, 1,02 s (TRE 0,15).
- Trên Mac/VPN, mỗi GET phải bắt tay TLS lại từ đầu (xem 2.5), cộng Keychain. Thời gian SUY cao hơn bảng trên.

### 1.2 Lượt poll 45 s, nút Refresh (`softRefresh`, `jenkins.js:740`)
- Mỗi lượt gọi `readPa` (chỉ ở cụm prod), rồi `/jenkins/hang`. Ở cầu vẫn là 2 tiến trình con nối tiếp.
- `buoc` chỉ đọc build đang chạy (2 GET mỗi build) cộng 1 GET bảng.
- Lượt poll chạy ngầm, không che màn. Poller dừng khi màn ẩn hay đang mở hộp thoại.
- Nút Refresh (`:183`) chỉ đặt `paNew` rồi gọi `poll.now()`. `readEnv(…, false)` không gửi `moi=1`, nên bấm trong vòng 8 s sau lượt trước sẽ nhận lại bản đệm cũ. Nó cũng không bỏ qua trạng thái tạm ngừng 15 phút (`client.recheck`). Đây là lỗi đúng/sai nhẹ hơn là lỗi tốc độ, nhưng người dùng sẽ thấy «bấm Refresh mà không đổi».

### 1.3 Đổi env
- Đổi env chạy lại `load(true)`: luôn vẽ skeleton rồi đọc `/jenkins/hang`.
- Env chưa đọc lần nào: chi phí như mở lạnh (1.1).
- Env đã đọc cách đây hơn 8 s: đệm hết hạn, lại 2 tiến trình con nối tiếp. Skeleton hiện 0,7–1,5 s (đo theo lượt poll) dù trang đã có sẵn dữ liệu cũ của env đó.

### 1.4 Tab Compare (`refreshAll`, `jenkins.js:280`)
- Gọi `/jenkins/so-sanh` → `bang.compare` (`bang.py:182`).
- Đọc `status_table("")`, khoá memo `bang`. Khoá này khác `bang:ENV` của Status, nên không dùng lại được bảng vừa đọc ở Status.
- Cộng `buoc` cho build BUILDING hay ABORTED.
- Đo (4 repo, 2 env, TRE 0,15): 7 lời gọi, 0,73 s.

### 1.5 Trigger: «Check gate and build plan» (`step2`, `jenkins.js:939` → `POST /ke-hoach` → `jenkins.build_plan`, `man/jenkins/cau/jenkins.py:145`)
Đây là **N+1 nặng nhất**:
- Bước gate: 1 tiến trình con `gate` (`:166`). Trong đó skill chạy `cmd_gate` (`bo-skill/jenkins/scripts/jenkins.py:549`) **tuần tự** cho từng repo: 1 GET GitLab (commit/tag) + 1 GET builds Jenkins. Tổng 2n GET nối tiếp.
- Sau đó, **với mỗi repo, nối tiếp nhau**, 3 tiến trình con:
  1. `tham-so` (`job_takes`, `:136`; bỏ qua khi có param_swap);
  2. `trigger` chạy thử (`:178`);
  3. `state` (`:183`).
- Ba lệnh này đều GET **cùng một** `job/api/json`.
- Tổng cộng: 1 + 3n tiến trình con và 5n lời gọi mạng, tất cả nối tiếp.
- Đo đơn vị (`do_plan.py`, TRE 0,15): mỗi tiến trình con 0,27–0,28 s (0,12 s khởi động + 1 GET).
- Ước, chưa đo trọn: n = 10 thì gate ≈ 3 s + 30 × 0,27 ≈ **11 s**; n = 20 thì ≈ 22 s.
- Trên Mac (Keychain 4 lần mỗi tiến trình con, TLS qua VPN): SUY 15–40 s.
- Trong lúc đó ngăn kéo chỉ hiện «Checking gate…».

### 1.6 Chạy lô (`POST /chay` → `run_batch`, `jenkins.py:214`)
- Kiểm lại gate: 2n GET nối tiếp (`:227`).
- `trigger --yes` từng repo nối tiếp (`:240`), mỗi lần chờ hàng đợi Jenkins cấp số build (`waitq`).
- Phần ghi **giữ tuần tự** là có chủ ý: dừng ở repo hỏng, báo «Batch stopped at X». Không đề xuất đổi.
- Trang hỏi `/viec/<id>` mỗi 3 s (`jenkins.js:854`). Đường này chỉ đọc bộ nhớ, rẻ.

### 1.7 Replay, Retrigger Helm, Rebuild
- Replay plan (`_replay_items`, `jenkins.py:321`):
  - 1 `buoc` có log cho mọi build;
  - **mỗi build** thêm 1 tiến trình con `replay-xem`, chạy nối tiếp (`:340`, `:373`). Mỗi tiến trình làm 3 GET nối tiếp: trang replay, job api/json, build api/json (`wf_cfm.py:105-117`).
  - Tối đa 20 build. Ít khi dùng.
- Helm: 1 build, gồm `buoc` + `restart-xem`.
- Rebuild: `tham-so` của build gốc, rồi `build_plan` cho 1 repo (gate + 3 tiến trình con).
- Phần gửi (POST, `tim-replay` mỗi giây) tuần tự là có chủ ý.

### 1.8 Ngăn kéo log, Why failed?, cột Argo
- Ngăn kéo log: `log-tu` mỗi 2 s khi build đang chạy (`jenkins.js:582,593`). Mỗi lần là 1 tiến trình con: trên Mac có 4 lần `security` mỗi 2 s (SUY).
- Why failed?: `bang.why` dùng log đã đệm, đọc log khi chưa có (`whyCache` ở trang).
- Cột Argo:
  - đọc `/jenkins/argo` mỗi 30 s;
  - chỉ khi có build vừa success và đang ở màn Jenkins;
  - mỗi Project 1 lời gọi (`jenkins.js:230`);
  - mã đọc là `nguon/argo/anh.py` của jig-svc-argo.

### 1.9 History
`/lich-su`, `/nhat-ky` chỉ đọc tệp cục bộ, không gọi Jenkins. Không đo.

## 2. Điểm nghẽn, xếp theo mức ảnh hưởng tới cảm giác chậm

### 2.1 [Cao] Check gate / build plan nối tiếp 1 + 3n tiến trình con — AC-J1 (M)
- Lời người dùng hay nói «bấm Trigger chờ lâu» khớp với điểm này.
- **Nguyên nhân:**
  - `jenkins.py:171-188` chạy 3 tiến trình con nối tiếp cho mỗi repo, cùng đọc `job/api/json`;
  - `cmd_gate` lặp tuần tự (`bo-skill/jenkins/scripts/jenkins.py:549-583`).
- **AC-J1:**
  - `build_plan` đọc phần cho từng repo (tham số job, chạy thử trigger, state) trong **một** tiến trình con, lệnh mới `jenkins_cfm ke-hoach-doc`;
  - mỗi repo 1 GET `job/api/json`, tree gộp `property[parameterDefinitions[name]]` và builds;
  - pool ≤ 6;
  - gate đọc song song từng repo, pool ≤ 6, giữ thứ tự dòng in ra như bản tuần tự;
  - `run_batch` dùng cùng gate song song ở bước kiểm lại. POST vẫn tuần tự.
  - Khuôn JSON trả về (`ma, env, muc[{ten, params, dich, gate, trung}], log, duyet_tu_dong, co_ma`) và các câu chặn giữ nguyên.
- **Falsifier** (script mới `man/jenkins/tests/ke_hoach_song_song.py`; Jenkins giả + GitLab giả trễ 0,15 s; 10 repo, env UAT):
  - `build_plan` chạy > 2,0 s, hoặc > 2 tiến trình con, hoặc > 1 GET `job/api/json` mỗi repo;
  - `muc`/`log`/`chan`/`ly_do` khác bản cũ (so với đầu ra của bản cũ trên cùng dữ liệu);
  - một repo gate FAIL ở giữa mà dòng ❌ không đứng đúng vị trí cũ;
  - repo thiếu param mà câu «the job rejected these params» khác câu cũ;
  - `khong_tu_duyet.py`, `jenkins_hang.py` (Rebuild) đỏ.
- **Phạm vi:** `man/jenkins/cau/jenkins.py`, `jenkins_cfm.py`, `bo-skill/jenkins/scripts/jenkins.py` (gate). Tất cả là phần của tôi. Không chạm lõi, không cần stack mới (`concurrent.futures` đã có).
- Lưu ý: `trigger` chạy thử của skill tự kiểm param. Cần chép đúng luật đó (`cmd_trigger` `:586-604`) vào lệnh mới, hoặc gọi hàm skill trong pool.

### 2.2 [Cao] Mở màn hay đổi env lạnh: mỗi build 2 GET nối tiếp, trang chờ cả hai tiến trình con — AC-J2 (M)
- **Nguyên nhân:**
  - `wf_cfm.read_one` (`:54`, `:59`) GET `api/json` cho từng build. Dữ liệu này phần lớn đã có ở tree của bảng (`jenkins_cfm.py:310`): number, result, building, timestamp, duration, causes. Chỉ thiếu `shortDescription` của causes và action Interrupted.
  - wfapi và api/json chạy nối tiếp nhau.
- **AC-J2:**
  - tree bảng thêm `actions[_class,causes[_class,shortDescription,userId,userName]]`;
  - `bang.rows` chuyển `nguyen_nhan`/`ngat` từ bảng vào `wf.details`, để `buoc` không GET `api/json` cho build đã có trong bảng (chỉ còn wfapi);
  - `lastSuccessfulBuild` vẫn đọc như cũ.
- **Falsifier** (`do_hang20.py` đưa vào `man/jenkins/tests/`; 20 repo, TRE 0,15):
  - lạnh > 30 lời gọi hoặc > 1,3 s (nay 53 lời gọi, 1,95 s);
  - poll với 4 build chạy > 5 lời gọi (nay 9);
  - JSON `hang` khác bản cũ từng trường (tt, buoc, dau, tu_choi, hong);
  - build Replayed mất dấu `dau`;
  - build bị Reject mất `tu_choi`;
  - `jenkins_hang.py`, `jenkins_midnight.test.cjs` đỏ.
- **Phạm vi:** `jenkins_cfm.py`, `nguon/jenkins/wf.py`, `wf_cfm.py`, `man/jenkins/cau/bang.py`. Tất cả là của tôi.
  - Secrets (`man/secret/cau/sm.py:662,675`) đọc cùng `status_table`: chỉ thêm khoá, không đổi khoá cũ, nên không ảnh hưởng.
  - Không chạm lõi.

### 2.3 [Trung bình] Đổi env hay mở lại màn vẫn skeleton dù đã có dữ liệu — AC-J3 (S–M)
- **Nguyên nhân:**
  - `load(true)` (`jenkins.js:291-297`) luôn vẽ skeleton và chờ `/jenkins/hang`;
  - đệm cầu chỉ giữ 8 s (`client.py:24`).
- **AC-J3:**
  - `/jenkins/hang?env=&cu=1` chỉ dùng trong `load()`: trả ngay bản cuối của env đó, nếu chưa quá 10 phút, kèm `cu` và `doc_luc`. Dùng `runner.memo(..., cu_toi_da=600)` đã có sẵn (AC-349), không sửa lõi;
  - trang vẽ ngay không qua skeleton, ghi «as of hh:mm:ss», rồi đọc mới ngay một lượt;
  - lượt poll và Refresh không nhận bản cũ.
- **Falsifier** (jsdom `jenkins_midnight.test.cjs` + cầu giả):
  - đổi SIT → UAT → SIT trong 10 phút mà lần về SIT có skeleton hoặc chờ quá 1 lượt trả của cầu;
  - lượt poll nhận bản `cu`;
  - bản cũ đã quá 10 phút mà vẫn vẽ;
  - đổi Project mà vẽ bảng của Project trước.
- **Phạm vi:** `man/jenkins/trang/jenkins.js`, `man/jenkins/cau/bang.py` hoặc `__init__.py`.
  - Đo 1:1 (`so_dom.cjs`, `trang_thai.cjs`) có thể phải thêm đáp giả (bẫy cũ).
  - Không chạm lõi.
- Mở lần đầu sau khi bật app vẫn lạnh: đệm nằm trong bộ nhớ. Muốn giữ qua lần tắt app phải ghi đệm ra tệp, tức là thêm trạng thái mới (khai pham-vi). Không đề xuất ở đây.

### 2.4 [Trung bình, chủ khác] Keychain: 4 lần `security` mỗi tiến trình con — jig-svc-setup
- **Nguyên nhân:** `jenkins_cfm.py:20` gọi `to_chuc.export_env()`, dẫn tới `keychain.export_env` (`keychain.py:163-178`) đọc 4 tên token, mỗi tên một tiến trình `security`. `wf_cfm` nạp `jenkins_cfm` nên chịu cùng chi phí.
- **Mức ảnh hưởng:**
  - lượt poll chạy 2 tiến trình con, tức 8 lần `security`;
  - build plan 10 repo (nay) chạy 31 tiến trình con, tức 124 lần;
  - ngăn kéo log chạy 4 lần mỗi 2 s.
- AC-502/AC-503 (đệm Keychain, `keychain._con`) có trong PRD tăng tốc 12-10 nhưng **chưa có trong mã**: `rg _con keychain.py` rỗng, không có `man/setup/tests/keychain_*.py`.
- Đề nghị lead giao jig-svc-setup làm AC-502/503. AC-J1 giảm số tiến trình con nên một phần nhẹ đi, nhưng không thay được.

### 2.5 [Trung bình, SUY] Mỗi GET Jenkins là một lần bắt tay TLS mới — AC-J4 (S)
- **Nguyên nhân:** skill mở kết nối mới cho mỗi lời gọi (`bo-skill/jenkins/scripts/jenkins.py:62-68`, `Connection: close`).
- Phía GitLab đã giải bằng `nguon/gitlab/phien.giu(J)` (AC-346). Phía Jenkins (`jenkins_cfm`, `wf_cfm`) **chưa dùng**.
- **AC-J4:**
  - các lệnh đọc `bang`, `buoc`, `toi`, `tham-so`, `ke-hoach-doc` (và gate, nếu AC-J1) gọi `phien.giu(K.J)` lúc khởi động;
  - lệnh ghi vẫn đi `J.http` gốc;
  - mỗi luồng trong pool giữ một kết nối.
- **Falsifier** (Jenkins giả đếm số kết nối TCP, không đếm request):
  - `buoc` 20 build với pool 6 mà > 6 kết nối;
  - lệnh ghi (`trigger --yes`, `replay-chay`) dùng lại kết nối;
  - kết quả JSON khác bản cũ.
  - Phần lợi tốc độ chỉ đo được trên Mac qua VPN. Cần đo trước rồi mới chốt ngưỡng thời gian.
- **Chủ khác:** chỉ **import** `nguon/gitlab/phien.py` của jig-svc-git, không sửa. Cần lead xác nhận đây là hợp đồng dùng chung, hoặc chuyển `phien.py` thành mã dùng chung. Không chạm lõi.

### 2.6 [Thấp] Lượt poll 45 s: 2 tiến trình con nối tiếp
- Chạy ngầm, không chặn giao diện. Đo 0,72 s / 1,46 s (TRE 0,15 / 0,4).
- AC-J2 đưa về 5 lời gọi. Không cần AC riêng.

### 2.7 [Thấp] Refresh không bỏ qua đệm 8 s — AC-J5 (S)
- **Nguyên nhân:** `jenkins.js:183` không đặt `wantNew`/`moi`, nên `readEnv` (`:263-264`) không gửi `moi=1`.
- **AC-J5:** Refresh gửi `/jenkins/hang?moi=1` (bỏ đệm 8 s, kèm `JIG_KIEM_LAI` như `client.recheck`). Lượt poll tự động không gửi.
- **Falsifier:** bấm Refresh 2 s sau một lượt đọc mà cầu không chạy `bang` mới; hoặc lượt poll tự động gửi `moi=1`.
- Chỉ `jenkins.js`. Không chạm lõi.

### 2.8 [Thấp] Replay plan: mỗi build 1 tiến trình con `replay-xem`, nối tiếp — AC-J6 (S–M)
- **Nguyên nhân:** `jenkins.py:340-373`; trong mỗi tiến trình, 3 GET nối tiếp (`wf_cfm.py:105-117`).
- **AC-J6:** một lệnh `replay-xem` nhận nhiều URL, đọc song song pool ≤ 6; job api/json ∥ build api/json.
- **Falsifier:** 6 build, TRE 0,15: `replay_plan` > 1,2 s hoặc > 2 tiến trình con; `diff`/`bam`/câu chặn khác bản cũ.
- Phần của tôi. Ít người dùng nên xếp cuối.

### 2.9 [Ngoài màn, mã của tôi] Waiting: `waiting_read` vẫn đọc tuần tự — AC-506 đã duyệt 12-10, chưa làm
- `nguon/jenkins/waiting_read.py:68-110` vẫn lặp tuần tự cụm × build. Plan còn hiệu lực: `docs/prds/prd-jig-tang-toc-2026-12-10/plan/jig-svc-jenkins.md`. Đo 12-10: 5,26 s → 0,76 s.
- Màn Waiting nạp ngay lúc mở app (AC-509), nên đây cũng là một phần của cảm giác «app chậm».
- Không cần AC mới. Đề nghị lead xếp AC-506 cùng đợt này.

## 3. Tóm tắt AC đề xuất

| AC | Việc | Cỡ | Lõi | Chủ khác | Stack |
|---|---|---|---|---|---|
| AC-J1 | build plan và gate song song, 1 tiến trình con | M | không | không | không |
| AC-J2 | bỏ GET api/json từng build, gộp vào tree bảng | M | không | không (Secrets chỉ đọc thêm khoá) | không |
| AC-J3 | mở hay đổi env vẽ ngay từ bản cũ ≤ 10 phút | S–M | không (dùng `cu_toi_da` có sẵn) | không | không |
| AC-J4 | giữ kết nối TLS trong lệnh đọc | S | không | import `nguon/gitlab/phien.py` (jig-svc-git) | không |
| AC-J5 | Refresh gửi `moi=1` | S | không | không | không |
| AC-J6 | Replay plan song song | S–M | không | không | không |
| (AC-502/503) | đệm Keychain | — | không | **jig-svc-setup** | không |
| (AC-506) | Waiting đọc song song (đã có plan) | M | không | jig-svc-cho là bên dùng | không |

Thứ tự đề nghị: AC-J1 → AC-J2 → AC-J3 → AC-J5. AC-J4 làm sau khi đo trên Mac. AC-J6 tuỳ.
Tổng cỡ lớn hơn S và có điểm chạm chủ khác (2.4, 2.5), nên đề nghị đi đường đầy đủ PRD → Plan qua `jig-lead`.

## Câu hỏi
- Q-J-C1 (lead): AC-J4 import `nguon/gitlab/phien.py` của jig-svc-git. Ghi vào hợp đồng hay chuyển thành mã dùng chung?
- Q-J-C2 (Authority): AC-J3 cho hiện bảng cũ tới 10 phút, có nhãn «as of», trong lúc đọc mới. Có chấp nhận không, hay chỉ muốn giữ skeleton?
