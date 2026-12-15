# Hợp đồng với chủ khác

- 2026-12-01 [D-76 S6] Setup: nguồn gán env→profile là nguon/aws/env_profile (~/.config/fa-cau/aws-env.json, khoá = mã workspace của cau/workspaces.active()).
- 2026-12-01 [D-76 S6] Không dùng trường aws_profile của Project; chưa có khoá workspace thì bảng ''. Test đặt CAU_AWS_ENV_TEP.
- 2026-12-09 [AC-355] vo AC-356: `nguon.aws.sso.session_ok(session) -> (bool, int|None)`: profile đầu của session; cache còn hạn → (True, phút hay None nếu có refreshToken).
- 2026-12-09 [AC-355] session_ok: quá hạn → sts nhớ 60 s; không có profile → (False, None). `sso.forget(profile=None)`.
- 2026-12-09 [AC-355] `sso.sts(profile, fresh=False) -> {rc, arn, account, luc}` (rc 124 timeout, 127 không chạy được).
- 2026-12-09 [AC-355] `left` của profile có thể None (sts rc=0 hay cache có refreshToken): trang không đếm lùi, không «valid for».
- 2026-12-03 [D-GH-4] vo: Activity chỉ hiện thao_tac trong cau/activity.py STATUS_KIND; «reveal», «compare-env» ghi tt.jsonl mà chưa hiện tới khi vo thêm.
- 2026-12-08 [AC-392] loi: /sm/do, /sm/day-lap còn trong CHUA_GOI của tests/duong_ghi.test.cjs; gỡ route thì bỏ khỏi CHUA_GOI. (thay bản 08-12: /sm/lap,/sm/fetch đã gỡ ở AC-620)
