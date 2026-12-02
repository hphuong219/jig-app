# NOTES — luồng D (overview · pack · panel · agents · lệnh)

Chỗ hiện thực lệch hoặc cụ thể hoá SPEC §13, §4. Không sửa SPEC; ghi ở đây để đồng bộ sau.

| # | Lệch | Vì sao |
|---|---|---|
| 1 | `overview.py` có `--out`, `pack.py` có `--pack-dir` | Test chạy trên snapshot `_shield-trial/cfm-clean` mà không ghi `.shield/` vào cây tracked. Mặc định vẫn là `<root>/.shield/pack/<vòng>` |
| 2 | Bảng DB khoá theo `boundary.tên`, thêm cột `boundary`; PRIMARY KEY tính vào `uniques` với hậu tố `[pk]` | Cùng tên `inbox_messages` ở hai boundary, và PK là ràng buộc duy nhất thật sự giữ `event_id` |
| 3 | Đơn vị `S` sinh id `S-<n>` từ `S<n>` của PROTOTYPE §1, theo **màn**, chưa tách được xuống **khối** | Bảng PROTOTYPE §1 gom mọi khối vào một ô "Thông tin bắt buộc"; tách khối cần luật riêng, để vòng sau |
| 4 | `AD` nháp lấy từ dòng §6 có từ khoá (UNIQUE, CHECK, trigger, append-only, bất biến, duy nhất, không được, không bao giờ), đánh số theo thứ tự gặp | ARCHITECTURE §6 không có ID bất biến; đây là đúng lỗ T1' chưa làm. Nháp chỉ để người đặt ID thật |
| 5 | `panel.py prep` lọc đơn vị `round_born <= N`; `pack.py` liệt kê **mọi** đơn vị trong `units.toml` | Gói là con trỏ, brief mới là phạm vi bắt buộc |
| 6 | Twins tính bằng `difflib.SequenceMatcher` trên dòng, ngưỡng ghi ≥ 0.5, hiện md ≥ 0.9 | `guard_twin` (luồng B) dùng `fitness/twins.py` riêng; hai phép có thể lệch nhẹ, cần đối chiếu |
| 7 | Event: hằng `Event\w+ = "..."` và `case domain.EventX` / `case "x"`; `DemandHierarchyChanged` ra orphan đúng như D3 vòng 4 | Không parse Go thật; event phát bằng biến động sẽ lọt |
| 8 | Route: prefix `Group("...")` cộng dồn trong cùng file; group khai ở file khác không nối được | Đủ cho layout Echo hiện tại của cfm-clean |
| 10 | Probe AD lớp 1 hỏi thẳng `pg_index`/`pg_constraint`/`pg_trigger`, không đọc `\\d+` | `psql -At` cắt mất phần chỉ mục và ràng buộc của `\\d+`, nên bản cũ grep "unique" trên đầu ra rỗng và BÁC nhầm **125/125** đơn vị AD. Đo trên `cfm_203` 2026-09-09 |
| 11 | CHECK chỉ so tới **tên cột**, không so nguyên văn biểu thức | Postgres chuẩn hoá `x IN ('a','b')` thành `x = ANY (ARRAY[...])`; khớp nguyên văn mẩu migration BÁC nhầm 43/43 CHECK. So tên cột yếu hơn nhưng không nói dối |
| 12 | UNIQUE trên biểu thức hoặc index một phần → probe in `pg_indexes` rồi exit 3 (CHUA_RO) | `((TRUE)) WHERE is_default`, `lower(domain)`, `COALESCE(parent_id,0)`: bộ tách cột không đọc được. Đoán bừa thì hoặc BÁC oan hoặc GIỮ oan, cả hai tệ hơn "chưa rõ" |
| 13 | ĐÃ SỬA (lượt 13): `routes_bc.py` dùng lại `overview.scan_routes`, và bộ quét ấy nay nối được cả tiền tố khai GIÁN TIẾP (`h.dangKyNoiBo(e.Group("/internal", …))`, kể cả qua `[]*echo.Group` + `for … range`) | Hai bộ quét song song là hai sự thật. Mỗi route khai gián tiếp sinh HAI phát hiện sai; sửa xong `routes_bc` còn 62/84, chiều "sổ khai mà code không có" về 0. Tiền tố ghép từ biến (`coSo+"/internal"`) vẫn bỏ qua, không đoán |
| 14 | Lớp 2 ghi vào **bảng bóng** `LIKE <bảng> INCLUDING ALL`, không ghi bảng gốc | `INCLUDING ALL` mang theo index unique và CHECK, KHÔNG mang khoá ngoại — đúng thứ cần cho phép đua, và không kéo theo phụ thuộc |
| 15 | Câu INSERT của lớp 2 dựng **lúc chạy** từ `information_schema.columns`, không sinh sẵn | dig chỉ đọc migration, không biết lược đồ thật sau n lần vá. Cột khoá lấy hằng cố định theo kiểu, cột NOT NULL còn lại lấy giá trị độn |
| 16 | Lớp 2 đòi `SHIELD_DSN_DUA` riêng và TỪ CHỐI khi trùng `SHIELD_DSN` | Lớp 1 chỉ đọc nên trỏ vào DB thật được; lớp 2 GHI. Một biến duy nhất là sớm muộn có người chạy đua trên DB dùng chung |
| 17 | `shield tests run` gom đơn vị AC theo lệnh, chạy mỗi lệnh một lần | 96 đơn vị AC của storefront-catalog dùng chung `go test ./...`; chạy 96 lần không thêm thông tin |
| 18 | `extra` của lệnh con dùng `argparse.REMAINDER` | `nargs="*"` từ chối mọi thứ bắt đầu bằng `-`, nên `shield catalog run --json` — đúng dạng SPEC §14 và README ghi — chết ở argparse |
| 19 | Đơn vị `C-gql.*` có probe riêng, hai bước, và introspection tắt là **CHUA_RO** chứ không phải BÁC | Đo trên cụm CFM 2026-09-09: `GRAPHQL_INTROSPECTION=false` có chủ ý, endpoint vẫn 200. Probe cũ grep `Query` trên đầu ra introspection ⇒ BÁC oan ~40 root field. Tắt introspection là quyết định vận hành, không phải hợp đồng gãy |
| 20 | `--promote` KHÔNG ghi đè đơn vị trùng id | `units.toml` là thứ người sửa tay; một lượt `dig` sau không được nuốt lời người đã viết |
| 9 | Agent mới đặt ở `shield/agents/`, không sửa `.claude/agents/`; `install.py` (luồng B) chịu trách nhiệm chép | Theo SPEC §0, nguồn sự thật là `shield/` |
| 21 | `scan_routes` phân giải hàm đăng ký theo **gói** (thư mục), không theo file | classforme để `func (h *Handler) registerCatalogNoiBo(g *echo.Group)` ở `catalog_handler.go` còn lời gọi ở `handler.go`. Giới hạn cùng-file cũ làm 117 đơn vị C mang đường thiếu tiền tố (`/products` thay vì `/internal/products`); probe gọi vào 404 và ghi BÁC — 117 lời buộc tội sai cho mã hoàn toàn đúng. Bảng biến vẫn tra theo TỪNG FILE: hai file cùng gói hay dùng lại tên `g` |
| 22 | `probes.py` chạy probe của `dig`, không để agent lặp | 335 đơn vị AD+C có probe chạy được. Vòng 6 để agent gọi từng cái nên lăng kính chỉ phủ nổi 25 đơn vị. Hai lớp là hai biên lai độc lập THẬT: lớp 1 đọc catalog (`db-song`, «có được KHAI không»), lớp 2 đua ghi trên DB dùng một lần (`dua`, «có CHẶN THẬT không») — một index khai UNIQUE mà `NULLS NOT DISTINCT` sai thì lớp 1 GIỮ còn lớp 2 BÁC |
| 23 | `probes.py` tự `load_env` như `shield` | Không nạp `.shield/env` thì mọi probe thoát 3 «thiếu SHIELD_DSN» và 335 đơn vị thành CHƯA RÕ — lỗi cấu hình đội lốt kết quả đo, đúng thứ đã vấp ở vòng 6 |
| 24 | `tests_old.py` tách «không chạy được» khỏi «chạy rồi và đỏ» | 122 lệnh test TS của dự án đều thoát khác 0 chỉ vì chưa `npm install`. Bản cũ đọc mọi exit ≠ 0 thành BÁC ⇒ ghi 122 test hỏng vào sổ cho cây mã không ai đụng. Nay kiểm `node_modules`/`go` TRƯỚC khi chạy, và soi đầu ra tìm `cannot find module`, `command not found`… ⇒ `CHUA_RO` kèm `chuaro_reason` |
| 25 | `install.py` nhận file `shield-*` viết thẳng ở `.claude/` là «thừa ở đích» | `drift` cũ chỉ so file canonical ĐÃ CÓ, nên 15 agent không bao giờ được kéo về `shield/agents/` và install chép sang dự án khác đúng 3 cái — vòng 6 chạy panel với 2 agent vì lý do đó. Chỉ nhận tiền tố `shield-`: `.claude/agents/` còn agent riêng của dự án |

