/* 산림 지도 — KML 도면, 내 위치, 지점·사진·경로·측정 기록 */
(async()=>{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=(m,ms=2500)=>{const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',ms)};
const CAP=window.Capacitor,NATIVE=!!(CAP&&CAP.isNativePlatform&&CAP.isNativePlatform());
const plug=n=>NATIVE&&CAP.Plugins&&CAP.Plugins[n];
if(NATIVE)document.documentElement.classList.add('native');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const PAL=['#ff3b30','#ffcc00','#34c759','#00c7ff','#ff2d92','#ff9500','#af52de','#ffffff','#5ac8fa','#a2845e'];
const KINDS=[['감염목','#e53935'],['벌채목','#fb8c00'],['확인 필요','#f9c80e'],['시설·기타','#1e88e5'],['메모','#6d6d6d']];
const kindColor=k=>(KINDS.find(x=>x[0]===k)||KINDS[4])[1];
const TYPE_LABEL={point:'지점',photo:'사진',track:'경로',line:'거리',area:'면적'};
const pad=n=>String(n).padStart(2,'0');
const fmtTime=t=>{const d=new Date(t);return `${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
const stamp=()=>{const d=new Date();return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`};

/* ---------- 거리·면적 계산 ---------- */
const R=6371008.8,rad=Math.PI/180;
function hav(a,b){const dp=(b[0]-a[0])*rad,dl=(b[1]-a[1])*rad;const h=Math.sin(dp/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dl/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
const pathLen=(p,closed)=>{let s=0;for(let i=1;i<p.length;i++)s+=hav(p[i-1],p[i]);if(closed&&p.length>2)s+=hav(p[p.length-1],p[0]);return s};
function areaOf(p){if(p.length<3)return 0;let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=(b[1]-a[1])*rad*(2+Math.sin(a[0]*rad)+Math.sin(b[0]*rad))}return Math.abs(s*R*R/2)}
const fmtLen=m=>m<1000?`${Math.round(m).toLocaleString()} m`:`${(m/1000).toFixed(2)} km`;
const fmtArea=a=>`${Math.round(a).toLocaleString()} ㎡ (${(a/10000).toFixed(2)} ha)`;

/* ---------- EPSG:5186 (중부원점 GRS80 TM) ---------- */
function to5186(lat,lon){
  const a=6378137,f=1/298.257222101,lat0=38*rad,lon0=127*rad,FE=200000,FN=600000;
  const e2=f*(2-f),ep2=e2/(1-e2),p=lat*rad,l=lon*rad;
  const M=x=>a*((1-e2/4-3*e2**2/64-5*e2**3/256)*x-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*x)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*x)-(35*e2**3/3072)*Math.sin(6*x));
  const N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep2*Math.cos(p)**2,A=(l-lon0)*Math.cos(p);
  const x=FE+N*(A+(1-T+C)*A**3/6+(5-18*T+T**2+72*C-58*ep2)*A**5/120);
  const y=FN+(M(p)-M(lat0)+N*Math.tan(p)*(A**2/2+(5-T+9*C+4*C**2)*A**4/24+(61-58*T+T**2+600*C-330*ep2)*A**6/720));
  return [x,y];
}
function from5186(x,y){
  const a=6378137,f=1/298.257222101,lat0=38*rad,lon0=127*rad,FE=200000,FN=600000;
  const e2=f*(2-f),ep2=e2/(1-e2),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const M=v=>a*((1-e2/4-3*e2**2/64-5*e2**3/256)*v-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*v)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*v)-(35*e2**3/3072)*Math.sin(6*v));
  const mu=(M(lat0)+(y-FN))/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));
  const p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
  const C1=ep2*Math.cos(p1)**2,T1=Math.tan(p1)**2,sn=Math.sin(p1),N1=a/Math.sqrt(1-e2*sn*sn),R1=a*(1-e2)/(1-e2*sn*sn)**1.5,D=(x-FE)/N1;
  const lat=p1-(N1*Math.tan(p1)/R1)*(D**2/2-(5+3*T1+10*C1-4*C1**2-9*ep2)*D**4/24+(61+90*T1+298*C1+45*T1**2-252*ep2-3*C1**2)*D**6/720);
  const lon=lon0+(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1**2+8*ep2+24*T1**2)*D**5/120)/Math.cos(p1);
  return [lat/rad,lon/rad];
}
const coordTxt=(lat,lon)=>{const [x,y]=to5186(lat,lon);return `위도 ${lat.toFixed(6)}, 경도 ${lon.toFixed(6)}<br>EPSG:5186 X ${x.toFixed(1)} · Y ${y.toFixed(1)}`};

/* ---------- 저장소 (IndexedDB) ---------- */
const DB=new Promise((ok,no)=>{
  const r=indexedDB.open('forest',2);
  r.onupgradeneeded=()=>{const d=r.result;
    if(!d.objectStoreNames.contains('files'))d.createObjectStore('files',{keyPath:'id'});
    if(!d.objectStoreNames.contains('items'))d.createObjectStore('items',{keyPath:'id'});
    if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
});
const tx=async(store,mode,fn)=>{const db=await DB;return new Promise((ok,no)=>{const t=db.transaction(store,mode);const r=fn(t.objectStore(store));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})};
const db={
  all:s=>tx(s,'readonly',o=>o.getAll()),
  put:(s,v)=>tx(s,'readwrite',o=>o.put(v)),
  del:(s,id)=>tx(s,'readwrite',o=>o.delete(id)),
  get:(s,k)=>tx(s,'readonly',o=>o.get(k)),
  set:(k,v)=>tx('kv','readwrite',o=>o.put(v,k)),
};
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});

/* ---------- 지도 ---------- */
const KEY=(localStorage.getItem('kakaoKey')||window.KAKAO_KEY||'').trim();
const map=await MapKit.create($('map'),[36.385,127.487],14,KEY);
document.body.classList.add('m-'+map.kind);
const baseNames=map.baseNames;
let baseIdx=+(localStorage.getItem('base-'+map.kind)||0)%baseNames.length;
const setBase=i=>{baseIdx=i;map.setBase(baseNames[i]);$('bBase').textContent=baseNames[i];localStorage.setItem('base-'+map.kind,i)};
setBase(baseIdx);
$('bBase').onclick=()=>setBase((baseIdx+1)%baseNames.length);
if(KEY&&map.kind!=='kakao')setTimeout(()=>toast('카카오맵을 불러오지 못해 예비 지도로 열었어요. 인터넷과 카카오 키 설정을 확인해 주세요.',5000),800);

