# Trí nhớ jig-svc-cho (Waiting on me)
- 2026-12-08 [AC-373..375] Đọc Jenkins của Waiting nằm ở nguon/jenkins/waiting_read.py, waiting_src.py, client.py: chủ là jig-svc-jenkins, không phải cho. Mọi đọc quyền hay token PROD phải xin jenkins.
- 2026-12-08 [AC-374] Jenkins input: không có submitter thì cần Job/Build trên job; có submitter thì so tên/nhóm (admin luôn được); abort cũng kiểm như proceed. wfapi/pendingInputActions KHÔNG trả submitter; chưa xác minh API nào trên Jenkins CFM lộ nó (Q-W1).
- 2026-12-08 [AC-373] Waiting không có nút Approve theo dòng: dòng có checkbox, nút Approve/Reject nằm trên thanh lô (cho.js ~341-354). PRD hay viết «Approve của dòng», cần dịch sang checkbox.
- 2026-12-08 [AC-375] Đường 1.22 (/duyet, /duyet/tu-choi, /duyet/nhieu không hanh_dong) không gõ env; bỏ gate phiên ở đó thì PROD chỉ còn mã. Đề xuất chặn PROD ở đường 1.22.
- 2026-12-08 [AC-361] Đề xuất gộp AC-361 vào AC-373, làm AC-359/360 (jenkins) trước. Báo XÉT: docs/prds/prd-jig-bo-phien-prod-2026-12-08/xet/jig-svc-cho.md
- 2026-12-08 [AC-387] tests/prod_session.py (mồ côi) khẳng định gate của approve.answer_build ở :74, :123, :152, :171, :263.
