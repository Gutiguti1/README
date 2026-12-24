import {terrain} from './terrain.js';
const $=s=>document.querySelector(s);
const all=s=>document.querySelectorAll(s);
const signed=(m,digits=0)=>(m>0?'+':m<0?'−':'')+Math.abs(m*100).toFixed(digits);
let year=1, mode='reef', timer, view, meta, grids, habitats;

function explain(){
  const {periods}=meta;
  const stories=[
    ['2016 · Before Irma','2','m','between survey samples',
      'The ridges and sandy channels are reconstructed from airborne laser measurements. Pick a point to see all three surveys.'],
    ['2016 → 2017',signed(periods[0].mean),'cm','average rise in this section',
      'Irma deposited sediment on the reef. A higher seafloor can mean buried habitat, not new coral.'],
    ['2017 → 2019',signed(periods[1].mean),'cm','average drop in this section',
      `Sediment shifted again. The seafloor here was still ${Math.round((periods[0].mean+periods[1].mean)*100)} cm higher on average than before Irma.`]
  ];
  const [kicker,value,unit,label,text]=stories[year];
  $('#story').innerHTML=`<div class="kicker">${kicker}</div><span class="stat">${value} <small>${unit}</small></span><strong>${label}</strong><p>${text}</p>`;
  $('#natural').hidden=mode!=='reef';
  $('#ramp').hidden=mode==='reef';
}
function show(i){
  const panel=$('#sample');
  view.mark(i);
  panel.hidden=i==null;
  if(panel.hidden)return;
  const [a,b,c]=grids.map(g=>g[i]/1000);
  const row=(title,val)=>`<div class="readout"><span>${title}</span><strong>${val}</strong></div>`;
  const rows=row('2016',a.toFixed(2)+' m')+row('2017',b.toFixed(2)+' m')+row('2019',c.toFixed(2)+' m')+
    row('Net change',signed(c-a,1)+' cm');
  const east=meta.west+(i%meta.w)*meta.step;
  const north=meta.north-Math.floor(i/meta.w)*meta.step;
  $('#sample div').innerHTML=`<div class="point-title">${meta.types[habitats[i]]}</div>
    <div class="sample-id">UTM 17N · ${east} E / ${north} N</div>
    <div class="sample-id">Elevation · NAVD88</div>${rows}`;
}
function draw(){
  show(null);
  for(const b of all('[data-year]'))b.setAttribute('aria-pressed',+b.dataset.year===year);
  for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
  explain();
  view.update(year,mode);
}
function pause(){
  clearInterval(timer);timer=null;
  $('#play').classList.remove('playing');
  $('#play').setAttribute('aria-label','Play surveys');
  $('#play').title='Play surveys';
}
function choose(y){
  year=y;
  draw();
}
function start(){
  if(timer){pause();return;}
  $('#play').classList.add('playing');
  $('#play').setAttribute('aria-label','Pause surveys');
  $('#play').title='Pause surveys';
  choose(0);
  timer=setInterval(()=>{
    choose(year+1);
    if(year===2)pause();
  },3500);
}
function setup(){
  $('#scope').textContent=`This 960 × 620 m section contains ${meta.cells.toLocaleString('en-US')} locations shared by all three surveys. We aligned the USGS elevation data on a 2 m grid and excluded missing values and mapped lidar edge artifacts. The averages shown here (${signed(meta.periods[0].mean)} cm, then ${signed(meta.periods[1].mean)} cm) are calculated for this section only.`;
  $('#sample .close').onclick=()=>show(null);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')show(null);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  for(const button of all('[data-mode]'))button.onclick=()=>{
    pause();mode=button.dataset.mode;
    draw();
  };
  for(const button of all('[data-year]'))button.onclick=()=>{pause();choose(+button.dataset.year);};
  $('#play').onclick=start;
}
$('#methods').onclick=()=>{
  pause();
  const dialog=$('dialog');
  dialog.showModal();
  dialog.scrollTop=0;
};
try{
  const responses=await Promise.all(['survey.json','survey.bin'].map(url=>fetch(url,{cache:'no-cache'})));
  if(!responses.every(r=>r.ok))throw Error('Missing survey file');
  meta=await responses[0].json();
  const binary=await responses[1].arrayBuffer(), count=meta.w*meta.h;
  if(binary.byteLength!==7*count)throw Error('Unexpected grid dimensions');
  grids=Array.from({length:3},(_,i)=>new Int16Array(binary,i*count*2,count));
  habitats=new Uint8Array(binary,6*count);
  setup();
  view=terrain($('canvas'),meta,grids,habitats,show);
  draw();
  $('#loading').hidden=true;
}catch(e){
  console.error(e);
  $('#loading').textContent='Unable to load the reef. Check that WebGL is enabled and reload.';
}