let mode=null; // null | 'point' | 'measure'
const popupAt=(ll,html)=>map.popup(ll,html);
map.setClickHook(ll=>{if(mode==='measure'){msAdd(ll);return true}return !!mode});

/* ---------- 깨진 한글 복구 (UTF-8을 CP949로 잘못 읽은 경우) ---------- */
let rev=null;
function buildRev(){
  rev=new Map();
  let dec;try{dec=new TextDecoder('euc-kr')}catch(e){return}
  for(let a=0x81;a<=0xFE;a++)for(let b=0x41;b<=0xFE;b++){
    const c=dec.decode(Uint8Array.of(a,b));
    if(c.length===1&&c!=='�'&&!rev.has(c))rev.set(c,[a,b]);
  }
  if(!rev.has('궗')){ // CP949 확장 한글은 유니코드 순서대로 배치됨
    const pos=[];
    for(let a=0x81;a<=0xC6;a++){
      const tr=[];for(let b=0x41;b<=0x5A;b++)tr.push(b);for(let b=0x61;b<=0x7A;b++)tr.push(b);for(let b=0x81;b<=(a<=0xA0?0xFE:0xA0);b++)tr.push(b);
      for(const b of tr){if(a===0xC6&&b>0x52)break;pos.push([a,b])}
    }
    let i=0;
    for(let u=0xAC00;u<=0xD7A3&&i<pos.length;u++){const ch=String.fromCharCode(u);if(!rev.has(ch))rev.set(ch,pos[i++])}
  }
}
const DICT=['미감염목','작업로개설','사업구역','단목벌채','피해고사목','감염목','고사목','작업로','벌채','훈증','파쇄','임도','경계','구역','대상지','제외지'];
function fixName(s){
  if(!s||!/[^\x00-\x7f]/.test(s))return s;
  if(!rev)buildRev();
  if(!rev||!rev.size)return s;
  const bytes=[];
  for(const ch of s){const cp=ch.codePointAt(0);if(cp<0x80)bytes.push(cp);else{const b=rev.get(ch);if(b)bytes.push(...b);else bytes.push(0xFF)}}
  let r=new TextDecoder('utf-8').decode(Uint8Array.from(bytes));
  if((r.match(/[가-힣]/g)||[]).length<2)return s;
  for(const w of DICT){
    const re=new RegExp([...w].map(c=>`(?:${c}|\\uFFFD{1,3})`).join(''),'g');
    r=r.replace(re,m=>{let lit=0;for(const c of w)if(m.includes(c))lit++;return lit>=Math.min(2,w.length)?w:m});
  }
  return r.replace(/(\d+)�+(?=$|\W)/g,'$1주').replace(/�+/g,'?');
}

/* ---------- KML 도면 ---------- */
const coordsOf=el=>el?el.textContent.trim().split(/\s+/).map(t=>t.split(',').map(Number)).filter(p=>p.length>=2&&isFinite(p[0])&&isFinite(p[1])).map(p=>[p[1],p[0]]):[];
function parseKML(text){
  const xml=new DOMParser().parseFromString(text,'application/xml');
  if(xml.getElementsByTagName('parsererror').length)throw new Error('KML 형식이 아닙니다');
  const out=[];
  for(const pm of xml.getElementsByTagName('Placemark')){
    let layer='';
    for(const sd of pm.getElementsByTagName('SimpleData'))if(sd.getAttribute('name')==='Layer'){layer=sd.textContent;break}
    if(!layer)for(const d of pm.getElementsByTagName('Data'))if(/layer|레이어/i.test(d.getAttribute('name')||'')){layer=d.textContent.trim();break}
    if(!layer){let f=pm.parentNode;while(f&&f.nodeName!=='Folder'&&f.nodeName!=='Document')f=f.parentNode;
      const n=f&&[...f.children].find(c=>c.nodeName==='name');layer=n?n.textContent:'기본'}
    const nm=[...pm.children].find(c=>c.nodeName==='name');
    const g=[];
    for(const ls of pm.getElementsByTagName('LineString'))g.push({t:'l',c:coordsOf(ls.getElementsByTagName('coordinates')[0])});
    for(const pg of pm.getElementsByTagName('Polygon')){const rings=[...pg.getElementsByTagName('LinearRing')].map(r=>coordsOf(r.getElementsByTagName('coordinates')[0]));if(rings.length)g.push({t:'p',c:rings})}
    for(const pt of pm.getElementsByTagName('Point')){const p=coordsOf(pt.getElementsByTagName('coordinates')[0])[0];if(p)g.push({t:'m',c:p})}
    if(g.length)out.push({layer,name:nm?nm.textContent:'',g});
  }
  return out;
}
const files=new Map();
let settings={};try{settings=JSON.parse(localStorage.getItem('layerSet')||'{}')}catch(e){}
const saveSet=()=>{try{localStorage.setItem('layerSet',JSON.stringify(settings))}catch(e){}};

