# XÉT tech-debt — jig-svc-secret (2026-12-22, release/2.4.4)

Nguồn: docs/prds/tech-debt.md (S-2), docs/prds/prd-jig-giam-goi-2026-12-17/review/jig-svc-secret.md (S-4..S-7).
Chỉ đọc mã, không chạy test. Mọi tệp dưới đây thuộc phần jig-svc-secret; không chạm lõi, không chạm chủ khác, không cần đổi stack.

## Đề nghị chung
- **Làm:** S-2, S-4, S-7. Cả ba là một chỗ sửa nhỏ, có falsifier rõ, chỉ dùng boto3/subprocess giả.
- **Không làm:** S-5 (chỉ mất câu báo khi không có profile nào, mà lúc đó cũng không có nguồn để dò).
- **Để Authority chọn:** S-6. Đó là account id và email của chính người dùng, hiện trên máy của họ. Che thì nhất quán với probe, nhưng mất account trên dòng DRY-RUN.

## S-2 — `_sts_bay` không được gỡ khi lượt chủ ném ngoại lệ
- **Nguyên nhân:**
  - `nguon/aws/sso.py:156-164`: lượt chủ chỉ `del _sts_bay[profile]` (dòng 160) ở đường thành công. `finally` (dòng 163-164) chỉ `b[0].set()`.
  - Nếu `_sts_run` ném ra ngoài OSError/TimeoutExpired (chẳng hạn `owner.child_env` ném), bản ghi `b` đã set mà không có `"r"` vẫn nằm trong `_sts_bay`.
  - Từ đó mọi lời gọi `sts(p)` không fresh, sau khi bản nhớ hết hạn, đều rơi vào `sso.py:152-154`: chạy `_sts_run` riêng, không ghi `_sts_memo`.
  - Hậu quả: profile đó mất cả bản nhớ 60 giây lẫn single-flight, cho tới khi có `forget()` hay một lượt fresh.
  - Chưa thấy đường nào ném thật, nên đây là nợ phòng thủ.
- **AC đề xuất (AC-S2):** «Lượt sts chủ ném ngoại lệ thì `_sts_bay` không còn bản ghi của lượt đó. Lời gọi `sts(p)` kế tiếp mở lượt mới và ghi `_sts_memo` như thường.»
  - Cách vá: trong `finally`, dưới `_sts_lock`, `if _sts_bay.get(profile) is b: del _sts_bay[profile]`, rồi mới `b[0].set()`.
  - Phải giữ: lượt đã bị `forget()` hay fresh thay chỗ thì không gỡ bản ghi của lượt mới (phép so `is b`).
- **Falsifier:**
  1. Vá `_sts_run` để ném RuntimeError ở lần một, trả rc=0 ở lần hai.
  2. `sts(p)` lần một ném. Sau đó `sts(p)` lần hai.
  3. Kết quả sai là `_sts_memo` không có `p`, hoặc `p` vẫn còn trong `_sts_bay`.
  - Thêm một phép thử: lượt cũ ném sau khi lượt fresh đã thay chỗ thì `_sts_bay[p]` vẫn là bản ghi của lượt fresh.
- **Cỡ:** S, khoảng 3 dòng. Không thêm dict hay Thread mới, nên không đụng pham_vi.

## S-4 — một profile ném ngoại lệ lạ làm hỏng cả lượt probe
- **Nguyên nhân:**
  - `nguon/aws/sm_boto.py:285-307`: `one()` chỉ bắt `BotoCoreError` và `ClientError`, ở dòng 291 và 303.
  - Một `KeyError`, `ValueError` hay `TypeError` từ một profile (config SSO hỏng, hay `e.response` thiếu khoá ở dòng 305) sẽ ném lại ở `dict(ex.map(one, items))` (dòng 313).
  - Cả lệnh rc≠0. `sm_ds.probe` (`nguon/aws/sm_ds.py:151-157`) trả `loi` cho mọi env, và `aws.measured` giữ bản cũ (`man/secret/cau/midnight.py:103-104`).
  - Không phải hồi quy, vì `locate` cũ cũng hỏng cả lượt. Nhưng nay một profile kéo theo mọi env.
- **AC đề xuất (AC-S4):** «Ở probe, một profile ném ngoại lệ bất kỳ (ngoài lỗi SSO) chỉ làm profile đó st=auth. Profile khác vẫn được đếm env, và lệnh vẫn rc 0.»
  - Cách vá ở bước sts: thêm nhánh `except Exception` → `st="auth"`.
  - Cách vá ở bước list: thêm nhánh `except Exception` → `loi_list=type(e).__name__`.
  - Dòng 305 đổi sang `(e.response.get("Error") or {}).get("Code")`.
  - Không in thông điệp ngoại lệ, để không lộ ARN.
