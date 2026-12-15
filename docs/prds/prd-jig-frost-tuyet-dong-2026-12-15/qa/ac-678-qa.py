# AC-678 QA tĩnh (khuôn ac-678-qa.py) (không cầu): CSS khung (token, midnight, frost, ui, khối <style> của shell) + khối tuyết thật của shell.html (canvas heightmap, ResizeObserver,
# MutationObserver, setTimeout thật). Hai trang: iframe trong suốt (đáy trống) và iframe có thẻ đục kéo xuống tận đáy (thấy lớp đọng nằm TRÊN nội dung, z 2).
# Tua bằng hook globalThis.jigDongThu(n) (n tick 500 ms ngay lập tức).
# Chạy: uv run -q --no-project --with playwright python -I ac-678-qa.py <repo> <thư mục ra> <chrome-headless-shell>
import sys, json, pathlib
from playwright.sync_api import sync_playwright
G = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
sh = (G/'shell.html').read_text()
a = sh.index('<style>\n'); b = sh.index('</style>', a)
css = "@layer ui, man, theme;\n" + (G/'ui/token.css').read_text() + (G/'ui/theme/midnight.css').read_text() + (G/'ui/theme/frost.css').read_text() + (G/'ui/ui.css').read_text() + sh[a+8:b]
k0 = sh.index('// D-F2, D-F3 (theme Frost)'); k1 = sh.index('// AC-656 (theme Storm', k0)
khoi = sh[k0:k1]
# Thẻ đục giả lập màn đang cuộn giữa trang: thẻ nền --surface Frost (#16171B), chữ sáng, kéo tới đáy iframe (fixture QA, không phải mã sản phẩm)
THE = ("<html style=&quot;background:transparent;color-scheme:dark&quot;><body style=&quot;margin:0;padding:24px;font:13px system-ui;color:#F4F4F5&quot;>"
       + "".join(f"<div style=&quot;background:#16171B;border:1px solid #27282E;border-radius:12px;padding:14px 16px;margin-bottom:12px&quot;>Row {i}: build #{400+i} deployed to sit, tag v2.4.{i}</div>" for i in range(16))
       + "</body></html>")
RONG = "<html style=&quot;background:transparent;color-scheme:dark&quot;><body style=&quot;margin:0&quot;></body></html>"
def trang(ten, src):
    html = f"""<!doctype html><html data-theme="frost" class="jig-tuyet-dong"><head><style>{css}
body{{margin:0}} .qa{{display:grid;grid-template-columns:84px 1fr;height:752px}} #view{{height:752px;position:relative}} #view iframe{{width:100%;height:752px;border:0;display:block}}</style></head><body data-man="jenkins">
<div class="qa"><nav class="rail" id="rail"><button type="button" id="rail-tuyet" class="rail-nut" aria-label="Clear settled snow" hidden>x</button></nav><main class="main"><div id="view"><section class="man dang"><iframe srcdoc="{src}"></iframe></section></div></main></div>
<script>{khoi}</script></body></html>"""
    p = OUT/f'trang-{ten}.html'; p.write_text(html); return 'file://' + str(p)
DO = """() => { const s = globalThis.jigDongThu(0); if (!s) return null; const c = s.cot, n = c.length, m = c.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / n);
  let ke = 0; for (let i = 0; i < n - 1; i++) ke = Math.max(ke, Math.abs(c[i] - c[i + 1])); return {tb: +m.toFixed(2), std: +sd.toFixed(2), max: +Math.max(...c).toFixed(2), ke_max: +ke.toFixed(2), t: s.t, day: s.day, chay: s.chay, bong: s.bong}; }"""
