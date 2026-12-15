# XÉT PRD chỉ báo tác vụ: màn API (jig-svc-api), 2026-12-10

Worktree `jig-app-chi-bao` (7f9388d), chỉ đọc mã. AC của màn: **AC-482**. Đọc kèm `xet/jig-svc-loi.md` §1.2, §2, §5.1 và `xet/jig-svc-vo.md` §2–§3.

## 1. Thao tác dài của màn API

Màn API **không có `subprocess`** (`rg subprocess|Popen man/api` rỗng), nên không có việc đổi sang `runner.child_run`. Mạng duy nhất là `urllib` **ngay trong cầu**: `man/api/cau/goi_api.py:310` (Keycloak password grant) và `:433` (Send). Cả hai cần `runner.open_url` (AC-475).

| # | Thao tác (nút) | Route | Trang | Cầu | Nhãn đề xuất · `nguon` · `han` | Huỷ được thật? |
|---|---|---|---|---|---|---|
| 1 | Send, request đọc (GET, HEAD, query GQL) | `POST /api/doc` | `api.js:485` | `api.py:91` `api_read` → `goi_api.send` `:384`, urlopen `:433` | «Sending GET <tên>» · `<ENV> API` · 60 | Có (`open_url`: đóng socket) |
| 2 | Send, request ghi (POST/PUT/PATCH/DELETE, mutation) | `POST /api/gui` | `api.js:485`, `:491` (sau hộp xác nhận) | `api.py:83` `api_send` → `send` | «Sending POST <tên>» · `<ENV> API` · 60 | **Chỉ «ngừng chờ» (Q-L2)** khi đã gửi; huỷ thật nếu còn ở bước Keycloak hay chưa `connect` |
| 3 | Lấy token Keycloak (bước ngầm của 1, 2, 4 khi `xac_thuc=kc`) | — (trong `send` `:424`) | — | `get_kc_card` `:293`, urlopen `:310` | không khai riêng; thuộc tác vụ cha | Có. Lời gọi bị huỷ không được tự thử lại (Brute Force Detection), không ghi `kc_card` |
| 4 | Run flow / Run folder / Run collection / Run flow to here, chỉ đọc | `POST /api/luong/doc` | `api.js:550` | `api.py:100` `api_flow_read` → `run_flow` `:501`, vòng `:525` | «Running flow <tên> · k of n» · `<ENV> API` · `min(660, 60·n)` | Có; **lô ở cầu** |
| 5 | Như 4, luồng có ghi | `POST /api/luong` | `api.js:554` | `api.py:79` `api_flow` → `run_flow` | như 4 | Bước đang bay là ghi thì «ngừng chờ»; các bước chưa tới thì không gửi |

`han`: Send có hai lời gọi 30 s nối nhau (Keycloak `:310` + Send `:433`, `TIMEOUT=30` `:28`) và `timeout` của urllib là cho từng thao tác socket, không cho cả lời gọi, nên 60. Luồng tự dừng giữa bước sau `FLOW_SECONDS=600` (`:33`, kiểm ở `:526`), cộng bước cuối ≤ 60 s.

**Không khai** (cục bộ, không chờ hệ ngoài, thường < 1 s): `/api/trang`, `/api/bien`, `/api/mau`, `/api/cai`, `/api/req/luu|xoa`, `/api/bo/xoa`, `/api/chay/xoa`, `/api/nhap` (Postman tới 8 MB, chỉ parse), `/api/nhap-mau`, `GET /ma/nho` trong `guard` (`api.js:452`).

**Không được tính hộp xác nhận vào tác vụ.** `send()` (`api.js:478-492`) và `runFlow()` (`:545-555`) có thể gọi `/api/doc` → cầu trả `can_xn` → mở `guard` (người dùng gõ mã, Touch ID) → gọi `/api/gui`. Nếu bọc cả hàm trong một `JIG.task` thì rail quay và dải «waiting for SIT API · 40 s» hiện trong lúc Jig đang chờ **người dùng**. Phải bọc **từng lượt POST**, không bọc hộp.

Lệnh ghi «chỉ ngừng chờ» (Q-L2): #2 sau khi `connect` xong và #5 với bước ghi đang bay. Câu: «Cancelled. <METHOD> <đường mẫu> was sent to <ENV>; Jig stopped waiting. Check <ENV> before sending it again.» Activity ghi `khong_ro` (đã có đường ở `api.py:71-76` qua `da_gui`).

## 2. AC-482: đúng, đủ, đo được?

Chữ trong PRD (dòng gộp AC-477..484) đúng hướng nhưng **chưa đủ cho API** ở bốn chỗ:

