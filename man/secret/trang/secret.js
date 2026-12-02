__CHUNG__
let ma=null,env=null;
$('#env').innerHTML=__ENV__.map(e=>`<option>${e}</option>`).join('');lamSeg($('#env'),$('#env-seg'));
// PRD Jig Midnight FR-171: cầu đòi gõ tên env ở PREPROD, PROD (can_go_env) cho /sm/luu, /sm/xoa, /sm/them-thieu, /sm/bo-qua. Trang này mở trong ngăn kéo của màn Secrets mới:
// hỏi bằng JIG.confirm của màn đó (Type <ENV> to confirm) rồi gửi lại với xac_nhan; cầu từ chối trước khi chạy nên gửi lại không làm gì hai lần.
// Gửi thẳng trong hàm gửi, một lời gọi fetch (tests/duong_ghi.test.cjs đọc được đường); gặp can_go_env thì hỏi gõ env ở màn mẹ rồi gửi lại một lần với xac_nhan
const gui=async(d,t)=>{for(let lan=0;;lan++){const r=await(await fetch(d,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(t)})).json();
  if(lan||!r||!r.can_go_env||!t||t.xac_nhan)return r;const E=String(r.can_go_env);let J=null;try{J=parent!==window&&parent.JIG}catch(e){}
  if(!J||!J.confirm||!await J.confirm({title:'Confirm on '+E,danger:true,confirm:'Continue',typeToConfirm:E,body:'<p>This change is for <b>'+E+'</b>.</p>'}))return r;t={...t,xac_nhan:E}}};
const bao=(i,c,t)=>{$(i).className='bao '+c;$(i).textContent=t};
const hop=()=>[...document.querySelectorAll('#bang input')];
const locBang=(o,bang,giu)=>{const dem=$('#'+o.id+'-dem'),ap=()=>{const q=o.value.trim().toLowerCase();let n=0,tong=0,an=false;[...document.querySelectorAll(bang+' tbody tr')].forEach(t=>{if(t.querySelector(':scope>td.ct')){t.style.display=an?'none':'';return}tong++;an=!!q&&!t.textContent.toLowerCase().includes(q);t.style.display=an?'none':'';if(!an)n++});dem.textContent=q?n+' of '+tong+' shown'+(giu&&n<tong?'. Hidden rows keep their tick.':''):''};
  o.oninput=ap;o.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();if(e.key==='Escape'&&o.value){e.preventDefault();e.stopPropagation();o.value='';ap()}};new MutationObserver(ap).observe($(bang+' tbody'),{childList:true})};
locBang($('#bang-tim'),'#bang',true);locBang($('#dc-tim'),'#dc');locBang($('#dy-tim'),'#dy-bang',true);
const kiem=()=>{$('#xn-nut').disabled=$('#xn-o').value!==env||!hop().some(c=>c.checked)||(env==='prod'&&!coMa('#xn-ma'))};
$('#f1').onsubmit=async e=>{e.preventDefault();ma=null;$('#f3').hidden=true;$('#f2').hidden=true;$('#b2').hidden=false;$('#log').textContent='';bao('#bao','','Finding profiles…');$('#do').disabled=true;
  try{const k=await gui('/sm/do',{env:$('#env').value});$('#log').textContent=k.log||'';
    if(!k.profile||!k.profile.length){bao('#bao','nang',k.loi||'No signed-in profile has secrets for this environment. Sign in to AWS in Setup, then find profiles again.');return}
    $('#profile').replaceChildren(...k.profile.map(p=>{const o=document.createElement('option');o.textContent=p;return o}));bao('#bao','ok','Confirm the profile below is the right account for this environment, then build the list.');$('#f2').hidden=false;
  }catch(x){bao('#bao','nang','Cannot reach the bridge: '+x)}finally{$('#do').disabled=false}};
$('#f2').onsubmit=async e=>{e.preventDefault();ma=null;$('#f3').hidden=true;bao('#bao','','Building the key list…');$('#lap').disabled=true;
  try{const k=await gui('/sm/lap',{env:$('#env').value,profile:$('#profile').value});if(k.loi){$('#log').textContent=k.log||'';bao('#bao','nang',k.loi);return}
    ma=k.ma;env=k.env;bao('#bao','ok','List below. No values read yet.');
    $('#bang tbody').replaceChildren(...k.muc.map(m=>{const r=document.createElement('tr'),c=document.createElement('td'),h=document.createElement('input');h.type='checkbox';h.checked=m.chon;h.value=m.key;h.style.width='auto';h.setAttribute('aria-label',m.key);h.onchange=kiem;c.append(h);r.append(c);[m.key,m.loai,m.service,m.khop,m.co_value?'yes':'NO'].forEach(t=>{const d=document.createElement('td');d.textContent=t;r.append(d)});return r}));
    $('#log3').textContent=k.log;bao('#bao3',k.env==='prod'?'nang':'ok',`Account ${k.account} · profile ${k.profile} · keys: ${k.muc.length}. Keys matched only by tag start unchecked. `+k.chu_y);
    $('#xn-nhan').textContent=`Type ${k.env} to fetch the checked keys. Real secrets will be written to ${k.dich}. The list expires in 10 minutes.`+(k.env==='prod'?' PROD: you type the environment name every time, and the confirmation code is asked like any other write.':'');$('#xn-o').value='';$('#xn-ma').value='';$('#xn-ma-nhan').hidden=k.env!=='prod';maCan('#xn-ma',k.env==='prod');kiem();$('#f3').hidden=false;
  }catch(x){bao('#bao','nang','Cannot reach the bridge: '+x)}finally{$('#lap').disabled=false}};
$('#xn-o').oninput=kiem;$('#xn-ma').oninput=kiem;
$('#f3').onsubmit=async e=>{e.preventDefault();const fe=env;$('#xn-nut').disabled=true;bao('#bao3','','Fetching…');
  const r=await gui('/sm/fetch',{ma,xac_nhan:$('#xn-o').value,bo:hop().filter(c=>!c.checked).map(c=>c.value),ma_xn:$('#xn-ma').value});$('#xn-ma').value='';if(r.giu){bao('#bao3','nang',r.loi);kiem();return}ma=null;$('#xn-o').value='';$('#log3').textContent=r.log||'';
  const dc0=r.doi_chieu&&r.doi_chieu.ok;r.loi?bao('#bao3','nang',r.loi):bao('#bao3','ok',r.ket_qua+(dc0?' Comparison with code is running, see Compare with code.':''));if(r.so)veSo(r.so);veTep();veMt();if(!r.loi&&fe===dnEnv)dnKiemTep();if(dc0){$('#dc-env').value=$('#env').value;veDcEnv();theoDc()}};
const veSso=async moi=>{$('#sso').textContent='Checking…';const k=await lay('/sm/sso'+(moi?'?moi=1':''));$('#sso').replaceChildren(...(k.profile||[]).map(p=>el('span',p.profile+' · '+(p.ok?'signed in':'expired'),'kq '+(p.ok?'SUCCESS':'FAILURE'))));
  const het=(k.profile||[]).some(p=>!p.ok);$('#sso-lenh').hidden=!het;if(het){$('#sso-lenh').replaceChildren('AWS sign-in has expired. Sign in again in Setup before fetching.')}};
$('#sso-moi').onclick=()=>veSso(true);
const veSo=k=>{$('.man.dang').append($('#so'));$('#so').hidden=false;$('#so-ten').textContent=k.truoc+' → '+k.sau;$('#so-goi').textContent=k.khac.length?(k.chi_ten?'Different environments: field names only.':''):'No differences.';
  $('#so-bang tbody').replaceChildren(...k.khac.map(x=>{const t=el('tr');t.append(el('td',x.secret));if(x.chi_co){const c=el('td',x.chi_co==='sau'?'only in the second file':'only in the first file');c.colSpan=3;t.append(c)}else{[x.them,x.bot,x.doi].forEach(l=>t.append(el('td',l.join(', ')||'—')));if(x.dang)t.lastChild.append(el('span',' (read from '+x.dang.join(' / ')+')','goi'))}return t}));$('#so').scrollIntoView()};
const dc=()=>[...document.querySelectorAll('#tep tbody input:checked')];
const tepTT=(tt,ly,nut)=>{const t=el('tr'),c=el('td'),p=el('p');c.colSpan=8;trangThaiDs(p,tt,ly,nut);c.append(p);t.append(c);$('#tep tbody').replaceChildren(t)};
let TEP_TOM=null;
const veTep=async()=>{let k;try{k=await lay('/sm/tep')}catch(e){$('#tep-dem').textContent='';return tepTT('loi','Could not list secret files: Jig cannot be reached.',{chu:'Retry',lam:veTep})}TEP_TOM=k;veFt();if(DN.service)dnGhi();if(!k.tep.length){$('#tep-dem').textContent='Files: 0';return tepTT('rong','No secret files on this Mac yet. Fetch secrets to make one.',{chu:'Go to Fetch',lam:()=>moMan('fetch')})}const th=k.tep.filter(f=>f.thua).length;$('#tep-dem').textContent='Files: '+k.tep.length+(th?' · extra: '+th:'');
  $('#tep tbody').replaceChildren(...k.tep.map(f=>{const t=el('tr'),c=el('td'),h=el('input');h.type='checkbox';h.style.width='auto';h.dataset.env=f.env;h.dataset.ten=f.ten;h.setAttribute('aria-label','Select '+f.ten);h.onchange=veTepHet;c.append(h);const l=el('td'),q=el('td');l.append(el('span',f.hien_tai?'current':f.thua?'extra':'back-up','kq '+(f.hien_tai?'ok':f.thua?'vua':'')));q.append(el('span',f.quyen,'kq '+(f.quyen==='600'?'':'nang')));if(f.quyen!=='600')q.title='Readable by every account on the Mac';t.append(c,el('td',f.env,'m'),el('td',f.ten,'m'),l,el('td',f.luc+' · '+f.tuoi+'d','so-td'),el('td',f.so_key,'so-td'),q);
    const x=el('td');if(f.xoa_duoc){const b=el('button','Delete','phu j-nut j-nut--phu');b.type='button';b.dataset.ghi=1;b.onclick=async()=>{const r=await gui('/sm/xoa',{env:f.env,ten:f.ten,ma_xn:$('#xoa-ma').value});$('#xoa-ma').value='';$('#tep-bao').hidden=false;bao('#tep-bao',r.loi?'nang':'ok',r.loi||r.ket_qua);veTep();if(!r.loi&&f.env===dnEnv)dnKiemTep()};x.append(b)}t.append(x);return t}));veTepHet()};
$('#so-nut').onclick=async()=>{const[a,b]=dc();const k=await gui('/sm/so',{env_a:a.dataset.env,ten_a:a.dataset.ten,env_b:b.dataset.env,ten_b:b.dataset.ten});if(k.loi){$('#tep-bao').hidden=false;bao('#tep-bao','nang',k.loi);return}if(k.kieu==='env'){$('#se-a').value=k.env_a;$('#se-b').value=k.env_b;moMan('so-env');return veSe(k)}veSo(k)};
// So hai env: chỉ có tên, loại giá trị và nhận xét. Ô "phải xem" lên đầu, khác như mong đợi thì ẩn.
const SE_KET={chi_a:['nang',e=>'only in '+e.a],chi_b:['nang',e=>'only in '+e.b],rong:['nang',()=>'empty in one environment'],trung_bi_mat:['nang',()=>'same secret value in both'],
  nhac_env:['nang',(e,h)=>[...h.nhac_a.map(x=>e.a+' value mentions '+x.toUpperCase()),...h.nhac_b.map(x=>e.b+' value mentions '+x.toUpperCase())].join(' · ')],kieu:['vua',()=>'different kind of value'],trung:['',()=>'same value'],khac:['ok',()=>'differs, as expected']};
const SE_TOM=[['chi_a','only in '],['chi_b','only in '],['rong','empty on one side'],['trung_bi_mat','same secret value'],['nhac_env','mentions another environment'],['kieu','different kind'],['trung','same value'],['khac','differs as expected']];
let SE=null;
const veSe=k=>{if(k!==SE)seDong();SE=k;const e={a:k.env_a.toUpperCase(),b:k.env_b.toUpperCase()};$('#se-kq').hidden=false;$('#se-bao').hidden=true;$('#se-ha').textContent=e.a;$('#se-hb').textContent=e.b;
  const cu=t=>t.tuoi>7?' ('+t.tuoi+' days old)':'';$('#se-ten').textContent=k.tep_a.ten+' → '+k.tep_b.ten;
  $('#se-goi').textContent='Fetched '+k.tep_a.luc+cu(k.tep_a)+' and '+k.tep_b.luc+cu(k.tep_b)+'.'+((k.tep_a.tuoi>7||k.tep_b.tuoi>7)?' An old file may not match AWS: fetch again before acting.':'');
  $('#se-tom').replaceChildren(...SE_TOM.filter(([m])=>k.dem[m]).map(([m,c])=>el('span',k.dem[m]+' '+(m==='chi_a'?c+e.a:m==='chi_b'?c+e.b:c),'kq '+SE_KET[m][0])));
  const het=$('#se-het').checked,ds=k.hang.filter(h=>het||h.ket.some(m=>m!=='khac'));
  const tb=$('#se-bang tbody');tb.replaceChildren(...ds.map(h=>{const t=el('tr');t.append(el('td',h.secret,'m'),el('td',h.field||'(whole secret)','m'),el('td',h.a),el('td',h.b));const c=el('td');h.ket.forEach(m=>c.append(el('span',SE_KET[m][1](e,h),'kq '+SE_KET[m][0]),' '));if(h.chuoi)c.append(el('span','not key–value, read as '+h.chuoi.join(' · '),'goi'));t.append(c);return t}));
  if(!ds.length){const t=el('tr'),c=el('td',k.hang.length?'Nothing to check: every field is in both environments and differs as expected.':'Both files are empty.');c.colSpan=5;t.append(c);tb.append(t)}veSeThem(k)};
