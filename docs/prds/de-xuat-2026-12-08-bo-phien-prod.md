# Đề xuất 2026-12-08: Jig không tự kiểm soát PROD, dựa vào quyền token (đầu vào cho jig-lead)

Trạng thái: **đã chốt đủ 7 màn (2026-12-08), chờ đưa sang jig-lead**. Không phải PRD. Các chủ màn đã XÉT trên jig-app c1af8f3 (chỉ đọc).

## Lời người dùng
- «Hiện tại tab prod đang khó control. tôi đề xuất không cần control trực tiếp bởi Jig. Vì các thứ liên quan đến prod đang bị chặn bởi các quyền liên quan đến token rồi.»
- «Tách từng màn để clear không gộp chung để phân tích nữa»

## Cái đang bàn bỏ
Phiên PROD riêng: Sign in to PROD (mở trình duyệt, sống ~1 giờ, chỉ trong bộ nhớ), `cau/prod_session.py` `gate`/`gate_cluster`/`refusal`, `PROD_WRITE` (`:291`) chặn ở `cau/server.py:119`. Chốt bởi FR-101 (23/11), FR-173, D-18, D-22.
Không dính phiên, đề xuất giữ: gõ tên env PREPROD/PROD (FR-171, `cau/confirm.py`), mã xác nhận/Touch ID (D-15), viền và callout đỏ, không tự vào PROD (D-71).

## Theo từng màn

### Khung app (jig-svc-vo)
- Chặn: `ui/chung.js:189-212` khoá nút ghi ở PROD («Production needs its own sign-in»), `:229-230` chặn click, `:228` bọc fetch bắt `can_phien_prod` (AC-329), `:231-234` về env thấp sau 15 phút (AC-330), chip `#tb-prod` (`shell.html:680-689`), dòng PROD session ở `cau/connections.py:77-130`. Mã chết: `chung.js:150` PROD_KHOA.
- «Tab prod» khả năng cao: nút PROD trên thanh Environment cộng lớp khoá phiên.
- Bỏ: khối PP, chip, lệnh palette, dòng Connections. Giữ: viền/thanh đỏ, D-71, guard gõ env. Về env thấp 15 phút: giữ nhưng đổi nguồn cờ (đang đọc `/phien-prod`).
- Nhật ký: bỏ prod-sign-in/out (`cau/activity.py:36`), thêm danh tính token (user Jenkins/GitLab, profile AWS) và 403.
- Test: `tests/phien_prod.test.cjs` 14 test (12 xoá/viết lại, 2 đổi nguồn cờ); `ws_nap.cjs`, `ws_trang.test.cjs`, e2e `e2e_pp_toast_wk.sh`, `e2e_prod_wk.*`, `e2e_dong_phien*`; `bo_vai.py:59`, `sm_prod.py:198`, `cai_dat.py:1296`. chu.py báo các test này mồ côi.

### Setup (jig-svc-setup)
- Chặn: `cau/prod_session.py:75` refusal; khối Production `setup.js:312-314`, `:550`; về env thấp `prod_session.py:91`.
- Bỏ: `refusal()` trả None, `view().vai_ops=False`, sửa setup.js — mã cỡ S, nhưng ~20 tệp test của các màn khẳng định bị từ chối → tổng M–L.
- Mức C (Setup nêu): công tắc «Require PROD sign-in», mặc định tắt. FR-230 thừa nếu bỏ hẳn, còn giá trị nếu chọn C.

### Jenkins (jig-svc-jenkins)
- Chặn: lập kế hoạch (`PROD_WRITE` "/ke-hoach"), `/chay` (`server.py:61,119`), Replay, Retrigger Helm, Rebuild (`man/jenkins/cau/jenkins.py:455`). Đọc PROD không cần phiên (token Keychain, `jenkins_cfm.py:606-615`).
- Rủi ro: token PROD bền trong Keychain → mở Jig là ghi được; Replay sửa mainScript được ngay; mất bước kiểm token trước khi ghi (`prod_session.py:174-177`).
- Giữ: gõ PROD, mã, callout đỏ, gate PREPROD→PROD, không tự approve, cách ly token nonprod/prod (FR-122).
- Đề xuất bù: kiểm token PROD (`me`) ngay lúc lập kế hoạch.

