# Nhật ký thô — chưa xếp
- 2026-12-21 [AC-516] e2e gộp (tests/e2e_gop_cau.sh, chủ jenkins) không có aws-config → sm_ds.probe không mở tiến trình; nhánh locate ở đó vẫn cần cho /sm/do
- 2026-12-21 ../shield/chu.py không có trên Mac; tra chủ tệp thẳng trong .shield/chu.toml
- 2026-12-21 [review 2.4.4] single-flight: luôn kiểm lượt chủ ném ngoại lệ có gỡ khỏi bảng bay không (sso._sts_bay không gỡ → S-2)
- 2026-12-21 [review 2.4.4] runner.memo(new) vẫn gộp lượt đang chạy: Refresh Secrets có thể nhận doc null từ đệm ARN (S-3)
- 2026-12-21 [AC-732] LÀM xong (đã gộp về release/2.4.4 bởi lead), chờ QC và đo (b) trên Mac thật.
- 2026-12-21 [AC-733] runner sau AC-730: delete_buffer khoá thường vẫn qua _Memory.pop → _bump cả khi vắng; starts/every bump theo mẫu (_tien_to). Dùng để tách Refresh khỏi lượt đang bay.
