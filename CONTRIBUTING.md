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
3. Trên Mac, dựng bản phát hành (khoá ký Sparkle và chứng chỉ ký chỉ nằm trên Mac; xem «Chứng chỉ ký» bên dưới). `phat-hanh.sh` hỏi mật khẩu keychain `jig-ky` rồi khoá lại khi xong:
   ```bash
   ./phat-hanh.sh
   gh release upload vX.Y.Z ~/Downloads/Jig-X.Y.Z-github/Jig-X.Y.Z.zip ~/Downloads/Jig-X.Y.Z-github/appcast.xml ~/Downloads/Jig-X.Y.Z.dmg ~/Downloads/Jig-X.Y.Z.jigupdate
   ```
   `phat-hanh.sh` in sẵn đúng lệnh này ở dòng cuối. Thư mục `~/Downloads/Jig-X.Y.Z-github/` chứa `Jig-X.Y.Z.zip` và `appcast.xml` mà nút **Check for Updates…** đọc.
4. Kiểm bản nháp có đủ 4 tệp (`Jig-X.Y.Z.zip`, `appcast.xml`, `.dmg`, `.jigupdate`) trước khi bấm **Publish**. Thiếu `appcast.xml` thì mọi máy bấm Check for Updates… nhận 404. Đóng milestone `vX.Y.Z`.

Luật «latest»: app đọc `releases/latest/download/appcast.xml`, nên chỉ bản SemVer cao nhất được «Set as latest release». Hotfix cho dòng cũ thì bỏ tick «Set as latest release», hoặc không đính `appcast.xml`; nếu không, máy đang ở bản mới hơn bị chỉ về bản cũ.

Chuyển tiếp: máy chạy 2.1.1 trở về trước cài `Jig-2.1.2.dmg` một lần; máy 2.1.2 cài một lần bằng `.jigupdate` hay DMG của bản đầu tiên có nút; từ bản đầu có nút trở đi chỉ cần bấm Check for Updates….

### Chứng chỉ ký (làm một lần, trên Mac phát hành)

Từ 2.2.2, `Jig.app` ký bằng chứng chỉ tự ký cố định «Jig Release Signing» thay cho ký ad-hoc. Designated requirement không đổi giữa các bản (`certificate leaf = H"<sha1>"`), nên macOS giữ Full Disk Access, Documents, Downloads qua mỗi lần cập nhật. Chứng chỉ không có OU (Team ID): có Team ID thì Sparkle đòi anchor Apple và từ chối bản sau. Không notarize, nên Gatekeeper vẫn chặn lần mở đầu sau khi cài dmg. Bản `--kiem`, `--fork` và CI vẫn ký ad-hoc, trừ khi đặt `JIG_KY`.

Chứng chỉ nằm trong keychain riêng `~/Library/Keychains/jig-ky.keychain-db` có mật khẩu, trên chính máy giữ `~/.config/jig/capnhat-ed25519.key`. Chạy trong Terminal trên Mac, không qua SSH: các bước dưới hỏi mật khẩu.

**Tạo chứng chỉ.** Dùng openssl của Homebrew (`brew install openssl`):

```bash
O=/opt/homebrew/opt/openssl/bin/openssl; KC=~/Library/Keychains/jig-ky.keychain-db
T=$(mktemp -d) && cd "$T"
$O req -x509 -newkey rsa:3072 -nodes -keyout k.pem -out c.pem -days 7300 -subj "/CN=Jig Release Signing" \
  -addext keyUsage=critical,digitalSignature -addext extendedKeyUsage=critical,codeSigning -addext basicConstraints=critical,CA:false
read -rs "P12?Mật khẩu cho tệp .p12 sao lưu: " && echo && export P12
$O pkcs12 -export -legacy -inkey k.pem -in c.pem -name "Jig Release Signing" -out jig-ky.p12 -passout env:P12   # -legacy: security import không đọc được p12 AES mặc định của OpenSSL 3
rm -f k.pem   # khoá riêng chỉ còn trong .p12 (có mật khẩu) và trong keychain
```

