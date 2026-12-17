# Gom / song song / tuần tự — 4 màn (2026-12-17)

Tổng hợp từ `xet/*.md`. «Gom» = nhiều lời gọi thành một (hoặc bỏ lời gọi thừa). «Song song» = các lời gọi độc lập chạy cùng lúc. «Tuần tự» = phải nối nhau vì cần kết quả bước trước, hoặc vì an toàn ghi.

## Jenkins
| Loại | Chỗ | Hiện nay | Sau | AC |
|---|---|---|---|---|
| Gom | Build plan: `tham-so`, `trigger` thử, `state` cùng GET `job/api/json` | 3 tiến trình con + 3 GET mỗi repo | 1 tiến trình con cho cả lô, 1 GET mỗi repo | J1 |
| Gom | Bảng: mỗi build GET `api/json` riêng | 53 lời gọi (20 repo) | thêm `causes` vào tree bảng, ≤ 30 | J2 |
| Gom | Replay plan: mỗi build 1 tiến trình `replay-xem` | n tiến trình | 1 tiến trình nhiều URL | J6 |
| Gom | Keychain: 4 lần `security` mỗi tiến trình con | 4 | 1 | AC-502/503 (Setup) |
| Song song | Gate từng repo (GitLab + Jenkins) | 2n GET nối tiếp | pool 6 | J1 |
| Song song | Đọc kế hoạch từng repo | nối tiếp | pool 6 | J1 |
| Song song | Replay: job api/json ∥ build api/json | nối tiếp | song song | J6 |
| Song song | Waiting: cụm × build | nối tiếp | song song (5,26 → 0,76 s) | AC-506 |
| Tuần tự | Bảng → `buoc` | — | `buoc` cần URL build từ bảng | giữ |
| Tuần tự | Chạy lô `trigger --yes` từng repo, chờ số build | — | dừng ở repo hỏng (cố ý) | giữ |
| Tuần tự | POST Replay/Helm, Rebuild: đọc tham số gốc → plan | — | phụ thuộc dữ liệu / an toàn ghi | giữ |

## Git
| Loại | Chỗ | Hiện nay | Sau | AC |
|---|---|---|---|---|
| Gom (bỏ thừa) | Discussions từng MR mở | 60 lời gọi / 60 MR | bỏ với MR `user_notes_count == 0` | b |
| Gom | Ngăn kéo: jobs pipeline chờ chi tiết để lấy id | 2 vòng | lấy id pipeline từ GraphQL danh sách → 1 vòng | f |
| Gom | Close: đọc cả discussions để kiểm | 4 lời gọi | chi tiết + approvals (như Merge) | c |
| Gom | Waiting merge: đọc cả nhóm để kiểm 1 MR | cả nhóm | chỉ MR đó | (cho) |
| Gom | Build tag list ép đọc Jenkins lại | luôn đọc | dùng đệm | g |
| Song song | Close: chi tiết ∥ approvals | 4 vòng nối tiếp | 1 vòng | c |
| Song song (đã có) | 3 trạng thái MR; discussions pool 8; GraphQL theo lô | — | — | — |
| Tuần tự | Danh sách REST → GraphQL/discussions | — | cần id MR | giữ |
| Tuần tự | Kiểm trước → PUT merge/close | — | an toàn ghi | giữ |
| Tuần tự | Merge nhiều: PUT từng MR | — | dừng ở MR hỏng (cố ý) | giữ |
| Tuần tự | Build tag list: bảng Jenkins → `tag-xem` | — | cần sha SIT | giữ |

## Secrets (AWS)
| Loại | Chỗ | Hiện nay | Sau | AC |
|---|---|---|---|---|
| Gom (bỏ thừa) | Save and push 1 field dry-run cả tệp | 36 GetSecretValue | 1 (`--keys`) | S1 |
| Gom (bỏ thừa) | `/sm/ds` đọc giá trị mọi secret để lấy tên key | N GetSecretValue | chỉ secret đổi `LastChangedDate` | S5 |
| Gom | `list_secrets` cả account | không lọc | `Filters` tiền tố env phía AWS | S5 |
| Gom | `profiles()` tính 2 lần mỗi request | 2 | 1 | S4 |
| Gom | `aws --version` mỗi lần Sign in | mỗi lần | nhớ theo đường + mtime | S9 |
| Gom | Compare đọc 4 token Keychain | 4 | 1 (GITLAB_PAT) | S8 (cần Setup) |
| Song song | Dry-run Push GetSecretValue | tuần tự từng secret | pool 8 (lệnh mới trong sm_boto, giữ ghim skill) | S2 |
| Song song | Mở màn `/sm/profile` rồi `/sm/ds` | nối tiếp | cùng lúc | S4 |
| Song song | sts từng profile quá hạn | nối tiếp, ≤ 8 s mỗi cái | song song | S4 |
| Song song | PROD: kiểm quyền ghi sau dry-run | nối tiếp | cùng lúc | S3 |
| Song song | Xuất DevOps sau Fetch | trong request | chạy nền | S6 |
| Song song | Compare pool GitLab | 4 | 8 | S8 |
| Tuần tự | `upload --execute`: Get → Put mỗi key, kiểm sha | — | an toàn ghi (chống DRIFT) | giữ |
| Tuần tự | Save → dry-run → người dùng xác nhận → Push | — | luồng duyệt | giữ |
| Tuần tự | Fetch: get → ghi tệp | — | phụ thuộc dữ liệu | giữ |

## Argo
| Loại | Chỗ | Hiện nay | Sau | AC |
|---|---|---|---|---|
| Gom | Đọc lại 1 dòng (Hard refresh, Sync, Restart) GET cả danh sách cụm | cả danh sách + N tree | GET 1 app theo tên + tree của nó | A2 (+AC-513) |
| Gom | Mở rộng dòng chạy cả Why? để lấy khoá AWS | 6 request | 1 request ExternalSecret | A4 |
| Gom | Restart mở: 3 tiến trình, Why? mới | 11 request, 1,9 s | bỏ `why(app, True)` | AC-514 |
| Gom | Đổi env cùng cụm tải lại cùng danh sách | mỗi env | 1 lần mỗi cụm | A7 |
| Gom | Keychain mỗi tiến trình con | 6 `security` | 1 | A6 / AC-502/503 |
| Song song | Why?: metadata, tree, events, can-i | 5 vòng nối tiếp, 1 s | 1 vòng sau GET app (~0,65 s) | A5 |
| Song song | Compare 2 cụm | nối tiếp | song song | A8 |
| Song song (đã có) | tree từng app, can-i: pool 6 | — | — | — |
| Tuần tự | Danh sách app → tree | — | cần tên app | giữ |
| Tuần tự | Why?: GET app → phần còn lại; tree → manifest pod | — | phụ thuộc dữ liệu | giữ |
| Tuần tự | Sync mở: `refresh=normal` → metadata | — | cần revision | giữ |
| Tuần tự | POST sync (không thử lại), các bước Restart | — | an toàn ghi | giữ |

## Chung cả 4 màn (không gom/song song được trong màn)
- Mỗi lời gọi = 1 tiến trình Python mới + đọc Keychain + bắt tay TLS mới. Giữ kết nối (Argo A3, Jenkins J4) và giữ credential SSO (S7) phải đo trên Mac trước. Bỏ tiến trình con = đổi lõi (L), không đề xuất.
