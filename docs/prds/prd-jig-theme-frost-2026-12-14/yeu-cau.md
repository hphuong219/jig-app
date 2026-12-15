# Yêu cầu của Authority (nguyên văn, 2026-12-14)

> Tôi đang muốn thêm theme mới cho jig-app. Tôi đã build bản UI với theme mong muốn trong zip. Lưu ý đây chỉ là UI, design system với hiệu ứng tuyết rơi (Tôi muốn tuyết rơi dày hơn). Hiện tại jig-app đã có các animation ở các màn, bạn cần giữ/convert các animation đó theo theme mới.
> Output cuối cùng jig app sẽ có 2 theme, người dùng có thể switch giữa 2 theme này mượt mà. Theme hiện tại đang có tông màu xanh đen, tôi muốn chuyển hẳn về đen, không còn tông xanh nữa.
> Hãy chia task để làm song song cho nhanh, sau đó dựng mock và tự trải nghiệm lại tất cả các màn/animation, gặp lỗi thì sửa. Đảm bảo chức năng vẫn hoạt động bình thường.
> Từ lúc plan đã tạo checklist để sau này kiểm tra lại không bị bỏ sót.

Nguồn thiết kế: `../khoalv/zip/` (React + Tailwind, AI Studio): `src/index.css` (token, `.stitch-*`, `.snowy-*`, `@keyframes snowFall`), `src/components/FrostAccents.tsx` (AmbientSnowfall, SnowbankRim, FrostVeins), `design/*.html` (8 màn).

## Câu hỏi đã chốt (2026-12-14)
- Q1 · Hai theme: **Midnight (nền đen trung tính, bỏ ánh navy, giữ nhấn indigo/tím) + Frost (đen zinc, nhấn trắng, tuyết rơi)**. Chuyển ở Setup › Appearance.
- Q2 · Tuyết: **~40 hạt, rơi cả chiều cao màn**, nhiều lớp xa/gần, có công tắc tắt trong Setup, tự tắt khi Reduce motion.

## Yêu cầu bổ sung (nguyên văn, 2026-12-14)
> sao tôi chuyển frost mà icon jenkins argo tab tráu vẫn của theme cũ?
→ đã sửa: Frost dùng icon nét đơn sắc ở rail và huy hiệu đầu trang (`brandTheo`, `FROST_ICO` trong ui/jig.js, shell.html).

> đối chiếu lại tất cả các màn với ui đã dựng trong zip và sửa cho giống về UI
→ đợt 2: XÉT đối chiếu ở `doi-chieu/`, ảnh zip ở scratchpad `doi-chieu/zip/*.png`.
- Q3 · Font Frost: **font hệ thống** (D-F5 giữ, không đổi stack).
- Q4 · Frost **đổi cả cỡ và bố cục** như zip; chấp nhận bố cục nhảy một nhịp khi đổi theme (màu vẫn chuyển mượt).
- Q5 · Nguyên tắc đợt 2: **theo zip ở mọi chỗ trừ khi mất thông tin/chức năng**. Merge/Send tím, Approve build trắng (thay D-F8), tuyết rơi sau thẻ (thay D-F3), stepper đơn sắc, tab SSH dạng viên. Giữ vòng «ready» ở Setup, màu mang nghĩa, nội dung loại C.

> các màn bị lệch sang trái và không full width như trước nữa
→ Frost bỏ cột 1152 căn trái, full width, lề 32 (2026-12-15).
