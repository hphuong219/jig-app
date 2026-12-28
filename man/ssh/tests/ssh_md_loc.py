#!/usr/bin/env python3
"""AC-769 (FR-325): Preview Markdown của màn SSH chỉ giữ HTML trong danh sách cho phép. Đo trên WebKit thật, qua màn thật.

Cầu chạy trong tiến trình này (trang /ssh, CSP, CodeMirror và marked thật), Host là ssh giả chạy tại chỗ (tests/gia_ssh.py) với nhà tạm.
Bộ lái tests/wk_tab.swift bấm từng tệp .md trong cây; mọi ca đọc DOM sống của article.sh-md, không gọi hàm nào của sh.js theo tên.
Mỗi tệp còn phải: không ném lỗi, không chạy mã trong tệp (window.__no), bấm được Code rồi Preview, lọc lần hai không sinh thứ ngoài danh sách.

AC-792: gói trình soạn và Preview (ssh_cm.js) dựng lại thì tài liệu thật vẫn hiện đủ chữ; sửa tệp thật, gõ tiếng Việt bằng bộ gõ, Save qua cầu
tới Host giả thì byte trên Host bằng tệp gốc cộng đúng chỗ sửa (chữ «!» gõ sau cùng chứng minh con trỏ đứng đúng); Find By word không nhận giữa từ;
số trong YAML có màu số. Chữ và byte mong đợi tính từ tệp nguồn, không hỏi lại thư viện nào.

AC-793: Preview tự dừng khi dựng và lọc quá 2 giây, thẻ lồng quá sâu hay bộ dựng ném lỗi: màn về Code kèm câu báo, chữ đang sửa còn nguyên.
Đồng hồ của trang là đồng hồ giả (Date.now nhảy tới trong hay ngay sau lúc dựng), không chờ thật; riêng tệp gần 1 MB ghép từ tài liệu thật đo bằng giờ thật.

Cần Mac có swiftc. Máy khác: in KHONG-DO, thoát 0 (make check chạy được cả ở .203); JIG_CAN_WK=1 (receipt) thì thoát 3, để không xanh mà chưa đo.
"""
import json
import os
import re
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
    ("giữ đủ thuộc tính được phép, kể cả viết hoa, giữa các thuộc tính bị bỏ", O.format(f'<table><tr><td ONCLICK="{X}" COLSPAN="2" x:src="1" rowspan="3" style="x" align="right" id="o">1</td></tr></table><ol srcset="x" start="4" type="a"><li>2</li></ol><details xlink:href="javascript:{X}" open><summary>3</summary></details><img ALT="h" onload="{X}" Src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><a NAME="n" title="t" xlink:href="javascript:{X}" HREF="#m">4</a><code data-x class="language-go">5</code><input disabled checked type="checkbox" value="v">'),
     "JSON.stringify([...a.querySelectorAll('td,ol,details,img,a,code,input')].map(n=>n.getAttributeNames().sort().map(k=>k+'='+n.getAttribute(k)).join()))===JSON.stringify(['align=right,colspan=2,id=md-o,rowspan=3','start=4,type=a','open=','alt=h,src=data:image/gif;base64,R0lGODlhAQABAAAAACw=','href=#md-m,name=md-n,title=t','class=language-go','checked=,disabled=,type=checkbox'])"),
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

# ── AC-792 ──
CA792 = [  # (tên, tệp, nội dung, biểu thức như CA): danh sách con theo CommonMark, đổi đã khai khi lên marked 18.4
    ("danh sách con bắt đầu từ 5, sát dòng chữ: là chữ của mục, đủ chữ", "con5.md", "- muc:\n  5. mot\n  6. hai\n", "q('ol')===0&&q('li')===1&&c.replace(/\\s+/g,' ')==='muc: 5. mot 6. hai'"),
    ("danh sách con bắt đầu từ 5, có dòng trống: giữ số 5", "con5t.md", "- muc:\n\n  5. mot\n  6. hai\n", "a.querySelector('li ol').start===5&&q('ol>li')===2"),
    ("danh sách con bắt đầu từ 1, sát dòng chữ: vẫn là danh sách", "con1.md", "- muc:\n  1. mot\n  2. hai\n", "q('li ol>li')===2"),
]
# (tệp, chữ, con trỏ ở dòng đầu, tìm gì, nút bấm): chỉ có đúng một chỗ khớp nguyên từ nên bộ đếm phải là 1/1
TU = [("tu0.txt", "xport port\n", 1, "port", "next"), ("tu1.txt", "port ports\n", 9, "port", "prev"), ("tu2.txt", "xtiếng tiếng\n", 1, "tiếng", "next")]
GO = ["ime t|ti|tiê|tiên|tiếng ", "ime v|vi|viê|việ|việt", "chen !"]  # chữ có vùng soạn rồi một dấu chấm than gõ thường
GO_XOA = ["chen t", "chen i", "chen e", "xoa 1", "chen ê", "chen n", "chen g", "xoa 3", "chen ếng", "chen !"]  # bộ gõ ngoài: xoá rồi chèn lại

