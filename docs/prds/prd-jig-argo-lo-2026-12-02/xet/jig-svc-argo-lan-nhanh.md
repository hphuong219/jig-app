# XÉT (làn nhanh) — Argo: chọn nhiều service rồi action theo lô
Mã đọc ở worktree factory-agent-jig-sua/cfm-devops-console (jig-2.0.1 + 11f3c64). Không gọi Argo, không sửa mã.

## Hiện trạng
- Bảng một env: man/argo/trang/argo.js:164-200 (rowHtml). Không có ô chọn; chỉ có `st.sel` = dòng đang trỏ bằng phím (argo.js:80, 942-948).
- Action trên một dòng (argo.js:189-194) và menu More (argo.js:610-619):
  Sync (chỉ hiện khi khác Synced), Reload secrets (`nap`), Restart pods (`rs` = xoá ReplicaSet, có downtime), Service links, Pod logs, Why?, Ask Claude, Open in Argo.
  Trong Why? (argo.js:655-699): Delete pod, Delete Secret only (`secret`), Restart one by one (`restart`).
  KHÔNG có Refresh/Hard refresh từng app, KHÔNG có Delete app (Jig không xoá app, argo.py:21). Nút Refresh đầu trang chỉ đọc lại bảng.
- Sync: POST /argo/sync/mo (argo.py:111 sync_plan, chỉ đọc, Argo so lại Git, mã kế hoạch 10 phút) → JIG.confirm gõ tên env (argo.js:550) → POST /argo/sync (argo.py:139 sync_run: so xac_nhan == env, gate_cluster PROD, một kế hoạch một lần) → trang hỏi /argo/sync?app= tới 5 phút (argo.js:557-575).
- Reload/Restart/Delete: POST /argo/xoa/mo (argo_xoa.py:43 open_plan: why + can-i + skill delete không --yes) → JIG.confirm gõ env → POST /argo/xoa (argo_xoa.py:116 run: kiểm lại tên, chạy nền) → /argo/xoa/tien-do. Một việc mỗi app (argo_xoa.py:139 `running`), không giới hạn giữa các app.
- Cổng: gõ tên env ở MỌI env cho /argo/sync và /argo/xoa (cau/confirm.py:26 TYPE_ALWAYS, chủ jig-svc-setup); không hỏi mã (Q-M2); ghi cụm PROD cần phiên PROD (cau/prod_session.py:297 gate_cluster, chủ jig-svc-setup), server chốt lại theo env của kế hoạch (cau/server.py:59 _plan_env qua PLANS/PLAN_ENV ở man/argo/cau/__init__.py:51-52).
- Cầu KHÔNG có endpoint theo lô. Mỗi app một kế hoạch, một lần gửi.
- Tiền lệ chọn nhiều trong Jig: Waiting (man/cho/trang/cho.js:345, 429-432 ô chọn tất cả + «Approve n selected», lớp `.check`), Jenkins Replay selected (man/jenkins/trang/jenkins.js:327-328). Không có thành phần dùng chung trong ui/jig.js; mỗi màn tự vẽ, dùng lớp chung `.check`.

## Đề xuất phạm vi
Cho chạy theo lô: Sync, Restart pods (ReplicaSet), Reload secrets.
Không cho theo lô: Delete pod, Delete Secret only, Restart one by one (gắn một pod/Secret cụ thể, mở từ Why?), Pod logs, Links, Ask Claude, Open in Argo.
Cách làm không chạm lõi: lô chỉ ở trang; mỗi app vẫn đi đúng đường hiện có (mo → gửi với xac_nhan), server vẫn chốt từng kế hoạch, Activity ghi từng app như nay.
- Chọn: cột ô chọn đầu dòng + ô chọn tất cả ở đầu bảng = mọi dòng ĐANG HIỆN theo bộ lọc (ô tóm tắt, Backend/Web, tìm). Đổi env/Project/Refresh: bỏ dòng không còn trong bảng khỏi lựa chọn. Phím x chọn dòng trỏ (tuỳ).
- Thanh action hiện khi có ≥1 dòng chọn: «n selected · Sync n · Restart pods n · Reload secrets n · Clear». Nút đếm chỉ app đủ điều kiện (Sync: khác Synced, không bận; Restart: có pod, không bận; Reload: noReload rỗng).
- Xác nhận MỘT lần: mở kế hoạch của mọi app chọn (chỉ đọc, song song tối đa 4), hộp liệt kê từng app (Sync: tag → revision; Restart/Reload: số pod, cảnh báo 1 pod) + app bị loại kèm lý do; gõ tên env một lần.
- Chạy: Restart/Reload TUẦN TỰ (app kế chỉ bắt đầu khi app trước Ready) để không sập nhiều service cùng lúc; dừng lô khi một app hỏng (còn lại báo «not started»). Sync song song tối đa 3, không dừng khi một app lỗi.
  Bẫy: kế hoạch hết hạn sau 10 phút (argo.py:61 SYNC_TTL, argo_xoa.py:23 PLAN_TTL) → lô Restart dài sẽ hết hạn giữa chừng. Cách: hộp xác nhận dựng từ kế hoạch mở lúc đó; tới lượt app nào hết hạn thì mở lại kế hoạch cho app đó và chạy nếu tên vẫn khớp, lệch thì bỏ qua và báo (không hỏi lại).
