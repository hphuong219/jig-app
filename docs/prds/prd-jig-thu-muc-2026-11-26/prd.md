---
title: "Jig: mọi máy dùng một thư mục dữ liệu của Jig"
status: đã chốt 26/11, làm ở 1.21
created: 2026-11-26
updated: 2026-11-26
---

# PRD: Một thư mục dữ liệu cho mọi máy (1.21)

> **Đọc nhanh.** **Cho ai:** mọi người dùng Jig, nhất là máy cài từ trước 1.5 còn chạy trên `~/Documents/devops-tool-skill`.
> **Giải quyết:** mỗi máy đang có thể đọc dữ liệu và skill ở một chỗ khác nhau. Từ 1.21 Jig chỉ dùng `~/Library/Application Support/Jig/devops`
> và skill đóng trong app; máy cũ được chép dữ liệu sang một lần, thư mục cũ giữ nguyên.
> **Mã:** FR-140, AC-211. Không gộp vào 1.20.

## 1. Yêu cầu gốc
Phương, 26/11: «build lại phần devops.env hiện tại đang đọc từ thư mục ngoài thành thư mục của Jig đi. hạn chế việc mỗi máy cấu hình folder khác nhau».

**Đã chốt (26/11):**
1. Phạm vi là cả thư mục: `devops.env`, `du-an.json`, `resources/`, `plans/` (và mọi tệp dữ liệu khác cùng chỗ: `.jig/`, `workspace.json`) chép một lần sang `jig_cfg.NEW_ROOT`.
2. Bỏ `.skills` riêng: mọi máy dùng skill đóng trong app (`jig_cfg.IN_APP`).
3. `~/Documents/devops-tool-skill` giữ nguyên. Jig không xoá, không sửa gì trong đó, chỉ thôi đọc. Setup ghi một dòng đã chuyển, kèm ngày.
4. Làm ở 1.21.

## 2. Hiện trạng (đọc mã 26/11, nền `9f17a9c`)
| Điều | Ở đâu | Hệ quả |
|---|---|---|
| Chọn thư mục: `DEVOPS_TOOL_HOME`, rồi NEW nếu đã có, rồi OLD nếu có `.skills`, rồi NEW | `jig_cfg.pick_root` | máy cài cũ chạy trên Documents, máy mới chạy trên Application Support |
| Skill: `ROOT/.skills` nếu có, không thì `IN_APP` | `jig_cfg.SKILLS` | máy cũ chạy skill trong Documents, có thể khác bản trong app |
| Dưới ROOT: `devops.env`, `du-an.json`, `.jig/`, `plans/`, `resources/` (tệp secret đã Fetch, giá trị thật), `workspace.json`, `.skills`, `.venv` | `du_an`, `cau/sm`, `cau/matrix`, `cau/workspaces`, `cai_dat` | |
| boto3 ở `ROOT/.venv`, dùng ở `cau/sm.run_sm`, `cai_dat.aws_list`, `cai_dat.has_boto3`, `argo_token.run` | | máy cũ có venv ở Documents; Homebrew python 3.14 trên máy Phương không có boto3 |
| Dòng token trong `devops.env` dùng chung (OLD) được giữ, ở NEW thì gỡ (FR-100) | `cai_dat.shared_env`, `_drop_env_lines`, `migrate_tokens` (`9f17a9c`: Keychain đã có thì Keychain thắng) | |
| Bản dựng chép skill từ `~/Documents/devops-tool-skill/.skills` của máy dựng | `build-app.sh` | xem §6 |

## 3. Yêu cầu

### FR-140: Mọi máy dùng một thư mục dữ liệu của Jig
- **Cho** máy có dữ liệu ở `~/Documents/devops-tool-skill` (OLD) và chưa chuyển, **khi** mở Jig (cầu khởi động, trước mọi chỗ đọc ROOT), **thì** Jig chép dữ liệu sang `~/Library/Application Support/Jig/devops` (NEW) một lần: chép vào thư mục tạm cạnh NEW, kiểm sha256 từng tệp, rồi `rename` thư mục tạm thành NEW. Thư mục 700, tệp 600, giữ giờ sửa (Secrets hiện *Fetched* theo giờ sửa). Dấu `.da-chuyen.json` nằm trong NEW, có nguồn, thời điểm, số tệp, số byte, số mục bỏ qua; không có tên khoá, không có giá trị.
- **Cho** đã chuyển, **thì** Jig chỉ đọc và ghi ở NEW, không đọc OLD nữa; skill là bản trong app. OLD không đổi một byte.
- **Cho** chép hỏng giữa chừng (hết chỗ, tệp không đọc được, sha lệch, tiến trình bị giết), **thì** không có NEW dở dang, thư mục tạm bị xoá (hay bị dọn ở lần sau), lần mở sau làm lại; Setup nói lý do; phiên đó vẫn dùng OLD như trước để không mất dữ liệu.
- **Cho** nhiều tiến trình cùng mở (nhiều cửa sổ, cầu thử, chạy tay một tệp của Jig), **thì** chỉ một tiến trình chép; tiến trình khác chờ khoá rồi đọc dấu.
- **Cho** máy đã chuyển, **thì** Setup có một dòng: «Data moved from ~/Documents/devops-tool-skill on <YYYY-MM-DD>. Jig no longer reads that folder.» Hỏng thì dòng là câu lỗi. Máy chưa từng có OLD: Setup không đổi, không có phần tử mới trong DOM.
- **Cho** dòng token trong `devops.env` vừa chép sang, **thì** theo đúng FR-100: vào Keychain (Keychain đã có thì giữ Keychain) rồi bị gỡ khỏi tệp mới. Tệp cũ ở Documents không đổi.
- **Cho** venv cũ có boto3, **thì** `.venv` không được chép (venv gắn với đường và python cũ); cầu dựng lại `NEW/.venv` có boto3 ngay lúc khởi động, chạy nền, bằng đúng lệnh của nút *Install AWS tools*. Fetch, Push, liệt kê account chờ việc này xong rồi mới chạy, nên Fetch chạy được ngay sau khi chuyển. pip hỏng thì Setup hiện lỗi cài ở mục AWS như hôm nay, nút *Install AWS tools* làm lại được.

