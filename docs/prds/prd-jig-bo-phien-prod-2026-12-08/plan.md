# Plan: bỏ phiên PROD, dựa quyền token (D-77, D-78, D-79), 2026-12-08

PRD: `prd.md`, Q1 đã duyệt (Q-A..Q-G). Plan của từng chủ: `plan/<chủ>.md`. Mỗi bản có `tệp:dòng` theo commit e5c279c, test đơn vị, `receipt_cmd`, scope và mục «Authority thử ở TEST». Phiên LÀM chép đúng phần AC của mình từ đó, không dò lại.
Đơn vị khai ở `.shield/units.toml`, gồm AC-355..AC-394 (39 đơn vị), mỗi đơn vị có `chu` và `after` (AC phải xong trước).
Stack: `stack.md`, **không đổi stack**.

**Trạng thái: Q2 DUYỆT 2026-12-08 (Plan + Stack; Q2-1: được chạy test đơn vị cục bộ). Q2-2..Q2-5 đã chốt.**

## 0. Luật chạy của đợt này
- **Lời Authority:** «sau khi implement xong tôi sẽ chạy thử ở TEST ở phiên khác. phiên này chỉ implement và review code. không chạy gì». Vì vậy:
  - Phiên LÀM không chạy app hay e2e. Phiên LÀM cũng không gọi Jenkins, Argo, AWS hay Keycloak thật.
  - Q2-1 (2026-12-08): ĐƯỢC chạy test đơn vị cục bộ (`make check`, `shield.py check`, `node --test`, test Python có đồ giả).
- **Mỗi AC:**
  - một phiên LÀM mới của đúng chủ;
  - một commit mang mã AC;
  - sau đó lead chạy review code (đọc diff), rồi chạy `sj_dau.py AC-n`.
- **Rebase:** trước phiên LÀM đầu tiên, rebase nhánh này lên `main` sau khi phiên hiệu năng `perf/tang-toc-2026-12-08` đã merge. Phiên đó chạm `connections.py`, `activity.py`, `shell.html`, `board.py`, `cho.js`, `sm_boto.py`, `midnight.py`, `jenkins_cfm.py`, `setup.js`, `api.js`. Số dòng trong `plan/*.md` vì thế sẽ trượt. Phiên LÀM tìm theo tên hàm hoặc chuỗi được trích.

## 1. Hợp đồng chung lead chốt khi gộp (các chủ đọc lại trước khi LÀM)

### 1.1 `cau/prod_access.py` (Setup, AC-364)
- `register(nguon, fn, nen=True, quen=None)`.
  - `fn(ws) -> C-PROD-1`. Hàm tự dừng trong ≤ 8 s. Ngoài nó, `prod_access` cắt cứng ở 10 s.
  - `nen=False` dành cho Keycloak: không kiểm ở nền. Nguồn chỉ chạy khi `view(ws, fresh=True)` hay `one(..., fresh=True)` được gọi, còn lại trả `chua_kiem`. Như vậy API không cần `fn(ws, fresh)`.
  - `quen()` là tùy chọn. `forget(nguon)` gọi lại nó để chủ nguồn xoá đệm riêng, ví dụ `client.forget_prod()` của Jenkins.
- Các hàm khác: `view(ws, fresh=False)`, `one(ws, nguon, fresh=False, wait=False)`, `put(ws, nguon, row)`, `forget(nguon=None, ws=None)`.
- **Thêm `peek(nguon=None, ws=None)`** (vo cần cho AC-370, AC-371): chỉ đọc bộ đệm, không kiểm, không chặn.
- **Q-S2, chốt có:** khi bộ đệm quá hạn, `view()` trả bản cũ kèm `kiem_lai: true`. `JIG.prodGate` coi `kiem_lai` như trạng thái cũ, không vẽ «Checking access…».
- Thứ tự `NGUON` cố định: `jenkins, argo, aws, keycloak`.

