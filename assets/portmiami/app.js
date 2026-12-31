import {readFeed} from './feeds.js';
import {createMap} from './scene.js';
import {readTraffic,fresh} from './fleet.js';
import {openWebcam} from './cameras.js';
import {createLayers} from './layers.js';
import {recordTraffic} from './history.js';

const $=id=>document.getElementById(id);
const pane=$('panel'), feeds={};
let tab='overview',map,layers,chosen='',lastPaint=0,query='';
const sources={
  dock:['PortMiami daily dock report','https://www.miamidade.gov/portmiami/online-services.page'],
  schedule:['POMTOC vessel schedule','https://pomtoc.com/vessel-schedules/'],
  ships:['Vessels in port','https://www.marinetraffic.com/en/ais/index/ports/all/port:1745'],
  cameras:['PortMiami gate camera','https://www.miamidade.gov/portmiami/webcams.page'],
  trucks:['SFCT camera & truck turn times','https://www.apmterminals.com/en/miami/e-tools/truck-turn-times'],
  noaa:['NOAA Miami PORTS','https://tidesandcurrents.noaa.gov/ports/ports.html?id=mi'],
  pmcm:['PMCM service notices','https://www.cranemgt.com/'],
  specs:['Crane specifications','https://www.cranemgt.com/cranes'],
  terminals:['PortMiami cruise terminals','https://www.miamidade.gov/portmiami/cruise-terminals.page']
};
const meters=[['mi0101','LB M'],['mi0201','LB 1'],['mi0301','LB 3']];
const keys=['cranes','wind','level','air','alerts','sky','storms','sea','tides','schedule',...meters.map(m=>m[0]),'aqi','radar'];
const data=k=>feeds[k]?.data;
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=1)=>n!=null&&n!==''&&Number.isFinite(+n)?Number(n).toFixed(d):'—';
const dateOpts={timeZone:'America/New_York'};
const local=(d,opts)=>new Date(d).toLocaleString('en-US',{...dateOpts,...opts});
const time=d=>local(d,{hour:'numeric',minute:'2-digit'});
const date=d=>local(d,{month:'short',day:'numeric'});
const iso=t=>Date.parse(`${t?.replace(' ','T')}Z`);
const easternDate=()=>new Date().toLocaleDateString('sv-SE',dateOpts);
const title=(small,big,description)=>`<div class="eyebrow">${small}</div><h1>${big}</h1><p>${description}</p>`;
const article=(name,content,action='')=>`<article><div class="section-head"><h2>${name}</h2>${action}</div>${content}</article>`;
const metric=(label,n,unit='')=>`<div><div class="meta">${label}</div><div class="metric">${n} <small>${unit}</small></div></div>`;
const summary=(...items)=>`<div class="summary">${items.join('')}</div>`;
const row=(label,value,meta='')=>`<div class="row"><span>${label}<span class="meta">${meta}</span></span><strong>${value}</strong></div>`;
const links=(...list)=>list.map(k=>`<a class="external" rel="noopener noreferrer" target="_blank" href="${sources[k][1]}">${sources[k][0]}</a>`).join('');
const note=s=>`<div class="note">${s}</div>`;
function stale(key){
  const feed=feeds[key];
  if(!feed||feed.error)return true;
  if(key==='cranes')return !(feed.expires*1000>Date.now());
  if(feed.data?.t)return Date.now()-iso(feed.data.t)>30*60000;
  return Date.now()/1000-feed.fetched>7200;
}
function updated(key){
  const f=feeds[key];
  if(!f)return 'Connecting…';
  if(!f.data)return 'Unavailable';
  const when=f.data.t?iso(f.data.t):f.fetched*1000;
  return `${stale(key)?'Last known · ':f.data.t?'Observed ':'Checked '}${date(when)} · ${time(when)} ET`;
}
const stamp=key=>`<p class="meta ${stale(key)?'warn':''}">${updated(key)}</p>`;
const pending=key=>!feeds[key]?'<p>Connecting…</p>':'<p class="warn">No report available. Retrying automatically.</p>';
const ready=r=>r.report?.trim().toLowerCase()==='in service';
const calls=()=>data('schedule')?.voyages.filter(v=>v.arrival_date>=easternDate()&&v.code!=='OMIT'&&
  !v.status?.startsWith('departed')).sort((a,b)=>a.arrival_date.localeCompare(b.arrival_date))||[];
