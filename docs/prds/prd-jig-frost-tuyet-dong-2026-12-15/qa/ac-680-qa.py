# AC-680 QA tĩnh (không cầu; khuôn ac-679-qa.py): CSS khung + khối tuyết thật của shell.html, rAF thật. Lớp đọng rộng đúng 1280 và 1920 px (viewport = rộng + rail 84).
# Ca: đầy (jigDongThu(3000)), rỗng, lệch trái/phải (h = 24 | 4). Ca rỗng/lệch dùng hook chỉ-QA __datCot chèn vào khối (như datCot của tests/khung_tuyet_dong.test.cjs) —
# không có trong sản phẩm. Lịch tua bằng jigQuetThu(ms) (trả tong), ảnh ở ¼ / ½ / ¾ tổng; một vòng rAF thật mỗi ca đo giờ hết người, khung cuối; đổi rộng giữa chừng.
# Chạy: uv run -q --no-project --with playwright python -I ac-680-qa.py <repo> <thư mục ra> <chrome-headless-shell>
import sys, json, pathlib
from playwright.sync_api import sync_playwright
G = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
sh = (G/'shell.html').read_text()
a = sh.index('<style>\n'); b = sh.index('</style>', a)
css = "@layer ui, man, theme;\n" + (G/'ui/token.css').read_text() + (G/'ui/theme/midnight.css').read_text() + (G/'ui/theme/frost.css').read_text() + (G/'ui/ui.css').read_text() + sh[a+8:b]
k0 = sh.index('// D-F2, D-F3 (theme Frost)'); k1 = sh.index('// AC-656 (theme Storm', k0)
VAO = "  addEventListener('jig-theme', veTuyet);\n"
khoi = sh[k0:k1]; assert khoi.count(VAO) == 1
khoi = khoi.replace(VAO, '  globalThis.__datCot = (f) => { for (let i = 0; i < cot.length; i++) cot[i] = f(i, cot.length); veDong(); };\n' + VAO)
RONG = "<html style=&quot;background:transparent;color-scheme:dark&quot;><body style=&quot;margin:0&quot;></body></html>"
p_ = OUT/'trang-ac-680.html'
p_.write_text(f"""<!doctype html><html data-theme="frost" class="jig-tuyet-dong"><head><style>{css}
body{{margin:0}} .qa{{display:grid;grid-template-columns:84px 1fr;height:752px}} #view{{height:752px;position:relative}} #view iframe{{width:100%;height:752px;border:0;display:block}}</style></head><body data-man="jenkins">
<div class="qa"><nav class="rail" id="rail"><button type="button" id="rail-tuyet" class="rail-nut" aria-label="Clear settled snow" hidden>x</button></nav><main class="main"><div id="view"><section class="man dang"><iframe srcdoc="{RONG}"></iframe></section></div></main></div>
<script>{khoi}</script></body></html>""")
CA = {'day': "() => globalThis.jigDongThu(3000)", 'rong': "() => globalThis.__datCot(() => 0)",
      'trai-cao': "() => globalThis.__datCot((i, n) => i < n / 2 ? 24 : 4)", 'phai-cao': "() => globalThis.__datCot((i, n) => i < n / 2 ? 4 : 24)"}
# Lịch tua: giờ lúc x người lần đầu ≥ 0 / giữa / mép phải (bước 16 ms), x lùi thì đếm
LICH = """(rong) => { const t = globalThis.jigQuetThu(0).tong, moc = [0, rong / 2, rong], ra = [null, null, null]; let truoc = -1e9, lui = 0;
  for (let ms = 0; ms <= t + 16; ms += 16) { const r = globalThis.jigQuetThu(Math.min(ms, t)); if (!r.nguoi) { ra.forEach((v, k) => { if (v === null) ra[k] = Math.min(ms, t); }); break; }
    if (r.x < truoc) lui++; truoc = r.x; moc.forEach((p, k) => { if (ra[k] === null && r.x >= p) ra[k] = ms; }); }
  return {tong_ms: +t.toFixed(1), toi_0: ra[0], toi_giua: ra[1], toi_phai: ra[2], nua_trai_ms: ra[1] - ra[0], nua_phai_ms: ra[2] - ra[1], ti_le_trai_phai: +((ra[1] - ra[0]) / (ra[2] - ra[1])).toFixed(2), x_lui: lui}; }"""