function addFile(rec,fit){
  let feats;try{feats=parseKML(rec.text)}catch(e){toast(rec.name+': '+e.message);return}
  const layers=new Map();let i=0;
  for(const f of feats){
    if(!layers.has(f.layer)){
      const key=rec.id+'|'+f.layer,st=settings[key]||{};
      layers.set(f.layer,{key,label:st.label||fixName(f.layer)||'(이름 없음)',color:st.color||PAL[i++%PAL.length],on:st.on!==false,count:0,shapes:[]});
    }
    const ly=layers.get(f.layer);ly.count++;
    for(const g of f.g){
      const show=ll=>popupAt(ll,`<div class="pop"><b>${esc(ly.label)}</b>${f.name?'<div>'+esc(f.name)+'</div>':''}<div class="s">${esc(rec.name)}</div></div>`);
      let o;
      if(g.t==='l')o=map.line(g.c,{color:ly.color,weight:3});
      else if(g.t==='p')o=map.polygon(g.c,{color:ly.color,weight:3,fill:.12});
      else{o=map.html(g.c,`<div class="kdot" style="background:${ly.color}"></div>`,{onClick:show});o.isDot=true}
      if(!o.isDot)o.onClick(show);
      ly.shapes.push(o);
    }
  }
  for(const ly of layers.values())if(ly.on)ly.shapes.forEach(o=>o.show(true));
  files.set(rec.id,{id:rec.id,name:rec.name,layers});
  renderSheet();
  if(fit)fitAll();
}
function fitAll(){
  const b=[];
  for(const f of files.values())for(const ly of f.layers.values())if(ly.on)for(const o of ly.shapes)for(const p of o.bounds())b.push(p);
  if(b.length){setFollow(false);map.fit(b,30)}else toast('표시할 도면이 없어요. KML 열기를 눌러주세요.');
}
const restyle=ly=>ly.shapes.forEach(o=>o.isDot?o.el.style.background=ly.color:o.style({color:ly.color}));
const storeLy=ly=>{settings[ly.key]={label:ly.label,color:ly.color,on:ly.on};saveSet()};
function renderSheet(){
  const el=$('files');
  if(!files.size){el.innerHTML='<p class="empty">아직 불러온 도면이 없어요. 위의 <b>KML 열기</b>를 눌러 파일을 선택하세요. KMZ도 돼요.</p>';return}
  el.innerHTML=[...files.values()].map(f=>`<div class="file" data-f="${esc(f.id)}">
    <div class="file-h"><span>${esc(f.name)}</span><button class="btn soft sm" data-del>삭제</button></div>
    ${[...f.layers.values()].map(ly=>`<div class="lay" data-k="${esc(ly.key)}">
      <input type="checkbox" ${ly.on?'checked':''} aria-label="보이기">
      <input type="color" value="${esc(ly.color)}" aria-label="색">
      <span class="nm">${esc(ly.label)} <span class="ct">${ly.count}개</span></span>
      <button class="btn soft sm" data-ren>이름</button></div>`).join('')}
  </div>`).join('');
}
const findLy=el=>{const f=files.get(el.closest('[data-f]').dataset.f);const k=el.closest('[data-k]')?.dataset.k;return {f,ly:k&&[...f.layers.values()].find(l=>l.key===k)}};
$('files').addEventListener('change',e=>{
  const {ly}=findLy(e.target);if(!ly)return;
  if(e.target.type==='checkbox'){ly.on=e.target.checked;ly.shapes.forEach(o=>o.show(ly.on))}
  if(e.target.type==='color'){ly.color=e.target.value;restyle(ly)}
  storeLy(ly);
});
// 두 번 눌러 확인하는 삭제 버튼
function confirmTap(b,label){
  if(b.dataset.sure)return true;
  b.dataset.sure=1;const old=b.textContent;b.textContent=label||'한 번 더 누르면 삭제';b.style.background='#ffd9d6';b.style.color='#b00';
  setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=old;b.style.background='';b.style.color=''}},3000);
  return false;
}
$('files').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const {f,ly}=findLy(b);
  if(b.hasAttribute('data-ren')){const r=await editDlg({title:'레이어 이름 바꾸기',name:ly.label,noMemo:true});if(r&&r.name){ly.label=r.name;storeLy(ly);renderSheet()}}
  if(b.hasAttribute('data-del')&&confirmTap(b)){for(const l of f.layers.values())l.shapes.forEach(o=>o.remove());files.delete(f.id);await db.del('files',f.id);renderSheet();toast('도면을 삭제했어요')}
});
$('bFit').onclick=fitAll;
$('bOpen').onclick=()=>$('fi').click();
$('fi').onchange=async e=>{
  for(const file of e.target.files){
    try{
      let text;
      if(/\.kmz$/i.test(file.name)){
        const zip=await JSZip.loadAsync(file);const k=Object.values(zip.files).find(z=>/\.kml$/i.test(z.name));
        if(!k)throw new Error('KMZ 안에 KML이 없어요');text=await k.async('string');
      }else text=await file.text();
      const rec={id:uid(),name:file.name,text,added:Date.now()};
      await db.put('files',rec).catch(()=>toast('저장 공간이 부족해 다음에는 다시 열어야 해요'));
      addFile(rec,true);toast(file.name+' 불러옴');
    }catch(err){toast(file.name+': '+err.message,4000)}
  }
  e.target.value='';
};

/* ---------- 시트·패널 열고 닫기 ---------- */
const sheets=['sheet','list','menu'];
const openSheet=id=>{sheets.forEach(s=>$(s).classList.toggle('open',s===id&&!$(s).classList.contains('open')))};
$('bLayers').onclick=()=>openSheet('sheet');
$('bMenu').onclick=()=>{endMode();openSheet('menu');showStore()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{const p=b.closest('.sheet,.panel');p.classList.remove('open');if(p.id==='pPoint'||p.id==='pMeasure')endMode()});

/* ---------- 편집 대화상자 ---------- */
let dlgKind=null;
function editDlg({title,name='',memo='',kind=null,img=null,info='',noMemo=false,okText='저장'}){
  return new Promise(res=>{
    $('dlgT').textContent=title;$('dlgName').value=name;$('dlgMemo').value=memo;$('dlgInfo').innerHTML=info;$('dlgOk').textContent=okText;
    $('dlgImg').hidden=!img;if(img)$('dlgImg').src=img;
    $('dlgMemo').parentNode.querySelector('label[for=dlgMemo]').hidden=noMemo;$('dlgMemo').hidden=noMemo;
    $('dlgKindWrap').hidden=kind===null;dlgKind=kind;
    $('dlgKinds').innerHTML=KINDS.map(([k,c])=>`<button type="button" data-k="${k}" style="background:${c}" class="${k===kind?'on':''}">${k}</button>`).join('');
    $('dlg').classList.add('open');
    const done=v=>{$('dlg').classList.remove('open');$('dlgOk').onclick=$('dlgNo').onclick=null;res(v)};
    $('dlgOk').onclick=()=>done({name:$('dlgName').value.trim(),memo:$('dlgMemo').value.trim(),kind:dlgKind});
    $('dlgNo').onclick=()=>done(null);
  });
}
$('dlgKinds').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;dlgKind=b.dataset.k;[...$('dlgKinds').children].forEach(x=>x.classList.toggle('on',x===b))});

/* ---------- 내 기록 (지점·사진·경로·측정) ---------- */
const items=new Map(); // id -> item
const itemLayers=new Map();
const urls=new Map();
const photoURL=it=>{if(!it.photo)return it.thumb;if(!urls.has(it.id))urls.set(it.id,URL.createObjectURL(it.photo));return urls.get(it.id)};

