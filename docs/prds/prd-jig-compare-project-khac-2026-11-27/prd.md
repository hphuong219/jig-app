---
title: "Jig: Compare with code cho Project khác ClassForMe"
status: đã chốt 26/11 và 27/11, làm ở 1.21
created: 2026-11-27
updated: 2026-11-27
---

# PRD: Compare with code cho Project khác ClassForMe (1.21)

> **Đọc nhanh.** **Cho ai:** người dùng Jig có Project khác ClassForMe, trước hết là EduAI (`eduai-workshop-adlc`, 18 repo).
> **Giải quyết:** trước 1.21, Compare with code, Fill secrets và ma trận Overview chỉ chạy cho ClassForMe. Từ 1.21, thêm Project là Jig quét mã
> để biết Compare làm được tới đâu, rồi so tệp secret với mã Node/TS của Project đó, cùng các màn như ClassForMe. ClassForMe không đổi kết quả.
> **Mã:** FR-141 đến FR-146, AC-212 đến AC-223. Nguồn nghiên cứu: `../prd-jig-compare-project-khac-2026-11-26/de-xuat.md`.
> Hai PRD cũ giữ nguyên và có một dòng trỏ sang đây: `../prd-cfm-devops-console-2026-11-06/prd.md` (FR-30), `../prd-jig-project-may-khac-2026-11-06/prd.md` (mục Không làm).

## 1. Yêu cầu gốc
Phương, 26/11: «tìm cách cho các project khác cũng có thể compare env với code». Hỏi thêm: «Khi kéo project về qua GitLab, có cách nào quét luôn để đánh giá Compare with code có thể hiện không».
Phương, 27/11: «1.21 gồm cả Compare».

**Đã chốt (26/11, trả lời `de-xuat.md` §8):**
1. Web Vite: so mức chỉ tên, nhãn «một phần».
2. Biến bắt buộc thiếu theo bộ đọc Node chỉ ⚠, không chặn duyệt, tới khi đo đủ độ đúng.
3. Nguồn ngoài (DB_*, REDIS_*…): khai tay tiền tố trong khuôn `du-an.json`. Jig KHÔNG đọc repo aiworkshop-viper.
4. PREPROD: so với mã và `.env.example`, ghi chú trên màn là không có lớp manifest.
5. CI (`jig check`, bình luận MR FR-97/FR-99): chỉ trong app ở 1.21; CI để sau.
6. Viết PRD mới; hai PRD cũ giữ nguyên, thêm một dòng trỏ sang.
7. Giữ 18 repo; eaw-payment hiện nhãn «repo trống», không báo lỗi.

## 2. Hiện trạng (nền `1e04259`, trước 1.21)
| Điều | Ở đâu | Hệ quả |
|---|---|---|
| Thêm Project ghi `doi_chieu: False` | `cau/project.py` (`added`) | mọi Project thêm đều không có Compare |
| `start_compare` từ chối khi Project không có `doi_chieu`, câu báo nói «chỉ ClassForMe» | `cau/sm.py` | Secrets › Compare with code ẩn |
| Lõi so kéo mã theo `GITLAB_GROUP` và 12 repo `CFM_GROUP`, đọc Go với `shared/` | `doi_chieu_env.py`, `kiem_env.Scan` | không đọc được mã Node/TS |
| Luật giá trị, mặc định chung (`REDIS_PORT=6379`…), kiểm chéo, luật độ dài «≥ n bytes» viết cứng cho mã ClassForMe | `kiem_env.py`, `cau/matrix.byte_rules` | áp cho Project khác sẽ báo sai |
| Ignore with reason chỉ ở Project có Compare | `cau/matrix.ignore_add` | |
| Bộ quét khả năng (`quet_kha_nang.py`, 26 ca) và bộ đọc Node (`doc_env_node.py`, 53 ca) đã viết ở `jig-ws-c`, `jig-ws-a`, chưa nối vào app | | |

## 3. Yêu cầu

