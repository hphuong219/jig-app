# Plan: Argo tìm app ngoài Project (2026-12-11)

PRD: `prd.md` (Q1 duyệt 2026-12-11). Chi tiết từng AC (tệp:dòng, test, e2e, khối `[[unit]]`) ở `plan/<chủ>.md`.

## 1. Bảng AC

| AC | Chủ | Cỡ | Phụ thuộc (trong PRD) | Thứ tự | e2e (chỉ viết; phiên khác chạy trên Mac) |
|---|---|---|---|---|---|
| AC-555 | jig-svc-jenkins | S | — | 1 | không |
| AC-557 | jig-svc-jenkins | S | AC-555 (cùng tệp) | 2 | không |
| AC-554 | jig-svc-vo | S | AC-555 | 2 | chung bộ AC-553 |
| AC-558 | jig-svc-git | S | AC-557 | 3 | không |
| AC-553 | jig-svc-vo | M | AC-554 | 3 | `tests/e2e_them_repo_wk.sh` (CONG 8553) |
| AC-550 | jig-svc-argo | M | — (ngoài PRD: xem §3) | 1 | KB.tim550 |
| AC-552 | jig-svc-argo | M | AC-550 | 2 | không (test cầu, Argo giả) |
| AC-551 | jig-svc-argo | M | AC-552 | 3 | KB.tim551 |
| AC-556 | jig-svc-argo | M | AC-551, AC-553, AC-555 | 4 | KB.tim556 |

Cỡ tổng: L. Bốn chủ (argo, vo, jenkins, git). Không chạm lõi, không chạm Setup.

AC-557 và AC-558 thêm sau Q1 (hệ quả của Q1-9: repo nhóm GitLab khác phải hiện MR ở Waiting và Git). Cần Authority duyệt ở Q2.

## 2. Đường găng
AC-555 → AC-554 → AC-553 → AC-556, song song với AC-550 → AC-552 → AC-551 → AC-556. AC-557 → AC-558 chạy bên lề.
Làn song song (không chung tệp): jenkins (555, 557), vo (554, 553), argo (550, 552, 551), git (558 sau 557).

## 3. Thứ tự với nhánh khác
- Nhánh `feat/argo-tim-app` chỉ bắt đầu LÀM phần Argo (550/552/551/556) sau khi vào v2.2.0: AC-381 (d4da124, nhánh PROD — token PROD bền, `find_app`, `load()`, tệp e2e Argo) và Nhóm 2 AC-511, AC-512, AC-513, AC-514, AC-515 (`find_app`, `table`, dispatch/ROUTES, `load()`, can-i). Khi đó rebase nhánh này lên v2.2.0.
- Phần jenkins/vo/git (555, 557, 554, 553, 558) làm được ngay trên v2.2.0 hiện tại. AC-558 không va chữ với Nhóm 2 AC-504/519 (`gl_cmd.py:192-200`).
- AC-553 không sửa `shell.html` (không va AC-510). `JIG.addRepo` đặt cuối đối tượng JIG, test ở tệp riêng, để không va AC-470 (nhánh chỉ báo). AC-470 vào v2.2.0 trước thì lượt tìm repo dùng `JIG.task`.
- Việc «bỏ tên tổ chức» (feat/bo-ten-to-chuc) đi sau cùng.

## 4. Lead chốt
- **Hợp đồng `JIG.addRepo`** (vo làm, argo gọi): `JIG.addRepo({repo, ung_vien, ma, app, env, anh})` → Promise không bao giờ reject: `{ok:true, ma, repo, so}` | `{huy:true}` | `{loi, cau}`.
  - `repo`: tên gợi ý (đoạn cuối ảnh); `ung_vien`: ≤5 tên lấy từ ảnh; `ma`: mã Project đích (Workspace nhiều Project thì Project đang chọn); `app`, `env`, `anh`: để hiện trong hộp.
  - Hộp tự POST `/du-an/tim` và `/du-an/cap-nhat` với `X-Jig-Project` = Project đích, tự hiện toast và lỗi. Xong thì nạp lại các khung khác, trừ khung gọi và khung đang bận. Màn gọi (Argo) tự `load(true)` một lần rồi tìm lại.
  - Argo không POST `/du-an/*`.
- **AC-557**: `mr_sources` khử trùng MR theo `(project_id, iid)` và so nhóm không phân biệt hoa thường; `gl_cmd.in_project` theo cùng luật (đề nghị của chủ Git).
- **AC-557 scope** gồm `tests/cai_dat.py` (tệp mồ côi; sửa fixture `ac72` có repo ngoài nhóm).
- **Số giao diện mới:** hộp thêm repo = **M-K14** (M-K12, M-K13 đã có chủ ở nhánh khác); khối «Other apps» = **M-A13** (miễn trừ đo 1:1, không prototype — Q1-6).
- **Lead khai khi giao LÀM** (không khai sớm):
  - `pham-vi.md` §3: `argo-tim:<cụm>` (runner.memo, AC-550) và `argo-ngoai` (runner.memory, AC-552) — theo `plan/jig-svc-argo.md` §5.
  - Dòng M-A13 ở §9 PRD Midnight và regex `tests/proto/mien_tru.json` (scope AC-551).
  - `chu.toml`: `tests/du_an_tim_ten.py`, `tests/them_repo.test.cjs`, `tests/e2e_them_repo_wk.sh` cho jig-svc-vo (cần Authority — gộp vào Q2).
  - Scope e2e Argo mồ côi: `tests/e2e_argo_midnight_gia.py`, `_wk.js`, `_wk.sh`, `tests/proto/mien_tru.json`.
- **chu.py**: đường đúng là `~/projects/phuonglh/factory-agent/shield/chu.py` (không phải `../shield/chu.py`).

## 5. Ghi chú
- PRD §5 ghi «cau/project.py:371 ghi đè gitlab_nhom» chỉ đúng với Project chưa có nhóm (`du_an.py:346` giữ nhóm cũ). AC-554 sửa ca đó; ca có nhóm giữ bằng test hồi quy.
- Không đổi stack — `stack.md`.

## 6. Cổng Q2
- 2026-12-11 Q2-1: Authority «duyệt Q2-1» — Plan 9 AC (AC-550..558, gồm AC-557, AC-558) và thứ tự ở §3.
- 2026-12-11 Q2-2: Authority «duyệt Q2-2» — sửa `.shield/chu.toml` giao `tests/du_an_tim_ten.py`, `tests/them_repo.test.cjs`, `tests/e2e_them_repo_wk.sh` cho jig-svc-vo (lead làm khi giao LÀM AC-553/554, rồi `chu.py sinh`).
- 2026-12-11 Q2-3: Authority «duyệt Q2-3» — không đổi stack (`stack.md`). Cổng Q2 ĐÃ DUYỆT đủ.