GIA792 = r"""
const tre=ms=>new Promise(r=>setTimeout(r,ms));
// Đặt con trỏ như người dùng: cuộn tới đúng dòng, chọn bằng vùng chọn của trang từ cột a tới cột b
window.__con=async(dong,a,b)=>{const sc=$('.sh-body .cm-scroller'),ct=$('.sh-body .cm-content');if(!sc)return 0;ct.focus();
  for(let y=0;y<=sc.scrollHeight;y+=250){sc.scrollTop=y;await tre(25);const l=[...ct.querySelectorAll('.cm-line')].find(n=>n.textContent===dong);if(!l)continue;
    const o=k=>{const w=document.createTreeWalker(l,4);let n,het=null;while((n=w.nextNode())){het=n;if(k<=n.length)return[n,k];k-=n.length}return het?[het,het.length]:[l,0]};
    getSelection().setBaseAndExtent(...o(a),...o(b));await tre(60);return 1}
  return 0};
window.__sua=async(ten,dong,a,b)=>{(await cho(()=>$('.sh-row[data-p$="/'+ten+'"]'))).click();await cho(()=>$('.sh-fp')?.textContent.endsWith('/'+ten)&&$('.sh-body').querySelector('.sh-md,.cm-content'));
  $('.sh-fh [data-mode=code]')?.click();await cho(()=>$('.sh-body .cm-content'));return __con(dong,a,b)};
window.__luuXong=()=>{const n=$('.sh-fh [data-save]');return !!n&&n.disabled&&/Saved on host/.test($('.sh-fstate').textContent)};
window.__tim=(tim,nut)=>{const p=$('.sh-body .cm-search'),q=p.querySelector('[name=search]'),w=p.querySelector('[name=word]');q.value=tim;w.checked=true;q.dispatchEvent(new Event('change',{bubbles:true}));
  if(nut==='replace'){const r=p.querySelector('[name=replace]');r.value='Z';r.dispatchEvent(new Event('change',{bubbles:true}))}
  for(let k=0;k<(nut==='replace'?2:1);k++)p.querySelector('button[name='+nut+']').click();return 1};
window.__mau=()=>{const d=document.createElement('i');$('.sh-body').append(d);const m=v=>{d.style.color='var('+v+')';return getComputedStyle(d).color},ten={[m('--t-num')]:'so',[m('--t-str')]:'chuoi'};d.remove();
  const r={};for(const l of document.querySelectorAll('.sh-body .cm-line')){const i=l.textContent.indexOf(': ');if(i<0)continue;const w=document.createTreeWalker(l,4);let n,k=0;while((n=w.nextNode())){k+=n.length;if(k>i+2)break}
    if(n)r[l.textContent.slice(0,i)]=ten[getComputedStyle(n.parentNode).color]||'thuong'}return r};
"""


def words(md: str) -> list:
    """Các cụm chữ của tài liệu Markdown phải thấy trong Preview, theo thứ tự; bỏ đích link, chú thích, thẻ HTML viết trần."""
    md = re.sub(r"\]\([^)\n]*\)", "]", re.sub(r"<!--.*?-->", "", md, flags=re.S))
    return [" ".join(x.split()) for x in re.findall(r"[^\W_]+(?: [^\W_]+)+", md)]


def middle(text: str, need: str = "") -> tuple:
    """(vị trí đầu dòng, dòng) gần giữa tệp nhất về phía sau: đủ dài, chỉ có một lần, có chữ `need`."""
    lines, at, out = text.split("\n"), 0, None
    for i, x in enumerate(lines):
        if i >= len(lines) // 2 and out is None and len(x) > 16 and x.isprintable() and lines.count(x) == 1 and need in x:
            out = (at, x)
        at += len(x) + 1
    if out is None:
        sys.exit("HONG AC-792 không chọn được dòng để sửa")
    return out


