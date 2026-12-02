# Nghiên cứu persona và cách làm Jig dễ tiếp cận

Ngày 20/11/2026. Tài liệu này là nguồn cho `personas-jig-2026-11-20.md`. Phạm vi chỉ gồm người dùng trong tổ chức. Chỗ ghi **SUY** là suy luận, không có nguồn nói thẳng. Các trang được đọc qua subagent và chưa đọc lại nguyên văn.

## 1. Ngoài DevOps, vai nào dùng công cụ kiểu này

| Nguồn | Nói gì | Với Jig |
|---|---|---|
| [CNCF Platform Engineering Maturity Model](https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/) | Người dùng nền tảng nội bộ gồm app developer, engineering manager, platform engineer. Adoption đi từ «erratic», qua «extrinsic push», tới «intrinsic pull» | Chọn P-DEV làm vai chính thứ hai. Jig phải được kéo dùng, không ép dùng |
| [Port, persona của portal nội bộ](https://www.port.io/blog/how-can-different-user-personas-get-the-best-out-of-an-internal-developer-portal) | Developer muốn tự phục vụ «thay vì email hay Slack nhờ DevOps». DevOps cần dữ liệu thô, developer cần bản đã trừu tượng | P-DEV thấy Compare with code ở mức «thiếu key X ở SIT», không cần biết cấu trúc AWS SM |
| [Jenkins input step](https://plugins.jenkins.io/pipeline-input-step/), [JENKINS-56016](https://issues.jenkins.io/browse/JENKINS-56016) | `submitter` giới hạn ai được duyệt, `submitterParameter` ghi người duyệt. Admin bỏ qua được danh sách này | Jig không cần phân quyền riêng: token của P-LEAD tự mang quyền. Jig phải báo đúng khi Jenkins từ chối |
| [GitLab deployment approvals](https://docs.gitlab.com/ci/environments/deployment_approvals/) | Người duyệt cần vai Developer trở lên. Deploy bị chặn cho tới khi đủ số lượt duyệt | Như trên, với MR và env |
| [Argo CD RBAC](https://argo-cd.readthedocs.io/en/stable/operator-manual/rbac/) | Có sẵn `role:readonly` | P-QA, nếu có, chỉ cần quyền đọc |

**Bằng chứng mỏng:** không nguồn nào mô tả QA hay release manager là persona của portal nội bộ. Tần suất dùng của từng vai là SUY.

## 2. Vì sao công cụ nội bộ bị bỏ

- Theo Spotify, Backstage bên ngoài Spotify chỉ đạt trung bình khoảng 10% người dùng nội bộ. Đây là ước tính, không phải khảo sát. [TechTarget](https://www.techtarget.com/searchITOperations/news/366558592/Behind-the-scenes-Spotify-Backstage-a-work-in-progress)
- 45,3% nhóm platform xếp adoption là khó khăn số một. Bài viết cho rằng nguyên nhân là phần thay đổi cách làm («80% change management») và «perfection loop»: làm quá lâu mà chưa cho thấy giá trị. [platformengineering.org](https://platformengineering.org/blog/the-biggest-challenges-platform-engineering-teams-are-facing-in-2026)
- 41% nhóm gặp khoảng trống «không hiểu nhu cầu người dùng», theo Puppet 2024. [InfoWorld](https://www.infoworld.com/article/2336487/puppets-devops-report-plumbs-the-benefits-of-platform-engineering.html)
- Warp bỏ yêu cầu đăng nhập vì hàng trăm developer nói yêu cầu đó cản họ dùng và giới thiệu sản phẩm. Lõi chạy không cần đăng nhập. [Warp](https://www.warp.dev/blog/lifting-login-requirement)

**Với Jig (SUY):** trước khi có giá trị đầu tiên, Jig đang có bốn bức tường: Gatekeeper (Q-C2), python3, tmux và ttyd (FR-47, Q-D1), trang Setup một trang khoảng 55 nhãn (FR-96), và màn đầu tiên là SSH. Người dùng mới gặp cả bốn trước khi thấy được việc của mình.

## 3. Mẫu onboarding có bằng chứng

| Mẫu | Nguồn | Áp vào |
|---|---|---|
| Chỉ thêm đúng mức trừu tượng cần để giảm tải nhận thức (Thinnest Viable Platform) | [Team Topologies](https://teamtopologies.com/platform-engineering) | FR-109 chỉ bật Công cụ theo vai |
| Progressive disclosure: tính năng nâng cao nằm ở màn phụ. Wizard là dạng «staged disclosure» | [NN/g](https://www.nngroup.com/articles/progressive-disclosure/) | FR-96 Setup theo bước, FR-109 |
| Mỗi bước walkthrough tính là xong khi có sự kiện thật | [VS Code walkthroughs](https://code.visualstudio.com/api/references/contribution-points) | FR-96, FR-47: ✓ chỉ khi đã gọi thật dịch vụ |
| Phím tắt là đường tắt, người mới bỏ qua được. Hiện phím cạnh lệnh trong menu | [NN/g accelerators](https://www.nngroup.com/articles/ui-accelerators/), [NN/g flexibility](https://www.nngroup.com/articles/flexibility-efficiency-heuristic/) | FR-60 |
| Màn rỗng nói rõ trạng thái, dạy cách dùng, có hành động. Không hiện «No records» khi dữ liệu còn đang tải | [NN/g empty states](https://www.nngroup.com/articles/empty-state-interface-design/) | FR-35, FR-68, FR-110 |
| Dạy ⌘K ngay trong onboarding | [Phân tích Linear của bên thứ ba](https://supademo.com/user-flow-examples/linear) | FR-109 bước cuối. Nguồn yếu |

Không tìm được nguồn chính thức của Raycast về onboarding.

## 4. Accessibility tối thiểu cho app WKWebView dùng bàn phím

- [WCAG 2.4.7 Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html): mọi phần tử nhận focus phải thấy được viền focus.
- [WCAG 2.4.11 Focus Not Obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html): thanh dính hoặc panel không được che kín phần tử đang focus. Tiêu chí này liên quan tới cụm nút nổi của FR-65b.
- [WCAG 1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html): PROD và env không được báo chỉ bằng màu.
- VoiceOver đọc live region kể cả khi focus đang ở chỗ khác. [Apple](https://support.apple.com/en-gb/guide/voiceover/vo34654/8)
- Trên WebKit, live region tạo sẵn lúc tải trang thường không được đọc. Nên tạo vùng bằng JS rồi mới đổ nội dung vào. [Kết quả thử của P. H. Lauke](https://patrickhlauke.github.io/aria/tests/live-regions/results.html)
- SUY: WKWebView dùng chung lớp accessibility của WebKit nên nhiều khả năng gặp cùng hành vi. Phải đo trên Mac thật (FR-58).

## 5. Giới hạn

- Persona P-DEV và P-LEAD dựng từ vai phổ biến cộng với dữ liệu của Jig, chưa phỏng vấn ai (Q-P1).
- Hai số 45,3% và 10% đến từ một bài blog và một ước tính, chưa phải khảo sát độc lập.

## 6. Bổ sung 23/11: phiên PROD riêng, yêu cầu PROD, UX secret

Tra 13 trang chính thức. Không lấy được Leapp, trang break-glass của AWS, Boundary, Vault UI, nên báo cáo không nói gì về bốn nguồn đó.

| Câu hỏi | Bằng chứng | Áp vào Jig |
|---|---|---|
| Phiên PROD dài bao lâu | IAM Identity Center: mặc định 1 giờ, đặt được 1–12 giờ, hết là tự đăng xuất; AWS khuyên đừng đặt dài hơn cần ([AWS](https://docs.aws.amazon.com/singlesignon/latest/userguide/howtosessionduration.html)). Granted mặc định 1 giờ ([Granted](https://docs.commonfate.io/granted/recipes/automatically_reassume)); STS: 15 phút đến `MaxSessionDuration` ([IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use.html)) | Mặc định 1 giờ, theo đúng permission set (FR-101) |
| Tách PROD về mặt nhìn | Granted mở mỗi role trong container hoặc profile trình duyệt riêng ([Granted](https://docs.commonfate.io/granted/usage/console)); AWS Console gán màu theo account, ví dụ đỏ cho production ([AWS](https://aws.amazon.com/about-aws/whats-new/2025/08/aws-management-console-assigning-color-aws-account)) | Chip *PROD session · n min left* trên thanh trên; cửa sổ riêng cho PROD là câu hỏi Q-P7 |
| Đếm ngược, cảnh báo sắp hết | Không nguồn nào mô tả cụ thể. SUY | ≤ 10 phút: chip vàng kèm *Renew*; hết hạn: khoá mọi thao tác ghi, giữ bản nháp |
| Xin quyền, yêu cầu có cấu trúc | Teleport: quyền nâng có hạn, không tự duyệt, có lý do bắt buộc và hạn yêu cầu ([Teleport](https://goteleport.com/docs/identity-governance/access-requests/access-request-configuration/)). Octopus Manual Intervention: ô hướng dẫn, người nhận *Assign to me*, *Proceed / Abort* kèm ghi chú ([Octopus](https://octopus.com/docs/projects/built-in-step-templates/manual-intervention-and-approvals)). Infisical: tách approve và merge, có thể cấm tự duyệt ([Infisical](https://infisical.com/docs/documentation/platform/pr-workflows)) | FR-120: mã REQ, lý do bắt buộc, bằng chứng điền sẵn, trả lời *Done / Abort* |
| Yêu cầu có cấu trúc có giảm hỏi lại không | Chỉ có lời của nhà cung cấp, ví dụ GitHub issue forms ([GitHub](https://github.blog/changelog/2021-06-23-issues-forms-beta-for-public-repositories/)); không có số đo | Không hứa con số |
| Thiếu và sai là hai chuyện | envalid tách `EnvMissingError` với `EnvError`, coi chuỗi rỗng là sai ([envalid](https://github.com/af/envalid)); t3-env khuyên coi chuỗi rỗng là chưa đặt ([t3-env](https://env.t3.gg/docs/core)); Doppler có kiểu giá trị và cảnh báo khoảng trắng thừa ([Doppler](https://docs.doppler.com/docs/secrets)) | FR-103: ❌ thiếu (gồm chuỗi rỗng không có mặc định), ⛔ sai luật, ◌ có nhưng chưa kiểm được |
| So môi trường | Doppler Compare: chọn env làm mốc, lọc chỉ dòng thiếu, giá trị che mặc định, bỏ qua được rồi khôi phục ([Doppler](https://docs.doppler.com/docs/comparing-secrets)) | Giữ Compare environments chỉ hiện chỗ lệch; *Ignore* khôi phục được |
| Cấm chép secret giữa env | Không tìm thấy công cụ nào cấm; Doppler còn cho tham chiếu chéo | Luật «không chép field bí mật» là lựa chọn riêng của Jig, ghi rõ là vậy |
