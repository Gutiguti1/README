const $=id=>document.getElementById(id);
const canvas=$('beach');
$('location-name').textContent=homeBase.name;
$('locations').setAttribute('aria-label','Open discovery map');
$('loading').textContent=`Arriving at ${homeBase.name}…`;
document.title=`${homeBase.name} · Wild Atlas`;
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,powerPreference:'high-performance'});
} catch(error) {
  $('loading').textContent='Wild Atlas needs WebGL. Try Safari or Chrome with hardware acceleration enabled.';
  throw error;
}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,innerWidth/innerHeight,.16,190);
const sun=new THREE.DirectionalLight(beach.sun,2.18);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.5,far:74});
sun.shadow.normalBias=.019;sun.shadow.bias=-.00018;
sun.shadow.radius=2.4;
const skyLight=new THREE.HemisphereLight(beach.sky,beach.bounce,1.73);
scene.add(sun,sun.target,skyLight);
const shore=createShore(scene);
const encounters=createFauna(scene,shore,regions);
classifyWildlife(encounters);
const {obstacles,settle,showScenery,treeAt,registerTree}=landscape(scene,shore);
const wildEffects=createWildEffects(scene,shore);
const snowfall=createSnow(scene);
const visitors=createVisitors(scene,shore,obstacles);
const {boat,piers,trimSails}=buildHarbor(scene,docks);
restoreBerth();
const sea=createSea(renderer,scene,camera,shore);
const walker=explorer(scene);
const player=walker.body.position,focus=new THREE.Vector3();
let residents,botany,garden;
const updateDiver=createDiver(scene);
const cabin=createCabin(scene,walker);
beach=homeBase;
player.set(trailhead.x,shore.height(trailhead.x,trailhead.z),trailhead.z);
focus.copy(player);
const keys=new Set(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
const journal=$('journal');
const discoveries=new Set([beach.id,beaches[0].id]);
try{
  for(const id of JSON.parse(worldStorage.getItem('drift-cove:regions')||'[]'))discoveries.add(id);
  for(const r of habitats)if(JSON.parse(worldStorage.getItem(observationKey(r))||'[]').length)discoveries.add(r.id);
}catch{}

// Use the same models for the field guide and the animals on the beach.
const portraits=[],animalBounds=[];
function drawPortraits(){
  const studio=new THREE.Scene(),view=new THREE.OrthographicCamera(-.83,.83,.83,-.83,.1,15);
  view.position.set(1.8,4,3.2);view.lookAt(0,.2,0);
  const key=new THREE.DirectionalLight(0xfff3dc,2.6);key.position.set(3,5,2);
  studio.add(key,new THREE.HemisphereLight(0xffffff,0xffdfb9,1.86));
  // Render one atlas instead of synchronizing with the GPU for every species.
  const tile=192,side=Math.ceil(Math.sqrt(species.length));
  renderer.setSize(tile*side,tile*side,false);
  renderer.setScissorTest(true);
  const portrait=document.createElement('canvas');portrait.width=portrait.height=tile;
  const ctx=portrait.getContext('2d');
  for(let id=0;id<species.length;id++){
    const x=id%side*tile,y=Math.floor(id/side)*tile;
    renderer.setViewport(x,y,tile,tile);renderer.setScissor(x,y,tile,tile);
    const model=makeAnimal(id);studio.add(model);
    const bounds=new THREE.Box3().setFromObject(model,true);
    const center=bounds.getCenter(new THREE.Vector3());
    const size=bounds.getSize(new THREE.Vector3());
    animalBounds.push({center:center.clone(),extent:Math.max(size.x,size.y,size.z)});
    const radius=size.length()*.54;
    view.zoom=.83/radius;view.updateProjectionMatrix();
    const kind=species[id].kind;
    view.position.set(...(kind==='pool'?[1.8,4,3.2]:kind==='bird'?[4,1.7,2.3]:[4,3,1.9])).add(center);
    view.lookAt(center);
    renderer.render(studio,view);
    studio.remove(model);
  }
  renderer.setScissorTest(false);
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=tile*side;
  atlas.getContext('2d').drawImage(canvas,0,0);
  for(let id=0;id<species.length;id++){
    ctx.clearRect(0,0,tile,tile);
    ctx.drawImage(atlas,id%side*tile,(side-1-Math.floor(id/side))*tile,tile,tile,0,0,tile,tile);
    portraits.push(portrait.toDataURL());
  }
}
drawPortraits();
const sparkShape=new THREE.Shape();
sparkShape.moveTo(0,.19);
for(const [x,y,a,b] of [[.03,.032,.13,0],[.03,-.032,0,-.19],[-.03,-.032,-.13,0],[-.03,.032,0,.19]])
  sparkShape.quadraticCurveTo(x,y,a,b);
const glint=new THREE.ShapeGeometry(sparkShape);
const glintColors=[0xfffce0,0x7afff4,0xffc33e].map(color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
for(const a of encounters){
  const shine=glintColors[species[a.id].rarity];
  a.star=new THREE.Mesh(glint,shine);
  scene.add(a.star);
  const small=new THREE.Mesh(glint,shine);
  small.scale.setScalar(.45);small.position.set(.16,.14,0);a.star.add(small);
}
const view=createTrailCamera(canvas,camera,player,focus,shore,walkToPointer);
function resize(){
  const w=innerWidth,h=innerHeight;
  const scale=Math.min(devicePixelRatio,2,Math.sqrt(2700000/(w*h)));
  const rw=Math.round(w*scale),rh=Math.round(h*scale);
  renderer.setSize(rw,rh,false);
  sea.resize(rw,rh);
}
let lens=null;
resize();
addEventListener('resize',resize);
let time=0,stride=0,lastStep=0,near=null,tracking=null,route=[],targetAnimal=null;
time=worldStorage.active.checkpoint?.time??0;
clockOffset=worldStorage.active.checkpoint?.clockOffset??0;
let jump=null,rockTarget=null,onRock=false,fallSpeed=0;
let voyage=null,boarding=false;
const doubleTapMs=330,briskFactor=1.3;
let lastTap=null,lastPress=null,brisk=false,sprintHeld=false;
function stop(){
  cabin.cancel();
  keys.clear();route=[];targetAnimal=null;rockTarget=null;boarding=false;swim.returning=false;
  lastTap=lastPress=null;brisk=false;$('marker').hidden=true;
}
function openPage(html,keepRoute=false) {
  if(keepRoute)keys.clear();
  else stop();
  $('page').innerHTML=html;
  if(!journal.open)journal.showModal();
  journal.scrollTop=0;
  $('exit').focus({preventScroll:true});
}
let messageTimer;
function toast(text){
  $('toast').textContent=text;$('toast').hidden=false;
  clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function trackAnimal(a){
  if(!inSeason(a)){
    journal.close();toast(`${species[a.id].name} visits in ${seasonHint(a)} · See Eli for migration jobs`);return;
  }
  tracking=a;journal.close();
  if(a.region.theme)toast(`Dive at ${a.region.name} · marked on the map`);
  else if(a.region===openWater&&!marine(beach))toast('Walk to the boat and choose Take the helm');
  else if(caveClosed(a.x,a.z))toast('Rest until low tide in your cabin or tent to enter the cave');
  else if(!a.active)toast('This animal comes out at night · Sleep in your cabin or tent');
}
const guide=createJournal();
const market=createMarket(scene,guide,walker);
cabin.plants.refresh();
function logSighting(a){
  stop();
  guide.show(a,guide.record(a));
  if(tracking===a)tracking=null;
}
function observe(){
  if(journal.open||jump||voyage||camp.sleeping)return;
  if(exploration.mode)return exploration.dismount();
  const equipment=photography.nearby();
  if(equipment&&!targetAnimal)return photography.open(equipment);
  if(secrets.prompt)return secrets.interact();
  const stall=market.nearby();
  if(stall&&!targetAnimal)return market.open(stall);
  if(cabin.nearDoor())return cabin.enter();
  if(!targetAnimal&&rehab.interact())return;
  if(!targetAnimal&&residents.interact())return;
  if(!targetAnimal&&garden.prompt)return garden.interact();
  const kayak=exploration.nearbyKayak();
  if(kayak&&!targetAnimal)return exploration.startKayak(kayak);
  if(!targetAnimal&&botany.interact())return;
  if(besideBoat()&&!near)return takeHelm();
  if(aboard()&&landing())return disembark(landing());
  if(atDock()&&(boarding||!near))return chooseBoat();
  if(!near)return;
  stop();
  if(near.hidden){near.reveal();toast('Look closely · E to observe or C for a photo');return}
  logSighting(near);
}
$('guide').onclick=()=>guide.open();
$('locations').onclick=()=>minimap.open();
$('exit').onclick=()=>journal.close();
$('inspect').onclick=observe;
$('landings').onclick=chooseBoat;
$('diveAction').onclick=toggleDive;
$('returnSwim').onclick=findBoat;
$('parkBoat').onclick=parkOrBoard;
$('toShore').onclick=()=>returnSwimmer();
$('tracking').onclick=()=>tracking=null;
journal.onclick=e=>{
  if(e.target!==journal)return;
  const r=journal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)journal.close();
};
journal.onclose=()=>canvas.focus();

// Ocean noise follows the swell. Audio is only started by the sound button.
let audio;
$('sound').onclick=async()=>{
  if(!audio){
    const ctx=new AudioContext(),size=ctx.sampleRate*8;
    const buf=ctx.createBuffer(2,size,ctx.sampleRate);
    for(let channel=0;channel<2;channel++){
      const arr=buf.getChannelData(channel);
      let prev=0;
      for(let i=0;i<size;i++)arr[i]=prev=prev*.96+(Math.random()-.5)*.18;
    }
    const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    filter.frequency.value=940;gain.gain.value=0;src.buffer=buf;src.loop=true;
    src.connect(filter).connect(gain).connect(ctx.destination);src.start();
    audio={ctx,gain,filter,on:false};
  }
  await audio.ctx.resume();audio.on=!audio.on;
  $('sound').setAttribute('aria-pressed',audio.on);
  $('sound').querySelector('use').setAttribute('href',audio.on?'#audio':'#mute');
};

// Index fixed boulders once. Sand and water boundaries remain live.
const rockBins=new Map();
for(const b of obstacles){
  const radius=b.r+.42; // Include hull clearance plus the kayak routing margin.
  for(let i=Math.floor((b.x-radius)/2);i<=Math.floor((b.x+radius)/2);i++)
    for(let j=Math.floor((b.z-radius)/2);j<=Math.floor((b.z+radius)/2);j++){
      const key=i+world.cols*j;
      if(!rockBins.has(key))rockBins.set(key,[]);
      rockBins.get(key).push(b);
    }
}
const colliders=obstacles.map(b=>b.collider);
const down=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
const hits=[];
function inBounds(x,z){return x>=world.west&&x<=world.east&&z>=world.north&&z<=world.south}
function rocksAt(x,z){return rockBins.get(Math.floor(x/2)+world.cols*Math.floor(z/2))}
function inside(b,x,z,margin=0){return sq(b.x-x)+sq(b.z-z)<sq(b.r+margin)}
function rockHeight(x,z){
  const nearby=rocksAt(x,z);
  if(!nearby)return -Infinity;
  down.ray.origin.set(x,12,z);
  hits.length=0;
  for(const b of nearby)if(inside(b,x,z))b.collider.raycast(down,hits);
  let top=-Infinity;
  for(const hit of hits)top=Math.max(top,hit.point.y);
  return top;
}
function floorHeight(x,z){
  if(garden?.inside(x,z))return shore.height(x,z)+.16;
  return Math.max(shore.height(x,z),rockHeight(x,z));
}
function fixedStructure(x,z,margin=0){
  return moonWall(x,z,margin)||secrets.blocked(x,z,margin)||wonders.blocked(x,z,margin)||
    residents?.blocked(x,z,margin);
}
function solidStructure(x,z,margin=0){
  return fixedStructure(x,z,margin)||garden?.blocked(x,z,margin);
}
function canWalk(x,z,margin=0) {
  if(!inBounds(x,z)||caveClosed(x,z)||blockedTerrain(x,z,margin)||treeAt(x,z,margin))return false;
  if(solidStructure(x,z,margin)||cabin.plants.blocked(x,z,true,margin)||photography.blocks(x,z,margin))return false;
  if(boarding!=='parked'&&landAt(x,z)!==beach.island&&!(beach===openWater&&exploration.mode==='kayak'))return false;
  const nearby=rocksAt(x,z);
  if(nearby)for(const b of nearby)if(inside(b,x,z,margin)){
    // Approach from sand by jumping. Once up, allow steps across adjoining
    // facets and down the far side, but not straight up another steep face.
    if(!onRock || sq(x-player.x)+sq(z-player.z)>sq(hopRange))return false;
    const y=floorHeight(x,z);
    return y>=-.84 && y<=player.y+.32;
  }
  // The waterline now leads into a swim, not an invisible wall.
  return true;
}
function lineFree(x,z,tx,tz,passable=canWalk){
  const n=Math.ceil(Math.hypot(tx-x,tz-z)/.14);
  // Give planned paths a little clearance so a long segment can't graze
  // a rock between samples. Manual movement still uses the exact radius.
  for(let j=1;j<=n;j++)if(!passable(mix(x,tx,j/n),mix(z,tz,j/n),.12))return false;
  return true;
}
// Reuse a grid centered on the player. Leave room for the entire walkable
// area in either direction and one extra row/column of rejected neighbors.
const cell=.36,rx=Math.ceil(world.width/cell)+1,rz=Math.ceil(world.length/cell)+1;
const pitch=2*rx+1,startCell=rz*pitch+rx;
const queue=new Int32Array(pitch*(2*rz+1)),parentCell=new Int32Array(queue.length);
const neighbors=[1,-1,pitch,-pitch,pitch+1,-pitch-1,1-pitch,pitch-1];
function pathTo(tx,tz,byBoat=false,trail=null) {
  const {x,z}=trail?trail.from:byBoat?boat.position:player;
  const passable=trail?trail.passable:byBoat?navigable:canWalk,spacing=trail?.spacing??(byBoat?.75:cell);
  tx=clamp(tx,world.west,world.east);tz=clamp(tz,world.north,world.south);
  if(peakDistance(tx,tz)<4.35){tx=128;tz=-148}
  // On local walks between the two banks, use the deck instead of taking
  // the straight line through the plunge pool. Manual wading is unchanged.
  const localBank=(u,v)=>Math.abs(u)<32&&Math.abs(v+86)<8||atMarket(u,v,5)||lawnEdge(u,v)<1;
  if(!trail&&!byBoat&&x*tx<0&&Math.min(Math.abs(x),Math.abs(tx))>footbridge.halfLength&&
    localBank(x,z)&&localBank(tx,tz)){
    const edge=Math.sign(x)*footbridge.halfLength;
    const from={x:-edge,z:footbridge.z};
    const approach=pathTo(edge,footbridge.z);
    const finish=pathTo(tx,tz,false,{from,passable:canWalk,limit:64000});
    if(approach.length&&finish.length)return [...approach,from,...finish];
  }
  // A tap on a trunk should stop at the near side, not search the entire
  // world for an unreachable grid cell inside the tree.
  const tree=!byBoat&&!cabin.indoors&&treeAt(tx,tz,.17);
  if(tree){
    const d=Math.hypot(x-tree.x,z-tree.z);
    if(d<=tree.r+.2)return [];
    tx=tree.x+(x-tree.x)*(tree.r+.2)/d;
    tz=tree.z+(z-tree.z)*(tree.r+.2)/d;
  }
  if(lineFree(x,z,tx,tz,passable))return [{x:tx,z:tz}];
  const px=i=>x+(i%pitch-rx)*spacing,pz=i=>z+(Math.floor(i/pitch)-rz)*spacing;
  parentCell.fill(-1);
  queue[0]=parentCell[startCell]=startCell;
  let best=startCell,closest=Infinity,tail=1;
  for(let k=0;k<tail;k++){
    // Local guides only offer short walks. Don't flood the whole island
    // looking for a way to an animal across a river or cliff.
    if(trail&&k>=trail.limit)return [];
    const p=queue[k],dist=sq(px(p)-tx)+sq(pz(p)-tz);
    if(dist<closest){closest=dist;best=p}
    if(dist<sq(.73*spacing))break;
    for(let j=0;j<neighbors.length;j++){
      const next=p+neighbors[j];
      if(parentCell[next]!==-1)continue;
      parentCell[next]=p;
      if(passable(px(next),pz(next),.16))queue[tail++]=next;
    }
  }
  const path=[];
  while(best!==startCell){
    const u=px(best),v=pz(best);
    path.unshift({x:u,z:v});
    let next=parentCell[best];
    while(next!==startCell && lineFree(u,v,px(parentCell[next]),pz(parentCell[next]),passable))next=parentCell[next];
    best=next;
  }
  if(byBoat&&path.length&&lineFree(path.at(-1).x,path.at(-1).z,tx,tz,passable))path.push({x:tx,z:tz});
  if(trail){
    const end=path.at(-1);
    if(!end||Math.hypot(end.x-tx,end.z-tz)>spacing||!lineFree(end.x,end.z,tx,tz,passable))return [];
    path.push({x:tx,z:tz});
  }
  return path;
}
const projection=new THREE.Vector3();
function screenPoint(x,y,z) {
  projection.set(x,y,z).project(camera);
  if(projection.z>1||projection.z< -1)return [-10000,-10000];
  return [(projection.x+1)*innerWidth/2,(1-projection.y)*innerHeight/2];
}
function walkToPointer(e){
  if(journal.open||voyage||camp.sleeping||!$('loading').hidden)return;
  canvas.focus({preventScroll:true});
  if(lens?.mode==='camera')return view.eye.focusTap(e);
  // Keep the first destination: the camera has already followed the first step.
  if(lastTap&&route.length&&!swim.active&&!aboard()&&!lens&&
    e.timeStamp-lastTap.time<=doubleTapMs&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<=32){
    brisk=true;lastTap=null;return;
  }
  stop();
  pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  ray.setFromCamera(pointer,camera);
  if(garden.placing)return garden.pick(ray.ray);
  if(restoration.placing)return restoration.pick(ray.ray);
  if(exploration.mode)return exploration.pick(ray.ray);
  if(cabin.plants.placing)return cabin.pick(pointer,ray);
  if(photography.pick(ray.ray)||exploration.pickKayak(ray.ray)||market.pick(ray.ray)||garden.pickItem(ray.ray)||cabin.pick(pointer,ray)||
    rehab.pick(ray.ray)||residents.pick(ray.ray)||garden.pick(ray.ray)||botany.pick(ray.ray)||visitors.pick(e.clientX,e.clientY))return;
  const p=view.pick(ray.ray);
  let best=clamp(view.scaleAt(p)*.78,26,view.eye.enabled()?65:Infinity);
  encounters.forEach(a=>{
    if(!available(a)||Math.abs(a.x-player.x)>33||Math.abs(a.z-player.z)>35)return;
    const pos=a.hidden?a:a.model.position;
    const [x,y]=screenPoint(pos.x,a.hidden?shore.height(pos.x,pos.z)+.3:pos.y+.18,pos.z);
    let d=Math.hypot(e.clientX-x,e.clientY-y);
    if(a.pod){
      for(const {body} of a.pod){
        const [u,v]=screenPoint(...body.position.toArray());
        d=Math.min(d,Math.hypot(e.clientX-u,e.clientY-v));
      }
      d=Math.max(0,d-a.scale*.18*view.scaleAt(pos));
    }
    if(a.familyBodies)for(const body of a.familyBodies){
      if(!body.visible)continue;
      const [u,v]=screenPoint(...body.position.toArray());
      d=Math.min(d,Math.hypot(e.clientX-u,e.clientY-v));
    }
    if(a.star.visible){
      const s=a.star.position,[u,v]=screenPoint(s.x,s.y,s.z);
      d=Math.min(d,Math.hypot(e.clientX-u,e.clientY-v));
    }
    if(d<best){best=d;targetAnimal=a}
  });
  if(lens){
    if(targetAnimal?.hidden&&targetAnimal===near)observe();
    else aimLens(p,targetAnimal);
    targetAnimal=null;return;
  }
  if(targetAnimal&&species[targetAnimal.id].kind!=='pool'&&
    Math.hypot(targetAnimal.x-player.x,targetAnimal.z-player.z)<=sightingRange(targetAnimal))return logSighting(targetAnimal);
  if(parkedBoat&&!jump&&!targetAnimal&&Math.hypot(p.x-parkedBoat.x,p.z-parkedBoat.z)<1.8)return findBoat();
  if(swim.active){
    route=[targetAnimal?{x:targetAnimal.x,z:targetAnimal.z}:{x:p.x,z:p.z}];
    return;
  }
  if(aboard()){
    if(targetAnimal)steerTo(targetAnimal.x,targetAnimal.z);
    else steerTo(p.x,p.z);
    return;
  }
  if(targetAnimal){
    if(targetAnimal===near)return observe();
    p.set(targetAnimal.x,0,targetAnimal.z);
  }else{
    const d=docks[beach.island];
    if(Math.abs(p.x-d.x)<1.6&&(p.z-d.z)*d.dir>=-4&&(p.z-d.z)*d.dir<5.3)return goDock();
    if(caveClosed(p.x,p.z)){toast('The caves open at low tide. Rest in your cabin or tent to wait.');return}
    const hit=ray.intersectObjects(colliders,false)[0];
    if(hit && hit.distance<=p.distanceTo(camera.position)+.1 && hit.point.y>shore.height(hit.point.x,hit.point.z)){
      const b=obstacles[hit.object.userData.index];
      if(inBounds(b.x,b.z) && rockHeight(b.x,b.z)>shore.height(b.x,b.z)){
        rockTarget=b;
        p.set(b.x,0,b.z);
      }
    }
  }
  // A tap during flight queues a destination to route from the landing.
  route=jump?[{x:p.x,z:p.z}]:pathTo(p.x,p.z);
  lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp};
}
addEventListener('keydown',e=>{
  if(journal.open||voyage||camp.sleeping||!$('loading').hidden)return;
  if(garden.placing)return garden.key(e);
  if(restoration.placing){
    if(e.key==='Escape')restoration.cancel();
    if(!e.repeat&&['enter','e'].includes(e.key.toLowerCase())){e.preventDefault();restoration.plant()}
    return;
  }
  if(cabin.plants.placing){
    if(e.key==='Escape')cabin.plants.cancel();
    return;
  }
  if(cabin.indoors)return cabin.key(e);
  const key=e.key.toLowerCase();
  if(photography.placing){
    if(key==='escape')photography.cancel();
    if(key==='enter'||key==='e'){e.preventDefault();if(!e.repeat)photography.confirm()}
    return;
  }
  if(concealed&&!['c','e',' ','escape','f'].includes(key))return;
  if(exploration.mode){
    if(exploration.busy)return;
    if(!lens&&['e',' ','escape'].includes(key)){
      e.preventDefault();if(!e.repeat)exploration.dismount();return;
    }
    if(!['c','f','m','b','g','escape','e',' '].includes(key)&&
      (lens||exploration.mode==='tower'||!['w','a','s','d','arrowup','arrowdown','arrowright','arrowleft'].includes(key)))return;
  }
  if(key==='shift'){sprintHeld=true;return}
  if(key==='h'&&!e.repeat)return trails.open();
  if(lens&&(key===' '||key==='e')){e.preventDefault();if(!e.repeat&&lens.mode==='camera')shutter();return}
  if(e.code==='Space' || key===' '){
    if(swim.active){
      e.preventDefault();
      if(!e.repeat){if(swim.down)surface();else returnSwimmer()}
      return;
    }
    if(aboard()){e.preventDefault();stop();boatSpeed=0;return}
    if(e.target.matches?.('button:focus-visible') && !keys.size)return;
    e.preventDefault();
    if(!e.repeat)startJump();
    return;
  }
  if(key==='g'&&!e.repeat){if(lens)setLens(null);guide.open()}
  if((key==='m'||key==='b')&&!e.repeat)minimap.open();
  if(key==='k'&&!e.repeat)openKit();
  if(key==='c'&&!e.repeat)setLens(lens?.mode==='camera'?null:'camera');
  if(key==='f'&&!e.repeat)toggleLight();
  if(key==='q'&&!e.repeat)toggleDive();
  if(key==='p'&&!e.repeat)parkOrBoard();
  if(key==='v'&&!e.repeat)setLens(lens?.mode==='pool'?null:'pool');
  if(key==='e'&&!e.repeat)observe();
  if(key==='t'&&!e.repeat)visitors.talk();
  if(key==='escape'){stop();if(lens)setLens(null);else tracking=null}
  if(['w','a','s','d','arrowup','arrowdown','arrowright','arrowleft'].includes(key)){
    sprintHeld=e.shiftKey;
    if(!e.repeat){
      lastTap=null;
      if(!keys.size)brisk=false;
      if(lastPress?.key===key&&e.timeStamp-lastPress.time<=doubleTapMs)brisk=true;
      lastPress={key,time:e.timeStamp};
    }
    e.preventDefault();cabin.cancel();route=[];targetAnimal=null;rockTarget=null;boarding=false;swim.returning=false;keys.add(key);
  }
});
addEventListener('keyup',e=>{
  if(e.key==='Shift')sprintHeld=e.shiftKey;
  if(keys.delete(e.key.toLowerCase())&&!keys.size)brisk=false;
});
addEventListener('blur',()=>{sprintHeld=false;stop()});
const held=(a,b)=>Number(keys.has(a)||keys.has(b));
const across=()=>held('d','arrowright')-held('a','arrowleft');
const along=()=>held('s','arrowdown')-held('w','arrowup');
const inputX=()=>across()*view.cos+along()*view.sin;
const inputZ=()=>along()*view.cos-across()*view.sin;

const hopRange=2.2;
const clearOfTrees=(x,z)=>!treeAt(x,z)&&!photography.blocks(x,z)&&!solidStructure(x,z)&&!caveClosed(x,z);
function jumpClear(x,z){
  return lineFree(player.x,player.z,x,z,clearOfTrees);
}
function rockLanding(b){
  const dx=b.x-player.x,dz=b.z-player.z,d=Math.hypot(dx,dz);
  if(d>hopRange+b.r*.36 || !inBounds(b.x,b.z))return null;
  const f=d>hopRange?hopRange/d:1;
  const x=player.x+dx*f,z=player.z+dz*f;
  const y=rockHeight(x,z);
  return !blockedTerrain(x,z)&&!caveClosed(x,z)&&jumpClear(x,z)&&y>shore.height(x,z)+.04 && y>-.78?{x,z}:null;
}
// Aim for the middle of a boulder rather than its steep outer lip.
function rockAhead(angle,range){
  const sx=Math.sin(angle),sz=Math.cos(angle);
  let best=null,score=Infinity;
  for(const b of obstacles){
    const dx=b.x-player.x,dz=b.z-player.z;
    const along=dx*sx+dz*sz,side=Math.abs(dx*sz-dz*sx);
    if(along<.35 || along>range+b.r*.36 || side>b.r*.75 || inside(b,player.x,player.z))continue;
    if(b.r<.75 && along+b.r<range)continue;
    const cost=side*2+Math.abs(range-along);
    if(cost>=score)continue;
    const landing=rockLanding(b);
    if(landing){best=landing;score=cost}
  }
  return best;
}
function jumpLanding(){
  const {x,z}=player,goal=route.at(-1);
  const dx=goal?goal.x-x:inputX(),dz=goal?goal.z-z:inputZ();
  const aimed=Math.hypot(dx,dz)>.01;
  const angle=aimed?Math.atan2(dx,dz):walker.body.rotation.y;
  const depth=shore.water(x,z)-player.y;
  const deep=depth>.55 || player.y<-.7;
  const goalDistance=goal?Math.hypot(dx,dz):Infinity;
  const range=Math.min(hopRange,goalDistance);
  function candidate(a,d){
    const u=x+Math.sin(a)*d,v=z+Math.cos(a)*d;
    if(!canWalk(u,v)||!jumpClear(u,v))return null;
    const y=floorHeight(u,v);
    if(y<-.78)return null;
    return {x:u,z:v,depth:shore.water(u,v)-y};
  }
  if(aimed||!deep){
    const rock=rockAhead(angle,range);
    if(rock)return rock;
    // Only add a little reach when the normal landing is on a boulder.
    const u=x+Math.sin(angle)*range,v=z+Math.cos(angle)*range;
    if(!deep && obstacles.some(b=>sq(b.x-u)+sq(b.z-v)<sq(b.r))){
      for(let d=range+.1;d<=Math.min(2.81,goalDistance);d+=.1){
        const end=candidate(angle,d);
        if(end)return end;
      }
    }
    for(let d=range;d>.25;d-=.14){
      const end=candidate(angle,d);
      if(end && (!deep || end.depth<depth-.08))return end;
    }
  }
  // When stranded, prefer nearby dry sand, then the shallowest reachable spot.
  let best=null,bestScore=Infinity;
  if(deep){
    for(let d=.75;d<=4.05;d+=.25)for(let j=0;j<32;j++){
      const end=candidate(angle+j*Math.PI/16,d);
      if(!end || end.depth>=depth)continue;
      const score=Math.max(0,end.depth+.12)*5+d*.08+(1-Math.cos(j*Math.PI/16))*.12;
      if(score<bestScore){best=end;bestScore=score}
    }
  }
  return best||{x,z};
}
function startJump(landing){
  if(jump||journal.open||voyage||marine(beach)||lens||garden.inside()||!$('loading').hidden)return;
  const {x,y,z}=player,end=landing||jumpLanding();
  const dx=end.x-x,dz=end.z-z,distance=Math.hypot(dx,dz);
  const landingY=floorHeight(end.x,end.z);
  let height=1.25+.09*distance;
  // Raise the arc for boulders along the segment, including on uphill jumps.
  for(const rock of obstacles){
    const f=clamp(((rock.x-x)*dx+(rock.z-z)*dz)/(distance*distance||1));
    if(sq(x+dx*f-rock.x)+sq(z+dz*f-rock.z)>sq(rock.r))continue;
    height=Math.max(height,rock.top+.4-mix(y,landingY,f));
  }
  jump={x,y,z,end,height,start:time,duration:.48+distance*.05};
  if(distance>.01)walker.body.rotation.y=Math.atan2(dx,dz);
  if(shore.water(x,z)>y-.04)sea.ripple(x,z,time);
  $('jump').disabled=true;
}
$('jump').onclick=()=>startJump();
function fly(){
  const {x,y,z,end,height,start,duration}=jump;
  const t=clamp((time-start)/duration),f=smooth(0,1,t),lift=4*t*(1-t);
  player.set(mix(x,end.x,f),mix(y,floorHeight(end.x,end.z),t)+height*lift,mix(z,end.z,f));
  walker.pose(time,stride,false,lift);
  if(t<1)return;
  jump=null;
  onRock=player.y>shore.height(player.x,player.z);
  fallSpeed=0;
  $('jump').disabled=false;
  lastStep=time;
  if(shore.water(player.x,player.z)>player.y-.04){
    sea.ripple(player.x,player.z,time);
    sea.ripple(player.x,player.z,time+.12);
  }
  const goal=route.at(-1);
  if(goal)route=pathTo(goal.x,goal.z);
}
function walk(dt){
  if(rockTarget){
    const landing=rockLanding(rockTarget);
    if(landing){
      route=[];rockTarget=null;
      if(Math.hypot(landing.x-player.x,landing.z-player.z)>.1)startJump(landing);
      return;
    }
    if(!route.length)rockTarget=null;
  }
  let dx=inputX(),dz=inputZ();
  if(route.length){
    dx=route[0].x-player.x;dz=route[0].z-player.z;
    if(Math.hypot(dx,dz)<=.001)route.shift();
  }
  const len=Math.hypot(dx,dz);
  const depth=shore.water(player.x,player.z)-player.y;
  let walking=false;
  if(len>.001){
    const longHike=beach.inland&&route.length&&Math.hypot(route.at(-1).x-player.x,route.at(-1).z-player.z)>12;
    const hike=longHike?9:(beach.inland?5.4:4.05)*(brisk||sprintHeld?briskFactor:1);
    const wading=(onRock?2.65:hike)-clamp(depth)*1.94;
    const step=Math.min(len,dt*(lens?1.75:visitors.followSpeed(mix(wading,4.6,swim.paddle))));
    dx*=step/len;dz*=step/len;
    if(canWalk(player.x+dx,player.z+dz)){
      player.x+=dx;player.z+=dz;walking=step>0;
      if(step===len && route.length)route.shift();
    }else{
      if(Math.abs(dx)>.0001 && canWalk(player.x+dx,player.z)){player.x+=dx;walking=true}
      if(Math.abs(dz)>.0001 && canWalk(player.x,player.z+dz)){player.z+=dz;walking=true}
    }
    if(!walking&&step>0)route=[];
    if(!route.length&&!keys.size)brisk=false;
    if(walking){
      const turn=Math.atan2(dx,dz)-walker.body.rotation.y;
      walker.body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
    }
    stride+=step*3.4;
    if(walking&&time-lastStep>.21&&depth>-.045) {
      sea.ripple(player.x,player.z,time);lastStep=time;
    }
  }
  const floor=floorHeight(player.x,player.z);
  if(player.z>=frontier&&shore.tide-floor>swimDepth){
    beginSwim();
    return;
  }
  // Keep support through the collision margin until both boots clear the rock.
  const wasOnRock=onRock;
  onRock=!!rocksAt(player.x,player.z)?.some(b=>inside(b,player.x,player.z));
  if(wasOnRock && !onRock && route.length){
    const goal=rockTarget||route.at(-1);
    route=pathTo(goal.x,goal.z);
  }
  if(player.y-floor>.16){
    fallSpeed+=dt*23;
    player.y=Math.max(floor,player.y-fallSpeed*dt);
  }else{
    player.y=floor;fallSpeed=0;
  }
  walker.pose(time,stride,walking,0,lens?.mode==='pool');
}
function move(dt){
  if(exploration.mode)exploration.move(dt);
  else if(swim.active)swimMove(dt);
  else if(!voyage&&!aboard()){
    if(jump)fly();else walk(dt);
  }
  if(!exploration.mode){
    if(!swim.active)updateTravel(dt);
    if(boarding==='parked'&&besideBoat())takeHelm();
    updateDiver(dt);
  }
  if(boat.visible)trimSails(time,voyage?1:clamp(boatSpeed/10),aboard()&&lens?.mode==='camera');
  view.update(dt);
  sun.target.position.set(Math.round(focus.x),Math.round(focus.y),Math.round(focus.z));
  sun.position.copy(sun.target.position).add(new THREE.Vector3(17,21,-12));
  $('marker').hidden=route.length===0||!!targetAnimal||visitors.following||expedition.following;
  if(!$('marker').hidden){
    const {x,z}=rockTarget||route[route.length-1];
    const [u,v]=screenPoint(x,swim.active?player.y:aboard()?shore.tide:Math.max(floorHeight(x,z),shore.water(x,z)),z);
    $('marker').style.left=u+'px';$('marker').style.top=v+'px';
  }
}
function wildlife(dt) {
  near=null;
  let closest=Infinity;
  const afloat=aboard(),subject=visitors.subject;
  encounters.forEach((a,i)=>{
    if(!inSeason(a)){
      a.model.visible=a.star.visible=false;
      if(a.pod)for(const part of a.pod)part.body.visible=false;
      return;
    }
    a.update(time,dt,player,sky.night>.55);
    const d=Math.hypot(a.x-player.x,a.z-player.z);
    if(!available(a)||d>32||voyage||exploration.mode==='balloon'){a.star.visible=false;return}
    const guided=a===subject;
    const score=a===targetAnimal?-2:guided?-1:d+(swim.down&&a.region===openWater?3.4:0);
    // From the guide's lookout, keep a wandering animal in sight without
    // expanding the reach of hands-on interactions with tide pool cover.
    const range=sightingRange(a)+(guided&&!a.hidden&&(a.region.inland||species[a.id].kind==='bird')?2.5:0);
    if(!jump&&d<range&&score<closest){near=a;closest=score}
    a.star.visible=!lens&&(guided||
      (!view.eye.enabled()||a.hidden||tracking===a)&&(!guide.has(a)||tracking===a||a.hidden||exploration.mode==='tower'));
    if(!a.star.visible)return;
    const {x,z}=a;
    const height=a.region.inland?a.model.position.y+.45+a.scale:a.region.theme?a.model.position.y+.58:a.pod?shore.water(x,z)+.45+a.scale*.16:
      species[a.id].kind==='bird'?a.model.position.y+a.scale*1.15:
      Math.max(shore.height(x,z)+.99,shore.water(x,z)+.49);
    a.star.position.set(x,height+.065*Math.sin(i+time*3),z);
    a.star.quaternion.copy(camera.quaternion);
    a.star.scale.setScalar(.47+.59*(.5+.5*Math.sin(time*3.6+i*4)));
  });
  if(exploration.mode){near=null;return}
  if(!jump&&!voyage)for(const a of rehab.releasedAnimals){
    if(!a.model.visible)continue;
    const d=a.model.position.distanceTo(player);
    if(d<closest&&d<sightingRange(a)){near=a;closest=d}
  }
  const board=atDock()&&!jump&&!voyage&&!besideBoat(),dock=afloat&&!voyage&&landing();
  if((targetAnimal&&near===targetAnimal)||(boarding===true&&board))observe();
  const gear=photography.nearby();
  const clue=gear?(gear.tower?'Use tower':gear.blind?'Use blind':gear.photos.length?'Collect photos':'Check camera'):secrets.prompt;
  if(clue){
    $('hint').hidden=$('tracking').hidden=true;
    $('inspect').hidden=false;$('inspect').querySelector('span').textContent=clue;
    return;
  }
  const stall=market.nearby();
  if(stall){
    $('hint').hidden=$('tracking').hidden=true;
    $('inspect').hidden=false;$('inspect').querySelector('span').textContent=stall.name;
    return;
  }
  const prompt=cabin.nearDoor()?'Enter cabin':rehab.prompt||residents.prompt||garden.prompt||
    (exploration.nearbyKayak()?'Board kayak':botany.prompt);
  if(prompt){
    $('hint').hidden=$('tracking').hidden=true;
    $('inspect').hidden=false;$('inspect').querySelector('span').textContent=prompt;
    return;
  }
  $('hint').hidden=!!(near||tracking||board||time>13||voyage||afloat||swim.active||visitors.onWalk||expedition.active);
  $('inspect').hidden=!board&&!near&&!dock;
  if(board||near||dock)$('inspect').querySelector('span').textContent=dock?'Go ashore':board&&!near?(parkedBoat?'Pier options':'Board sailboat'):
    near.hidden?near.cover:near===visitors.subject?'Observe together':guide.has(near)?species[near.id].name:'Observe';
  $('tracking').hidden=!tracking||!!(near||board||voyage||dock);
  if(tracking){
    const a=swim.active||tracking.region.theme||tracking.region.island===beach.island?tracking:
      docks[afloat?tracking.region.island:beach.island],dx=a.x-player.x,dz=a.z-player.z;
    $('tracking').querySelector('span').style.transform=`rotate(${Math.atan2(dx,-dz)+view.yaw}rad)`;
    const label=a!==tracking?'Boat':caveClosed(a.x,a.z)?'Low tide only':!a.active?'Night only':species[a.id].habitat;
    $('tracking').querySelector('b').textContent=inSeason(tracking)?`${label} · ${Math.ceil(Math.hypot(dx,dz))} m`:`Away · ${seasonHint(tracking)}`;
  }
}
const wonders=createWonders(scene,shore);
const minimap=createMinimap();
const sky=createWeather();
const trails=createTracking(scene,shore);
const families=createFamilies(scene,shore);
assignTemperaments(encounters);
const rehab=createRescue(scene,shore);
const hunts=createHunts(scene,shore);
const secrets=createHiddenPlaces(scene,shore);
const expedition=createExpedition(scene,shore);
const camp=createCamp(scene);
const exploration=createExploration(scene,shore,wonders);
const photography=createPhotography(scene);
const restoration=createRestoration(scene,shore,registerTree);
residents=createResidents(scene,shore);
botany=createBotany(scene,shore);
garden=createGarden(scene,shore);
initKit();
const session=createSession();
let previous=performance.now();
function frame(now){
  const dt=clamp((now-previous)/1000,0,.068);previous=now;
  if(session.paused){requestAnimationFrame(frame);return}
  if(!journal.open && shore.update(time+dt)){
    session.restore();
    const before=gameHour();
    time+=dt;
    if(gameHour()<before&&!camp.sleeping&&!document.body.classList.contains('sleeping'))advanceDay();
    if(Math.floor(time*4)!==Math.floor((time-dt)*4))settle();
    sky.update(dt);
    restoration.update();
    photography.capture(dt);
    if(!cabin.indoors){move(dt);if(!exploration.mode)cabin.update();market.update()}
    if(cabin.indoors)cabin.render(dt);
    else{
      exploration.update(dt);photography.update();rehab.update();residents.update(dt);garden.update(dt);botany.update();
      wildlife(dt);families.update(dt);hunts.update(dt);
      secrets.update(dt);expedition.update();camp.update();trails.update(dt);
      visitors.update(time,player,sky.night,dt);minimap.update();
      view.eye.meter(dt);
      shore.updateLiquids(time,player,sky.night);wildEffects(time,player,sky.night);
      snowfall(time,dt,sky.snow);
      const phase=exploration.mode?exploration.status:beach.inland?`${Math.round(shore.height(player.x,player.z))} m elevation`:
        shore.tide<-.209?'Spring low':shore.tide<-.08?'Low tide':shore.tide>.157?'High tide':time%108<54?'Rising tide':'Falling tide';
      if($('phase').textContent!==phase)$('phase').textContent=phase;
      sea.render(time,sky);
      if(photoPending)saveFrame();
    }
    $('loading').hidden=true;
  }
  if(audio){
    const swell=.5+.5*Math.sin(time*1.54);
    audio.gain.gain.setTargetAtTime(audio.on?(.12+.19*swell)*(journal.open?.45:1):0,audio.ctx.currentTime,.19);
    audio.filter.frequency.setTargetAtTime(850+940*swell,audio.ctx.currentTime,.3);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
