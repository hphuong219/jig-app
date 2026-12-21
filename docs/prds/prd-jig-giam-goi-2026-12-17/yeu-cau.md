# Yêu cầu Authority — 2026-12-17

> review các tính năng của các màn gitlab,aws,argo,jenkins. hiện tại tôi thấy vẫn đang chậm

Nhánh: release/2.4.4. Đã giao XÉT song song: jig-svc-git, jig-svc-secret (aws = Secrets), jig-svc-argo, jig-svc-jenkins.

## Lời Authority tiếp theo (2026-12-17)
- Về «hiện bản cũ 10 phút»: «10 phút chung chỉ giảm số lượt gọi đến các bên cần lấy chứ đâu giảm thời gian gọi đâu» → bỏ mọi AC chỉ che chờ (hiện bản cũ).
- «cái nào sẽ gom lại gọi chung được cái nào gọi song song được. phần nào phải gọi tuần tự» → `goi-chung-song-song.md`.
- «đồng ý, viết PRD đi. Define luôn các edge case kỹ tránh sửa 1 chỗ lại chết chỗ khác. chỗ nào thay đổi behavior thì phải note rõ»
- Phạm vi đã gật: mọi việc gom và song song ở `goi-chung-song-song.md`, gồm Keychain (Setup, AC-502/503) và AC-506 (Waiting); bỏ phần hiện bản cũ. Giữ ghim sha skill aws-sm.
- Thư mục đổi tên từ `xet-cham-2026-12-17`.
