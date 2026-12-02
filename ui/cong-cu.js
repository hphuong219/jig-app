// FR-126: shared by Waiting, Jenkins, Git and Argo (each is its own page): repos of the project, POST, error sentences, role, requests, secrets on a target env.
const ENV=__ENV__,REPO=__REPO__,KHONG_REF=['DEV','SIT'],E0=ENV[0],E1=ENV[1],GOI={SIT:'Builds HEAD main. No gate, no approve step. Takes no ref.',PT:'Ref optional, empty = HEAD main. Gate: sha SUCCESS or UNSTABLE on SIT. Auto-approved after trigger.',UAT:'rc-tag required for each selected repo. Gate: sha SUCCESS or UNSTABLE on SIT. Not auto-approved: a lead approves it.',PREPROD:'rc-tag required for each selected repo. Gate: rc-tag SUCCESS or UNSTABLE on UAT. Not auto-approved: a lead approves it.'},NHOM=Object.fromEntries([...new Set(Object.values(REPO))].sort().map(n=>[n,({boundaries:'Boundaries and BFF',experiences:'Web'})[n]||n||'Repos']));
const veRepo=(hop,ph)=>Object.keys(NHOM).forEach(n=>{hop.append(el('div',NHOM[n],'nhom'));
  Object.keys(REPO).filter(r=>REPO[r]===n).sort().forEach(r=>{const d=el('div',null,'dong');d.innerHTML=`<label><input type="checkbox" value="${r}">${r}</label><input class="j-o j-o--mono" type="text" aria-label="Ref for ${r}" placeholder="${ph}" spellcheck="false" autocomplete="off">`;hop.append(d)})});
const nhanh=(bar,ds,dem)=>{const cap=()=>{$(dem).textContent=ds().filter(c=>c.checked).length+' / '+ds().length};
  [['All',()=>true],...Object.keys(NHOM).filter(()=>Object.keys(NHOM).length>1).map(n=>[({boundaries:'Boundary',experiences:'Web'})[n]||n,c=>REPO[c.value]===n]),['Clear',()=>false]].forEach(([t,f])=>{const b=el('button',t,'phu j-nut j-nut--phu');b.type='button';b.onclick=()=>{ds().forEach(c=>{c.checked=f(c)});cap()};$(bar).append(b)});
  ds().forEach(c=>{c.onchange=cap});cap();return cap};
const gui=async(duong,than)=>{const r=await fetch(duong,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(than)});return r.json()};
const docCu=(cau,k)=>cau+' '+k.loi+' '+(k.doc_luc?'Last successful read at '+k.doc_luc+'.':'No successful read yet.');
const moLink=(o,url,chu)=>{if(!url)return;const a=el('a',chu);a.href=url;a.target='_blank';a.rel='noopener';o.append(' ',a)};
// FR-121: Select all you can approve in Builds awaiting approval and Open merge requests. Three states (none, some, all): some selects all,
// all clears all. Only items you can approve: build with a passed gate, not PROD (PROD is always picked one by one, FR-101); MR not draft, not approved yet, approvable.
// At most 20 (APPROVE_MAX). The confirm box still lists each item and still asks for the code. A build whose target env misses a secret (Secrets matrix) is picked one by one too.
const HET_MAX=20,laProd=e=>/^prod/i.test(e||'');
const lamChonHet=(o)=>{const x=$('#'+o.ten+'-het'),cap=()=>o.ds().filter(o.duoc).slice(0,HET_MAX);
  const ve=()=>{const c=cap(),n=c.filter(m=>o.tick.has(o.khoa(m))).length;$('#'+o.ten+'-het-hang').hidden=!c.length;$('#'+o.ten+'-het-chu').textContent='Select all you can approve ('+c.length+')';x.checked=!!c.length&&n===c.length;x.indeterminate=n>0&&n<c.length;x.setAttribute('aria-checked',x.indeterminate?'mixed':String(x.checked))};
  const bam=()=>{const c=cap();if(!c.length)return;const het=c.every(m=>o.tick.has(o.khoa(m)));if(het)o.tick.clear();else c.forEach(m=>o.tick.add(o.khoa(m)));[...document.querySelectorAll(o.bang+' input')].filter(i=>i.dataset.khoa).forEach(i=>{i.checked=o.tick.has(i.dataset.khoa)});o.sau()};
  x.onchange=bam;return{ve,bam}};
