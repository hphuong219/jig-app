# AC-677 QA tĩnh (không cầu): khung giả (#view 752 px, CSS khung + khối <style> của shell + khối tuyết thật) chứa iframe là trang màn dựng bằng CSS THẬT
# (token, midnight, frost, ui, @layer man{setup.css | git.css}; iframe srcdoc) với .view dài, thanh dính đáy .st-savebar / .gl-bulk ở cuối.
# Đo: rect(#view).bottom − (rect(iframe).top + rect(thanh).bottom) ≥ 25 px khi thanh dính (cuộn giữa trang), Midnight và Frost; ảnh vùng thanh giống nhau
# khi bật/tắt Settled snow sau jigDongThu(1800); body.co-nen thì .fr-dong visibility hidden, hết hẹn, mảng giữ; gỡ thì visible, mảng như cũ, hẹn lại.
# Chạy: uv run -q --no-project --with playwright python -I ac-677-qa.py <repo> <thư mục ra> <chrome-headless-shell>
import sys, json, pathlib, hashlib, html as H
from playwright.sync_api import sync_playwright
G = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
sh = (G/'shell.html').read_text()
a = sh.index('<style>\n'); b = sh.index('</style>', a)
nen = "@layer ui, man, theme;\n" + (G/'ui/token.css').read_text() + (G/'ui/theme/midnight.css').read_text() + (G/'ui/theme/frost.css').read_text() + (G/'ui/ui.css').read_text()
khoi = sh[sh.index('// D-F2, D-F3 (theme Frost)'):sh.index('// AC-656 (theme Storm')]
# Fixture QA: trang màn dài (thẻ .card của ui.css) rồi thanh dính đáy bằng lớp thật của màn
THANH = {'setup': ('setup.css', 'st-savebar', '<div class="st-savebar"><span>Unsaved changes</span><span class="grow"></span><button class="btn">Discard</button><button class="btn primary">Save</button></div>'),
         'git': ('git.css', 'gl-bulk', '<div class="gl-bulk"><span>1 selected</span><span class="grow"></span><button class="btn">Approve</button></div>')}
def man(theme, ten):
    tep, lop, the = THANH[ten]
    css = nen + "@layer man{" + (G/'man'/ten/'trang'/tep).read_text() + "}"
    body = "".join(f'<div class="card" style="padding:16px;margin-bottom:12px">Row {i}</div>' for i in range(40)) + the
    # srcdoc (cùng origin với khung, contentDocument đọc được); color-scheme dark để nền iframe không trắng đục
    return H.escape(f'<!doctype html><html data-theme="{theme}" style="color-scheme:dark"><head><style>{css}</style></head><body><main class="view" id="view">{body}</main></body></html>', quote=True)
def khung(theme, ten):
    src = man(theme, ten)
    html = f"""<!doctype html><html data-theme="{theme}" class="jig-tuyet-dong"><head><style>{nen}{sh[a+8:b]}
body{{margin:0}} #view{{height:752px;position:relative}} #view iframe{{width:100%;height:752px;border:0;display:block}}</style></head><body data-man="{'cai-dat' if ten == 'setup' else 'git'}">
<div id="view"><section class="man dang"><iframe srcdoc="{src}"></iframe></section></div><script>{khoi}</script></body></html>"""
    p = OUT/f'khung-{theme}-{ten}.html'; p.write_text(html); return 'file://' + str(p)
DO = """(lop) => { const f = document.querySelector('iframe'), d = f.contentDocument, v = d.getElementById('view');
  v.scrollTop = Math.floor((v.scrollHeight - v.clientHeight) / 2);  // cuộn giữa trang: thanh đang dính
  const t = d.querySelector('.' + lop); t.getAnimations().forEach((x) => x.finish());
  const V = document.getElementById('view').getBoundingClientRect(), F = f.getBoundingClientRect(), T = t.getBoundingClientRect(), dg = document.querySelector('.fr-dong');
  return {khoang: +(V.bottom - (F.top + T.bottom)).toFixed(1), thanh_cao: +T.height.toFixed(1), dong_top: dg ? +(dg.getBoundingClientRect().top - V.top).toFixed(1) : null, view_h: +V.height.toFixed(1)}; }"""
TT = """() => { const d = document.querySelector('.fr-dong'), s = globalThis.jigDongThu(0); return d && s ? {vis: getComputedStyle(d).visibility, chay: s.chay, t: s.t, tong: +s.cot.reduce((a, b) => a + b, 0).toFixed(3), the: d === globalThis.__d} : null; }"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=sys.argv[3], args=['--disk-cache-size=1'])
    r = {}
    for theme in ('midnight', 'frost'):
        for ten in ('setup', 'git'):
            pg = br.new_page(viewport={'width': 1200, 'height': 752}, device_scale_factor=1)
            pg.goto(khung(theme, ten)); pg.wait_for_timeout(400)
            q = r[f'{theme}-{ten}'] = pg.evaluate(DO, THANH[ten][1])
            if theme == 'frost':
                pg.evaluate("() => globalThis.jigDongThu(1800)")
                T = pg.evaluate("(lop) => { const f = document.querySelector('iframe'), t = f.contentDocument.querySelector('.' + lop).getBoundingClientRect(), F = f.getBoundingClientRect(); return {x: F.left + t.left, y: F.top + t.top, width: t.width, height: t.height}; }", THANH[ten][1])
                anh = lambda: hashlib.sha1(pg.screenshot(clip=T, animations='disabled')).hexdigest()
                pg.evaluate("() => document.querySelectorAll('.fr-tuyet').forEach((n) => n.style.display = 'none')")  # tắt hạt rơi để so pixel tất định
                bat = anh(); pg.screenshot(path=str(OUT/f'ac-677-{ten}-thanh-frost.png'), clip={'x': 0, 'y': 600, 'width': 1200, 'height': 152}, animations='disabled')
                pg.evaluate("() => { document.documentElement.classList.remove('jig-tuyet-dong'); dispatchEvent(new Event('jig-theme')); }")
                q['anh_vung_thanh_giong_khi_tat_dong'] = bat == anh()
                pg.evaluate("() => { document.documentElement.classList.add('jig-tuyet-dong'); dispatchEvent(new Event('jig-theme')); }")
                if ten == 'setup':
                    pg.evaluate("() => { globalThis.jigDongThu(400); globalThis.__d = document.querySelector('.fr-dong'); }")
                    q['truoc_nen'] = pg.evaluate(TT)
                    pg.evaluate("() => document.body.classList.add('co-nen')"); pg.wait_for_timeout(1300); q['co_nen'] = pg.evaluate(TT)
                    pg.screenshot(path=str(OUT/'ac-677-co-nen.png'), clip={'x': 0, 'y': 600, 'width': 1200, 'height': 152}, animations='disabled')
                    pg.evaluate("() => document.body.classList.remove('co-nen')"); pg.wait_for_timeout(50); q['go_nen'] = pg.evaluate(TT)
                    pg.wait_for_timeout(1300); q['go_nen_1_3s'] = pg.evaluate(TT)
            pg.close()
    br.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
