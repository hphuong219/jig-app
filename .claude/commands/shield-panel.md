---
description: Panel Shield — dựng gói context, chạy các lăng kính theo đợt bằng agent một-lần không tên, đúc biên lai, tổng hợp SUMMARY rồi gọi gate I. Không tự tính trạng thái, không tick STATE.md.
argument-hint: "<vòng> [--lens <id>] [--skip-write]"
---

# /shield-panel — chạy panel của một vòng

> Panel là người chạy lăng kính và ghi biên lai. Gate là kế toán. Bạn là nhạc trưởng: xếp đợt, spawn, đúc, tổng hợp. **Bạn không tính trạng thái đơn vị, không tick ô nào trong STATE.md, không viết kết luận vào PACK.**

Tham số: `$ARGUMENTS` = số vòng (bắt buộc), `--lens <id>` chỉ chạy một lăng kính, `--skip-write` bỏ đợt ghi. Thiếu số vòng → HALT, hỏi.

Gốc dự án = thư mục có `.shield/`. Chưa có → chạy `python3 .shield/core/shield.py init --round <N>` hoặc báo user chạy `install.py` trước, HALT.

## Bước 1 — Gói context

```bash
python3 .shield/scripts/overview.py --root . --round <N>
python3 .shield/scripts/pack.py     --root . --round <N>
python3 .shield/scripts/panel.py prep --root . --round <N>
```

`pack.py` exit 2 nghĩa là có kết luận hoặc biên lai lọt vào gói: sửa file bị nêu, chạy lại. Không bỏ qua. Đọc `.shield/pack/<N>/briefs/BATCHES.md` để biết đợt.

`BATCHES.md` có ba mục. Hai mục đầu là đợt spawn; mục **«Không spawn»** liệt kê lăng kính có `runner` khác `agent` — bạn KHÔNG spawn chúng, bạn chạy script của chúng:

```bash
python3 .shield/scripts/probes.py   --root . --lop 1 --round <N> --json   # lens state: đọc catalog DB
python3 .shield/scripts/tests_old.py --root . --round <N> --json          # lens machine: test cũ (AC)
python3 .shield/catalog/run.py --root . --mode all --json                 # lens machine: bộ dò
python3 .shield/fitness/run.py --root . --json                            # lens machine: phép cấu trúc
python3 .shield/core/shield.py claim add --round <N> --lens <id> --file <jsonl>
```

Dùng `claim add --file` cho hàng trăm dòng; gọi `--json` từng cái là phí một tiến trình cho mỗi khẳng định.

## Bước 2 — Đợt 1, đọc, song song

Với mỗi lăng kính `runner = "agent"` trong đợt 1: spawn bằng Agent tool, **không đặt tên, một lần**, `subagent_type` = trường `agent` trong `.shield/lenses.toml`, prompt = nguyên văn `.shield/pack/<N>/briefs/<lens>.md`. Spawn tất cả trong **một** lượt gọi để chạy song song. Agent có tên bị vòng nhắc-nộp cắt mạch và đi nông gấp bốn lần; đó là lý do không đặt tên.

**Lăng kính săn phải được spawn**, không được bỏ vì «vòng này gấp»: `rules.toml` khai `san_min` và gate đỏ nếu không lăng kính săn nào nộp biên lai. Lăng kính phủ chỉ trả lời được ô đã có người viết ra; vòng 6 chạy 0 lăng kính săn và tìm ra 1 phát hiện trong khi một lượt đọc tay tìm ra 16.

Brief của lăng kính săn **cấm đọc `.shield/pack/`**, nên với chúng prompt phải mang nguyên văn nội dung brief — không được thay bằng «đọc file brief rồi làm».

Lăng kính phủ có bảng vài trăm đơn vị thì chia lát cho nhiều agent cùng loại (mỗi agent một tập id, cùng ghi vào một file claims). Một agent không đọc nổi 334 đơn vị có bằng chứng thật.

Chờ đủ thông báo hoàn tất. Rồi:

```bash
python3 .shield/scripts/panel.py mint --root . --round <N>
```

Lăng kính nào bị `receipt_check` trả về vì thiếu đơn vị thì đọc lý do trong thông báo, không tự điền hộ; spawn lại đúng lăng kính đó với brief cũ cộng dòng "Lần trước thiếu: <danh sách>".

## Bước 3 — Kiểm tiền đề môi trường trước đợt ghi

Đợt ghi chạm hệ sống. Trước khi spawn:

```bash
make doctor || true            # service sống không
python3 .shield/core/shield.py receipts --unit M-env 2>/dev/null || true
```

Kiểm bằng lệnh thật: service trả `/healthz` 200, DB với tới được, seed đã chạy (đếm một bảng seed). Tiền đề hỏng → **không chạy đợt ghi**, ghi một khẳng định `CHUA_RO` cho từng lăng kính ghi với `chuaro_reason` trỏ tới log lệnh vừa chạy, rồi sang Bước 5. Vòng 1 từng chấm dogfood trên instance chưa từng seed; panel phải kiểm tiền đề trước khi chấm.

## Bước 4 — Đợt 2, ghi, TUẦN TỰ

Với mỗi lăng kính đợt 2, **một lúc một cái**: spawn không tên, brief như trên, đặt env `SHIELD_LENS=<id>` trong lời dặn để `guard_sql` biết namespace. Chờ xong, `panel.py mint --lens <id>`, rồi mới spawn cái kế. Lăng kính ghi chạy song song làm bẩn phép đếm của nhau; vòng 2 ba hunter thấy ba số listing khác nhau.

Giả thuyết `SUY` mà đợt 1 để lại nằm ở `.shield/pack/<N>/hypotheses.md`; lăng kính động phải bắn từng giả thuyết, brief đã nói vậy, bạn chỉ cần nhắc lại một câu khi spawn.

## Bước 5 — Tổng hợp và gate

```bash
python3 .shield/scripts/panel.py summary --root . --round <N>
python3 .shield/core/shield.py gate I --round <N>
```

Gate exit 2: đọc `.shield/pack/<N>/GATE.md`, mỗi dòng đỏ kèm lệnh tạo biên lai còn thiếu. Exit 4: có `MAU_THUAN`, cần người ký phân xử bằng `shield receipt sign`, không tự chọn phe. Exit 3: sổ hỏng, dừng và báo.

## Bước 6 — Báo cáo rồi HALT

Báo cáo tiếng Việt: số lăng kính đã chạy theo đợt, độ phủ từng lăng kính từ SUMMARY, số BÁC dedup, số CHUA_RO kèm lý do, kết quả gate và đường tới GATE.md. Đề nghị bước kế cho user, **không tự làm**: mở nợ cho BÁC, ký phân xử, chạy lại lăng kính thiếu. HALT.

## Không được

- Ghi tay vào `.shield/receipts/`. Hook chặn, và đó là cố ý.
- Sửa `.shield/units.toml` giữa panel. Đơn vị đổi là việc của thì B, có chữ ký.
- Gộp báo cáo của các lăng kính thành một bản kết luận của riêng bạn. SUMMARY là bảng, không phải bài viết.