function itemSummary(it){
  if(it.type==='track'||it.type==='line')return fmtLen(pathLen(it.latlngs));
  if(it.type==='area')return fmtArea(areaOf(it.latlngs));
  return it.kind||'';
}
function trackStats(it){
  const len=pathLen(it.latlngs),min=it.end?(it.end-it.created)/60000:0;
  const dur=min<1?'1분 미만':`${min>=60?Math.floor(min/60)+'시간 ':''}${Math.round(min%60)}분`;
  let h=`<div>길이 <b>${fmtLen(len)}</b>${it.end?` · ${dur}${min>=1?` · 평균 ${(len/1000/(min/60)).toFixed(1)} km/h`:''}`:''}</div>`;
  const al=(it.alts||[]).filter(v=>v!=null);
  if(al.length>1){
    let up=0;for(let i=1;i<al.length;i++){const d=al[i]-al[i-1];if(d>0)up+=d}
    const lo=Math.min(...al),hi=Math.max(...al),W=220,H=60,sp=Math.max(hi-lo,1);
    const pts=al.map((v,i)=>`${(i/(al.length-1)*W).toFixed(1)},${(H-4-(v-lo)/sp*(H-8)).toFixed(1)}`).join(' ');
    h+=`<div class="s">고도 ${lo}~${hi} m · 오르막 누적 ${Math.round(up)} m</div><svg class="elev" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#ff2d92" stroke-width="2"/></svg>`;
  }
  return h;
}
function itemPopup(it){
  const ll=it.latlng||it.latlngs[0];
  let extra='';
  if(it.type==='area')extra=`<div>면적 <b>${fmtArea(areaOf(it.latlngs))}</b><br>둘레 ${fmtLen(pathLen(it.latlngs,true))}</div>`;
  else if(it.type==='line')extra=`<div>길이 <b>${fmtLen(pathLen(it.latlngs))}</b></div>`;
  else if(it.type==='track')extra=trackStats(it);
  return `<div class="pop"><b>${esc(it.name)}</b> <span class="s">${TYPE_LABEL[it.type]}${it.kind?' · '+esc(it.kind):''}</span>
    ${it.thumb?`<img src="${it.thumb}" data-act="view" data-id="${it.id}" alt="사진">`:''}
    ${extra}${it.memo?`<div class="m">${esc(it.memo)}</div>`:''}
    <div class="s">${fmtTime(it.created)}${it.latlng?'<br>'+coordTxt(ll[0],ll[1]):''}${it.acc?` · 오차 ±${Math.round(it.acc)}m`:''}</div>
    <div class="row"><button class="btn soft sm" data-act="edit" data-id="${it.id}">수정</button><button class="btn soft sm" data-act="del" data-id="${it.id}">삭제</button></div></div>`;
}
function drawItem(it){
  if(itemLayers.has(it.id))itemLayers.get(it.id).remove();
  const show=ll=>popupAt(it.latlng||ll,itemPopup(it));
  let o;
  if(it.type==='point')o=map.html(it.latlng,`<div class="pinw"><div class="pin" style="background:${kindColor(it.kind)}"></div></div>`,{anchor:[.5,1],onClick:show,z:4});
  else if(it.type==='photo')o=map.html(it.latlng,`<div class="ph" style="background-image:url('${it.thumb}')"></div>`,{onClick:show,z:4});
  else{
    if(it.type==='area')o=map.polygon([it.latlngs],{color:'#ff9500',weight:3,fill:.2,dash:true,z:2});
    else if(it.type==='line')o=map.line(it.latlngs,{color:'#ff9500',weight:4,dash:true,z:2});
    else o=map.line(it.latlngs,{color:'#ff2d92',weight:4,opacity:.9,z:2});
    o.show(true);o.onClick(show);
  }
  itemLayers.set(it.id,o);
}
async function saveItem(it){items.set(it.id,it);drawItem(it);renderList();try{await db.put('items',it)}catch(e){toast('저장에 실패했어요: 저장 공간을 확인해 주세요',4000)}}
async function delItem(id){
  itemLayers.get(id)?.remove();itemLayers.delete(id);items.delete(id);
  if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
  await db.del('items',id);renderList();map.closePopup();toast('삭제했어요');
}
async function editItem(id){
  const it=items.get(id);if(!it)return;
  const r=await editDlg({title:TYPE_LABEL[it.type]+' 수정',name:it.name,memo:it.memo,kind:it.type==='point'||it.type==='photo'?(it.kind||'메모'):null,img:it.thumb});
  if(!r)return;Object.assign(it,{name:r.name||it.name,memo:r.memo,kind:r.kind??it.kind});await saveItem(it);map.closePopup();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const id=b.dataset.id,act=b.dataset.act;if(act==='foundSave')return;e.stopPropagation();
  if(act==='edit')editItem(id);
  if(act==='del'&&confirmTap(b,'한 번 더'))delItem(id);
  if(act==='view'){$('viewImg').src=photoURL(items.get(id));$('viewDel').dataset.id=id;$('viewer').classList.add('open')}
  if(act==='go'){const it=items.get(id);openSheet(null);setFollow(false);
    if(it.latlng)map.view(it.latlng,Math.max(map.zoom(),17));else map.fit(it.latlngs,50);
    setTimeout(()=>popupAt(it.latlng||it.latlngs[Math.floor(it.latlngs.length/2)],itemPopup(it)),350)}
},true);
$('viewClose').onclick=()=>$('viewer').classList.remove('open');
$('viewDel').onclick=e=>{if(!confirmTap(e.currentTarget,'한 번 더 누르면 삭제'))return;$('viewer').classList.remove('open');delItem(e.currentTarget.dataset.id)};

/* 기록 목록 */
let filter='all';
function renderList(){
  const counts={all:items.size};for(const it of items.values()){const k=it.type==='line'||it.type==='area'?'measure':it.type;counts[k]=(counts[k]||0)+1}
  $('filters').innerHTML=[['all','전체'],['point','지점'],['photo','사진'],['track','경로'],['measure','측정']].map(([k,l])=>`<button class="btn sm ${filter===k?'dark':'soft'}" data-flt="${k}">${l} ${counts[k]||0}</button>`).join('');
  const list=[...items.values()].filter(it=>filter==='all'||it.type===filter||(filter==='measure'&&(it.type==='line'||it.type==='area'))).sort((a,b)=>b.created-a.created);
  $('items').innerHTML=list.length?list.map(it=>{
    const bg=it.type==='photo'?`background-image:url('${it.thumb}')`:`background:${it.type==='point'?kindColor(it.kind):it.type==='track'?'#ff2d92':'#ff9500'}`;
    return `<div class="item"><div class="ic" style="${bg}">${it.type==='photo'?'':TYPE_LABEL[it.type][0]}</div>
      <div class="tx"><b>${esc(it.name)}</b><span>${TYPE_LABEL[it.type]} · ${esc(itemSummary(it))} · ${fmtTime(it.created)}</span></div>
      <button class="btn soft sm" data-act="go" data-id="${it.id}">보기</button><button class="btn soft sm" data-act="del" data-id="${it.id}">삭제</button></div>`}).join('')
    :'<p class="empty">아직 기록이 없어요. 아래 도구로 지점, 사진, 경로, 측정을 남겨보세요.</p>';
}
$('filters').addEventListener('click',e=>{const b=e.target.closest('[data-flt]');if(b){filter=b.dataset.flt;renderList()}});
$('tList').onclick=()=>{endMode();openSheet('list')};

