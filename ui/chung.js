window.daBao=[];const baoMac=(t,b)=>{daBao.push([t,b]);try{webkit.messageHandlers.baoMac.postMessage({t,b})}catch(e){}};window.soDockDa=[];const soDock=t=>{soDockDa.push(t);try{webkit.messageHandlers.soDock.postMessage(String(t).slice(0,4))}catch(e){}};
const $=s=>document.querySelector(s);
const el=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
// FR-133: mọi yêu cầu của trang mang Project và workspace của nó (cầu chèn JIG_DU_AN, JIG_WS lúc nạp). Chỉ đường của cầu (bắt đầu bằng một dấu /); nơi gọi tự đặt header thì giữ
// (đọc gộp, ghi một dòng). Không biết thì không gửi: cầu từ chối đường ghi, không rơi về Project khác. All projects là header workspace rỗng nhưng có mặt.
// Setup (/cai-dat) sống qua lần đổi Project: gắn Project, workspace của Khung lúc gửi (wsDau của Setup 1.22, nay ở đây vì Setup Midnight là ES module),
// không có Khung thì đường ghi theo Project cầu chèn lúc nạp.
const khungApp=()=>{try{return window.top&&window.top!==window?window.top:null}catch(e){return null}};
const dauSetup=ghi=>{const k=khungApp();let co=false;try{co=!!sessionStorage.getItem('jig-ws-dang')}catch(e){}const da0=window.JIG_DU_AN,goc=ghi&&typeof da0==='string'?da0:'';
  if(co&&k&&k.jigDuAn&&k.jigWs){const d=k.jigDuAn()||goc,w=k.jigWs();return{...(d?{'X-Jig-Project':d}:{}),...(w&&typeof w.ma==='string'?{'X-Jig-Workspace':w.ma}:{})}}
  return goc?{'X-Jig-Project':goc}:{}};
const jigDauYeuCau=ghi=>{try{if(String(location.pathname)==='/cai-dat')return dauSetup(ghi)}catch(e){}const da=window.JIG_DU_AN,w=window.JIG_WS;
  return{...(typeof da==='string'&&da?{'X-Jig-Project':da}:{}),...(typeof w==='string'?{'X-Jig-Workspace':w}:{})}};
// AC-470: lời gọi mang tac_vu (tác vụ của JIG.task, layDa/guiDa) đi qua t.fetch của tác vụ (X-Jig-Task, signal, kết quả huỷ); t.fetch gọi lại lớp này để gắn header.
{const goc=window.fetch;if(goc)window.fetch=(u,o)=>{if(o&&o.tac_vu&&typeof o.tac_vu.fetch==='function'){const{tac_vu:tv,...r}=o;return tv.fetch(u,r)}if(typeof u!=='string'||!/^\/(?![\/\\])/.test(u))return goc(u,o);const them=jigDauYeuCau(!!(o&&o.method&&o.method!=='GET')),h=(o&&o.headers)||{},dat=Object.keys(them);if(!dat.length)return goc(u,o);
  if(typeof h.has==='function'){const n=new Headers(h);dat.forEach(k=>{if(!n.has(k))n.set(k,them[k])});return goc(u,{...o,headers:n})}
  const co=Object.keys(h).map(x=>x.toLowerCase());return goc(u,{...o,headers:{...Object.fromEntries(dat.filter(k=>!co.includes(k.toLowerCase())).map(k=>[k,them[k]])),...h}})}}
