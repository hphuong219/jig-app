# Yêu cầu: chỉ báo tác vụ đang chạy, kèm Cancel (2026-12-08)

## Lời Authority (nguyên văn)
«Tôi thấy đang thiếu animation để thể hiện tab đang chạy cho tác vụ gì. thêm 1 tác vụ để cho người dùng biết Jig đang k bị timeout mà đang thực hiện task chỉ là đang chờ phản hồi»

Chuyển tới phiên jig-lead qua phiên cfm-devops-console-4d. Đề bài: `~/projects/phuonglh/prompts-jig/prompt-jig-lead-chi-bao-tac-vu.md`. XÉT của jig-svc-vo: `~/projects/phuonglh/prompts-jig/xet-jig-svc-vo-chi-bao-tac-vu.md` (chép vào `xet/jig-svc-vo-so-bo.md`).

## Authority đã chốt (2026-12-08)
- «tab» là mục rail của từng màn, không phải tab terminal SSH.
- Chỉ báo ở cả rail và topbar.
- Có nút Cancel khi chờ lâu; chạm lõi (`cau/runner.py`).
- Không chạy E2E; chỉ unit test và test DOM của từng màn.

## Dải số
FR-260.., AC-470.., D-100.. (trống trên mọi nhánh origin khi kiểm 2026-12-10). Không dùng AC-362..394 (PROD), AC-400..449 (Update), AC-450..460 (PR #16).

## Nhánh
`feat/chi-bao-tac-vu` tách từ `origin/main` 7f9388d, worktree `~/projects/phuonglh/jig-app-chi-bao`.
