// man/ssh/trang/sh-lib.js — phần thuần (không DOM, không mạng) của màn SSH Midnight, ES module. Cầu phục vụ ở /ssh/sh-lib.js; sh.js nạp.
// Lấy từ prototype/screens/ssh.js (sha 0fbd4db1e04ad1b4): đường dẫn, breadcrumb, hàng của cây, menu chuột phải, lý do tạm dừng, chữ chân Explorer,
// tô màu theo đuôi tệp; cộng phần Jig thật cần: so hai lượt đọc thư mục (new, grew, gone), chọn ≤ 20 thư mục cho một lượt đọc gộp (FR-208),
// env của host (Q-M13), tab theo ảnh trạng thái của cầu. Test: man/ssh/tests/ssh_cay.test.cjs, ssh_midnight.test.cjs.

export const REFRESH = 10; // giây: Explorer đọc lại các thư mục đang mở (FR-208, §2 L1)
export const W_DEF = 300; // bề rộng Explorer mặc định, tay kéo 200–520, bấm đúp về 300 (FR-205)
export const W_MIN = 200;
export const W_MAX = 520;
export const MAX_BATCH = 20; // thư mục mỗi lượt đọc gộp (§7 «Explorer gộp»)
export const FRESH_MS = 6000; // nhãn new
export const GREW_MS = 2500; // cỡ nảy khi tệp lớn lên
export const GONE_MS = 600; // tệp mất khi đọc lại: mờ rồi gỡ
export const DEL_GONE_MS = 380; // tệp bị Delete: mờ rồi gỡ
export const DONE_MS = 1500; // hàng upload Done rồi gỡ
export const DEL_GATE_MS = 600; // nút Delete chỉ nhận sau khi đã hiện đủ thông tin được 600 ms (1.22 FR-21)
export const GOTO_FILE_MAX = 40; // Go to File: tối đa 40 kết quả
export const FIND_MAX = 60; // Find in Folder: tối đa 60 kết quả
export const FIND_CUT = 140; // cắt câu tìm được ở 140 ký tự

