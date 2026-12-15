// man/api/trang/api.js — Màn API (FR-214, PRD Jig Midnight §4.8). Khung render chép prototype/screens/api.js (sha theo PRD Phụ lục A):
// page-head Postman, thanh env, lưới cây collection | card request trên, card Response dưới; MOCK và JIG.sleep thay bằng lời gọi cầu (L3).
// Giữ đủ 29 chức năng 1.22 mà prototype không vẽ (kiem-ke/api.md F1, góp ý §8 «không đổi chức năng»). Quyết định D-01, D-12, D-19 (quyet-dinh.md):
// chỗ prototype có vẽ thì đúng prototype, chức năng thêm nằm trong component sẵn có (mục menu, hộp), không thêm nút thường trực:
//   đầu cột collection (logo, tên, số; prototype vẽ y như vậy) bấm được, mở menu `.ag-menu`: chọn collection, Run collection, New request,
//   Import collection, Delete collection… (#4, #17), Save request, Rename or move…, Run flow to here (câu hướng dẫn 1.22 rút gọn ở data-tip, #15, #28),
//   Checks and saved values, Delete request…, API settings… (ngăn kéo, #1–#3). Chuột phải trên một request mở cùng menu cho request đó.
//   Save: nút ở thanh URL chỉ hiện khi có thay đổi chưa lưu (nhánh prototype không có, L2); tên, Collection, Folder hỏi trong hộp
//   «Save request» khi lưu request mới hay khi chọn Rename or move… (#4). Thiếu base URL: câu 1.22 ở dòng resolved, chữ Settings mở ngăn kéo (#13).
//   method và đường dẫn sửa được ngay trên thanh URL (#5); Sign-in và header sửa được ở tab Headers (#6, #7); thân sửa được (#8);
//   Save from response, Checks: tab Tests, hiện khi request có quy tắc hay khi chọn mục menu (#9, #10); Notes from import: tab Notes (#11);
//   Variables chỉ tên, value không bí mật (#12, M-P3); rỗng do lọc có Clear search (#26); card Response thành card Flow khi chạy luồng (#16);
//   Import thật trong hộp Import collection (#19); lỗi của cầu trong callout của card Response (#21); khoá đổi env khi đang gửi (#22, M-P7);
//   chọn Project của workspace nhiều Project, dòng «Project: …» trong hộp ghi chỉ khi workspace có hơn một Project (#23, #24, L2).
// Luật xác nhận ghi theo prototype (Q-M2, FR-171): env không phải PREPROD, PROD nhập mã (hộp Confirmation code); PREPROD, PROD gõ tên env.
// Request đọc gửi qua /api/doc (không hỏi gì, như prototype); request ghi qua /api/gui sau hộp. Cầu là nơi quyết request nào là ghi.
// Lệch có mã §9: M-P2 mã 3 bậc, chữ chuẩn HTTP; M-P3 chỉ tên biến; M-P4 Run folder chạy cả ghi; M-P5 cURL từ mẫu; M-P6 401 gợi ý Run flow to here; M-P7 khoá env.
// AC-387 (FR-239, PRD bỏ phiên PROD): ở PROD, C-PROD-1 Keycloak PROD (S.kc, POST /api/prod/kiem khi mở PROD) chưa san_sang thì Send, Run collection,
// Run folder, Run flow to here, Run again của request dùng Keycloak tắt (JIG.prodGate), lý do bằng chữ ở callout #pg-keycloak đầu card request
// (nút trỏ aria-describedby vào đó) kèm Edit login (ngăn kéo API settings tại Keycloak) và Check again (lai:true). Request không đăng nhập vẫn gửi được.
// #api/keycloak (Setup › Edit login): mở ngăn kéo, cuộn tới Keycloak, focus Realm PROD (Server khi còn rỗng), rồi setSub('').
import { JIG, html, raw, esc, icon, brandTheo, HIGH } from '/ui/jig.js';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'];
const READS = ['GET', 'HEAD'];
const VAR = /\{\{\s*(\$?[A-Za-z0-9_.-]{1,130})\s*\}\}/g;
const DYNAMIC = ['$guid', '$randomUUID', '$timestamp', '$isoTimestamp', '$randomInt'];
const REASON = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 410: 'Gone', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
const FILE_MAX = 8 * 1024 * 1024;
// AC-457: response lớn hơn mức này mặc định hiện Raw (đặt bằng textContent); chỉ tô màu khi người dùng bấm Pretty, và tô một lần cho mỗi response
const PRETTY_MAX = 256 * 1024;
// F1 #28: câu hướng dẫn dài của 1.22 dưới nút Send, rút gọn thành data-tip của nút Run flow to here (kiem-ke cột «Đặt ở đâu»)
const FLOW_TIP = 'Run flow to here: runs the requests above this one in the same folder, in order, then this one';
const KC_FIELDS = [['server', 'Server', 'https://keycloak.example.com', false], ['client', 'Client', 'client id', false], ['client_secret', 'Client secret', 'optional, or {{service.FIELD}}', true], ['user', 'User', '{{service.FIELD}}', false], ['pass', 'Password', '{{service.FIELD}}', true]];
const CHECK_KIND = [['status', 'Status'], ['json', 'JSON path'], ['header', 'Header'], ['than', 'Body']];
const CHECK_CMP = [['bang', 'equals'], ['khac', 'not equals'], ['co', 'exists'], ['vang', 'is missing'], ['chua', 'contains']];
const TAKE_FROM = [['json', 'JSON path'], ['header', 'Header'], ['status', 'Status']];

let el = null, ctxEnvs = [];
// Frost (V2-AP): logo Postman trong màn dựng theo theme (brandTheo: Frost icon nét đơn sắc, Midnight đúng brand() cũ). Icon nét mang thêm lớp .brand để luật
// prototype của chỗ đặt (.ap-empty .ico.brand: cỡ, shFloatAp) vẫn áp. Đổi theme lúc chạy: vẽ lại tại chỗ, không dựng lại cột hay Response.
const logo = (size) => raw(String(brandTheo('postman', size)).replace('class="ico "', 'class="ico brand"'));
let themeOn = false;
const relogo = () => {
  if (!el) return;
  for (const [sel, size] of [['.ap-coll-h > svg', 18], ['.ap-empty > svg', 36]]) {
    el.querySelectorAll(sel).forEach((x) => { const t = document.createElement('template'); t.innerHTML = String(logo(size)); x.replaceWith(t.content.firstChild); });
  }
};
const S = {
  C: { goc: {}, bien: {}, kc: { realm: {} }, req: [], bo: {}, envs: [] }, loaded: false, loi: '',
  V: { ten: [], secret: [], chay: [] }, cur: '', sel: null, work: null, base: '', tab: 'body', rtab: 'pretty',
  last: null, err: '', flow: null, sending: false, stt: {}, stop: true, gq: null, setOpen: null, impOpen: null, tests: false,
  kc: null, // AC-387: C-PROD-1 Keycloak PROD của Project (chỉ dùng ở PROD); null: chưa có
};
const project = () => String(window.JIG_DU_AN || '');
const gd = () => { try { return JSON.parse(window.localStorage.getItem('jig-giao-dien') || '{}') || {}; } catch { return {}; } };
const E = () => JIG.env;
const ek = (e = JIG.env) => (S.C.envs || []).find((x) => String(x).toUpperCase() === String(e).toUpperCase()) || e;
const clone = (x) => JSON.parse(JSON.stringify(x));
const mCls = (m) => 'ap-m-' + esc(String(m).toLowerCase());
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const folderLabel = (t) => String(t || '').split('/').map((x) => x.trim()).filter(Boolean).join(' / ');
const collLabel = (b) => b || 'Unsorted';
// Hàm nền 1.22 của ui/chung.js (const ở script thường nạp trước, nên module thấy qua môi trường toàn cục); không có (test, trang lẻ) thì null
const shared = (name) => ({
  gopTai: typeof gopTai === 'function' ? gopTai : null, gopDs: typeof gopDs === 'function' ? gopDs : null, gopWs: typeof gopWs === 'function' ? gopWs : null, // eslint-disable-line no-undef
  doiDuAn: typeof doiDuAn === 'function' ? doiDuAn : null, daTrang: typeof daTrang === 'function' ? daTrang : null, daTen: typeof daTen === 'function' ? daTen : null, // eslint-disable-line no-undef
})[name] || null;
const appendHtml = (box, h) => { const t = document.createElement('div'); t.innerHTML = String(h); while (t.firstChild) box.append(t.firstChild); };
const cssId = (id) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : String(id));

