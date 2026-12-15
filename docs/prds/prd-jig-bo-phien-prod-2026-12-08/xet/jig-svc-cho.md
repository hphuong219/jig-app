# XÉT PRD bỏ phiên PROD — phía Waiting on me (jig-svc-cho), 2026-12-08

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08`. Chỉ đọc mã. Chốt của Authority («b, kiểm quyền theo từng build») là đầu vào, không bàn lại.

## 0. Màn Waiting hôm nay (để đối chiếu)
- Đọc: `man/cho/cau/board.py:72` gọi `nguon/jenkins/waiting_src.read` → tiến trình con `nguon/jenkins/waiting_read.py` (chủ **jig-svc-jenkins**). Mỗi cụm: `/me/api/json` (`waiting_read.py:73`), `J.running`, rồi **mỗi build** 3 lời gọi: `wfapi/pendingInputActions` (`J.inputs`, `bo-skill/jenkins/scripts/jenkins.py:399-403`), `api/json` (`:83`), `wfapi/describe` (`:84`, `stages`).
- `duoc` của build chỉ là «một input, không ô tham số» (`waiting_read.py:91`); **không có gì về quyền**.
- Thiếu `JENKINS_PROD_TOKEN`: `K.jenkins_of("prod")` (`:72`) làm skill `sys.exit`, `:92` không bắt SystemExit → cả màn chết (việc của AC-359/360, chủ jenkins).
- Ghi: `approve.py:137-143` gõ env rồi `prod_session.gate(env)`; `:144` đọc lại mới tại lúc POST; `:150-160` kiểm từng mục (còn chờ, cùng env `:155`, `duoc` `:157`); `send_answer` `:166-177` gửi `answer … --yes`, ghi Activity **không kèm danh tính**.
- Đường 1.22 `answer_build` (`approve.py:41-62`, gate ở `:48`) vẫn còn cho trang Jenkins cũ (`/duyet`, `/duyet/tu-choi`, `/duyet/nhieu` không `hanh_dong`).
- Trang: Waiting **không có nút Approve theo dòng**. Mỗi dòng có checkbox (`cho.js:354`, chỉ khi `j.duoc`); một nút Approve/Reject trên thanh lô (`cho.js:341-348`), lô 1 env, 1 Project, ≤20. Dòng lỗi nguồn `cho.js:157-162` (Open Setup → `#setup/connections`, Not set → `#setup/general`, `:209`).

## 1. Đọc quyền input submit theo build (câu 1)
Cách Jenkins quyết ai được trả lời một `input` (plugin pipeline-input-step, `InputStepExecution.canSettle`):
- `input` **không** có `submitter` → cần quyền **Job/Build (Item.BUILD) trên job** của build. Tức là trùng đúng quyền Build mà AC-371 đọc cho Trigger.
- `input` **có** `submitter: 'a,b,grp'` → được khi tên user hoặc một authority (nhóm) của token nằm trong danh sách, hoặc token là admin (Overall/Administer). Quyền Build trên job **không đủ, cũng không cần**.
- Abort (Reject) đi qua cùng phép kiểm. Hệ quả: Reject cũng phải tắt khi thiếu quyền (xem §6 F-2).

Đọc ra sao (đều chỉ GET):
| Cần | API | Ghi chú |
|---|---|---|
| Có `submitter` không, là ai | `wfapi/pendingInputActions` **không** trả `submitter` (chỉ id, message, inputs, proceedUrl, abortUrl). Ứng viên: Blue Ocean `…/blue/rest/organizations/jenkins/pipelines/<job>/runs/<n>/nodes/<node>/steps/` (trường `input.submitter`), hoặc `<build>/input/api/json` nếu bản Jenkins export InputAction | **Chưa chắc có trên Jenkins CFM.** Cần jig-svc-jenkins thử GET thật trên Jenkins nonprod (một build đang chờ) trước Plan. Không đọc được thì `quyen.submit = null` |
| Danh tính và nhóm của token | `/whoAmI/api/json` (name, authorities); hoặc giữ `/me/api/json` đã gọi ở `waiting_read.py:73` cộng `whoAmI` một lần mỗi cụm | So với `submitter` |
| Admin | không có API quyền thẳng; xấp xỉ bằng GET `/manage/` 200/403 | Tuỳ jig-svc-jenkins, dùng chung với AC-371 |
| Job/Build khi không có `submitter` | **Cùng hàm của AC-371**, theo URL job (bỏ số build) | Waiting không viết riêng |

