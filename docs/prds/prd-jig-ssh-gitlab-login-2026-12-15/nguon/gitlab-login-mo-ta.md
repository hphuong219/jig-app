# `gitlab-login`: mô tả chi tiết

Tài liệu mô tả script `/usr/local/bin/gitlab-login` trên máy `aeh-t3-cl-203`, viết từ việc đọc mã nguồn ngày 15/12/2026.
Script do quản trị cài: root sở hữu, cài bằng `fleet-gitlab-login-run.sh`. Account team không sửa được script này.

---

## 1. Mục đích

Script cho phép `git pull`/`git push` lên GitLab công ty (`gitlab.devops.systematicfunctions.com`) từ một máy **nhiều người dùng chung một account Linux**. Nó phải giữ được ba điều:

- **Không token nào nằm trên đĩa.** Không ghi vào `~/.git-credentials`, `~/.gitconfig`, `.git/config`, keychain hay `git-credential-cache`.
- **Ghi nhận đúng người.** Mỗi lần pull/push được ghi dưới tên người đã bấm *Authorize* trên GitLab, không dưới một tài khoản chung.
- **Phiên ngắn.** Token sống khoảng 2 giờ và không có refresh token. Hết hạn thì phải đăng nhập lại.

## 2. Cách dùng

| Lệnh | Tác dụng |
|---|---|
| `eval "$(gitlab-login login)"` | In link và mã. Bạn mở link trên máy của mình, bấm Authorize, rồi terminal này pull/push được |
| `gitlab-login status` | Cho biết terminal đã đăng nhập chưa và còn bao nhiêu phút |
| `eval "$(gitlab-login logout)"` | Thu hồi token trên GitLab và gỡ các biến khỏi terminal |

Muốn một phiên Claude hay Codex pull/push được thì phải **login trong terminal trước**, rồi mở `claude`/`codex` **từ chính terminal đó**. Phiên đó kế thừa biến môi trường của terminal.

---

## 3. Cấu hình cố định trong script

```bash
GITLAB_HOST=gitlab.devops.systematicfunctions.com
GITLAB_OAUTH_CLIENT_ID=14af8625…fab43        # app OAuth "public", ID công khai được
GITLAB_OAUTH_SCOPES="read_repository write_repository"
BASE="https://$GITLAB_HOST"
HKEY="credential.$BASE.helper"               # khoá cấu hình git chỉ áp cho host này
```

- Host, app và quyền đều **viết cứng trong file**. Script không đọc cấu hình từ bên ngoài, để không ai trỏ được nó sang host hay app khác.
- Quyền chỉ gồm `read_repository` và `write_repository`, tức chỉ đủ cho git. Token không có quyền `api`.
- App là app OAuth *public* (không có client secret), nên để client ID trong script không có vấn đề gì.

---

## 4. Vì sao phải gọi qua `eval "$(…)"`

Một chương trình con **không thay đổi được biến môi trường của shell cha**. Vì vậy script làm như sau:

- **stdout chỉ chứa các lệnh `export …` / `unset …`.** Mọi thông báo cho người dùng đi qua hàm `say()` và in ra **stderr**.
- `eval` chạy các lệnh đó ngay trong shell hiện tại, nên biến được đặt vào chính terminal đang mở.

Hàm `need_eval` chặn trường hợp quên `eval`:

```bash
[ -t 1 ] && die "chạy trong eval để biến vào terminal này: …"
```

Nếu stdout là màn hình (tức không có `$(…)` bao ngoài), script dừng luôn. Nhờ vậy **token không bao giờ bị in ra terminal** và không lọt vào lịch sử cuộn màn hình hay transcript.

---

## 5. Lệnh `login`: từng bước

### 5.1. Kiểm tra trước khi chạy

- `need_eval login`: bắt buộc chạy trong `eval`.
- Nếu có biến `CLAUDECODE` thì từ chối. Claude không login hộ được, vì mỗi lệnh Bash của Claude chạy trong một shell riêng, biến không giữ lại giữa các lệnh.
- Cần có `curl` và `python3`.

### 5.2. Xin device code (OAuth 2.0 Device Authorization Grant, RFC 8628)

```
POST $BASE/oauth/authorize_device
     client_id=…  scope=read_repository write_repository
```