/* ---------- 내 위치 ---------- */
let lastAlt=null,me=null,acc=null,follow=true,last=null,lastAcc=null,lastAt=0,heading=null,firstFix=true;
function onPos(p){
  const {latitude:lat,longitude:lon,accuracy:ac}=p.coords;lastAlt=p.coords.altitude!=null?Math.round(p.coords.altitude):null;last=[lat,lon];lastAcc=ac;lastAt=Date.now();
  if(!me){acc=map.circle(last,ac,{color:'#2b7fff'});me=map.html(last,'<div class="me"><div class="cone" id="cone"></div><div class="dot"></div></div>',{z:9})}
  else{me.setPos(last);acc.setPos(last);acc.setRadius(ac)}
  if(firstFix){firstFix=false;if(follow)map.view(last,Math.max(map.zoom(),16))}
  else if(follow&&!mode)map.pan(last);
  applyHeading();
  $('info').innerHTML=`<b>내 위치</b> <span class="sub">오차 ±${Math.round(ac)}m</span><div class="sub">${coordTxt(lat,lon)}</div>`;
  if(!bgId)trackPoint(lat,lon,ac,p.timestamp);
}
function onErr(e){
  const m=e.code===1?'위치 권한이 꺼져 있어요. 설정 > 개인정보 보호 > 위치 서비스에서 Safari(또는 산림지도)를 "앱을 사용하는 동안"으로 바꿔주세요.':'위치를 찾는 중이에요. 하늘이 보이는 곳에서 잠시 기다려 주세요.';
  $('info').innerHTML=`<b>위치를 못 찾았어요</b><div class="sub">${esc(m)}</div>`;
}
if('geolocation' in navigator)navigator.geolocation.watchPosition(onPos,onErr,{enableHighAccuracy:true,maximumAge:1000,timeout:30000});
else onErr({code:0});
function setFollow(v){follow=v;$('bMe').classList.toggle('on',v)}
setFollow(true);
map.onDragStart(()=>setFollow(false));
$('bMe').onclick=()=>{if(follow){setFollow(false);toast('내 위치 따라가기를 껐어요');return}setFollow(true);if(last)map.view(last,Math.max(map.zoom(),17));else toast('아직 위치를 찾는 중이에요');keepAwake()};
const freshGPS=()=>last&&Date.now()-lastAt<60000;

/* 방향 */
function applyHeading(){const c=document.getElementById('cone');if(!c)return;if(heading==null){c.style.display='none';return}c.style.display='block';c.style.transform=`rotate(${heading}deg)`}
function onOri(e){let h=e.webkitCompassHeading;if(h==null&&e.absolute&&e.alpha!=null)h=360-e.alpha;if(h==null)return;heading=(h+(screen.orientation?.angle||window.orientation||0)+360)%360;applyHeading()}
let compassOn=false;
$('bCompass').onclick=async()=>{
  if(compassOn){compassOn=false;window.removeEventListener('deviceorientation',onOri,true);window.removeEventListener('deviceorientationabsolute',onOri,true);
    heading=null;applyHeading();$('bCompass').classList.remove('on');toast('방향 표시를 껐어요');return}
  try{
    if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
      const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){toast('방향 권한이 거부됐어요');return}
    }
    window.addEventListener('deviceorientation',onOri,true);window.addEventListener('deviceorientationabsolute',onOri,true);
    compassOn=true;$('bCompass').classList.add('on');toast('휴대폰이 향한 방향을 파란 부채꼴로 보여줘요');
  }catch(err){toast('이 기기에서는 방향을 쓸 수 없어요')}
};

/* 화면 꺼짐 방지 */
let lock=null;
async function keepAwake(){try{if('wakeLock' in navigator&&!lock){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')keepAwake()});
document.addEventListener('click',keepAwake,{once:true});

/* ---------- 모드 ---------- */
function endMode(){
  if(mode==='measure')clearMeasure();
  mode=null;$('cross').classList.remove('on');$('pPoint').classList.remove('open');$('pMeasure').classList.remove('open');
  $('tPoint').classList.remove('on');$('tMeasure').classList.remove('on');
}
function startMode(m){endMode();openSheet(null);map.closePopup();mode=m;if(trk)$('pTrack').classList.remove('open')}

/* ---------- 지점 ---------- */
$('tPoint').onclick=()=>{if(mode==='point'){endMode();return}startMode('point');$('cross').classList.add('on');$('pPoint').classList.add('open')};
async function addPoint(ll,ac){
  const n=[...items.values()].filter(i=>i.type==='point').length+1;
  const r=await editDlg({title:'지점 저장',name:`지점 ${n}`,kind:localStorage.getItem('lastKind')||'감염목',info:coordTxt(ll[0],ll[1])});
  if(!r)return;
  localStorage.setItem('lastKind',r.kind);
  await saveItem({id:uid(),type:'point',name:r.name||`지점 ${n}`,kind:r.kind,memo:r.memo,latlng:ll,acc:ac||null,created:Date.now()});
  toast('지점을 저장했어요');
}
$('ptCenter').onclick=()=>{addPoint(map.center())};
$('ptMe').onclick=()=>{if(!freshGPS()){toast('아직 내 위치를 못 찾았어요');return}addPoint(last.slice(),lastAcc)};

/* ---------- 사진 ---------- */
$('tPhoto').onclick=()=>{endMode();$('fPhoto').click()};
function loadImg(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>ok({im,u});im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('사진을 읽을 수 없어요'))};im.src=u})}
function shrink(im,max,q,type='image/jpeg'){
  const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');
  c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  return {c,blob:()=>new Promise(r=>c.toBlob(r,type,q)),url:()=>c.toDataURL(type,q)};
}
$('fPhoto').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    const {im,u}=await loadImg(file);
    const big=await shrink(im,1600,.82).blob();const thumb=shrink(im,240,.7).url();URL.revokeObjectURL(u);
    let ll,ac=null,where;
    if(freshGPS()){ll=last.slice();ac=lastAcc;where=`내 위치 (오차 ±${Math.round(ac)}m)`}
    else{ll=map.center();where='GPS가 없어 지도 가운데'}
    const n=[...items.values()].filter(i=>i.type==='photo').length+1;
    const r=await editDlg({title:'사진 저장',name:`사진 ${n}`,kind:localStorage.getItem('lastKind')||'감염목',img:thumb,info:`${where}<br>${coordTxt(ll[0],ll[1])}`});
    if(!r)return;
    await saveItem({id:uid(),type:'photo',name:r.name||`사진 ${n}`,kind:r.kind,memo:r.memo,latlng:ll,acc:ac,photo:big,thumb,created:Date.now()});
    toast('사진을 저장했어요');
  }catch(err){toast(err.message||'사진 저장에 실패했어요',4000)}
};

