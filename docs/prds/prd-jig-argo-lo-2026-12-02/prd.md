---
title: "Jig: màn Argo chọn nhiều app, chạy action theo lô"
status: đã duyệt Q1, Q2 ngày 2026-12-02, đang làm
created: 2026-12-02
updated: 2026-12-02
---

# PRD: Argo theo lô

> **Đọc nhanh.** **Cho ai:** Persona 1 (DevOps, role ops), phụ là Persona 3 (người duyệt release).
> **Giải quyết:** hôm nay muốn Sync hay Restart 4 service phải mở 4 kế hoạch, gõ tên env 4 lần. Bản này cho chọn nhiều app trên bảng Argo
> rồi chạy Sync, Restart pods, Reload secrets, Hard refresh cho cả lô, một hộp xác nhận.
> **Mã:** FR-216, FR-217, FR-218, AC-319 đến AC-332. **Màn bị chạm:** Argo (`jig-svc-argo`, AC-319..328), Khung app (`jig-svc-vo`, AC-329..332). Setup đã xét: không đổi.

## 1. Yêu cầu gốc
Xem `yeu-cau.md`. Hiện trạng mã: `xet/jig-svc-argo-lan-nhanh.md` (XÉT làn nhanh, cỡ M, chỉ `man/argo/**`).

## 2. Nguyên tắc
- Lô chỉ là việc của trang. Mỗi app vẫn đi đúng đường một app hiện có: mở kế hoạch, gửi kèm `xac_nhan`. Cầu vẫn chốt từng kế hoạch, Activity ghi từng app. **Không có endpoint lô ở cầu.**
- Một lô nằm trong một env (bảng Argo là bảng một env); có thể gồm app của nhiều Project trong cùng workspace.
- Lô ở cụm PROD tối đa 5 app; non-PROD không trần (Q-1, chốt 02/12).

## 3. Yêu cầu

### FR-216: Chọn nhiều app
- Mỗi dòng có ô chọn; đầu bảng có ô chọn tất cả, chỉ chọn **dòng đang hiện** theo bộ lọc (ô tóm tắt, Backend/Web, tìm). Phím `x` chọn dòng đang trỏ.
- Chọn được xuyên Project trong workspace (chế độ nhiều Project). Đổi env: bỏ hết lựa chọn. Refresh hay đổi bộ lọc: bỏ app không còn trong bảng.
- Env PROD, quá 5 app: ô chọn thứ 6 không tích được, kèm lời «Up to 5 apps per batch on PROD». Non-PROD không trần. Ở PROD khi đang hiện quá 5 dòng, ô chọn tất cả tắt kèm lời «Filter to 5 or fewer apps on PROD».
- Có ≥1 app chọn thì hiện thanh: «n selected · Sync k · Restart pods k · Reload secrets k · Hard refresh k · Clear». Mỗi nút đếm app **đủ điều kiện**; 0 thì nút tắt kèm lý do (title).
  - Sync: khác Synced, không đang chạy việc.
  - Restart pods: có pod, không đang chạy việc.
  - Reload secrets: không bị chặn Reload (`noReload` rỗng). App có nhiều Secret do ExternalSecret sinh: không đủ điều kiện, lý do «multiple ExternalSecret Secrets, use Why? on this app».
  - Hard refresh: mọi app không đang chạy việc.