// ── Dữ liệu ──
const blank = () => ({ id: '', ten: '', pp: 'GET', duong: '', dau: [], than: '', xac_thuc: 'khong', bo: S.cur, thu_muc: '', lay: [], kiem: [], ghi_chu: '' });
const toWork = (r) => ({ ...blank(), ...clone(r || {}), dau: clone((r && r.dau) || []), lay: clone((r && r.lay) || []), kiem: clone((r && r.kiem) || []) });
const keyOf = (w) => JSON.stringify([w.ten, w.pp, w.duong, w.dau, w.than, w.xac_thuc, w.bo, w.thu_muc, w.lay, w.kiem]);
const dirty = () => !!S.work && keyOf(S.work) !== S.base;
const saved = () => S.C.req.find((r) => r.id === S.sel) || null;
const collections = () => { const out = []; S.C.req.forEach((r) => { if (!out.includes(r.bo || '')) out.push(r.bo || ''); }); Object.keys(S.C.bo || {}).forEach((b) => { if (!out.includes(b)) out.push(b); }); return out; };
const reqsOf = (b) => S.C.req.filter((r) => (r.bo || '') === b);
const sameFlow = (r) => S.C.req.filter((q) => (q.bo || '') === (r.bo || '') && (q.thu_muc || '') === (r.thu_muc || ''));
const isGql = (w) => { try { const d = JSON.parse(w.than || ''); return !!d && typeof d === 'object' && !Array.isArray(d) && typeof d.query === 'string' && !!d.query.trim(); } catch { return false; } };
/** Request ghi theo luật của cầu (goi_api.is_read): bản đã lưu dùng cờ của cầu; bản đang sửa đoán như cầu, cầu vẫn là nơi quyết khi gửi. */
const writes = (w) => {
  const s = saved();
  if (s && w === S.work && !dirty()) return !!s.ghi;
  if (READS.includes(w.pp)) return false;
  if (w.pp !== 'POST') return true;
  let q;
  try { const d = JSON.parse(w.than || ''); q = d && d.query; } catch { return true; }
  if (typeof q !== 'string' || !q.trim() || q.includes('{{')) return true;
  const t = q.replace(/"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"/g, '""').replace(/#[^\n]*/g, '');
  return !/^\s*(\{|query\b|fragment\b)/.test(t) || /\b(mutation|subscription)\b/.test(t.replace(/\([^)]*\)/g, ''));
};
const payload = () => {
  const w = S.work;
  return { ...(w.id ? { id: w.id } : {}), ten: w.ten.trim(), pp: w.pp, duong: w.duong.trim(), dau: w.dau.filter(([k]) => String(k).trim()).map(([k, v]) => [String(k).trim(), String(v)]), than: w.than,
    xac_thuc: w.xac_thuc, bo: w.bo.trim(), thu_muc: w.thu_muc.trim(), lay: w.lay.filter((x) => String(x.bien || '').trim()), kiem: w.kiem, ghi_chu: w.ghi_chu || '' };
};
const baseVar = () => ((S.C.bo || {})[S.work ? S.work.bo : ''] || {}).bien_goc || 'baseUrl';

// ── Biến: chỉ tên; value chỉ có cho biến không bí mật của Settings (M-P3) ──
function varInfo(k) {
  const e = ek(), set = (S.C.bien || {})[e] || {}, coll = ((S.C.bo || {})[S.work ? S.work.bo : ''] || {}).bien || [];
  if (k.startsWith('$')) return { ok: DYNAMIC.includes(k), tip: 'Dynamic' };
  if (k === baseVar() && S.C.goc[e]) return { ok: true, tip: S.C.goc[e] };
  const run = (S.V.chay || []).find((x) => x.ten === k);
  if (run) return { ok: true, tip: `Saved by ${run.tu}` };
  if (k in set) return { ok: true, tip: set[k] };
  if ((S.V.secret || []).includes(k)) return { ok: true, tip: 'From the secret file' };
  if (coll.includes(k)) return { ok: true, tip: 'Collection variable' };
  return { ok: false, tip: `Not set in ${E()}` };
}
const hlVars = (s) => esc(s).replace(VAR, (m, k) => { const v = varInfo(k); return `<span class="ap-var ${v.ok ? '' : 'miss'}" data-tip="${esc(v.tip)}">${m}</span>`; });
const hlGql = (s) => esc(s).replace(/\b(query|mutation)\b/g, '<span class="j-k">$1</span>').replace(/(\w+)(\()/g, '<span class="j-f">$1</span>$2').replace(/(&quot;[^&]*&quot;)/g, '<span class="j-s">$1</span>').replace(/\b(\d+)\b/g, '<span class="j-n">$1</span>');
// Tô màu JSON: khoá, chuỗi, số, bool/null (prototype hlJson)
const hlJson = (o) => esc(JSON.stringify(o, null, 2)).replace(/(&quot;(?:[^&]|&(?!quot;))*&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g, (m, s, colon, kw, num) => (s ? `<span class="${colon ? 'j-key' : 'j-s'}">${s}</span>${colon || ''}` : kw ? `<span class="j-k">${kw}</span>` : `<span class="j-n">${num}</span>`));
const parsed = (t) => { if (!/^\s*[[{]/.test(t || '')) return undefined; try { return JSON.parse(t); } catch { return undefined; } };
const pretty = (t) => { const o = parsed(t); return o === undefined ? esc(t) : hlJson(o); };

// ── AC-387: cổng Keycloak PROD ──
const isProd = () => String(E() || '').toUpperCase() === 'PROD';
const usesKc = (rs) => (rs || []).some((r) => r && r.xac_thuc === 'kc');
const reqsById = (ids) => (ids || []).map((id) => S.C.req.find((r) => r.id === id)).filter(Boolean);
/** {on:true} khi env không phải PROD hay không request nào dùng Keycloak; ngược lại JIG.prodGate(S.kc). rs: mảng request (hay bản đang soạn). */
const kcGate = (rs) => (!isProd() || !usesKc(rs) ? { on: true } : JIG.prodGate({ nguon: 'keycloak', ...(S.kc || { trang_thai: 'dang_kiem' }) }, undefined, 'send'));
const kcOff = () => isProd() && !kcGate([{ xac_thuc: 'kc' }]).on;
// thuộc tính tắt (như JIG.prodBtn: disabled, aria-disabled, data-pg-tat, aria-describedby trỏ callout #pg-keycloak)
const kcAttr = (g) => (g.on ? '' : ' disabled aria-disabled="true" data-pg-tat aria-describedby="pg-keycloak"');
const kcSet = (b, g) => { if (!b) return; ['aria-disabled', 'data-pg-tat', 'aria-describedby'].forEach((a) => b.removeAttribute(a)); if (!g.on) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('data-pg-tat', ''); b.setAttribute('aria-describedby', 'pg-keycloak'); } };
/** Callout lý do (chữ thấy được) ở đầu card request khi PROD và Keycloak PROD chưa sẵn sàng mà Project (hay bản đang soạn) có request dùng Keycloak. */
function kcNoteHtml() {
  if (!kcOff() || !(usesKc(S.C.req) || usesKc([S.work]))) return '';
  const g = kcGate([{ xac_thuc: 'kc' }]);
  if (g.tt === 'dang_kiem') return `<div class="callout info pg-note ap-kc" id="pg-keycloak" role="status">${icon('info')}<div>Checking access… Requests that sign in with Keycloak wait for Keycloak PROD.</div></div>`;
  return `<div class="callout err pg-note ap-kc" id="pg-keycloak" role="status">${icon('alert')}<div class="grow"><b>Keycloak PROD</b>: ${esc(g.why)} Requests that sign in with Keycloak are off on PROD; other requests still send.</div>`
    + `<div class="pg-act"><button class="btn sm" type="button" data-kc-edit>Edit login</button><button class="btn ghost sm" type="button" data-kc-again>Check again</button></div></div>`;
}
/** Vẽ lại callout, nút Send, Run folder theo S.kc mà không dựng lại card (không mất con trỏ khi đang gõ). */
function kcPaint() {
  if (!el) return;
  const box = el.querySelector('[data-kcnote]');
  if (box) {
    box.innerHTML = kcNoteHtml();
    box.querySelector('[data-kc-edit]')?.addEventListener('click', () => openSettings({ to: 'keycloak' }));
    box.querySelector('[data-kc-again]')?.addEventListener('click', () => kcLoad(true));
  }
  sendBtn(S.sending);
  drawTree();
}
/** Hỏi cầu C-PROD-1 Keycloak PROD (chỉ ở PROD). lai: Check again (bỏ kết quả cũ). Cầu chỉ gọi Keycloak khi chưa có kết quả hay lai. */
async function kcLoad(lai = false) {
  if (!isProd()) { S.kc = null; return; }
  if (!S.kc || lai) { S.kc = { nguon: 'keycloak', trang_thai: 'dang_kiem' }; kcPaint(); }
  const k = await JIG.post('/api/prod/kiem', { lai: !!lai });
  if (!isProd()) return;
  S.kc = k && k.trang_thai ? k : { nguon: 'keycloak', trang_thai: 'loi', ly_do: (k && k.loi) || 'Jig cannot be reached.' };
  kcPaint();
}
const kcTake = (k) => { if (k && k.kc && k.kc.trang_thai && isProd()) { S.kc = k.kc; kcPaint(); } };
/** #api/keycloak (Setup › Edit login): mở ngăn kéo tại Keycloak một lần, rồi bỏ đoạn sau / để mở lại màn không bật ngăn kéo nữa. */
function kcHash() {
  let base = '';
  try { base = String((window.top || window).location.hash || '').slice(1).split('/')[0]; } catch { return; }
  if (base !== 'api' || JIG.sub() !== 'keycloak') return;
  JIG.setSub('');
  openSettings({ to: 'keycloak' });
}

async function loadVars() {
  const e = E(), k = await JIG.get('/api/bien?env=' + encodeURIComponent(ek(e)));
  if (e !== E() || !k || k.loi) return;
  S.V = { ten: k.ten || [], secret: k.secret || [], chay: k.chay || [] };
  if (el && !el.querySelector('[data-req]')?.contains(document.activeElement)) drawReq();
}

// ── Dựng màn ──
function render(host, ctx) {
  el = host; ctxEnvs = JIG.withProd(ctx.envs || [], true); // AC-415 (D-80): màn API luôn có PROD, đúng một lần, ở cuối
  if (!themeOn) { themeOn = true; window.addEventListener('jig-theme', relogo); }
  S.cur = JIG.store.get('api-bo-' + project(), '');
  const side = gd().ben === 'phai' ? 'right' : 'left';
  host.innerHTML = String(JIG.pageHead({ brandName: 'postman', title: 'API', sub: esc(subLine()), actions: html`<button class="btn" data-import>${icon('download')}Import collection</button>` }))
    + `<div class="toolbar" data-envbar></div><div class="ap-grid ${side === 'right' ? 'flip' : ''}"><aside class="card ap-coll"><div class="ap-coll-h" data-collh></div><div class="ap-search"><input class="input" placeholder="Filter requests" data-q></div><div class="ap-tree" data-tree></div></aside><section class="ap-main"><div class="card ap-req" data-req></div><div class="card ap-res" data-res></div></section></div>`;
  host.querySelector('[data-envbar]').append(JIG.envTabs({ envs: ctxEnvs, prod: true, onChange: () => { S.last = null; S.err = ''; S.flow = null; S.kc = null; drawReq(); drawRes(); loadVars(); kcLoad(); }, busy: envBusy }));
  projectBar(host.querySelector('[data-envbar]'));
  const q = host.querySelector('[data-q]');
  q.oninput = drawTree;
  q.onkeydown = (e) => { if (e.key === 'Escape' && q.value) { e.stopPropagation(); q.value = ''; drawTree(); } };
  host.querySelector('[data-import]').onclick = openImport;
  S.work = blank(); S.base = keyOf(S.work);
  drawColl(); drawTree(); drawReq(); drawRes();
  hashListen();
  return load().then(kcHash);
}
// AC-387: shell không dựng lại màn khi chỉ đổi đoạn sau / của hash: nghe hashchange của top lúc màn đang sống, gỡ khi trang rời
let hashOn = null;
function hashListen() {
  const t = window.top || window;
  if (hashOn || !t || typeof t.addEventListener !== 'function') return;
  hashOn = () => kcHash();
  try { t.addEventListener('hashchange', hashOn); } catch { hashOn = null; return; }
  if (typeof window.addEventListener === 'function') window.addEventListener('pagehide', () => { try { t.removeEventListener('hashchange', hashOn); } catch { /* bỏ qua */ } hashOn = null; }, { once: true });
}

// D-61 (FR-101 1.22, Q-M4): mở màn (shell gọi khiMo → show) khi env chung không có ở Project này (PROD chọn ở cửa sổ này, env của Project
// trước trong workspace): giữ env đang xem (JIG.envTabs bỏ qua env lạ), không viền đỏ, và nói rõ bằng toast info câu 1.22 «No PROD here. Showing UAT.».
// Env chung đọc qua cầu nối env của ui/chung.js (JIG_CU.envNho, như mount của ui/jig.js); không gán tên toàn cục (ranh giới AC-313).
// Prototype không vẽ (prototype đổi im lặng về env đầu). can_len_ui: đưa vào JIG.envTabs (nhanEnv) cho mọi màn có thanh env.
function noEnvNote() {
  let e = null;
  try { e = window.JIG_CU && window.JIG_CU.envNho ? window.JIG_CU.envNho() : null; } catch { return; }
  const up = String(e || '').toUpperCase();
  if (up && !ctxEnvs.some((x) => String(x).toUpperCase() === up)) JIG.toast(`No ${esc(up)} here. Showing ${esc(E())}.`, 'info');
}
const subLine = () => (S.C.req.length ? `Send requests from the ${collLabel(S.cur)} Postman collection with the env's own variables.` : 'Send requests from a Postman collection with the env\'s own variables.');
const envBusy = () => (S.sending ? 'A request is still being sent' : S.flow && S.flow.running ? `Flow ${S.flow.name} is still running` : '');

async function load(keep) {
  const k = await JIG.get('/api/trang');
  S.loaded = true;
  if (!k || k.loi) { S.loi = (k && k.loi) || 'Jig cannot be reached.'; drawTree(); return; }
  S.loi = ''; S.C = k;
  const cs = collections();
  if (!cs.includes(S.cur)) S.cur = cs[0] || '';
  if (isProd()) kcLoad();
  if (keep && S.sel && saved()) { refresh(); return loadVars(); }
  const want = S.C.req.find((r) => r.id === JIG.store.get('api-' + project())) || reqsOf(S.cur)[0] || null;
  select(want);
  return loadVars();
}

/** Chọn request (prototype: đặt sel, lưu, xoá response, vẽ lại; tab đang mở được giữ). r null: request mới. */
function select(r) {
  S.sel = r ? r.id : null;
  if (r) { S.cur = r.bo || ''; JIG.store.set('api-' + project(), r.id); JIG.store.set('api-bo-' + project(), S.cur); }
  S.work = r ? toWork(r) : blank(); S.base = keyOf(S.work); S.gq = null;
  S.last = null; S.err = ''; S.tests = false; if (!(S.flow && S.flow.running)) S.flow = null;
  if (S.tab === 'notes' && !S.work.ghi_chu) S.tab = 'body';
  refresh();
}
function refresh() { const p = el && el.querySelector('.page-head p'); if (p) p.textContent = subLine(); drawColl(); drawTree(); drawReq(); drawRes(); }

// ── Cột collection ──
// Đầu cột như prototype (logo, tên collection, số request); cả cụm tên và số là một nút không lớp riêng mở menu của màn (D-19: chức năng 1.22 vào mục menu)
function drawColl() {
  const box = el.querySelector('[data-collh]'), n = S.C.req.length ? reqsOf(S.cur).length : 0;
  box.innerHTML = `${logo(18)}<button type="button" data-colls aria-haspopup="menu"><b>${esc(S.C.req.length || collections().length ? collLabel(S.cur) : 'Requests')}</b><span class="faint">${n}</span></button>`;
  const cb = box.querySelector('[data-colls]');
  cb.onclick = () => menu(cb);
}

/** Menu của màn (popover `.ag-menu` của prototype argo.js): collection, request đang chọn, API settings. */
function menu(anchor) {
  const cs = collections(), n = reqsOf(S.cur).length, r = saved(), item = (act, ic, label, on = true, tip = '', g = { on: true }) => `<button data-act="${act}" ${on && g.on ? '' : 'disabled'}${kcAttr(g)} ${tip ? `data-tip="${esc(tip)}"` : ''}>${icon(ic)}<span>${esc(label)}</span></button>${g.on ? '' : `<small class="pg-why ap-why">${esc(g.why)}</small>`}`;
  const gRun = kcGate(reqsOf(S.cur)), gFlow = r ? kcGate(sameFlow(r).slice(0, sameFlow(r).findIndex((q) => q.id === r.id) + 1)) : { on: true }; // AC-387
  const body = `<div class="ag-menu">${cs.map((b, i) => `<button data-act="bo:${i}">${icon(b === S.cur ? 'check' : 'folder')}<span>${esc(collLabel(b))}</span><span class="faint">${reqsOf(b).length}</span></button>`).join('')}${cs.length ? '<hr>' : ''}`
    + item('run', 'play', 'Run collection', !!n, '', gRun) + item('new', 'plus', 'New request') + item('import', 'download', 'Import collection') + item('del', 'trash', 'Delete collection…', !!(S.cur && n)) + '<hr>'
    + item('save', 'check', 'Save request', dirty()) + item('rename', 'pencil', 'Rename or move…', !!r) + item('flow', 'activity', 'Run flow to here', !!r, FLOW_TIP, gFlow)
    + item('tests', 'log', 'Checks and saved values') + item('del-req', 'trash', 'Delete request…', !!r) + '<hr>'
    + item('settings', 'gear', 'API settings…') + '</div>';
  JIG.popover(anchor, body, { width: 260, onClick: (act) => {
    if (act.startsWith('bo:')) { const b = cs[+act.slice(3)]; S.cur = b; JIG.store.set('api-bo-' + project(), b); const q = reqsOf(b)[0]; if (q) select(q); else refresh(); }
    if (act === 'run') { const rs = reqsOf(S.cur); runFlow(rs.map((q) => q.id), collLabel(S.cur), true); }
    if (act === 'new') { select(null); el.querySelector('[data-path]')?.focus(); }
    if (act === 'import') openImport();
    if (act === 'del') deleteColl(S.cur);
    if (act === 'save') saveReq();
    if (act === 'rename') saveReq(true);
    if (act === 'flow') flowToHere();
    if (act === 'tests') { S.tests = true; S.tab = 'tests'; drawReq(); }
    if (act === 'del-req') deleteReq();
    if (act === 'settings') openSettings();
  } });
}

async function deleteColl(b) {
  const n = reqsOf(b).length;
  const ok = await JIG.confirm({ title: 'Delete collection', body: html`<p>Delete the collection "${b}" and its ${n} requests from Jig?</p>`, confirm: 'Delete', danger: true });
  if (!ok) return;
  const k = await JIG.post('/api/bo/xoa', { bo: b });
  if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
  S.C = k; S.cur = collections()[0] || '';
  if (!saved()) select(reqsOf(S.cur)[0] || null); else refresh();
}

// ── Cây ──
const closedKey = () => 'api-dong-' + project();
const closed = () => new Set(JIG.store.get(closedKey(), []));
const fKey = (b, t) => b + '\u0001' + t;

function drawTree() {
  const box = el.querySelector('[data-tree]');
  if (!S.loaded) { box.innerHTML = '<div style="padding:var(--s-4)"><div class="skel" style="width:70%"></div><div class="skel" style="width:50%;margin-top:10px"></div><div class="skel" style="width:60%;margin-top:10px"></div></div>'; return; }
  if (S.loi) { box.innerHTML = `<div class="empty">${icon('alert')}<span>${esc(S.loi)}</span></div>`; return; }
  if (!S.C.req.length) {
    box.innerHTML = `<div class="empty">${icon('download')}<span>No requests yet. Import a Postman collection, or write one on the right and click Save.</span><button class="btn sm" data-imp2>Import…</button></div>`;
    box.querySelector('[data-imp2]').onclick = openImport; return;
  }
  const q = (el.querySelector('[data-q]').value || '').trim().toLowerCase(), shut = closed();
  const match = (r) => !q || [r.ten, r.pp, r.duong, r.bo, r.thu_muc, r.gql ? 'GQL' : ''].join(' ').toLowerCase().includes(q);
  const rows = (q ? S.C.req : reqsOf(S.cur)).filter(match);
  const groups = [];
  rows.forEach((r) => { const k = fKey(r.bo || '', r.thu_muc || ''); let g = groups.find((x) => x.k === k); if (!g) { g = { k, b: r.bo || '', t: r.thu_muc || '', r: [] }; groups.push(g); } g.r.push(r); });
  const row = (r) => `<button class="ap-r ${r.id === S.sel ? 'on' : ''}" data-r="${esc(r.id)}"><span class="ap-m ${mCls(r.pp)}">${r.gql ? 'GQL' : esc(r.pp)}</span><span class="ap-rn">${esc(r.ten)}</span>${r.ghi ? '<span class="ap-w" data-tip="Writes data">W</span>' : ''}<span class="ap-st" data-st="${esc(r.id)}">${stDot(r.id)}</span></button>`;
  box.innerHTML = groups.map((g) => {
    const label = (g.b !== S.cur ? collLabel(g.b) + (g.t ? ' / ' : '') : '') + folderLabel(g.t);
    if (!g.t && g.b === S.cur) return `<div>${g.r.map(row).join('')}</div>`; // request ngay trong collection (1.22), không có thư mục
    const o = !!q || !shut.has(g.k), gr = kcGate(S.C.req.filter((r) => fKey(r.bo || '', r.thu_muc || '') === g.k)); // AC-387: cả thư mục, như lúc chạy
    return `<div class="ap-folder"><button class="ap-f ${o ? 'open' : ''}" data-f="${esc(g.k)}"><span class="ap-car">${icon('right')}</span>${icon('folder')}<span>${esc(label)}</span></button><button class="ap-run" data-run="${esc(g.k)}" data-tip="Run folder" aria-label="Run folder ${esc(label)}"${kcAttr(gr)}>${icon('play')}</button><div class="ap-kids ${o ? 'open' : ''}"><div>${g.r.map(row).join('')}</div></div></div>`;
  }).join('') || `<div class="empty">${icon('search')}<span>No request matches</span><button class="btn sm" data-clear-q>Clear search</button></div>`; // F1 #26: nút Clear search của 1.22 (FR-110)
  box.querySelector('[data-clear-q]')?.addEventListener('click', () => { const i = el.querySelector('[data-q]'); i.value = ''; drawTree(); i.focus(); });
  box.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => {
    const k = b.dataset.f, s = closed(); s.has(k) ? s.delete(k) : s.add(k); JIG.store.set(closedKey(), [...s]); // F1 #18: nhớ nhóm đang đóng
    b.classList.toggle('open'); b.parentNode.querySelector('.ap-kids').classList.toggle('open');
  });
  box.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { const r = S.C.req.find((x) => x.id === b.dataset.r); if (r) select(r); });
  // chuột phải trên request: chọn rồi mở menu của màn ngay cạnh hàng đó (Run flow to here, Rename or move…, Delete request…)
  box.querySelectorAll('[data-r]').forEach((b) => b.oncontextmenu = (e) => {
    e.preventDefault(); const r = S.C.req.find((x) => x.id === b.dataset.r); if (!r) return;
    if (r.id !== S.sel) select(r);
    menu(el.querySelector(`[data-r="${cssId(r.id)}"]`) || b);
  });
  box.querySelectorAll('[data-run]').forEach((b) => b.onclick = (e) => {
    e.stopPropagation(); const g = groups.find((x) => x.k === b.dataset.run); if (!g) return;
    const all = S.C.req.filter((r) => fKey(r.bo || '', r.thu_muc || '') === g.k);
    runFlow(all.map((r) => r.id), folderLabel(g.t) || collLabel(g.b), true);
  });
}
const stDot = (id) => { const s = S.stt[id]; return !s ? '' : s === 'spin' ? '<span class="spin"></span>' : `<span class="dot ${s}"></span>`; };
const setSt = (id, s) => { S.stt[id] = s; const x = el && el.querySelector(`[data-st="${cssId(id)}"]`); if (x) x.innerHTML = stDot(id); };

// ── Card request ──
// Như prototype: thanh URL (method, URL tô biến, Send), dòng resolved, tab Body/Query · Headers · Variables. Thêm (F1, L2): nút Save chỉ khi có
// thay đổi chưa lưu (cả request mới đã gõ); tab Tests khi request có quy tắc (hay chọn Checks and saved values ở menu); tab Notes khi bản nhập có ghi chú.
const showSave = () => dirty(); // request mới chưa gõ gì thì chưa có gì để lưu
const touched = () => { const b = el && el.querySelector('[data-save]'); if (!b) return; if (showSave()) b.removeAttribute('hidden'); else b.setAttribute('hidden', ''); };
const resolvedHtml = () => {
  const base = S.C.goc[ek()], w = writes(S.work);
  return `${icon('right')}${base ? esc(base + S.work.duong) : `No base URL for ${esc(E())}. Set it in <button type="button" data-open-set>Settings</button>.`}`
    + (w ? `<span class="badge warn">${icon('lock')}${isProd() ? 'Writes data · asks you to type PROD and your code' : HIGH.has(E()) ? `Writes data · asks you to type ${esc(E())}` : 'Writes data · asks for your code'}</span>` : '');
};
function drawReq() {
  const box = el.querySelector('[data-req]'), r = S.work, gql = isGql(r);
  const heads = r.dau.filter(([k]) => String(k).trim()).length, rules = r.kiem.length + r.lay.length;
  box.innerHTML = `<div data-kcnote>${kcNoteHtml()}</div><div class="ap-urlbar"><span class="ap-m big ${mCls(r.pp)}" data-mbox>${esc(r.pp)}<select data-m aria-label="Method">${METHODS.map((m) => `<option${m === r.pp ? ' selected' : ''}>${m}</option>`).join('')}</select></span><div class="ap-url mono"><span>${hlVars(`{{${baseVar()}}}`)}</span><span data-path contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-labelledby="ap-path-l" data-ph="/path?query={{NAME}}">${hlVars(r.duong)}</span></div><span id="ap-path-l" hidden>Path</span><button class="btn primary ap-send" data-send>${icon('play')}Send<kbd>⌘↵</kbd></button>`
    + `<button class="btn ap-save" data-save ${showSave() ? '' : 'hidden'}>Save</button></div>
      <div class="ap-resolved mono faint">${resolvedHtml()}</div>
      <div class="ap-rtabs"></div><div class="ap-rbody" data-rbody></div>`;
  const items = [{ id: 'body', label: gql ? 'Query' : 'Body' }, { id: 'headers', label: html`Headers <span class="faint">${heads}</span>` }, { id: 'vars', label: html`Variables <span class="faint">${E()}</span>` },
    ...(rules || S.tests || S.tab === 'tests' ? [{ id: 'tests', label: html`Tests <span class="faint">${rules}</span>` }] : []), ...(r.ghi_chu ? [{ id: 'notes', label: 'Notes' }] : [])];
  if (!items.some((t) => t.id === S.tab)) S.tab = 'body';
  const t = JIG.tabs(items, { active: S.tab, onChange: (id) => { S.tab = id; body(); } });
  box.querySelector('.ap-rtabs').append(t.el);
  const body = () => drawTab(box.querySelector('[data-rbody]'));
  body();
  const sel = box.querySelector('[data-m]');
  sel.onchange = () => { S.work.pp = sel.value; drawReq(); };
  const path = box.querySelector('[data-path]');
  path.oninput = () => { S.work.duong = path.textContent.replace(/[\r\n]+/g, ''); resolved(); touched(); };
  path.onblur = () => { if (path.innerHTML !== hlVars(S.work.duong)) path.innerHTML = hlVars(S.work.duong); }; // tô lại biến khi rời ô (gõ không mất con trỏ)
  path.onkeydown = (e) => { if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) e.preventDefault(); }; // F1 #29
  box.querySelector('[data-send]').onclick = () => send();
  box.querySelector('[data-save]').onclick = () => saveReq();
  box.querySelector('[data-kc-edit]')?.addEventListener('click', () => openSettings({ to: 'keycloak' }));
  box.querySelector('[data-kc-again]')?.addEventListener('click', () => kcLoad(true));
  setLink(box);
  box.onkeydown = (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); if (!S.sending) send(); } };
  // vẽ lại card khi đang gửi (biến của env về sau khi đã bấm Send, loadVars): nút giữ Sending… và khoá như prototype (e2e_api_midnight_wk bắt được)
  sendBtn(S.sending); // AC-387: cũng tắt Send khi Keycloak PROD chưa sẵn sàng
}
// F1 #13: thiếu base URL thì câu 1.22 ở dòng resolved; chữ Settings mở ngăn kéo API settings
const setLink = (box) => { const b = box.querySelector('[data-open-set]'); if (b) b.onclick = openSettings; };

