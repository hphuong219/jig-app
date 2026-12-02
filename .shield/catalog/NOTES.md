# NOTES — lệch so với SPEC và số đo thật (luồng catalog + fitness)

Đo trên snapshot `_shield-trial/cfm-clean` = nhánh `Loop-5` của classforme-viper tại `03b8271`, lấy về 2026-09-09.
Số của bản snapshot cũ (cuối vòng 3, 2026-09-07) nằm trong git history trước commit này.

## Lệch so với SPEC §11, §12, §14

| SPEC nói | Hiện thực | Vì sao |
|---|---|---|
| ERR-1 ≥ 8 trên snapshot | **31** phát hiện | Hết lệch. Bản cũ chỉ ra 3 vì cây vòng 3 chưa có 17 site của review vòng 4; snapshot `03b8271` đã có, cộng thêm các site mới ở `catalog_admin.go`, `profile_g1.go`, `domain/date.go` |
| Khẳng định "sạch" là DOC có loc | Sạch xuất **DO** với `reproduce` là chính `detect.py`, exit 0 = GIỮ | DOC bắt buộc loc, mà "sạch trên toàn repo" không có dòng nào để trỏ. Mint chạy lại detect là phép tái hiện thật, đúng nghĩa hơn |
| Fitness "xuất claims lens machine" | Đơn vị đặt tên `P-FIT-<tên script>`, `run.py --emit-units` in TOML để dán vào `units.toml` | SPEC không đặt tên đơn vị cho fitness; gate cần đơn vị tồn tại |
| PAGE-1 "không có cột id" | Coi là có tie-breaker khi có `id`, **hoặc** ≥2 cột trong đó có cột `*_id` | `Order("channel_id ASC, stream ASC")` ở `integration .../repos.go:448` là khoá tổ hợp unique; không có heuristic này thì báo oan |

## Số đo thật trên snapshot

Đo ngày 2026-09-09 trên `03b8271`.

| Mục | mode | BÁC | Ghi chú |
|---|---|---|---|
| IB-1 | block | 2 | `integration-data-sync/.../repos.go:601`, `storefront-catalog/.../repos.go:1644` |
| IB-3 | block | 1 | `storefront-catalog/.../consumer.go:82`; integration-data-sync đã sửa `continue` sau lỗi |
| ERR-1 | block | 31 | vượt mốc ≥8 của SPEC §14; gồm `auth.go:211`, `s3.go:93`, `catalog_admin.go` ×5, `date.go` ×2 |
| PAGE-1 | block | 5 | 488, 609, 921 (`storefront .../repos.go`), 316 (`integration .../repos.go`), 296 (`teacher_review_repo.go`); không báo 1561 (`occurred_at DESC, id DESC`) và 775 (không phân trang) |
| QUERY-ERR-1 | warn | 17 | bộ dò TS đầu tiên, toàn bộ ở `admin-console-web`; có `sidebar-counts.ts:58` |
| MUT-ERR-1 | warn | 0 | bộ dò TS thứ hai. Đếm thô «callsite không trong try» ra 14 chỗ, cả 14 đều đã bọc bằng hàm trợ giúp có `try/catch` — bộ dò mù một tầng gián tiếp thì phần lớn phát hiện là oan (bài học `fitness/envvars.py`), nên nó đi theo hàm bọc và im. Mẫu dương ở `samples/positive/save_page.tsx` |
| CAP-1 | warn | 2 | `ServiceListPage.tsx:124,134` — truy vấn `limit: 500`, comment ghi «đếm TOÀN danh mục», `all.services.total` có trong kiểu trả về mà không nơi nào đọc. Không cắn phép kiểm rỗng (`.length === 0`) |
| STR-1 | warn | 27 | 4 boundary; `teacher_review_handler.go` của bản cũ đã sạch |
| JSONB-1 | warn | 0 | mẫu dương tổng hợp, snapshot vẫn chưa có `catalog_repos.go` |
| FIT-imports | | 0 | vẫn không xuyên module |
| FIT-twins | | 16 cặp | `adapter/postgres/db.go` và `migrations/embed.go` giống 100% trên 5 boundary; cặp `consumer.go` cũ đã phân kỳ còn 0.41 |
| FIT-envvars | | 14 | sau khi bộ dò biết theo đường vòng (110 → 14, xem Giới hạn); còn lại là biến chỉ web/CI đọc: KAIRO_*, POSTHOG_*, SONAR_*, R2_* |
| FIT-routes | | 84 | hai chiều: sổ khai mà code không có (`/internal/deliveries*`, `/internal/checkpoints`…), code có mà sổ không khai (`/webhooks/kairo`, `/webhook-events`), root field `submitCooperationInterest` |
| FIT-events | | 10 | 5 event phát mà không consumer (gồm `DemandHierarchyChanged`), 5 hằng lệch giữa storefront-catalog và int-data-sync |
| FIT-tests_honest | | 2 | chỉ còn 2 `package.json --passWithNoTests`; 3 module Go 0-test của bản cũ đã có test |
| FIT-fe_boundary | | 1 | `admin-console-web` chưa có ErrorBoundary |