### AC-211: Ca biên của việc chuyển (mỗi ca một kiểm ở `tests/chuyen_thu_muc.py`)
| Ca | Hành vi |
|---|---|
| Máy của Phương: OLD có `.skills`, `.venv`, dữ liệu; chưa có NEW | chuyển; ROOT là NEW; skill IN_APP; dấu; Setup có dòng |
| Máy mới: không có OLD, không có NEW | ROOT là NEW; không tạo tệp nào; Setup không đổi |
| Chỉ có NEW | y như trước 1.21: dùng NEW, không đổi gì |
| Có cả hai, NEW đang dùng (có tệp, không dấu) | giữ NEW, không trộn, không đọc Documents; Setup không có dòng. Lý do: bản cũ đã chọn NEW khi NEW có, nên dữ liệu ở NEW là dữ liệu đang dùng |
| NEW có mà rỗng (hay chỉ `.DS_Store`) | chuyển như chưa có NEW |
| OLD không có `.skills` nhưng có dữ liệu | chuyển |
| OLD chỉ có `.skills`, `.venv` | không chuyển, như máy mới |
| Symlink | theo link tới tệp và tới thư mục (Jig trước đây đọc xuyên qua link), chép thành tệp thường; link gãy, link vòng, FIFO bỏ qua và đếm trong dấu; NEW không có link nào |
| Tệp lớn | chép theo khúc 1 MiB, sha256 khớp |
| Hết chỗ đĩa | kiểm chỗ trống trước khi chép; hết chỗ giữa chừng (ENOSPC) cũng không để NEW dở dang; phiên này dùng OLD; lần sau làm lại |
| Một tệp không đọc được, sha lệch | như trên, lý do nêu đường tương đối |
| macOS từ chối quyền Documents | dùng NEW (không đọc được OLD); Setup nói cách mở quyền; lần mở sau thử lại kể cả khi phiên bị chặn đã ghi vào NEW; được cấp quyền thì chuyển, tệp phiên bị chặn đã ghi được dời sang `devops-truoc-chuyen-<giờ>` cạnh NEW |
| Tiến trình bị giết giữa lúc chép | không có NEW; lần sau dọn thư mục tạm và chuyển lại |
| Bốn tiến trình cùng mở | đúng một tiến trình chép |
| Mở lần hai | không chuyển lại; tệp mới ở OLD không sang; sửa ở NEW còn nguyên |
| `DEVOPS_TOOL_HOME` do người chạy đặt | ROOT là thư mục đó, không chuyển; skill ở `ROOT/.skills` nếu có |
| Tiến trình con của cầu | dùng đúng ROOT và skill của cầu (`JIG_SKILLS`), kể cả khi NEW có `.skills` lạc |

