# XÉT tech-debt — jig-svc-qc (2026-12-22)

Nguồn: docs/prds/tech-debt.md mục «Công cụ cổng» và «Test chập chờn». Chỉ chẩn đoán, không sửa mã.
Chủ ba tệp công cụ: `.shield/chu.toml:27` (chưa commit) đã ghi `[qc] tep = mac.py, sj_dau.py, bo_do.py` (Authority 2026-12-22) — mục 1–3 không chạm chủ màn.
Đo trên Mac của Authority (14 nhân), cây release/2.4.4 @ 64ba2b9.

## 1. AC-737 — mac.py chạy e2e tại chỗ trên Mac; biên lai AC-717

**Nguyên nhân (hai lớp):**
- `.sas-jig/shield/mac.py:27` SSH mặc định `ssh -F ~/projects/phuonglh/.tailscale/ssh_config` (đường của .203); `:168-170` `day_ma` rsync sang `mac:cfm-devops-console`; `:185` chạy kịch bản qua ssh; `:225` `cmd_giao` hỏi Mac qua ssh. Trên Mac này không có ssh_config đó → mọi `mac.py e2e|giao` đỏ trước khi chạy kịch bản.
- `.shield/units.toml:5340` receipt AC-717 = `mac.py e2e tests/e2e_git_midnight_wk.sh` — gọi thẳng kịch bản `_wk`, không qua vỏ `e2e_thu.sh`. Biên bản cuối `.shield/sas-jig/bien-ban/20261202-084247-e2e-e2e_git_midnight_wk.json`: exit 1 sau 0,4 s, `line 14: T: unbound variable`. Tức là có sửa mac.py thì AC-717 vẫn đỏ. Các màn khác đã có vỏ `_mac.sh` (vd `tests/e2e_cho_midnight_mac.sh`); Git thì chưa có.

**AC-737 đề xuất:** khi chạy trên Darwin mà không đặt `SAS_JIG_SSH`/`SAS_JIG_MAC`, `mac.py e2e` chạy `/bin/bash <tep>` ngay trong `goc` (bỏ rsync và ssh). `mac.py giao` chạy `KB_GIAO` bằng python cục bộ. Biên bản vẫn ghi đủ khoá như cũ (`exit`, `ma_nguon`, `tep_sha`, `sha_tep`, `duoi`), thêm `"may": "tai-cho"`. Đặt `SAS_JIG_SSH` thì vẫn đi đường từ xa như trước.
Kèm theo (AC-717): thêm vỏ `tests/e2e_git_midnight_mac.sh` theo mẫu `e2e_cho_midnight_mac.sh`, nhận một dải cổng riêng. Receipt AC-717 trỏ vào vỏ đó; thêm vỏ vào scope AC-717 và vào mục e2e của `man/git/tests/TESTS`.

**Falsifier:** test mới, tầng `check`, ≈ 1 s. Dùng repo tạm theo mẫu `tests/sj_dau_phat_hanh.py`, có `build-app.sh` tối thiểu và `tests/e2e_x.sh` (in `ok AC-901`, exit 0). PATH chứa `ssh`/`rsync` giả, gọi tới là ghi vào tệp đếm.
- Mã HEAD: `ssh`/`rsync` giả bị gọi, chưa có biên bản exit 0 → đỏ.
- Mã vá: không lời gọi ssh/rsync nào; biên bản exit 0, `duoi` chứa `ok AC-901`, `sha_tep` khớp. Kịch bản `exit 3` thì biên bản ghi exit 3. Đặt `SAS_JIG_SSH` thì ssh giả bị gọi.
- Đột biến giữ hành vi (vd đổi chỗ chụp mã trước/sau khi chạy) → test vẫn xanh.
- AC-717 thật là e2e WebKit: tầng `Mac`, QC chạy một lần sau khi vá rồi ghi biên bản.