- **Falsifier:** boto3 giả, `get_caller_identity` của profile B ném `ValueError`, profile A ok và có 2 secret `env/dev...`.
  - Kết quả sai là rc≠0, hoặc `env["dev"]` không chứa A, hoặc B có st khác "auth".
- **Cỡ:** S.

## S-5 — không còn profile SSO nào thì dò xoá `aws.measured` và không báo gì
- **Nguyên nhân:** `nguon/aws/sm_ds.py:143-144` trả env rỗng khi `ids` rỗng. `man/secret/cau/midnight.py:105-106` gán `set()` cho mọi env, và `loi_do` rỗng.
- **Đề nghị:** không làm. Không có profile thì cũng không có nguồn; chỉ mất câu «No AWS SSO profile».
- **AC nếu Authority muốn:** «Không có profile SSO thì `loi_do` của mọi env là "No AWS SSO profile in ~/.aws/config."»
  - **Falsifier:** `sso.profiles()` giả trả `[]` → `loi_do` rỗng.
  - **Cỡ:** S.

## S-6 — log dry-run Push trả cho trang mang account id, có thể cả ARN role và email
- **Nguyên nhân:**
  - `nguon/aws/sm_boto.py:414` ghi `[LỖI] key: ClientError: <msg>`. Câu AccessDenied có `arn:aws:sts::<12 số>:assumed-role/<role>/<email>`.
  - `sm_boto.py:437` ghi `DRY-RUN upload -> account=<12 số>`.
  - Log đi qua `nguon/aws/sm_ds.py:174-178` (`plan_upload`) rồi `sm.py` `{"loi","log"}` tới trang, không được che.
  - Skill cũ in cùng nội dung, nên đây không phải hồi quy.
- **AC (tuỳ Authority):** «Log Push trả cho trang không chứa dãy 12 chữ số liền: thay bằng "…", như `loi_do` của probe.»
  - Cách vá: `re.sub(r"\b\d{12}\b", "…", log)` ở `sm_ds.plan_upload` (dòng 178).
- **Falsifier:** `_run` giả trả log có `account=123456789012` và một ARN đủ → kết quả của `plan_upload` vẫn chứa `123456789012`.
- **Đánh đổi:** dòng DRY-RUN mất account. Với PROD, người dùng có thể đang dựa vào dòng đó để biết mình đẩy đúng tài khoản. Cần Authority chọn.
- **Cỡ:** S.

## S-7 — Compare with code: repo hỏng do `die()` của skill chỉ báo «1»
- **Nguyên nhân:**
  - `doi_chieu_env.py:139` và `doi_chieu_env.py:193` bắt `SystemExit` rồi ghi `str(e)[:200]`. `str(SystemExit(1))` là "1".
  - Câu thật được `die()` (`bo-skill/jenkins/scripts/jenkins.py:39-41`) in ra stderr của tiến trình, không vào `loi` của repo.
  - Người dùng thấy repo lỗi «1».
- **AC đề xuất (AC-S7):** «Repo hỏng vì skill dừng (SystemExit) thì `loi` của repo là câu đọc được, không phải mã thoát.»
  - Vá trong phần mình, không sửa skill của jenkins: bắt `SystemExit` riêng, ghi `loi = "The Jenkins skill stopped while reading <repo>."`.
  - Thêm câu `[LỖI] …` nếu lấy được. Muốn lấy được thì phải thay `J.die` trong tiến trình doi_chieu_env bằng hàm ném một Exception mang msg. Cách đó gọn nhưng đụng toàn cục của module J trong tiến trình con; chọn ở PLAN.
- **Falsifier:** `pull` giả gọi `sys.exit(1)` cho repo X → `loi` của X là "1", hoặc là chuỗi chỉ gồm chữ số.
- **Cỡ:** S.
- **Nghi kèm (không làm ở đây):** D-126 «GitLab ≤ 8 lời gọi đồng thời» tính theo tiến trình hay theo Mac? `POOL=8` của riêng doi_chieu_env cộng với màn Git hay Waiting có thể vượt 8. Câu hỏi cho lead.

## Chạm chủ khác / lõi / stack
- Không. Tất cả nằm trong `nguon/aws/**` và `doi_chieu_env.py`.
- `bo-skill/jenkins` không phải của tôi, và không cần sửa.
- Test thuộc jig-svc-qc.
