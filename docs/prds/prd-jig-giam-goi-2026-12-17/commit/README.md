# Gom commit đợt giảm gọi

Authority 2026-12-17: «giữ hook, gom commit về cuối rồi chạy shield check một lần».

- Phiên LÀM **không commit, không `git add`, không `git apply --cached`**, không dùng index tạm. Sửa trong cây làm việc, chạy test hẹp, rồi ghi phiếu ở đây.
- Mỗi AC một phiếu `AC-n.md`:
  - `## Message`: thông điệp commit đầy đủ (dòng đầu `AC-n: …`, thân có số đo, dòng cuối `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`);
  - `## Tệp`: mọi tệp của AC, mỗi dòng một tệp; đánh dấu `(chung)` nếu tệp có dòng của AC hay chủ khác;
  - `## Sau AC trước`: AC trước của cùng chủ còn chưa commit mà AC này sửa đè cùng tệp (lead sẽ gộp commit);
  - với tệp chung: patch chỉ phần của AC, `AC-n-<tên tệp>.patch` (`git diff -- <tệp>` rồi cắt đúng hunk).
- Lead: khi mọi AC xong, chạy `shield check` một lần; xanh thì commit theo phiếu (không sửa tệp nào giữa check và commit, vì CHECK.json khoá hash cả cây).