Phản hồi JSON được hàm `json_get` (Python chạy với `-I`, dữ liệu đi qua stdin, không ghi ra file) tách thành các trường:

| Trường | Ý nghĩa |
|---|---|
| `device_code` | Mã bí mật mà script dùng để hỏi token. Không bao giờ được in ra |
| `user_code` | Mã ngắn để người dùng đối chiếu hoặc nhập trên trình duyệt |
| `verification_uri` / `verification_uri_complete` | Link để mở. Bản `complete` đã điền sẵn mã |
| `interval` | Khoảng chờ giữa các lần hỏi (mặc định 5 giây) |
| `expires_in` | Thời hạn của mã (mặc định 300 giây) |

Nếu GitLab trả lỗi `invalid_scope`, nghĩa là app chưa được cấp quyền, thì phải báo quản trị.

### 5.3. Người dùng xác nhận

Script in link và mã ra stderr kèm lời nhắc:

> Chỉ nhập mã do CHÍNH terminal này vừa in ra. Không bấm link/mã người khác gửi qua chat.

Lời nhắc này nhằm chống **lừa ghép phiên** (device code phishing). Kẻ gian có thể tự chạy login rồi gửi link của họ cho bạn. Nếu bạn bấm Authorize, token mang quyền của bạn sẽ rơi vào terminal của kẻ đó.

### 5.4. Hỏi token liên tục (polling)

Cứ mỗi `interval` giây, script gọi:

```
POST $BASE/oauth/token
     grant_type=urn:ietf:params:oauth:grant-type:device_code
     client_id=…  device_code=<qua stdin>
```

Script xử lý từng phản hồi như sau:

| `error` | Script làm gì |
|---|---|
| *(rỗng)* | Đã có token, thoát vòng lặp |
| `authorization_pending` | Người dùng chưa bấm, chờ tiếp |
| `slow_down` | Tăng `interval` thêm 5 giây |
| `access_denied` | Người dùng bấm Deny, dừng |
| `expired_token` | Mã hết hạn, dừng |
| khác | Dừng và in lỗi |

Quá hạn `expires_in` mà chưa có kết quả thì script dừng với thông báo "hết thời gian chờ".

### 5.5. Lấy token, bỏ refresh token

Từ phản hồi, script chỉ lấy:

- `access_token`
- thời điểm hết hạn, tính bằng `created_at + expires_in` (mặc định 7200 giây)

`refresh_token` bị **bỏ đi có chủ ý** để phiên không tự gia hạn. Hết 2 giờ thì phải login lại.

### 5.6. Kiểm token vừa nhận

```
GET $BASE/oauth/token/info     (Authorization: Bearer <token>, qua stdin)
```

- Không đọc được `scope` thì script **thu hồi token ngay** rồi báo lỗi.
- Nếu `scope` có `api` (rộng hơn cần), script in cảnh báo để báo quản trị bớt quyền của app.

### 5.7. Thu hồi token cũ của terminal

Nếu terminal đang giữ một token còn hạn, script gọi `revoke` để thu hồi nó trước khi thay bằng token mới. Như vậy mỗi terminal chỉ có một token sống.

### 5.8. In lệnh đặt biến (`emit_env`)

Ví dụ terminal chưa có `GIT_CONFIG_COUNT` nào, khi đó `slot = 0`:

```bash
export GITLAB_LOGIN_TOKEN=<token> GITLAB_LOGIN_EXPIRES=<epoch> GITLAB_LOGIN_SLOT=0
export GIT_CONFIG_KEY_0=credential.https://gitlab…helper GIT_CONFIG_VALUE_0=''
export GIT_CONFIG_KEY_1=credential.https://gitlab…helper GIT_CONFIG_VALUE_1='!f(){ … }; f'
export GIT_CONFIG_COUNT=2
```

---

## 6. Cách git nhận token: `GIT_CONFIG_*` và credential helper

### 6.1. Cấu hình git qua biến môi trường

Từ bản 2.31, git đọc thêm cấu hình từ ba nhóm biến:

```
GIT_CONFIG_COUNT=N
GIT_CONFIG_KEY_i / GIT_CONFIG_VALUE_i     (i = 0..N-1)
```

Các giá trị này có tác dụng như đặt trong `git config`, nhưng **chỉ sống trong môi trường của tiến trình** và các tiến trình con. Không file nào bị sửa.

### 6.2. Hai ô cấu hình, một helper

