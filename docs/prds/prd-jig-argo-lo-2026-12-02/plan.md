# Plan: Argo theo lô (2026-12-02)

Gộp từ `plan/jig-svc-argo.md` và `plan/jig-svc-vo.md`. Chi tiết tệp:dòng, test, e2e của từng AC nằm trong plan của chủ; lời giao LÀM chép từ đó.
Không chạm lõi, không đổi stack (`stack.md`). Setup không đổi (`xet/jig-svc-setup.md`).

## Bảng
| Thứ tự | AC | Chủ | Cỡ | Phụ thuộc | Test / e2e |
|---|---|---|---|---|---|
| 1a | AC-331 toast `{action, ms}` | jig-svc-vo | S | — | `tests/khung_midnight.test.cjs` (giữ ca AC-262 xanh) |
| 1b | AC-328 Hard refresh | jig-svc-argo | M | — (chạy song song nhánh vo) | `argo_lo.test.cjs` (tạo mới), `argo_midnight.test.cjs:444` → 8 mục, `argo_cau_midnight.py`, `tests/argo_sync.py`; e2e `e2e_argo_midnight_wk` trên Mac; **thử một lần trên SIT** |
| 2 | AC-332 `.check:disabled`, `.selbar` | jig-svc-vo | S | AC-331 (chung `ui/ui.css`) | `khung_midnight.test.cjs`; chạy lại `cho_midnight.test.cjs`, `e2e_cho_midnight_wk.sh`, `make do-1-1-mac MAN=cho` |
| 3 | AC-329 một toast Sign in to PROD | jig-svc-vo | S | AC-331 | `tests/phien_prod.test.cjs`; e2e mới `tests/e2e_pp_toast_wk.sh`, chạy lại `e2e_prod_wk.sh` |
| 4 | AC-330 bận không tính nghỉ | jig-svc-vo | S | AC-329 (chung `ui/chung.js`) | `tests/phien_prod.test.cjs` |
| 5 | AC-319 ô chọn | jig-svc-argo | S | AC-328, AC-332 | `argo_lo.test.cjs`, `trang_thai.cjs` + đo 1:1 với M-A12 |
| 6 | AC-320 trần 5 ở PROD | jig-svc-argo | S | AC-319 | `argo_lo.test.cjs` |
| 7 | AC-321 thanh đếm | jig-svc-argo | S | AC-320 | `argo_lo.test.cjs` |
| 8 | AC-322 hộp xác nhận lô (+ khoá đệm lạnh) | jig-svc-argo | M | AC-321 | `argo_lo.test.cjs`, `tests/argo_sync.py` |
| 9 | AC-323 cầu chốt từng app | jig-svc-argo | S | AC-322 | `tests/argo_sync.py`, `tests/argo_xoa.py`, `argo_cau_midnight.py` |
| 10 | AC-324 Restart/Reload tuần tự | jig-svc-argo | M | AC-323, AC-330 | `argo_lo.test.cjs`; e2e Argo giả pod không Ready |
| 11 | AC-325 kế hoạch hết hạn mở lại | jig-svc-argo | M | AC-324 | `tests/argo_sync.py`, `tests/argo_xoa.py`, `argo_lo.test.cjs` (`han:1`) |
| 12 | AC-326 Sync song song 3, toast tổng | jig-svc-argo | M | AC-325, AC-331 | `argo_lo.test.cjs` (đếm yêu cầu đang chờ) |
| 13 | AC-327 PROD hết phiên giữa lô | jig-svc-argo | S | AC-326, AC-329, AC-330 | `argo_lo.test.cjs`, chạy lại `tests/phien_prod.test.cjs` |

## Đường găng
AC-331 → AC-332 → AC-329 → AC-330 (vo, 4×S) song song với AC-328 (argo, M); rồi chuỗi argo tuần tự AC-319 → … → AC-327 (cả 10 AC Argo cùng sửa `man/argo/trang/argo.js`, không song song được).
Đường găng: AC-328 → 319 → 320 → 321 → 322 → 323 → 324 → 325 → 326 → 327, chờ vo xong ở AC-319.

## Hợp đồng giữa hai chủ
- `busy()` (`argo.js:78`) khác rỗng từ trước lần mở kế hoạch đầu tới sau toast tổng (cờ `LO.dang`); AC-330 dùng `jigDangDo`.
- Lô chụp env lúc bấm và gửi `xac_nhan` bằng env đó, vì `W.nhanEnv` (`ui/jig.js:190`) đổi env không qua `busy()`. Ghi chú cho vo, ngoài phạm vi PRD này.
- Argo im khi `can_phien_prod`, toast do AC-329 lo.

## Chốt Q2 (Authority, 02/12)
- Q2-a: trần 5 app chỉ tính env PROD, **không** tính PREPROD dù Setup chọn «PREPROD uses PROD» (cổng phiên PROD vẫn theo cụm).
- Q2-b: AC-319 sửa `tests/proto/mien_tru.json` thêm regex M-A12.
- Q2-c: duyệt Plan và Stack.

## Tệp dùng chung không có chủ
- `tests/proto/mien_tru.json`: regex M-A12 (Argo đề xuất). Giao trong AC-319 (Q2-b).
- §9 PRD Midnight: lead đã thêm dòng M-A12 (`docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md:732`).

## Rủi ro
- Đệm lạnh khi mở 4 kế hoạch: trang gửi kế hoạch đầu một mình rồi mới chạy 4 song song; cầu khoá quanh `runner.memo` trong `argo_list` (`argo.py:21-37`), không sửa `cau/runner.py`. Thuộc AC-322.
- `refresh=hard` chỉ cần `applications, get` theo mã Argo CD, chưa thử thật: AC-328 thử trên SIT; 403 thì báo lead.
- e2e AC-324 có thể dài 3 phút (POD_WAIT 180 giây) nếu Argo giả không cho pod hỏng nhanh.
