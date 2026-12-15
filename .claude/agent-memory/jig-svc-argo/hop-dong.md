# Hợp đồng với chủ khác — màn Argo

## Với lõi và Setup
- 2026-12-02 Đường ghi mới CẦN gõ env phải khai ở cau/confirm.py TYPE_ALWAYS (jig-svc-setup).
- 2026-12-02 Đường ghi không gõ env (vd Hard refresh) chỉ cần ROUTES+SCOPE ở man/argo/cau/__init__.py; routes.py tự gom.
- 2026-12-08 [AC-378] PLAN_ENV (man/argo/cau/__init__.py) trả env gõ của kế hoạch cho server; PREPROD-cụm-PROD gõ «PROD». PLANS giữ cho 409.
- 2026-12-08 [AC-379] prod_ready(ws) ở nguon/argo/cum.py chạy con `argo_token.py san-sang prod` (token không vào cầu).
- 2026-12-08 [AC-379] Đăng ký prod_access.register("argo", …) cuối cum.py; trang đọc src qua /argo/bang, /argo/quyen, không route riêng.
- 2026-12-08 [AC-379] Không thêm cột quyền: lưới bảng giữ 8 cột.

## Với vỏ (jig-svc-vo)
- 2026-12-02 Activity chỉ hiện thao_tac có trong cau/activity.py STATUS_KIND + nhãn ở shell.html HD_TT và jenkins.js TT.
- 2026-12-02 Vì vậy action mới vào Activity là chạm 2 chủ khác (vo, jenkins).
- 2026-12-02 [AC-322, AC-330] busy() khác rỗng từ trước POST /mo đầu tới sau toast tổng (cờ module LO.dang).

## Với lead (miễn trừ đo 1:1)
- 2026-12-02 [AC-321] Nhãn mới trên thanh chọn (nút, data-tip) phải vào regex M-A12 ở tests/proto/mien_tru.json.
- 2026-12-02 [AC-321] Lead thêm mien_tru.json vào scope, chủ màn sửa regex. Thử offline: chép so.py, patch exemptions(), chạy trên build/do-1-1/argo/*.json.

## Trong màn, giữa các AC lô (JIG.argo.*)
- 2026-12-02 [AC-328] JIG.argo.pool(n, xs, f): lỗi một việc thành {loi:'mang'}.
- 2026-12-02 [AC-328] JIG.argo.hardRefreshMany(apps) → {ok, loi, kq}, gán trong render, KHÔNG toast từng app; JOBS kind 'hard' chỉ vẽ badge.
- 2026-12-02 [AC-322] batch(kind, xs) mở kế hoạch (đầu một mình, rồi pool 4); OK thì LO.ds = [{key, a, k}] rồi runBatch(kind, plans, E). (thay bản 02-12)
- 2026-12-02 [AC-322] Cancel, can_phien_prod, 0 app: LO.dang=false trong finally.
- 2026-12-02 [AC-325] JIG.argo.freshPlan(kind, x, E, force) → {k} | {kq:'bo'|'phien'|'loi', note}; gọi trước MỖI POST /argo/sync của lô.
- 2026-12-02 [AC-325] planExpired(r) thì gọi lại freshPlan force=true MỘT lần. Lệch = tt 'bo' (Skipped, không dừng lô).
- 2026-12-02 [AC-325] Kế hoạch phải có k._luc (stamp() trong batch); planOld chừa min(30 s, 10% han).
- 2026-12-02 [AC-326] Toast tổng (Sync/Restart/Reload, KHÔNG Hard refresh): «<Sync|Restart pods|Reload secrets> of N apps on E: x ok, y failed, z skipped, w not started.»
- 2026-12-02 [AC-326] Toast tổng có action Details (hộp [data-lo-kq] > li: tên, badge, note); macNote(head, tổng + app hỏng đầu) luôn gọi.
- 2026-12-02 [AC-327] Sync lô hết phiên: app chưa gửi → 'khong' (Not started), app đã gửi theo watch tới xong. Restart/Reload: 'phien' → loi, dừng.
- 2026-12-15 [AC-677] Tuyết đọng Frost Vòng 2 (canvas shell ≤24 px, z 2 trên iframe): .ag-jump (~54 px từ đáy) không bị che; chỗ đụng là .ag-lg-foot (16–34 px). Đề xuất: argo.css tự nâng padding đáy drawer-body lên 32 px theo lớp html (jig-trong+frost+jig-tuyet-dong, trừ data-troi/calm/tuyet-tat/reduced-motion) — phải khớp luật ẩn .fr-dong ở shell.html; vo đổi điều kiện thì Argo đổi theo. XÉT: docs/prds/prd-jig-frost-tuyet-dong-2026-12-15/xet/jig-svc-argo-vong2.md