# Đo độc lập (chỉ trong trang QA): mỗi 50 ms đọc transform thật của .gan/.giua, dò bông có đáy vượt mặt đống (viewH − cot) → x chạm thật
DO_THAT = """async (ms) => {
  const v = document.getElementById('view'), H = innerHeight, vh = v.clientHeight, ds = [];
  for (const el of document.querySelectorAll('.fr-tuyet > .gan, .fr-tuyet > .giua')) { const st = getComputedStyle(el), sz = parseFloat(st.width);
    for (const p of st.boxShadow.split(/,(?![^(]*\\))/)) { const m = p.match(/(-?[\\d.]+)px\\s+(-?[\\d.]+)px/); if (m && +m[2] >= 0) ds.push({el, x0: +m[1] + sz / 2, y0: +m[2] + sz, truoc: null}); } }
  const s0 = globalThis.jigDongThu(0).cot, cham = []; let lech = 0, mau = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const cot = globalThis.jigDongThu(0).cot, mt = {};
    for (const d of ds) {
      const M = mt[d.el.className] ||= new DOMMatrix(getComputedStyle(d.el).transform), x = d.x0 + M.m41, y = (d.y0 + M.m42) % H, i = Math.max(0, Math.min(cot.length - 1, Math.round(x / 2))), mat = vh - cot[i];
      if (d.truoc !== null && d.truoc < mat && y >= mat && y - d.truoc < H / 2 && x >= 0 && x <= v.clientWidth) cham.push(x);
      d.truoc = y;
      // So mô hình pha của shell (currentTime − delay, chu kỳ, trôi) với transform thật
      const a = d.el.getAnimations()[0], g = a.effect.getComputedTiming(), q = ((((a.currentTime - g.delay) % g.duration) + g.duration) % g.duration) / g.duration;
      lech = Math.max(lech, Math.abs(M.m42 - q * H) % H > H / 2 ? H - Math.abs(M.m42 - q * H) % H : Math.abs(M.m42 - q * H) % H); mau++;
    }
    await new Promise(r => setTimeout(r, 50));
  }
  const s1 = globalThis.jigDongThu(0).cot, tang = s1.map((v, i) => v - s0[i]), gan = [], xa = [];
  tang.forEach((v, i) => { const d = Math.min(...cham.map(c => Math.abs(c - i * 2))); if (d <= 6) gan.push(v); else if (d > 30) xa.push(v); });
  const tb = a => a.length ? +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(3) : null;
  return {so_bong: ds.length, so_cham_that: cham.length, x_cham: cham.map(x => Math.round(x)), tang_gan_cham: tb(gan), tang_xa_cham: tb(xa), so_cot_gan: gan.length, so_cot_xa: xa.length, lech_pha_max_px: +lech.toFixed(2), so_mau: mau};
}"""
ANH = {'x': 84, 'y': 672, 'width': 1196, 'height': 80}
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    r = {}
    for ten, src in (('rong', RONG),):
        pg = br.new_page(viewport={'width': 1280, 'height': 752}, device_scale_factor=2)
        pg.goto(trang(ten, src)); pg.wait_for_timeout(300)
        q = r[ten] = {}
        q['mat_na'] = pg.evaluate("() => getComputedStyle(document.querySelector('.fr-tuyet')).maskImage || getComputedStyle(document.querySelector('.fr-tuyet')).webkitMaskImage")
        q['luc_bat'] = pg.evaluate(DO)
        q['box_shadow_mau'] = pg.evaluate("() => getComputedStyle(document.querySelector('.fr-tuyet > .gan')).boxShadow.slice(0, 90)")
        q['hook_cham_120s'] = pg.evaluate("() => { const s = globalThis.jigDongThu(240); return {so: s.cham.length, x: s.cham.slice(0, 12).map(Math.round)}; }")
        pg.goto(trang(ten, src)); pg.wait_for_timeout(300)
        q['that_30s'] = pg.evaluate(DO_THAT, 30000)
        pg.screenshot(path=str(OUT/'ac-678-rong-30s-that.png'), clip=ANH)
        pg.evaluate("() => globalThis.jigDongThu(600 - globalThis.jigDongThu(0).t * 2)"); q['5_phut'] = pg.evaluate(DO)
        pg.screenshot(path=str(OUT/'ac-678-rong-5-phut.png'), clip=ANH)
        pg.evaluate("() => globalThis.jigDongThu(3000)"); q['day'] = pg.evaluate(DO)
        pg.screenshot(path=str(OUT/'ac-678-rong-day.png'), clip=ANH)
        q['chi_phi_1_tick_ms'] = pg.evaluate("() => { const a = globalThis.jigDongThu; document.querySelector('#rail-tuyet').click(); const t0 = performance.now(); for (let i = 0; i < 20; i++) a(1); return +((performance.now() - t0) / 20).toFixed(3); }")
        pg.close()
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
