// man/argo/trang/argo.js — màn Argo CD của Jig Midnight (FR-192 đến FR-199), ES module. Khung render chép prototype/screens/argo.js:
// cùng vùng, tên lớp, data-id, nhãn, tập giá trị, hằng số, khuôn rỗng, đang tải, chuyển động. Dữ liệu từ cầu, không MOCK; phần mô phỏng bỏ (L3).
// Lệch có chủ đích chỉ ở dòng §9: M-A1 (Revision là revision Git), M-A2 (RS cùng tên), M-A3 (giờ của Mac), M-A4 (Previous run bật sẵn khi pod có restart),
// M-A5 (Why? đọc khi mở), M-A6 (dòng phụ bỏ «on each environment»), M-A7 (chip token thật), M-A8 đến M-A11 (giữ tính năng 1.22, Q-M4), M-A12 (FR-217: menu ⋯ có 8 mục,
// «Hard refresh» sau «Sync…»; FR-216: cột ô chọn .check cùng ô với nút mở rộng, ô chọn tất cả ở đầu bảng, thanh .selbar khi có app chọn, nút lô đếm app đủ điều kiện). Nhánh lỗi của cầu
// (đọc hỏng, 403, hết phiên, Not set, nhiều Project) dùng câu 1.22 trong component prototype (L2).
// Đường của cầu: GET /argo/bang, /argo/vi-sao, /argo/log, /argo/log/c, /argo/log/song, /argo/links, /argo/commit, /argo/ban, /argo/app, /argo/sync, /argo/xoa/tien-do, /argo/trang-thai, /argo/tim (AC-551, M-A13: khối «Other apps»);
// POST /argo/sync/mo, /argo/sync, /argo/lam-moi, /argo/xoa/mo, /argo/xoa, /argo/hoi, /argo/log/tai, /argo/log/finder, /argo/dang-nhap.
import { JIG, esc, icon, brand } from '/ui/jig.js';

const W = window;
// Phần nền 1.22 (ui/chung.js, script thường nạp trước): nhiều Project trong workspace, báo của macOS. Không có thì màn chạy một Project.
/* global gopDs, daTen, baoMac */
const many = () => { try { return typeof gopDs === 'function' ? gopDs() : null; } catch { return null; } };
const projName = (ma) => { try { return typeof daTen === 'function' ? daTen(ma) : ma; } catch { return ma; } };
const macNote = (t, b) => { try { if (typeof baoMac === 'function') baoMac(t, b); } catch { /* không có báo của Mac */ } };
const hdr = (ma) => (ma ? { 'X-Jig-Project': ma } : {});
const get = async (ma, path) => { if (!ma) return JIG.get(path); try { return await (await W.fetch(path, { cache: 'no-store', headers: hdr(ma) })).json(); } catch { return { loi: 'mang', cau: 'Jig cannot be reached.' }; } };
const post = async (ma, path, body) => { if (!ma) return JIG.post(path, body); try { return await (await W.fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...hdr(ma) }, body: JSON.stringify(body) })).json(); } catch { return { loi: 'mang', cau: 'Jig cannot be reached.' }; } };
const q = encodeURIComponent;