# Vòng rAF thật: bọc rAF; bấm; mỗi 50 ms đọc cột 0; đợi hết rAF (hoặc 23 s). doiRong: đổi viewport lúc đó (ms)
RAF = """async () => { const o = requestAnimationFrame.bind(window), ds = []; window.requestAnimationFrame = (f) => { ds.push(performance.now()); return o(f); };
  const t0 = performance.now(), n0 = ds.length; document.getElementById('rail-tuyet').click(); const tong = null;
  let het = null; while (performance.now() - t0 < 23000) { await new Promise(r => setTimeout(r, 50)); const c = globalThis.jigDongThu(0).cot; if (het === null && ds.length && performance.now() - ds.at(-1) > 200) { het = ds.at(-1) - t0; break; } }
  window.requestAnimationFrame = o; return {khung: ds.length - n0, khung_cuoi_ms: +(ds.at(-1) - t0).toFixed(0)}; }"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    r = {}
    for rong in (1280, 1920):
        for ca, dat in CA.items():
            pg = br.new_page(viewport={'width': rong + 84, 'height': 752}, device_scale_factor=1)
            pg.goto('file://' + str(p_)); pg.wait_for_timeout(300)
            pg.evaluate("() => globalThis.jigDongThu(1)"); pg.evaluate(dat)
            w = pg.evaluate("() => globalThis.jigDongThu(0).rong"); assert w == rong, (w, rong)
            q = r[f'{rong}-{ca}'] = pg.evaluate(LICH, rong)
            # Ảnh ở ¼ / ½ / ¾ tổng: dựng lại cùng độ cao, tua tới mốc
            if rong == 1280:
                for f in (.25, .5, .75):
                    pg.evaluate("() => { const d = document.querySelector('.fr-dong'); d.remove(); }")
                    pg.reload(); pg.wait_for_timeout(200); pg.evaluate("() => globalThis.jigDongThu(1)"); pg.evaluate(dat)
                    s = pg.evaluate("(f) => { const t = globalThis.jigQuetThu(0).tong, r = globalThis.jigQuetThu(t * f); return {ms: Math.round(t * f), x: +r.x.toFixed(1)}; }", f)
                    q[f'anh_{int(f*100)}'] = s
                    pg.screenshot(path=str(OUT/f'ac-680-{rong}-{ca}-{int(f*100)}.png'), clip={'x': 84, 'y': 672, 'width': rong, 'height': 80})
            # rAF thật trên cùng ca
            pg.reload(); pg.wait_for_timeout(200); pg.evaluate("() => globalThis.jigDongThu(1)"); pg.evaluate(dat)
            q['raf_that'] = pg.evaluate(RAF)
            pg.close()
    # Đổi rộng giữa chừng: đầy 1280, bấm, sau 5 s đổi viewport sang 900 + 84 (và ngược lại tăng 1280 → 1700)
    for den in (900, 1700):
        pg = br.new_page(viewport={'width': 1280 + 84, 'height': 752}); pg.goto('file://' + str(p_)); pg.wait_for_timeout(300)
        pg.evaluate("() => globalThis.jigDongThu(3000)")
        tong = pg.evaluate("() => { const c = globalThis.jigDongThu(0).cot; let L = 1280 + 21, m = Math.ceil(L / 2), s = 0; for (let j = 0; j < m; j++) s += 1000 * Math.min(2, L - 2 * j) / 240 * (1 + (j < c.length ? c[j] : 0) / 8); return Math.min(20000, Math.max(3000, s)); }")
        pg.evaluate("() => { window.__ds = []; const o = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__ds.push(performance.now()); return o(f); }; window.__t0 = performance.now(); document.getElementById('rail-tuyet').click(); }")
        pg.wait_for_timeout(5000); pg.set_viewport_size({'width': den + 84, 'height': 752})
        pg.wait_for_timeout(int(tong) - 5000 + 1500)
        s = pg.evaluate("() => ({khung_cuoi_ms: +(window.__ds.at(-1) - window.__t0).toFixed(0), rong: globalThis.jigDongThu(0).rong, cot_0: globalThis.jigDongThu(0).cot.every(v => v === 0)})")
        s['tong_lich_ms'] = round(tong, 1); r[f'doi-rong-1280-{den}'] = s
        pg.close()
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
