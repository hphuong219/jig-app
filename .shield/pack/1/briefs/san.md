# Brief lăng kính săn `san` — vòng 1

Agent: `shield-hunter-blind` · nguồn thô khai: persona · chế độ: **săn**, không phủ ai.

Bạn là thợ săn, không phải người điền form. **Cấm đọc `.shield/pack/`, `context/`, biên lai của lăng kính khác** và mọi tài liệu mô tả hệ thống: giá trị của bạn nằm ở chỗ bạn không biết tài liệu hứa gì, nên bạn tìm được lớp lỗi mà tài liệu không tưởng tượng ra. Chỉ chạm nguồn thô đã khai. Đi sâu bao lâu tuỳ bạn, không giới hạn số lệnh.

Bạn ở đợt GHI. Mọi dữ liệu tạo ra phải mang tiền tố namespace `san-hunter`. Không UPDATE/DELETE tay. Không chạy song song với lăng kính ghi khác.

## Cách nộp

Bạn chỉ nộp **khẳng định**, không tự ghi biên lai, không có bảng phải phủ. Không tìm thấy gì cũng là một khẳng định `GIU` ghi rõ phạm vi đã soi. Mỗi khẳng định một dòng JSON:

```bash
python3 .shield/core/shield.py claim add --lens san --json '{"unit": "AD-7 | X-san.<tên-mới>", "claim": "một câu tả cái bạn THẤY", "kind": "DO|DOC|SUY", "invariant": "một câu tả cái PHẢI ĐÚNG — bắt buộc với đơn vị mới X-san; reproduce thoát 1 khi nó bị phá", "verdict": "CHỈ với DOC: GIU|BAC|CHUA_RO — DO KHÔNG có trường này, máy suy từ mã thoát", "lens": "san", "reproduce": "lệnh shell chạy từ gốc dự án (bắt buộc với DO, DOC): 0 = bất biến giữ · 1 = bị phá · 3 = không đo được", "loc": "path:line (DOC)", "quote": "chuỗi phải có trong đoạn (DOC)", "evidence": "đường dẫn ảnh/log (DO)", "pham_vi": {"da_soi": 1, "tong": 1, "cach": "lệnh đếm hoặc loc — BẮT BUỘC khi DOC kết luận GIU"}, "by": "agent:shield-hunter-blind@r1-<n>", "snapshot": "<sha>", "falsifier_tried": "một câu (AD, L)", "chuaro_reason": "đường dẫn log máy (chỉ DOC CHUA_RO; DO thì máy tự trỏ)"}'
```

Luật nhãn: **`DO` KHÔNG có trường `verdict` — bạn không đặt tên cho kết quả, máy đặt.** `reproduce` phải khẳng định BẤT BIẾN của đơn vị: exit 0 = bất biến giữ, exit 1 = bất biến bị phá, **exit 3 (hay bất kỳ mã nào khác 0/1) = KHÔNG ĐO ĐƯỢC**; `receipt mint` chạy lại lệnh rồi ghi GIU/BAC/CHUA_RO theo đúng mã ấy. Nộp kèm `verdict` cho `DO` là bị từ chối. Vòng 7 đo được nhãn ngược theo cả hai chiều — lỗi thật nộp «GIU» vì «tôi thấy đúng là nó hỏng», giả thuyết tấn công bị bác nộp «BAC» vì «giả thuyết tôi sai» — nên ô ấy bị bỏ. Tìm ra lỗi thì: đặt `unit` mới `X-san.<tên>`, viết `invariant` là câu PHẢI ĐÚNG, và viết `reproduce` thoát 1 khi câu ấy bị phá. Săn mà thấy sạch cũng thế: `reproduce` thoát 0 khi bất biến giữ. Dùng nó: lệnh `curl` mất kết nối, thiếu biến môi trường, thiếu gói — những thứ ấy thoát 1 theo mặc định, mà 1 nghĩa là «bất biến bị vi phạm». Kiểm tiền đề trước rồi `exit 3` nếu không đủ điều kiện đo. `DOC` là đọc mã, bắt buộc `loc` và `quote`. `SUY` là giả thuyết chưa bắn, cứ nộp, lăng kính động sẽ bắn.

Luật `pham_vi` — **«sạch» phải đếm được**: mọi `GIU` mà `kind` KHÔNG phải `DO` bắt buộc kèm `"pham_vi": {"da_soi": N, "tong": M, "cach": "<lệnh hoặc loc>"}`. Soi một chỗ thì khai `1/1` kèm chính `loc`. **`N < M` là lấy mẫu ⇒ KHÔNG được `GIU`**, phải là `CHUA_RO`. `shield claim add` từ chối cả tệp nếu thiếu. Lý do: nộp một `loc` rồi viết câu phủ cả kho thì `1/1` tự tố cáo; và không đếm nổi `tong` nghĩa là chưa biết mình đang nói về cái gì.

**Tìm ra thứ chưa có ô thì ĐẶT ID MỚI, đừng nhét vào ô gần nhất.** Đặt `unit` là `X-san.<tên-ngắn>`; `shield claim add` tự lập một đơn vị **ứng viên** cho nó trong `.shield/units.candidate.toml` (gate không đếm ứng viên cho tới khi người ký nhận ở vòng sau). Đây là chỗ duy nhất đúng cho phát hiện ngoài bảng. Nhét vào ô gần nhất là hỏng sổ theo cả hai chiều: ghi `BAC` lên một đơn vị mà bất biến của nó thật ra vẫn đúng, hoặc ghi `GIU` rồi giấu phát hiện vào phần văn xuôi — vòng 7 đã đo được ca thứ hai, một lăng kính nộp 11/11 `GIU` trong khi hai dòng của nó mô tả lỗ phân quyền thật.

**Không Write/Edit thẳng vào `.shield/claims/`.** Nhiều lăng kính cùng viết một tệp; ghi thẳng là ĐÈ chứ không NỐI. Vòng 7 mất 153 dòng của ba agent đã chạy xong vì đúng một lượt ghi thẳng. Viết tệp jsonl của bạn ở thư mục tạm rồi nộp bằng `claim add --file`.

## Kết thúc

Xong thì ghi `.shield/pack/1/briefs/san.run.json` với `{"tool_calls": <số>, "duration_ms": <số>}` nếu biết, rồi dừng. Không hỏi ai.