### FR-141: Quét khả năng Compare with code lúc thêm Project và ở Setup
- **Cho** người dùng dán link GitLab ở Setup › Project, **khi** bấm *Find*, **thì** cùng lượt dò Jenkins, Argo, AWS, Jig quét mã từng repo trên GitLab (chỉ đọc, nhánh mặc định, giới hạn số tệp và số byte của `quet_kha_nang.GIOI_HAN`, bốn luồng) và bảng có thêm cột *Code check*: mỗi repo một chip *can compare* (xanh), *partial* (vàng), *empty repo*, *not supported* hay *not checked*, chuột đặt lên chip thì thấy lý do và vài bằng chứng `tệp:dòng`. Dưới bảng có một dòng tóm tắt («Code check: 1 can compare, 1 partial, 1 empty repo, 1 not compared. …»).
- **Cho** bộ quét hỏng (thiếu token GitLab, GitLab từ chối, mạng, quá 120 s), **thì** *Find* vẫn ra đủ hàng, mỗi repo «chưa đánh giá được» kèm lý do; việc thêm Project không bị chặn.
- **Cho** người dùng lưu Project mới (*Add*) hay cập nhật repo, **thì** khuôn mã của các repo được chọn ghi vào `du-an.json` (`khuon`: mức, khuôn gợi ý, lý do, bằng chứng, cờ repo trống, lúc quét). `doi_chieu` bật khi có ít nhất một repo «có thể» với khuôn Jig so được (node). Chỉ có repo «một phần» hay «chưa hỗ trợ» thì khuôn vẫn lưu, Compare không tự bật.
- **Cho** Project khác ClassForMe đang dùng, **thì** thẻ Project ở Setup có một hàng: Compare đang bật hay tắt, đếm theo mức, lúc quét, tiền tố nguồn ngoài; và nút *Scan code again* quét lại mọi repo, ghi khuôn mới, giữ `nguon_ngoai` khai tay. Project thêm trước 1.21 (chưa có khuôn) thì hàng nói Compare tắt vì chưa quét.
- **Cho** ClassForMe, **thì** không có hàng này, không quét lại: ClassForMe dùng khuôn `cfm` viết sẵn trong mã. DOM của Setup như 1.17 (SM-WC1).

### FR-142: Compare with code của Project khác dùng bộ đọc Node, đầu ra theo khuôn chung
- **Cho** Project có khuôn `node`, **khi** bấm *Compare with code* ở một env, **thì** Jig kéo mã của các repo «có thể» và «một phần» theo đường GitLab của chính Project (không theo `GITLAB_GROUP`, không theo 12 repo ClassForMe), chỉ giữ tệp JS/TS, `package.json` và tệp mẫu env; đọc bằng `doc_env_node.py` (không chạy node, không cài gói); chuyển sang khuôn chung (`khuon_env.tu_node`, `de-xuat.md` §6: `phien_ban`, `bien{bat_buoc, mac_dinh, mac_dinh_ngam, kieu, cho, cach, tin_cay}`, `dong`, `mau_env`); rồi so bằng chính `kiem_env.check` như ClassForMe.
- **Cho** kết quả so, **thì** không bao giờ có value của tệp secret hay của `.env.example`; mặc định của biến có tên bí mật ghi «…».
- **Cho** tên ráp lúc chạy (`'AI_DAILY_QUOTA_' + group + '_LIMIT'`), **thì** chỉ ghi tiền tố và chỗ đọc, không đoán tên.
- **Cho** `.env.example` có trong repo, **thì** thêm hai nhóm thông tin: khai mà mã không đọc, mã đọc mà không khai (AC-223).
- **Cho** Project chưa có khuôn, **thì** Compare từ chối với câu «Compare with code is off for this project. Scan its code in Setup › Project first.», Ignore with reason từ chối, không ghi tệp chung.

### FR-143: Biến bắt buộc thiếu chỉ ⚠, luật của ClassForMe không áp
- **Cho** biến mã đọc bằng `getOrThrow` (hay schema bắt buộc) mà env không đặt, **thì** nó vào nhóm ⚠ *Required by code, missing (warning, does not block)*, không vào ❌ *Required but missing*; Fill hiện chip vàng *code needs (warning)*, không chip đỏ; ô Overview tính vào «xem» (⚠), không vào «lỗi». Không chặn duyệt (Phương câu 2).
- **Cho** mặc định trong mã là `localhost`, `127.0.0.1`…, **thì** ⚠ *Code default only works locally (warning, does not block)*.
- **Cho** khuôn node, **thì** luật giá trị (`REDIS_SSLMODE`…), mặc định chung (`REDIS_PORT=6379`), kiểm chéo, và luật độ dài «≥ n bytes» của Fill là của mã ClassForMe nên không áp. Bắt buộc có điều kiện (`khi:…`) vào nhóm *co_dieu_kien*.