### 1.2 Jenkins → Waiting (plan/jig-svc-jenkins.md §1.4)
- **Lỗi cụm PROD** nằm ở khoá **`cum_loi.prod`** (C-PROD-1), không phải `loi["jenkins_prod"]`. Waiting sửa giả định trong plan của mình theo khoá này.
- **Đệm học từ 403** dùng chung của Jenkins: `client.learn_denied`, `overlay_denied`, `submit_right`. Waiting không giữ `board.learned` riêng.
- **AC-376 phát hành cùng đợt với AC-359.** Nếu không, sau AC-359 trang Waiting mất dòng lỗi PROD.

### 1.3 Refresh và mục đã học từ 403 (lệch §3 PRD; PRD đã sửa)
Refresh xoá đệm đọc quyền nhưng **giữ** mục đã học từ 403 trong 10 phút. Mục này chỉ bị xoá khi lưu hay quên token, hoặc khi gặp 401. Lý do: nếu Refresh xoá luôn, nút sẽ bật sai tới lần 403 kế. Áp cho Jenkins và Argo.

### 1.4 Đích mở Setup và API
- `#setup/prod-<nguon>`: Setup `moO` nhận dạng này.
- «Edit login» của Keycloak mở `#api/keycloak`, do API làm trong AC-387.

### 1.5 Các điểm nhỏ lead chốt
- **AC-367a của Setup → AC-393.** Cờ về env thấp chuyển sang `setup.json`, thêm `GET /setup/nghi`. AC này làm sớm vì AC-372 đọc nó. Chuyển cờ cũ một lần theo cách (a) của Q-S1. Falsifier `rg 'phien-prod'` miễn đúng hằng `LEGACY_IDLE` trong `man/setup/cau/midnight.py`.
- **`GET /setup/nghi` trả `{ve_thap, nghi_phut, da_luu}`** theo plan Setup (bên phát). Plan vo ghi `{bat, phut}`; vo đọc theo khuôn của Setup.
- **Fill `/sm/truong` tách khỏi AC-384 → AC-394.**
- **Chữ cũ sai sau D-77, đổi trong AC-365 và AC-375/AC-371:**
  - Setup: badge «Separate sign-in» → «Separate profile», bỏ câu «Writes to PROD still need a PROD sign-in.»
  - Jenkins và vo: nhãn dòng Activity cũ → «PROD sign-in (old)».
- **API (Q-API-P1..P3):**
  - Fetch lại secret PROD tính là «lưu lại», nên xoá dấu đăng nhập sai.
  - Luồng toàn GET ở PROD vẫn hỏi.
  - Chỉ PROD mới liệt kê từng bước trong hộp xác nhận.
- **Route cũ `/duyet*` (Q-F):** chỉ từ chối env PROD, đúng như đã chốt.
- **Waiting, dòng PROD chưa rõ quyền (Q-P1, AC-377):** `quyen.submit = null` vẫn tích sẵn như dòng khác; Jenkins từ chối nếu thật không có quyền. Authority 13/12.
- **Test và receipt:**
  - Receipt của **AC-266** đổi thành `python3 tests/bo_vai.py`. Phần phiên của AC-266 thôi hiệu lực theo D-77.
  - Ba tệp `tests/e2e_argo_midnight_*` vào `man/argo/tests/TESTS`.
  - `tests/e2e_cho_midnight_gia.py` (đồ giả) do Waiting giữ, khai trong `man/cho/tests/TESTS`.
  - `e2e_prod_kho.py` ở lại `tests/LOI` và tự chạy khô khi không có tham số.
- **Test đỏ chéo, phải sửa cùng commit:**

  | Test | Đỏ ở commit | Ai sửa |
  |---|---|---|
  | `tests/cai_dat.py:1296` | AC-385 | Secrets, trong scope của AC-385 |
  | `tests/phien_prod.test.cjs:239` | AC-365 | Setup, trong AC-365 (vo xoá tệp ở AC-368) |
  | `tests/prod_session.py:261` | AC-362 | xử lý bằng đổi receipt AC-266; tệp bị xoá ở AC-367 |
  | ~10 test trong `tests/LOI` dựa vào `secret.js` | AC-392 | Secrets sửa trong AC-392, cùng commit (lead cho phép chạm các test đó trong scope AC-392) |
