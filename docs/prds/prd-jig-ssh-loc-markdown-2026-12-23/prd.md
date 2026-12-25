# PRD: lọc HTML ở Preview Markdown (SSH)

Lời Authority 23/12/2026: «giải nén jig-app.tar.gz rồi update các change»; «oke, xoá 5 thư mục cũ và sửa hai lỗi Markdown đi».

Tệp .md trên Host không đáng tin. Trước đây Preview xoá thẻ nguy hiểm đã biết (danh sách cấm) nên lọt `java&#9;script:`.

### FR-325 Preview Markdown chỉ giữ HTML trong danh sách cho phép

**AC-769** (jig-svc-ssh, cỡ S)
- Chỉ giữ thẻ, thuộc tính và link trong danh sách; thẻ lạ bỏ vỏ, giữ chữ; script, style, iframe, svg, math bỏ cả cụm.
- Link giữ http(s), mailto và `#…`. Ảnh chỉ giữ `data:image/`.
- Form có ô trùng tên thuộc tính DOM (`childNodes`, `attributes`, `replaceWith`, `remove`…) không làm hỏng Preview; chữ trong form còn.
- `<a>` http(s) có `target="_blank"` giữ target, kèm `rel="noopener noreferrer"`.

- Lọc tuyến tính theo số nút: tệp dưới 1 MB lặp hay lồng nhiều thẻ lạ, form không làm màn SSH đứng.

Falsifier: `<a href="java&#9;script:x()">` còn href; `<form onclick=x><input name="childNodes">chữ</form>` làm hàm lọc ném lỗi, mất «chữ» hay còn onclick; link https `target="_blank"` mất target.

## Chấp nhận
- HTML viết tay mất `style`, cỡ ảnh, class (trừ `language-*`), SVG và MathML nhúng.
- Có sẵn từ trước, ngoài AC: link Markdown thường không có target; ảnh http và ảnh tương đối bị CSP chặn; heading không có id nên mục lục `#…` không nhảy.
- Có sẵn từ trước, ghi nợ: còn một dạng tệp làm Preview chậm ở bước WebKit phân tích, trước khi lọc. (Gỡ 24/12/2026: chi tiết ở sổ riêng của lead, ngoài repo, số 30.)

## Plan, Stack
Một AC, một chủ. Không đổi stack.
