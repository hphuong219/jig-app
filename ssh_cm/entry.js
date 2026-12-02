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
window.CM = {
  md: (chu) => marked.parse(chu, { gfm: true }),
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
