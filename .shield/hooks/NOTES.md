# Ghi chú hiện thực hook và install (luồng B)

## Lệch SPEC

- **Bằng chứng `make check` của `guard_commit`** là vết PreToolUse, tức "đã chạy", chưa phải "đã xanh". Muốn đúng nghĩa cần thêm hook PostToolUse Bash ghi exit code; SPEC §10 chưa khai hook đó.
- **Chặn ghi tay vào `.shield/receipts/`** đặt trong `guard_pattern.py` (hook Write/Edit đã có), không tách hook riêng như SPEC §5 gợi ý.
- **`ledger_snapshot.py` dùng trạng thái rút gọn**: đơn vị "mở" là chưa có biên lai `GIU` hoặc có `BAC` trong vòng, không tính độc lập, bậc, hiệu lực. Hook không import `shield/core` theo ràng buộc, nên không tái dùng hàm trạng thái đầy đủ của gate.
- **`receipt_check.py`** chỉ kiểm được lens có file claims tồn tại; lens có `covers` mà agent chưa tạo file nào thì hook không biết agent nào vừa dừng, trừ khi có `SHIELD_LENS` hoặc `agent_type`/`agent_name` trong payload.
- **`guard_twin.py`** không kiểm được trùng logic khác file (ca JSONB), đúng như BMV-PATTERN §10.7 đã thừa nhận; chỉ bắt cặp cùng 3 thành phần cuối đường dẫn và ≥95% dòng giống.
- **`install.py --list`** ghi sổ dự án đã cài vào `shield/.installs.json` trong canonical; nên thêm vào `.gitignore` của repo (ngoài phạm vi luồng này).

## Điểm chưa chắc

- Trường tên agent trong payload `SubagentStop` của Claude Code (`agent_type`, `agent_name`, `subagent_type`) là phỏng đoán; nếu payload thật không có, đường `SHIELD_LENS` hoặc "file claims đổi trong phiên" vẫn chạy.
- `guard_commit` chặn `git commit --amend --no-edit` vì không đọc được message; có thể cần nới.
- `guard_twin.twins_local` dùng `rglob` toàn cây rồi mới lọc `SKIP_DIRS`, trên repo rất lớn có thể chậm; có `fitness/twins.py --json` thì hook ưu tiên gọi nó.


## Cập nhật lượt 3

- Payload `SubagentStop` theo tài liệu Claude Code có `agent_id`, `agent_type`, `agent_transcript_path`, `stop_hook_active`; `receipt_check` dùng `agent_type`. Trang hook ghi khuôn chặn `{"decision":"block","reason"}`, trang Agent SDK ghi `{"ok":false,"reason","impossible"}`; `block_json` in gộp cả hai.
- `PostToolUse` Bash có `tool_response.exit_code`; `post_bash.py` ghi CHECK.json từ đó. `guard_commit` chỉ tin CHECK.json.
