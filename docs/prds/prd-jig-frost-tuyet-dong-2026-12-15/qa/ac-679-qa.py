# AC-679 QA tĩnh (không cầu; khuôn ac-676-qa.py): CSS khung (token, midnight, frost, ui, khối <style> của shell) + khối tuyết thật của shell.html (canvas heightmap, ResizeObserver,
# MutationObserver, setTimeout thật). Hai trang: iframe trong suốt (đáy trống) và iframe có thẻ đục kéo xuống tận đáy (thấy lớp đọng nằm TRÊN nội dung, z 2).
# Đầy bằng jigDongThu(3000); quét tua bằng jigQuetThu(ms) (0 / 1,25 / 2,5 / 3,75 / 5 s); một vòng rAF thật đo giờ và số khung.
# Chạy: uv run -q --no-project --with playwright python -I ac-679-qa.py <repo> <thư mục ra> <chrome-headless-shell>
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

SO = """(ms) => { const r = globalThis.jigQuetThu(ms); const c = r.cot, n = c.length; let sau = 0, truoc = 0, z = 0;
  for (let i = 0; i < n; i++) { if (c[i] === 0) z++; }
  return {quet: r.quet, nguoi: r.nguoi, raf: r.raf, x: r.x === null ? null : +r.x.toFixed(1), da_quet: r.i, cot: n, cot_0: z, hat: r.hat, tb: +(c.reduce((a, b) => a + b, 0) / n).toFixed(2), tg: r.tg, chay: r.chay}; }"""
ANH = {'x': 84, 'y': 672, 'width': 1196, 'height': 80}
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    r = {}
    for ten, src in (('rong', RONG), ('the', THE)):
        pg = br.new_page(viewport={'width': 1280, 'height': 752}, device_scale_factor=2)
        pg.goto(trang(ten, src)); pg.wait_for_timeout(300)
        q = r[ten] = {}
        pg.evaluate("() => globalThis.jigDongThu(3000)")
        for ms in (0, 1250, 2500, 3750, 5000):
            s = q[f'{ms}ms'] = pg.evaluate(SO, ms)
            pg.screenshot(path=str(OUT/f'ac-679-{ten}-{ms}ms.png'), clip=ANH)
            if s['nguoi'] and s['x'] is not None and s['x'] > 30:
                x = 84 + max(0, min(1196 - 120, s['x'] - 70))
                pg.screenshot(path=str(OUT/f'ac-679-{ten}-{ms}ms-gan.png'), clip={'x': x, 'y': 712, 'width': 120, 'height': 40})
        if ten == 'rong':
            # Một vòng rAF thật: bọc rAF đếm khung và giờ; bấm nút; đợi 6,5 s
            pg.evaluate("() => globalThis.jigDongThu(3000)")
            q['raf_that'] = pg.evaluate("""async () => { const o = requestAnimationFrame.bind(window), ds = []; let huy = 0; const oc = cancelAnimationFrame.bind(window);
              window.requestAnimationFrame = (f) => { ds.push(performance.now()); return o(f); }; window.cancelAnimationFrame = (id) => { huy++; oc(id); };
              const t0 = performance.now(); document.getElementById('rail-tuyet').click();
              const giua = []; for (const t of [1250, 2500, 3750]) { await new Promise(r => setTimeout(r, t - (performance.now() - t0))); const c = globalThis.jigDongThu(0).cot; giua.push(c.filter(v => v === 0).length); }
              await new Promise(r => setTimeout(r, 6500 - (performance.now() - t0)));
              const n0 = ds.length; await new Promise(r => setTimeout(r, 500));
              const c = globalThis.jigDongThu(0);
              return {khung: ds.length, xin_cuoi_ms: +(ds.at(-1) - t0).toFixed(0), them_sau_6_5s: ds.length - n0, cot_0_giua: giua, cot: c.cot.length, tb_sau: +(c.cot.reduce((a, b) => a + b, 0) / c.cot.length).toFixed(2), t: c.t, chay: c.chay}; }""")
            pg.screenshot(path=str(OUT/'ac-679-rong-raf-xong.png'), clip=ANH)
            # D-T19: giữa chừng sang SSH → lớp mới về 0, không người
            pg.evaluate("() => globalThis.jigDongThu(3000)")
            q['ssh_giua'] = pg.evaluate("""async () => { const d = document.querySelector('.fr-dong'); document.getElementById('rail-tuyet').click(); await new Promise(r => setTimeout(r, 1500));
              document.body.dataset.man = 'ssh'; await new Promise(r => setTimeout(r, 100)); const d2 = document.querySelector('.fr-dong'), c = globalThis.jigDongThu(0).cot;
              return {lop_moi: d2 !== d, cot_0: c.every(v => v === 0), vis: getComputedStyle(d2).visibility}; }""")
            pg.evaluate("() => { document.body.dataset.man = 'git'; }")
            # Bấm lại khi đang quét
            pg.evaluate("() => globalThis.jigDongThu(3000)")
            q['bam_lai'] = pg.evaluate("""async () => { const d = document.querySelector('.fr-dong'); document.getElementById('rail-tuyet').click(); await new Promise(r => setTimeout(r, 1500));
              document.getElementById('rail-tuyet').click(); const d2 = document.querySelector('.fr-dong'); return {lop_moi: d2 !== d, cot_0: globalThis.jigDongThu(0).cot.every(v => v === 0)}; }""")
            pg.screenshot(path=str(OUT/'ac-679-rong-bam-lai.png'), clip=ANH)
        pg.close()
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