**Cỡ:** S (mac.py ~25 dòng + vỏ 8 dòng + test). Theo chu.toml thì không chạm chủ khác. Vỏ e2e Git nằm ở `tests/` nên là việc của QC; nên báo jig-svc-git biết vì AC-717 là của màn Git. Sau AC-737 thì chạy được nợ «biên bản e2e AC-732» (`tests/e2e_sm_sso_that_mac.sh`).

## 2. AC-736 kéo rộng — bỏ Makefile, CHANGELOG.md khỏi «tệp nguồn»

**Nguyên nhân:** `.sas-jig/sword/sj_dau.py:350-353` `tep_nguon_doi` chỉ bỏ `tests/`, `docs/`, `*/tests/`.
**Đo lại từ mốc v2.4.3 (c47e25a)**, script `scratchpad/td/do736.py`, thay `tep_nguon_doi` trong tiến trình:

| Bỏ khỏi «tệp nguồn» | Đơn vị bị kéo | ✗ e2e |
|---|---|---|
| (như hiện tại) | 115 | 59 |
| Makefile, CHANGELOG.md | 112 | 56 |
| + mọi `*.md`, VERSION, TESTS, `.claude/`, `.shield/`, `.sas-jig/` | 112 | 56 |
| + app/main.swift, cau/runner.py (chỉ để so) | 96 | 41 |

**Kết luận:** bỏ Makefile và CHANGELOG.md chỉ bớt 3 đơn vị. Đa số đơn vị bị kéo là đúng: tệp trang thật sự đã đổi trong 2.4.4, gồm `man/argo/trang/argo.js` (72 đơn vị có trong scope), `man/secret/trang/sm.js` (66), `man/git/trang/git.js` (60), `cau/export.py` (57), `cau/runner.py` (57). Gốc của «kéo rộng» là scope Midnight rất thô (cả trang trong scope của hàng chục AC). Không nên vá ở sj_dau.
**AC đề xuất (XS):** `tep_nguon_doi` bỏ thêm tệp thủ tục: `*.md`, `Makefile`, `VERSION`, `TESTS`, `.claude/**`, `.shield/**`, `.sas-jig/**`.
**Falsifier:** mở rộng `tests/sj_dau_phat_hanh.py` thêm một ca. Commit sau mốc chỉ đổi `Makefile` và `CHANGELOG.md`, cả hai nằm trong scope của một đơn vị có e2e. Mã HEAD kéo đơn vị đó (✗ e2e); mã vá kéo 0. Ca cũ «nguồn đổi sau biên bản thì đỏ lại» phải còn xanh. Tầng `check`, +0,3 s.
**Cỡ:** XS. Không chạm chủ khác. Phần 56 ✗ còn lại là việc thu hẹp scope trong `units.toml`, của các chủ màn. Từ mốc 2.4.4 cổng kéo 0 nên không gấp; đề nghị lead cân nhắc có mở hay không.

## 3. bo_do.py TEP_DO bỏ sót receipt `man/<màn>/tests/x.py`

**Nguyên nhân gốc đã sửa ở D-GH-4 (d2acd37, Jig 2.1.0):** `.sas-jig/shield/bo_do.py:115` nay là `(?:^|\s)((?:man/[\w-]+/)?tests/…)`. Thử trực tiếp: `python3 man/ssh/tests/a.py` → bắt được. Mục trong trí nhớ lead (2026-12-02) đã cũ.
**Còn sót (đo trên units.toml hiện tại, 1 đơn vị):** khi đường tệp không đứng sau khoảng trắng thì TEP_DO không bắt, cụ thể sau `=`, sau dấu nháy hay sau `./`:
- `f=tests/x.sh`, đúng ca AC-427 ở `units.toml`;
- `"man/a/tests/b.py"`;
- `./tests/a.py`.