### FR-144: Nhãn trên Compare, Fill và Overview
- **Cho** repo web Vite (build-time), **thì** so mức chỉ tên: bắt buộc và mặc định không đọc, tin cậy «đoán»; `BASE_URL`, `MODE`, `DEV`, `PROD`, `SSR` của Vite không tính là biến môi trường. Hàng Compare, thẻ Fill và ô Overview mang nhãn *partial* (Phương câu 1).
- **Cho** repo chưa có mã (eaw-payment), **thì** Compare có hàng *empty repo* «The repo has no code yet. Nothing to compare.», xếp cuối, không là dòng lỗi; ô Overview là «— empty repo» (không phải «◌ set · not checked», không phải ❌) (Phương câu 7).
- **Cho** repo có mã mà Jig chưa đọc được (Python, Go ngoài ClassForMe…), **thì** nhãn *not compared* «Jig cannot read env variables in this code yet.», ô Overview «— not compared».
- **Cho** env là PREPROD (hay PROD), **thì** Compare và Fill có ghi chú «PREPROD has no manifest layer for this project: Jig compares with the code and .env.example only.» (Phương câu 4). UAT, SIT không có ghi chú này.
- **Cho** ClassForMe, **thì** không có ghi chú, không có nhãn mới, câu «not in the 12 services» giữ nguyên, và các phần tử mới không có trong DOM (tạo bằng JS khi cần, SM-WC1).

### FR-145: Tiền tố nguồn ngoài khai tay trong `du-an.json`
- **Cho** `du-an.json` có `khuon.nguon_ngoai: ["DB_", "REDIS_*"]`, **thì** biến có tên bắt đầu bằng tiền tố (kết thúc `_` hay `*`) là «cấp ngoài tệp secret»: không là lỗi, ghi ở nhóm nguồn ngoài; ghi chú Compare nêu các tiền tố. Mục không có `_`/`*` ở cuối thì khớp đúng tên. Mục không phải tên HOA_SO_ bị bỏ khi đọc.
- **Cho** người dùng quét lại ở Setup, **thì** `nguon_ngoai` giữ nguyên. Jig không đọc repo aiworkshop-viper hay manifest nào để tự điền (Phương câu 3).

### FR-146: ClassForMe không đổi kết quả
- **Cho** ClassForMe, **thì** khuôn là `{"kieu": "cfm"}` viết trong mã, repo so là 12 repo như trước; stdin gửi `doi_chieu_env.py` đúng sáu khoá cũ (`env, tep, ra, che_do, tham_chieu, ref`); kết quả `kiem_env.py` và `jig check` trùng từng byte với bản trước 1.21 trên cùng dữ liệu thử.

## 4. AC
| AC | FR | Nội dung | Ca biên | Test |
|---|---|---|---|---|
| AC-212 | FR-141 | Find quét khả năng từng repo, cột *Code check*, dòng tóm tắt | GitLab 404, token hết hạn, bộ quét không chạy được: mỗi hàng «chưa đánh giá được» kèm lý do, Find không bị chặn; cây GitLab nhiều trang (100 mục mỗi trang) đọc đủ; chạm giới hạn số tệp thì dừng và báo cắt; repo không có đường GitLab; kết quả gọn không có mã, không có value | `tests/cmp_khuon.py`, `tests/quet_kha_nang.py`, e2e |
| AC-213 | FR-141 | Khuôn lưu theo Project; Compare bật khi có repo «có thể»; *Scan code again* | chỉ repo «một phần»/«chưa hỗ trợ»: không tự bật; repo trống không đưa vào Compare; quét lại giữ `nguon_ngoai`; `du-an.json` hỏng phần khuôn: Compare tắt như trước 1.21, không ném lỗi; Project chưa quét: Setup nói tắt vì chưa quét | `tests/cmp_khuon.py`, e2e |
| AC-214 | FR-142 | Compare của Project khác chạy `doi_chieu_env.py` thật qua bộ đọc Node, khuôn chung | Project chưa có khuôn: từ chối, chỉ đường quét; `getOrThrow`, `get(…, 3008)`, bắt buộc có điều kiện; tên ráp chỉ ghi tiền tố; tệp test và tệp công cụ không tính; bộ đệm `id(tệp)` xoá đầu mỗi lượt (lỗi thật tìm thấy khi đo 18 repo trong một tiến trình); không có value secret hay `.env.example` trong tệp kết quả | `tests/cmp_khuon.py`, `tests/doc_env_node.py`, e2e |
| AC-215 | FR-143 | Bắt buộc thiếu và mặc định local chỉ ⚠, không chặn; luật ClassForMe không áp | biến có ở env tham chiếu vẫn ⚠; luật giá trị, mặc định chung, kiểm chéo, luật độ dài ≥ 32 byte không áp; Fill chip vàng, không chip đỏ, không lặp nhãn; Overview tính vào «xem» | `tests/cmp_khuon.py`, `tests/cmp_trang.test.cjs`, e2e |
| AC-216 | FR-144 | Nhãn *partial*, *empty repo*, *not compared* trên Compare, Fill, Overview | Vite chỉ tên, `DEV`/`MODE` không tính; repo trống có cờ `trong`; Overview: repo trống «— empty repo», không phải ô lỗi; web «· partial» | `tests/cmp_khuon.py`, `tests/cmp_trang.test.cjs`, e2e |
| AC-217 | FR-144 | Ghi chú PREPROD không có lớp manifest | UAT không có; nguồn ngoài nêu tiền tố; Fill PREPROD có ghi chú ở đầu danh sách | `tests/cmp_khuon.py`, `tests/cmp_trang.test.cjs`, e2e |
| AC-218 | FR-145 | Tiền tố nguồn ngoài | `DB_` và `REDIS_*` là tiền tố; tên đầy đủ khớp đúng tên; chuỗi rỗng không khớp gì; mục sai khuôn bị bỏ | `tests/cmp_khuon.py` |
| AC-219 | FR-146 | ClassForMe không đổi | stdin sáu khoá, 12 repo; luật cũ giữ (REDIS_SSLMODE lạ là `gia_tri_sai`); không quét lại; không ghi chú, câu «12 services»; DOM như 1.17; so trước/sau từng byte | `tests/cmp_khuon.py`, `tests/cmp_trang.test.cjs`, `so_cfm.py` (Mac), `tests/e2e_ws_wk.sh` SM-WC1 |
| AC-220 | FR-142 | Độ đúng bộ đọc Node trên clone edu-ai chỉ đọc | §5 | `do_eduai.py` (Mac, nháp phiên) |
| AC-221 | FR-141 đến FR-146 | E2e trên WebKit thật với Project giả kiểu edu-ai | HOME giả, repo giả, GitLab và Jenkins giả, không lỗi JS | `tests/e2e_cmp_wk.sh` |
| AC-222 | FR-141 đến FR-146 | Lỗi cố ý bị bắt hết | 24 lỗi | `make loi-cmp` (`tests/cmp_loi.py`) |
| AC-223 | FR-142 | Nhóm thông tin so với `.env.example` | repo không có `.env.example` thì không có hai nhóm | `tests/cmp_khuon.py` |