const lay=async d=>(await fetch(d,{cache:'no-store'})).json();
// FR-110: danh sách không có mục nói đúng một trong ba trạng thái (doc đang đọc, rong không có mục, loi không đọc được), một câu lý do và đúng một nút chính.
const trangThaiDs=(o,tt,ly,nut)=>{o.replaceChildren(el('span',ly));o.className='goi tt-ds tt-'+tt;o.dataset.tt=tt;o.setAttribute('role','status');o.hidden=false;if(nut){const b=el('button',nut.chu,'j-nut j-nut--phu');b.type='button';b.onclick=nut.lam;o.append(' ',b)}};
// FR-131, FR-132: workspace của cửa sổ này. Khung ghi sessionStorage jig-ws-dang trước khi nạp lại trang; chưa có thì coi là All projects, rồi sửa theo
// trang-thai.ws.dang (wsNhan). Trong workspace có mã: env, mục, Project nhớ ở localStorage jig-ws-<mã>, mỗi phần chỉ sửa trường của mình. All projects nhớ như trước.
// Đã có workspace thì PROD chỉ ở sessionStorage jig-env-prod {ma, env}, của riêng cửa sổ và workspace đó; localStorage không giữ PROD.
// wsChac: đã biết chắc; wsPhien: biết từ jig-ws-dang; wsAp: mã mà env và mục trên trang đang theo. Không nhớ kế hoạch, mã xác nhận, chữ trong ô bí mật.
let WS={ma:''},WS_DS=[],wsChac=false,wsPhien=false,wsAp='',envLai=null,manMac='',manDoi=false;
const CC_TRANG=(()=>{try{return String(location.pathname||'').replace(/^\//,'')}catch(e){return''}})();
const wsTu=()=>{try{const w=JSON.parse(sessionStorage.getItem('jig-ws-dang')||'null');return w&&typeof w==='object'&&typeof w.ma==='string'?w:null}catch(e){return null}};
// Trang biết workspace của mình lúc nạp (JIG_WS) thì không đổi nữa: workspace của cửa sổ đổi thì Khung nạp lại trang.
const wsTrang=typeof window.JIG_WS==='string'?window.JIG_WS:null;
const wsMa=()=>{if(!wsChac){const w=wsTu();if(w){WS=w;wsPhien=true}}return WS.ma};
{const w=wsTu();if(wsTrang!==null){WS=w&&w.ma===wsTrang?w:{ma:wsTrang};wsChac=true;wsPhien=!!w;wsAp=wsTrang}else if(w){WS=w;wsChac=wsPhien=true;wsAp=w.ma}}
let wsDaDoc=wsPhien||!!wsTrang;
// wsCo: máy đã có workspace (jig-ws-dang chỉ có khi đã có). wsCu: workspace của cửa sổ đã đổi hay bị xoá mà trang này chưa vẽ lại: không ghi gì, kẻo ghi nhầm chỗ hay dựng lại phần nhớ đã xoá.
const wsCo=()=>!!(wsMa()||WS_DS.length||wsTu());
const wsCu=()=>{const m=wsMa(),w=wsTu();return w?w.ma!==m:wsPhien};
const wsNho=()=>{try{const k=JSON.parse(localStorage.getItem('jig-ws-'+(wsMa()||'all'))||'null');return k&&typeof k==='object'&&!Array.isArray(k)?k:{}}catch(e){return{}}};
const wsGhi=(truong,v)=>{if(wsCu())return;const k=wsNho();if(v==null)delete k[truong];else k[truong]=v;try{localStorage.setItem('jig-ws-'+(wsMa()||'all'),JSON.stringify(k))}catch(e){}};
const manNho=()=>{const k=wsNho().man;return k&&typeof k==='object'&&!Array.isArray(k)?k:{}};
const laProdEnv=e=>/^prod$/i.test(e||'');
const prodNho=()=>{try{const k=JSON.parse(sessionStorage.getItem('jig-env-prod')||'null');return k&&k.ma===wsMa()&&laProdEnv(k.env)?k.env:null}catch(e){return null}};
const envKho=()=>{try{const e=wsMa()?wsNho().env:localStorage.getItem('jig-env');return typeof e==='string'?e:null}catch(e){return null}};
const envNho=()=>{const e=envKho();return wsCo()?prodNho()||(laProdEnv(e)?null:e):e};
const envLuu=e=>{if(wsMa())return wsGhi('env',e);try{if(e==null)localStorage.removeItem('jig-env');else localStorage.setItem('jig-env',e)}catch(x){}};
const prodBo=()=>{if(laProdEnv(envKho()))envLuu(null);try{sessionStorage.removeItem('jig-env-prod')}catch(x){}};
const envGhi=e=>{if(!wsCo())return envLuu(e);if(wsCu())return;const P=laProdEnv(e);envLuu(P?null:e);try{if(P)sessionStorage.setItem('jig-env-prod',JSON.stringify({ma:wsMa(),env:e}));else sessionStorage.removeItem('jig-env-prod')}catch(x){}};
// Cầu báo workspace khác workspace trang đang theo (mở app, Khung chưa kịp ghi; hay workspace vừa mất Project): env theo quy tắc của workspace đó, bỏ PROD đã nhớ.
const wsNhan=x=>{WS_DS=x&&Array.isArray(x.ds)?x.ds:[];let w=x&&x.dang&&typeof x.dang.ma==='string'?x.dang:{ma:''};if(wsTrang!==null&&w.ma!==wsTrang)w=WS;const doi=w.ma!==wsAp,dau=!wsDaDoc;WS=w;wsChac=wsDaDoc=true;wsAp=w.ma;wsPhien=!!wsTu();if(wsCo()&&laProdEnv(envKho()))envLuu(null);
  if(doi){prodBo();if(envLai)envLai(envNho());const m=w.ma&&!manDoi&&manNho()[CC_TRANG],b=m&&m!==manMac&&$('.nav [data-man="'+m+'"]');if(b&&!b.hidden)b.click()}
  else if(dau&&!w.ma&&window.nhanEnv&&laProdEnv(envNho()))window.nhanEnv(envNho());
  if(window.khiWs)window.khiWs()};
const moMan=m=>{manDoi=true;document.querySelectorAll('.man').forEach(s=>s.classList.toggle('dang',s.id==='m-'+m));document.querySelectorAll('.nav button[data-man]').forEach(b=>b.setAttribute('aria-selected',b.dataset.man===m));if(wsMa())wsGhi('man',{...manNho(),[CC_TRANG]:m});else if(!wsCu())try{sessionStorage.setItem(document.title,m)}catch(e){}};window.moMan=moMan;
document.querySelectorAll('.nav button').forEach(b=>{b.onclick=()=>moMan(b.dataset.man)});
const manCu=mac=>{let m=null;try{m=wsMa()?manNho()[CC_TRANG]:sessionStorage.getItem(document.title)}catch(e){}moMan(manMac=m&&$('#m-'+m)?m:mac);manDoi=false};
const coGo=ids=>ids.some(i=>{const o=document.getElementById(i);return o&&o.value.trim()});
const viecDo=()=>[...top.document.querySelectorAll('#ct-khung iframe,#jk-khung iframe,#gt-khung iframe,#ar-khung iframe,#sm-khung iframe,#ap-khung iframe,#cd-khung iframe')].map(f=>f.contentWindow).concat(window).filter((w,i,a)=>a.indexOf(w)===i).flatMap(w=>{try{const x=w.jigDangDo&&w.jigDangDo();return x?[x]:[]}catch(e){return[]}});
window.hoiBoDo=()=>{const ds=viecDo();return !ds.length||confirm('Switching project discards unsaved or running work: '+ds.join('; ')+'. Switch anyway?')};
// FR-132: Project vừa đổi được nhớ theo workspace, PROD thì bỏ: Project mới mở ở env thấp nhất. Chưa có workspace nào thì không ghi gì.
const duAnNho=ma=>{if(!wsCo())return;wsGhi('du_an',ma);prodBo()};
// Có Khung thì Khung đổi (FR-133: hỏi việc dở, POST hay chỉ sessionStorage ở cửa sổ phụ, nhớ Project, bỏ PROD, nạp lại khung của cửa sổ này). Không có Khung thì như cũ.
// Không có hàng Project (workspace một Project) thì không khoá nút nào: mở khoá lại cả trang là mở luôn nút đang khoá PROD.
// Đổi không được thì dải báo nằm lại trong trang tới lần thử sau, như 1.17; Khung đưa câu qua bao. Cancel ở câu hỏi bỏ việc dở thì không có câu nào.
const duAnLoi=t=>{$('#du-an-loi')?.remove();if(!t)return;const b=el('div',t,'j-bao j-bao--vua');b.id='du-an-loi';b.setAttribute('role','status');document.body.prepend(b)};
const doiDuAn=async(ma,hang)=>{const K=khungApp(),ns=hang===document.body?[]:[...hang.querySelectorAll('button')].filter(n=>!n.disabled),khoa=x=>ns.forEach(n=>{n.disabled=x});duAnLoi('');
  if(K&&typeof K.jigDoiDa==='function'){khoa(true);let ok=false;try{ok=await K.jigDoiDa(ma,{bao:duAnLoi})}catch(e){duAnLoi('Could not switch project. Try again.')}khoa(false);return!!ok}
  if(!hoiBoDo())return false;khoa(true);let k;try{k=await(await fetch('/du-an/doi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ma})})).json()}catch(e){k={loi:'Jig cannot be reached.'}}khoa(false);
  if(k.loi){duAnLoi(k.loi);return false}duAnNho(ma);if(K&&typeof K.jigNapLai==='function'){K.jigNapLai();return true}
  const ws=[...top.document.querySelectorAll('#ct-khung iframe,#jk-khung iframe,#gt-khung iframe,#ar-khung iframe,#sm-khung iframe,#ap-khung iframe,#cd-khung iframe')].map(f=>f.contentWindow);if(!ws.includes(window))ws.push(window);ws.forEach(w=>w.location.reload());return true};
// Bảng lệnh của shell gọi Switch project to … (prototype P:807): cùng đường với hàng Project, hỏi bỏ việc dở trước.
window.jigDoiDuAn=ma=>doiDuAn(ma,$('#du-an-tabs')||document.body);
// Connections và Activity (nút của Khung) ở cuối hàng trên cùng.
// FR-168: shell Midnight có topbar (JIG_TOPBAR) giữ chip Connections, nút Activity ở mép phải (M-K1); trang không thêm bản thứ hai
const cumPhai=nh=>{try{if(window.top!==window&&window.top.JIG_TOPBAR)return}catch(e){}const kn=window.top&&window.top!==window&&window.top.ketNoiNut?.(document);if(kn)nh.append(kn);const hd=window.top&&window.top!==window&&window.top.hoatDongNut?.(document);if(hd)nh.append(hd)};
// FR-131: hàng Project. All projects: mọi Project và nút +, như trước. Workspace nhiều Project: chỉ Project của nó. Workspace một Project: Jenkins, Git, Secrets không có hàng này,
// Connections và Activity vào hàng mục (nav.ws-cum); Waiting, Argo (không có hàng mục) giữ một hàng ghi workspace và Project.
// FR-135: màn gộp (gopDs có từ hai Project) cũng vậy: hàng ghi tên workspace thôi, Project nằm ở từng dòng hay ở thanh chọn Project của màn không gộp.
// L-01: API có hàng mục (Requests, Settings) nên cũng gộp vào đó, nhãn workspace (· Project) đứng đầu hàng: một hàng như prd FR-131 và hop-dong §9.
const WS_MUC=['jenkins','git','secret'],WS_NHAN=['api'];
const hangDuAn=k=>{const nv=$('.nav');if(!nv)return;const w=WS.ma?WS:null,ds=w?k.du_an_ds.filter(p=>(w.du_an||[]).includes(p.ma)):k.du_an_ds,gop=WS_DS.length>0&&ds.length>1,mot=gop||!!w&&ds.length===1;let nh=$('#du-an-tabs');
  const chu=mot?(gop?(w?w.ten:'All projects'):w.ten+' · '+ds[0].ten):'',coNhan=WS_NHAN.includes(CC_TRANG);
  const trong=mot&&(WS_MUC.includes(CC_TRANG)||coNhan)&&!nv.hidden;if(trong){if(nh)nh.remove();let n=nv.querySelector('.ws-nhan');if(coNhan){if(!n){n=el('span',null,'ws-nhan');nv.prepend(n)}n.textContent=chu;n.title=chu}else if(n)n.remove();
    if(!nv.classList.contains('ws-cum')){nv.classList.add('ws-cum');cumPhai(nv)}window.ppVe&&window.ppVe();return}
  if(nv.classList.contains('ws-cum')){nv.classList.remove('ws-cum');nv.querySelectorAll('.j-kn,.hd-nut,#pp-chip,.ws-nhan').forEach(n=>n.remove())}
  if(!nh){nh=el('nav',null,'j-tabs');nh.id='du-an-tabs';nh.setAttribute('aria-label','Projects');nh.style.borderBottom='1px solid var(--line)';nv.before(nh)}nh.setAttribute('aria-label',mot?'Workspace':'Projects');
  if(mot){const n=el('span',chu,'ws-nhan');n.title=chu;nh.replaceChildren(n)}
  else{const nut=(t,c)=>{const b=el('button',t,'j-tab j-tab--nho');b.type='button';b.onclick=c;return b};const nhan=el('span','Project','dem');nhan.style.cssText='align-self:center;padding:0 var(--k-3) 0 var(--k-4);flex:none';const them=nut('+',()=>moSetupD(''));them.id='du-an-them';them.title='Add a project';them.setAttribute('aria-label','Add a project');
    nh.replaceChildren(nhan,...ds.map(p=>{const dang=p.ma===k.du_an.ma,b=nut(p.ten,()=>{if(!dang)doiDuAn(p.ma,nh)});b.dataset.ma=p.ma;b.title=p.so_repo+' repos';b.setAttribute('aria-selected',dang);return b}),...(w?[]:[them]))}
  cumPhai(nh);window.ppVe&&window.ppVe()};
// AC-369 (FR-234): mở Setup một đường: JIG.openSetup (trang Midnight) → shell jigMoSetup; trang không có shell thì hash #setup
const moSetupD=d=>{try{if(window.JIG&&window.JIG.openSetup)return window.JIG.openSetup(d);if(top.jigMoSetup)return top.jigMoSetup(d);top.location.hash='setup'}catch(e){}};
window.veThieu=async()=>{const can=document.body.dataset.can;if(!can)return;let k;try{k=await lay('/cai-dat/trang-thai')}catch(e){return}if(!k||k.loi)return;GOP_TT=k;wsNhan(k.ws);hangDuAn(k);const dc=$('.nav [data-man=doi-chieu]');if(dc){dc.hidden=!k.du_an.doi_chieu;if(dc.hidden&&dc.getAttribute('aria-selected')==='true')$('.nav button').click()}const t=k.thieu[can]||[];let b=$('#thieu');
  if(!t.length){if(b)b.remove();return}if(!b){b=el('div',null,document.documentElement.dataset.theme==='midnight'?'callout warn':'j-bao j-bao--vua');b.id='thieu';document.body.prepend(b)}const a=el('a','Open Setup');a.href='#';a.onclick=e=>{e.preventDefault();moSetupD('')};b.replaceChildren('Finish setup first: '+t.join(', ')+'. ',a)};veThieu();
// FR-101: một thanh env dưới hàng mục của Công cụ, thay các nút env riêng của từng tab. Một env cho mọi tab và mọi Công cụ (jig-env, trong workspace có mã thì jig-ws-<mã>; cùng origin nên chung một localStorage).
// sel: các ô chọn env, ô có thể từ chối (Fill hỏi khi bỏ bản nháp) đứng đầu; ô từ chối thì dừng, các ô sau không đổi. ban(): câu lý do khi Công cụ đang chạy việc thì không đổi.
// PROD: thanh đỏ và dòng You are working on PRODUCTION; shell tô viền cửa sổ (veProd). Màu lấy từ token --nang, không viết mã màu.
// FR-173: không còn vai nên không có dòng Viewing PRODUCTION · read only của 1.22; ghi PROD cần phiên PROD (FR-101).
// Trang gọi anThanhEnv(true) để ẩn thanh (tab Overview của Secrets, FR-101 bảng 3b); ẩn thì shell không tô viền PROD. envDs, chonEnvTay cho Bảng lệnh (Environment: …).
// PRD Jenkins/Argo §6, nghiên cứu animation §5: mức chuyển động. «tat» (data-dong=tat): không hoạt ảnh nào; «giam» (data-dong=giam hay macOS Reduce Motion): không dời,
// chỉ đổi màu; «auto»: đủ. Trạng thái (aria-pressed, hidden, focus) đổi ngay, hoạt ảnh chạy theo sau và gỡ bằng setTimeout, không ai chờ nó (§5.3 luật 1).
const dongMuc=()=>{const d=document.documentElement&&document.documentElement.dataset?document.documentElement.dataset.dong:'';if(d==='tat'||d==='giam')return d;
  try{if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return 'giam'}catch(e){}return 'auto'};
const dongToken=(k,mac)=>{let v='';try{v=getComputedStyle(document.documentElement).getPropertyValue(k).trim()}catch(e){}if(!v)return mac;if(/ms$/.test(v))return parseFloat(v);if(/s$/.test(v))return parseFloat(v)*1000;return v};
const dongChay=(n,khung,o)=>{if(dongMuc()==='tat'||!n||typeof n.animate!=='function')return null;try{return n.animate(khung,o)}catch(e){return null}};
const lamThanhEnv=(sel,seg,ban)=>{const nv=$('.nav');if(!nv||!sel.length)return null;let chiXem=false;seg.forEach(x=>{x.hidden=true});const ov=o=>o.value||o.textContent,ds=[...sel[0].querySelectorAll('option')].map(ov),b=el('div',null,'j-env'),bao=el('span','','j-env-bao');b.id='env-chung';b.setAttribute('role','group');b.setAttribute('aria-label','Environment');bao.setAttribute('role','status');
  const la=laProdEnv,nut=ds.map(e=>{const n=el('button',e.toUpperCase());n.type='button';n.dataset.env=e;n.onclick=()=>chon(e,true);return n});b.append(el('span','Environment','j-env-nhan'),...nut,bao);nv.after(b);
  // Chỉ báo env trượt từ nút cũ sang nút mới (PRD §6): một khung viền tạm, gỡ ngay sau đó. Thanh PROD đỏ có ngay, không chuyển màu. Lần vẽ đầu không động.
  let truoc=null;const truot=(cu,moi)=>{if(!cu||!moi||cu===moi||dongMuc()!=='auto'||typeof b.animate!=='function'||!moi.offsetWidth)return;
    const g=el('span',null,'j-env-tro'),ms=dongToken('--tg-cham',200);g.setAttribute('aria-hidden','true');g.style.cssText='left:'+moi.offsetLeft+'px;top:'+moi.offsetTop+'px;width:'+moi.offsetWidth+'px;height:'+moi.offsetHeight+'px';b.append(g);
    dongChay(g,[{transform:'translate('+(cu.offsetLeft-moi.offsetLeft)+'px,'+(cu.offsetTop-moi.offsetTop)+'px) scaleX('+(cu.offsetWidth/moi.offsetWidth)+')',opacity:1},{transform:'none',opacity:.15}],{duration:ms,easing:dongToken('--em-vao','ease-out')});
    setTimeout(()=>g.remove(),ms+40)};
  const ve=(ghi)=>{const v=sel[0].value;nut.forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.env===v)));const moi=nut.find(n=>n.dataset.env===v)||null;if(truoc&&moi)truot(truoc,moi);truoc=moi;b.classList.toggle('prod',la(v));bao.textContent=ghi||(la(v)?(chiXem?'Viewing PRODUCTION · read only':'You are working on PRODUCTION'):'');try{if(window.top!==window)window.top.veProd?.()}catch(e){}};
  const chon=(e,tay)=>{const cu=sel[0].value;if(e===cu){ve();return true}const ly=ban&&ban();if(ly){ve(ly+'. The environment stays '+cu.toUpperCase()+'.');return false}
    for(const x of sel){if(![...x.querySelectorAll('option')].some(o=>ov(o)===e))continue;x.value=e;x.dispatchEvent(new Event('change'));if(x.value!==e){ve();return false}}
    if(tay)envGhi(e);ve();return true};
  envLai=e=>chon(ds.find(x=>x.toLowerCase()===String(e).toLowerCase())||ds.find(x=>!la(x))||ds[0],false);
  window.envDang=()=>sel[0].value;
  window.nhanEnv=e=>{if(!e)return;const k=ds.find(x=>x.toLowerCase()===String(e).toLowerCase());if(k)chon(k,false);else ve('No '+String(e).toUpperCase()+' here. Showing '+sel[0].value.toUpperCase()+'.')};
  window.envDs=()=>b.hidden?[]:ds.slice();
  window.chonEnvTay=e=>{const k=ds.find(x=>x.toLowerCase()===String(e).toLowerCase());return k?chon(k,true):false};
  window.anThanhEnv=an=>{b.hidden=!!an;try{if(window.top!==window)window.top.veProd?.()}catch(e){}};
  // FR-173: không còn vai chỉ xem PROD: chiXem luôn tắt, thanh PROD ghi You are working on PRODUCTION
  // Chưa biết máy có workspace không (Khung chưa ghi jig-ws-dang) mà env nhớ là PROD: chờ trang-thai, chỉ All projects mới về PROD như trước (wsNhan).
  {const e=envNho();if(!(la(e)&&!wsDaDoc&&document.body.dataset.can))window.nhanEnv(e)}ve(bao.textContent);return chon};
const lamSeg=(sel,hop)=>{const ve=()=>[...hop.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===sel.value));[...sel.options].forEach(o=>{const b=el('button',o.textContent);b.type='button';b.dataset.v=o.value;b.onclick=()=>{sel.value=o.value;sel.dispatchEvent(new Event('change'));ve()};hop.append(b)});ve();return ve};
// FR-88 (AC-184): mã nhớ. Cầu quyết; trang chỉ ẩn ô mã (input[data-ma]) và ghi giờ hết hạn, thay ô bằng nút Forget code. Ô PROD gõ tên môi trường không đổi.
// Nhãn có data-can="0" là ô trang đang để ẩn (trang API chỉ hỏi mã ở PROD): maCan đổi cờ rồi vẽ lại. Mã rỗng mà cầu đã quên thì cầu vẫn từ chối.
let MA_NHO={nho:false,den:0,luc:''},maHen=0;
// FR-102: TID.co is true when the app says this Mac has Touch ID; then an empty code box is allowed and Touch ID is asked on the primary button.
const TID={co:false};
const coMa=s=>MA_NHO.nho||TID.co||!!$(s).value;
const veMa=()=>{document.querySelectorAll('input[data-ma]').forEach(o=>{const l=o.closest('label');if(!l)return;let n=l.nextElementSibling;if(!n||!n.classList.contains('ma-nho')){n=el('span',null,'ma-nho');n.style.cssText='display:inline-flex;gap:var(--k-2);align-items:center';const b=el('button','Forget code','j-nut j-nut--lang');b.type='button';b.onclick=()=>quenMa();n.append(el('span','','goi'),b);l.after(n)}const can=l.getAttribute('data-can')!=='0';l.hidden=!can||MA_NHO.nho;n.hidden=!can||!MA_NHO.nho;n.firstChild.textContent='Code confirmed until '+MA_NHO.luc;if(MA_NHO.nho)o.value='';o.dispatchEvent(new Event('input'))});const s=$('#ma-nho-cd');if(s){s.textContent=MA_NHO.nho?'Code confirmed until '+MA_NHO.luc+'.':'';const q=$('#ma-nho-quen');if(q){q.hidden=!MA_NHO.nho;q.onclick=()=>quenMa()}}};
const maCan=(s,can)=>{const l=$(s)?.closest('label');if(l){l.setAttribute('data-can',can?'1':'0');veMa()}};
window.veMaNho=async()=>{let k;try{k=await lay('/ma/nho')}catch(e){return}if(!k||k.loi)return;MA_NHO=k;veMa();clearTimeout(maHen);if(k.nho)maHen=setTimeout(veMaNho,Math.max(1000,k.den*1000-Date.now()+500))};
const maKhap=()=>{let ws=[];try{ws=[...top.document.querySelectorAll('iframe')].map(f=>f.contentWindow)}catch(e){}ws.concat(window).forEach(w=>{try{if(w.veMaNho)w.veMaNho()}catch(e){}})};
// FR-102: Touch ID instead of the code. Only the app can ask Touch ID and tell the bridge, with a key this page cannot read; the bridge then
// remembers the code like a typed one (FR-88). Code box left empty + primary button: Touch ID first, then the action goes on. Cancelled, failed
// or no Touch ID: type the code as before. Typing the environment name (PROD) is still asked every time. touchIdGia is a test stand-in only.
const tidHoi=async o=>{try{const h=window.touchIdGia||webkit.messageHandlers.touchId;return await h.postMessage(o)}catch(e){return null}};
const tidO=b=>{let c=b;for(let i=0;i<5&&c;i++){c=c.parentNode;const o=c&&c.querySelector&&c.querySelector('input[data-ma]');if(o)return o}return null};
// Nút có data-khong-tid (vd Ask DevOps for KEY, không cần mã) thì hook Touch ID bỏ qua dù cạnh ô mã.
const tidCan=b=>{if(!TID.co||MA_NHO.nho||!b||b.disabled||(b.hasAttribute&&b.hasAttribute('data-khong-tid'))||!/j-nut--(chinh|nguy)/.test(b.className||''))return null;const o=tidO(b);if(!o||o.value)return null;const l=o.closest('label');let n=o;for(;n;n=n.parentNode)if(n.hidden)return null;return !l||l.getAttribute('data-can')==='0'?null:o};
const tidBao=(o,t)=>{const l=o.closest('label');let m=l.parentNode.querySelector('.ma-tid');if(!m){m=el('p',null,'goi ma-tid');m.setAttribute('role','status');l.after(m)}m.textContent=t;m.hidden=!t};
const tidLai=b=>{const f=b.closest('form');if(f&&b.type!=='button'&&f.requestSubmit)f.requestSubmit(b);else b.click()};
const tidChay=async(b,o,lai)=>{tidBao(o,'');b.disabled=true;let k=null;try{k=await tidHoi({hoi:'xac-nhan',viec:'confirm: '+(b.textContent||'this action').trim().slice(0,80)})}finally{b.disabled=false}
  if(k&&k.ok){MA_NHO={nho:true,den:k.den||0,luc:k.luc||''};veMa();maKhap();return lai()}
  tidBao(o,k&&k.huy?'Touch ID was cancelled. Type the code instead.':(k&&k.loi?k.loi+' ':'Touch ID did not answer. ')+'Type the code instead.');o.focus()};
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button'),o=tidCan(b);if(!o)return;e.preventDefault();e.stopImmediatePropagation();tidChay(b,o,()=>tidLai(b))},true);
document.addEventListener('submit',e=>{const b=e.submitter||e.target.querySelector('button:not([type=button])'),o=tidCan(b);if(!o)return;e.preventDefault();e.stopImmediatePropagation();tidChay(b,o,()=>tidLai(b))},true);
(async()=>{const k=await tidHoi({hoi:'co'});TID.co=!!(k&&k.co);if(!TID.co)return;document.querySelectorAll('input[data-ma]').forEach(i=>{i.placeholder='Empty: use Touch ID';if(i.oninput)i.oninput({target:i})});veMa()})();
const quenMa=async()=>{try{await fetch('/ma/quen',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"vi":"nut"}'})}catch(e){}maKhap()};
{const goc=window.fetch;if(goc)window.fetch=async(u,o)=>{const r=await goc(u,o);if(o&&o.method==='POST'&&!String(u).startsWith('/ma/'))setTimeout(maKhap,0);return r}}
addEventListener('focus',()=>veMaNho());veMaNho();
// FR-173 (Midnight): không còn vai nên không còn hộp Copy request for DevOps; cầu đã gỡ /yeu-cau. Hai hàm giữ tên vì trang 1.22 chưa dựng lại còn gọi: không làm gì.
const PROD_KHOA='Production is applied by DevOps with a separate PROD sign-in. Use Copy request for DevOps.';
window.hoiYeuCau=async()=>null;
window.dsYeuCau=async()=>[];
// FR-125: giao diện người dùng chọn ở Setup › Appearance, nhớ ở localStorage của Mac này. Mọi màn và cửa sổ phụ chung origin nên nhận ngay qua sự kiện storage.
// Theme và cỡ do app áp cho mọi cửa sổ (handler giaoDien: NSApp.appearance, pageZoom); font và cỡ terminal do pty.js, thanh trái do shell. Giá trị lạ thì về mặc định.
const GD_KHOA='jig-giao-dien',GD_RAIL=['cho','jenkins','git','argo','secret','ssh','api'],GD_CO=[90,100,110,125],GD_FONT=['Menlo','System','Monaco','Courier New','JetBrains Mono','Fira Code','Source Code Pro','Cascadia Code','Hack','IBM Plex Mono'];
const GD_MAC={theme:'auto',co:100,font:'Menlo',tco:13,rail:'chu',rail_ben:'trai',ben:'trai',thu_tu:GD_RAIL};
// FR-126: an order saved before a tool existed keeps its own order; the new tool goes right after the one before it in the default order.
const gdXep=t=>{const r=t.slice();GD_RAIL.forEach((m,i)=>{if(r.includes(m))return;let j=-1;for(let k=i-1;k>=0&&j<0;k--)j=r.indexOf(GD_RAIL[k]);r.splice(j+1,0,m)});return r};
const gdSua=k=>{const o=k&&typeof k==='object'?k:{},mot=(x,ds,m)=>ds.includes(x)?x:m,t=Array.isArray(o.thu_tu)?o.thu_tu.filter((x,i,l)=>GD_RAIL.includes(x)&&l.indexOf(x)===i):[];
  return{theme:mot(o.theme,['auto','light','dark'],'auto'),co:mot(o.co,GD_CO,100),font:mot(o.font,GD_FONT,'Menlo'),tco:Number.isInteger(o.tco)&&o.tco>=11&&o.tco<=20?o.tco:13,rail:mot(o.rail,['chu','icon'],'chu'),rail_ben:mot(o.rail_ben,['trai','phai'],'trai'),ben:mot(o.ben,['trai','phai'],'trai'),thu_tu:gdXep(t)}};
const gdDoc=()=>{let k=null;try{k=JSON.parse(localStorage.getItem(GD_KHOA)||'null')}catch(e){}return gdSua(k)};
const gdApp=k=>{try{window.webkit.messageHandlers.giaoDien.postMessage({theme:k.theme,co:k.co});return true}catch(e){return false}};
const gdLuu=x=>{const k=gdSua({...gdDoc(),...x});try{localStorage.setItem(GD_KHOA,JSON.stringify(k))}catch(e){return null}gdApp(k);window.dispatchEvent(new Event('jig-gd'));return k};
const gdNghe=f=>{window.addEventListener('storage',e=>{if(e.key===GD_KHOA||e.key===null)f(gdDoc())});window.addEventListener('jig-gd',()=>f(gdDoc()))};
const gdFont=k=>k.font==='Menlo'?'Menlo, monospace':(k.font==='System'?'ui-monospace':'"'+k.font+'"')+', Menlo, monospace';
// FR-55, PRD §6 (1.21.4): phím của bảng một env (Jenkins Status #bang-mot, Argo #ar-bang-mot). Hàng là tr[data-khoa], roving tabindex: một hàng tabindex 0, còn lại -1.
// ↑/↓ đi giữa các hàng khi con trỏ ở trong một hàng; Enter (con trỏ ở chính hàng) mở hàng; s xếp theo giờ, bấm lại đổi chiều. Bảng phím chung khai ở shell.html (LENH).
// Không ăn khi đang gõ (input, select, textarea), khi có dialog mở hay o.ban() (ngăn, hộp đang mở), khi bảng không hiện (o.an()), hay khi có ⌘ ⌃ ⌥.
// Trang gọi truoc() trước khi vẽ lại bảng và sau(x) sau đó: con trỏ đang ở bảng thì về hàng cùng khoá. trong(): con trỏ bàn phím ở bảng (luật N7 như con trỏ chuột).
const phimBang=o=>{let khoa='';const hangs=()=>[...o.bang.querySelectorAll('tbody tr')].filter(t=>t.dataset.khoa),dang=()=>document.activeElement;
  const hangCua=n=>{for(let p=n;p&&p!==o.bang;p=p.parentNode)if(p.tagName==='TR'&&p.dataset&&p.dataset.khoa)return o.bang.contains(p)?p:null;return null};
  const dat=t=>{hangs().forEach(x=>{x.tabIndex=x===t?0:-1});if(t)khoa=t.dataset.khoa};
  const den=t=>{if(!t)return;dat(t);t.focus();if(t.scrollIntoView)t.scrollIntoView({block:'nearest'})};
  const go=a=>!!a&&(/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)||a.isContentEditable===true);
  const chan=()=>o.an()||[...document.querySelectorAll('dialog')].some(d=>d.open)||!!(o.ban&&o.ban());
  const di=(b,t)=>{const ds=hangs(),i=ds.indexOf(t);if(i<0){den(ds.find(x=>x.dataset.khoa===khoa)||ds[0]);return}den(ds[Math.max(0,Math.min(ds.length-1,i+b))])};
  const lam=k=>{if(chan())return false;const a=dang(),t=hangCua(a);if(k==='xep'){o.xep();return true}
    if(k==='xuong'||k==='len'){di(k==='xuong'?1:-1,t);return true}if(k==='mo'){const r=t||hangs().find(x=>x.dataset.khoa===khoa);if(r){o.mo(r);return true}}return false};
  o.bang.addEventListener('focusin',e=>{const t=hangCua(e.target);if(t)dat(t)});
  o.bang.addEventListener('focusout',e=>{const r=e.relatedTarget;if(r&&o.bang.contains(r))return;setTimeout(()=>{if(!o.bang.contains(dang())&&o.roi)o.roi()},0)});
  document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;const a=dang();if(go(a)||chan())return;const t=hangCua(a);
    if((e.key==='ArrowDown'||e.key==='ArrowUp')&&t){e.preventDefault();di(e.key==='ArrowDown'?1:-1,t)}
    else if(e.key==='Enter'&&t&&a===t){e.preventDefault();o.mo(t)}
    else if(e.key==='s'&&!e.shiftKey){e.preventDefault();o.xep()}});
  // Bảng lệnh của Khung chạy phím này qua jigPhimBang (lệnh Next Row… trong LENH)
  window.jigPhimBang=lam;
  return{trong:()=>o.bang.contains(dang()),truoc:()=>{const t=hangCua(dang());return{khoa:t?t.dataset.khoa:khoa,trong:!!t||o.bang.contains(dang())}},
    sau:x=>{if(o.goi)o.goi.hidden=o.an()||!hangs().length;const ds=hangs();if(!ds.length)return;const k=(x&&x.khoa)||khoa,t=ds.find(r=>r.dataset.khoa===k);dat(t||ds[0]);if(x&&x.trong&&!o.bang.contains(dang()))(t||ds[0]).focus()}}};
// FR-101 (decision 23/11): separate PROD session for DevOps. The bridge keeps it in memory only (GET /phien-prod); this page shows and locks.
// Chip «PROD session · n min left» in the Project row (10 min or less: yellow with renew). Ended or never signed in: every primary or danger
// button next to a code box (input[data-ma]) on PROD (env bar on PROD, data-env, or a visible .dai-prod band) is disabled, typed text stays,
// and a line says why with Sign in to PROD…. The bridge refuses too (can_phien_prod): the same button goes next to its refusal text.
// After sign-in the dialog stays open and the PROD box gets focus. Setup tick: return to the lowest env after 15 min idle on PROD.
const PP={co:false,da:false,den:0,con_phut:0,vai_ops:false,dang:false,loi:'',ve_thap:false,nghi_phut:15,luc:''};let ppHen=0,ppT=null;window.PP=PP;
const PP_HET='PROD session ended. Sign in again to continue.',PP_CAN='Production needs its own sign-in. Use Sign in to PROD…';
const ppCo=()=>PP.co&&PP.den*1000>Date.now();
const ppCon=()=>ppCo()?Math.max(1,Math.ceil((PP.den*1000-Date.now())/60000)):0;
const ppLaProd=c=>{try{if(window.envDang&&/^prod$/i.test(window.envDang()))return true}catch(e){}const d=c.dataset&&c.dataset.env;if(d)return /^prod/i.test(d);const b=c.querySelector('.dai-prod');return !!(b&&!b.hidden)};
const ppKhung=()=>{const ds=[];document.querySelectorAll('input[data-ma]').forEach(o=>{const c=o.closest('form,.j-hoi,.j-the')||o.parentNode;if(c&&!ds.includes(c))ds.push(c)});return ds};
const ppChu=()=>PP.dang?'Signing in to PROD… Approve it in your browser.':PP.loi&&!ppCo()?PP.loi:PP.da?PP_HET:PP_CAN;
const ppDong=()=>{const m=el('div',null,'j-bao j-bao--nang pp-bao'),b=el('button','Sign in to PROD…','j-nut j-nut--phu');m.setAttribute('role','status');b.type='button';b.setAttribute('data-khong-tid','');b.onclick=()=>window.ppDangNhap(b);m.append(el('span',ppChu()),' ',b);return m};
const ppChip=()=>{const nh=$('#du-an-tabs')||$('.nav.ws-cum');let c=$('#pp-chip');const kn=nh&&nh.querySelector('.j-kn');if(!nh||!PP.vai_ops||!ppCo()){if(c){c.remove();if(kn)kn.style.marginLeft=''}return}
  if(!c){c=el('button',null,'j-hieu');c.id='pp-chip';c.type='button';c.style.cssText='border:0;cursor:pointer;align-self:center;margin-left:auto;flex:none';if(kn){nh.insertBefore(c,kn);kn.style.marginLeft='var(--k-3)'}else nh.append(c)}
  const n=ppCon(),gan=n<=10;c.className='j-hieu '+(gan?'j-hieu--vua':'j-hieu--nang');c.textContent='PROD session · '+n+' min left'+(gan?' · renew':'');
  c.title='Separate PROD sign-in until '+PP.luc+'. Writes to PROD lock when it ends.'+(gan?' Press to renew.':'');c.onclick=()=>{if(gan)return window.ppDangNhap(c);try{window.top.chuyen('cai-dat');window.top.document.querySelector('#cd-khung iframe').contentWindow.moO('c-prod')}catch(e){}}};
// The 30 s tick runs only while a DevOps session counts down (the idle return has its own tick, AC-372).
let ppTik=0;const ppNhip=()=>{const can=PP.vai_ops&&ppCo();if(can&&!ppTik)ppTik=setInterval(()=>window.ppVe(),30000);else if(!can&&ppTik){clearInterval(ppTik);ppTik=0}};
window.ppVe=()=>{const co=ppCo();if(PP.co&&!co){PP.co=false;PP.da=true}if(co&&ppT){if(ppT.dong)ppT.dong();ppT=null}
  ppKhung().forEach(c=>{const khoa=PP.vai_ops&&!co&&ppLaProd(c);let doi=false;c.querySelectorAll('.j-nut--chinh,.j-nut--nguy').forEach(b=>{if(khoa){if(!b.dataset.ppKhoa){b.dataset.ppKhoa='1';b.dataset.ppTruoc=b.disabled?'1':''}b.disabled=true}else if(b.dataset.ppKhoa){const t=b.dataset.ppTruoc;delete b.dataset.ppKhoa;delete b.dataset.ppTruoc;b.disabled=!!t;doi=true}});
    let m=c.querySelector('.pp-bao');if(khoa){if(!m){m=ppDong();c.prepend(m)}m.firstChild.textContent=ppChu();m.lastChild.disabled=!!PP.dang}else if(m)m.remove();
    if(doi)c.querySelectorAll('input').forEach(i=>i.dispatchEvent(new Event('input')))});
  ppChip();ppNhip();clearTimeout(ppHen);if(co)ppHen=setTimeout(window.ppVe,Math.max(1000,Math.min(60000,PP.den*1000-Date.now()+500)));try{window.jigVePhien&&window.jigVePhien()}catch(e){}};
window.ppLay=async()=>{let k;try{k=await lay('/phien-prod')}catch(e){return PP}if(k&&'co' in k)Object.assign(PP,k);window.ppVe();return PP};
const ppKhap=()=>{let ws=[];try{ws=[...window.top.document.querySelectorAll('iframe')].map(f=>f.contentWindow)}catch(e){}ws.filter(w=>w!==window).forEach(w=>{try{if(w.ppLay)w.ppLay()}catch(e){}});try{if(window.top!==window&&window.top.docKetNoi)window.top.docKetNoi()}catch(e){}};
// Sign in to PROD…, renew (chip), command palette: one bridge step (AWS SSO prod role, Jenkins PROD, Argo PROD). Returns true when the session is open.
window.ppDangNhap=async nut=>{const c=nut&&nut.closest?nut.closest('form,.j-hoi,.j-the'):null;let k;try{k=await(await fetch('/phien-prod/dang-nhap',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()}catch(e){k={loi:'Jig cannot be reached.'}}
  if(k.loi){PP.loi=k.loi;window.ppVe();const m=c&&c.querySelector('.pp-bao');if(m)m.firstChild.textContent=k.loi;else try{window.top.baoNho(k.loi)}catch(e){}return false}
  PP.dang=true;PP.loi='';window.ppVe();for(let i=0;i<400;i++){if(i)await new Promise(r=>setTimeout(r,1500));try{Object.assign(PP,await lay('/phien-prod'))}catch(e){}if(!PP.dang)break}
  window.ppVe();ppKhap();if(!ppCo())return false;try{if(window.top!==window&&window.top.baoNho)window.top.baoNho('Signed in to PROD until '+PP.luc+'. Every PROD write still asks you to type PROD.')}catch(e){}
  const o=c&&[...c.querySelectorAll('input')].find(x=>!x.hasAttribute('data-ma')&&!/^(checkbox|radio|password|hidden)$/.test(x.getAttribute('type')||'text')&&!x.hidden);
  if(o)o.focus();return true};
window.ppDangXuat=async()=>{let k;try{k=await(await fetch('/phien-prod/dang-xuat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()}catch(e){k={loi:'Jig cannot be reached.'}}if(!k.loi)Object.assign(PP,k);window.ppVe();ppKhap();return !k.loi};
// AC-329 (FR-218): a Midnight page (window.JIG) that shows the refusal nowhere gets one error toast with Sign in to PROD…; while it is up, later refusals add none.
const ppToast=t=>{const J=window.JIG;if(!J||!J.toast||PP.dang||ppT&&ppT.isConnected)return;const e=J.esc||(s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'));
  ppT=J.toast(e(t),'err',{action:{label:'Sign in to PROD…',onClick:()=>window.ppDangNhap(null)}})};
const ppTuChoi=t=>{window.ppVe();if(!t)return;const n=[...document.querySelectorAll('p,div,span,li,td,dd')].filter(x=>!x.classList.contains('pp-bao')&&!x.closest('.toasts,.toast')&&x.textContent.includes(t)).pop();if(!n)return ppToast(t);if(n.querySelector('.pp-bao')||n.closest('.pp-bao'))return;const s=n.nextElementSibling;if(s&&s.classList.contains('pp-nut'))return;
  const b=el('button','Sign in to PROD…','j-nut j-nut--phu pp-nut');b.type='button';b.setAttribute('data-khong-tid','');b.onclick=async()=>{if(await window.ppDangNhap(b))b.remove()};n.after(b)};
{const goc=window.fetch;if(goc)window.fetch=async(u,o)=>{const r=await goc(u,o);if(o&&o.method==='POST'&&!String(u).startsWith('/phien-prod')&&r&&r.clone)r.clone().json().then(k=>{if(k&&k.can_phien_prod){PP.da=PP.da||k.loi===PP_HET;PP.co=false;setTimeout(()=>ppTuChoi(k.loi),0)}}).catch(()=>{});return r}}
const ppChan=e=>{const t=e.type==='submit'?e.submitter||(e.target.querySelector&&e.target.querySelector('[data-pp-khoa]')):e.target&&e.target.closest&&e.target.closest('button');if(!t||!t.dataset||!t.dataset.ppKhoa)return;e.preventDefault();e.stopImmediatePropagation();window.ppVe()};
document.addEventListener('click',ppChan,true);document.addEventListener('submit',ppChan,true);document.addEventListener('input',()=>{if(PP.vai_ops&&!ppCo())setTimeout(window.ppVe,0)},true);
// AC-372 (FR-234): back to the lowest env after N min with no input on PROD (default on, 15 min: GET /setup/nghi {ve_thap, nghi_phut}).
// Idle is per window: the shell keeps one mark (jigThaoTac, jigNghiMoc), so typing in any tool of the window counts; busy in any tool (jigBan) counts as input (AC-330).
// Only the tool on screen acts. One minute before, a toast with Stay on PROD. Without a shell (page opened alone) the page keeps its own mark and reads the setting itself.
const ppDangXem=()=>{try{if(window.top===window)return true;const f=window.top.document.querySelector('section.man.dang iframe');return !f||f.contentWindow===window}catch(e){return true}};
let ngMoc=Date.now(),ngCfg=null,ngLuc=0,ngT=null,ngCanh=null;
const ngTop=()=>{try{const t=window.top;return t&&t!==window&&typeof t.jigThaoTac==='function'?t:null}catch(e){return null}};
const ngThao=()=>{ngMoc=Date.now();const t=ngTop();if(t)try{t.jigThaoTac()}catch(e){}};
const ngMocDoc=()=>{const t=ngTop();if(t)try{const m=t.jigNghiMoc();if(typeof m==='number')return m}catch(e){}return ngMoc};
const ngCfgSua=k=>k&&typeof k.ve_thap==='boolean'&&Number.isInteger(k.nghi_phut)&&k.nghi_phut>0?{bat:k.ve_thap,phut:k.nghi_phut}:null;
const ngCfgDoc=()=>{const t=ngTop();if(t)try{const c=t.jigNghiCfg();if(c&&typeof c.bat==='boolean'&&c.phut>0)return c}catch(e){}
  if(!t&&Date.now()-ngLuc>60000){ngLuc=Date.now();lay('/setup/nghi').then(k=>{ngCfg=ngCfgSua(k)||ngCfg}).catch(()=>{})}return ngCfg||{bat:true,phut:15}};
const ngBan=()=>{const t=ngTop();if(t&&typeof t.jigBan==='function')try{return !!t.jigBan()}catch(e){}let b='';try{b=window.jigDangDo&&window.jigDangDo()||''}catch(e){}return !!b};
const ngTat=()=>{if(ngT&&ngT.dong)ngT.dong();ngT=null;ngCanh=null};
window.nghiKiem=()=>{if(!window.envDs||!window.chonEnvTay||!ppDangXem())return false;let e='';try{e=window.envDang()}catch(x){return false}
  if(!/^prod$/i.test(e)){ngTat();return false}const c=ngCfgDoc();if(!c.bat){ngTat();return false}
  if(ngBan()){ngThao();ngTat();return false}
  const moc=ngMocDoc(),r=Date.now()-moc,t=window.envDs().find(x=>!/^prod$/i.test(x));if(!t){ngTat();return false}
  if(r<c.phut*60000){if(c.phut<2||r<(c.phut-1)*60000){ngTat();return false}if(ngCanh===moc)return false;ngTat();ngCanh=moc;const m='No activity on PROD for '+(c.phut-1)+' min. Jig switches back to '+t.toUpperCase()+' in 1 min.',J=window.JIG;
    if(J&&J.toast){const es=J.esc||(s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';'));ngT=J.toast(es(m),'warn',{action:{label:'Stay on PROD',onClick:()=>{ngThao();ngT=null;ngCanh=null}},ms:0})}
    else try{window.top.baoNho(m+' Press any key to stay on PROD.')}catch(x){}return false}
  if(!window.chonEnvTay(t))return false;ngTat();ngThao();try{window.top.baoNho('Back to '+t.toUpperCase()+' after '+c.phut+' min idle on PROD.')}catch(x){}return true};
['keydown','pointerdown','input','wheel'].forEach(t=>document.addEventListener(t,ngThao,true));
// The 30 s tick lives in the shell (shell.html AC-372): it calls nghiKiem of the tool on screen. A page opened outside the shell has no tick.
window.ppLay();addEventListener('focus',()=>window.ppLay());
// ── FR-135, FR-136 (hop-dong §9): read many projects into one list, write to one project at a time. Nothing here runs until a page calls it;
// with no workspace gopDs() is null and every page works as before (SM-WC1). ──
const ENV_THU=['DEV','SIT','PT','QA','UAT','STAGING','PREPROD','PROD'];
let GOP_TT=null,GOP_CHO=null,gopDoc1=false;const GOP_LUOT={};
// Status of the app (workspaces, projects). Kept; lai reads again, one read at a time. A failed read keeps what was known and is tried again next time.
const gopTai=lai=>{if(GOP_CHO&&(gopDoc1||!lai))return GOP_CHO;gopDoc1=true;const p=GOP_CHO=(async()=>{const cu=GOP_TT;try{const k=await lay('/cai-dat/trang-thai');if(!k||k.loi)GOP_CHO=null;else if(GOP_TT===cu)GOP_TT=k}catch(e){GOP_CHO=null}gopDoc1=false;return GOP_TT})();return p};
const gopWs=()=>{const w=GOP_TT&&GOP_TT.ws;return w&&Array.isArray(w.ds)&&w.ds.length&&w.dang?w:null};
const gopDa=()=>(GOP_TT&&GOP_TT.du_an_ds)||[];
const gopDs=()=>{const w=gopWs(),ds=w?gopDa().filter(p=>(w.dang.du_an||[]).includes(p.ma)).map(p=>({ma:p.ma,ten:p.ten,envs:p.envs||[]})):[];return ds.length>1?ds:null};
const daTrang=()=>window.JIG_DU_AN||((GOP_TT&&GOP_TT.du_an)||{}).ma||'';
const daTen=ma=>(gopDa().find(p=>p.ma===ma)||{ten:ma}).ten;
// Project of a row in a list that is not merged: the project of the page once workspaces exist, else empty (the fetch wrapper of chung.js adds its header).
const daDong=()=>gopWs()?daTrang():'';
const daDau=ma=>(ma?{'X-Jig-Project':ma}:{});
// t (AC-470): a task of JIG.task; when given, the call carries tac_vu and the fetch wrapper above hands it to t.fetch (X-Jig-Task, signal, cancel result).
const layDa=async(ma,duong,t)=>(await fetch(duong,{cache:'no-store',...(ma?{headers:daDau(ma)}:{}),...(t?{tac_vu:t}:{})})).json();
const guiDa=async(ma,duong,than,t)=>(await fetch(duong,{method:'POST',headers:{'Content-Type':'application/json',...daDau(ma)},body:JSON.stringify(than),...(t?{tac_vu:t}:{})})).json();
// Reads `duong` (text, or (ma)=>text) once per project, at most four at a time. A newer call with the same khoa makes this one return null.
const gopDoc=async(duong,{du_an,khoa})=>{const k=khoa||String(duong),luot=GOP_LUOT[k]=(GOP_LUOT[k]||0)+1,con=()=>GOP_LUOT[k]===luot,cho=[...du_an],ra={};
  const tho=async()=>{while(cho.length&&con()){const ma=cho.shift();let d=null,l='';try{d=await layDa(ma,typeof duong==='function'?duong(ma):duong)}catch(e){l='Jig cannot be reached.'}
    if(d&&typeof d==='object'){const x=d.loi;l=Array.isArray(x)?(x.length?x:''):x||''}else if(!l)l='Jig could not read the answer.';ra[ma]={ok:!l,du_lieu:d,loi:l}}};
  await Promise.all(Array.from({length:Math.min(4,cho.length)},tho));return con()?ra:null};
const envGop=ds=>{const co=new Set(ds.flatMap(p=>(p.envs||[]).map(e=>String(e).toUpperCase())));return[...ENV_THU.filter(e=>co.has(e)),...[...co].filter(e=>!ENV_THU.includes(e)).sort()]};
// The dot is decoration: the project is always written out. Same seven colors as workspaces (ui/token.css).
// L-05: the color belongs to the project (du_an_ds[].mau, kept in du-an.json), not to its position; an older bridge without mau falls back to position.
const mauDa=ma=>{const ds=gopDa(),i=ds.findIndex(p=>p.ma===ma),m=i<0?0:ds[i].mau;return i<0?0:Number.isInteger(m)&&m>=1&&m<=7?m:i%7+1};
const nhanDa=ma=>{const n=el('span',null,'da'),c=el('span'),i=mauDa(ma);n.style.cssText='display:inline-flex;align-items:center;gap:var(--k-2);font-weight:600;white-space:nowrap';c.className='da-cham';c.style.background=i?'var(--ws-'+i+')':'var(--muted)';c.setAttribute('aria-hidden','true');n.dataset.da=ma;n.append(c,el('span',daTen(ma)));return n};
const noiVa=ds=>ds.length<2?ds.join(''):ds.slice(0,-1).join(', ')+' and '+ds[ds.length-1];
const motDa=ds=>[...new Set(ds.map(m=>m.du_an||''))];
const chuMotDa=ds=>{const k=motDa(ds);return k.length<2?'':'Pick items from one project. You ticked '+noiVa(k.map(daTen))+'.'};
// First line of a confirm box: which project this writes to. Only once workspaces exist.
// L-03: the project label uses body size and ink colour; a box with an env adds " · env" to the line (prototype: Project: ClassForMe · UAT).
const hopDa=(hop,ma,env)=>{const cu=hop.querySelector('.hop-da');if(cu)cu.remove();if(!gopWs())return;const p=el('p','Project: ','goi hop-da'),n=nhanDa(ma||daTrang());p.style.lineHeight='1.4';n.style.fontSize='var(--co-than)';n.style.color='var(--ink)';n.style.lineHeight='1.4';n.style.margin='-2px 0 -1px';p.append(n);if(env)p.append(' · '+env);hop.prepend(p)};
const segDa=(hop,ten,ds,chon,bam)=>{const s=el('div',null,'seg j-seg');s.style.height='auto';s.setAttribute('role','group');s.setAttribute('aria-label',ten);ds.forEach(([ma,chu])=>{const b=el('button',chu);b.type='button';b.dataset.da=ma;b.setAttribute('aria-pressed',String(ma===chon));b.onclick=()=>bam(ma,b,s);s.append(b)});hop.append(s);return s};
// Filter bar of a merged list. ma() is the chosen project or '' for all; ve() redraws it (also drops a project that left the workspace).
const locDa=(hop,ve)=>{let ma='',cu='';const o={ma:()=>ma,dat:m=>{ma=m;o.ve()},ve:()=>{const ds=gopDs();hop.hidden=!ds;if(!ds){ma=cu='';hop.replaceChildren();return}if(ma&&!ds.some(p=>p.ma===ma))ma='';const k=JSON.stringify(ds.map(p=>[p.ma,p.ten]));
  if(k!==cu){cu=k;hop.replaceChildren();segDa(hop,'Show projects',[['','All'],...ds.map(p=>[p.ma,p.ten])],ma,m=>{if(m===ma)return;ma=m;o.ve();ve(ma)})}hop.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.da===ma)))}};o.ve();return o};
// Project bar of a screen that is not merged: it switches the project of this window (the shell asks about unsaved work).
// L-24: one look on Trigger, Tags, Secrets and API (prototype P:253): .thanh-da in ui/trang.css, right under the row of sections, full width.
const chonDa=hop=>{const ds=gopDs();hop.hidden=!ds;hop.classList.add('thanh-da');hop.replaceChildren();if(!ds)return;hop.append(el('span','Project','goi'));
  segDa(hop,'Project',ds.map(p=>[p.ma,p.ten]),daTrang(),async(ma,b,s)=>{if(ma===daTrang())return;const ns=[...s.querySelectorAll('button')];ns.forEach(n=>{n.disabled=true});try{await doiDuAn(ma,hop)}catch(e){}ns.forEach(n=>{n.disabled=false})});hop.append(el('span','Writes go to one project at a time.','goi'))};
// L-21, L-22: on a merged screen the batch button sits in a row under the table, on the left, always shown; the Pick sentence follows it (prototype). Not merged: the button goes back to the title row as in 1.17.
const hangDuoi=(id,g,bang,moi,ds,an)=>{let h=document.getElementById(id);ds=ds.filter(Boolean);if(g){if(!h){h=el('div',null,'hang');h.id=id}if(h.previousElementSibling!==bang)bang.after(h);ds.forEach(n=>{if(n.tagName!=='BUTTON')n.style.lineHeight='1.4'});h.append(...ds);h.hidden=!!an;return}if(!h)return;[...ds].reverse().forEach(n=>{if(n.tagName==='BUTTON')moi.before(n);else{n.style.lineHeight='';bang.before(n)}});h.remove()};
const cotDa=(tr,co)=>{const cu=tr.querySelector('.cot-da');if(co&&!cu){const th=el('th','Project','cot-da');tr.insertBefore(th,tr.querySelectorAll('th')[1])}else if(!co&&cu)cu.remove()};
// FR-169: the Midnight module ui/jig.js reads the env remembered per workspace and writes the env the user picks through these, same rules as 1.22 (never opens on PROD by itself)
window.JIG_CU={envNho,envGhi,lay};