// Câu 1.22 của các lỗi đọc (L2): cầu trả {loi: kiểu, cau: câu}; kiểu không có câu thì lấy ở đây
const LOI = { 'dang-nhap': 'Sign in to Argo to see apps.', quyen: 'Your Argo account cannot read apps.', argo: 'Argo cannot be reached.', 'qua-gio': 'Argo did not answer in time.', mang: 'Jig cannot be reached.' };
const why_ = (k) => (k && typeof k.cau === 'string' && k.cau) || LOI[k && k.loi] || (k && k.loi && /\s/.test(k.loi) ? k.loi : 'Jig could not read Argo.');
// FR-237 (AC-381): token Argo hết phiên hay thiếu lúc ghi (cầu trả loi dang-nhap, hay kieu dang-nhap/dang_nhap của Sync)
const signedOut = (r) => !!r && (r.loi === 'dang-nhap' || r.kieu === 'dang_nhap' || r.kieu === 'dang-nhap');
const PP_TEXT = 'This PREPROD writes to the PROD cluster. Same checks as PROD.';
const TRUNG = 'Jig matches Argo apps by repo name. Where several apps share a name, some may belong to another project: check the app name before acting.';
const BUSY = 'Another action is still running for this app.';
// FR-291 (AC-551, M-A13): khối «Other apps» dưới bảng: app của cụm ngoài Project khớp ô tìm (GET /argo/tim, chỉ đọc). Gọi khi ô tìm ≥ OTH_MIN ký tự,
// sau OTH_MS từ phím cuối; chữ cầu nhận ([a-z0-9._-], ≤ 64) mới gọi. Dòng không có nút ghi, không ô chọn; Why? chỉ đọc, Logs, Open in Argo.
const OTH = {
  title: 'Other apps', doc: 'Searching Argo for other apps…', none: (E, s) => `No other app on ${E} matches “${s}”.`,
  con: 'Only the first 50 apps are shown. Type more to narrow.', note: 'Read only. Sync and Restart stay on apps of this project.', sub: 'read only, outside this project',
};
const OTH_MIN = 3, OTH_MS = 300, OTH_Q = /^[a-z0-9._-]{3,64}$/;
// FR-291 (AC-556): nút «Add this repo to Project…» trên dòng Other apps. Cầu đưa goi_y (đoạn cuối ảnh mà tên app kết thúc bằng nó) và vao_bang (luật
// bảng FR-35 với repo = goi_y). Hộp là JIG.addRepo của vo (AC-553); Argo không POST /du-an/*, ok thì tự đọc lại bảng một lần rồi tìm lại.
const ADD = {
  label: 'Add this repo to Project…',
  never: (r) => `Jig would still not list this app: its name does not end with ${r}, or another app has the project tag.`,
  still: (r, p, a) => `<b>${esc(r)}</b> is in ${esc(p)} now, but Jig still does not list <b>${esc(a)}</b>: its name does not end with ${esc(r)}, or another app has the project tag.`,
};
const NOPOD = 'This app has no pods right now.';
// FR-216 (AC-320, Q2-a 02/12): trần một lô chỉ khi env đúng chữ PROD; PREPROD dù dùng cụm PROD không trần, non-PROD không trần
const LO_MAX = 5;
const capped = () => JIG.env === 'PROD';
const CAP_ROW = `Up to ${LO_MAX} apps per batch on PROD`, CAP_ALL = `Filter to ${LO_MAX} or fewer apps on PROD`;
// FR-194 (1.22): Reload secrets khoá kèm câu khi Secret không do ExternalSecret sinh hay app không có Secret (cây đọc được). Cây đọc hỏng thì để kế hoạch của cầu quyết.
const noReload = (a) => (!a.pods.length || a.cay_loi || a.es ? '' : a.secret ? `Secret ${a.secret} was made by hand, not by ExternalSecret. Deleting it would lose it, so Jig does not.` : 'This app has no Secret.');
// FR-216 (AC-321): app đủ điều kiện cho từng nút của thanh chọn nhiều: '' là đủ, khác rỗng là lý do (lời của nút khi đếm 0).
// Đang chạy việc (JOBS chưa xong) loại khỏi mọi nút; Reload: app nhiều Secret do ExternalSecret sinh để Why? chọn từng Secret.
const MULTI_ES = 'multiple ExternalSecret Secrets, use Why? on this app';
const SEL_KIND = [['sync', 'Sync'], ['rs', 'Restart pods'], ['nap', 'Reload secrets'], ['hard', 'Hard refresh']];
// AC-379 (FR-237, C-PROD-1): env đi cụm PROD (PROD, PREPROD uses PROD) thì mọi ghi (Sync, Restart, Reload, Delete pod, Delete Secret, Restart one by one)
// theo dòng Argo PROD của cau/prod_access mà /argo/bang trả ở src; chưa san_sang thì tắt kèm lý do (JIG.prodGate). Hard refresh, Why?, logs, Ask Claude là đọc.
const PG = { on: false, src: null }; // on: env đang xem đi cụm prod
const PG_DK = { nguon: 'argo', trang_thai: 'dang_kiem' };
const pgGate = () => (PG.on ? JIG.prodGate(PG.src || PG_DK, undefined, 'write') : { on: true, why: '' });
const writeOff = () => { const g = pgGate(); return g.on ? '' : g.why; };
// Thuộc tính của nút ghi khi Argo PROD chưa sẵn sàng: tắt, bộ chặn click của AC-369 (data-pg-tat), lý do ở callout pg-argo và ở tooltip
const pgOff = () => { const w = writeOff(); return w ? ` disabled aria-disabled="true" data-pg-tat aria-describedby="pg-argo" data-tip="${esc(w)}"` : ''; };
// AC-380 (FR-237, C-PROD-2 theo app): quyền Argo của TỪNG app ở env cụm prod (GET /argo/quyen, can-i của token Argo PROD), khoá Project|app → { quyen: {sync, delete}, ly_do }.
// Chưa có mục: màn không có C-PROD-2 cho app đó (không chặn). Q_DK trong lúc hỏi: tắt, «Checking access…». null: bật kèm «Permission not checked» (Q-A).
// Sync cần sync; Restart, Reload, Delete pod, Delete Secret, Restart one by one là xoá resource con (cần delete). Không cột quyền (lưới 8 cột giữ cho đo 1:1).
const QA = new Map();
const Q_CHECK = 'Checking access…';
const Q_DK = { quyen: { sync: false, delete: false }, ly_do: { sync: Q_CHECK, delete: Q_CHECK } };
const Q_NULL = { quyen: { sync: null, delete: null }, ly_do: {} };
const QUYEN_ACTS = ['sync', 'delete'], Q_NULL_TEXT = 'Permission not checked';
const actOf = (kind) => (kind === 'sync' ? 'sync' : 'delete');
const appGate = (a, act) => (PG.on ? JIG.prodGate(PG.src || PG_DK, QA.get(keyOf(a)), act) : { on: true, tt: 'bat', why: '' });
const appOff = (a, act) => { const g = appGate(a, act); return g.on ? '' : g.why; };
// Thuộc tính nút ghi của một app: tắt kèm lý do (nguồn: aria-describedby callout pg-argo; mục: lý do ở tooltip), null: bật, tooltip «Permission not checked»
const pgOffA = (a, act) => {
  const g = appGate(a, act);
  if (g.tt === 'chua_ro') return ` data-pg-chua data-tip="${esc(g.why)}"`;
  if (g.on) return '';
  return ` disabled aria-disabled="true" data-pg-tat${g.of === 'src' ? ' aria-describedby="pg-argo"' : ''} data-tip="${esc(g.why)}"`;
};
// Nút ghi của dòng có tooltip riêng (Reload, Restart): tắt thì lý do thay tooltip; null thì tooltip thêm «Permission not checked»
const offTip = (a, tip) => { const g = appGate(a, 'delete'); return g.tt === 'chua_ro' ? `${tip.replace(/"$/, ` · ${esc(g.why)}"`)} data-pg-chua` : pgOffA(a, 'delete') || tip; };
// Lý do cạnh mục menu, nút của Why? (không ở dòng bảng: giữ lưới 8 cột)
const pgNote = (a, act) => { const g = appGate(a, act); return g.tt === 'chua_ro' || (!g.on && g.of === 'item') ? `<small class="pg-why${g.on || g.tt === 'dang_kiem' || g.why === Q_CHECK ? ' pg-chua' : ''}">${esc(g.why)}</small>` : ''; };
function eligible(kind, a, job) {
  if (job && !job.done) return BUSY;
  if (kind !== 'hard' && appOff(a, actOf(kind))) return appOff(a, actOf(kind));
  if (kind === 'sync') return a.sync === 'Synced' ? 'Already Synced.' : '';
  if (kind === 'rs') return a.pods.length ? '' : NOPOD;
  if (kind === 'nap') return a.so_secret > 1 ? MULTI_ES : !a.pods.length ? NOPOD : noReload(a);
  return '';
}

const HEALTH = {
  Healthy: { dot: 'ok', badge: 'ok' }, Progressing: { dot: 'run', badge: 'run' }, Degraded: { dot: 'err', badge: 'err' },
  Missing: { dot: '', badge: '' }, Suspended: { dot: 'warn', badge: 'warn' }, Unknown: { dot: '', badge: '' },
};
const BAD_POD = /CrashLoopBackOff|Error|OOMKilled|BackOff|ErrImage|Failed|Evicted/i;
const readyOf = (a) => a.pods.filter((p) => p.ready).length;
const repl = (a) => a.pods.length;
const short = (r) => (/^[0-9a-f]{12,}$/i.test(r || '') ? r.slice(0, 8) : r || '');
const ms = (s) => { const t = s ? Date.parse(String(s).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')) : NaN; return Number.isNaN(t) ? null : t; }; // +0700 của cầu thành +07:00 (Safari chỉ nhận ISO)
const minsAgo = (s) => { const t = ms(s); return t == null ? null : Math.max(0, (Date.now() - t) / 60000); };
const appUrl = (base, app) => String(base || '').replace(/\/+$/, '') + '/applications/' + q(app);
const podLabel = (n) => (n === 1 ? '1 pod' : `${n} pods`);
const tokenLeft = (m) => (m >= 2880 ? `${Math.round(m / 1440)} days` : m >= 120 ? `${Math.round(m / 60)} h` : `${m} min`);
const CLUSTER = { prod: 'PROD', nonprod: 'NON-PROD' };
// Mức của dòng log thật (chữ thô, không có trường mức): đoán bằng regex; không đoán được là Info (FR-198)
// D-63: dòng request HTTP có mã 4xx, 5xx (vd «GET /api/v1/store/0 404 Not Found») là Error như prototype (screens/argo.js:438)
const LEVEL = (t) => (/\b(error|fatal|panic|exception|failed|err)\b|\bE\d{4}\b|\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \S+ [45]\d\d\b/i.test(t) ? 'error' : /\bwarn(ing)?\b|\bW\d{4}\b/i.test(t) ? 'warn' : /\b(debug|trace)\b/i.test(t) ? 'debug' : 'info');
// M-A3: giờ của Mac, không UTC
const clock = (s) => { const t = ms(s); if (t == null) return ''; const d = new Date(t), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`; };

// Popover dùng chung: JIG.popover (ui/jig.js), lớp .ag-pop
const closePop = () => JIG.closePop();
const popover = (anchor, body, opts) => JIG.popover(anchor, body, opts);

// Việc đang chạy trên dòng (Reload, Restart, Delete pod, Sync), theo khoá Project|app: đọc lại bảng không làm mất tiến độ
const JOBS = new Map();
const keyOf = (a) => (a.p ? a.p.ma : '') + '|' + a.ten;
// Bước của việc như prototype; tiến độ thật của cầu (GET /argo/xoa/tien-do) quy về chỉ số bước ở stepAt
const STEPS = {
  nap: (n) => ['Delete Secret', 'Wait for ExternalSecret', ...Array.from({ length: n }, (_, k) => `Restart pod ${k + 1}/${n}`), 'Ready'],
  rs: (n) => ['Delete ReplicaSet', 'New ReplicaSet created', ...Array.from({ length: n }, (_, k) => `Pod ${k + 1}/${n} Ready`)],
  pod: () => ['Delete pod', 'Wait for new pod', 'Ready'],
  secret: () => ['Delete Secret', 'Wait for ExternalSecret'],
  restart: (n) => [...Array.from({ length: n }, (_, k) => `Restart pod ${k + 1}/${n}`), 'Ready'], // D-19, D-37: Restart pods one by one (1.22)
};
const TITLE = { nap: 'Reload secrets', rs: 'Restart pods', pod: 'Delete a pod', secret: 'Delete Secret only', restart: 'Restart pods one by one' };
function stepAt(kind, buoc, ok) {
  const d = buoc.filter((b) => b.tt === 'xong').length;
  if (ok) return Infinity;
  if (kind === 'nap') return Math.min(d, 2) + Math.max(0, Math.floor((d - 2) / 2)); // cầu: xoá Secret, Secret có lại, rồi mỗi pod hai bước (xoá, Ready)
  if (kind === 'pod') return Math.min(d, 2);
  if (kind === 'restart') return Math.floor(d / 2); // cầu: mỗi pod hai bước (xoá, pod mới Ready); xong hết thì tới bước Ready
  return d;
}

// Chạy f trên xs, tối đa n việc cùng lúc; kết quả theo đúng thứ tự xs. Một việc ném lỗi thì thành {loi: 'mang'}, các việc khác vẫn chạy (FR-216, FR-217)
async function pool(n, xs, f) {
  const out = new Array(xs.length); let i = 0;
  const worker = async () => { while (i < xs.length) { const k = i++; try { out[k] = await f(xs[k], k); } catch { out[k] = { loi: 'mang', cau: 'Jig cannot be reached.' }; } } };
  await Promise.all(Array.from({ length: Math.min(n, xs.length) }, worker));
  return out;
}

// FR-217 (AC-322): lô đang chạy, cấp module (rời màn rồi vào lại vẫn thấy). dang bật TRƯỚC POST /mo đầu, tắt sau toast tổng: busy() đúng suốt lô
// (hợp đồng với vo, AC-330). ds: app của lô đã duyệt {key, a, k, tt}, bước chạy (AC-324, AC-326) đọc ở đây; tt: cho (Waiting in batch), chay, ok, loi,
// khong (Not started). ve(key): vẽ lại dòng ở màn Argo ĐANG HIỆN (render gần nhất đặt): rời màn rồi vào lại, lô vẫn chạy và dòng vẫn cập nhật (AC-324).
const LO = { dang: false, ds: [], ve: null };
const LO_BUSY = 'an Argo batch that is still running';

// FR-217 (AC-325): kế hoạch của cầu sống `han` giây (SYNC_TTL, PLAN_TTL). Trang ghi k._luc lúc nhận; trước khi gửi app nào mà kế hoạch đã gần hết hạn
// (chừa 30 s, kế hoạch ngắn chừa 10%) thì mở lại kế hoạch của riêng app đó. Không gửi mã đã hết hạn, không hỏi lại người dùng.
const PLAN_HAN = 600;
const planOld = (k, now = Date.now()) => { const h = Number(k && k.han) > 0 ? Number(k.han) : PLAN_HAN; return !k || !k._luc || now - k._luc > (h - Math.min(30, h / 10)) * 1000; };
// Cầu báo kế hoạch hết hạn khi gửi (đồng hồ lệch, kế hoạch bị dọn): xoá dùng loi het-han, Sync dùng câu «… expired …»
const planExpired = (r) => !!r && (r.loi === 'het-han' || /expired/i.test(String(r.loi || '')) || /expired/i.test(String(r.cau || '')));
// Kế hoạch mở lại k2 có còn đúng thứ người dùng đã duyệt trong hộp (k) không: '' = khớp, khác rỗng = lý do bỏ qua. Env luôn so; Sync so cả revision (ban);
// Restart so ReplicaSet và số pod; Reload so tên Secret và số pod.
const SKIP = 'skipped: plan changed';
function planSame(kind, k, k2, E) {
  const env = String(k2.env || '').toUpperCase();
  if (env !== String(E || '').toUpperCase() || env !== String(k.env || E).toUpperCase()) return `${SKIP}. The app is now on ${k2.env || 'another environment'}.`;
  if (k.go && k2.go && k2.go !== k.go) return `${SKIP}. The cluster of ${k2.env || E} changed.`; // FR-237: PREPROD uses đổi giữa lô: env phải gõ đã khác
  if (kind === 'sync') return k2.ban !== k.ban ? `${SKIP}. Git revision changed.` : k2.dang ? `${SKIP}. A sync is already running for this app.` : '';
  if ((k2.so_pod ?? (k2.pods || []).length) !== (k.so_pod ?? (k.pods || []).length)) return `${SKIP}. The number of pods changed.`;
  if (kind === 'rs' && k2.rs !== k.rs) return `${SKIP}. The ReplicaSet changed.`;
  if (kind === 'nap' && (k2.secret || {}).ten !== (k.secret || {}).ten) return `${SKIP}. The Secret changed.`;
  return '';
}

const CO = { lai: null }; // AC-413: đọc lại co của màn đang hiện (show)
JIG.argo = { JOBS, LEVEL, clock, stepAt, STEPS, pool, LO, planOld, planSame, planExpired };

JIG.screen('argo', {
  busy() { return LO.dang ? LO_BUSY : [...JOBS.values()].some((b) => !b.done) ? 'an Argo action that is still running' : ''; },
  show() { if (CO.lai) CO.lai(); }, // AC-413 (F7): quay lại màn (shell khiMo) thì đọc lại «co» của Argo PROD: thêm, xoá URL ở Setup có hiệu lực không cần mở lại Jig
  render(el, { envs }) {
    // AC-413 (D-80, FR-243, FR-246): tab của màn = env thấp của Project + PROD khi có URL Argo PROD («co» của hàng argo ở C-PROD-1, GET /setup/prod),
    // không theo Project khai PROD. Chưa biết co thì chưa có tab PROD; envTabs giữ PROD đã nhớ của cửa sổ và chọn lại khi co về (không gọi JIG.setEnv
    // ở đây: nó xoá PROD đã nhớ). Cầu là bên quyết: /argo/bang?env=PROD trả loi env, hay src.co false, thì tab PROD rút.
    let envsMan = JIG.withProd(envs, false);
    const nhoProd = JIG.env === 'PROD';
    const st = { q: '', health: '', group: '', open: new Set(), sort: null, mode: 'latest', sel: -1, pick: new Set() };
    const D = { rows: [], parts: [], ok: false, err: null, multi: false };
    const T = { turn: 0, k: null, ma: '', E: '', q: '', dang: false, hen: 0 }; // AC-551: lượt tìm, kết quả /argo/tim gần nhất (Project, env, chữ đã tìm)
    const projectName = (W.JIG_DU_AN && projName(W.JIG_DU_AN)) || JIG.ws().ten || '';

    el.innerHTML = JIG.pageHead({
      brandName: 'argo', title: 'Argo CD',
      sub: `Apps of <b>${esc(projectName)}</b>. Jig never prunes; every write asks first.`, // M-A6
      actions: `<span class="ag-token" data-token data-tip="Reading the Argo token…"><span class="dot"></span>Signed in</span>
          <button class="btn" data-a="refresh">${icon('refresh')}Refresh</button>`,
    }) + `
        <div class="ag-bar"><div data-env></div><span class="ag-read faint" data-read></span><div class="seg ag-mode" data-mode role="group" aria-label="View"><button data-m="latest" aria-pressed="true">Latest</button><button data-m="cmp" aria-pressed="false">Compare environments</button></div></div>
        <div class="ag-sum" data-sum></div>
        <div class="toolbar ag-tools" data-tools>
          <label class="search"><span class="sr">Search services</span>${icon('search')}<input class="input" data-q placeholder="Search service or tag…  /" autocomplete="off" spellcheck="false"></label>
          <div class="seg ag-grp" data-grp role="group" aria-label="Group"><button data-g="" aria-pressed="true">All</button><button data-g="boundaries" aria-pressed="false">Backend</button><button data-g="experiences" aria-pressed="false">Web</button></div>
          <div class="grow"></div>
          <span class="faint ag-count" data-count></span>
        </div>
        <div class="ag-pg" data-pg hidden></div>
        <div class="callout ag-note" data-note hidden></div>
        <div class="selbar ag-selbar" data-selbar hidden></div>
        <div class="card ag-card" data-card><div class="row head ag-row" data-head></div><div class="list" data-list></div></div>
        <div class="card ag-oth" data-oth hidden></div>
        <div class="card ag-cmp" data-cmp hidden></div>
        <p class="faint ag-foot">${icon('info')} Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.</p>
        <p class="faint ag-foot ag-none" data-none hidden></p>`;

    const $ = (s) => el.querySelector(s);
    const list = $('[data-list]');
    const apps = () => D.rows;
    const findApp = (key) => apps().find((x) => keyOf(x) === key);
    // FR-217 (AC-324): app của lô chưa chạy xong (chờ, đang chạy) bận như app có việc: nút ghi của dòng tắt
    const loOf = (a) => LO.ds.find((x) => x.key === keyOf(a) && (!x.a || x.a.env === a.env));
    const rowBusy = (a) => { const j = JOBS.get(keyOf(a)), lo = LO.dang && loOf(a); return (!!j && !j.done) || (!!lo && (lo.tt === 'cho' || lo.tt === 'chay')); };
    const loBadge = (a) => { const lo = loOf(a); return !lo ? '' : lo.tt === 'cho' && LO.dang ? '<span class="badge">Waiting in batch</span>'
      : lo.tt === 'khong' ? '<span class="badge warn" title="An earlier app in this batch stopped, so Jig did not start this one.">Not started</span>'
        : lo.tt === 'bo' ? `<span class="badge warn" title="${esc(lo.note || SKIP)}">Skipped</span>` : ''; };
    // Vẽ lại dòng theo khoá: màn này nếu còn hiện, không thì màn Argo mở sau (LO.ve)
    const ve = (key) => { if (el.isConnected) { const c = findApp(key); return c ? redrawRow(c) : null; } return LO.ve ? LO.ve(key) : null; };
    LO.ve = (key) => { if (!el.isConnected) return null; const c = findApp(key); return c ? redrawRow(c) : null; };

    // Việc dừng giữa chừng giữ khung (câu 1.22) tới lần người dùng đọc lại (Refresh, đổi env)
    const dropFailed = () => { JOBS.forEach((b, k) => { if (b.done && b.fail) JOBS.delete(k); }); if (!LO.dang) LO.ds = []; };
    // AC-324: lô đang chạy thì không đổi env bằng tay (W.nhanEnv của shell vẫn đổi: lô dùng env E chụp lúc bấm)
    const seg = JIG.envTabs({ envs, prod: false, busy: () => (LO.dang ? LO_BUSY : ''), onChange: () => { st.sel = -1; st.pick.clear(); drawSel(); dropFailed(); othOff(); load(); findOther(); } });
    $('[data-env]').append(seg);
    // AC-413: đổi danh sách tab theo co; envTabs (setProd) lo chuyển env thấp và onChange khi tab PROD đang chọn bị rút
    function setCo(c) {
      const truoc = envsMan.join();
      seg.setProd(c); envsMan = seg.envs();
      if (envsMan.join() !== truoc && st.mode === 'cmp' && el.isConnected) drawCmp();
    }
    async function readCo() {
      const v = await JIG.get('/setup/prod');
      if (!el.isConnected) return;
      setCo(((v && v.ds) || []).find((r) => r && r.nguon === 'argo') || false);
      if (!turn) load(); // mở màn khi env nhớ là PROD: lượt đọc đầu chờ co (co đúng thì setProd đã chọn lại PROD và đọc rồi)
    }

    // ── Đầu cột: Service và Last sync bấm để xếp (M-A9), mũi tên và aria-sort; không xếp là thứ tự repo của workspace như prototype ──
    function drawHead() {
      const sortCell = (k, t) => {
        const on = st.sort && st.sort.k === k;
        return `<span ${on ? `aria-sort="${st.sort.c < 0 ? 'descending' : 'ascending'}"` : ''}><button class="ag-sort" data-sort="${k}">${t}<i aria-hidden="true">${on ? (st.sort.c < 0 ? '↓' : '↑') : ''}</i></button></span>`;
      };
      $('[data-head]').innerHTML = `<span data-lead><span data-pk><input type="checkbox" class="check ag-chk" data-pick-all aria-label="Select all shown apps"></span></span>${D.multi ? '<span>Project</span>' : ''}${sortCell('name', 'Service')}<span>Tag</span><span>Health</span><span>Sync</span><span>Pods</span>${sortCell('sync', 'Last sync')}<span class="ag-r">Actions</span>`;
      $('[data-card]').classList.toggle('ag-many', D.multi);
      syncPick();
    }
    $('[data-head]').addEventListener('click', (e) => {
      if (e.target.closest('[data-pick-all]')) { pickAll(); return; }
      const b = e.target.closest('[data-sort]'); if (!b) return;
      const k = b.dataset.sort;
      st.sort = st.sort && st.sort.k === k ? { k, c: -st.sort.c } : { k, c: k === 'name' ? 1 : -1 };
      drawHead(); draw();
    });

    // ── Tóm tắt (bấm để lọc) ──
    function drawSum() {
      if (!D.ok) { $('[data-sum]').innerHTML = ''; return; } // L2: đọc hỏng thì không vẽ số 0 như thể không có app
      const a = apps(), n = (k) => a.filter(k).length;
      const items = [
        ['Healthy', 'ok', n((x) => x.health === 'Healthy')], ['Progressing', 'run', n((x) => x.health === 'Progressing')],
        ['Degraded', 'err', n((x) => x.health === 'Degraded')], ['OutOfSync', 'warn', n((x) => x.sync === 'OutOfSync')],
        ...(n((x) => x.health === 'Missing') ? [['Missing', '', n((x) => x.health === 'Missing')]] : []),
      ];
      $('[data-sum]').innerHTML = items.map(([k, c, v]) => `<button class="ag-stat ${c}" data-h="${k}" aria-pressed="${st.health === k}" ${v ? '' : 'data-zero'}><span class="dot ${c}"></span><b>${v}</b><span>${k}</span></button>`).join('')
        + `<button class="ag-stat all" data-h="" aria-pressed="${!st.health}"><b>${a.length}</b><span>All apps</span></button>`;
    }
    $('[data-sum]').addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b) return; st.health = st.health === b.dataset.h ? '' : b.dataset.h; st.sel = -1; drawSum(); refilter(); });

    // ── Danh sách ──
    const visible = () => {
      const v = apps().filter((a) => (!st.group || a.nhom === st.group)
        && (!st.health || (st.health === 'OutOfSync' ? a.sync === 'OutOfSync' : a.health === st.health))
        && (!st.q || (a.ten + ' ' + a.tag).toLowerCase().includes(st.q)));
      if (!st.sort) return v;
      const { k, c } = st.sort;
      return v.slice().sort((x, y) => {
        if (k === 'sync') { const a = ms(x.luc), b = ms(y.luc); if (a == null || b == null) return a === b ? 0 : a == null ? 1 : -1; return (a - b) * c; } // không có lần sync luôn ở cuối
        return x.ten.localeCompare(y.ten) * c;
      });
    };

    // ── FR-216 (AC-319, M-A12): chọn nhiều theo khoá Project|app nên chọn được xuyên Project. Ô chọn tất cả chỉ lấy dòng ĐANG HIỆN;
    // đổi bộ lọc bỏ app không còn hiện, đọc lại bảng bỏ app không còn trong bảng, đổi env bỏ hết ──
    const picked = () => [...st.pick].map(findApp).filter(Boolean);
    const prunePick = (keep) => { const k = new Set(keep.map(keyOf)); [...st.pick].forEach((x) => { if (!k.has(x)) st.pick.delete(x); }); };
    const refilter = () => { prunePick(visible()); draw(); };
    // AC-320: ô chưa tích khoá khi PROD đã đủ LO_MAX; chặn cả đường phím x (phím không đi qua thuộc tính disabled)
    const rowCap = (k) => capped() && !st.pick.has(k) && st.pick.size >= LO_MAX;
    function togglePick(a) { const k = keyOf(a); if (st.pick.has(k)) st.pick.delete(k); else if (rowCap(k)) return; else st.pick.add(k); syncPick(); }
    function pickAll() {
      const v = st.mode === 'cmp' || !D.ok ? [] : visible();
      if (v.length && v.every((a) => st.pick.has(keyOf(a)))) v.forEach((a) => st.pick.delete(keyOf(a)));
      else if (capped() && new Set([...st.pick, ...v.map(keyOf)]).size > LO_MAX) return;
      else v.forEach((a) => st.pick.add(keyOf(a)));
      syncPick();
    }
    // Ô chọn tất cả (tích, gạch khi chọn một phần dòng đang hiện), ô của từng dòng, thanh chọn: vẽ theo st.pick, không vẽ lại bảng
    function syncPick() {
      const v = st.mode === 'cmp' || !D.ok ? [] : visible(), on = v.filter((a) => st.pick.has(keyOf(a))).length, all = $('[data-pick-all]');
      const capAll = capped() && v.length > LO_MAX;
      if (all) { all.checked = !!v.length && on === v.length; all.indeterminate = on > 0 && on < v.length; all.disabled = !v.length || capAll; tip(all, capAll ? CAP_ALL : ''); }
      list.querySelectorAll('[data-pick]').forEach((c) => { const it = c.closest('[data-app]'), k = it && it.dataset.app, off = !!it && rowCap(k); c.checked = !!it && st.pick.has(k); c.disabled = off; tip(c, off ? CAP_ROW : ''); });
      drawSel();
    }
    // Ô disabled không nhận hover: lời nằm ở span bọc (khuôn M-K3, cho.js)
    function tip(c, t) { const w = c.parentNode; if (!w || !w.hasAttribute('data-pk')) return; if (t) w.setAttribute('data-tip', t); else w.removeAttribute('data-tip'); }
    function drawSel() {
      const bar = $('[data-selbar]'), n = st.pick.size;
      bar.hidden = !n || st.mode === 'cmp';
      if (!n) { bar.innerHTML = ''; return; }
      // AC-321: mỗi nút đếm app đủ điều kiện; 0 thì tắt, lời (lý do của app chọn đầu tiên) ở span bọc vì nút disabled không nhận hover
      const sel = picked();
      const btns = SEL_KIND.map(([k, t]) => {
        const why = sel.map((a) => eligible(k, a, JOBS.get(keyOf(a)))), c = why.filter((x) => !x).length;
        return `<span ${c ? '' : `data-tip="${esc(why.find(Boolean) || BUSY)}"`}><button class="btn sm" data-lo="${k}" ${c ? '' : 'disabled'}>${t} <b>${c}</b></button></span>`;
      }).join('');
      const chua = PG.on && sel.some((a) => QUYEN_ACTS.some((x) => appGate(a, x).tt === 'chua_ro')); // AC-380: app chưa hỏi được quyền vẫn vào lô, nói rõ
      bar.innerHTML = `<span><b>${n}</b> selected</span>${btns}${chua ? `<small class="pg-why pg-chua">${esc(Q_NULL_TEXT)}</small>` : ''}<span class="grow"></span><button class="btn ghost sm" data-a="unpick">Clear</button>`;
    }
    $('[data-selbar]').addEventListener('click', (e) => {
      if (e.target.closest('[data-a=unpick]')) { st.pick.clear(); syncPick(); return; }
      const b = e.target.closest('[data-lo]'); if (!b || b.disabled) return;
      const k = b.dataset.lo, sel = picked(), why = sel.map((a) => eligible(k, a, JOBS.get(keyOf(a)))), xs = sel.filter((_, i) => !why[i]);
      if (!xs.length) return;
      if (k === 'hard') hardRefreshSel(xs); else batch(k, xs, sel.map((a, i) => ({ a, why: why[i] })).filter((x) => x.why));
    });

    // M-A8: dòng hai của ô Tag là commit của service (8 ký tự, tooltip tiêu đề và tác giả), nhãn vàng not the latest build khi khác build Jenkins mới nhất
    function tagHtml(a) {
      const cm = a.tag ? CM.get(cmKey(a)) : null, jb = latestBuild(a);
      const line = !a.tag ? '' : !cm ? '<small class="faint mono ag-cm" aria-label="Reading commit">…</small>'
        : cm.loi ? `<small class="faint ag-cm" title="${esc(cm.loi)}">commit unknown</small>`
          : `<small class="faint mono ag-cm" title="${esc((cm.tieu_de || '') + (cm.tac_gia ? ' — ' + cm.tac_gia : ''))}">${esc(String(cm.id || cm.sha || '').slice(0, 8))}</small>`;
      return `${a.tag ? `<button class="tag ag-tag" data-a="copytag" data-tip="Copy tag">${esc(a.tag)}</button>` : '<small class="faint ag-cm" title="Argo shows no image tag for this app, so Jig cannot tell which commit runs.">tag unknown</small>'}${line}${jb ? `<span class="badge warn ag-old" title="${esc(`Jenkins built ${jb.rc || jb.sha} on ${a.env} but Argo runs ${a.tag}. Built but not deployed yet, or an older version was deployed.`)}">not the latest build</span>` : ''}`;
    }

    function rowHtml(a, i) {
      const H = HEALTH[a.health] || HEALTH.Missing, open = st.open.has(keyOf(a)), job = JOBS.get(keyOf(a)), busy = rowBusy(a);
      const syncing = busy && !!job && job.kind === 'sync', refreshing = busy && !!job && job.kind === 'hard';
      const r = readyOf(a), n = repl(a), nopod = !n;
      const sync = syncing ? '<span class="badge run"><span class="spin"></span>Syncing</span>'
        : refreshing ? '<span class="badge run"><span class="spin"></span>Refreshing</span>'
        : a.sync === 'Synced' ? `<span class="badge ok">${icon('check')}Synced</span>`
          : `<button class="badge warn ag-oos" data-a="why" data-tip="Git wants ${esc(short(a.ban) || 'another revision')}">${icon('alert')}${esc(a.sync || 'Unknown')}</button>`;
      const qq = st.q;
      const nm = qq ? esc(a.ten).replace(new RegExp(esc(qq).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (m) => `<mark>${m}</mark>`) : esc(a.ten);
      const ago = minsAgo(a.luc), health = a.health || 'Unknown';
      const hs = health !== 'Healthy' && a.chu ? `<small class="faint ag-hs" title="${esc(a.chu)}">${esc(a.chu.length > 120 ? a.chu.slice(0, 119) + '…' : a.chu)}</small>` : ''; // M-A9: câu health ≤ 120 ký tự
      // Nút khoá khi đang chạy việc hay không có pod: giữ đúng tooltip của prototype (screens/argo.js:157-161, 186), không đổi sang câu lý do (D-01)
      return `<div class="ag-item ${open ? 'open' : ''} ${busy ? 'busy' : ''}" data-app="${esc(keyOf(a))}" style="--i:${i}">
          <div class="row ag-row ${st.sel === i ? 'sel' : ''}">
            <span data-lead><span data-pk ${rowCap(keyOf(a)) ? `data-tip="${CAP_ROW}"` : ''}><input type="checkbox" class="check ag-chk" data-pick aria-label="Select ${esc(a.ten)}" ${st.pick.has(keyOf(a)) ? 'checked' : ''} ${rowCap(keyOf(a)) ? 'disabled' : ''}></span><button class="btn ghost icon sm ag-exp" data-a="toggle" aria-expanded="${open}" aria-label="Show pods of ${esc(a.ten)}">${icon('right')}</button></span>
            ${D.multi ? `<div class="ag-proj faint">${esc(a.p ? a.p.ten : '')}</div>` : ''}
            <div class="ag-name"><span class="ag-kind" data-tip="${a.nhom === 'experiences' ? 'Web experience' : 'Backend boundary'}">${a.nhom === 'experiences' ? icon('globe') : icon('box')}</span><div><b>${nm}</b><small class="faint mono">${esc(a.ns)}</small></div></div>
            <div data-tagc>${tagHtml(a)}</div>
            <div class="ag-health h-${esc(health)}"><span class="dot ${H.dot}"></span><span>${esc(health)}</span>${health === 'Degraded' || health === 'Missing' ? '<button class="ag-why" data-a="why">Why?</button>' : ''}${hs}</div>
            <div>${loBadge(a)}${sync}</div>
            <div class="ag-pods ${r < n ? 'short' : ''}" data-tip="${a.cay_loi ? esc(why_({ loi: a.cay_loi })) : `${r} of ${n} pods Ready`}"><span class="mono">${a.cay_loi ? '?' : `${r}/${n}`}</span><span class="ag-pip">${a.pods.map((p) => `<i class="${p.ready ? 'on' : BAD_POD.test(p.tt) ? 'bad' : 'wait'}"></i>`).join('')}</span></div>
            <div class="faint ag-ago" data-tip="${a.ai ? `by ${esc(a.ai)}` : 'Argo did not record who synced'}">${ago == null ? '—' : JIG.ago(ago)}</div>
            <div class="ag-acts">
              ${a.sync !== 'Synced' && !syncing ? `<button class="btn sm ag-sync" data-a="sync" ${pgOffA(a, 'sync') || (busy ? 'disabled' : '')}>${icon('refresh')}Sync</button>` : ''}
              <button class="btn ghost icon sm" data-a="secret" ${offTip(a, `data-tip="${busy || nopod ? 'Reload secrets' : esc(noReload(a) || 'Reload secrets')}"`)} aria-label="Reload secrets" ${busy || nopod || noReload(a) ? 'disabled' : ''}>${icon('key')}</button>
              <button class="btn ghost icon sm" data-a="restart" ${offTip(a, 'data-tip="Restart pods (delete ReplicaSet)"')} aria-label="Restart pods" ${busy || nopod ? 'disabled' : ''}>${icon('replay')}</button>
              <button class="btn ghost icon sm" data-a="links" data-tip="Service links" aria-label="Service links">${icon('link')}</button>
              <button class="btn ghost icon sm" data-a="logs" data-tip="Pod logs" aria-label="Pod logs" ${nopod ? 'disabled' : ''}>${icon('log')}</button>
              <button class="btn ghost icon sm" data-a="more" aria-label="More actions" aria-haspopup="menu">${icon('more-fill')}</button>
            </div>
          </div>
          ${job && job.kind !== 'sync' && job.kind !== 'hard' ? progressHtml(job) : ''}
          ${open ? detailHtml(a) : ''}
        </div>`;
    }

    function progressHtml(b) {
      const pct = Math.round(b.at / b.steps.length * 100);
      return `<div class="ag-prog ${b.done && !b.fail ? 'done' : ''} ${b.fail ? 'fail' : ''}" role="status">
          <div class="ag-prog-head"><b>${esc(b.title)}</b><span class="faint">${b.done ? 'Finished' : `Step ${Math.min(b.at + 1, b.steps.length)} of ${b.steps.length}`}</span><span class="grow"></span><span class="mono faint">${pct}%</span></div>
          <div class="ag-bar-track"><i style="width:${pct}%"></i></div>
          <ol class="ag-steps">${b.steps.map((s, k) => `<li class="${k < b.at ? 'ok' : k === b.at && !b.done ? 'run' : ''}"><span class="ag-step-ic">${k < b.at ? icon('check') : k === b.at && !b.done ? '<span class="spin"></span>' : ''}</span>${esc(s)}</li>`).join('')}</ol>
          ${b.note ? `<p class="ag-prog-note">${esc(b.note)}</p>` : ''}
        </div>`;
    }

    function detailHtml(a) {
      const busy = rowBusy(a);
      const rows = a.pods.length ? a.pods.map((p) => `<div class="row ag-pod">
            <span class="dot ${p.ready ? 'ok' : BAD_POD.test(p.tt) ? 'err' : 'run'}"></span>
            <span class="mono ag-ell" title="${esc(p.ten)}">${esc(p.ten)}</span>
            <span class="${p.tt === 'Running' ? 'muted' : BAD_POD.test(p.tt) ? 'ag-bad' : 'ag-wait'}">${esc(p.tt)}</span>
            <span class="mono faint" data-tip="Restarts">${icon('replay')}${p.khoi_dong}</span>
            <span class="faint">${minsAgo(p.luc) == null ? '' : JIG.ago(minsAgo(p.luc)).replace(' ago', '')}</span>
            <span class="ag-r"><button class="btn ghost sm" data-a="podlog" data-pod="${esc(p.ten)}">${icon('log')}Logs</button><button class="btn ghost sm" data-a="delpod" data-pod="${esc(p.ten)}" ${pgOffA(a, 'delete') || (busy ? 'disabled' : '')}>${icon('trash')}Delete</button></span>
          </div>`).join('') : `<div class="empty">${icon('pod')}${a.cay_loi ? esc(why_({ loi: a.cay_loi })) : 'No pods for this app right now.'}</div>`;
      const ago = minsAgo(a.luc), rev = REV.get(revKey(a));
      return `<div class="ag-detail">
          <section class="ag-d-pods"><h4>Pods <span class="faint">· ReplicaSet <code>${esc(a.rs || '—')}</code></span></h4><div class="list">${rows}</div></section>
          <section class="ag-d-res"><h4>Resources</h4>
            <dl>
              <dt>Deployment</dt><dd class="mono">${esc(a.deploy || a.ten)}</dd>
              <dt>Secret</dt><dd class="mono">${esc(a.secret || '—')}</dd>
              <dt>Made by</dt><dd class="mono" data-tip="ExternalSecret">${esc(a.es || (a.secret ? 'made by hand' : '—'))}</dd>
              <dt>AWS secret</dt><dd class="mono ag-ell">${a.aws ? `<button class="ag-lnk" data-a="aws">${esc(a.aws)}</button>` : `<span class="faint" data-aws>${a.es ? 'Reading…' : '—'}</span>`}</dd>
              <dt>Revision</dt><dd class="mono" title="${esc(rev && !rev.loi ? (rev.chu || '(no message)') + (rev.ai ? ' — ' + rev.ai : '') : 'Git revision Argo deployed')}">${esc(short(a.ban) || '—')}</dd>
              <dt>Synced by</dt><dd>${esc(a.ai || '—')} · ${ago == null ? '—' : JIG.ago(ago)}</dd>
            </dl>
          </section>
        </div>`;
    }

    function draw() {
      if (st.mode === 'cmp') { drawCmp(); return; }
      if (D.ok) prunePick(apps()); else st.pick.clear(); // Refresh, đọc lại: app không còn trong bảng rời lựa chọn
      const v = visible();
      $('[data-count]').textContent = !D.ok ? '' : v.length === apps().length ? `${v.length} apps` : `${v.length} of ${apps().length} apps`;
      list.classList.add('stagger');
      if (!D.ok) list.innerHTML = errorHtml();
      else list.innerHTML = v.length ? v.map(rowHtml).join('')
        : `<div class="empty">${icon('search')}<div>${apps().length ? 'No app matches these filters.' : `No Argo apps on ${esc(JIG.env)}.`}</div>${apps().length ? '<button class="btn sm" data-a="clear">Clear filters</button>' : ''}</div>`;
      setTimeout(() => list.classList.remove('stagger'), 700);
      syncPick();
      fillCommits(v);
    }
    // Vẽ lại một dòng (không chạy lại animation vào hàng)
    function redrawRow(a) {
      const old = list.querySelector(`[data-app="${CSS.escape(keyOf(a))}"]`); if (!old) return null;
      const i = visible().findIndex((x) => keyOf(x) === keyOf(a));
      const t = document.createElement('div'); t.innerHTML = rowHtml(a, Math.max(0, i)); const n = t.firstElementChild; n.style.animation = 'none';
      old.replaceWith(n); drawSum(); drawSel(); return n;
    }

    // L2: đọc hỏng, chưa đăng nhập, Not set: câu 1.22 trong .empty của prototype
    function errorHtml() {
      const k = D.err || {};
      const btn = k.loi === 'chua-dat' ? `<button class="btn sm" data-a="setup" data-to="general">${icon('gear')}Open Setup › General</button>`
        : k.loi === 'dang-nhap' ? `<button class="btn sm" data-a="signin">${icon('signin')}Sign in to Argo</button>` : `<button class="btn sm" data-a="retry">${icon('refresh')}Try again</button>`;
      return `<div class="empty">${icon('alert')}<div>${esc(why_(k))}${k.doc_luc ? ` Last successful read at ${esc(k.doc_luc)}.` : ''}</div>${btn}</div>`;
    }

    // ── Chip token (M-A7): theo token thật của cụm của env; không có thì Not signed in và đường về Setup ──
    // Cùng anatomy với prototype: <span class="ag-token"><span class="dot …"></span>chữ</span> (không thêm phần tử bọc chữ)
    function drawToken(t, part) {
      const c = $('[data-token]'), cl = CLUSTER[(t && t.cum) || 'nonprod'];
      const put = (dot, text) => { c.innerHTML = `<span class="dot ${dot}"></span>${esc(text)}`; };
      if ((part && part.loi === 'chua-dat') || (t && t.not_set)) { put('', 'Not set'); c.dataset.tip = `Argo ${cl}: Not set. Add its address in Setup › General.`; c.dataset.go = 'general'; return; }
      if (!t) { const d = c.querySelector('.dot'); if (d) d.className = 'dot'; c.dataset.tip = why_(part); delete c.dataset.go; return; } // cầu không trả trạng thái token (mất kết nối): không đoán là chưa đăng nhập
      if (t.co) { put('ok', 'Signed in'); c.dataset.tip = `Argo token for ${cl} · expires in ${tokenLeft(t.con_phut)}`; delete c.dataset.go; return; }
      put('err', 'Not signed in'); c.dataset.tip = `No Argo ${cl} token. Sign in to Argo in Setup › Connections.`; c.dataset.go = (t && t.cum) === 'prod' ? 'connections' : 'signin';
    }
    $('[data-token]').addEventListener('click', () => { const g = $('[data-token]').dataset.go; if (g === 'signin') signIn(); else if (g === 'connections') JIG.openSetup('setup:prod:argo'); else if (g) openSetup(g); }); // AC-379: cụm PROD về dòng Argo của hộp PROD access
    function openSetup(tab) { try { (W.top || W).location.hash = '#setup/' + tab; } catch { JIG.toast(`Open Setup › ${tab === 'general' ? 'General' : 'Connections'}.`, 'info'); } }
    // Đăng nhập Argo nonprod như 1.22: app Mac mở tab Chrome (argoDangNhap), không có app thì cầu mở trình duyệt; đăng nhập xong thì đọc lại
    async function signIn() {
      const w = W.webkit && W.webkit.messageHandlers && W.webkit.messageHandlers.argoDangNhap;
      if (w) { w.postMessage('mo'); JIG.toast('Sign in on the Chrome tab Jig opened. macOS may ask to let Jig read Chrome Safe Storage.', 'info'); }
      else { const r = await JIG.post('/argo/dang-nhap', {}); JIG.toast(r.loi ? esc(r.loi) : 'Sign in on the tab just opened in your browser.', r.loi ? 'err' : 'info'); }
      waitSignIn(0);
    }
    function waitSignIn(n) {
      setTimeout(async () => {
        if (!el.isConnected || n > 120) return;
        const k = await JIG.get('/argo/trang-thai');
        if (k && k.con_phut > 0) { load(true); return; }
        if (k && k.bao) { JIG.toast(esc(k.bao), 'err'); return; }
        waitSignIn(n + 1);
      }, 2500);
    }

    // ── Đọc bảng của env (FR-192): GET /argo/bang?env= (cầu đọc app và resource-tree, đệm 20 giây) ──
    let turn = 0;
    const FRESH = new Map(); // AC-706: keyOf → {t, row}: dòng readRow đọc sau ghi ở lượt t (turn lúc gọi)
    async function load(fresh) {
      closePop();
      const my = ++turn, E = JIG.env;
      $('[data-read]').innerHTML = '<span class="spin"></span>Reading Argo…';
      if (st.mode !== 'cmp') {
        list.innerHTML = Array.from({ length: 7 }, (_, i) => `<div class="row ag-row ag-skel"><span></span><div class="skel" style="width:${50 + (i * 37) % 40}%"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:60%"></div><div class="skel" style="width:55%"></div><div class="skel" style="width:28px"></div><div class="skel" style="width:60%"></div><div class="skel" style="width:70%;margin-left:auto"></div></div>`).join('');
        $('[data-sum]').innerHTML = Array.from({ length: 5 }, () => '<div class="ag-stat skel"></div>').join('');
      }
      const ps = many();
      const targets = ps ? ps.map((p) => ({ ma: p.ma, ten: p.ten })) : [null];
      const parts = await Promise.all(targets.map(async (p) => ({ p, k: await get(p && p.ma, `/argo/bang?env=${q(E)}${fresh ? '&moi=1' : ''}`) })));
      if (!el.isConnected || my !== turn) return;
      // AC-413 (F7): cầu quyết PROD theo URL Argo PROD. PROD trả loi env (URL vừa bị xoá) thì rút tab; hàng C-PROD-1 (src) mang co thì tab theo co
      const coSrc = parts.map((x) => x.k && x.k.src && x.k.src.co).find((c) => typeof c === 'boolean');
      if (E === 'PROD' && parts.every((x) => x.k && x.k.loi === 'env')) setCo(false);
      else if (coSrc !== undefined) setCo(coSrc);
      if (my !== turn) return; // setProd đã đổi env và đọc lại
      D.multi = !!ps; D.parts = parts;
      const good = parts.filter((x) => x.k && !x.k.loi);
      D.ok = good.length > 0;
      D.err = D.ok ? null : (parts[0] && parts[0].k) || { loi: 'argo' };
      D.rows = good.flatMap((x) => (x.k.apps || []).map((a) => ({ ...a, env: E, p: x.p, url: x.k.url, aws: AWS.get((x.p ? x.p.ma : '') + '|' + a.ten) || '' })));
      // AC-706 (E-A4): dòng readRow đọc sau ghi trong chính lượt này (bắt đầu sau khi lượt này gửi) mới hơn dòng của lượt: giữ nó; mục của lượt cũ bỏ
      D.rows = D.rows.map((r) => { const f = FRESH.get(keyOf(r)); return f && f.t >= my ? { ...r, ...f.row } : r; });
      FRESH.forEach((f, k) => { if (f.t < my) FRESH.delete(k); });
      const first = (good[0] || parts[0] || {}).k || {};
      const prod = E === 'PROD', pc = !prod && parts.some((x) => x.k && x.k.cum === 'prod'); // FR-237: PREPROD uses PROD: mọi ghi gõ «PROD»
      drawToken(first.token, first);
      setPg(parts);
      const luc = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); // như prototype: giờ của máy lúc đọc xong (cầu đệm tối đa 20 giây)
      $('[data-read]').innerHTML = `${prod ? `<span class="badge err">${icon('shield')}PROD · every write needs the env name</span>` : pc ? `<span class="badge err">${icon('shield')}PROD cluster · every write needs PROD</span>` : ''}<span>Read ${esc(luc)}</span>`;
      // L2: env không đọc được ở vài Project, app trùng tên, repo không có app
      const bad = parts.filter((x) => x.k && x.k.loi);
      const notes = [];
      if (D.ok && bad.length) notes.push(bad.map((x) => (x.p ? x.p.ten + ': ' : '') + why_(x.k)).join(' '));
      if (good.some((x) => Object.keys(x.k.trung || {}).length)) notes.push(TRUNG);
      $('[data-note]').innerHTML = notes.length ? `${icon('alert')}<span>${esc(notes.join(' '))}</span>` : '';
      $('[data-note]').hidden = !notes.length;
      const none = good.flatMap((x) => x.k.khong || []);
      $('[data-none]').hidden = !none.length;
      $('[data-none]').textContent = none.length ? `${none.length} ${none.length > 1 ? 'repos have' : 'repo has'} no app on ${E}: ${none.join(', ')}.` : '';
      readQuyen(parts, E, st.qMoi); st.qMoi = false; // trước khi vẽ: app chưa có quyền vẽ «Checking access…» ngay lượt đầu
      drawHead(); drawSum(); draw();
      drawOther(); // AC-551: vẽ lại khối từ kết quả đã có (loại app vừa vào bảng), không gọi /argo/tim
      readLatestBuilds();
    }

    // ── AC-551 (FR-291): khối «Other apps». Một GET /argo/tim mỗi chữ (Project của cửa sổ, kể cả workspace nhiều Project); kết quả về muộn
    // (chữ khác, env khác, rời màn) bỏ; load() không gọi. Dòng không có .ag-item, data-app, .check nên phím ↑↓ Enter x và ô chọn chỉ chạy trên bảng ──
    function othOff() { ++T.turn; clearTimeout(T.hen); T.hen = 0; T.k = null; T.dang = false; drawOther(); }
    const othWant = () => st.mode !== 'cmp' && st.q.length >= OTH_MIN && OTH_Q.test(st.q) && !!JIG.env && envsMan.includes(JIG.env);
    // Ô tìm: bỏ lượt đang bay ngay (chữ cũ không đè chữ mới), gọi sau OTH_MS từ phím cuối
    function findSoon() {
      ++T.turn; clearTimeout(T.hen); T.hen = 0;
      if (!othWant()) { othOff(); return; }
      T.hen = setTimeout(() => { T.hen = 0; findOther(); }, OTH_MS);
    }
    async function findOther(fresh) {
      clearTimeout(T.hen); T.hen = 0;
      if (!othWant()) { othOff(); return; }
      const my = ++T.turn, E = JIG.env, s = st.q, ma = W.JIG_DU_AN || ((many() || [])[0] || {}).ma || '';
      T.dang = true; T.E = E; T.q = s; drawOther();
      const k = await get(ma, `/argo/tim?env=${q(E)}&q=${q(s)}${fresh ? '&moi=1' : ''}`);
      if (my !== T.turn || JIG.env !== E || st.q !== s || !el.isConnected) return;
      T.dang = false; T.k = k || { loi: 'mang' }; T.ma = ma; drawOther();
    }
    function othRow(x) {
      const health = x.health || 'Unknown', H = HEALTH[health] || HEALTH.Missing;
      return `<div class="row ag-oth-row" data-oth-app="${esc(x.ten)}">
            <div class="ag-name"><div><b>${esc(x.ten)}</b><small class="faint mono">${esc(x.ns || '')}</small></div></div>
            <div class="ag-health h-${esc(health)}"><span class="dot ${H.dot}"></span><span>${esc(health)}</span></div>
            <div>${x.sync === 'Synced' ? `<span class="badge ok">${icon('check')}Synced</span>` : `<span class="badge warn">${esc(x.sync || 'Unknown')}</span>`}</div>
            <div class="mono faint" title="Git revision Argo deployed">${esc(short(x.ban) || '—')}</div>
            <div class="mono faint ag-ell" title="${esc(x.khop === 'anh' ? x.anh_khop : '')}">${x.khop === 'anh' ? esc(x.anh_khop) : ''}</div>
            <div class="ag-r">${addBtn(x)}<button class="btn ghost sm" data-o="why">Why?</button><a class="btn ghost sm" data-o="argo" href="${esc(appUrl(T.k && T.k.url, x.ten))}" target="_blank" rel="noopener">${icon('external')}Open in Argo</a></div>
          </div>`;
    }
    // AC-556: không goi_y, hay shell chưa có hộp của vo → không nút. vao_bang false hay lô đang chạy → nút tắt, lời ở span bọc (nút tắt không nhận hover)
    function addBtn(x) {
      if (!x.goi_y || typeof JIG.addRepo !== 'function') return '';
      const off = !x.vao_bang ? ADD.never(x.goi_y) : LO.dang ? `Wait for ${LO_BUSY}.` : '';
      return `<span${off ? ` data-tip="${esc(off)}"` : ''}><button class="btn ghost sm" data-o="add"${off ? ' disabled aria-disabled="true"' : ''}>${esc(ADD.label)}</button></span>`;
    }
    // AC-556: hộp của vo (không reject). ok: cầu đã bỏ đệm bảng và tìm của Project; đọc lại bảng MỘT lần (mọi Project của cửa sổ) rồi tìm lại.
    // App vẫn không vào bảng thì nói lý do. huy, loi: hộp đã tự nói, không làm gì
    async function addRepo(x) {
      if (LO.dang || !x.goi_y || !x.vao_bang || typeof JIG.addRepo !== 'function') return;
      const tails = [...new Set((x.anh || []).map((p) => String(p).split('/').pop()).filter(Boolean))].filter((t) => t !== x.goi_y).slice(0, 5);
      const r = await JIG.addRepo({ repo: x.goi_y, ung_vien: tails, ma: T.ma, app: x.ten, env: T.E, anh: x.anh || [] });
      if (!r || !r.ok || !el.isConnected) return;
      await load(true);
      if (!el.isConnected) return;
      findOther(true);
      if (!D.rows.some((a) => a.ten === x.ten)) JIG.toast(ADD.still(r.repo || x.goi_y, projName(r.ma || T.ma) || r.ma || T.ma, x.ten), 'warn');
    }
    function drawOther() {
      const box = $('[data-oth]');
      if (!othWant() || (!T.k && !T.dang)) { box.hidden = true; box.innerHTML = ''; return; }
      const k = T.k || {}, have = new Set(D.rows.map((a) => a.ten)); // app của bảng (mọi Project) không lặp ở khối
      const xs = (k.apps || []).filter((x) => x && !have.has(x.ten));
      const body = T.dang ? `<div class="empty" role="status"><span class="spin"></span><div>${esc(OTH.doc)}</div></div>`
        : k.loi ? `<div class="empty">${icon('alert')}<div>${esc(why_(k))}</div>${k.loi === 'dang-nhap' ? `<button class="btn sm" data-o="signin">${icon('signin')}Sign in to Argo</button>` : ''}</div>`
          : xs.length ? xs.map(othRow).join('') + (k.con ? `<p class="faint ag-oth-con">${esc(OTH.con)}</p>` : '')
            : `<div class="empty">${icon('search')}<div>${esc(OTH.none(T.E, T.q))}</div></div>`;
      box.innerHTML = `<div class="ag-oth-head"><b>${esc(OTH.title)}</b><span class="faint">${esc(OTH.note)}</span></div><div class="list" data-oth-list>${body}</div>`;
      box.hidden = false;
    }
    // App tìm thấy dưới dạng app của trang cho Why?, logs, Ask Claude, Open in Argo: ngoai (không nút ghi), Project đã tìm (header X-Jig-Project)
    const otherApp = (x) => ({ ten: x.ten, ns: x.ns || '', health: x.health || '', sync: x.sync || '', ban: x.ban || '', tag: '', env: T.E, ngoai: true,
      p: T.ma ? { ma: T.ma, ten: projName(T.ma) } : null, url: (T.k && T.k.url) || '', pods: [], es: '', secret: '', so_secret: 0 });
    $('[data-oth]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-o]'); if (!b) return;
      if (b.dataset.o === 'signin') { signIn(); return; }
      const r = b.closest('[data-oth-app]'), x = r && ((T.k && T.k.apps) || []).find((y) => y && y.ten === r.dataset.othApp);
      if (!x) return;
      if (b.dataset.o === 'why') why(otherApp(x));
      if (b.dataset.o === 'add') addRepo(x);
      if (b.dataset.o === 'argo') { e.preventDefault(); openArgo(otherApp(x)); }
    });

    // AC-380: quyền từng app của mỗi Project có env đi cụm prod, song song, không chặn vẽ bảng. Lúc hỏi: Q_DK cho app chưa có mục (giữ mục cũ khi đọc lại).
    // moi chỉ khi người dùng bấm Refresh (đọc lại sau việc ghi không bỏ đệm quyền của cầu)
    function readQuyen(parts, E, moi) {
      if (!PG.on || !PG.src || PG.src.trang_thai !== 'san_sang') return;
      parts.filter((x) => x.k && !x.k.loi && x.k.cum === 'prod').forEach(async (x) => {
        const rows = () => D.rows.filter((a) => (a.p ? a.p.ma : '') === (x.p ? x.p.ma : ''));
        rows().forEach((a) => { if (!QA.has(keyOf(a))) QA.set(keyOf(a), Q_DK); });
        const r = await get(x.p && x.p.ma, `/argo/quyen?env=${q(E)}${moi ? '&moi=1' : ''}`);
        if (E !== JIG.env) return;
        const got = (r && !r.loi && r.quyen) || {};
        rows().forEach((a) => { const v = got[a.ten]; QA.set(keyOf(a), v && v.quyen ? v : Q_NULL); if (el.isConnected) redrawRow(a); });
      });
    }
    // AC-380: Argo từ chối lúc ghi (403, can-i «no» của cầu): nút của app tắt ngay, không chờ đọc lại
    function markNo(a, act, why) {
      const k = keyOf(a), old = QA.get(k), v = old && old.quyen && old !== Q_DK ? old : Q_NULL;
      QA.set(k, { quyen: { ...v.quyen, [act]: false }, ly_do: { ...v.ly_do, [act]: why || (act === 'sync' ? 'Your Argo account cannot sync this app.' : 'Your Argo token cannot delete resources of this app.') } });
      ve(k);
    }
    const refused = (r) => !!r && (r.loi === 'quyen' || r.kieu === 'quyen');

    // AC-379: dòng C-PROD-1 của Argo PROD (src của /argo/bang) khi env đi cụm prod; callout [data-pg] kèm Open Setup; dang_kiem thì đọc lại src sau 1,5 s, tối đa 6 lần
    let pgTurn = 0;
    function setPg(parts, n = 0) {
      const on = parts.some((x) => x.k && x.k.cum === 'prod');
      PG.on = on; PG.src = on ? ((parts.find((x) => x.k && x.k.src) || {}).k || {}).src || null : null;
      drawPg();
      const my = ++pgTurn, E = JIG.env, p = (parts[0] || {}).p;
      if (on && (!PG.src || PG.src.trang_thai === 'dang_kiem') && n < 6) {
        setTimeout(async () => {
          if (!el.isConnected || my !== pgTurn || E !== JIG.env) return;
          const k = await get(p && p.ma, `/argo/bang?env=${q(E)}`);
          if (!el.isConnected || my !== pgTurn || E !== JIG.env || !k || !k.src) return;
          setPg([{ p, k }], n + 1); draw();
          if (PG.src && PG.src.trang_thai === 'san_sang') readQuyen(D.parts || [], E, false);
        }, 1500);
      }
    }
    function drawPg() {
      const box = $('[data-pg]'), h = PG.on ? String(JIG.prodNote(PG.src || PG_DK)) : '';
      box.innerHTML = h; box.hidden = !h;
    }
    // Đường ghi bị chặn ngay ở hàm (phím tắt, nút đã gỡ disabled bằng tay): toast lý do kèm Open Setup
    function stopWrite() {
      const g = pgGate(); if (g.on) return false;
      JIG.toast(esc(g.why), g.tt === 'dang_kiem' ? 'info' : 'err', g.fix ? { action: { label: g.fixLabel || 'Open Setup', onClick: () => JIG.openSetup(g.fix) } } : undefined);
      return true;
    }

    // ── M-A8: commit của service (GET /argo/commit theo lô 40 cặp repo=tag), revision manifest (GET /argo/ban), build Jenkins mới nhất (/bang) ──
    const CM = new Map(), REV = new Map(), JB = new Map(), AWS = new Map();
    const cmKey = (a) => (a.p ? a.p.ma : '') + '|' + a.repo + '|' + a.tag;
    const revKey = (a) => (a.p ? a.p.ma : '') + '|' + a.ban;
    const redrawTag = (a) => { const n = list.querySelector(`[data-app="${CSS.escape(keyOf(a))}"] [data-tagc]`); if (n) n.innerHTML = tagHtml(a); };
    function fillCommits(v) {
      const need = new Map();
      v.forEach((a) => { if (!a.tag || CM.has(cmKey(a))) return; CM.set(cmKey(a), null); const ma = a.p ? a.p.ma : ''; if (!need.has(ma)) need.set(ma, []); need.get(ma).push(a); });
      need.forEach((xs, ma) => { for (let i = 0; i < xs.length; i += 40) readCommits(ma, xs.slice(i, i + 40)); });
    }
    async function readCommits(ma, xs) {
      const r = await get(ma, '/argo/commit?' + xs.map((a) => 'c=' + q(a.repo + '=' + a.tag)).join('&'));
      const c = (r && r.commit) || {}, loi = r && r.loi && /\s/.test(r.loi) ? r.loi : 'Jig could not look up this tag on GitLab.';
      xs.forEach((a) => { const x = c[a.repo + '|' + a.tag]; CM.set(cmKey(a), x && (x.loi || x.sha || x.id) ? x : { loi: (x && x.loi) || loi }); });
      if (el.isConnected) xs.forEach((a) => { const b = findApp(keyOf(a)); if (b) redrawTag(b); });
    }
    function latestBuild(a) {
      const b = JB.get(a.p ? a.p.ma : ''), x = b && b.bang && (b.bang[a.repo] || {})[a.env];
      if (!x || x.kq !== 'SUCCESS' || !a.tag) return null;
      const t = x.rc || x.sha; if (!t || t === a.tag) return null;
      const hex = (s) => /^[0-9a-f]{7,40}$/i.test(s || '');
      if (hex(t) && hex(a.tag) && (t.toLowerCase().startsWith(a.tag.toLowerCase()) || a.tag.toLowerCase().startsWith(t.toLowerCase()))) return null;
      return x;
    }
    async function readLatestBuilds() {
      const ps = D.parts.filter((x) => x.k && !x.k.loi);
      await Promise.all(ps.map(async (x) => { const r = await get(x.p && x.p.ma, '/bang'); if (r && r.bang && typeof r.bang === 'object') JB.set(x.p ? x.p.ma : '', r); }));
      if (el.isConnected) apps().forEach(redrawTag);
    }
    async function readRevision(a) {
      if (!a.ban || REV.has(revKey(a))) return;
      REV.set(revKey(a), { loi: 'reading' });
      const r = await get(a.p && a.p.ma, `/argo/ban?app=${q(a.ten)}&rev=${q(a.ban)}`);
      REV.set(revKey(a), r && !r.loi ? r : { loi: why_(r) });
      const b = findApp(keyOf(a)); if (b && st.open.has(keyOf(b))) redrawRow(b);
    }
    // AWS secret của Resources: khoá AWS nằm trong spec của ExternalSecret; AC-707: cầu đọc riêng phần này (phan=aws, đệm 10 giây), không chạy Why?
    async function readAws(a) {
      if (!a.es || a.aws) return;
      const k = await get(a.p && a.p.ma, `/argo/vi-sao?app=${q(a.ten)}&phan=aws`);
      const b = findApp(keyOf(a)) || a;
      if (k && !k.loi && k.aws) { AWS.set(keyOf(a), k.aws); b.aws = k.aws; }
      if (!st.open.has(keyOf(b))) return;
      const n = list.querySelector(`[data-app="${CSS.escape(keyOf(b))}"] [data-aws]`);
      if (b.aws) redrawRow(b); else if (n) n.textContent = k && k.loi ? why_(k) : '—';
    }

    const envDot = (e) => (document.documentElement.dataset.theme === 'frost' ? `<span class="dot ag-cmp-env" style="background:var(--env-${String(e).toLowerCase().replace(/[^a-z0-9-]/g, '')},var(--ink-3))"></span>` : '');
    // ── Compare environments (M-A9, 1.22 FR-163): ma trận repo × env từ /argo/app (mọi env một lượt) ──
    async function drawCmp() {
      const box = $('[data-cmp]');
      box.innerHTML = '<div class="empty"><span class="spin"></span><div>Reading Argo…</div></div>';
      const ps = many();
      const parts = await Promise.all((ps || [null]).map(async (p) => ({ p, k: await get(p && p.ma, '/argo/app') })));
      if (!el.isConnected || st.mode !== 'cmp') return;
      const ok = parts.filter((x) => x.k && !x.k.loi);
      if (!ok.length) { box.innerHTML = `<div class="empty">${icon('alert')}<div>${esc(why_(parts[0] && parts[0].k))}</div><button class="btn sm" data-a="retry">${icon('refresh')}Try again</button></div>`; return; }
      const envs = envsMan; // AC-413: cột theo tab của màn (không có URL Argo PROD thì không có cột PROD)
      const tpl = `style="grid-template-columns:${ps ? '110px ' : ''}minmax(160px,1.2fr) repeat(${envs.length},minmax(0,1fr))"`;
      const cell = (a) => `<div class="ag-cmp-a" title="${esc(a.ten)}"><span class="dot ${(HEALTH[a.health] || HEALTH.Missing).dot}"></span><span class="tag">${esc(a.tag || 'tag unknown')}</span>${a.sync !== 'Synced' ? `<span class="badge warn">${esc(a.sync || 'Unknown')}</span>` : ''}</div>`;
      const rows = ok.flatMap((x) => Object.entries(x.k.bang || {}).map(([repo, by]) => `<div class="row ag-cmp-row" ${tpl}>${ps ? `<span class="faint">${esc(x.p.ten)}</span>` : ''}<span class="mono">${esc(repo)}</span>${envs.map((e) => `<div>${(x.k.khong_doc || []).includes(e) ? `<span class="faint" title="${esc(why_({ loi: (x.k.ly_do || {})[e] || 'argo' }))}">not read</span>` : (by[e] || []).length ? by[e].map(cell).join('') : '<span class="faint">—</span>'}</div>`).join('')}</div>`));
      // R17 (V2-AG, Frost như zip): chấm màu env trước tên cột env chỉ ở Frost; Midnight giữ nguyên DOM prototype. Đổi theme: vẽ lại riêng hàng đầu (jig-theme)
      st.cmpHead = () => `<div class="row head ag-cmp-row" ${tpl}>${ps ? '<span>Project</span>' : ''}<span>Repo</span>${envs.map((e) => `<span>${envDot(e)}${esc(e)}</span>`).join('')}</div>`;
      box.innerHTML = `${st.cmpHead()}<div class="list">${rows.join('') || `<div class="empty">${icon('search')}<div>No Argo apps.</div></div>`}</div>`;
    }
    $('[data-mode]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      st.mode = b.dataset.m; $('[data-mode]').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const cmp = st.mode === 'cmp';
      ['[data-sum]', '[data-tools]', '[data-card]'].forEach((s) => { $(s).hidden = cmp; });
      $('[data-cmp]').hidden = !cmp;
      if (cmp) { drawCmp(); othOff(); } else { draw(); findOther(); } // AC-551: Compare ẩn khối; về Latest thì tìm lại (q ≥ 3)
      drawSel();
    });
    $('[data-cmp]').addEventListener('click', (e) => { if (e.target.closest('[data-a=retry]')) drawCmp(); });

    // ── Việc ghi trên dòng: kế hoạch của cầu, hộp xác nhận như prototype, tiến độ thật ──
    // FR-193: đọc lại riêng một dòng (GET /argo/bang?repo=, bỏ đệm). Giữa các bước của việc ghi khi cầu cũ chưa trả cây trong tiến độ (AC-513); opt.sauGhi
    // (AC-706, B-7): sau khi ghi MỘT app (Hard refresh, Sync, Restart/Reload/Delete pod một app) thay cho đọc cả bảng: thêm app= (cầu đọc theo tên), không đòi
    // việc còn chạy. Chụp turn, không tăng (không huỷ load đang chạy); load mới hơn đã bắt đầu thì bỏ kết quả. Dòng khác, /bang Jenkins, /argo/quyen không đụng.
    async function readRow(a, opt = {}) {
      const E = a.env, t = turn, key = keyOf(a);
      const k = await get(a.p && a.p.ma, `/argo/bang?env=${q(E)}&repo=${q(a.repo || a.ten)}${opt.sauGhi ? `&app=${q(a.ten)}` : ''}&moi=1`);
      const job = JOBS.get(key);
      if (!el.isConnected || E !== JIG.env || turn !== t) return; // E-A6: đổi env, workspace (load mới) giữa lúc đọc
      if (!opt.sauGhi && (!k || k.loi || !job || job.done)) return; // giữa việc: việc đã xong thì lần đọc cuối việc mới là dữ liệu đúng
      const x = k && !k.loi ? (k.apps || []).find((y) => y.ten === a.ten) : null, i = D.rows.findIndex((y) => keyOf(y) === key);
      if (!x) { if (opt.sauGhi) await load(true); return; } // E-A3: app bị xoá hay đọc hỏng: đọc cả bảng một lần, dòng không treo
      const row = { ...(i >= 0 ? D.rows[i] : a), ...x };
      if (opt.sauGhi) FRESH.set(key, { t, row });
      if (i < 0) return;
      D.rows[i] = row;
      redrawRow(row);
      if (opt.sauGhi) fillCommits([row]);
    }
    // opt.quiet (lô, AC-324): không toast từng app, toast tổng của lô báo. Trả {kq: ok | dung | loi, note} ngay khi việc xong (khung giữ 2,2 giây chạy riêng)
    async function follow(a, b, opt = {}) {
      const key = keyOf(a);
      let miss = 0, seen = b.at;
      for (;;) {
        await JIG.sleep(1500);
        const x = await get(a.p && a.p.ma, `/argo/xoa/tien-do?id=${q(b.id)}`);
        if (!x || x.loi) {
          if (x && x.loi === 'mang' && ++miss < 10) continue;
          b.done = true; b.fail = true; b.note = x && x.loi === 'mang' ? 'Jig lost track of this job. Open the app in Argo to see how far it got.' : why_(x); break;
        }
        miss = 0;
        const buoc = x.buoc || [];
        if (b.kind === 'rs' && buoc[1] && buoc[1].tt === 'xong') b.steps[1] = buoc[1].ten; // M-A2: «ReplicaSet <rs> made again» khi cùng tên
        b.at = Math.min(b.steps.length, stepAt(b.kind, buoc, x.xong && x.ket_qua === 'ok'));
        if (x.xong) {
          b.done = true; b.fail = x.ket_qua !== 'ok'; b.kq = x.ket_qua === 'ok' || x.ket_qua === 'dung' ? x.ket_qua : 'loi';
          if (x.thieu_quyen) markNo(findApp(key) || a, 'delete', 'Argo refused the delete for this app (HTTP 403).'); // AC-380: 403 giữa việc
          b.note = b.fail ? [x.cau, x.nguyen_nhan && `${x.nguyen_nhan.cau}: ${x.nguyen_nhan.ly_do}. ${x.nguyen_nhan.goi_y || ''}`].filter(Boolean).join(' ') : '';
          break;
        }
        const i = D.rows.findIndex((y) => keyOf(y) === key);
        if (x.cay && i >= 0) D.rows[i] = { ...D.rows[i], ...x.cay, ...(x.app || {}) }; // AC-513: cầu đọc cây (và health khi bước đổi) trong tiến độ
        const cur = findApp(key); ve(key);
        if (!x.cay && cur && el.isConnected && b.at !== seen) { seen = b.at; readRow(cur); } // cầu cũ: tiến độ không có cây
      }
      if (!b.fail) b.at = b.steps.length;
      // rời màn: không đọc (màn mở sau tự đọc). Lô (quiet): không đọc, runBatch đọc bảng một lần cuối lô (AC-513). Một app: hỏng thì cả bảng, xong thì một dòng (AC-706)
      if (el.isConnected && !opt.quiet) { if (b.fail) await load(true); else await readRow(findApp(key) || a, { sauGhi: true }); }
      const cur = findApp(key) || a, n = ve(key);
      if (b.fail) { // khung dừng ở lại tới lần đọc kế
        if (!opt.quiet) { JIG.toast(`<b>${esc(a.ten)}</b> · ${esc(b.title)} stopped. ${esc(b.note)}`, 'err'); macNote(`${b.title} ${a.ten} on ${a.env}: stopped`, b.note); }
        return { kq: b.kq || 'loi', note: b.note };
      }
      if (n) n.querySelector('.row').classList.add('flash');
      if (!opt.quiet) {
        JIG.toast(`<b>${esc(a.ten)}</b> · ${esc(b.title)} finished. ${readyOf(cur)}/${repl(cur)} pods Ready.`, 'ok');
        if (document.hidden) macNote(`${b.title} ${a.ten} on ${a.env}: done`, 'Argo CD');
      }
      (async () => { await JIG.sleep(2200); if (JOBS.get(key) === b) JOBS.delete(key); ve(key); })();
      return { kq: 'ok', note: '' };
    }

    const onePodWarn = (n) => (n === 1 ? `<div class="callout err" style="margin-top:10px">${icon('alert')}<span>This app has one pod, so it is down until the new pod is Ready.</span></div>` : '');
    // FR-237: callout theo cụm của kế hoạch (k.cum), không theo tên env: env PROD giữ câu cũ; PREPROD chạy trên cụm PROD thì câu PP_TEXT (gõ «PROD»)
    const onProd = (k) => (k && k.cum ? k.cum === 'prod' : JIG.env === 'PROD');
    const ppWarn = (k) => (onProd(k) && String((k && k.env) || JIG.env).toUpperCase() !== 'PROD' ? `<div class="callout err" style="margin-top:10px">${icon('shield')}<span>${PP_TEXT}</span></div>` : '');
    const prodWarn = (k) => (!onProd(k) ? '' : ppWarn(k) || `<div class="callout err" style="margin-top:10px">${icon('shield')}<span>This is <b>PROD</b>. Users see the restart.</span></div>`);
    const typeOf = (k) => (k && k.go) || JIG.env;
    // Toast hết phiên Argo do trang bật (không dựa vào bọc fetch của ui/chung.js); lô gọi một lần mỗi lô. Cụm PROD: Open Setup tới dòng Argo của hộp PROD access
    function endedToast() {
      const prod = (D.parts || []).some((x) => x.k && x.k.cum === 'prod');
      JIG.toast(esc(prod ? 'Your Argo sign-in has ended. Sign in to Argo PROD in Setup.' : 'Your Argo sign-in has ended. Sign in to Argo again.'), 'err',
        { action: prod ? { label: 'Open Setup', onClick: () => JIG.openSetup('setup:prod:argo') } : { label: 'Sign in to Argo', onClick: () => signIn() } });
    }

    // Kế hoạch của cầu (POST /argo/xoa/mo): tên thật của Secret, ExternalSecret, khoá AWS, pod, ReplicaSet; can-i của token (1.22, FR-166)
    async function plan(a, viec, pod, secret) {
      if (stopWrite() || stopApp(a, 'delete')) return null;
      const k = await post(a.p && a.p.ma, '/argo/xoa/mo', { app: a.ten, viec, ...(pod ? { pod } : {}), ...(secret ? { secret } : {}) });
      if (k && k.loi === 'chon-secret' && Array.isArray(k.secrets) && k.secrets.length) {
        // 1.22: app có nhiều Secret do ExternalSecret sinh: chọn một
        let pick = k.secrets[0];
        const go = await JIG.modal({
          title: 'Choose a Secret', body: `<p class="ag-mb">${esc(k.cau || 'This app has more than one Secret made by ExternalSecret. Pick one.')}</p><select class="select" data-pick aria-label="Secret">${k.secrets.map((s) => `<option>${esc(s)}</option>`).join('')}</select>`,
          actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Continue', kind: 'primary', value: 'ok' }],
          onMount(m) { m.querySelector('[data-pick]').addEventListener('change', (e) => { pick = e.target.value; }); },
        });
        return go ? plan(a, viec, pod, pick) : null;
      }
      if (!k || k.loi || !k.ma) { if (refused(k)) markNo(a, 'delete', why_(k)); if (signedOut(k)) endedToast(); else JIG.toast(esc(why_(k)), 'err'); return null; }
      return k;
    }
    // AC-380: chặn ở hàm (phím, nút gỡ disabled bằng tay) khi app này thiếu quyền hay đang hỏi quyền
    function stopApp(a, act) {
      const g = appGate(a, act); if (g.on) return false;
      JIG.toast(esc(g.why), g.why === Q_CHECK || g.tt === 'dang_kiem' ? 'info' : 'err'); return true;
    }
    // Gửi kế hoạch đã duyệt rồi theo tiến độ. opt.E: env gõ lúc duyệt (lô: chụp lúc bấm, không đọc JIG.env giữa lô); opt.quiet: lô, không toast từng app.
    // Trả {kq: ok | dung | loi | phien, note}; đường một app không await, hành vi như cũ
    async function runJob(a, k, viec, opt = {}) {
      const quiet = !!opt.quiet;
      const r = await post(a.p && a.p.ma, '/argo/xoa', { ma: k.ma, xac_nhan: opt.E || typeOf(k) }); // opt.E: env gõ của lô (go), chụp lúc bấm
      if (r && r.loi === 'doi') { const note = r.cau || 'The pods or the Secret changed since you opened this. Nothing was deleted.'; if (!quiet) { JIG.toast(esc(note), 'warn'); load(true); } return { kq: 'loi', note }; }
      if (!r || !r.ok || !r.id) { if (refused(r)) markNo(a, 'delete', why_(r)); if (signedOut(r)) { if (!quiet) endedToast(); return { kq: 'phien', note: why_(r) }; } if (!quiet) JIG.toast(esc(why_(r)), 'err'); return { kq: 'loi', note: why_(r), het: planExpired(r) }; }
      const n = viec === 'pod' ? 1 : viec === 'restart' ? (k.pods.length || 1) : (k.so_pod || a.pods.length);
      const b = { kind: viec, title: TITLE[viec], steps: STEPS[viec](n), at: 0, id: r.id, done: false };
      JOBS.set(keyOf(a), b); ve(keyOf(a));
      return follow(a, b, opt);
    }

    // 1.22 (FR-166, Q-M4): lần push Secrets gần nhất từ Jig của cả env (Activity không ghi repo nên không nói là của repo này)
    const lastPush = (k) => { const d = k.day_luc, m = d && minsAgo(d.luc); return m == null ? '' : `<p class="faint" style="margin:10px 0 0">Last secret push from Jig on ${esc(k.env || JIG.env)}: ${JIG.ago(m)}${d.ai ? ' by ' + esc(d.ai) : ''}.</p>`; };
    async function reloadSecrets(a) {
      const k = await plan(a, 'nap'); if (!k) return;
      const n = k.pods.length, s = k.secret || {};
      const ok = await JIG.confirm({
        title: `Reload secrets of ${esc(a.ten)}?`, danger: true, confirm: 'Reload secrets & restart pods', typeToConfirm: typeOf(k),
        body: `<p>Pods get the values that are on AWS now. Jig will:</p>
            <ol class="ag-plan">
              <li>Delete Secret <code>${esc(s.ten)}</code> (made by ExternalSecret <code>${esc(s.es)}</code>)</li>
              <li>Wait until ExternalSecret makes it again from <code>${esc(s.aws || 'AWS Secrets Manager')}</code></li>
              <li><b>Restart ${podLabel(n)} one at a time</b>, waiting for each new pod to be Ready</li>
            </ol>${onePodWarn(n)}${prodWarn(k)}${lastPush(k)}<p class="faint" style="margin:10px 0 0">Jig cannot undo this.</p>`,
      });
      if (ok) runJob(a, k, 'nap');
    }

    async function restartPods(a) {
      const k = await plan(a, 'rs'); if (!k) return;
      const n = k.so_pod || a.pods.length;
      const ok = await JIG.confirm({
        title: `Restart pods of ${esc(a.ten)}?`, danger: true, confirm: 'Delete ReplicaSet', typeToConfirm: typeOf(k),
        body: `<p>Jig deletes ReplicaSet <code>${esc(k.rs)}</code>. Its <b>${podLabel(n)} ${n === 1 ? 'stops' : 'stop'} at once</b>; Deployment <code>${esc(a.deploy || a.ten)}</code> makes a new ReplicaSet with the same tag <code>${esc(a.tag)}</code> and new pods.</p>
            <div class="callout" style="margin-top:10px">${icon('alert')}<span>The service is unavailable until the new pods are Ready (usually 20–60 s). To restart without downtime, open the row and delete pods one by one.</span></div>${prodWarn(k)}`,
      });
      if (ok) runJob(a, k, 'rs');
    }

    async function deletePod(a, podName) {
      const k = await plan(a, 'pod', podName); if (!k) return;
      const ok = await JIG.confirm({
        title: 'Delete pod?', danger: true, confirm: 'Delete pod', typeToConfirm: typeOf(k),
        body: `<p>Jig deletes pod <code>${esc(podName)}</code>. Kubernetes makes a new pod in its place.</p>${onePodWarn(k.so_pod || a.pods.length)}${prodWarn(k)}`,
      });
      if (ok) runJob(a, k, 'pod');
    }

    // M-A10 (1.22 FR-166): Delete Secret only, mở từ cuối Why?
    async function deleteSecretOnly(a) {
      const k = await plan(a, 'secret'); if (!k) return;
      const s = k.secret || {};
      const ok = await JIG.confirm({
        title: `Delete Secret of ${esc(a.ten)}?`, danger: true, confirm: 'Delete Secret', typeToConfirm: typeOf(k),
        body: `<p class="ag-mb">Jig deletes Secret <code>${esc(s.ten)}</code>. ExternalSecret <code>${esc(s.es)}</code> makes it again within seconds. Running pods keep the old values until they restart.</p>${prodWarn(k)}<p class="faint" style="margin:10px 0 0">Jig cannot undo this.</p>`,
      });
      if (ok) runJob(a, k, 'secret');
    }

    // D-19, D-37 (1.22 FR-166, Q-M4): Restart pods one by one, mở từ Why? › Actions. Xoá từng pod, chờ pod mới Ready rồi mới xoá pod kế: không mất dịch vụ
    // (app nhiều pod). Hộp xác nhận cùng khuôn với Restart pods của prototype (JIG.confirm, gõ env)
    async function restartOneByOne(a) {
      const k = await plan(a, 'restart'); if (!k) return;
      const n = k.pods.length;
      const ok = await JIG.confirm({
        title: `Restart pods of ${esc(a.ten)} one by one?`, danger: true, confirm: 'Restart pods one by one', typeToConfirm: typeOf(k),
        body: `<p>Jig deletes the <b>${podLabel(n)}</b> one at a time. Kubernetes makes a new pod for each; Jig waits until it is Ready before the next.</p>
            <ol class="ag-plan">${k.pods.map((p) => `<li>Delete pod <code>${esc(p)}</code>, wait for its new pod</li>`).join('')}</ol>${onePodWarn(k.so_pod || n)}${prodWarn(k)}<p class="faint" style="margin:10px 0 0">Jig cannot undo this.</p>`,
      });
      if (ok) runJob(a, k, 'restart');
    }

    // Theo operation Sync của app tới khi xong (tối đa 5 phút): operation mới (bat_dau khác lúc mở hộp), không còn chạy, health đã ngã ngũ.
    // Dùng chung cho Sync một app và lô Sync (AC-326); trả {end, op, t0}
    async function syncWatch(a, k) {
      const t0 = Date.now(), since = (k.op || {}).bat_dau || '';
      let x = null, end = false;
      while (!end && Date.now() - t0 < 300000) {
        await JIG.sleep(Date.now() - t0 < 20000 ? 2000 : 5000);
        x = await get(a.p && a.p.ma, `/argo/sync?app=${q(a.ten)}`);
        const op = (x && x.op) || {}, fresh = x && !x.loi && !x.dang && op.bat_dau && op.bat_dau !== since;
        end = !!fresh && (op.pha !== 'Succeeded' || ['Healthy', 'Degraded', 'Missing', 'Suspended', 'Unknown'].includes(x.health));
      }
      return { end, op: (x && x.op) || {}, t0 };
    }
    // FR-197: Sync. Mở hộp chỉ đọc (Argo so lại với Git), gõ tên env ở mọi env, theo dõi operation tới khi xong (tối đa 5 phút, 1.22)
    async function sync(a) {
      if (stopWrite() || stopApp(a, 'sync')) return;
      const k = await post(a.p && a.p.ma, '/argo/sync/mo', { app: a.ten });
      if (!k || k.loi) { if (refused(k)) markNo(a, 'sync', why_(k)); if (signedOut(k)) endedToast(); else JIG.toast(esc(why_(k)), 'err'); return; }
      const warn = [];
      if (k.dang) warn.push('A sync is already running for this app' + (k.op && k.op.ai ? ', started by ' + k.op.ai : '') + '. Wait for it to finish.');
      if (!k.ban) warn.push('Argo could not read the Git revision of this app, so Jig cannot sync it here.');
      const prune = (k.lech || []).filter((x) => x.bo);
      if (prune.length) warn.push(`${prune.length} ${prune.length === 1 ? 'resource is' : 'resources are'} no longer in Git. Sync keeps ${prune.length === 1 ? 'it' : 'them'} (no prune).`);
      if (k.tu_dong) warn.push('This app also syncs by itself when Git changes.');
      if (k.dang || !k.ban) { JIG.toast(esc(warn.join(' ')), 'warn'); return; }
      const ok = await JIG.confirm({
        title: `Sync ${esc(a.ten)}?`, confirm: 'Sync', danger: onProd(k), typeToConfirm: typeOf(k),
        body: `<p>Argo applies Git to <b>${esc(JIG.env)}</b>.</p><div class="ag-diff"><span class="tag">${esc(a.tag || 'tag unknown')}</span>${icon('right')}<span class="tag ag-new" title="${esc(k.tin && k.tin.chu ? k.tin.chu + (k.tin.ai ? ' — ' + k.tin.ai : '') : 'Git revision of ' + (k.dich || 'HEAD'))}">${esc(short(k.ban))}</span></div>${warn.length ? `<div class="callout" style="margin-top:10px">${icon('alert')}<span>${esc(warn.join(' '))}</span></div>` : ''}${ppWarn(k)}<p class="faint" style="margin:10px 0 0">Jig never prunes or deletes resources on Sync.</p>`,
      });
      if (!ok) return;
      const r = await post(a.p && a.p.ma, '/argo/sync', { ma: k.ma, xac_nhan: typeOf(k) });
      if (!r || !r.ok) { if (refused(r)) markNo(a, 'sync', why_(r)); if (signedOut(r)) endedToast(); else JIG.toast(esc(why_(r)), r && r.kieu === 'khong_ro' ? 'warn' : 'err'); load(true); return; }
      const key = keyOf(a), b = { kind: 'sync', done: false };
      JOBS.set(key, b); redrawRow(a);
      const { end, op, t0 } = await syncWatch(a, k);
      b.done = true; JOBS.delete(key);
      await readRow(findApp(key) || a, { sauGhi: true }); // AC-706: chỉ dòng này; toast lấy tag sau khi đọc
      const cur = findApp(key) || a, n = redrawRow(cur);
      if (!end) { JIG.toast(`Argo sync of <b>${esc(a.ten)}</b> is still not finished after 5 minutes. Open the app in Argo to see why.`, 'warn'); return; }
      if (op.pha !== 'Succeeded') { JIG.toast(`Argo sync of <b>${esc(a.ten)}</b>: ${esc(String(op.pha || '').toLowerCase())}. ${esc(op.chu || '')}`, 'err'); macNote(`${a.ten} on ${a.env}: ${op.pha}`, 'Argo sync finished.'); return; }
      if (n) n.querySelector('.row').classList.add('flash');
      JIG.toast(`Argo sync finished. <b>${esc(a.ten)}</b> runs <code>${esc(cur.tag)}</code>.`, 'ok');
      if (Date.now() - t0 > 15000 || document.hidden) macNote(`${a.ten} on ${a.env}: synced`, 'Argo sync finished.');
    }

    // FR-217 (AC-328): Hard refresh = Argo đọc lại Git và cụm (GET ?refresh=hard ở cầu). Không hộp, không gõ env, không Activity (Q-5).
    // FR-237: luôn bật, cả cụm PROD (đọc bằng token Argo PROD của Keychain). Token hết: endedToast. Lô: hardRefreshMany, tối đa 3 app cùng lúc, đọc lại bảng một lần.
    async function refreshOne(a) {
      const key = keyOf(a), cur = JOBS.get(key);
      if (cur && !cur.done) return { loi: 'ban', cau: BUSY };
      const b = { kind: 'hard', done: false };
      JOBS.set(key, b); redrawRow(a);
      const r = await post(a.p && a.p.ma, '/argo/lam-moi', { app: a.ten });
      b.done = true; if (JOBS.get(key) === b) JOBS.delete(key);
      return r;
    }
    async function hardRefresh(a) {
      const r = await refreshOne(a);
      if (el.isConnected) { if (r && r.ok) await readRow(findApp(keyOf(a)) || a, { sauGhi: true }); else await load(true); } // AC-706: xong thì một dòng, lỗi thì cả bảng
      if (!r || !r.ok) { if (signedOut(r)) endedToast(); else JIG.toast(esc(why_(r)), 'err'); return; }
      JIG.toast(`Hard refresh of <b>${esc(a.ten)}</b> finished.`, 'ok');
    }
    async function hardRefreshMany(xs) {
      const kq = await pool(3, xs, refreshOne);
      if (el.isConnected) await load(true);
      return { ok: kq.filter((r) => r && r.ok).length, loi: kq.filter((r) => !(r && r.ok)).length, kq };
    }
    JIG.argo.hardRefreshMany = hardRefreshMany;
    JIG.argo.freshPlan = freshPlan; // AC-325: AC-326 gọi trước mỗi POST /argo/sync của lô
    JIG.argo.restartPods = restartPods; JIG.argo.hardRefresh = hardRefresh; // AC-381: test hộp một app (gõ env theo cụm) gọi thẳng
    // AC-321: nút Hard refresh của thanh chọn: lô rồi một toast tổng (token hết phiên: một endedToast cho cả lô)
    async function hardRefreshSel(xs) {
      const r = await hardRefreshMany(xs);
      const nm = xs.length === 1 ? `<b>${esc(xs[0].ten)}</b>` : `${xs.length} apps`;
      if (!r.loi) JIG.toast(`Hard refresh of ${nm} finished.`, 'ok');
      if (r.kq.some(signedOut)) endedToast();
      if (r.loi && r.kq.some((x) => !(x && x.ok) && !signedOut(x))) JIG.toast(`Hard refresh of ${nm}: ${r.ok} ok, ${r.loi} failed.`, r.ok ? 'warn' : 'err');
    }
    // ── FR-217 (AC-322): Sync, Restart pods, Reload secrets theo lô: mở kế hoạch từng app (chỉ đọc), MỘT hộp xác nhận, gõ env một lần (Q-2) ──
    // Env E chụp lúc bấm; mọi bước sau gửi xac_nhan: E, không đọc JIG.env giữa lô (W.nhanEnv của shell đổi env không qua busy()).
    // Kế hoạch đầu mở một mình (làm ấm đệm argo-app của cầu), các kế hoạch sau tối đa 4 cùng lúc. Không gọi plan(): nhánh chon-secret của nó mở hộp giữa lô.
    const LO_VERB = { sync: 'Sync', rs: 'Restart pods of', nap: 'Reload secrets of' };
    const openPlan = (kind, a) => (kind === 'sync' ? post(a.p && a.p.ma, '/argo/sync/mo', { app: a.ten }) : post(a.p && a.p.ma, '/argo/xoa/mo', { app: a.ten, viec: kind }));
    const stamp = (k) => { if (k && k.ma && !k.loi) k._luc = Date.now(); return k; };
    // FR-217 (AC-325): kế hoạch của x trước khi gửi. Còn hạn (và không ép) thì dùng nguyên; gần hết hạn hay cầu vừa báo hết hạn (force) thì mở lại kế hoạch
    // của riêng app đó: khớp hộp đã duyệt (planSame) thì trả kế hoạch mới (mã mới), lệch thì {kq: 'bo'} (bỏ qua, lô đi tiếp), token Argo hết phiên {kq: 'phien'},
    // mở lại lỗi {kq: 'loi'}. Không gửi mã cũ, không hỏi lại. Dùng chung cho Restart/Reload (runBatch) và Sync (AC-326).
    async function freshPlan(kind, x, E, force = false) {
      if (!force && !planOld(x.k)) return { k: x.k };
      let k2;
      try { k2 = stamp(await openPlan(kind, x.a)); } catch { k2 = { loi: 'mang', cau: 'Jig cannot be reached.' }; }
      if (signedOut(k2)) return { kq: 'phien', note: why_(k2) };
      if (k2 && k2.loi === 'chon-secret') return { kq: 'bo', note: `${SKIP}. The app now has ${MULTI_ES}.` };
      if (!k2 || k2.loi || !k2.ma) return { kq: 'loi', note: why_(k2) };
      const w = planSame(kind, x.k, k2, E);
      if (w) return { kq: 'bo', note: w };
      x.k = k2;
      return { k: k2 };
    }
    // Kế hoạch không chạy được thì lý do (vào khối Not included), chạy được thì ''
    function planWhy(kind, k, E) {
      if (k && k.loi === 'chon-secret') return MULTI_ES;
      if (!k || k.loi || !k.ma) return why_(k);
      if (k.env && String(k.env).toUpperCase() !== E) return `This app is on ${k.env}, not ${E}.`;
      if (kind === 'sync' && k.dang) return 'A sync is already running for this app.';
      if (kind === 'sync' && !k.ban) return 'Argo could not read the Git revision of this app.';
      return '';
    }
    function planLine(kind, a, k) {
      const name = `<b>${esc(a.ten)}</b>${D.multi && a.p ? ` <span class="faint">${esc(a.p.ten)}</span>` : ''}`;
      if (kind === 'sync') return `<li>${name} <span class="ag-diff"><span class="tag">${esc(a.tag || 'tag unknown')}</span>${icon('right')}<span class="tag ag-new" title="${esc(k.tin && k.tin.chu ? k.tin.chu + (k.tin.ai ? ' — ' + k.tin.ai : '') : 'Git revision of ' + (k.dich || 'HEAD'))}">${esc(short(k.ban))}</span></span></li>`;
      const n = k.so_pod || (k.pods || []).length || a.pods.length;
      return `<li>${name} · ${podLabel(n)}${n === 1 ? ' <span class="badge err">1 pod: down until Ready</span>' : ''}</li>`;
    }
    async function batch(kind, xs, out = []) {
      if (LO.dang || stopWrite()) return null; // AC-379: Argo PROD chưa sẵn sàng thì không mở kế hoạch nào
      LO.dang = true; // trước POST /mo đầu: đổi env bị chặn ngay cả lúc mở kế hoạch
      drawOther(); // AC-556: nút Add tắt suốt lô
      let ok = false;
      try {
        const E = JIG.env, part = D.parts.find((x) => x.k && !x.k.loi), prod = !!part && part.k.cum === 'prod';
        const first = stamp(await openPlan(kind, xs[0]));
        const ks = [first, ...(await pool(4, xs.slice(1), async (a) => stamp(await openPlan(kind, a))))];
        if (ks.some(signedOut)) { endedToast(); return null; } // FR-237: một toast hết phiên cho cả lô, không mở hộp
        xs.forEach((a, i) => { if (refused(ks[i])) markNo(a, actOf(kind), why_(ks[i])); }); // AC-380: cầu từ chối vì quyền: app vào Not included, nút của nó tắt
        const vao = [], bo = [...out];
        xs.forEach((a, i) => { const w = planWhy(kind, ks[i], E); if (w) bo.push({ a, why: w }); else vao.push({ key: keyOf(a), a, k: ks[i] }); });
        if (!vao.length) { JIG.toast(esc(bo.map((x) => `${x.a.ten}: ${x.why}`).join(' ')), 'warn'); return null; }
        const n = vao.length, nm = `${n} ${n === 1 ? 'app' : 'apps'}`;
        const go = (vao[0].k && vao[0].k.go) || (prod ? 'PROD' : E); // FR-237: env phải gõ (PREPROD trên cụm PROD gõ «PROD»), chụp một lần như E (AC-324)
        const ok2 = await JIG.confirm({
          title: `${LO_VERB[kind]} ${nm} on ${esc(E)}?`, danger: kind !== 'sync' || prod, confirm: `${LO_VERB[kind]} ${nm}`, typeToConfirm: go,
          body: `<p>${kind === 'sync' ? `Argo applies Git to <b>${esc(E)}</b> for each app. Jig never prunes or deletes resources on Sync.`
            : kind === 'rs' ? 'Jig deletes the ReplicaSet of each app, one app at a time; Deployment makes new pods with the same tag.'
              : 'Jig deletes the Secret of each app, waits until ExternalSecret makes it again from AWS, then restarts its pods one at a time.'}</p>
            <ol class="ag-plan ag-lo-list">${vao.map((x) => planLine(kind, x.a, x.k)).join('')}</ol>
            ${kind === 'rs' ? `<div class="callout" style="margin-top:10px">${icon('alert')}<span>The service is unavailable until the new pods are Ready (usually 20–60 s). To restart without downtime, open the row and delete pods one by one.</span></div>` : ''}
            ${bo.length ? `<div class="callout" style="margin-top:10px">${icon('alert')}<div><b>Not included</b><ul class="ag-lo-list">${bo.map((x) => `<li><b>${esc(x.a.ten)}</b>: ${esc(x.why)}</li>`).join('')}</ul></div></div>` : ''}
            ${prod && E !== 'PROD' ? `<div class="callout err" style="margin-top:10px">${icon('shield')}<span>${PP_TEXT}</span></div>` : ''}
            ${prod ? `<div class="callout err" style="margin-top:10px">${icon('shield')}<span>This is the <b>PROD</b> cluster. Users see ${kind === 'sync' ? 'the sync' : 'the restart'}.</span></div>` : ''}
            ${kind === 'sync' ? '' : '<p class="faint" style="margin:10px 0 0">Jig cannot undo this.</p>'}`,
        });
        if (!ok2) return null; // Cancel: không POST ghi; kế hoạch tự hết hạn ở cầu
        const luc = Date.now(); vao.forEach((x) => { x.k._luc = x.k._luc || luc; }); // AC-325: tuổi kế hoạch tính từ lúc cầu trả (trước khi người dùng gõ env)
        LO.ds = vao; ok = true;
        return runBatch(kind, vao, E, go);
      } finally { if (!ok) { LO.dang = false; drawOther(); } }
    }
    // Chạy lô đã duyệt. Restart/Reload (AC-324): TUẦN TỰ, app sau chỉ bắt đầu khi app trước Ready; một app hỏng (lỗi, quá hạn chờ Ready, token Argo hết phiên)
    // thì dừng lô, app còn lại Not started. Sync (AC-326): SONG SONG tối đa 3 app (pool), một app lỗi không dừng app khác; trừ token Argo hết phiên
    // (AC-327, FR-237): app chưa gửi thành Not started, app đã gửi theo tới xong; trang bật MỘT endedToast mỗi lô.
    // LO.dang bật suốt lô kể cả lúc chuyển app, tắt sau toast tổng; mọi POST gửi xac_nhan: go (env phải gõ, chụp lúc bấm). Không dựa vào el: rời màn lô vẫn chạy.
    async function runBatch(kind, plans, E, go = E) {
      const kq = [];
      try {
        plans.forEach((x) => { x.tt = 'cho'; ve(x.key); });
        if (kind === 'sync') {
          const het = { co: false }; // AC-327: cầu báo token Argo hết phiên (POST ghi hay mở lại) → app CHƯA gửi không gửi nữa (Not started); app đã gửi theo tới xong
          const rs = await pool(3, plans, async (x) => {
            if (het.co) { x.tt = 'khong'; x.note = ''; ve(x.key); return { kq: 'khong', note: '' }; }
            let r;
            try { r = await syncOne(x, E, het, go); } catch { r = { kq: 'loi', note: 'Jig cannot be reached.' }; }
            x.tt = r.kq === 'ok' || r.kq === 'bo' || r.kq === 'khong' ? r.kq : 'loi'; x.note = r.note || ''; ve(x.key);
            return r;
          });
          plans.forEach((x, i) => kq.push({ x, kq: (rs[i] && rs[i].kq) || 'loi', note: x.note || (rs[i] && rs[i].note) || '' }));
          if (el.isConnected) await load(true); // cầu đã xoá đệm argo-app sau mỗi Sync: đọc lại bảng một lần cho cả lô
          if (kq.some((r) => r.kq === 'phien')) endedToast();
          batchDone(kind, kq, E);
          return { kind, E, kq };
        }
        let stop = null;
        for (const x of plans) {
          if (stop) { x.tt = 'khong'; ve(x.key); kq.push({ x, kq: 'khong', note: '' }); continue; }
          x.tt = 'chay'; ve(x.key);
          let r;
          try {
            let f = await freshPlan(kind, x, E); // AC-325: kế hoạch gần hết hạn thì mở lại trước khi gửi
            r = f.kq ? f : await runJob(x.a, x.k, kind, { E: go, quiet: true });
            if (!f.kq && r && r.het) { f = await freshPlan(kind, x, E, true); r = f.kq ? f : await runJob(x.a, x.k, kind, { E: go, quiet: true }); } // cầu báo hết hạn: mở lại MỘT lần
          } catch { r = { kq: 'loi', note: 'Jig cannot be reached.' }; }
          if (r && r.kq === 'bo') { x.tt = 'bo'; x.note = r.note; ve(x.key); kq.push({ x, kq: 'bo', note: r.note }); continue; } // lệch không phải hỏng: không dừng lô
          x.tt = r && r.kq === 'ok' ? 'ok' : 'loi'; x.note = (r && r.note) || '';
          kq.push({ x, kq: (r && r.kq) || 'loi', note: x.note });
          if (x.tt !== 'ok') stop = x;
        }
        if (el.isConnected) await load(true); // AC-513: follow của lô (quiet) không đọc bảng; đọc một lần cho cả lô
        if (kq.some((r) => r.kq === 'phien')) endedToast();
        batchDone(kind, kq, E);
        return { kind, E, kq };
      } finally { LO.dang = false; plans.forEach((x) => ve(x.key)); drawOther(); }
    }
    // Một app của lô Sync (AC-326): kế hoạch gần hết hạn thì mở lại (AC-325), gửi mã với xac_nhan E trong Project của app; cầu báo hết hạn thì mở lại
    // MỘT lần rồi gửi mã mới (mã cũ không gửi lần hai); gửi được thì theo operation như Sync một app. Trả {kq: ok | loi | bo | phien, note}, không toast.
    // het (AC-327): cờ chung của lô; token Argo hết phiên thì bật NGAY (trước khi trả về) và mọi app chưa gửi dừng trước POST /argo/sync → {kq: 'khong'}.
    async function syncOne(x, E, het = { co: false }, go = E) {
      const a = x.a, key = x.key;
      x.tt = 'chay'; ve(key);
      const phien = (f) => { if (f && f.kq === 'phien') het.co = true; return f; };
      const khong = { kq: 'khong', note: '' };
      let f = phien(await freshPlan('sync', x, E));
      if (f.kq) return f;
      if (het.co) return khong;
      const send = () => post(a.p && a.p.ma, '/argo/sync', { ma: x.k.ma, xac_nhan: go });
      let r = await send();
      if (!(r && r.ok) && planExpired(r)) { f = phien(await freshPlan('sync', x, E, true)); if (f.kq) return f; if (het.co) return khong; r = await send(); }
      if (!r || !r.ok) { if (refused(r)) markNo(a, 'sync', why_(r)); return phien({ kq: signedOut(r) ? 'phien' : 'loi', note: why_(r) }); }
      const b = { kind: 'sync', done: false };
      JOBS.set(key, b); ve(key);
      let w;
      try { w = await syncWatch(a, x.k); } finally { b.done = true; if (JOBS.get(key) === b) JOBS.delete(key); }
      if (!w.end) return { kq: 'loi', note: 'Still not finished after 5 minutes. Open the app in Argo to see why.' };
      if (w.op.pha !== 'Succeeded') return { kq: 'loi', note: `${String(w.op.pha || 'Failed')}. ${w.op.chu || ''}`.trim() };
      return { kq: 'ok', note: '' };
    }
    // FR-217 (AC-326): MỘT toast tổng cuối lô (Sync, Restart, Reload) «x ok, y failed, z skipped, w not started», giữ tới khi bấm (JIG.toast action, AC-331),
    // nút Details mở từng app; luôn báo macOS (lô dài, người dùng có thể đã rời Jig). App bị từ chối vì token Argo hết phiên đếm là failed, app sau nó not started (AC-327); toast hết phiên do runBatch bật một lần.
    const LO_NAME = { sync: 'Sync', rs: TITLE.rs, nap: TITLE.nap };
    const LO_TT = { ok: ['ok', 'OK'], bo: ['warn', 'Skipped'], khong: ['warn', 'Not started'] };
    function batchDone(kind, kq, E) {
      const dem = (k) => kq.filter((r) => r.kq === k).length;
      const ok = dem('ok'), bo = dem('bo'), khong = dem('khong'), loi = kq.length - ok - bo - khong;
      const n = kq.length, head = `${LO_NAME[kind]} of ${n} ${n === 1 ? 'app' : 'apps'} on ${E}`, tong = `${ok} ok, ${loi} failed, ${bo} skipped, ${khong} not started`;
      JIG.toast(`${esc(head)}: ${tong}.`, loi ? 'err' : bo || khong ? 'warn' : 'ok', { action: { label: 'Details', onClick: () => batchDetail(head, kq) }, ms: 0 });
      const bad = kq.find((r) => !LO_TT[r.kq]);
      macNote(head, `${tong}.${bad ? ` ${bad.x.a.ten}: ${bad.note || 'failed'}` : ''}`);
    }
    function batchDetail(head, kq) {
      const line = (r) => {
        const [c, t] = LO_TT[r.kq] || ['err', 'Failed'];
        return `<li><b>${esc(r.x.a.ten)}</b>${D.multi && r.x.a.p ? ` <span class="faint">${esc(r.x.a.p.ten)}</span>` : ''} <span class="badge ${c}">${t}</span>${r.note ? ` <span class="faint">${esc(r.note)}</span>` : ''}</li>`;
      };
      return JIG.modal({ title: esc(head), body: `<ul class="ag-lo-list" data-lo-kq>${kq.map(line).join('')}</ul>` });
    }

    // ── Links: Service nội bộ và HTTPRoute (FR-196, GET /argo/links: managed-resources) ──
    async function links(a, btn) {
      btn.disabled = true;
      const k = await get(a.p && a.p.ma, `/argo/links?app=${q(a.ten)}`);
      btn.disabled = false;
      if (!btn.isConnected) return;
      if (!k || k.loi) { JIG.toast(esc(why_(k)), 'err'); return; }
      const svc = k.svc || [], rt = k.route || [];
      const pf = (s) => `kubectl -n ${s.ns} port-forward svc/${s.ten} ${s.port === 80 ? 8080 : s.port}:${s.port}`;
      popover(btn, `<div class="ag-links">
            ${(svc.length ? svc : [null]).map((s, i) => `<div class="ag-lk"><div class="ag-lk-h">${brand('kubernetes', 14)}<b>Service</b><span class="faint">${!s || s.kieu === 'ClusterIP' ? 'internal · ClusterIP' : `internal · ${esc(s.kieu)}`}</span></div>
              ${s ? `<div class="ag-lk-u mono">${esc(s.url)}</div>
              <div class="ag-lk-a"><button class="btn sm" data-act="copy-svc" data-i="${i}">${icon('copy')}Copy</button><button class="btn ghost sm" data-act="copy-pf" data-i="${i}" data-tip="Open it from your Mac">${icon('terminal')}Copy port-forward</button></div>`
        : '<div class="faint ag-lk-none">This app has no Service.</div>'}</div>`).join('')}
            <div class="ag-lk"><div class="ag-lk-h">${icon('globe')}<b>HTTPRoute</b><span class="faint">external</span></div>
              ${rt.length ? rt.map((r, i) => `<div class="ag-lk-u mono">${esc(r.url)}</div><div class="ag-lk-a"><button class="btn sm" data-act="copy-ext" data-i="${i}">${icon('copy')}Copy</button><button class="btn ghost sm" data-act="open-ext" data-i="${i}">${icon('external')}Open</button></div>`).join('')
        : '<div class="faint ag-lk-none">No HTTPRoute. This service is reachable inside the cluster only.</div>'}</div>
          </div>`, {
        width: 420,
        onClick(act, b) {
          const i = +b.dataset.i || 0;
          if (act === 'copy-svc') JIG.copy(svc[i].url, 'Copied service URL');
          if (act === 'copy-pf') JIG.copy(pf(svc[i]), 'Copied command');
          if (act === 'copy-ext') JIG.copy(rt[i].url, 'Copied URL');
          if (act === 'open-ext') { W.open(rt[i].url, '_blank', 'noopener'); JIG.toast(`Opened <code>${esc(rt[i].url)}</code> in your browser`, 'info'); }
        },
      });
    }

    function openArgo(a) { W.open(appUrl(a.url, a.ten), '_blank', 'noopener'); JIG.toast(`Opened <b>${esc(a.ten)}</b> in Argo CD`, 'info'); }

    function more(a, btn) {
      const busy = rowBusy(a), np = !a.pods.length;
      popover(btn, `<div class="ag-menu" role="menu">
            <button role="menuitem" data-act="sync" ${pgOffA(a, 'sync')} ${a.sync === 'Synced' || busy ? 'disabled' : ''}>${icon('refresh')}Sync…<span class="faint">${a.sync === 'Synced' ? 'Synced' : ''}</span>${a.sync === 'Synced' ? '' : pgNote(a, 'sync')}</button>
            <button role="menuitem" data-act="hard" ${busy ? 'disabled' : ''}>${icon('refresh')}Hard refresh<span class="faint">Git & cluster</span></button>
            <button role="menuitem" data-act="why">${icon('info')}Why?<span class="faint">health & events</span></button>
            <button role="menuitem" data-act="ask">${icon('sparkle')}Ask Claude</button>
            <hr>
            <button role="menuitem" data-act="secret" ${pgOffA(a, 'delete')} ${busy || np || noReload(a) ? 'disabled' : ''}>${icon('key')}Reload secrets…${pgNote(a, 'delete')}</button>
            <button role="menuitem" data-act="restart" ${pgOffA(a, 'delete')} ${busy || np ? 'disabled' : ''}>${icon('replay')}Restart pods…<span class="faint">ReplicaSet</span>${pgNote(a, 'delete')}</button>
            <button role="menuitem" data-act="logs" ${np ? 'disabled' : ''}>${icon('log')}Pod logs</button>
            <hr>
            <button role="menuitem" data-act="argo">${brand('argo', 15)}Open in Argo${icon('external', 'ag-ext')}</button>
          </div>`, { width: 230, onClick: (act) => (act === 'argo' ? openArgo(a) : act === 'ask' ? ask(a) : doAct(act, a, btn)) });
    }

    // Ask Claude (1.22 FR-165): cầu dựng câu hỏi từ Why? và log nó tự đọc, đã che, mở Claude Code trong Terminal; câu của cầu nói đúng việc đã làm
    async function ask(a, pod, c, prev) {
      const r = await post(a.p && a.p.ma, '/argo/hoi', { app: a.ten, ...(pod ? { pod, c: c || '', prev: !!prev } : {}) });
      if (r && r.ok) JIG.toast(`Question about <b>${esc(a.ten)}</b>${pod ? ' · ' + esc(pod) : ''}: ${esc(r.cau || 'Claude Code opened in Terminal.')}`, 'info');
      else JIG.toast(esc(why_(r)), 'err');
    }

    // ── Why? (FR-197): đọc khi mở (M-A5), có đang đọc và lỗi của 1.22 (L2); thêm Last sync, Unhealthy resources, Delete Secret only (M-A10) ──
    function why(a) {
      const d = JIG.drawer({ title: `Why? · ${esc(a.ten)}`, sub: a.ngoai ? `${esc(a.ns)} · ${OTH.sub}. Nothing here changes the app.` : `${esc(a.ns)} · read now. Nothing here changes the app.`, width: 640 });
      let crash = null;
      const when = (s) => { const m = minsAgo(s); return m == null ? '' : JIG.ago(m); };
      const read = async (fresh) => {
        d.el.innerHTML = `<div class="empty" role="status"><span class="spin"></span><div>Reading ${esc(a.ten)} from Argo…</div></div>`;
        const k = await get(a.p && a.p.ma, `/argo/vi-sao?app=${q(a.ten)}${fresh ? '&moi=1' : ''}`);
        if (!d.root.isConnected) return;
        if (!k || k.loi) {
          d.el.innerHTML = `<div class="callout err" role="status">${icon('alert')}<span>${esc(why_(k))}</span></div><div class="ag-why-acts">${k && k.loi === 'dang-nhap' ? `<button class="btn primary" data-w="signin">${icon('signin')}Sign in to Argo</button>` : ''}<button class="btn" data-w="again">${icon('refresh')}Try again</button></div>`;
          return;
        }
        paint(k);
      };
      const paint = (k) => {
        const pods = k.pods || [];
        // AC-551: app ngoài Project không có dòng bảng: pod của Why? là pod cho Pod logs
        if (a.ngoai) { a.pods = pods.map((p) => ({ ten: p.ten, ready: p.health === 'Healthy', tt: p.chu || p.health || '', khoi_dong: p.khoi_dong || 0, luc: p.luc || '', containers: p.containers || [] })); if (!a.ns) a.ns = (pods[0] || {}).ns || ''; }
        crash = pods.find((p) => /CrashLoopBackOff/i.test(p.chu || '') || (p.hong && p.khoi_dong > 0)) || null;
        const health = k.health || a.health || 'Unknown', H = HEALTH[health] || {}, sync = k.sync || a.sync;
        const op = k.op || {}, lech = k.lech || [], ev = k.canh || [];
        const lastSync = op.pha ? `<dl class="ag-why-dl"><dt>Phase</dt><dd><span class="badge ${op.pha === 'Succeeded' ? 'ok' : op.pha === 'Running' ? 'run' : 'err'}">${esc(op.pha)}</span></dd>${op.bat_dau ? `<dt>Started</dt><dd>${esc(when(op.bat_dau))}</dd>` : ''}${op.xong ? `<dt>Finished</dt><dd>${esc(when(op.xong))}</dd>` : ''}<dt>Synced by</dt><dd>${esc(op.ai || 'not recorded by Argo')}</dd>${op.ban || k.ban ? `<dt>Revision</dt><dd><code>${esc(short(op.ban || k.ban))}</code></code>${k.tin && k.tin.chu ? ' · ' + esc(k.tin.chu) + (k.tin.ai ? ' — ' + esc(k.tin.ai) : '') : ''}</dd>` : ''}${op.chu ? `<dt>Message</dt><dd>${esc(op.chu)}</dd>` : ''}</dl>
            ${(op.hong || []).length ? `<div class="list card">${op.hong.map((y) => `<div class="row ag-res"><span class="badge err">${esc(y.kind)}</span><span class="mono">${esc(y.ten)}</span><span class="muted">${esc(y.chu)}</span></div>`).join('')}</div>` : ''}`
          : `<div class="empty">${icon('info')}Argo has no sync operation recorded for this app.</div>`;
        const noWrite = appOff(a, 'delete') || (k.quyen_xoa !== true ? (k.quyen_xoa_cau || 'Your Argo token cannot delete resources of this app.') : ''); // AC-379: Argo PROD chưa sẵn sàng trước
        const noDel = noWrite || (!a.es ? 'This app has no Secret that ExternalSecret makes.' : '');
        // D-19, D-37: Delete pod ở Unhealthy resources (1.22), Restart pods one by one ở Actions; khoá khi token không xoá được, app đang chạy việc, không có pod
        const job = JOBS.get(keyOf(a)), busyW = job && !job.done ? BUSY : '';
        const delPodBtn = (name) => { if (a.ngoai) return ''; const t = noWrite || busyW; return `<button class="btn sm" data-w="delpod" data-pod="${esc(name)}" ${t ? `disabled data-tip="${esc(t)}"` : ''}>${icon('trash')}Delete pod…</button>`; };
        const noRestart = noWrite || busyW || (!pods.length ? NOPOD : '');
        const unhealthy = k.loi_hong ? `<div class="callout">${icon('alert')}<span>${esc(k.loi_hong)}</span></div>`
          : (k.hong || []).length ? `<div class="list card">${k.hong.map((y) => `<div class="row ag-res" data-hong><span class="badge ${(HEALTH[y.health] || {}).badge || ''}">${esc(y.kind)}</span><code title="${esc(y.ten)}">${esc(y.ten)}</code><span class="muted" title="${esc(y.chu)}">${esc(y.health)}${y.chu ? ' · ' + esc(y.chu) : ''}</span>${y.kind === 'Pod' ? delPodBtn(y.ten) : ''}</div>`).join('')}</div>`
            : `<div class="empty">${icon('check')}Every resource of this app is Healthy.</div>`;
        const oos = lech.length || sync === 'OutOfSync' ? `<h4>Out of sync</h4><div class="list card">${(lech.length ? lech : [{ kind: 'Deployment', ten: a.deploy || a.ten }]).map((x) => `<div class="row ag-res"><span class="badge warn">${esc(x.kind)}</span><span class="mono">${esc(x.ten)}</span>${x.kind === 'Deployment' ? `<span class="ag-diff"><span class="tag">${esc(a.tag || 'tag unknown')}</span>${icon('right')}<span class="tag ag-new">${esc(short(k.ban) || '?')}</span></span>` : `<span class="faint">${esc(x.tt || '')}</span>`}</div>`).join('')}</div>` : '';
        d.el.innerHTML = `<div class="ag-why-d">
          <div class="ag-why-sum"><div><span class="faint">Health</span><b class="h-${esc(health)}"><span class="dot ${H.dot || ''}"></span>${esc(health)}</b></div><div><span class="faint">Sync</span><b>${esc(sync)}</b></div><div><span class="faint">Pods</span><b class="mono">${readyOf(a)}/${repl(a)}</b></div></div>
          ${k.chu && health !== 'Healthy' ? `<p class="faint ag-why-chu">${esc(k.chu)}</p>` : ''}
          <h4>Last sync</h4>${lastSync}
          <h4>Unhealthy resources</h4>${unhealthy}
          ${oos}
          ${crash ? `<h4>The cause is in the pod</h4><div class="callout err">${icon('alert')}<span>Pod <code>${esc(crash.ten)}</code> is in <b>CrashLoopBackOff</b> (restarted ${crash.khoi_dong} times). Last log line:<br><code data-last>Reading…</code></span></div>` : ''}
          <h4>Warning events · last hour</h4>
          ${k.loi_canh ? `<div class="callout">${icon('alert')}<span>${esc(k.loi_canh)}</span></div>` : ev.length ? `<div class="list card">${ev.map((y) => `<div class="row ag-ev"><span class="dot warn"></span><b>${esc(y.ly_do)}</b><span class="muted">${esc(y.chu)}${y.so > 1 ? ' ×' + y.so : ''}</span><span class="faint">${esc(when(y.luc))}</span></div>`).join('')}</div>` : `<div class="empty">${icon('check')}No warning events in the last hour.</div>`}
          <div class="ag-why-acts">
            <button class="btn primary" data-w="ask">${icon('sparkle')}Ask Claude</button>
            ${crash ? `<button class="btn" data-w="log">${icon('log')}Logs of ${esc(crash.ten.slice(-5))}</button>` : ''}
            ${a.ngoai && pods.length ? `<button class="btn" data-w="logs">${icon('log')}Logs</button>` : ''}
            ${sync === 'OutOfSync' && !a.ngoai ? `<button class="btn" data-w="sync"${pgOffA(a, 'sync')}>${icon('refresh')}Sync…</button>${pgNote(a, 'sync')}` : ''}
            <span class="grow"></span><button class="btn ghost" data-w="argo">${icon('external')}Open in Argo</button>
          </div>
          ${a.ngoai ? '' : `<h4>Actions</h4><div class="list card"><div class="row ag-res ag-act"><span class="badge">Secret</span><span class="muted">Delete Secret only. ExternalSecret makes it again within seconds; running pods keep the old values until they restart.</span><button class="btn sm" data-w="secret" ${noDel ? `disabled data-tip="${esc(noDel)}"` : ''}>${icon('trash')}Delete Secret…</button></div>
            <div class="row ag-res ag-act"><span class="badge">Pods</span><span class="muted">Restart pods one by one. Jig deletes one pod at a time and waits until its new pod is Ready, so the app keeps serving.</span><button class="btn sm" data-w="restart1" ${noRestart ? `disabled data-tip="${esc(noRestart)}"` : ''}>${icon('replay')}Restart one by one…</button>${noRestart ? '' : pgNote(a, 'delete')}</div></div>`}
        </div>`;
        if (crash) lastLine(crash);
      };
      // Dòng log cuối của pod crash: log lần chạy trước (pod đã restart), dòng có lỗi cuối cùng
      const lastLine = async (p) => {
        const r = await get(a.p && a.p.ma, `/argo/log?app=${q(a.ten)}&pod=${q(p.ten)}&c=${q((p.containers || [])[0] || '')}&prev=1`);
        const n = d.el.querySelector('[data-last]'); if (!n) return;
        const ls = (r && r.dong) || [];
        n.textContent = r && r.loi ? why_(r) : ([...ls].reverse().find((x) => LEVEL(x) === 'error') || ls[ls.length - 1] || 'The container wrote no log before it stopped.');
      };
      d.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-w]'); const w = b && b.dataset.w; if (!w) return;
        if (w === 'again') read(true);
        if (w === 'signin') signIn();
        if (w === 'ask') ask(a, crash ? crash.ten : '', crash ? (crash.containers || [])[0] : '', true);
        if (w === 'log') { d.close(); logs(a, crash && crash.ten); }
        if (w === 'logs') { d.close(); logs(a); }
        if (a.ngoai && /^(sync|secret|restart1|delpod)$/.test(w)) return; // AC-551: app ngoài Project chỉ đọc (cầu cũng chặn, FR-165)
        if (w === 'sync') { d.close(); sync(a); }
        if (w === 'argo') openArgo(a);
        if (w === 'secret') { d.close(); deleteSecretOnly(a); }
        if (w === 'restart1') { d.close(); restartOneByOne(a); }
        if (w === 'delpod') { d.close(); deletePod(a, b.dataset.pod); }
      });
      read(false);
    }

    // ── Pod logs (FR-198): Live tail thật (GET /argo/log/song, NDJSON), tìm, lọc mức; Download, Show full như 1.22; Copy, Wrap, Refresh (M-A11) ──
    function logs(a, podName) {
      const pods = a.pods;
      let pod = pods.find((p) => p.ten === podName) || pods.find((p) => !p.ready) || pods[0];
      if (!pod) return;
      const prevOn = (p) => p.khoi_dong > 0 && !p.ready; // M-A4: log lần chạy hiện tại của pod crash thường rỗng
      const L = { st: { level: 'all', q: '', cur: 0, live: !prevOn(pod), prev: prevOn(pod), full: false, wrap: true }, lines: [], ctl: null, c: '', err: '', hits: 0 };
      const win = 'w' + Math.random().toString(36).slice(2, 10);
      const d = JIG.drawer({
        title: `${brand('kubernetes', 16)} Pod logs · ${esc(a.ten)}`, sub: `${esc(a.ns)} · values that look like passwords or tokens are replaced with [hidden by Jig]`, width: 980,
        onClose: () => stopLive(),
      });
      d.root.classList.add('ag-log-drawer');
      d.el.innerHTML = `
          <div class="ag-lg-bar">
            <select class="select" data-l="pod" aria-label="Pod">${pods.map((p) => `<option ${p === pod ? 'selected' : ''}>${esc(p.ten)}</option>`).join('')}</select>
            <select class="select" data-l="ctr" aria-label="Container"></select>
            <label class="ag-lg-prev" data-tip="Log of the container before its last restart"><input type="checkbox" class="switch" data-l="prev">Previous run</label>
            <span class="grow"></span>
            <button class="btn sm ag-live on" data-l="live" aria-pressed="true"><span class="ag-live-dot"></span><span data-live-t>Live</span></button>
            <button class="btn sm" data-l="dl">${icon('download')}Download</button>
            <button class="btn sm" data-l="ask">${icon('sparkle')}Ask Claude</button>
            <button class="btn ghost icon sm" data-l="copy" data-tip="Copy the lines shown" aria-label="Copy">${icon('copy')}</button>
            <button class="btn ghost icon sm" data-l="wrap" data-tip="Wrap long lines" aria-label="Wrap" aria-pressed="true">${icon('wrap')}</button>
            <button class="btn ghost icon sm" data-l="re" data-tip="Read the log again" aria-label="Refresh">${icon('refresh')}</button>
          </div>
          <div class="ag-lg-bar">
            <label class="search ag-lg-q"><span class="sr">Search log</span>${icon('search')}<input class="input" data-l="q" placeholder="Search log…" autocomplete="off" spellcheck="false"></label>
            <span class="ag-lg-hits faint" data-hits></span>
            <button class="btn ghost icon sm" data-l="up" aria-label="Previous match" data-tip="Previous · ⇧↵" disabled>${icon('chev-up')}</button>
            <button class="btn ghost icon sm" data-l="down" aria-label="Next match" data-tip="Next · ↵" disabled>${icon('chevron')}</button>
            <span class="grow"></span>
            <div class="seg ag-lv" data-l="lv" role="group" aria-label="Level">${[['all', 'All'], ['info', 'Info+'], ['warn', 'Warn+'], ['error', 'Error']].map(([k, t]) => `<button data-lv="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}</div>
          </div>
          <div class="ag-lg-box"><pre class="log ag-lg" data-log tabindex="0" aria-label="Log lines"></pre><button class="btn sm ag-jump" data-l="jump" hidden>${icon('chevron')}Jump to latest</button></div>
          <div class="ag-lg-foot faint"><span data-stat></span><span class="grow"></span><span data-full>Showing the last 200 lines · <button class="ag-lnk" data-l="full">Show full</button></span></div>`;
      const g = (s) => d.el.querySelector(s), box = g('[data-log]');
      const LV = { debug: 0, info: 1, warn: 2, error: 3 }, MIN = { all: 0, info: 1, warn: 2, error: 3 };
      const CAP = 600; // bộ đệm Live như prototype
      g('[data-l=prev]').checked = L.st.prev;

      const shown = () => L.lines.filter((l) => LV[l.lv] >= MIN[L.st.level]);
      const rx = () => (L.st.q ? new RegExp(L.st.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig') : null);
      // AC-515 (Q1-10 a): quá VWIN dòng (Show full) thì chỉ dựng một cửa sổ ≤ VW dòng quanh chỗ đang cuộn, hai phần đệm giữ tổng chiều cao.
      // ≤ VWIN dòng (Live CAP 600, 200 dòng cuối) đi đường cũ, chữ và HTML không đổi.
      const VWIN = 2000, VW = 600, VOVER = 200, VEDGE = 60, VH0 = 18;
      const V = { on: false, v: [], mk: null, idx: [], s: 0, e: 0, h: VH0, raf: 0 };
      const rowHtml = (l, mk, n) => `<span class="ag-ln lv-${l.lv} ${n >= 0 ? 'hit' : ''}" ${n >= 0 ? `data-hit="${n}"` : ''}><span class="l-ts">${esc(clock(l.ts))}</span><span class="ag-lvl">${l.lv.toUpperCase()}</span><span class="ag-msg">${mk ? esc(l.msg).replace(mk, (x) => `<mark>${x}</mark>`) : esc(l.msg)}</span></span>`;
      const pad = (px) => `<span class="ag-pad" style="display:block;height:${Math.max(0, Math.round(px))}px"></span>`;
      // Vẽ dòng [s, e) của V.v, đặt scrollTop về dòng `at` (null thì giữ chỗ đang cuộn); chiều cao dòng đo lại từ các dòng vừa dựng
      function vDraw(at) {
        const n = V.v.length, vis = Math.ceil((box.clientHeight || 0) / V.h) || 40;
        const top = at == null ? Math.floor((box.scrollTop || 0) / V.h) : at, off = at == null ? (box.scrollTop || 0) - top * V.h : 0;
        let s = Math.max(0, top - VOVER); const e = Math.min(n, s + Math.max(VW, vis + 2 * VOVER)); s = Math.max(0, Math.min(s, e - VW));
        V.s = s; V.e = e;
        const mk = V.mk, hitAt = (i) => { if (!mk) return -1; let lo = 0, hi = V.idx.length; while (lo < hi) { const m = (lo + hi) >> 1; if (V.idx[m] < i) lo = m + 1; else hi = m; } return V.idx[lo] === i ? lo : -1; };
        let html = pad(s * V.h);
        for (let i = s; i < e; i++) html += rowHtml(V.v[i], mk, hitAt(i));
        box.innerHTML = html + pad((n - e) * V.h);
        const k = box.children, a = k[1], b = k[k.length - 2];
        const h = a && b && a.offsetHeight > 0 && e > s ? (b.offsetTop + b.offsetHeight - a.offsetTop) / (e - s) : 0;
        if (h > 0 && Math.abs(h - V.h) > 0.5) { V.h = h; k[0].style.height = `${Math.round(s * h)}px`; k[k.length - 1].style.height = `${Math.round((n - e) * h)}px`; }
        box.scrollTop = top * V.h + off;
      }
      // Cuộn trong cửa sổ đã dựng thì không dựng lại; gần mép cửa sổ (còn dòng ở phía đó) thì dời cửa sổ
      box.addEventListener('scroll', () => {
        if (!V.on || V.raf) return;
        V.raf = 1;
        (W.requestAnimationFrame || ((f) => setTimeout(f, 16)))(() => {
          V.raf = 0; if (!V.on) return;
          const top = Math.floor((box.scrollTop || 0) / V.h), vis = Math.ceil((box.clientHeight || 0) / V.h) || 40;
          if ((top < V.s + VEDGE && V.s > 0) || (top + vis > V.e - VEDGE && V.e < V.v.length)) { vDraw(null); markCur(false); }
        });
      }, { passive: true });
      function paintBig(v, toEnd, toHit) {
        const q = L.st.q, t = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
        V.on = true; V.v = v; V.mk = q ? new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig') : null;
        V.idx = []; if (t) for (let i = 0; i < v.length; i++) if (t.test(v[i].msg)) V.idx.push(i);
        const hits = V.idx.length;
        box.classList.toggle('ag-nowrap', !L.st.wrap);
        // Ô tìm đổi: dòng khớp đầu (L.st.cur) ngoài màn thì dựng ngay cửa sổ quanh nó, markCur sau đó chỉ cuộn (một lần dựng mỗi lần tìm)
        const vis = Math.ceil((box.clientHeight || 0) / V.h) || 40, top = Math.floor((box.scrollTop || 0) / V.h), hi = V.idx[Math.min(L.st.cur, hits - 1)];
        vDraw(toEnd ? Math.max(0, v.length - vis) : toHit && hits && (hi < top || hi >= top + vis) ? Math.max(0, hi - Math.floor(vis / 2)) : null);
        if (L.err) box.insertAdjacentHTML('beforeend', `<span class="callout err">${icon('alert')}<span>${esc(L.err)}</span></span>`);
        L.hits = hits; if (L.st.cur >= hits) L.st.cur = Math.max(0, hits - 1);
        g('[data-hits]').innerHTML = q ? (hits ? `<b>${L.st.cur + 1}</b> of ${hits} lines` : '<span class="ag-bad">No line matches</span>') : '';
        g('[data-l=up]').disabled = g('[data-l=down]').disabled = !hits;
        markCur(false);
        g('[data-stat]').textContent = `${v.length} lines${L.st.level !== 'all' ? ` at ${L.st.level}+` : ''} · ${pod.ten}`;
        if (toEnd) box.scrollTop = box.scrollHeight;
      }
      function paint(keepScroll, toEnd, toHit) {
        const big = !(L.err && !L.lines.length) && shown();
        if (big && big.length > VWIN) return paintBig(big, toEnd, toHit);
        V.on = false; V.v = [];
        const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
        const r = rx(), v = big || shown(); let hits = 0;
        box.classList.toggle('ag-nowrap', !L.st.wrap);
        if (L.err && !L.lines.length) box.innerHTML = `<span class="callout err">${icon('alert')}<span>${esc(L.err)}</span></span>`;
        else {
          box.innerHTML = v.map((l) => {
            let m = esc(l.msg); const hit = r && r.test(l.msg); if (r) r.lastIndex = 0;
            if (hit) { m = m.replace(new RegExp(esc(L.st.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (x) => `<mark>${x}</mark>`); hits++; }
            return `<span class="ag-ln lv-${l.lv} ${hit ? 'hit' : ''}" ${hit ? `data-hit="${hits - 1}"` : ''}><span class="l-ts">${esc(clock(l.ts))}</span><span class="ag-lvl">${l.lv.toUpperCase()}</span><span class="ag-msg">${m}</span></span>`;
          }).join('') || `<span class="faint">${L.lines.length ? 'No line matches this level.' : 'The container has written no log yet.'}</span>`;
          if (L.err) box.insertAdjacentHTML('beforeend', `<span class="callout err">${icon('alert')}<span>${esc(L.err)}</span></span>`);
        }
        L.hits = hits; if (L.st.cur >= hits) L.st.cur = Math.max(0, hits - 1);
        g('[data-hits]').innerHTML = L.st.q ? (hits ? `<b>${L.st.cur + 1}</b> of ${hits} lines` : '<span class="ag-bad">No line matches</span>') : '';
        g('[data-l=up]').disabled = g('[data-l=down]').disabled = !hits;
        markCur(false);
        g('[data-stat]').textContent = `${v.length} lines${L.st.level !== 'all' ? ` at ${L.st.level}+` : ''} · ${pod.ten}`;
        if (L.st.live && (atBottom || !keepScroll) && !L.st.q) box.scrollTop = box.scrollHeight;
      }
      function markCur(scroll = true) {
        box.querySelectorAll('.cur').forEach((x) => x.classList.remove('cur'));
        // AC-515: dòng khớp hiện tại nằm ngoài cửa sổ ảo thì dời cửa sổ tới nó trước
        if (V.on && scroll && L.hits) { const i = V.idx[L.st.cur]; if (i < V.s || i >= V.e) vDraw(Math.max(0, i - Math.floor((Math.ceil((box.clientHeight || 0) / V.h) || 40) / 2))); }
        const c = box.querySelector(`[data-hit="${L.st.cur}"]`); if (!c) return;
        c.classList.add('cur'); if (scroll) c.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      const jumpTo = (dir) => { if (!L.hits) return; L.st.cur = (L.st.cur + dir + L.hits) % L.hits; g('[data-hits]').innerHTML = `<b>${L.st.cur + 1}</b> of ${L.hits} lines`; markCur(); };
      const setLive = (on) => {
        L.st.live = on; const b = g('[data-l=live]'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
        g('[data-live-t]').textContent = on ? 'Live' : 'Paused';
        if (on) { box.scrollTop = box.scrollHeight; g('[data-l=jump]').hidden = true; }
      };
      const skel = () => { V.on = false; box.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="skel" style="width:${40 + (i * 23) % 55}%;margin:6px 0"></div>`).join(''); };
      const footer = (r) => {
        const f = g('[data-full]');
        if (L.st.full && r) f.textContent = `Showing the whole run · ${r.tong != null ? r.tong : r.dong.length} lines${r.cat ? ` (the last ${r.dong.length} are shown; Download has every line)` : ''}`;
        else f.innerHTML = 'Showing the last 200 lines · <button class="ag-lnk" data-l="full">Show full</button>';
      };
      function stopLive() { if (L.ctl) { try { L.ctl.abort(); } catch { /* đã đóng */ } L.ctl = null; } }
      // Live: cầu đẩy 200 dòng cuối rồi từng dòng mới (đã che). Đóng drawer, Paused, đổi pod hay container thì huỷ yêu cầu: cầu giết tiến trình con
      async function startLive() {
        stopLive();
        const ctl = new AbortController(); L.ctl = ctl;
        L.lines = []; L.nNew = 0; L.err = ''; skel();
        let res;
        try { res = await W.fetch(`/argo/log/song?app=${q(a.ten)}&pod=${q(pod.ten)}&c=${q(L.c)}&w=${win}`, { cache: 'no-store', headers: hdr(a.p && a.p.ma), signal: ctl.signal }); }
        catch { if (L.ctl === ctl) { L.err = 'Jig cannot be reached.'; paint(false); } return; }
        if ((res.headers.get('Content-Type') || '').startsWith('application/json')) { const k = await res.json().catch(() => ({})); if (L.ctl === ctl) { L.err = why_(k); L.ctl = null; paint(false); } return; }
        const rd = res.body.getReader(), dec = new TextDecoder();
        let buf = '', first = true, t = 0;
        const flush = () => {
          t = 0; if (L.ctl !== ctl && !L.err) return;
          if (L.lines.length > CAP) L.lines.splice(0, L.lines.length - CAP);
          // Như tick của prototype: k dòng cuối đang hiện (sau lọc mức) mang .new, k = số dòng mới của đợt này
          const k = first ? 0 : L.nNew; L.nNew = 0;
          if (L.st.live || first) { paint(!first); if (k) { const v = box.querySelectorAll('.ag-ln'); for (let i = Math.max(0, v.length - k); i < v.length; i++) v[i].classList.add('new'); } }
          first = false;
        };
        try {
          for (;;) {
            const { value, done } = await rd.read(); if (done) break;
            buf += dec.decode(value, { stream: true });
            let i;
            while ((i = buf.indexOf('\n')) >= 0) {
              const ln = buf.slice(0, i); buf = buf.slice(i + 1);
              if (!ln.trim()) continue;
              let v; try { v = JSON.parse(ln); } catch { continue; }
              if (typeof v.l === 'string') { L.lines.push({ lv: LEVEL(v.l), ts: v.t, msg: v.l }); if (!first) L.nNew = (L.nNew || 0) + 1; }
              else if ('het' in v && v.het) L.err = v.cau || why_({ loi: v.het });
            }
            if (!t) t = setTimeout(flush, first ? 0 : 120);
          }
        } catch { /* huỷ hay đứt */ }
        // Luồng hết: vẽ nốt các dòng tới sau lần vẽ cuối (flush bỏ qua khi L.ctl đã khác ctl, nên vẽ trước rồi mới bỏ ctl)
        if (L.ctl === ctl) { clearTimeout(t); flush(); L.ctl = null; if (L.st.live) setLive(false); }
      }
      // Previous run, Show full: đọc một lần (GET /argo/log), không Live
      async function readOnce() {
        stopLive(); L.err = ''; skel();
        const r = await get(a.p && a.p.ma, `/argo/log?app=${q(a.ten)}&pod=${q(pod.ten)}&c=${q(L.c)}${L.st.prev ? '&prev=1' : ''}${L.st.full ? '&full=1' : ''}`);
        if (!d.root.isConnected) return;
        if (!r || r.loi) { L.lines = []; L.err = why_(r); paint(false); return; }
        L.lines = r.dong.map((x, i) => ({ lv: LEVEL(x), ts: (r.gio || [])[i] || '', msg: x }));
        footer(r); paint(false, true);
        box.scrollTop = box.scrollHeight;
      }
      const reload = () => { footer(null); if (L.st.live && !L.st.prev && !L.st.full) startLive(); else readOnce(); };
      // Container: GET /argo/log/c (AC-512: cầu đọc resource-tree và manifest của đúng pod, đệm 60 giây; không chạy Why?)
      async function containers() {
        const k = await get(a.p && a.p.ma, `/argo/log/c?app=${q(a.ten)}&pod=${q(pod.ten)}`);
        const cs = (k && !k.loi && k.containers) || [];
        L.c = cs[0] || '';
        g('[data-l=ctr]').innerHTML = cs.map((c) => `<option>${esc(c)}</option>`).join('');
        if (!cs.length) { L.err = k && k.loi ? why_(k) : 'Jig could not read the containers of this pod.'; L.lines = []; paint(false); return false; }
        return true;
      }
      d.el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-l],[data-lv]'); if (!b) return;
        if (b.dataset.lv) { L.st.level = b.dataset.lv; g('[data-l=lv]').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); L.st.cur = 0; paint(false); return; }
        const k = b.dataset.l;
        if (k === 'live') {
          const on = !L.st.live; setLive(on);
          if (on) { L.st.prev = false; L.st.full = false; g('[data-l=prev]').checked = false; footer(null); if (!L.ctl) startLive(); else paint(false); }
        }
        if (k === 'jump') { setLive(true); if (!L.ctl) startLive(); else paint(false); }
        if (k === 'up') { qNow(); jumpTo(-1); }
        if (k === 'down') { qNow(); jumpTo(1); }
        if (k === 'dl') {
          b.disabled = true; b.innerHTML = '<span class="spin"></span>Downloading…';
          const r = await post(a.p && a.p.ma, '/argo/log/tai', { app: a.ten, pod: pod.ten, c: L.c, prev: L.st.prev });
          b.disabled = false; b.innerHTML = `${icon('download')}Download`;
          if (r && r.ok) {
            const t = JIG.toast(`Saved to Downloads: <code>${esc(r.ten)}</code> · ${r.dong} lines${r.an ? ` · ${r.an} ${r.an === 1 ? 'secret value' : 'secret values'} hidden` : ''} <button class="ag-lnk" data-finder>Show in Finder</button>`, 'ok');
            t.querySelector('[data-finder]').onclick = async () => { const x = await post(a.p && a.p.ma, '/argo/log/finder', { ten: r.ten }); if (x && x.loi) JIG.toast(esc(x.cau || 'Finder did not open.'), 'err'); };
          } else JIG.toast(esc((r && r.cau) || 'Jig could not save the log.'), 'err');
        }
        if (k === 'ask') ask(a, pod.ten, L.c, L.st.prev);
        if (k === 'full') { e.preventDefault(); L.st.full = true; setLive(false); readOnce(); }
        if (k === 'copy') {
          const lines = shown();
          try { await W.navigator.clipboard.writeText(lines.map((l) => l.msg).join('\n')); JIG.toast(`Copied ${lines.length} lines. Hidden values stay hidden.`, 'ok'); }
          catch { JIG.toast('Jig could not copy. Select the lines and press ⌘C.', 'err'); }
        }
        if (k === 'wrap') { L.st.wrap = !L.st.wrap; b.setAttribute('aria-pressed', String(L.st.wrap)); box.classList.toggle('ag-nowrap', !L.st.wrap); if (V.on) { vDraw(null); markCur(false); } }
        if (k === 're') reload();
      });
      d.el.addEventListener('change', async (e) => {
        const k = e.target.dataset.l;
        if (k === 'pod') {
          pod = pods.find((p) => p.ten === e.target.value) || pod; L.st.full = false; L.st.prev = prevOn(pod); g('[data-l=prev]').checked = L.st.prev;
          setLive(!L.st.prev); stopLive(); skel(); if (await containers()) reload();
        }
        if (k === 'ctr') { L.c = e.target.value; L.st.full = false; reload(); }
        if (k === 'prev') { L.st.prev = e.target.checked; L.st.full = false; if (L.st.prev) setLive(false); reload(); }
      });
      const qi = g('[data-l=q]');
      // AC-515: log lớn (> VWIN dòng) thì ô tìm chờ 120 ms sau phím cuối; Enter, ↑, ↓ chạy ngay phần đang chờ rồi mới nhảy
      let qT = 0;
      const qRun = () => { qT = 0; L.st.q = qi.value.trim(); L.st.cur = 0; paint(true, false, true); if (L.hits) markCur(); };
      const qNow = () => { if (qT) { clearTimeout(qT); qRun(); } };
      qi.addEventListener('input', () => { clearTimeout(qT); qT = 0; if (L.lines.length > VWIN) qT = setTimeout(qRun, 120); else qRun(); });
      qi.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown') qNow();
        if (e.key === 'Enter') { e.preventDefault(); jumpTo(e.shiftKey ? -1 : 1); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); jumpTo(e.key === 'ArrowUp' ? -1 : 1); }
      });
      // Cuộn lên khi đang Live → Paused, hiện nút về cuối; luồng vẫn giữ nên Jump to latest không đọc lại
      box.addEventListener('wheel', (e) => { if (e.deltaY < 0 && L.st.live) { setLive(false); g('[data-l=jump]').hidden = false; } }, { passive: true });
      setLive(L.st.live);
      skel();
      containers().then((ok) => { if (ok && d.root.isConnected) reload(); });
      setTimeout(() => qi.focus(), 350);
    }

    // ── Điều phối hành động ──
    function doAct(act, a, btn, extra) {
      if (act === 'toggle') {
        const k = keyOf(a);
        if (st.open.has(k)) st.open.delete(k); else { st.open.add(k); readRevision(a); readAws(a); }
        const n = redrawRow(a); if (n && st.open.has(k)) n.querySelector('.ag-detail')?.classList.add('in');
        return undefined;
      }
      if (act === 'secret') return reloadSecrets(a);
      if (act === 'restart') return restartPods(a);
      if (act === 'links') return links(a, btn);
      if (act === 'logs') return logs(a);
      if (act === 'podlog') return logs(a, extra);
      if (act === 'delpod') return deletePod(a, extra);
      if (act === 'more') return more(a, btn);
      if (act === 'why') return why(a);
      if (act === 'sync') return sync(a);
      if (act === 'hard') return hardRefresh(a);
      if (act === 'copytag') return JIG.copy(a.tag, 'Copied tag');
      if (act === 'aws') return JIG.copy(a.aws, 'Copied AWS secret name');
      return undefined;
    }
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (b?.dataset.a === 'clear') { st.q = ''; st.health = ''; st.group = ''; $('[data-q]').value = ''; $('[data-grp]').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(!x.dataset.g))); drawSum(); draw(); othOff(); return; }
      const pk = e.target.closest('[data-pick]');
      if (pk) { const it = pk.closest('[data-app]'), a = it && findApp(it.dataset.app); if (a) togglePick(a); return; }
      if (b?.dataset.a === 'retry') { load(true); return; }
      if (b?.dataset.a === 'signin') { signIn(); return; }
      if (b?.dataset.a === 'setup') { openSetup(b.dataset.to); return; }
      const item = e.target.closest('[data-app]'); if (!item) return;
      const a = findApp(item.dataset.app); if (!a) return;
      if (b) { e.stopPropagation(); doAct(b.dataset.a, a, b, b.dataset.pod); return; }
      // Bấm vào vùng trống của dòng chính → mở/đóng chi tiết
      if (e.target.closest('.ag-row') && !e.target.closest('button,a,input,[data-pk]')) doAct('toggle', a); // [data-pk]: bấm vào ô chọn đang khoá (AC-320) không mở chi tiết
    });

    el.querySelector('[data-a=refresh]').onclick = () => { dropFailed(); if (st.mode === 'cmp') drawCmp(); else { st.qMoi = true; load(true); if (st.q.length >= OTH_MIN && !LO.dang) findOther(true); } };
    const qi = $('[data-q]');
    qi.addEventListener('input', () => { st.q = qi.value.trim().toLowerCase(); st.sel = -1; refilter(); findSoon(); });
    $('[data-grp]').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; st.group = b.dataset.g; $('[data-grp]').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); st.sel = -1; refilter(); });
    // Phím: / tìm (prototype); ↑↓ chọn hàng, Enter mở Why?, s xếp theo Last sync (M-A9, 1.22), x chọn dòng đang trỏ (FR-216). Không ăn phím khi đang gõ hay có hộp,
    // ngăn kéo, popover; ô chọn .check đang focus không phải đang gõ
    const keys = (e) => {
      if (!el.isConnected) { W.removeEventListener('keydown', keys); return; }
      const ae = document.activeElement;
      if ((/INPUT|TEXTAREA|SELECT/.test(ae?.tagName) && !ae.classList?.contains('check')) || document.querySelector('.backdrop,.drawer-wrap,.ag-pop') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); qi.focus(); return; }
      if (st.mode === 'cmp' || !D.ok) return;
      const v = visible();
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && v.length) {
        e.preventDefault();
        st.sel = Math.max(0, Math.min(v.length - 1, st.sel + (e.key === 'ArrowDown' ? 1 : -1)));
        list.querySelectorAll('.ag-row.sel').forEach((x) => x.classList.remove('sel'));
        const n = list.querySelectorAll('.ag-item')[st.sel]; if (n) { n.querySelector('.ag-row').classList.add('sel'); n.scrollIntoView({ block: 'nearest' }); }
      }
      if (e.key === 'Enter' && v[st.sel] && !/^(BUTTON|A)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); why(v[st.sel]); } // Enter trên nút đang focus là bấm nút đó
      if (e.key === 'x' && v[st.sel]) { e.preventDefault(); togglePick(v[st.sel]); }
      if (e.key === 's') { st.sort = st.sort && st.sort.k === 'sync' ? { k: 'sync', c: -st.sort.c } : { k: 'sync', c: -1 }; drawHead(); draw(); }
    };
    W.addEventListener('keydown', keys);
    const onTheme = () => {
      if (!el.isConnected) { W.removeEventListener('jig-theme', onTheme); return; }
      const h = st.mode === 'cmp' && st.cmpHead && $('[data-cmp] .ag-cmp-row.head');
      if (h) h.outerHTML = st.cmpHead();
    };
    W.addEventListener('jig-theme', onTheme);
    // Shell báo workspace (1.22 khiWs; gọi cả lúc mới mở trang): chỉ đọc lại khi bộ Project của workspace đổi, như 1.22, để mở màn không đọc Argo hai lần bỏ đệm
    const projSig = () => JSON.stringify((many() || []).map((p) => p.ma));
    let sig = projSig();
    window.khiWs = () => {
      const s = projSig(); if (s === sig) return; sig = s;
      const b = el.querySelector('.page-head p b'); if (b) b.textContent = (W.JIG_DU_AN && projName(W.JIG_DU_AN)) || JIG.ws().ten || '';
      load(true);
    };

    drawHead();
    if (!nhoProd) load();
    CO.lai = () => { if (el.isConnected) readCo(); };
    readCo();
  },
});