def editor() -> None:
    """AC-792: trình soạn và Preview trên tệp thật, sửa rồi Save thật."""
    doc = max((p for p in (G / "docs").rglob("*.md") if p.stat().st_size < 1_000_000), key=lambda p: p.stat().st_size)
    source = doc.read_text(encoding="utf-8")
    (NHA / "that.md").write_text(source, encoding="utf-8")
    log = (G / "CHANGELOG.md").read_text(encoding="utf-8").rstrip("\n")
    yml = (G / ".github/workflows/ci.yml").read_text(encoding="utf-8").replace("\r\n", "\n").rstrip("\n") + "\n"
    at_log, line_log = middle(log)
    at, line = middle(yml, ": ")
    end = yml.rstrip("\n").rsplit("\n", 1)[-1]
    word = line.index(": ") + 2  # chữ đầu của giá trị YAML
    word_end = word + len(re.match(r"\S+", line[word:])[0])
    half = len(line_log) // 2
    # (tên, tệp, chữ gốc, xuống dòng, dòng, cột a, cột b, cách gõ, chữ gõ ra, vị trí thay trong chữ gốc, cách Save)
    edits = [
        ("CHANGELOG.md, bộ gõ ở giữa dòng, không có dòng trống cuối, ⌘S", "s-log.md", log, "\n", line_log, half, half, GO, "tiếng việt!", at_log + half, "phim"),
        ("ci.yml, bộ gõ ở giữa dòng YAML", "s-giua.yml", yml, "\n", line, word, word, GO, "tiếng việt!", at + word, "nut"),
        ("ci.yml bản CRLF, bộ gõ ở cuối dòng", "s-crlf.yml", yml, "\r\n", line, len(line), len(line), GO, "tiếng việt!", at + len(line), "nut"),
        ("ci.yml không có dòng trống cuối, bộ gõ ở cuối tệp", "s-cuoi.yml", yml[:-1], "\n", end, len(end), len(end), GO, "tiếng việt!", len(yml) - 1, "nut"),
        ("ci.yml có dấu cách và tab cuối dòng, bộ gõ đè vùng chọn", "s-chon.yml", yml + "# hai dấu cách  \n\t\n", "\n", line, word, word_end, GO, "tiếng việt!", at + word, "nut"),
        ("ci.yml, bộ gõ kiểu xoá rồi chèn lại", "s-xoa.yml", yml, "\n", line, len(line), len(line), GO_XOA, "tiếng!", at + len(line), "nut"),
    ]
    raw = lambda t, nl: t.replace("\n", nl).encode()
    for _, f, t, nl, *_ in edits:
        (NHA / f).write_bytes(raw(t, nl))
    for f, t, *_ in TU:
        (NHA / f).write_text(t, encoding="utf-8")
    (NHA / "thay.txt").write_text("xport port\n")
    (NHA / "mau.yaml").write_text('replicas: 3\nti-le: 1.5\nbat: true\nchuoi: "3"\nban: 1.2.3\n')
    for _, f, t, _ in CA792:
        (NHA / f).write_text(t, encoding="utf-8")
    J = json.dumps
    run = lambda x: [f"js window.__v=null;(async()=>{{let v;try{{v=await ({x})}}catch(e){{v='NEM '+e.message}}window.__v=JSON.stringify([v])}})();1", "cho 20000 window.__v", "js window.__v"]  # hai dòng js: 1 rồi [kết quả]
    save = {"nut": ["js document.querySelector('.sh-fh [data-save]').click();1"], "phim": ["cmd s 1"]}
    steps = ["cho 20000 document.querySelector('.sh-row[data-p$=\"/that.md\"]')&&window.CM&&CM.md",
             *run("(async()=>{const t=performance.now(),a=await __mo('that.md'),ms=Math.round(performance.now()-t);return a?[ms,a.textContent,a.querySelectorAll('tr').length,a.querySelectorAll('pre').length]:null})()"),
             *[x for _, f, _, _ in CA792 for x in run(f"__do({J(f)})")]]
    for _, f, _, _, ln, a, b, keys, _, _, how in edits:
        steps += [*run(f"__sua({J(f)},{J(ln)},{a},{b})"), *keys, "ngu 80", *save[how], "ngu 60", "cho 8000 __luuXong()"]
    for f, t, col, q, nut in [*TU, ("thay.txt", "xport port\n", 1, "port", "replace")]:
        steps += [*run(f"__sua({J(f)},{J(t.strip())},{col},{col})"), "cmd f 3", "cho 3000 document.querySelector('.sh-body .cm-search')", f"js __tim({J(q)},{J(nut)})", "ngu 120", *run("document.querySelector('.sh-body .cm-dem').textContent")]
    steps += [*save["nut"], "ngu 60", "cho 8000 __luuXong()", *run("(async()=>{await __sua('mau.yaml','replicas: 3',0,0);return __mau()})()"), *run("__loi")]
    preds = "window.__bt={" + ",".join(f"{J(f)}:(a,q,c)=>{bt}" for _, f, _, bt in CA792) + "};\n"
    out = drive(steps, preds + GIA + GIA792, WK_KEY="1")
    got = [v[0] for v in map(value, (x for x in out if x.startswith("js = "))) if isinstance(v, list)]
    ac = "AC-792"
    if len(got) != 1 + len(CA792) + len(edits) + 2 * (len(TU) + 1) + 2:
        print("\n".join(x[:300] for x in out))
        return check("chạy hết kịch bản trình soạn", False, len(got), ac)
    page = got.pop(0) or [99999, "", 0, 0]
    shown, lost, pos = " ".join(page[1].split()), [], 0
    want = words(source)
    for w in want:
        k = shown.find(w, pos)
        if k < 0:
            lost.append(w)
        else:
            pos = k + len(w)
    check(f"Preview {doc.name} ({doc.stat().st_size} byte): đủ {len(want)} cụm chữ, đúng thứ tự", len(want) > 1000 and not lost, [len(lost), lost[:5]], ac)
    rows = sum(1 for x in source.split("\n") if x.startswith("|") and not re.fullmatch(r"[|:\- ]+", x))
    check(f"Preview {doc.name}: đủ {rows} hàng bảng", page[2] == rows, page[2], ac)
    check(f"Preview {doc.name}: hiện dưới 3 giây", page[0] < 3000, page[0], ac)
    print(f"     đo: bấm tệp tới lúc Preview hiện {page[0]} ms")
    for (ten, *_), k in zip(CA792, got):
        check(ten, isinstance(k, dict) and bool(k.get("dung")) and k["thua"] == [] and not k["loi"], k, ac)
    got = got[len(CA792):]
    for (ten, f, t, nl, _, a, b, _, typed, p, _), ok in zip(edits, got):
        now, exp = (NHA / f).read_bytes(), raw(t[:p] + typed + t[p + b - a:], nl)
        k = next((i for i, (x, y) in enumerate(zip(now, exp)) if x != y), min(len(now), len(exp)))
        check(f"{ten}: byte trên Host bằng gốc cộng chỗ sửa", ok == 1 and now == exp, [ok, len(now), len(exp), now[max(0, k - 20):k + 30].decode("utf-8", "replace")], ac)
    got = got[len(edits):]
    for i, (_, t, _, q, nut) in enumerate(TU):
        check(f"Find By word «{q}» trong «{t.strip()}», con trỏ giữa từ, bấm {nut}: chọn đúng từ", got[2 * i:2 * i + 2] == [1, "1/1"], got[2 * i:2 * i + 2], ac)
    body = (NHA / "thay.txt").read_text()
    check("Replace By word, con trỏ giữa từ: chỉ thay từ đứng riêng", body == "xport Z\n", body, ac)
    check("YAML: số và true có màu số, \"3\" màu chuỗi, 1.2.3 không tô", got[-2] == {"replicas": "so", "ti-le": "so", "bat": "so", "chuoi": "chuoi", "ban": "thuong"}, got[-2], ac)
    slow = [x for x in out if x.startswith("cho = HET")]
    check("cả lượt không ném lỗi nào, mọi lần Save đều về «Saved on host»", got[-1] == [] and not slow, [got[-1], slow], ac)


