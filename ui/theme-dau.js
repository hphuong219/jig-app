/* ui/theme-dau.js (F-L2, F-V2, D-F7): cầu (cau/server.py _send) chèn tệp này ngay sau <head> của MỌI trang HTML (shell, trang màn, 1.22, /ssh/tach, cửa sổ phụ),
   __THEMES__ là danh sách id theme có tệp ở ui/theme/ (midnight đứng đầu là mặc định). Chạy trước <style> đầu nên không có khung hình nào vẽ sai theme.
   Đặt trên <html>: data-theme (gốc của jig-giao-dien.ten_theme hợp lệ, không thì midnight), lớp jig-calm (motion = calm), jig-tuyet-tat (snow === false),
   jig-tuyet-dong (snow_dong === true, C-T3 AC-670), jig-mua-tat (rain === false), jig-set (lightning === true). Theme phái sinh (D-S13, PRD theme Storm 2026-12-15): GOC = { storm: 'frost' } — ten_theme 'storm'
   cho data-theme="frost" (bảng màu, mọi luật [data-theme="frost"] của các màn) + data-troi="storm" (trang trí riêng, ui/theme/storm.css); theme khác không có data-troi.
   Nghe storage (mọi document cùng origin) và jig-gd (document tự ghi): đổi bảng màu (gốc) thì bật html.jig-doi-theme ~360 ms để màu chuyển mượt
   (không khi reduced-motion, Calm hay trang ẩn; Frost ↔ Storm không bật vì màu không đổi), rồi phát sự kiện window 'jig-theme' khi theme, snow, snow_dong, rain, lightning,
   set_min, set_max hay motion đổi. detail { theme, goc, snow, snow_dong, rain, lightning, set_min, set_max, motion, doi } — mọi khoá liệt kê được (AC-660, AC-670; JSON/spread đủ mười khoá).
   Cho màn (xterm SSH) và shell (tuyết, mưa, sét).
   Theme Lunar (Tết, PRD 2026-12-23): GOC.lunar = 'frost' + data-troi="lunar", bảng màu riêng (ui/theme/lunar.css) nên vào hay ra Lunar có chuyển mượt và doi = true.
   Tuỳ chọn ở khoá lồng jig-giao-dien.tet; JIG_THEME.tet(g?) là chỗ DUY NHẤT biết mặc định và giới hạn (C-L2). Chỉ ở Lunar: lớp trang trí đang tắt ghi ở data-tet-tat
   («den cay qua phao hoa nut nghi»), detail của jig-theme có thêm tet, đổi khoá nào trong tet cũng phát sự kiện. Theme khác không có hai thứ này.
   window.JIG_THEME = { ds, doc(), ap(g?, muot?), goc(id), tet(g?), tetMac }: JIG.setTheme (ui/jig.js) gọi ap ở mọi khung cùng origin. Không mã màu ở đây.
   Trang màn trong #view của shell (iframe) có thêm html.jig-trong (V2-3: nền trong suốt ở Frost). */
