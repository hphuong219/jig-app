# Jenkins REST API mà `jenkins.py` dùng

Đọc file này khi cần biết script gọi endpoint nào, hoặc khi gỡ lỗi. Không gọi các endpoint POST bằng tay: mọi POST phải
đi qua `trigger` / `answer` / `autoapprove` để có gate, kiểm tra param và bước `--yes`.

`{job}` = URL job, dạng `<JENKINS_URL>/job/AEH/job/<productLine>/job/<ENV>/job/…/job/<repo>/`; `{b}` = `{job}<số build>/`.
**productLine** = folder ngay dưới `/job/AEH`. Repo có thể nằm trong sub-folder (vd `acn4e-viper/boundaries/`);
`findjobs` quét tối đa 3 cấp.

| Method | Endpoint | Dùng để |
|---|---|---|
| GET | `/me/api/json?tree=id,fullName` | `check-auth` |
| GET | `/job/AEH/api/json?tree=jobs[url]` | Liệt kê product line |
| GET | `/job/AEH/job/<pl>/job/<ENV>/api/json?tree=jobs[name,url,jobs[…]]` | Tìm job của repo, tổng quan lastBuild |
| GET | `{job}api/json?tree=builds[…]{0,100}` | Lịch sử build, so khớp target (sha / rc-tag) |
| GET | `{job}api/json?tree=property[parameterDefinitions[name]]` | Param job khai báo |
| POST | `{job}buildWithParameters` (form) · `{job}build` | **Trigger** → `201` + `Location: …/queue/item/<id>/` |
| GET | `/queue/item/<id>/api/json?tree=executable[url],cancelled` | Queue → URL build |
| GET | `{b}api/json` · `{b}consoleText` | Thông tin build, log |
| GET | `/computer/api/json?tree=computer[executors[currentExecutable[url]],oneOffExecutors[…]]` | Build đang chạy / pause |
| GET | `{b}wfapi/pendingInputActions` | Input đang chờ: `[{id, message, proceedText, inputs}]` |
| POST | `{b}input/<id>/proceedEmpty` · `{b}input/<id>/abort` | **Approve** / **Reject** input |
| POST | `{b}input/<id>/submit` form `json={"parameter":[…]}&proceed=<proceedText>` | **Approve** input có tham số (`answer --param`) |

Build khớp target khi: param `RC_TAG` == target, hoặc `IMAGE_TAG` == target (sha khớp theo prefix), hoặc
`displayName` == target / kết thúc bằng `-<target>` / chứa sha.

Xác thực: Basic `userId:apiToken`. Request bằng API token thường không cần CSRF crumb; nếu Jenkins vẫn trả
403 "No valid crumb", script tự lấy crumb ở `/crumbIssuer/api/json` rồi gửi lại.
