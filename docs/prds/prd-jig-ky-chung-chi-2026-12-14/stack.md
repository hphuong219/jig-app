# Stack — không đổi stack

Theo `docs/stack.md`. Không thêm thư viện hay công cụ dựng. Chỉ dùng `codesign`, `security` (có sẵn macOS) và `openssl` (đã dùng trong `tests/e2e_capnhat*.sh`).
Chỉ thêm một câu mô tả vào hàng App của `docs/stack.md`: ký bằng chứng chỉ tự ký cố định «Jig Release Signing», không notarize, không hardened runtime.