### FR-217: Chạy theo lô
- **Hard refresh** là action mới, có cả trên một app (menu More) lẫn theo lô: Argo so lại Git và cụm (`refresh=hard`), không ghi gì vào cụm. Không gõ tên env (Q-3). Chạy song song tối đa 3. Đường mới `POST /argo/lam-moi` (`man/argo/cau/`), **không có kế hoạch**, không đăng ký vào PLANS/PLAN_ENV (nếu đăng ký, cầu tự đòi gõ env và phiên PROD ở PREPROD/PROD, trái Q-3) — xét Setup 02/12.
- **Xác nhận một lần** cho Sync, Restart pods, Reload secrets: mở kế hoạch của mọi app chọn (chỉ đọc, song song tối đa 4); một hộp liệt kê từng app (Sync: tag → revision; Restart/Reload: số pod, cảnh báo khi 1 pod là có downtime) và app bị loại kèm lý do; gõ tên env (Q-2). Cancel thì không có POST ghi nào.
- **Sync:** song song tối đa 3; một app lỗi không dừng app khác.
- **Restart pods, Reload secrets:** tuần tự; app sau chỉ bắt đầu khi app trước Ready. Một app hỏng (lỗi hay quá hạn chờ Ready) thì dừng lô; app còn lại báo «not started».
- **Kế hoạch hết hạn giữa lô** (TTL 10 phút): tới lượt app nào hết hạn thì mở lại kế hoạch của app đó; tên env **và revision** (với Sync) vẫn khớp hộp đã duyệt thì chạy, lệch thì bỏ qua và báo «skipped: plan changed». Không gửi mã đã hết hạn, không hỏi lại.
- **PROD:** cho chạy lô; hộp có khung đỏ theo **cụm** PROD (`gate_cluster`, gồm PREPROD khi Setup chọn «PREPROD uses PROD»); cần phiên PROD như một app. Phiên PROD hết giữa lô (cầu trả `can_phien_prod`) thì dừng lô, app còn lại không gửi, báo «not started».
- **Đang chạy lô:** không đổi được env (`pick` bị `busy()` chặn sẵn, `ui/jig.js:182`); `busy()` (`argo.js:78`) phải đúng suốt lô, kể cả lúc chuyển app và lúc mở kế hoạch. Rời màn Argo: lô vẫn chạy tới hết theo đúng luật dừng, tiến độ xem được ở toast. Thoát app: app chưa bắt đầu không chạy.
- **Kết quả:** tiến độ trên từng dòng như nay; cuối lô một toast tổng «x ok, y failed, z skipped, w not started» và báo macOS; bấm vào toast xem từng app.

### FR-218: Khung app đỡ lô (jig-svc-vo, `ui/**`)
- Bị từ chối vì hết phiên PROD thì trang Midnight hiện **một** toast lỗi có nút «Sign in to PROD…» (hôm nay Argo im lặng, `argo.js:465,471,542,556`).
- Đang bận (lô chạy) thì không tính là nghỉ trên PROD: không tự về env thấp, không toast lặp mỗi 30 giây.
- `JIG.toast` có nút và giữ tới khi bấm (toast tổng của lô, toast PROD).
- `.check:disabled` trong design system; thanh chọn nhiều dùng lớp chung `.selbar` lấy token của `.ch-bar` (Waiting).

## 4. AC (mỗi AC một falsifier)
| AC | Điều phải đúng | Cách làm nó sai (falsifier) |
|---|---|---|
| AC-319 | Ô chọn mỗi dòng; chọn tất cả chỉ lấy dòng đang hiện | Lọc Degraded (2 dòng) rồi chọn tất cả → thanh phải báo 2 selected; đổi env → 0 selected |
| AC-320 | Trần 5 app một lô ở PROD, non-PROD không trần | PROD: chọn 6 → ô thứ 6 không tích, thanh vẫn 5 selected; SIT: chọn tất cả 12 dòng → 12 selected |
| AC-321 | Thanh đếm đúng app đủ điều kiện, nút 0 tắt kèm lý do | 3 app, 1 Synced → «Sync 2»; app đang chạy việc không được đếm; app nhiều ExternalSecret không được đếm ở Reload |
| AC-322 | Một hộp xác nhận cho cả lô, Cancel không ghi | DOM giả: chọn 3, Cancel → 0 lần gọi `/argo/sync`, `/argo/xoa`; gõ sai env → nút chạy tắt |
| AC-323 | Cầu vẫn chốt từng app | Test cầu: lô 3 app → 3 POST, mỗi POST một mã kế hoạch riêng, 3 dòng Activity; gửi lại một mã → bị từ chối; kế hoạch lệch env so với chữ đã gõ → cầu từ chối, không có lệnh ghi nào; lô xuyên 2 Project → mỗi POST gửi trong phạm vi Project của kế hoạch, không có 409 `_foreign_plan` |
| AC-324 | Restart/Reload tuần tự, dừng khi một app hỏng; đổi env giữa lô không làm lô dừng hay chạy lệch | Argo giả: app 2 không Ready → không có POST `/argo/xoa` của app 3 (POST `/argo/xoa/mo` lúc mở hộp là hợp lệ), báo «not started»; đổi env khi đang chạy app 1 hay đang mở kế hoạch app 2 → bị chặn, lô chạy tiếp |
| AC-325 | Kế hoạch hết hạn được mở lại, so cả env và revision | Test cầu: phản hồi `mo` có `han`. Test trang (cầu giả trả `han:1`): lô 2 app → app 2 mở lại kế hoạch rồi chạy, hay báo skipped; không gửi mã hết hạn; mở lại thấy revision khác hộp đã duyệt → skipped, không có POST ghi |
| AC-326 | Sync lô song song tối đa 3, toast đếm đúng | 5 app → không lúc nào quá 3 POST `/argo/sync` đang chờ; toast đếm đúng ok/failed |
| AC-327 | Cụm PROD (theo `gate_cluster`, gồm PREPROD khi «PREPROD uses PROD») cần phiên PROD; hết phiên giữa lô thì app đang chạy chạy xong, app sau dừng | Hết phiên sau app 1 → app 2.. không có POST ghi tới cầu, báo «not started»; Sync song song hết phiên → đúng một toast «Sign in to PROD…», không phải 0 hay 3; Sync song song: app đã gửi trước lúc hết phiên vẫn chạy tới xong |
| AC-328 | Hard refresh một app và theo lô, không ghi cụm, không gõ env | Menu More có 8 mục. Gọi Hard refresh 4 app → không quá 3 yêu cầu đang chờ; không có lệnh ghi nào tới Argo ngoài `refresh=hard`; không hộp gõ env |
| AC-329 | Hết phiên PROD: đúng một toast «Sign in to PROD…» (`ui/chung.js:223-225`) | 3 POST cùng lúc bị từ chối → đúng 1 toast; trang form cũ vẫn chỉ 1 `.pp-nut` |
| AC-330 | Đang bận không tính là nghỉ trên PROD (`ui/chung.js:230-232`) | Đang bận qua 16 phút → không đổi env, không toast; hết bận 15 phút mới về env thấp |
| AC-331 | `JIG.toast` nhận `{action, ms}` (`ui/jig.js:213`) | Toast có action không tự tắt sau thời hạn mặc định; bấm nút thì gọi action rồi tắt |
| AC-332 | `.check:disabled` và `.selbar` trong `ui/ui.css` theo token | Ô thứ 6 ở PROD khác màu ô bật (đo computed style); `.selbar` không có màu ngoài token |