// Thêm field còn thiếu ở env đích: chỉ field của secret có ở cả hai env. Chép value thì cầu nối đọc từ tệp nguồn, value không qua trang.
let SE_DICH=null,SE_MUC=[];
const seThieu=(k,d)=>k.hang.filter(h=>h.field&&h.field!=='(value)'&&!h.chuoi&&h.ket.includes(d===k.env_b?'chi_a':'chi_b'));
const veSeThem=k=>{const w=$('#se-them');w.replaceChildren();const moi=k.tep_a.moi_nhat&&k.tep_b.moi_nhat;
  [[k.env_b,k.tep_b],[k.env_a,k.tep_a]].forEach(([d,t])=>{const n=seThieu(k,d).length;if(!n)return;const b=el('button','Add '+n+(n===1?' missing field':' missing fields')+' to '+d.toUpperCase(),'phu j-nut j-nut--phu');b.type='button';b.dataset.ghi=1;b.dataset.dich=d;
    if(!t.lam_viec||!moi){b.disabled=true;b.title=!moi?'Compare the newest files with Compare above to add fields':d.toUpperCase()+' has only fetched copies on this Mac, no working file'}b.onclick=()=>moSeThem(k,d);w.append(b);
    if(khoaProdEnv(d)){b.disabled=true;b.title=PROD_KHOA;b.dataset.khoa='prod';w.append(el('span','🔒 '+PROD_KHOA,'goi khoa-prod'))}});
  if(w.childNodes.length&&!moi)w.append(el('span','These are older files: press Compare above to add missing fields to the newest ones.','goi'));
  const ca=k.hang.filter(h=>!h.field&&h.ket.some(m=>m==='chi_a'||m==='chi_b')).length;if(ca)w.append(el('span',ca+(ca===1?' secret is':' secrets are')+' only in one environment. Create '+(ca===1?'it':'them')+' in AWS first: Jig adds fields only.','goi'));
  w.hidden=!w.childNodes.length};
const seChon=()=>SE_MUC.filter(m=>m.chon);
const seBao=(c,t)=>{$('#se-them-bao').hidden=false;bao('#se-them-bao',c,t)};
const seKiem=()=>{const c=seChon(),thieu=c.filter(m=>m.cach==='moi'&&!m.gt.trim()).length,chep=c.filter(m=>m.cach==='chep').length;
  $('#se-them-so').textContent=!c.length?'No fields selected':thieu?thieu+(thieu===1?' field needs':' fields need')+' a value':'Fields to add to '+String(SE_DICH||'').toUpperCase()+': '+c.length+' ('+chep+' copied)';
  $('#se-luu').disabled=!c.length||!!thieu||!coMa('#se-ma');$('#se-chon-het').checked=SE_MUC.length>0&&c.length===SE_MUC.length};
const seDong=()=>{SE_DICH=null;SE_MUC=[];$('#se-form').hidden=true;$('#se-them-bao').hidden=true;$('#se-ma').value='';$('#se-them-bang tbody').replaceChildren()};
const moSeThem=(k,d)=>{SE_DICH=d;const ng=d===k.env_b?k.env_a:k.env_b,N=ng.toUpperCase(),D=d.toUpperCase();
  SE_MUC=seThieu(k,d).map(h=>({h,chon:true,cach:h.bi_mat||(h.nhac_chep||[]).length?'moi':'chep',gt:''}));// PRD 3b: field bí mật không bao giờ chép, chỉ đặt value mới
  $('#se-form-ten').textContent='Add missing fields to '+D;$('#se-them-hn').textContent='In '+N;$('#se-them-bao').hidden=true;
  $('#se-form-goi').textContent='Adds the fields that are in '+N+' but not in '+(d===k.env_b?k.tep_b:k.tep_a).ten+'. Copy takes the value from the '+N+' file on this Mac and never shows it. Secret fields are never copied between environments: set a new value. Values that mention another environment start as New value. Fields already in '+D+' are not touched, and nothing is pushed to AWS.';
  $('#se-them-bang tbody').replaceChildren(...SE_MUC.map(m=>{const t=el('tr'),c=el('td'),h=el('input');h.type='checkbox';h.style.width='auto';h.checked=true;h.setAttribute('aria-label','Add '+m.h.field+' of '+m.h.secret);h.onchange=()=>{m.chon=h.checked;seKiem()};c.append(h);
    const v=el('td',null,'gt'),s=el('select',null,'j-o gon'),i=el('input',null,'j-o j-o--mono'),w=el('td'),an=el('button','Show','phu j-nut j-nut--phu');if(m.h.bi_mat)s.append(new Option('Set value…','moi'));else s.append(new Option('Copy from '+N,'chep'),new Option('New value','moi'));s.value=m.cach;if(m.h.bi_mat){s.disabled=true;s.title='Secret values are never copied between environments'}s.setAttribute('aria-label','Value for '+m.h.field+' of '+m.h.secret);
    i.type='text';i.autocomplete='off';i.spellcheck=false;i.placeholder='value for '+D;i.setAttribute('aria-label','New value for '+m.h.field+' of '+m.h.secret);an.type='button';an.hidden=true;
    if(m.h.bi_mat){i.classList.add('an');an.onclick=()=>{i.classList.toggle('an');an.textContent=i.classList.contains('an')?'Show':'Hide'}}
    const ve=()=>{i.hidden=m.cach!=='moi';an.hidden=!m.h.bi_mat||i.hidden;w.replaceChildren();if(m.h.bi_mat&&m.cach!=='chep')w.append(el('span','secret: not copied','kq'),' ');if(m.cach==='chep'){(m.h.nhac_chep||[]).forEach(x=>w.append(el('span','value mentions '+x.toUpperCase(),'kq nang'),' '));if(!w.childNodes.length)w.append(el('span','copied as is','kq'))}else w.append(el('span','new value','kq ok'));seKiem()};
    s.onchange=()=>{m.cach=s.value;ve();if(m.cach==='moi')i.focus()};i.oninput=()=>{m.gt=i.value;seKiem()};v.append(s,i,an);
    t.append(c,el('td',m.h.secret,'m'),el('td',m.h.field,'m'),el('td',d===k.env_b?m.h.a:m.h.b),v,w);ve();return t}));
  $('#se-ma').value='';$('#se-form').hidden=false;seKiem();$('#se-form').scrollIntoView({block:'nearest'})};
$('#se-ma').oninput=seKiem;$('#se-huy').onclick=seDong;
$('#se-chon-het').onchange=()=>{const v=$('#se-chon-het').checked;SE_MUC.forEach(m=>m.chon=v);document.querySelectorAll('#se-them-bang tbody input[type=checkbox]').forEach(h=>h.checked=v);seKiem()};
$('#se-luu').onclick=async()=>{const k=SE,d=SE_DICH,them=seChon().map(m=>({secret:m.h.secret,field:m.h.field,cach:m.cach,gt:m.cach==='moi'?m.gt:''}));$('#se-luu').disabled=true;
  const r=await gui('/sm/them-thieu',{env_a:k.env_a,env_b:k.env_b,dich:d,dau:{[k.env_a]:k.tep_a.dau,[k.env_b]:k.tep_b.dau},them,ma_xn:$('#se-ma').value});$('#se-ma').value='';
  if(r.loi){seBao('nang',r.loi);seKiem();return}
  seDong();await seSo(k.env_a,k.env_b);veMt();$('#se-bao').hidden=false;bao('#se-bao','ok',r.ket_qua+(r.doi_chieu&&r.doi_chieu.ok?' Comparing with code again.':''));veTep();if(!soDien()&&dnEnv===d)napDn();if(r.doi_chieu&&r.doi_chieu.ok){$('#dc-env').value=d;veDcEnv();theoDc()}};
['#se-a','#se-b'].forEach((s,i)=>{$(s).innerHTML=__ENV__.map(x=>`<option value="${x}">${x.toUpperCase()}</option>`).join('');$(s).value=__ENV__[Math.min(i,__ENV__.length-1)]});
$('#se-het').onchange=()=>{if(SE)veSe(SE)};
// Env nào có tệp trên Mac (tệp làm việc, PROD thì bản Fetch): Compare environments thiếu tệp thì nói luôn, khỏi thử từng cặp.
const seEnvCoTep=()=>[...new Set(((TEP_TOM&&TEP_TOM.tep)||[]).filter(f=>f.hien_tai||f.env==='prod').map(f=>f.env))].sort((x,y)=>__ENV__.indexOf(x)-__ENV__.indexOf(y)).map(e=>e.toUpperCase());
const seTepNoi=()=>{const c=seEnvCoTep();return c.length===0?' No environment has a secret file on this Mac yet.':c.length===1?' Only '+c[0]+' has a secret file on this Mac.':' Secret files on this Mac: '+c.join(', ')+'.'};
const seSo=async(a,b)=>{const k=await gui('/sm/so-env',{env_a:a,env_b:b});if(k.loi){seDong();$('#se-kq').hidden=true;$('#se-bao').hidden=false;bao('#se-bao','nang',k.loi+(/No secret file/.test(k.loi)?seTepNoi():''));return}veSe(k)};
$('#se-do').onclick=async()=>{$('#se-do').disabled=true;try{await seSo($('#se-a').value,$('#se-b').value)}finally{$('#se-do').disabled=false}};
locBang($('#se-tim'),'#se-bang');
const NHOM_DC=[['Must fix','bat_buoc_thieu','Required but missing'],['Must fix','gia_tri_sai','Invalid value'],['Must fix','mac_dinh_local','Code default only works locally'],
  ['Review','thieu_so_tham_chieu','Set in another environment, not here'],['Review','khong_mac_dinh','Not set, code has no default'],
  ['Review','ngoai_bat_buoc','Required, supplied externally'],['Review','bi_mat_rong','Empty secret'],['Review','nham_moi_truong','Points to another environment'],['Review','co_dieu_kien','Conditionally required'],
  ['Review','bat_buoc_canh_bao','Required by code, missing (warning, does not block)'],['Review','mac_dinh_local_canh_bao','Code default only works locally (warning, does not block)'],
  ['Info','nguon_ngoai','Supplied externally, not checked'],['Info','mac_dinh','Has a default in code, no need to set'],['Info','thua','In the secret, not read by code'],
  ['Info','khai_khong_doc','In .env.example, not found in code'],['Info','doc_khong_khai','Read in code, not in .env.example']];