// ── Đường dẫn ──
export const split = (p) => String(p || '').split('/').filter(Boolean);
export const join = (a, b) => (String(a).replace(/\/$/, '') + '/' + b).replace(/\/+/g, '/');
export const parent = (p) => String(p).replace(/\/[^/]+\/?$/, '') || '/';
export const base = (p) => split(p).pop() || '/';
export const tilde = (p, home) => (home && p === home ? '~' : home && String(p).startsWith(home + '/') ? '~' + String(p).slice(home.length) : String(p));
export const sizeTxt = (n) => (n == null ? '' : n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
/** Đường tuyệt đối của p tính từ from: ~ là home, hiểu . và .. (prototype resolve). */
export const resolve = (from, p, home) => {
  if (!p || p === '~') return home;
  if (p.startsWith('~')) return resolve('/', home + p.slice(1), home);
  const start = p.startsWith('/') ? [] : split(from);
  const out = start.slice();
  for (const s of split(p)) {
    if (s === '..') out.pop();
    else if (s !== '.') out.push(s);
  }
  return '/' + out.join('/');
};
/** Thư mục trước, rồi tên theo số tự nhiên (prototype natural; cầu cũng xếp như vậy). */
// AC-458: một Intl.Collator dựng sẵn (localeCompare có options dựng collator mỗi phép so: rows() 2000 mục 26,7 ms → ~1 ms), cùng thứ tự.
const COLL = new Intl.Collator('en', { numeric: true });
export const natural = (a, b) => (!!b.thu_muc - !!a.thu_muc) || COLL.compare(String(a.ten), String(b.ten));

// ── Breadcrumb: dưới home thì từ ~; hơn 4 đoạn thì giữ đoạn đầu, …, hai đoạn cuối (prototype drawEx) ──
export function crumbs(root, home) {
  const segs = split(root);
  const all = [{ n: '/', p: '/' }, ...segs.map((s, i) => ({ n: s, p: '/' + segs.slice(0, i + 1).join('/') }))];
  const under = home && (root === home || root.startsWith(home + '/'));
  const list = under ? all.slice(all.findIndex((c) => c.p === home)) : all;
  if (list.length <= 4) return list;
  return [list[0], { n: '…', p: list[list.length - 3].p, cut: list.slice(1, -2).map((c) => c.n).join('/') }, ...list.slice(-2)];
}

// ── Cây: hàng hiển thị theo các thư mục đang mở (prototype rows) ──
// x: { root, open:Set, dirs:Map(path→{ds, cat, loi, mat}), hidden, edit:{kind:'file'|'dir'|'rename', parent, path} }
export function rows(x) {
  const out = [];
  const vis = (k) => x.hidden || !k.ten.startsWith('.');
  const walk = (dir, depth, guard) => {
    if (guard > 40) return;
    const d = x.dirs.get(dir);
    if (x.edit && x.edit.kind !== 'rename' && x.edit.parent === dir) out.push({ input: true, depth });
    if (!d) return;
    for (const k of d.ds.filter(vis).slice().sort(natural)) {
      const p = join(dir, k.ten);
      out.push({ p, node: k, depth, dir: !!k.thu_muc, input: !!(x.edit && x.edit.kind === 'rename' && x.edit.path === p) });
      if (k.thu_muc && x.open.has(p)) {
        const c = x.dirs.get(p);
        if (!c) out.push({ note: 'Reading…', depth: depth + 1 });
        else if (c.loi || c.mat) out.push({ note: c.loi || 'This folder no longer exists on the Host.', depth: depth + 1, err: true });
        else if (!c.ds.filter(vis).length && !(x.edit && x.edit.parent === p)) out.push({ note: 'This folder is empty.', depth: depth + 1 });
        else walk(p, depth + 1, guard + 1);
        if (c && c.cat) out.push({ note: `Showing the first ${c.ds.length} items. List cut.`, depth: depth + 1, cut: true });
      }
    }
  };
  walk(x.root, 0, 0);
  return out;
}

/** Thư mục cần đọc trong một lượt (FR-208): gốc trước, rồi thư mục đang mở mà thấy được (cha của nó đang mở), tối đa MAX_BATCH. */
export function batchDirs(x) {
  const out = [x.root];
  const seen = new Set(out);
  const visible = (p) => {
    if (!(p === x.root || p.startsWith(x.root === '/' ? '/' : x.root + '/'))) return false;
    for (let d = parent(p); d !== x.root && d !== '/' && d.length >= x.root.length; d = parent(d)) if (!x.open.has(d)) return false;
    return true;
  };
  for (const p of [...x.open].sort()) {
    if (out.length >= MAX_BATCH) break;
    if (!seen.has(p) && visible(p)) { out.push(p); seen.add(p); }
  }
  return out;
}

/** So hai lượt đọc của một thư mục: tệp mới (new), tệp lớn lên (grew), tệp mất (gone). Lượt đầu không có gì là mới. */
export function diffDir(before, after) {
  const res = { fresh: [], grew: [], gone: [] };
  if (!before || !after) return res;
  const old = new Map(before.map((k) => [k.ten, k]));
  const now = new Set(after.map((k) => k.ten));
  for (const k of after) {
    const o = old.get(k.ten);
    if (!o) res.fresh.push(k.ten);
    else if (!k.thu_muc && o.co != null && k.co != null && k.co > o.co) res.grew.push(k.ten);
  }
  for (const k of before) if (!now.has(k.ten)) res.gone.push(k.ten);
  return res;
}

// ── Menu chuột phải (prototype ctxItems; B4 kiểm kê): 12 mục (cộng Upload Folder… của AC-751) và vạch ngăn, thêm Skip Permissions của AC-640; chỗ trống hay ⋯ thì Show Hidden Files, Refresh now ──
// Set as Tree Root khi thư mục đích đã là gốc thì ẩn (M-S5), không làm mờ.
export function ctxSpec(p, isRoot, { isDir, root, hidden }) {
  const dir = isDir ? p : parent(p);
  const items = [
    { id: 'goto-file', l: 'Go to File…', k: '⌘P' }, { id: 'find', l: 'Find in Folder…', k: '⌘⇧F', dir },
    { sep: 1 },
    { id: 'new-file', l: 'New File', dir }, { id: 'new-dir', l: 'New Folder', dir }, { id: 'upload', l: 'Upload Files', dir }, { id: 'upload-dir', l: 'Upload Folder…', dir }, // AC-751 (FR-319)
    { sep: 1 },
    { id: 'term', l: 'Open Terminal in Folder', dir }, { id: 'claude', l: 'Open Claude in Folder', dir },
    { id: 'claude-nguy', l: 'Open Claude in Folder (Skip Permissions)…', dir }, // AC-640 (D-122): hỏi JIG.confirm danger trước khi gửi lam:'claude-nguy'
  ];
  if (dir !== root) items.push({ id: 'root', l: 'Set as Tree Root', dir });
  if (isRoot) items.push({ sep: 1 }, { id: 'hidden', l: 'Show Hidden Files', check: !!hidden }, { id: 'refresh', l: 'Refresh now' });
  else items.push({ sep: 1 }, { id: 'rename', l: 'Rename', k: 'F2', p }, { id: 'delete', l: 'Delete', k: '⌘⌫', danger: true, p }, { id: 'copy', l: 'Copy Path', k: '⌘⌥C', p }, { id: 'download', l: 'Download', p });
  return items;
}

// ── Đọc lại tạm dừng (FR-208 + M-S4): thứ tự ưu tiên như prototype, rồi ba điều kiện Jig thêm ──
export function pausedWhy(s) {
  if (s.docHidden) return 'tab hidden';
  if (s.dragging) return 'dropping files';
  if (s.editing) return 'typing a name';
  if (s.asking) return 'waiting for you';
  if (s.goto || s.menu || s.del) return 'waiting for you'; // M-S4: ô Go to Folder, menu chuột phải, hộp Delete đang mở
  return '';
}
export const updText = (why, age) => (why ? `Paused · ${why}` : age < 2 ? 'Updated just now' : `Updated ${age}s ago`);
export const UPD_TIP = `Explorer reads the open folders every ${REFRESH} seconds`;

// ── Kiểm tên ở ô nhập tại chỗ (prototype wireName) ──
export function nameError(v, names, self) {
  if (!v) return 'Type a name.';
  if (/[/\0]/.test(v)) return 'A name cannot contain /.';
  if (v === '.' || v === '..') return 'This name is reserved.';
  if (names.some((n) => n === v && n !== self)) return `${v} already exists here.`;
  return '';
}

// ── FR-319 Upload Folder: gom thư mục (bảng chọn webkitdirectory, kéo thả Entries API), lọc rác Finder, kiểm tên và trần trước khi gọi cầu.
// Cầu kiểm lại cùng luật (man/ssh/cau/files.py batch_plan); câu báo giống cầu. Một thư mục = { ten, files: [{ rel, f: File }], dirs: [rel] }, rel dưới ten.
export const TM_MAX = 2000; // AC-756 (Q1-2): tối đa 2000 tệp và 2000 thư mục mỗi thư mục; đúng 2000 thì nhận
export const TM_BYTES = 4 * 1024 ** 3; // AC-756: tổng 4 GiB; đúng 4 GiB thì nhận
export const TM_READ_MS = 5000; // AC-758: đang tải thư mục thì đọc lại cây tối đa mỗi 5 giây, cộng một lần khi xong
export const TM_MANY = `This folder has more than ${TM_MAX} files or ${TM_MAX} folders. Nothing was uploaded. Upload it in parts or use scp.`;
export const TM_BIG = 'This folder is larger than 4 GB in total. Nothing was uploaded. Upload it in parts or use scp.';
export const TM_BAD = 'Some names cannot be used on the Host (.., control characters, or longer than 255 bytes). Nothing was uploaded.';
/** AC-761 (Q1-3): tệp rác Finder không lên Host: `.DS_Store` và AppleDouble `._<tên>` (`._` trơn và `.DS_Store.bak` vẫn lên). Chỉ lọc tệp, không lọc thư mục. */
export const isJunk = (name) => name === '.DS_Store' || /^\._./.test(String(name));
const U8 = new TextEncoder();
const loneSurrogate = (s) => { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c >= 0xd800 && c <= 0xdbff) { const d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { i++; continue; } return true; } if (c >= 0xdc00 && c <= 0xdfff) return true; } return false; };
/** Một đoạn tên hỏng như cầu valid_new_name: rỗng, `.`, `..`, có `/`, ký tự < 0x20 hay 0x7f, quá 255 byte UTF-8, surrogate lẻ. */
export const segBad = (s) => typeof s !== 'string' || !s || s === '.' || s === '..' || s.includes('/') || /[\x00-\x1f\x7f]/.test(s) || loneSurrogate(s) || U8.encode(s).length > 255; // eslint-disable-line no-control-regex
const cps = (s) => [...String(s)].length; // cầu đo đường theo code point (len của Python)
export const shownName = (s) => String(s).slice(0, 300).replace(/[\x00-\x1f\x7f]/g, (c) => '\\x' + c.charCodeAt(0).toString(16).padStart(2, '0')); // eslint-disable-line no-control-regex
const relBad = (root, r) => typeof r !== 'string' || r.split('/').some(segBad) || cps(root) + 1 + cps(r) > 1024;