- **AC-390 không là một khối riêng của từng màn.** Mỗi chủ làm phần test của mình trong AC của mình. Đơn vị AC-390 do Lõi giữ, quét cuối bằng `rg`.
- **AC-389 đi trong AC ghi của từng màn:** AC-375, AC-378, AC-381, AC-386, AC-388. Đơn vị AC-389 do vo giữ.

## 2. Bảng AC

Cỡ: S < ½ ngày, M ~1 ngày, L > 1 ngày. «e2e» là việc Authority thử ở TEST theo mục cùng tên trong `plan/<chủ>.md`.

| AC | Chủ | Cỡ | Chờ (phải xong trước) | Đợt | e2e (Authority ở TEST) |
|---|---|---|---|---|---|
| AC-362 bỏ chốt phiên ở `server.py` | loi | S | — | 0 | ghi PROD gõ đúng thì qua, sai mã thì `can_ma` |
| AC-364 `prod_access` + route | setup | M | — | 1 | qua AC-365 |
| AC-366 confirm `low+prod` | setup | S | — (**merge cùng AC-388**) | 1 | qua AC-388 |
| AC-393 cờ rảnh → `setup.json`, `/setup/nghi` | setup | S | — | 1 | qua AC-372 |
| AC-369 thành phần nút PROD | vo | M | — | 1 | `e2e_khung_prod_wk.sh` |
| AC-355 `sts` khi cache SSO quá hạn | secret | M | — | 1 | SSO hết hạn → Sign in AWS |
| AC-359 thiếu token Jenkins PROD | jenkins | S | — (**phát hành cùng AC-376**) | 1 | xoá token PROD, nonprod vẫn hiện |
| AC-381 bỏ `gate_cluster` Argo (+389) | argo | M | AC-362, AC-371 | 3 | PREPROD trên cụm PROD gõ «PROD» |
| AC-371 Activity danh tính + 403 | vo | M | AC-364 | 2 | dòng 403 có danh tính |
| AC-357 PKCE / device code | secret | S | AC-355 | 2 | Sign in AWS với CLI ≥ 2.22 |
| AC-356 Connections AWS dùng `sts` | vo | S | AC-355 | 2 | — |
| AC-360 một nguồn chết không kéo nguồn kia | jenkins | S | AC-359 | 2 | — |
| AC-378 bỏ gate Waiting, route cũ từ chối PROD | cho | S | AC-362, AC-371 | 2 | duyệt build PROD qua route cũ bị từ chối |
| AC-392 bỏ trang Secrets 1.22 | secret | L | AC-357 | 2 | `/secret?cu=1` không còn |
| AC-373 C-PROD-1 Jenkins | jenkins | M | AC-360, AC-364, AC-369 | 3 | token sai → «rejected the token (401)» |
| AC-379 C-PROD-1 Argo | argo | M | AC-381, AC-364, AC-369 | 4 | Argo PROD hết hạn → Sign in |
| AC-387 C-PROD-1 Keycloak | api | M | AC-364, AC-369 | 3 | sai mật khẩu → Send tắt, không khoá tài khoản |
| AC-370 Connections «PROD n/m ready» | vo | M | AC-364, AC-356 | 3 | đếm n/4 đúng |
| AC-372 về env thấp theo thời gian rảnh | vo | M | AC-393 | 3 | để rảnh 15 phút → về env thấp, «Stay on PROD» |
| AC-382 C-PROD-1 AWS PROD | secret | M | AC-355, AC-364, AC-369, AC-392 | 3 | Fetch tắt khi `sts` lỗi |
| AC-374 quyền build/replay/submit | jenkins | L | AC-373 | 4 | 9 việc ở §5.4, 2 user u1/u2 |
| AC-380 can-i sync/delete theo app | argo | M | AC-379 | 5 | T9: can-i «yes» mà xoá ReplicaSet bị 403 |
| AC-388 API gửi PROD gõ «PROD» + mã | api | M | AC-366, AC-362, AC-371, AC-387 | 4 | Run flow liệt kê bước, mã nhớ / Touch ID |
| AC-376 Waiting: Jenkins PROD chưa sẵn sàng (gộp AC-361) | cho | M | AC-359, AC-360, AC-373, AC-364, AC-369, AC-378 | 4 | thanh lô có lý do + Open Setup |
| AC-383 quyền doc/ghi theo secret | secret | M | AC-382 | 4 | secret không có Put → Push tắt |
| AC-365 hộp PROD access ở Setup | setup | M | AC-364, AC-373, AC-379 | 5 | 7 bước ở plan Setup |
| AC-375 bỏ gate Jenkins (+389) | jenkins | S–M | AC-374, AC-362, AC-371 | 5 | Trigger PROD không còn hỏi phiên |
| AC-377 Waiting `quyen.submit` | cho | S–M | AC-374, AC-376 | 5 | u1 không phải submitter → không tick được |
| AC-384 che value PROD (4 đường) | secret | L | AC-383, AC-392 | 5 | value PROD che, Show từng field |
| AC-394 che value ở Fill `/sm/truong` | secret | M | AC-384 | 6 | Fill ở PROD không lộ value |
| AC-385 value PROD chép/gợi ý như thường (Q2-4 b2) | secret | S | AC-394 | 6 | Add missing không gợi ý value PROD |
| AC-386 bỏ chốt phiên Secrets (+389) | secret | S | AC-385, AC-371 | 7 | Push PROD gõ «PROD» + mã, không hỏi phiên |
| AC-368 gỡ chip, toast, mã chết | vo | S | AC-365, AC-382, AC-392, AC-372 | 7 | không còn chip PROD |
| AC-389 Activity mỗi màn (kiểm chung) | vo | S | AC-371, AC-375, AC-378, AC-381, AC-386, AC-388 | 8 | Activity có danh tính ở 5 màn |
| AC-390 quét test phiên PROD (phần lõi) | loi | S–M | AC-364, AC-382, AC-386, AC-368 | 8 | — |
| AC-363 bỏ route `/phien-prod*` | loi | S | AC-365, AC-368, AC-382, AC-390 | 9 | — |
| AC-367 xoá `prod_session.py` | setup | S | AC-363 và mọi AC ghi của 7 màn | 10 | PREPROD vẫn hỏi mã và gõ «PREPROD» |
| AC-391 quét lại bằng chứng e2e | loi | M | mọi AC ở trên | 11 | Authority chạy `mac.py e2e` từng cái, không song song |
| AC-361 | cho | — | gộp vào AC-376 | — | — |

