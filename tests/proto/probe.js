// tests/proto/probe.js — phép dò 1:1 của PRD Jig Midnight §8 (P1 anatomy, P2 nhãn và tập giá trị, P4 khuôn khi gọi ở từng trạng thái).
// CÙNG MỘT TỆP chạy trên prototype (prototype/index.html) và trên shell Jig (/), trả JSON; tests/proto/so.py so hai JSON, trừ dòng §9 theo mã M-….
// Chạy trong trang: page.evaluate(src + '; probe(opts)') hay dán vào console. Không sửa DOM, không gọi mạng.
// opts: { man: 'khung' | 'cho' | 'jenkins' | … , state: tên trạng thái (chỉ ghi lại) }.
// Jig: màn là iframe cùng origin trong section.man.dang; probe đi vào tài liệu đó, toạ độ cộng thêm vị trí iframe để hai bên cùng hệ toạ độ cửa sổ.
// Không kết luận về font, độ rộng chữ, pixel (Chrome Linux không có font SF): rect chỉ ghi cho mốc kích thước cố định của khung.
/* eslint-disable no-unused-vars */
function probe(opts = {}) {
  const man = opts.man || 'khung';
  const out = { man, state: opts.state || '', url: String(location.href), viewport: [innerWidth, innerHeight], khung: null, screen: null, overlay: null };
  const vis = (el) => { if (!el || !el.getClientRects || !el.getClientRects().length) return false; const s = el.ownerDocument.defaultView.getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const R = (el, off = [0, 0]) => { const r = el.getBoundingClientRect(); return [Math.round(r.left + off[0]), Math.round(r.top + off[1]), Math.round(r.width), Math.round(r.height)]; };
  const txt = (el) => String(el.textContent || '').replace(/\s+/g, ' ').trim();
  // Tên icon: prototype và Jig dựng cùng chuỗi SVG (LINE, BRAND); so.py đổi dấu vân tay ra tên (đọc ui/jig.js, ui/brand.js)
  const iconOf = (svg) => {
    const p = svg.querySelector('path[fill]:not([fill=none])');
    if (p) return { kind: 'brand', fp: (p.getAttribute('d') || '').slice(0, 40), fill: p.getAttribute('fill'), disc: !!svg.closest('.brand-disc'), size: +(svg.getAttribute('width') || 0) };
    return { kind: 'line', fp: svg.innerHTML.replace(/\s+/g, ' ').trim().slice(0, 60) };
  };
  const STATE_CLS = /^(on|sel|dang|flash|out|held|busy|open|ch-bump|stagger-child|s-[a-z]+|st-[a-z]+|lv-[a-z]+|jk-flash|jk-new)$/; // lớp trạng thái: không phải anatomy (st-<status>, lv-<mức log>, jk-flash, jk-new theo dữ liệu từng hàng)
  const keyOf = (el) => {
    const cls = [...el.classList].filter((c) => !STATE_CLS.test(c)).sort();
    const id = el.getAttribute('data-id');
    return el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '') + (id && !/^\d+$/.test(id) ? `[data-id=${id}]` : '');
  };
  // P1: cây anatomy rút gọn. Chỉ phần tử có lớp hay data-id; anh em liên tiếp cùng khoá gộp một (danh sách sinh từ dữ liệu không đếm).
  const anatomy = (root, off, depth = 0, path = '') => {
    const rows = [];
    let prev = null;
    for (const el of root.children) {
      if (!vis(el) || /^(SCRIPT|STYLE|TEMPLATE|svg)$/i.test(el.tagName)) continue;
      const meaningful = el.classList.length || el.hasAttribute('data-id');
      if (!meaningful) { rows.push(...anatomy(el, off, depth, path)); continue; }
      const k = keyOf(el);
      if (prev && prev.k === k) { prev.n++; continue; }
      const cs = el.ownerDocument.defaultView.getComputedStyle(el);
      const row = { p: path + '>' + k, k, n: 1, d: depth, disp: cs.display };
      if (cs.display.includes('grid') && cs.gridTemplateColumns !== 'none') row.cols = cs.gridTemplateColumns.split(' ').length;
      rows.push(row); prev = row;
      if (depth < 9) rows.push(...anatomy(el, off, depth + 1, path + '>' + k));
    }
    return rows;
  };
  // P2: nhãn hiện trên màn (chữ lá, placeholder, data-tip, aria-label, title, value của nút), tập không trùng
  const labels = (root) => {
    const set = new Set();
    const w = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    for (let el = root; el; el = w.nextNode()) {
      if (!vis(el) || /^(SCRIPT|STYLE)$/.test(el.tagName)) continue;
      for (const a of ['placeholder', 'data-tip', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && v.trim()) set.add(v.trim()); }
      for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) set.add(n.textContent.replace(/\s+/g, ' ').trim());
    }
    return [...set];
  };
  const icons = (root, off) => [...root.querySelectorAll('svg.ico, svg.brand, .brand-disc svg')].filter(vis).map((s) => {
    const host = s.closest('[data-id],[data-tip],[aria-label],button,a,.badge,.page-head,.rail-item,.tabs,.toast,.callout,.empty');
    // chỗ dùng: phần tử có data-id (không phải số) gọi theo thẻ + data-id (lớp của nó đã so ở anatomy; lớp móc JS như .muc của shell không thành lệch icon)
    const id = host && host.getAttribute('data-id');
    const at = !host ? '' : id && !/^\d+$/.test(id) ? `${host.tagName.toLowerCase()}[data-id=${id}]` : keyOf(host);
    return { ...iconOf(s), at: at + (host && host.getAttribute('data-tip') ? `{${host.getAttribute('data-tip')}}` : '') };
  });
  const anims = (doc) => { try { return doc.getAnimations().map((a) => ({ name: a.animationName || a.transitionProperty || '', dur: Math.round(+(a.effect?.getTiming?.().duration) || 0), it: a.effect?.getTiming?.().iterations })).filter((x) => x.name); } catch { return []; } };

  // ── Khung (shell): rail, topbar, crumb, view, viền PROD ──
  const top = document;
  const rail = top.querySelector('.rail');
  if (rail) {
    const items = [...rail.querySelectorAll('.rail-item')].filter(vis);
    const ws = rail.querySelector('.rail-ws');
    const topbar = top.querySelector('.topbar');
    const view = top.querySelector('#view');
    const body = top.body, prodCS = getComputedStyle(body, '::after');
    out.khung = {
      app: (() => { const a = top.querySelector('.app'); if (!a) return null; const cs = getComputedStyle(a); return { disp: cs.display, cols: cs.gridTemplateColumns.split(' ').length, first: cs.gridTemplateColumns.split(' ')[0] }; })(),
      rail: { rect: R(rail), bg: getComputedStyle(rail).backgroundColor },
      // cỡ ô workspace theo layout (offsetWidth): :hover scale(1.06) của ô vừa bấm không thành lệch kích thước
      ws: ws && vis(ws) ? { rect: [...R(ws).slice(0, 2), ws.offsetWidth, ws.offsetHeight], text: txt(ws), tip: ws.getAttribute('data-tip') || '' } : null,
      items: items.map((a) => ({ id: a.getAttribute('data-id'), label: txt(a.querySelector('span:not(.count)') || a), tip: a.getAttribute('data-tip') || '', tag: a.tagName.toLowerCase(), rect: R(a), on: a.classList.contains('on'),
        icon: (() => { const s = a.querySelector('svg'); return s ? { ...iconOf(s), rect: R(s.closest('.brand-disc') || s) } : null; })(), count: (() => { const c = a.querySelector('.count'); return c && vis(c) ? txt(c) : ''; })() })),
      sep: !!rail.querySelector('.rail-sep'),
      topbar: topbar && vis(topbar) ? { rect: R(topbar), crumb: (() => { const c = top.querySelector('#crumb'); return c ? { text: txt(c), parts: [...c.childNodes].map((n) => (n.nodeType === 3 ? '#text' : keyOf(n))) } : null; })(),
        right: [...topbar.children].filter((x) => !x.matches('#crumb,.crumb,.grow')).flatMap((x) => (x.children.length && !x.matches('.badge,button,.j-kn') ? [...x.children] : [x])).filter(vis).map((x) => ({ k: keyOf(x), text: txt(x) })) } : null,
      view: view ? { rect: R(view), pad: getComputedStyle(view).padding, full: view.classList.contains('full') } : null,
      prod: { on: body.classList.contains('prod'), main: top.querySelector('.main') ? getComputedStyle(top.querySelector('.main')).boxShadow : '', after: prodCS.content !== 'none' ? `${prodCS.borderTopWidth} ${prodCS.borderTopColor}` : '' },
      fullView: body.classList.contains('full-view'),
    };
  }
  // ── Lớp phủ đang mở ở cửa sổ trên cùng (palette, Switch workspace, hộp, toast) ──
  const ov = (doc, off) => {
    const res = [];
    for (const m of doc.querySelectorAll('.backdrop .modal, .modal.bang, .ag-pop, .ws-menu, .drawer, .toasts .toast, .bao-nho')) {
      if (!vis(m)) continue;
      const h = m.querySelector('.modal-head h2, .drawer-head h2');
      res.push({ k: keyOf(m), rect: R(m, off), title: h ? txt(h) : '', role: m.getAttribute('role') || '', labels: labels(m), anatomy: anatomy(m, off).slice(0, 80),
        buttons: [...m.querySelectorAll('button, a.row, .row')].filter(vis).map((b) => txt(b)).slice(0, 60), inputs: [...m.querySelectorAll('input')].filter(vis).map((i) => ({ k: keyOf(i), ph: i.placeholder || '', type: i.type })) });
    }
    return res;
  };
  // ── Màn ──
  let sdoc = top, off = [0, 0];
  const frame = top.querySelector('section.man.dang iframe');
  if (frame) { try { if (frame.contentDocument) { sdoc = frame.contentDocument; const r = frame.getBoundingClientRect(); off = [r.left, r.top]; } } catch { /* khác origin */ } }
  out.overlay = [...ov(top, [0, 0]), ...(sdoc !== top ? ov(sdoc, off) : [])];
  if (man !== 'khung') {
    const v = sdoc.querySelector('#view') || sdoc.body;
    const root = v.firstElementChild && v.children.length === 1 && !v.firstElementChild.classList.length ? v.firstElementChild : v;
    out.screen = { anatomy: anatomy(root, off), labels: labels(root), icons: icons(root, off), anims: anims(sdoc), pageHead: (() => { const p = root.querySelector('.page-head'); return p ? { rect: R(p, off), title: txt(p.querySelector('h1') || p), sub: txt(p.querySelector('p') || { textContent: '' }) } : null; })() };
  } else if (rail) {
    // crumb là dữ liệu (tên workspace, Project): so cấu trúc ở khung.topbar.crumb, không so chữ
    const tb = top.querySelector('.topbar');
    out.screen = { labels: labels(rail).concat(tb ? [...tb.children].filter((x) => !x.matches('#crumb,.crumb')).flatMap((x) => labels(x)) : []), icons: icons(rail, [0, 0]), anims: anims(top) };
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { probe };
