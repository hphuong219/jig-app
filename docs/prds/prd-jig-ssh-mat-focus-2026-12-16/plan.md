# Plan (lead lập từ XÉT vo)
| AC | Chủ | Phụ thuộc | Thứ tự | e2e |
|---|---|---|---|---|
| AC-681 | jig-svc-vo | — | 1 | DOM giả node:test; Authority thử Mac (Jenkins mở rồi sang SSH gõ ≥ 2 phút) |
| AC-682 | jig-svc-vo | AC-681 (chung tệp) | 2 | DOM giả |
| AC-683 | jig-svc-vo | AC-681 (cùng ui/jig.js) | 3 | DOM giả; Authority «Copy Focus Trace» trên Mac |
Đường găng: 681 → 682 → 683 (cùng tệp, tuần tự).