function resolved() {
  const x = el.querySelector('.ap-resolved'); if (!x) return;
  x.innerHTML = resolvedHtml(); setLink(x); touched();
}
const tabCount = (id, n) => { const b = el.querySelector(`.ap-rtabs [data-id="${id}"] .faint`); if (b) b.textContent = String(n); touched(); };

function drawTab(b) {
  const r = S.work, tab = S.tab;
  b.oninput = b.onchange = b.onclick = null; // tab Tests gắn ở thân chung: đổi tab thì gỡ, kẻo sửa header xoá mất quy tắc
  if (tab === 'body') {
    if (READS.includes(r.pp)) { b.innerHTML = `<div class="ap-none faint">${esc(r.pp)} request has no body.</div>`; return; }
    if (isGql(r)) {
      const d = JSON.parse(r.than), rest = { ...d }; delete rest.query;
      S.gq = { q: d.query, rest: Object.keys(rest).length ? JSON.stringify(rest, null, 2) : '' };
      b.innerHTML = `<pre class="ap-code" contenteditable="plaintext-only" spellcheck="false" data-gq>${hlGql(S.gq.q)}</pre>${S.gq.rest ? `<pre class="ap-code" contenteditable="plaintext-only" spellcheck="false" data-gr>${hlVars(S.gq.rest)}</pre>` : ''}`;
      const q = b.querySelector('[data-gq]'), g = b.querySelector('[data-gr]');
      const upd = () => { S.gq.q = q.textContent; if (g) S.gq.rest = g.textContent; let rest2 = {}; try { rest2 = S.gq.rest.trim() ? JSON.parse(S.gq.rest) : {}; } catch { S.gq.bad = true; return; } S.gq.bad = false; S.work.than = JSON.stringify({ query: S.gq.q, ...rest2 }, null, 2); resolved(); };
      q.oninput = upd; if (g) g.oninput = upd;
      return;
    }
    S.gq = null;
    const edit = () => {
      b.innerHTML = `<pre class="ap-code" contenteditable="plaintext-only" spellcheck="false" data-body data-ph="{&quot;name&quot;: &quot;{{NAME}}&quot;}">${hlVars(r.than)}</pre>`;
      const p = b.querySelector('[data-body]');
      p.oninput = () => { S.work.than = p.textContent; resolved(); };
      return p;
    };
    if (r.than) { edit(); return; }
    // Prototype: request không có thân hiện `${M} request has no body.` (cả DELETE). 1.22 cho viết thân với mọi method trừ GET, HEAD (F1 #8):
    // bấm vào câu đó (hay gõ khi nó đang focus) thì thành ô soạn thân.
    b.innerHTML = `<div class="ap-none faint" data-addbody tabindex="0">${esc(r.pp)} request has no body.</div>`;
    const n = b.querySelector('[data-addbody]'), open = () => edit().focus();
    n.onclick = open;
    n.onkeydown = (e) => { if (e.key === 'Enter' || (e.key && e.key.length === 1 && !e.metaKey && !e.ctrlKey)) { if (e.key === 'Enter') e.preventDefault(); open(); } };
    return;
  }
  if (tab === 'headers') {
    const pair = (k, v, i) => `<span class="mono" contenteditable="plaintext-only" spellcheck="false" data-hk="${i}" data-ph="Accept">${esc(k)}</span><span class="mono" contenteditable="plaintext-only" spellcheck="false" data-hv="${i}" data-ph="application/json">${hlVars(v)}</span>`;
    b.innerHTML = `<div class="ap-kv" data-heads>${r.dau.map(([k, v], i) => pair(k, v, i)).join('')}${pair('', '', r.dau.length)}</div>`
      + `<p class="faint ap-note">${icon('key')}Sign-in <select class="select" data-auth aria-label="Sign-in"><option value="khong"${r.xac_thuc === 'kc' ? '' : ' selected'}>None</option><option value="kc"${r.xac_thuc === 'kc' ? ' selected' : ''}>Keycloak token for the environment</option></select></p>`;
    const kv = b.querySelector('[data-heads]');
    kv.oninput = () => {
      const ks = [...kv.querySelectorAll('[data-hk]')], vs = [...kv.querySelectorAll('[data-hv]')];
      S.work.dau = ks.map((k, i) => [k.textContent.replace(/[\r\n]+/g, ''), (vs[i] ? vs[i].textContent : '').replace(/[\r\n]+/g, '')]).filter(([k, v]) => k.trim() || v.trim());
      const lastK = ks[ks.length - 1], lastV = vs[vs.length - 1];
      if (lastK && (lastK.textContent || (lastV && lastV.textContent))) appendHtml(kv, pair('', '', ks.length));
      tabCount('headers', S.work.dau.filter(([k]) => k.trim()).length);
    };
    kv.onkeydown = (e) => { if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) e.preventDefault(); };
    b.querySelector('[data-auth]').onchange = (e) => { S.work.xac_thuc = e.target.value; touched(); kcPaint(); };
    return;
  }
  if (tab === 'vars') { drawVars(b); return; }
  if (tab === 'tests') { drawRules(b); return; }
  if (tab === 'notes') { b.innerHTML = `<pre class="ap-code">${esc(r.ghi_chu)}</pre><p class="faint ap-note">${icon('info')}Notes from import</p>`; }
}

