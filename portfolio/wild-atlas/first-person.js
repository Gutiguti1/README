// The photo lens leaves the player's trail camera settings intact.
function createEyeView(view){
  const rad=Math.PI/180,aim=new THREE.Vector3(),projected=new THREE.Vector3();
  const forward=new THREE.Vector3(),point=new THREE.Vector3();
  const finder=$('finder'),readout=$('lensName');
  let active=false,photo=null,yaw=0,pitch=0,zoom=1,height=0,depth=0;
  let best=null,lock=null,frame=0;
  // Only measure the crop on entry or resize, not after every HUD update.
  const cropObserver=new ResizeObserver(([entry])=>{
    if(photo&&entry.contentRect.width)frame=finder.getBoundingClientRect().width;
  });
  cropObserver.observe(finder);
  const enabled=()=>!cabin.indoors&&lens?.mode==='camera';
  function turn(dx,dy){
    lock=null;
    yaw-=dx*.004/zoom;
    pitch=clamp(pitch+dy*.004/zoom,-82*rad,88*rad);
  }
  function reset(){
    lock=null;yaw=0;pitch=10*rad;
    if(photo)photo.zoom=1;
  }
  function center(a,body){
    return aim.copy(animalBounds[a.id].center).multiply(body.scale)
      .applyQuaternion(body.quaternion).add(body.position);
  }
  function direct(at){
    const dx=camera.position.x-at.x,dz=camera.position.z-at.z;
    yaw=Math.atan2(dx,dz);
    pitch=clamp(Math.atan2(camera.position.y-at.y,Math.hypot(dx,dz)),-82*rad,88*rad);
  }
  // Test the line to the animal, not just its projection. A hidden animal,
  // an animal behind the lens, or one screened by a ridge is not a shot.
  function clear(at){
    const from=camera.position;
    const steps=Math.ceil(from.distanceTo(at)/.23);
    for(let j=1;j<steps;j++){
      point.lerpVectors(from,at,j/steps);
      const {x,y,z}=point,ground=shore.height(x,z);
      if(y<ground-.04||atCabin(x,z)&&y<cabinSite.y+4.2||atMarket(x,z)&&y<marketSite.y+2.8||
        atRehab(x,z)&&y<rehabSite.y+4.1)return false;
      if(y<ground+5&&treeAt(x,z,-.19))return false;
      if(rocksAt(x,z)&&rockHeight(x,z)>y+.03)return false;
    }
    return true;
  }
  function candidate(a,body,u,v,limit){
    if(!body.visible)return null;
    const at=center(a,body);
    const distance=at.distanceTo(camera.position);
    if(distance<.08||distance>32)return null;
    projected.copy(at).project(camera);
    if(projected.z< -1||projected.z>1)return null;
    const x=(projected.x+1)*innerWidth/2,y=(1-projected.y)*innerHeight/2;
    const offset=Math.hypot(x-u,y-v);
    const extent=animalBounds[a.id].extent*body.scale.x*view.scaleAt(at);
    if(offset>limit||!clear(at))return null;
    return {a,body,offset,extent,distance,x,y};
  }
  function find(u,v,limit){
    let match=null;
    function check(a,body){
      const item=candidate(a,body,u,v,limit);
      if(!item)return;
      limit=item.offset;match=item;
    }
    for(const a of encounters){
      if(a.hidden||!a.model.visible||!available(a))continue;
      if(a.pod){for(const part of a.pod)check(a,part.body)}
      else check(a,a.model);
      if(a.familyBodies)for(const body of a.familyBodies)check(a,body);
    }
    for(const a of rehab.releasedAnimals)check(a,a.model);
    return match;
  }
  function focusTap(e){
    const hit=find(e.clientX,e.clientY,Math.max(45,frame*.19));
    lock=hit;
    if(!hit){
      point.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2,.5).unproject(camera);
      direct(point);
    }
  }
  function update(dt,speed){
    const start=!active;
    const opening=photo!==lens;
    if(start){
      yaw=view.yaw;pitch=(exploration.mode==='balloon'?47:exploration.mode==='tower'?23:swim.down?4:10)*rad;
      if(Math.hypot(player.x-trailhead.x,player.z-trailhead.z)<2&&Math.abs(view.sin)<.01&&view.cos>0){
        yaw=Math.atan2(player.x,player.z+96);pitch=-5*rad;
      }
    }
    if(opening||start){
      lock=null;best=null;depth=0;photo=lens;
      if(!concealed&&near&&!near.hidden&&near.model.visible)lock={a:near,body:near.model};
      frame=finder.getBoundingClientRect().width;
    }
    active=true;
    const dive=swim.blend;
    const eyeHeight=swim.active?mix(.58,.1,dive):aboard()||voyage||exploration.mode==='kayak'?1.14:1.49;
    const origin=concealed?photography.blind.model.position:player;
    const target=origin.y+(concealed?1.38:eyeHeight);
    height=start||Math.abs(height-target)>2?target:mix(height,target,1-Math.exp(-dt*21));
    const breath=.012*Math.sin(time*1.78)+.008*Math.sin(time*2.52);
    const bob=swim.active||aboard()||jump?0:.034*Math.sin(stride*2)*clamp(speed/4);
    camera.position.set(origin.x,Math.max(shore.height(origin.x,origin.z)+.21,height+breath+bob),origin.z);
    if((concealed||exploration.mode==='tower')&&(opening||start)){
      let bestScore=Infinity;
      for(const a of encounters){
        if(a.hidden||!a.model.visible||!available(a))continue;
        const at=center(a,a.model),d=at.distanceTo(camera.position);
        const bird=species[a.id].kind==='bird'||species[a.id].motion==='flutter'||a.model.position.y>shore.height(a.x,a.z)+1;
        const score=a===lens.watch?-100:d-(concealed?(a.temperament==='Extremely shy'?10:a.temperament==='Wary'?5:0):bird?20:0);
        if(d>(concealed?18:32)||score>=bestScore||!clear(at))continue;
        bestScore=score;lock={a,body:a.model};
      }
    }
    if(lock){
      const {a,body}=lock;
      if(!body.visible||a.hidden||!available(a)||body.position.distanceTo(player)>32||
        ((opening||start)&&!clear(center(a,body))))lock=null;
      else{
        const at=center(a,body);
        direct(at);
        if(opening||start||concealed&&!photo.manualZoom){
          const size=animalBounds[a.id].extent*body.scale.x;
          const fit=frame*.61*2*Math.tan(30*rad)*at.distanceTo(camera.position)/(innerHeight*size);
          photo.zoom=clamp(fit,concealed?.55:1,10);
        }
      }
    }
    zoom=opening||start?photo.zoom:mix(zoom,photo.zoom,1-Math.exp(-dt*16));
    const angle=pitch+Math.sin(time*1.75)*.0014/zoom;
    const s=view.sin=Math.sin(yaw),c=view.cos=Math.cos(yaw);
    view.yaw=yaw;
    forward.set(-s*Math.cos(angle),-Math.sin(angle),-c*Math.cos(angle));
    camera.lookAt(point.copy(camera.position).add(forward));
    camera.aspect=innerWidth/innerHeight;
    camera.fov=2*Math.atan(Math.tan(30*rad)/zoom)/rad;
    camera.near=.045;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    focus.copy(player);
    sightline.value.set(0,0,-1);
    view.height=18*Math.tan(camera.fov*rad/2);view.width=view.height*camera.aspect;
    // A north-up sector on the map, even when looking above the horizon.
    const range=32,half=range*Math.min(1.45,view.width/18);
    view.corners[0].set(player.x-s*range-c*half,0,player.z-c*range+s*half);
    view.corners[1].set(player.x-s*range+c*half,0,player.z-c*range-s*half);
    view.corners[2].copy(player);view.corners[3].copy(player);
    shore.visibleRows(player.z,65);showScenery(player.x,65,player.z,65);
  }
  function meter(dt){
    if(!photo||photo!==lens)return;
    best=find(innerWidth/2,innerHeight/2,frame*.47);
    const focused=best&&best.offset<Math.min(frame*.32,frame*.12+best.extent*.28);
    const target=focused?center(best.a,best.body).sub(camera.position).dot(forward):0;
    depth=target&&depth?mix(depth,target,1-Math.exp(-dt*16)):target;
    finder.classList.toggle('focused',!!focused);
    const air=swim.down?`  ·  Air ${Math.ceil(swim.air)}%`:'';
    const label=`${concealed?'Hidden · ':''}${zoom.toFixed(1)}×  ·  ${focused?species[best.a.id].name+'  '+best.distance.toFixed(1)+' m':'Auto focus'}${air}`;
    if(readout.textContent!==label)readout.textContent=label;
  }
  function capture(){
    if(!best||!photo||lens!==photo)return null;
    const {a,body,extent,distance,offset}=best;
    const size=extent/frame;
    const composition=clamp(1-offset/(frame*.46));
    const filling=clamp(1-Math.abs(size-.62)/.68);
    const sharpness=depth?clamp(1-Math.abs(distance-depth)/Math.max(.18,distance*.24)):0;
    const action=a.pod?.find(p=>p.body===body)?.action||a.action||'';
    const score=Math.min(100,Math.round(30*composition+25*filling+25*sharpness+
      10*clamp(1-distance/32)+(action?15:0)));
    return {subject:a,rating:{score,action,distance:+distance.toFixed(1),zoom:+zoom.toFixed(1)}};
  }
  function exit(){
    if(!active)return false;
    active=false;lock=null;photo=null;best=null;depth=0;zoom=1;
    camera.near=.16;
    return true;
  }
  return {enabled,turn,reset,update,exit,focusTap,meter,capture,
    get depth(){return photo===lens?depth:0}};
}