// FR-144: nhãn của repo ở Project khác ClassForMe: web build-time so mức chỉ tên, repo trống và khuôn chưa hỗ trợ thì không so (không tính lỗi).
const NHAN_REPO={mot_phan:['partial','vua','Browser app: Jig compares variable names only. Required and defaults are not read.'],repo_trong:['empty repo','','The repo has no code yet. Nothing to compare.'],khong_so:['not compared','','Jig cannot read env variables in this code yet.']};
const chipRepo=(n,ly)=>{const x=NHAN_REPO[n];if(!x)return null;const c=el('span',x[0],'kq j-hieu '+x[1]);c.title=ly||x[2];return c};
const khongSo=n=>n&&(n.nhan==='repo_trong'||n.nhan==='khong_so');
// FR-107: the question holds the service, the commit compared, and each finding with its key. Never a secret value: findings carry key names only.
const hoiDc=(k,r)=>{const n=k.nguon[r]||{},x=k.dich[r]||{},l=['Why does '+r+' fail the secret check on '+String(k.env).toUpperCase()+'?','Repo: '+r+', code at '+(n.ref||'')+' '+(n.sha||'').slice(0,12),'Secret file: '+k.tep+', compared '+k.luc];NHOM_DC.forEach(g=>{if(g[0]!=='Info'&&(x[g[1]]||[]).length)l.push(g[0]+', '+g[2]+': '+x[g[1]].join(', '))});l.push('For each key, find where the code reads it (file:line) and what value it expects. Do not change any files yet.');return l.join('\n')};
const demDc=(x,n)=>NHOM_DC.filter(g=>g[0]===n).reduce((s,g)=>s+(x[g[1]]||[]).length,0);
const chipSo=(n,c)=>{const d=el('td');if(n)d.append(el('span',n,'kq '+c));else d.textContent='—';return d};
const veDc=k=>{$('#dc-ra').hidden=!k||!!k.loi;$('#dc-rong').hidden=!!k;if(!k){$('#dc-dem').textContent='';const E=String($('#dc-env').value).toUpperCase(),m=$('#dc-ref').value==='main'?'main':'the build running on '+E;trangThaiDs($('#dc-rong'),'rong',E+' has not been compared with '+m+' yet. Compares every env var the code reads with the '+E+' secret file. Values are never shown.',{chu:'Compare '+E+' with '+($('#dc-ref').value==='main'?'main':'the running build'),lam:()=>$('#dc-nut').click()});return}if(k.loi){$('#dc-bao').hidden=false;bao('#dc-bao','nang',k.loi);return}
  const ngay=[...new Set(Object.values(k.nguon||{}).map(n=>n.luc).filter(Boolean))].sort();
  $('#dc-dem').textContent=tenCheDo(k.che_do||$('#dc-ref').value,k.env)+' · '+k.tep+' · compared '+k.luc+(ngay.length?' · commits '+ngay[0]+(ngay.length>1?' to '+ngay.at(-1):''):'');
  const diem=r=>{const n=k.nguon[r],x=k.dich[r];return khongSo(n)&&!x?-1:n.loi||!x?1e6:demDc(x,'Must fix')*1e3+demDc(x,'Review')};
  const ds=Object.keys(k.nguon).sort((a,b)=>diem(b)-diem(a)||a.localeCompare(b)),hang=[];
  ds.forEach(r=>{const n=k.nguon[r],x=k.dich[r],t=el('tr'),ten=el('td',r),chip=chipRepo(n.nhan,n.ly_do);if(chip)ten.append(' ',chip);t.append(ten,el('td',(n.so?'#'+n.so+' · '+(n.tag?n.tag+' · ':''):'')+(n.sha||n.ref||'—')+(n.luc?' · '+n.luc:'')+(n.doi_ref?' (using main)':''),'m'));
    if(khongSo(n)&&!x){const c=el('td',NHAN_REPO[n.nhan][2],'goi');c.colSpan=7;t.append(c);hang.push(t);return}
    if(n.loi||!x){const c=el('td',n.loi?'Could not pull code: '+n.loi:k.vang_key.includes(r)?'No key in the secret file':'No result','hong');c.colSpan=7;t.append(c);hang.push(t);return}
    t.append(chipSo(demDc(x,'Must fix'),'nang'),chipSo(demDc(x,'Review'),'vua'),chipSo((x.khong_mac_dinh||[]).length,'vua'),el('td',(x.mac_dinh||[]).length||'—','so-td'),el('td',(x.thua||[]).length||'—','so-td'),el('td',x.so_ma+' / '+x.so_env,'so-td'));
    const c=el('td'),b=el('button','View','phu j-nut j-nut--phu');b.type='button';c.append(b);t.append(c);
    const u=el('tr'),o=el('td',null,'ct');o.colSpan=9;u.hidden=true;NHOM_DC.forEach(g=>{const l=x[g[1]]||[];if(!l.length)return;const d=el('div',null,'nb '+(g[0]==='Must fix'?'nang':g[0]==='Review'?'vua':'')),w=el('div',null,'bien');d.append(el('h3',g[2]+' · '+l.length));l.forEach(v=>{w.append(el('code',v));if(g[0]!=='Info'&&!(g[0]==='Must fix'&&/^prod/i.test(k.env)))w.append(nutBoQua(d,String(v).split(' ')[0],r,k.env,()=>{docDc();veMt()}))});d.append(w);o.append(d)});if(top.hoiClaude&&NHOM_DC.some(g=>g[0]!=='Info'&&(x[g[1]]||[]).length)){const q=el('button','Ask Claude about '+r,'j-nut j-nut--phu hoi-claude');q.type='button';q.title='Opens Claude on your Host with these findings typed in. Secret values are never included. You press Return to send.';q.onclick=()=>top.hoiClaude(hoiDc(k,r));o.append(q)}if((x.bo_qua||[]).length)o.append(khoiBoQua(x.bo_qua));u.append(o);b.onclick=()=>{u.hidden=!u.hidden;b.textContent=u.hidden?'View':'Hide'};hang.push(t,u)});
  $('#dc tbody').replaceChildren(...hang);
  const dem=f=>ds.filter(f).length,lech=(k.kiem_cheo||[]).filter(x=>x.startsWith('❌')).length,tile=(n,t,c)=>{const o=el('div',null,'o '+(n?c:'ok'));o.append(el('b',n),el('span',t));return o};
  $('#dc-o').replaceChildren(tile(dem(r=>k.dich[r]&&demDc(k.dich[r],'Must fix')),'Services to fix','nang'),tile(dem(r=>!k.dich[r]&&!khongSo(k.nguon[r])),'Services missing a key or failed','nang'),tile(lech,'Cross-service mismatches','nang'),tile(dem(r=>k.dich[r]&&demDc(k.dich[r],'Review')),'Services to review','vua'),tile(ds.reduce((s,r)=>s+((k.dich[r]||{}).khong_mac_dinh||[]).length,0),'Fields not set, code has no default','vua'));
  const ch=$('#dc-cheo');ch.replaceChildren(el('h2','Cross-service checks'));(k.kiem_cheo||[]).forEach(x=>{const nang=x.startsWith('❌'),p=el('div',null,'cheo');p.append(el('span',nang?'mismatch':'review','kq '+(nang?'nang':'vua')),el('span',x.slice(2)));ch.append(p)});if(!(k.kiem_cheo||[]).length)ch.append(el('p','No mismatches.','goi'));if((k.khong_co_ma||[]).length)ch.append(el('p',(k.khuon?'In the secret but not in the compared repos: ':'In the secret but not in the 12 services: ')+k.khong_co_ma.join(', '),'goi'));
  let gc=$('#dc-ghi');const gh=k.ghi_chu||[];if(gh.length&&!gc){gc=el('p',null,'goi');gc.id='dc-ghi';gc.setAttribute('role','status');$('#dc-o').after(gc)}if(gc){gc.textContent=gh.join(' ');gc.hidden=!gh.length}};// SM-WC1: ClassForMe không có ghi chú nên DOM như 1.17
const tenCheDo=(m,e)=>m==='main'?'vs main':'vs latest build'+(e==='prod'?' (uses preprod build)':'');
const nhanRef=()=>{const e=$('#dc-env').value;$('#dc-ref').querySelector('option[value="build"]').textContent='Build running on '+String(e).toUpperCase()+(e==='prod'?' (uses preprod build)':'')};
let dcT=null,dcDang=null;const docDc=async()=>{nhanRef();const k=await lay('/sm/doi-chieu?env='+$('#dc-env').value+'&che_do='+$('#dc-ref').value);if(k.dang){dcDang=k.dang.env;$('#dc-nut').disabled=true;$('#dc-bao').hidden=false;bao('#dc-bao','ok','Comparing '+k.dang.env+': '+(k.dang.buoc||''));return true}
  if(dcDang){const e=dcDang;dcDang=null;if(e===dnEnv&&!soDien())napDn()}$('#dc-nut').disabled=false;$('#dc-bao').hidden=true;veDc(k.ket_qua);return false};
const theoDc=async()=>{clearTimeout(dcT);if(await docDc())dcT=setTimeout(theoDc,1500)};
__ENV__.forEach(e=>$('#dc-env').append(new Option(e,e)));$('#dc-env').onchange=theoDc;$('#dc-ref').onchange=theoDc;const veDcEnv=lamSeg($('#dc-env'),$('#dc-seg'));
$('#dc-nut').onclick=async()=>{const r=await gui('/sm/doi-chieu',{env:$('#dc-env').value,che_do:$('#dc-ref').value});if(r.loi){$('#dc-bao').hidden=false;bao('#dc-bao','nang',r.loi);return}theoDc()};
let DN={},DIEN={},dnEnv=null;
window.jigDangDo=()=>{const n=soDien()+SE_MUC.filter(m=>m.chon&&m.cach==='moi'&&m.gt.trim()).length;return n?n+(n===1?' unsaved field':' unsaved fields')+' in Secrets':''};
const soDien=()=>Object.keys(DIEN).length+themHop().length;
const dnKiem=()=>{dnSua();const n=soDien(),ng=dnNgan();$('#dn-so').textContent=ng.length?ng[0][1]+' is '+ng[0][2]+' bytes. The code requires at least '+ng[0][3]+'. Nothing can be saved until it is fixed.':n?'Fields to save to '+(DN.tep||'')+': '+n:'No fields edited';$('#dn-nut').disabled=!n||!coMa('#dn-ma')||!!ng.length;$('#dn-nut').textContent=n?'Save '+n+(n===1?' field':' fields')+' to file':'Save to file'};
const dnBao=(c,t)=>{$('#dn-bao').hidden=false;bao('#dn-bao',c,t)};
const TEN_OK=/^[A-Z][A-Z0-9_]{0,99}$/;let THEM={},soThem=0;
let DN_DONG=new Set();try{DN_DONG=new Set(JSON.parse(localStorage.getItem('jig-sm-dong')||'[]'))}catch(e){}
const luuDong=()=>{try{localStorage.setItem('jig-sm-dong',JSON.stringify([...DN_DONG]))}catch(e){}};
const dnSua=()=>document.querySelectorAll('#dn-ds .dn-the').forEach(c=>{const k=c.dataset.key,n=Object.keys(DIEN).filter(x=>x.slice(0,x.lastIndexOf('|'))===k).length+themHop().filter(x=>x[0]===k).length,b=c.querySelector('.dn-sua');b.textContent=n?n+' edited':'';b.hidden=!n});
// Luật độ dài viết trong mã (sm_fields: min_byte, luat từ kiem_env): value có mà ngắn hơn thì chip đỏ, Save và Fill từ dán đều chặn.
const ngan1=(d,v)=>{v=String(v||'');return d&&d.min_byte&&v.trim()&&djByte(v)<d.min_byte?djByte(v):0};
const dnNgan=()=>(DN.service||[]).flatMap(s=>s.truong.flatMap(d=>{const k=s.key+'|'+d.ten,b=k in DIEN?ngan1(d,DIEN[k]):0;return b?[[s.ten,d.ten,b,d.min_byte]]:[]}));
const themHop=()=>Object.entries(THEM).flatMap(([k,ds])=>ds.filter(x=>x.ten&&!x.loi&&x.gt.trim()).map(x=>[k,x.ten,x.gt]));
const loiThem=(s,x)=>!x.ten?'':!TEN_OK.test(x.ten)?'Use capital letters, digits and _':s.truong.some(d=>d.ten===x.ten)||THEM[s.key].some(y=>y!==x&&y.ten===x.ten)?'This field already exists':'';
const dnHang=(s,d)=>{const r=el('div',null,'truong'+(d.moi?' chua-co':'')),k=s.key+'|'+d.ten,n=el('span',null,'nhan-t'),i=el('input',null,'j-o j-o--mono'),m=el('span');r.append(el('span',d.ten));
  if(!d.co&&!d.moi)n.append(el('span','empty','kq'));if(d.can)n.append(el('span',d.canh_bao?'code needs (warning)':d.khong_md?'code needs, no default':d.moi?'code needs, no field yet':'code needs','kq '+(d.canh_bao?'vua':'nang')));(d.the||[]).forEach(([c,t])=>{if(!(d.can&&/^(required|empty secret|code reads it, no default|required by code \(warning\))$/.test(t)))n.append(el('span',t,'kq '+c))});
  const ngan=el('span','','kq nang dn-ngan'),veNgan=()=>{const b=ngan1(d,i.value);ngan.textContent=b?'too short: '+b+' of '+d.min_byte+' bytes':'';if(b&&!ngan.parentNode)n.prepend(ngan);if(!b&&ngan.parentNode)ngan.remove()};
  i.type='text';i.autocomplete='off';i.spellcheck=false;i.setAttribute('aria-label',d.ten+' in '+s.ten);i.value=k in DIEN?DIEN[k]:d.gt;if(d.moi)i.placeholder=d.goi||'not in the file';if(d.bi_mat)i.classList.add('an');i.oninput=()=>{if(i.value===d.gt)delete DIEN[k];else DIEN[k]=i.value;veNgan();dnKiem()};veNgan();r.append(n,i);
  m.append(nutSinh(i,d.ten+' in '+s.ten));if(d.bi_mat){const b=el('button','Show','phu j-nut j-nut--phu');b.type='button';b.onclick=()=>{i.classList.toggle('an');b.textContent=i.classList.contains('an')?'Show':'Hide'};m.append(b)}r.append(m);return r};
const dnThemHang=(s,x)=>{const r=el('div',null,'truong them-moi'),t=el('input',null,'j-o j-o--mono'),i=el('input',null,'j-o j-o--mono'),l=el('span',null,'nhan-t'),m=el('span'),b=el('button','×','phu j-nut j-nut--lang');
  t.placeholder='NEW_FIELD';t.value=x.ten;t.setAttribute('aria-label','New field name in '+s.ten);t.spellcheck=false;t.autocomplete='off';i.placeholder='value';i.value=x.gt;i.setAttribute('aria-label','New field value in '+s.ten);i.spellcheck=false;i.autocomplete='off';
  const ve=()=>{x.loi=loiThem(s,x);l.replaceChildren(x.loi?el('span',x.loi,'kq nang'):el('span','new field','kq ok'));t.setAttribute('aria-invalid',!!x.loi);dnKiem()};
  t.oninput=()=>{const c=t.selectionStart;t.value=t.value.toUpperCase();t.setSelectionRange(c,c);x.ten=t.value.trim();ve()};i.oninput=()=>{x.gt=i.value;dnKiem()};
  b.type='button';b.setAttribute('aria-label','Remove new field');b.onclick=()=>{THEM[s.key]=THEM[s.key].filter(y=>y!==x);r.remove();dnKiem()};m.append(nutSinh(i,'the new field in '+s.ten),b);r.append(t,l,i,m);ve();return r};
