# Sản phẩm cùng loại: ghi chú nguồn (6/11/2026)
Lấy từ trang chính thức qua subagent, chưa tự đọc lại. Dùng để tham khảo, không phải yêu cầu.

| Sản phẩm | Cài gì lên host | Điểm liên quan | Nguồn |
|---|---|---|---|
| VS Code Remote-SSH | Cài VS Code Server lên host | Đọc tệp cấu hình SSH, port forwarding qua Ports view hoặc `LocalForward`. Không hỗ trợ Alpine và Linux không glibc (chỉ thấy ở phần tóm tắt, cần đọc lại nguyên văn) | https://code.visualstudio.com/docs/remote/ssh |
| Warp | Companion server nhỏ trong home, cần đồng ý của người dùng | Cây tệp cần bản này; Linux glibc 2.31 trở lên, bash hoặc zsh, home ghi được. Đã bỏ cách dùng tmux | https://docs.warp.dev/terminal/warpify/ssh |
| Wave | `wsh` ở `~/.waveterm/bin`; job manager nhẹ cho phiên bền | Đọc `~/.ssh/config` trừ từ khoá Match. Xem và sửa tệp xa cần `wsh`. Phiên bền từ v0.14, mặc định tắt | https://docs.waveterm.dev/connections · https://docs.waveterm.dev/durable-sessions |
| Tabby | Không nêu | Quản lý kết nối, port forwarding, jump host, agent forwarding, login script. Bản desktop chỉ nêu truyền tệp qua Zmodem, SFTP nêu ở bản web | https://github.com/Eugeny/tabby |
| Termius | Không nêu | Gói miễn phí có SSH, SFTP, port forwarding. Snippet, đồng bộ, session log từ gói Pro | https://termius.com/pricing |

## Tổng hợp thêm (chủ yếu từ trích đoạn tìm kiếm, chưa đọc trọn trang)
**Năng lực phổ biến:** lấy host từ SSH config (Termius, Wave) · port forwarding (Termius, Tabby, VS Code) · truyền tệp trong app (Tabby, Royal TSX) · sửa tệp xa (Wave `wsh edit`, Transmit, Cyberduck qua editor ngoài) · hàng đợi truyền và đồng bộ thư mục (Cyberduck, Transmit) · kho credential (Royal TSX, Transmit) · lệnh lặp lại (Royal TSX Command Tasks, Termius snippet).

**Khác biệt:** Wave xem markdown, ảnh, PDF, CSV từ xa và tự nối lại phiên · Warp blocks và input editor qua SSH · Teleport ghi và phát lại phiên.

**Than phiền đơn lẻ, chưa xác nhận còn đúng:**
- VS Code: tiến trình server sót, 8 GB RAM (https://github.com/microsoft/vscode-remote-release/issues/9778); kẹt nối lại (https://github.com/microsoft/vscode-remote-release/issues/9117).
- Termius: bắt tài khoản, thuê bao cho vault (https://docs.termius.com/help-center/faq/why-am-i-required-to-create-an-account).
- Tabby: vấn đề SFTP và rz/sz (https://github.com/Eugeny/tabby/issues/8461, https://github.com/Eugeny/tabby/issues/7511).
- Wave: chép `wsh` lên host bị timeout (https://github.com/wavetermdev/waveterm/issues/3061).
