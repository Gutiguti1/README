function caveClosed(x,z){return caveInterior(x,z)&&shore.tide>-.08}
function available(a){
  if(!inSeason(a)||!a.active||caveClosed(a.x,a.z))return false;
  if(a.region.theme)return swim.down;
  if(a.region===openWater)return marine(beach);
  return !marine(beach);
}
function landing(){
  return docks.find(d=>Math.hypot(player.x-d.x,player.z-d.z-3*d.dir)<3.9);
}
// A parked boat belongs to the world, not to the current swim or island.
let parkedBoat=null;
const berthKey='wild-atlas:boat';
function setBerth(berth){
  parkedBoat=berth;
  try{
    if(berth)worldStorage.setItem(berthKey,JSON.stringify(berth));
    else worldStorage.removeItem(berthKey);
  }catch{}
}
function restoreBerth(){
  try{
    const p=JSON.parse(worldStorage.getItem(berthKey));
    if(p&&[p.x,p.z,p.heading].every(Number.isFinite)&&inBounds(p.x,p.z)&&shore.height(p.x,p.z)<-.5)
      parkedBoat=p;
  }catch{}
}
function anchorHere(){
  stop();boatSpeed=0;
  setBerth({x:boat.position.x,z:boat.position.z,heading:boat.rotation.y});
}
function besideBoat(){
  return !!parkedBoat&&!jump&&!voyage&&!swim.down&&
    Math.hypot(player.x-parkedBoat.x,player.z-parkedBoat.z)<=4.25;
}
function takeHelm(){
  if(swim.active)clearSwim();
  stop();onRock=false;boatSpeed=fallSpeed=0;
  setBerth(null);
  enterRegion(openWater);
  player.copy(boat.position);player.y+=.22;
  walker.body.rotation.y=boat.rotation.y;
  toast('Steer with WASD or tap · P to park and get out');
}
function parkOrBoard(){
  if(lens||jump||voyage||journal.open)return;
  if(besideBoat())return takeHelm();
  if(!aboard())return;
  const bank=nearestShore(4.1);
  if(bank){
    anchorHere();
    player.set(bank.x,shore.height(bank.x,bank.z),bank.z);
    walker.body.rotation.y=Math.atan2(bank.x-boat.position.x,bank.z-boat.position.z);
    onRock=false;fallSpeed=0;
    enterRegion(regionAt(bank.x,bank.z));
    sea.ripple(boat.position.x,boat.position.z,time);
  }else beginSwim(true);
  toast(bank?'Sailboat parked · P to board nearby':'Sailboat anchored · Swim freely or tap Boat to return');
}
function findBoat(){
  if(!parkedBoat||jump||voyage)return;
  if(besideBoat())return takeHelm();
  if(swim.down)surface();
  stop();boarding='parked';
  route=pathTo(parkedBoat.x,parkedBoat.z);
}
function berthAtPier(d){
  if(parkedBoat)setBerth(null);
  boat.position.set(d.x,0,d.z+d.dir*3);
  boat.rotation.y=d.dir===1?0:Math.PI;
}
function disembark(d){
  stop();boatSpeed=0;fallSpeed=0;onRock=false;
  player.set(d.x,.415,d.z-d.dir);
  walker.body.rotation.y=d.dir===1?Math.PI:0;
  enterRegion(regionAt(player.x,player.z));
  toast(`Landed at ${beach.name}`);
}
function atDock(){
  if(marine(beach))return false;
  const d=docks[beach.island];
  return Math.hypot(player.x-d.x,player.z-d.z)<2.65;
}
function goDock(){
  if(voyage||jump||swim.active)return;
  stop();
  if(beach===openWater||atDock())return chooseBoat();
  const d=docks[beach.island];
  boarding=true;route=pathTo(d.x,d.z);
}
function chooseBoat(){
  const atSea=beach===openWater,from=docks[beach.island];
  openPage(`<div class="label">${atSea?'Open water':'At the landing'}</div><h2 id="title">${atSea?'Return to shore':'Where to sail?'}</h2>
    <p>${atSea?'Choose a pier, or close to keep exploring.':'Take the sailboat out to look for wildlife or sail straight to another pier.'}</p>
    <div class="crossings">${atSea?'':`<button id="takeHelm"><svg><use href="#sailboat"/></svg><span>${parkedBoat?'Call sailboat & take the helm':'Take the helm'}
      <small>${parkedBoat?'Bring your sailboat to this pier':'Steer freely · park and get out anywhere'}</small></span><b>→</b></button>`}
    ${docks.filter(d=>d!==from).map(d=>{
      const known=tracks[d.island].filter(r=>discoveries.has(r.id)).map(r=>r.name);
      return `<button data-dock="${d.island}"><svg><use href="#waves"/></svg><span>${d.label}
        <small>${known.join(' · ')||'Uncharted shore'}</small></span><b>→</b></button>`;
    }).join('')}</div>`);
  if(!atSea)$('takeHelm').onclick=()=>{
    journal.close();berthAtPier(from);takeHelm();
  };
  for(const b of journal.querySelectorAll('[data-dock]'))b.onclick=()=>sail(docks[+b.dataset.dock]);
}
function sail(to){
  const from=docks[beach.island];
  if(from)berthAtPier(from);
  if(!from&&landing()===to){journal.close();disembark(to);return}
  const path=new THREE.CurvePath();
  let start=boat.position.clone().setY(0);
  for(const p of pathTo(to.x,to.z+3*to.dir,true)){
    const end=new THREE.Vector3(p.x,0,p.z);
    if(start.distanceTo(end)>.001)path.add(new THREE.LineCurve3(start,end));
    start=end;
  }
  if(!path.curves.length||Math.hypot(start.x-to.x,start.z-to.z-3*to.dir)>1){
    journal.close();toast('Move into deeper water to reach that pier');return;
  }
  voyage={path,to,start:time,duration:1.65+path.getLength()/18};
  stop();onRock=false;fallSpeed=0;
  document.body.classList.add('sailing');
  journal.close();toast(`Sailing to ${to.label}`);
}
function steerTo(x,z,chart=false){
  const dock=docks.find(d=>Math.hypot(x-d.x,z-d.z)<5.8);
  if(dock&&landing()===dock)return disembark(dock);
  if(dock){x=dock.x;z=dock.z+3*dock.dir}
  route=chart||dock?pathTo(x,z,true):[{x,z}];
}
function navigable(x,z){
  if(!inBounds(x,z)||z<frontier||treeAt(x,z,.22))return false;
  for(const d of docks){
    const along=(z-d.z)*d.dir;
    if(Math.abs(x-d.x)<2.1&&along>-5&&along<2.9)return false;
  }
  return shore.height(x,z)<-.95&&shore.height(x-1,z)<-.6&&shore.height(x+1,z)<-.6&&
    shore.height(x,z-1)<-.65&&shore.height(x,z+1)<-.65;
}
let boatSpeed=0;
let lastReef=null;
function steerBoat(dt){
  const goal=route[0];
  const dx=goal?goal.x-player.x:inputX(),dz=goal?goal.z-player.z:inputZ();
  const length=Math.hypot(dx,dz);
  const speed=length>.025&&!lens?Math.min(10,goal?length*3:10):0;
  boatSpeed=mix(boatSpeed,speed,1-Math.exp(-dt*7));
  if(speed){
    const angle=Math.atan2(dx,dz)-boat.rotation.y;
    boat.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*9);
    const step=Math.min(goal?length:Infinity,dt*boatSpeed);
    const x=boat.position.x+dx*step/length,z=boat.position.z+dz*step/length;
    if(navigable(x,z))boat.position.set(x,0,z);
    else if(Math.abs(dx)>.01&&navigable(x,boat.position.z))boat.position.x=x;
    else if(Math.abs(dz)>.01&&navigable(boat.position.x,z))boat.position.z=z;
    else {route=[];boatSpeed=0}
  }
  if(goal&&length<.12)route.shift();
  const reef=reefAt(boat.position.x,boat.position.z);
  if(reef&&reef!==lastReef)toast(`${reef.name} · Dive here to explore the coral`);
  lastReef=reef;
  walker.body.rotation.y=boat.rotation.y;
  walker.pose(time,0,false,0,true);
}
function enterRegion(r){
  if(r===beach)return;
  beach=r;
  document.body.classList.toggle('cruising',r===openWater&&exploration.mode!=='kayak');
  $('location-name').textContent=r.name;
  document.title=`${r.name} · ${gameTitle}`;
  $('regionIcon').setAttribute('href',r.inland?'#summit':'#waves');
  if(r.theme){
    if(!swim.visited)swim.visited=new Set();
    if(!swim.visited.has(r.id)){
      swim.visited.add(r.id);
      toast(swim.down?`Exploring ${r.name}`:`${r.name} · Dive to find reef animals`);
    }
  }else if(r!==openWater&&!discoveries.has(r.id)){
    discoveries.add(r.id);
    try{worldStorage.setItem('drift-cove:regions',JSON.stringify([...discoveries]))}catch{}
    toast(`Discovered ${r.name} · ${discoveries.size} of ${habitats.length} regions`);
  }
  guide.refresh();
}
function updateTravel(dt){
  if(voyage){
    const {path,to,start,duration}=voyage;
    const f=smooth(0,1,(time-start)/duration);
    path.getPointAt(f,boat.position);
    const direction=path.getTangentAt(f);
    walker.body.rotation.y=boat.rotation.y=Math.atan2(direction.x,direction.z);
    walker.pose(time,0,false,0,true);
    if(f===1){
      voyage=null;boatSpeed=0;
      document.body.classList.remove('sailing');
      disembark(to);
    }
  }
  if(!voyage&&beach===openWater)steerBoat(dt);
  else if(!voyage){
    if(!jump&&caveClosed(player.x,player.z)){
      stop();player.set(-35,shore.height(-35,53),53);onRock=false;
      setLens(null);toast('The tide is rising. You stepped out of the cave.');
    }
    if(!jump)enterRegion(regionAt(player.x,player.z));
    if(!parkedBoat)berthAtPier(docks[beach.island]);
    else{
      boat.position.set(parkedBoat.x,0,parkedBoat.z);
      boat.rotation.y=parkedBoat.heading;
    }
  }
  boat.position.y=shore.water(boat.position.x,boat.position.z)+.045*Math.sin(time*2.5);
  boat.rotation.z=.046*Math.sin(time*2);
  if(voyage||beach===openWater){player.copy(boat.position);player.y+=.22}
}