/** AC-756, AC-755: kiểm ở trang trước khi gọi cầu. dich: thư mục đích tuyệt đối. → '' khi được, hay câu báo (chữ thường, chưa esc).
 *  Thứ tự như cầu: trần số, tên hỏng (liệt kê ≤ 5), tổng byte. Trần đếm SAU khi đã lọc rác (isJunk). */
export function folderProblem(dich, d) {
  if (d.files.length > TM_MAX || d.dirs.length > TM_MAX) return TM_MANY;
  const root = join(dich, d.ten), bad = segBad(d.ten) ? [d.ten] : [], seen = new Set();
  let total = 0;
  for (const v of d.files) { if (relBad(root, v.rel) || seen.has(v.rel)) bad.push(v.rel); seen.add(v.rel); total += Number(v.f && v.f.size) || 0; }
  for (const r of d.dirs) if (relBad(root, r)) bad.push(r);
  if (bad.length) return `${TM_BAD} ${bad.slice(0, 5).map(shownName).join(', ')}${bad.length > 5 ? ` and ${bad.length - 5} more` : ''}.`;
  if (total > TM_BYTES) return TM_BIG;
  return '';
}

/** AC-751, AC-752: tệp từ <input webkitdirectory> (File có webkitRelativePath `A/b/y`) → { ds: [thư mục] }.
 *  Tệp không có webkitRelativePath dạng `A/...` (app cũ: bảng chọn chỉ cho chọn tệp) → { old: true }, không tải gì.
 *  Tệp rác bị bỏ nhưng thư mục chứa nó vẫn được tạo (thư mục chỉ có .DS_Store vẫn lên thành thư mục rỗng). */
export function pickedFolders(files) {
  const by = new Map();
  for (const f of files) {
    const p = String((f && f.webkitRelativePath) || ''), parts = p.split('/');
    if (parts.length < 2 || !parts[0] || !parts[parts.length - 1]) return { old: true };
    const ten = parts[0], rel = parts.slice(1).join('/');
    if (!by.has(ten)) by.set(ten, { ten, files: [], dirs: new Set() });
    const d = by.get(ten);
    if (isJunk(parts[parts.length - 1])) { if (parts.length > 2) d.dirs.add(parts.slice(1, -1).join('/')); continue; }
    d.files.push({ rel, f });
  }
  return { ds: [...by.values()].map((d) => ({ ...d, files: d.files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0)), dirs: [...d.dirs] })) };
}

