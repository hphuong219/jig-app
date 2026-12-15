import sys, re, json, pathlib
from playwright.sync_api import sync_playwright
G = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
sh = (G/'shell.html').read_text()
a = sh.index('<style>\n'); b = sh.index('</style>', a)
css = "@layer ui, man, theme;\n" + (G/'ui/theme/midnight.css').read_text() + (G/'ui/theme/frost.css').read_text() + (G/'ui/ui.css').read_text() + sh[a+8:b]
the = """<div class="card" style="margin:24px;height:300px;padding:24px">Thẻ</div>"""
html = f"""<!doctype html><html data-theme="frost" class="jig-tuyet-dong"><head><style>{css}
body{{margin:0}} #view{{height:752px}}</style></head><body data-man="jenkins">
<main class="main" style="height:752px"><div id="view"><section class="man dang"><div><iframe srcdoc='<html style="background:transparent;color-scheme:dark"><body style="margin:0"><div style="height:2000px"></div></body></html>'></iframe></div></section>
<div class="fr-tuyet" aria-hidden="true"><i class="xa"></i><i class="giua"></i><i class="gan"></i></div><div class="fr-dong" aria-hidden="true"></div></div></main></body></html>"""
(OUT/'trang.html').write_text(html)
exe = sys.argv[3]
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=exe, args=['--disk-cache-size=1'])
    pg = br.new_page(viewport={'width':1280,'height':752})
    pg.goto('file://' + str(OUT/'trang.html'))
    r = {}
    r['dau'] = pg.evaluate("""() => { const d=document.querySelector('.fr-dong'), cs=getComputedStyle(d), v=document.getElementById('view').getBoundingClientRect();
      return {cao:d.getBoundingClientRect().height, z:cs.zIndex, pe:cs.pointerEvents, bottom:cs.bottom, vis:cs.visibility,
        hit:document.elementFromPoint(640, v.bottom-10).tagName, anim:d.getAnimations({subtree:true}).map(a=>[a.animationName,a.playState])}; }""")
    pg.screenshot(path=str(OUT/'ac-668-luc-tao.png'))
    r['15p'] = pg.evaluate("""() => { const d=document.querySelector('.fr-dong'); d.getAnimations({subtree:true}).forEach(a=>a.currentTime=15*60*1000);
      const v=document.getElementById('view').getBoundingClientRect();
      return {cao:d.getBoundingClientRect().height, anim:d.getAnimations({subtree:true}).map(a=>[a.animationName,a.playState]), hit:document.elementFromPoint(640, v.bottom-10).tagName,
        mask:getComputedStyle(document.querySelector('.fr-tuyet')).maskImage}; }""")
    pg.screenshot(path=str(OUT/'ac-668-15-phut.png'))
    pg.screenshot(path=str(OUT/'ac-668-15-phut-day.png'), clip={'x':0,'y':652,'width':1280,'height':100})
    pg.evaluate("document.querySelectorAll('.fr-tuyet i').forEach(i=>i.style.animation='none')")
    r['ssh'] = pg.evaluate("""() => { document.body.dataset.man='ssh'; const d=document.querySelector('.fr-dong'); const o={vis:getComputedStyle(d).visibility, cao:d.getBoundingClientRect().height};
      document.body.dataset.man='git'; o.ve={vis:getComputedStyle(d).visibility, cao:d.getBoundingClientRect().height}; return o; }""")
    r['an'] = pg.evaluate("""() => { const h=document.documentElement, d=document.querySelector('.fr-dong'), o={};
      h.classList.remove('jig-tuyet-dong'); o.tat=getComputedStyle(d).display; h.classList.add('jig-tuyet-dong');
      h.dataset.troi='storm'; o.storm=getComputedStyle(d).display; delete h.dataset.troi;
      h.classList.add('jig-calm'); o.calm=getComputedStyle(d).display; h.classList.remove('jig-calm');
      h.dataset.theme='midnight'; o.midnight=getComputedStyle(d).display; h.dataset.theme='frost'; o.frost=getComputedStyle(d).display; return o; }""")
    pg.emulate_media(reduced_motion='reduce')
    r['giam'] = pg.evaluate("getComputedStyle(document.querySelector('.fr-dong')).display")
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
