---
title: "Jig: Waiting không chết cả màn khi chỉ thiếu token Jenkins PROD"
status: Authority duyệt 2026-12-08 («các việc đề xuất đều oke»)
created: 2026-12-08
---
# PRD (làn nhanh): thiếu token Jenkins PROD chỉ làm hỏng cụm PROD ở Waiting

**Cho ai:** Persona 1, 2. **Mã:** FR-231, AC-359, AC-360 (jig-svc-jenkins), AC-361 (jig-svc-cho). Cỡ S–M. Không chạm lõi, Setup hay Git; không đổi stack.

## Người dùng thấy
Waiting on me (GET /cho/doc) hiện hai dòng «Not read yet.», số đếm «?»: «The Jenkins token is missing…» và «The GitLab token is missing…». Thực tế máy có token GitLab và token Jenkins nonprod, chỉ thiếu token Jenkins PROD (địa chỉ Jenkins PROD đã đặt).

## Nguyên nhân
- `nguon/jenkins/waiting_read.py:72` gọi `K.jenkins_of("prod")` vì Project có env PROD. Skill jenkins thiếu JENKINS_PROD_TOKEN thì `sys.exit(2)`.
- `waiting_read.py:92` chỉ bắt HttpError, OSError, WrongCluster, không bắt SystemExit, nên tiến trình thoát trước `read_gitlab` (`:137`) và trước khi in JSON.
- `nguon/jenkins/waiting_src.py:29`, `:43-51`: không có JSON thì mọi nguồn đều lỗi với cùng câu «token is missing or rejected». Câu này đi qua `man/cho/cau/board.py:49` → `cau/runner.py:127`, `:99` → `man/cho/trang/cho.js:159`.
- Tiền lệ: `jenkins_cfm.py:614-615` (Clusters) đã bắt SystemExit thành lý do «token» cho cụm prod.

## FR-231
Ở Waiting, một cụm hay một nguồn hỏng chỉ làm hỏng phần của nó. Thiếu token Jenkins PROD thì có một dòng riêng nêu đúng PROD; build nonprod và MR GitLab vẫn hiện.

| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-359 | jig-svc-jenkins | Thiếu hay sai dạng token Jenkins PROD: build nonprod và MR GitLab vẫn đọc và hiện; số đếm không thành «?» vì PROD; JSON trả thêm lỗi riêng cho cụm PROD với kiểu lỗi đặt tên ở bước Plan | Project có env PROD, có địa chỉ Jenkins PROD, không có JENKINS_PROD_TOKEN, có token nonprod và GitLab, có 1 build nonprod đang chờ và 1 MR: /cho/doc trả lỗi cho GitLab, hoặc build hay MR rỗng, hoặc không có lỗi riêng nhắc PROD thì sai |
| AC-360 | jig-svc-jenkins | Một nguồn chết (SystemExit hay ngoại lệ lạ) không kéo nguồn kia chết theo, theo cả hai chiều Jenkins ↔ GitLab | Skill GitLab thoát vì thiếu PAT trong khi token Jenkins tốt mà build Jenkins không hiện thì sai; ngược lại cũng vậy |
| AC-361 | jig-svc-cho | Waiting hiện lỗi cụm PROD thành một dòng riêng, ví dụ «Jenkins PROD: no token. Add it in Setup › Connections.», có nút Open Setup; không còn dòng lỗi GitLab sai | Cùng ca của AC-359: trang còn dòng «The GitLab token is missing…», hoặc dòng PROD không có nút Open Setup thì sai |

## Plan
Chốt tên kiểu lỗi trước (tái dùng `chua_dat` hay thêm kiểu mới, ví dụ `thieu_token_prod`), rồi làm AC-359 và AC-360 (cùng tệp `waiting_read.py`, một phiên), sau đó AC-361 (`man/cho/cau/board.py`, `man/cho/trang/cho.js`).

## Người dùng làm ngay được (không cần sửa mã)
- Setup › Connections: thêm token Jenkins PROD (dạng userId:apiToken), rồi bấm Refresh ở Waiting.
- Hoặc xoá địa chỉ Jenkins PROD ở Setup › General: PROD thành «Not set», nonprod và GitLab đọc lại được.
