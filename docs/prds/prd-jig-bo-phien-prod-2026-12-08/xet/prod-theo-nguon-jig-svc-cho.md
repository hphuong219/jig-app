# XÉT phần thêm «PROD theo nguồn» — phía Waiting on me (jig-svc-cho), 2026-12-11

Đọc trên nhánh `feat/bo-phien-prod-2026-12-08` (HEAD 00a0a44). Chỉ đọc mã. Đầu vào: D-80, FR-243, AC-414 nháp, Q1-P1, Q1-P4.
Lưu ý: AC-376, AC-377, AC-378 của cho (PRD bỏ phiên PROD) **chưa làm** — `approve.py:48`, `:141` vẫn gọi `prod_session.gate`, `cho.js` chưa gọi `JIG.prodGate`.

## 1. Hôm nay Waiting lấy PROD từ đâu

Chuỗi đi từ Project.envs, không đi qua cấu hình nguồn:
1. `du_an.py:90-93`: `env_order = p["envs"]`, `auto_approve = envs - NOT_APPROVABLE`. PROD có trong `envs` chỉ khi cờ `prod` của Project (`du_an.py:260`, `:287`, `:327-329`) — đúng cái AC-411/AC-418 bỏ.
2. `nguon/jenkins/waiting_read.py:36-38` `approval_envs()` = `ENV_ORDER ∩ AUTO_APPROVE` (chủ: jig-svc-jenkins). `read_jenkins` (`:66-106`) chỉ đọc các env này; cụm prod chưa có URL → `chua_dat` (`:72-74`); thiếu/sai token → `cum_loi.prod` (`:75-76`, `:100-106`).
3. `man/cho/cau/board.py:53` `split` lấy `envs`, `chua_dat` (bỏ `cum_loi`); `board.py:107`, `:112` gộp env của mọi Project theo `ORDER` (`:27`).
4. `man/cho/trang/cho.js:77` `envsOf()`; thanh env `:311-314`; câu «Jenkins PROD: Not set… Open Setup» khi env thuộc `chua_dat` (`:161`); card `.ch-env.prod` (`:352`); viền PROD (`:149-153`, `:529`).
5. Chọn env lúc mở: `cho.js:126-131` khôi phục env đã nhớ theo workspace (`cho-env-<ws>`), **kể cả PROD** (test `cho_midnight.test.cjs:447-452` khẳng định «env nhớ theo workspace» chọn PROD).

Hệ quả nếu AC-411 làm mà Waiting không đổi: Project.envs mất PROD → `approval_envs()` không còn PROD → Waiting **mất hẳn** tab PROD và thôi đọc Jenkins PROD, dù có URL Jenkins PROD. Nên AC-414 phải đi cùng (hoặc trước khi chốt) AC-411.

## 2. Đổi sang «Jenkins PROD hoặc Argo PROD đã cấu hình»

Hai việc tách nhau: **có tab** (của cho) và **có đọc build PROD** (của jenkins).
- Có tab — `board.view` (`board.py:97-115`): `co_prod = prod_access.cau_hinh("jenkins", ws) or prod_access.cau_hinh("argo", ws)` (AC-410). `envs` = env có Approval của Project (đã không còn PROD) + `"PROD"` cuối khi `co_prod`. Thêm trường `prod: {co, jenkins_co}` cho trang (để trang biết Not set mà không đoán).
- Có đọc — `waiting_read.approval_envs()` (jenkins) phải thêm PROD khi `cau_hinh("jenkins")`, không theo Project.envs; không cấu hình thì không gọi Jenkins PROD (FR-246). Cho không sửa được tệp này.
- Chỉ Argo PROD (không URL Jenkins PROD): waiting_read không có PROD nên không ghi `chua_dat`; `board.view` tự thêm `"PROD"` vào `chua_dat` khi `co_prod and not cau_hinh("jenkins")`. Trang giữ nguyên hành vi đang có (`cho.js:161` + khuôn rỗng PROD, như test `:460-464`): tab PROD hiện, rỗng, «Jenkins PROD: Not set. Add its address in Setup › General. [Open Setup]». Waiting **không có** việc chờ duyệt nào từ Argo (chỉ build Jenkins và MR GitLab) — xem Q-414-1.
- Chỉ Jenkins PROD: như hôm nay khi Project có PROD.
- Tab GitLab không đổi (không có env, M-W5).
- `cau_hinh` không gọi mạng (AC-410) → gọi trong `board.view` mỗi lần đọc được; không cần đệm riêng.

## 3. Nút duyệt PROD theo prodGate (Q1-P4)
Đây đúng là AC-376/377 (chưa làm): `pick(j)` = `JIG.prodGate(DATA.prod, j.quyen, 'submit')`, dòng `b.cum=='prod'` tắt ô chọn, thanh lô tắt Approve/Reject khi lô có dòng PROD, một dòng lỗi mỗi Project kèm Open Setup. AC-414 **không** dựng thêm khoá; chỉ đòi: có URL Jenkins PROD mà token hỏng → tab PROD vẫn hiện (không vì `cum_loi.prod` mà bỏ PROD khỏi `envs`). Thứ tự: AC-378 → AC-376 → AC-377 → AC-414.

## 4. AC-414 đề xuất (sửa nháp)

