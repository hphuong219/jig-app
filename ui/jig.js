// ui/jig.js — helper dùng chung của Jig Midnight (FR-169), ES module. Chuyển từ prototype/app.js (sha 668237b285d79815):
// cùng tên hàm, cùng tham số, cùng HTML sinh ra, để mã render của prototype/screens/<màn>.js chép gần nguyên vào man/<màn>/trang/.
// Màn nạp: import { JIG, html, icon, brand } from '/ui/jig.js';  (cầu phục vụ /ui/jig.js, /ui/brand.js; CSP script-src 'self')
// Thêm so với prototype (PRD §4.0, §4.1): html (tagged template tự escape), raw, popover, poller, liveChip, stepper, stageIcon, guard, get, post,
// setSub, mount màn có thẻ lỗi, nối với shell (env, viền PROD, nền tối của hộp, tràn màn hình). Không gọi mạng lúc nạp, không chạm DOM lúc nạp.
import { BRAND } from './brand.js';

const W = typeof window !== 'undefined' ? window : globalThis;
const D = () => W.document;
// AC-653: bảng gốc dự phòng của theme phái sinh (bản chính: GOC trong ui/theme-dau.js, JIG_THEME.goc) và kẹp giây sét như gdSua (ui/chung.js)
const GOC_DU = { storm: 'frost', lunar: 'frost' };
const gdGiayJ = (x, m) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(600, Math.max(5, Math.round(x))) : m);
// D-21 (FR-102): Touch ID của app Mac (app/main.swift TouchIdNhan: {hoi:'co'} có Touch ID không; {hoi:'xac-nhan'} hỏi rồi báo cầu nhớ mã).
// touchIdGia chỉ cho test. Trình duyệt thường không có handler: không có nút.
const touchIdH = () => { try { return W.touchIdGia || (W.webkit && W.webkit.messageHandlers && W.webkit.messageHandlers.touchId) || null; } catch { return null; } };
const touchIdOk = async () => { const h = touchIdH(); if (!h) return false; try { const k = await h.postMessage({ hoi: 'co' }); return !!(k && k.co); } catch { return false; } };
const touchIdAsk = async (viec) => { const h = touchIdH(); if (!h) return null; try { return await h.postMessage({ hoi: 'xac-nhan', viec }); } catch { return null; } };

// ── Escape và HTML an toàn ──
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Chuỗi HTML đã tin được (kết quả của html``, icon(), brand()). toString() trả HTML, nên dùng được trong template string thường như prototype. */
export class SafeHTML {
  constructor(s) { this.s = String(s); }
  toString() { return this.s; }
}
/** Đánh dấu một chuỗi HTML là tin được (chỉ dùng cho chuỗi mình tự dựng, không cho dữ liệu). */
export const raw = (s) => (s instanceof SafeHTML ? s : new SafeHTML(s));
const part = (v) => (v == null || v === false ? '' : v instanceof SafeHTML ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v));
/** html`<b>${ten}</b>`: giá trị chèn vào được escape; SafeHTML (html``, icon, brand, raw) và mảng của chúng giữ nguyên. */
export const html = (strings, ...vals) => new SafeHTML(strings.reduce((a, s, i) => a + s + (i < vals.length ? part(vals[i]) : ''), ''));
export const $ = (s, r = D()) => r.querySelector(s);

// ── Bộ icon (bắt buộc): 54 icon = 42 của LINE prototype/app.js + 9 của prototype/screens/ssh.js (P_) + 3 SVG viết tay của prototype (D-07), chép NGUYÊN. Thêm icon mới chỉ qua điều phối khung, cùng khuôn
// (viewBox 24, stroke 1.8, currentColor). Không emoji, không thư viện icon khác, không <svg> viết tay trong man/*/trang/ (make ranh-gioi kiểm).
export const LINE = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  gear: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  hourglass: '<path d="M6 2h12M6 22h12M7 2v4l5 6 5-6V2M7 22v-4l5-6 5 6v4"/>',
  terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  play: '<path d="m6 4 14 8-14 8z"/>',
  replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="m10 9 5 3-5 3z"/>',
  skip: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
  log: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  merge: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 8.5v7M8 7.5c4 1 7 2 8 3.5"/>',
  close: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/><path d="M12 21a2 2 0 0 1 0-4h2a3 3 0 0 0 3-3"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 8h1M14 8h1M9 12h1M14 12h1M9 16h6"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  signin: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  pod: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><circle cx="12" cy="12" r="3"/>',
  // 9 icon riêng của màn SSH ở prototype/screens/ssh.js:7-13 (P_, «Đề xuất đưa lên LINE của app.js»), chép nguyên.
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  jump: '<path d="M9 4v9a3 3 0 0 0 3 3h8"/><path d="m16 12 4 4-4 4"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  upload: '<path d="M12 20V8M7 13l5-5 5 5M4 4h16"/>',
  hide: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.9 8.3 2 12 2 12s3.6 6 10 6a9.6 9.6 0 0 0 4.3-1"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  edit: '<path d="M4 6h10M4 12h16M4 18h12"/>',
  // D-07: 3 icon màn Argo của prototype vẽ bằng SVG viết tay, chép NGUYÊN vào bộ chung. Mỗi dòng ghi nguồn «prototype/<tệp>:<dòng>»; tests/kiem_icon.py
  // so chuỗi với đúng dòng đó và chỉ cho tô (FILL) ở icon có nguồn mà dòng nguồn tô fill="currentColor".
  'more-fill': '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>', // prototype/screens/argo.js:68
  'chev-up': '<path d="m18 15-6-6-6 6"/>', // prototype/screens/argo.js:419
  wrap: '<path d="M4 6h10M4 12h16M4 18h12"/>', // prototype/screens/ssh.js:12
};
/** Icon tô kín (không nét): chỉ icon chép từ prototype mà prototype vẽ fill="currentColor" (D-07). */
export const FILL = new Set(['more-fill']);
/** Icon nét theo tên trong LINE, tô bằng currentColor. Tên lạ thì svg rỗng như prototype. Icon trong FILL vẽ đúng thẻ svg của prototype (fill currentColor, không nét). */
export const icon = (n, cls = '') => raw(FILL.has(n)
  ? `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${LINE[n]}</svg>`
  : `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[n] || ''}</svg>`);
export { BRAND };
/** Logo chính chủ (ui/brand.js, simple-icons CC0). jenkins thường: huy hiệu tròn nền --brand-tile, glyph 78 %. tile: ô vuông nền sáng (Helm). mono: tô currentColor. */
export const brand = (n, size = 22, { mono = false, tile = false } = {}) => {
  const b = BRAND[n];
  if (!b) return icon('box');
  if (n === 'jenkins' && !mono && !tile) return raw(`<span class="ico brand-disc" style="display:inline-grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;background:var(--brand-tile)"><svg width="${Math.round(size * 0.78)}" height="${Math.round(size * 0.78)}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${b.c}" d="${b.d}"/></svg></span>`);
  const svg = `<svg class="ico brand" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${mono ? 'currentColor' : b.c}" d="${b.d}"/></svg>`;
  return raw(tile ? `<span style="display:inline-grid;place-items:center;width:${size + 8}px;height:${size + 8}px;border-radius:6px;background:var(--brand-tile)">${svg}</span>` : svg);
};

/** Theme Frost (design zip: rail và huy hiệu đầu trang là icon nét đơn sắc, không logo hãng): logo hãng → icon nét của LINE.
 *  brandTheo(n) dựng theo theme đang áp: Frost → icon nét, theme khác → brand() như prototype (Midnight giữ nguyên DOM).
 *  Đổi theme lúc chạy: vẽ lại phần tử mang data-brand-theo (huy hiệu đầu trang ở đây, rail ở shell.html). */
export const FROST_ICO = { jenkins: 'tool', gitlab: 'merge', argo: 'box', amazonaws: 'key', postman: 'globe', sonarqube: 'activity', helm: 'pod', kubernetes: 'pod', gnubash: 'terminal' };
const laFrost = () => { try { return D().documentElement.dataset.theme === 'frost'; } catch { return false; } };
/** Frost: icon nét mang width/height = size (cỡ dự phòng khi ngữ cảnh chưa ghim cỡ svg, bẫy AC-314; luật CSS của ngữ cảnh vẫn thắng thuộc tính). opts như brand(). */
export const brandTheo = (n, size = 22, opts) => (laFrost() && FROST_ICO[n] ? raw(String(icon(FROST_ICO[n])).replace('<svg ', `<svg width="${size}" height="${size}" `)) : brand(n, size, opts));
/** Stepper ở Frost (V2-9, zip JenkinsView): icon theo TRẠNG THÁI, không theo stage; todo, skip để trống (gạch – vẽ bằng CSS ở ui.css). */
const STEP_FR = { done: 'check', reuse: 'check', run: 'upload', fail: 'x', rej: 'x', wait: 'clock' };
const stepIco = (st) => (STEP_FR[st] ? icon(STEP_FR[st]) : '');

// ── Env, màn, phím: hằng của khung (prototype app.js:64-76) ──
export const ENVS = ['SIT', 'PT', 'UAT', 'PREPROD'];
export const ENV_C = { SIT: 'var(--env-sit)', PT: 'var(--env-pt)', UAT: 'var(--env-uat)', PREPROD: 'var(--env-preprod)', PROD: 'var(--env-prod)' };
export const HIGH = new Set(['PREPROD', 'PROD']); // FR-171: gõ tên env ở các env này
export const APPROVAL = new Set(['PT', 'UAT', 'PREPROD', 'PROD']); // Q-M14 (M-W7): env có bước Approval, chỉ SIT không có
export const NAV = [
  { id: 'cho', label: 'Waiting', ico: () => icon('hourglass'), key: '' },
  { id: 'jenkins', label: 'Jenkins', ico: () => brandTheo('jenkins'), key: '⌘1' },
  { id: 'git', label: 'GitLab', ico: () => brandTheo('gitlab'), key: '⌘4' },
  { id: 'argo', label: 'Argo CD', ico: () => brandTheo('argo'), key: '⌘6' },
  { id: 'secret', label: 'Secrets', ico: () => brandTheo('amazonaws'), key: '⌘2' },
  { id: 'ssh', label: 'SSH', ico: () => icon('terminal'), key: '⌘3' },
  { id: 'api', label: 'API', ico: () => brandTheo('postman'), key: '⌘5' },
];
const envUp = (e) => String(e || '').toUpperCase();