### Argo (jig-svc-argo)
- Chặn `gate_cluster`: `man/argo/cau/argo.py:121` (mở Sync), `:174` (gửi Sync), `:151` (Hard refresh — chỉ đọc), `argo_xoa.py:54`, `:130` (Reload, Restart, Delete pod, Delete Secret). Áp cả PREPROD chạy trên cụm PROD. FR-173, FR-199, D-18, AC-328.
- Rủi ro: quyền Argo cấp gộp (Sync được thì Restart, Delete Secret được); PREPROD ghi thẳng cụm PROD chỉ cần gõ «PREPROD»; mất dòng «ai mở quyền PROD».
- Giữ: gõ env, callout đỏ, trần 5 app/lô (AC-320). Hard refresh: bỏ chốt ở mọi mức (S, chỉ Argo).

### Secrets (jig-svc-secret)
- Chặn: xem value `midnight.py:233`, Fetch `:262`, lập Push `:328`, Compare/Add missing `goi_y.py:39`, xoá backup `sm.py:317`, chép field bí mật `sm.py:594`, nút Sign in `sm.js:368-371`.
- Rủi ro (nặng nhất — quyền AWS chỉ chặn Fetch/Push): value PROD đã Fetch nằm trên máy, ai ngồi máy cũng xem; chép field bí mật PROD sang SIT/UAT rồi đẩy lên nonprod; PROD chung sso-session với nonprod thì một lần đăng nhập mở luôn PROD.
- Giữ: gõ env và dải đỏ khi Fetch/Save/Push/xoá. Bù: field bí mật PROD không chép/gợi ý sang env khác. Tuỳ chọn: che value PROD mặc định, Show từng field.
- FR-228/229 không xung đột (AC-355 áp cả profile PROD). FR-230 thừa nếu bỏ phiên.

### Waiting on me (jig-svc-cho)
- Chặn: `man/cho/cau/approve.py:48` (đường cũ), `:141` (`/cho/duyet/nhieu`, AC-269, sau gõ env ở `:138`). Không dùng `gate_cluster`. `cho.js:401-406` không có nút Sign in.
- Token: build PROD dùng JENKINS_PROD_TOKEN (`jenkins_cfm.py:177-181`), MR dùng GITLAB_PAT, không chặn PROD.
- Bỏ: duyệt PROD còn gõ «PROD» + mã + kiểm cùng env (`:157`) + Activity. Cỡ S, không chạm lõi phần Waiting.
- Bù: báo «Jenkins PROD: no token…» trước khi gửi, dùng chung kiểu lỗi AC-359. FR-231 cùng hướng.

### API (jig-svc-api)
- Chặn đọc: `man/api/cau/api.py:94` (`/api/doc`), `:103` (`/api/luong/doc`), test `man/api/tests/api_cau.py:121`. Chặn ghi: `/api/gui`, `/api/luong` trong `PROD_WRITE`, lõi.
- Credential lấy từ máy: `~/.config/fa-cau/api.json` (Keycloak user/pass/client_secret, `goi_api.py:27`, `:293-319`) và secret đã Fetch (`api.py:24-34`). **Không token nào của Jig chặn** — tiền đề «đã bị chặn bởi quyền token» không đúng ở màn này.
- Rủi ro: đọc PROD lộ dữ liệu thật vào Response; ghi chỉ còn gõ chữ «PROD» (đoán được), luồng xác nhận một lần chạy cả loạt (`goi_api.py:529`).
- Bù B7: ghi PROD phải gõ PROD **và** mã/Touch ID (cỡ M, chạm `cau/confirm.py`).

