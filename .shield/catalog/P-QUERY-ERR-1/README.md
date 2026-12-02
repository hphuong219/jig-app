# QUERY-ERR-1 — `useQuery` thiếu nhánh `error`

**Luật.** Mọi `useQuery` phải lấy `error` và render khuôn lỗi. Không có `error` thì BFF chết hoặc mạng đứt thành màn trống, hoặc tệ hơn: hook đếm trả `0` và UI nói "không có gì" trong khi sự thật là "chưa biết".

**Mức.** vừa · mode `warn` (ứng viên, thăng lên `block` khi bắt được BÁC thật hai vòng).

**Sinh từ.** review-techlead vòng 4 §7.5: 10 site, hai site sai nghiệp vụ (`ServiceDetailPage.tsx:56`, `sidebar-counts.ts:44`).

**Sửa.** `const { data, loading, error } = useQuery(...)`; `if (error) return <ErrorState .../>`; hook đếm trả `null` khi lỗi.