## 5. Độ đúng bộ đọc Node trên edu-ai (AC-220, đo 27/11 trên Mac)
Nguồn: bản chép chỉ đọc của `factory-agent/_shield-trial/eduai-workshop-adlc`, 18 repo. Chuẩn tạm là tên khai trong `.env.example` (và `.env.*.example`) của từng repo.
**Khớp** = bộ đọc thấy ∩ khai; **thiếu** = khai mà bộ đọc không thấy; **thừa** = bộ đọc thấy mà không khai (theo chuẩn `.env.example` là dương tính giả);
**bịa** = tên bộ đọc ra mà không có nguyên văn trong tệp mã nào (dương tính giả thật). Chạy hai lần trong một tiến trình, số giống nhau.

| Repo | Mức | Khuôn | Khai | Bộ đọc thấy | Khớp | Thiếu | Thừa | Bịa | Bắt buộc | Mặc định | Tên ráp |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ai-store | có thể | node | 51 | 48 | 33 | 18 | 15 | 0 | 9 | 22 | 1 |
| assignment-practice | có thể | node | 35 | 44 | 33 | 2 | 11 | 0 | 10 | 8 | 0 |
| bff-master-workshop | có thể | node | 51 | 64 | 50 | 1 | 14 | 0 | 13 | 23 | 2 |
| bff-platform-console | có thể | node | 31 | 38 | 31 | 0 | 7 | 0 | 7 | 17 | 2 |
| bff-workshop | có thể | node | 37 | 47 | 36 | 1 | 11 | 0 | 16 | 17 | 0 |
| classroom-session | có thể | node | 50 | 58 | 44 | 6 | 14 | 0 | 17 | 13 | 0 |
| eaw-conversation | có thể | node | 33 | 37 | 33 | 0 | 4 | 0 | 9 | 12 | 0 |
| eaw-notification | có thể | node | 41 | 45 | 41 | 0 | 4 | 0 | 14 | 11 | 0 |
| eaw-payment | repo trống | — | — | — | — | — | — | — | — | — | — |
| file-management | có thể | node | 35 | 38 | 32 | 3 | 6 | 0 | 7 | 16 | 0 |
| identity-workspace | có thể | node | 47 | 72 | 47 | 0 | 25 | 0 | 19 | 30 | 0 |
| learning-insights | có thể | node | 33 | 34 | 30 | 3 | 4 | 0 | 12 | 10 | 0 |
| lesson-authoring | có thể | node | 41 | 57 | 38 | 3 | 19 | 0 | 9 | 25 | 0 |
| master-workshop-web | một phần | web | 7 | 17 | 7 | 0 | 10 | 0 | 0 | 0 | 0 |
| organization-seats | có thể | node | 45 | 55 | 45 | 0 | 10 | 0 | 14 | 19 | 0 |
| platform-console | một phần | web | 2 | 8 | 2 | 0 | 6 | 0 | 0 | 0 | 0 |
| platform-operations | có thể | node | 44 | 59 | 44 | 0 | 15 | 0 | 18 | 26 | 1 |
| workshop-web | một phần | web | 13 | 14 | 10 | 3 | 4 | 0 | 0 | 0 | 0 |
| **Tổng** | | | **596** | **735** | **556** | **40** | **179** | **0** | 174 | 249 | |