function drawVars(b) {
  const e = ek(), set = (S.C.bien || {})[e] || {}, coll = ((S.C.bo || {})[S.work.bo] || {}).bien || [], base = S.C.goc[e];
  const kv = (k, v, cls = '') => `<span class="mono ap-var">{{${esc(k)}}}</span><span class="mono ${cls}">${esc(v)}</span>`;
  const head = (t, extra = '') => `<div class="ap-kv-h">${esc(t)}${extra}</div>`;
  let h = kv(baseVar(), base || `Not set in ${E()}`, base ? '' : 'faint');
  if ((S.V.chay || []).length) h += head(`Saved by requests on ${E()} (values hidden):`, '<button class="btn sm ghost" data-clear>Clear saved values</button>') + S.V.chay.map((x) => kv(x.ten, `from ${x.tu}`, 'faint')).join('');
  const names = Object.keys(set);
  if (names.length) h += head(`Variables of ${E()}:`) + names.map((k) => kv(k, set[k], set[k] === '(hidden)' ? 'faint' : '')).join('');
  if (coll.length) h += head('Collection variables:') + coll.map((k) => kv(k, '', 'faint')).join('');
  if ((S.V.secret || []).length) h += head(`From the secret file of ${E()} (names only):`) + S.V.secret.map((k) => kv(k, '', 'faint')).join('');
  if (!names.length && !coll.length && !(S.V.secret || []).length && !(S.V.chay || []).length) h += head(`No variables yet for ${E()}. Add them in Settings, import a Postman environment, or fetch the secret file in Secrets.`);
  h += head('Dynamic') + DYNAMIC.map((k) => kv(k, 'Dynamic', 'faint')).join('');
  b.innerHTML = `<div class="ap-kv">${h}</div><p class="faint ap-note">${icon('lock')}Secrets come from AWS for ${esc(E())}, never from the collection file.</p>`;
  const c = b.querySelector('[data-clear]');
  if (c) c.onclick = async () => { await JIG.post('/api/chay/xoa', { env: e }); await loadVars(); };
}

