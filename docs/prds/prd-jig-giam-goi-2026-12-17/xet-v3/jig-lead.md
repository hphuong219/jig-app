# Lead tự soát PRD v3 với trí nhớ của lead (2026-12-17)

Nguồn: `.claude/agent-memory/jig-lead/` gồm MEMORY.md, quyet-dinh.md, tu-choi.md, doi-hinh.md, van-hanh.md, nhat-ky.md, và luu-tru.md (nhật ký cũ chuyển ra từ MEMORY.md ngày 17).

| # | Nguồn | Điều đã ghi | PRD v3 | Đã xử lý? | Sửa ở v3.1 |
|---|---|---|---|---|---|
| L1 | quyet-dinh.md:8 (Q-B, 12-08) | Không thử nhanh trên PROD. Authority tự chạy thử ở TEST. Plan phải có mục «việc Authority cần thử thật» | §4.8 chỉ ghi «đo trên Mac thật (Authority chạy)», không nói env | Chưa | NÊN SỬA: §4.8 và §8.1 ghi rõ đo ở nonprod hoặc TEST, không PROD. Ca PROD (AC-700, E-K7 prod) đo bằng giả. Plan có mục «việc Authority cần thử thật» |
| L2 | quyet-dinh.md:23 | Duyệt LÀM phải hỏi bằng lời thường; hook guard_chu không tính câu trả lời qua AskUserQuestion | Không ghi | Ghi chú vận hành | Cổng Q1 và Q2 hỏi bằng lời thường |
| L3 | quyet-dinh.md:20-21 | Test lẻ và e2e chạy trên Mac. Phiên LÀM chỉ chạy test đơn vị cục bộ | Falsifier dùng `tests/e2e_*_gia.py` (giả, chạy được cục bộ) và `make do-1-1` | Đúng hướng | NHỎ: §4.8 ghi «e2e thật (Mac) do Authority chạy; phiên LÀM chỉ chạy bản giả» |
| L4 | MEMORY (12-02 [hieu-nang]) | Lỗ: Waiting không `gl.drop_pages()` sau Merge, nên ngăn kéo Git cũ tới 60 s | AC-697 F2 | Đã xử lý | Không |
| L5 | luu-tru (12-02 [hieu-nang]) | AC-349: đệm cũ `cu_toi_da` chỉ bật cho khoá tự khai (MR Git); sau đó thêm `sm-ds` (AC-451) | AC-712 ý 3 có lượt làm mới nền | Đã xử lý | NHỎ: E-L ghi tên hai khoá đang dùng `cu_toi_da` (`mr-<state>` 300 s, `sm-ds` 600 s) để test có ca thật |
| L6 | doi-hinh.md:14 | Hai chủ chung tệp thì xếp tuần tự hoặc dặn `git add -p` (bài học 9febbb88) | §7 có `tests/pham_vi.py` hai chủ; Q1-7 xếp Jenkins trước Secrets | Một phần | NÊN SỬA: Plan phải liệt kê mọi tệp hai chủ cùng chạm. Đã thấy: `nguon/gitlab/client.py` (Git AC-693/694 và Waiting AC-697 chỉ gọi), `argo.js` (AC-513 và 706 cùng chủ), `keychain.py` (Setup), và phần Argo của AC-502 (`argo_token.py`, chủ Argo). Lời giao việc dặn `git add -p` |
| L7 | luu-tru (12-02 [argo-lo]) | Khai đơn vị vào units.toml lúc lập Plan làm P-FIT-J-DO đỏ tới khi test chấm mã | Không nói | Ghi chú | Khai lúc giao LÀM (van-hanh.md), không lúc lập Plan |
| L8 | MEMORY (17 [giam-goi]) | Lead hay tả sai cột «Trước» của B-*; chủ phải xác nhận | v3 viết lại B-2..B-14 theo xet-prd | Chờ xet-v3 | Chủ xác nhận cột «Trước» của từng B ở xet-v3 |
| L9 | MEMORY (17) | Mã tăng tốc 12-08/12-10 đã nằm trên release/2.4.4 dù khác SHA | D-128 nói AC-502/503/506/513/514/516 «chưa vào mã» | Đúng (chủ xác nhận ở xet-prd: chưa có `keychain.info`; `argo_xoa.py:55` còn `why(app, True)`) | Không |
| L10 | tu-choi.md | Không có yêu cầu nào bị từ chối trùng với PRD này | — | — | Không |
| L11 | van-hanh.md (cấp mã) | Kiểm `git log --all` và origin/main trước khi cấp mã | AC-713, 714, D-124..131, FR-313..318 | Đã kiểm 17/12: chỉ có commit caded02 dùng | Không |
| L12 | luu-tru (12-08 [bo-phien-prod]) | Trần 5 app/lô chỉ ở env PROD (Q-E) | AC-706 lô giữ `load(true)`; AC-513 Restart lô | Không chạm trần | Không |

Tóm: 0 chặn, 2 nên sửa (L1, L6), 3 nhỏ (L3, L5, L2 vận hành).