- **Phủ `.env.example`: 556/596 = 93,3 %**, đạt ngưỡng ≥ 90 % của `de-xuat.md` §5.3. Không có tên bịa.
- **Thiếu (40):** phần lớn là tên ráp lúc chạy, đúng như thiết kế không đoán tên (ai-store: `AI_DAILY_QUOTA_*_LIMIT`, `AI_FACTORY_UNIT_*`; lesson-authoring: `AI_DAILY_QUOTA_ATTESTATION_*`), và tên khai mà mã hiện không đọc (`SVC_LIN_URL`, `CLOUDFLARE_R2_*`, `VITE_KAIRO_*`).
- **Thừa (179):** tên mã đọc thật mà `.env.example` không khai (`APP_RELEASE`, `CI_COMMIT_SHA`, `DB_CONNECT_TIMEOUT_MS`…). Theo chuẩn `.env.example` là dương tính giả, nhưng đều có trong mã; Compare hiện chúng ở nhóm thông tin «read in code, not in .env.example» (AC-223), không phải lỗi.
- **Chưa đo:** tỉ lệ «bắt buộc / mặc định» đúng trên mẫu chấm tay (30 biến × 3 repo), và so với field thật của tệp secret SIT. Vì vậy bắt buộc thiếu vẫn chỉ ⚠ (Phương câu 2).

## 6. Quyết định kỹ thuật
- **Khuôn ở `du-an.json`, ClassForMe viết trong mã.** `du_an.khuon()` chuẩn hoá và lọc mọi trường; tệp hỏng thì `None`, Compare tắt như trước 1.21. `cau/sm.run_compare` chỉ gửi `khuon`, `du_an`, `gitlab` cho Project khác, nên đường ClassForMe gửi đúng sáu khoá cũ.
- **Bộ quét trong tiến trình con** `quet_kha_nang.py --gitlab` (token do skill jenkins giữ trong tiến trình con, không qua cầu); `owner.child_env`, không đọc Project (`prd-jig-workspace-2026-11-25/pham-vi.md`).
- **Bắt buộc không vào `code[t][1]`** của `kiem_env.check`: lõi xếp nó ❌ chặn. `khuon_env.hau_kiem` rút sang ⚠ sau khi so, nên lõi so dùng chung không phải sửa nhánh.
- **Luật ClassForMe gắn khuôn:** `kiem_env` đọc `merge.khuon`; `cau/matrix.byte_rules` trả rỗng khi khuôn không phải `cfm`.
- **SM-WC1:** hàng khuôn ở Setup, cột *Code check*, dòng tóm tắt, ghi chú Compare được tạo bằng JS khi cần, không nằm sẵn trong HTML.
- **Mã kéo về:** `~/.cache/fa-cau/nguon/<project>/<repo>@<sha>` (`CAU_NGUON`), bỏ `node_modules` và `.env` thật, dọn sau 14 ngày (`KEEP_DAYS`) như ClassForMe.

## 7. Cố ý không làm
- **CI:** `jig check` và bình luận MR (FR-97, FR-99) cho Project khác để sau (Phương câu 5). Chỉ trong app ở 1.21.
- **Đọc aiworkshop-viper** hay manifest của repo nền tảng để tự điền nguồn ngoài (Phương câu 3). Người dùng khai tay `nguon_ngoai`.
- **Chặn duyệt khi thiếu biến bắt buộc** theo bộ đọc Node (Phương câu 2), tới khi đo đủ độ đúng §5.
- Lớp manifest cho PREPROD (Phương câu 4).
- Chạy mã, build, cài gói của Project; kéo cả repo khi quét khả năng; đoán tên ráp lúc chạy.
- Luật giá trị, kiểm chéo, luật độ dài riêng của Project khác (tệp luật theo Project ở `de-xuat.md` §7).
- Sửa khuôn mã bằng giao diện: `nguon_ngoai` sửa trong `du-an.json`.