/* ---------- 경로 기록 ---------- */
let trk=null,trkLine=null,trkTimer=null,trkSaveAt=0,bgId=null;
// 아이폰 앱에서는 화면이 꺼져도 위치를 받는 네이티브 기능으로 기록
async function bgStart(){
  const BG=plug('BackgroundGeolocation');if(!BG||bgId)return;
  try{bgId=await BG.addWatcher({backgroundMessage:'경로를 기록하고 있어요',backgroundTitle:'산림지도',requestPermissions:true,stale:false,distanceFilter:3},(loc,err)=>{
    if(err){if(err.code==='NOT_AUTHORIZED'){toast('위치 권한을 "항상"으로 바꿔야 화면이 꺼져도 기록돼요',5000);BG.openSettings&&BG.openSettings()}return}
    if(loc)trackPoint(loc.latitude,loc.longitude,loc.accuracy,loc.time,false,loc.altitude);
  });$('trkNote').textContent='화면을 꺼도 계속 기록돼요.'}catch(e){bgId=null}
}
async function bgStop(){const BG=plug('BackgroundGeolocation');if(BG&&bgId){try{await BG.removeWatcher({id:bgId})}catch(e){}}bgId=null}
function trackUI(){
  const on=!!trk;$('tTrack').classList.toggle('on',on);$('tTrackL').textContent=on?'기록 중':'경로 기록';
  if(!on){$('pTrack').classList.remove('open');clearInterval(trkTimer);return}
  const upd=()=>{const s=Math.floor((Date.now()-trk.start)/1000);$('trkTime').textContent=`${Math.floor(s/3600)?Math.floor(s/3600)+':':''}${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;$('trkDist').textContent=fmtLen(trk.dist)+` · 점 ${trk.pts.length}개`};
  upd();clearInterval(trkTimer);trkTimer=setInterval(upd,1000);
}
function startTrack(resume){
  trk=resume||{start:Date.now(),pts:[],dist:0};
  trkLine=map.line(trk.pts.map(p=>[p[0],p[1]]),{color:'#ff2d92',weight:4,z:5});trkLine.show(true);
  trackUI();$('pTrack').classList.add('open');keepAwake();bgStart();
  if(!resume&&freshGPS())trackPoint(last[0],last[1],lastAcc,Date.now(),true);
}
function trackPoint(lat,lon,ac,t,force,alt=lastAlt){
  if(!trk)return;
  if(!force&&ac>35)return;                     // 너무 부정확한 위치는 버림
  const lp=trk.pts[trk.pts.length-1];
  if(lp){const d=hav(lp,[lat,lon]);if(!force&&d<Math.max(3,ac/3))return;trk.dist+=d}
  trk.pts.push([+lat.toFixed(7),+lon.toFixed(7),Math.round(ac),t,alt==null?null:Math.round(alt)]);trkLine.add([lat,lon]);
  if(Date.now()-trkSaveAt>5000){trkSaveAt=Date.now();db.set('track',trk).catch(()=>{})}
}
async function stopTrack(){
  const t=trk;trk=null;clearInterval(trkTimer);bgStop();
  if(trkLine){trkLine.remove();trkLine=null}
  await db.set('track',null).catch(()=>{});trackUI();
  if(t.pts.length<2){toast('움직인 거리가 없어 저장하지 않았어요');return}
  const d=new Date(t.start);
  const r=await editDlg({title:'경로 저장',name:`경로 ${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`,info:`길이 ${fmtLen(t.dist)} · ${Math.round((Date.now()-t.start)/60000)}분 · 점 ${t.pts.length}개`});
  const it={id:uid(),type:'track',name:(r&&r.name)||'경로',memo:r?r.memo:'',latlngs:t.pts.map(p=>[p[0],p[1]]),times:t.pts.map(p=>p[3]),alts:t.pts.map(p=>p[4]??null),created:t.start,end:Date.now()};
  await saveItem(it);toast('경로를 저장했어요');
}
$('tTrack').onclick=()=>{endMode();if(trk)$('pTrack').classList.toggle('open');else startTrack()};
$('trkHide').onclick=()=>$('pTrack').classList.remove('open');
$('trkStop').onclick=e=>{if(confirmTap(e.currentTarget,'한 번 더 눌러 끝내기'))stopTrack()};

/* ---------- 측정 ---------- */
let msMode='line',msPts=[],msLayer=null,msVx=[];
function drawMeasure(){
  if(msLayer)msLayer.remove();msVx.forEach(v=>v.remove());msVx=[];
  msLayer=msMode==='area'&&msPts.length>2?map.polygon([msPts],{color:'#ff9500',weight:3,fill:.2,z:6}):map.line(msPts,{color:'#ff9500',weight:4,z:6});msLayer.show(true);
  msPts.forEach(p=>msVx.push(map.html(p,'<div class="vx"></div>',{z:7})));
  const n=msPts.length;
  if(msMode==='line'){$('msOut').textContent=n<2?'지도를 눌러 점을 찍으세요':fmtLen(pathLen(msPts));$('msSub').textContent=`점 ${n}개`}
  else{$('msOut').textContent=n<3?'점을 3개 이상 찍으세요':fmtArea(areaOf(msPts));$('msSub').textContent=`점 ${n}개`+(n>2?` · 둘레 ${fmtLen(pathLen(msPts,true))}`:'')}
}
function clearMeasure(){msPts=[];if(msLayer){msLayer.remove();msLayer=null}msVx.forEach(v=>v.remove());msVx=[]}
let msLast=0;
function msAdd(ll){const t=Date.now(),lp=msPts[msPts.length-1];if(lp&&t-msLast<400&&hav(lp,ll)<2)return;msLast=t;msPts.push(ll);drawMeasure()}
$('tMeasure').onclick=()=>{if(mode==='measure'){endMode();return}startMode('measure');$('tMeasure').classList.add('on');$('pMeasure').classList.add('open');drawMeasure()};
$('msMode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;msMode=b.dataset.m;[...$('msMode').children].forEach(x=>x.classList.toggle('on',x===b));drawMeasure()});
map.onClick(ll=>{if(mode==='measure')msAdd(ll);else map.closePopup()});
$('msUndo').onclick=()=>{msPts.pop();drawMeasure()};
$('msMe').onclick=()=>{if(!freshGPS()){toast('아직 내 위치를 못 찾았어요');return}msPts.push(last.slice());drawMeasure();toast(`내 위치를 점으로 추가 (오차 ±${Math.round(lastAcc)}m)`,1500)};
$('msSave').onclick=async()=>{
  const need=msMode==='area'?3:2;if(msPts.length<need){toast(`점을 ${need}개 이상 찍어주세요`);return}
  const pts=msPts.slice(),tp=msMode,val=tp==='area'?fmtArea(areaOf(pts)):fmtLen(pathLen(pts));
  const r=await editDlg({title:(tp==='area'?'면적':'거리')+' 저장',name:`${tp==='area'?'면적':'거리'} ${val.split(' (')[0]}`,info:val});
  if(!r)return;
  await saveItem({id:uid(),type:tp,name:r.name||val,memo:r.memo,latlngs:pts,created:Date.now()});
  clearMeasure();drawMeasure();toast('저장했어요');
};

/* ---------- 내보내기 ---------- */
const kmlColor=hex=>{const h=hex.replace('#','');return 'ff'+h.slice(4,6)+h.slice(2,4)+h.slice(0,2)};
const xe=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const cstr=pts=>pts.map(p=>`${p[1]},${p[0]},0`).join(' ');
function buildKML(withPhotos){
  const styles=KINDS.map(([k,c],i)=>`<Style id="k${i}"><IconStyle><color>${kmlColor(c)}</color><Icon><href>http://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style>`).join('')+
    `<Style id="trk"><LineStyle><color>${kmlColor('#ff2d92')}</color><width>4</width></LineStyle></Style><Style id="ms"><LineStyle><color>${kmlColor('#ff9500')}</color><width>3</width></LineStyle><PolyStyle><color>40${kmlColor('#ff9500').slice(2)}</color></PolyStyle></Style>`;
  const groups={point:[],photo:[],track:[],line:[],area:[]};
  for(const it of [...items.values()].sort((a,b)=>a.created-b.created)){
    const d=new Date(it.created),when=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const data=[['종류',TYPE_LABEL[it.type]],['구분',it.kind],['메모',it.memo],['시각',when]];
    let geo,style='ms';
    if(it.latlng){const [x,y]=to5186(it.latlng[0],it.latlng[1]);data.push(['EPSG5186_X',x.toFixed(2)],['EPSG5186_Y',y.toFixed(2)]);if(it.acc)data.push(['GPS오차m',Math.round(it.acc)]);
      geo=`<Point><coordinates>${it.latlng[1]},${it.latlng[0]},0</coordinates></Point>`;style='k'+Math.max(0,KINDS.findIndex(k=>k[0]===it.kind))}
    else if(it.type==='area'){data.push(['면적㎡',Math.round(areaOf(it.latlngs))]);const r=it.latlngs.concat([it.latlngs[0]]);geo=`<Polygon><outerBoundaryIs><LinearRing><coordinates>${cstr(r)}</coordinates></LinearRing></outerBoundaryIs></Polygon>`}
    else{data.push(['길이m',Math.round(pathLen(it.latlngs))]);geo=`<LineString><tessellate>1</tessellate><coordinates>${it.latlngs.map((p,i)=>`${p[1]},${p[0]},${(it.alts&&it.alts[i])??0}`).join(' ')}</coordinates></LineString>`;if(it.type==='track')style='trk'}
    const desc=(it.memo?xe(it.memo)+'<br>':'')+(withPhotos&&it.type==='photo'?`<img src="files/${it.id}.jpg" width="400">`:'');
    groups[it.type].push(`<Placemark><name>${xe(it.name)}</name>${desc?`<description><![CDATA[${desc}]]></description>`:''}<styleUrl>#${style}</styleUrl><ExtendedData>${data.filter(x=>x[1]!=null&&x[1]!=='').map(([k,v])=>`<Data name="${k}"><value>${xe(v)}</value></Data>`).join('')}</ExtendedData>${geo}</Placemark>`);
  }
  const folders=Object.entries(groups).filter(([,v])=>v.length).map(([k,v])=>`<Folder><name>${TYPE_LABEL[k]}</name>${v.join('')}</Folder>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>산림지도 기록 ${stamp()}</name>${styles}${folders}</Document></kml>`;
}
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
async function deliver(blob,name){
  const FS=plug('Filesystem'),SH=plug('Share');
  if(FS&&SH){try{const w=await FS.writeFile({path:name,data:await b64(blob),directory:'CACHE'});await SH.share({title:name,files:[w.uri]});return}catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('공유 실패: '+(e&&e.message||e),4000);return}}
  const f=new File([blob],name,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f],title:name});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},5000);toast('파일을 저장했어요 (파일 앱 > 다운로드)',3500);
}
$('expKml').onclick=()=>{if(!items.size){toast('내보낼 기록이 없어요');return}deliver(new Blob([buildKML(false)],{type:'application/vnd.google-earth.kml+xml'}),`산림기록_${stamp()}.kml`)};
$('expKmz').onclick=async()=>{
  if(!items.size){toast('내보낼 기록이 없어요');return}
  toast('파일을 만드는 중…',8000);
  const zip=new JSZip();zip.file('doc.kml',buildKML(true));
  for(const it of items.values())if(it.type==='photo'&&it.photo)zip.file(`files/${it.id}.jpg`,it.photo);
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.google-earth.kmz'});
  $('toast').style.display='none';deliver(blob,`산림기록_${stamp()}.kmz`);
};