const veDn=()=>{const loc=$('#dn-loc').value,tim=$('#dn-tim').value.trim().toUpperCase();let tong=0;
  const hop=d=>loc==='het'||(loc==='trong'&&!d.co&&!d.moi)||(loc==='can'&&(d.can||!!ngan1(d,d.gt)||(d.the||[]).some(([,t])=>/^invalid value/.test(t))||((cur+'|'+d.ten) in DIEN)))||(loc==='chua'&&d.moi)||(loc==='md'&&!!d.mac_dinh);
  let cur='';const the=(DN.service||[]).map(s=>{cur=s.key;THEM[s.key]=THEM[s.key]||[];const repo=!!tim&&(String(s.ten).toUpperCase().includes(tim)||String(s.key).toUpperCase().includes(tim)),ds=s.truong.filter(d=>hop(d)&&(!tim||repo||d.ten.includes(tim)));
    if(!ds.length&&!THEM[s.key].length&&(tim&&!repo||loc!=='het'))return null;tong+=ds.length;
    const c=el('section',null,'j-the dn-the'),dau=el('div',null,'dn-dau'),than=el('div',null,'dn-than'),trong=s.truong.filter(d=>!d.moi),chua=s.truong.filter(d=>d.moi);c.setAttribute('aria-label',s.ten);c.dataset.key=s.key;
    const mo=el('button',null,'dn-mo j-nut j-nut--lang');mo.type='button';const tt=el('div',null,'dn-tt');tt.append(mo,el('h2',s.ten));{const ch=chipRepo(s.nhan);if(ch)tt.append(ch)}tt.append(el('span',s.key,'dn-key'));const dem=el('div',null,'dn-dem');
    dem.append(el('span',trong.length+' in file','kq'));const nc=s.truong.filter(d=>d.can&&!d.co).length;if(nc)dem.append(el('span',nc+' need a value','kq nang'));const r0=trong.filter(d=>!d.co).length;if(r0)dem.append(el('span',r0+' empty','kq vua'));if(chua.length)dem.append(el('span',chua.length+' read by code, not in file','kq'));
    const nt=el('button','Add field','phu j-nut j-nut--phu');nt.type='button';nt.setAttribute('aria-label','Add field to '+s.ten);
    dem.append(el('span','','kq j-hieu--tin dn-sua'));dau.append(tt,dem,nt);c.append(dau,than);const a=ds.filter(d=>!d.moi),b=ds.filter(d=>d.moi);
    if(a.length){than.append(el('h3','In the file','dn-nhom'));a.forEach(d=>than.append(dnHang(s,d)))}
    if(b.length){than.append(el('h3','Read by code, not in the file','dn-nhom'));b.forEach(d=>than.append(dnHang(s,d)))}
    if(!s.co_doi_chieu&&loc==='het'&&!tim)than.append(el('p','Run Compare with code to also list the fields the code reads with a default.','goi'));
    const hopThem=el('div');hopThem.append(...THEM[s.key].map(x=>dnThemHang(s,x)));if(THEM[s.key].length)than.append(el('h3','New fields','dn-nhom'),hopThem);
    const datMo=(v,luu)=>{c.classList.toggle('dong',!v);than.hidden=!v;mo.setAttribute('aria-expanded',v);mo.setAttribute('aria-label',(v?'Collapse ':'Expand ')+s.ten);mo.title=v?'Collapse':'Expand';if(luu){v?DN_DONG.delete(s.ten):DN_DONG.add(s.ten);luuDong()}};
    c.datMo=datMo;datMo(!!tim||!DN_DONG.has(s.ten),false);mo.onclick=()=>datMo(than.hidden,true);tt.querySelector('h2').onclick=mo.onclick;
    nt.onclick=()=>{if(than.hidden)datMo(true,true);const x={ten:'',gt:'',loi:''};THEM[s.key].push(x);if(!hopThem.isConnected)than.append(el('h3','New fields','dn-nhom'),hopThem);const r=dnThemHang(s,x);hopThem.append(r);r.querySelector('input').focus()};
    return c}).filter(Boolean);
  $('#dn-ds').replaceChildren(...the);dnGhi();$('#dn-dem').textContent=(DN.tep||'')+' · fields: '+tong+(DN.doi_chieu?' · tags from Compare '+tenCheDo(DN.doi_chieu.che_do,dnEnv)+', '+DN.doi_chieu.luc:'');if(!the.length&&DN.service){if(loc==='can'&&!tim){const w=el('div',null,'rong'),b=el('button','Show all fields','j-nut j-nut--phu');b.type='button';b.onclick=()=>{$('#dn-loc').value='het';dnLocTay=true;veDn()};w.append(el('h3',DN.co_doi_chieu?'Nothing to fill on '+String(dnEnv||'').toUpperCase():'Jig does not know which fields the code needs'),el('p',DN.co_doi_chieu?'Every field the code needs has a value in the file.':dnChuaSo(),'goi'),b);$('#dn-ds').append(w)}else $('#dn-ds').append(el('div','No fields match the filter.','rong'))}dnKiem()};
// FR-110: đang đọc, không đọc được, chưa có tệp: một câu và một nút chính ngay trong danh sách.
const dnTT=(tt,ly,nut)=>{const p=el('p');trangThaiDs(p,tt,ly,nut);$('#dn-ds').replaceChildren(p)};
// Fill đọc tệp làm việc aws_secrets_<env>.json. Từ 26/11 Fetch PROD cũng ghi tệp đó (cau/tep_tay.py); bản trước chỉ để bản có giờ .fetch-, nên máy chưa Fetch PROD lại thì nói rõ.
const DN_PROD='PROD has no working file on this Mac yet. Fetch PROD to write aws_secrets_prod.json; Fill secrets edits that file. Copies fetched by older Jig versions (aws_secrets_prod.fetch-<time>.json) are not edited.';
const dnLoi=()=>{if(!/Fetch it first|No secret file/.test(DN.loi))return dnTT('loi',DN.loi,{chu:'Retry',lam:napDn});if(/^prod$/i.test(dnEnv||''))return dnTT('rong',DN_PROD,{chu:'Go to Fetch',lam:()=>moMan('fetch')});dnTT('rong',DN.loi,{chu:'Go to Fetch',lam:()=>moMan('fetch')})};
// dnLuot: chỉ lượt đọc mới nhất được vẽ. dnKy: dấu của tệp đang hiện, để biết tệp trên Mac đã đổi (Fetch, Save ở chỗ khác, tệp mới có) hay chưa.
let dnLuot=0;const dnKy=k=>JSON.stringify([k.tep||'',k.sua_luc||0,k.loi||'']);
// Bộ lọc mặc định Fields the code needs chỉ có nghĩa khi tệp đã so với mã (nhãn từ Compare). Chưa so (Project tắt Compare, như edu-ai, hay env chưa so) thì hiện mọi field
// và nói vì sao; người dùng tự chọn bộ lọc thì giữ lựa chọn đó. dnLocTu: Jig đã tự đổi sang All fields, so rồi thì trả về.
let dnLocTay=false,dnLocTu=false;
// Project tắt Compare (trang-thai du_an.doi_chieu false): veThieu ẩn mục Compare sau khi Fill có thể đã vẽ, nên đọc từ trang-thai, và khiWs vẽ lại ghi chú.
const dnChuaSo=()=>{const d=GOP_TT&&GOP_TT.du_an,tat=d&&d.doi_chieu===false||!!($('.nav [data-man=doi-chieu]')&&$('.nav [data-man=doi-chieu]').hidden);return(tat?'Compare with code is off for this project':String(dnEnv||'').toUpperCase()+' has not been compared with code yet')+', so Jig does not know which fields the code needs.'};
const dnBoLoc=k=>{if(dnLocTay||k.loi)return;const l=$('#dn-loc');if(!k.co_doi_chieu&&l.value==='can'){l.value='het';dnLocTu=true}else if(k.co_doi_chieu&&dnLocTu){l.value='can';dnLocTu=false}};
// Secret trong tệp mà không phải tập field (một giá trị chuỗi) thì cầu không đưa vào Fill: đếm bằng /sm/tep để nói ra, không lặng lẽ bỏ.
const dnBo=()=>{if(Array.isArray(DN.bo_qua))return DN.bo_qua.length;const f=TEP_TOM&&(TEP_TOM.tep||[]).find(x=>x.env===dnEnv&&x.ten===DN.tep);return f&&typeof f.so_key==='number'&&DN.service?Math.max(0,f.so_key-DN.service.length):0};
const dnGhi=()=>{let g=$('#dn-ghi');const chu=[...(DN.ghi_chu||[])];if(DN.service&&!DN.co_doi_chieu&&$('#dn-loc').value!=='can')chu.push(dnChuaSo()+' All fields are shown.');const n=dnBo(),ten=Array.isArray(DN.bo_qua)?DN.bo_qua.map(x=>x.ten):[];if(n)chu.push((ten.length?ten.join(', ')+(n===1?' holds':' hold'):n+(n===1?' secret in the file holds':' secrets in the file hold'))+' a single value, not a set of fields, so Fill secrets does not list '+(n===1?'it':'them')+'.');
  if(!chu.length){if(g)g.remove();return}if(!g){g=el('p',null,'goi');g.id='dn-ghi';g.setAttribute('role','status');$('#dn-ds').before(g)}g.textContent=chu.join(' ')};
const dnApDung=(k,e)=>{DN=k;DIEN={};THEM={};dnEnv=e;dnDoiAn();dnBoLoc(k);if(DN.loi){dnGhi();dnLoi();return}veDn()};
const napDn=async()=>{const l=++dnLuot,e=$('#dn-env').value;dnTT('doc','Reading the secret file…');let k;try{k=await lay('/sm/truong?env='+e)}catch(x){k={loi:'Jig cannot be reached.'}}if(l!==dnLuot)return;dnApDung(k,e)};
// Tệp đổi khi đang có giá trị gõ dở: không ghi đè, nói ra và để người dùng nạp lại.
const dnDoiAn=()=>{const b=$('#dn-doi');if(b)b.remove()};
const dnDoiHien=e=>{let b=$('#dn-doi');if(!b){b=el('div',null,'j-bao j-bao--vua');b.id='dn-doi';b.setAttribute('role','status');$('#dn-ds').before(b)}const n=el('button','Reload the file','j-nut j-nut--phu');n.type='button';n.title='Discards the values you entered';n.onclick=()=>napDn();
  b.replaceChildren(el('span','The '+String(e).toUpperCase()+' secret file on this Mac changed after you started editing. Your entered values are kept and not saved yet. Reload the file to see it; this discards them. '),n)};
const dnKiemTep=async()=>{const e=dnEnv,l=dnLuot;if(!e)return;let k;try{k=await lay('/sm/truong?env='+e)}catch(x){return}if(l!==dnLuot||e!==dnEnv||dnKy(k)===dnKy(DN))return;if(soDien())return dnDoiHien(e);dnLuot++;dnApDung(k,e)};
__ENV__.forEach(e=>$('#dn-env').append(new Option(e,e)));const veDnEnv=lamSeg($('#dn-env'),$('#dn-seg'));
$('#dn-env').onchange=()=>{if(soDien()&&!confirm('Changing the environment discards the values you entered. Continue?')){$('#dn-env').value=dnEnv;setTimeout(veDnEnv);return}$('#dn-bao').hidden=true;napDn()};
$('#dn-loc').onchange=()=>{dnLocTay=true;dnLocTu=false;veDn()};$('#dn-tim').oninput=veDn;
['#dn-dong-het','#dn-mo-het'].forEach((n,i)=>$(n).onclick=()=>document.querySelectorAll('#dn-ds .dn-the').forEach(c=>c.datMo(i===1,true)));$('#dn-ma').oninput=dnKiem;
$('#dn-nut').onclick=async()=>{if(Object.values(THEM).some(ds=>ds.some(x=>x.loi||(x.gt.trim()&&!x.ten)))){dnBao('nang','Fix the new field names marked in red before saving.');return}const thay={};Object.entries(DIEN).forEach(([k,v])=>{const i=k.lastIndexOf('|'),key=k.slice(0,i);(thay[key]=thay[key]||{})[k.slice(i+1)]=v});themHop().forEach(([k,f,v])=>{(thay[k]=thay[k]||{})[f]=v});$('#dn-nut').disabled=true;
  const r=await gui('/sm/luu',{env:dnEnv,thay,ma_xn:$('#dn-ma').value});$('#dn-ma').value='';if(r.loi){dnBao('nang',r.loi);dnKiem();return}
  dnBao('ok',r.ket_qua+(r.doi_chieu&&r.doi_chieu.ok?' Comparing with code again.':''));await napDn();veTep();veMt();if(r.doi_chieu&&r.doi_chieu.ok){$('#dc-env').value=dnEnv;veDcEnv();theoDc()}};
// FR-123: dán cả cụm JSON phẳng hoặc dòng KEY=value vào Fill. Đọc và xếp nhóm ngay trên trang: chữ dán không đi qua cầu, xem trước chỉ ghi số byte,
// Fill chỉ điền bản nháp (DIEN) rồi vẫn đi Save to file → Push to AWS. Hỏng một chỗ là không điền gì.
const DJ_TEN=/^[A-Z][A-Z0-9_]{0,99}$/;let DJ=null;
const djBo=v=>{v=v.trim();const q=v[0];return v.length>1&&(q==='"'||q==="'")&&v.endsWith(q)?v.slice(1,-1):v};
window.djDoc=t=>{const s=String(t||'').trim(),gt={},het=' Nothing was filled.';if(!s)return{loi:'Paste JSON or KEY=value lines first.'};
  const them=(k,v,cho)=>!DJ_TEN.test(k)?cho+k+' is not a field name: use capital letters, digits and _.':k in gt?cho+k+' appears twice.':v.length>8192?cho+k+' is longer than 8192 characters.':(gt[k]=v,'');
  if(s[0]==='{'||s[0]==='['){let d;try{d=JSON.parse(s)}catch(e){return{loi:'Not valid JSON ('+e.message+').'+het}}
    if(!d||typeof d!=='object'||Array.isArray(d))return{loi:'JSON must be one object of "KEY": "value" pairs.'+het};
    for(const [k,v] of Object.entries(d)){if(v!==null&&typeof v==='object')return{loi:k+' has a nested value. Only flat "KEY": "value" pairs can be filled.'+het};const l=them(k,v===null?'':String(v),'');if(l)return{loi:l+het}}}
  else{const ds=s.split(/\r?\n/);for(let i=0;i<ds.length;i++){const x=ds[i].trim();if(!x||x[0]==='#')continue;const m=x.replace(/^export\s+/,'').match(/^([A-Za-z_][A-Za-z0-9_.-]*)\s*=(.*)$/);
    if(!m)return{loi:'Line '+(i+1)+' is not KEY=value.'+het};const l=them(m[1],djBo(m[2]),'Line '+(i+1)+': ');if(l)return{loi:l+het}}}
  return Object.keys(gt).length?{gt}:{loi:'Nothing to fill.'}};
