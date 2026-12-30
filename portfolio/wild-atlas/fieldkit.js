let lightOn=false,photoPending=false,clockOffset=0;
const gameHour=()=>(9+clockOffset+time/18)%24;
function setHour(hour){
  clockOffset=(hour-9-time/18%24+48)%24;
}
function createWeather(){
  const forecast=['Clear','Clear','Clear','Rain','Storm','Clear','Rain','Clear'];
  const clouds=[0,0,0,.15,.32,0,.14,0],rain=[0,0,0,.56,1,0,.45,0];
  const daytime=new THREE.Color(0xffedcf),sunset=new THREE.Color(0xff9e53),moon=new THREE.Color(0xb9defe);
  const state={night:0,dusk:0,mist:0,rain:0,snow:0,light:0,pool:0,update(dt){
    const hour=gameHour();
    const elevation=Math.sin(Math.PI*(hour-6)/12);
    const slot=Math.floor(time/57)%forecast.length,next=(slot+1)%forecast.length;
    const elapsed=time%57,f=smooth(43,57,elapsed);
    // One short, softly fading mist bank after the final rain in each cycle.
    const mist=slot===7?smooth(10,18,elapsed)*smooth(38,30,elapsed):0;
    state.night=smooth(.14,-.24,elevation);
    state.dusk=1-smooth(0,.34,Math.abs(elevation-.07));
    state.mist=mix(clouds[slot],clouds[next],f)+.42*mist;
    state.rain=mix(rain[slot],rain[next],f);
    const cold=['alpine','glacier','tundra','taiga'].includes(beach.id);
    const arid=['volcano','desert','badlands','canyon'].includes(beach.id);
    state.snow=mix(state.snow,cold?.28+.7*state.rain:0,1-Math.exp(-dt*2));
    if(cold||arid)state.rain=0;
    if(arid)state.mist*=.23;
    else if(beach.inland)state.mist*=.61;
    state.light=mix(state.light,+lightOn,1-Math.exp(-9*dt));
    state.pool=mix(state.pool,+(lens?.mode==='pool'||lens?.underwater===true),1-Math.exp(-8*dt));
    const lightning=state.rain>.88?1.1*Math.pow(Math.max(0,Math.cos(time*.93)),180):0;
    sun.color.copy(daytime).lerp(sunset,state.dusk).lerp(moon,state.night);
    sun.intensity=2.18-1.4*state.mist-.43*state.rain+lightning;
    skyLight.intensity=1.73+state.mist*.17+lightning;
    const skyName=cold?'Snow':arid?'Clear':mist>.5?'Mist':forecast[f<.5?slot:next];
    const label=`${Math.floor(hour)%12||12}:${String(Math.floor(hour*60)%60).padStart(2,'0')} ${hour<12?'AM':'PM'} · ${skyName}`;
    if($('clock').textContent!==label)$('clock').textContent=label;
    $('weatherIcon').setAttribute('href',cold?'#snow':state.rain>.2?'#rain':state.night>.5?'#moon':'#sun');
  }};
  return state;
}
function toggleLight(){
  lightOn=!lightOn;
  $('lampButton').setAttribute('aria-pressed',lightOn);
  toast(lightOn?'Flashlight on':'Flashlight off');
}
const tools={
  camera:['Camera','Drag to aim, tap to follow, Space to shoot','C'],
  pool:['Crouch','Look beneath the surface','V'],
  light:['Waterproof flashlight','Explore after dark','F']
};
function openKit(){
  if(voyage||jump||exploration.mode)return;
  if(lens)setLens(null);
  const passenger=rehab.carrier(),corals=restoration.carriedCorals();
  const contents=passenger?.name||(corals?`${corals} coral${corals===1?'':'s'}`:'');
  openPage(`<div class="label">${currentSeason()} · Day ${fieldDay%daysPerSeason+1} of ${daysPerSeason}</div><h2 id="title">Backpack</h2>
    ${market.kit()}
    <div class="fieldActions">
      <button id="mapKit" aria-keyshortcuts="M"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15"/></svg>Map <kbd>M</kbd></button>
      ${photography.kit()}
      <button id="cuttingsKit"><svg aria-hidden="true"><use href="#sprout"/></svg>Plants</button>
      <button id="animalCarrier"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6V3h6v3M3 6h18l1 14H2L3 6Zm4 5v4m5-4v4m5-4v4"/></svg>
        <span>Animal carrier${contents?`<small>${contents}</small>`:''}</span></button>
      <button id="inventoryKit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/></svg>Inventory</button>
    </div>
    <div class="tool-list">${Object.entries(tools).map(([id,[label,help,key]])=>
      `<button data-tool="${id}" aria-keyshortcuts="${key}"><svg aria-hidden="true"><use href="#${id}"/></svg><span>${label}${id==='light'&&lightOn?' · On':''}
      <small>${help}</small></span><kbd>${key}</kbd></button>`).join('')}</div>`);
  $('mapKit').onclick=()=>minimap.open(true);
  $('gearKit').onclick=photography.inventory;
  $('cuttingsKit').onclick=botany.showCuttings;
  $('animalCarrier').onclick=()=>rehab.openCarrier();
  $('inventoryKit').onclick=garden.inventory;
  market.bindKit();
  for(const b of journal.querySelectorAll('[data-tool]'))b.onclick=()=>{
    const id=b.dataset.tool;
    journal.close();
    if(id==='light')toggleLight();else setLens(id);
  };
}
function dressUp(){
  openPage(`<div class="label">Fern Market</div><h2 id="title">Inventory</h2>
    <canvas id="fitting" width="320" height="320"></canvas>
    <p class="view-help">Select a color to wear it. Find more at the Fern Market outfitter.</p>
    <div id="marketError" role="alert"></div>
    ${Object.keys(walker.wardrobe).map(piece=>`<div class="swatches"><b>${piece}</b>${market.wardrobe(piece).map(({color,name,equipped})=>
      `<button style="background:${color||'#'+walker.wardrobe[piece][0].toString(16).padStart(6,'0')}" data-piece="${piece}" data-color="${color}" title="${name} ${piece}" aria-label="${name} ${piece}" aria-pressed="${equipped}"></button>`).join('')}</div>`).join('')}
    <button id="done" class="primary">Done</button>`);
  const studio=new THREE.Scene(),view=new THREE.OrthographicCamera(-1.17,1.17,1.17,-1.17,.1,16);
  const key=new THREE.DirectionalLight(0xfff3dc,2.8);key.position.set(3,5,2);
  const model=walker.body.clone();model.position.set(0,0,0);model.visible=true;
  studio.add(model,key,new THREE.HemisphereLight(0xffffff,0xffdfb9,1.86));
  view.position.set(1,2.15,5);view.lookAt(0,1,0);
  const target=new THREE.WebGLRenderTarget(320,320,{colorSpace:THREE.SRGBColorSpace});
  const ctx=$('fitting').getContext('2d'),pixels=new Uint8Array(320*320*4);
  function preview(){
    renderer.setRenderTarget(target);renderer.render(studio,view);
    renderer.readRenderTargetPixels(target,0,0,320,320,pixels);renderer.setRenderTarget(null);
    const image=ctx.createImageData(320,320);
    for(let y=0;y<320;y++)image.data.set(pixels.subarray(y*1280,(y+1)*1280),(319-y)*1280);
    ctx.putImageData(image,0,0);
  }
  model.rotation.y=-.5;preview();
  for(const b of journal.querySelectorAll('[data-piece]'))b.onclick=()=>{
    const {piece,color}=b.dataset;
    if(!market.equip(piece,color))return;
    for(const item of b.parentElement.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===b));
    model.rotation.y=piece==='Backpack'?2.7:-.5;preview();
  };
  journal.addEventListener('close',()=>target.dispose(),{once:true});
  $('done').onclick=()=>journal.close();
}
function setLens(mode){
  if(voyage||jump||exploration.busy)return;
  if(concealed&&mode!=='camera')photography.leave();
  stop();photoPending=false;
  lens=mode?{mode,zoom:{camera:1,pool:2.65,glass:5}[mode],
    subject:mode==='camera'?null:near,offset:new THREE.Vector3(),underwater:mode==='pool'}:null;
  document.body.classList.toggle('looking',!!lens);
  document.body.classList.toggle('photographing',mode==='camera');
  $('finder').classList.remove('focused');
  $('lensBar').hidden=!lens;$('finder').hidden=!lens;
  walker.body.visible=!lens||(mode==='pool'&&beach!==openWater);
  boat.visible=beach!==openWater||!lens;
  if(lens){
    $('lensName').textContent=tools[mode][0];
    $('shutter').hidden=mode!=='camera';
    $('dive').hidden=mode!=='camera'||swim.down||concealed||!!exploration.mode;
    $('leaveLens').setAttribute('aria-label',concealed?'Exit blind':'Close lens');
    $('leaveLens').title=concealed?'Exit blind (Esc)':'Close lens';
    $('dive').setAttribute('aria-pressed',false);
    toast(concealed?'Hidden from wildlife · Drag to aim · Close lens to leave':
      mode==='camera'?'Drag to aim · Tap wildlife to follow · Scroll or pinch to zoom':
      'Tap to focus · walk to reframe');
  }
}
function aimLens(p,a){
  if(Math.hypot(p.x-player.x,p.z-player.z)>(a?cameraRange(a):7)){toast('Move closer to focus');return}
  lens.subject=a;
  lens.offset.set(p.x-player.x,0,p.z-player.z);
}
const viewTarget=new THREE.Vector3();
function lensFocus(){
  if(!lens)return player;
  const a=lens.subject;
  if(a&&(!available(a)||Math.hypot(a.x-player.x,a.z-player.z)>cameraRange(a)))lens.subject=null;
  if(lens.subject&&!a.hidden)return a.model.position;
  viewTarget.copy(player).add(lens.offset);
  viewTarget.y=swim.active?player.y:aboard()?shore.tide:shore.height(viewTarget.x,viewTarget.z)+.16;
  return viewTarget;
}
function shutter(){
  if(!lens||lens.mode!=='camera')return;
  photoPending={deadline:time+.62};
}
function saveFrame(){
  if(!lens){photoPending=false;return}
  const result=view.eye.capture();
  if(!result&&time<photoPending.deadline)return;
  photoPending=false;
  if(!result){toast('Center a visible animal in the frame first');return}
  const {subject,rating}=result,box=$('finder').getBoundingClientRect();
  const shot=document.createElement('canvas'),side=box.width*canvas.width/innerWidth;
  shot.width=shot.height=480;
  shot.getContext('2d').drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,480,480);
  if(concealed)rating.source='Photography blind';
  if(exploration.mode)rating.source={tower:'Birdwatching tower',kayak:'Kayak',balloon:'Hot air balloon'}[exploration.mode];
  const fresh=guide.record(subject,shot,rating);
  if(subject===tracking)tracking=null;
  if(!concealed)setLens(null);
  guide.show(subject,fresh,null,true);
}
function initKit(){
  $('kit').onclick=$('weather').onclick=openKit;
  $('cameraButton').onclick=()=>setLens('camera');
  $('shutter').onclick=shutter;
  $('leaveLens').onclick=()=>setLens(null);
  $('lampButton').onclick=toggleLight;
  $('dive').onclick=()=>{
    lens.underwater=!lens.underwater;$('dive').setAttribute('aria-pressed',lens.underwater);
  };
  for(const b of document.querySelectorAll('[data-zoom]'))b.onclick=()=>{
    view.magnify(Number(b.dataset.zoom));
  };
}
