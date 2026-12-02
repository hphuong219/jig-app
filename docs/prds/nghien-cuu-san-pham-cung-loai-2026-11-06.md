# Nghiên cứu sản phẩm cùng loại

Ngày 6/11/2026. Dùng cho các PRD ở `lo-trinh-2026-11-06.md`. Phần "Tránh" và "Với Jig" là suy luận, trừ chỗ có link.

## Mẫu đáng cân nhắc

| Mẫu | Ai làm tốt | Với Jig | Tránh |
|---|---|---|---|
| Ma trận release và env | [Octopus](https://octopus.com/docs/projects/project-dashboard) hiện cả bản gần nhất lẫn bản thành công gần nhất mỗi env. [Kargo](https://docs.kargo.io/user-guide/how-to-guides/working-with-stages) lưu lịch sử và health | Ghép dữ liệu Jenkins với Argo | Mô hình Freight riêng |
| Diff ngay trước khi duyệt | [Kargo 1.11](https://akuity.io/blog/kargo-v1.11-auto-promotion-holds-freight-diffs-and-event-driven-promotions) hiện khác biệt trong hộp xác nhận | Commit và tag trong hộp mã | Diff toàn bộ manifest |
| So drift giữa env | [Codefresh](https://codefresh.io/docs/docs/environments/manage-apps-in-environments) | So tên key Secret, không hiện giá trị | Tự sửa drift |
| Hàng đợi chờ tôi | [Octopus](https://octopus.com/docs/projects/built-in-step-templates/manual-intervention-and-approvals), [Cortex](https://docs.cortex.io/streamline/homepage), [Raycast menu bar](https://developers.raycast.com/api-reference/menu-bar-commands) | Một chỗ cho build chờ duyệt và MR | Hạ tầng thông báo riêng |
| Thông báo đủ ngữ cảnh | [Harness](https://developer.harness.io/docs/continuous-delivery/kb-articles/articles/harness-approval-notifications) gửi người trigger, env, service, link | Thông báo Mac | [Thiếu kênh mà không báo lỗi](https://developer.harness.io/harness-platform/use-harness-platform/notifications-alerts-and-banners/notifications/configure-notifications.md) |
| Nhật ký approval | [Octopus](https://octopus.com/docs/projects/built-in-step-templates/manual-intervention-and-approvals), [Harness](https://developer.harness.io/docs/platform/approvals/adding-harness-approval-stages), [Port](https://docs.port.io/platform-administration/audit-log/) | Ghi nối tiếp, xuất được | Nhiều cấp duyệt, chính sách phức tạp |
| Runbook có tham số | [Warp](https://docs.warp.dev/knowledge-and-collaboration/warp-drive/workflows.md), [Termius](https://docs.termius.com/terminal/snippets), [Octopus](https://octopus.com/docs/runbooks) | Markdown hoặc YAML trong repo nhóm | Trình kéo thả |
| Palette theo ngữ cảnh | [Raycast](https://manual.raycast.com/action-panel.md) tô đỏ thao tác nguy hiểm, [Aptakube](https://aptakube.com) | Tô màu theo env | Chợ extension |

## Điều hay bị phàn nàn

1. **Ép đăng nhập.** [Lens](https://github.com/lensapp/lens/issues/5444) chặn người dùng ở màn đăng nhập. [Warp](https://www.warp.dev/blog/lifting-login-requirement) đã bỏ yêu cầu này.
2. **Công dựng và nuôi vượt giá trị.** Spotify ước [tỷ lệ áp dụng Backstage trung bình 10%](https://www.techtarget.com/it-infrastructure/news/366558592/Behind-the-scenes-Spotifys-Backstage-a-work-in-progress) (2023). [OpsLevel](https://www.opslevel.com/resources/the-pain-of-backstage-upgrades), vendor đối thủ, kể một lần nâng cấp mất cả tuần.
3. **"Xanh" gây hiểu nhầm.** Một [issue Argo CD](https://github.com/argoproj/argo-cd/issues/23368): sửa tay CronJob vẫn Synced vì chỉ so các trường có trong Git. Với Jig, mọi chỉ báo lệch phải ghi rõ đã so những gì.

## Giới hạn nguồn

- Mục 2 dựa trên một bài báo và một vendor, chưa phải khảo sát.
- Bài Warp Notebooks và trang background refresh của Raycast mới đọc qua đoạn trích tìm kiếm.
- Không tìm được tài liệu Harness nêu rõ cách lưu vết người duyệt.