## Đính chính sau khi kiểm lại (2026-12-08, jig-svc-jenkins, jig-svc-vo, jig-svc-setup)
- **Không màn nào khoá nút trước.** `ppVe`/`ppKhung` (`ui/chung.js:199`, `:209`) chỉ tìm `input[data-ma]`; hộp ghi Midnight (`JIG.guard`, `ui/jig.js:278-283`) dùng `data-c`. Chỉ trang Secrets cũ 1.22 (`/secret?cu=1`) có `data-ma`. Lớp khoá là mã chết; test FR-101 trong `tests/phien_prod.test.cjs:60-133` dựng DOM giả nên không phản ánh màn thật.
- **Cầu vẫn chặn thật, với mọi người.** `refusal()` (`cau/prod_session.py:75`) chỉ xét có phiên trong bộ nhớ; `vai_ops` cứng True (`:113`). Phiên mất mỗi lần mở lại app. Chạy thử: /ke-hoach, /chay, /jenkins/replay, rebuild ở PROD đều trả `can_phien_prod`; PREPROD đi qua (Argo: PREPROD trên cụm PROD vẫn bị chặn).
- **Người dùng thấy:** mở hộp, gõ PROD, nhập mã, bấm → mới nhận lỗi đỏ «Production needs its own sign-in» + toast có nút «Sign in to PROD…» (`chung.js:223-228`). Đây là chỗ «khó control»: chặn muộn, sau khi đã làm hết các bước.
- **Về env thấp 15 phút:** mặc định tắt (`prod_session.py:94`).
- **Tab PROD ở Jenkins** chỉ có khi Project bật PROD (`du_an.py:317`) và cụm Jenkins PROD có địa chỉ (FR-172).
- Sign in to PROD có sẵn trước khi bấm chỉ ở: Setup › Security (`setup.js:312-313`), Setup › Connections (`connections.py:79-95`), bảng lệnh (`shell.html:1052`), nút trong Secrets (`sm.js:370`).

## Câu hỏi mở
- Mỗi màn: bỏ hẳn / giữ tối thiểu / công tắc (C).
- Gỡ ở lõi (`gate()` trả None một chỗ) hay mỗi màn tự bỏ lời gọi.
- API: đọc PROD có cần chặn không (dữ liệu khách hàng).
- FR-230: hoãn hay huỷ.

## Chốt theo màn (Q&A với Authority)

### Jenkins — Authority 2026-12-08
- Bỏ chặn phiên PROD cho Trigger, Replay, Helm, Rebuild (cầu: `PROD_WRITE` /ke-hoach, /chay, /jenkins/replay; `man/jenkins/cau/jenkins.py:455`).
- Lời Authority: «Khi mở tab prod của jenkins. nếu khi kiểm token chưa trả về 200 thì disabled các nút bấm đi. ấn được tức là có thể trigger.»
  - Mở env PROD ở Jenkins → kiểm token Jenkins PROD. Đang kiểm, lỗi, 401/403, thiếu token → mọi nút ghi (Trigger, Replay, Helm, Rebuild) disabled, kèm lý do và nút Open Setup.
  - Chỉ khi kiểm trả 200 thì nút mới bật. Nút bật = bấm là chạy được (không còn từ chối `can_phien_prod` sau khi bấm).
- Giữ: gõ «PROD», mã xác nhận, callout đỏ, gate PREPROD→PROD, không tự approve, cách ly token nonprod/prod (FR-122).
- Authority chọn (b): 200 khi kiểm token chưa đủ. Phải kiểm thêm **quyền Build (và Replay) của token trên từng job** PROD; chưa có quyền trên job nào thì nút của job đó vẫn disabled, kèm lý do. Cần jig-svc-jenkins XÉT cách đọc quyền này từ Jenkins (API nào, chi phí mỗi job, cache bao lâu) ở bước XÉT PRD.