## 4. Quyết định kỹ thuật
- **Chạy ở đâu:** `jig_move.run` được `jig_cfg` gọi lúc import, vì `ROOT` là hằng tính lúc import: chạy ở đây là chạy trước mọi chỗ đọc ROOT, ở mọi lối vào (cầu, `devops_xuat`, `argo_token` chạy tay).
- **Dấu trong thư mục tạm, rồi rename:** đề bài ghi «rename rồi ghi dấu»; ghi dấu vào thư mục tạm trước rename thì NEW và dấu có mặt cùng một lúc, không có lúc NEW đủ tệp mà thiếu dấu (khi đó lần sau sẽ coi NEW là «đang dùng» và không bao giờ hiện dòng đã chuyển).
- **Hỏng thì dùng OLD cho phiên đó:** dùng NEW rỗng sẽ làm Fill, Secrets mất tệp ngay, và việc Jig ghi vào NEW (workspace, Fetch) làm NEW «đang dùng» nên lần sau không chuyển được nữa. Ngoại lệ là bị macOS chặn: OLD không đọc được nên dùng NEW, và tệp lỗi giữ cho lần sau vẫn thử lại.
- **`DEVOPS_TOOL_HOME`:** do người chạy đặt thì thắng, không chuyển, skill lấy ở `ROOT/.skills` nếu có. Lý do: biến này là cách nói rõ «dùng bộ tool ở đây», skill cũng đọc nó; mọi bộ e2e dựng skill giả trong `.skills` của thư mục thử; người sửa skill thử được mà không dựng lại app. App mở từ Finder không có biến này. Tiến trình con thấy `DEVOPS_TOOL_HOME` do cầu đặt nên cầu truyền thêm `JIG_SKILLS` khi chính nó chọn skill.
- **Tệp phụ cạnh NEW:** `.devops-chuyen-khoa` (flock), `.devops-chuyen-loi.json` (lý do lần hỏng gần nhất, 600), `.devops-chuyen-tam-*` (thư mục tạm). Cùng ổ với NEW nên rename là nguyên tử.
- **venv:** dựng mới bằng `sys.executable -m venv` và `pip install boto3` (cùng lệnh với *Install AWS tools*), chỉ khi dấu ghi venv cũ có boto3 và python của cầu không có boto3. Test dùng wheel boto3 giả qua `CAU_PIP_NGUON`, không gọi PyPI.
- **Info.plist:** câu xin quyền Documents đổi thành «Copies your Jig data from ~/Documents/devops-tool-skill once. Jig does not change that folder.»

## 5. Cố ý không làm
- Không xoá, không sửa, không dọn `~/Documents/devops-tool-skill`. Không ghi dấu vào đó.
- Không chép `.skills` (mọi máy dùng skill trong app) và `.venv` (dựng lại ở NEW).
- Không trộn OLD vào NEW khi NEW đang dùng. Không chép lại khi OLD đổi sau lần chuyển.
- Không có nút «chuyển lại» hay «quay về Documents». Cần quay về thì đặt `DEVOPS_TOOL_HOME`.
- Không đổi nguồn skill của bản dựng (`build-app.sh` vẫn chép từ `.skills` của máy dựng), xem §6.

## 6. Skill trong app so với `.skills` cũ
- `build-app.sh` chép `argo`, `aws-sm`, `jenkins` (`scripts/*.py`, `references/*.md`) từ `~/Documents/devops-tool-skill/.skills` của máy dựng, tức máy của Phương. Skill trong app vì vậy là ảnh chụp đúng `.skills` lúc dựng.
- Đọc trong bản phát hành (`~/Downloads/Jig-<bản>.jigupdate`, không đọc Documents): 1.15.1, 1.16.0, 1.17.0 và bản dựng thử 1.20 sáng 26/11 có cùng sáu tệp, cùng sha256 (`argo.py 45ae5e5d…`, `aws_sm.py b24afa7e…`, `jenkins.py 41aa7f2f…`, `sso-setup.md a3e3dcfe…`, `gitlab.md dd2bc9f0…`, `jenkins-api.md 31cf3e54…`). Vậy với ba skill đó, mã máy Phương chạy ở 1.16 và 1.17 (`.skills`) trùng bản trong app, trừ khi `.skills` đổi sau 08:07 ngày 26/11.
- Ba skill chỉ dùng thư viện chuẩn và boto3, tìm gốc bằng `DEVOPS_TOOL_HOME` trước (Jig luôn đặt), nên chạy từ trong app vẫn đọc, ghi đúng NEW.
- Khác biệt có thể có mà bản dựng không mang theo: tệp không phải `.py`, `.md` trong `.skills`, skill thứ tư, `__pycache__`. Jig không gọi thứ nào ngoài ba skill trên.
- Rủi ro còn lại: máy dựng bản phát hành vẫn cần `.skills` ở Documents. Đề xuất cho bản sau: đưa ba skill vào repo.

## 7. Rủi ro
- Documents bị chặn ngay lần mở đầu trên máy mới (chưa từng có OLD) thì Jig không biết OLD có hay không, nên Setup báo lỗi chặn (câu nói rõ là chỉ cần mở quyền nếu trước đây dùng thư mục đó).
- pip không tới được PyPI ngay sau khi chuyển: Fetch báo thiếu công cụ AWS và Setup có nút cài lại, như máy mới.

## 8. Thước đo
- `tests/chuyen_thu_muc.py` xanh trên .203; `tests/chuyen_thu_muc_loi.py` bắt đủ các lỗi cố ý.
- `tests/e2e_chuyen_wk.sh` trên Mac, HOME giả: NEW đủ tệp; Fill đọc đúng tệp secret giả; Setup có dòng đã chuyển; OLD không đổi một byte; mở lần hai không chuyển lại.
- `e2e_ws_wk` có `CAY_117`: SM-WC1 giữ nguyên.
