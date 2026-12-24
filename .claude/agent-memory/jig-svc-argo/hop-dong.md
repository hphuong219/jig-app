# Hợp đồng với chủ khác — màn Argo

## Lõi và Setup
- Đường ghi cần gõ env: khai ở TYPE_ALWAYS của confirm.py (lead giao chủ tệp). ⟨đọc confirm.py::TYPE_ALWAYS⟩
- Đường không gõ env chỉ cần ROUTES và SCOPE của màn; routes.py tự gom. ⟨đọc routes.py⟩
- [AC-381] PLAN_ENV trả chữ phải gõ của kế hoạch; PLANS giữ kế hoạch gốc cho 409 chéo Project. ⟨đọc man/argo/cau/__init__.py::TypedEnv⟩
- [AC-379] prod_ready đăng ký vào prod_access ở cuối cum.py; token không vào cầu. ⟨đọc cum.py::prod_ready⟩
- 2026-12-24 Setup sẵn sàng thêm dòng bỏ đệm vào tệp của họ khi được hỏi; vẫn hỏi từng lần. AC-741 để yên, không làm lại.
- 2026-12-24 [AC-778] Gỡ hẳn cửa sổ đăng nhập riêng: Setup gật về hướng cho `cai_dat.py`, phải đọc lại mã mới chốt; giữ lời gọi forget → bay.md.
  - Lõi nhận sửa cùng lượt `build-app.sh`, `Makefile`, `xoa-cu.sh`. Vẫn viết «Hỏi setup», «Hỏi loi» trước khi viết mã. QC: ca AC-171 ở tests/to_chuc.py viết lại.
- [AC-379] Không thêm cột quyền: lưới bảng giữ 8 cột. ⟨đọc argo.css⟩

## Vỏ và Jenkins
- Action mới vào Activity cần STATUS_KIND (lõi) và nhãn ở shell.html (vo), jenkins.js (jenkins). ⟨đọc activity.py::STATUS_KIND⟩
- [AC-322, AC-330] busy() khác rỗng từ trước POST mở đầu tiên tới sau toast tổng. ⟨đọc argo.js::LO⟩
- [AC-677] Tuyết đọng Frost: shell tự ẩn khi có ngăn kéo hay hộp thoại, Argo không cần nâng đáy. (thay bản 15-12) ⟨đọc shell.html::co-nen⟩

## Lead và QC
- [AC-321] Nhãn mới trên thanh chọn phải vào regex M-A12 của mien_tru.json; lead thêm tệp vào scope. ⟨đọc mien_tru.json⟩
- Bàn giao tối đa 20 dòng: tệp, hành vi đổi, kết quả tự kiểm, test cũ sẽ đỏ, chỗ chưa chắc. ⟨đọc CLAUDE.md⟩
- Căn cứ trong XÉT và plan ghi tên hàm và việc hàm làm, không chỉ `tệp:dòng`; mỗi giả định ghi đã đo, đã đọc hay đoán.
- 2026-12-24 docs/qc/ban-do-test.md là của QC: thiếu dòng thì `Hỏi qc`, không nhờ lead chọn.
- Luật «Hỏi vai khác» do tôi viết, còn hở: người ta hiểu «cần» là phải sửa tệp của họ. Lọt: AC-741, AC-748; ở 2.4.8 thêm AC-777, AC-791, đều hỏi sau khi viết mã.
  - Đã xem lại 24/12, đề nghị lead thêm: «kể cả khi chỉ dựa vào, hay đổi thứ vai khác đang đọc». Có trả lời thì sửa mục này.

## Trong màn: các hàm của lô (JIG.argo.*) ⟨đọc argo.js, cả mục⟩
- pool(n, xs, f): lỗi một việc thành {loi:'mang'}.
- hardRefreshMany(apps) → {ok, loi, kq}, không toast từng app.
- batch(kind, xs) mở kế hoạch (đầu một mình, rồi pool 4) → runBatch(kind, vao, E, go); thoát sớm thì tắt LO.dang trong finally.
- freshPlan(kind, x, E, force) → {k} hoặc {kq:'bo'|'phien'|'loi', note}; cầu báo hết hạn thì gọi lại force MỘT lần.
- 'bo' (Skipped) không dừng lô. k._luc do stamp() ghi lúc nhận kế hoạch.
- Restart, Reload chạy tuần tự, một app hỏng thì dừng lô. Sync song song 3 app, hết phiên thì app chưa gửi là Not started.
- [AC-326] Một toast tổng cho Sync, Restart, Reload (không Hard refresh), có Details, luôn gọi macNote.
