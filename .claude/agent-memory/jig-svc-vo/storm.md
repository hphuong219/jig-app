# Trang trí ở shell.html: mưa, sét, tuyết

## Mưa và sét (Storm)
- 2026-12-15 Mốc khối để test cắt: mưa = `// AC-656 (theme Storm` tới `// AC-657 (theme Storm`; sét = từ đó tới `const hashMan`. ⟨đọc khung_storm.test⟩
- 2026-12-15 Chèn khối mới sau sét thì mốc cuối của sét đổi, test cắt sai đoạn: báo QC.
- 2026-12-15 [AC-656] Mưa xiên bằng rotate(): mỗi vạch cần ba bản box-shadow (y, y−100, y−200), x 0–118vw. ⟨đọc storm.css⟩
- 2026-12-15 [AC-657] Test cấm `.fr-tuyet` đứng cạnh `.st-mua` hay `.st-set`, quét cả chú thích trong shell.html. ⟨đọc khung_storm.test⟩
- 2026-12-15 [AC-657] Độ sáng sét = opacity khung stSet × hằng của lớp (chớp .12, tia .35); đo theo tích này. ⟨đọc storm.css⟩
- 2026-12-15 [AC-664] jigSetThu() đánh cả ở SSH; bỏ nếu cú trước chưa đủ 2,2 s (bằng animation stSet, đổi thì đổi cả hai). ⟨đọc shell.html⟩ (thay bản 1 s)
- 2026-12-15 Cầu chỉ-đọc không mở phiên SSH: đo .sh-main, .sh-side, .sh-ex thay cho terminal. [?]

## Tuyết đọng (canvas .fr-dong)
- 2026-12-16 Cách chạy ghi ở chú thích khối tuyết trong shell.html và PRD frost-tuyet-dong; số đo ở qa/ac-676.md đến ac-680.md của PRD đó.
- 2026-12-16 [AC-679] requestAnimationFrame chỉ được dùng trong đoạn mốc «AC-679 quét: bắt đầu … hết»; test ghim. ⟨đọc shell.html⟩
- 2026-12-16 [AC-679] Test ghim nguyên chuỗi observer `() => { veNut(); chayDong(); }`: thêm điều kiện thì đặt trong chayDong. [?]
- 2026-12-15 [AC-677] Lớp đọng tối đa 24 px, dựa vào đệm đáy 32 px của .view Frost; đổi đệm đó là che thanh dính đáy của Setup, Git. ⟨đọc shell.html⟩
