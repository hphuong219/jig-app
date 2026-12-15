# Giả lập (Argo giả, cầu giả, DOM giả) — màn Argo

## Argo giả cho e2e
- 2026-12-02 [AC-323] argo_xoa.py giả dựng lại RS (do_DELETE kind ReplicaSet + old_ref); argo_cau_midnight.py có do_POST (sync nhận 200).
- 2026-12-02 [AC-324] Cờ $W/co/khong-ready-<app> (bộ lái «co») → pod RS mới CrashLoopBackOff, cầu dừng nhanh «A new pod crashed.».
- 2026-12-02 [AC-324] e2e lô: app 1 = order-svc (cờ khong-ready-sit-pay-order-svc), app 2 = ledger.
- 2026-12-02 [AC-324] App 1 KHÔNG được là ledger: kiểm AC-328 cấm mọi lệnh ghi tới ledger sau Hard refresh.
- 2026-12-02 [AC-324] .sh: 7 DELETE đầu của việc một app; phần SAU chỉ «ReplicaSet order-svc-7f9c 200;».
- 2026-12-02 [AC-326] do_POST …/sync trả Synced, startedAt = bây giờ; cờ $W/co/lech-<app> = OutOfSync tới khi sync.
- 2026-12-02 [AC-326] KB.lo326 chạy cuối (sau lo324), lô Sync order-svc + web; khối e2e AC-323 làm chung KB.lo326.
- 2026-12-02 [AC-328] e2e_argo_midnight_gia.py chỉ ghi q vào argo.jsonl khi tra(..., q) truyền q (GET app đơn trước AC-328 không truyền).
- 2026-12-02 [AC-328] GOI của argo_cau_midnight.py có phần tử thứ 4 = query thô.

## Cầu giả nhiều Project (Python)
- 2026-12-02 [AC-323] `du_an.write({"dang": CFM, "ds": [{ma, ten, sm_tag, envs, repos:{r:{nhom, jenkins:"X/{env}/r"}}}], "ghi_de": {}})` rồi `with du_an.scope("pa")`.
- 2026-12-02 [AC-323] Repo đặt tên riêng (lo-a-svc) để regex `^sit-.*<repo>$` không khớp app CFM.
- 2026-12-02 [AC-323] 409 chéo Project thử bằng routes.PLANS[đường]().refusal(ma) (đúng thứ server._foreign_plan gọi).

## DOM giả (argo_lo.test.cjs)
- 2026-12-02 [AC-323] goi[i][3] = header X-Jig-Project; traLoi[p](body, o). GET truyền query vào tra(p, body).
- 2026-12-02 [AC-324] cauXoa()/XONG[mã] điều khiển tiến độ. Rời/vào màn: view.replaceChildren + JIG.screens.argo.render(h, {envs}).
- 2026-12-02 [AC-326] globalThis.baoMac là spy của macNote (argo.js đọc typeof baoMac lúc gọi).
- 2026-12-02 [AC-326] Toast có action không tự tắt → toastCuoi() vẫn đúng; chiTiet() bấm Details rồi đóng hộp.
- 2026-12-02 [AC-327] Nạp ui/chung.js THẬT bằng vm.createContext(window); ctx riêng thì `veThieu()` trần ném lỗi. Xoá window.JIG_CU sau khi nạp.
- 2026-12-02 [AC-327] json() giả phải có clone() cho bọc fetch. Test AC-327 phải ở CUỐI tệp (bọc fetch còn mãi).
