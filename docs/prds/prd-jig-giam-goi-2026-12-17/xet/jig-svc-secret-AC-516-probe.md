# XÉT — `tests/e2e_gop_cau.sh` chưa có nhánh `probe` (AC-516) · jig-svc-secret · 2026-12-21

Nhánh release/2.4.4, đầu 2d87e0e. Chỉ đọc, không sửa mã.

## Kết luận ngắn
- AC-516 **không** đòi e2e gộp cầu đi qua `probe`. E-S21 (`prd.md:712`) chỉ nêu hai bản giả: `boto_gia.py` của `tests/e2e_secret_midnight_gia.py` và `boto.py` của `tests/e2e_prod_cau.sh`. Cả hai đã học `probe` (`tests/e2e_secret_midnight_gia.py:54`, `tests/e2e_prod_cau.sh:17`). Plan (`plan/jig-svc-secret.md:199`) và phạm vi đơn vị AC-516 (`.shield/units.toml:5493`) cũng không có `e2e_gop_cau.sh`.
- Thiếu nhánh này **không làm mất bằng chứng nào** hiện có. Lý do nằm ở mục dưới.
- Chủ tệp: `jig-svc-jenkins` (`.shield/chu.toml:77-78`). Lệnh `python3 ../shield/chu.py ai` không chạy được, vì không có `shield/chu.py` ở `../` hay ở `./`, nên tra thẳng `chu.toml`.
- Đề nghị: đóng ghi chú QC «chưa có nhánh probe» với lý do không cần cho AC-516. Nếu muốn làm cứng thêm, mở một AC nhỏ, tuỳ chọn (dưới đây). Việc đó do chủ tệp (jenkins) hoặc QC làm, không phải Secrets.

## Vì sao không mất bằng chứng
1. Cầu thử của gộp chạy với `AWS_CONFIG_FILE="$t/aws-config"` (`tests/e2e_ws_cau.sh:58`), nhưng `ws_trang_thai` và `gop_trang_thai` (`tests/e2e_gop_cau.sh:165-172`) **không ghi** tệp đó. Vì vậy `sso.profiles()` trả rỗng.
2. `midnight._probe` (`man/secret/cau/midnight.py:99-101`) gửi `items=[]` vào `sm_ds.probe`. Hàm này trả `{"env": {e: []}, "sts": []}` ngay, **không mở tiến trình** (`nguon/aws/sm_ds.py:135-137`). Như vậy `gia/smboto.py` và `E2E_SM_BOTO` không bao giờ nhận lệnh `probe` trong e2e gộp.
3. Trước AC-516, Midnight chạy `locate` của skill giả (`tests/e2e_gop_cau.sh:91`, trả `p-<mã>`). Nhưng `env_map` lọc `x in names` (`midnight.py:174`), mà `names` rỗng, nên màn vẫn không hiện profile nào. Trước và sau AC-516, phần nhìn thấy giống nhau.
4. Không assert nào của gộp đọc dòng `locate` trong `sk.jsonl`: `tests/e2e_gop_kho.py` chỉ lọc `answer`, `mr-gop`, `DA-DAY`; `tests/e2e_gop_wk.js` chỉ đếm.
5. Bằng chứng AC-207 phía Secrets (`e2e_gop_kho.py:89-121`) đi theo đường `/sm/do` → `sm.sm_measure` → `locate` của skill giả (`man/secret/cau/sm.py:340-351`). AC-516 giữ nguyên đường này, nên nhánh `locate` ở `e2e_gop_cau.sh:91` **phải giữ**. Chế độ kho (`tests/e2e_gop_wk.sh:22-23`) chạy cầu riêng, thoát trước phần WebKit, nên lượt dò nền của trang không chen vào `aws.measured` của `/sm/day-lap`.

## Lỗ hổng tiềm ẩn (không phải lỗi hôm nay)
Nếu sau này có người thêm `aws-config` cho gộp, chẳng hạn để thử Midnight theo Project, thì `probe` sẽ đi qua `gia/smboto.py:119-121` sang `sm_boto` **thật** của bản chép. Khi đó nó dùng boto3 thật nếu máy có. Endpoint SSO trỏ `127.0.0.1:9` nên sẽ hỏng nhanh thành `st:"sso"`, nhưng kết quả phụ thuộc máy và không gọi AWS thật một cách có chủ ý. Hôm nay chưa ai đi đường này.

## AC đề xuất (tuỳ chọn, cỡ S, chủ tệp `jig-svc-jenkins` hoặc QC; Secrets không sửa được tệp này)
**AC-?: bản giả `gia/smboto.py` của e2e gộp không bao giờ chạy `sm_boto probe` thật.**
- **Sửa ở:** `tests/e2e_gop_cau.sh:113-122`, khối heredoc `gia/smboto.py`. Thêm nhánh `A[:1] == ["probe"]` trước `else`:
  - gọi `nk.ghi("boto")`, cần `sys.path` tới `gia/` như `khong-co.py:86`;
  - in `{"p": {q: {"st": "sso", "arn": "", "account": "", "envs": {e: 0 ...}} for q in --profile}}`.

  Khuôn JSON lấy theo `nguon/aws/sm_ds.py:146-168`. Sửa luôn chú thích ở `:111-112`.
- **Tuỳ chọn mạnh hơn** (nếu muốn bằng chứng AC-207 cho luồng dò nền): ghi `aws-config` có `p-pay`, `p-tool` trong `gop_trang_thai`, và cho `probe` giả trả `st:"ok"` kèm `p-<JIG_DU_AN>`. Sau đó `e2e_gop_kho.py` assert:
  - dòng `["boto", "pay", "probe", ...]` chỉ mang `pay` khi mở Secrets của Pay Core;
  - Midnight của Tooling không thấy `p-pay`.

  Cỡ thành M; chạm `tests/e2e_gop_kho.py` (jenkins) và nhiều assert AC-207 khác.
- **Falsifier:**
  - có `aws-config` mà mở trang Secrets trong e2e gộp vẫn sinh tiến trình `sm_boto` thật (dò bằng `E2E_SM_BOTO` hay `import boto3` trong nhật ký);
  - (bản mạnh) lượt dò nền của Tooling ghi `sk.jsonl` với `JIG_DU_AN=pay`, hoặc Midnight Tooling hiện `p-pay`.
- **Chạm:** không chạm lõi, không chạm stack. Chạm chủ khác: `jig-svc-jenkins` (chủ tệp). Viết hay sửa test là việc của QC hoặc chủ tệp, không phải Secrets.

## Ai làm
- Secrets: không có việc trong mã màn. AC-516 đủ theo E-S21.
- Nếu lead muốn làm AC tuỳ chọn: giao `jig-svc-jenkins` (chủ `tests/e2e_gop_cau.sh`) hoặc QC, và chạy e2e trên Mac.
