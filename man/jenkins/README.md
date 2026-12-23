# Màn Jenkins (`man/jenkins/`)

Màn Jenkins (FR-215): đường, bảng phạm vi, trang. Đường 1.22 không tiền tố (/bang, /ke-hoach…) vẫn là khoá trong bảng để mọi chốt
(phạm vi, PROD, kế hoạch) giữ nguyên; tên mới có tiền tố /jenkins/ ở NEW trỏ về cùng đường (cau/routes.canonical).

- **Trang** (`trang/`, Midnight, PRD Jig Midnight §4.3): `jenkins.html` (khuôn của `ui/README.md`), `jenkins.js` (ES module, khung render chép `prototype/screens/jenkins.js`, chỉ thêm `JIG.jenkins`), `jenkins.css` (tiền tố `.jk-`, trong `@layer man`; lớp chung `.jk-live` `.jk-steps` `.jk-step` `.jk-bar` `.jk-note` `.jk-prod` `.jk-f` ở `ui/ui.css`). Icon chỉ qua `icon()`, `brand()`.
  Ba chế độ: `Latest builds` (ô đếm lọc, bảng một env có stepper, Why failed?, Replay, Retrigger Helm, Rebuild, drawer log), `Compare environments`, `History` (M-J10: Activity log, Trigger batches). Drawer `Trigger builds on <ENV>` hai bước (`/ke-hoach`, `/chay`). Duyệt build ở Waiting (FR-185).
  Replay: hộp kế hoạch của prototype rồi guard. Retrigger Helm: cầu dựng kế hoạch ngầm rồi mở thẳng guard của prototype, dựng hỏng thì toast (D-02). Toast Rebuild, Replay, Retrigger Helm luôn có `#n`: chờ Jenkins cấp số build tối đa 15 giây, quá hạn thì toast ở lần đọc bảng kế tiếp thấy build mới (D-03, D-33). Cầu gửi đúng mainScript đã duyệt qua `wf_cfm.py`, cùng thuật toán với lệnh `replay` của skill (D-24, D-34).
  Đọc lại 45 giây (D-F1, AC-684; trước là 10 giây) bằng `JIG.poller` của `ui/` (như prototype): chỉ dừng («· paused») khi có hộp `.backdrop`, ngăn kéo không làm dừng (FR-180), thêm dừng khi cửa sổ ẩn (M-J6). Bước Ghép đã sửa `JIG.poller` và gỡ `poller()` tạm của màn.
- **Cầu** (`cau/`): `__init__.py` (ROUTES, SCOPE, NEW, PLANS, PLAN_ENV), `jenkins.py` (kế hoạch Trigger, lô, Replay, Retrigger Helm, Rebuild, log), `bang.py` (hàng của một env, trạng thái, stepper, Compare), `vi_sao.py` (Why failed?: sáu loại nguyên nhân).
- **Nguồn** `nguon/jenkins`: `client.py` (bảng mọi env, đệm 8 giây), `wf.py` + `wf_cfm.py` (tiến trình con giữ token: wfapi, causes, đuôi log, Replay, progressiveText; hết log thì trả kèm `kq` của build), `replay.py` (sửa mainScript: `when { expression { false } }`). Ghi Trigger vẫn qua `cau/runner` → `jenkins_cfm.py`.
- **Test**: `make test-man MAN=jenkins` chạy `tests/TESTS`: `jenkins_midnight.test.cjs` (trang trên DOM giả), `jenkins_1_1_dom.test.cjs` (so 1:1 với prototype trên DOM giả, `so_dom.cjs`), `jenkins_vi_sao.py`, `jenkins_replay.py`, `jenkins_hang.py` (skill jenkins thật + Jenkins giả `gia_jenkins.py`). Trạng thái P4 cho `make do-1-1-mac MAN=jenkins TRANG_THAI=…`: `tests/trang_thai.cjs` (`_mac_dinh`, sit, uat, why, replay, guard, helm, rebuild, compare, compare_uat, trigger1, trigger2, log, rong, rong_toi). e2e WebKit trên Mac: `tests/e2e_jk_argo_wk.sh` (Jenkins và Argo một env), `tests/e2e_hoi_wk.sh` (Ask Claude từ Why failed?).
- **Nợ ranh giới của 1.22** (`tests/ranh_gioi_no.json`): 0 selector CSS; 1 tên toàn cục `jigBuildDo` (shell hỏi build đang theo khi cửa sổ rời Project).

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Đường Midnight khai thẳng tên có tiền tố. Mã xác nhận ở `/chay`, `/jenkins/replay`, `/jenkins/helm`, `/jenkins/rebuild` (cau/confirm.CODE, server kiểm); gõ env theo kế hoạch (PLAN_ENV) hay trong hàm (Rebuild).

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/jenkins` | – | page |
| GET | `/bang` | `/jenkins/bang` | project_get |
| GET | `/toi` | `/jenkins/toi` | project_get |
| GET | `/lich-su` | `/jenkins/lich-su` | project_get |
| GET | `/build` | `/jenkins/build` | project_get |
| GET | `/log` | `/jenkins/log` | project_get |
| GET | `/viec/*` | `/jenkins/viec/*` | project_get |
| POST | `/ke-hoach` | `/jenkins/ke-hoach` | project_post |
| POST | `/chay` | `/jenkins/chay` | project_post |
| GET | `/jenkins/hang?env=` | – | project_get |
| GET | `/jenkins/so-sanh` | – | project_get |
| GET | `/jenkins/vi-sao?url=` | – | project_get |
| GET | `/jenkins/log-tu?url=&tu=` | – | project_get |
| GET | `/jenkins/argo?env=&repo=` | – | project_get (cột Argo: pod và image trên Argo, nguon/argo/anh.py, đệm 10 giây) |
| POST | `/jenkins/replay/ke-hoach`, `/jenkins/replay` | – | project_post |
| POST | `/jenkins/helm/ke-hoach`, `/jenkins/helm` | – | project_post |
| POST | `/jenkins/rebuild` | – | project_post |