/* ---------- 지도 겹쳐보기 (카카오: 지형도·지적편집도) ---------- */
let ovOn={};try{ovOn=JSON.parse(localStorage.getItem('overlays')||'{}')}catch(e){}
if(map.overlayNames.length){
  $('ovl').innerHTML=map.overlayNames.map(n=>`<label><input type="checkbox" data-ov="${n}" ${ovOn[n]?'checked':''}>${n}</label>`).join('');
  map.overlayNames.forEach(n=>{if(ovOn[n])map.setOverlay(n,true)});
  $('ovl').addEventListener('change',e=>{const n=e.target.dataset.ov;ovOn[n]=e.target.checked;map.setOverlay(n,ovOn[n]);localStorage.setItem('overlays',JSON.stringify(ovOn))});
}else $('ovl').hidden=true;

/* ---------- 메뉴: 카카오 키 ---------- */
$('mKey').onclick=()=>{$('keyBox').hidden=!$('keyBox').hidden;$('findBox').hidden=$('offBox').hidden=true;$('keyIn').value=localStorage.getItem('kakaoKey')||''};
$('keySave').onclick=()=>{const v=$('keyIn').value.trim();if(!/^[0-9a-f]{32}$/i.test(v)){toast('키는 32자리 영문·숫자예요. 다시 확인해 주세요.');return}localStorage.setItem('kakaoKey',v);location.reload()};
$('keyClear').onclick=()=>{localStorage.removeItem('kakaoKey');location.reload()};

