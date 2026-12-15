# PROD ở màn Secrets

- 2026-12-02 [XÉT] Secrets chỉ hiện PROD khi Project khai PROD hoặc aws-env.json có khoá PROD (midnight._has_prod).
- 2026-12-02 [XÉT] Setup › Workspaces chỉ vẽ hàng env của Project, nên Project không khai PROD (ClassForMe co_san) không gán PROD được qua Setup.
- 2026-12-02 [XÉT] env_profile.write gộp theo khoá: khoá PROD thêm tay vào aws-env.json không bị Setup xoá. Trên Mac (02/12) chưa có khoá PROD.
- 2026-12-15 [AC-384..386,394] Không còn phiên PROD; PROD che value: reveal một field mỗi lần, /sm/truong trả gt null. (thay bản 02-12, 03-12, 08-12)
- 2026-12-15 [AC-385] Chép từ nguồn PROD chạy như mọi env, cả field bí mật, value đi tệp sang tệp không ra trang.
- 2026-12-08 [XÉT] Quyền theo secret: sm_boto `list` đã gọi get_secret_value từng secret; `quyen` (simulate) trả null khi iam từ chối.