## 5. Lệch prototype
Thêm cột ô chọn và thanh action là lệch prototype Midnight (ghi M-A12 trong đầu `argo.js`). Đo 1:1 cần trạng thái mới trong `trang_thai.cjs`. Authority chấp nhận (Q-4, 02/12), kèm điều kiện: ô chọn, thanh action, hộp xác nhận lô, toast tổng **theo design system** (token, thành phần, trạng thái có sẵn), không tự đặt màu hay kiểu mới.

## 6. Câu hỏi đã chốt (Authority, 02/12)
- **Q-1.** Trần 5 app chỉ áp cho PROD; non-PROD chạy nhiều cũng được.
- **Q-2.** Gõ tên env một lần cho cả lô; cầu vẫn kiểm `xac_nhan` từng app.
- **Q-3.** Hard refresh không gõ env. *Đính chính sau xét Argo:* token Argo PROD chỉ có trong phiên PROD (`cau/prod_session.py:121-125`), nên Hard refresh trên cụm PROD vẫn cần phiên PROD (để đọc, không phải cổng ghi).
- **Q-4.** Chấp nhận lệch M-A12; thiết kế theo design system.

## 7. Câu hỏi chốt thêm (02/12)
- **Q-5.** Hard refresh **không** ghi Activity.
- **Q2-a.** Trần 5 app chỉ tính env PROD, không tính PREPROD.

## 8. Rủi ro (cho Plan)
- Mở 4 kế hoạch song song khi đệm danh sách app còn lạnh chạy 4 tiến trình đọc mọi env (hạn 90 giây mỗi cái; `runner.memo` không gộp lời gọi đồng thời). Sửa ở `argo.py` hay ở trang, không chạm lõi.
- Quyền `applications, get` đủ cho `refresh=hard` theo mã Argo CD, chưa thử trên Argo thật: bước LÀM AC-328 thử một lần trên SIT.

## Luật đo áp cho đợt
- `P-FIT-J-DO`: mỗi AC-319..332 có receipt trỏ tệp test thật, chấm đúng mã AC; kiểm không được là chuỗi «… in PAGE». Đợt này AC-322, AC-323, AC-325 gắn mã vào tests/argo_sync.py, tests/argo_xoa.py để qua luật.
