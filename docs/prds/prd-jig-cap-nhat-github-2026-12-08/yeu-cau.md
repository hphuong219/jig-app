# Yêu cầu: Check for Updates qua GitHub Releases (2026-12-08)

## Lời Authority (nguyên văn)
«Hiện tại đã có link github. nên tôi muốn triển khai phần auto release. tôi đang nghĩ đến việc sẽ có 1 button update gọi lên github. khi có image mới sẽ tự động sync source về mà không thay đổi đến data đang chạy.»

Chuyển tới phiên jig-lead qua phiên cfm-devops-console-4d («Người dùng bảo làm luôn»), đề bài ở `~/projects/phuonglh/prompts-jig/prompt-jig-lead-cap-nhat-github.md`.

## Authority đã chốt (không bàn lại)
1. Sparkle tải Jig-X.zip ký EdDSA từ GitHub Releases và thay Jig.app. KHÔNG git pull rồi dựng lại trên máy người dùng.
2. Chỉ gọi mạng khi người dùng bấm nút; không tự kiểm định kỳ. Sửa bất biến ac37 (`tests/bat_bien.py:39-50`), không gỡ hẳn: có SUFeedURL trỏ GitHub, SUEnableAutomaticChecks=false, không gọi checkForUpdatesInBackground.
3. Khoá ký EdDSA ở Mac (`~/.config/jig/capnhat-ed25519.key`), không vào GitHub Secrets. CI (release.yml) chỉ tạo Release nháp; người giữ repo dựng và ký trên Mac bằng `phat-hanh.sh`, `gh release upload`, rồi Publish.
4. Nút ở menu app «Check for Updates…» cạnh «Install Update from File…». Giữ cài từ tệp. Không thêm vào Setup.

## Dải số
- FR-250 trở đi. Đề bài cho FR-240+, nhưng FR-240 và FR-241 đã dùng ở PRD bỏ phiên PROD (`prd-jig-bo-phien-prod-2026-12-08/prd.md:10`), nên lead dời lên FR-250.
- AC-400..AC-449 (trống khi kiểm 2026-12-09).
- D-90 trở đi (D lớn nhất đang dùng: D-79).
- Không dùng AC-362..AC-394 (bỏ phiên PROD), AC-450..AC-460 (perf, PR #16), AC-470+ (báo tác vụ).

## Nhánh
`feat/cap-nhat-github` tách từ `origin/main` 7f9388d, worktree `~/projects/phuonglh/jig-app-cap-nhat`.
