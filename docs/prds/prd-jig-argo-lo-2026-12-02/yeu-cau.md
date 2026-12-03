# Yêu cầu gốc (2026-12-02)

Authority: «Thêm tính năng ở màn argo. cho chọn multi service rồi có thể action các service đã chọn»

Đã chốt sau XÉT làn nhanh (xem `xet/jig-svc-argo-lan-nhanh.md`):
1. Action theo lô: Sync, Restart pods, Reload secrets, thêm Hard refresh. Không theo lô: Delete pod, Delete Secret only, Restart one by one, logs, links, Ask Claude.
2. Cho chạy lô trên PROD; tối đa 5 app một lô.
3. Restart/Reload tuần tự, dừng cả lô khi một app lỗi; Sync song song tối đa 3.
4. (chờ chốt) Gõ tên env xác nhận: một lần cho mỗi env có mặt trong lô, hay từng app.
5. App có nhiều Secret do ExternalSecret sinh: bỏ qua và báo, không hỏi.
6. Cho chọn xuyên nhiều Project trong cùng workspace.
