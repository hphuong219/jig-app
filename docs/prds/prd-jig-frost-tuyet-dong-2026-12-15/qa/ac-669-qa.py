# AC-669 QA tĩnh (không cầu): CSS khung (như ac-668-qa.py) + markup rail thật (từ .rail-sep tới hết #rail-tim) + khối tuyết thật của shell.html
# (có nút #rail-tuyet, MutationObserver thật). Icon sparkle chép từ icon() của ui/jig.js (tham số 4) vì module không nạp được qua file://.
# Chạy: uv run --with playwright python ac-669-qa.py <repo> <thư mục ra> <chrome-headless-shell> '<svg của icon(sparkle)>'
import sys, json, pathlib
from playwright.sync_api import sync_playwright
G = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
sh = (G/'shell.html').read_text()
a = sh.index('<style>\n'); b = sh.index('</style>', a)
css = "@layer ui, man, theme;\n" + (G/'ui/token.css').read_text() + (G/'ui/theme/midnight.css').read_text() + (G/'ui/theme/frost.css').read_text() + (G/'ui/ui.css').read_text() + sh[a+8:b]
r0 = sh.index('<div class="rail-sep"></div>'); r1 = sh.index('</a>', sh.index('id="rail-tim"')) + 4
rail = sh[r0:r1].replace('<i data-ico="search"></i>', '')
k0 = sh.index('// D-F2, D-F3 (theme Frost)'); k1 = sh.index('// AC-656 (theme Storm', k0)
khoi = sh[k0:k1]
html = f"""<!doctype html><html data-theme="frost" class="jig-tuyet-dong"><head><style>{css}
body{{margin:0}} .qa{{display:grid;grid-template-columns:84px 1fr;height:752px}} #view{{height:752px}}</style></head><body data-man="jenkins">
<div class="qa"><nav class="rail" id="rail" aria-label="Tools">{rail}</nav>
<main class="main"><div id="view"><section class="man dang"><div><iframe srcdoc='<html style="background:transparent;color-scheme:dark"><body style="margin:0"></body></html>'></iframe></div></section></div></main></div>
<script>{{ const q = document.getElementById('rail-tuyet'); if (q) q.innerHTML = {json.dumps(sys.argv[4])}; }}
localStorage.setItem('jig-giao-dien', '{{"theme":"frost","snow_dong":true}}');
{khoi}</script></body></html>"""
(OUT/'trang.html').write_text(html)
DO = """() => { const d=document.querySelector('.fr-dong'), n=document.getElementById('rail-tuyet'), r=n.getBoundingClientRect();
  return {dong: !!d, cao: d ? +d.getBoundingClientRect().height.toFixed(2) : null, nut_hien: !n.hidden && getComputedStyle(n).display !== 'none', nut: [r.width, r.height],
    focus: document.activeElement && document.activeElement.id, man: document.body.dataset.man, tuyet: document.querySelectorAll('.fr-tuyet').length}; }"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    pg = br.new_page(viewport={'width':1280,'height':752})
    pg.goto('file://' + str(OUT/'trang.html'))
    r = {}
    r['luc_nap'] = pg.evaluate(DO)
    r['mau'] = pg.evaluate("() => { const n=document.getElementById('rail-tuyet'), c=getComputedStyle(n); return {color:c.color, bg:c.backgroundColor, ico:n.querySelector('svg.ico') ? getComputedStyle(n.querySelector('svg.ico')).width : null}; }")
    pg.evaluate("() => { window.__d1 = document.querySelector('.fr-dong'); window.__t = document.querySelector('.fr-tuyet'); document.querySelector('.fr-dong').getAnimations({subtree:true}).forEach(a=>a.currentTime=10*60*1000); }")
    r['truoc_bam_10p'] = pg.evaluate(DO)
    kho0 = pg.evaluate("() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])")
    pg.screenshot(path=str(OUT/'ac-669-truoc-bam.png'), clip={'x':0,'y':552,'width':640,'height':200})
    pg.click('#rail-tuyet')
    r['sau_bam'] = pg.evaluate(DO)
    r['sau_bam_moi'] = pg.evaluate("() => ({dong_moi: document.querySelector('.fr-dong') !== window.__d1, cu_da_go: !window.__d1.isConnected, tuyet_giu: document.querySelector('.fr-tuyet') === window.__t, anim: document.querySelector('.fr-dong').getAnimations({subtree:true}).map(a=>[a.animationName,a.playState,Math.round(a.currentTime)])})")
    r['storage_doi'] = pg.evaluate("() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])") != kho0
    pg.screenshot(path=str(OUT/'ac-669-sau-bam.png'), clip={'x':0,'y':552,'width':640,'height':200})
    pg.evaluate("() => document.querySelector('.fr-dong').getAnimations({subtree:true}).forEach(a=>a.currentTime=15*60*1000)")
    r['tich_lai_15p'] = pg.evaluate(DO)
    pg.keyboard.press('Tab'); r['tab_sau_nut'] = pg.evaluate("() => document.activeElement.id")
    pg.evaluate("() => { document.body.dataset.man = 'ssh'; }"); pg.wait_for_timeout(50); r['ssh'] = pg.evaluate(DO)
    pg.evaluate("() => { document.body.dataset.man = 'git'; }"); pg.wait_for_timeout(50); r['ra_ssh'] = pg.evaluate(DO)
    pg.evaluate("() => { document.documentElement.classList.remove('jig-tuyet-dong'); dispatchEvent(new Event('jig-theme')); }"); r['snow_dong_tat'] = pg.evaluate(DO)
    pg.evaluate("() => { document.documentElement.classList.add('jig-tuyet-dong'); document.documentElement.dataset.theme='midnight'; dispatchEvent(new Event('jig-theme')); }"); r['midnight'] = pg.evaluate(DO)
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