### Argo — Authority 2026-12-08 («ok Argo»)
- Bỏ chặn phiên PROD (`gate_cluster` ở `man/argo/cau/argo.py:121`, `:174`, `argo_xoa.py:54`, `:130`; lõi `/argo/sync`, `/argo/xoa`).
- Mở PROD ở Argo → kiểm token Argo PROD; đang kiểm/thiếu/bị từ chối → nút ghi disabled kèm lý do và Open Setup; xong mới bật.
- Kiểm quyền theo từng app (Argo CD can-i: sync, action/restart, delete trên app); app không có quyền thì nút của app đó disabled. jig-svc-argo XÉT cách gọi và cache ở bước XÉT PRD.
- Hard refresh: bỏ chặn hẳn (chỉ đọc, `argo.py:151`).
- PREPROD trên cụm PROD («PREPROD uses PROD»): áp như PROD (kiểm token PROD, callout «PREPROD này ghi vào cụm PROD»), gõ «PROD» thay vì «PREPROD».
- Giữ: gõ tên env, callout đỏ, trần 5 app/lô (AC-320).

### Secrets — Authority 2026-12-08 («oke»)
- Bỏ chặn phiên PROD (`midnight.py:233`, `:262`, `:328`, `goi_y.py:39`, `sm.py:317`; nút Sign in phiên PROD ở `sm.js:368-371` thay bằng Sign in AWS).
- Mở PROD ở Secrets → kiểm phiên AWS của profile PROD (dùng chung phép kiểm sts của FR-228). Đang kiểm/hết phiên/không quyền → Fetch, Push disabled kèm lý do và nút Sign in AWS; xong mới bật.
- Kiểm quyền theo từng secret PROD (đọc: GetSecretValue, ghi: PutSecretValue); secret không có quyền thì nút của secret đó disabled. jig-svc-secret XÉT cách thử quyền (simulate-principal-policy hay gọi thử) và cache ở bước XÉT PRD.
- Chốt bù cho dữ liệu PROD đã nằm trên máy (token không che được):
  - Field bí mật PROD không chép, không gợi ý sang env khác (`sm.py:594`); phải nhập tay.
  - Value PROD che mặc định, bấm Show từng field mới hiện.
- Giữ: gõ «PROD» và dải đỏ khi Fetch, Save, Push, xoá ở PROD.

### Waiting on me — Authority 2026-12-08 («b, kiểm quyền theo từng build»)
- Bỏ chặn phiên PROD (`man/cho/cau/approve.py:48`, `:141`).
- Có dòng build PROD → kiểm token Jenkins PROD; đang kiểm/thiếu/401/403 → nút Approve của các dòng PROD disabled kèm lý do và Open Setup. Gộp với dòng lỗi PROD của AC-361 (FR-231).
- Kiểm quyền theo từng build: token phải có quyền duyệt bước chờ (input submit) trên job đó; không có thì Approve của dòng đó disabled kèm lý do. jig-svc-cho cùng jig-svc-jenkins XÉT cách đọc quyền (dùng chung với Jenkins) ở bước XÉT PRD.
- Giữ: gõ «PROD» + mã xác nhận, kiểm cùng env (`:157`), ghi Activity. Build nonprod và MR không đổi.

### API — Authority 2026-12-08 («oke, thêm mã xác nhận khi gửi ở PROD»)
- Lưu ý: màn này không có token Jig nào che; credential Keycloak (`~/.config/fa-cau/api.json`) và secret đã Fetch nằm trên máy.
- Bỏ chặn phiên PROD cho đọc (`man/api/cau/api.py:94`, `:103`) và gửi (`/api/gui`, `/api/luong` trong `PROD_WRITE`).
- Mở PROD → thử đăng nhập Keycloak PROD bằng thông tin đã lưu; chưa lấy được token → Send, Run flow disabled kèm lý do. Quyền thật do role tài khoản Keycloak PROD.
- Gửi ở PROD: gõ «PROD» **và** mã xác nhận/Touch ID (B7). Run flow ở PROD: xác nhận một lần cho cả luồng, màn xác nhận liệt kê đủ các bước (`goi_api.py:529`). Cỡ M, chạm lõi `cau/confirm.py`.
- Giữ: dải đỏ ở PROD.