**Chạy song song:** trong cùng một đợt, các chủ khác nhau chạy song song được, vì không chung tệp nguồn. Chỗ chung duy nhất là `tests/LOI` và các `TESTS`; xung đột ở đó chỉ là thêm dòng. Trong cùng một chủ thì các AC làm tuần tự.

## 3. Đường găng
Đường găng là chuỗi Secrets, vì cả 9 AC của Secrets làm tuần tự trên `sm.js` và `midnight.py`:

```
AC-362 → AC-355 → AC-357 → AC-392 → AC-382 → AC-383 → AC-384 → AC-394 → AC-385 → AC-386
       → AC-368 → AC-390 → AC-363 → AC-367 → AC-391
```

Cỡ cộng dồn ≈ 2S + 6M + 2L + phần đuôi. Nhánh song song dài thứ hai là Jenkins → Waiting: AC-359 → 360 → 373 → 374 → 375 / 377. Muốn rút ngắn thì cho Secrets bắt đầu AC-355 ngay ở đợt 1. Bảng trên đã xếp như vậy.

## 4. Thứ tự gỡ (không đảo)
1. **AC-362** (lõi, một commit): ghi PROD không còn bị `PROD_WRITE` chặn. Bước này làm lệch bằng chứng e2e của mọi màn; AC-391 quét lại ở cuối.
2. **Các màn gỡ gate của mình:** AC-375, AC-378, AC-381, AC-386, AC-388. Bước này đi sau phần kiểm và phần che value của chính màn đó.
3. **Gỡ khung:** AC-365 (Setup) và AC-368 (vo).
4. **AC-390 → AC-363:** lõi bỏ route `/phien-prod*`.
5. **AC-367:** xoá `cau/prod_session.py`. Sau bước này, lead gỡ `cau/prod_session.py` và `nguon/api/**` khỏi `chu.toml`.
6. **AC-391:** quét lại bằng chứng e2e.