function voyage(v){
  const dateLabel=date(v.arrival_date+'T12:00:00Z');
  const hour=/^\d{4}$/.test(v.time)?`${v.time.slice(0,2)}:${v.time.slice(2)} ET`:'Time TBC';
  const closed=/closed/i.test(v.vessel);
  return `<div class="row"><span><strong>${clean(v.vessel)}</strong><span class="meta">${closed?'POMTOC only':clean([v.service,v.in&&`Voyage ${v.in}`].filter(Boolean).join(' · '))}</span></span>
    <span>${dateLabel}<small class="meta">${closed?'Closure':hour}</small></span></div>`;
}
function traffic(){
  const ais=feeds.ais;
  if(!ais)return '<p>Connecting to Open Waters AIS…</p>';
  const count=ais.ships.length;
  if(ais.error&&!count)return '<p class="warn">No AIS connection. Retrying automatically.</p>';
  return `<div class="metric">${count} <small>recent vessel${count===1?'':'s'} in the bay area</small></div>
    <p class="meta ${ais.error?'warn':''}">Open Waters AIS · ${ais.error?'Last known':'Checked'} ${time(ais.fetched*1000)} ET</p>`;
}
function overview(){
  return title('Miami, Florida','PortMiami — Digital Twin',
    'Explore the cruise terminals and cargo yards of Dodge and Lummus islands in 3D. Select a vessel to follow its latest reported position, or open Replay to watch past traffic.')+
    article('Map & sources',`<p>The model combines OpenStreetMap geography and NOAA elevation data with vessel reports from Open Waters AIS, crane availability from PMCM and local weather observations.</p>
      <p>Buildings, container stacks and crane movements are illustrative.</p>
      <p><button class="link" data-info>Sources & controls →</button></p>`);
}
function shipRows(){
  const matches=(feeds.ais?.ships||[]).filter(s=>`${s.name} ${s.id} ${s.kind}`.toLowerCase().includes(query.trim().toLowerCase()));
  return matches.map(v=>`<button class="row ${v.id===chosen?'active':''}" data-ship="${v.id}">
    <span><strong>${clean(v.name)}</strong><span class="meta">${v.kind}${v.measured?' · '+v.length+' m':''} · ${time(v.seen)} ET</span>${v.heading===null?'<span class="meta warn">Heading unknown</span>':''}</span>
    <span>${v.speed==null?'—':fmt(v.speed)+' kn'}</span></button>`).join('')||'<p>No matching reports.</p>';
}
function vessels(){
  const schedule=data('schedule');
  return title('Dodge Island & approaches','Vessels','Position reports and scheduled calls are separate sources.')+
    article('Reported positions',traffic()+
      '<p>Zoom in to see boat names or select a pin to follow a vessel. Reports expire after 10 min underway or 30 min below 1 kn. If the heading is unknown, the bow direction is illustrative.</p>'+
      (feeds.ais?.ships.length?`<input id="shipSearch" type="search" aria-label="Filter vessels" placeholder="Name, MMSI or vessel type" value="${clean(query)}">
      <div id="shipList" class="roster">${shipRows()}</div>`:''))+
    '<button class="primary" data-ais>Open live ship map</button>'+links('ships')+
    article('Cargo schedule',schedule?
      `<p class="meta">POMTOC · ${updated('schedule')}</p>`+
      (calls().map(voyage).join('')||'<p>No upcoming entries posted.</p>')+
      '<p>Terminal schedule only. Dates can change. Closures do not apply to the whole port.</p>':pending('schedule'))+
    article('Official records',links('schedule','dock','terminals'));
}
function cranes(){
  const c=data('cranes'),active=c?.find(r=>String(r.id)===chosen);
  const model=map.cranes.find(r=>String(r.id)===chosen);
  function berth(r){
    if(!ready(r))return '';
    const target=map.cranes.find(crane=>crane.id===r.id)?.target;
    const status=stale('cranes')||!feeds.ais||feeds.ais.error?'Awaiting current reports':
      target?clean(target.name):'Idle · no eligible ship in reach';
    return `<span class="meta">${status}</span>`;
  }
  return title('Operator report','Crane availability','Lifts are simulated only when PMCM reports the crane in service and AIS places a nearly stationary cargo ship under its boom.')+
    (c?summary(metric('In service',c.filter(ready).length),metric('Other status',c.filter(r=>!ready(r)).length))+
    stamp('cranes')+`<p class="meta">${stale('cranes')?'Motion paused until status refreshes.':'PMCM reports expire after 15 minutes.'}</p>`+
    (active?note(`<strong>C${active.id} · Wharf ${active.wharf}</strong><br>${clean(active.report)}<br>Outreach ${model.reach} m · Lift ${model.lift} m`):'')+
    `<div class="roster">${c.map(r=>`<button data-crane="${r.id}" class="row ${String(r.id)===chosen?'active ':''}${ready(r)?'ready':'down'}"><span><i class="dot"></i><strong>C${r.id}</strong> · Wharf ${r.wharf}${berth(r)}</span><span class="${ready(r)?'ok':'warn'}">${clean(r.report)}</span></button>`).join('')}</div>`:pending('cranes'))+
    '<p class="note">Select a crane to center the camera. Wharf groups are reported; rail positions and poses are illustrative.</p>'+links('pmcm','specs');
}
function conditions(){
  const menu=`<div class="conditionsMenu" role="group" aria-label="Conditions view">
    <button data-open="marine" aria-pressed="${tab==='marine'}">Marine</button>
    <button data-open="weather" aria-pressed="${tab==='weather'}">Weather</button>
    <button data-open="depth" aria-pressed="${tab==='depth'}">Depths</button></div>`;
  if(tab==='weather')return title('Miami, Florida','Weather','Local times in Miami · Radar, advisories and air quality.')+menu+layers.weather();
  if(tab==='depth')return title('NOAA elevation data','Harbor depths','Seabed contours and dredged channels · Not for navigation.')+menu+layers.depth();
  const obs=(k,label,val)=>row(label,data(k)?val:'—',updated(k));
  const tide=data('tides')?.filter(r=>iso(r.t)>Date.now()).slice(0,4)||[];
  return title('NOAA observations','Marine conditions','Local times in Miami. Observations over 30 minutes old are marked last known.')+menu+
    article('Virginia Key',obs('wind','Wind',`${fmt(data('wind')?.s)} kn ${clean(data('wind')?.dr)}`)+
      row('Gusts',`${fmt(data('wind')?.g)} kn`)+obs('air','Air temperature',`${fmt(data('air')?.v)} °C`)+
      obs('sea','Sea temperature',`${fmt(data('sea')?.v)} °C`)+obs('level','Water level',`${fmt(data('level')?.v,2)} m`))+
    article('Government Cut tides',`<p class="meta">Predictions · ${updated('tides')}</p>`+
      (tide.length?tide.map(t=>row(t.type==='H'?'High':'Low',`${fmt(t.v,2)} m`,`${date(iso(t.t))} · ${time(iso(t.t))}`)).join(''):pending('tides'))+
      '<p class="meta">Heights relative to local mean lower low water (MLLW). The model uses one water plane, not a depth chart.</p>')+
    article('Entrance currents',meters.map(([k,name])=>obs(k,name,`${fmt(data(k)?.s,2)} kn · ${fmt(data(k)?.d,0)}°`)).join('')+
      '<p class="meta">Direction of flow in true degrees. Dashes mean the station did not return a reading.</p>')+links('noaa');
}
function cameras(){
  return title('PortMiami','Camera Center','Harbor webcams play here via YouTube. Gate cameras open on the operators’ sites.')+
    article('Harbor webcams',`<button class="row" data-webcam="skyline"><span><strong>Miami skyline</strong><span class="meta">Vice City Views</span></span><span class="link">Watch ▶</span></button>
      <button class="row" data-webcam="terminals"><span><strong>Cruise terminals</strong><span class="meta">BLC Streams</span></span><span class="link">Watch ▶</span></button>`)+
    article('Gate cameras',links('cameras','trucks'));
}
function chooseCrane(id){
  if(tab!=='cranes')switchTab('cranes');
  chosen=String(id);
  const c=map.cranes.find(r=>String(r.id)===chosen);
  if(!c)return;
  map.focus(chosen,c.x,c.z,365,-.98,.35);
  paint();pane.scrollTop=0;
}
function shipFocus(id){
  const s=feeds.ais?.ships?.find(v=>v.id===Number(id));
  if(!s||!fresh(s))return;
  if(tab!=='vessels')switchTab('vessels');
  chosen=s.id;
  map.follow(s);
  paint();
  const row=pane.querySelector(`[data-ship="${s.id}"]`);
  if(row)$('shipList').scrollTop=row.offsetTop-20;
}
function labels(){
  const label=(text,x,z,style='',click=null,y=25)=>({text,style,click,anchor:map.at(x,z,y)});
  if(layers.active)return layers.labels();
  if(tab==='cranes')return map.cranes.map(c=>{
    const r=data('cranes')?.find(v=>v.id===c.id);
    return {id:String(c.id),text:`C${c.id}`,anchor:c.anchor,style:r&&!stale('cranes')?ready(r)?'ready':'down':'',click:()=>chooseCrane(c.id)};
  });
  if(tab==='marine')return [
    label('Virginia Key gauge',...map.project(-80.1618,25.7314)),
    label('Government Cut',3630,402,'water'),
    label('Fisherman’s Channel',390,900,'water'),label('Main Channel',-745,-539,'water'),
    label('Biscayne Bay',-1722,1030,'water')
  ];
  const ships=(tab==='vessels'||tab==='overview')?(feeds.ais?.ships||[]).map((s,i)=>({
    text:s.name,anchor:map.anchor(s.id),style:'ship',click:()=>shipFocus(s.id),id:'ship'+s.id,
    compact:tab==='overview'||i>=14||s.length<=40
  })):[];
  if(tab==='vessels')return [
    ...ships,
    ...map.terminalNames.map(([name,x,z])=>label(`CT ${name}`,x,z,'',()=>map.focus(name,x,z,710,2.72)))
  ];
  return [
    ...(tab==='cameras'?[
      label('Cruise terminals',-886,-494,'',()=>switchTab('vessels'),64),
      label('Cargo wharves',558,542,'',()=>switchTab('cranes'),79)
    ]:[]),
    label('Biscayne Bay',-1576,978,'water'),label('Government Cut',3400,489,'water'),
    label('Fisher Island',1928,1458,'water'),label('Downtown Miami',-3470,-392,'water',null,290),
    ...ships
  ];
}
function paint(){
  if(!map)return;
  const scroll=pane.scrollTop;
  const focus=document.activeElement;
  const selector=focus&&pane.contains(focus)?Array.from(pane.querySelectorAll('button,a')).indexOf(focus):-1;
  const listTop=$('shipList')?.scrollTop,editing=focus.id==='shipSearch',cursor=editing?focus.selectionStart:0;
  const openNotices=Array.from(pane.querySelectorAll('details')).map(el=>el.open);
  pane.innerHTML=({overview,vessels,cranes,cameras,marine:conditions,depth:conditions,weather:conditions,history:layers.playback})[tab]();
  pane.querySelectorAll('details').forEach((el,i)=>el.open=!!openNotices[i]);
  if(selector>=0)pane.querySelectorAll('button,a')[selector]?.focus({preventScroll:true});
  if(editing&&$('shipSearch')){
    $('shipSearch').focus({preventScroll:true});$('shipSearch').setSelectionRange(cursor,cursor);
  }
  if(listTop&&$('shipList'))$('shipList').scrollTop=listTop;
  pane.scrollTop=scroll;
  map.setLabels(labels());
  lastPaint=Date.now();
}
function switchTab(next){
  if(!map)return;
  tab=next;chosen='';query='';
  const parent=tab==='depth'||tab==='weather'?'marine':tab;
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===parent);
  map.section(tab);
  layers.select(tab);
  paint();pane.scrollTop=0;
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
document.addEventListener('craneberthchange',()=>{if(tab==='cranes')paint();});
$('info').onclick=$('creditsButton').onclick=()=>$('about').showModal();
pane.oninput=e=>{
  if(e.target.id==='scrub'){layers.seek(e.target.value);return;}
  if(e.target.id!=='shipSearch')return;
  query=e.target.value;
  $('shipList').innerHTML=shipRows();
  $('shipList').scrollTop=0;
};
$('aisViewer').onclose=()=>$('aisFrame').replaceChildren();
pane.onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const d=button.dataset;
  if(layers.active)layers.click(d);
  if(d.webcam)openWebcam(d.webcam);
  if(d.open)switchTab(d.open);
  if(d.crane)chooseCrane(d.crane);
  if(d.ship)shipFocus(d.ship);
  if('ais' in d){
    const iframe=document.createElement('iframe');
    iframe.title='MyShipTracking · PortMiami';
    iframe.src='https://embed.myshiptracking.com/embed?myst&zoom=13&lat=25.772&lng=-80.16&ref='+encodeURIComponent(location.origin+location.pathname);
    $('aisFrame').replaceChildren(iframe);
    $('aisViewer').showModal();
  }
  if('info' in d)$('about').showModal();
};
function clock(){
  $('clock').innerHTML=`${time(Date.now())} ET<small>Miami, Florida</small>`;
}
const fetching=new Set();
async function sync(key){
  if(fetching.has(key)||Date.now()/1000<(feeds[key]?.next||0))return;
  fetching.add(key);
  try{
    feeds[key]=await readFeed(key);
  }catch{
    feeds[key]={...feeds[key],error:true,next:Date.now()/1000+60};
  }finally{
    fetching.delete(key);
  }
  if(key==='cranes'){
    const ids=stale(key)?[]:data(key)?.filter(ready).map(r=>r.id)||[];
    map.setCraneService(new Set(ids),(feeds[key].expires||0)*1000);
    if(tab==='cranes')paint();
  }
}
async function updateTraffic(){
  if(fetching.has('ais'))return;
  const due=Date.now()/1000>=(feeds.ais?.next||0);
  if(!due&&!feeds.ais.ships.some(s=>!fresh(s)))return;
  if(due){
    fetching.add('ais');
    try{feeds.ais=await readTraffic();}
    catch{feeds.ais={ships:[],...feeds.ais,error:true,next:Date.now()/1000+60};}
    finally{fetching.delete('ais');}
  }
  feeds.ais.ships=feeds.ais.ships.filter(s=>fresh(s));
  if(due&&!feeds.ais.error&&!document.hidden){
    recordTraffic(feeds.ais.ships).then(()=>layers.recorded(true),()=>layers.recorded(false));
  }
  map.updateShips(feeds.ais.ships,!feeds.ais.error);
  if(tab==='overview')map.setLabels(labels());
  else if(tab==='vessels'||tab==='cranes')paint();
}
async function refresh(){
  if(document.hidden)return;
  updateTraffic();
  const due=keys.filter(k=>!fetching.has(k)&&Date.now()/1000>=(feeds[k]?.next||0));
  if(!due.length&&Date.now()-lastPaint<60000)return;
  // Limit concurrent provider requests during startup.
  for(let i=0;i<due.length;i+=4)await Promise.all(due.slice(i,i+4).map(sync));
  if(!map)return;
  const sky=feeds.sky?.error||!(data('sky')?.obsTime*1000>Date.now()-7200000)?null:data('sky');
  map.conditions(stale('level')?null:+data('level').v,stale('wind')?null:+data('wind').s,
    stale('wind')||!data('wind').d?null:+data('wind').d,sky);
  layers.conditions();
  if(tab==='overview')lastPaint=Date.now();
  else if(tab!=='cameras'&&!layers.staticView)paint();
}
clock();setInterval(clock,15000);
try{
  map=await createMap();
  layers=createLayers({map,feeds,paint,clean,title,row,article,time,date,updated});
  $('loading').hidden=true;
  paint();
  refresh();
  setInterval(refresh,5000);
  document.addEventListener('visibilitychange',refresh);
}catch(err){
  $('loading').hidden=false;
  $('loading').textContent='Map unavailable. Reload this page with WebGL enabled.';
  console.error(err);
}