const djByte=v=>encodeURIComponent(v).replace(/%[0-9A-F]{2}/g,'x').length;
window.djXep=(s,gt,de)=>Object.entries(gt).map(([ten,v])=>{const d=s.truong.find(x=>x.ten===ten),k=s.key+'|'+ten,r=(ok,ly_do)=>({ten,ok,ly_do,byte:djByte(v)});
  if(!v.trim())return r(false,'skipped: empty value');
  if(!d)return r(false,s.co_doi_chieu?'skipped: not read by the code':'skipped: not in the file, and no Compare with code yet to tell whether the code reads it');
  const cu=String(k in DIEN?DIEN[k]:d.gt);
  if(ngan1(d,v))return {...r(false,'breaks a rule: '+djByte(v)+' of '+d.min_byte+' bytes'),chan:true};
  if(!cu.trim())return r(true,d.moi?'fill a missing field':'fill an empty field');
  if(cu===v)return r(false,'skipped: same value already');
  if(!(k in DIEN)&&(d.the||[]).some(([,t])=>/^invalid value/.test(t)))return r(true,'replace a value that breaks a rule');
  return de?r(true,'replace the current value'):r(false,'skipped: already has a value')}).sort((a,b)=>b.ok-a.ok);
const djBao=(c,t)=>{$('#dj-bao').hidden=false;bao('#dj-bao',c,t)};
const djXoa=()=>{DJ=null;$('#dj-bang').hidden=true;$('#dj-chan').hidden=true;$('#dj-bao').hidden=true;$('#dj-dien').disabled=true};
const djDong=()=>{$('#dj-o').value='';djXoa();const h=$('#dj');if(h.open){if(h.close)h.close();else h.open=false}$('#dn-dan').focus()};
$('#dn-dan').onclick=()=>{const sv=$('#dj-svc');sv.replaceChildren(...(DN.service||[]).map(s=>new Option(s.ten,s.key)));if(!(DN.service||[]).length){dnBao('nang','No secret file to fill for this environment yet. Fetch it first.');return}sv.value=DN.service[0].key;
  $('#dj-tua').textContent='Paste JSON or KEY=value into '+String(dnEnv||'').toUpperCase();$('#dj-prod').hidden=!/^prod/i.test(dnEnv||'');djKhoa();$('#dj-o').value='';$('#dj-o').classList.add('an');$('#dj-hien').textContent='Show';$('#dj-de').checked=false;djXoa();
  const m=$('#dj-moc'),t=DN.sua_luc?new Date(DN.sua_luc*1000):null;m.replaceChildren();m.hidden=!t||t.toDateString()===new Date().toDateString();
  if(!m.hidden){const b=el('button','Fetch first','phu j-nut j-nut--phu');b.type='button';b.onclick=()=>{djDong();moMan('fetch')};m.append('The file on this Mac was last changed '+t.toLocaleString()+'. Push to AWS writes the whole service from this file, so an old file can bring old values back. ',b)}
  const h=$('#dj');if(h.showModal)h.showModal();else h.open=true;$('#dj-o').focus()};
const djKhoa=()=>{$('#dj-khoa').textContent='One AWS secret per service: '+$('#dj-svc').value};$('#dj-svc').addEventListener('change',djKhoa);
$('#dj-dong').onclick=djDong;$('#dj').addEventListener('close',()=>{$('#dj-o').value='';djXoa()});
['#dj-o','#dj-svc','#dj-de'].forEach(s=>{$(s).addEventListener('input',djXoa);$(s).addEventListener('change',djXoa)});
$('#dj-hien').onclick=()=>{const o=$('#dj-o');o.classList.toggle('an');$('#dj-hien').textContent=o.classList.contains('an')?'Show':'Hide'};
$('#dj-tep').onclick=()=>$('#dj-file').click();
$('#dj-file').onchange=async()=>{const f=$('#dj-file').files[0];$('#dj-file').value='';if(!f)return;if(f.size>262144){djBao('nang','The file is larger than 256 KB.');return}$('#dj-o').value=await f.text();djXoa();$('#dj-xem').focus()};
$('#dj-xem').onclick=()=>{djXoa();const p=djDoc($('#dj-o').value);if(p.loi){djBao('nang',p.loi);return}const s=(DN.service||[]).find(x=>x.key===$('#dj-svc').value);if(!s)return;
  const rows=djXep(s,p.gt,$('#dj-de').checked),n=rows.filter(r=>r.ok).length;DJ={s,gt:p.gt,rows};
  $('#dj-bang tbody').replaceChildren(...rows.map(r=>{const t=el('tr');t.append(el('td',r.ten,'m'),el('td',(r.ok?'✓ ':r.chan?'⛔ ':'— ')+r.ly_do,'kq '+(r.ok?'ok':r.chan?'nang':'')),el('td',r.byte+(r.byte===1?' byte':' bytes'),'dem'));return t}));
  $('#dj-bang').hidden=false;$('#dj-chan').hidden=false;const nc=rows.filter(r=>r.chan).length;$('#dj-tong').textContent=n+' to fill, '+(rows.length-n-nc)+' skipped'+(nc?', '+nc+' blocked':'')+'. Only these keys of '+s.ten+' can change; every other key stays as it is.';
  const b=$('#dj-dien');b.textContent='Fill '+n+(n===1?' field':' fields');b.disabled=!n;(n?b:$('#dj-o')).focus()};
$('#dj-dien').onclick=()=>{if(!DJ)return;const {s,gt,rows}=DJ,ok=rows.filter(r=>r.ok);ok.forEach(r=>{DIEN[s.key+'|'+r.ten]=gt[r.ten]});
  if(DN_DONG.has(s.ten)){DN_DONG.delete(s.ten);luuDong()}djDong();veDn();
  dnBao('ok','Filled '+ok.length+(ok.length===1?' field':' fields')+' of '+s.ten+' from the paste. Not saved yet: check them, then Save to file.');
  gui('/sm/dan',{env:dnEnv,service:s.ten,so:ok.length}).catch(()=>{});$('#dn-ma').focus()};
let dyMa=null,dyEnv=null;__ENV__.forEach(e=>$('#dy-env').append(new Option(e,e)));lamSeg($('#dy-env'),$('#dy-seg'));
const dyBao=(c,t)=>{$('#dy-bao').hidden=false;bao('#dy-bao',c,t)};const dyHop=()=>[...document.querySelectorAll('#dy-bang input')];
const dyKiem=()=>{const n=dyHop().filter(c=>c.checked).length;$('#dy-dem').textContent='Keys to write: '+n;$('#dy-nut').disabled=!dyMa||!n||$('#dy-o').value!==dyEnv||!coMa('#dy-ma');$('#dy-nut').textContent=n&&dyEnv?'Push '+n+(n===1?' key':' keys')+' to '+dyEnv:'Push to AWS'};
$('#dy-o').oninput=dyKiem;$('#dy-ma').oninput=dyKiem;
const dyLog=t=>{$('#dy-log').textContent=t||'';$('#dy-log-hop').hidden=!t};
const dyVe=k=>{dyMa=k.ma;dyEnv=k.env;$('#dy-bang tbody').replaceChildren(...k.muc.slice().sort((a,b)=>b.ghi-a.ghi).map(m=>{const t=el('tr'),c=el('td');if(m.ghi){const h=el('input');h.type='checkbox';h.style.width='auto';h.checked=m.chon;h.value=m.key;h.setAttribute('aria-label',m.key);h.onchange=dyKiem;c.append(h)}const s=el('td'),d=el('td');s.append(el('span',m.trang_thai,'kq '+(m.trang_thai==='UPDATE'?'vua':'')));
    [['Added',m.them],['Removed',m.bot],['Changed',m.doi]].forEach(([n,l])=>{if(l.length)d.append(el('div',n+': '+l.join(', '),'goi'))});m.canh_bao.forEach(x=>d.append(el('div',x,'hong')));if(!d.firstChild)d.textContent='—';t.append(c,el('td',m.key,'m'),s,d);return t}));
  const co=k.muc.filter(m=>m.ghi).length;$('#dy-xn').hidden=!co;$('#dy-kq').hidden=false;$('#dy-nhan').textContent=`Writes to account ${k.account}, profile ${k.profile}, from ${k.tep} (modified ${k.luc}). Values on AWS are replaced by the values in the file. Jig cannot undo this.`+(k.env==='prod'?' THIS IS PRODUCTION.':'')+` Type ${k.env} to confirm.`;$('#dy-o').value='';$('#dy-ma').value='';dyKiem();
  dyBao(k.env==='prod'||k.muc.some(m=>m.canh_bao.length)?'nang':'ok',co?`Keys different from AWS: ${co}. Nothing written yet. Keys with red warnings start unchecked.`:'File matches AWS, nothing to push.')};
const dyLap=async p=>{dyBao('','Comparing with AWS…');$('#dy-do').disabled=true;try{const k=await gui('/sm/day-lap',{env:$('#dy-env').value,profile:p});dyLog(k.log);if(k.loi){dyBao('nang',k.loi);return}dyVe(k)}catch(x){dyBao('nang','Cannot reach the bridge: '+x)}finally{$('#dy-do').disabled=false}};
$('#dy-env').onchange=()=>{dyMa=null;$('#dy-kq').hidden=true;$('#dy-chon').hidden=true;$('#dy-bao').hidden=true;dyLog('')};
$('#dy-do').onclick=async()=>{dyMa=null;$('#dy-kq').hidden=true;$('#dy-chon').hidden=true;dyBao('','Finding profiles…');$('#dy-do').disabled=true;try{const k=await gui('/sm/do',{env:$('#dy-env').value});dyLog(k.log);const ds=k.profile||[];if(!ds.length){dyBao('nang',k.loi||'No signed-in profile has secrets for this environment. Check AWS sign-in on the Fetch tab.');return}
    if(ds.length===1){await dyLap(ds[0]);return}$('#dy-profile').replaceChildren(...ds.map(p=>el('option',p)));$('#dy-chon').hidden=false;dyBao('ok','Select the right profile for this environment.')}catch(x){dyBao('nang','Cannot reach the bridge: '+x)}finally{$('#dy-do').disabled=false}};
$('#dy-lap').onclick=()=>dyLap($('#dy-profile').value);
$('#dy-nut').onclick=async()=>{const chon=dyHop().filter(c=>c.checked).map(c=>c.value);$('#dy-nut').disabled=true;dyBao('','Writing to AWS…');const r=await gui('/sm/day',{ma:dyMa,xac_nhan:$('#dy-o').value,ma_xn:$('#dy-ma').value,chon});$('#dy-ma').value='';if(r.loi){dyBao('nang',r.loi);if(!r.giu){dyMa=null;$('#dy-kq').hidden=true}dyKiem();return}
  dyMa=null;$('#dy-kq').hidden=true;dyLog(r.log);if(r.ok.length){TIEP={e:dyEnv,sv:[...new Set(r.ok.map(tenKey))]};veTiep()}veMt();dyBao(r.hong.length?'nang':'ok',r.hong.length?`Keys written: ${r.ok.length}. Keys failed: ${r.hong.length} (${r.hong.join(', ')}). See the log.`:`Keys written to AWS: ${r.ok.length}. Pods get the new values only after ExternalSecret syncs and the pods restart.`)};
manCu('tong');veSso();veTep();theoDc();napDn();
// FR-101: Fill đứng đầu vì nó hỏi khi bỏ bản nháp; Find profiles, Compare with code đang chạy thì không đổi env.
lamThanhEnv([$('#dn-env'),$('#env'),$('#dc-env'),$('#dy-env')],[$('#env-seg'),$('#dc-seg'),$('#dn-seg'),$('#dy-seg')],()=>$('#do').disabled?'Finding profiles is still running':dcDang?'Compare with code is still running on '+String(dcDang).toUpperCase():'');

// FR-121: ô Select all ở đầu bảng Secret files (ba trạng thái); Compare selected files nói rõ cần đúng hai tệp và đang chọn mấy.
function veTepHet(){const l=[...document.querySelectorAll('#tep tbody input')].filter(x=>x.type==='checkbox'),n=l.filter(x=>x.checked).length,x=$('#tep-het');x.checked=!!l.length&&n===l.length;x.indeterminate=n>0&&n<l.length;x.disabled=!l.length;$('#so-nut').disabled=n!==2;$('#so-goi').textContent=n===2?'Comparing the two selected files.':'Compare needs exactly two files'+(n?' ('+n+' selected).':'.')}
$('#tep-het').onchange=()=>{const l=[...document.querySelectorAll('#tep tbody input')].filter(x=>x.type==='checkbox'),het=l.length&&l.every(x=>x.checked);l.forEach(x=>{x.checked=!het});veTepHet()};

