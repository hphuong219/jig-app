# XÉT tech-debt — jig-svc-jenkins · 2026-12-22

Nhánh release/2.4.4, đầu 64ba2b9. Chỉ đọc mã, không sửa, không chạy test.
Viết tắt: K = `jenkins_cfm.py`, WR = `nguon/jenkins/waiting_read.py`, WC = `nguon/jenkins/wf_cfm.py`, C = `man/jenkins/cau/jenkins.py`.

## 1. Lượt nền: một 403 tạm ngừng cả cụm 15 phút

**Nguyên nhân.**
- `K:157-163` (`Guarded.call`): ở lệnh đọc nền (`PAUSE`, bật ở `K:1286` cho bang/toi/cho-duyet/cho-toi và ở `WR:335` cho Waiting), mọi `HttpError` 401 **hoặc 403** đều gọi `set_pause(base, code)`.
- `set_pause` (`K:92-110`) ghi khoá là **địa chỉ cụm**. Từ đó `K:156-158` chặn mọi GET của mọi lệnh đọc nền tới cụm đó trong 15 phút (`PAUSE_S`, `K:75`).
- Chỉ có ba cách gỡ sớm: một lời gọi 200 từ lệnh ghi, từ `kiem` của Setup, hay từ Refresh (`JIG_KIEM_LAI`).
- **401** nghĩa là token hỏng, nên tạm ngừng cả cụm là đúng.
- **403** có thể chỉ là thiếu quyền Read ở **một** thư mục hay job (Jenkins phân quyền theo folder: có Discover mà không có Read thì trả 403). Ví dụ:
  - `table` (`K:591`) đọc theo thư mục env. Tab Status chỉ đọc env đang xem (`only`), nhưng 403 ở thư mục UAT vẫn tạm ngừng cả cụm. Chuyển sang tab SIT thì bị báo «quyen 403» trong 15 phút, dù SIT đọc được.
  - Waiting và cho-duyet của mọi Project trên cùng cụm cũng tắt theo.

**Phương án cho Authority chọn**

| | Hành vi | Được | Mất | Cỡ |
|---|---|---|---|---|
| A | Chỉ 401 tạm ngừng cụm; 403 không tạm ngừng gì, chỉ hỏng đúng lời gọi đó | Đơn giản nhất (một điều kiện ở `K:162`) | Token hợp lệ mà không có Overall/Read thì 403 ở mọi lời gọi, và lượt nền gọi lại Jenkins mỗi 45 s × số thư mục/build (như trước khi có tạm ngừng) | S |
| **B (đề xuất)** | 401 tạm ngừng cụm ngay. 403 thì xác nhận bằng **một** GET `{base}/me/api/json?tree=id` (một lần mỗi tiến trình mỗi cụm, có khoá cho pool). `/me` trả 200 thì 403 chỉ là của job/thư mục đó: không tạm ngừng, lời gọi vẫn ném 403 như cũ. `/me` trả 401/403 thì tạm ngừng cụm như nay | Giữ được việc chống gọi dồn khi token mất quyền toàn cụm; một thư mục bị cấm không làm tắt env khác, Waiting và Project khác | Thêm một GET khi gặp 403 | S |
| C | Tạm ngừng theo phạm vi: 403 dưới `/job/...` ghi khoá là tiền tố thư mục hay job; `hold` xét cả cụm lẫn tiền tố | Chính xác nhất; không thêm GET | Đổi khuôn `jenkins-tam-ngung.json`; phải tìm tiền tố và dọn khoá; `_held` của WR (cắt theo log AC-506) phải hiểu khoá mới | M |

**AC đề xuất (theo B).**
- Ở lệnh đọc nền, một 403 tại URL dưới cụm mà `/me` của cụm đó đọc được 200 thì không ghi `jenkins-tam-ngung.json`. Lời gọi đó vẫn báo `JIG_LOI quyen 403` như cũ.
- 401, hoặc 403 mà `/me` cũng 401/403, thì tạm ngừng cụm 15 phút như nay.
- Mỗi tiến trình gọi `/me` xác nhận tối đa một lần mỗi cụm.

