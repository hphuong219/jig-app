# core/NOTES.md — ghi chú hiện thực luồng A

## Lệch SPEC (chọn cách hợp lý, chờ gộp vào SPEC.md)

1. **Mâu thuẫn hẹp hơn §6.** SPEC: "cùng snapshot có GIỮ và BÁC từ hai nguồn độc lập" → MAU_THUAN. Hiện thực thêm điều kiện: cả hai cùng là ĐO, **hoặc** cùng câu khẳng định. Lý do: ca mẫu AD-7 (ĐỌC "schema có UNIQUE" GIỮ + ĐO "đua ra 2 dòng" BÁC, cùng snapshot) phải ra BI_BAC theo chính BMV-PATTERN §4, không phải MAU_THUAN.
2. **CHUA_RO quá hạn.** Biên lai CHUA_RO cũ hơn vòng hiện tại đòi nợ dù đã hết hiệu lực theo §6 (ĐO bậc 1 chỉ sống một vòng). Chưa có dòng nợ → trạng thái `BI_BAC` (gate đòi nợ); có nợ → `NO`. SPEC viết "tự thành NỢ"; NỢ cần dòng nợ nên dùng BI_BAC làm tín hiệu.
3. **DOC bắt buộc `quote`.** SPEC ghi "kèm quote"; hiện thực coi thiếu quote là claim không hợp lệ, vì không có quote thì máy không kiểm được gì ngoài file tồn tại.
4. **Nợ `open` cần `owner`**, `move` cần `target`, `close` cần `receipt` là biên lai GIỮ loại ĐO/ĐỌC của đúng đơn vị (KÝ không đóng được nợ).
5. **Biên lai mang thêm trường** ngoài §5: `quote`, `pattern`, `claim_ref`, `scope_hash`, `duration_ms`; biên lai KÝ thêm `debt`, `tier`, `kernel`. `sources` luôn lấy từ lenses.toml.
6. **Biên lai lens `machine` chỉ hiệu lực trong vòng đúc**; các biên lai khác hết hạn khi `scope_hash` đổi hoặc sau hai vòng; ĐO bậc 1 chỉ sống trong vòng đúc.
7. **Ratchet (phép 4)** kiểm: đơn vị từng BÁC ở vòng trước và nay DA_KIEM phải có biên lai lens `machine` verdict GIỮ kèm `pattern` trong vòng hiện tại, và `pattern` được nhắc trong một file `.shield/replay/*.toml`. Chưa gọi bộ dò thật (luồng C).
8. **Lọt** tính từ `pack/<N-1>/GATE.json`: đơn vị DA_KIEM ở N-1 có BÁC ở vòng N, hoặc `git log --grep=<id> --since=<generated_at>` có từ `fix|sửa|vá`.
9. **`shield close`** chạy gate pha I rồi thêm: nợ mở có `target ≤ N` là đỏ; có đơn vị M mà không M nào DA_KIEM là đỏ. **`shield audit`** lấy commit từ `generated_at` của GATE N-1 (hoặc từ dòng hook đầu tiên), commit không có dòng hooks.log trong khoảng (commit trước, commit này] là "không có vết hook"; `--strict` exit 2.
10. **Gói import**: `core` là package gốc tại `shield/` hoặc `<dự án>/.shield/`; `shield.py` tự chèn thư mục cha vào `sys.path`. Test chèn `shield/` vào `sys.path` trong conftest.
11. **`claims/<vòng>/.minted.json`** ghi chỉ số dòng đã đúc, để `receipt mint` chạy lại không đúc trùng.

## Ngoài phạm vi, chỉ ghi nhận

- `shield/tests/test_hooks.py::test_guard_twin_blocks_then_allows` đỏ ở lần chạy chung; thuộc luồng hooks, không sửa ở đây.
- `shield/scripts/panel.py` đang được luồng khác viết; `shield panel` uỷ quyền qua subprocess, script chưa có thì exit 3.

## Suite chung (chạy `uv run --with pytest pytest shield/tests` sau khi khôi phục conftest.py)

- Kết quả: **84 pass / 1 fail**.
- `tests/test_hooks.py::test_guard_twin_blocks_then_allows` đỏ, thuộc luồng hooks + fitness, không sửa ở đây. Nguyên nhân đo được: lệch hợp đồng giữa `hooks/guard_twin.py` và `fitness/twins.py`. Hook gọi `twins.py --json --root <root>` và đọc một **list** có khoá `similarity`; script nhận root **positional** (docstring: `twins.py /repo --json`, có `--for <file>`), in một **object** `{"id","title","fix","findings":[...]}` với khoá `ratio`, và chỉ tìm song sinh giữa module có `go.mod`/`package.json`. Kết quả hook nhận `[]` (không phải `None`) nên bỏ qua đường dò cục bộ `twins_local` và cho qua với lý do "không có song sinh". Chạy tay xác nhận: hai file 30 dòng giống hệt dưới `srcroot/boundaries/{a,b}/adapter/kafka/consumer.go` → hook exit 0.
- Gợi ý cho luồng hooks: gọi `twins.py <root> --json --for <rel>` và đọc `findings[*].ratio`, hoặc khi kết quả rỗng thì vẫn chạy `twins_local`.