// FR-103: tab Overview, ma trận service × env từ kết quả Compare with code mới nhất của từng env (/sm/ma-tran). Ô có ký hiệu và chữ (PRD 3b, vòng 3):
// ❌ n to fix, ⛔ breaks a rule (luật viết trong mã), ◌ set · not checked (mã không có luật), ⏳ pushed · deploy to load, ⚠ n to review, ✓ OK, — not checked.
// Lưu vào tệp mà chưa push thì ô ghi fixed in Mac file, not pushed. Mọi ô bấm được; mũi tên đi giữa các ô, Enter mở. Chi tiết: Key, What, Why (tệp:dòng
// từ /sm/vi-tri), Fix. Errors only ẩn hàng toàn ✓. Không có value nào tới trang.
let MT=null,mtChon=null,VT={};
const MT_NHOM=Object.fromEntries(NHOM_DC.map(g=>[g[1],[g[0],g[2]]]));
const mtLuc=e=>MT&&MT.luc&&MT.luc[e];
const mtChu=(o,e)=>{if(!o){const l=mtLuc(e);return[l?'— not checked ('+String(l.luc).slice(0,10)+')':'— not compared yet','chua',l?'not in the comparison of '+l.luc:'not compared yet']}
  if(o.nhan==='repo_trong'||o.nhan==='khong_so')return o.nhan==='repo_trong'?['— empty repo','chua','empty repo, nothing to compare']:['— not compared','chua','Jig cannot read env variables in this code yet'];// FR-144: nhãn, không phải ô lỗi, không phải «set»
  const n=(o.bo_qua||[]).length,d=o.day||null,nap=d&&d.nap?' · loaded since #'+d.nap:'',xem=o.xem?', ⚠ '+o.xem:'',xemTa=o.xem?', '+o.xem+' to review':'',cd=(o.chua_day||[]).length;let r;
  if(cd)r=[(o.loi?'❌ '+o.loi+' · ':'⏳ ')+'fixed in Mac file, not pushed','vua',(o.loi?o.loi+' to fix, ':'')+cd+(cd===1?' field':' fields')+' saved in the Mac file, not pushed to AWS'];
  else if(o.tt==='luat')r=['⛔ '+(o.luat>1?o.luat+' break a rule':'breaks a rule')+xem,'nang',o.luat+(o.luat>1?' values break':' value breaks')+' a rule in the code'+xemTa];
  else if(o.tt==='loi')r=['❌ '+o.loi+' to fix'+xem,'nang',o.loi+' to fix'+xemTa];
  else if(d&&!d.nap)r=['⏳ pushed · deploy to load'+xem,'vua','pushed '+d.luc+', read after the next deploy'+xemTa];
  else if(o.tt==='vua')r=['⚠ '+o.xem+' to review'+nap,'vua',o.xem+' to review'];
  else if(o.tt==='chua_kiem')r=['◌ set · not checked'+nap,'chua',(o.chua_kiem||[]).length+' supplied outside the secret file, not checked'];
  else r=['✓ OK'+nap,'ok','OK'];
  const mp=o.nhan==='mot_phan';return[r[0]+(n?' · '+n+' ignored':'')+(mp?' · partial':''),r[1],r[2]+(n?', '+n+' ignored':'')+(mp?', partial: variable names only':'')]};
const mtLo=o=>!!o&&(['loi','luat','vua'].includes(o.tt)||!!(o.chua_day||[]).length||!!(o.day&&!o.day.nap));
const laProd=e=>/^prod/i.test(e||'');
const veMt=async()=>{$('#mt-moi').disabled=true;VT={};try{MT=await lay('/sm/ma-tran')}catch(e){MT={loi:'Jig cannot be reached.'}}$('#mt-moi').disabled=false;veMtBang();veChuaDay()};
const veMtBang=()=>{const k=MT||{};$('#mt-ct').hidden=true;$('#mt-chu').hidden=true;$('#mt-goi').hidden=true;if(k.loi||!(k.hang||[]).length){$('#mt-hop').hidden=true;$('#mt-dem').textContent='';trangThaiDs($('#mt-rong'),k.loi?'loi':'rong',k.loi?'Could not read comparison results: '+k.loi:'No environment has been compared with code yet.',k.loi?{chu:'Retry',lam:veMt}:{chu:'Go to Compare with code',lam:()=>moMan('doi-chieu')});return}
  $('#mt-rong').hidden=true;$('#mt-hop').hidden=false;const env=k.env,loi=$('#mt-loi').checked;
  $('#mt-dau').replaceChildren(el('th','Service'),...env.map(e=>{const t=el('th',e.toUpperCase()+(laProd(e)?' (production)':''),laProd(e)?'mt-prod':null),l=k.luc[e];t.append(el('div',l?l.luc+(l.che_do==='main'?' · vs main':''):'not compared','goi'));return t}));
  const hang=k.hang.filter(h=>!loi||env.some(e=>mtLo(h.o[e])));
  $('#mt tbody').replaceChildren(...hang.map(h=>{const t=el('tr');t.append(el('td',h.service));env.forEach(e=>{const o=h.o[e],[chu,lop,ta]=mtChu(o,e),c=el('td',null,laProd(e)?'mt-prod':null),b=el('button',chu,'mt-o kq '+lop);b.type='button';b.dataset.o=h.service+'|'+e;const yc=ycCua('sm|'+h.service+'|'+e);if(yc){b.append(el('span',' · requested '+yc.ma,'mt-yc'));b.title=(yc.tt==='gui'?'request sent ':'copied, not sent yet: ')+yc.ma}b.setAttribute('aria-label',h.service+' on '+e.toUpperCase()+': '+ta+(yc?', requested '+yc.ma:''));b.setAttribute('aria-expanded',mtChon===b.dataset.o);b.onclick=()=>{mtChon=mtChon===b.dataset.o?null:b.dataset.o;veMtBang();const n=document.querySelector('#mt-ct h3');if(mtChon&&n)n.focus()};c.append(b);t.append(c)});return t}));
  $('#mt-dem').textContent=hang.length+' of '+k.hang.length+' services';$('#mt-chu').hidden=false;$('#mt-goi').hidden=!!mtChon;if(mtChon)veMtCt()};
// Mũi tên trái/phải/lên/xuống đi giữa các ô của ma trận, Enter (nút) mở chi tiết.
$('#mt').addEventListener('keydown',ev=>{const b=ev.target&&ev.target.closest&&ev.target.closest('button.mt-o'),d={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[ev.key];if(!b||!d)return;
  const ds=[...document.querySelectorAll('#mt tbody tr')].map(t=>[...t.querySelectorAll('button.mt-o')]),r=ds.findIndex(x=>x.includes(b)),n=(ds[r+d[0]]||[])[ds[r].indexOf(b)+d[1]];if(n){ev.preventDefault();n.focus()}});
const MT_DAT=['bat_buoc_thieu','gia_tri_sai','mac_dinh_local','thieu_so_tham_chieu','khong_mac_dinh','bi_mat_rong'];// sửa bằng cách đặt value
const boNgoac=t=>String(t||'').replace(/^\(|\)$/g,'');
const mtCai=(d,E)=>({bat_buoc_thieu:'Code needs this key and has no default. It is not in the '+E+' secret.'+(d.chi_tiet?' Required '+boNgoac(d.chi_tiet)+'.':''),
  gia_tri_sai:'The '+E+' secret has this key, but the value breaks a rule in the code'+(d.chi_tiet?': '+d.chi_tiet:'')+'.',
  mac_dinh_local:'Not set on '+E+'. The code default only works locally'+(d.chi_tiet?' ('+boNgoac(d.chi_tiet)+')':'')+'.',
  thieu_so_tham_chieu:'Not set on '+E+(d.chi_tiet?', but set in '+boNgoac(d.chi_tiet).toUpperCase():'')+'.',
  khong_mac_dinh:'The code reads this key and has no default. It is not set on '+E+'.',
  ngoai_bat_buoc:'Required'+(d.chi_tiet?' '+boNgoac(d.chi_tiet):'')+', and supplied outside the secret file. Check the deploy manifest.',
  bi_mat_rong:'The key is in the '+E+' secret but empty.',nham_moi_truong:'The value points to another environment.',
  co_dieu_kien:'Required only '+(d.chi_tiet?boNgoac(d.chi_tiet):'when another setting is on')+'.',
  nguon_ngoai:'Supplied outside the secret file. The code has no rule Jig can check, so Jig cannot tell if it is valid.',khong_doc:d.chu||''}[d.nhom]||(MT_NHOM[d.nhom]||[])[1]||d.nhom);
const mtViTri=(sv,e,d)=>((VT[sv+'|'+e]||{}).vi_tri||{})[d.bien]||[];
const hoiPt=(d,sv,e,o)=>{const l=mtViTri(sv,e,d).map(x=>x.tep+':'+x.dong);return['Why does '+sv+' fail the secret check on '+e.toUpperCase()+' for '+d.bien+'?','Finding: '+((MT_NHOM[d.nhom]||[])[1]||d.nhom)+(d.chi_tiet?' ('+d.chi_tiet+')':''),'Repo: '+sv+', code at '+[o.ref,String(o.sha||'').slice(0,12)].filter(Boolean).join(' '),...(l.length?['The code reads it at '+l.join(', ')]:[]),'Find where the code reads '+d.bien+' (file:line) and what value it expects. Do not change any files yet.'].join('\n')};
const nut=(t,c,f)=>{const b=el('button',t,c);b.type='button';b.onclick=f;return b};
// Một phát hiện: Key / What / Why / Fix. w = vai này ghi được env này; không ghi được thì không có nút sửa, khối khoá nằm cuối chi tiết.
const mtPhat=(d,sv,e,o,w)=>{const li=el('li'),dl=el('dl',null,'mt-pt'),E=e.toUpperCase(),[cap]=MT_NHOM[d.nhom]||[d.nhom==='nguon_ngoai'?'Info':'Must fix'],fix=cap==='Must fix',lr=d.nhom==='gia_tri_sai';
  const kk=el('dd');kk.append(el('code',d.bien||'—'),' ',el('span',lr?'breaks a rule':fix?'must fix':cap==='Review'?'review':'not checked','kq '+(fix?'nang':cap==='Review'?'vua':'chua')));
  const vt=mtViTri(sv,e,d),ma=[o.ref,String(o.sha||'').slice(0,12)].filter(Boolean).join(' '),why=el('dd',(vt.length?vt.map(x=>x.tep+':'+x.dong).join(', ')+' reads '+d.bien+'. ':VT[sv+'|'+e]?'':'Finding where the code reads it… ')+'Code of '+sv+(ma?' at '+ma:'')+(mtLuc(e)?', compared '+mtLuc(e).luc:'')+'.','goi');
  const fx=el('dd');if(d.bien){if(w&&MT_DAT.includes(d.nhom)){const b=nut('Set value and push to '+E+'…','j-nut '+(fix?'j-nut--chinh':'j-nut--phu'),()=>moSk(e,sv,d.bien,b));b.dataset.ghi=1;fx.append(b)}
    if(vt[0]&&vt[0].url){const a=el('a','Open code','j-nut j-nut--phu');a.href=vt[0].url;a.target='_blank';a.rel='noopener';a.title='Opens '+vt[0].tep+':'+vt[0].dong+' in GitLab at the compared commit';fx.append(a)}
    if(w&&MT_DAT.includes(d.nhom))fx.append(nut('Open in Fill secrets','phu j-nut j-nut--phu',()=>moTruong(e,sv,d.bien)));
    if(top.hoiClaude){const q=nut('Ask Claude','j-nut j-nut--phu hoi-claude',()=>top.hoiClaude(hoiPt(d,sv,e,o)));q.title='Opens Claude on your Host with this finding typed in. Secret values are never included. You press Return to send.';fx.append(q)}
    if(w&&d.nhom!=='nguon_ngoai'&&!(laProd(e)&&fix))fx.append(nutBoQua(li,d.bien,sv,e,()=>veMt()))}
  dl.append(el('dt','Key'),kk,el('dt','What'),el('dd',mtCai(d,E)),el('dt','Why'),why);if(fx.childNodes.length)dl.append(el('dt','Fix'),fx);li.append(dl);return li};
const mtGhi=e=>!(VAI_S&&VAI_S.chi_doc_secret)&&!khoaProdEnv(e);
const mtKhoa=(sv,e,o)=>{const k=el('div',null,'j-bao j-bao--vua khoa-prod mt-khoa'),b=el('button','Copy request for DevOps','j-nut j-nut--chinh'),yc=ycCua('sm|'+sv+'|'+e),cd=VAI_S&&VAI_S.chi_doc_secret&&!khoaProdEnv(e);b.type='button';
  k.append(el('span','🔒 '+(cd?'Read only. Release approvers can look at secrets but not change them. Ask the service owner or DevOps to fix what you find.':PROD_KHOA)+' '),b);if(yc)k.append(el('span',(yc.tt==='gui'?'request sent ':'copied, not sent yet: ')+yc.ma,'goi'));
  b.onclick=()=>hoiYeuCau({khoa:'sm|'+sv+'|'+e,viec:'Fix '+o.ds.filter(d=>d.bien).length+' secret field(s) of '+sv+' on '+e.toUpperCase(),service:sv,env:e,keys:o.ds.filter(d=>d.bien).map(d=>({ten:d.bien,kieu:NHOM_KEY[d.nhom]||'change'})),
    bang_chung:[(MT.luc[e]?'Compare with code on '+e.toUpperCase()+', '+MT.luc[e].luc+(MT.luc[e].che_do==='main'?' (vs main)':' (vs latest build)'):''),...['uat','preprod'].filter(x=>x!==e&&MT.hang.find(h=>h.service===sv)?.o[x]).map(x=>{const c=MT.hang.find(h=>h.service===sv).o[x];return 'On '+x.toUpperCase()+': '+mtChu(c,x)[2]})],
    sau:async()=>{YC=await dsYeuCau();veMtBang()},timNut:()=>document.querySelector('#mt-ct .khoa-prod button')},b);return k};
const mtSo=e=>{if(window.nhanEnv)window.nhanEnv(e);const m=(mtLuc(e)||{}).che_do;if(m)$('#dc-ref').value=m;moMan('doi-chieu');veManDoi();$('#dc-nut').click()};
const veMtCt=()=>{const[sv,e]=mtChon.split('|'),h=(MT.hang||[]).find(x=>x.service===sv),o=h&&h.o[e],ct=$('#mt-ct'),E=e.toUpperCase();if(!h){mtChon=null;ct.hidden=true;return}ct.hidden=false;
  const tua=el('h3',sv+' on '+E+(o?' · '+mtChu(o,e)[2]:''));tua.tabIndex=-1;const w=mtGhi(e),ra=[tua];
  if(!o){const l=mtLuc(e);ra.push(el('p',l?sv+' on '+E+' was not in the last comparison ('+l.luc+').':E+' has not been compared with code yet.','goi'),nut('Compare now','j-nut j-nut--chinh',()=>mtSo(e)));return ct.replaceChildren(...ra)}
  const ds=o.ds.concat((o.chua_kiem||[]).map(b=>({nhom:'nguon_ngoai',bien:b,chi_tiet:''})));
  if((o.chua_day||[]).length){const p=el('p',null,'goi');p.append('Saved to the '+E+' file on this Mac, not pushed to AWS: '+o.chua_day.join(', ')+'. ',nut('Go to Push to AWS','j-nut j-nut--phu',()=>{moMan('day');veManDoi()}));ra.push(p)}
  if(o.day&&!o.day.nap){const p=el('p',null,'goi');p.append('Pushed to AWS '+o.day.luc+'. '+sv+' reads the new value only after a deploy. ',nut('Trigger '+sv+' on '+E+'…','j-nut j-nut--phu',()=>moTrigger(sv,e)));ra.push(p)}
  if(!ds.length)ra.push(el('p','✓ '+sv+' on '+E+': every key the code reads is set'+(o.day&&o.day.nap?', loaded since #'+o.day.nap:'')+'.','goi'));
  else{const l=el('ul',null,'mt-ds');ds.forEach(d=>l.append(mtPhat(d,sv,e,o,w)));ra.push(l)}
  if(!w&&o.ds.some(d=>d.bien))ra.push(mtKhoa(sv,e,o));
  ra.push(nut('Open in Compare with code','phu j-nut j-nut--phu',()=>{if(window.nhanEnv)window.nhanEnv(e);moMan('doi-chieu');veManDoi();theoDc()}));if((o.bo_qua||[]).length)ra.push(khoiBoQua(o.bo_qua));ct.replaceChildren(...ra);
  const kv=sv+'|'+e;if(!VT[kv]&&o.ds.some(d=>d.bien)){VT[kv]={vi_tri:{}};lay('/sm/vi-tri?env='+encodeURIComponent(e)+'&service='+encodeURIComponent(sv)).then(r=>{VT[kv]=r&&r.vi_tri?r:{vi_tri:{}};if(mtChon!==kv||ct.querySelector('form'))return;const tua0=document.activeElement===ct.querySelector('h3');veMtCt();if(tua0){const n=ct.querySelector('h3');if(n)n.focus()}}).catch(()=>{})}};
// Open in Fill secrets: đổi env bằng thanh env chung, mở Fill secrets, chờ tệp nạp xong rồi mở thẻ service và đặt con trỏ vào đúng ô của biến.
const moTruong=async(e,sv,bien)=>{if(window.nhanEnv)window.nhanEnv(e);moMan('dien');if(dnEnv!==$('#dn-env').value)await napDn();for(let i=0;i<40&&dnEnv!==e;i++)await new Promise(r=>setTimeout(r,100));
  const o=[...document.querySelectorAll('#dn-ds input,#dn-ds textarea')].find(x=>x.getAttribute('aria-label')===bien+' in '+sv);if(!o){bao('#dn-bao','vua',bien+' is not in the '+e.toUpperCase()+' secret file for '+sv+'. Add it with + Add field.');$('#dn-bao').hidden=false;return}
  const c=o.closest('.dn-the');if(c&&c.datMo)c.datMo(true);o.focus();if(o.scrollIntoView)o.scrollIntoView({block:'center'})};
$('#mt-moi').onclick=veMt;$('#mt-loi').onchange=veMtBang;veMt();

// FR-98: Ignore with reason. Hỏi lý do tại chỗ, ghi vào .jig/ignore.json của repo devops (/sm/bo-qua); phát hiện đã bỏ qua hiện ở nhóm Ignored kèm lý do,
// không tính vào số phải sửa của Compare with code và ô ❌ của ma trận.
const nutBoQua=(cho,bien,sv,env,sau)=>{const b=el('button','Ignore on '+String(env).toUpperCase()+' only…','j-nut j-nut--lang bq-nut');b.type='button';b.dataset.ghi=1;b.setAttribute('aria-label','Ignore '+bien+' for '+sv+' on '+String(env).toUpperCase()+' with a reason');b.onclick=()=>hoiBoQua(cho,bien,sv,env,sau,b);return b};
const hoiBoQua=(cho,bien,sv,env,sau,nut)=>{cho.querySelectorAll(':scope>.bq').forEach(f=>f.remove());const f=el('form',null,'bq j-hoi'),l=el('label'),o=el('input','','j-o'),ok=el('button','Ignore','j-nut j-nut--chinh'),huy=el('button','Cancel','j-nut j-nut--phu'),loi=el('p','','goi bq-loi');
  l.append('Why can '+bien+' be ignored for '+sv+' on '+String(env).toUpperCase()+'?',o);o.maxLength=300;o.placeholder='Reason, kept in the devops repo with your name and today\'s date';huy.type='button';loi.setAttribute('role','status');
  const dong=()=>{f.remove();if(nut)nut.focus()};huy.onclick=dong;f.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();dong()}};
  f.onsubmit=async e=>{e.preventDefault();if(o.value.trim().length<3){loi.textContent='Write why this finding can be ignored.';o.focus();return}ok.disabled=true;let r;try{r=await gui('/sm/bo-qua',{bien,service:sv,env,ly_do:o.value})}catch(x){r={loi:'Jig cannot be reached.'}}ok.disabled=false;if(r.loi){loi.textContent=r.loi;o.focus();return}f.remove();sau(r)};
  f.append(l,ok,huy,loi);cho.append(f);o.focus()};
