// Tệp trên Host không đáng tin. CSP này chồng lên CSP của trang, nên script trong tệp không gọi được cầu hay mạng. Phải đứng trước mọi nội dung của tệp, nhưng sau doctype để không rơi vào quirks mode.
const CSP_XEM = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;
// Sandbox không có kho dữ liệu, trang gọi localStorage là văng lỗi và dừng hẳn. Kho tạm trong bộ nhớ, mất khi đóng xem trước.
const KHO_XEM = `<script>(()=>{const kho=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:k=>{m.delete(String(k))},clear:()=>m.clear()}};for(const t of['localStorage','sessionStorage'])try{window[t].length}catch(e){Object.defineProperty(window,t,{value:kho(),configurable:true})}for(const t of['pushState','replaceState']){const g=history[t];history[t]=function(...a){try{return g.apply(history,a)}catch(e){}}}addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href],area[href]');if(!a||e.defaultPrevented)return;e.preventDefault();const h=a.getAttribute('href');if(h[0]==='#'&&h.length>1)location.hash=h})})()<\/script>`;
// srcdoc lấy URL của trang cha làm gốc, nên link #x hay a.html sẽ mở trang của Jig ngay trong khung xem trước. JS bật thì KHO_XEM bắt cú bấm, kể cả link do script tạo; JS tắt thì sửa thẳng trong HTML.
const giuLink = d =>
  d.querySelectorAll('a[href],area[href]').forEach(e => {
    const h = e.getAttribute('href').trim();
    if (h[0] === '#' && h.length > 1) e.setAttribute('href', 'about:srcdoc' + h);
    else e.removeAttribute('href');
  });
