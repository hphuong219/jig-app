# Đợt 2 — Frost giống zip: tổng hợp đối chiếu (2026-12-14)

Nguồn: `chung.md`, `cho-jenkins.md`, `git-argo.md`, `secret-api.md`, `setup-ssh.md` (số đo getComputedStyle nguyên văn trong từng tệp).

| Nhóm | A (CSS Frost, Midnight không đổi) | B (đổi DOM/JS) | C (nội dung khác, không chép) |
|---|---|---|---|
| Phần chung | 51 | 2 | 9 (+ font: đổi stack) |
| Waiting + Jenkins | 26 | 2 | 14 |
| Git + Argo | 28 | 1 | 11 |
| Secrets + API | 27 | 1 | 11 |
| Setup + SSH | 28 | 0 | 12 |

## Lỗi thật ở Frost (sửa bất kể quyết định)
- `--fr-deco-img:none` (cách tắt rim theo `ui/README.md:68`) làm thẻ mất gradient chiều sâu (`ui/ui.css:254`): Secrets, API, Setup.
- Rim/vân băng đè chữ đầu bảng, nút cURL/Headers, nút Import; thẻ lồng trong drawer cũng mang rim + vân + bóng 3 lớp (zip không trang trí thẻ lồng).
- Bóng của topbar bị iframe che; nhãn rail cùng một màu cho mục chọn/không chọn (`a{}` không layer ở `shell.html:17` thắng `.rail-item`) — lỗi ở **cả Midnight**.
- Logo màu còn sót ở Frost: tab GitLab/Jenkins và thẻ rỗng của Waiting, logo AWS/Postman trong màn, icon stage Sonar/Helm.

## Khác biệt lớn (giống zip)
- Cột nội dung: max-width 1152 px, lề 32 px, căn trái (Jig: tràn hết bề ngang).
- Cỡ và bo: nút 38 px dạng viên 14/500 (Jig 32 px bo 8); card bo 24, header 16/24; seg env, tabs dạng viên; page-head 24/600 với ô icon 48 px; input cao 38, nền tối hơn thẻ, bo 12; chữ 12/14/20/24, weight 500/600 (Jig 11.5–13.5, nhiều 600/700).
- Rail 80 px, không vạch trái, icon 20 px.
- Chiều sâu: bóng stitch đã khớp nguyên văn; lệch ở gradient KPI (đáy sáng hơn 6/255), viền tím `#2E2B4A` của thẻ nổi (`stitch-glow-violet`), viền màu trạng thái 25–40 % ở KPI và chip, chi tiết dòng Argo phải là giếng tối (rgba(9,9,11,.9)), không glow ở stepper/icon lỗi, bóng thanh tab SSH.
- Rim tuyết: zip là một dải liền gợn dài (path SVG), Jig là gợn lặp răng cưa; zip chỉ đặt rim ở thẻ chính, không ở bảng/thẻ lồng.
- Tuyết: zip rơi **sau** thẻ; Jig phủ lên trên.
- Stepper pipeline: zip vòng tròn 20 px đơn sắc theo trạng thái nối nét 1 px; Jig icon stage có logo màu, glow.
- Git: hàng 97–123 px, bộ lọc đang chọn là viên trắng có glow. Argo: KPI 66 px bo 16, viền theo trạng thái. Jenkins: KPI 82 px, ô icon 40. Pod Argo: vòng tròn 20 px tô màu.
- Nút hành động theo zip: Merge (và Send của API) tím `--color-action-merge #A78BFA`; Approve build trắng.
- SSH: tab dạng viên, Explorer phẳng trong suốt 80 %.

## Đề xuất của lead (chờ Authority)
- **Theo zip ở mọi chỗ**, trừ khi làm mất thông tin hay chức năng (giữ: vòng «10/15 ready» ở Setup, màu mang nghĩa env/trạng thái, nội dung loại C).
- Tuyết rơi sau thẻ như zip: khung màn Frost nền trong suốt, shell vẽ nền panel gradient + tuyết dưới iframe (một lớp tuyết như cũ).
- Rim: chép đúng path SVG của zip dạng data URI trong `ui/theme/frost.css` (ngoài phạm vi `kiem_icon.py`: chỉ quét `man/*/trang` và shell).
- Stepper, icon logo trong màn: dựng theo theme như `brandTheo` (Midnight giữ DOM).
- Sửa luôn lỗi màu nhãn rail ở Midnight.
- D-F8 (nút chính trắng) đổi: Merge/Send tím như zip.