`-subj` chỉ có `CN`, không thêm `OU`. Hạn 7300 ngày (20 năm).

**Đưa vào keychain riêng.**

```bash
security create-keychain "$KC"                 # hỏi mật khẩu keychain mới (khác mật khẩu .p12)
security set-keychain-settings -l "$KC"        # không tự khoá theo giờ, khoá khi Mac ngủ; phat-hanh.sh tự mở rồi khoá
security unlock-keychain "$KC"
security import jig-ky.p12 -k "$KC" -P "$P12" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple:,codesign: -s "$KC"   # hỏi mật khẩu keychain
security list-keychains -d user                # xem bẫy bên dưới
```

Thiếu `set-key-partition-list` thì codesign chỉ dùng được khoá sau hộp thoại «Allow»; chạy qua SSH (`./phat-hanh.sh` từ .203) không có hộp thoại nên ra `errSecInternalComponent`. Gặp lỗi đó thì chạy lại lệnh `set-key-partition-list` trên Mac.

Bẫy `list-keychains`: `create-keychain` có thể tự thêm `jig-ky` vào danh sách tìm kiếm của user. Đừng để nó ở đó: nếu lệnh cuối in ra `jig-ky.keychain-db` thì đặt lại danh sách như trước, thường là `security list-keychains -d user -s ~/Library/Keychains/login.keychain-db` (thêm các keychain khác bạn vốn có). `codesign --keychain` chỉ tìm thấy identity khi keychain nằm trong danh sách, nên `build-app.sh` tự thêm `JIG_KY_KEYCHAIN` vào lúc ký rồi trả lại danh sách cũ khi thoát. `phat-hanh.sh` đặt sẵn `JIG_KY_KEYCHAIN=jig-ky.keychain-db`; gọi thẳng `build-app.sh` thì tự đặt biến này.

**Tên identity và vân tay.**

```bash
mkdir -p ~/.config/jig && echo "Jig Release Signing" > ~/.config/jig/ky-ten   # hoặc đặt JIG_KY="Jig Release Signing" mỗi lần
security find-certificate -c "Jig Release Signing" -Z "$KC" | awk '/SHA-1/{print $NF}'
```

Ghi 40 ký tự hex vừa in thay dòng `CHUA_CO` trong `app/ky-chung-chi.sha1`, rồi commit qua PR như mọi thay đổi (`chore/…`). Còn `CHUA_CO` thì `phat-hanh.sh` dừng. Vân tay là thông tin công khai; không có biến môi trường nào thay được nó.

**Sao lưu.**

```bash
mv jig-ky.p12 ~/.config/jig/jig-ky.p12 && chmod 600 ~/.config/jig/jig-ky.p12
unset P12; cd ~ && rm -rf "$T"
```

Cất `~/.config/jig/jig-ky.p12` cùng chỗ sao lưu khoá Sparkle (`~/.config/jig/capnhat-ed25519.key`), mật khẩu .p12 trong trình quản lý mật khẩu, tách khỏi tệp. Không đưa .p12, `k.pem` hay mật khẩu vào repo.

**Kiểm.**

```bash
security find-identity -p codesigning "$KC"    # một dòng «Jig Release Signing»; CSSMERR_TP_NOT_TRUSTED là bình thường (tự ký, không tin cậy)
security unlock-keychain "$KC"
JIG_KY="Jig Release Signing" JIG_KY_KEYCHAIN=jig-ky.keychain-db zsh build-app.sh --kiem
./phat-hanh.sh --kiem-ky build/Jig.app         # không in gì, exit 0: đúng chứng chỉ ghim
rm -rf build/Jig.app; security lock-keychain "$KC"
```

