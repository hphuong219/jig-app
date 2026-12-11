# Đề xuất 2026-12-08: Waiting báo thiếu token cả Jenkins lẫn GitLab khi chỉ thiếu token Jenkins PROD (đầu vào cho jig-lead)

Trạng thái: **chưa duyệt**. Ghi lại để `claude --agent jig-lead` đi đường PRD → Plan → Stack. Không phải PRD.

## Lời người dùng
- «check màn waiting tôi đã có token tại sao vẫn báo thiếu»
- «ghi luôn cho lỗi waiting»

## Nguồn
XÉT của jig-svc-cho ngày 2026-12-08 (bản gốc ở /tmp/jig-svc-cho-xet.md, chép lại dưới đây vì /tmp không bền).

## Người dùng thấy
Waiting on me (GET /cho/doc) có hai dòng lỗi, cả hai «Not read yet.», số đếm «?»:
- «The Jenkins token is missing, expired or rejected. Open Setup.»
- «The GitLab token is missing, expired or rejected. Open Setup.»

Đường đi của câu:
- `nguon/jenkins/waiting_src.py:29`: trim_guide thay hướng dẫn của skill bằng «Jenkins or GitLab token is missing or rejected. Open Setup.»
- `nguon/jenkins/waiting_src.py:43-51`: không có JSON ở cuối nên MỌI nguồn đều lỗi với cùng câu đó.
- `man/cho/cau/board.py:49` → `cau/runner.py:127` (het_han) → câu ở `cau/runner.py:99`.
- `man/cho/trang/cho.js:159` hiển thị.

## Trạng thái máy khi XÉT (chỉ đọc, chỉ kiểm có hay không, không đọc giá trị)
- Workspace «CFM» chỉ có Project classforme-viper; envs SIT, PT, UAT, PREPROD, PROD.
- Keychain: GitLab PAT có, Jenkins nonprod token có, **Jenkins PROD token không có**; địa chỉ Jenkins PROD đã đặt.
- `jenkins-tam-ngung.json` = {}: không cụm nào đang tạm ngừng, không có 401/403.
- Project có sẵn ClassForMe (không có PROD) đọc tốt, 4 mục → token nonprod và GitLab dùng được.

## Nguyên nhân
- `nguon/jenkins/waiting_read.py:72` gọi `K.jenkins_of("prod")` vì Project có env PROD và cụm PROD đã có địa chỉ.
- Skill jenkins thiếu JENKINS_PROD_TOKEN thì in hướng dẫn rồi `sys.exit(2)`.
- `waiting_read.py:92` chỉ bắt HttpError, OSError, WrongCluster, **không bắt SystemExit**, nên cả tiến trình thoát trước
  `read_gitlab` (`:137`) và trước khi in JSON.
- `waiting_src` gộp thành «token is missing or rejected» cho cả Jenkins lẫn GitLab.
- Tiền lệ đã có: `jenkins_cfm.py:614-615` (Clusters) bắt SystemExit thành lý do «token» cho cụm prod.

Không phải do tạm ngừng 15 phút (2.1.2), không phải đọc sai Project hay owner.

## AC-a (chủ: jig-svc-jenkins, `nguon/jenkins/waiting_read.py`)
Ở Waiting, thiếu hay sai dạng token Jenkins PROD chỉ làm hỏng cụm PROD:
- build nonprod và MR GitLab vẫn đọc và hiện;
- số đếm không thành «?» chỉ vì PROD;
- cụm PROD hiện một dòng riêng nêu đúng token PROD (ví dụ «Jenkins PROD: no token. Add it in Setup › Connections.»), có nút Open Setup.

Falsifier: Project có env PROD, có địa chỉ Jenkins PROD, không có JENKINS_PROD_TOKEN, có token nonprod và GitLab, có 1 build nonprod
đang chờ và 1 MR. Nếu /cho/doc trả lỗi cho GitLab, hoặc build hay MR rỗng, hoặc câu lỗi không nhắc PROD, thì AC sai.

## AC-b (bảo hiểm)
Một nguồn chết (SystemExit hay ngoại lệ lạ) không kéo nguồn kia chết theo.
Falsifier: skill GitLab thoát vì thiếu PAT trong khi token Jenkins tốt mà build Jenkins không hiện, thì AC sai.

## Phía màn Waiting (jig-svc-cho)
`man/cho/cau/board.py` (split) và `man/cho/trang/cho.js` có thể cần nhận kiểu lỗi mới cho PROD
(tái dùng `chua_dat` hay thêm kiểu riêng, ví dụ `thieu_token_prod`). Chọn tên kiểu ở bước Plan.

## Cỡ, chủ
Cỡ S–M. Sửa chính ở `nguon/jenkins/waiting_read.py` (jig-svc-jenkins); phần nhỏ ở `man/cho` (jig-svc-cho).
Không chạm lõi, Setup hay Git. Không cần stack mới.

## Người dùng làm ngay được (không cần sửa mã)
- Setup › Connections: thêm token Jenkins PROD (dạng userId:apiToken), rồi bấm Refresh ở Waiting.
- Hoặc xoá địa chỉ Jenkins PROD ở Setup › General: PROD thành «Not set», nonprod và GitLab đọc lại được.
- Chỉ bấm Refresh hay Check thì không đủ.