/** AC-753: duyệt một thư mục kéo từ Finder (FileSystemDirectoryEntry). readEntries trả theo lô (WebKit 100) nên gọi lặp tới khi lô rỗng.
 *  Lấy cả thư mục rỗng; bỏ tệp rác. Vượt trần thì dừng ngay giữa lúc duyệt (thư mục khổng lồ, link vòng) → { loi: TM_MANY }.
 *  Lỗi đọc (errorCallback) → ném lỗi; người gọi báo và không gửi nửa cây. → { ten, files: [{ rel, f }], dirs } */
export async function walkEntry(root, max = TM_MAX) {
  const files = [], dirs = [], stack = [[root, '']];
  const lot = (rd) => new Promise((ok, no) => rd.readEntries(ok, no));
  while (stack.length) {
    const [d, rel] = stack.pop(), rd = d.createReader();
    for (;;) {
      const es = await lot(rd);
      if (!es || !es.length) break;
      for (const e of es) {
        const r = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory) { dirs.push(r); if (dirs.length > max) return { loi: TM_MANY }; stack.push([e, r]); }
        else if (e.isFile && !isJunk(e.name)) { files.push({ rel: r, en: e }); if (files.length > max) return { loi: TM_MANY }; }
      }
    }
  }
  let total = 0;
  for (const v of files) {
    v.f = await new Promise((ok, no) => v.en.file(ok, no)); delete v.en;
    if ((total += v.f.size || 0) > TM_BYTES) return { loi: TM_BIG };
  }
  files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return { ten: root.name, files, dirs };
}

// AC-763: WebKit không đưa tệp ẩn và symlink của Mac cho trang, và trang không biết có tệp nào bị thiếu: mỗi lượt Upload Folder đều nói câu này.
export const TM_NOTE = 'Files and folders whose names start with a dot, and symlinks, are not uploaded.';
export const TM_NOTE_MS = 8000; // câu dài hơn toast thường (3,2 s)

// ── Hạn Phiên (FR-324, AC-764, AC-766) ──
export const NEAR_END = 15; // phút: dưới mốc này thì hàng tab báo giờ còn lại kèm Extend (như GAN_HET của 1.22)
/** Lúc Phiên k tự đóng (ms). het là mốc cầu gửi (giây); cầu cũ không có het thì suy từ con_phut đã làm tròn xuống: lấy cuối phút đó. Không biết → null. */
export const endMs = (k, nowMs) => (k && Number.isFinite(k.het) && k.het > 0 ? k.het * 1000 : k && Number.isFinite(k.con_phut) ? nowMs + k.con_phut * 60000 + 59000 : null);
/** Số phút còn lại, làm tròn xuống; null là không biết (không cảnh báo). */
export const leftMin = (k, nowMs) => { const e = endMs(k, nowMs); return e == null ? null : Math.max(0, Math.floor((e - nowMs) / 60000)); };
export const nearEnd = (k, nowMs) => { const m = leftMin(k, nowMs); return m != null && m < NEAR_END; };
export const leftTxt = (m) => (m < 1 ? 'less than 1 min left' : `${m} min left`);
/** Giờ trên đồng hồ của Mac: 18:05; khác ngày với nowMs thì kèm ngày (Dec 23, 02:10). */
export const clockTxt = (ms, nowMs) => {
  const d = new Date(ms), n = new Date(nowMs), p = (v) => String(v).padStart(2, '0'), t = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return d.toDateString() === n.toDateString() ? t : `${d.toLocaleString('en-US', { month: 'short', day: 'numeric' })}, ${t}`;
};

// ── Tệp ──
export const isLock = (name) => /^\.env(\..*)?$/.test(name); // Q-M13: .env trên host không mở, không tải
export const isLog = (p) => /\.log(\.\d+)?$|syslog/.test(p);
export const langOf = (p) => (/\.log(\.\d+)?$|syslog|auth\.log/.test(p) ? 'log' : /\.ya?ml$/.test(p) ? 'yml' : /\.sh$|bash_history/.test(p) ? 'sh' : /\.(md|markdown)$/i.test(p) ? 'md' : /\.html?$/.test(p) ? 'html' : /\.json$/.test(p) ? 'json' : '');
export const canPreview = (p) => ['md', 'html'].includes(langOf(p));
export const iconOf = (r) => (r.dir ? 'folder' : isLock(r.node.ten) ? 'lock' : isLog(r.p) ? 'log' : 'file');

// ── Host ──
/** Env của host (Q-M13: gõ PROD khi nối host PROD). Khối Jig đã thêm ghi env; host khác đoán theo một đoạn tên đúng bằng tên env. */
export function envOfHost(name, tags, envs = ['SIT', 'PT', 'UAT', 'PREPROD', 'PROD']) {
  if (tags && tags[name]) return String(tags[name]).toUpperCase();
  const parts = String(name).toLowerCase().split(/[^a-z0-9]+/);
  for (const e of ['PREPROD', 'PROD', 'UAT', 'SIT', 'PT', ...envs]) if (parts.includes(e.toLowerCase())) return e;
  return '';
}
/** Trạng thái chấm của host (ok, warn, err, rỗng) từ ảnh /ssh/trang-thai: đứt là err, đang nối hay tự nối lại là warn. */
export function hostDot(k) {
  if (!k) return '';
  if (k.ket_noi === 'dut') return 'err';
  if (k.ket_noi === 'dang' || k.ket_noi === 'lai') return 'warn';
  return 'ok';
}