Khác quyền Build của Jenkins: chỉ trùng khi input không có `submitter`. Có `submitter` thì là quyền theo tên hoặc nhóm, cho từng input.

Cần từ jig-svc-jenkins (chủ `waiting_read.py`, `jenkins_cfm.py`, bộ skill giả):
- J-1: AC-359/360 trước. Thiếu token hay lỗi cụm PROD không giết nonprod và GitLab; JSON có khoá riêng cho cụm PROD.
- J-2: phép kiểm C-PROD-1 của AC-370 gọi được **trong** `waiting_read.py`, dựng từ lời gọi `/me` sẵn có (`:73`), không thêm request. Trả `prod: {C-PROD-1}` ở mức Project trong JSON.
- J-3: mỗi build ở cụm prod có `quyen: {submit: true|false|null}` và `ly_do` (C-PROD-2), đặt cạnh `duoc` ở `waiting_read.py:87-91`. Có thể kèm `submitter` thô để trang nêu tên người được duyệt.
- J-4: danh tính token theo cụm (`toi: {prod: "<id Jenkins>"}`) để Activity ghi (AC-368).
- J-5: skill giả trong test (`tests/e2e_cho_midnight_gia.py`, `tests/e2e_ws_skill_gia.py`, `man/cho/tests/cho_duyet.py`) trả `submitter` hoặc `whoAmI` để có build X có quyền, build Y không.
- Câu hỏi cho jenkins: có áp `quyen.submit` cho build nonprod không? Đề xuất **chỉ cụm prod**, theo PRD; nonprod giữ như cũ để không tốn request.

## 2. Chi phí (câu 2)
- Hôm nay: 1 (`/me`) + 1 (`running`) mỗi cụm, cộng 3 mỗi build chờ.
- Thêm cho mỗi build PROD: 1 lời gọi đọc `submitter`. Thêm 1 lời gọi Job/Build cho mỗi job khác nhau (chỉ khi không có `submitter`, đệm chung với AC-371). Thêm 1 `whoAmI` mỗi cụm.
- Điển hình: dòng PROD chờ 1–5, trần lô 20. Mỗi GET qua VPN khoảng 150–300 ms, chạy tuần tự trong `read_jenkins`. Với 5 dòng: thêm khoảng 1–3 s mỗi lượt đọc; với 20 dòng: thêm khoảng 6 s (nay đã khoảng 3×20 lời gọi).
- Đề nghị jenkins đọc song song theo build (pool 4) nếu đo thấy chậm. `waiting_read` là tiến trình con, không giữ được đệm giữa hai lượt đọc. Bản đầu nên chấp nhận đọc lại mỗi lượt; tối ưu sau.

## 3. Đệm và làm mới (câu 3)
- `quyen` đi kèm lượt đọc Jenkins nên dùng chung đệm của board: `JENKINS_TTL = 25` s (`board.py:22`); nguồn lỗi giữ `ERROR_HOLD = 20` s (`:24`). Không cần đệm riêng.
- `submitter` của một input cố định suốt đời build (khai trong Jenkinsfile). Nếu sau này cần bớt request, đệm theo `(url build, id input)` ở `board.py`, rồi truyền danh sách đã biết vào tiến trình con (hợp đồng mới với jenkins). Không làm ở bản đầu.
- Làm mới:
  - Refresh (`?moi=1`, `JIG_KIEM_LAI`, `NEW_MIN = 5` s) đọc lại cả quyền.
  - Sau Approve/Reject: đã có `board.forget(code, "jenkins")` (`approve.py:162`).
  - Sau 403 lúc POST: đánh `quyen.submit = false` ngay cho đúng mục đó trong đệm của board (tới lượt đọc sau) và `forget`, để dòng tắt ngay mà không chờ 25 s.
  - Đổi Project hay đổi token: `board.drop` (`:32-35`) đã xoá đệm theo Project. Đổi token ở Setup cũng phải xoá đệm; cần hỏi vo/setup có phát `owner.on_change` khi lưu token PROD không.

