/* 지도 어댑터: 카카오맵(기본)과 Leaflet(카카오 키가 없을 때 예비)을 같은 방식으로 다루게 함.
   좌표는 항상 [위도, 경도] 배열로 주고받는다. zoom 값은 Leaflet 기준(카카오 level = 20 - zoom). */
window.MapKit=(()=>{
const z2lv=z=>Math.min(14,Math.max(1,Math.round(20-z)));
const lv2z=l=>20-l;

/* ---------- 카카오맵 ---------- */
function kakaoAdapter(el,center,zoom){
  const K=kakao.maps,LL=(p)=>new K.LatLng(p[0],p[1]),P=ll=>[ll.getLat(),ll.getLng()];
  const map=new K.Map(el,{center:LL(center),level:z2lv(zoom)});
  map.setCopyrightPosition(K.CopyrightPosition.BOTTOMLEFT,true);
  let clickHook=null; // 모드(측정 등)에서 도형 위를 눌러도 지도 클릭으로 처리
  const types={'일반':K.MapTypeId.ROADMAP,'스카이뷰':K.MapTypeId.HYBRID,'위성만':K.MapTypeId.SKYVIEW};
  const overlays={'지형도':K.MapTypeId.TERRAIN,'지적편집도':K.MapTypeId.USE_DISTRICT};
  let pop=null;
  function shape(obj,getPath){
    let shown=false;
    return {
      show(v){if(v===shown)return;shown=v;obj.setMap(v?map:null)},
      style(o){obj.setOptions(o.color?{strokeColor:o.color,fillColor:o.color}:o)},
      bounds(){return getPath()},
      onClick(fn){K.event.addListener(obj,'click',e=>{const ll=P(e.latLng);if(clickHook&&clickHook(ll))return;fn(ll)})},
      remove(){obj.setMap(null);shown=false},
      setPath(pts){obj.setPath(pts.map(LL))},
    };
  }
  const dash=o=>o.dash?'dash':'solid';
  return {
    kind:'kakao',
    baseNames:Object.keys(types),overlayNames:Object.keys(overlays),
    setBase(n){map.setMapTypeId(types[n])},
    setOverlay(n,on){on?map.addOverlayMapTypeId(overlays[n]):map.removeOverlayMapTypeId(overlays[n])},
    line(pts,o={}){const ln=new K.Polyline({path:pts.map(LL),strokeColor:o.color,strokeWeight:o.weight||3,strokeOpacity:o.opacity??1,strokeStyle:dash(o),zIndex:o.z||1});let p=pts;const s=shape(ln,()=>p);s.setPath=q=>{p=q;ln.setPath(q.map(LL))};s.add=q=>{p=p.concat([q]);ln.setPath(p.map(LL))};return s},
    polygon(rings,o={}){const pg=new K.Polygon({path:rings.map(r=>r.map(LL)),strokeColor:o.color,strokeWeight:o.weight||3,strokeStyle:dash(o),fillColor:o.color,fillOpacity:o.fill??.15,zIndex:o.z||1});let p=rings;const s=shape(pg,()=>p.flat());s.setPath=q=>{p=[q];pg.setPath(q.map(LL))};return s},
    html(pos,content,o={}){ // content: HTML 문자열, anchor: [x,y] 0~1
      const div=document.createElement('div');div.innerHTML=content;const el=div.firstElementChild||div;
      const ov=new K.CustomOverlay({position:LL(pos),content:el,xAnchor:o.anchor?o.anchor[0]:.5,yAnchor:o.anchor?o.anchor[1]:.5,zIndex:o.z||3,clickable:!!o.onClick});
      ov.setMap(map);
      if(o.onClick)el.addEventListener('click',ev=>{ev.stopPropagation();if(clickHook&&clickHook(P(ov.getPosition())))return;o.onClick(P(ov.getPosition()))});
      return {el,show(v){ov.setMap(v?map:null)},setPos(p){ov.setPosition(LL(p))},remove(){ov.setMap(null)},bounds(){return [P(ov.getPosition())]}};
    },
    circle(pos,r,o={}){const c=new K.Circle({center:LL(pos),radius:r,strokeWeight:1,strokeColor:o.color,strokeOpacity:.6,fillColor:o.color,fillOpacity:.1,zIndex:0});c.setMap(map);
      return {setPos(p){c.setPosition(LL(p))},setRadius(v){c.setRadius(v)},remove(){c.setMap(null)}}},
    popup(pos,html){
      this.closePopup();
      const box=document.createElement('div');box.className='kpop';box.innerHTML=`<button class="kpop-x" aria-label="닫기">×</button>${html}`;
      box.querySelector('.kpop-x').onclick=()=>this.closePopup();
      ['mousedown','touchstart','click','dblclick'].forEach(t=>box.addEventListener(t,e=>e.stopPropagation()));
      pop=new K.CustomOverlay({position:LL(pos),content:box,xAnchor:.5,yAnchor:1.08,zIndex:10,clickable:true});pop.setMap(map);
    },
    closePopup(){if(pop){pop.setMap(null);pop=null}},
    fit(pts,pad=40){if(!pts.length)return;const b=new K.LatLngBounds();pts.forEach(p=>b.extend(LL(p)));map.setBounds(b,pad,pad,pad,pad)},
    center(){return P(map.getCenter())},
    zoom(){return lv2z(map.getLevel())},
    view(p,z){if(z!=null)map.setLevel(z2lv(z));map.setCenter(LL(p))},
    pan(p){map.panTo(LL(p))},
    onClick(fn){K.event.addListener(map,'click',e=>fn(P(e.latLng)))},
    onDragStart(fn){K.event.addListener(map,'dragstart',fn)},
    setClickHook(fn){clickHook=fn},
    relayout(){map.relayout()},
    viewBounds(){const b=map.getBounds();return [P(b.getSouthWest()),P(b.getNorthEast())]},
  };
}

/* ---------- Leaflet (예비) ---------- */
function leafletAdapter(el,center,zoom){
  const map=L.map(el,{zoomControl:false,preferCanvas:true,tap:false}).setView(center,zoom);
  L.control.scale({imperial:false,position:'topleft'}).addTo(map);
  const esri=(s)=>L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${s}/MapServer/tile/{z}/{y}/{x}`,{maxZoom:20,maxNativeZoom:19,attribution:'Esri'});
  const types={
    '위성':L.layerGroup([esri('World_Imagery'),esri('Reference/World_Boundaries_and_Places')]),
    '일반':L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:19,attribution:'© OpenStreetMap'}),
    '지형':L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:17,attribution:'© OpenTopoMap'})};
  let cur=null,clickHook=null;
  const shape=(o,pts)=>{let shown=false;return {
    show(v){if(v===shown)return;shown=v;v?o.addTo(map):map.removeLayer(o)},
    style(s){o.setStyle(s.color?{color:s.color,fillColor:s.color}:s)},
    bounds(){return pts()},
    onClick(fn){o.on('click',e=>{L.DomEvent.stopPropagation(e);const ll=[e.latlng.lat,e.latlng.lng];if(clickHook&&clickHook(ll))return;fn(ll)})},
    remove(){map.removeLayer(o);shown=false},
  }};
  return {
    kind:'leaflet',map,
    baseNames:Object.keys(types),overlayNames:[],
    setBase(n){if(cur)map.removeLayer(cur);cur=types[n];cur.addTo(map)},
    setOverlay(){},
    line(p,o={}){const ln=L.polyline(p,{color:o.color,weight:o.weight||3,opacity:o.opacity??1,dashArray:o.dash?'6 6':null});let q=p;const s=shape(ln,()=>q);s.setPath=v=>{q=v;ln.setLatLngs(v)};s.add=v=>{q=q.concat([v]);ln.addLatLng(v)};return s},
    polygon(r,o={}){const pg=L.polygon(r,{color:o.color,weight:o.weight||3,fillOpacity:o.fill??.15,dashArray:o.dash?'6 6':null});let q=r;const s=shape(pg,()=>q.flat());s.setPath=v=>{q=[v];pg.setLatLngs(v)};return s},
    html(pos,content,o={}){
      const tmp=document.createElement('div');tmp.innerHTML=content;const el=tmp.firstElementChild;
      const mk=L.marker(pos,{icon:L.divIcon({className:'',html:el,iconSize:null}),interactive:!!o.onClick,zIndexOffset:(o.z||3)*100});
      mk.addTo(map);
      // 앵커: 요소 크기를 기준으로 맞춤
      requestAnimationFrame(()=>{const w=el.offsetWidth,h=el.offsetHeight;el.style.marginLeft=(-w*(o.anchor?o.anchor[0]:.5))+'px';el.style.marginTop=(-h*(o.anchor?o.anchor[1]:.5))+'px'});
      if(o.onClick)mk.on('click',e=>{L.DomEvent.stopPropagation(e);const ll=[mk.getLatLng().lat,mk.getLatLng().lng];if(clickHook&&clickHook(ll))return;o.onClick(ll)});
      return {el,show(v){v?mk.addTo(map):map.removeLayer(mk)},setPos(p){mk.setLatLng(p)},remove(){map.removeLayer(mk)},bounds(){const l=mk.getLatLng();return [[l.lat,l.lng]]}};
    },
    circle(pos,r,o={}){const c=L.circle(pos,{radius:r,color:o.color,weight:1,fillOpacity:.1,interactive:false}).addTo(map);return {setPos(p){c.setLatLng(p)},setRadius(v){c.setRadius(v)},remove(){map.removeLayer(c)}}},
    popup(pos,html){L.popup({maxWidth:260}).setLatLng(pos).setContent(html).openOn(map)},
    closePopup(){map.closePopup()},
    fit(pts,pad=40){if(pts.length)map.fitBounds(L.latLngBounds(pts),{padding:[pad,pad],maxZoom:19})},
    center(){const c=map.getCenter();return [c.lat,c.lng]},
    zoom(){return map.getZoom()},
    view(p,z){map.setView(p,z??map.getZoom())},
    pan(p){map.panTo(p,{animate:true})},
    onClick(fn){map.on('click',e=>fn([e.latlng.lat,e.latlng.lng]))},
    onDragStart(fn){map.on('dragstart',fn)},
    setClickHook(fn){clickHook=fn},
    relayout(){map.invalidateSize()},
    viewBounds(){const b=map.getBounds();return [[b.getSouth(),b.getWest()],[b.getNorth(),b.getEast()]]},
    tileTemplates(name){const b=types[name];const ls=b instanceof L.LayerGroup?b.getLayers():[b];return ls.map(l=>({url:l._url,sub:l.options.subdomains,max:Math.min(l.options.maxNativeZoom||18,18)}))},
    project(ll,z){return map.project(ll,z)},
  };
}

/* 카카오 SDK 불러오기 (키가 없거나 실패하면 Leaflet) */
function loadKakao(key){
  return new Promise(res=>{
    if(!key)return res(false);
    const s=document.createElement('script');
    s.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    const t=setTimeout(()=>res(false),12000);
    s.onload=()=>{try{kakao.maps.load(()=>{clearTimeout(t);res(true)})}catch(e){clearTimeout(t);res(false)}};
    s.onerror=()=>{clearTimeout(t);res(false)};
    document.head.appendChild(s);
  });
}
async function create(el,center,zoom,key){
  if(await loadKakao(key)){try{return kakaoAdapter(el,center,zoom)}catch(e){console.error(e)}}
  return leafletAdapter(el,center,zoom);
}
return {create};
})();
