---
title: "Jig: ô tag Trigger builds lấy tag GitLab mới nhất"
status: Authority duyệt 2026-12-02 (làn nhanh)
created: 2026-12-02
---
# PRD làn nhanh: ô tag Trigger builds

**Mã:** FR-223, AC-342 (`jig-svc-jenkins`). Không chạm lõi, không đổi stack; chỉ ĐỌC route `/tags?repo=` của màn Git (`man/git/cau/__init__.py:34`, `mr.suggest_tag`). XÉT jig-svc-jenkins 02/12.

## FR-223: ô tag của drawer Trigger builds đọc tag GitLab
Hồi quy từ lần dựng lại Midnight (c504762f): `tagsOf(s)` ở `man/jenkins/trang/jenkins.js:598-601` chỉ gom tag của build đang chạy trên các env, ô `<select>` `:607` mặc định `tags[0]`; tag mới chưa build ở đâu thì không có. Bản 1.22 gợi ý từ `/tags?repo=` (PRD đề xuất 2026-11-20:260).

| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-342 | Mở drawer Trigger ở env có gate (PT/UAT/PROD): ô tag mỗi service lấy tag GitLab qua `/tags?repo=` (gửi đúng X-Jig-Project) và chọn sẵn tag mới nhất; tag đang chạy trên env vẫn có trong danh sách kèm ghi chú env; gõ tay được ref tuỳ ý; SIT giữ HEAD main; GitLab lỗi thì vẫn còn tag các env và câu báo ngắn | GitLab giả có `rc-1.4.0-1` chưa env nào build: mở drawer mà ô không có hay không chọn sẵn tag đó; GitLab lỗi mà drawer trắng hay mất tag các env; không gõ được ref khác |