`security find-identity -v` lọc chỉ identity hợp lệ (tin cậy) nên in «0 valid identities found» với chứng chỉ tự ký; đừng `add-trusted-cert` để chữa, codesign ký được khi chưa tin cậy. `--kiem-ky` đọc vân tay ở `app/ky-chung-chi.sha1`; chưa ghim thì truyền SHA-1 làm đối số thứ hai.

**Khôi phục trên máy khác** (máy phát hành mới, cần cả khoá Sparkle): chép `jig-ky.p12` và `capnhat-ed25519.{key,pub}` vào `~/.config/jig/`, rồi:

```bash
KC=~/Library/Keychains/jig-ky.keychain-db
security create-keychain "$KC" && security set-keychain-settings -l "$KC" && security unlock-keychain "$KC"
read -rs "P12?Mật khẩu .p12: " && echo
security import ~/.config/jig/jig-ky.p12 -k "$KC" -P "$P12" -T /usr/bin/codesign; unset P12
security set-key-partition-list -S apple-tool:,apple:,codesign: -s "$KC"
echo "Jig Release Signing" > ~/.config/jig/ky-ten
security find-certificate -c "Jig Release Signing" -Z "$KC" | awk '/SHA-1/{print $NF}'   # phải trùng app/ky-chung-chi.sha1 (so không phân biệt hoa thường)
```

Rồi kiểm `list-keychains` và chạy mục «Kiểm» như trên. Không ghim lại vân tay.

**Mất chứng chỉ** (mất cả keychain lẫn .p12): tạo chứng chỉ mới theo các bước trên, ghim vân tay mới, phát hành như thường. Mất chứng chỉ = mọi máy mất quyền một lần, không mất đường cập nhật (vì cập nhật dựa trên khoá EdDSA): Check for Updates… vẫn nhận bản mới, chỉ phải cấp lại Full Disk Access, Documents, Downloads một lần. Ngược lại, mất khoá EdDSA `capnhat-ed25519.key` thì mọi máy phải cài dmg.

**Kiểm tay quyền macOS qua cập nhật** (Full Disk Access, Chrome Safe Storage; script không làm được). `tests/e2e_capnhat_mang.sh` với `GIU=1` giữ lại hai bản thử ký chứng chỉ thử (bundle id `vn.classforme.jig.thu-mang`, không đụng Jig thật; chứng chỉ thử hết hạn sau 2 ngày):

1. Trên Mac: `GIU=1 CA=628 bash tests/e2e_capnhat_mang.sh`. Cuối lượt có `XANH` và các dòng `GIU` (thư mục, lệnh mở feed, lệnh mở B, lệnh dọn).
2. Chạy dòng «mở feed» (feed cổng 8387), rồi dòng «mở B»: cửa sổ Jig thử hiện, bản 2.0.0.
3. System Settings › Privacy & Security › Full Disk Access: bấm +, thêm `~/.cache/pt-promote/capnhat-giu/run/Jig.app`, bật. Làm một thao tác cần quyền (vd Argo › đăng nhập từ Chrome, sau khi khai Argo URL ở Setup của app thử); Chrome Safe Storage hỏi thì chọn «Always Allow».
4. Trong app: Jig › Check for Updates… → cài 3.0.0, app tự mở lại.
5. Đạt: mục Jig trong Full Disk Access vẫn bật và thao tác ở bước 3 chạy lại không phải xoá/thêm lại quyền. Ghi lại Chrome Safe Storage có hỏi lại không (hỏi lại thì chấp nhận được).
6. Dọn: `bash ~/.cache/pt-promote/capnhat-giu/don.sh` (tắt app thử và feed, xoá keychain thử, `tccutil reset` cho bundle id thử). Đừng chạy e2e khác trong lúc giữ bản thử: chung cổng 8386, 8387.

Bản vá gấp cho bản đã phát hành: branch `hotfix/X.Y.Z+1` từ tag, đi cùng đường PR như trên.
