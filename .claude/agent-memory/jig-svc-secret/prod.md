# PROD ở màn Secrets

- 2026-12-23 [AC-416] PROD hiện khi Setup đã gán profile PROD, hoặc Project có tệp PROD đã lưu. Không theo Project khai PROD. (thay bản 02-12) ⟨đọc midnight.py::_has_prod⟩
- 2026-12-23 [AC-416] PROD không `locate`, không đoán theo tên profile. ⟨đọc midnight.py::env_map⟩
- 2026-12-23 Setup › Workspaces luôn có hàng profile AWS PROD, kể cả Project không khai PROD. (thay bản 02-12) ⟨đọc setup.js::mapEnvs⟩
- 2026-12-02 env_profile.write gộp theo khoá: khoá PROD thêm tay không bị Setup xoá, trừ khi Setup gửi PROD rỗng. ⟨đọc env_profile.py::write⟩
- 2026-12-15 [AC-384, AC-386] Không còn phiên PROD. Xem value: mỗi lần một field. ⟨đọc midnight.py::reveal⟩
- 2026-12-15 [AC-394] /sm/truong ở PROD trả `gt: null`, `an: true`, chỉ kèm số byte khi quá ngắn. ⟨đọc sm.py::sm_fields⟩
- 2026-12-15 [AC-385] Chép từ PROD chạy như mọi env, cả field bí mật chưa Show; value đi trong cầu, không ra trang. ⟨đọc sm.js::addReady⟩
- 2026-12-23 [AC-383] Quyền ghi: `quyen` dùng iam simulate; IAM từ chối thì `ghi: null`, Push vẫn bật kèm «Permission not checked». ⟨đọc sm_boto.py::cmd_quyen⟩
- 2026-12-23 [AC-702] Quyền đọc: `list` gọi GetSecretValue, trừ secret không đổi so với bản nhớ (khi đó `doc` là null). (thay bản 08-12) ⟨đọc đầu tệp sm_boto.py⟩
