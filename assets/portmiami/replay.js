import {harborHistory,archiveFrame} from './history.js';

const $=id=>document.getElementById(id);
const zone='America/New_York';
const clockFormat=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',year:'numeric'});

export function createReplay({map,paint,title,time,date,showKey}){
  let history=null,ships=[],at=0,elapsed=0,timer=null,request=null,storageError=false;
  const clock=()=>clockFormat.format(at);
  const key=()=>at?`Replay · ${dateFormat.format(at)} · ${clock()}`:'Harbor replay';
  const playText=()=>timer?'Pause':elapsed>=history.duration?'Replay again':'Play';
  const labels=()=>ships.map(s=>({text:s.name,id:'ship'+s.id,style:'ship',compact:s.length<100,anchor:map.anchor(s.id)}));

  function player(){
    const {duration,spans,timestamp}=history;
    const stamp=t=>`${date(t)} · ${time(t)}`;
    return `<div class="replay">
      <div class="section-head"><strong id="archiveClock">${clock()}</strong><span class="meta" id="archiveDate">${dateFormat.format(at)}</span></div>
      ${duration?`<input type="range" id="scrub" min="0" max="${duration}" value="${elapsed}" step="any" aria-label="Replay time" aria-valuetext="${key()}">
        <div class="section-head meta"><span>${stamp(timestamp(0))}</span><span>${stamp(timestamp(duration))}</span></div>
        <button class="primary" data-play>${playText()}</button>`:
        '<p>First snapshot saved. Playback will be available after the next report.</p>'}
    </div>
    <p class="meta"><span id="replayCount">${ships.length}</span> vessels shown${spans.length>1?' · Recording gaps skipped':''}</p>`;
  }
  function panel(){
    return title('Last 24 hours','Harbor replay','Shows traffic recorded in this browser while the site was visible.')+
      (storageError?'<p class="note warn" role="alert">Recording unavailable. Check browser storage.</p>':'')+
      (at?player():storageError?'':`<p class="note" role="status">${history?'Waiting for the first harbor report…':'Loading harbor traffic…'}</p>`)+
      '<button class="row link" data-open="overview">Return to live port <span aria-hidden="true">→</span></button>';
  }
  function frame(){
    at=history.timestamp(elapsed);
    ships=archiveFrame(history.tracks,at);
    map.replay(ships,at);
    showKey();
  }
  function scrub(){
    const previous=ships;
    frame();
    if(ships.length!==previous.length||ships.some((s,i)=>s.id!==previous[i].id))map.setLabels(labels());
    $('archiveClock').textContent=clock();
    $('archiveDate').textContent=dateFormat.format(at);
    $('replayCount').textContent=ships.length;
    $('scrub').value=elapsed;$('scrub').setAttribute('aria-valuetext',key());
    document.querySelector('[data-play]').textContent=playText();
  }
  function stop(){
    clearInterval(timer);timer=null;
    const button=document.querySelector('[data-play]');
    if(button&&history)button.textContent=playText();
  }
  function play(){
    if(timer){stop();return;}
    const {duration}=history;
    if(elapsed>=duration)elapsed=0;
    const start=elapsed,started=performance.now();
    // Fit a full recording into two minutes, without slowing short clips.
    const speed=Math.max(1,duration/120000);
    timer=setInterval(()=>{
      elapsed=Math.min(duration,start+(performance.now()-started)*speed);
      if(elapsed>=duration)stop();
      scrub();
    },100);
    scrub();
  }
  async function load(){
    const controller=new AbortController();
    request=controller;
    try{
      const result=await harborHistory(controller.signal);
      if(controller.signal.aborted)return;
      history=result;
      if(history.spans.length)frame();
    }catch{
      if(controller.signal.aborted)return;
      storageError=true;
    }
    request=null;
    paint();
  }
  function recorded(ok){
    const changed=storageError===ok;
    storageError=!ok;
    if(request||!history)return;
    if(ok&&!history.duration)load();
    else if(changed)paint();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {panel,key,labels,recorded,
    click(d){if('play' in d)play();},
    seek(value){stop();elapsed=Number(value);scrub();},
    open(){map.replay([],Date.now());load();},
    close(){
      stop();request?.abort();request=null;
      history=null;ships=[];at=elapsed=0;
      map.replay([],null);
    }
  };
}
