# AC-676 QA tĩnh (không cầu): CSS khung (token, midnight, frost, ui, khối <style> của shell) + khối tuyết thật của shell.html (canvas heightmap, ResizeObserver,
# MutationObserver, setTimeout thật). Hai trang: iframe trong suốt (đáy trống) và iframe có thẻ đục kéo xuống tận đáy (thấy lớp đọng nằm TRÊN nội dung, z 2).
# Tua bằng hook globalThis.jigDongThu(n) (n tick 500 ms ngay lập tức).
# Chạy: uv run -q --no-project --with playwright python -I ac-676-qa.py <repo> <thư mục ra> <chrome-headless-shell>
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
DO = """() => { const d = document.querySelector('.fr-dong'), s = globalThis.jigDongThu(0); if (!d || !s) return {dong: !!d};
  const c = s.cot, n = c.length, m = c.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / n); let ke = 0; for (let i = 0; i < n - 1; i++) ke = Math.max(ke, Math.abs(c[i] - c[i + 1]));
  const r = d.getBoundingClientRect(), v = document.getElementById('view').getBoundingClientRect(), cs = getComputedStyle(d);
  return {tag: d.tagName, z: cs.zIndex, pe: cs.pointerEvents, vis: cs.visibility, aria: d.getAttribute('aria-hidden'), rect: [r.x, r.y, r.width, r.height].map(x => +x.toFixed(1)), day_view: +(v.bottom - r.bottom).toFixed(1),
    bo_dem: [d.width, d.height], tl: s.tl, cot: n, tb: +m.toFixed(2), std: +sd.toFixed(2), min: +Math.min(...c).toFixed(2), max: +Math.max(...c).toFixed(2), ke_max: +ke.toFixed(2), t: s.t, day: s.day, chay: s.chay,
    diem_bam: (document.elementFromPoint(640, 745) || {}).tagName}; }"""
ANH = {'x': 84, 'y': 672, 'width': 1196, 'height': 80}
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    r = {}
    for ten, src in (('rong', RONG), ('the', THE)):
        pg = br.new_page(viewport={'width': 1280, 'height': 752}, device_scale_factor=2)
        pg.goto(trang(ten, src)); pg.wait_for_timeout(300)
        q = r[ten] = {}
        q['luc_bat'] = pg.evaluate(DO); pg.screenshot(path=str(OUT/f'ac-676-{ten}-luc-bat.png'), clip=ANH)
        q['tick_that_3s'] = pg.evaluate("async () => { const a = globalThis.jigDongThu(0).t; await new Promise(r => setTimeout(r, 3100)); return globalThis.jigDongThu(0).t - a; }")
        pg.evaluate("() => globalThis.jigDongThu(600 - globalThis.jigDongThu(0).t * 2)"); q['5_phut'] = pg.evaluate(DO)
        pg.screenshot(path=str(OUT/f'ac-676-{ten}-5-phut.png'), clip=ANH)
        q['chi_phi_1_tick_ms'] = pg.evaluate("() => { const t0 = performance.now(); for (let i = 0; i < 20; i++) globalThis.jigDongThu(1); return +((performance.now() - t0) / 20).toFixed(3); }")
        pg.evaluate("() => globalThis.jigDongThu(3000)")
        q['day'] = pg.evaluate(DO); pg.screenshot(path=str(OUT/f'ac-676-{ten}-day.png'), clip=ANH)
        if ten == 'the': pg.screenshot(path=str(OUT/'ac-676-the-toan-khung.png'))
        q['het_hen_sau_day'] = pg.evaluate("async () => { const a = globalThis.jigDongThu(0); await new Promise(r => setTimeout(r, 1200)); const b = globalThis.jigDongThu(0); return {t_doi: b.t - a.t, chay: b.chay}; }")
        if ten == 'rong':
            pg.evaluate("() => { document.body.dataset.man = 'ssh'; }"); pg.wait_for_timeout(1200); q['ssh'] = pg.evaluate(DO)
            pg.evaluate("() => { document.body.dataset.man = 'git'; }"); pg.wait_for_timeout(50); q['ra_ssh'] = pg.evaluate(DO)
            pg.set_viewport_size({'width': 900, 'height': 752}); pg.wait_for_timeout(300); q['resize_900'] = pg.evaluate(DO)
            pg.set_viewport_size({'width': 1280, 'height': 752}); pg.wait_for_timeout(300)
            # Nút xoá (AC-669, Q-T11): mọi cột 0 rồi tích lại
            pg.click('#rail-tuyet'); q['sau_xoa'] = pg.evaluate(DO); pg.screenshot(path=str(OUT/'ac-676-rong-sau-xoa.png'), clip=ANH)
            pg.wait_for_timeout(2600); q['sau_xoa_2_6s'] = pg.evaluate(DO)
            for tn, js in (('midnight', "document.documentElement.dataset.theme='midnight'"), ('calm', "document.documentElement.dataset.theme='frost'; document.documentElement.classList.add('jig-calm')"),
                           ('snow_dong_tat', "document.documentElement.classList.remove('jig-calm'); document.documentElement.classList.remove('jig-tuyet-dong')")):
                pg.evaluate(f"() => {{ {js}; dispatchEvent(new Event('jig-theme')); }}"); q[tn] = pg.evaluate(DO)
        pg.close()
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
