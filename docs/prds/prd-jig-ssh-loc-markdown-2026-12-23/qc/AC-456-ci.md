# AC-456: ca «chờ Argo (tick)» đỏ chập chờn trên CI

Ngày 2026-12-23, jig-svc-qc. **ĐẠT.** Lỗi ở test, không ở mã màn Setup. Chỉ sửa `man/setup/tests/setup_midnight.test.cjs`.

## Triệu chứng
- Đỏ ở run 50756273014, 51220959779, 51239718327. Xanh ở 51221043640, 51238398652, 51241630610: chập chờn, không phải lần nào cũng đỏ.
- Tái hiện trên Mac, cùng dòng 950 và cùng `actual`. Mỗi ô là số lần đỏ / số lần chạy, đếm mọi ca của lượt đó:

| Điều kiện | Bản cũ | Bản mới |
|---|---|---|
| Node 26, 8 bản song song, 16 tiến trình đốt CPU | 37/100 | 0/100 |
| Node 26, 32 bản song song, 24 tiến trình | 108/200 | 0/200 |
| Node 22, chạy lần lượt, máy không thêm tải | 6/60 | 0/60 |
| Node 22, 32 bản song song, 24 tiến trình | 137/200 | 0/200 |
| Cả tệp 71 ca, Node 22, 16 song song, 16 tiến trình | 52/60 | 0/60 |
| Cả tệp 71 ca, Node 26, 16 song song, 16 tiến trình | chưa đo | 0/40 |

## Nguyên nhân
Câu «Still waiting for sign-in.» chỉ sống từ nhịp 3 tới nhịp 4. `fastTimers` ép mỗi nhịp còn 1 ms giờ thật, `until` cũng hỏi theo giờ thật, nên hai bên đua nhau.
Vết 80 lượt: 52 lượt đỏ đều không có lần hỏi nào lúc nhịp 3; 28 lượt xanh đều có. 23 lượt đỏ đã qua nhịp 3 ngay trong `mountJig`, trước lần hỏi đầu.
Mã màn vẽ câu chờ đúng ở từng nhịp khi đồng hồ do test bước.

Ca «đăng nhập AWS lỗi» cùng bệnh (đỏ tới 24/60): toast cũng chỉ sống khoảng 2 ms giờ thật. Ca «Sign in with SSO» chờ toast theo cùng cách, chưa thấy đỏ, sửa luôn.

## Đã sửa
- Ba ca trên dùng `t.mock.timers` (mẫu có sẵn ở `tests/khung_tac_vu.test.cjs`): giờ chỉ đi khi test bước 100 ms giả, mỗi bước nhả hết Promise rồi mới nhìn trang.
- Ca chờ Argo kiểm chặt hơn: xem câu chờ ở từng nhịp 1 đến 4, `/setup/m` không tăng khi còn chờ, 20 s giờ giả sau khi xong không có nhịp mới.
- Toast mới nhận theo phần tử, không theo số thứ tự.
- Không sửa: «phiên bản công cụ (v_cho)» và «AC-365 còn dòng dang_kiem» chờ trạng thái cuối, không đỏ lượt nào ở các bảng trên.

## Falsifier (mỗi đột biến 3 lượt, kết quả giống nhau)
Đỏ 9/9: không vẽ lại khi còn chờ; `/setup/m` hai lần khi hết chờ; mỗi nhịp một `/setup/m`; xong vẫn poll; không vẽ lần cuối; bỏ câu nhắc; AWS chờ bằng `/setup/m`; AWS lỗi không toast; AWS lỗi vẫn báo signed in.
Đột biến giữ hành vi (nhịp 1500 → 900 ms, đổi tên `peek`): còn xanh.

## Đã loại
- Lỗi mã màn: xem trên.
- Khác biệt macOS với Linux hay Node 22 với 26: CI Linux có lần xanh; Mac đỏ được trên cả hai bản Node.
- Hẹn giờ 1500 ms còn sót của ca AC-127: cho 3 hẹn nổ ngay trong ca chờ Argo (trễ 1410 ms), ca vẫn xanh và `nhip` vẫn là 5.

## Chưa làm
- Chưa chạy trên GitHub Actions: cần push. Chưa chạy `shield check`.
- Biome: tệp ngoài phạm vi `biome.json` (chỉ `man/ssh/trang/`).
- Biên lai `tools/bien_lai.py AC-456`: 4 ca chạy, 0 bỏ qua, 0 hỏng. Tầng: `check`.