(function () {
  var T = __THEMES__, K = 'jig-giao-dien', W = window, d = document.documentElement, hen = 0, cu = null, mauCu = null, GOC = { storm: 'frost', lunar: 'frost' };
  var TET = { den: true, cay: true, qua: true, phao: true, hoa: true, nut: true, nghi: true, phut: 30, loi: 'Làm quần quật cả năm, tết rồi, nghỉ ngơi chút đi bạn.' };
  function doc() { try { var g = JSON.parse(W.localStorage.getItem(K) || '{}'); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; } catch (e) { return {}; } }
  function id(t) { return typeof t === 'string' && T.indexOf(t) >= 0 ? t : T[0]; }
  function goc(t) { return GOC.hasOwnProperty(t) && T.indexOf(GOC[t]) >= 0 ? GOC[t] : t; }
  function tet(g) {
    var o = (g && typeof g === 'object' ? g : doc()).tet, r = {}, k, x;
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    for (k in TET) {
      x = o[k];
      if (typeof TET[k] === 'boolean') r[k] = typeof x === 'boolean' ? x : TET[k];
      else if (k === 'phut') r[k] = typeof x === 'number' && isFinite(x) ? Math.min(240, Math.max(1, Math.round(x))) : TET[k];
      else { x = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''; r[k] = x ? Array.from(x).slice(0, 120).join('') : TET[k]; }
    }
    return r;
  }
  function giay(x, m) { return typeof x === 'number' && isFinite(x) ? Math.min(600, Math.max(5, Math.round(x))) : m; }
  function giam(g) { if (g.motion === 'calm' || document.hidden) return true; try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function ap(g, muot) {
    g = g && typeof g === 'object' ? g : doc();
    var t = id(g.ten_theme), go = goc(t), snow = g.snow !== false, dong = g.snow_dong === true, rain = g.rain !== false, lightning = g.lightning === true, motion = g.motion === 'calm' ? 'calm' : 'full';
    var smin = giay(g.set_min, 25), smax = giay(g.set_max, 60), mau = t === 'lunar' ? t : go, te = t === 'lunar' ? tet(g) : null, tat = [], x;
    var doi = d.getAttribute('data-theme') !== go || (mauCu !== null && mauCu !== mau);
    mauCu = mau;
    if (smin > smax) { x = smin; smin = smax; smax = x; }
    d.classList.toggle('jig-calm', motion === 'calm'); d.classList.toggle('jig-tuyet-tat', !snow); d.classList.toggle('jig-tuyet-dong', dong);
    d.classList.toggle('jig-mua-tat', !rain); d.classList.toggle('jig-set', lightning);
    if (doi) {
      if (muot && !giam(g)) { d.classList.add('jig-doi-theme'); clearTimeout(hen); hen = setTimeout(function () { d.classList.remove('jig-doi-theme'); }, 400); }
      d.setAttribute('data-theme', go);
    }
    if (t !== go) d.setAttribute('data-troi', t); else if (d.removeAttribute) d.removeAttribute('data-troi');
    if (te) for (x in te) if (te[x] === false) tat.push(x);
    if (tat.length) d.setAttribute('data-tet-tat', tat.join(' ')); else if (d.removeAttribute) d.removeAttribute('data-tet-tat');
    var moi = [t, snow, dong, rain, lightning, smin, smax, motion].join('|') + (te ? '|' + JSON.stringify(te) : '');
    if (cu !== null && moi !== cu) try {
      x = { theme: t, goc: go, snow: snow, snow_dong: dong, rain: rain, lightning: lightning, set_min: smin, set_max: smax, motion: motion, doi: doi };
      if (te) x.tet = te;
      W.dispatchEvent(new CustomEvent('jig-theme', { detail: x }));
    } catch (e) { /* trình duyệt cũ */ }
    cu = moi;
    return t;
  }
  ap(doc(), false);
  // V2-3: trang màn nằm trong #view của shell → html.jig-trong (Frost vẽ nền trong suốt để thấy tuyết, nền panel của shell sau thẻ; ui/theme/frost.css).
  // Cửa sổ tách, trang mở riêng, khung lồng ngoài #view giữ nền của mình.
  try { var f = W.frameElement; if (f && f.closest && f.closest('#view')) d.classList.add('jig-trong'); } catch (e) { /* khác origin */ }
  // Luật chuyển mượt: ngoài @layer để thắng transition của component; chỉ màu (transform, animation đang chạy giữ nguyên), vòng đếm .jk-ring, pill .seg, gạch .tabs giữ nhịp riêng
  try {
    var s = document.createElement('style');
    s.textContent = 'html.jig-doi-theme,html.jig-doi-theme *,html.jig-doi-theme *::before,html.jig-doi-theme *::after{transition:background-color var(--d-3,320ms) var(--ease,ease),color var(--d-3,320ms) var(--ease,ease),'
      + 'border-color var(--d-3,320ms) var(--ease,ease),box-shadow var(--d-3,320ms) var(--ease,ease),fill var(--d-3,320ms) var(--ease,ease),stroke var(--d-3,320ms) var(--ease,ease),'
      + 'outline-color var(--d-3,320ms) var(--ease,ease),left var(--d-3,320ms) var(--ease,ease),width var(--d-3,320ms) var(--ease,ease),stroke-dashoffset 1s linear!important}';
    (document.head || d).appendChild(s);
  } catch (e) { /* không có DOM */ }
  W.addEventListener('storage', function (e) { if (e.key === K || e.key === null) ap(doc(), true); });
  W.addEventListener('jig-gd', function () { ap(doc(), true); });
  W.JIG_THEME = { ds: T.slice(), doc: doc, ap: ap, goc: goc, tet: tet, tetMac: tet({}) };
})();