// ── Lưu nhỏ theo trình duyệt (prototype dùng jigp-; Jig dùng jig-m- để không đụng khoá 1.22) ──
export const store = {
  get(k, d) { try { const v = W.localStorage.getItem('jig-m-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { W.localStorage.setItem('jig-m-' + k, JSON.stringify(v)); } catch { /* kho bị chặn: bỏ qua */ } },
};
// AC-411 (D-80): như store nhưng sessionStorage (của riêng cửa sổ); v null hay undefined thì xoá khoá
export const sstore = {
  get(k, d) { try { const v = W.sessionStorage.getItem('jig-m-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { if (v == null) W.sessionStorage.removeItem('jig-m-' + k); else W.sessionStorage.setItem('jig-m-' + k, JSON.stringify(v)); } catch { /* kho bị chặn: bỏ qua */ } },
};
// AC-411 (D-80, FR-243): PROD theo nguồn. co: boolean | hàng C-PROD-1 ({nguon, co, …}) | mảng hàng (đúng khi có một hàng co === true) | null/undefined = không
const laProd = (e) => envUp(e) === 'PROD';
const coOf = (co) => (Array.isArray(co) ? co.some((h) => h === true || !!(h && h.co === true)) : co === true || !!(co && typeof co === 'object' && co.co === true));

// ── Nối với shell (trang của màn nằm trong iframe của shell.html) ──
const top_ = () => { try { return W.top && W.top !== W ? W.top : null; } catch { return null; } };
const shellCall = (name, ...a) => { try { const t = top_(); return t && typeof t[name] === 'function' ? t[name](...a) : undefined; } catch { return undefined; } };
const legacy = () => W.JIG_CU || null; // ui/chung.js (phần nền 1.22 nạp cùng trang): nhớ env theo workspace, header Project

// FR-260 (AC-470): sổ tác vụ của trang (JIG.task), id → bản ghi. muc = số hộp đang mở lúc khai. Hộp mở ĐÈ lên tác vụ (shade > muc: hộp mã, Touch ID)
// thì tác vụ ẩn khỏi jigTasks() và đồng hồ dừng; đóng hộp thì luc dời đúng bằng thời gian hộp mở (V8). Tác vụ khai trong modal (muc ≥ 1) vẫn hiện, vẫn đếm (Q-S7).
const TASKS = new Map();
const taskBao = () => shellCall('jigTaskDoi', W);
const taskPhu = (x) => shade > x.muc;
const taskDung = () => {
  const n = Date.now(); let doi = false;
  for (const x of TASKS.values()) {
    const phu = taskPhu(x);
    if (phu && x.dung == null) { x.dung = n; doi = true; } else if (!phu && x.dung != null) { x.luc += n - x.dung; x.dung = null; doi = true; }
  }
  if (doi) taskBao();
};
const taskDo = () => [...TASKS.values()].filter((x) => x.chan).map((x) => x.nhan + ' (still running)');

// Nền tối của hộp, ngăn kéo phủ cả rail và topbar của shell như prototype (backdrop của prototype phủ cả cửa sổ)
// AC-666: shell giữ nền theo khung (màn) gửi kèm W, chỉ hiện nền khi màn đang hiện có hộp; bấm nền, Esc ở shell đóng hộp trên cùng của khung này
// (shadeDs giữ close theo thứ tự mở: đóng hộp trên thì nền trỏ về hộp dưới, không trỏ vào hộp đã đóng).
let shade = 0;
const shadeDs = [];
const shadeOn = (close) => { shadeDs.push(close); shade = shadeDs.length; shellCall('jigNen', true, close, W); taskDung(); };
const shadeOff = (close) => {
  const i = shadeDs.lastIndexOf(close); if (i < 0) return; shadeDs.splice(i, 1);  // không thấy: pagehide đã xoá sổ, shell đã tắt nền của khung này
  shade = shadeDs.length; if (shade) shellCall('jigNen', true, shadeDs[shade - 1], W); else shellCall('jigNen', false, null, W); taskDung();
};
// AC-666: khung của màn đang ẩn (section display:none) không giành focus: hộp mở lúc màn ẩn (sau await, đổi màn lúc chờ) không kéo phím khỏi màn đang hiện
const khungAnCua = (w) => { try { const f = w.frameElement; return !!f && typeof f.getClientRects === 'function' && f.getClientRects().length === 0; } catch { return false; } };
const khungAn = () => khungAnCua(W);
const focusHien = (el) => { if (el && !khungAn()) el.focus(); };
// Khung của màn nạp lại hay bị bỏ (đổi workspace nạp lại khung) lúc hộp còn mở: hộp mất theo trang, nền của shell phải tắt theo, không thì phủ rail mãi.
// Tác vụ của trang cũng mất theo trang: xoá sổ và báo shell sổ rỗng (AC-470), không thì rail giữ vòng chạy của trang đã đi.
if (typeof W.addEventListener === 'function') W.addEventListener('pagehide', () => { if (shade) { shade = 0; shadeDs.length = 0; shellCall('jigNen', false, null, W); } TASKS.clear(); taskBao(); });

// Kết quả huỷ phía trang, cùng khuôn với cầu (xet/jig-svc-loi.md §5.1): giữ khoá loi để trang rẽ theo loi không coi huỷ là thành công; màn xét huy trước loi.
// GET: chưa ghi gì. Ghi bị abort ở trang (cầu chưa trả): khong_ro, câu Q-L2 có tên nguồn.
const HUY_DOC = () => ({ huy: true, kieu: 'huy', loi: 'Cancelled.' });
const HUY_GHI = (nguon) => ({ huy: true, kieu: 'huy', khong_ro: true, loi: nguon ? `Cancelled. Jig stopped waiting, but ${nguon} may already have done it. Check ${nguon} before trying again.` : 'Cancelled. Jig stopped waiting, but it may already have been done. Check before trying again.' });
const laHuy = (e, sig) => (e && e.name === 'AbortError') || !!(sig && sig.aborted);
const dauTv = (o) => ({ ...(o && o.du_an ? { 'X-Jig-Project': String(o.du_an) } : {}), ...(o && o.task ? { 'X-Jig-Task': String(o.task) } : {}) });
const traJson = (kq) => {
  const R = W.Response || globalThis.Response;
  return typeof R === 'function' ? new R(JSON.stringify(kq), { status: 200, headers: { 'Content-Type': 'application/json' } })
    : { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => kq, text: async () => JSON.stringify(kq) };
};
// id: 16 ký tự [a-z0-9], khớp khuôn lõi ^[a-z0-9][a-z0-9-]{7,63}$ (TASK_ID) và ^[a-z0-9]{8,40}$; không mang tên màn (V7)
const taskId = () => {
  const c = W.crypto || globalThis.crypto; let s = '';
  if (c && typeof c.getRandomValues === 'function') for (const b of c.getRandomValues(new Uint8Array(16))) s += (b % 36).toString(36);
  else for (let i = 0; i < 16; i++) s += Math.floor(Math.random() * 36).toString(36);
  return s;
};

// ── AC-369 (FR-234): nút ghi PROD dùng chung. Đọc C-PROD-1 (cau/prod_access.py) của nguồn và C-PROD-2 (quyen theo mục) của màn, không còn phiên đăng nhập riêng.
// Lý do tắt luôn là chữ thấy được (callout của prodNote hay .pg-why cạnh nút), không chỉ ở title. Bộ chặn click gắn muộn, một lần mỗi document.
const PG_TEN = { jenkins: 'Jenkins PROD', argo: 'Argo CD PROD', aws: 'AWS PROD', keycloak: 'Keycloak PROD' };
const pgTen = (n) => PG_TEN[n] || (n ? String(n) + ' PROD' : 'PROD');
const PG_CAU = {
  chua_kiem: (t) => `${t} has not been checked yet.`, thieu: (t) => `${t} is not set up.`, tu_choi: (t) => `${t} rejected the sign-in.`,
  het_phien: (t) => `${t} sign-in has expired.`, loi: (t) => `Jig could not check ${t}.`,
};
const pgFixLabel = (n) => (n === 'aws' ? 'Sign in AWS' : n === 'keycloak' ? 'Edit login' : 'Open Setup');
/** 'setup:prod:jenkins' → 'prod-jenkins' (Setup moO nhận dạng này, plan §1.4); 'setup:c-gd' → 'c-gd'; id cũ ('c-jenkins', 'c-gd') giữ nguyên. */
const setupSub = (d) => { const s = String(d || ''); return s.startsWith('setup:prod:') ? 'prod-' + s.slice(11) : s.replace(/^setup:/, ''); };
const pgDocs = new WeakSet();
const pgRetry = {};
let pgSo = 0;
const pgNghe = () => {
  const d = D(); if (!d || pgDocs.has(d) || typeof d.addEventListener !== 'function') return; pgDocs.add(d);
  const chan = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); ev.stopPropagation(); };
  d.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    if (t.closest('[data-pg-tat]')) return chan(ev);  // gỡ disabled bằng tay vẫn không tới handler của màn
    const f = t.closest('[data-pg-fix]'); if (f) { chan(ev); JIG.openSetup(f.getAttribute('data-pg-fix')); return; }
    const r = t.closest('[data-pg-retry]');
    if (r) { chan(ev); const n = r.getAttribute('data-pg-retry'); try { pgRetry[n] && pgRetry[n](n); } catch { /* lỗi của màn */ } W.dispatchEvent(new W.CustomEvent('jig:pg-retry', { detail: n })); }
  }, true);
  d.addEventListener('submit', (ev) => { const s = ev.submitter; if (s && s.closest && s.closest('[data-pg-tat]')) chan(ev); }, true);
};
// attrs: { tên: giá trị } (escape) hay chuỗi HTML tin được của màn
const pgAttrs = (a) => (!a ? '' : typeof a === 'string' || a instanceof SafeHTML ? ' ' + String(a) : Object.entries(a).filter(([, v]) => v != null && v !== false).map(([k, v]) => ` ${esc(k)}${v === true ? '' : `="${esc(v)}"`}`).join(''));
// Phần tắt chung của prodBtn, prodCheck: thuộc tính và .pg-why
const pgVe = (g, id) => {
  const nut = g.on ? '' : ' disabled aria-disabled="true" data-pg-tat';
  if (g.tt === 'chua_ro') return { a: ` aria-describedby="${esc(id)}-why"`, sau: `<small class="pg-why pg-chua" id="${esc(id)}-why">Permission not checked</small>` };
  if (g.on) return { a: '', sau: '' };
  if (g.of === 'src' && g.nguon) return { a: nut + ` aria-describedby="pg-${esc(g.nguon)}"`, sau: '' };  // lý do của nguồn nằm ở callout prodNote
  return { a: nut + ` aria-describedby="${esc(id)}-why"`, sau: `<small class="pg-why${g.tt === 'dang_kiem' ? ' pg-chua' : ''}" id="${esc(id)}-why">${esc(g.why)}</small>` };
};
// Theme Frost: đổi theme lúc chạy thì vẽ lại huy hiệu đầu trang (logo hãng ↔ icon nét), không dựng lại màn
// V2-9: icon bước của stepper vẽ lại tại chỗ (trạng thái lấy từ lớp s-*, tên stage từ data-tip «Tên · trạng thái»); Midnight ra đúng DOM cũ (stageIcon)
if (typeof W.addEventListener === 'function') W.addEventListener('jig-theme', () => {
  try {
    D().querySelectorAll('[data-brand-theo]').forEach((x) => { x.innerHTML = String(brandTheo(x.dataset.brandTheo, 24)); });
    const fr = laFrost();
    D().querySelectorAll('.jk-step').forEach((x) => {
      const st = (/\bs-(\w+)/.exec(x.className) || [])[1] || '', tip = x.getAttribute('data-tip') || '', i = tip.lastIndexOf(' · ');
      x.innerHTML = String(fr ? stepIco(st) : JIG.stageIcon(i < 0 ? tip : tip.slice(0, i)));
    });
  } catch { /* DOM giả */ }
});

const screens = {};
let current = null;
let pop = null;
const popKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); JIG.closePop(); } };

