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

## Bộ não của agent (bản thử, viết tay — ngoài khối chu.py sinh)
Áp cho `jig-svc-ssh`, `jig-svc-qc` và `general-purpose`, thêm vào các bước XÉT, LÀM, KIỂM ở trên. Việc nhỏ và rõ (đổi chữ, một lệnh) thì bỏ qua mục này.

1. **Trước khi gọi agent**, chạy lệnh sau rồi dán **nguyên** kết quả vào cuối đề bài:
   `python3 .claude/nao/nao.py giao --agent <agent> --ca <mã ca> --loai <nguyen-nhan|cach-lam> "<nguyên lời người dùng>"`
   - Mã ca: `AC-n`, hoặc tên ngắn kèm ngày (`mat-focus-1222`). Giữ một mã cho cả XÉT, LÀM và KIỂM.
   - `nguyen-nhan` khi báo lỗi; `cach-lam` khi thêm hay đổi tính năng.
2. **Nhận báo cáo**, soát hai dòng `Dự đoán:` và `Đã loại:`. Thiếu thì ghi «không có dự đoán»; không tự đoán thay agent sau khi đã biết kết quả.
3. **Hỏi người dùng** như bước 2 ở trên, kèm dự đoán và điều đã loại.
4. **Chấm** khi đã có kết quả thật: đề bài KIỂM cho `jig-svc-qc` ghi mã ca và các dự đoán, để QC chạy `nao.py ghi`. Lệnh này đổi `mang.json` nên phải chạy trước `shield check`. Dự đoán của chính QC thì do người dùng, e2e hoặc jig-lead chấm.
5. **Kiểm kê cuối đợt**, trước `shield check`: chạy `nao.py soat --agent <agent>`. Cạnh nào CẦN SOÁT LẠI thì đọc đoạn mã đó rồi chọn một:
   - còn đúng: `nao.py soat --agent <agent> --canh <id> --bang-chung "<đã đọc gì>"`;
   - đã vá hay hết dùng: `nao.py cat --agent <agent> --canh <id> --ly-do "<vì sao, khi nào lấy ra>"`.
6. **Ghi chú trong `bay.md`** (đang thử ở `jig-svc-ssh`): cuối dòng ghi `⟦còn mở|đã vá|bẫy | <tệp>::<chuỗi có đúng một lần>⟧`, chọn một trạng thái; không ghi số dòng.
   `nao.py bay --agent <agent>` liệt kê ghi chú có mã đã đổi. Đọc lại mã rồi sửa ghi chú, hoặc xác nhận bằng `--chua "<chuỗi trong ghi chú>" --bang-chung "<đã đọc gì>"`.

**Thư viện não** (`thu-vien.json` của từng agent) giữ điều đã cất.
- **Tự mở:** `goi-y` và `giao` chỉ in tên các mục; mở đủ khi mọi thứ trong mạng đã bị loại trong ca.
- **Mở tay** bằng `nao.py thu-vien --agent <agent> "<tình huống>"`: khi lỗi từng vá quay lại, khi người dùng chạy bản cũ, hoặc trước khi ghi một ý mới để khỏi trùng.
- **Không mở** khi mạng còn giả thuyết chưa thử: đồ cũ làm loãng điều đang đúng.
- Mục trong thư viện được chấm đúng thì tự quay lại mạng. Cất nhầm thì `nao.py lay-ra --agent <agent> --canh <id> --bang-chung "<…>"`.
- Trước khi cất vì «đã vá», tìm xem **mọi nơi dùng cùng cơ chế** đã vá chưa (cửa sổ tách, `/ssh/cu`…).