function drawRules(b) {
  const opt = (ds, v) => ds.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const check = (x) => `<div class="ap-rule" data-check><select class="select" data-x="loai" aria-label="Check">${opt(CHECK_KIND, x.loai || 'status')}</select><input class="input" data-x="duong" placeholder="data.id" aria-label="Path or header" spellcheck="false"><select class="select" data-x="ss" aria-label="Comparison">${opt(CHECK_CMP, x.ss || 'bang')}</select><input class="input" data-x="gt" placeholder="200" aria-label="Expected value" spellcheck="false"><button class="btn sm ghost icon" data-del aria-label="Remove">${icon('x')}</button></div>`;
  const take = (x) => `<div class="ap-rule" data-take><input class="input" data-x="bien" placeholder="variable" aria-label="Variable name" spellcheck="false"><select class="select" data-x="tu" aria-label="Save from">${opt(TAKE_FROM, x.tu || 'json')}</select><input class="input" data-x="duong" placeholder="data.token" aria-label="Path or header" spellcheck="false"><button class="btn sm ghost icon" data-del aria-label="Remove">${icon('x')}</button></div>`;
  b.innerHTML = `<div class="ap-rules" data-checks><div class="ap-rules-h"><b>Checks</b><button class="btn sm ghost" data-add="check">${icon('plus')}Add</button></div>${S.work.kiem.map(check).join('')}</div>`
    + `<div class="ap-rules" data-takes><div class="ap-rules-h"><b>Save from response</b><span class="faint">for the next requests in the flow</span><button class="btn sm ghost" data-add="take">${icon('plus')}Add</button></div>${S.work.lay.map(take).join('')}</div>`;
  const fill = () => {
    b.querySelectorAll('[data-check]').forEach((h, i) => { const x = S.work.kiem[i] || {}; h.querySelector('[data-x="duong"]').value = x.duong || ''; h.querySelector('[data-x="gt"]').value = x.gt ?? ''; });
    b.querySelectorAll('[data-take]').forEach((h, i) => { const x = S.work.lay[i] || {}; h.querySelector('[data-x="bien"]').value = x.bien || ''; h.querySelector('[data-x="duong"]').value = x.duong || ''; });
    show();
  };
  const show = () => {
    b.querySelectorAll('[data-check]').forEach((h) => { const l = h.querySelector('[data-x="loai"]').value, s = h.querySelector('[data-x="ss"]').value; h.querySelector('[data-x="duong"]').hidden = ['status', 'than'].includes(l); h.querySelector('[data-x="gt"]').hidden = ['co', 'vang'].includes(s); });
    b.querySelectorAll('[data-take]').forEach((h) => { h.querySelector('[data-x="duong"]').hidden = h.querySelector('[data-x="tu"]').value === 'status'; });
  };
  const read = () => {
    S.work.kiem = [...b.querySelectorAll('[data-check]')].map((h) => ({ loai: h.querySelector('[data-x="loai"]').value, duong: h.querySelector('[data-x="duong"]').value.trim(), ss: h.querySelector('[data-x="ss"]').value, gt: h.querySelector('[data-x="gt"]').value }));
    S.work.lay = [...b.querySelectorAll('[data-take]')].map((h) => ({ bien: h.querySelector('[data-x="bien"]').value.trim(), tu: h.querySelector('[data-x="tu"]').value, duong: h.querySelector('[data-x="duong"]').value.trim() }));
    tabCount('tests', S.work.kiem.length + S.work.lay.length); show();
  };
  fill();
  b.oninput = read; b.onchange = read;
  b.onclick = (e) => {
    const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]');
    if (a) { if (a.dataset.add === 'check') S.work.kiem.push({ loai: 'status', duong: '', ss: 'bang', gt: '200' }); else S.work.lay.push({ bien: '', tu: 'json', duong: '' }); drawRules(b); tabCount('tests', S.work.kiem.length + S.work.lay.length); }
    if (d) { d.closest('.ap-rule').remove(); read(); }
  };
}

// ── Lưu, xoá request ──
/** F1 #4: tên, Collection, Folder hỏi trong hộp (component modal, field, input của prototype) khi lưu request mới hay khi Rename or move…
 *  → Promise<{ten, bo, thu_muc}|null>. Enter trong ô bấm Save (F1 #29: không có form để submit nhầm). */
