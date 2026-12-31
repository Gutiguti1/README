function createSession(){
  const menu=$('pauseMenu'),status=$('saveStatus'),world=worldStorage.active;
  const saved=world.checkpoint;
  let ready=false,busy=false,exiting=false,pending,lastSaved=world.saved,failed=false;
  const sleeping=()=>camp.sleeping||document.body.classList.contains('sleeping');
  // The surf worker needs the correct patch of ocean on its very first tick.
  if(saved&&!saved.indoors&&inBounds(saved.x,saved.z)){
    player.set(saved.x,shore.height(saved.x,saved.z),saved.z);
  }
  function restore(){
    if(ready)return;
    ready=true;
    if(!saved)return;
    if(parkedBoat){
      boat.position.set(parkedBoat.x,0,parkedBoat.z);
      boat.rotation.y=parkedBoat.heading;
    }
    player.y=floorHeight(player.x,player.z);
    if(saved.sailing){
      boat.position.copy(player);boat.rotation.y=saved.heading;
      enterRegion(openWater);
    }else if(saved.swimming&&shore.tide-player.y>wadeDepth){
      swim.hinted=true;beginSwim();
      if(saved.down){
        swim.diveHint=true;toggleDive();
        swim.air=clamp(saved.air,0,100);
      }
    }else if(!saved.indoors){
      enterRegion(regionAt(player.x,player.z));
      onRock=player.y>shore.height(player.x,player.z);
    }
    exploration.restore(saved);
    cabin.restore(saved);
    walker.body.rotation.y=saved.heading;
    lightOn=saved.light===true;
    $('lampButton').setAttribute('aria-pressed',lightOn);
    const tent=saved.tent;
    if(tent&&market.hasItem(fieldTent.id)&&inBounds(tent.x,tent.z)){
      const g=camp.gear;
      Object.assign(g,{x:tent.x,z:tent.z,angle:tent.angle,placed:true});
      g.model.position.set(g.x,shore.height(g.x,g.z),g.z);
      g.model.rotation.y=g.angle;g.model.visible=true;
    }
  }
  function checkpoint(){
    const tent=camp.gear;
    const p=exploration.checkpoint();
    // Never resume in mid-air or partway through an automatic crossing.
    if(jump){p.x=jump.x;p.z=jump.z}
    if(voyage){p.x=boat.position.x;p.z=boat.position.z}
    return {...p,place:$('location-name').textContent,time,clockOffset,heading:walker.body.rotation.y,
      indoors:cabin.indoors,fire:cabin.lit,light:lightOn,sailing:!!voyage||aboard(),swimming:swim.active,
      down:swim.down,air:swim.air,tent:tent.placed?{x:tent.x,z:tent.z,angle:tent.angle}:null};
  }
  function report(){
    status.classList.toggle('error',failed);
    status.textContent=failed?'Save failed. Check site storage and available space, then try again.':
      `Saved at ${new Date(lastSaved).toLocaleTimeString()} in this browser`;
  }
  async function save(){
    if(!ready||exiting)return false;
    try{
      minimap.saveTrail();
      restoration.save();
      clearTimeout(pending);pending=null;
      lastSaved=await worldStorage.save(checkpoint());
      failed=false;
    }catch{
      if(!failed&&!menu.open)toast('Could not save this world · Check browser storage');
      failed=true;
    }
    if(menu.open)report();
    return !failed;
  }
  // Coalesce discoveries made in one action, e.g. a photo, job and reward.
  worldStorage.onChange(()=>{
    if(!pending&&!exiting)pending=setTimeout(save,900);
  });
  setInterval(()=>{if(!menu.open&&!document.hidden)save()},20000);
  addEventListener('pagehide',()=>{if(!exiting)save()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!exiting)save()});
  function pause(){
    if(!ready||journal.open||sleeping()||menu.open)return;
    keys.clear();sprintHeld=brisk=false;lastTap=lastPress=null;
    $('pausedWorld').textContent=world.name;
    report();menu.showModal();
    audio?.sync();
    $('resumeGame').focus();
  }
  function controls(show){
    $('pauseTitle').textContent=show?'Controls':'Game paused';
    $('pauseActions').hidden=show;
    $('controlGuide').hidden=!show;
    $(show?'backToPause':'showControls').focus({preventScroll:true});
    menu.scrollTop=0;
  }
  function resume(){
    if(busy)return;
    if(!$('controlGuide').hidden)return controls(false);
    previous=performance.now();
    menu.close();audio?.sync();canvas.focus({preventScroll:true});
  }
  async function manual(exit){
    if(busy)return;
    busy=true;
    status.textContent='Saving…';
    for(const b of menu.querySelectorAll('button'))b.disabled=true;
    if(await save()&&exit){
      exiting=true;
      location.reload();
      return;
    }
    busy=false;
    for(const b of menu.querySelectorAll('button'))b.disabled=false;
    if(!failed)status.textContent=`Game saved · ${new Date(lastSaved).toLocaleTimeString()}`;
    $('resumeGame').focus();
  }
  $('pauseGame').onclick=pause;
  $('resumeGame').onclick=resume;
  $('showControls').onclick=()=>controls(true);
  $('backToPause').onclick=()=>controls(false);
  $('saveGame').onclick=()=>manual(false);
  $('exitGame').onclick=()=>manual(true);
  menu.oncancel=e=>{e.preventDefault();resume()};
  addEventListener('keydown',e=>{
    if(menu.open){
      e.stopImmediatePropagation();
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)resume()}
      return;
    }
    if(e.key!=='Escape'||e.repeat||journal.open||lens||cabin.indoors||exploration.mode||
      garden.placing||photography.placing||restoration.placing||cabin.plants.placing||tracking||route.length)return;
    e.preventDefault();e.stopImmediatePropagation();pause();
  },true);
  return {restore,get paused(){return menu.open}};
}
