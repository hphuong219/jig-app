# bo-skill — mã ba skill đóng vào Jig

Nguồn của `Resources/cau/skills` trong app (`build-app.sh`). Chép nguyên từ gói Jig 1.20.0 ngày 27/11/2026, trùng sha256 với bản trong các gói 1.15.1 đến 1.20.0. Trước 1.21 máy dựng lấy skill ở `~/Documents/devops-tool-skill/.skills`.

Thư mục này cố ý không tên `skills/`: `jig_cfg.IN_APP` là `skills/` cạnh `jig_cfg.py`, nên cầu chạy từ mã nguồn (test, e2e) không có skill thật và không gọi Jenkins, Argo, AWS thật. Sửa skill là một commit riêng, cập nhật bảng dưới; `tests/bo_skill.py` giữ bảng này đúng với tệp.

```
45ae5e5daefdd376641b9760d7d69bbdfc000500506b0f49e169c1019fa8e24c  argo/scripts/argo.py
a3e3dcfedf9553e555a8ca8459131c2637a9a0636c5facd0a2c74a348e7f1bbb  aws-sm/references/sso-setup.md
b24afa7e19a28a8f5beb6393c2dfcc0f1c8a0cf4ebe5bd5d159fbe2715afb2cf  aws-sm/scripts/aws_sm.py
dd2bc9f0162514bf96f4e55b8dfa407d636cc941c30c25a9031fdd0065e56210  jenkins/references/gitlab.md
31cf3e543f982acb67cf475b892d26bf092dd12c45d8809c81851674be304573  jenkins/references/jenkins-api.md
8309d94a56575478f24d1548d09cba9dc2dc4a21a52335fe97617a945d1b9e38  jenkins/scripts/jenkins.py
```

Sửa sau gói 1.20.0:
- 1/12/2026 (Jig Midnight D-24, Q-G3): `jenkins/scripts/jenkins.py` thêm lệnh `replay --build <url> --skip <stage>… [--plan] [--yes]`. Cùng thuật toán tắt stage với `nguon/jenkins/replay.py`; không `--yes` hay có `--plan` thì chỉ in kế hoạch. Thử ở `tests/skill_replay.py` với Jenkins giả.