## Giới hạn đã biết

- ERR-1 chỉ nhìn `else` trên dòng đóng khối; `err == nil` rồi xử lỗi ở dòng sau khối (không else) vẫn bị báo. Chấp nhận, vì đó cũng là khuôn khó đọc.
- PAGE-1 không đọc được nội dung `Order(biến)`; tie-breaker nằm trong biến sẽ báo oan. Ghi allowlist có tên khi gặp.
- JSONB-1 lọt biến trung gian (`a := string(x)` rồi `a != b`).
- **FIT-envvars đã sửa ở lượt 8** (110 → 14 trên `03b8271`). Bản cũ chỉ khớp chuỗi viết thẳng trong `os.Getenv("X")` nên mù ba đường vòng của source thật: hàm bọc có gói (`shared.Getenv`, `shared.MustEnv` — khác `os.Getenv` cả tiền tố lẫn hoa thường), hằng chuỗi cùng package (`const envHost = "DB_HOST"`), và bọc bắc cầu khác package (`shareddb.SchemaFromEnv("DB_SCHEMA_CNV", …)`). Nay so tên hàm bằng đoạn cuối không phân biệt hoa thường, tra hằng theo thư mục, và lặp tới điểm bất động để bọc nhiều tầng vẫn thấy; `go_roots` thêm mọi `go.mod` dưới `srcroot` nên `shared` không còn bị bỏ sót. Chiều "code đọc mà example thiếu" bỏ qua tên mà chính `.env.example` đem ra bàn trong chú thích (`DB_SCHEMA` trần, `KAFKA_BROKERS` tên cũ): cấm khai có chủ ý thì không phải trôi dạt.
- FIT-envvars còn mù tên ghép lúc chạy (`envSchema + hậu tố`) và bọc nhận tên qua biến không phải hằng. Tên hàm so bằng đoạn cuối nên một hàm tên `Get` có đọc env sẽ kéo theo mọi `x.Get("HANG_HOA")`; chưa gặp ca nào trên `03b8271`.
- FIT-routes: sổ BC dùng `…` cho hai route, máy chỉ báo "không phân giải được", không so được. GraphQL root field so bằng tên trần, sổ ghi tên trong ngoặc kép hay in đậm thì không bắt được.
- FIT-twins so theo đường dẫn tương đối; hai file cùng logic khác tên (ca JSONB) không phải song sinh theo định nghĩa này.
- Test dùng fixture định nghĩa trong từng file, không dùng `conftest.py`, để không đụng conftest của luồng core.


## Đợt 12/10/2026 — 8 mục khoá & nhất quán (`shield/luat/GO-KHOA-NHAT-QUAN.md`)

Đo trên `classforme-viper` main `e4887f46`. Cả 8 mục là **warn**: main còn vi phạm ở file đang sống.

| Mục | BÁC | Đối chiếu công cụ ngoài |
|---|---|---|
| LOCK-1 | 3 | ORD `kho_hop_dong_don.go:20`, `kho_yeu_cau.go:60` (khoá theo kênh) · STF `pricing_repos.go:79` (khoá hằng). squawk không có luật tương đương |
| LOCK-2 | 7 | IDN, INT ×2, NTF, ORD, STF ×2. GOV có `SKIP LOCKED` nên sạch |
| OCC-1 | 3 | IDN `repo_vong6.go:81`, `repo_ho_so.go:128,223` |
| OCC-2 | 17 | FIL 1, STF 16. Hai nhóm: upsert từ nguồn so trong Go (TOCTOU), và ghi quản trị theo id. Cập nhật theo tập (`path LIKE`, `teacher_page_id = ?`) được miễn: 25 → 17 |
| MIG-1 | 21 | khớp 21/21 với squawk `require-concurrent-index-creation` (`assume_in_transaction`); squawk không cấu hình báo thêm 118 chỗ oan trên bảng vừa tạo |
| MIG-2 | 59 | 44 trùng đúng câu với squawk; phần còn lại là cùng câu khác dòng, cộng `ADD COLUMN … CHECK` mà squawk bỏ qua |
| MIG-3 | 62 file | squawk 85 file; 23 file chênh chỉ chạm bảng vừa tạo |
| MIG-4 | 36 | không công cụ ngoài nào bắt |

**Phát hiện phụ:** ba mục `block` cũ vẫn còn BÁC trên main: ERR-1 66, PAGE-1 14, IB-1 2. Hook
`guard_pattern` chưa chặn được đường ghi vào viper, nên những vi phạm này không ai thấy.
