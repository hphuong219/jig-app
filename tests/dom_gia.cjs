// DOM giả tối thiểu cho test hành vi của màn SSH (ADR-5): đủ cho mã của man/ssh/trang/js/ dựng phần tử, gắn sự kiện, tìm theo
// bộ chọn đơn giản. Không có layout: cái gì phụ thuộc bố cục thật (cuộn, kích thước) để e2e trên Mac.
// Bộ chọn hỗ trợ: tag, #id, .lớp, [thuộc tính], [thuộc tính="giá trị"], :checked, :scope, nối bằng dấu cách hay >, danh sách bằng dấu phẩy.

class Chu {  // nút chữ, do append('…') tạo
  constructor(t) { this.textContent = String(t); this.parentNode = null; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
}

class LopDs {
  constructor(n) { this.n = n; }
  get ds() { return (this.n.getAttribute('class') || '').split(/\s+/).filter(Boolean); }
  dat(ds) { this.n.setAttribute('class', [...new Set(ds)].join(' ')); }
  add(...c) { this.dat([...this.ds, ...c]); }
  remove(...c) { this.dat(this.ds.filter((x) => !c.includes(x))); }
  contains(c) { return this.ds.includes(c); }
  toggle(c, bat) { const co = bat === undefined ? !this.contains(c) : !!bat; if (co) this.add(c); else this.remove(c); return co; }
}

function tachBoChon(s) {  // 'a b>c.d[e="f"]' → [[{tag,id,lop,thuoc,checked,scope}, ' '|'>'], …]
  const ra = []; let i = 0; let noi = null;
  while (i < s.length) {
    if (/\s|>/.test(s[i])) { let j = i; let la = ' '; while (j < s.length && /\s|>/.test(s[j])) { if (s[j] === '>') la = '>'; j++; } noi = la; i = j; continue; }
    const c = { lop: [], thuoc: [] };
    while (i < s.length && !/\s|>/.test(s[i])) {
      let m;
      const con = s.slice(i);
      if ((m = /^[a-zA-Z][\w-]*/.exec(con))) { c.tag = m[0].toUpperCase(); i += m[0].length; } else if ((m = /^#([\w-]+)/.exec(con))) { c.id = m[1]; i += m[0].length; } else if ((m = /^\.([\w-]+)/.exec(con))) { c.lop.push(m[1]); i += m[0].length; } else if ((m = /^\[([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/.exec(con))) { c.thuoc.push([m[1], m[2] ?? m[3] ?? m[4]]); i += m[0].length; } else if ((m = /^:checked/.exec(con))) { c.checked = true; i += m[0].length; } else if ((m = /^:scope/.exec(con))) { c.scope = true; i += m[0].length; } else throw new Error('dom_gia: không hiểu bộ chọn ' + s);
    }
    ra.push([c, noi]); noi = null;
  }
  return ra;
}

function khop1(n, c, goc) {
  if (!(n instanceof Phan)) return false;
  if (c.scope) return n === goc;
  if (c.tag && n.tagName !== c.tag) return false;
  if (c.id && n.id !== c.id) return false;
  if (c.lop.some((l) => !n.classList.contains(l))) return false;
  if (c.thuoc.some(([k, v]) => !n.hasAttribute(k) || (v !== undefined && n.getAttribute(k) !== v))) return false;
  if (c.checked && !n.checked) return false;
  return true;
}
function khop(n, ds, goc) {  // so từ phải sang trái
  const di = (n2, k) => {
    if (!khop1(n2, ds[k][0], goc)) return false;
    if (k === 0) return true;
    const noi = ds[k][1];
    if (noi === '>') return !!n2.parentNode && di(n2.parentNode, k - 1);
    for (let p = n2.parentNode; p; p = p.parentNode) if (di(p, k - 1)) return true;
    return false;
  };
  return di(n, ds.length - 1);
}

class Phan {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase(); this.ownerDocument = doc; this.children = []; this.childNodes = this.children; this.parentNode = null;
    this.attrs = new Map(); this.dataset = {}; this.nghe = {}; this.hidden = false; this.disabled = false; this.value = ''; this.checked = false;
    const n = this;
    this.style = { setProperty(k, v) { n.style[k] = v; }, removeProperty(k) { delete n.style[k]; } };
    this.classList = new LopDs(this);
  }
  get id() { return this.getAttribute('id') || ''; }
  set id(v) { this.setAttribute('id', v); }
  get className() { return this.getAttribute('class') || ''; }
  set className(v) { this.setAttribute('class', v); }
  get textContent() { return this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children.forEach((c) => { c.parentNode = null; }); this.children.length = 0; if (v != null && v !== '') this.append(String(v)); }
  get innerHTML() { return this.children.map(viet).join(''); }
  set innerHTML(v) { this.textContent = ''; this._html = String(v); phanTich(this, this._html); }
  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  get firstElementChild() { return this.children.find((c) => c instanceof Phan) || null; }
  get nextElementSibling() { const p = this.parentNode; if (!p) return null; const ds = p.children.filter((c) => c instanceof Phan); return ds[ds.indexOf(this) + 1] || null; }
  get previousElementSibling() { const p = this.parentNode; if (!p) return null; const ds = p.children.filter((c) => c instanceof Phan); return ds[ds.indexOf(this) - 1] || null; }
  get isConnected() { let p = this; while (p.parentNode) p = p.parentNode; return p === this.ownerDocument.documentElement; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  toggleAttribute(k, bat) { const co = bat === undefined ? !this.hasAttribute(k) : !!bat; if (co) this.setAttribute(k, ''); else this.removeAttribute(k); return co; }
  _nhan(c) { const n = typeof c === 'string' || typeof c === 'number' ? new Chu(c) : c; if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; return n; }
  append(...cs) { cs.forEach((c) => this.children.push(this._nhan(c))); }
  appendChild(c) { this.append(c); return c; }
  prepend(...cs) { this.children.unshift(...cs.map((c) => this._nhan(c))); }
  replaceChildren(...cs) { this.textContent = ''; this.append(...cs); }
  insertBefore(n, ref) { const x = this._nhan(n); const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(x); else this.children.splice(i, 0, x); return n; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  replaceWith(n) { const p = this.parentNode; if (!p) return; const i = p.children.indexOf(this); p.children[i] = p._nhan(n); this.parentNode = null; }
  before(n) { this.parentNode.insertBefore(n, this); }
  after(n) { const p = this.parentNode; const i = p.children.indexOf(this); p.children.splice(i + 1, 0, p._nhan(n)); }
  contains(n) { for (let p = n; p; p = p.parentNode) if (p === this) return true; return false; }
  *_duoi() { for (const c of this.children) if (c instanceof Phan) { yield c; yield* c._duoi(); } }
  querySelectorAll(s) { const ds = s.split(',').map((x) => tachBoChon(x.trim())); return [...this._duoi()].filter((n) => ds.some((d) => khop(n, d, this))); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  matches(s) { return s.split(',').some((x) => khop(this, tachBoChon(x.trim()), null)); }
  closest(s) { for (let p = this; p instanceof Phan; p = p.parentNode) if (p.matches(s)) return p; return null; }
  addEventListener(t, f) { (this.nghe[t] ||= []).push(f); }
  removeEventListener(t, f) { this.nghe[t] = (this.nghe[t] || []).filter((x) => x !== f); }
  dispatchEvent(e) { e.target ??= this; (this.nghe[e.type] || []).forEach((f) => f(e)); const h = this['on' + e.type]; if (h) h(e); return !e.defaultPrevented; }
  click() { if (this.disabled) return; const e = suKien('click', { target: this }); this.dispatchEvent(e); }
  focus() { this.ownerDocument.activeElement = this; }
  blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body; }
  select() {}
  scrollIntoView(o) { this.cuon = (this.cuon || 0) + 1; this.cuonKieu = o; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; }
  get outerHTML() { return viet(this); }
}

// Phân tích HTML viết tay trong mã (innerHTML của bảng Ports, Saved commands…): thẻ, thuộc tính, chữ, thẻ rỗng.
// Phần tử có name nằm trong form thì form.<name> trỏ tới nó, như trình duyệt.
const RONG = new Set(['input', 'br', 'img', 'meta', 'hr', 'link', 'col', 'source', 'wbr']);
const giaiMa = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function phanTich(goc, html) {
  const ngan = [goc]; const re = /<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)|(<)/g;
  let m;
  while ((m = re.exec(html))) {
    const cha = ngan[ngan.length - 1];
    if (m[1]) { const t = m[1].toUpperCase(); const i = ngan.map((n) => n.tagName).lastIndexOf(t); if (i > 0) ngan.length = i; } else if (m[2]) {
      const n = new Phan(m[2], goc.ownerDocument); const ta = /([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g; let a;
      while ((a = ta.exec(m[3]))) n.setAttribute(a[1], giaiMa(a[2] ?? a[3] ?? a[4] ?? ''));
      if (n.hasAttribute('hidden')) n.hidden = true;
      if (n.hasAttribute('disabled')) n.disabled = true;
      if (n.hasAttribute('checked')) n.checked = true;
      if (n.hasAttribute('value')) n.value = n.getAttribute('value');
      cha.append(n);
      if (n.tagName === 'SELECT' || n.tagName === 'OPTION') n.value ||= '';
      if (!RONG.has(m[2].toLowerCase()) && !m[4]) ngan.push(n);
    } else cha.append(giaiMa(m[5] ?? m[6]));
  }
  for (const f of [goc, ...goc._duoi()].filter((x) => x.tagName === 'FORM')) {
    for (const e of f._duoi()) { const ten = e.getAttribute('name'); if (ten && !(ten in f)) f[ten] = e; }
  }
  for (const s of [goc, ...goc._duoi()].filter((x) => x.tagName === 'SELECT')) {  // value của select là option đầu, hay option có selected
    const ds = s.querySelectorAll('option'); const chon = ds.find((o) => o.hasAttribute('selected')) || ds[0];
    if (chon) s.value = chon.getAttribute('value') ?? chon.textContent;
    s.options = ds;
  }
}

const thoat = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function viet(n) {  // ra HTML: thuộc tính theo thứ tự gán, chữ trong script, style giữ nguyên
  if (!(n instanceof Phan)) return n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.tagName) ? n.textContent : thoat(n.textContent);
  const t = n.tagName.toLowerCase(); const a = [...n.attrs].map(([k, v]) => ` ${k}="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
  return RONG.has(t) ? `<${t}${a}>` : `<${t}${a}>${n.children.map(viet).join('')}</${t}>`;
}

function suKien(type, them = {}) {
  const e = { type, defaultPrevented: false, preventDefault() { e.defaultPrevented = true; }, stopPropagation() { e.dung = true; }, stopImmediatePropagation() { e.dung = true; }, ...them };
  return e;
}

// taoDom({ tuTao: true }): document giả. tuTao thì $('#x') chưa có sẽ tự tạo phần tử id x gắn vào body, để mã
// đọc phần tử của trang.html (thanh Phiên, hộp thoại…) chạy được mà không phải dựng cả trang.
function taoDom({ tuTao = true } = {}) {
  const doc = { nghe: {} };
  doc.createElement = (t) => new Phan(t, doc);
  doc.documentElement = new Phan('html', doc);
  doc.body = new Phan('body', doc);
  doc.documentElement.append(doc.body);
  doc.activeElement = doc.body;
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  doc.querySelector = (s) => {
    const n = doc.documentElement.querySelector(s);
    if (n || !tuTao) return n;
    const m = /^#([\w-]+)$/.exec(s.trim());
    if (!m) return null;
    const x = new Phan('div', doc); x.id = m[1]; doc.body.append(x); return x;
  };
  doc.getElementById = (i) => doc.querySelector('#' + i);
  doc.addEventListener = (t, f) => { (doc.nghe[t] ||= []).push(f); };
  doc.elementFromPoint = () => doc.diemBam || null;
  return doc;
}

module.exports = { taoDom, suKien, Phan };
