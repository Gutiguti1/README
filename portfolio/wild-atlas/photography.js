// Camouflage affects how residents react, not their draw distance or visibility.
let concealed=false;
function createPhotography(scene){
  const capacity=3,interval=18,range=14,storage='wild-atlas:photo-sites:v1';
  const gear=['Trail camera 1','Trail camera 2','Photography blind',towerSupply.name].map((name,i)=>({
    name,i,blind:i===2,tower:i===3,item:i===3?towerSupply.id:photoSupplies[i===2?1:0].id,
    placed:false,photos:[],queue:[],timer:0
  }));
  const owned=g=>market.hasItem(g.item);
  const distance=(a,b=player)=>Math.hypot(a.x-b.x,a.z-b.z);
  const location=g=>regionAt(g.x,g.z);
  const find=p=>encounters.find(a=>a.id===p.id&&a.region.id===p.region);
  const onFoot=()=>!exploration.mode&&!cabin.indoors&&!jump&&!lens&&!swim.active&&!aboard()&&!voyage&&!camp.sleeping;
  const near=g=>g.placed&&distance(g)<=2.9&&onFoot();
  const cameraSite=g=>!g.blind&&!g.tower&&g.placed;
  const gearRadius=g=>g.tower?1.52:g.blind?1.15:.51;
  let placing=null,destination=null,shutter;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.92,1,48),
    new THREE.MeshBasicMaterial({color:0xefffaa,side:THREE.DoubleSide,depthTest:false,transparent:true,opacity:.86}));
  ring.rotation.x=-Math.PI/2;ring.renderOrder=12;ring.visible=false;scene.add(ring);
  const controls=$('gearControls'),place=$('placeGear'),hint=$('gearHint');
  function model(g){
    if(!g.model)g.model=g.tower?exploration.models.tower:buildPhotoGear(scene,g.blind);
    return g.model;
  }
  function position(g){
    const obj=model(g);
    obj.position.set(g.x,shore.height(g.x,g.z),g.z);
    obj.rotation.y=g.angle;
    obj.visible=true;
  }
  try{
    const data=JSON.parse(worldStorage.getItem(storage));
    for(const g of gear){
      const site=data?.[g.i];
      if(!owned(g)||!site||![site.x,site.z,site.angle].every(Number.isFinite)||!inBounds(site.x,site.z))continue;
      const {x,z,angle}=site;
      Object.assign(g,{x,z,angle,placed:true});
      if(cameraSite(g)&&Array.isArray(site.photos))g.photos=site.photos.filter(p=>p&&find(p)&&guide.jpeg(p.src)&&
        Number.isSafeInteger(p.rating?.taken)&&Number.isInteger(p.rating.score)&&/^\d{2}:\d{2}$/.test(p.rating.hour)).slice(0,capacity);
      // Return gear under the new buildings to the pack, including its memory card.
      if(site.placed===false||collectionReserved(x,z,gearRadius(g))||atRehab(x,z,gearRadius(g)+1)){
        g.placed=false;
      }else position(g);
    }
  }catch{}
  function save(){
    try{
      worldStorage.setItem(storage,JSON.stringify(gear.map(g=>g.placed||g.photos.length?
        {x:g.x,z:g.z,angle:g.angle,photos:g.photos,placed:g.placed}:null)));
      return true;
    }catch{
      toast('Gear could not be saved · Check browser storage');
      return false;
    }
  }
  const watching=a=>!a.hidden&&['land','bird'].includes(species[a.id].kind);
  function lineOfSight(g,a){
    const d=distance(a,g),start=shore.height(g.x,g.z)+1.43;
    const end=a.model.visible?a.model.position.y+animalBounds[a.id].center.y*a.scale:
      shore.height(a.x,a.z)+(species[a.id].motion==='swoop'?1.6:animalBounds[a.id].center.y*a.scale);
    for(let t=.26/d;t<1-.28/d;t+=.26/d){
      const x=mix(g.x,a.x,t),z=mix(g.z,a.z,t),y=mix(start,end,t);
      if(shore.height(x,z)>y||blockedTerrain(x,z,.22)||treeAt(x,z,-.12)||rockHeight(x,z)>y||
        gear[2].placed&&distance(gear[2],{x,z})<1.35)return false;
    }
    return true;
  }
  function trigger(g,{hour,season}){
    const night=smooth(.14,-.24,Math.sin(Math.PI*(hour-6)/12))>.55;
    let target,priority=-Infinity;
    for(const a of encounters){
      const d=distance(g,a);
      if(d>range||d<Math.max(1.3,animalBounds[a.id].extent*a.scale)||!watching(a)||caveClosed(a.x,a.z))continue;
      const entry=species[a.id],seasons=windowsFor(a);
      if(entry.nocturnal&&!night||seasons&&!seasons.includes(season))continue;
      // Prefer a new visitor and give night-only residents their turn at dusk.
      const score=(entry.nocturnal?16:0)-d-(g.photos.some(p=>p.id===a.id)?40:0);
      if(score>priority&&lineOfSight(g,a)){target=a;priority=score}
    }
    if(!target)return;
    shutter??=createTrailShutter();
    const photo=shutter(g,target,hour,night);
    if(!photo)return;
    g.photos.push(photo);
    if(!save()){g.photos.pop();g.queue.length=0;return}
    if(g.photos.length===capacity&&!lens&&!cabin.indoors)toast(`${g.name} is full · ${location(g).name}`);
  }
  // Compress sleep into a few samples, including the middle of the night.
  // A paused journal and time outside the game never advance a camera.
  function sleep(day,hour){
    const duration=(fieldDay-day)*24+gameHour()-hour;
    if(duration<=0)return;
    for(const g of gear){
      if(!cameraSite(g))continue;
      const count=Math.min(capacity-g.photos.length-g.queue.length,Math.floor((duration*18+g.timer)/interval));
      for(let i=0;i<count;i++){
        const h=hour+duration*(i+.5)/count;
        g.queue.push({hour:h%24,season:Math.floor((day+Math.floor(h/24))/daysPerSeason)%4});
      }
      g.timer=(g.timer+duration*18)%interval;
    }
  }
  function capture(dt){
    let rendered=false;
    for(const g of gear){
      if(!cameraSite(g)||g.photos.length>=capacity)continue;
      g.timer+=dt;
      if(g.timer>=interval&&g.queue.length<capacity-g.photos.length){
        g.timer=0;
        g.queue.push({hour:gameHour(),season:seasonIndex()});
      }
      if(!rendered&&g.queue.length){
        trigger(g,g.queue.shift());rendered=true;
      }
    }
  }
  function valid(g){
    if(g===camp.gear){
      const d=distance(g);
      return d<2.3||d>6?'Choose a spot 2.3–6 m away.':camp.valid(g);
    }
    const size=gearRadius(g);
    if(distance(g)>8||distance(g)<2)return 'Choose a spot 2–8 m away.';
    if(distance(g,trailhead)<size+.7)return 'Leave the trailhead clear.';
    if(gear.some(b=>b.placed&&distance(b,g)<size+(b.tower?2:b.blind?1.5:.9)))return 'Leave more room between equipment.';
    if(camp.overlaps(g,size))return 'Leave space around your tent.';
    if(garden.reserved(g.x,g.z,size))return 'Keep the greenhouse and its entrance clear.';
    const h=shore.height(g.x,g.z);
    for(const dx of [-size,0,size])for(const dz of [-size,0,size]){
      const x=g.x+dx,z=g.z+dz,y=shore.height(x,z);
      if(!canWalk(x,z,.23)||pierAt(x,z)||inGarden(x,z)||atMarket(x,z,3.6)||atCabin(x,z,2.1)||atRehab(x,z,2)||
        Math.abs(x)<5&&Math.abs(z-footbridge.z)<1.6||
        y<shore.water(x,z)+.12||z>=frontier&&y<.37||Math.abs(y-h)>(g.tower?.62:.4))return 'Find clear, level ground above the water.';
    }
    if(encounters.some(a=>a.model.visible&&distance(a,g)<size+.95))return 'Give the animals a little more room.';
    return '';
  }
  function preview(p){
    const g=placing;
    g.x=p.x;g.z=p.z;g.angle=Math.atan2(player.x-g.x,player.z-g.z);
    const issue=valid(g);
    place.disabled=!!issue;
    position(g);
    ring.position.copy(g.model.position);ring.position.y+=.1;
    ring.scale.setScalar(g===camp.gear?1.95:g.tower?2:g.blind?1.55:.87);
    ring.material.color.setHex(issue?0xff7b42:0xdaff81);ring.visible=true;
    if(g===camp.gear){hint.textContent=issue||'Tent · Tap to reposition';return}
    const count=encounters.filter(a=>watching(a)&&distance(a,g)<range&&inSeason(a)&&lineOfSight(g,a)).length;
    hint.textContent=issue||`Tap to reposition · ${count?`${count} nearby wildlife sites`:'No wildlife nearby'}`;
  }
  function start(g){
    if(!owned(g)||g.placed||!onFoot())return;
    if(visitors.onWalk||expedition.active){journal.close();toast('Finish your guided walk before placing equipment');return}
    journal.close();stop();placing=g;
    document.body.classList.add('placingGear');controls.hidden=false;
    const radii=g===camp.gear?[3,4.5,5.8]:[3,4.5,6,7.4];
    for(const r of radii)for(let i=0;i<16;i++){
      const angle=view.yaw+i*Math.PI/8;
      g.x=player.x-r*Math.sin(angle);g.z=player.z-r*Math.cos(angle);g.angle=angle;
      if(!valid(g))return preview(g);
    }
    preview({x:player.x,z:player.z-3});
  }
  function cancel(){
    if(placing)placing.model.visible=placing.placed;
    placing=null;ring.visible=false;controls.hidden=true;
    document.body.classList.remove('placingGear');
  }
  function confirm(){
    const g=placing;
    if(!g)return;
    if(!onFoot())return cancel();
    if(valid(g))return preview(g);
    if(g===camp.gear){
      g.placed=true;cancel();camp.update();
      toast('Camp set · Walk away to pack automatically');
      return;
    }
    g.placed=true;g.timer=0;
    if(!save()){g.placed=false;return}
    cancel();
    toast(g.tower?'Tower ready · Select it to climb':g.blind?'Blind ready · Select it to hide':'Camera active · Return later to collect photos');
  }
  $('cancelGear').onclick=cancel;place.onclick=confirm;
  const tentIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 20 14 3M22 20 10 3M2 20h20M8 20l4-8 4 8"/></svg>';
  function kit(){
    const count=gear.filter(owned).reduce((n,g)=>n+g.photos.length,0);
    return `<button id="gearKit">${tentIcon}Gear${count?` · ${count} photo${count===1?'':'s'}`:''}</button>`;
  }
  function inventory(){
    const tent=owned(camp.gear),available=gear.filter(owned);
    openPage(`<section class="marketPage itemsPage"><div class="label">Backpack</div><h2 id="title">Gear</h2>
      <div class="shopRows">
      ${tent?`<div>${tentIcon}
        <span>${fieldTent.name}<small>${camp.gear.placed?'Pitched':'In your pack'}</small></span>
        <button id="tentItem">${camp.gear.placed?'Pack':'Place'}</button></div>`:''}
      ${available.map(g=>`<div><svg aria-hidden="true"><use href="#${g.tower?'tower':g.blind?'summit':'camera'}"/></svg>
        <span>${g.name}<small>${g.placed?`${location(g).name} · ${Math.round(distance(g))} m`:'In your pack'}
        ${cameraSite(g)?`<br>${g.photos.length} / ${capacity} photos`:''}</small></span>
        <button data-gear="${g.i}">${!g.placed?'Place':near(g)?'Use':'Locate'}</button></div>`).join('')}</div>
      ${available.length?'<small>Choose dry ground near wildlife. Return to a camera to collect its photos or to pack it up.</small>':
        tent?'<small>Place your tent on clear, level ground. Walk away to pack it automatically.</small>':'<p>Buy a tent, trail cameras, a blind or a tower at the Equipment booth.</p>'}
      ${gear.every(owned)&&tent?'':'<button class="plain" id="shopGear">Visit Equipment</button>'}
      <button class="plain" id="backToKit">Back to Backpack</button></section>`);
    for(const b of journal.querySelectorAll('#tentItem,[data-gear]'))b.onclick=()=>{
      const g=b.id==='tentItem'?camp.gear:gear[+b.dataset.gear];
      if(g===camp.gear&&g.placed){journal.close();camp.pack();toast('Tent packed');return}
      if(!onFoot()){journal.close();toast('Go ashore to use your gear');return}
      if(g.placed)locate(g);else start(g);
    };
    if($('shopGear'))$('shopGear').onclick=market.visitEquipment;
    $('backToKit').onclick=openKit;
  }
  function pack(g){
    if(!near(g)||g.photos.length)return;
    g.placed=false;
    if(!save()){g.placed=true;return}
    g.model.visible=false;g.queue.length=0;journal.close();toast(`${g.name} packed`);
  }
  function collect(g){
    if(!near(g)||!g.photos.length)return;
    let count=0;
    while(g.photos.length){
      const p=g.photos[0];
      if(guide.record(find(p),p.src,p.rating)===null)break;
      g.photos.shift();count++;
    }
    save();
    if(g.photos.length){open(g,'Storage full. Uncollected photos are still on the camera.');return}
    g.timer=0;g.queue.length=0;
    open(g,`${count} photo${count===1?'':'s'} added to your album.`);
  }
  function enter(g){
    if(!near(g))return;
    journal.close();stop();concealed=true;
    g.model.visible=false;
    document.body.classList.add('inBlind');
    setLens('camera');
  }
  function leave(){
    concealed=false;
    document.body.classList.remove('inBlind');
    if(gear[2].placed)gear[2].model.visible=true;
  }
  function open(g,message=''){
    if(!near(g))return;
    const n=g.photos.length;
    openPage(`<section class="marketPage"><div class="label">${location(g).name}</div>
      <h2 id="title">${g.name}</h2>${message?`<div class="receipt" role="status">${message}</div>`:''}
      ${g.tower?`<p>Climb to the platform for a better view. Tap a glint to photograph an animal, or choose Watch wildlife to scan the trees.</p>
        <button class="primary" id="climbTower">Climb tower</button>`:
      g.blind?`<p>Stay concealed while you photograph wildlife. Drag to aim and tap an animal to follow it. Close the lens to step outside.</p>
        <button class="primary" id="hideInside">Enter blind</button>`:
        `<div class="shopLine"><strong>${n===capacity?'Card full':'Watching for wildlife'}</strong><span>${n} / ${capacity} photos</span></div>
        ${n?`<div class="cameraRoll">${g.photos.map(p=>`<figure><img src="${p.src}" alt="${species[p.id].name}">
          <figcaption>${species[p.id].name}<small>${p.rating.hour}</small></figcaption></figure>`).join('')}</div>
          <button class="primary" id="collectShots">Collect ${n===1?'photo':n+' photos'}</button>`:
          `<p>Checks for birds and land animals within ${range} m every ${interval} seconds, even when you’re away or asleep.</p>
           <button class="primary" id="cameraAlbum">View album</button>`}`}
      ${!n?'<button class="plain" id="packGear">Pack up</button>':''}</section>`);
    if(g.tower)$('climbTower').onclick=()=>exploration.climb(g);
    else if(g.blind)$('hideInside').onclick=()=>enter(g);
    else if(n)$('collectShots').onclick=()=>collect(g);
    else $('cameraAlbum').onclick=guide.album;
    if(!n)$('packGear').onclick=()=>pack(g);
  }
  function locate(g){
    if(near(g))return open(g);
    if(journal.open)journal.close();
    if(!onFoot()||beach.island!==location(g).island){toast(`Travel to ${location(g).name} to reach ${g.name}`);return}
    stop();
    let spot;
    for(let i=0;i<16;i++){
      const a=g.angle+i*Math.PI/8;
      const x=g.x+2.12*Math.sin(a),z=g.z+2.12*Math.cos(a);
      if(canWalk(x,z,.2)&&shore.height(x,z)>shore.water(x,z)){spot={x,z};break}
    }
    if(!spot){toast('Approach the equipment on foot');return}
    route=pathTo(spot.x,spot.z);
    destination={route,g};
    toast(`Walking to ${g.name} · ${location(g).name}`);
  }
  const hit=new THREE.Vector3();
  function pick(ray){
    if(placing){preview(view.pick(ray));return true}
    if(!onFoot())return false;
    for(const g of gear){
      if(!g.placed||!g.model.visible)continue;
      if(g.tower){
        for(let y=0;y<=6;y++){
          hit.copy(g.model.position);hit.y+=y;
          if(ray.distanceSqToPoint(hit)<2.5){locate(g);return true}
        }
        continue;
      }
      hit.copy(g.model.position);hit.y+=g.blind?1:1.31;
      if(ray.distanceSqToPoint(hit)<(g.blind?1.8:.46)){locate(g);return true}
    }
    return false;
  }
  function nearby(){
    if(placing||!onFoot())return;
    let closest;
    for(const g of gear)if(g.placed&&distance(g)<=(closest?distance(closest):2.9))closest=g;
    return closest;
  }
  function update(){
    if(placing&&!onFoot())cancel();
    for(const g of gear)if(g.placed){
      g.model.visible=distance(g)<52&&!(concealed&&g.blind)&&
        !(g.tower&&exploration.mode==='tower'&&lens?.mode==='camera');
      if(cameraSite(g))g.model.userData.led.material.color.setHex(g.photos.length?0xffb32c:0xaaff95);
    }
    if(!destination)return;
    if(destination.route!==route)destination=null;
    else if(!route.length){
      const {g}=destination;destination=null;
      if(!journal.open)open(g);
    }
  }
  function blocks(x,z,margin=0){
    for(const g of gear){
      if(g.placed&&sq(x-g.x)+sq(z-g.z)<sq((g.tower?1.7:g.blind?1.44:.46)+margin))return true;
    }
    return false;
  }
  return {gear,kit,inventory,nearby,open,pick,update,leave,confirm,cancel,sleep,capture,locate,blocks,start,
    get placing(){return !!placing},get blind(){return gear[2]},get tower(){return gear[3]},
    overlaps:(p,r)=>gear.some(g=>g.placed&&distance(g,p)<r+(g.tower?2:g.blind?1.5:.7))};
}