**Falsifier.**
1. Jenkins giả: thư mục UAT trả 403, `/me` trả 200. Chạy `bang UAT` rồi `bang SIT`. Hỏng nếu `bang SIT` ra `JIG_LOI quyen 403` hay tệp tạm ngừng có mục của cụm.
2. Jenkins giả: `/me` trả 403. Hỏng nếu sau `bang UAT` không có tạm ngừng, hay `bang SIT` gửi GET tới Jenkins.
3. Waiting có 6 build song song, cả 6 trả 403 ở `wfapi`, `/me` 200. Hỏng nếu có hơn 1 GET `/me`, hay build bị cắt.
4. 401 ở thư mục: hỏng nếu có GET `/me` (401 phải tạm ngừng ngay).

**Ca biên.**
- `/me` gọi trong luồng `recorded()` (AC-506) hay `table.one`: kết quả xác nhận chỉ quyết định có ghi `(base, code)` vào log hay không. Thứ tự phát lại giữ nguyên.
- Lời gọi `/me` phải qua `self._jk.get` thẳng, không đi lại qua `call`, để không đệ quy.

**QC cần biết.**
- Jenkins giả của `man/jenkins/tests/jenkins_bang_song_song.py` (`:123-133`, 403 ở UAT), `waiting_song_song.py`, `jenkins_prod_tu_choi.py` có thể chưa trả `/me`. Theo B, mọi lời gọi tới `/me` không trả 200 đều được coi là «cụm từ chối», nên giữ hành vi cũ. Dù vậy, cần soát lại số GET mà các test này đếm.

**Phạm vi.** Chỉ `K:155-163`. Không chạm lõi, không chạm chủ khác, không cần đổi stack. Authority chọn A/B/C trước khi LÀM.

## 2. Nhánh `probe` giả trong `tests/e2e_gop_cau.sh` (AC-516): đề xuất **bỏ, đóng mục**

**Nguyên nhân.** Hiện không có nhánh `probe` nào. Bản giả `gia/smboto.py` (`tests/e2e_gop_cau.sh:113-122`) giao mọi lệnh khác `so` cho `sm_boto` **thật** của bản chép (`E2E_SM_BOTO`).

Đường này không bao giờ chạy. Lý do (Secrets đã XÉT ở `docs/prds/prd-jig-giam-goi-2026-12-17/xet/jig-svc-secret-AC-516-probe.md`):
- E2E gộp không ghi `aws-config` (`tests/e2e_ws_cau.sh:58`, `tests/e2e_gop_cau.sh:165-172`), nên `sso.profiles()` trả rỗng.
- Với danh sách rỗng, `sm_ds.probe` trả ngay mà không mở tiến trình (`nguon/aws/sm_ds.py:135-137`).
- Không assert nào của gộp đọc `probe`.
- S-1 (ca cần botocore thật) đã có bằng chứng qua AC-732 (`man/secret/tests/sm_sso_mot_lan_that.py`, `tests/e2e_sm_sso_that_mac.sh`).

**Kết luận.** Thêm nhánh này không bắt được lỗi nào đang có, nên đề xuất đóng mục trong `docs/prds/tech-debt.md`, `qc/check.md:53` và `qc/giao-viec.md:40`.

**Nếu Authority vẫn muốn làm cứng.** AC: «`gia/smboto.py` không bao giờ chạy `sm_boto probe` thật».
- Thêm nhánh `probe` trả `st:"sso"` cho mọi `--profile`, ghi `nk.ghi("boto")`.
- Falsifier: ghi `aws-config` có một profile trong bản gộp, mở Secrets. Hỏng nếu nhật ký có tiến trình `sm_boto` thật (`E2E_SM_BOTO`).
- Cỡ S.
- Tệp do jenkins làm chủ, nhưng đây là test, nên QC viết và chạy e2e trên Mac. Không chạm lõi hay stack.

## 3. `tests/cum_prod.py:233` «trigger chạy thử» nói quá

**Nguyên nhân.**
- Skill giả của test (`tests/cum_prod.py:180-208`) không có `cmd_trigger`, nên `K:305` `_TRIGGER = None` và `K:457-458` không thay `J.cmd_trigger = _thu_trigger`.
- `main()` giả chỉ GET `/job/<repo>/api/json` rồi in `OK`.
- Do đó check ở `:231-234` chỉ chứng minh:
  - `ke-hoach-doc PROD` chốt cụm PROD và chỉ mang token PROD;
  - bước trigger và bước state đều được gọi qua `J.main`, với rc 0.