const khoiBoQua=ds=>{const d=el('div',null,'nb bq-ds');d.append(el('h3','Ignored · '+ds.length));const u=el('ul');ds.forEach(x=>{const li=el('li');li.append(el('code',x.bien),' '+x.ly_do+' ',el('span','('+[x.nguoi,x.ngay].filter(Boolean).join(', ')+')','goi'));u.append(li)});d.append(u);return d};

// FR-109: vai Release approver có Secrets chỉ đọc. Dòng Read only dưới hàng mục (thấy ở mọi tab); mọi nút ghi khoá, không ẩn, kèm lý do ở title.
// Cầu cũng từ chối các đường ghi (role.refuse_write), nên nút sinh ra sau (Delete, Add missing, Ignore) có khoá trễ vẫn không ghi được.
const CHI_DOC='Read only: your role is Release approver, so Secrets does not write. Change your role in Setup › Your role.';
const khoaGhi=()=>{document.querySelectorAll('#dy-do,#dy-lap,#dy-nut,#dn-nut,[data-ghi]').forEach(b=>{if(!b.disabled||b.title!==CHI_DOC){b.disabled=true;b.title=CHI_DOC;b.setAttribute('aria-disabled','true')}})};
(async()=>{let v=null;try{v=await lay('/vai')}catch(e){}VAI_S=v&&v.vai_ds?v:null;YC=await dsYeuCau();veKhoaProd();if(MT)veMtBang();if(!v||!v.chi_doc_secret)return;document.body.classList.add('chi-doc');const b=el('div',CHI_DOC,'j-bao j-bao--vua chi-doc-bao');b.id='chi-doc';b.setAttribute('role','note');const n=$('#env-chung')||$('.nav');n.after(b);khoaGhi();new MutationObserver(khoaGhi).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']})})();

// FR-120, FR-101: Developer và Release approver không ghi PROD. Ô PROD của ma trận có Copy request for DevOps thay cho Open in Fill secrets và Ignore
// (bảng 3b: không có Ignore cho lỗi must-fix ở PROD); Fill và Push ở PROD khoá nút ghi kèm câu PROD_KHOA và nút yêu cầu. Cầu cũng từ chối (role.refuse_prod).
let VAI_S=null,YC=[];
const ycCua=k=>YC.find(x=>x.khoa===k&&x.tt!=='moi');
const khoaProdEnv=e=>!!(VAI_S&&VAI_S.khoa_prod&&/^prod/i.test(e||''));
const NHOM_KEY={bat_buoc_thieu:'add',thieu_so_tham_chieu:'add',khong_mac_dinh:'add',bi_mat_rong:'change',gia_tri_sai:'change',nham_moi_truong:'change',mac_dinh_local:'add',ngoai_bat_buoc:'add',co_dieu_kien:'add'};
const KHOA_PROD_NUT='#dy-do,#dy-lap,#dy-nut,#dn-nut,#dn-dan';
const veKhoaProd=()=>{const e=window.envDang?envDang():'',on=khoaProdEnv(e);let b=$('#prod-khoa');
  if(!on){if(b){b.remove();document.querySelectorAll(KHOA_PROD_NUT).forEach(n=>{if(n.title===PROD_KHOA){n.title='';n.removeAttribute('aria-disabled');if(n.id!=='dn-nut')n.disabled=false}})}return}
  if(!b){b=el('div',null,'j-bao j-bao--vua khoa-prod');b.id='prod-khoa';b.setAttribute('role','note');const n=el('button','Copy request for DevOps','j-nut j-nut--phu');n.type='button';n.onclick=()=>hoiYeuCau({khoa:'sm-ghi|'+e,viec:'Apply secret changes on '+e.toUpperCase(),service:'',env:e,bang_chung:['Asked from Secrets › '+(document.querySelector('.nav [aria-selected=true]')||{}).textContent]},n);b.append(el('span',PROD_KHOA),n);($('#chi-doc')||$('#env-chung')||$('.nav')).after(b)}
  document.querySelectorAll(KHOA_PROD_NUT).forEach(n=>{n.disabled=true;n.title=PROD_KHOA;n.setAttribute('aria-disabled','true')})};
['#dy-env','#dn-env','#env','#dc-env'].forEach(q=>{const x=$(q);if(x)x.addEventListener('change',()=>setTimeout(()=>{veKhoaProd();veChuaDay();veFt()},0))});
new MutationObserver(()=>{if(khoaProdEnv(window.envDang?envDang():''))document.querySelectorAll(KHOA_PROD_NUT).forEach(n=>{if(!n.disabled)n.disabled=true})}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['disabled']});

// Sinh secret key ngay lúc điền (yêu cầu 23/11; bảng 3b: Generate 32 random bytes cho khoá). Giá trị sinh trên Mac bằng crypto.getRandomValues,
// điền vào ô như khi gõ (oninput, nên Save to file đếm là đã sửa), field bí mật vẫn che. Không gửi đi đâu cho tới khi Save to file.
const SINH=[['32 random bytes · base64','Most keys: 44 characters, 32 bytes of randomness',()=>b64(bytes(32))],['32 random bytes · hex','64 characters 0-9a-f',()=>hex(bytes(32))],
  ['64 random bytes · base64','88 characters, for signing keys that need more',()=>b64(bytes(64))],['UUID','Random v4 UUID',()=>uuid()],['Password · 24 characters','Letters, digits and symbols, no quotes or spaces',()=>matKhau(24)]];
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const b64=u=>btoa(String.fromCharCode(...u));const hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join('');
const uuid=()=>{const u=bytes(16);u[6]=(u[6]&15)|64;u[8]=(u[8]&63)|128;const h=hex(u);return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};
const matKhau=n=>{const c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%+-.:=?@^_~',o=[];while(o.length<n){const x=bytes(1)[0];if(x<256-256%c.length)o.push(c[x%c.length])}return o.join('')};
const nutSinh=(i,ten)=>{const w=el('span',null,'sinh'),b=el('button','Generate','phu j-nut j-nut--lang sinh-nut'),m=el('div',null,'j-menu sinh-menu');b.type='button';b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Generate a value for '+ten);b.title='Generate a random value on this Mac';m.setAttribute('role','menu');m.hidden=true;
  const dong=(ve)=>{m.hidden=true;b.setAttribute('aria-expanded','false');if(ve)b.focus()};
  SINH.forEach(([t,ta,f])=>{const x=el('button',null,'');x.type='button';x.setAttribute('role','menuitem');x.append(el('span',t,'muc-chu'),el('span',ta,'muc-ta'));x.onclick=()=>{i.value=f();if(i.oninput)i.oninput();dong(false);i.focus();$('#dn-bao').hidden=false;bao('#dn-bao','ok','Generated a value for '+ten+' on this Mac. It is saved only when you click Save to file.')};m.append(x)});
  b.onclick=()=>{if(!m.hidden)return dong(true);document.querySelectorAll('.sinh-menu').forEach(n=>{n.hidden=true});m.hidden=false;b.setAttribute('aria-expanded','true');m.querySelector('button').focus()};
  m.onkeydown=e=>{const l=[...m.querySelectorAll('button')],k=l.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();l[(k+(e.key==='ArrowDown'?1:-1)+l.length)%l.length].focus()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dong(true)}else if(e.key==='Tab')dong(false)};
  w.append(b,m);return w};
document.addEventListener('mousedown',e=>{if(!e.target.closest||!e.target.closest('.sinh'))document.querySelectorAll('.sinh-menu').forEach(n=>{if(!n.hidden){n.hidden=true;const b=n.previousElementSibling;if(b)b.setAttribute('aria-expanded','false')}})});

// FR-103 vòng 3 (PRD 3b): Set value and push to <env>… từ ô lỗi. Một đường, nói rõ nó làm gì: lưu field vào tệp trên Mac (/sm/luu, mã xác nhận) rồi đẩy
// đúng secret của service đó (/sm/do → /sm/day-lap → /sm/day), cùng các đường ghi, mã và khoá vai như Fill và Push. Dry-run thấy field khác của service cũng
// lệch AWS thì dừng sau khi lưu, không đẩy kèm. PROD: dải PRODUCTION và gõ tên env mỗi lần. Value sinh trên Mac (Generate 32 random bytes), không hiện ở đâu khác.
let SK=null;
const skBao=(c,t)=>{$('#sk-bao').hidden=false;bao('#sk-bao',c,t)};
const skLuat=(d,b)=>(b?'Too short: '+b+' of '+d.min_byte+' bytes. ':'')+'Code requires at least '+d.min_byte+' bytes ('+d.luat+').';
const skKiem=()=>{if(!SK)return;const v=$('#sk-o').value,b=ngan1(SK.d,v);$('#sk-nut').disabled=!v.trim()||!!b||(laProd(SK.e)&&$('#sk-env').value.trim().toLowerCase()!==SK.e.toLowerCase())||!coMa('#sk-ma');if(SK.d.min_byte)$('#sk-luat').textContent=skLuat(SK.d,b)};
const skDong=()=>{const n=SK&&SK.nut;SK=null;$('#sk-o').value='';$('#sk-ma').value='';$('#sk-env').value='';const h=$('#sk');if(h.open){if(h.close)h.close();else h.open=false}if(n&&n.focus)n.focus()};
const moSk=async(e,sv,f,nutMo)=>{let k;try{k=await lay('/sm/truong?env='+encodeURIComponent(e))}catch(x){k={loi:'Jig cannot be reached.'}}const s=(k.service||[]).find(x=>x.ten===sv),E=e.toUpperCase();
  if(k.loi||!s){const p=el('p',k.loi||sv+' has no secret in the '+E+' file on this Mac. Fetch '+E+' first; Jig adds fields only to secrets that exist.','goi bq-loi');p.setAttribute('role','status');$('#mt-ct').append(p);return}
  const d=s.truong.find(x=>x.ten===f)||{ten:f,bi_mat:true,min_byte:0,luat:''};SK={e,sv,f,key:s.key,d,nut:nutMo,luu:false,profile:''};
  $('#sk-tua').textContent='Set '+f+' on '+E;$('#sk-prod').hidden=!laProd(e);
  $('#sk-goi').textContent='Saves to '+k.tep+' on this Mac and pushes this one field to AWS '+E+' ('+s.key+'). Other keys are not touched: if other fields of '+sv+' also differ from AWS, Jig saves to the file and does not push. Secret values are never copied from another environment.';
  $('#sk-o').value='';$('#sk-o').classList.toggle('an',d.bi_mat!==false);$('#sk-hien').textContent='Show';$('#sk-hien').hidden=d.bi_mat===false;$('#sk-luat').hidden=!d.min_byte;$('#sk-luat').textContent=d.min_byte?skLuat(d,0):'';
  $('#sk-env-nhan').hidden=!laProd(e);$('#sk-env').value='';$('#sk-ma').value='';$('#sk-chon').hidden=true;$('#sk-bao').hidden=true;$('#sk-nut').textContent='Save and push to AWS '+E;skKiem();
  const h=$('#sk');if(h.showModal)h.showModal();else h.open=true;$('#sk-o').focus()};
$('#sk-o').oninput=skKiem;$('#sk-env').oninput=skKiem;$('#sk-ma').oninput=skKiem;$('#sk-dong').onclick=skDong;$('#sk-huy').onclick=skDong;$('#sk').addEventListener('close',()=>{if(SK)skDong()});
$('#sk-hien').onclick=()=>{const o=$('#sk-o');o.classList.toggle('an');$('#sk-hien').textContent=o.classList.contains('an')?'Show':'Hide'};
$('#sk-sinh').onclick=()=>{$('#sk-o').value=SINH[0][2]();skKiem();$('#sk-o').focus()};
$('#sk-nut').onclick=async()=>{const x=SK;if(!x)return;const ma=$('#sk-ma').value,v=$('#sk-o').value,E=x.e.toUpperCase(),dung=t=>{skBao('nang',t);x.dung=true};$('#sk-nut').disabled=true;x.dung=false;
  try{if(!x.luu){skBao('','Saving to the file…');const r=await gui('/sm/luu',{env:x.e,thay:{[x.key]:{[x.f]:v}},ma_xn:ma});if(r.loi)return dung(r.loi);x.luu=true;veMt()}
    if(!x.profile){skBao('','Finding the AWS profile…');const p=await gui('/sm/do',{env:x.e}),ds=p.profile||[];if(!ds.length)return dung('Saved to the file, not pushed: '+(p.loi||'no signed-in profile has secrets for '+E+'.')+' Sign in to AWS, then push from Push to AWS.');
      if(ds.length>1&&$('#sk-chon').hidden){$('#sk-profile').replaceChildren(...ds.map(n=>el('option',n)));$('#sk-chon').hidden=false;skBao('ok','Saved to the file. Choose the profile for '+E+', then press Save and push again.');return}
      x.profile=ds.length>1?$('#sk-profile').value:ds[0]}
    skBao('','Comparing with AWS…');const k=await gui('/sm/day-lap',{env:x.e,profile:x.profile});if(k.loi)return dung('Saved to the file, not pushed: '+k.loi);
    const m=(k.muc||[]).find(y=>y.key===x.key);if(!m||!m.ghi){skBao('ok','Saved to the file. AWS already has this value: nothing to push.');return}
    const khac=[...m.them,...m.doi,...m.bot].filter(f=>f!==x.f);if(khac.length||m.bot.length||m.canh_bao.length)return dung('Saved to the file, not pushed: other fields of '+x.sv+' also differ from AWS ('+(khac.join(', ')||m.canh_bao.join(' '))+'). Review them in Push to AWS.');
    skBao('','Writing to AWS…');const r=await gui('/sm/day',{ma:k.ma,xac_nhan:x.e,ma_xn:ma,chon:[x.key]});if(r.loi||(r.hong||[]).length)return dung('Saved to the file, not pushed: '+(r.loi||'AWS did not take it. See Push to AWS.'));
    skDong();TIEP={e:x.e,sv:[x.sv]};veTiep();veMt();if(!soDien()&&dnEnv===x.e)napDn()}
  catch(z){dung('Cannot reach the bridge: '+z)}finally{if(SK)skKiem()}};
// PRD 3b: sau Push, dải Next: service đọc key mới chỉ sau deploy, nút Trigger mở Jenkins Trigger qua shell (top.moTrigger nếu shell có, không thì sang Jenkins).
let TIEP=null;
const tenKey=k=>String(k).replace(/\/+$/,'').split('/').pop().replace(/^aeh-[a-z]+-/,'');
const moTrigger=(sv,e)=>{try{if(top.moTrigger)return top.moTrigger(sv,e)}catch(x){}try{top.location.hash='jenkins'}catch(x){}};
const veTiep=()=>['#mt-tiep','#dy-tiep'].forEach(q=>{const w=$(q);w.replaceChildren();if(!TIEP)return;const b=el('div',null,'j-bao j-bao--vua mt-tiep'),E=String(TIEP.e).toUpperCase();b.setAttribute('role','note');
  b.append(el('span','Next: '+TIEP.sv.join(', ')+' on '+E+(TIEP.sv.length>1?' read':' reads')+' the new key only after a deploy.'),...TIEP.sv.map(x=>nut('Trigger '+x+' on '+E+'…','j-nut j-nut--chinh',()=>moTrigger(x,TIEP.e))),nut('Not now','j-nut j-nut--lang',()=>{TIEP=null;veTiep()}));w.append(b)});
// PRD 3b: badge «n not pushed» trên tab Push to AWS và dải «n fields saved… not in AWS yet» ở các tab khác (trừ Overview, Push). Số lấy từ /sm/ma-tran
// (chua_day: field đã lưu vào tệp mà chưa push, cầu ghi khi Save, Add missing; xoá khi Push hay Fetch). Discard: Fetch lại env đó (tệp hiện tại thành back-up).
const soChuaDay=e=>Object.values(((MT||{}).chua_day||{})[e]||{}).reduce((a,x)=>a+x.length,0);
const veChuaDay=()=>{const e=window.envDang?envDang():'',n=soChuaDay(e),b=$('#dy-chua'),man=(document.querySelector('.man.dang')||{}).id||'';b.textContent=n?n+' not pushed':'';b.hidden=!n;let w=$('#chua-day');
  if(!n||man==='m-day'||man==='m-tong'){if(w)w.remove();return}
  if(!w){w=el('div',null,'j-bao j-bao--vua chua-day');w.id='chua-day';w.setAttribute('role','note');($('#prod-khoa')||$('#chi-doc')||$('#env-chung')||$('.nav')).after(w)}const E=e.toUpperCase();
  w.replaceChildren(n+(n===1?' field':' fields')+' saved to the '+E+' file on this Mac, not in AWS yet. ',nut('Go to Push to AWS','j-nut j-nut--chinh',()=>{moMan('day');veManDoi()}),' ',
    nut('Discard','j-nut j-nut--phu',()=>{moMan('fetch');veManDoi();const p=$('#ft-bo');p.hidden=false;p.textContent='To discard the '+n+' saved '+(n===1?'field':'fields')+', fetch '+E+' again: Fetch replaces the file with what is in AWS and keeps the current file as a back-up.'}))};
// PRD 3b: dòng Fetched today … · n services · m fields hay Last fetched … của env đang chọn (/sm/tep: tom).
const veFt=()=>{const o=$('#ft-tt'),e=$('#env').value,t=TEP_TOM&&TEP_TOM.tom&&TEP_TOM.tom[e];if(!o)return;if(!t){o.textContent='No '+String(e).toUpperCase()+' secret file on this Mac yet.';return}
  const so=' · '+t.so_service+(t.so_service===1?' service':' services')+' · '+t.so_field+(t.so_field===1?' field':' fields');o.textContent=t.fetch&&t.fetch.slice(0,10)===TEP_TOM.hom_nay?'✓ Fetched today '+t.fetch.slice(11)+so:(t.fetch?'Last fetched '+t.fetch:'Last fetched: not recorded by this Jig')+so};
// PRD 3b (FR-101): thanh env không hiện ở tab Overview.
const veThanh=()=>{if(window.anThanhEnv)window.anThanhEnv($('#m-tong').classList.contains('dang'))};
const veManDoi=()=>{veThanh();veChuaDay()};
document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>setTimeout(veManDoi,0)));
document.querySelectorAll('.man').forEach(x=>new MutationObserver(veManDoi).observe(x,{attributes:true,attributeFilter:['class']}));
// Mở Fill secrets (bấm mục, Khung mở lại Secrets, app được focus lại): tệp trên Mac khác tệp đang hiện thì đọc lại.
const dnMo=()=>{if($('#m-dien').classList.contains('dang'))dnKiemTep()};new MutationObserver(dnMo).observe($('#m-dien'),{attributes:true,attributeFilter:['class']});window.khiMo=dnMo;addEventListener('focus',dnMo);
// Phối hợp Jenkins (View in Secrets ở hộp duyệt build): sessionStorage['jig-secret-o'] = {tab:'tong', service, env}. Đọc một lần khi nạp và khi trang
// hiện lại, mở Overview đúng ô service × env (khối chi tiết hiện khi ma trận nạp xong), rồi xoá khoá.
const docO=()=>{let v=null,x=null;try{v=sessionStorage.getItem('jig-secret-o');x=v?JSON.parse(v):null}catch(e){}if(!v)return;
  // FR-136: ô của Project khác là việc của trang sắp nạp cho Project đó, đừng lấy mất.
  if(x&&x.du_an&&daTrang()&&x.du_an!==daTrang())return;try{sessionStorage.removeItem('jig-secret-o')}catch(e){}
  if(!x||!x.service||!x.env)return;moMan('tong');veManDoi();mtChon=String(x.service)+'|'+String(x.env).toLowerCase();if(MT&&MT.hang)veMtBang()};
