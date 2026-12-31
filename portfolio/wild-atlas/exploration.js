const balloonPass={id:'balloonPass',price:150};
const towerSupply={id:'birdTower',name:'Birdwatching tower',price:120,
  description:'A portable five-metre lookout. Place it on dry ground, climb up and photograph wildlife.'};

function createExploration(scene,shore,wonders){
  const models=buildExplorationModels(scene),{kayak,balloon}=models;
  const hud=$('rideControls'),action=$('endRide'),altitude=$('changeHeight');
  const key='wild-atlas:wonders:v1';
  const compass=createWaypointCompass('wonderCompass','wonder');
  let waypoint=null;
  let found=new Set();
  try{found=new Set(JSON.parse(worldStorage.getItem(key))||[])}catch{}
  const dist=(p,q=player)=>Math.hypot(p.x-q.x,p.z-q.z);
  const cameraOn=()=>lens?.mode==='camera';
  const free=()=>!mode&&!lens&&!swim.active&&!jump&&!voyage&&!aboard()&&!cabin.indoors&&
    !camp.sleeping&&!photography.placing&&!cabin.plants.placing&&!visitors.onWalk&&!expedition.active;
  let mode='',transition=null,speed=0,high=false;
  let base=null,destination=null,borrowed=null;
  const original=new THREE.Vector3();
  const distanceToGround=()=>player.y-Math.max(shore.height(player.x,player.z),shore.water(player.x,player.z));
  const label=()=>mode==='tower'?'Birdwatching tower':mode==='kayak'?'Kayak':high?'High flight':'Balloon';
  function change(next){
    stop();speed=0;fallSpeed=0;onRock=false;destination=null;
    mode=next;
    document.body.classList.toggle('exploring',!!mode);
    hud.hidden=!mode;
    altitude.hidden=mode!=='balloon';
    $('watchBirds').hidden=mode!=='tower';
    action.textContent=mode==='tower'?'Climb down':mode==='balloon'?'Land':'Go ashore';
    altitude.textContent='Fly higher';
    if(!mode){
      kayak.visible=balloon.visible=false;walker.body.visible=true;
      walker.pose(time,0,false);
      enterRegion(regionAt(player.x,player.z));
    }
  }
  function shorePoint(x,z){
    return canWalk(x,z,.18)&&!pierAt(x,z)&&shore.height(x,z)>shore.water(x,z)+.08;
  }
  function clearLanding(x,z){
    if(!inBounds(x,z)||!shorePoint(x,z)||!canWalk(x,z,.75)||inGarden(x,z)||atMarket(x,z,2)||
      atCabin(x,z,2)||atRehab(x,z,2)||treeAt(x,z,.85))return false;
    const y=shore.height(x,z);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(!shorePoint(x+dx,z+dz)||Math.abs(shore.height(x+dx,z+dz)-y)>.62)return false;
    }
    return true;
  }
  function closest(from,limit,test,step=.5){
    for(let r=0;r<=limit;r+=step){
      const n=Math.max(1,Math.ceil(6.28*r/step));
      for(let i=0;i<n;i++){
        const a=i*6.283185/n;
        const x=from.x+r*Math.sin(a),z=from.z+r*Math.cos(a);
        if(test(x,z))return {x,z};
      }
    }
  }
  // The narrow reach beneath the footbridge uses the channel, not the deck.
  function channel(x,z){
    return Math.abs(x)<footbridge.halfLength&&Math.abs(z-footbridge.z)<footbridge.halfWidth+.08&&
      Math.abs(x)<2.85&&Math.abs(x-riverX(z))<2.65;
  }
  // Route against the tide, not each passing wave. The same depth test
  // works in a river, its tidal inlet and the sea beyond it.
  function waterline(x,z){
    if(z<frontier)return wildWater(x,z);
    return z< -56&&Math.abs(x)<12?shore.tide*smooth(frontier,-56,z):shore.tide;
  }
  function wet(x,z,margin=0){
    // Leave extra space on plotted routes so a diagonal grid step can't
    // graze a rock or bank between otherwise navigable points.
    if(!inBounds(x,z)||blockedTerrain(x,z,.25+margin)||treeAt(x,z,.05+margin))return false;
    if(channel(x,z))return true;
    const level=waterline(x,z);
    if(level-shore.height(x,z)<=.12+margin*.65)return false;
    if(z<frontier)return true;
    if(pierAt(x,z)||caveClosed(x,z))return false;
    const rocks=rocksAt(x,z);
    return !rocks||!rocks.some(b=>b.top>level-.16&&inside(b,x,z,.25+margin));
  }
  // Moor parallel to the bank, with room for both ends of the hull.
  function mooring(bank){
    const spot=closest(bank,6.5,(x,z)=>{
      if(!wet(x,z)||channel(x,z))return false;
      // The parked hull must still float at spring low tide.
      const low=z<frontier?wildWater(x,z):-.295;
      if(low-shore.height(x,z)<.28)return false;
      const angle=Math.atan2(x-bank.x,z-bank.z),sx=Math.sin(angle),sz=Math.cos(angle);
      return wet(x-.48*sx,z-.48*sz)&&wet(x+1.45*sz,z-1.45*sx)&&wet(x-1.45*sz,z+1.45*sx);
    },.35);
    if(!spot)return;
    return {...spot,angle:Math.atan2(spot.x-bank.x,spot.z-bank.z)+Math.PI/2};
  }
  const sites=[{name:'Fern Falls pool',x:5.7,z:-86.3},...paddleSites].map(bank=>{
    const model=kayak.clone(),spot=mooring(bank);
    if(!spot)return null;
    scene.add(model);
    return {...bank,model,spot,home:bank};
  }).filter(Boolean);
  const beside=site=>dist(site)<2.2||dist(site.spot)<2.5;
  function nearbyKayak(){
    if(free())return sites.find(beside);
  }
  function startKayak(site){
    if(!site||!free()||!beside(site)||journal.open)return;
    const {spot}=site;
    change('kayak');
    borrowed=site;site.model.visible=false;
    walker.body.rotation.y=spot.angle;
    player.set(spot.x,shore.water(spot.x,spot.z),spot.z);
    kayak.visible=true;
    toast('Paddle with WASD or tap the water · E to go ashore');
  }
  const bow=new THREE.Vector3(),stern=new THREE.Vector3();
  function pickKayak(ray){
    if(!free())return false;
    for(const site of sites){
      if(!site.model.visible)continue;
      bow.set(0,.18,1.2).applyQuaternion(site.model.quaternion).add(site.model.position);
      stern.set(0,.18,-1.2).applyQuaternion(site.model.quaternion).add(site.model.position);
      if(ray.distanceSqToSegment(bow,stern)>.8)continue;
      if(beside(site))startKayak(site);
      else{
        route=pathTo(site.x,site.z);
        destination={site,route};
      }
      return true;
    }
    return false;
  }
  function startBalloon(){
    if(!free()||!market.atGuides()||!market.hasItem(balloonPass.id))return;
    const pad=closest(player,9,clearLanding,.6);
    if(!pad){journal.close();toast('Clear some space near the Guides booth to take off.');return}
    if(journal.open)journal.close();
    high=false;
    change('balloon');
    player.set(pad.x,shore.height(pad.x,pad.z),pad.z);
    balloon.visible=true;
    transition={type:'rise',age:0,duration:2.1,from:player.clone()};
    toast('Steer with WASD or tap a destination · E to land');
  }
  function climb(g){
    if(!free()||!g.placed||dist(g)>2.9)return;
    journal.close();
    change('tower');base=g;
    original.copy(player);
    transition={type:'up',age:0,duration:1.35};
  }
  function dismount(){
    if(!mode||transition||journal.open)return;
    if(lens)setLens(null);
    stop();
    if(mode==='tower'){
      transition={type:'down',age:0,duration:1.15};
    }else if(mode==='balloon'){
      const pad=closest(player,13,clearLanding,.75);
      if(!pad){toast('Fly closer to open, dry ground to land');return}
      transition={type:'land',age:0,duration:2.1,from:player.clone(),
        to:new THREE.Vector3(pad.x,shore.height(pad.x,pad.z),pad.z)};
    }else{
      const bank=closest(player,32,(x,z)=>shore.height(x,z)>waterline(x,z)+.08&&shorePoint(x,z)&&
        !(Math.abs(z-footbridge.z)<1.4&&Math.abs(x)<footbridge.halfLength+.1)&&Math.abs(shore.height(x,z)-player.y)<2.4,.55);
      if(!bank){
        toast('Paddle closer to a low bank to step out');
        return;
      }
      const to=new THREE.Vector3(bank.x,shore.height(bank.x,bank.z),bank.z);
      transition={type:'bank',age:0,duration:Math.max(.6,dist(bank)/6),from:player.clone(),to};
    }
  }
  function steer(p){
    if(transition||lens||mode==='tower')return;
    stop();
    const x=clamp(p.x,world.west,world.east),z=clamp(p.z,world.north,world.south);
    if(mode==='balloon'){route=[{x,z}];return}
    const spot=closest({x,z},3.5,(u,v)=>wet(u,v,.12));
    if(!spot){toast('Choose water to paddle · Go ashore to walk');return}
    const longTrip=dist(spot)>45&&(spot.z>=frontier||player.z>=frontier);
    route=pathTo(spot.x,spot.z,false,{from:player,passable:wet,spacing:longTrip?.72:.48,limit:longTrip?120000:42000});
    if(!route.length)toast('Choose a point on this waterway');
  }
  function moveAlong(dt){
    const goal=route[0];
    const dx=goal?goal.x-player.x:inputX(),dz=goal?goal.z-player.z:inputZ();
    const d=Math.hypot(dx,dz),air=mode==='balloon';
    const moving=d>(goal?.001:.03);
    speed=mix(speed,moving&&!lens?(air?11.5:6.6):0,1-Math.exp(-dt*6));
    if(!moving||lens){if(goal&&!moving)route.shift();return}
    const turn=Math.atan2(dx,dz)-walker.body.rotation.y;
    walker.body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*9);
    const step=Math.min(goal?d:Infinity,speed*dt)/d;
    const x=clamp(player.x+dx*step,world.west,world.east),z=clamp(player.z+dz*step,world.north,world.south);
    if(air||wet(x,z)){player.x=x;player.z=z}
    else if(Math.abs(dx)>.01&&wet(x,player.z))player.x=x;
    else if(Math.abs(dz)>.01&&wet(player.x,z))player.z=z;
    else {speed=0;route=[]}
  }
  function flightHeight(){
    let ground=0;
    for(const [dx,dz] of airSamples)ground=Math.max(ground,shore.height(player.x+dx,player.z+dz));
    return ground+(high?26:14)+.28*Math.sin(time*1.1);
  }
  const airSamples=[[0,0],[4,0],[-4,0],[0,4],[0,-4]];
  function transfer(dt){
    const t=transition;
    t.age+=dt;
    const f=smooth(0,t.duration,t.age);
    if(t.type==='up'||t.type==='down'){
      const u=t.type==='up'?f:1-f;
      player.lerpVectors(original,base.model.position,smooth(.72,1,u));
      player.y=mix(original.y,base.model.position.y+5,u);
      walker.body.rotation.y=base.angle+Math.PI;
    }else if(t.type==='rise')player.y=mix(t.from.y,flightHeight(),f);
    else{
      player.lerpVectors(t.from,t.to,f);
      if(t.type==='bank'){
        walker.body.rotation.y=Math.atan2(t.to.x-t.from.x,t.to.z-t.from.z);
        player.y=mix(t.from.y,t.to.y,smooth(.7,1,f));
      }
    }
    if(f===1){
      transition=null;
      if(t.type==='up')toast('Tap a glint or use Watch wildlife · E to climb down');
      if(t.type==='bank'){
        const spot=mooring(t.to);
        if(spot){
          const {x,z}=t.to;
          borrowed.spot=spot;borrowed.x=x;borrowed.z=z;
          borrowed.name=dist(borrowed.home)<8?borrowed.home.name:`Parked · ${regionAt(x,z).name}`;
        }
        borrowed=null;
      }
      if(['land','down','bank'].includes(t.type))change('');
    }
  }
  function move(dt){
    if(transition)transfer(dt);
    else if(mode!=='tower')moveAlong(dt);
    if(!mode)return;
    if(mode==='balloon'){
      if(!transition)player.y=mix(player.y,flightHeight(),1-Math.exp(-dt*3.4));
      balloon.position.copy(player);
      balloon.rotation.z=.035*Math.sin(time*1.4);
      models.burn(time,transition?.type==='rise'?1:.35+.23*Math.sin(time*2));
      balloon.visible=!cameraOn();
    }
    if(mode==='kayak'){
      if(!transition)player.y=shore.water(player.x,player.z)+.036*Math.sin(time*3.3);
      kayak.position.copy(player);
      kayak.rotation.set(.02*Math.cos(time*3),walker.body.rotation.y,.033*Math.sin(time*4),'YXZ');
      kayak.visible=!cameraOn();
      models.paddle(time,speed/6.6);
      walker.row(time,speed/6.6);
      if(speed>1&&time-lastStep>.22){sea.ripple(player.x,player.z,time);lastStep=time}
    }else walker.pose(time,time*12,mode==='tower'&&!!transition);
    walker.body.visible=!cameraOn();
    const {x,z}=player;
    if(mode==='kayak'&&z>=-23&&shore.tide-shore.height(x,z)>swimDepth){
      enterRegion(openWater);
    }else if(mode!=='balloon'||shore.height(x,z)>shore.water(x,z))enterRegion(regionAt(x,z));
    action.disabled=altitude.disabled=$('watchBirds').disabled=!!transition;
  }
  function watch(a){
    if(mode!=='tower'||transition)return;
    setLens('camera');
    lens.watch=a||null;
  }
  function pick(ray){
    if(mode!=='tower'){steer(view.pick(ray));return}
    if(transition)return;
    let best,score=Infinity;
    for(const a of encounters){
      if(!available(a)||a.hidden||!a.model.visible)continue;
      const d=Math.min(ray.distanceSqToPoint(a.model.position),a.star.visible?ray.distanceSqToPoint(a.star.position):Infinity);
      if(d<score&&d<1.2){score=d;best=a}
    }
    if(best)watch(best);
  }
  function markWonder(site){
    stop();
    waypoint=site;
    journal.close();
    compass(site,site?.name);
  }
  function hike(site){
    if(wonders.sites.includes(site))return markWonder(site);
    if(journal.open)journal.close();
    if(mode==='balloon')return steer(site);
    if(!free()||beach.island!==0){toast('Return to the mainland on foot to start a hike');return}
    stop();
    route=pathTo(site.x,site.z);
    toast(`Hiking to ${site.name}`);
  }
  function open(backToMap){
    openPage(`<section class="marketPage journeys"><div class="label">Map</div><h2 id="title">Explore</h2>
      <h3>Natural wonders · ${wonders.sites.filter(s=>found.has(s.name)).length} / ${wonders.sites.length}</h3>
      <div class="shopRows">${wonders.sites.map((s,i)=>`<div><span>${s.name}<small>${found.has(s.name)?s.description:regionAt(s.x,s.z).name+' · Unvisited'}</small></span>
      <button data-wonder="${i}">${s===waypoint?'Clear':'Track'}</button></div>`).join('')}</div>
      <button class="plain" id="backToMap">Back to Map</button></section>`,true);
    $('backToMap').onclick=backToMap;
    for(const b of journal.querySelectorAll('[data-wonder]'))b.onclick=()=>{
      const site=wonders.sites[+b.dataset.wonder];
      markWonder(waypoint===site?null:site);
    };
  }
  function update(dt){
    wonders.update(dt);
    if(destination&&destination.route!==route)destination=null;
    if(destination&&!route.length){
      const {site}=destination;destination=null;
      startKayak(site);
    }
    for(const site of sites){
      const {model,spot}=site;
      model.visible=site!==borrowed&&dist(spot)<55;
      if(!model.visible)continue;
      model.position.set(spot.x,shore.water(spot.x,spot.z)+.025*Math.sin(time*2.2+spot.x),spot.z);
      model.rotation.set(.015*Math.cos(time*2),spot.angle,.025*Math.sin(time*2.8),'YXZ');
    }
    for(const s of wonders.sites){
      if(dist(s)>(mode==='balloon'?9:4))continue;
      if(waypoint===s){
        waypoint=null;
        if(found.has(s.name))toast(`Arrived at ${s.name}`);
      }
      if(found.has(s.name))continue;
      found.add(s.name);
      try{worldStorage.setItem(key,JSON.stringify([...found]))}catch{}
      toast(`Discovered ${s.name} · ${found.size} of ${wonders.sites.length} wonders`);
    }
    compass(waypoint,waypoint?.name);
  }
  action.onclick=dismount;
  altitude.onclick=()=>{high=!high;altitude.textContent=high?'Fly lower':'Fly higher'};
  $('watchBirds').onclick=()=>watch();
  function checkpoint(){
    const p=mode==='tower'?original:transition?.to||player;
    return {x:p.x,z:p.z,ride:transition?.to?'':mode,high,kayak:borrowed?.home.name,
      moorings:sites.filter(s=>s.x!==s.home.x||s.z!==s.home.z).map(s=>({name:s.home.name,x:s.x,z:s.z}))};
  }
  function restore(p){
    for(const bank of p.moorings||[]){
      const site=sites.find(s=>s.home.name===bank.name);
      if(!site||!inBounds(bank.x,bank.z))continue;
      const spot=mooring(bank);
      if(spot)Object.assign(site,{x:bank.x,z:bank.z,spot,name:`Parked · ${regionAt(bank.x,bank.z).name}`});
    }
    if(p.ride==='kayak'){
      const site=sites.find(s=>s.home.name===p.kayak);
      if(!site)return;
      change('kayak');borrowed=site;site.model.visible=false;
    }else if(p.ride==='balloon'&&market.hasItem(balloonPass.id)){
      change('balloon');high=!!p.high;
      altitude.textContent=high?'Fly lower':'Fly higher';
      player.y=flightHeight();
    }else if(p.ride==='tower'){
      const tower=photography.gear.find(g=>g.tower&&g.placed&&dist(g)<=3);
      if(!tower)return;
      change('tower');base=tower;original.copy(player);
      player.copy(base.model.position);player.y+=5;
    }
  }
  return {models,sites,checkpoint,restore,open,hike,climb,steer,move,update,pick,dismount,startBalloon,startKayak,nearbyKayak,pickKayak,
    get waypoint(){return waypoint},clearWaypoint:()=>markWonder(null),
    visited:s=>found.has(s.name),get mode(){return mode},get busy(){return !!transition},
    get height(){return Math.max(0,distanceToGround())},get status(){
      return mode==='balloon'?`${label()} · ${Math.round(distanceToGround())} m above ground`:label();
    }};
}
