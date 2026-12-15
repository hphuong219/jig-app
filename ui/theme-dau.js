/* ui/theme-dau.js (F-L2, F-V2, D-F7): cầu (cau/server.py _send) chèn tệp này ngay sau <head> của MỌI trang HTML (shell, trang màn, 1.22, /ssh/tach, cửa sổ phụ),
   __THEMES__ là danh sách id theme có tệp ở ui/theme/ (midnight đứng đầu là mặc định). Chạy trước <style> đầu nên không có khung hình nào vẽ sai theme.
   Đặt trên <html>: data-theme (gốc của jig-giao-dien.ten_theme hợp lệ, không thì midnight), lớp jig-calm (motion = calm), jig-tuyet-tat (snow === false),
   jig-mua-tat (rain === false), jig-set (lightning === true). Theme phái sinh (D-S13, PRD theme Storm 2026-12-15): GOC = { storm: 'frost' } — ten_theme 'storm'
   cho data-theme="frost" (bảng màu, mọi luật [data-theme="frost"] của các màn) + data-troi="storm" (trang trí riêng, ui/theme/storm.css); theme khác không có data-troi.
   Nghe storage (mọi document cùng origin) và jig-gd (document tự ghi): đổi bảng màu (gốc) thì bật html.jig-doi-theme ~360 ms để màu chuyển mượt
   (không khi reduced-motion, Calm hay trang ẩn; Frost ↔ Storm không bật vì màu không đổi), rồi phát sự kiện window 'jig-theme' khi theme, snow, rain, lightning,
   set_min, set_max hay motion đổi. detail { theme, snow, motion, doi } liệt kê được (như Frost); goc, rain, lightning, set_min, set_max cũng có trong detail
   nhưng không liệt kê (JSON/spread của detail giữ khuôn Frost cũ) — đọc thẳng e.detail.rain. Cho màn (xterm SSH) và shell (tuyết, mưa, sét).
   window.JIG_THEME = { ds, doc(), ap(g?, muot?), goc(id) }: JIG.setTheme (ui/jig.js) gọi ap ở mọi khung cùng origin. Không mã màu ở đây.
   Trang màn trong #view của shell (iframe) có thêm html.jig-trong (V2-3: nền trong suốt ở Frost). */
(function () {
  var T = __THEMES__, K = 'jig-giao-dien', W = window, d = document.documentElement, hen = 0, cu = null, GOC = { storm: 'frost' };
  function doc() { try { var g = JSON.parse(W.localStorage.getItem(K) || '{}'); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; } catch (e) { return {}; } }
  function id(t) { return typeof t === 'string' && T.indexOf(t) >= 0 ? t : T[0]; }
  function goc(t) { return GOC.hasOwnProperty(t) && T.indexOf(GOC[t]) >= 0 ? GOC[t] : t; }
  function giay(x, m) { return typeof x === 'number' && isFinite(x) ? Math.min(600, Math.max(5, Math.round(x))) : m; }
  function giam(g) { if (g.motion === 'calm' || document.hidden) return true; try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function ap(g, muot) {
    g = g && typeof g === 'object' ? g : doc();
    var t = id(g.ten_theme), go = goc(t), snow = g.snow !== false, rain = g.rain !== false, lightning = g.lightning === true, motion = g.motion === 'calm' ? 'calm' : 'full';
    var smin = giay(g.set_min, 25), smax = giay(g.set_max, 60), doi = d.getAttribute('data-theme') !== go, x;
    if (smin > smax) { x = smin; smin = smax; smax = x; }
    d.classList.toggle('jig-calm', motion === 'calm'); d.classList.toggle('jig-tuyet-tat', !snow);
    d.classList.toggle('jig-mua-tat', !rain); d.classList.toggle('jig-set', lightning);
    if (doi) {
      if (muot && !giam(g)) { d.classList.add('jig-doi-theme'); clearTimeout(hen); hen = setTimeout(function () { d.classList.remove('jig-doi-theme'); }, 400); }
      d.setAttribute('data-theme', go);
    }
    if (t !== go) d.setAttribute('data-troi', t); else if (d.removeAttribute) d.removeAttribute('data-troi');
    var moi = [t, snow, rain, lightning, smin, smax, motion].join('|');
    if (cu !== null && moi !== cu) try {
      var det = { theme: t, snow: snow, motion: motion, doi: doi };
      Object.defineProperties(det, { goc: { value: go }, rain: { value: rain }, lightning: { value: lightning }, set_min: { value: smin }, set_max: { value: smax } });
      W.dispatchEvent(new CustomEvent('jig-theme', { detail: det }));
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
  W.JIG_THEME = { ds: T.slice(), doc: doc, ap: ap, goc: goc };
})();