Ngoài ra `(cd man/ssh && python3 tests/a.py)` bị đọc thành `tests/a.py` ở gốc, sai tệp.
Hậu quả: P-FIT-J-DO không đòi tệp đó phải nhắc mã đơn vị; `sj_dau.tep_test` (`sj_dau.py:61-62`) trả rỗng, nên bước «khai test» của đơn vị không thấy test. AC-427 hiện lọt nhờ nhánh `test` ở `bo_do.py:138`.
**AC đề xuất (XS):** đổi lookbehind thành `(?:^|[\s='"(;])`, nhận `./` ở đầu. `cd <dir> &&` thì báo «không xác định» chứ không đoán sai tệp.
**Falsifier:** test bảng nhỏ gọi `bo_do.TEP_DO.findall` trên 6 dạng lệnh. Mã HEAD đỏ 3 dạng (`=`, nháy, `./`); dạng `python3 man/x/tests/y.py` phải xanh ở cả hai bản. Đặt trong `tests/sj_dau_phat_hanh.py` hoặc một tệp `tests/bo_do_tep.py` mới (có dòng trong `tests/LOI`). Tầng `check`, < 0,1 s.
Lưu ý: vá xong P-FIT-J-DO có thể đỏ ở AC-427 (`tests/e2e_api_midnight_wk.sh` phải nhắc AC-427). Kiểm trước khi gộp; nếu đỏ thì đó là nợ thật của màn API.
**Cỡ:** XS. Không chạm chủ khác (trừ khả năng lộ AC-427 của jig-svc-api).

## 4. Test chập chờn / đỏ

| Test | Tái hiện trên Mac | Nguyên nhân | Sửa ở đâu | Cỡ |
|---|---|---|---|---|
| `tests/ssh_giu.py` (AC-114, «chữ ra nhanh») | 5/5 xanh (≈ 17 s); 4/4 xanh dưới tải 28 tiến trình `yes` (≈ 20 s) | `tests/ssh_giu.py:137-138`: gửi `seq 1 300; cd /` rồi `time.sleep(0.8)` cố định mới ngắt và đọc lịch sử. Máy tải nặng (.203) thì seq chưa chạy xong. Còn sleep cố định ở :210, :296, :510 | Trong test (QC): thay sleep bằng `wait(lambda: sessions()[first][1] == "/")`, vì `cd /` sau seq là mốc xong. Không phải lỗi mã | XS |
| `tests/argo_log.py` (AC-259, tên tệp theo phút) | 5/5 xanh (≈ 4,2 s); 3/3 xanh dưới tải (≈ 9 s) | Phép kiểm :204-206 «trùng tên thêm -2» tải 2 lần 60 000 dòng; tên gồm `%Y%m%d-%H%M` (`man/argo/cau/argo_log.py:223`). Hai lần tải rơi vào hai phút khác nhau thì lần hai không có `-2` → đỏ. :194 cũng hỏng khi chạy qua nửa đêm. Đỏ tất định khi qua ranh giới phút, xác suất ≈ khoảng cách hai lần tải / 60 s | Trong test (QC): ghim đồng hồ, vá `argo_log.time` bằng một module giả có `strftime` cố định trong khối Download. Không phải lỗi mã: hành vi «phút mới thì tên mới» là đúng | XS |
| `tests/tach_cau.py` (AC-128) và `tests/tach_fe.py` (AC-129) | Đỏ tất định 0,0 s: `git show b1f37e6:cfm-devops-console/devops_cau.py` → fatal | Repo được khởi tạo lại không kèm lịch sử (D-GH-3, 8dc7ba6). `b1f37e6` (`tests/tach_cau.py:33`) và mốc `63b1244` trong receipt (`units.toml:1255`, `:1278`, qua `tests/tai_moc.py`) không còn. Hai test không nằm trong make check (Makefile:37 chỉ `ast.parse`); chỉ biên lai AC-128/AC-129 đỏ | Không sửa được bằng test: phép so «tách không đổi hành vi» chỉ có nghĩa ở commit tách. Đề xuất: AC-128, AC-129 `retired` kèm lý do «đã chứng ở 63b1244, repo cũ; lịch sử không còn sau D-GH-3». Hoặc, nếu còn repo cũ trên máy nào đó, đặt `tai_moc.py` đọc từ remote đó. Authority chọn | XS |
| `tests/pty_cau.py` AC-186 dưới bash 3.2 | 3/3 xanh; 5/5 xanh khi để bash 3.2 (`/bin/bash` của Mac) đứng đầu PATH, ≈ 12,7 s | Chỉ gặp trên .203 (Linux, bash 3.2 tự dựng và đặt đầu PATH). Mac luôn có bash 3.2 ở /bin, nên điều kiện cũ thực chất là điều kiện của Mac và đã xanh. Còn sleep cố định ở pty_cau.py khối AC-186 (`time.sleep(0.4/0.3/0.25)`, ≈ dòng 366-382) | Đề xuất đóng mục: không tái hiện trên máy duy nhất còn lại. Nếu tái phát trong check thì ghi bay.md rồi mở XÉT | — |

