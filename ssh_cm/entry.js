// Trình đọc tệp của tab SSH: CodeMirror 6 đóng gói một tệp, cầu phục vụ tại /ssh/cm.js. Màu lấy từ biến CSS của trang.
import { EditorView, ViewPlugin, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars } from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { search, searchKeymap, highlightSelectionMatches, openSearchPanel, closeSearchPanel, searchPanelOpen, getSearchQuery } from '@codemirror/search';
import { syntaxHighlighting, HighlightStyle, foldGutter, foldKeymap, bracketMatching, indentOnInput, StreamLanguage } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { python } from '@codemirror/lang-python';
import { go } from '@codemirror/lang-go';
import { yaml } from '@codemirror/lang-yaml';
import { sql } from '@codemirror/lang-sql';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { markdown } from '@codemirror/lang-markdown';
import { xml } from '@codemirror/lang-xml';
import { java } from '@codemirror/lang-java';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { toml } from '@codemirror/legacy-modes/mode/toml';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { nginx } from '@codemirror/legacy-modes/mode/nginx';
import { diff } from '@codemirror/legacy-modes/mode/diff';
import { marked } from 'marked';

// Log không có cú pháp chuẩn: tô mức độ, thời gian và số để mắt lướt nhanh.
const log = StreamLanguage.define({
  name: 'log',
  token(s) {
    if (s.eatSpace()) return null;
    if (s.match(/\b(ERROR|FATAL|CRITICAL|PANIC|Exception|Traceback)\b/)) return 'invalid';
    if (s.match(/\b(WARN|WARNING)\b/)) return 'keyword';
    if (s.match(/\b(INFO|DEBUG|TRACE|NOTICE)\b/)) return 'typeName';
    if (s.match(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?/) || s.match(/\b\d\d:\d\d:\d\d\b/)) return 'comment';
    if (s.match(/"(?:[^"\\]|\\.)*"/)) return 'string';
    if (s.match(/\b\d+(?:\.\d+)?\b/)) return 'number';
    s.next(); s.eatWhile(/[^\s"]/); return null;
  },
});

const DUOI = {
  js: () => javascript(), mjs: () => javascript(), cjs: () => javascript(), jsx: () => javascript({ jsx: true }),
  ts: () => javascript({ typescript: true }), tsx: () => javascript({ typescript: true, jsx: true }),
  json: json, jsonl: json, py: python, go: go, yml: yaml, yaml: yaml, sql: sql, html: html, htm: html, css: css, scss: css,
  md: markdown, markdown: markdown, xml: xml, svg: xml, java: java,
  sh: () => StreamLanguage.define(shell), bash: () => StreamLanguage.define(shell), zsh: () => StreamLanguage.define(shell),
  env: () => StreamLanguage.define(properties), properties: () => StreamLanguage.define(properties), ini: () => StreamLanguage.define(properties), conf: () => StreamLanguage.define(properties), cfg: () => StreamLanguage.define(properties),
  toml: () => StreamLanguage.define(toml), diff: () => StreamLanguage.define(diff), patch: () => StreamLanguage.define(diff), log: () => log, out: () => log,
};
const ngonNgu = (ten) => {
  const n = ten.toLowerCase();
  if (/^dockerfile/.test(n)) return StreamLanguage.define(dockerFile);
  if (/^nginx.*\.conf$/.test(n)) return StreamLanguage.define(nginx);
  if (/^\.env/.test(n)) return StreamLanguage.define(properties);
  if (/^\.(bash|zsh)|^\.profile$/.test(n)) return StreamLanguage.define(shell);
  const f = DUOI[n.split('.').pop()];
  return f ? f() : [];
};

const mau = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: 'var(--t-kw)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--t-str)' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--t-num)' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.meta], color: 'var(--t-cmt)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: 'var(--t-fn)' },
  { tag: [t.typeName, t.className, t.namespace], color: 'var(--t-type)' },
  { tag: [t.propertyName, t.attributeName], color: 'var(--t-prop)' },
  { tag: [t.tagName], color: 'var(--t-kw)' },
  { tag: t.heading, fontWeight: '700', color: 'var(--t-fn)' }, { tag: t.strong, fontWeight: '700' }, { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.link, color: 'var(--t-str)', textDecoration: 'underline' }, { tag: t.invalid, color: 'var(--nang)', fontWeight: '600' },
]);
const giaoDien = EditorView.theme({
  '&': { height: '100%', flex: '1', minWidth: '0', fontSize: 'var(--cm-co,13px)', color: 'var(--ink)', backgroundColor: 'var(--surface)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--ink)', padding: '6px 0' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '.cm-gutters': { backgroundColor: 'var(--bg)', color: 'var(--muted)', border: '0', borderRight: '1px solid var(--line)' },
  '.cm-activeLine': { backgroundColor: 'var(--t-dong)' }, '.cm-activeLineGutter': { backgroundColor: 'var(--t-dong)', color: 'var(--ink)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--t-chon) !important' },
  '.cm-selectionMatch': { backgroundColor: 'var(--t-chon)' }, '.cm-searchMatch': { backgroundColor: 'var(--vua-soft)', outline: '1px solid var(--vua)' }, '.cm-searchMatch-selected': { backgroundColor: 'var(--vua)', color: 'var(--surface)' },
  '.cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--line)' },
  '.cm-panel.cm-search': { fontFamily: 'inherit', fontSize: '12.5px', padding: '4px 8px' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button': { fontSize: '12.5px', width: 'auto', margin: '2px 4px 2px 0', padding: '2px 8px', alignSelf: 'auto', fontWeight: '500' },
  '.cm-panel.cm-search button': { backgroundImage: 'none', background: 'none', color: 'var(--accent)' },
  '.cm-panel.cm-search label': { display: 'inline-flex', flexDirection: 'row', alignItems: 'center', gap: '3px', fontSize: '12px' },
  '.cm-panel.cm-search [name=close]': { color: 'var(--muted)', padding: '0 4px', border: '0' },
  '.cm-panel.cm-search .cm-dem': { color: 'var(--muted)', fontSize: '12px', margin: '0 8px 0 2px', fontVariantNumeric: 'tabular-nums' },
});
// FR-115: thanh Find nói tiếng Anh như phần còn lại của app (trước đây là tiếng Việt).
const TU = { Find: 'Find', Replace: 'Replace', next: 'Next', previous: 'Previous', all: 'All', 'match case': 'Match case', regexp: 'Regexp', 'by word': 'By word', replace: 'Replace', 'replace all': 'Replace all', close: 'Close', 'Go to line': 'Go to line', 'current match': 'current match', 'on line': 'on line' };
// FR-115: đếm kết quả ngay sau ô tìm, dạng «1/3»; quá DEM_TOI thì ghi «1000+». Chạy sau khi panel đã vào DOM.
const DEM_TOI = 1000;
const demTim = ViewPlugin.fromClass(class {
  constructor(v) { this.v = v; this.hen(); }
  update(u) { if (searchPanelOpen(u.state) && (u.docChanged || u.selectionSet || u.transactions.length || !searchPanelOpen(u.startState))) this.hen(); }
  hen() { if (!this.cho) { this.cho = true; queueMicrotask(() => { this.cho = false; this.ve(); }); } }
  ve() {
    const v = this.v, p = searchPanelOpen(v.state) && v.dom.querySelector('.cm-search');
    if (!p) return;
    let s = p.querySelector('.cm-dem');
    if (!s) {
      s = document.createElement('span'); s.className = 'cm-dem'; s.setAttribute('aria-live', 'polite');
      const o = p.querySelector('[name=search]'); if (o) o.after(s); else p.prepend(s);
    }
    const q = getSearchQuery(v.state);
    if (!q.valid || !q.search) { s.textContent = ''; return; }
    const c = q.getCursor(v.state), m = v.state.selection.main;
    let n = 0, i = 0;
    for (let r = c.next(); !r.done; r = c.next()) { n++; if (r.value.from === m.from && r.value.to === m.to) i = n; if (n >= DEM_TOI) break; }
    s.textContent = !n ? 'No results' : (i ? i + '/' : '') + (n >= DEM_TOI ? DEM_TOI + '+' : n);
  }
});
// AC-793: Preview Markdown dựng ngay trên trang, nên phải tự dừng trước khi làm đứng màn.
// Regex bắt đầu bằng ^ mà khớp hỏng thì JavaScriptCore vẫn dò hết chuỗi (tệp dài thành bậc hai); cờ y cho nó dừng ở đầu. Hạn giờ kiểm ngay lúc khớp.
// Các regex trong MD_GIU để nguyên: marked so chúng theo đúng đối tượng gốc, thay là đổi kết quả hay mất đường nhanh.
const MD_HAN = 2000, MD_TANG = 5000, MD_VIEC = 1e8;
let mdHet = Infinity;
class Neo extends RegExp {
  exec(s) { if (Date.now() > mdHet) throw new Error('Preview took too long'); this.lastIndex = 0; return super.exec(s); }
}
const MD_GIU = ['paragraph', 'tag', 'autolink', 'text'];
for (const g of [marked.Lexer.rules.block.gfm, marked.Lexer.rules.inline.gfm]) {
  for (const k in g) if (g[k].source?.[0] === '^' && !g[k].global && !MD_GIU.includes(k)) g[k] = new Neo(g[k].source, g[k].flags + 'y');
}
// Trình duyệt dựng cây chậm theo số thẻ đang mở nhân số thẻ, và không ngắt giữa chừng được, nên ước lượng trên chuỗi trước.
// Không mô phỏng trình duyệt, chỉ giữ một ngăn xếp LUÔN sâu bằng hoặc hơn của nó: thẻ mở nào cũng tính, chỉ bỏ ra khi chắc chắn trình duyệt cũng đã đóng.
// Gặp chữ viết không chuẩn thì đặt một vách không bao giờ gỡ: thẻ mở trước vách coi như còn mở mãi. Sai thì sai về phía chuyển sang Code.
const tap = (s) => new Set(s.split(' '));
const RONG = tap('area base br col embed hr img input link meta param source track wbr');
const HINH = tap('svg math'), THO = tap('iframe noembed noframes noscript plaintext script style textarea title xmp'); // THO: bên trong là chữ, `<!--` ở đó không phải chú thích
const DAM = tap('a b big code em font i nobr s small strike strong tt u'); // mở mà không đóng thì trình duyệt dựng lại ở từng đoạn sau: đắt hơn thẻ thường
// Thẻ con của svg, math mà `/>` thật sự đóng. NHAN chứa chữ: có thẻ nằm trong nó thì không còn chắc
const NET = tap('animate animatemotion animatetransform circle clippath defs ellipse fegaussianblur feoffset feblend fecolormatrix fecomposite feflood femerge femergenode filter g image line lineargradient marker mask metadata mfrac mover mpadded mroot mrow mspace msqrt mstyle msub msubsup msup mtable mtd mtr munder munderover path pattern polygon polyline radialgradient rect set stop switch symbol text textpath tspan use');
const NHAN = tap('desc title style mi mn mo ms mtext');
// Thẻ không cần đóng: mở thẻ ở khoá thì thẻ ở giá trị, nếu đang trên đỉnh, tự đóng. Không suy ra thêm khi gặp thẻ đóng: chỗ đó dễ đoán sai.
const LI = tap('li p'), DD = tap('dd dt p'), TD = tap('td th p');
const MO = { p: tap('p'), li: LI, dd: DD, dt: DD, td: TD, th: TD, tr: tap('tr td th p') };
// Chỗ WebKit làm việc theo từng đôi (đo từng cặp thẻ cha, con). CHA, và thẻ có dir= (trừ ltr, rtl): thêm một con là xét lại mọi con. LAP: thêm một thẻ là xét lại mọi thẻ cùng loại đã có.
const CHA = tap('audio bdi math object picture select video'), LAP = { audio: 8, base: 4, video: 8 };
const CO_DIR = /[^a-z0-9-]dir[\t\n\f\r ]*=(?![\t\n\f\r ]*["']?(?:ltr|rtl))/i, CO_NAME = /[^a-z0-9-]name[\t\n\f\r ]*=/i;
/** Ước lượng trên của việc dựng cây. vd: '<b><i>x</i></b>' → sau 2; '<br><br>' → sau 0. viec: tổng, ở từng thẻ, của độ nặng mọi thẻ đang mở. */
function doNang(h) {
  const the = /<(?:!--|[!?]|(\/?)([a-z][a-z0-9:-]*(?=[\t\n\f\r />]))?)/gi, het = /[\t\n\f\r /]*>/y, dong = /[\t\n\f\r ]*>/y;
  const tt = /[\t\n\f\r /]+[^\t\n\f\r "'<>/=]+(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"<]*"|'[^'<]*'|[^\t\n\f\r "'=<>`]+))?/y;
  const cuoi = /--!?>/g, mo = [], lap = {}; // mo: [tên, độ nặng, hinh lúc mở, số thứ tự nếu là CHA]; tên '' là vách. lap: số thẻ đã gặp theo loại LAP
  let sau = 0, viec = 0, nang = 0, tho = 0, ho = 0, ghi = 0, hinh = false, vach = false; // tho: số thẻ THO đang mở; ho: số svg, math đang mở; hinh: chắc chắn đang ở trong hình
  let dem = 0, cha = 0, chaTu = 0, dirCuoi; // dem: số `<` đã gặp; cha: số thẻ CHA đang mở; chaTu: tổng số thứ tự của chúng
  const vao = (ten, n, dir) => { const tu = dir || CHA.has(ten) ? dem : 0; if (tu) { cha++; chaTu += tu; } mo.push([ten, n, hinh, tu]); nang += n; if (THO.has(ten)) tho++; if (HINH.has(ten)) ho++; if (mo.length > sau) sau = mo.length; };
  const ra = () => { const [ten, n, cu, tu] = mo.pop(); nang -= n; if (tu) { cha--; chaTu -= tu; } if (THO.has(ten)) tho--; if (HINH.has(ten)) { ho--; hinh = hinh && cu; } };
  // Thẻ hỏng: không biết nó kết thúc ở đâu, nên phía sau có dir= là coi như của nó, trừ khi tới dấu > kế không có dấu nháy nào
  const chan = (i, ten) => {
    if (dirCuoi === undefined) { dirCuoi = -1; for (const x of h.matchAll(new RegExp(CO_DIR, 'gi'))) dirCuoi = x.index; }
    let dir = i <= dirCuoi;
    if (dir) { const j = h.indexOf('>', i), the = j < 0 ? '"' : h.slice(i, j); if (!/["']/.test(the)) dir = CO_DIR.test(the); }
    vach = true; hinh = false; vao('', 1, dir || CHA.has(ten));
  };
  for (let m; sau <= MD_TANG && viec <= MD_VIEC && (m = the.exec(h)); ) { // quá trần là dừng, khỏi tự mình chậm
    dem++;
    viec += nang + 1 + 8 * (cha * dem - chaTu);
    if (!m[2]) {
      viec += ++ghi; // WebKit thêm chú thích chậm theo số chú thích đã có
      const i = the.lastIndex;
      if (m[0] === '<!--' && !vach && !tho && !/^-?>/.test(h.slice(i, i + 2))) { // chú thích đúng chuẩn thì bỏ qua cả ruột
        cuoi.lastIndex = i;
        if (!cuoi.exec(h)) break;
        the.lastIndex = cuoi.lastIndex; continue;
      }
      if (m[0] !== '<' || /[a-z]/i.test(h[i] || '')) chan(i);
      continue;
    }
    const ten = m[2].toLowerCase(), dinh = () => mo.at(-1)?.[0];
    let i = the.lastIndex;
    if (m[1]) {
      dong.lastIndex = i;
      if (!dong.test(h)) { chan(i); continue; }
      if (dinh() === ten && ten !== 'body' && ten !== 'html') ra(); // body, html: trình duyệt giữ tới hết tài liệu
      else hinh = false;
      continue;
    }
    if (LAP[ten]) viec += LAP[ten] * (lap[ten] = (lap[ten] || 0) + 1);
    const dau = i;
    let so = 0; // số thuộc tính
    for (tt.lastIndex = i; tt.test(h); so++) i = tt.lastIndex;
    het.lastIndex = i;
    if (!het.test(h)) {
      if (ten === 'details') viec = Infinity; // không đếm được thuộc tính của nó
      chan(dau, ten); if (HINH.has(ten)) ho++;
      continue;
    }
    the.lastIndex = het.lastIndex;
    const chu = h.slice(dau, i), dir = CO_DIR.test(chu);
    // details: WebKit xét từng đôi thuộc tính của nó; có name thì xét cả mọi details cùng tên
    if (ten === 'details') { viec += so * so / 5; if (CO_NAME.test(chu)) viec += 12 * (lap.details = (lap.details || 0) + 1); }
    const kin = h[het.lastIndex - 2] === '/' && het.lastIndex - 2 >= i;
    if (HINH.has(ten)) { if (!kin) { vao(ten, 1, dir); hinh = !vach; } continue; }
    if (hinh && (!(NET.has(ten) || NHAN.has(ten)) || NHAN.has(dinh()))) hinh = false;
    if (hinh ? kin : !ho && RONG.has(ten)) continue;
    if (MO[ten] && !ho) while (MO[ten].has(dinh())) ra();
    vao(ten, DAM.has(ten) ? 25 + 4 * so : 1, dir);
  }
  return { sau, viec };
}
window.CM = {
  /** Markdown → HTML chưa lọc. Quá MD_HAN ms, quá MD_TANG tầng thẻ, cây quá nặng, hay marked hỏng thì ném Error; nơi gọi chuyển sang Code. */
  md(chu) {
    mdHet = Date.now() + MD_HAN;
    try {
      const h = marked.parse(chu, { gfm: true });
      const { sau, viec } = doNang(h);
      if (sau > MD_TANG || viec > MD_VIEC) throw new Error('Preview is nested too deeply');
      if (Date.now() > mdHet) throw new Error('Preview took too long');
      return h;
    } finally { mdHet = Infinity; }
  },
  tao({ cha, chu, ten, chiDoc, ngat, onDoi, onLuu }) {
    const kNgat = new Compartment(), kDoc = new Compartment();
    const view = new EditorView({
      parent: cha,
      state: EditorState.create({
        doc: chu,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(), history(), foldGutter(), drawSelection(), indentOnInput(), bracketMatching(), highlightActiveLine(), highlightSelectionMatches(),
          search({ top: true }), demTim, syntaxHighlighting(mau), giaoDien, EditorState.phrases.of(TU), ngonNgu(ten),
          kNgat.of(ngat ? EditorView.lineWrapping : []), kDoc.of(EditorState.readOnly.of(!!chiDoc)),
          keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { onLuu(); return true; } }, ...defaultKeymap, ...historyKeymap, ...searchKeymap, ...foldKeymap, indentWithTab]),
          EditorView.updateListener.of((u) => { if (u.docChanged) onDoi(); }),
        ],
      }),
    });
    let goc = view.state.doc, dangDoc = !!chiDoc;
    return {
      view, doi: () => !view.state.doc.eq(goc), lay: () => view.state.doc.toString(), moc: () => view.state.doc, datGoc: (m) => { goc = m; },
      soDong: () => view.state.doc.lines, focus: () => view.focus(), get chiDoc() { return dangDoc; },
      // FR-115: bấm Edit trên tệp log thì mở khoá. Panel Find dựng ô Replace lúc mở, nên đang mở thì mở lại cho có ô Replace.
      datChiDoc: (v) => {
        dangDoc = !!v;
        const mo = searchPanelOpen(view.state);
        view.dispatch({ effects: kDoc.reconfigure(EditorState.readOnly.of(dangDoc)) });
        if (mo) { closeSearchPanel(view); openSearchPanel(view); }
      },
      ngat: (v) => view.dispatch({ effects: kNgat.reconfigure(v ? EditorView.lineWrapping : []) }),
      cuoi: () => view.dispatch({ selection: { anchor: view.state.doc.length }, effects: EditorView.scrollIntoView(view.state.doc.length, { y: 'end' }) }),
      tim: () => { view.focus(); openSearchPanel(view); }, huy: () => view.destroy(),
    };
  },
};
