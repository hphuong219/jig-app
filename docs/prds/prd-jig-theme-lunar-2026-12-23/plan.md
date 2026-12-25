# Plan — Theme Lunar New Year (Tết) · 2026-12-23

Mẫu: `../zip/design/*.html` (8 màn, kích thước 1440 px) và `../zip/src` (bản React cùng thiết kế).

## Quyết định
| Mã | Quyết định |
|---|---|
| D-L1 | Theme `lunar`, tệp `ui/theme/lunar.css`, phái sinh từ Frost như Storm: `<html data-theme="frost" data-troi="lunar">`. Mẫu Tết cùng bộ bố cục với Frost, chỉ khác màu nhấn và trang trí, nên mọi luật `[data-theme="frost"]` của các màn dùng lại nguyên. |
| D-L2 | Mọi luật, màu, hình của theme nằm trong `ui/theme/lunar.css`. Tệp của màn (`man/*/trang`, trừ Setup) và `ui/*.css` không rẽ nhánh theo `lunar` hay `data-troi` (giữ falsifier của AC-654). |
| D-L3 | Midnight, Frost, Storm giữ nguyên pixel và hành vi. |
| D-L4 | Chữ thân: font hệ thống (D-F5). Hai font của mẫu không có bộ chữ tiếng Việt; tiêu đề dùng Red Hat Display 600 nhúng dạng data URI (CSP `font-src data:`), chữ có dấu rơi về font hệ thống. |
| D-L5 | Trang trí là lớp của shell, `pointer-events:none`, `aria-hidden`, chỉ `transform`/`opacity`. Motion = Calm hay `prefers-reduced-motion`: không cánh rơi, không nhấp nháy, không pháo hoa động; hình tĩnh còn lại, thẻ nhắc nghỉ vẫn hiện. Trang ẩn: dừng mọi vòng lặp. |
| D-L6 | Nhắc nghỉ thuộc theme Lunar (như mẫu). Đổi theme khác thì không nhắc. Không lấy focus, không chặn gõ. |
| D-L8 (24/12) | Nhắc nghỉ không còn pháo hoa và dòng «Pháo hoa nhắc nghỉ · mỗi x phút». Thay bằng đôi nam nữ nhỏ mặc áo dài đỏ: đi chơi vào góc phải dưới, cầm lì xì cúi chào, nói lời nhắc từng từ, đứng chơi một lát rồi vẫy tay về. Lần nhắc đầu từ lúc mở app và Preview diễn đủ (khoảng 40 giây), các lần sau rút gọn (khoảng 28 giây). Vẽ bằng canvas trong shell.html, màu ở token `--tet-doi-*`. Lúc họ có mặt: `html.tet-dang` ở shell và mọi khung màn, toast né sang trái, cây ở góc mờ đi; bấm trúng người thì người đó nhún cười, không xuyên xuống nút bị che; đang mở hộp thoại (`body.co-nen`) thì đợi đóng mới ra. |
| D-L9 (24/12) | Pháo hoa nền dùng đúng hiệu ứng pháo hoa nhắc nghỉ cũ, cách nhau ngẫu nhiên 1–3 phút, nằm sau thẻ và in nhạt lên thẻ. Calm hay reduced-motion: không bắn. |
| D-L10 (24/12) | Setup không mang trang trí Tết ở tab nào, chỉ theo bảng màu chung của theme: bỏ icon hồng và chữ vàng riêng của mục Appearance, vạch vàng và cành đào trên thẻ (trước đó 4 trên 7 tab có cành). Khung xem trước ở Appearance vẫn vẽ theme đang chọn. |
| D-L7 | Setup › Appearance: một ô chọn theme, xem trước bên cạnh, dưới đó chỉ là tuỳ chọn của theme đang dùng. Thay D-S17 (hàng của theme khác hiện mờ). |

## Hợp đồng
**C-L1 — Kho `localStorage['jig-giao-dien']`**: `ten_theme: 'lunar'` và khoá lồng `tet`. Thiếu khoá nào thì theo mặc định:

| Khoá trong `tet` | Mặc định | Nghĩa | Tên ở mẫu |
|---|---|---|---|
| `den` | true | đèn nháy dọc thanh đầu | fairy-lights |
| `cay` | true | cây quất ở rail, cây thông góc phải dưới | trees |
| `qua` | true | bánh chưng, kẹo, hộp quà, lì xì | gifts |
| `phao` | true | pháo hoa nền, 1–3 phút một lượt (D-L9) | fireworks |
| `hoa` | true | cánh hoa đào rơi | (petal-drift) |
| `nut` | true | ánh lướt trên nút chính | button-fx |
| `nghi` | true | đôi bạn nhắc nghỉ (D-L8) | break widget |
| `phut` | 30 | số phút giữa hai lần nhắc, nguyên, kẹp 1–240 | |
| `loi` | «Làm quần quật cả năm, tết rồi, nghỉ ngơi chút đi bạn.» | lời nhắc, tối đa 120 ký tự; rỗng thì về mặc định | |

**C-L2 — `window.JIG_THEME.tet(g?)`** (ui/theme-dau.js, có ở mọi trang trước mọi script khác): trả object `tet` đã điền mặc định và kẹp. `g` là cả tài liệu `jig-giao-dien` (thiếu thì đọc kho). Là chỗ duy nhất biết mặc định; Setup, shell, `gdSua` đều gọi nó. `JIG_THEME.tetMac` là object mặc định.

**C-L3 — Sự kiện `jig-theme`**: khi theme là `lunar`, `detail.tet` có mặt và đổi khoá nào trong `tet` cũng phát sự kiện. Theme khác: detail như cũ, không có `tet`.

**C-L4 — `<html data-tet-tat="den qua …">`**: các lớp đang tắt, chỉ có khi theme là lunar và có lớp tắt.

**C-L5 — Shell**: `window.jigNghiThu()` cho đôi bạn ra nhắc ngay (từ 24/12, D-L8; trước đó là pháo hoa và thẻ nhắc) (nút Preview ở Setup gọi `window.top.jigNghiThu`); trả `false` khi theme không phải lunar.

**C-L6 — Token cho thẻ xem trước**: khối `html[data-theme="frost"][data-troi="lunar"], html[data-theme="lunar"]` trong lunar.css khai cả màu lẫn ảnh, để `themeVars` của Setup chép được: `--tet-phao-img` (pháo hoa), `--tet-canh-img` (cành đào), `--tet-den-img` (dây đèn), `--tet-quat-img` (cây quất), `--tet-thong-img` (cây thông), `--tet-qua-img` (cụm quà), `--tet-canh-hoa` (màu cánh đào).

## Chia việc
| Phần | Tệp được sửa |
|---|---|
| Nền tảng + shell | `ui/theme/lunar.css`, `ui/theme-dau.js`, `ui/chung.js`, `ui/jig.js`, `shell.html`, `tests/khung_lunar.test.cjs`, `tests/khung_storm.test.cjs` |
| Setup | `man/setup/**` |
| Mock server | `tests/mock/**` |
| Đối chiếu từng màn | `ui/theme/lunar.css` (mỗi nhóm màn một đoạn) |