Không mục nào là lỗi mã của chủ màn. ssh_giu và argo_log sửa trong test, AC chung cỡ XS:
- `ssh_giu.py:138`: thay `sleep` bằng chờ mốc `cd /`.
- `argo_log.py` khối Download: ghim đồng hồ.

Falsifier là dựng đúng điều kiện đỏ cũ, xem test mới chịu được. Với argo_log, tạo đồng hồ giả nhảy phút giữa hai lần tải: bản test cũ đỏ, bản mới xanh. Với ssh_giu, chèn `sleep 2;` trước `seq` trong lệnh gửi: bản cũ đỏ «chữ ra nhanh», bản mới xanh. Tầng giữ nguyên `check`.

## 5. Nợ test Midnight — ước lượng

Nguồn: trí nhớ lead 2026-12-08 [AC-392]. Chưa có test DOM Midnight cho những điều dưới đây. Một phần đã có ở chỗ khác: `tests/gop_jenkins.test.cjs` có AC-202 phần header, `tests/e2e_ws_wk.sh` nhắc AC-200, AC-202.

| Mã | Điều cần kiểm | Ghi chú | Cỡ | Chạm chủ |
|---|---|---|---|---|
| AC-197, AC-200, AC-202 | env và mục đang xem nhớ theo workspace trên trang Midnight | Lead ghi «cần AC trước»: hành vi Midnight chưa được chốt lại. Phải XÉT với vo trước khi QC viết test | S (test) + XÉT vo | jig-svc-vo |
| AC-207 | ghi tách từng Project (git/argo/secret khoá nút khi chọn hai Project) trên DOM Midnight | `tests/gop.py`, `gop_jenkins.test.cjs` phủ phần cầu và Jenkins; thiếu ca DOM cho git/argo/secret | M (3 trang, node:test với DOM giả sẵn có) | git, argo, secret (chỉ xác nhận hành vi) |
| FR-107 | Ask Claude từ một lỗi: DOM nút và lời gọi | Chưa có test nào nhắc FR-107 | S | vo hoặc ssh (nơi đặt Ask Claude): cần XÉT |
| FR-110 | màn rỗng/màn lỗi có hành động ở mọi Công cụ (lead ghi «tab Files») | Chưa có test nhắc FR-110 | S–M (mỗi màn một ca) | mọi màn (chỉ xác nhận) |

Tổng: M, khoảng 1–2 phiên QC sau khi vo chốt hành vi AC-197/200/202. Đề xuất mở một phiên «DUYỆT bộ test Midnight» trước để đối chiếu cái đã phủ với cái còn thiếu, rồi mới viết test.

## Câu hỏi cho lead / Authority
1. AC-128/AC-129: cho retired, hay còn repo cũ có `63b1244`?
2. Mục 2: chỉ làm phần XS, hay mở việc thu hẹp scope Midnight trong units.toml (của các chủ màn)?
3. Mục 1: vỏ `tests/e2e_git_midnight_mac.sh` QC viết luôn trong AC-737 được không?