/** Hàng tab: giữ thứ tự mở; thêm tab terminal mới của ảnh trạng thái vào cuối, bỏ tab đã mất. tabs: [{kind:'term', host, id}|{kind:'file', …}]. */
export function syncTermTabs(tabs, phien) {
  const live = new Set();
  for (const [h, k] of Object.entries(phien || {})) for (const t of k.tabs || []) if (!(k.tach || []).includes(t.id)) live.add(h + '\n' + t.id);
  const out = tabs.filter((t) => t.kind !== 'term' || live.has(t.host + '\n' + t.id));
  const have = new Set(out.filter((t) => t.kind === 'term').map((t) => t.host + '\n' + t.id));
  for (const [h, k] of Object.entries(phien || {})) {
    for (const t of k.tabs || []) {
      const key = h + '\n' + t.id;
      if (!live.has(key) || have.has(key)) continue;
      out.push({ kind: 'term', host: h, id: t.id });
      have.add(key);
    }
  }
  return out;
}
/** Số thứ tự cửa sổ tmux của tab trong host (1 là cửa sổ đầu): «● host:2». */
export const winOf = (phien, host, id) => {
  const ds = ((phien || {})[host] || {}).tabs || [];
  const i = ds.findIndex((t) => t.id === id);
  return i < 0 ? 1 : i + 1;
};
export const isClaudeTab = (t) => /^claude\b/.test(String((t && t.ten) || ''));
// AC-645 (FR-301, D-G5): nút «Open GitLab sign-in». Chỉ trang trên đúng máy GitLab của công ty: https, không userinfo, không cổng (kể cả :443),
// chữ in được không dấu cách. Cầu kiểm lại y hệt (workspace.gitlab_url_ok) trước khi /usr/bin/open.
export const GL_ORIGIN = 'https://gitlab.devops.systematicfunctions.com';
export const glOk = (u) => {
  if (typeof u !== 'string' || u.length > 2000 || !/^[!-~]+$/.test(u) || u.includes('\\') || !u.startsWith(GL_ORIGIN + '/')) return false;
  try { const x = new URL(u); return x.origin === GL_ORIGIN && x.protocol === 'https:' && !x.username && !x.password && !x.port; } catch { return false; }
};
/** AC-674 (D-G18): link mở trang đăng nhập có sẵn mã. Lệnh Host đã chọn link (verification_uri_complete hay <uri>?user_code=<mã>); trang chỉ giữ link khi
 *  nó có đúng một tham số user_code bằng mã trên nút, không thì ghép lại user_code=<mã> (bỏ fragment): mã GitLab hiện luôn trùng mã trên nút. */
export const glLink = (u, ma) => {
  try {
    const x = new URL(u), c = x.searchParams.getAll('user_code');
    if (c.length === 1 && c[0] === ma) return u;
    x.searchParams.delete('user_code'); x.searchParams.append('user_code', ma); x.hash = '';
    return x.href;
  } catch { return ''; }
};
/** Nút của tab terminal t (ảnh trạng thái, gl do cầu tách từ mốc jig:gl-ma) lúc nowS giây: {uri, ma} hay null; uri là link có mã (glLink). Chỉ pha «ma»
 *  (giữa gl-bat-dau và mốc shell/tmux, cầu đã xoá gl khi có mốc host), origin đúng (trước và sau glLink), mã đúng khuôn, chưa quá expires_in. */
export const glNut = (t, nowS) => {
  const g = t && t.gl;
  if (!g || g.pha !== 'ma' || !glOk(g.uri) || !/^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/.test(String(g.ma || '')) || !(nowS < +g.het)) return null;
  const uri = glLink(g.uri, g.ma);
  return glOk(uri) ? { uri, ma: g.ma } : null;
};
/** AC-643, AC-673 (FR-301): tab t có token GitLab hết hạn hay chưa đăng nhập lúc nowS giây (nút Sign in to GitLab / Sign in again). gh là GITLAB_LOGIN_EXPIRES của phiên trên Host (cầu tách từ mốc
 *  jig:gh-, 0 là phiên không có token); không có gh (Host không có gitlab-login, vừa bấm nút: lệnh tab xoá @jig_gh) là không biết → không chỉ báo. */
export const glHetHan = (t, nowS) => {
  const v = t && t.gh;
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && nowS >= v;
};