## 4. Ca thất bại → C-PROD-1/C-PROD-2 và dòng lỗi (câu 4)
| Ca | Mức | C-PROD-1 / C-PROD-2 | Waiting hiện |
|---|---|---|---|
| Thiếu `JENKINS_PROD_TOKEN` | cụm | `trang_thai: thieu`, `sua: setup:prod:jenkins` | Một dòng «Jenkins PROD: no token. Add it in Setup › PROD access.» + Open Setup. Checkbox mọi dòng PROD tắt, Approve/Reject ở env PROD tắt kèm lý do. Nonprod và GitLab bình thường, số đếm không «?» vì PROD |
| Địa chỉ PROD chưa đặt | cụm | Giữ `chua_dat` (AC-268, `cho.js:161`), không phải `khong_dung` (Project có dùng PROD). Q-W3 | Dòng «Jenkins PROD: Not set» như cũ |
| `/me` trả 401 | cụm | `tu_choi` (token sai hay hết hạn); để jenkins chốt có dùng `het_phien` không | Một dòng + Open Setup; dòng PROD tắt |
| `/me` trả 403 | cụm | `tu_choi`, lý do «no Overall/Read» | như trên |
| Quá giờ, không tới | cụm | `loi`, lý do «Cannot reach Jenkins PROD…» | Một dòng, không có Open Setup (sửa VPN); dòng PROD tắt; giữ build đọc được gần nhất như `cho.js:94` nhưng chỉ cho cụm PROD |
| Đang kiểm (lần đọc đầu chưa về) | cụm | `dang_kiem` | Nút Approve ở PROD tắt «Checking access…» |
| Không có `submitter`, thiếu Job/Build | build | `quyen.submit: false`, `ly_do: "Your Jenkins PROD account cannot build this job."` | Checkbox dòng tắt kèm lý do |
| Có `submitter`, token không nằm trong | build | `false`, `ly_do: "Only <submitter> can approve this step."` | như trên |
| Không đọc được quyền | build | `null`, `"Permission not checked yet"` | Tắt. **Rủi ro:** nếu Jenkins CFM không lộ `submitter` thì mọi dòng PROD tắt mãi (Q-W1) |
| POST bị 403 dù `quyen` đúng (quyền vừa đổi) | build | — | Toast «Jenkins refused… Nothing was approved.» (`runner.classify` kiểu `quyen`), đánh `false` trong đệm, Activity ghi dòng 403 kèm user (AC-368) |
| Người khác đã duyệt hay từ chối | build | không phải lỗi quyền | Giữ đường cũ: lượt đọc lại lúc POST không thấy build → «This build is no longer waiting for approval.» (`approve.py:154`, `:173`); FR-177 hiện ai đã xử lý (`/cho/xu-ly`) |

Dòng lỗi gộp với AC-361: **một dòng mỗi Project** cho Jenkins PROD, lấy từ C-PROD-1. Bỏ dòng «Jenkins» chung khi chỉ PROD hỏng. Open Setup trỏ `setup:prod:jenkins` (hộp PROD access của AC-364) thay cho `#setup/connections`.

## 5. AC-361 gộp AC-373 (câu 5)
- AC-361 chỉ là phần trang và board của cùng một dòng lỗi mà AC-373 vẽ lại từ C-PROD-1. Làm AC-361 trước rồi AC-373 viết lại thì phí, và đích Open Setup đổi (`connections` → `setup:prod:jenkins`).
- **Đề xuất:** làm chung một đơn vị AC-373 (ghi «gộp AC-361» ở units.toml). Thứ tự:
  1. AC-359/360 (jenkins). Đây mới là phần chữa «chết cả màn»; tách làm trước ngay, không chờ Q1. Sau đó Waiting đã sống, dòng PROD tạm là câu chung kèm Open Setup (`cho.js:159`).
  2. AC-370 (C-PROD-1) và AC-366 (vo).
  3. AC-373 gồm cả AC-361.