const moHtml = s => {
  const m = /^\ufeff?\s*(<!doctype[^>]*>)?/i.exec(s)[0];
  return m + CSP_XEM + (CAI.js ? KHO_XEM : '') + s.slice(m.length);
};
// Nhúng JS, CSS, ảnh mà trang trỏ tới, vì bản xem trước không tải được gì từ ngoài. DOMParser không chạy script. Liên kết có scheme thì để nguyên, CSP sẽ chặn.
const laNgoai = u => !u || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);
const tenPhu = u => {
  const t = u.split(/[?#]/)[0];
  try {
    return decodeURI(t);
  } catch (e) {
    return t;
  }
};
const URL_CSS = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
// Ảnh do JS tạo ra không nằm trong DOM tĩnh, chỉ nằm trong chuỗi của script. Chỉ thay chuỗi trỏ đúng một tệp có trên Host, nên chuỗi trùng đuôi mà không phải tệp vẫn giữ nguyên.
const ANH_JS =
  /(["'`(])([^"'`()\s<>:\\{}$?#]{1,300}\.(?:png|jpe?g|gif|webp|svg))(?:[?#][^"'`()\s]{0,100})?(?=["'`)])/gi;
const nhungAnhJs = async (b, d) => {
  const sc = [...d.querySelectorAll('script')],
    ds = [...new Set(sc.flatMap(e => [...e.textContent.matchAll(ANH_JS)].map(m => tenPhu(m[2]))))];
  if (!ds.length) return { n: 0, bo: 0 };
  const r = await gui('/ssh/xem-phu', { host: b.host, goc: b.duong, ds }),
    f = r.tep || {};
  sc.forEach(e => {
    const t = e.textContent,
      m = t.replace(ANH_JS, (c, q, u) => (f[tenPhu(u)] !== undefined ? q + f[tenPhu(u)] : c));
    if (m !== t) e.textContent = m;
  });
  return { n: Object.keys(f).length, bo: r.bo || 0 };
};
const nhungCss = async (b, t, rel) => {
  const thu = rel.replace(/[^/]*$/, ''),
    ten = u => (u[0] === '/' ? tenPhu(u) : thu + tenPhu(u)),
    ds = [
      ...new Set(
        [...t.matchAll(URL_CSS)]
          .map(m => m[2])
          .filter(u => !laNgoai(u))
          .map(ten),
      ),
    ];
  if (!ds.length) return t;
  const f = (await gui('/ssh/xem-phu', { host: b.host, goc: b.duong, ds })).tep || {};
  return t.replace(URL_CSS, (m, q, u) => (!laNgoai(u) && f[ten(u)] !== undefined ? `url("${f[ten(u)]}")` : m));
};
const napPhu = async (b, s) => {
  let ca = '';
  if (b.cat) {
    const r = await gui('/ssh/xem-phu', { host: b.host, goc: b.duong, ds: [], toan: true });
    if (typeof r.chu === 'string') {
      s = r.chu;
      ca = 'previewing the whole file';
    } else ca = 'too large to preview whole';
  }
  const d = new DOMParser().parseFromString(s, 'text/html'),
    lay = (q, a) => [...d.querySelectorAll(q)].filter(e => !laNgoai(e.getAttribute(a)));
  const js = lay('script[src]', 'src'),
    css = lay('link[href]', 'href').filter(e => /(^|\s)stylesheet(\s|$)/i.test(e.getAttribute('rel') || '')),
    anh = lay('img[src]', 'src');
  b.xemTat = !CAI.js && !!d.querySelector('script');
  b.xemBao = ca;
  if (!CAI.js) giuLink(d);
  const nguon = [
      ...(CAI.js ? js.map(e => e.getAttribute('src')) : []),
      ...css.map(e => e.getAttribute('href')),
      ...anh.map(e => e.getAttribute('src')),
    ].map(tenPhu),
    ds = [...new Set(nguon)];
  const r = ds.length ? await gui('/ssh/xem-phu', { host: b.host, goc: b.duong, ds }) : {},
    tep = r.tep || {},
    n1 = Object.keys(tep).length;
  if (CAI.js)
    js.forEach(e => {
      const t = tep[tenPhu(e.getAttribute('src'))];
      if (t === undefined) return;
      ['src', 'integrity', 'crossorigin'].forEach(a => e.removeAttribute(a));
      e.textContent = t.replace(/<\/script/gi, '<\\/script');
      if (e.hasAttribute('defer')) {
        e.removeAttribute('defer');
        d.body.append(e);
      }
    });
  for (const e of d.querySelectorAll('style')) e.textContent = await nhungCss(b, e.textContent, '');
  for (const e of css) {
    const rel = tenPhu(e.getAttribute('href')),
      t = tep[rel];
    if (t === undefined) continue;
    const c = d.createElement('style');
    if (e.media) c.media = e.media;
    c.textContent = (await nhungCss(b, t, rel)).replace(/<\/style/gi, '<\\/style');
    e.replaceWith(c);
  }
  anh.forEach(e => {
    const t = tep[tenPhu(e.getAttribute('src'))];
    if (t !== undefined) {
      e.setAttribute('src', t);
      e.removeAttribute('srcset');
    }
  });
  const aj = CAI.js ? await nhungAnhJs(b, d) : { n: 0, bo: 0 },
    n = n1 + aj.n;
  b.xemBao = [
    n ? n + (n === 1 ? ' linked file embedded' : ' linked files embedded') : '',
    ds.length > n1 ? ds.length - n1 + ' not found or not allowed' : '',
    aj.bo ? aj.bo + ' images over the limit' : '',
    b.xemBao,
  ]
    .filter(Boolean)
    .join(' · ');
  return (/^\ufeff?\s*<!doctype/i.test(s) ? '<!doctype html>' : '') + d.documentElement.outerHTML;
};
const doiJs = () => {
  CAI.js = !CAI.js;
  datCai();
  moiTab(x => {
    if (x.md && x.ed && LA_HTML.test(x.ten)) xemMd(x, true);
  });
};
// App báo khung xem trước vừa nhận focus. WebKit chỉ cho khung khác origin gọi focus() sau khi người dùng đã bấm vào nó, nên trang từng được bấm giành được phím của mọi khung, kể cả khi đang ẩn. Dựng lại khung mà vẫn chạy script thì window.focus() vẫn làm rơi focus, nên tắt hẳn Run JS rồi trả phím về khung vừa mất.
// Chỉ cú bấm rơi đúng vào xem trước mới được miễn: trang giành ngay sau cú bấm vào terminal vẫn là giành.
let bamLuc = 0,
  kichLuc = 0;
window.jigBam = (x, y) => {
  if (x === undefined) {
    kichLuc = Date.now();
    return;
  }
  const r = frameElement.getBoundingClientRect(),
    e = document.elementFromPoint(x - r.left, y - r.top);
  bamLuc = e && e.matches('iframe.md') ? Date.now() : 0;
};
// Xem trước ở Tab tệp đang ẩn thì không ai bấm vào được: nó lấy focus của chính trang này là giành, kể cả ngay sau cú bấm.
// Trang biết ngay trong lượt đó (focusout rồi blur của trang), nhưng WebKit chỉ giao xong focus cho khung sau khi các handler chạy: gọi focus() ngay lúc đó
// thì activeElement đổi mà phím vẫn vào khung xem trước (đo trên WebKit). Phím gõ từ lúc giành tới lúc trả rơi vào body của trang này, hay vào khung
// vừa gỡ, và mất (D-ac53-tab-an). Nên trả phím ở chỗ sớm nhất: phím đầu tiên tới trang này, hoặc tin của app, cái nào tới trước; không qua vòng
// tra-phim của trang trên cùng. Phím app gửi vào khung cũ trong lúc chờ tin đó thì app giữ lại (GiuPhim trong app/main.swift).
let vuaMat = null,
  biGianh = null;
const xemAn = a => !!a && !!a.matches && a.matches('iframe.md') && !a.closest('.trang.hien');
addEventListener(
  'focusout',
  e => {
    vuaMat = e.target;
  },
  true,
);
addEventListener(
  'blur',
  e => {
    if (e.target === window) biGianh = CAI.js && xemAn(document.activeElement) ? vuaMat : null;
  },
  true,
);
addEventListener(
  'focus',
  e => {
    if (e.target === window) biGianh = null;
  },
  true,
);
// Trả phím trước rồi mới dựng lại khung: gỡ khung đang giữ focus mà trả sau thì phím WebKit xử lý giữa chừng (lúc khung mới nạp) rơi vào khung đã gỡ.
const tatVi = () => {
  const b = biGianh;
  biGianh = null;
  if (b && b.isConnected) b.focus();
  doiJs();
  bao('A preview tried to take your keyboard. Scripts are off until you turn Run JS back on.', true);
};
addEventListener(
  'keydown',
  () => {
    if (biGianh && CAI.js && xemAn(document.activeElement)) tatVi();
  },
  true,
);
window.jigGianh = gio => {
  if (!CAI.js || (!biGianh && (gio - kichLuc < 400 || gio - bamLuc < 400))) return;
  tatVi();
  parent.postMessage({ jig: 'tra-phim' }, location.origin);
};
const xemMd = async (b, bat) => {
  const so = (b.soXem = (b.soXem || 0) + 1);
  b.md = bat;
  b.xemBao = '';
  b.xemTat = false;
  if (b.nhacJs) {
    b.nhacJs.remove();
    b.nhacJs = null;
  }
  if (b.mdf) {
    b.mdf.remove();
    b.mdf = null;
  }
  let md = '',
    hong = false;
  if (bat && !LA_HTML.test(b.ten)) {
    try {
      // AC-793: CM.md ném lỗi khi quá giờ, lồng quá sâu hay hỏng; dựng DOM thêm ở đây cũng tính vào cùng hạn 2 giây
      const het = Date.now() + 2000,
        d = new DOMParser().parseFromString(CM.md(b.ed.lay()), 'text/html');
      giuLink(d);
      if (Date.now() > het) throw new Error('Preview took too long');
      md = d.body.innerHTML;
    } catch (e) {
      // ở lại Code kèm câu báo nằm trên trình soạn, không đè lên chữ; bấm Preview là thử lại, câu báo gỡ ở đầu hàm này
      hong = true;
      b.md = bat = false;
      b.nhacJs = el('div', 'This file is too complex to preview. Showing the code instead.', 'goi');
      b.nhacJs.setAttribute('role', 'status');
      b.than.style.flexDirection = 'column';
      b.than.prepend(b.nhacJs);
    }
  }
  if (bat) {
    const f = el('iframe', null, 'md');
    f.setAttribute('sandbox', '');
    f.title = 'Preview of ' + b.ten;
    if (LA_HTML.test(b.ten)) {
      f.classList.add('html');
      if (CAI.js) f.setAttribute('sandbox', 'allow-scripts');
      napPhu(b, b.ed.lay())
        .catch(() => b.ed.lay())
        .then(s => {
          if (so === b.soXem && b.mdf === f) {
            f.srcdoc = moHtml(s);
            if (b.xemTat) {
              b.nhacJs = el('div', null, 'cong xem-nhac');
              b.nhacJs.classList.add('j-hoi', 'j-hoi--noi');
              const n = el('button', 'Run JS', 'phu j-nut j-nut--phu');
              n.type = 'button';
              n.onclick = doiJs;
              b.nhacJs.append(el('span', 'This page has scripts, and they are off.'), n);
              b.than.append(b.nhacJs);
            }
            veTrang(b);
          }
        });
    } else {
      f.srcdoc = `<!doctype html><meta charset="utf-8"><style>${moCss()}</style>` + md;
    }
    b.than.append(f);
    b.mdf = f;
  }
  b.hop.style.display = bat ? 'none' : 'flex';
  veTrang(b);
  if (!bat && !hong) b.ed.focus(); // tự chuyển về Code thì không giành phím của terminal
};
