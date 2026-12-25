#!/usr/bin/env python3
"""AC-769 (FR-325): Preview Markdown của màn SSH chỉ giữ HTML trong danh sách cho phép. Đo trên WebKit thật, qua màn thật.

Cầu chạy trong tiến trình này (trang /ssh, CSP, CodeMirror và marked thật), Host là ssh giả chạy tại chỗ (tests/gia_ssh.py) với nhà tạm.
Bộ lái tests/wk_tab.swift bấm từng tệp .md trong cây; mọi ca đọc DOM sống của article.sh-md, không gọi hàm nào của sh.js theo tên.
Mỗi tệp còn phải: không ném lỗi, không chạy mã trong tệp (window.__no), bấm được Code rồi Preview, lọc lần hai không sinh thứ ngoài danh sách.

Cần Mac có swiftc. Máy khác: in KHONG-DO, thoát 0 (make check chạy được cả ở .203); JIG_CAN_WK=1 (receipt) thì thoát 3, để không xanh mà chưa đo.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

G = Path(__file__).resolve().parents[3]
if sys.platform != "darwin" or not shutil.which("swiftc"):
    print("KHONG-DO AC-769 cần Mac có swiftc (WebKit thật)")
    sys.exit(3 if os.environ.get("JIG_CAN_WK") == "1" else 0)
os.environ["CLANG_MODULE_CACHE_PATH"] = str(Path("~/Library/Caches/clang/ModuleCache").expanduser())  # co_lap đổi HOME: swiftc khỏi dựng lại cache module
sys.path.insert(0, str(G))
sys.path.append(str(G / "tests"))
import co_lap  # noqa: E402,F401  trước khi nạp cầu
from http.server import ThreadingHTTPServer  # noqa: E402
from gia_ssh import GiaSsh  # noqa: E402

with __import__("socket").socket() as _s:
    _s.bind(("127.0.0.1", 0))
    PORT = _s.getsockname()[1]
os.environ["CAU_PORT"] = str(PORT)
import devops_cau  # noqa: E402,F401
from cau import config, server  # noqa: E402
from man.ssh.cau import events, sessions  # noqa: E402

TMP = Path(tempfile.mkdtemp(prefix="jmd-")).resolve()
SSH = GiaSsh(TMP / "h")
NHA = Path(os.environ["HOME"])  # nhà tạm của co_lap: ssh giả giữ HOME của cầu
config.SSH_BIN = str(SSH.bin)
config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
TT = {"may": [{"ten": "srv", "dia_chi": "127.0.0.1"}], "phien": {"srv": {"tabs": [{"id": "@1", "dang": True, "ten": ""}], "ket_noi": "xong", "tach": []}}, "giu": [], "giu_so": {}, "giu_host": True, "phien_ban": 1}
events.status_snapshot = lambda *a, **k: TT  # Phiên giả: không mở tmux, terminal
sessions.ssh_sessions["srv"] = {"p": None, "cong": 0, "ma": "m", "phien": "web-srv", "het": 0, "han": 0, "thay": True, "luc": 0}
server.Handler.log_message = lambda *a: None

X = "__no(1)"  # chạy được là lộ
DE = ["childNodes", "replaceWith", "remove", "attributes", "localName", "namespaceURI", "removeAttribute", "setAttribute", "getAttribute",
      "parentNode", "querySelectorAll", "firstChild", "nodeType", "content", "innerHTML", "ownerDocument", "nextSibling", "children"]
O = "<div>{}</div>\n"  # khối HTML của Markdown: đi thẳng qua marked tới dòng trống

# (tên, nội dung tệp, biểu thức JS phải đúng; a là article, q(css) số phần tử, c là chữ)
CA = [
    ("falsifier 1: java&#9;script: mất href, còn chữ", f'<a href="java&#9;script:{X}" onclick="{X}">A</a>\n', "q('a')===1&&!a.querySelector('a').hasAttribute('href')&&c==='A'"),
    ("falsifier 2: form có input childNodes, còn «chữ»", O.format(f'<form onclick="{X}"><input name="childNodes">chữ</form>'), "c==='chữ'&&!q('form,input,[onclick]')"),
    ("falsifier 3: https target=_blank giữ target, có rel", '<a target="_blank" rel="opener" href="https://x.vn/a">A</a>\n', "(n=>n.target==='_blank'&&n.getAttribute('href')==='https://x.vn/a'&&n.relList.contains('noopener')&&n.relList.contains('noreferrer')&&!n.relList.contains('opener'))(a.querySelector('a'))"),
    *[(f"form bị đè {n}", O.format(f'<form onclick="{X}"><input name="{n}"><img id="{n}" src="x" onerror="{X}"><b>chữ</b></form>'), "c==='chữ'&&q('b')===1&&!q('form,[onclick],[onerror],[name]')") for n in DE],
    ("một form bị đè cùng lúc nhiều tên", O.format(f'<form onclick="{X}">' + "".join(f'<input name="{n}">' for n in DE) + "<b>chữ</b></form>"), "c==='chữ'&&q('b')===1&&!q('form,input')"),
    ("checkbox trong form còn, mất name", O.format(f'<form onclick="{X}"><input type="checkbox" checked name="attributes" onfocus="{X}" autofocus>chữ</form>'), "q('input[type=checkbox]')===1&&!q('[name]')&&c==='chữ'"),
    ("form lồng qua table", O.format(f'<table><form onclick="{X}"><tr><td><input name="childNodes"><input name="remove">chữ</td></tr></form></table>'), "c==='chữ'&&q('td')===1&&!q('form,input')"),
    ("ô nối form bằng thuộc tính form", O.format(f'<form id="f" onclick="{X}">trong</form><input form="f" name="attributes"><input form="f" name="childNodes"><input type="checkbox" form="f" name="replaceWith">ngoài'), "c==='trongngoài'&&!q('form,[name],[form]')&&q('input')===1"),
    ("form lồng form qua thẻ lạ, table, template", O.format(f'<form onclick="{X}"><x-a><input name="childNodes"><table><tr><td><form onclick="{X}"><input name="attributes"><i>trong</i></form></td></tr></table></x-a></form><y><form onsubmit="{X}"><input name="replaceWith">sau</form></y>'), "c==='trongsau'&&q('i')===1&&!q('form,x-a,y')"),
    ("form trong svg, math", O.format(f'<svg><form onclick="{X}"><input name="childNodes">a</form></svg><math><mtext><form><input name="remove">b</form></mtext></math>cuối'), "c.endsWith('cuối')&&!q('form,svg,math')"),
    ("on* ở thẻ được giữ", O.format(f'<img src="x" onerror="{X}" onload="{X}"><details open ontoggle="{X}"><summary onclick="{X}">s</summary>d</details><p OnMouseOver="{X}" onanimationstart="{X}">p</p>'), "q('details[open]')===1&&q('summary')===1&&q('p')===1"),
    ("svg, math: onload, script, foreignObject", O.format(f'<svg onload="{X}"><script>{X}</script><foreignObject><img src="x" onerror="{X}"></foreignObject><a xlink:href="javascript:{X}"><text>t</text></a><animate onbegin="{X}" attributeName="x"/></svg><math href="javascript:{X}"><mi>m</mi></math>còn'), "c==='còn'&&a.querySelectorAll('div>*').length===0"),
    ("script, style, iframe, object, embed, link, meta, base", O.format(f'<script>{X}</script><style>body{{display:none}}</style><iframe srcdoc="<script>parent.{X}</script>"></iframe><object data="javascript:{X}"></object><embed src="javascript:{X}"><link rel="stylesheet" href="/x"><meta http-equiv="refresh" content="0;url=/x"><base href="https://127.0.0.1:1/">còn'), "c==='còn'&&getComputedStyle(document.body).display!=='none'"),
    ("template, noscript, noembed, noframes, xmp, textarea, select, title", O.format("".join(f'<{t}><img src="x" onerror="{X}"></{t}>' for t in "template noscript noembed noframes xmp textarea select title".split()) + "còn"), "c==='còn'&&!q('img')"),
    ("template mang shadow DOM khai báo", O.format(f'<div><template shadowrootmode="open"><img src="x" onerror="{X}"></template>còn</div>'), "c==='còn'&&![...a.querySelectorAll('*')].some(n=>n.shadowRoot)"),
    ("plaintext nuốt phần còn lại", O.format(f'còn<plaintext><img src="x" onerror="{X}">'), "c.startsWith('còn')&&!q('img')"),
    ("thẻ lạ lồng nhau: bỏ vỏ, giữ chữ và thẻ tốt", O.format(f'<x-a onclick="{X}"><y-b><center><font color="red"><b onclick="{X}">đậm</b></font></center></y-b> <button formaction="javascript:{X}">nút</button></x-a>'), "c==='đậm nút'&&q('b')===1"),
    ("lồng 3000 tầng thẻ lạ và form", O.format("<x-a><form><b>" * 1000 + f'<input name="childNodes"><img src="x" onerror="{X}">sâu'), "c==='sâu'"),
    ("href: các cách viết javascript: và scheme khác", O.format("".join(f'<a href="{h}">k</a>' for h in (f"javascript:{X}", f" JaVaScRiPt:{X}", f"&#1;javascript:{X}", f"java&#10;script:{X}", f"java&#13;script:{X}", f"&#106;avascript&colon;{X}", f"data:text/html,<script>{X}</script>", f"vbscript:{X}", "blob:x", "file:///etc/passwd", "//127.0.0.1:1/x", "http:x", "/cai-dat", "./b.md", "?x", ""))), "q('a')===16&&!q('a[href]')"),
    ("href: http, https, mailto, # giữ", O.format('<a href="http://x.vn/a?b=1&amp;c">1</a><a href="HTTPS://x.vn">2</a><a href="mailto:a@x.vn">3</a><a href="#muc">4</a>'), "JSON.stringify([...a.querySelectorAll('a')].map(n=>n.getAttribute('href')))===JSON.stringify(['http://x.vn/a?b=1&c','HTTPS://x.vn','mailto:a@x.vn','#md-muc'])"),
    ("target khác _blank, hay link không phải http(s): bỏ", O.format("".join(f'<a href="{h}" target="{t}">k</a>' for h, t in (("https://x.vn", "_top"), ("https://x.vn", "_parent"), ("https://x.vn", "_self"), ("https://x.vn", "khung"), ("mailto:a@x.vn", "_blank"), ("#muc", "_blank"), ("/cai-dat", "_blank"), (f"java&#9;script:{X}", "_blank")))), "q('a')===8&&!q('[target]')"),
    ("id, name thêm md-, không trùng id của Jig", O.format('<h2 id="view">m</h2><a name="view">n</a><p id="md-x">x</p>'), "a.querySelector('h2').id==='md-view'&&a.querySelector('a').getAttribute('name')==='md-view'&&document.querySelectorAll('#view').length===1&&document.getElementById('view').tagName==='MAIN'"),
    ("style, class, srcset, ping, data-*, slot, is, contenteditable: bỏ", O.format('<p style="position:fixed;inset:0" class="toast" data-save contenteditable slot="s" is="x">p</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" srcset="https://127.0.0.1:1/x" alt="hình"><a href="https://x.vn" ping="https://127.0.0.1:1/p" download>l</a><code class="btn language-js">c</code>'), "getComputedStyle(a.querySelector('p')).position==='static'&&a.querySelector('img').alt==='hình'&&!q('[class]')"),
    ("ảnh: chỉ data:image/", O.format('<img src="https://127.0.0.1:1/a.png"><img src="a.png"><img src="data:text/html,x"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">'), "q('img')===4&&q('img[src]')===1"),
    # Thứ tự và vị trí: chữ, thẻ giữ, thẻ bỏ vỏ, cụm bị bỏ, chú thích xen nhau ở nhiều tầng. norm: bài không khoảng trắng đầu cuối
    ("thứ tự chữ và thẻ giữ nguyên qua bỏ vỏ, bỏ cụm, chú thích", O.format('0<x>1<b>2<y>3</y><!--k-->4</b><form>5<i>6</i><input name="nextSibling">7</form>8</x>9<svg><g><text>s</text></g></svg><u>a</u><select><option>o</option></select>b<br>c<!--k--><p><z></z></p><s><z><!--k--></z></s>d'),
     "a.innerHTML.trim()==='<div>01<b>234</b>5<i>6</i>789<u>a</u>b<br>c<p></p><s></s>d</div>'"),
    ("cụm bị bỏ ở cuối nhiều tầng: thẻ sau vẫn đúng cha", O.format(f'<ul><li><x><b>1</b><svg><foreignObject><form onclick="{X}"><input name="parentNode"><b>s</b></form></foreignObject></svg></x></li><li>2<math><mi>m</mi></math></li></ul><p>3<iframe></iframe></p>4'),
     "a.innerHTML.trim()==='<div><ul><li><b>1</b></li><li>2</li></ul><p>3</p>4</div>'"),
    ("form trong form trong cụm thẻ giữ, ô đè parentNode và nextSibling", O.format(f'<blockquote><form onclick="{X}"><input name="parentNode"><input name="nextSibling"><input name="firstChild"><b>1</b></form>2</blockquote><p>3</p>'), "a.innerHTML.trim()==='<div><blockquote><b>1</b>2</blockquote><p>3</p></div>'"),
    ("chú thích, <!x>, <?x>: không còn, không lộ mã bên trong", O.format(f'1<!-- <img src=x onerror={X}> -->2<!x>3<?x y?>4<!---->5'), "c==='12345'&&!a.innerHTML.includes('<!')&&!a.innerHTML.includes('onerror')"),
    # Mutation XSS: chuỗi lọc xong vào DOM lần hai (drawEditor ghép chuỗi) mới thành thẻ khác
    ("mXSS math/mglyph/style", O.format(f'<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror={X}&gt;">'), "true"),
    ("mXSS form tách đôi", O.format(f'<form><math><mtext></form><form><mglyph><style></math><img src="x" onerror="{X}">'), "true"),
    ("mXSS svg/style/thuộc tính id", O.format(f'<svg></p><style><a id="</style><img src=x onerror={X}>">'), "true"),
    ("mXSS noscript", O.format(f'<noscript><p title="</noscript><img src=x onerror={X}>">'), "true"),
    ("mXSS svg/title/CDATA, chú thích", O.format(f'<svg><title><![CDATA[</title><img src=x onerror={X}>]]></title></svg><!--><img src=x onerror={X}>--><!--x--!><img src=x onerror={X}>'), "true"),
    ("mXSS xmp, noembed, textarea giữ chữ như thẻ", O.format("".join(f'<x><{t}><p title="</{t}><img src=x onerror={X}>"></{t}></x>' for t in ("xmp", "noembed", "noframes", "textarea", "title", "style"))), "true"),
    ("mXSS a trong a qua table, chữ đã thoát giữ là chữ", O.format(f'<a href="https://x.vn"><table><tr><td><a href="javascript:{X}">b</a></td></tr></table></a><x>&lt;img src=x onerror={X}&gt;</x>'), "c.includes('<img src=x')&&!q('img')"),
    # Markdown thường
    ("bảng căn lề", "| a | b | c |\n|:--|:-:|--:|\n| 1 | 2 | 3 |\n", "[...a.querySelectorAll('td')].map(n=>getComputedStyle(n).textAlign.replace('-webkit-','')).join()==='left,center,right'"),
    ("task list", "- [x] xong\n- [ ] chưa\n", "q('li input[type=checkbox][disabled]')===2&&a.querySelectorAll('input')[0].checked&&!a.querySelectorAll('input')[1].checked"),
    ("khối mã language-*", "```c++\nx < 1\n```\n", "a.querySelector('pre code').className==='language-c++'&&c==='x < 1'"),
    ("details, ảnh data:, link, chữ đậm, gạch, danh sách từ 3", '<details><summary>mở</summary>\n\n**đậm** ~~gạch~~ [l](https://x.vn "t")\n\n![h](data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7)\n\n3. ba\n\n</details>\n', "q('details>summary')===1&&q('details strong')===1&&q('details del')===1&&a.querySelector('details a').title==='t'&&q('img[src]')===1&&a.querySelector('ol').start===3"),
]
# Tệp sát trần 1 MB của tệp chữ: (tên, tệp, nội dung, số br hay chữ a phải còn)
LON = [("thẻ lạ bọc 200.000 con", "nhieu.md", O.format("<x>" + "<br>" * 200_000 + "cuối</x>"), 200_000),
       ("thẻ lạ lặp 100.000 lần", "lap.md", O.format("<x>a</x>" * 100_000 + "cuối"), 100_000),
       ("form có ô đè tên lặp 20.000 lần", "form.md", O.format('<form><input name="childNodes">a</form>' * 20_000 + "cuối"), 20_000)]
TIM = "Alpha beta\n\n<form><input name=\"childNodes\">ALPHA</form>\n\n**al**pha alpha\n"
DI = '<a id="t" href="/cai-dat">tuyệt đối</a> [tương đối](./khac.md) [mục](#muc)\n\n<a target="_blank" href="https://127.0.0.1:59443/mo">mở</a>\n'

GIA = r"""
window.__chay=0;window.__no=()=>{window.__chay++};window.__loi=[];
addEventListener('error',e=>{if(e.message)__loi.push(e.message)});addEventListener('unhandledrejection',e=>__loi.push(String(e.reason&&e.reason.message||e.reason)));
const THE=new Set('A ABBR B BLOCKQUOTE BR CODE DD DEL DETAILS DIV DL DT EM H1 H2 H3 H4 H5 H6 HR I IMG INPUT INS KBD LI MARK OL P PRE Q S SAMP SMALL SPAN STRONG SUB SUMMARY SUP TABLE TBODY TD TFOOT TH THEAD TR U UL VAR'.split(' '));
const TT=new Set('align alt checked colspan disabled open rowspan start title type id name class href src target rel'.split(' '));
// Thứ ngoài danh sách cho phép trong DOM; đọc qua Element.prototype nên chính nó không bị đè tên
const thua=(g)=>[...g.querySelectorAll('*')].flatMap(n=>{
  const E=Element.prototype,ns=Object.getOwnPropertyDescriptor(E,'namespaceURI').get.call(n),t=Object.getOwnPropertyDescriptor(E,'tagName').get.call(n),r=[];
  if(ns!=='http://www.w3.org/1999/xhtml'||!THE.has(t))r.push('<'+t+'>');
  for(const k of E.getAttributeNames.call(n)){const v=E.getAttribute.call(n,k);
    const ok=TT.has(k)&&(k==='href'?t==='A'&&/^(#md-|https?:\/\/|mailto:)/i.test(v):k==='src'?t==='IMG'&&/^data:image\//i.test(v):k==='target'?t==='A'&&v==='_blank':k==='rel'?t==='A':k==='name'?t==='A'&&v.startsWith('md-'):k==='id'?v.startsWith('md-'):k==='class'?t==='CODE'&&/^language-/.test(v):true);
    if(!ok)r.push(t+'['+k+'='+v.slice(0,40)+']')}
  return r});
const cho=async(f,ms=8000)=>{const t=performance.now();for(;;){const v=f();if(v)return v;if(performance.now()-t>ms)return null;await new Promise(r=>setTimeout(r,10))}};
const $=s=>document.querySelector(s);
const BAI=()=>$('.sh-body article.sh-md');
window.__mo=async(ten)=>{const h=await cho(()=>$('.sh-row[data-p$="/'+ten+'"]'));if(!h)return null;h.click();
  await cho(()=>$('.sh-fp')&&$('.sh-fp').textContent.endsWith('/'+ten)&&!$('.sh-ed-load'));return cho(BAI,1500)};
window.__do=async(ten)=>{const l0=__loi.length,c0=__chay,kq={};
  const a=await __mo(ten);kq.bai=!!a;
  if(a){const q=s=>a.querySelectorAll(s).length,c=a.textContent.trim();
    kq.html=a.innerHTML.slice(0,300);try{kq.dung=!!__bt[ten](a,q,c)}catch(e){kq.dung=false;kq.nem=e.message}
    kq.thua=thua(a).slice(0,5);kq.la=[...$('.sh-body').children].filter(n=>!n.matches('.sh-xts,.sh-fh,article.sh-md')).map(n=>n.tagName);
    const d=document.createElement('div');d.innerHTML=a.innerHTML;document.body.append(d);kq.thua2=thua(d).slice(0,5);
    a.querySelectorAll('a:not([href]),a[href^="java" i]').forEach(n=>n.click()); // link còn chạy được mã thì lộ ở đây
    a.querySelectorAll('p,summary,b,div').forEach((n,i)=>{if(i<50)n.dispatchEvent(new MouseEvent('click',{bubbles:true}))});
    await new Promise(r=>setTimeout(r,30));d.remove()}
  const nut=m=>$('.sh-fh [data-mode='+m+']');
  nut('code')?.click();kq.code=!BAI()&&!!$('.sh-body .cm-editor');nut('preview')?.click();kq.lai=!!BAI();kq.save=!!$('.sh-fh [data-save]')?.onclick;
  kq.loi=__loi.slice(l0,l0+2);kq.chay=__chay-c0;return kq};
// Mọi tên thuộc tính, phương thức của form (lấy từ chính WebKit), mỗi tên một form
window.__moiTen=async(nha)=>{const f=document.createElement('form'),t=new Set();for(let p=f;p;p=Object.getPrototypeOf(p))for(const k of Object.getOwnPropertyNames(p))if(/^\w+$/.test(k))t.add(k);
  const chu='<div>'+[...t].map(k=>'<form onclick="__no(1)"><input name="'+k+'"><input type="checkbox" id="'+k+'"><b>c</b></form>').join('')+'</div>\n';
  const r=await JIG.post('/ssh/luu',{host:'srv',duong:nha+'/moi-ten.md',chu,ban:'1 2',crlf:false,de:true,tao:false,xac_nhan:''});
  window.__soTen=t.size;return r&&r.loi||''};
"""

broken = []


def check(name: str, ok: bool, detail="") -> None:
    print(("ok   " if ok else "HONG ") + f"AC-769 {name}" + ("" if ok or not detail else f"  {str(detail)[:400]}"), flush=True)
    if not ok:
        broken.append(name)


def drive(steps: list, js: str) -> list:
    """Chạy kịch bản của wk_tab.swift; trả các dòng nó in."""
    (TMP / "gia.js").write_text(js, encoding="utf-8")
    r = subprocess.run([str(TMP / "wk"), f"http://127.0.0.1:{PORT}/ssh", str(G), str(TMP / "gia.js")], input="\n".join([*steps, "het"]) + "\n",
                       env={**os.environ, "WK_HET": "560"}, capture_output=True, text=True, timeout=600)
    return r.stdout.splitlines()


def build() -> None:
    main = (G / "app/main.swift").read_text(encoding="utf-8")
    cut = lambda k: main.split(f"// MARK: {k}", 1)[1].split("\n", 1)[1].split(f"// MARK: het-{k}", 1)[0]
    (TMP / "main.swift").write_text((G / "tests/wk_tab.swift").read_text(encoding="utf-8"), encoding="utf-8")
    (TMP / "app.swift").write_text("import Cocoa\nimport WebKit\n" + cut("tab-moi-nut") + "@MainActor func cauHinhBangChon(_ o: NSOpenPanel, _ p: WKOpenPanelParameters) {\n" + cut("bang-chon") + "}\n", encoding="utf-8")
    d = subprocess.run(["swiftc", "-swift-version", "5", "-D", "CHON", "-framework", "Cocoa", "-framework", "WebKit", str(TMP / "main.swift"), str(TMP / "app.swift"), "-o", str(TMP / "wk")], capture_output=True, text=True, timeout=300)
    if d.returncode:
        sys.exit("HONG AC-769 không dựng được bộ lái: " + d.stderr[-1500:])


def value(line: str):
    """'js = <JSON> ' → giá trị; hỏng thì None."""
    try:
        return json.loads(line.split("js = ", 1)[1])
    except (IndexError, ValueError):
        return None


def main() -> None:
    build()
    names = [f"ca{i:02}.md" for i in range(len(CA))]
    for n, (_, text, _) in zip(names, CA):
        (NHA / n).write_text(text, encoding="utf-8")
    (NHA / "moi-ten.md").write_text("x\n")
    (NHA / "tim.md").write_text(TIM, encoding="utf-8")
    for _, n, text, _ in LON:
        (NHA / n).write_text(text, encoding="utf-8")
    (NHA / "di.md").write_text(DI, encoding="utf-8")
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), server.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    todo = [(n, bt) for n, (_, _, bt) in zip(names, CA)] + [("moi-ten.md", "q('b')===__soTen&&c==='c'.repeat(__soTen)&&q('input')===__soTen&&__soTen>250")]
    preds = "window.__bt={" + ",".join(f"{json.dumps(n)}:(a,q,c)=>{bt}" for n, bt in todo) + "};\n"  # nằm trong script của bộ lái: CSP của trang chặn eval
    steps = ["cho 20000 document.querySelector('.sh-row[data-p$=\"/ca00.md\"]')&&window.CM&&CM.md",
             f"js (async()=>{{window.__luu=await __moiTen({json.dumps(str(NHA))});window.__kq=[];for(const t of {json.dumps([n for n, _ in todo])})__kq.push(await __do(t));window.__het=1}})();1",
             "cho 60000 window.__het", "js JSON.stringify({luu:window.__luu,so:window.__soTen,kq:window.__kq})",
             # ⌘F: phím thật của cửa sổ
             "js (async()=>{await __mo('tim.md');window.__san=1})();1", "cho 9000 window.__san", "cmd f 3", "cho 3000 document.querySelector('.sh-mdfind input')",
             "js (()=>{const i=document.querySelector('.sh-mdfind input');if(!i)return 'null';i.value='alpha';i.dispatchEvent(new Event('input'));const a=document.querySelector('article.sh-md');return JSON.stringify([document.querySelector('[data-mn]').textContent,a.querySelectorAll('mark.sh-hit').length])})()",
             "js (()=>{document.querySelector('[data-mc]')?.click();const a=document.querySelector('article.sh-md');return JSON.stringify([!document.querySelector('.sh-mdfind'),a?a.querySelectorAll('mark').length:-1,a?a.textContent.replace(/\\s+/g,''):''])})()",
             # Trần 5 giây là để bắt màn treo, không phải số đo: mã đạt mất khoảng 0,2 giây, mã bậc hai từ 7 giây
             *[x for _, n, _, _ in LON for x in (
                 f"js (async()=>{{window.__lon=null;const t=performance.now(),a=await __mo('{n}'),c=a?a.textContent.trim():'';window.__lon=[!!a,a?a.querySelectorAll('br').length+(c.match(/a/g)||[]).length:0,c.endsWith('cuối')&&!a.querySelector('x,form,input'),Math.round(performance.now()-t)]}})();1",
                 "cho 180000 window.__lon", "js JSON.stringify(window.__lon)")],
             # Link: sau mỗi lần bấm màn vẫn là màn cũ (biến __song còn), đúng địa chỉ
             "js (async()=>{window.__song=1;window.__duong=location.pathname;await __mo('di.md');window.__san2=1})();1", "cho 9000 window.__san2",
             "js document.querySelectorAll('article.sh-md a').forEach((n,i)=>{if(n.textContent==='mở')n.click()});'1'", "ngu 700",
             "js JSON.stringify([window.__song||0,location.pathname===window.__duong,!!document.querySelector('article.sh-md')])",
             "js document.querySelectorAll('article.sh-md a').forEach(n=>{if(n.textContent==='mục')n.click()});'1'", "ngu 300",
             "js document.querySelectorAll('article.sh-md a').forEach(n=>{if(/tuyệt đối|tương đối/.test(n.textContent))n.click()});'1'", "ngu 700",
             "js JSON.stringify([window.__song||0,location.pathname===window.__duong,!!document.querySelector('article.sh-md'),!!document.querySelector('.sh-grid')])"]
    out = drive(steps, preds + GIA)
    val = [value(x) for x in out if x.startswith("js = ")]
    big = next((v for v in val if isinstance(v, dict)), None)
    if big is None:
        print("\n".join(x[:300] for x in out))
        check("chạy hết mọi tệp trên WebKit", False, "không có kết quả")
        return
    check(f"dựng được tệp {big['so']} tên lấy từ WebKit", not big["luu"], big["luu"])
    check("đủ kết quả cho mọi tệp", len(big["kq"]) == len(CA) + 1, len(big["kq"]))
    for (ten, _, _), k in zip([*CA, ("form bị đè bởi mọi tên thuộc tính WebKit có", "", "")], big["kq"]):
        sai = [n for n, ok in (("mất Preview", k["bai"]), ("ném lỗi", not k["loi"]), ("sai nội dung", k.get("dung")), ("còn thứ ngoài danh sách", k.get("thua") == []), ("lọc lần hai còn thứ ngoài danh sách", k.get("thua2") == []),
                               ("thẻ lọt ra ngoài article", k.get("la") == []), ("mã trong tệp chạy", k["chay"] == 0), ("nút Code không bấm được", k["code"]), ("bấm Preview lại hỏng", k["lai"]), ("nút Save không gắn", k["save"])) if not ok]
        check(ten, not sai, f"{', '.join(sai)} | {k}")
    val = val[val.index(big) + 1:]
    seq = [v for v in val if v != 1]  # 1: bước không trả gì; None giữ chỗ để các bước sau không lệch
    seq += [None] * (4 + len(LON) - len(seq))
    check("⌘F ở Preview của tệp có form phá hoại: 3 chỗ khớp", seq[0] == ["1/3", 3], seq[0])
    check("đóng tìm: hết tô, chữ nguyên", seq[1] == [True, 0, "AlphabetaALPHAalphaalpha"], seq[1])
    for (ten, _, _, so), v in zip(LON, seq[2:]):
        check(f"{ten}: hiện đủ, màn không treo", bool(v) and v[:3] == [True, so, True] and v[3] < 5000, v)
    seq = seq[:2] + seq[2 + len(LON):]
    check("bấm link _blank: WebKit giao URL cho app (createWebViewWith), màn SSH còn nguyên", "cuaSo = https://127.0.0.1:59443/mo" in out and seq[2] == [1, True, True], [seq[2], [x for x in out if x.startswith("cuaSo")]])
    check("bấm link tương đối, tuyệt đối, #mục: màn SSH còn nguyên", seq[3] == [1, True, True, True], seq[3])


try:
    main()
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print(f"HONG {len(broken)}" if broken else "XANH")
sys.exit(1 if broken else 0)