- Kết quả: tiến độ trên từng dòng như nay (JOBS), cuối lô một toast tổng «x ok, y failed, z skipped» + báo macOS; bấm xem từng app.
- PROD: hiện khung đỏ trong hộp; phiên PROD hết giữa lô → dừng lô (can_phien_prod), báo còn lại chưa chạy.

## AC đề xuất (falsifier)
AC-1 Chọn: ô chọn mỗi dòng, ô chọn tất cả chỉ chọn dòng đang hiện theo bộ lọc. Falsifier: lọc Degraded (2 dòng) rồi chọn tất cả → thanh báo 2 selected, không phải tổng số dòng; đổi env → 0 selected.
AC-2 Thanh action đếm đúng app đủ điều kiện, nút tắt kèm lý do khi 0. Falsifier: chọn 3 app trong đó 1 Synced → nút «Sync 2»; app đang chạy việc không được đếm.
AC-3 Một hộp xác nhận cho cả lô, gõ tên env một lần, liệt kê từng app và app bị loại kèm lý do; Cancel không gửi POST ghi nào. Falsifier (DOM giả): chọn 3, Cancel → 0 lần gọi /argo/sync hay /argo/xoa; gõ sai env → nút tắt.
AC-4 Server vẫn chốt từng app: mỗi app một POST /argo/sync hay /argo/xoa mang mã kế hoạch riêng, Activity có một dòng mỗi app. Falsifier (test cầu): lô 3 app → 3 dòng argo-sync trong Activity; gửi một mã hai lần → lần hai bị từ chối.
AC-5 Restart/Reload theo lô tuần tự, dừng khi một app hỏng. Falsifier (Argo giả): app 2 không Ready → app 3 không có lệnh xoá nào, báo «not started».
AC-6 Kế hoạch hết hạn giữa lô được mở lại, không gửi mã hết hạn. Falsifier: TTL test = 1 giây, lô 2 app → app 2 vẫn chạy (mở lại) hoặc báo skipped, không có lỗi «expired».
AC-7 Sync theo lô song song tối đa 3, kết quả từng app. Falsifier: 5 app → không bao giờ quá 3 POST /argo/sync đang chờ; toast tổng đếm đúng ok/failed.
AC-8 PROD: lô ở cụm PROD cần phiên PROD; phiên hết giữa lô thì dừng, app còn lại không gửi. Falsifier: hết phiên sau app 1 → app 2.. không có POST ghi tới cầu (hay cầu trả can_phien_prod và lô dừng).

## Cỡ
M nếu chỉ trang (argo.js ~+180 dòng, argo.css cột ô chọn và thanh, argo_midnight.test.cjs, trạng thái đo mới trong trang_thai.cjs, e2e_argo_midnight_wk.js). Chỉ đụng man/argo/**.
L nếu muốn endpoint lô ở cầu (POST /argo/lo: một mã kế hoạch cho cả lô) — khi đó phải thêm đường vào cau/confirm.py TYPE_ALWAYS (jig-svc-setup) → chạm chủ khác. Đề xuất KHÔNG làm cách này.

## Chạm chủ khác / lõi / stack
- Cách trang-only: không chạm lõi, không chạm chủ khác, không đổi stack.
- Lệch prototype: thêm cột ô chọn + thanh action → ghi thêm M-A12 trong đầu argo.js; đo 1:1 (do-1-1) cần trạng thái mới; cần người dùng/Authority chấp nhận lệch.
- Tuỳ chọn: nếu muốn thanh chọn-nhiều dùng chung cho mọi màn (Waiting, Jenkins, Argo) thì là việc của jig-svc-vo (ui/jig.js) — không cần cho bản này.

## Câu hỏi cần chốt
1. Action nào theo lô: Sync / Restart pods (downtime) / Reload secrets? Có cần thêm «Hard refresh» (Argo so lại Git, không ghi) không — hiện chưa có trên một app.
2. Có cho lô trên PROD (cụm PROD) không, hay chỉ non-PROD? Nếu có: giới hạn số app một lô trên PROD (vd ≤5)?
3. Restart/Reload: tuần tự và dừng khi lỗi (đề xuất) hay song song? Sync: song song 3 hay tuần tự?
4. Một lần gõ tên env cho cả lô có đủ không (cầu vẫn chốt từng app)?
5. App có nhiều Secret do ExternalSecret sinh: trong lô thì bỏ qua và báo (đề xuất) hay hỏi chọn từng app?
6. Chọn xuyên nhiều Project trong workspace (D.multi) có cho không? (Đề xuất: có, cùng env.)
