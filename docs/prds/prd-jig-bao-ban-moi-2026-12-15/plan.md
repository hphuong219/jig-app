# Plan — Báo bản Jig mới (AC-633..638)

Lập từ `xet/jig-svc-loi.md` §5 (chủ lõi chưa ghi được `plan/jig-svc-loi.md`: hook guard_chu chỉ nhận nhãn XÉT/LÀM, không có LẬP PLAN). Một chủ: `jig-svc-loi`. Tất cả AC chạm `app/main.swift` → **tuần tự**.

| Thứ tự | AC | Chủ | Phụ thuộc | Tệp:dòng | Test / e2e | Cỡ |
|---|---|---|---|---|---|---|
| 1 | AC-637 | loi | — | `tests/bat_bien.py:39-50` (ac37), `:89-107` (ac400) | `python3 tests/bat_bien.py AC-37 AC-400` đỏ trước khi có mã (viết test trước) | S |
| 2 | AC-633 + AC-634 (một commit, hai AC) | loi | 637 | `app/main.swift:161-193` (CapNhat: `kiemNen`, Timer `.common`, `kiemMoc()` → `checkForUpdatesInBackground`), khối mới `MARK: moc-kiem` (`mocGanNhat`, `kiemNeuDen`, thử lại tối đa 3 lần khi lỗi mạng — Q-1), `:1312` (start updater sau cổng, kiểm bù trễ 10 s, wake 60 s, didBecomeActive, đổi giờ/múi giờ), `:19-25` `JIG_MOC`/`JIG_KIEM_NEN` chỉ `#if KIEM`, `:177` ghi `JigKiemNenCuoi` cho lượt bấm tay (Q-3), `:187` chú thích D-121 | `tests/moc_kiem.swift` mới (ngày giả, lỡ 3 mốc, đồng hồ lùi, múi DST, lỗi mạng 3 lần); `tests/e2e_capnhat_mang.sh` ca 633 (`JIG_KIEM_NEN=1`, `JIG_MOC=+20s,+40s`, đúng 1 `/appcast.xml` + 1 `BAO 200` mỗi mốc) và ca 634 (gieo `JigKiemNenCuoi` hôm qua 17:31 → 1 request/120 s) | M |
| 3 | AC-635 | loi | 633 | `app/main.swift:142` `DriverThu`: lượt nền → `BAO …`, `.dismiss` | ca 633: không `.zip` trong `feed-log` 60 s; SIGUSR1 + mở lại `so_cau` vẫn 100 | S |
| 4 | AC-638 | loi | 633 | (logic Skip/sessionInProgress ở khối CapNhat) | ca 633 phụ: `defaults write $ID SUSkippedVersion 200` → có request, không `BAO` | S |
| 5 | AC-636 | loi | 633 | cổng `kiemNen` (`SUFeedURL != nil`, KIEM cần `JIG_KIEM_NEN=1`) trước `batDau`; `build-app.sh:80` giữ | ca 400 có sẵn; bat_bien ac400 | S |

Đường găng: 637 → 633/634 → (635, 638, 636 tuần tự vì cùng tệp). e2e chạy trên Mac: `CA=633,634,400 bash tests/e2e_capnhat_mang.sh` (~3 phút, không song song).

## Việc của lead
- Falsifier AC-37 (`.shield/units.toml:351`) và AC-400 (`:3077`): đổi «gọi mạng khi chưa bấm» thành «gọi mạng ngoài mốc 08:00/12:00/17:30 hay ngoài lượt bù; tự tải/tự cài; `--fork` hay `--kiem` mặc định gọi feed».
- `prd-jig-cap-nhat-github-2026-12-08/prd.md:43,74`: ghi «D-91 đã thay bởi D-121 (2026-12-15)».
- `tests/LOI`: thêm `tests/moc_kiem.swift`.
- Khai AC-633..638 vào `units.toml` chỉ lúc giao LÀM từng AC (bài học P-FIT-J-DO).

## Authority thử tay
- Hộp Sparkle thật: dựng bản phát hành, có Release mới hơn trên GitHub, qua một mốc → hộp có số bản.
- Máy ngủ qua mốc rồi thức → một lần kiểm bù (~60 s sau khi thức).
- Skip một bản → mốc sau không hiện lại; bản mới hơn thì hiện.
- Bản `--fork` qua mốc → không request (Little Snitch / log mạng).
