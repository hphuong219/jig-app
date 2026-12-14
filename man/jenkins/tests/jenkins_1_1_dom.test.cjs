// AC-309 (phần Jenkins), PRD §8 P1, P2, P4 — bản thay thế trên DOM GIẢ khi không bật được trình duyệt (man/jenkins/tests/so_dom.cjs): prototype/screens/jenkins.js
// ‖ man/jenkins/trang/jenkins.js ở cùng trạng thái, cùng loại dữ liệu; so anatomy (lớp, data-id) và nhãn tĩnh, trừ §9 (tests/proto/mien_tru.json).
// Không đo bề rộng track, computed style, font, chuyển động: phép đo thật vẫn là make do-1-1 MAN=jenkins (Chrome) hay WebKit trên Mac.
// Dữ liệu hai bên là seedData của prototype (như hook của phép đo thật, man/jenkins/tests/trang_thai.cjs), nên gác cả 13 trạng thái của phép đo, kể cả why, compare,
// compare_uat, log, trigger2. Drawer Trigger (trigger1) gác: chip không «paused» khi chỉ có ngăn kéo mở (poller của màn như prototype, FR-180).
const test = require('node:test');
const assert = require('node:assert');
const { run } = require('./so_dom.cjs');

// AC-605: quyền theo job chỉ đổi nút ở env cụm prod; trạng thái đo 1:1 là env thấp (so_dom.cjs đáp /jenkins/quyen không PROD) nên phải còn 0 lệch.
test('AC-309, AC-605 Jenkins 1:1 trên DOM giả: Latest builds SIT, UAT, Why failed, rỗng do lọc (cả Triggered by me), kế hoạch Replay, guard Replay, guard Retrigger Helm (D-02), guard Rebuild, Compare SIT và UAT, drawer Trigger hai bước, drawer log — 0 lệch ngoài §9', async () => {
  // Hẹn giờ của mã đang thử giữ tiến trình sống: thoát tay cả khi đỏ (exit 1, chờ reporter in lỗi), không treo tới timeout
  let ok = false;
  try {
    const r = await run(['sit', 'uat', 'why', 'rong', 'rong_toi', 'replay', 'guard', 'helm', 'rebuild', 'compare', 'compare_uat', 'trigger1', 'trigger2', 'log']);
    for (const [n, x] of Object.entries(r)) assert.deepEqual(x.lech, [], n);
    ok = true;
  } finally {
    if (ok) setImmediate(() => process.exit(0)); else setTimeout(() => process.exit(1), 500);
  }
});
