---
title: "Jig: hiệu năng màn Git và đệm chung của cầu"
status: Authority duyệt PRD, Plan, Stack 2026-12-02 («làm cả phần hiệu năng đi»)
created: 2026-12-02
---
# PRD: hiệu năng màn Git và đệm chung

**Mã:** FR-225 (Git), FR-226 (lõi). AC-345..349. **Màn:** Git (`jig-svc-git`), Lõi (`jig-svc-loi`). XÉT 02/12: jig-svc-git, jig-svc-loi (đo trên Mac, 2.0.2, classforme: 1 open, 20 merged, 5 closed).

## Hiện trạng đo
- Trang mọi màn 2–5 ms; cầu ThreadingHTTPServer (`cau/main.py:35`), không chặn nhau; RSS 65 MB. Không phải nghẽn.
- `/git/mr/ds` lạnh: opened 2,5–2,9 s, merged 5,1–6,1 s, closed 2,6–4,1 s; nóng 1–3 ms. Đệm sống 20 s (opened) / 60 s (`nguon/gitlab/client.py:67`) → gần như lần nào cũng lạnh. Mở màn lạnh ~5,2 s.
- N+1: mỗi MR 3 lời gọi (chi tiết, approvals, discussions), 6 luồng (`nguon/gitlab/gl_cmd.py:89-135`); mỗi lời gọi mở TLS mới qua urllib (`bo-skill/jenkins/scripts/jenkins.py:63, 295`) ~0,4–0,5 s. 100 MR open → ~25 s.
- Trang chờ cả 3 state mới vẽ, mỗi lần mở gửi `moi=1` (bỏ đệm) (`man/git/trang/git.js:107, 120, 178-179, 625`).
- Ngăn kéo MR: 6–7 lời gọi lần lượt, approvals đọc hai lần, không đệm (`gl_cmd.py` mr_view ~182-212; `man/git/cau/mr.py` ~336): lạnh 3 s, lần hai 2,4 s.
- `runner.memo` (`cau/runner.py:90-106`): hai request cùng khoá lúc đệm trống chạy hai tiến trình; hết hạn thì người dùng chờ lại đủ. Waiting đọc MR qua đệm "mr" riêng (`nguon/jenkins/client.py:29`) → GitLab bị đọc hai lần.

## FR-225: màn Git mở nhanh (jig-svc-git)
| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-345 | Mở màn Git vẽ bảng Open ≤ 3 s đệm lạnh, ≤ 0,5 s đệm nóng, không chờ Merged/Closed; mở màn thường KHÔNG gửi `moi=1` (chỉ nút Refresh mới gửi) | Giả GitLab cho merged chậm 10 s mà sau 3 s bảng Open còn skeleton; nhật ký thấy `moi=1` khi chỉ mở màn |
| AC-346 | Bớt N+1: danh sách MR chỉ gọi thêm cho MR cần (vd approvals/discussions chỉ cho Open, dùng trường có sẵn của list cho Merged/Closed) và giữ kết nối HTTP trong một lượt đọc (`http.client` theo luồng trong `nguon/gitlab/`, không theo 302, giữ cookie như cũ): `/git/mr/ds?state=merged&moi=1` 20 MR ≤ 2,5 s | curl đo > 2,5 s trên Mac với classforme |
| AC-347 | Ngăn kéo MR: đọc song song, approvals một lần, đệm 60 s; mở lại cùng MR trong 60 s ≤ 0,3 s; sau thao tác ghi (approve/merge/comment) thì đệm MR đó bị xoá | Lần hai > 0,3 s; approve xong mở lại vẫn thấy trạng thái cũ |

## FR-226: đệm chung của cầu (jig-svc-loi)
| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-348 | `runner.memo` gộp lượt đọc trùng khoá đang chạy (single-flight) | 2 request /git/mr/ds song song lúc đệm trống mà nhật ký thấy 2 tiến trình `mr-ds` |
| AC-349 | Đệm vừa hết hạn (≤ 5 phút) trả ngay bản cũ kèm `doc_luc` rồi làm mới ở nền; lỗi không đệm (giữ FR-34/FR-135); trang hiện «cập nhật lúc …» như hiện có | /git/mr/ds sau 25 s (đã hết hạn) > 50 ms; lỗi GitLab mà trả bản cũ không kèm báo |

## Thứ tự và rủi ro
- Lõi đi trước (AC-348 → AC-349) vì chạm mọi màn đọc qua `memo` → chạy lại e2e mọi màn. Song song: AC-345, AC-347 (git, khác tệp lõi). AC-346 sau AC-345 (cùng `gl_cmd`).
- AC-346 không sửa `bo-skill/jenkins/scripts/jenkins.py` (của jig-svc-jenkins); git tự giữ phiên HTTP riêng trong `nguon/gitlab/`.
- Giữ kết nối chỉ lợi trong một lượt đọc (mỗi lượt là một tiến trình con); giữ qua các lượt phải đọc GitLab trong tiến trình cầu = đổi kiến trúc cỡ L, không đề xuất.
- Thứ tự lợi ích (loi): bớt N+1 > bỏ `moi=1` khi mở màn > gộp lượt đọc + bản cũ > giữ kết nối.
- Waiting đọc MR hai lần: ghi nhận, không trong đợt này (cần jig-svc-cho + git dùng chung đệm).
- AC-349 đổi hành vi mọi màn: dữ liệu có thể cũ tới 5 phút trong lúc làm mới nền.

## Đã chốt (02/12)
- Q1: làm cả 5 AC.
- Q2 (Authority không nói rõ, lead chọn mặc định an toàn): AC-349 làm trong `runner.memo` nhưng chỉ BẬT cho khoá đọc tự khai (`cu_toi_da`), đợt này bật cho các khoá MR của Git; màn khác giữ hành vi cũ tới khi Authority bảo mở rộng.
- Stack: không đổi.