**AC-414** (jig-svc-cho; cần jenkins AC-412b, setup AC-410, vo AC-411): Thanh env tab Jenkins của Waiting có PROD (cuối) khi và chỉ khi `prod_access.cau_hinh` jenkins **hoặc** argo của workspace đang dùng là đúng; không theo Project.envs hay cờ `prod`. Có Argo PROD mà không Jenkins PROD: tab PROD rỗng kèm «Jenkins PROD: Not set … Open Setup», không gọi Jenkins PROD. Có Jenkins PROD mà token hỏng: tab vẫn hiện, dòng PROD khoá theo AC-376/377. Mở màn không tự chọn PROD (xem Q-414-2).

Falsifier:
1. Chỉ có URL Argo PROD (không Jenkins PROD, Project không cờ prod): không có `.ch-envseg [data-env=PROD]` thì sai; có mà thiếu câu Not set, hoặc skill giả ghi nhận một lời gọi tới Jenkins PROD, thì sai.
2. Không URL Jenkins PROD, không URL Argo PROD, du-an.json còn `"prod": true`: có `[data-env=PROD]` thì sai.
3. Có URL Jenkins PROD, token PROD rỗng: không có `[data-env=PROD]` thì sai; ô chọn dòng PROD bật thì sai (AC-376).
4. Có URL Jenkins PROD, Project không cờ prod, skill giả có build PROD chờ Approval: build không hiện ở tab PROD thì sai (bắt chỗ approval_envs còn theo Project.envs).
5. Đổi workspace từ ws có Argo PROD sang ws không có: tab PROD còn thì sai.

Test: `man/cho/tests/cho_duyet.py` (board.view với prod_access.cau_hinh giả: ca 1, 2, 3 phía cầu), `man/cho/tests/cho_midnight.test.cjs` (sửa `:447-464` bỏ dựa D-17/Project PROD; thêm ca 1, 3, 5 ở DOM). Ca 4 cần skill giả và waiting_read của jenkins. E2E `tests/e2e_cho_midnight_wk.sh` (Jenkins giả hai cụm) chạy nền trên Mac.

Cỡ: S phía cho (board.py ~10 dòng, cho.js gần như không đổi, test M), nếu jenkins/setup làm phần của họ trước.

## 5. Chạm chủ khác / lõi / stack
- **jig-svc-jenkins** — `nguon/jenkins/waiting_read.py:36-38` `approval_envs()`: thêm PROD khi Jenkins PROD đã cấu hình, bỏ phụ thuộc Project.envs. Đề nghị tách thành AC riêng (gọi tạm AC-412b) hoặc gộp vào AC-412. Kèm: với PROD không còn trong Project.envs, `owner_of` (`:41-45`) và `waiting_read.py:174` dùng `P.ENV_ORDER` → build PROD không được nhận chủ; jenkins phải đổi sang danh sách env có PROD. Cũng cần chốt: mọi Project của workspace đều đọc job PROD (không còn cờ Project nào để lọc).
- **jig-svc-setup** — AC-410: cần `cau_hinh(nguon, ws)` nhận `ws` là mã workspace (Waiting xét theo workspace, không theo Project). Lưu ý `prod_access.dung` (`cau/prod_access.py:56-66`) vẫn đọc `envs` của Project có PROD → sau AC-411 trả False, kéo theo `DATA.prod` của Waiting thành `khong_dung` và prodGate sai. Setup phải đổi `dung` sang `cau_hinh` trong AC-410.
- **jig-svc-vo** — AC-411: Waiting không dùng `JIG.envTabs`/`JIG_ENVS` (thanh env riêng `cho.js:311-314`, env lấy từ cầu). Hàm chung «màn tự thêm PROD» của vo không bắt buộc cho Waiting; Waiting quyết ở cầu. Báo vo để không đòi Waiting gọi hàm chung.
- Lõi: không. Stack: không.

## 6. Xung đột với hành vi đang có
- `cho.js:126-131` + test `cho_midnight.test.cjs:450`: nhớ env PROD theo workspace và tự chọn lại khi mở màn. PRD ghi «Mở màn không tự chọn PROD (D-71 giữ)». Nếu áp cho mở màn Waiting thì phải đổi `pickEnv` (không khôi phục PROD) và sửa test — xem Q-414-2.
- Test `:138-142`, `:447-464` mô tả D-17 («workspace có PROD») — phải viết lại theo D-80.
- README `man/cho/README.md:4` («PROD của workspace») phải sửa.

## 7. Câu hỏi cho Authority
- **Q-414-1**: Chỉ có Argo PROD thì tab PROD của Waiting luôn rỗng (Waiting không có việc chờ duyệt nào từ Argo), kèm «Jenkins PROD: Not set». Giữ đúng như vậy theo Q1-P1, hay muốn câu khác (vd «No approvals come from Argo; add Jenkins PROD in Setup › General»)?
- **Q-414-2**: Waiting đang nhớ env theo workspace, mở lại màn thì chọn lại PROD nếu lần trước ở PROD. D-71 có áp cho việc này không (mở màn Waiting không bao giờ tự vào PROD), hay D-71 chỉ nói lúc mở app?
- **Q-414-3**: Không còn cờ PROD của Project → khi có URL Jenkins PROD, mọi Project của workspace đều đọc Jenkins PROD (kể cả Project không có job PROD, ra rỗng). Chấp nhận?