### Setup — Authority 2026-12-08 («oke, huỷ FR-230 và thay bằng hộp PROD access»)
- Bỏ nút «Sign in to PROD» và phiên PROD (`cau/prod_session.py`).
- Thay bằng hộp «PROD access» chỉ hiện trạng thái: Jenkins PROD, Argo PROD, profile AWS PROD, Keycloak PROD (API). Mỗi dòng ✓ hoặc lý do, kèm nút sửa tại chỗ (nhập token / Sign in AWS). Nút Open Setup ở các màn dẫn thẳng tới dòng tương ứng. Dùng chung phép kiểm của từng màn, không kiểm riêng.
- Huỷ FR-230 (AC-358): phần sts trước `sso login` đã nằm trong FR-228/AC-355, áp cả profile PROD.
- Giữ: cài đặt mã xác nhận và Touch ID, mã nhớ 15 phút (D-15), không tự vào PROD (D-71), cách ly token nonprod/prod (FR-122).

### Khung app — Authority 2026-12-08 («giữ, đổi nguồn sang thời gian rảnh ở PROD»)
- Bỏ ở lõi/khung: chặn `cau/server.py:119` + `PROD_WRITE`, `cau/prod_session.py`, chip `#tb-prod` (`shell.html:680-689`), lệnh palette mở phiên, toast `can_phien_prod` (`ui/chung.js:228`), lớp khoá mã chết `chung.js:189-212`, `:150`.
- Connections: thay dòng PROD session (`cau/connections.py:77-130`) bằng dòng tóm tắt từ hộp PROD access («PROD n/4 ready»), bấm mở Setup đúng hộp.
- Nhật ký: bỏ prod-sign-in/out (`cau/activity.py:36`); mỗi thao tác PROD ghi danh tính đã chạy (user Jenkins/GitLab, profile AWS, user Keycloak) và ghi cả 403.
- Tự về env thấp sau 15 phút (AC-330): GIỮ, đổi nguồn từ phiên PROD sang thời gian không thao tác khi đang ở PROD (`chung.js:231-234`).
- Giữ: viền/thanh đỏ, D-71, gõ tên env khi ghi.
- Test: viết lại `tests/phien_prod.test.cjs` (14 test) và e2e liên quan (`e2e_pp_toast_wk.sh`, `e2e_prod_wk.*`, `e2e_dong_phien*`, `ws_nap.cjs`, `ws_trang.test.cjs`, `bo_vai.py:59`, `sm_prod.py:198`, `cai_dat.py:1296`).

## Kết Q&A — đủ 7/7 màn (2026-12-08)
- Prototype có đánh dấu MỚI/ĐỔI/BỎ/GIỮ theo từng màn, xem Trước/Sau và 4 kết quả kiểm token: `prototype-bo-phien-prod-2026-12-08/prototype.html` (dựng bằng `python3 dung_prototype.py`).
- Mẫu chung: bỏ phiên PROD; mở PROD thì kiểm token/phiên của nguồn trước, chưa ổn → nút disabled kèm lý do + đường sửa; kiểm quyền theo từng job/app/secret/build ở Jenkins, Argo, Secrets, Waiting.
- Chốt bù nơi token không che: Secrets (chặn chép field bí mật PROD, che value mặc định), API (gửi PROD cần mã xác nhận/Touch ID).
- FR-230 huỷ. FR-228, FR-229, FR-231 giữ (FR-231/AC-361 gộp với kiểm token ở Waiting).
- Bước tiếp: chạm lõi + 7 chủ màn, cỡ lớn → đi đường jig-lead (PRD → XÉT PRD → Q1 → Plan → Stack → Q2).