addEventListener('focus',docO);document.addEventListener('visibilitychange',()=>{if(!document.hidden)docO()});
veManDoi();veFt();docO();
// FR-136: Secrets không gộp. Màn gộp có thanh chọn Project ở đầu; mọi chỗ ghi đòi mã nêu tên Project ở dòng đầu. Chưa có workspace thì không có gì.
const DA_HOP=['#f3','#se-form','#m-dien .chan-luu','#sk','#dy-xn','#m-tep .j-the'],veDa=()=>{let h=$('#chon-da');if(!h&&gopDs()){h=el('div',null,'hang');h.id='chon-da';$('.nav').after(h)}if(h)chonDa(h);DA_HOP.forEach(q=>{const o=$(q);if(o)hopDa(o)})};
window.khiWs=()=>{veDa();if(DN.service)dnGhi()};
// PRD Jig Midnight Q-M6: trang 1.22 mở trong ngăn kéo của màn Secrets mới (/secret/cu?man=dien|doi-chieu&env=<env>): đúng mục, đúng env.
try{const q=new URLSearchParams(location.search),m=q.get('man'),e=q.get('env');if(m&&$('#m-'+m)){moMan(m);if(e&&m==='dien'&&$('#dn-env').querySelector('option[value="'+e+'"]')){$('#dn-env').value=e;veDnEnv();$('#dn-env').onchange()}if(e&&m==='doi-chieu'&&$('#dc-env').querySelector('option[value="'+e+'"]')){$('#dc-env').value=e;veDcEnv();theoDc()}}}catch(x){}
