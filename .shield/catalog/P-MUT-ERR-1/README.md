# MUT-ERR-1 — `useMutation` gọi ngoài mọi đường lỗi

**Luật.** Mỗi lời gọi mutation phải có một đường lỗi: `try/catch` quanh nó, `onError` khai ở hook, hoặc bóc `error` và render. `useQuery` hỏng thì màn trống nên người dùng thấy; `useMutation` hỏng mà không ai bắt thì màn hình giữ nguyên, toast «đã lưu» ở nhánh sau vẫn chạy, và người dùng đi tiếp với niềm tin là đã ghi.

**Mức.** vừa · mode `warn` (ứng viên).

**Sinh từ.** Lỗ TS của bộ dò: 362 file TSX (85k dòng, một phần ba kho) chỉ có `QUERY-ERR-1` soi nội dung. **0 phát hiện trên snapshot hiện tại** — 14 chỗ mà phép đếm thô nghi ngờ đều đã được bọc bằng hàm trợ giúp có `try/catch`.

**Đường vòng phải cởi.** Bộ dò mù một tầng gián tiếp thì phần lớn phát hiện là oan, và một bộ dò báo oan bị tắt sau hai ngày (bài học `fitness/envvars.py`). Ba đường được coi là đã có đường lỗi: (1) callsite trong `try { … }`; (2) có `.catch(` ngay sau; (3) callsite nằm trong danh sách tham số của một hàm bọc cục bộ mà thân hàm có `try/catch` — `void act(() => remove({…}), 'Đã xoá.')`, dạng phổ biến nhất ở dự án này.

**Sửa.** Bọc trong `try/catch` hoặc hàm trợ giúp có `try/catch`; hoặc khai `onError` ở `useMutation`; hoặc bóc `error` và render khuôn lỗi.