1. **Bọc theo lượt POST, không theo hàm.** Như §1. Thiếu điều này thì falsifier «rail có nhãn đúng» vẫn qua mà màn sai.
2. **Huỷ giữa lúc đọc thân trả về thì urllib KHÔNG ném lỗi.** `socket.shutdown(SHUT_RDWR)` (cách của Lõi, `xet/jig-svc-loi.md` §2) làm `recv` đang chặn trả **EOF**, không phải lỗi:
   - đang chờ dòng trạng thái → `RemoteDisconnected` → urllib `do_open` gói thành `URLError` → rơi vào nhánh `:437` «Could not connect: …», không phải `:439` như Lõi ghi;
   - đang đọc thân có `Content-Length` → `http.client.IncompleteRead` (không phải `OSError`) → lọt hết `except` của `send` → route ném, trang nhận lỗi chung;
   - đang đọc thân không có `Content-Length` (đọc tới EOF) → `res.read()` trả **thân cụt như thành công**, trang vẽ 200 với nửa JSON.
   Vì vậy `send` phải hỏi `runner.cancelled()` **sau** khối `try` (cả khi không có ngoại lệ), và bắt thêm `runner.Cancelled` và `http.client.HTTPException`. `get_kc_card` (`:313-316`) cũng vậy, kẻo token cụt bị `json.loads` lỗi thành «Could not reach Keycloak.».
3. **Lô ở cầu cần kết quả của cầu, mà thứ tự huỷ của khung đang làm mất nó.** `xet/jig-svc-vo.md` §2 (dòng 54): `jigTaskHuy` gọi `ctrl.abort()` **trước**, rồi mới `POST /tac-vu/huy`. Fetch `/api/luong` bị abort thì trang không bao giờ nhận `{huy, buoc, xong, tong}` mà `run_flow` trả, nên không thể nói «3 of 7 requests ran, 2 wrote data». Send ghi cũng mất `da_gui` (không phân biệt được «chưa gửi gì» với «đã gửi, không rõ»). Xem §4, việc cho vo.
4. **Đếm phần đã xong của luồng phải tách ghi khỏi đọc.** «k of n» của luồng là số bước đã chạy; điều người dùng cần biết khi huỷ là **bao nhiêu request ghi đã ra ngoài**. Cầu trả thêm `ghi_xong` và cờ `khong_ro` cho bước đang bay.

**Chữ AC-482 đề xuất (thay dòng gộp, phần API):**

> **AC-482 (api, FR-265, FR-263).** Send và các kiểu Run flow khai `JIG.task` cho **từng lượt POST** tới `/api/doc`, `/api/gui`, `/api/luong/doc`, `/api/luong`, với nhãn «Sending <METHOD> <tên>» hay «Running flow <tên>», `nguon` «<ENV> API», `han` 60 (Send) và `min(660, 60·n)` (luồng); hộp xác nhận không nằm trong tác vụ. `goi_api` gọi mạng qua `runner.open_url` (`:310`, `:433`). Huỷ:
> - request đọc, hay huỷ trước khi `connect`: kết quả `{huy:true, chua_gui:true}` (hoặc `huy` không có `da_gui`), trang hiện «Cancelled.» (info), không vẽ Response cụt, không đổi chấm của request thành `err`;
> - request ghi đã gửi: `{huy:true, khong_ro:true, da_gui:true}`, trang hiện câu «sent … check <ENV>», Activity có một dòng `api-call` `khong_ro`;
> - luồng: bước chưa tới không gửi; kết quả có `buoc` các bước đã chạy, `xong`, `tong`, `ghi_xong`; thông báo nêu số bước đã chạy và số request ghi đã gửi; bước đang bay là ghi thì ghi rõ «result unknown»;
> - lời gọi Keycloak bị huỷ không ghi `kc_card`, không tự thử lại.

**Falsifier** (unit, server giả `127.0.0.1` trong `man/api/tests/api_cau.py` theo khuôn có sẵn ở `:58`; DOM giả trong `api_trang.test.cjs`; không E2E). Mỗi dòng xảy ra thì AC sai:
1. Server giả gửi header `200` không có `Content-Length`, gửi 10 byte rồi treo; huỷ sau 0,3 s: `send` trả `ok:true` hay có `than`, hoặc chưa trả sau 2 s.
2. Server giả gửi `Content-Length: 1000`, gửi 10 byte rồi treo; huỷ: route ném (HTTP 500) hay kết quả không có `huy:true`.
3. Server giả accept rồi treo trước dòng trạng thái; huỷ: kết quả có `loi` bắt đầu bằng «Could not connect».
4. Request POST, huỷ sau khi server giả đã nhận thân: thiếu `da_gui:true`/`khong_ro:true`, hoặc Activity giả không có dòng `khong_ro`.
5. Huỷ trước (bia mộ), rồi gọi `send` GET hay POST cùng `id`: server giả đếm được accept khác 0.
6. Keycloak giả treo, huỷ: `kc_card` có khoá `(code, env)`, hoặc server Keycloak giả đếm được 2 lần POST token.
7. Luồng 3 bước (GET, POST, GET) trên server giả; bước 2 treo, huỷ: server giả nhận request của bước 3; hoặc kết quả thiếu `xong`, `tong`, `ghi_xong`, hay bước 2 không có `khong_ro`.
8. DOM giả, cầu giả trễ 5 s: rail (hay `jigTasks()`) không có nhãn bắt đầu bằng «Sending GET» / «Running flow»; hoặc `jigTasks()` khác rỗng trong lúc hộp `guard` đang mở.
9. DOM giả: cầu giả trả `{huy:true, khong_ro:true}` cho `/api/gui`: trang có `.callout.err` hay chấm `err`; cầu giả trả `{huy:true, buoc:[…2], xong:2, tong:5, ghi_xong:1}` cho `/api/luong`: thông báo không chứa «2» và «1».