function nameBox(title) {
  const w = S.work, f = (k, id, label, ph = '') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" data-k="${k}" ${ph ? `placeholder="${ph}"` : ''} autocomplete="off" spellcheck="false"></div>`;
  let out = null;
  return JIG.modal({
    title,
    body: `<div class="ap-save-f">${f('ten', 'ap-ten', 'Request name')}${f('bo', 'ap-bo', 'Collection')}${f('thu_muc', 'ap-tm', 'Folder', 'for example Login/Admin')}</div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save', kind: 'primary', value: 1 }],
    onMount(m) {
      const ins = [...m.querySelectorAll('[data-k]')], b = [...m.querySelectorAll('.modal-foot .btn')].pop();
      const ok = () => { out = Object.fromEntries(ins.map((i) => [i.dataset.k, i.value])); b.disabled = !out.ten.trim(); };
      ins.forEach((i) => { i.value = w[i.dataset.k] || ''; i.oninput = ok; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!b.disabled) b.click(); } }; });
      ok(); setTimeout(() => ins[0].focus(), 40);
    },
  }).then((v) => (v ? out : null));
}

/** Lưu request đang soạn. ask: hỏi tên, Collection, Folder (Rename or move…); request mới hay chưa có tên thì luôn hỏi. */
async function saveReq(ask) {
  if (S.gq && S.gq.bad) { JIG.toast('The GraphQL variables are not valid JSON.', 'err'); return; }
  if (ask || !saved() || !S.work.ten.trim()) {
    const v = await nameBox(saved() ? 'Rename or move request' : 'Save request');
    if (!v) return;
    Object.assign(S.work, v);
  }
  const k = await JIG.post('/api/req/luu', { req: payload() });
  if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
  S.C = k; S.sel = k.vua_luu.id; S.cur = k.vua_luu.bo || '';
  JIG.store.set('api-' + project(), S.sel); JIG.store.set('api-bo-' + project(), S.cur);
  S.work = toWork(saved()); S.base = keyOf(S.work);
  JIG.toast('Saved.', 'ok');
  refresh();
}

async function deleteReq() {
  const r = saved(); if (!r) return;
  const ok = await JIG.confirm({ title: 'Delete request', body: html`<p>Delete the saved request "${r.ten}"?</p>`, confirm: 'Delete', danger: true });
  if (!ok) return;
  const k = await JIG.post('/api/req/xoa', { id: r.id });
  if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
  S.C = k; if (!collections().includes(S.cur)) S.cur = collections()[0] || '';
  select(reqsOf(S.cur)[0] || null);
}

// ── Xác nhận ghi (Q-M2, FR-171): PREPROD gõ tên env; env khác nhập mã. AC-388 (FR-239): PROD gõ PROD kèm mã (JIG.guard: ô env, ô mã, Touch ID,
// callout PRODUCTION); cầu đang nhớ mã thì ô mã không bắt buộc. Luồng ở PROD: hộp liệt kê đủ bước (opts.steps), nút «Run n steps». ──
// F1 #23 (L2): dòng Project chỉ khi workspace có hơn một Project (gopDs); workspace một Project như prototype thì hộp không có dòng này
const projLine = () => { const ds = shared('gopDs'), t = shared('daTen'), d = shared('daTrang'); try { return ds && ds() && t && d ? html`<p class="ap-proj-l">Project: <b>${t(d())}</b></p>` : ''; } catch { return ''; } };
/** AC-388: danh sách bước của luồng cho hộp xác nhận ở PROD (chỉ mẫu, cầu trả buoc_ke). */
const stepsHtml = (ke) => `<ol class="ap-flow-ke">${(ke || []).map((b) => `<li><span class="ap-m ${mCls(b.pp)}">${esc(b.pp)}</span><span class="ap-step-n">${esc(b.ten)}</span>`
  + `<span class="mono faint">${esc(b.mau)}</span>${b.ghi ? '<span class="ap-w" data-tip="Writes data">W</span>' : ''}${b.them ? '<span class="faint">added by Jig</span>' : ''}</li>`).join('')}</ol>`;
async function guard(name, opts = {}) {
  const e = E();
  if (String(e).toUpperCase() === 'PROD') {
    const mem = await JIG.get('/ma/nho'), nho = !!(mem && mem.nho), flow = !!opts.steps;
    const what = flow ? html`<p><b>${name}</b> runs these steps on <b>PROD</b>, in order. Type PROD and your code to run them.</p>`
      : html`<p><b>${name}</b> changes data on <b>PROD</b>. Type PROD and your code to send.</p>`;
    const out = await JIG.guard({
      title: flow ? 'Run a flow on PROD?' : 'Send a write request to PROD?', env: 'PROD', code: nho ? 'optional' : true, prod: 'API PROD', confirm: opts.confirm || 'Send',
      body: String(projLine()) + String(what) + (opts.steps || '') + (nho ? `<p class="faint">Code remembered until ${esc(mem.luc || '')}. Leave it empty to use it.</p>` : ''),
    });
    return out ? { env: out.env, code: out.code } : null;
  }
  if (HIGH.has(e)) {
    const ok = await JIG.confirm({ title: `Send a write request to ${e}?`, danger: true, body: html`${projLine()}<p><b>${name}</b> changes data on <b>${e}</b>. Type the env name to send.</p>`, confirm: 'Send', typeToConfirm: e });
    return ok ? { env: e, code: '' } : null;
  }
  const mem = await JIG.get('/ma/nho');
  let nho = !!(mem && mem.nho);
  let code = '';
  const v = await JIG.modal({
    title: 'Confirmation code',
    body: html`${projLine()}<p><b>${name}</b> writes data on ${e}. Type your confirmation code.</p><div class="field" style="margin-top:12px"><input class="input" type="password" data-code autocomplete="off" placeholder="Your code">${nho ? html`<small>Code remembered until ${mem.luc}. Leave it empty to use it.</small>` : ''}</div>`,
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Send', kind: 'primary', value: 1 }],
    onMount(m) {
      const i = m.querySelector('[data-code]'), b = [...m.querySelectorAll('.modal-foot .btn')].pop();
      b.disabled = !nho; i.oninput = () => { code = i.value; b.disabled = !nho && i.value.length < 4; };
      setTimeout(() => i.focus(), 40); i.onkeydown = (ev) => ev.key === 'Enter' && !b.disabled && b.click();
      // D-21, D-51 (FR-102): app Mac có Touch ID thì nút Use Touch ID dưới ô mã, qua JIG.touchIdNut của ui/jig.js (cùng khuôn với JIG.guard). Đang nhớ mã
      // thì không có nút (như JIG.guard). Qua thì cầu nhớ mã (FR-88): ô mã không bắt buộc, Send gửi mã rỗng. Huỷ hay hỏng: gõ mã như cũ. Trình duyệt
      // thường không có handler: hộp đúng khuôn prototype.
      if (!nho) JIG.touchIdNut(i, `send ${String(name).slice(0, 60)} on ${e}`, () => { nho = true; code = ''; b.disabled = false; b.focus(); });
    },
  });
  return v ? { env: e, code } : null;
}

// ── Gửi ──
function sendBtn(busy) {
  const b = el.querySelector('[data-send]'); if (!b) return;
  const g = busy ? { on: true } : kcGate([S.work]); // AC-387
  b.disabled = busy || !g.on; kcSet(b, g); b.innerHTML = busy ? '<span class="spin"></span>Sending…' : `${icon('play')}Send<kbd>⌘↵</kbd>`;
}
async function send() {
  if (S.sending) return;
  if (!kcGate([S.work]).on) return; // AC-387: ⌘↵ cũng không gửi khi nút tắt
  if (S.gq && S.gq.bad) { JIG.toast('The GraphQL variables are not valid JSON.', 'err'); return; }
  const w = S.work, name = w.ten.trim() || 'This request', env = E(), id = S.sel;
  let conf = null;
  if (writes(w)) { conf = await guard(name); if (!conf) return; }
  S.sending = true; S.flow = null; S.err = ''; sendBtn(true); if (id) setSt(id, 'spin'); drawRes(true);
  const body = { env: ek(env), req: payload() };
  let k = await JIG.post(conf ? '/api/gui' : '/api/doc', conf ? { ...body, xac_nhan: conf.env, ma_xn: conf.code } : body);
  if (!conf && k && k.can_xn && k.ghi) { // cầu nói request này ghi: hỏi rồi gửi qua đường ghi
    S.sending = false; sendBtn(false); drawRes();
    conf = await guard(name);
    if (!conf) { if (id) setSt(id, S.stt[id] === 'spin' ? '' : S.stt[id]); return; }
    S.sending = true; sendBtn(true); drawRes(true);
    k = await JIG.post('/api/gui', { ...body, xac_nhan: conf.env, ma_xn: conf.code });
  }
  S.sending = false; sendBtn(false);
  kcTake(k); // AC-387: cầu trả C-PROD-1 mới (từ chối, lỗi) thì nút tắt ngay
  const here = env === E() && w === S.work; // prototype: chấm trong cây luôn cập nhật; response chỉ vẽ khi vẫn là request, env đó
  if (!k || k.loi || !k.ok) {
    const msg = (k && k.loi) || 'Jig cannot be reached.';
    if (k && (k.can_ma || k.can_go_env || k.can_xn)) { JIG.toast(esc(msg), 'err'); if (id) setSt(id, ''); if (here) { S.err = ''; drawRes(); } return; }
    if (id) setSt(id, 'err'); if (here) { S.err = msg; S.last = null; drawRes(); } return;
  }
  const pass = (k.kiem_kq || []).every((x) => x.dat);
  if (id) setSt(id, k.ma_http < 300 && pass ? 'ok' : k.ma_http < 500 && pass ? 'warn' : 'err');
  if (here) { S.last = { k, w: clone(w), raw: String(k.than || '').length > PRETTY_MAX, html: null }; drawRes(); }
  loadVars();
}

// ── Card Response ──
function drawRes(loading) {
  const box = el.querySelector('[data-res]');
  if (S.flow) { drawFlow(box); return; }
  if (loading) { box.innerHTML = '<div class="ap-res-h"><b>Response</b><span class="ap-prog"></span></div><div class="ap-res-body"><div class="skel" style="width:30%"></div><div class="skel" style="width:55%;margin-top:10px"></div><div class="skel" style="width:42%;margin-top:10px"></div></div>'; return; }
  if (S.err) { box.innerHTML = `<div class="ap-res-h"><b>Response</b></div><div class="callout err ap-err">${icon('alert')}<span>${esc(S.err)}</span></div>`; return; }
  if (!S.last) { box.innerHTML = `<div class="ap-res-h"><b>Response</b></div><div class="empty ap-empty">${logo(36)}<b>Send the request to see the response</b><span><kbd>⌘</kbd> <kbd>↵</kbd> sends from anywhere in the request</span></div>`; return; }
  const k = S.last.k, code = k.ma_http, tier = code < 300 ? 'ok' : code < 500 ? 'warn' : 'err', size = k.co || 0;
  const text = k.nhi_phan ? `Binary response, ${size} bytes.` : k.than ? null : '(empty body)';
  // AC-457: tab hiện thật (response lớn chưa bấm Pretty thì Raw); Raw đặt bằng textContent, không dựng chuỗi HTML; HTML đã tô giữ trong S.last
  const tab = S.rtab === 'pretty' && S.last.raw ? 'raw' : S.rtab, rawText = tab === 'raw' && text == null;
  if (tab === 'pretty' && text == null && S.last.html == null) S.last.html = pretty(k.than);
  const view = tab === 'headers' ? (k.dau || []).map(([a, b]) => `<span class="j-key">${esc(a)}</span>: ${esc(b)}`).join('\n') : text != null ? esc(text) : rawText ? '' : S.last.html;
  box.innerHTML = `<div class="ap-res-h"><b>Response</b><span class="badge ${tier} ap-code-b">${code}${REASON[code] ? ' ' + REASON[code] : ''}</span><span class="faint">${k.ms} ms</span><span class="faint">${size < 1024 ? size + ' B' : (size / 1024).toFixed(1) + ' KB'}${k.cat ? ' · cut at 2 MB' : ''}</span><span class="grow"></span><div class="seg ap-rseg"><button data-v="pretty" class="${tab === 'pretty' ? 'on' : ''}">Pretty</button><button data-v="raw" class="${tab === 'raw' ? 'on' : ''}">Raw</button><button data-v="headers" class="${tab === 'headers' ? 'on' : ''}">Headers</button></div><button class="btn sm ghost icon" data-copy data-tip="Copy response" aria-label="Copy response">${icon('copy')}</button><button class="btn sm ghost" data-curl data-tip="Template: variables are not filled in">${icon('terminal')}cURL</button></div>
      ${code === 401 ? `<div class="callout err ap-err">${icon('alert')}<span>${esc(E())} answered 401. If the request needs a sign-in token, run the flow: Jig runs the request that saves the token first.</span>${saved() ? `<button class="btn sm" data-fix${kcAttr(flowGate())}>Run flow to here</button>` : ''}</div>` : ''}
      ${checksHtml(k.kiem_kq, k.da_lay)}<div class="ap-res-body"><pre class="ap-json">${view}</pre></div>`;
  if (rawText) box.querySelector('.ap-json').textContent = k.than;
  box.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { S.rtab = b.dataset.v; if (b.dataset.v === 'pretty') S.last.raw = false; drawRes(); });
  box.querySelector('[data-copy]').onclick = () => { const o = parsed(k.than); window.navigator?.clipboard?.writeText(o === undefined ? (text ?? k.than) : JSON.stringify(o, null, 2)).catch(() => {}); JIG.toast('Response copied'); };
  box.querySelector('[data-curl]').onclick = () => JIG.copy(curl(S.last.w), 'cURL copied');
  box.querySelector('[data-fix]')?.addEventListener('click', flowToHere);
}
const checksHtml = (kk, da) => {
  const rows = (kk || []).map((x) => `<li class="${x.dat ? 'ok' : 'err'}">${icon(x.dat ? 'check' : 'x')}<span>${esc(x.mo_ta)}</span>${!x.dat && x.thuc ? `<code>got ${esc(x.thuc)}</code>` : ''}</li>`);
  if ((da || []).length) rows.push(`<li class="${da.every((x) => x.co) ? 'ok' : 'err'}">${icon(da.every((x) => x.co) ? 'check' : 'x')}<span>Saved: ${esc(da.map((x) => x.bien + (x.co ? '' : ' (not found)')).join(', '))}</span></li>`);
  return rows.length ? `<ul class="ap-checks">${rows.join('')}</ul>` : '';
};
/** M-P5: cURL dựng từ MẪU (giá trị đã thay không về trang): giữ {{biến}}, có header và thân. */
function curl(w) {
  const q = (s) => `'${String(s).replace(/'/g, "'\\''")}'`, base = S.C.goc[ek()] || `{{${baseVar()}}}`;
  const parts = [`curl -X ${w.pp} ${q(base + w.duong)}`, ...w.dau.filter(([k]) => String(k).trim()).map(([k, v]) => `-H ${q(`${k}: ${v}`)}`)];
  if (w.xac_thuc === 'kc') parts.push(`-H ${q('Authorization: Bearer {{keycloak_token}}')}`);
  if (w.than && !READS.includes(w.pp)) parts.push(`--data-raw ${q(w.than)}`);
  return parts.join(' ');
}