- Nếu Authority muốn có câu PROD đúng trước khi PRD lớn qua Q2: làm AC-361 riêng (cỡ S), nhưng dùng khuôn C-PROD-1 ngay để AC-373 chỉ thêm phần tắt dòng.

## 6. AC chạm màn, tệp:dòng, cỡ
| AC | Waiting sửa ở đâu | Cỡ (phần cho) | Cần trước |
|---|---|---|---|
| AC-373 (+AC-361) | `board.py:44-55` (chuyển `prod` C-PROD-1 và lỗi cụm PROD thành một mục riêng, không gộp vào `loi` Jenkins, nên `dem` ở `:105` không «?» vì PROD); `cho.js:157-162` (dòng PROD, đích `setup:prod:jenkins`), `:209` (đích mới), `:341-348` (Approve/Reject ở env PROD tắt kèm lý do khi chưa `san_sang`), `:352` (`can`), `:354` (checkbox) | M | J-1, J-2; AC-366 (vo); đích `setup:prod:jenkins` (AC-364, setup) |
| AC-374 | `board.py:52` giữ `quyen`; `cho.js:352` `can = all.filter(j => j.duoc && (j.cum !== 'prod' \|\| j.quyen?.submit === true))`; `:354` checkbox tắt có `data-tip` lý do; `approve.py:157` cũng kiểm `quyen.submit` trên lượt đọc mới lúc POST (cầu không gửi khi false/null) | S (phía cho); tổng M vì phần đọc quyền ở jenkins | J-3, J-5; cách đọc chung với AC-371 |
| AC-375 | `approve.py:10` (bỏ import `prod_session`), `:48-50`, `:141-143`, docstring `:128` (`can_phien_prod?`); giữ `:137-140` gõ env, mã ở server (`confirm.CODE`), `:155` cùng env, Activity `:168-170` | S | AC-362/363 (lõi, setup) xoá `prod_session` cùng lúc, hoặc AC-375 trước rồi họ xoá |
| AC-366 | Waiting dùng thành phần của vo cho nút Approve/Reject trên thanh lô. Dòng không có nút mà là checkbox | — | Q-W2 |
| AC-368 | `approve.py:169`, `:55` thêm danh tính (user Jenkins PROD) vào `log_action`; dòng 403 đã ghi vì `log_action` chạy trước khi phân loại (cần kiểm `write_res` giữ 403) | S | J-4; `cau/activity.py` (vo) nhận trường danh tính |
| AC-387 | `man/cho/tests/cho_duyet.py:230-234` viết lại: PROD gõ đúng và có mã thì đi qua, không có phiên; thêm ca trộn PROD và UAT; thêm `quyen` false/null không gửi. Tệp mồ côi khẳng định gate của Waiting: `tests/prod_session.py:74`, `:123`, `:152`, `:171`, `:263` (gọi `approve.answer_build` chờ `can_phien_prod`). Đề nghị giao cho cho, hoặc xoá các assert này khi xoá tệp. `tests/cho_toi.py`, `tests/thay_doi.py` (trong `man/cho/tests/TESTS`), `tests/e2e_cho_midnight_gia.py`, `tests/cum_prod.py` mồ côi theo `chu.py` nhưng không khẳng định phiên | S | Q-2 của PRD |

Bộ test: `make test-man MAN=cho` (`man/cho/tests/TESTS`). Thêm ca DOM vào `cho_midnight.test.cjs`: ba trạng thái C-PROD-1 ở env PROD, build X/Y. e2e: `tests/e2e_cho_midnight_gia.py` (cần skill giả có `submitter`).