export const JIG = {
  $, esc, html, raw, icon, brand, brandTheo, FROST_ICO, store, sstore, ENVS, ENV_C, HIGH, APPROVAL, NAV, LINE, BRAND, screens,
  env: 'SIT',

  /** Đăng ký màn: JIG.screen('jenkins', { render(el, ctx), show?(), busy?() }). Trang của màn chỉ đăng ký một màn; dựng vào main.view#view.
   *  ctx = { ws, project, envs, sub }. render ném lỗi (cả Promise bị từ chối) thì thẻ lỗi hiện tại chỗ, shell và màn khác vẫn chạy (FR-215). */
  screen(id, def) {
    screens[id] = def;
    const go = () => mount(id);
    if (D().readyState === 'loading') D().addEventListener('DOMContentLoaded', go, { once: true });
    else go();
  },

  setEnv(e) {
    JIG.env = e;
    try { legacy()?.envGhi?.(e); } catch { /* kho lỗi: env vẫn đổi trên trang */ }
    W.dispatchEvent(new W.CustomEvent('jig:env', { detail: e }));
    shellCall('veProd');
  },

  /** F-V2, D-F7: đổi theme cả app. id phải có trong danh sách theme có tệp (W.JIG_THEME.ds do ui/theme-dau.js đặt; thiếu thì chỉ 'midnight') — sai thì
   *  không ghi, không đổi, trả false. Ghi jig-giao-dien.ten_theme (giữ khoá khác), áp ở document này và mọi khung cùng origin đi được từ top (shell, iframe),
   *  cửa sổ khác (tách, cửa sổ phụ) nhận qua sự kiện storage. Mỗi document đổi màu mượt ~360 ms (html.jig-doi-theme; tức thì khi reduced-motion, Calm)
   *  và phát 'jig-theme' trên window của nó. Không nạp lại khung. */
  setTheme(id) {
    const bo = W.JIG_THEME && Array.isArray(W.JIG_THEME.ds) ? W.JIG_THEME.ds : ['midnight'];
    if (typeof id !== 'string' || !bo.includes(id)) return false;
    let g = {};
    try { const k = JSON.parse(W.localStorage.getItem('jig-giao-dien') || '{}'); if (k && typeof k === 'object' && !Array.isArray(k)) g = k; } catch { /* hỏng: viết lại */ }
    g.ten_theme = id;
    try { W.localStorage.setItem('jig-giao-dien', JSON.stringify(g)); } catch { /* kho bị chặn: vẫn đổi ở các khung đang mở */ }
    const ap = (w) => {
      try {
        if (w.JIG_THEME && typeof w.JIG_THEME.ap === 'function') { w.JIG_THEME.ap({ ...g }, true); return; }
        if (w === W) {
          // AC-653 (D-S13): theme phái sinh đặt data-theme theo gốc + data-troi (như ui/theme-dau.js); JIG_THEME không có goc thì dùng bảng dự phòng
          const goc = typeof W.JIG_THEME?.goc === 'function' ? W.JIG_THEME.goc(id) : (GOC_DU[id] || id), h = D().documentElement;
          h.setAttribute('data-theme', goc);
          if (goc !== id) h.setAttribute('data-troi', id); else h.removeAttribute?.('data-troi');
          const smin = gdGiayJ(g.set_min, 25), smax = gdGiayJ(g.set_max, 60);
          // AC-660, AC-670: mọi khoá liệt kê được, snow_dong ngay sau snow (cùng khuôn với ui/theme-dau.js)
          const det = { theme: id, goc, snow: g.snow !== false, snow_dong: g.snow_dong === true, rain: g.rain !== false, lightning: g.lightning === true, set_min: Math.min(smin, smax), set_max: Math.max(smin, smax),
            motion: g.motion === 'calm' ? 'calm' : 'full', doi: true };
          W.dispatchEvent(new W.CustomEvent('jig-theme', { detail: det }));
        }
      } catch { /* khung khác origin, đã đóng */ }
    };
    const da = new Set();
    const di = (w) => { if (!w || da.has(w)) return; da.add(w); if (w !== W) ap(w); let n = 0; try { n = w.frames.length; } catch { return; } for (let i = 0; i < n; i++) { try { di(w.frames[i]); } catch { /* bỏ qua */ } } };
    ap(W);
    let goc = W; try { goc = W.top || W; } catch { /* top khác origin */ }
    di(goc); di(W);
    return true;
  },

  /** Viền PROD của shell cho màn có env riêng, không ghi vào env chung (FR-171; M-W5 tab Jenkins của Waiting, M-SM9 tab Push của Secrets).
   *  fn() → env đang làm việc hay '' (màn, tab không có env). Shell đọc qua window.envDang như 1.22 (veProd). Gọi lại không đối số để shell vẽ lại viền. */
  frameEnv(fn) {
    if (typeof fn === 'function') W.envDang = () => { try { return String(fn() || ''); } catch { return ''; } };
    shellCall('veProd');
  },

  /** AC-411 (D-80): danh sách env của màn = envs bỏ PROD, thêm một PROD cuối nếu co (dạng co: xem coOf). Thuần, không đổi mảng vào. */
  withProd(envs, co) {
    const low = (Array.isArray(envs) ? envs : []).filter((e) => !laProd(e));
    return coOf(co) ? [...low, 'PROD'] : low;
  },

  /** AC-411: nhớ env của thanh riêng (Waiting). get(ws): sessionStorage 'jig-m-<key>-<ws>' trước, rồi localStorage cùng khoá (bỏ nếu là PROD).
   *  set(ws, e): luôn ghi sessionStorage; localStorage chỉ khi e không phải PROD (giữ env thấp gần nhất cho lần mở app sau). */
  envMem(key) {
    const k = (ws) => `${key}-${ws == null ? '' : ws}`;
    return {
      get(ws) { const s = sstore.get(k(ws)); if (s) return s; const l = store.get(k(ws)); return l && !laProd(l) ? l : undefined; },
      set(ws, e) { sstore.set(k(ws), e); if (e && !laProd(e)) store.set(k(ws), e); },
    };
  },

  /** Thanh env .seg có pill trượt (FR-169). busy(): lý do không đổi env lúc này (việc đang chạy), rỗng là được; có lý do thì không đổi và báo.
   *  AC-411 (D-80): có khoá prod (kể cả undefined = chưa biết) thì danh sách = withProd(envs, prod); seg.setProd(co) thêm, bớt tab PROD khi hàng
   *  C-PROD-1 về muộn; seg.envs() là danh sách đang vẽ. Không có khoá prod: vẽ đúng envs như cũ (màn chưa chuyển sang PROD theo nguồn).
   *  Chỉ bấm của người dùng và nhanEnv, chonEnvTay của shell mới ghi nhớ env (envGhi); đổi env vì danh sách đổi là im lặng, nhớ PROD của cửa sổ giữ nguyên. */
  envTabs(opts = {}) {
    const { onChange, busy } = opts;
    const goc = Array.isArray(opts.envs) ? opts.envs : ENVS;
    let theoNguon = Object.prototype.hasOwnProperty.call(opts, 'prod'), co = coOf(opts.prod);
    const tinh = () => (theoNguon ? JIG.withProd(goc, co) : goc.slice());
    let envs = tinh(), muonProd = false, daBam = false;
    if (!envs.includes(JIG.env)) { muonProd = laProd(JIG.env); JIG.env = envs.find((x) => x !== 'PROD') || (theoNguon ? '' : envs[0]); }
    const seg = D().createElement('div');
    seg.className = 'seg'; seg.id = 'env-chung'; seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Environment');
    const ve = () => { seg.innerHTML = '<span class="pill"></span>' + envs.map((e) => `<button role="tab" data-env="${esc(e)}" aria-selected="${e === JIG.env}"><span class="env-dot" style="--c:${ENV_C[e] || 'var(--idle)'}"></span>${esc(e)}</button>`).join(''); };
    ve();
    const move = () => { const on = seg.querySelector('[aria-selected=true]') || (JIG.env ? seg.querySelector('button') : null); const p = seg.querySelector('.pill'); if (p) { p.style.left = on ? on.offsetLeft + 'px' : '0px'; p.style.width = on ? on.offsetWidth + 'px' : '0px'; } };
    const danh = (e) => { seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x.getAttribute('data-env') === e))); move(); };
    const pick = (e, user) => {
      if (!envs.includes(e)) return false;
      if (e !== JIG.env && user) { const why = busy && busy(); if (why) { JIG.toast(`${esc(why)}. The environment stays ${esc(JIG.env)}.`, 'warn'); return false; } }
      if (user) daBam = true;
      muonProd = false;
      danh(e);
      if (e !== JIG.env || user) { JIG.setEnv(e); onChange && onChange(e); }
      return true;
    };
    // Đổi env vì danh sách đổi (tab PROD bớt): không ghi nhớ, nhớ PROD của cửa sổ còn để màn khác (API) vẫn ở PROD
    const datEnvIm = (e) => { JIG.env = e; W.dispatchEvent(new W.CustomEvent('jig:env', { detail: e })); shellCall('veProd'); };
    seg.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-env]'); if (b) pick(b.getAttribute('data-env'), true); });
    seg.envs = () => envs.slice();
    seg.setProd = (c) => {
      theoNguon = true; co = coOf(c);
      const moi = tinh(); if (moi.join() === envs.join()) return;
      envs = moi; ve();
      if (!envs.includes(JIG.env)) {
        if (laProd(JIG.env)) muonProd = true;
        const low = envs.find((x) => x !== 'PROD') || '';
        danh(low); datEnvIm(low); onChange && onChange(low);
      } else if (muonProd && !daBam && envs.includes('PROD')) pick('PROD', false);  // khôi phục lựa chọn PROD đã có trong cửa sổ, không phải tự chọn
      else danh(JIG.env);
    };
    // Shell hỏi env đang xem (viền PROD) và đưa env chung khi mở màn (1.22: envDang, nhanEnv, envDs, chonEnvTay)
    W.envDang = () => JIG.env;
    W.envDs = () => (seg.hidden ? [] : envs.slice());
    W.nhanEnv = (e) => { const k = envs.find((x) => envUp(x) === envUp(e)); if (k) { if (k !== JIG.env) pick(k, false); } else if (laProd(e) && theoNguon) muonProd = true; };
    W.chonEnvTay = (e) => { const k = envs.find((x) => envUp(x) === envUp(e)); return k ? pick(k, true) : false; };
    W.requestAnimationFrame?.(move);
    if (W.ResizeObserver) new W.ResizeObserver(move).observe(seg);
    shellCall('veProd');
    return seg;
  },

  /** Tab gạch chân trượt. items: [{id, label, icon?}] → { el, select(id) }. label nhận HTML qua html``/raw (số đếm, logo); chuỗi thường được escape. */
  tabs(items, { active, onChange } = {}) {
    const el = D().createElement('div'); el.className = 'tabs'; el.setAttribute('role', 'tablist');
    el.innerHTML = items.map((t) => `<button role="tab" data-id="${esc(t.id)}" aria-selected="${t.id === active}">${t.icon || ''}${t.label instanceof SafeHTML ? t.label : esc(t.label)}</button>`).join('') + '<span class="ink"></span>';
    const move = () => { const on = el.querySelector('[aria-selected=true]'); const ink = el.querySelector('.ink'); if (on && ink) { ink.style.left = on.offsetLeft + 'px'; ink.style.width = on.offsetWidth + 'px'; } };
    const select = (id) => { el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.getAttribute('data-id') === id))); move(); onChange && onChange(id); };
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-id]'); if (b) select(b.getAttribute('data-id')); });
    W.requestAnimationFrame?.(move);
    if (W.ResizeObserver) new W.ResizeObserver(move).observe(el);
    return { el, select };
  },

  /** Báo góc phải dưới, role=status, tự tắt sau 3,2 giây (TOAST_MS). msg là HTML như prototype (dữ liệu qua esc hay html``). type: ok, err, warn, info.
   *  AC-331 (FR-218) opts: action {label, onClick} → nút .btn ghost sm cùng nút đóng; có action thì giữ tới khi bấm (trừ khi ms là số).
   *  ms số → thời hạn riêng của toast này; 0 hay Infinity = không tự tắt. Bấm action gọi onClick đúng một lần rồi tắt; nút đóng chỉ tắt.
   *  Trả phần tử toast; t.dong() tự tắt. */
  toast(msg, type = 'ok', opts = {}) {
    let box = $('.toasts'); if (!box) { box = D().createElement('div'); box.className = 'toasts'; D().body.append(box); }
    const t = D().createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    const ic = { ok: 'check', err: 'alert', warn: 'alert', info: 'info' }[type] || 'info';
    const act = opts && opts.action;
    t.innerHTML = `<span style="color:var(--${type === 'ok' ? 'ok' : type})">${icon(ic)}</span><span>${msg}</span>`
      + (act ? `<span class="grow"></span><button class="btn ghost sm" type="button" data-toast-act>${esc(act.label)}</button><button class="btn ghost sm icon" type="button" data-toast-close aria-label="Dismiss">${icon('x')}</button>` : '');
    box.append(t);
    let tat = false, goi = false;
    const bo = () => { if (tat) return; tat = true; t.classList.add('out'); setTimeout(() => t.remove(), 220); };
    t.dong = bo;
    if (act) {
      t.addEventListener('click', (ev) => {
        const b = ev.target && ev.target.closest && ev.target.closest('button');
        if (!b || tat) return;
        if (b.hasAttribute('data-toast-act')) { if (!goi) { goi = true; try { act.onClick && act.onClick(); } finally { bo(); } } }
        else if (b.hasAttribute('data-toast-close')) bo();
      });
    }
    const ms = opts && typeof opts.ms === 'number' ? opts.ms : (act ? 0 : JIG.TOAST_MS);
    if (ms > 0 && Number.isFinite(ms)) setTimeout(bo, ms);
    return t;
  },
  TOAST_MS: 3200,

  copy(text, label = 'Copied') { W.navigator?.clipboard?.writeText(text).catch(() => {}); JIG.toast(`${esc(label)}: <code>${esc(text)}</code>`, 'ok'); },

  /** AC-369 (FR-234): hàm thuần, không DOM. src = C-PROD-1 của nguồn (null: chưa có), quyen = C-PROD-2 của mục ({ quyen: {act: true|false|null}, ly_do: {act} };
   *  nhận cả { act: … } trần); undefined/null = màn không có C-PROD-2 (API). → { on, tt, why, fix, fixLabel, of, nguon }.
   *  tt: dang_kiem (tắt, «Checking access…»), na (khong_dung), tat, chua_ro (bật, «Permission not checked», Q-A), bat. of: 'src' lý do của nguồn, 'item' của mục.
   *  kiem_lai (Q-S2) không đổi gì: trạng thái cũ vẫn dùng. */
  prodGate(src, quyen, act) {
    const nguon = (src && src.nguon) || '';
    const tt = src && src.trang_thai;
    if (!src || !tt || tt === 'dang_kiem') return { on: false, tt: 'dang_kiem', why: 'Checking access…', fix: null, fixLabel: '', of: 'src', nguon };
    if (tt === 'khong_dung') return { on: true, tt: 'na', why: '', fix: null, fixLabel: '', of: '', nguon };
    if (tt !== 'san_sang') {
      const why = String(src.ly_do || '').trim() || (PG_CAU[tt] || PG_CAU.loi)(pgTen(nguon));
      return { on: false, tt: 'tat', why, fix: src.sua || (nguon ? 'setup:prod:' + nguon : 'setup:'), fixLabel: pgFixLabel(nguon), of: 'src', nguon };
    }
    if (quyen == null) return { on: true, tt: 'bat', why: '', fix: null, fixLabel: '', of: '', nguon };
    const q = quyen.quyen && typeof quyen.quyen === 'object' ? quyen.quyen : quyen;
    const ly = quyen.ly_do && typeof quyen.ly_do === 'object' ? quyen.ly_do : {};
    const v = q[act];
    if (v === false) return { on: false, tt: 'tat', why: String(ly[act] || '').trim() || `Your ${pgTen(nguon).replace(/ PROD$/, '')} account cannot ${act} this item.`, fix: null, fixLabel: '', of: 'item', nguon };
    if (v == null) return { on: true, tt: 'chua_ro', why: 'Permission not checked', fix: null, fixLabel: '', of: 'item', nguon };
    return { on: true, tt: 'bat', why: '', fix: null, fixLabel: '', of: '', nguon };
  },

  /** Nút thanh lô (Waiting, lô Argo): list [{ src, quyen, act }] → một kết quả như prodGate. Một mục tắt là tắt cả nút,
   *  why «n of m selected cannot <act>: <lý do đầu>»; fix lấy của mục đầu tắt vì nguồn. Rỗng: tắt, «Nothing selected.» */
  prodGateAll(list) {
    const ds = (list || []).map((x) => ({ x, g: JIG.prodGate(x.src, x.quyen, x.act) }));
    if (!ds.length) return { on: false, tt: 'rong', why: 'Nothing selected.', fix: null, fixLabel: '', of: 'item', nguon: '' };
    const tat = ds.filter((d) => !d.g.on);
    if (!tat.length) {
      const cr = ds.filter((d) => d.g.tt === 'chua_ro').length;
      return cr ? { on: true, tt: 'chua_ro', why: 'Permission not checked', fix: null, fixLabel: '', of: 'item', nguon: ds[0].g.nguon } : { on: true, tt: 'bat', why: '', fix: null, fixLabel: '', of: '', nguon: ds[0].g.nguon };
    }
    const dk = tat.find((d) => d.g.tt === 'dang_kiem');
    if (dk) return { ...dk.g };
    const dau = tat[0], nguonTat = tat.find((d) => d.g.of === 'src');
    return { on: false, tt: 'tat', why: `${tat.length} of ${ds.length} selected cannot ${dau.x.act}: ${dau.g.why}`, fix: nguonTat ? nguonTat.g.fix : null,
      fixLabel: nguonTat ? nguonTat.g.fixLabel : '', of: 'item', nguon: dau.g.nguon };
  },

  /** Callout lý do của nguồn, id="pg-<nguon>" (prodBtn tắt vì nguồn trỏ aria-describedby vào đây). dang_kiem: .callout.info «Checking access to …»;
   *  chưa sẵn sàng: .callout.err, ly_do, nút [data-pg-fix="setup:prod:<nguon>"], Retry [data-pg-retry] khi có retry (hàm, hay true: chỉ phát jig:pg-retry);
   *  san_sang: rỗng, hay «as <danh_tinh>» khi who. khong_dung: rỗng. */
  prodNote(src, { retry, who } = {}) {
    pgNghe();
    const g = JIG.prodGate(src, undefined, ''), n = g.nguon, id = `pg-${n || 'prod'}`;
    if (typeof retry === 'function' && n) pgRetry[n] = retry;
    if (g.tt === 'dang_kiem') return raw(`<div class="callout info pg-note" id="${esc(id)}" role="status">${icon('info')}<div>Checking access to ${esc(pgTen(n))}…</div></div>`);
    if (g.tt === 'na') return raw('');
    if (g.on) return raw(who && src.danh_tinh ? `<small class="pg-who" id="${esc(id)}">as ${esc(src.danh_tinh)}</small>` : '');
    return raw(`<div class="callout err pg-note" id="${esc(id)}" role="status">${icon('alert')}<div class="grow"><b>${esc(pgTen(n))}</b>: ${esc(g.why)}</div>`
      + `<div class="pg-act"><button class="btn sm" type="button" data-pg-fix="${esc(g.fix)}">${esc(g.fixLabel)}</button>`
      + (retry && n ? `<button class="btn ghost sm" type="button" data-pg-retry="${esc(n)}">Retry</button>` : '') + '</div></div>');
  },

  /** Nút ghi PROD. Bật: nút thường. Tắt: disabled aria-disabled data-pg-tat; lý do nguồn → aria-describedby="pg-<nguon>" (callout prodNote);
   *  lý do mục → <small class="pg-why" id="<id>-why"> ngay sau nút. chua_ro: nút bật kèm «Permission not checked». gate: kết quả có sẵn (prodGateAll). */
  prodBtn({ label = '', icon: ic, kind = '', act, src, quyen, id, attrs, gate } = {}) {
    pgNghe();
    const g = gate || JIG.prodGate(src, quyen, act), i = id || `pg-b${++pgSo}`, v = pgVe(g, i);
    const ico = ic instanceof SafeHTML ? ic : ic ? icon(ic) : '';
    return raw(`<button class="btn${kind ? ' ' + esc(kind) : ''}" type="button" id="${esc(i)}"${v.a}${pgAttrs(attrs)}>${ico}${label instanceof SafeHTML ? label : esc(label)}</button>${v.sau}`);
  },

  /** Ô chọn dòng (Waiting, lô Argo) cùng luật prodBtn: tắt thì disabled data-pg-tat, .pg-why sau ô. */
  prodCheck({ act, src, quyen, id, attrs, checked = false, gate } = {}) {
    pgNghe();
    const g = gate || JIG.prodGate(src, quyen, act), i = id || `pg-c${++pgSo}`, v = pgVe(g, i);
    return raw(`<input type="checkbox" class="check" id="${esc(i)}"${checked && g.on ? ' checked' : ''}${v.a}${pgAttrs(attrs)}>${v.sau}`);
  },

  /** Đường duy nhất mở Setup tại một mục: shell window.jigMoSetup(dich) (chờ khung Setup nạp, moO); không có shell thì hash #setup/<sub>.
   *  dich: 'setup:prod:<nguon>' (→ prod-<nguon>), id cũ của moO ('c-jenkins', 'c-gd'), hay '' (đầu Setup). */
  openSetup(dich = '') {
    const t = top_() || W;
    try { if (typeof t.jigMoSetup === 'function') { t.jigMoSetup(String(dich || '')); return true; } } catch { /* khác origin */ }
    const sub = setupSub(dich);
    try { t.location.hash = '#setup' + (sub ? '/' + sub : ''); } catch { /* bỏ qua */ }
    return false;
  },

  /** Hộp thoại chung. body là HTML. actions: [{label, kind, value}] → Promise<value|null>. Esc, bấm nền (cả nền phủ rail của shell): null. */
  modal({ title, body = '', actions = [{ label: 'Close', value: null }], danger = false, width, onMount }) {
    return new Promise((res) => {
      const bd = D().createElement('div'); bd.className = 'backdrop';
      bd.innerHTML = `<div class="modal ${danger ? 'danger' : ''}" role="dialog" aria-modal="true" ${width ? `style="width:min(${width}px,94vw)"` : ''}><div class="modal-head"><h2>${title}</h2></div><div class="modal-body">${body}</div><div class="modal-foot">${actions.map((a, i) => `<button class="btn ${a.kind || ''}" data-i="${i}">${a.label}</button>`).join('')}</div></div>`;
      let over = false;
      const huy = () => done(null);
      const done = (v) => { if (over) return; over = true; bd.classList.add('out'); setTimeout(() => bd.remove(), 200); W.removeEventListener('keydown', key); shadeOff(huy); res(v); };
      const key = (e) => { if (e.key === 'Escape' && [...D().querySelectorAll('.backdrop')].filter((x) => !x.classList.contains('out')).pop() === bd) done(null); }; // hộp chồng hộp: Escape chỉ đóng hộp trên cùng
      bd.addEventListener('click', (e) => { if (e.target === bd) done(null); const b = e.target.closest('[data-i]'); if (b && !b.disabled) done(actions[+b.getAttribute('data-i')].value); });
      W.addEventListener('keydown', key); D().body.append(bd); shadeOn(huy);
      onMount && onMount(bd.querySelector('.modal'), done);
      focusHien(bd.querySelector('.btn.primary,.btn.danger,.btn.ok') || bd.querySelector('.btn'));
    });
  },

  /** Xác nhận. typeToConfirm: chuỗi phải gõ đúng (phân biệt hoa thường) mới bật nút; Enter trong ô bấm nút khi đã bật. → Promise<bool> */
  confirm({ title, body = '', confirm = 'Confirm', danger = false, typeToConfirm }) {
    const gate = typeToConfirm ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(typeToConfirm)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>` : '';
    return JIG.modal({
      title, danger, body: body + gate,
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: confirm, kind: danger ? 'danger' : 'primary', value: true }],
      onMount(m) {
        if (!typeToConfirm) return;
        const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), i = m.querySelector('[data-gate]'); b.disabled = true;
        i.addEventListener('input', () => { b.disabled = i.value.trim() !== typeToConfirm; }); setTimeout(() => focusHien(i), 50);
        i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !b.disabled) b.click(); });
      },
    }).then((v) => !!v);
  },

  /** Hộp ghi của Jenkins và Waiting (prototype jenkins.js guard): lý do (Reject), gõ env ở PREPROD/PROD, mã xác nhận (FR-171: chỉ Jenkins Replay,
   *  Retrigger Helm, Rebuild, Trigger; Waiting Approve, Reject). PROD: callout đỏ và nút danger (M-J5). reason: 'required' bắt ≥ 3 ký tự (M-W2).
   *  code: true (mặc định) cần mã; 'optional' khi cầu đang nhớ mã (GET /ma/nho, FR-88); false không có ô mã. → Promise<{reason, code, env}|null>
   *  D-21: app Mac có Touch ID thì có nút Use Touch ID dưới ô mã; qua thì ô mã không bắt buộc (cầu đã nhớ mã).
   *  Gửi cầu: env gõ ở trường xac_nhan, mã ở ma_xn (cau/confirm.py). */
  guard({ title, body = '', confirm, danger = false, env, reason = false, code = true, prod = 'Jenkins PROD' }) {
    const out = {}, E = envUp(env), needEnv = HIGH.has(E), red = danger || E === 'PROD';
    const f = `${E === 'PROD' ? `<div class="callout err jk-prod">${icon('alert')}<span><b>PRODUCTION</b> · ${esc(prod)}</span></div>` : ''}
      ${reason ? '<div class="field jk-f"><label>Reason <span class="faint">(kept in Jig Activity; Jenkins does not record it)</span></label><input class="input" data-r maxlength="200" autocomplete="off"></div>' : ''}
      ${needEnv ? `<div class="field jk-f"><label>Type <code>${esc(E)}</code> to confirm</label><input class="input" data-e autocomplete="off" spellcheck="false"></div>` : ''}
      ${code ? '<div class="field jk-f"><label>Confirmation code</label><input class="input" type="password" data-c autocomplete="off"></div>' : ''}`;
    return JIG.modal({
      title, danger: red, width: 560, body: body + f,
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: confirm, kind: red ? 'danger' : 'ok', value: true }],
      onMount(m) {
        const b = [...m.querySelectorAll('.modal-foot .btn')].pop(), e = m.querySelector('[data-e]'), c = m.querySelector('[data-c]'), r = m.querySelector('[data-r]');
        const ok = () => {
          out.reason = r ? r.value.trim() : ''; out.code = c ? c.value : ''; out.env = e ? e.value.trim() : E;
          b.disabled = !((!e || out.env === E) && (!c || code === 'optional' || c.value.length > 0) && (reason !== 'required' || out.reason.length >= 3));
        };
        m.addEventListener('input', ok); ok();
        m.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !b.disabled && !ev.target.closest('[data-tid]')) b.click(); });
        setTimeout(() => focusHien(r || e || c || b), 60);
        // D-21 (FR-102): app có Touch ID thì thêm nút Use Touch ID dưới ô mã (.btn.ghost.sm + icon key). Qua thì cầu nhớ mã như gõ đúng (FR-88): ô mã
        // thành không bắt buộc, gõ env (PREPROD, PROD) vẫn hỏi. Huỷ hay hỏng: gõ mã như cũ. Không có app (trình duyệt) thì hộp đúng khuôn prototype.
        if (c && code !== 'optional') JIG.touchIdNut(c, confirm || title, () => { code = 'optional'; ok(); (e && !e.value ? e : b).focus(); });
      },
    }).then((v) => (v ? out : null));
  },

  /** D-21 (FR-102): nút Use Touch ID (.btn.ghost.sm + icon key) ngay sau ô mã `c` khi app Mac có Touch ID; trình duyệt thường thì không làm gì.
   *  Qua: cầu đã nhớ mã (app báo /ma/touch-id), ô mã trống và khoá, gọi onOk(). Huỷ hay hỏng: câu báo dưới nút, con trỏ về ô mã.
   *  Màn có ô mã riêng (Jenkins Trigger, API) gọi cùng hàm này. → Promise<boolean> (có nút hay không) */
  async touchIdNut(c, viec, onOk) {
    if (!c || !(await touchIdOk()) || !c.isConnected) return false;
    const t = D().createElement('button'); t.type = 'button'; t.className = 'btn ghost sm'; t.setAttribute('data-tid', ''); t.innerHTML = `${icon('key')}Use Touch ID`;
    const msg = D().createElement('small'); msg.className = 'faint'; msg.setAttribute('role', 'status'); msg.hidden = true;
    c.after(t); t.after(msg);
    t.onclick = async () => {
      t.disabled = true; msg.hidden = true;
      const k = await touchIdAsk('confirm: ' + String(viec || 'this action').replace(/<[^>]*>/g, '').trim().slice(0, 80));
      t.disabled = false;
      if (k && k.ok) {
        const luc = k.luc || (k.den ? new Date(k.den * 1000).toTimeString().slice(0, 5) : '');
        c.value = ''; c.disabled = true; c.placeholder = 'Confirmed with Touch ID'; t.hidden = true;
        msg.textContent = luc ? `Code confirmed until ${luc}` : 'Code confirmed'; msg.hidden = false;
        if (onOk) onOk(k);
        return;
      }
      msg.textContent = (k && k.huy ? 'Touch ID was cancelled.' : k && k.loi ? k.loi : 'Touch ID did not answer.') + ' Type the code instead.'; msg.hidden = false; c.focus();
    };
    return true;
  },

  /** Ngăn kéo bên phải, rộng min(width, 96vw). Esc, bấm nền, [data-close] đóng. → { el (thân), root, close } */
  drawer({ title, sub = '', width = 760, actions = '', onClose } = {}) {
    const w = D().createElement('div'); w.className = 'drawer-wrap';
    w.innerHTML = `<aside class="drawer" style="--w:${width}px" role="dialog" aria-modal="true"><div class="drawer-head"><div class="grow"><h2>${title}</h2>${sub ? `<div class="muted" style="font-size:var(--fs-sm)">${sub}</div>` : ''}</div>${actions}<button class="btn ghost icon" data-close aria-label="Close">${icon('x')}</button></div><div class="drawer-body"></div></aside>`;
    let over = false;
    const close = () => { if (over) return; over = true; w.classList.add('out'); setTimeout(() => w.remove(), 200); W.removeEventListener('keydown', key); shadeOff(close); onClose && onClose(); };
    const key = (e) => { if (e.key === 'Escape' && ![...D().querySelectorAll('.backdrop')].some((b) => !b.classList.contains('out'))) close(); }; // hộp mở trên ngăn kéo: Esc đóng hộp trước (sửa lỗi biên của prototype)
    w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) close(); });
    W.addEventListener('keydown', key); D().body.append(w); shadeOn(close);
    return { el: w.querySelector('.drawer-body'), root: w.querySelector('.drawer'), close };
  },

  /** Popover cố định cạnh nút (prototype argo.js popover → JIG.popover): bật lên trên khi gần đáy, Esc, bấm ngoài, [data-act] gọi onClick. */
  popover(anchor, body, { width = 260, onClick } = {}) {
    JIG.closePop();
    const p = D().createElement('div'); p.className = 'ag-pop'; p.style.width = width + 'px'; p.innerHTML = String(body); p._anchor = anchor; anchor.setAttribute('data-pop', '');
    D().body.append(p); pop = p;
    const r = anchor.getBoundingClientRect(), h = p.offsetHeight;
    const left = Math.max(8, Math.min(r.right - width, W.innerWidth - width - 8));
    const top = r.bottom + 6 + h > W.innerHeight - 8 ? r.top - h - 6 : r.bottom + 6;
    p.style.left = left + 'px'; p.style.top = top + 'px'; p.dataset.up = String(top < r.top);
    p.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { onClick && onClick(b.getAttribute('data-act'), b); if (!b.hasAttribute('data-keep')) JIG.closePop(); } });
    setTimeout(() => W.addEventListener('pointerdown', function out(e) { if (!p.contains(e.target) && !anchor.contains(e.target)) JIG.closePop(); if (pop !== p) W.removeEventListener('pointerdown', out); }), 0);
    W.addEventListener('keydown', popKey, true);
    p.querySelector('button')?.focus({ preventScroll: true });
    return p;
  },
  closePop() { if (pop) { pop._anchor?.removeAttribute('data-pop'); pop.remove(); pop = null; W.removeEventListener('keydown', popKey, true); } },

  /** Chip đọc tự động (prototype jenkins.js liveChip). Đặt trong host của poller. */
  liveChip: (tip) => raw(`<span class="jk-live" data-live data-tip="${esc(tip)}"><svg class="jk-ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="bg" cx="10" cy="10" r="8"/><circle class="fg" cx="10" cy="10" r="8" pathLength="100"/></svg><span data-t>Updated just now</span></span>`),

  /** Đọc lại theo chu kỳ (giây), như poller() của prototype screens/jenkins.js: vòng đếm ngược, «Updated Ns ago · next in Ns», «· paused» khi có hộp
   *  (.backdrop) đang mở hay paused() trả lý do. Ngăn kéo KHÔNG làm dừng (FR-177, FR-180 «tạm dừng khi có hộp đang mở hay cửa sổ ẩn»; kiểm kê D3).
   *  «Reading <source>…» khi đang đọc. Dừng khi host rời DOM; không đọc khi trang ẩn hay màn không hiện (M-J6). → { now(), reset(), stop() } */
  poller(host, period, run, { source = 'Jenkins', paused } = {}) {
    let last = Date.now(), busy = false, dead = false;
    const hidden = () => D().hidden || !host.getClientRects().length;
    const open = (sel) => [...D().querySelectorAll(sel)].some((x) => !x.classList.contains('out'));
    const held = () => !!(open('.backdrop') || (paused && paused()));
    const paint = () => {
      const c = host.querySelector('[data-live]'); if (!c) return;
      const age = Math.floor((Date.now() - last) / 1000), left = Math.max(0, period - age), h = held();
      c.classList.toggle('held', h); c.classList.toggle('busy', busy);
      const fg = c.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = busy ? 0 : 100 - (100 * left) / period;
      c.querySelector('[data-t]').textContent = busy ? `Reading ${source}…` : `${age < 2 ? 'Updated just now' : `Updated ${age}s ago`} · ${h ? 'paused' : `next in ${left}s`}`;
    };
    const now = async () => { if (busy || dead) return; busy = true; paint(); try { if (host.isConnected) await run(); } finally { last = Date.now(); busy = false; paint(); } };
    const t = setInterval(() => { if (!host.isConnected || dead) { clearInterval(t); return; } if (Date.now() - last >= period * 1000 && !held() && !hidden()) now(); else paint(); }, 1000);
    paint();
    return { now, reset() { last = Date.now(); paint(); }, stop() { dead = true; clearInterval(t); } };
  },

  /** Icon của một stage pipeline theo tên (prototype jenkins.js STEPS; M-J1 stage thật từ wfapi nên khớp theo chữ). Frost: logo hãng thành icon nét đơn sắc (FROST_ICO). */
  stageIcon(name) {
    const n = String(name || '');
    if (/sonar/i.test(n)) return brandTheo('sonarqube', 12);
    if (/security|trivy|scan/i.test(n)) return icon('shield');
    if (/checkout|scm|clone/i.test(n)) return brandTheo('gitlab', 12);
    if (/approv|input/i.test(n)) return icon('user');
    if (/helm|deploy/i.test(n)) return brandTheo('helm', 12, { mono: true });
    if (/push|docker|image|publish/i.test(n)) return icon('download');
    if (/test|lint|check/i.test(n)) return icon('check');
    return icon('box');
  },
  /** Stepper pipeline (prototype jenkins.js stepper). steps: [{ n, st, ic? }]; st: done, run, wait, fail, skip, reuse, rej, todo, na (na bị ẩn).
   *  Frost (V2-9): icon theo trạng thái (✓ ↑ ✕, đồng hồ khi chờ; todo, skip là gạch CSS), cùng DOM khung; đổi theme lúc chạy thì vẽ lại icon tại chỗ. */
  stepper(steps) {
    const LBL = { done: 'done', run: 'running', wait: 'waiting', fail: 'failed', skip: 'skipped', reuse: 'reused from previous build', rej: 'rejected', todo: 'not started' };
    const vis = steps.filter((s) => s.st !== 'na'), fr = laFrost();
    return raw('<div class="jk-steps" role="list">' + vis.map((s, v) => {
      const prev = v ? vis[v - 1].st : '';
      return `${v ? `<span class="jk-bar ${['done', 'reuse', 'skip'].includes(prev) ? 'on' : ''} ${s.st === 'run' ? 'flow' : ''}"></span>` : ''}<span class="jk-step s-${esc(s.st)}" role="listitem" data-tip="${esc(s.n)} · ${LBL[s.st] || esc(s.st)}">${fr ? stepIco(s.st) : s.ic || JIG.stageIcon(s.n)}</span>`;
    }).join('') + '</div>');
  },

  /** Khuôn chuỗi thời gian (§2 L1): đầu vào là PHÚT. */
  ago(min) { if (min < 1) return 'just now'; if (min < 60) return Math.round(min) + ' min ago'; const h = min / 60; if (h < 24) return Math.round(h) + ' h ago'; return Math.round(h / 24) + ' d ago'; },
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),

  /** FR-260 (AC-470): một lượt chờ cầu hay hệ ngoài mà người dùng thấy (rail, dải của shell). Bọc TỪNG lượt gọi cầu, không bọc hộp xác nhận.
   *  JIG.task('Approving 3 MRs', async (t) => …, { han: 300, nguon: 'GitLab', lo: { one, many, done }, baoHuy: true, huyDuoc: true, chan: true })
   *  t = { id, signal, huy, get(path, {du_an}), post(path, body, {du_an}), fetch(url, opts), tien(n, tong) }: mọi lời gọi mang X-Jig-Task;
   *  bị huỷ thì trả kết quả huỷ, không ném. fn trả gì thì task trả nấy; fn ném thì tác vụ vẫn rời sổ rồi lỗi được ném lại.
   *  chan:false (chỉ cho chờ trình duyệt đăng nhập, Q1-b): vẫn lên rail, không vào jigDangDo. */
  async task(nhan, fn, o = {}) {
    const { han = 300, nguon = '', lo = null, baoHuy = true, huyDuoc = true, chan = true } = o || {};
    const A = W.AbortController || globalThis.AbortController, ctrl = typeof A === 'function' ? new A() : null, sig = ctrl ? ctrl.signal : undefined;
    let id = taskId(); while (TASKS.has(id)) id = taskId();
    const x = { id, nhan: String(nhan ?? ''), nguon: String(nguon || ''), luc: Date.now(), han: Number(han) > 0 ? Number(han) : 300, huyDuoc: huyDuoc !== false, chan: chan !== false,
      n: 0, tong: 0, ctrl, muc: shade, dung: null, lo, baoHuy: baoHuy !== false };
    const t = x.t = {
      id, signal: sig, huy: false,
      get: (path, k = {}) => JIG.get(path, { du_an: k && k.du_an, signal: sig, task: id }),
      post: (path, body = {}, k = {}) => JIG.post(path, body, { du_an: k && k.du_an, signal: sig, task: id, nguon: x.nguon }),
      // Giữ mọi header người gọi đặt (object hay Headers), thêm X-Jig-Task và signal. Bị abort (cả lúc đọc thân) thì Response 200 JSON kết quả huỷ, không reject.
      async fetch(url, op = {}) {
        const k = { ...(op || {}) }, h = k.headers, H = W.Headers || globalThis.Headers;
        if (h && (typeof h.has === 'function' || Array.isArray(h)) && typeof H === 'function') { const m = new H(h); m.set('X-Jig-Task', id); k.headers = m; }
        else k.headers = { ...(h || {}), 'X-Jig-Task': id };
        if (sig) k.signal = sig;
        const kq = () => (String(k.method || 'GET').toUpperCase() === 'GET' ? HUY_DOC() : HUY_GHI(x.nguon));
        let r;
        try { r = await W.fetch(url, k); } catch (e) { if (laHuy(e, sig)) return traJson(kq()); throw e; }
        for (const f of ['json', 'text']) {
          try { const g = r[f].bind(r); r[f] = () => g().catch((e) => { if (!laHuy(e, sig)) throw e; return f === 'json' ? kq() : JSON.stringify(kq()); }); } catch { /* Response không sửa được: để nguyên */ }
        }
        return r;
      },
      tien(n, tong) { x.n = Number(n) || 0; if (tong != null) x.tong = Number(tong) || 0; taskBao(); },
    };
    TASKS.set(id, x); taskBao();
    try { return await fn(t); } finally { TASKS.delete(id); taskBao(); }
  },

  /** SSH: tràn màn hình, shell ẩn topbar (prototype fullView). */
  fullView(on = true) { $('#view')?.classList.toggle('full', on); D().body.classList.toggle('full-view', on); shellCall('jigFull', on, W); },

  /** Đầu trang: huy hiệu logo 40×40 (logo 24), h1, dòng phụ, nút bên phải. title, sub, actions là HTML như prototype. */
  pageHead({ brandName, iconName, title, sub = '', actions = '' }) {
    const b = brandName ? brandTheo(brandName, 24) : icon(iconName || 'box');
    const db = brandName && FROST_ICO[brandName] ? ` data-brand-theo="${esc(brandName)}"` : '';
    return raw(`<div class="page-head"><div class="brand-badge"${db}>${b}</div><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="actions">${actions}</div></div>`);
  },

  /** Đoạn sau / trong hash của shell (#setup/tools → 'tools'). setSub đổi đoạn đó mà không đổi màn. */
  sub() { let h = ''; try { h = (top_() || W).location.hash; } catch { h = W.location.hash; } return String(h || '').slice(1).split('/')[1] || ''; },
  setSub(s) { try { const w = top_() || W, base = String(w.location.hash || '').slice(1).split('/')[0] || current || ''; w.history.replaceState(null, '', '#' + base + (s ? '/' + s : '')); } catch { /* bỏ qua */ } },

  /** Gọi cầu: JSON vào, JSON ra; header Project, workspace do ui/chung.js thêm (FR-133). Lỗi mạng → { loi }.
   *  Tham số cuối không bắt buộc { signal, task, du_an } (AC-470, t.get/t.post dùng): task → X-Jig-Task, du_an → X-Jig-Project (thắng header của trang);
   *  bị abort → kết quả huỷ ({ huy, kieu, loi }; POST thêm khong_ro), không phải «Jig cannot be reached.». */
  async get(path, o) {
    const k = { cache: 'no-store' }, h = dauTv(o), sig = o && o.signal;
    if (Object.keys(h).length) k.headers = h;
    if (sig) k.signal = sig;
    try { return await (await W.fetch(path, k)).json(); } catch (e) { return laHuy(e, sig) ? HUY_DOC() : { loi: 'Jig cannot be reached.' }; }
  },
  async post(path, body = {}, o) {
    const sig = o && o.signal, k = { method: 'POST', headers: { 'Content-Type': 'application/json', ...dauTv(o) }, body: JSON.stringify(body) };
    if (sig) k.signal = sig;
    try { return await (await W.fetch(path, k)).json(); } catch (e) { return laHuy(e, sig) ? HUY_GHI(o && o.nguon) : { loi: 'Jig cannot be reached.' }; }
  },

  /** Workspace của trang (ảnh /workspace shell đang giữ; chưa có workspace nào là All projects). */
  ws() {
    const w = shellCall('jigWs') || null;
    return { ma: (w && w.ma) || W.JIG_WS || '', ten: (w && w.ten) || 'All projects', mau: (w && w.mau) || 0, du_an: (w && w.du_an) || [], cong_cu: (w && w.cong_cu) || NAV.map((n) => n.id) };
  },

  /** AC-553 (FR-291): hộp dùng chung «thêm một repo vào Project» (Argo «Other apps» gọi, AC-556). Không mã xác nhận, không Touch ID (Q1-7).
   *  o = { repo (gợi ý, sửa được), ung_vien (≤ 5 tên khác từ ảnh), ma (Project đích chọn sẵn; thiếu thì Project của cửa sổ), app, env, anh (chỉ để hiện) }.
   *  Hộp tự POST /du-an/tim (tiến độ thật, Cancel) và /du-an/cap-nhat với X-Jig-Project = Project đích; Project đích chỉ trong workspace của cửa sổ.
   *  → Promise không reject: { ok: true, ma, repo, gitlab, so } | { huy: true } | { loi, cau }. ok: đã toast và nạp lại khung khác không bận,
   *  khung gọi KHÔNG nạp lại (bên gọi tự đọc lại). Gọi lần nữa lúc hộp đang mở: cùng promise, không mở hộp thứ hai. */
  addRepo(o = {}) {
    if (arDang) return arDang;
    let p;
    try { p = arMo(o || {}); } catch { p = Promise.resolve({ loi: 'Jig could not open this box.', cau: null }); }
    arDang = p.then((v) => v, () => ({ loi: 'Something went wrong. Nothing was added.', cau: null })).finally(() => { arDang = null; });
    return arDang;
  },
};