// ── Luồng: Run folder (M-P4: chạy cả ghi, một lần xác nhận), Run collection, Run flow to here (F1 #15, #16) ──
const flowGate = () => { const r = saved(); if (!r) return { on: true }; const ds = sameFlow(r); return kcGate(ds.slice(0, ds.findIndex((q) => q.id === r.id) + 1)); };
function flowToHere() {
  const r = saved(); if (!r) return;
  const ds = sameFlow(r), i = ds.findIndex((q) => q.id === r.id);
  runFlow(ds.slice(0, i + 1).map((q) => q.id), `${folderLabel(r.thu_muc) || collLabel(r.bo)} → ${r.ten}`, false);
}
async function runFlow(ids, name, folder) {
  if (S.sending || (S.flow && S.flow.running) || !ids.length) return;
  if (!kcGate(reqsById(ids)).on) return; // AC-387
  const env = E(), body = { env: ek(env), ids, dung_khi_sai: S.stop };
  S.flow = { name, ids, env, folder, running: true, k: null }; S.last = null; S.err = '';
  if (folder) JIG.toast(`Running ${plural(ids.length, 'request')} in ${esc(name)}`, 'info');
  ids.forEach((id) => setSt(id, 'spin')); drawRes();
  let k = await JIG.post('/api/luong/doc', body);
  // AC-388: ở PROD cầu báo can_xn cả khi luồng toàn GET (ghi 0); hộp liệt kê đủ bước, gửi ke_ma; cầu báo danh sách đã đổi thì mở lại hộp một lần
  for (let lan = 0; k && k.can_xn && lan < 2; lan++) {
    const prod = isProd() && Array.isArray(k.buoc_ke);
    const label = `Flow: ${name}${typeof k.ghi === 'number' && k.ghi ? ` (${plural(k.ghi, 'write request')})` : ''}`; // FR-105 1.22: hộp nói số request ghi
    const conf = await guard(label, prod ? { steps: stepsHtml(k.buoc_ke), confirm: `Run ${plural(k.buoc_ke.length, 'step')}` } : {});
    if (!conf) { ids.forEach((id) => setSt(id, '')); S.flow = null; drawRes(); return; }
    const k2 = await JIG.post('/api/luong', { ...body, xac_nhan: conf.env, ma_xn: conf.code, ...(k.ke_ma ? { ke_ma: k.ke_ma } : {}) });
    const changed = k2 && !k2.ok && k2.can_xn && k2.ke_ma && k2.ke_ma !== k.ke_ma && Array.isArray(k2.buoc_ke);
    k = k2;
    if (!changed || lan) break;
    JIG.toast(esc(k2.loi || 'The flow changed. Confirm again.'), 'warn');
  }
  S.flow.running = false; S.flow.k = k;
  kcTake(k); // AC-387
  ids.forEach((id) => { if (S.stt[id] === 'spin') setSt(id, ''); });
  if (k && k.ok) {
    (k.buoc || []).forEach((b) => setSt(b.id, !b.loi && b.kiem_kq.every((x) => x.dat) && b.ma_http < 300 ? 'ok' : 'err'));
    const n = k.tong, x = (k.buoc || []).filter((b) => !b.loi && b.kiem_kq.every((c) => c.dat)).length;
    if (folder) JIG.toast(k.dat ? `${esc(name)}: all ${n} passed` : (k.buoc || []).length < n ? `${esc(name)}: stopped at the first error` : `${esc(name)}: ${x} of ${n} passed`, k.dat ? 'ok' : 'err');
    loadVars();
  } else if (k && (k.can_ma || k.can_go_env || k.can_xn)) { JIG.toast(esc(k.loi), 'err'); S.flow = null; }
  if (env === E()) drawRes();
}

function drawFlow(box) {
  const f = S.flow, k = f.k, title = `<b>Flow: ${esc(f.name)} on ${esc(f.env)}</b>`;
  if (f.running) { box.innerHTML = `<div class="ap-res-h">${title}<span class="faint">Running ${plural(f.ids.length, 'request')}…</span><span class="ap-prog"></span></div><div class="ap-res-body"><div class="skel" style="width:30%"></div><div class="skel" style="width:55%;margin-top:10px"></div><div class="skel" style="width:42%;margin-top:10px"></div></div>`; return; }
  if (!k || !k.ok) { box.innerHTML = `<div class="ap-res-h">${title}</div><div class="callout err ap-err">${icon('alert')}<span>${esc((k && k.loi) || 'Jig cannot be reached.')}</span></div>`; return; }
  const bt = k.buoc || [], x = bt.filter((b) => !b.loi && b.kiem_kq.every((c) => c.dat)).length, them = k.them || {}, by = Object.fromEntries(S.C.req.map((r) => [r.id, r]));
  const step = (id) => {
    const b = bt.find((s) => s.id === id), r = by[id] || { ten: id, pp: '' }, dat = b && !b.loi && b.kiem_kq.every((c) => c.dat);
    const mark = !b ? '<span class="ap-s-no">–</span>' : dat ? `<span class="ap-s-ok">${icon('check')}</span>` : `<span class="ap-s-err">${icon('x')}</span>`;
    const tail = !b ? 'not run' : b.loi ? b.loi : `${b.ma_http} · ${b.ms} ms`;
    return `<details class="ap-step" ${b && !dat ? 'open' : ''}><summary>${mark}<span class="ap-m ${mCls(r.pp)}">${r.gql ? 'GQL' : esc(r.pp)}</span><span class="ap-step-n">${esc(r.ten)}</span>${them[id] ? `<span class="faint">added: sets ${esc(them[id].join(', '))}</span>` : ''}<span class="faint">${esc(tail)}</span></summary>`
      + (b ? `<div class="ap-step-b">${checksHtml(b.kiem_kq, b.da_lay)}${b.than ? `<pre class="ap-json">${pretty(b.than)}${b.cat ? '\n…' : ''}</pre>` : ''}<div><button class="btn sm" data-open="${esc(id)}">Open request</button></div></div>` : '') + '</details>';
  };
  box.innerHTML = `<div class="ap-res-h">${title}<span class="badge ${k.dat ? 'ok' : 'err'} ap-code-b">${k.dat ? 'passed' : 'failed'}</span><span class="faint">${x} of ${k.tong} passed${bt.length < k.tong ? `, ${k.tong - bt.length} not run` : ''}.</span><span class="grow"></span>`
    + `<label class="ap-stop"><input type="checkbox" class="check" data-stop ${S.stop ? 'checked' : ''}>Stop at the first failed check</label><button class="btn sm" data-again${kcAttr(kcGate(reqsById(f.ids)))}>${icon('refresh')}Run again</button></div>`
    + `<div class="ap-res-body"><div class="ap-steps">${(k.ids || f.ids).map(step).join('')}</div></div>`;
  box.querySelector('[data-stop]').onchange = (e) => { S.stop = e.target.checked; };
  box.querySelector('[data-again]').onclick = () => runFlow(f.ids, f.name, f.folder);
  box.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => { const r = by[b.dataset.open]; if (r) { const keep = S.flow; select(r); S.flow = keep; drawRes(); } });
}