- **Ô thứ nhất** đặt `credential.<host>.helper` bằng chuỗi rỗng. Với git, giá trị rỗng nghĩa là **xoá danh sách helper đã khai trước đó** cho host này, ví dụ `store`, `cache` hay `libsecret` trong `~/.gitconfig`. Nhờ vậy git không lấy token cũ nằm trên đĩa và không ghi token mới xuống đĩa.
- **Ô thứ hai** gắn helper của `gitlab-login`, viết dưới dạng một hàm shell nội tuyến (`!f(){ … }; f`):

```sh
f(){
  test "$1" = get || exit 0          # store / erase: bỏ qua, không lưu gì
  if token rỗng hoặc đã quá GITLAB_LOGIN_EXPIRES; then
      echo "✗ phiên GitLab hết hạn hoặc chưa đăng nhập — chạy: eval \"\$(gitlab-login login)\"" >&2
      echo quit=1                    # bảo git dừng, KHÔNG hỏi mật khẩu
      exit 0
  fi
  echo username=oauth2
  echo "password=$GITLAB_LOGIN_TOKEN"
  echo "password_expiry_utc=$GITLAB_LOGIN_EXPIRES"
}
```

Mấy điểm cần biết về helper này:

- GitLab nhận token OAuth qua HTTPS Basic auth với **username `oauth2`** và password là token.
- `quit=1` khiến git dừng ngay thay vì hiện dấu nhắc `Username:` / `Password:`. Nhờ vậy không ai bị dụ gõ mật khẩu vào máy chung.
- `password_expiry_utc` báo cho git biết khi nào token hết hạn.

### 6.3. Dùng lại ô khi login lại (`GITLAB_LOGIN_SLOT`)

- Lần login đầu, script lấy `slot = GIT_CONFIG_COUNT` hiện tại, tức là ghi tiếp sau các ô người dùng đã tự đặt, nếu có.
- Những lần login sau, script ghi đè đúng hai ô cũ (`slot` và `slot+1`). Các ô `GIT_CONFIG_*` khác của người dùng giữ nguyên.

---

## 7. Lệnh `status`

Lệnh này không gọi mạng, chỉ đọc biến môi trường:

- Không có `GITLAB_LOGIN_TOKEN`: báo chưa đăng nhập, mã thoát 1.
- Đã quá `GITLAB_LOGIN_EXPIRES`: báo hết hạn, mã thoát 1.
- Còn hạn: in host, giờ hết hạn và số phút còn lại. **Không in token.**

---

## 8. Lệnh `logout`

1. `need_eval logout`.
2. Nếu token còn hạn, script gọi `revoke`:
   ```
   POST $BASE/oauth/revoke     client_id=…  token=<qua stdin>     (RFC 7009)
   ```
   - HTTP 200: đã thu hồi.
   - Lỗi khác: báo rằng token vẫn tự hết hạn vào giờ X.
3. Gỡ hai ô `GIT_CONFIG_*`:
   - Nếu đó là hai ô **cuối cùng**, script `unset` chúng và giảm `GIT_CONFIG_COUNT`, hoặc `unset` hẳn nếu `slot = 0`.
   - Nếu sau đó còn ô của người dùng thì không thu gọn được danh sách. Khi ấy hai ô được đổi thành khoá vô hại `gitlablogin.off` với giá trị rỗng.
4. `unset GITLAB_LOGIN_TOKEN GITLAB_LOGIN_EXPIRES GITLAB_LOGIN_SLOT`.

---

## 9. Các biện pháp an toàn trong mã