// ── AC-553: hộp JIG.addRepo ──
let arDang = null;
const AR_KHUNG = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap']; // như mặc định của top.jigNapLai: không nạp Setup (cd)
const arTen = (m) => { const t = shellCall('jigTenDa', m); return t ? String(t) : String(m); };
const arLow = (s) => String(s || '').toLowerCase();
const AR_BC = { link: 'job found from the GitLab link', ten: 'job found by repo name' };
// Khung khác của shell đã nạp mà không bận: khung gọi không nạp (bên gọi tự đọc lại), khung đang bận giữ việc dở (jigNapLai nạp buoc=true, không hỏi),
// khung chưa nạp tự đọc lúc nạp. Ngoài shell (trang mở lẻ) thì không làm gì. → danh sách khoá đã nạp lại
function arNapLai() {
  const t = top_(); if (!t || typeof t.jigNapLai !== 'function') return [];
  const ds = [];
  for (const k of AR_KHUNG) {
    let f = null; try { f = t.document.querySelector('#' + k + '-khung iframe'); } catch { f = null; }
    if (!f || f.hasAttribute('data-src')) continue;
    let w = null; try { w = f.contentWindow; } catch { w = null; }
    if (!w || w === W) continue;
    let b = ''; try { b = (typeof w.jigDangDo === 'function' && w.jigDangDo()) || ''; } catch { b = ''; }
    if (!b) ds.push(k);
  }
  if (ds.length) { try { t.jigNapLai(ds); } catch { /* shell lỗi: khung tự đọc lần sau */ } }
  return ds;
}

