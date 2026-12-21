- 2026-12-21 [2.4.4] XÉT tình trạng QC 2.4.4 (chỉ đọc). Kết luận: chưa sẵn sàng. Thiếu: shield check trên cây d7226bb, test + đơn vị AC-720,
  sm_xuat_nen ca (e) chưa quét xuat_nen.py, e2e_gop_cau.sh chưa có probe (AC-516), e2e Mac (AC-501, AC-717, Git/Argo/Setup/Secrets/Waiting) chưa có bằng chứng.
  Bằng chứng hiện có: qc/thoi-gian-test-lead.tsv (27 tệp xanh, 230 s, lead tự chạy, không phải QC).
- 2026-12-21 [2.4.4] KIỂM AC-720 (test mới argo_cani.py) + sửa ca (e) AC-703: cả hai ĐẠT, falsifier trên bản archive. Ghi qc/AC-720.md, qc/AC-703.md, mở docs/qc/ban-do-test.md.
  Còn: lead dán unit AC-720; probe e2e_gop_cau.sh (AC-516); e2e Mac; rồi CHẠY CHECK.