- Check **không** chứng minh trigger chạy thử (`yes=False`, `_Chan.post` chặn, `K:385-397`, `K:430-433`).
- Điều «không POST» đã có bằng chứng thật ở `man/jenkins/tests/ke_hoach_song_song.py:328`.

**AC đề xuất.** Đổi chữ check thành điều nó kiểm, ví dụ: «ke-hoach-doc PROD (một tiến trình, client dựng trước pool): chỉ Jenkins PROD, chỉ token PROD; bước trigger và state của repo đều chạy (rc 0); không-POST do ke_hoach_song_song.py:328 kiểm».

**Falsifier.** Cho skill giả của `cum_prod.py` POST ở `trigger`. Nếu check vẫn ĐẠT mà chữ vẫn nói «chạy thử», nghĩa là chữ đang nói quá; sau khi đổi chữ thì check không còn hứa điều đó.

**Cỡ và người làm.** Cỡ S (một chuỗi). Tệp thuộc **jig-svc-argo** (`.shield/chu.toml:94`), không phải jenkins, và là test, nên QC sửa. Không chạm lõi hay stack.

## 4. Mức nhẹ của review 2.4.4 (`docs/prds/prd-jig-giam-goi-2026-12-17/review/jig-svc-jenkins.md`)

| Mục | Còn mở? | Đáng làm? | Ghi chú |
|---|---|---|---|
| P1 | Đã xong (AC-731, 3fae110) | — | Xoá khỏi danh sách nợ |
| P2 `tokens()` đua | Mở: WR `read` (`WR:282-284`) và WC `cmd_replay_nhieu` (`WC:149-153`) chưa nạp `J.tokens()` ở luồng chính | **Làm**, S | Chỉ xảy ra khi token chỉ có trong devops.env (Keychain trống). Sửa: gọi `J.tokens()` nếu có, trước pool; không sửa skill (D-131). Falsifier như review: vá `tokens` chậm 10 ms mỗi dòng, chạy `doc all` 50 lần; hỏng nếu có `loi.gitlab` hay `loi.jenkins` |
| P3 lỗi lạ gán cho build 1 | Mở: `WC:145` chỉ bắt `(HttpError, OSError, WrongCluster)` | **Làm**, S | Bắt thêm `Exception`, trả `{"loi": "JIG_LOI loi 0"}` cho riêng build đó. Falsifier: `api/json` của build 3 là `[]`; hỏng nếu lỗi mang repo của build 1 hay build 1..2 mất kế hoạch |
| P4 `tham-so` treo vượt trần 6 | Mở (`K:465-476`) | **Không làm**, ghi nhận như B-11 | Chỉ xảy ra khi Jenkins chậm quá 30 s mỗi repo. Đổi cách tính hạn là cỡ M, ích ít. Nếu muốn, chỉ sửa phần «rejected giả»: khi `names is None` thì ghi rõ «could not read job parameters» |
| P5 Refresh gộp lượt `bang` trước POST | Mở: không đường ghi nào bỏ đệm `bang` | **Làm**, S | Phần lõi đã đủ: khoá single-flight gồm thế hệ (`cau/runner.py:625`), nên `delete_buffer("bang", starts=True)` làm Refresh sau đó mở lượt mới. Sửa ở `C:230` run_batch (sau trigger OK), `C:433` replay, `C:499` rebuild, `nguon/jenkins/wf.py:158` restart. `answer` nằm ở `man/cho/cau/approve.py` (chủ **cho**), nên đề nghị cho thêm cùng dòng. Falsifier: lượt `bang` treo 2 s, POST trigger giữa chừng, rồi `status_table(new=True)`; hỏng nếu trả bản trước POST |
| G1 chữ AC-692 trong PRD | Mở | **Làm**, XS, lead sửa PRD | Đổi «3 GET (wfapi, api/json, consoleText)» thành «3 GET (`replay/`, job `api/json`, build `api/json`)» |

**Đề xuất gom.**
- Một AC jenkins cho P2 và P3 (cùng `nguon/jenkins`, S).
- Một AC cho P5 (S, kèm một dòng cho chủ cho).
- G1 cho lead.
- P4 đóng.