function arMo(o) {
  const dsWs = (JIG.ws().du_an || []).map(String).filter(Boolean);
  const goc = String(o.ma || shellCall('jigDuAn') || W.JIG_DU_AN || '');
  const list = dsWs.length ? dsWs : goc ? [goc] : [];
  if (!list.length) return Promise.resolve({ loi: 'Choose a project first.', cau: null });
  // luot: mã lượt Find đang chạy; tv: id tác vụ của lượt đó; kq: kết quả /du-an/tim; chon: repo được chọn; ghiP: lời hứa của Add đang ghi
  const st = { dich: list.includes(goc) ? goc : list[0], luot: null, tv: null, kq: null, chon: null, loi: '', cand: null, con: false, ghiP: null, loiGhi: '', cauGhi: null };
  const goiY = [...new Set((Array.isArray(o.ung_vien) ? o.ung_vien : []).map((x) => String(x ?? '').trim()).filter(Boolean))].slice(0, 5);
  const anh = (Array.isArray(o.anh) ? o.anh : o.anh ? [o.anh] : []).map(String).filter(Boolean);
  const nen = [o.app ? `Argo CD app <b>${esc(o.app)}</b>${o.env ? ` (${esc(envUp(o.env))})` : ''}` : '', anh.length ? `image <code>${esc(anh[0])}</code>${anh.length > 1 ? ` and ${anh.length - 1} more` : ''}` : ''].filter(Boolean).join(' · ');
  let anHide = null;
  const body = `<div class="addrepo">${nen ? `<p class="addrepo-ctx">From ${nen}</p>` : ''}
    <div class="field"><label for="ar-repo">Repo name in GitLab</label><div class="addrepo-find"><input class="input mono" id="ar-repo" data-ar-repo value="${esc(o.repo || '')}" maxlength="500" placeholder="e.g. order-api" autocomplete="off" spellcheck="false"><button type="button" class="btn" data-ar-find>${icon('search')}Find</button></div>
      ${goiY.length ? `<div class="addrepo-sug"><small>Other names from the image:</small>${goiY.map((g, i) => `<button type="button" class="btn ghost sm mono" data-ar-goi="${i}">${esc(g)}</button>`).join('')}</div>` : ''}
      <small>A repo name or a GitLab link. Jig looks up its Jenkins jobs and environments, as Setup does.</small></div>
    <div class="field"><label for="ar-dich">Add to project</label><select class="select" id="ar-dich" data-ar-dich>${list.map((m) => `<option value="${esc(m)}"${m === st.dich ? ' selected' : ''}>${esc(arTen(m))}</option>`).join('')}</select></div>
    <div data-ar-prog role="status" aria-live="polite"></div><div data-ar-res></div></div>`;
  return JIG.modal({
    title: 'Add a repo to a project', width: 600, body, actions: [],
    onMount(m, done) {
      const q = (s) => m.querySelector(s), inp = q('[data-ar-repo]'), sel = q('[data-ar-dich]'), prog = q('[data-ar-prog]'), res = q('[data-ar-res]'), bFind = q('[data-ar-find]');
      q('.modal-foot').innerHTML = '<small class="addrepo-why" data-ar-why></small><button type="button" class="btn ghost" data-ar-huy>Cancel</button><button type="button" class="btn primary" data-ar-add disabled>Add repo</button>';
      const why = q('[data-ar-why]'), bHuy = q('[data-ar-huy]'), bAdd = q('[data-ar-add]');
      const okRow = (h) => !!(h && h.jenkins && !h.trong);
      const trangThai = () => {
        const ten = arTen(st.dich), rows = (st.kq && st.kq.hang) || [], duoc = rows.filter(okRow), ket = rows.find((h) => h.trong && !h.jenkins);
        const w = st.ghiP ? 'Adding…' : st.luot ? 'Wait for the search to finish.' : !st.kq ? 'Find the repo first.'
          : ket ? `${ket.repo} is in ${ten} without a Jenkins job. Fix it in Setup first.`
            : !duoc.length ? (rows.length && rows.every((h) => h.trong) ? `Already in ${ten}.` : 'No Jenkins job found for this repo.')
              : !st.chon ? 'Pick a repo.' : '';
        bAdd.disabled = !!w; why.textContent = w;
        bFind.disabled = !inp.value.trim() || !!st.ghiP; bHuy.disabled = !!st.ghiP; inp.disabled = !!st.ghiP; sel.disabled = list.length < 2 || !!st.ghiP;
      };
      const ve = () => {
        const ten = arTen(st.dich), rows = (st.kq && st.kq.hang) || [], nhieu = rows.filter(okRow).length > 1;
        let h = st.loi ? `<div class="callout err">${icon('alert')}<span>${esc(st.loi)}</span></div>` : '';
        if (st.cand) h += `<div class="addrepo-cand" role="list">${st.cand.map((c, i) => `<button type="button" class="btn ghost sm mono" role="listitem" data-ar-cand="${i}">${esc(c.gitlab)}</button>`).join('')}${st.con ? '<small>More repos have this name. Only the first 10 are shown; paste the GitLab link of the one you want.</small>' : ''}</div>`;
        h += rows.map((r) => {
          const ok = okRow(r), moi = (Array.isArray(r.env_moi) ? r.env_moi : []).map(String);
          return `<div class="addrepo-row" data-repo="${esc(r.repo)}">${nhieu && ok ? `<input type="radio" name="ar-chon" data-ar-chon="${esc(r.repo)}" aria-label="${esc(r.gitlab || r.repo)}"${st.chon === r.repo ? ' checked' : ''}>` : '<span></span>'}
            <div class="addrepo-v"><b class="mono">${esc(r.gitlab || r.repo)}</b>
              <span>Jenkins: ${r.jenkins ? `<code>${esc(r.jenkins)}</code>${AR_BC[r.bang_chung] ? ` <small>(${AR_BC[r.bang_chung]})</small>` : ''}` : 'no job found'}</span>
              ${(r.envs || []).length ? `<span class="addrepo-env">${(r.envs || []).map((e) => `<span class="tag">${esc(e)}</span>`).join('')}</span>` : ''}
              ${r.trong ? `<small>Already in ${esc(ten)}.</small>` : !r.jenkins ? '<small>No Jenkins job found for this repo.</small>' : moi.length ? `<small>Also adds ${esc(moi.join(', '))} to ${esc(ten)}.</small>` : ''}</div></div>`;
        }).join('');
        if (st.loiGhi) h += `<div class="callout err">${icon('alert')}<span>${esc(st.loiGhi)}</span></div>`;
        res.innerHTML = h;
        res.querySelectorAll('[data-ar-cand]').forEach((b) => { b.onclick = () => { const c = st.cand && st.cand[+b.getAttribute('data-ar-cand')]; if (c) tim(c.link); }; });
        res.querySelectorAll('[data-ar-chon]').forEach((x) => { x.onchange = () => { st.chon = x.getAttribute('data-ar-chon'); trangThai(); }; });
        trangThai();
      };
      const veTien = (g) => {
        const n = Number(g.repos) || 0, env = g.env || {}, r = g.rong || {}, xong = Object.keys(env).filter((e) => env[e] && !env[e].dang);
        let t = !n ? 'Looking the repo up in GitLab…' : `Reading Jenkins${xong.length ? ` (${xong.join(', ')} done)` : ''}…`;
        if (r.tong && r.xong < r.tong) t += ` Searching all product lines: ${r.xong}/${r.tong}.`;
        prog.innerHTML = `<div class="addrepo-prog"><span class="spin"></span><span>${esc(t)}</span><span class="mono">${Number(g.giay) || 0} s</span></div>`;
      };
      // Cancel lượt Find: báo cầu giết tiến trình con của lượt (/du-an/tim/huy) rồi mới bỏ chờ (abort tác vụ)
      const huyLuot = () => {
        const id = st.luot; if (!id) return;
        const tv = st.tv; st.luot = null; st.tv = null; prog.innerHTML = '';
        JIG.post('/du-an/tim/huy', { luot: id }, { du_an: st.dich });
        if (tv) { try { W.jigTaskHuy(tv); } catch { /* tác vụ đã xong */ } }
      };
      const xoa = () => { huyLuot(); st.kq = null; st.chon = null; st.loi = ''; st.cand = null; st.con = false; st.loiGhi = ''; st.cauGhi = null; };
      const tim = async (link) => {
        link = String(link || '').trim(); if (!link || st.ghiP) return;
        xoa();
        const id = taskId(), dich = st.dich; st.luot = id; veTien({}); ve();
        (async () => {
          while (st.luot === id) {
            await JIG.sleep(1000); if (st.luot !== id) return;
            const g = await JIG.get('/du-an/tim/tien-do?luot=' + id, { du_an: dich });
            if (st.luot === id && g && !g.loi && !g.cho) veTien(g);
          }
        })();
        let r;
        try { r = await JIG.task('Finding a repo in GitLab', (t) => { st.tv = st.luot === id ? t.id : null; return t.post('/du-an/tim', { link, luot: id, ma: dich }, { du_an: dich }); }, { han: 240, nguon: 'GitLab' }); } catch { r = { loi: 'Jig cannot be reached.' }; }
        if (st.luot !== id) return; // đã Cancel, đổi tên hay Project, hay Find khác
        st.luot = null; st.tv = null; prog.innerHTML = '';
        if (!r || r.huy) { JIG.post('/du-an/tim/huy', { luot: id }, { du_an: dich }); st.loi = 'Search cancelled. Nothing was added.'; } // tác vụ bị Cancel ở rail
        else if (r.nhieu) { st.loi = r.loi || 'More than one repo has this name. Pick one.'; st.cand = (Array.isArray(r.ung_vien) ? r.ung_vien : []).filter((c) => c && typeof c.gitlab === 'string' && /^https:\/\//.test(String(c.link || ''))).slice(0, 10); st.con = !!r.con; }
        else if (r.loi || !Array.isArray(r.hang)) st.loi = r.loi || 'Could not read this repo.';
        else {
          st.kq = r; const duoc = r.hang.filter(okRow), go = arLow(inp.value.trim());
          st.chon = duoc.length === 1 ? duoc[0].repo : (duoc.find((h) => arLow(h.repo) === go) || {}).repo || null;
        }
        ve();
      };
      const them = async () => {
        if (bAdd.disabled || st.ghiP || st.luot || !st.kq || !st.chon) return;
        const dich = st.dich, rows = st.kq.hang || [], h = rows.find((x) => x.repo === st.chon) || { repo: st.chon };
        // Dòng đã trong Project của lượt đi kèm: cầu gỡ repo nằm trong lượt quét mà không được chọn (cau/project.py _updated)
        const repos = [...new Set([st.chon, ...rows.filter((x) => x.trong && x.jenkins).map((x) => x.repo)])];
        st.loiGhi = ''; st.cauGhi = null;
        const p = st.ghiP = (async () => {
          let k;
          try { k = await JIG.task('Adding ' + h.repo + ' to ' + arTen(dich), (t) => t.post('/du-an/cap-nhat', { repos, ma: dich }, { du_an: dich }), { han: 120, huyDuoc: false }); } catch { k = null; }
          if (!k || !k.ok) return { loi: (k && k.loi) || 'Jig cannot be reached.', cau: k || null };
          JIG.toast(`<b>${esc(h.repo)}</b> added to ${esc(arTen(dich))}`, 'ok');
          arNapLai();
          return { ok: true, ma: dich, repo: h.repo, gitlab: h.gitlab || '', so: Number(k.so) || 0 };
        })();
        ve();
        const kq = await p; st.ghiP = null;
        if (kq.ok) { done(kq); return; }
        st.loiGhi = kq.loi; st.cauGhi = kq.cau; ve();
      };
      bFind.onclick = () => tim(inp.value);
      bAdd.onclick = them;
      bHuy.onclick = () => { if (!st.ghiP) done(null); };
      inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault?.(); tim(inp.value); } };
      inp.oninput = () => { if (st.luot || st.kq || st.cand || st.loi || st.loiGhi) { xoa(); ve(); } else trangThai(); };
      sel.onchange = () => { if (sel.value === st.dich) return; xoa(); st.dich = sel.value; ve(); }; // trong, env_moi, bảng quét gắn với Project: Find lại
      m.querySelectorAll('[data-ar-goi]').forEach((b) => { b.onclick = () => { inp.value = goiY[+b.getAttribute('data-ar-goi')]; xoa(); ve(); inp.focus(); }; });
      // Trang rời đi lúc đang Find: báo cầu huỷ lượt bằng keepalive (JIG.post không sống qua pagehide)
      anHide = () => {
        const id = st.luot; if (!id) return; st.luot = null;
        try { W.fetch('/du-an/tim/huy', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Jig-Project': st.dich }, body: JSON.stringify({ luot: id }) }); } catch { /* trang đã đi */ }
      };
      if (typeof W.addEventListener === 'function') W.addEventListener('pagehide', anHide);
      st.huyLuot = huyLuot;
      ve(); setTimeout(() => inp.focus(), 50);
    },
  }).then((v) => {
    if (anHide && typeof W.removeEventListener === 'function') W.removeEventListener('pagehide', anHide);
    if (v && v.ok) return v;
    if (st.ghiP) return st.ghiP; // đóng lúc đang ghi (Esc, bấm nền): kết quả là của lần ghi
    if (st.huyLuot) st.huyLuot();
    return st.loiGhi ? { loi: st.loiGhi, cau: st.cauGhi } : { huy: true };
  });
}

function errorCard(view, id, e) {
  const label = (NAV.find((n) => n.id === id) || { label: id === 'setup' ? 'Setup' : id }).label;
  view.innerHTML = `<div class="card card-pad" data-loi-man="${esc(id)}"><div class="callout err">${icon('alert')}<span><b>${esc(label)} could not open.</b> ${esc((e && e.message) || e || 'Unknown error')}. Other tools still work.</span></div><div style="margin-top:var(--s-5)"><button class="btn" data-reload>${icon('refresh')}Reload ${esc(label)}</button></div></div>`;
  view.querySelector('[data-reload]').onclick = () => W.location.reload();
  try { W.console?.error?.(e); } catch { /* không có console */ }
}

// FR-58, D-72: màn vẽ lại bằng innerHTML (tick ô, Select all, đọc lại theo chu kỳ) thì phần tử có con trỏ bị gỡ và con trỏ rơi về body,
// người dùng bàn phím mất chỗ. Lớp chung nhớ «dấu» của phần tử vừa có focus (id; không có id thì thẻ, kiểu, khoá của dòng, thuộc tính data-*
// nhận diện và nhãn); phần tử bị gỡ mà chưa ai đặt focus chỗ khác thì trả con trỏ về phần tử mới cùng dấu, chỉ khi có đúng một.
// Màn tự đặt focus (hộp xác nhận, ô vừa tick) thì đã có focus nên lớp này không làm gì. Không có phần tử tương ứng (dòng đã đi) thì để yên.
const FOCUS_ROW = ['data-id', 'data-k', 'data-khoa', 'data-key', 'data-repo'];
const FOCUS_ATTR = ['data-c', 'data-all', 'data-act', 'data-man', 'data-tab', 'data-env', 'name', 'role'];
const FOCUSABLE = 'button,input,select,textarea,a[href],summary,[tabindex]';
export const focusKey = (el, label = true) => {
  if (!el || typeof el.getAttribute !== 'function' || !el.tagName || el === el.ownerDocument?.body) return '';
  if (el.id) return '#' + el.id;
  let row = null; try { row = el.closest(FOCUS_ROW.map((a) => `[${a}]`).join(',')); } catch { /* bộ chọn lạ */ }
  const rk = row ? FOCUS_ROW.filter((a) => row.hasAttribute(a)).map((a) => a + '=' + row.getAttribute(a)).join(',') : '';
  const at = FOCUS_ATTR.filter((a) => el.hasAttribute(a)).map((a) => a + '=' + el.getAttribute(a)).join(',');
  const kind = String(el.tagName).toUpperCase() + (el.getAttribute('type') ? '[' + el.getAttribute('type') + ']' : '');
  return kind + '|' + rk + '|' + at + (label ? '|' + (el.getAttribute('aria-label') || String(el.textContent || '').trim().slice(0, 80)) : '');
};
export function keepFocus(doc = D(), MO = W.MutationObserver) {
  if (!doc || doc.__jigKeepFocus) return doc && doc.__jigKeepFocus;
  const st = { last: null, key: '', loose: '', visible: false };
  const note = (el) => {
    if (!el || el === doc.body || !el.tagName) return;
    st.last = el; st.key = focusKey(el); st.loose = focusKey(el, false);
    try { st.visible = !!el.matches(':focus-visible'); } catch { st.visible = false; }
  };
  const check = () => {
    const a = doc.activeElement, el = st.last;
    if (!el || el.isConnected || (a && a !== doc.body && a !== doc.documentElement)) return null;
    // AC-681 (FR-312): khung của màn đang ẩn không trả focus (WKWebView: focus() trong khung ẩn vẫn giành phím của terminal SSH).
    // Dấu giữ lại: màn hiện lại thì lần vẽ lại kế tiếp hay khung nhận focus (focus của window) trả con trỏ như cũ.
    if (khungAn()) return null;
    st.last = null;
    const all = [...doc.querySelectorAll(FOCUSABLE)].filter((x) => !x.disabled && x.isConnected);
    let hit = all.filter((x) => focusKey(x) === st.key);
    // Nhãn đổi theo số đã chọn («Approve 2» → «Approve 1»): dấu không nhãn chỉ dùng khi phần tử có thuộc tính nhận diện và là duy nhất
    if (hit.length !== 1 && st.loose.split('|')[2]) hit = all.filter((x) => focusKey(x, false) === st.loose);
    if (hit.length !== 1) return null;
    try { hit[0].focus({ preventScroll: true, focusVisible: st.visible }); } catch { hit[0].focus(); }
    note(hit[0]);
    return hit[0];
  };
  doc.addEventListener('focusin', (e) => note(e.target), true);
  const win = doc.defaultView || W; if (win && typeof win.addEventListener === 'function') win.addEventListener('focus', () => check());
  if (typeof MO === 'function') { try { new MO(() => check()).observe(doc.documentElement || doc.body, { childList: true, subtree: true }); } catch { /* không theo dõi được */ } }
  doc.__jigKeepFocus = { check, note };
  return doc.__jigKeepFocus;
}

// AC-683 (FR-312): vết focus gửi shell (shell.html jigVetFocus giữ vòng 300, lệnh «Copy Focus Trace»). Bọc HTMLElement.prototype.focus của khung
// (module chạy sau app/phim.js tiêm lúc document-start, nên bọc ngoài bản của phim.js; phim.js từ chối thì duoc=false) và nghe focusin, blur của cửa sổ.
// Chỉ ghi dấu phần tử (focusKey không nhãn + aria-label), KHÔNG textContent, value hay phím. Không nghe keydown/input: gõ phím không tốn gì;
// getClientRects (khungAn) và stack chỉ đọc khi focus đổi. Trang mở riêng (không có shell ở top) thì không bọc.
const vetThe = (el) => { if (!el || !el.tagName) return ''; const k = focusKey(el, false), a = typeof el.getAttribute === 'function' ? el.getAttribute('aria-label') : '';
  let l = ''; try { l = [...(el.classList || [])].slice(0, 2).join('.'); } catch { /* không có lớp */ } return (k || String(el.tagName)) + (l ? '|.' + l : '') + (a ? '|' + String(a).slice(0, 80) : ''); };
const vetNguon = () => { const s = String(new Error().stack || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const i = s.findIndex((x) => x.includes('jigVetFocusBoc')); return s.slice(i + 1).filter((x) => x !== 'Error').slice(0, 3).map((x) => x.slice(0, 200)); };
export function vetFocus(win = W) {
  let t = null; try { t = win && win.top && win.top !== win ? win.top : null; } catch { t = null; }
  const P = win && win.HTMLElement && win.HTMLElement.prototype, doc = win && win.document;
  if (!t || !P || typeof P.focus !== 'function' || !doc || win.__jigVetFocus) return win && win.__jigVetFocus;
  let man = null, dang = false;
  const manCua = () => { if (man != null) return man; try { const s = win.frameElement && win.frameElement.closest && win.frameElement.closest('section.man'); man = s ? String(s.id || '').replace(/^man-/, '') : ''; } catch { man = ''; } return man; };
  const gui = (kieu, el, nguon, duoc) => {
    if (dang) return; dang = true;
    try {
      let dm = ''; try { dm = (t.document && t.document.body && t.document.body.dataset && t.document.body.dataset.man) || ''; } catch { dm = ''; }
      let co = null; try { co = typeof doc.hasFocus === 'function' ? doc.hasFocus() : null; } catch { co = null; }
      const rec = { t: Date.now(), kieu, man: manCua(), khung_an: khungAnCua(win), the: vetThe(el), nguon, data_man: dm, has_focus: co };
      if (duoc != null) rec.duoc = duoc;
      if (typeof t.jigVetFocus === 'function') t.jigVetFocus(rec);
    } catch { /* shell đã đi: bỏ */ } finally { dang = false; }
  };
  const goc = P.focus;
  P.focus = function jigVetFocusBoc(...a) {
    const nguon = dang ? [] : vetNguon(), r = goc.apply(this, a);
    gui('focus()', this, nguon, (this.ownerDocument || doc).activeElement === this);
    return r;
  };
  const vao = (e) => gui('focusin', e && e.target, []);
  const roi = () => gui('blur', doc.activeElement, []);
  doc.addEventListener('focusin', vao, true);
  if (typeof win.addEventListener === 'function') win.addEventListener('blur', roi);
  win.__jigVetFocus = { tra: () => { if (P.focus.name === 'jigVetFocusBoc') P.focus = goc; doc.removeEventListener?.('focusin', vao, true); win.removeEventListener?.('blur', roi); delete win.__jigVetFocus; } };
  return win.__jigVetFocus;
}
try { vetFocus(); } catch { /* không có DOM */ }

function mount(id) {
  const def = screens[id]; if (!def) return;
  current = id;
  try { keepFocus(); } catch { /* không có DOM */ }
  let view = D().getElementById('view');
  if (!view) { view = D().createElement('main'); view.className = 'view'; view.id = 'view'; D().body.append(view); }
  const host = D().createElement('div'); view.replaceChildren(host);
  // AC-411 (D-80): JIG_ENVS rỗng (Project chỉ có PROD) là rỗng, không rơi về ENVS. ctx.envs còn giữ PROD của Project tới AC-422 (màn chưa dùng
  // envTabs({prod}) vẫn có tab PROD như cũ); màn đã chuyển đưa ctx.envs qua withProd nên PROD trong đó không tính.
  const envs = (Array.isArray(W.JIG_ENVS) ? W.JIG_ENVS : ENVS).map(envUp);
  try { const e = legacy()?.envNho?.(); if (e) JIG.env = envUp(e); } catch { /* không nhớ env */ }
  // PROD nhớ của cửa sổ (sessionStorage jig-env-prod qua chung.js) giữ nguyên dù Project không khai PROD: danh sách của màn quyết, không phải mount
  if (JIG.env !== 'PROD' && !envs.includes(JIG.env)) JIG.env = envs.find((x) => x !== 'PROD') || envs[0] || '';
  const ctx = { ws: JIG.ws(), project: W.JIG_DU_AN || '', envs, sub: JIG.sub() };
  W.khiMo = () => { try { def.show && def.show(); } catch (e) { errorCard(view, id, e); } };
  // Việc dở của màn và tác vụ đang chạy có chan (Q-V2): shell hỏi trước khi đổi Project, Workspace
  W.jigDangDo = () => { let b = ''; try { b = (def.busy && def.busy()) || ''; } catch { b = ''; } return [b, ...taskDo()].filter(Boolean).join('; '); };
  W.jigArgoBao = (t) => { if (t) JIG.toast(esc(String(t)), 'err'); }; // AC-127 (1.22): app Mac báo lỗi đăng nhập Argo lên trang đang mở (main.swift evaluateJavaScript); câu là chữ, được escape
  // Calm (Setup › Appearance › Motion): bỏ stagger và viewIn, giữ chuyển trạng thái (FR-170)
  try { const g = JSON.parse(W.localStorage.getItem('jig-giao-dien') || '{}') || {}; D().body.classList.toggle('st-calm', g.motion === 'calm'); } catch { /* kho bị chặn */ }
  try {
    const r = def.render(host, ctx);
    if (r && typeof r.then === 'function') r.catch((e) => errorCard(view, id, e));
  } catch (e) { errorCard(view, id, e); }
}

// AC-470: sổ tác vụ đọc được cả khi trang chưa mount hay chạy không có shell (DOM test của màn). jigTasks() bỏ tác vụ bị hộp đè lên (V8).
// jigTaskHuy(id): AC-470 chỉ đặt t.huy và abort; thứ tự POST /tac-vu/huy rồi mới abort là việc của AC-476.
W.jigTasks = () => [...TASKS.values()].filter((x) => !taskPhu(x)).map(({ id, nhan, nguon, luc, han, huyDuoc, chan, n, tong }) => ({ id, nhan, nguon, luc, han, huyDuoc, chan, n, tong }));
W.jigTaskHuy = (id) => { const x = TASKS.get(id); if (!x || !x.huyDuoc) return false; x.t.huy = true; try { if (x.ctrl) x.ctrl.abort(); } catch { /* đã abort */ } taskBao(); return true; };
if (typeof W.jigDangDo !== 'function') W.jigDangDo = () => taskDo().join('; ');

// window.JIG là chính đối tượng của module (màn thêm JIG.<màn> vào đây); phần đã có trên window trước khi nạp thì gộp vào
if (typeof window !== 'undefined') { if (window.JIG && window.JIG !== JIG) Object.assign(JIG, window.JIG); window.JIG = JIG; }
