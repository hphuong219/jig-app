# Stack: không đổi

Đợt này **không đổi stack** so với `docs/stack.md`. Cả 8 chủ báo trong `plan/<chủ>.md`: không thư viện mới, không đổi phiên bản, không đổi công cụ dựng.
- Song song dùng `concurrent.futures`/`threading` của thư viện chuẩn Python (D-124..D-130).
- Skill đã ghim giữ nguyên sha (D-131).
- AC-501 chỉ đổi biến môi trường Python trong `app/main.swift` (`PYTHONPYCACHEPREFIX`), không thêm công cụ.

Vì vậy không có câu hỏi Q về stack.