## 5. Authority thử ở TEST (phiên khác, sau khi LÀM xong)
Danh sách đầy đủ có trong từng plan:

| Chủ | Mục |
|---|---|
| Lõi | `plan/jig-svc-loi.md` «Authority thử ở TEST (lõi)» |
| vo | `plan/jig-svc-vo.md` «Authority thử ở TEST (gom lại)» |
| Setup | `plan/jig-svc-setup.md`, AC-365 «Authority thử ở TEST (thật)» và mục e2e của AC-366, AC-393, AC-367 |
| Jenkins | `plan/jig-svc-jenkins.md` §5.4, mục TEST của AC-359, AC-360, AC-373, AC-375 |
| Waiting | `plan/jig-svc-cho.md`, mục e2e của AC-376..378 |
| Argo | `plan/jig-svc-argo.md` §5, T1–T11 |
| Secrets | `plan/jig-svc-secret.md` «Authority thử ở TEST (gom)» |
| API | `plan/jig-svc-api.md`, mục TEST của AC-387 và AC-388 |

Việc rủi ro nhất, nên thử trước:
1. **Argo T9 (RBAC chi tiết của Argo 3.x):** can-i nói «yes» mà xoá ReplicaSet vẫn bị 403. Kỳ vọng: lần sau nút tắt và Activity có dòng 403.
2. **Jenkins §5.4:** cần 2 user TEST.
   - u1 có Build và Configure ở job X, chỉ có Read ở job Y.
   - u2 nằm trong `submitter`.

   Đường A (Blue Ocean) và đường B (liên kết trên trang) đều phải đọc đúng quyền. So access log để chắc không có lời gọi POST nào.
3. **Keycloak:** nhập sai mật khẩu PROD rồi bấm Check nhiều lần. Kỳ vọng: chỉ có 1 grant, không khoá tài khoản.
4. **Secrets:** ở PROD, Fill, Keys và Compare không hiện value khi chưa bấm Show.
5. **Rảnh 15 phút ở PROD:** về env thấp. Có toast «Stay on PROD» trước 1 phút.

## 6. Câu hỏi cho Q2
- **Q2-1:** phiên LÀM có được chạy test đơn vị cục bộ không (`make check`, `shield.py check`, `node --test`)? Các lệnh này không chạy app và không gọi hệ thật.
- **Q2-2 (Waiting) — CHỐT (a) 2026-12-08: tick sẵn.** dòng build PROD có quyền null thì vẫn chọn được. Khi bấm «chọn tất cả», dòng đó có được tick sẵn không?
- **Q2-3 (Argo) — CHỐT (a) 2026-12-08: không có cột quyền, lý do cạnh nút.** prototype có cột quyền trong bảng app. Plan bỏ cột này, chỉ để dòng lý do cạnh nút, để giữ lưới 8 cột. Có giữ cột không?
- **Q2-4 (Secrets) — CHỐT b2 2026-12-08: bỏ chặn chép/gợi ý value PROD; chỉ giữ che mặc định + Show. AC-385 viết lại (PRD), plan Secrets mục AC-385 không còn đúng.** ở ngăn kéo Keys, field bí mật PROD sau khi Show có được Copy value ra clipboard không? AC-385 đang ghi là không.
- **Q2-5 (Secrets) — CHỐT (a) 2026-12-08: giữ «skipped: same value already»; AC-394 thêm route so value ở cầu (value không về trang).** Fill ở PROD có bỏ nhánh «skipped: same value already» không? Giữ nhánh này thì cầu phải thêm một route so value.