# ── AC-793 ──
BAO = "This file is too complex to preview. Showing the code instead."
SAU = 5000  # số thẻ mở cùng lúc được phép
GIA793 = r"""
const tre=ms=>new Promise(r=>setTimeout(r,ms));
// Đồng hồ giả: G.trong ms cộng vào ở lần hỏi giờ thứ tư trong lúc dựng (hai lần hỏi ở đầu và cuối là chưa đủ: phải hỏi giữa chừng), G.sau ms cộng ngay khi dựng xong
const gio=Date.now.bind(Date);let lech=0,dang=0,hoi=0,G={};window.__goi=0;
Date.now=()=>{if(dang&&++hoi>3)lech=G.trong||0;return gio()+lech};
window.__boc=()=>{const g=CM.md;CM.md=(...a)=>{__goi++;if(G.nem)throw new Error('thu');dang=1;hoi=0;try{return g(...a)}finally{dang=0;lech+=G.sau||0}}};
window.__dat=(g)=>{G=g;lech=0};
const nut=(m)=>$('.sh-fh [data-mode='+m+']');
// Thứ người dùng thấy ở vùng tệp
window.__thay=()=>{const b=$('.sh-body'),n=[...b.querySelectorAll('[role=status]')].filter(x=>x.textContent.trim()===__BAO),e=b.querySelector('.cm-editor'),r=n[0]&&n[0].getBoundingClientRect(),k=e&&e.getBoundingClientRect();
  return {man:BAI()?'preview':e?'code':'trong',bao:n.length,nut:!nut('code')?'':nut('code').getAttribute('aria-selected')==='true'?'code':'preview',nul:/^\s*null\s*$/.test((BAI()||{}).textContent||''),
    che:!!r&&(!k||r.height<10||r.bottom>k.top+1||k.height<100),doi:b.querySelectorAll('[data-reload]').length,goi:__goi,loi:__loi.length}};
window.__xem=(g)=>{nut('code').click();__dat(g);nut('preview').click();const v=__thay();__dat({});return v};
window.__den=async(ten,g)=>{__dat(g||{});(await cho(()=>$('.sh-row[data-p$="/'+ten+'"]'))).click();await cho(()=>$('.sh-fp')?.textContent.endsWith('/'+ten)&&!$('.sh-ed-load')&&$('.sh-body').querySelector('.sh-md,.cm-content'));await tre(40);const v=__thay();__dat({});return v};
// Khoảng dài nhất luồng chính không chạy được việc nào khác, tính cả bước vẽ
window.__dung=async(ten)=>{let x=performance.now(),lau=0,chay=1;const nhip=()=>{const n=performance.now();lau=Math.max(lau,n-x);x=n;if(chay)setTimeout(nhip,0)};nhip();
  const v=await __den(ten),a=BAI();if(a)a.offsetHeight;await tre(150);chay=0;return [v,Math.round(lau),a?a.querySelectorAll('h1').length:-1]};
window.__doi=async()=>{$('[data-refresh]').click();await cho(()=>$('.sh-body [data-reload]'));return __thay()};
window.__nap=async()=>{$('.sh-body [data-reload]').click();await cho(()=>!$('.sh-body [data-reload]')&&$('.sh-body .cm-content'));await tre(60);return [__thay(),$('.sh-body .cm-content').textContent]};
// Bấm Preview hỏng khi đang sửa: [thấy gì, chỗ cuộn và con trỏ có giữ nguyên]
window.__hong=async(g)=>{const s=()=>JSON.stringify([$('.sh-body .cm-scroller').scrollTop,getSelection().focusOffset,getSelection().focusNode?.textContent]),a=s();__dat(g);nut('preview').click();const v=__thay();__dat({});await tre(60);return [v,a===s()]};
// Bộ đếm so với cây thật: mỗi chuỗi ngắn hơn 6.000 thẻ, dựng trong tài liệu trơ. Cây thật sâu (WebKit chặn ở 512 tầng) mà CM.md vẫn nhận là đếm thiếu. Trả [số chuỗi, số bị từ chối, các chuỗi đếm thiếu]
window.__dem=(n)=>{const te=document.createElement('template'),T='b i p li dd dt td tr table ul div span h1 button select object svg math x-a'.split(' '),R='iframe style title textarea'.split(' ');
  const s=T.flatMap(x=>T.map(y=>[x+'+'+y,('<'+x+'><'+y+'>').repeat(n/2)]));
  for(const d of ['svg','math','select','table'])for(const c of ['i','p',d])for(const r of R)s.push([d+'/'+c+'/'+r,'<'+d+'></'+c+'><'+r+'></'+d+'>'+'<x-a>'.repeat(n)],[d+'/'+c+'/'+r+' lặp',('<'+d+'></'+c+'><'+r+'>').repeat(n/2)]);
  for(const q of ['"',"'"])for(const a of [' a=b'+q,' ='+q,' a'+q,'/a='+q+q+q])for(const g of ['','/'])s.push([g+a,'<'+g+'i'+a+'>'+'<x-a>'.repeat(n)]);
  let chan=0;const thieu=[];for(const [ten,h] of s){let o;try{o=CM.md('<div>'+h+'\n')}catch{chan++;continue}
    te.innerHTML=o;let sau=0;const w=document.createTreeWalker(te.content,1);for(let d=0;;){if(w.firstChild())d++;else{while(!w.nextSibling()){if(!w.parentNode()||w.currentNode===te.content){d=-1;break}d--}if(d<0)break}if(d>sau)sau=d}
    if(sau>500)thieu.push(ten+' '+sau)}
  return [s.length,chan,thieu.length,thieu.slice(0,8)]};
window.__co=(chu)=>{const v=__xem({});return [v,!!BAI()&&BAI().textContent.includes(chu)]};
"""


