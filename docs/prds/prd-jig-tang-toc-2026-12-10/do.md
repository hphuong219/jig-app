# Số đo PRD tăng tốc 2026-12-10

## AC-500 (FR-270): hàng chờ kết nối 128

Đo 2026-12-11 trên .203, `python3 tools/do_hang_cho.py` (server stdlib, handler rỗng, chậm nhất mỗi vòng, 5 vòng, ms):

| hàng chờ | đồng thời | số đo |
|---|---|---|
| 5 (trước) | 20 | 1063, 2038, 1233, 1214, 1214 |
| 5 (trước) | 40 | 3517, 1282, 2030, 1481, 2071 |
| 128 (sau) | 20 | 27, 7, 10, 6, 6 |
| 128 (sau) | 40 | 10, 12, 10, 10, 10 |

Cầu thật (`tests/hang_cho.py`, 20 GET /phien-ban × 5 vòng): bỏ dòng mới thì chậm nhất 1013–1071 ms (đỏ); có dòng mới thì ≤ 500 ms (xanh, ca động đạt).