## 7. Chữ ký đã vào nhánh (chép vào lời giao các AC sau)
- **AC-355 (edee3cb):** `nguon.aws.sso.session_ok(session) -> (bool, int|None)`. Cache còn hạn trả `(True, phút)`; cache có refreshToken, hoặc quá hạn mà sts rc=0, trả `(True, None)`; còn lại `(False, None)`. Thêm `sts(profile, fresh=False) -> {rc, arn, account, luc}` (nhớ 60 s) và `forget(profile=None)`.
- **AC-364 (bc2c589):** `from cau import prod_access`.
  - `register(nguon, fn, nen=True, quen=None)`. Nguồn lạ thì ném ValueError. Đăng ký lại cùng nguồn thì thay bản cũ.
  - `view(ws, fresh=False) -> {ds, san_sang, tong, dau}`. Dòng quá hạn có `kiem_lai: True`. Riêng Keycloak (`nen=False`) không gắn `kiem_lai`; chủ API tự lo hạn bằng `put` hay `forget`.
  - `one(ws, nguon, fresh=False, wait=False)`.
  - `put(ws, nguon, row)`: trả dòng đã chuẩn hoá và bỏ lượt kiểm đang chạy.
  - `forget(nguon=None, ws=None)`: gọi `quen()`.
  - `peek(nguon=None, ws=None)`: có `nguon` thì trả dòng hay None, không có thì trả `{nguon: dòng|None}`.
  - `dung(ws, nguon) -> bool`.
  - Mỗi dòng chỉ có các khoá `KHOA = nguon, trang_thai, ma, ly_do, danh_tinh, sua, luc`.
  - `POST /setup/prod/kiem {nguon}` chỉ kiểm lại nguồn đó.

## Sửa sau Q1-11 của PRD tăng tốc Nhóm 2 (2026-12-10)
- Authority chọn «b, lưu ở cầu 10 phút»: AC-374 **không** đọc quyền submit PROD trong lượt đọc 25 s của Waiting. Quyền submit PROD đệm ở cầu 10 phút, khoá là id user Jenkins (không phải token, D-111 của PRD tăng tốc); POST Approve/Reject kiểm lại lúc gửi. Xem `../prd-jig-tang-toc-2026-12-10/prd.md` (worktree jig-app-tang-toc-2) D-112, Q1-11. Plan jig-svc-jenkins cho AC-374 lập lại theo điểm này khi giao LÀM.

## Duyệt plan AC-374 theo D-112 (2026-12-13)
- Authority duyệt `plan/jig-svc-jenkins-ac374-d112.md` cùng 5 mặc định: Q-374-1 bỏ ràng buộc AC-506 trước AC-374; Q-374-2 build PROD chưa có quyền trong đệm hiện null «not checked» và tích sẵn (Q-P1); Q-374-3 quyền theo job ở màn Jenkins cũng đệm, kiểm nền theo D-112; Q-374-4 làm 374c ngay, không đợi AC-507; Q-374-5 quá 10 phút chưa kiểm lại được thì về null.
- AC-375 bỏ AC-374 khỏi `after`, test riêng `man/jenkins/tests/jenkins_ghi_prod.py`; làm trước. Thứ tự: AC-375 → 374a → 374b → 374c ∥ 374d → AC cho bỏ `board.learned`.
- Đánh mã: 374a = **AC-602**, 374b = **AC-603**, 374c = **AC-604**, 374d = **AC-605**, AC của cho bỏ `board.learned` (§2.3) = **AC-606**. Mọi AC này kế thừa `after` AC-374 cũ; AC-374 thành mục cha, đóng khi AC-602..606 xong.

## Gỡ Fetch cũ /sm/fetch (2026-12-13)
Plan: `plan/go-sm-fetch-jig-svc-{secret,loi,setup}.md`. Authority duyệt 13/12: thứ tự AC-618 (loi, M) → AC-619 (secret, M) → AC-620 (loi, S); AC-621 (setup, S) cùng hay ngay sau AC-619. Sáu mặc định: Q-1 gỡ `matrix.note_fetched`; Q-2 chấp nhận Fetch mới luôn tạo `.backup-` (bỏ ca «không xoay» AC-210); Q-3 giữ `/sm/do`, `/sm/day-lap`, `/sm/sso`, `/sm/tep`, xét đợt sau; Q-4 AC-617 giữ mã, chấm lại trên Fetch mới; QL-1 bật lại `lich_su` trong AC-618 (đỏ thì dừng, báo); QL-2 `e2e_prod_kho.py` đổi sang `/sm/day-thu` trong AC-618. Vòng e2e ở TEST chạy sau cả bốn AC; thêm AC-204 vào `plan/e2e-ac391.md`.