| Biện pháp | Chống điều gì |
|---|---|
| Device code và token đưa vào `curl` qua **stdin** (`curl -K -` đọc "file cấu hình" từ stdin), hàm `cfg_quote` thoát `\` và `"` | Bí mật không nằm trên dòng lệnh. Trên Linux, mọi account đều thấy dòng lệnh của nhau qua `ps` hoặc `/proc/<pid>/cmdline` |
| `json_get` và đoạn Python tách token dùng `python3 -I`, dữ liệu qua stdin | Không file tạm nào chứa bí mật. `-I` chặn nạp module lạ từ thư mục hiện tại |
| `unset dev`, `unset dc`, `unset res` ngay sau khi dùng | Bí mật không nằm lâu trong biến của script |
| stdout chỉ dành cho lệnh export, cộng với `need_eval` | Token không bị in ra màn hình |
| Host, app, quyền viết cứng | Không ai trỏ được script sang host hay app giả |
| Helper rỗng xoá helper cũ, helper mới bỏ qua `store`/`erase` | Token không bị ghi xuống đĩa qua helper khác |
| `quit=1` khi hết hạn | Không có dấu nhắc mật khẩu |
| Bỏ refresh token, token sống 2 giờ, thu hồi token cũ khi login lại | Thời gian lộ ngắn, mỗi terminal chỉ một token |
| Kiểm `token/info`, cảnh báo khi có quyền `api` | Phát hiện sớm nếu app bị cấp quá quyền |
| Lời nhắc "chỉ nhập mã do chính terminal này in ra" | Chống lừa ghép phiên (device code phishing) |
| Từ chối khi có `CLAUDECODE` | Claude không login hộ người dùng |

### Giới hạn đã biết (ghi trong chú thích của script)

> Người khác dùng chung account đọc được biến môi trường của terminal này (cùng uid) trong lúc token còn hạn → logout khi xong việc.

Mọi tiến trình cùng uid đều đọc được `/proc/<pid>/environ` của nhau. Vì vậy trên account dùng chung, token được bảo vệ khỏi **đĩa và các account khác**, nhưng **không được bảo vệ khỏi người dùng chung account này** trong 2 giờ token còn hạn. Đó là lý do nên chạy `logout` ngay khi xong việc.

---

## 10. Sơ đồ luồng

```
Terminal (máy .203)                          GitLab                       Trình duyệt (máy của bạn)
──────────────────                           ──────                       ──────────────────────────
eval "$(gitlab-login login)"
  ├─ POST /oauth/authorize_device ─────────▶
  │◀──────────── device_code, user_code, link
  ├─ in link + mã (stderr) ───────────────────────────────────────────────▶ mở link, kiểm mã, Authorize
  ├─ lặp: POST /oauth/token (device_code) ─▶
  │◀──────────── authorization_pending … rồi access_token
  ├─ GET /oauth/token/info ────────────────▶ (kiểm scope)
  └─ stdout: export GITLAB_LOGIN_* + GIT_CONFIG_*  ──▶ eval đặt biến vào shell

git push
  └─ git gọi credential helper (từ GIT_CONFIG_*) ─▶ username=oauth2, password=$GITLAB_LOGIN_TOKEN
       └─ HTTPS Basic auth ────────────────▶ GitLab ghi nhận tên người đã Authorize

eval "$(gitlab-login logout)"
  ├─ POST /oauth/revoke ───────────────────▶ token hết hiệu lực
  └─ stdout: unset … ──▶ gỡ biến khỏi shell
```

---

## 11. Lỗi thường gặp

| Thông báo | Nguyên nhân / cách xử lý |
|---|---|
| `chạy trong eval để biến vào terminal này` | Quên `eval "$(…)"`. Chạy lại đúng cú pháp |
| `Claude không tự đăng nhập GitLab được` | Lệnh login đang chạy bên trong Claude. Người dùng tự login trong terminal rồi mở lại `claude` từ terminal đó |
| `không gọi được https://gitlab…` | Mạng tới GitLab có vấn đề |
| `app GitLab chưa được cấp quyền …` | App OAuth thiếu scope. Báo quản trị |
| `hết thời gian chờ` / `mã hết hạn` | Không bấm Authorize trong khoảng 5 phút. Chạy lại |
| `đã bấm Deny` | Bấm nhầm Deny. Chạy lại |
| `phiên GitLab hết hạn hoặc chưa đăng nhập` (git in ra) | Token quá 2 giờ, hoặc terminal hay phiên claude này chưa từng login. Login lại rồi mở lại claude |
| `⚠ token có quyền 'api'` | App bị cấp quyền rộng hơn cần. Báo quản trị |

---

## 12. Chế độ chỉ nạp hàm (cho bài thử)

```bash
[ "${GITLAB_LOGIN_LIB:-}" = 1 ] && return 0
```

Khi `source` script với `GITLAB_LOGIN_LIB=1`, chỉ các hàm (`emit_env`, `json_get`, `cfg_quote`…) được nạp, phần `case` chính không chạy. Chế độ này dùng để viết bài thử cho từng hàm.
