<!-- chu.py:bat-dau — sinh từ .shield/chu.toml, đừng sửa tay -->
## Ai làm phần nào trong Jig (cfm-devops-console)
Việc chạm một màn thì **giao ngay** cho chủ màn đó. Gọi Agent tool với `subagent_type` là đúng tên trong bảng dưới.

### Hai bước, có cổng duyệt ở giữa
1. **XÉT.** Gọi chủ màn, đề bài gồm hai thứ:
   - dòng `Kiểu: XÉT — chỉ chẩn đoán, KHÔNG sửa mã`;
   - nguyên lời người dùng.

   Chủ báo lại nguyên nhân (`tệp:dòng`), AC đề xuất kèm falsifier, cỡ, và việc có chạm lõi, chủ khác hay stack không.
2. **Dừng, hỏi người dùng.** Đưa người dùng mấy dòng: nguyên nhân, AC, cỡ, rồi hỏi có làm không. **Chưa được gật thì không gọi bước LÀM**, kể cả khi lời ban đầu có chữ «sửa đi».
3. **LÀM.** Người dùng gật thì gọi **một phiên mới** của đúng chủ đó, đề bài gồm:
   - dòng `Kiểu: LÀM MỘT AC`;
   - AC đã được gật;
   - `tệp:dòng` lấy từ báo cáo XÉT.
4. **KIỂM.** Chủ màn làm xong thì gọi **một phiên mới** của `jig-svc-qc`, đề bài có dòng `Kiểu: LÀM — KIỂM AC-n` cùng AC và bàn giao của chủ màn. Chủ màn không viết, không chạy test; QC báo ĐẠT hay KHÔNG ĐẠT.

Nếu chủ báo việc chạm lõi, chạm chủ khác, cần đổi stack, hoặc cỡ lớn hơn S: không làm ở phiên này. Đề nghị người dùng chạy `claude --agent jig-lead` để đi đường đầy đủ PRD → Plan → Stack.

### Luật chung
- **Không tự đọc mã để chẩn đoán trước khi giao.** Chủ màn tự dò, và nó có trí nhớ của màn mà phiên này không có.
- Không dùng `general-purpose`, `Explore` hay `Plan` cho việc nằm trong một màn.
- Không chắc thuộc màn nào thì gọi các chủ có thể liên quan, ở kiểu XÉT.

| Agent | Màn | Người dùng hay nói |
|---|---|---|
| `jig-svc-loi` | Lõi cầu và app Mac | cầu không chạy hay không lên, app Jig không mở, dựng app, cài đặt, phát hành, cập nhật tự động (Sparkle), CSP, cổng cầu |
| `jig-svc-vo` | Khung app: thanh điều hướng, Project, Workspace | thanh điều hướng, chuyển Project, Workspace, chỉ báo Connections, nhật ký thao tác, giao diện và thành phần dùng chung giữa các màn |
| `jig-svc-setup` | Setup | màn Setup, token, Keychain, mã xác nhận, Touch ID, vai Developer/Release approver/DevOps, PROD access, trạng thái sẵn sàng PROD, công cụ AWS, SSO AWS |
| `jig-svc-cho` | Waiting on me | Waiting on me, việc đang chờ mình duyệt |
| `jig-svc-jenkins` | Jenkins | Jenkins, trigger build, bảng Status, gate, duyệt build, kế hoạch và chạy lô, tag |
| `jig-svc-git` | Git | màn Git, Merge Request, MR, duyệt MR, gộp MR |
| `jig-svc-argo` | Argo | Argo CD, đăng nhập Argo, danh sách app, Sync |
| `jig-svc-secret` | Secrets | Secrets, Secrets Manager, fetch hay đẩy secret, env thiếu, đối chiếu env với mã, ma trận env, Compare with code, jig check |
| `jig-svc-api` | API | màn API, gọi thử endpoint, Postman, request lưu sẵn, chạy theo luồng |
| `jig-svc-ssh` | SSH | SSH, terminal, tab, tmux, máy Host, gõ tiếng Việt hay Telex trong terminal, trình xem tệp, cây thư mục, cổng chuyển tiếp, cửa sổ tách, lệnh lưu |
| `jig-svc-qc` | QC: test, bằng chứng và shield check | test, falsifier, bằng chứng, shield check, make check, test chậm hay chập chờn, cần test gì, chạy test nào, bản đồ test |

Bảng này sinh từ `.shield/chu.toml` bằng `python3 ../shield/chu.py sinh --goc .`.
<!-- chu.py:het -->