// FR-120, FR-101: role and open requests, read by each page when it opens.
let VAI_J=null,YC_J=[];
// FR-173: không còn vai khoá PROD; ghi PROD cần phiên PROD (ui/chung.js PP)
const khoaPJ=()=>false;
// Prototype 20/11 (P:714-748): Secrets on ENV in the build approve box, read from the Secrets Overview matrix (/sm/ma-tran: latest Compare with code
// of each env). Only key names, never values. Not compared yet = not checked, never a tick. A build whose env misses a secret is picked one by one.
// FR-135: MT is the matrix of the page project; in a merged list MT_DA keeps one per project, because repo names repeat.
let MT=null;const MT_DA={},mtCua=b=>b.du_an&&b.du_an in MT_DA?MT_DA[b.du_an]:b.du_an&&gopWs()&&b.du_an!==daTrang()?null:MT;
const mtDoc=async()=>{await gopTai();const g=gopDs();if(g){const kq=await gopDoc('/sm/ma-tran',{du_an:g.map(p=>p.ma),khoa:'ma-tran'});if(kq)g.forEach(p=>{MT_DA[p.ma]=kq[p.ma].ok?kq[p.ma].du_lieu:null})}else{Object.keys(MT_DA).forEach(m=>delete MT_DA[m]);try{MT=await lay('/sm/ma-tran')}catch(e){MT=null}}};
const SEC_FIX=['bat_buoc_thieu','gia_tri_sai','mac_dinh_local'];
const secO=b=>{const m=mtCua(b),h=m&&(m.hang||[]).find(x=>x.service===b.repo);return h&&h.o?h.o[String(b.env||'').toLowerCase()]||null:null};
const secKhong=o=>!o||(o.ds||[]).some(d=>d.nhom==='khong_doc');
const secKey=b=>{const o=secO(b);return secKhong(o)?[]:(o.ds||[]).filter(d=>SEC_FIX.includes(d.nhom)).map(d=>d.bien)};
const secThieu=b=>{const o=secO(b);return !secKhong(o)&&o.loi>0};
const kqLo=(hop,kq,mr,da)=>{const u=el('ul',null,'kq-lo');u.append(...kq.map(x=>{const li=el('li'),ro=x.kieu==='khong_ro';li.append(el('span',x.loi?(ro?'? Result unknown':'✗ Not sent'):'✓ Approved'+(mr?', not merged':''),x.loi?'kq-sai':'kq-ok'),el('span',x.ten),...(x.loi?[el('span',x.loi,'goi')]:[]));if(ro)moLink(li,x.url,'Open');return li}));
  const d=el('button','Done','j-nut j-nut--chinh');d.type='button';d.onclick=()=>{hop.hidden=true;hop.replaceChildren();const f=hop.parentNode&&hop.parentNode.querySelector('input[data-khoa]');if(f)f.focus()};hop.replaceChildren(el('h3','Batch result'),u,el('p','Each item is checked on its own. One failure does not stop the others. All results are in Activity.','goi'),d);hopDa(hop,da);hop.hidden=false;d.focus()};
// Requests (FR-120, PRD 3b): copied, not sent yet + I sent it; request sent + Mark Done / Mark Abort; then done or aborted. One REQ per build or per missing key.
const YC_CHU={chep:m=>'copied '+m+', not sent yet',gui:m=>'request sent '+m,xong:m=>m+' done',huy:m=>m+' aborted'};
// FR-135: merged, each project is read with its own header. A REQ of a build has no project of its own (any project sees it); a REQ of a key belongs to one.
// FR-173: không còn Copy request for DevOps (/yeu-cau đã gỡ khỏi cầu)
const ycDoc=async()=>{YC_J=[]};
const ycTim=x=>{const ds=YC_J.filter(y=>y.tt!=='moi'&&(!y.du_an||!x.du_an||y.du_an===x.du_an));return ds.find(y=>y.khoa==='build|'+x.url)||ds.find(y=>y.khoa==='sm|'+x.repo+'|'+String(x.env||'').toLowerCase())||null};
// FR-173: không còn yêu cầu DevOps (REQ); hàm giữ tên vì trang 1.22 còn gọi, không vẽ gì
const ycKhoi=()=>null;
// Same path as Fix in Setup of the Connections box (FR-104): show Setup, then its moO(id) scrolls to the service and focuses the first field.
const moSetupO=id=>{top.location.hash='cai-dat';setTimeout(()=>{try{top.document.querySelector('#cd-khung iframe').contentWindow.moO(id)}catch(e){}},0)};
let TEN_DA='';(async()=>{const k=await gopTai();TEN_DA=((k&&k.du_an)||{}).ten||''})();
const tenDaCua=b=>(gopWs()&&b.du_an?daTen(b.du_an):TEN_DA);
// An item opened from Waiting in another project: the page is reloaded after the switch, so it picks the item up here (only if it is fresh).
const mucCho=loai=>{let x=null;try{x=JSON.parse(sessionStorage.getItem('jig-mo-muc')||'null');if(x&&x.loai!==loai&&loai)return null;if(x&&(loai||Date.now()-(x.t||0)>30000))sessionStorage.removeItem('jig-mo-muc');if(x&&Date.now()-(x.t||0)>30000)x=null}catch(e){x=null}return x};
const moMucCho=async loai=>{const x=mucCho(loai);if(!x)return;const l=await window.moMuc(x);if(l)try{top.baoCho&&top.baoCho(l)}catch(e){}};
