# Đóng góp cho Jig

Mọi thay đổi đi theo một đường: **Issue → branch → PR → merge → release**. Không đẩy thẳng lên `main`.

## 1. Issue

- Mở issue bằng mẫu **Báo lỗi** hoặc **Đề xuất tính năng**. Mẫu hỏi màn, bước tái hiện, phiên bản.
- Người giữ repo phân loại: bỏ label `triage`, gắn `bug` / `enhancement` / `security` / `documentation`, giao người làm, đặt milestone là bản sẽ phát hành (vd `v2.0.2`).
- Khi bắt đầu làm, ghi mã AC vào issue (vd `AC-120`). Mã AC vẫn là đơn vị của Shield, số issue là chỗ GitHub theo dõi; hai thứ trỏ vào nhau.

## 2. Branch

Tách từ `main` mới nhất, tên theo kiểu việc và số issue:

```
feat/<số-issue>-<tóm-tắt>     vd feat/12-api-chay-theo-luong
fix/<số-issue>-<tóm-tắt>      vd fix/2-them-workspace-project
docs/…  chore/…  ci/…
```

## 3. Commit

```
AC-120: gộp thêm workspace và thêm project vào một luồng (#2)
```

- Bắt đầu bằng mã đơn vị (`AC-…`, `AD-…`, `D-…`, `P-…`). Hook `.shield/hooks/guard_commit.py` chặn commit không có mã và commit quá 30 tệp mã.
- Kết thúc bằng số issue trong ngoặc.
- Không commit token, value secret, `devops.env`, `aws_secrets_*.json`.

## 4. Pull request

- Mỗi PR một việc, đủ nhỏ để đọc hết. Đồng bộ lớn từ repo khác thì tách theo màn.
- Điền mẫu PR, có dòng `Fixes #<số>` để merge xong issue tự đóng.
- CI (`.github/workflows/ci.yml`) chạy `make check` trên mọi PR, phải xanh.
- Cần ít nhất một người duyệt khác người mở PR.
- Merge bằng **Squash and merge**, tiêu đề squash theo quy ước commit ở trên. Branch tự xoá sau merge.

Kiểm ở máy trước khi mở PR:

```bash
sh tools/cong-cu.sh   # một lần mỗi máy
make check
make test-doi         # chỉ test của màn bị chạm
```

## 5. Phát hành

Theo [SemVer](https://semver.org/lang/vi/): sửa lỗi tăng PATCH, thêm tính năng tăng MINOR, phá tương thích (dữ liệu, cổng cầu, định dạng cập nhật) tăng MAJOR.

1. PR `chore/release-X.Y.Z`:
   - sửa `VERSION` thành `X.Y.Z`;
   - trong `CHANGELOG.md`, đổi `[Unreleased]` thành `[X.Y.Z] - YYYY-MM-DD` và mở mục `[Unreleased]` trống mới.
2. Merge PR, rồi gắn tag trên commit đó:
   ```bash
   git switch main && git pull
   git tag -a vX.Y.Z -m "Jig X.Y.Z" && git push origin vX.Y.Z
   ```
   Workflow `release.yml` kiểm tag khớp `VERSION`, lấy ghi chú từ `CHANGELOG.md` và tạo **bản nháp** GitHub Release.
3. Trên Mac, dựng bản phát hành (khoá ký Sparkle chỉ nằm trên Mac):
   ```bash
   ./phat-hanh.sh
   gh release upload vX.Y.Z ~/Downloads/Jig-X.Y.Z-github/Jig-X.Y.Z.zip ~/Downloads/Jig-X.Y.Z-github/appcast.xml ~/Downloads/Jig-X.Y.Z.dmg ~/Downloads/Jig-X.Y.Z.jigupdate
   ```
   `phat-hanh.sh` in sẵn đúng lệnh này ở dòng cuối. Thư mục `~/Downloads/Jig-X.Y.Z-github/` chứa `Jig-X.Y.Z.zip` và `appcast.xml` mà nút **Check for Updates…** đọc.
4. Kiểm bản nháp có đủ 4 tệp (`Jig-X.Y.Z.zip`, `appcast.xml`, `.dmg`, `.jigupdate`) trước khi bấm **Publish**. Thiếu `appcast.xml` thì mọi máy bấm Check for Updates… nhận 404. Đóng milestone `vX.Y.Z`.

Luật «latest»: app đọc `releases/latest/download/appcast.xml`, nên chỉ bản SemVer cao nhất được «Set as latest release». Hotfix cho dòng cũ thì bỏ tick «Set as latest release», hoặc không đính `appcast.xml`; nếu không, máy đang ở bản mới hơn bị chỉ về bản cũ.

Chuyển tiếp: máy chạy 2.1.1 trở về trước cài `Jig-2.1.2.dmg` một lần; máy 2.1.2 cài một lần bằng `.jigupdate` hay DMG của bản đầu tiên có nút; từ bản đầu có nút trở đi chỉ cần bấm Check for Updates….

Bản vá gấp cho bản đã phát hành: branch `hotfix/X.Y.Z+1` từ tag, đi cùng đường PR như trên.
