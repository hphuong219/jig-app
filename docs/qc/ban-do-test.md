# Bản đồ test (jig-svc-qc)

Mỗi test một dòng: tệp | đảm bảo gì | tầng | thời gian | giả lập. Bản đồ mới mở 2026-12-21, chưa phủ hết; bổ sung dần sau mỗi KIỂM/DUYỆT.
Số giây đo trên Mac của Authority, 2026-12-21.

| Tệp | Đảm bảo | Tầng | Thời gian | Giả lập |
|---|---|---|---|---|
| man/setup/tests/argo_cani.py | AC-720: dán token Argo nonprod ở Setup bỏ đệm can-i ở mọi Project; đường lỗi giữ đệm; _keep_argo_prod, forget argo:* cũng bỏ | check | 0,23 s | vá argo_sso.fetch_json/save, keychain.put/delete; JWT tự dựng |
| man/secret/tests/sm_xuat_nen.py | AC-703: Fetch/Save/Add missing trả khi xuất còn chạy; Cancel không huỷ xuất; lỗi xuất vào nhật ký; (e) không gọi devops_xuat trực tiếp ở mọi man/secret/cau/*.py | check | 0,1 s | export.run_export giả (Event), sm_ds, midnight vá; tests/fake_security.py |