def big_doc() -> tuple:
    """Các tài liệu lớn nhất của docs ghép tới gần 1 MB; trả (chữ, số tiêu đề cấp 1 ngoài khối mã)."""
    parts, size, h1 = [], 0, 0
    for p in sorted((G / "docs").rglob("*.md"), key=lambda p: (-p.stat().st_size, str(p))):
        t = p.read_text(encoding="utf-8")
        if size + len(t.encode()) + 2 > 1_040_000 or t.count("\n```") % 2:
            continue
        parts.append(t)
        size += len(t.encode()) + 2
        fence = False
        for x in t.split("\n"):
            fence ^= x.startswith("```")
            h1 += not fence and x.startswith("# ")
    return "\n\n".join(parts), h1


def limits() -> None:
    """AC-793: hết hạn, lồng sâu, bộ dựng hỏng thì về Code; không mất chữ, không dựng lại khi chưa ai bấm."""
    ac = "AC-793"
    text, h1 = big_doc()
    log = (G / "CHANGELOG.md").read_text(encoding="utf-8")
    at, line = middle(log)
    half = len(line) // 2
    n = SAU + 1000
    TT = 30_000  # thuộc tính trong một thẻ: đủ để cách làm bậc hai lộ ra (khoảng 1 giây), chưa đủ để làm đứng màn
    flat = [("thẻ trong chú thích", "k-cmt.md", "<!--" + "<b>" * n + "-->\n\ncuối\n"), ("thẻ trong khối mã", "k-ma.md", "```\n" + "<b>\n" * n + "```\n\ncuối\n"),
            ("thẻ rỗng", "k-br.md", "<div>" + "<br>" * n + "</div>\n\ncuối\n"), ("thẻ mở rồi đóng", "k-dong.md", "<div>" + "<b>a</b>" * n + "</div>\n\ncuối\n"),
            ("nét tự đóng trong svg", "k-svg.md", "<svg>" + '<path d="M0 0"/>' * n + "</svg>\n\ncuối\n"), ("mục danh sách không đóng", "k-li.md", "<ul>" + "<li>a" * n + "</ul>\n\ncuối\n")]
    files = {"h-lon.md": text, "h-sua.md": log, "h-a.md": "# Tài liệu\n\nmột\n", "h-b.md": "# Khác\n\nhai\n", "h-c.txt": "chữ\n", "h-moi.md": "# Mới\n\nba\n",
             "h-duoi.md": "<div>" * (SAU - 10) + "cuối\n", "h-tren.md": "<div>" * (SAU + 10) + "cuối\n", "h-tt.md": "<p " + " ".join(f"k{i}" for i in range(TT)) + ' align="right">cuối</p>\n', "h-ttd.md": "<details " + " ".join(f"k{i}" for i in range(TT)) + ">cuối</details>\n",
             "h-dir.md": '<div dir="auto">' + "<b>a</b>" * n + "cuối</div>\n", "h-cha.md": "<picture>" + "<b>a</b>" * n + "cuối</picture>\n", "h-lap.md": "<div>" + "<video></video>" * n + "cuối</div>\n", "h-ltr.md": '<div dir="ltr">' + "<b>a</b>" * n + "cuối</div>\n", "h-nang.md": "<div>" * (SAU - 100) + "<span>a</span>" * 25_000 + "cuối\n", **{f: t for _, f, t in flat}}
    for f, t in files.items():
        (NHA / f).write_text(t, encoding="utf-8")
    J = json.dumps
    steps, names = ["cho 20000 document.querySelector('.sh-row[data-p$=\"/h-a.md\"]')&&window.CM&&CM.md", "js __boc();1"], []

    def run(name: str, x: str) -> None:
        names.append(name)
        steps.extend([f"js window.__v=null;(async()=>{{let v;try{{v=await ({x})}}catch(e){{v='NEM '+e.message}}window.__v=JSON.stringify([v])}})();1", "cho 30000 window.__v", "js window.__v"])

    run("lon", "__dung('h-lon.md')")
    # Hết hạn ngay lần mở đầu, đổi tab, vẽ lại, bấm Preview
    run("dau", "__den('h-a.md',{trong:2500})")
    run("khac", "__den('h-b.md')")
    run("chu", "__den('h-c.txt')")
    run("ve", "__den('h-a.md')")
    run("lai", "__xem({})")
    for ten, g in (("trong 2,5", "{trong:2500}"), ("trong 1,5", "{trong:1500}"), ("sau 2,5", "{sau:2500}"), ("sau 1,5", "{sau:1500}"), ("1,2 + 1,2", "{trong:1200,sau:1200}"), ("nem", "{nem:1}")):
        run(ten, f"__xem({g})")
    # Đang có câu báo (nem) thì tệp đổi trên Host: hai dải cùng hiện, Reload xoá câu báo và lấy chữ mới. Chữ ASCII: lệnh chay đổi chữ có dấu sang dạng tách dấu
    steps.append(f"chay printf '# Doi\\n\\nbon\\n' > '{NHA}/h-a.md'; touch -t 203001010000 '{NHA}/h-a.md'")
    run("doi", "__doi()")
    run("reload", "__nap()")
    run("sau reload", "__xem({})")
    # Đang sửa tài liệu thật thì hết hạn; gõ tiếp một dấu, Save, Preview lại
    run("con tro", f"__sua('h-sua.md',{J(line)},{half},{half})")
    steps.extend([*GO[:-1], "ngu 80"])
    run("sua hong", "__hong({trong:2500})")
    steps.extend([GO[-1], "ngu 80", "js document.querySelector('.sh-fh [data-save]').click();1", "ngu 60", "cho 8000 __luuXong()"])
    run("luu", "__thay()")
    run("sua lai", "__co('tiếng việt!')")
    for f in ("h-duoi.md", "h-tren.md", "h-nang.md", "h-ttd.md", "h-dir.md", "h-cha.md", "h-lap.md", "h-ltr.md", *[f for _, f, _ in flat]):
        run(f, f"__den('{f}').then(v=>[v,(document.querySelector('article.sh-md')||document.querySelector('.sh-body')).textContent.trim().endsWith('cuối')])")
    run("h-tt.md", "__dung('h-tt.md').then(v=>[v[0],v[1],document.querySelector('article.sh-md p')?.getAttributeNames().join()])")
    run("dem", f"__dem({n - 400})")
    run("loi", "__loi")
    out = drive(steps, f"window.__bt={{}};window.__BAO={J(BAO)};\n" + GIA + GIA792.replace("const tre=ms=>new Promise(r=>setTimeout(r,ms));", "") + GIA793, WK_KEY="1")
    got = [v[0] for v in map(value, (x for x in out if x.startswith("js = "))) if isinstance(v, list)]
    if len(got) != len(names):
        print("\n".join(x[:300] for x in out))
        return check("chạy hết kịch bản hạn giờ", False, [len(got), len(names)], ac)
    k = dict(zip(names, got))
    code = lambda v: isinstance(v, dict) and [v["man"], v["nut"], v["bao"], v["che"], v["nul"], v["loi"]] == ["code", "code", 1, False, False, 0]
    prev = lambda v: isinstance(v, dict) and [v["man"], v["nut"], v["bao"], v["nul"], v["loi"]] == ["preview", "preview", 0, False, 0]
    say = lambda name, ok, *d: check(name, ok, d, ac)
    v, block, seen = k["lon"]
    say(f"tài liệu thật ghép {len(text.encode())} byte: ra Preview, đủ {h1} tiêu đề cấp 1", prev(v) and h1 > 5 and seen == h1, v, seen)
    say("tài liệu thật ghép gần 1 MB: luồng chính đứng dưới 2,5 giây, tính cả vẽ", block < 2500, block)
    print(f"     đo: tệp gần 1 MB, khoảng đứng dài nhất {block} ms")
    say("hết hạn ngay lần mở đầu: màn Code, đúng một câu báo nằm trên trình soạn", code(k["dau"]), k["dau"])
    say("tệp .md khác mở sau đó: Preview, không dính câu báo", prev(k["khac"]), k["khac"])
    say("tệp chữ thường mở sau đó: không dính câu báo", k["chu"]["man"] == "code" and k["chu"]["bao"] == 0, k["chu"])
    say("quay lại tệp hỏng: còn Code và câu báo, không tự dựng lại", code(k["ve"]) and k["ve"]["goi"] == k["khac"]["goi"], k["ve"], k["khac"])
    say("bấm Preview: dựng đúng một lần, hiện Preview, câu báo mất", prev(k["lai"]) and k["lai"]["goi"] == k["ve"]["goi"] + 1, k["lai"], k["ve"])
    say("dựng tới 2,5 giây: dừng giữa chừng, về Code kèm câu báo", code(k["trong 2,5"]), k["trong 2,5"])
    say("dựng 1,5 giây: vẫn Preview", prev(k["trong 1,5"]), k["trong 1,5"])
    say("dựng nhanh, lọc tới 2,5 giây: về Code", code(k["sau 2,5"]), k["sau 2,5"])
    say("dựng nhanh, lọc 1,5 giây: vẫn Preview", prev(k["sau 1,5"]), k["sau 1,5"])
    say("dựng 1,2 giây rồi lọc 1,2 giây: hạn tính chung, về Code", code(k["1,2 + 1,2"]), k["1,2 + 1,2"])
    say("bộ dựng ném lỗi: về Code kèm câu báo, không hiện chữ null", code(k["nem"]), k["nem"])
    say("tệp đổi trên Host lúc đang có câu báo: dải Reload và câu báo cùng hiện", code(k["doi"]) and k["doi"]["doi"] == 1, k["doi"])
    if any(not isinstance(k[x], list) for x in ("reload", "sua hong", "sua lai", *files.keys() & k.keys())):
        return say("mọi bước chạy được", False, [x for x in k.items() if isinstance(x[1], str)])
    v, now = k["reload"]
    say("Reload: ở Code với chữ mới, câu báo mất", v["man"] == "code" and v["bao"] == 0 and v["doi"] == 0 and now == "# Doibon", v, now)
    say("sau Reload bấm Preview: hiện Preview", prev(k["sau reload"]), k["sau reload"])
    v, same = k["sua hong"]
    say("đang sửa CHANGELOG.md thì hết hạn: về Code, chữ, con trỏ, chỗ cuộn còn nguyên", k["con tro"] == 1 and code(v) and same, v, same)
    now, exp = (NHA / "h-sua.md").read_bytes(), (log[:at + half] + "tiếng việt!" + log[at + half:]).encode()
    say("gõ tiếp rồi Save lúc đang có câu báo: byte trên Host bằng gốc cộng chỗ sửa", now == exp, len(now), len(exp))
    say("Save không tự dựng lại Preview, câu báo còn", code(k["luu"]) and k["luu"]["goi"] == v["goi"], k["luu"], v)
    v, has = k["sua lai"]
    say("bấm Preview lại: có chữ vừa gõ, câu báo mất", prev(v) and has, v, has)
    say(f"{SAU - 10} thẻ mở cùng lúc: vẫn Preview", prev(k["h-duoi.md"][0]), k["h-duoi.md"])
    say(f"{SAU + 10} thẻ mở cùng lúc: về Code", code(k["h-tren.md"][0]), k["h-tren.md"])
    say(f"{SAU - 100} thẻ mở, bên trong 25.000 thẻ: tầng chưa quá nhưng cây quá nặng, về Code", code(k["h-nang.md"][0]), k["h-nang.md"])
    total, refused, missed, which = k["dem"]
    say(f"{total} cách trộn thẻ không đóng, đóng sai, nháy lạc chỗ: cây thật lồng sâu thì đều bị từ chối", total > 400 and 100 < refused < total and not missed, k["dem"])
    v, block, kept = k["h-tt.md"]
    say(f"một thẻ mang {TT} thuộc tính: Preview, chỉ giữ thuộc tính được phép, đứng dưới 0,5 giây", prev(v) and kept == "align" and block < 500, k["h-tt.md"])
    print(f"     đo: thẻ {TT} thuộc tính, khoảng đứng dài nhất {block} ms")
    say(f"details mang {TT} thuộc tính, hay {n} thẻ trong một khối dir=auto, một picture, {n} thẻ video: WebKit xét từng đôi, về Code", all(code(k[f][0]) for f in ("h-ttd.md", "h-dir.md", "h-cha.md", "h-lap.md")), [k[f] for f in ("h-ttd.md", "h-dir.md", "h-cha.md", "h-lap.md")])
    say(f"{n} thẻ trong một khối dir=ltr: vẫn Preview", prev(k["h-ltr.md"][0]) and k["h-ltr.md"][1], k["h-ltr.md"])
    for ten, f, _ in flat:
        say(f"{n} {ten}: không tính là lồng sâu, vẫn Preview", prev(k[f][0]) and k[f][1], k[f])
    say("cả lượt không ném lỗi nào ra trang", k["loi"] == [] and not [x for x in out if x.startswith("cho = HET")], k["loi"], [x for x in out if x.startswith("cho = HET")])


broken = []


def check(name: str, ok: bool, detail="", ac="AC-769") -> None:
    print(("ok   " if ok else "HONG ") + f"{ac} {name}" + ("" if ok or not detail else f"  {str(detail)[:400]}"), flush=True)
    if not ok:
        broken.append(name)


def drive(steps: list, js: str, **env) -> list:
    """Chạy kịch bản của wk_tab.swift; trả các dòng nó in. Script giả nằm trong hàm: hằng `$` ở ngoài làm script chung của trang (cũng có `$`) không chạy."""
    (TMP / "gia.js").write_text("(()=>{" + js + "\n})();", encoding="utf-8")
    r = subprocess.run([str(TMP / "wk"), f"http://127.0.0.1:{PORT}/ssh", str(G), str(TMP / "gia.js")], input="\n".join([*steps, "het"]) + "\n",
                       env={**os.environ, "WK_HET": "560", "WK_CHA": "1", **env}, capture_output=True, text=True, timeout=600)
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
    editor()
    limits()
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print(f"HONG {len(broken)}" if broken else "XANH")
sys.exit(1 if broken else 0)