/* ---------- 메뉴: 좌표 찾기 ---------- */
$('mFind').onclick=()=>{$('findBox').hidden=!$('findBox').hidden;$('offBox').hidden=$('keyBox').hidden=true;if(!$('findBox').hidden)$('findIn').focus()};
let found=null;
$('findGo').onclick=()=>{
  const n=($('findIn').value.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
  if(n.length<2){toast('숫자 두 개를 입력해 주세요');return}
  let ll;
  if(Math.abs(n[0])<=90&&Math.abs(n[1])<=180)ll=[n[0],n[1]];
  else if(n[0]>1000&&n[1]>1000)ll=from5186(n[0],n[1]);
  if(!ll||Math.abs(ll[0])>90){toast('좌표 형식을 확인해 주세요');return}
  if(found)found.remove();
  found=map.html(ll,'<div class="found"></div>',{z:8});found.ll=ll;
  openSheet(null);setFollow(false);map.view(ll,17);
  const d=last?` · 내 위치에서 ${fmtLen(hav(last,ll))}`:'';
  setTimeout(()=>popupAt(ll,`<div class="pop"><b>찾은 위치</b><div class="s">${coordTxt(ll[0],ll[1])}${d}</div><div class="row"><button class="btn soft sm" data-act="foundSave">지점으로 저장</button></div></div>`),300);
};
document.addEventListener('click',e=>{if(e.target.closest('[data-act=foundSave]')&&found){e.stopPropagation();map.closePopup();addPoint(found.ll)}},true);

/* ---------- 메뉴: 지도 받아두기 ---------- */
const TILE_CACHE='tiles-v1';
function baseTemplates(){
  return map.tileTemplates(baseNames[baseIdx]);
}
function tileList(z0,z1){
  const out=[],[sw,ne]=map.viewBounds();
  for(const t of baseTemplates())for(let z=z0;z<=Math.min(z1,t.max);z++){
    const a=map.project([ne[0],sw[1]],z).divideBy(256).floor(),b=map.project([sw[0],ne[1]],z).divideBy(256).floor();
    for(let x=a.x;x<=b.x;x++)for(let y=a.y;y<=b.y;y++){
      const s=typeof t.sub==='string'?t.sub:t.sub.join('');
      out.push(L.Util.template(t.url,{x,y,z,s:s[Math.abs(x+y)%s.length]}));
    }
  }
  return out;
}
function offOptions(){
  const z=Math.round(map.zoom());$('offBase').textContent=baseNames[baseIdx];
  const opts=[[2,'보통 (지금보다 2단계 확대까지)'],[3,'자세히 (3단계)'],[4,'아주 자세히 (4단계)']];
  $('offZoom').innerHTML=opts.map(([d,l])=>`<option value="${d}">${l}</option>`).join('');
  $('offZoom').value=localStorage.getItem('offZ')||'3';offEst();
}
function offEst(){
  const z=Math.round(map.zoom()),n=tileList(Math.max(z-2,1),z+ +$('offZoom').value).length;
  $('offEst').textContent=`약 ${n.toLocaleString()}장, ${Math.max(1,Math.round(n*25/1024))} MB 정도`+(n>6000?' · 너무 많아요. 지도를 더 확대한 뒤 받아주세요.':'');
  $('offGo').disabled=n>6000;
}
$('offZoom').onchange=()=>{localStorage.setItem('offZ',$('offZoom').value);offEst()};
$('mOffline').onclick=()=>{$('offBox').hidden=!$('offBox').hidden;$('findBox').hidden=$('keyBox').hidden=true;if(!$('offBox').hidden)offOptions()};
let offRun=null;
$('offGo').onclick=async()=>{
  if(offRun){offRun.stop=true;return}
  if(!('caches' in window)){toast('이 브라우저는 지도 저장을 지원하지 않아요');return}
  const z=Math.round(map.zoom()),list=tileList(Math.max(z-2,1),z+ +$('offZoom').value);
  const cache=await caches.open(TILE_CACHE);offRun={stop:false};let done=0,fail=0;
  $('offProg').hidden=false;$('offGo').textContent='멈추기';keepAwake();
  const worker=async()=>{while(list.length&&!offRun.stop){const u=list.pop();
    try{if(!(await cache.match(u))){const r=await fetch(u,{mode:'no-cors'});await cache.put(u,r)}}catch(e){fail++}
    done++;$('offBar').style.width=(done/(done+list.length)*100)+'%';$('offEst').textContent=`${done.toLocaleString()}장 저장 중…`}};
  await Promise.all([worker(),worker(),worker(),worker(),worker(),worker()]);
  const stopped=offRun.stop;offRun=null;$('offGo').textContent='받기';
  $('offEst').textContent=stopped?`멈췄어요 (${done.toLocaleString()}장 저장됨)`:`완료: ${done.toLocaleString()}장 저장${fail?`, ${fail}장 실패`:''}`;showStore();
};
$('offClear').onclick=async e=>{if(!confirmTap(e.currentTarget,'한 번 더 누르면 지워요'))return;if('caches' in window)await caches.delete(TILE_CACHE);toast('받아둔 지도를 지웠어요');showStore()};
async function showStore(){
  try{const e=await navigator.storage.estimate();$('storeInfo').textContent=`이 앱이 쓰는 저장 공간: ${(e.usage/1048576).toFixed(1)} MB`}catch(x){}
}

/* ---------- 시작 ---------- */
db.all('files').then(list=>{list.sort((a,b)=>a.added-b.added).forEach(r=>addFile(r,false));if(list.length&&!last){setFollow(false);fitAll();setFollow(true)}else renderSheet()}).catch(()=>renderSheet());
db.all('items').then(list=>{list.forEach(it=>{items.set(it.id,it);drawItem(it)});renderList()}).catch(()=>renderList());
db.get('kv','track').then(t=>{if(t&&t.pts){startTrack(t);toast('이전 경로 기록을 이어서 하고 있어요',3500)}}).catch(()=>{});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