// ── Tô màu (prototype LANG, hl): dùng khi không có CodeMirror (test, trang không nạp được /ssh/cm.js) ──
export const LANG = {
  log: [['^\\S+ \\S+', 'l-ts'], ['\\bINFO\\b', 'l-info'], ['\\bWARN\\b', 'l-warn'], ['\\bERROR\\b', 'l-err']],
  yml: [['#.*', 'c-com'], ['^\\s*[\\w.-]+(?=:)', 'c-key'], ['"[^"\\n]*"|\'[^\'\\n]*\'', 'c-str'], ['\\b(?:true|false|null)\\b', 'c-kw'], ['(?<=:\\s+)\\d+[a-z]*\\b', 'c-num']],
  sh: [['#.*', 'c-com'], ['"[^"\\n]*"|\'[^\'\\n]*\'', 'c-str'], ['\\$\\{?[\\w?:@!]+\\}?|\\$\\(', 'c-var'], ['\\b(?:set|export|echo|if|then|fi|for|do|done|cat|exit)\\b', 'c-kw']],
  md: [['^#{1,6} .*', 'c-key'], ['\\*\\*[^*\\n]+\\*\\*', 'c-kw'], ['`[^`\\n]+`', 'c-str'], ['^\\s*[-*>] ', 'c-num']],
  html: [['<!--[\\s\\S]*?-->', 'c-com'], ['</?[\\w!-]+', 'c-key'], ['\\s[\\w-]+(?==)', 'c-var'], ['"[^"\\n]*"', 'c-str'], ['/?>', 'c-key']],
  json: [['"[^"\\n]*"(?=\\s*:)', 'c-key'], ['"[^"\\n]*"', 'c-str'], ['\\b(?:true|false|null)\\b', 'c-kw'], ['-?\\b\\d+(?:\\.\\d+)?\\b', 'c-num']],
};
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function hl(text, lang) {
  const rules = LANG[lang];
  if (!rules) return escH(text);
  const re = new RegExp(rules.map((r) => `(${r[0]})`).join('|'), 'gm');
  let out = '', last = 0, m;
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    const g = m.slice(1).findIndex((v) => v !== undefined);
    out += escH(text.slice(last, m.index)) + `<span class="${rules[g][1]}">${escH(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + escH(text.slice(last));
}
/** Markdown tối thiểu của prototype (khi không có marked trong /ssh/cm.js). Mọi chữ đã escape trước khi thêm thẻ. */
export const mdHtml = (t) => escH(t).split(/\n{2,}/).map((b) => (/^#{1,6} /.test(b) ? b.replace(/^(#{1,6}) (.*)$/m, (_, h, s) => `<h${h.length}>${s}</h${h.length}>`) : /^- /.test(b) ? `<ul>${b.split('\n').map((l) => `<li>${l.replace(/^- /, '')}</li>`).join('')}</ul>` : /^&gt; /.test(b) ? `<blockquote>${b.replace(/^&gt; /, '')}</blockquote>` : `<p>${b}</p>`)).join('').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');

// ── Find in Folder: tô chỗ khớp (prototype mark) ──
export function markHit(s, q) {
  const re = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let o = '', last = 0;
  String(s).replace(re, (m0, at) => { o += escH(s.slice(last, at)) + `<mark>${escH(m0)}</mark>`; last = at + m0.length; return m0; });
  return o + escH(String(s).slice(last));
}

// ── D-19: tính năng 1.22 giữ lại (Q-M4) mà prototype không vẽ ──
// Show diff (1.22 soan.js khacDong): bản trên Host (a) với chữ đang sửa (c), theo dòng. Bỏ phần đầu, phần cuối trùng; LCS ở giữa, quá 4 triệu ô thì liệt kê thô.
// → { dau: số dòng trùng ở đầu, ra: [[' '|'-'|'+', dòng]] }
export function lineDiff(a, c) {
  let i = 0, x = a.length, y = c.length;
  while (i < x && i < y && a[i] === c[i]) i++;
  while (x > i && y > i && a[x - 1] === c[y - 1]) { x--; y--; }
  const A = a.slice(i, x), C = c.slice(i, y), n = A.length, m = C.length, ra = [];
  if (n * m > 4e6) { A.forEach((t) => ra.push(['-', t])); C.forEach((t) => ra.push(['+', t])); return { dau: i, ra }; }
  const w = m + 1, d = new Uint32Array((n + 1) * w);
  for (let p = n - 1; p >= 0; p--) for (let q = m - 1; q >= 0; q--) d[p * w + q] = A[p] === C[q] ? d[(p + 1) * w + q + 1] + 1 : Math.max(d[(p + 1) * w + q], d[p * w + q + 1]);
  let p = 0, q = 0;
  while (p < n || q < m) {
    if (p < n && q < m && A[p] === C[q]) { ra.push([' ', A[p]]); p++; q++; }
    else if (q < m && (p === n || d[p * w + q + 1] >= d[(p + 1) * w + q])) ra.push(['+', C[q++]]);
    else ra.push(['-', A[p++]]);
  }
  return { dau: i, ra };
}
export const diffNote = (r) => (r.ra.length ? `Lines with − are on the Host. Lines with + are your edits. From line ${r.dau + 1}.` : 'The two versions are identical.');
// Khôi phục không gian (1.22 khong-gian.js): một dòng tóm tắt mỗi Host của lần làm việc trước
const dem = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : '');
export const wsLine = (x) => [dem(x.so_tab, 'terminal', 'terminals'), dem(x.so_tep, 'file', 'files'), dem(x.so_cong, 'port', 'ports')].filter(Boolean).join(', ') + (x.con ? ', still running' : '');
// Run JS (1.22 xem.js): xem trước HTML trên Host. CSP chồng lên trang (không mạng, không gọi cầu), đứng sau doctype để không rơi vào quirks mode.
export const PREVIEW_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;
// Sandbox không có kho dữ liệu: kho tạm trong bộ nhớ; history không văng lỗi; link #x đi trong khung, link khác không mở trang của Jig
export const PREVIEW_STORE = `<script>(()=>{const kho=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:k=>{m.delete(String(k))},clear:()=>m.clear()}};for(const t of['localStorage','sessionStorage'])try{window[t].length}catch(e){Object.defineProperty(window,t,{value:kho(),configurable:true})}for(const t of['pushState','replaceState']){const g=history[t];history[t]=function(...a){try{return g.apply(history,a)}catch(e){}}}addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href],area[href]');if(!a||e.defaultPrevented)return;e.preventDefault();const h=a.getAttribute('href');if(h[0]==='#'&&h.length>1)location.hash=h})})()<\/script>`;
export const previewDoc = (s, js) => { const m = /^﻿?\s*(<!doctype[^>]*>)?/i.exec(s)[0]; return m + PREVIEW_CSP + (js ? PREVIEW_STORE : '') + s.slice(m.length); };
// Đường tài nguyên trong trang: có scheme, //, # là ngoài (CSP chặn); còn lại là tệp trên Host cạnh trang
export const isOuter = (u) => !u || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);
export const assetName = (u) => { const t = String(u).split(/[?#]/)[0]; try { return decodeURI(t); } catch { return t; } };
export const CSS_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
export const JS_IMG = /(["'`(])([^"'`()\s<>:\\{}$?#]{1,300}\.(?:png|jpe?g|gif|webp|svg))(?:[?#][^"'`()\s]{0,100})?(?=["'`)])/gi;

// ── Run JS của xem trước HTML trên Host (D-19, Q-M4: tính năng 1.22 giữ lại, prototype không vẽ). Cách làm của 1.22 (js/xem.js): CSP chồng lên trang
// (không mạng, không gọi cầu), nhúng JS, CSS, ảnh mà trang trỏ tới qua /ssh/xem-phu (bản xem trước không tải được gì từ ngoài), kho tạm cho localStorage;
// chốt giành phím: trang từng được bấm mà gọi focus() thì giành được phím của mọi khung, nên khi trang không vừa được bấm (hay màn SSH đang ẩn) mà nhận
// focus, Jig tắt Run JS, trả phím về chỗ cũ và báo (app/main.swift gọi jigBam, jigGianh). sh.js truyền post, toast, store, redraw, hidden qua xemSetup().
const LIB = { previewDoc, isOuter, assetName, CSS_URL, JS_IMG };
let D = null, RUN = false;
const XW = () => (typeof window !== 'undefined' ? window : globalThis);

/** d: { post, toast, store, L (sh-lib), redraw(): vẽ lại xem trước đang mở, hidden(): màn SSH đang ẩn trong shell } */
export function xemSetup(d) {
  D = d; RUN = !!d.store.get('sh-js', false);
  guard();
}
export const runJs = () => RUN;
export function setRunJs(v) { RUN = !!v; D.store.set('sh-js', RUN); D.redraw(); }
export const RUN_TIP = 'Run scripts in HTML previews. They stay isolated from Jig and have no network, but a broken script can freeze the app.';
export const OFF_NOTE = 'This page has scripts, and they are off.';
export const STOLEN = 'A preview tried to take your keyboard. Scripts are off until you turn Run JS back on.';

const fetchAssets = async (s, ds) => (ds.length ? (await D.post('/ssh/xem-phu', { host: s.host, goc: s.path, ds })) || {} : {});
// srcdoc lấy URL của trang cha làm gốc: link #x đi trong khung, link khác bỏ href (JS bật thì kho tạm bắt cú bấm)
const keepLinks = (d) => d.querySelectorAll('a[href],area[href]').forEach((e) => {
  const h = e.getAttribute('href').trim();
  if (h[0] === '#' && h.length > 1) e.setAttribute('href', 'about:srcdoc' + h); else e.removeAttribute('href');
});
async function embedCss(s, t, rel) {
  const L = LIB, dir = rel.replace(/[^/]*$/, ''), name = (u) => (u[0] === '/' ? L.assetName(u) : dir + L.assetName(u));
  const ds = [...new Set([...t.matchAll(L.CSS_URL)].map((m) => m[2]).filter((u) => !L.isOuter(u)).map(name))];
  if (!ds.length) return t;
  const f = (await fetchAssets(s, ds)).tep || {};
  return t.replace(L.CSS_URL, (m, q, u) => (!L.isOuter(u) && f[name(u)] !== undefined ? `url("${f[name(u)]}")` : m));
}
// Ảnh do JS tạo ra chỉ nằm trong chuỗi của script: chỉ thay chuỗi trỏ đúng một tệp có trên Host
async function embedJsImages(s, d) {
  const L = LIB, sc = [...d.querySelectorAll('script')], ds = [...new Set(sc.flatMap((e) => [...e.textContent.matchAll(L.JS_IMG)].map((m) => L.assetName(m[2]))))];
  if (!ds.length) return { n: 0, bo: 0 };
  const r = await fetchAssets(s, ds), f = r.tep || {};
  sc.forEach((e) => { const t = e.textContent, m = t.replace(L.JS_IMG, (c, q, u) => (f[L.assetName(u)] !== undefined ? q + f[L.assetName(u)] : c)); if (m !== t) e.textContent = m; });
  return { n: Object.keys(f).length, bo: r.bo || 0 };
}

/** Dựng srcdoc cho tab tệp HTML s (host, path, cat) với chữ text. → { html, sandbox, note, off } */
export async function build(s, text) {
  const L = LIB;
  let src = String(text || ''), whole = '';
  if (s.cat) { const r = await D.post('/ssh/xem-phu', { host: s.host, goc: s.path, ds: [], toan: true }); if (typeof r.chu === 'string') { src = r.chu; whole = 'previewing the whole file'; } else whole = 'too large to preview whole'; }
  const d = new (XW().DOMParser)().parseFromString(src, 'text/html'), pick = (q, a) => [...d.querySelectorAll(q)].filter((e) => !L.isOuter(e.getAttribute(a)));
  const js = pick('script[src]', 'src'), css = pick('link[href]', 'href').filter((e) => /(^|\s)stylesheet(\s|$)/i.test(e.getAttribute('rel') || '')), img = pick('img[src]', 'src');
  const off = !RUN && !!d.querySelector('script');
  if (!RUN) keepLinks(d);
  const ds = [...new Set([...(RUN ? js.map((e) => e.getAttribute('src')) : []), ...css.map((e) => e.getAttribute('href')), ...img.map((e) => e.getAttribute('src'))].map(L.assetName))];
  const tep = (await fetchAssets(s, ds)).tep || {}, n1 = Object.keys(tep).length;
  if (RUN) js.forEach((e) => {
    const t = tep[L.assetName(e.getAttribute('src'))]; if (t === undefined) return;
    ['src', 'integrity', 'crossorigin'].forEach((a) => e.removeAttribute(a));
    e.textContent = t.replace(/<\/script/gi, '<\\/script');
    if (e.hasAttribute('defer')) { e.removeAttribute('defer'); d.body.append(e); }
  });
  for (const e of d.querySelectorAll('style')) e.textContent = await embedCss(s, e.textContent, '');
  for (const e of css) {
    const k = L.assetName(e.getAttribute('href')), t = tep[k]; if (t === undefined) continue;
    const st = d.createElement('style'); st.textContent = await embedCss(s, t, k); e.replaceWith(st);
  }
  img.forEach((e) => { const t = tep[L.assetName(e.getAttribute('src'))]; if (t !== undefined) e.setAttribute('src', t); });
  const aj = RUN ? await embedJsImages(s, d) : { n: 0, bo: 0 }, n = n1 + aj.n;
  const note = [n ? n + (n === 1 ? ' linked file embedded' : ' linked files embedded') : '', ds.length > n1 ? ds.length - n1 + ' not found or not allowed' : '', aj.bo ? aj.bo + ' images over the limit' : '', whole].filter(Boolean).join(' · ');
  const html = (/^﻿?\s*<!doctype/i.test(src) ? '<!doctype html>' : '') + d.documentElement.outerHTML;
  return { html: L.previewDoc(html, RUN), sandbox: RUN ? 'allow-scripts' : '', note, off };
}

// ── Chốt giành phím (1.22 xem.js, AC-53) ──
// Chỉ cú bấm rơi đúng vào xem trước mới được miễn: trang giành ngay sau cú bấm vào terminal vẫn là giành.
let clickAt = 0, actAt = 0, lost = null, stolen = null, wired = false;
const isPreview = (a) => !!a && !!a.matches && a.matches('iframe.sh-html');
// Xem trước không ai bấm vào được (màn SSH đang ẩn trong shell, khung đã gỡ): nó lấy focus của trang này là giành
const unseen = (a) => isPreview(a) && (!a.isConnected || D.hidden());
function takeBack() {
  const b = stolen; stolen = null;
  if (b && b.isConnected) b.focus();
  setRunJs(false);
  D.toast(STOLEN, 'warn');
}
function guard() {
  if (wired || !XW().addEventListener) return; wired = true;
  XW().jigBam = (x, y) => {
    if (x === undefined) { actAt = Date.now(); return; }
    let e = null;
    try { const r = XW().frameElement ? XW().frameElement.getBoundingClientRect() : { left: 0, top: 0 }; e = XW().document.elementFromPoint(x - r.left, y - r.top); } catch { e = null; }
    clickAt = isPreview(e) ? Date.now() : 0;
  };
  // App báo khung xem trước vừa nhận focus lúc gio: không có cú bấm vào nó ngay trước đó là giành
  XW().jigGianh = (gio) => {
    if (!RUN || (!stolen && (gio - actAt < 400 || gio - clickAt < 400))) return;
    takeBack();
    try { XW().parent.postMessage({ jig: 'tra-phim' }, XW().location.origin); } catch { /* không có shell */ }
  };
  XW().addEventListener('focusout', (e) => { lost = e.target; }, true);
  XW().addEventListener('blur', (e) => { if (e.target === XW()) stolen = RUN && unseen(XW().document.activeElement) ? lost : null; }, true);
  XW().addEventListener('focus', (e) => { if (e.target === XW()) stolen = null; }, true);
  XW().addEventListener('keydown', () => { if (stolen && RUN && unseen(XW().document.activeElement)) takeBack(); }, true);
}
// Cỡ chữ editor (1.22 Smaller Text, Larger Text: 11–20, mặc định 13 như --cm-co của sh.css)
export const ED_CO_DEF = 13, ED_CO_MIN = 11, ED_CO_MAX = 20;
export const edSize = (co, d) => Math.max(ED_CO_MIN, Math.min(ED_CO_MAX, (+co || ED_CO_DEF) + d));