## 7. AC thiếu hoặc mơ hồ, falsifier cần sửa
- **F-1 (AC-373/374) «Approve của dòng»:** Waiting không có nút Approve theo dòng. Nên viết lại: «checkbox của dòng PROD tắt kèm lý do; nút Approve/Reject của thanh ở env PROD tắt khi chưa `san_sang` hoặc khi trong lô có mục `quyen.submit ≠ true`». Falsifier: «checkbox của Y chọn được, hoặc chọn được X mà Approve tắt vì quyền thì sai».
- **F-2 (AC-374) thiếu Reject:** Jenkins dùng cùng phép kiểm cho proceed và abort. Thêm: «Y không có quyền: Reject cũng không chọn được Y». Nếu không, người dùng bấm Reject → 403.
- **F-3 (AC-374) quyền `null`:** cần falsifier «không đọc được `submitter`: dòng PROD tắt với "Permission not checked yet", không bật». Kèm Q-W1.
- **F-4 (AC-373) nhiều Project:** «hai dòng lỗi PROD» là sai trong một Project, nhưng workspace 2 Project cùng thiếu token thì hiện 1 hay 2 dòng? Đề xuất: một dòng mỗi Project (giữ khuôn `ten:` của `cho.js:159`). Falsifier ghi rõ «trong một Project».
- **F-5 (AC-373) số đếm:** thêm «thiếu token PROD: `dem` của workspace không là "?" và không đếm build PROD không đọc được» (khớp AC-359).
- **F-6 (AC-375) «trộn PROD và UAT đi qua»:** hôm nay mục khác env bị từ chối từng mục (`approve.py:155`), mục cùng env vẫn đi. Ghi rõ falsifier: «mục UAT trong lô PROD được gửi tới Jenkins thì sai».
- **F-7 (AC-375) đường 1.22:** `answer_build` (`:48`) và `approved_many` không gõ env. Bỏ gate ở đó thì PROD qua `/duyet` chỉ còn mã, không gõ «PROD». Cần chốt: bỏ hẳn `/duyet`, `/duyet/tu-choi`, `/duyet/nhieu` không `hanh_dong` (trang Jenkins 1.22 còn gọi không?), hoặc thêm `confirm.typed` ở đó. Đề xuất: từ chối mục PROD ở đường 1.22 («Approve PROD on Waiting»), thêm falsifier.

## 8. Xung đột với hành vi đang có
- `cho.js:94` giữ build cũ khi nguồn Jenkins lỗi. Sau khi tách cụm PROD, chỉ giữ build PROD cũ (và tắt chúng), không giữ cả nguồn.
- Đích Open Setup cũ `connections` hay `general` (`cho.js:159`, `:161`, `:209`) đổi sang `setup:prod:jenkins` cho token PROD. Not set có thể vẫn ở `general`.

## 9. Câu hỏi
- **Q-W1** (jenkins, rồi Authority nếu cần): Jenkins CFM có lộ `submitter` qua API GET nào không (Blue Ocean, `input/api/json`)? Nếu không: (a) để `null` (mọi dòng PROD tắt, đúng C-PROD-2 nhưng Waiting PROD thành vô dụng); (b) chỉ dùng Job/Build làm xấp xỉ (có thể bật mà vẫn 403); (c) đọc `submitter` từ Jenkinsfile của repo. Cần chốt trước Plan.
- **Q-W2** (vo): AC-366 có biến thể cho checkbox của dòng và nút lô, hay chỉ cung cấp hàm lý do/liên kết để Waiting tự gắn vào `data-tip`?
- **Q-W3** (setup/vo): PROD «Not set» trong C-PROD-1 là `thieu` với đích `setup:general`, hay giữ dòng `chua_dat` riêng như AC-268?
- **Q-W4**: Lưu token PROD ở Setup có xoá đệm của board (`owner.on_change`) không, hay phải chờ 25 s?

Không cần thứ ngoài `docs/stack.md`. Không chạm lõi phần Waiting (gỡ `prod_session` là AC-362/363).