**Cỡ: M** (PRD ghi mỗi màn S). Lý do: ba chỗ `except` cần viết lại trong `goi_api` (`:313-316`, `:435-440`, thêm kiểm sau `:434`), `run_flow` kiểm `cancelled()` mỗi bước và trả thêm khoá, `api.js` bọc 4 lượt POST và hai đường vẽ «Cancelled» (`drawRes`, `drawFlow`), cùng khoảng 9 phép thử mới chia hai tệp. Không có `subprocess` để đổi.

## 3. Phụ thuộc và chồng nhánh

- **Phải sau:** AC-474, AC-475 (Lõi: sổ `id`, `open_url`, `cancelled()`, `Cancelled`) và AC-470, AC-476 (vo: `JIG.task`, `t.post`). Lõi đã ghi «api phải sau AC-475».
- **PRD bỏ phiên PROD (PR #17), AC-387/AC-388 của chính màn này, chưa làm** (`docs/prds/prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-api.md`). Hai AC đó sửa đúng các chỗ AC-482 sửa: `api.py:94-96,103-105` (bỏ `prod_session.gate`), `get_kc_card` (thêm phép kiểm C-PROD-1 gọi Keycloak, đăng ký từ `man/api/cau/__init__.py`), `send()`/`runFlow()` ở `api.js` (tắt Send khi Keycloak chưa sẵn sàng, hộp PROD). **LÀM AC-482 sau khi AC-387/388 vào main**, rồi rebase. Phép kiểm C-PROD-1 cũng là urllib trong cầu: dùng `open_url` luôn; nhãn và Cancel của nó thuộc Setup (AC-483), mã thuộc API.
- **PR #16 (perf):** `43e823d` AC-457 sửa `api.js` `send()` `:502` và `drawRes()` `:515-525` (S.last có `raw`, `html`). AC-482 sửa cùng hai hàm: xung đột chữ nhỏ, rebase được. Không chạm `goi_api.py`.
- **Q-V2:** `busy()` của API (`api.js:695-698`) đã có «a request still running in API» khi `S.sending` hay luồng chạy. Khi `jigDangDo` đếm cả tác vụ thì câu hỏi đổi Project sẽ nêu việc này hai lần. AC-482 bỏ vế đó khỏi `busy()` nếu khung đã gộp tác vụ vào; cần vo xác nhận chữ khung tự sinh.
- **Stack:** không đổi (`http.client`, `urllib` thư viện chuẩn).

## 4. Cần chủ khác

- **jig-svc-vo (AC-476, `ui/jig.js`), bắt buộc cho API và mọi lô ở cầu:** đổi thứ tự huỷ thành `POST /tac-vu/huy` **trước**, giữ fetch của tác vụ tối đa khoảng 3 s để nhận kết quả huỷ của cầu (Lõi hứa ≤ 2 s), quá hạn mới `abort()`. Hoặc thêm `opts.choKetQua:true` cho tác vụ muốn nhận kết quả. Nếu giữ abort-trước thì phần «lô báo phần đã xong» của AC-482 (và của mọi lô chạy ở cầu, như Trigger lô Jenkins) không đo được.
- **jig-svc-loi (AC-475):** ghi trong hợp đồng §5.1 rằng huỷ bằng `shutdown` có thể làm lời gọi **trả về bình thường với thân cụt** (EOF), không chỉ `Cancelled`/`OSError`; nên người gọi phải luôn hỏi `cancelled()` sau lời gọi. Falsifier AC-475 nên thêm ca «thân không có Content-Length». Và: lỗi lúc chờ dòng trạng thái tới tay người gọi là `URLError`, không phải `OSError`.
- **Lead / PRD:** sửa cỡ AC-482 thành M; thay dòng gộp bằng chữ ở §2; FR-265 thêm câu «hộp xác nhận, nhập mã, Touch ID không tính vào tác vụ» (áp cho mọi màn có `guard`).

## 5. Câu hỏi mới

- **Q-API-6 (lead/vo):** chọn «huỷ cầu trước, abort sau ~3 s» hay `opts.choKetQua`? (Đề nghị: làm mặc định cho mọi tác vụ, đơn giản hơn và lợi cho mọi lô ở cầu.)
- **Q-API-7 (Authority, nhỏ):** Cancel một request **đọc** ở PROD/PREPROD có cần ghi Activity không? Đề nghị: không (đọc không vào Activity hôm nay, `api.py:71-76`).