// ── Project của workspace gộp (F1 #23): thanh chọn Project cạnh env; ghi đi một Project mỗi lần ──
async function projectBar(bar) {
  const tai = shared('gopTai'), ds = shared('gopDs'), doi = shared('doiDuAn'), cur = shared('daTrang');
  if (!tai || !ds || !doi || !cur) return;
  try { await tai(); } catch { return; }
  const list = ds(); if (!list) return;
  // L2: nhánh prototype không vẽ (workspace nhiều Project) giữ câu 1.22 của chonDa (ui/chung.js): «Project», seg, «Writes go to one project at a time.»
  const seg = document.createElement('div'); seg.className = 'seg ap-proj'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Project');
  seg.innerHTML = '<span class="pill"></span>' + list.map((p) => `<button data-p="${esc(p.ma)}" aria-selected="${p.ma === cur()}" aria-pressed="${p.ma === cur()}">${esc(p.ten)}</button>`).join('');
  seg.onclick = async (e) => { const b = e.target.closest('[data-p]'); if (!b || b.dataset.p === cur()) return; seg.querySelectorAll('button').forEach((x) => { x.disabled = true; }); try { await doi(b.dataset.p, seg); } catch { /* chung.js báo */ } seg.querySelectorAll('button').forEach((x) => { x.disabled = false; }); };
  const note = (t) => { const s = document.createElement('span'); s.className = 'faint ap-proj-t'; s.textContent = t; return s; };
  bar.append(note('Project'), seg, note('Writes go to one project at a time.'));
  const move = () => { const on = seg.querySelector('[aria-selected="true"]'), p = seg.querySelector('.pill'); if (on && p) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(move);
}

// ── Ngăn kéo API settings (F1 #1–#3) ──
function openSettings(opt) {
  const to = opt && typeof opt === 'object' && !opt.type ? opt.to : ''; // gọi từ onclick: đối số là sự kiện
  const envs = S.C.envs.length ? S.C.envs : ctxEnvs;
  const d = JIG.drawer({ title: 'API settings', width: 760, actions: '<button class="btn primary" data-save-set>Save settings</button>', onClose: () => { S.setOpen = null; } });
  const kc = S.C.kc || {};
  d.el.innerHTML = `<div class="ap-set"><h3>Environments</h3><p>Base URL of each environment, for example https://api.sit.example.com. Variables are NAME=value, one per line, kept on this Mac in a file only you can read. A variable whose name has pass, secret or token shows as (hidden) after you save: leave (hidden) to keep the value, or type a new one. {{service.FIELD}} reads the secret file you fetched in Secrets instead.</p>`
    + envs.map((e) => `<div class="ap-set-env"><b>${esc(e)}</b><input class="input" data-goc="${esc(e)}" placeholder="https://… base URL of ${esc(e)}" aria-label="Base URL of ${esc(e)}" spellcheck="false" autocomplete="off"><span></span><textarea class="input ap-ta" data-bien="${esc(e)}" placeholder="NAME=value" aria-label="Variables of ${esc(e)}" spellcheck="false"></textarea></div>`).join('')
    + `<h3 data-kc-sec>Keycloak</h3><p>Used by requests whose sign-in is Keycloak. Jig signs in with the password grant and keeps the token until it expires. User and password can be {{service.FIELD}}.</p><div class="ap-set-kc">`
    + KC_FIELDS.map(([k, t, ph, secret]) => `<label for="ap-kc-${k}">${t}</label><input class="input" id="ap-kc-${k}" data-kc="${k}" ${secret ? 'type="password"' : 'spellcheck="false"'} placeholder="${esc(secret && kc['co_' + (k === 'pass' ? 'pass' : 'secret')] ? 'saved, type to replace' : ph)}" autocomplete="off">`).join('')
    + envs.map((e) => `<label>Realm ${esc(e)}</label><input class="input" data-realm="${esc(e)}" placeholder="realm for ${esc(e)}" aria-label="Keycloak realm for ${esc(e)}" spellcheck="false" autocomplete="off">`).join('') + '</div></div>';
  d.el.querySelectorAll('[data-goc]').forEach((i) => { i.value = S.C.goc[i.dataset.goc] || ''; });
  d.el.querySelectorAll('[data-bien]').forEach((t) => { t.value = Object.entries((S.C.bien || {})[t.dataset.bien] || {}).map(([k, v]) => k + '=' + v).join('\n'); });
  d.el.querySelectorAll('[data-kc]').forEach((i) => { if (!['pass', 'client_secret'].includes(i.dataset.kc)) i.value = kc[i.dataset.kc] || ''; });
  d.el.querySelectorAll('[data-realm]').forEach((i) => { i.value = (kc.realm || {})[i.dataset.realm] || ''; });
  const snap = () => JSON.stringify([...d.el.querySelectorAll('input,textarea')].map((x) => x.value));
  S.setOpen = { snap: snap(), now: snap };
  if (to === 'keycloak') { // AC-387 (Setup › Edit login, callout): cuộn tới Keycloak, focus Realm PROD; Server còn rỗng thì focus Server
    const sec = d.el.querySelector('[data-kc-sec]'), srv = d.el.querySelector('[data-kc="server"]');
    const realm = [...d.el.querySelectorAll('[data-realm]')].find((i) => String(i.dataset.realm).toUpperCase() === 'PROD');
    try { sec && sec.scrollIntoView && sec.scrollIntoView({ block: 'start' }); } catch { /* bỏ qua */ }
    const f = srv && !srv.value ? srv : realm || srv;
    if (f && f.focus) f.focus();
  }
  d.root.querySelector('[data-save-set]').onclick = async () => {
    const bien = {};
    d.el.querySelectorAll('[data-bien]').forEach((t) => { const o = {}; t.value.split('\n').forEach((l) => { const i = l.indexOf('='); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1); }); bien[t.dataset.bien] = o; });
    const kcOut = { realm: {} };
    d.el.querySelectorAll('[data-kc]').forEach((i) => { const k = i.dataset.kc; if (['pass', 'client_secret'].includes(k)) { if (i.value) kcOut[k] = i.value; } else kcOut[k] = k === 'user' ? i.value : i.value.trim(); });
    d.el.querySelectorAll('[data-realm]').forEach((i) => { kcOut.realm[i.dataset.realm] = i.value.trim(); });
    const goc = Object.fromEntries([...d.el.querySelectorAll('[data-goc]')].map((i) => [i.dataset.goc, i.value.trim()]));
    const k = await JIG.post('/api/cai', { goc, bien, kc: kcOut });
    if (k.loi) { JIG.toast(esc(k.loi), 'err'); return; }
    S.C = k; JIG.toast('Saved.', 'ok');
    d.el.querySelectorAll('[data-kc="pass"],[data-kc="client_secret"]').forEach((i) => { i.value = ''; i.placeholder = (k.kc || {})[i.dataset.kc === 'pass' ? 'co_pass' : 'co_secret'] ? 'saved, type to replace' : KC_FIELDS.find((f) => f[0] === i.dataset.kc)[2]; });
    d.el.querySelectorAll('[data-bien]').forEach((t) => { t.value = Object.entries((S.C.bien || {})[t.dataset.bien] || {}).map(([a, v]) => a + '=' + v).join('\n'); });
    S.setOpen.snap = snap();
    drawReq(); loadVars();
    if (isProd()) kcLoad(); // AC-387: cầu đã bỏ kết quả kiểm cũ khi lưu
  };
}

// ── Import collection (F1 #19): bộ có sẵn, chọn tệp (≤ 8 MB, cả .postman_collection.json và .env.json), dán JSON ──
async function openImport() {
  const mau = ((await JIG.get('/api/mau')) || {}).mau || [], envs = S.C.envs.length ? S.C.envs : ctxEnvs;
  let paste = null, file = null, bao = null, st = null, again = {};
  const built = mau.length ? `<div class="ap-imp-mau"><b>Built into Jig</b>${mau.map((m, i) => `<div><span>${esc(`${m.so} requests. ${m.mo_ta}${S.C.req.some((r) => r.bo === m.ten) ? ' Importing again replaces the copy you have.' : ''}`)}</span><button class="btn sm" data-mau="${i}" aria-label="Import built-in collection ${esc(m.ten)}">Import ${esc(m.ten)}</button></div>`).join('')}</div>` : '';
  const shown = JIG.modal({
    title: `${logo(20)} Import collection`, // bề rộng mặc định của modal prototype (520 px, L1)
    body: `<div class="ap-imp">${built}<p>Pick a <code>.postman_collection.json</code> and its <code>.env.json</code>. Jig keeps the env's variables on this Mac, not in the collection file.</p>`
      + `<p class="faint">Export from Postman as Collection v2.1, or export an environment. A collection with the same name replaces the old one. Jig does not run Postman scripts: setting variables from the response and common checks become rules you can edit, other lines are kept as notes.</p>`
      + `<textarea class="input ap-ta" data-paste placeholder="or paste the JSON here" aria-label="Postman JSON" spellcheck="false"></textarea>`
      + `<div class="ap-imp-env"><label for="ap-imp-env">Environment files go to</label><select class="select" id="ap-imp-env" data-env>${envs.map((e) => `<option${String(e).toUpperCase() === E() ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></div>`
      + '<div class="ap-imp-st" data-st role="status"></div><ul class="ap-imp-bao" data-bao></ul><input type="file" hidden multiple accept=".json,application/json" data-file></div>',
    actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Choose files…', kind: 'primary', value: 1 }],
    onMount(m) {
      paste = m.querySelector('[data-paste]'); file = m.querySelector('[data-file]'); bao = m.querySelector('[data-bao]'); st = m.querySelector('[data-st]');
      const btns = m.querySelectorAll('.modal-foot .btn'), cancel = btns[0], main = btns[btns.length - 1], envSel = m.querySelector('[data-env]');
      const label = () => { main.textContent = paste.value.trim() ? 'Import' : 'Choose files…'; };
      paste.oninput = label;
      const done = (k) => {
        S.C = k; cancel.textContent = 'Close';
        st.textContent = k.ten_bo ? `Imported "${k.ten_bo}": ${k.so} requests in ${k.thu_muc} folders, ${k.lay} saved values and ${k.kiem} checks from scripts.` : `Saved ${k.so} variables to ${k.env}.`;
        appendHtml(bao, [...(k.bao || []).map((x) => `<li>${esc(x)}</li>`), ...(k.bo_qua || []).map((x) => `<li class="err">${esc('Skipped ' + x)}</li>`)].join(''));
        if (k.ten_bo) { S.cur = k.ten_bo; JIG.store.set('api-bo-' + project(), S.cur); }
        const r = saved() || reqsOf(S.cur)[0]; if (r && !dirty()) select(r); else refresh(); loadVars();
      };
      const one = async (text) => {
        const k = await JIG.post('/api/nhap', { du_lieu: text, env: envSel.value });
        if (k.loi) { st.textContent = k.loi; return false; }
        done(k); return true;
      };
      main.addEventListener('click', async (e) => {
        e.stopPropagation(); // không đóng hộp: chọn tệp hay nhập phần dán ngay trong hộp
        if (!paste.value.trim()) { file.click(); return; }
        main.disabled = true; st.textContent = 'Importing…';
        try { if (await one(paste.value.trim())) { paste.value = ''; label(); } } finally { main.disabled = false; }
      });
      file.onchange = async () => {
        const fs = [...file.files].sort((a, b) => Number(/env/i.test(a.name)) - Number(/env/i.test(b.name))); // collection trước, environment sau (biến gốc của collection)
        bao.innerHTML = '';
        for (const f of fs) {
          if (f.size > FILE_MAX) { st.textContent = 'The file is larger than 8 MB.'; continue; }
          st.textContent = 'Importing…'; if (!(await one(await f.text()))) break;
        }
        file.value = '';
      };
      m.querySelectorAll('[data-mau]').forEach((b) => b.addEventListener('click', async () => {
        const x = mau[+b.dataset.mau], co = S.C.req.some((r) => r.bo === x.ten);
        if (co && !again[x.ma]) { again[x.ma] = true; b.textContent = `Replace ${x.ten}`; b.classList.add('danger'); return; } // bấm lần hai mới thay bản đang có
        b.disabled = true; st.textContent = 'Importing…';
        try { const k = await JIG.post('/api/nhap-mau', { ma: x.ma }); if (k.loi) st.textContent = k.loi; else done(k); } finally { b.disabled = false; }
      }));
      setTimeout(() => main.focus(), 40);
    },
  });
  S.impOpen = () => (paste && paste.value.trim() ? 'text in the Import box of API' : '');
  await shown; S.impOpen = null;
}

// ── Việc dở (shell hỏi trước khi đổi Project, workspace; F1 #24) ──
function busy() {
  return [dirty() ? 'changes to a request in API' : '', S.setOpen && S.setOpen.now() !== S.setOpen.snap ? 'API settings' : '', S.impOpen ? S.impOpen() : '',
    S.sending || (S.flow && S.flow.running) ? 'a request still running in API' : ''].filter(Boolean).join(', ');
}

JIG.api = { S, writes, curl, hlVars, guard, busy, kcGate, kcLoad, openSettings };
JIG.screen('api', { render, busy, show() { noEnvNote(); if (!dirty() && !S.sending && !(S.flow && S.flow.running)) load(true).then(kcHash); else { if (isProd()) kcLoad(); kcHash(); } } });
