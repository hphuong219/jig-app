/* ui/theme-dau.js (F-L2, F-V2, D-F7): cầu (cau/server.py _send) chèn tệp này ngay sau <head> của MỌI trang HTML (shell, trang màn, 1.22, /ssh/tach, cửa sổ phụ),
   __THEMES__ là danh sách id theme có tệp ở ui/theme/ (midnight đứng đầu là mặc định). Chạy trước <style> đầu nên không có khung hình nào vẽ sai theme.
   Đặt trên <html>: data-theme (jig-giao-dien.ten_theme hợp lệ, không thì midnight), lớp jig-calm (motion = calm), jig-tuyet-tat (snow === false).
   Nghe storage (mọi document cùng origin) và jig-gd (document tự ghi): đổi theme thì bật html.jig-doi-theme ~360 ms để màu chuyển mượt
   (không khi reduced-motion, Calm hay trang ẩn), rồi phát sự kiện window 'jig-theme' detail { theme, snow, motion, doi } cho màn (xterm SSH) và shell (tuyết).
   window.JIG_THEME = { ds, doc(), ap(g?, muot?) }: JIG.setTheme (ui/jig.js) gọi ap ở mọi khung cùng origin. Không mã màu ở đây.
   Trang màn trong #view của shell (iframe) có thêm html.jig-trong (V2-3: nền trong suốt ở Frost). */
(function () {
  var T = __THEMES__, K = 'jig-giao-dien', W = window, d = document.documentElement, hen = 0, cu = null;
  function doc() { try { var g = JSON.parse(W.localStorage.getItem(K) || '{}'); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; } catch (e) { return {}; } }
  function id(t) { return typeof t === 'string' && T.indexOf(t) >= 0 ? t : T[0]; }
  function giam(g) { if (g.motion === 'calm' || document.hidden) return true; try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function ap(g, muot) {
    g = g && typeof g === 'object' ? g : doc();
    var t = id(g.ten_theme), snow = g.snow !== false, motion = g.motion === 'calm' ? 'calm' : 'full', doi = d.getAttribute('data-theme') !== t;
    d.classList.toggle('jig-calm', motion === 'calm'); d.classList.toggle('jig-tuyet-tat', !snow);
    if (doi) {
      if (muot && !giam(g)) { d.classList.add('jig-doi-theme'); clearTimeout(hen); hen = setTimeout(function () { d.classList.remove('jig-doi-theme'); }, 400); }
      d.setAttribute('data-theme', t);
    }
    var moi = t + '|' + snow + '|' + motion;
    if (cu !== null && moi !== cu) try { W.dispatchEvent(new CustomEvent('jig-theme', { detail: { theme: t, snow: snow, motion: motion, doi: doi } })); } catch (e) { /* trình duyệt cũ */ }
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
  W.JIG_THEME = { ds: T.slice(), doc: doc, ap: ap };
})();
