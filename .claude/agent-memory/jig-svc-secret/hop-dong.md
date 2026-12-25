# Hợp đồng với chủ khác

## Setup
- 2026-12-01 [D-76 S6] Setup ghi, Secrets đọc `nguon/aws/env_profile` (~/.config/fa-cau/aws-env.json), khoá là mã workspace đang mở. ⟨đọc env_profile.py::profile_for⟩
- 2026-12-01 [D-76 S6] Workspace chưa có khoá thì theo bảng ''. Không dùng aws_profile của Project. Test đặt CAU_AWS_ENV_TEP. ⟨đọc midnight.py::setup_map⟩
- 2026-12-01 [D-76] Setup gán dù chỉ một env thì env còn lại không dò, không đoán tên. ⟨đọc midnight.py::env_map⟩

## Khung app (vo)
- 2026-12-09 [AC-355] `sso.session_ok(session) -> (bool, phút|None)`: xét profile đầu của session; không có profile → (False, None). ⟨đọc sso.py::session_ok⟩
- 2026-12-09 [AC-355] `sso.sts(profile, fresh=False) -> {rc, arn, account, luc}`, nhớ 60 giây; rc 124 quá giờ, 127 không chạy được. ⟨đọc sso.py::sts⟩
- 2026-12-09 [AC-355] `left` có thể None: trang không đếm lùi, không ghi «valid for». ⟨đọc sso.py::session_ok⟩
- 2026-12-03 [D-GH-4] Activity chỉ hiện loại thao tác có trong STATUS_KIND của vo: thêm loại mới thì xin vo trong cùng đợt. ⟨đọc cau/activity.py::STATUS_KIND⟩

## Lõi (loi)
- 2026-12-08 [AC-392] /sm/do, /sm/day-lap nằm trong CHUA_GOI của tests/duong_ghi.test.cjs; gỡ route hay có trang gọi lại thì bỏ khỏi đó. ⟨đọc duong_ghi.test.cjs::CHUA_GOI⟩

## Xuất DevOps (setup)
- 2026-12-24 [AC-777] `run_export()` trả rỗng là tốt, có chữ là lỗi; Secrets chỉ xét rỗng hay không, ghi nhật ký cắt còn 80 ký tự. ⟨đọc xuat_nen.py::_export_bg⟩
