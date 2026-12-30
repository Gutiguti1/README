// A swim starts at the waterline or alongside the anchored boat.
const swim={active:false,down:false,blend:0,paddle:0,air:100,returning:false};
// Separate thresholds keep passing waves from toggling the swimmer every frame.
const swimDepth=.98,wadeDepth=.78;
const marine=r=>r===openWater||!!r.theme;
const aboard=()=>beach===openWater&&!swim.active&&exploration.mode!=='kayak';
function beginSwim(fromBoat=false){
  swim.active=true;swim.down=false;swim.returning=false;
  if(fromBoat){
    anchorHere();
    for(const offset of [Math.PI/2,-Math.PI/2,0,Math.PI]){
      const x=boat.position.x+1.72*Math.sin(boat.rotation.y+offset);
      const z=boat.position.z+1.72*Math.cos(boat.rotation.y+offset);
      if(inBounds(x,z)&&!treeAt(x,z)&&shore.tide-shore.height(x,z)>swimDepth){
        player.x=x;player.z=z;break;
      }
    }
  }
  player.y=shore.water(player.x,player.z)-.12;
  onRock=false;fallSpeed=0;rockTarget=null;
  document.body.classList.add('swimming');
  enterRegion(reefAt(player.x,player.z)||openWater);
  sea.ripple(player.x,player.z,time);
  if(!swim.hinted){toast('Swim toward any beach or choose Shore · Q to dive');swim.hinted=true}
}
function clearSwim(){
  swim.active=swim.down=swim.returning=false;
  document.body.classList.remove('swimming','submerged');
}
function surface(){
  swim.down=false;
  document.body.classList.remove('submerged');
  sea.ripple(player.x,player.z,time);
}
function toggleDive(){
  if(jump||voyage||journal.open||!$('loading').hidden)return;
  if(lens)setLens(null);
  if(swim.down){surface();return}
  if(aboard())beginSwim(true);
  if(!swim.active){toast('Walk into deep water or dive from your boat');return}
  if(swim.air<15){toast('Catch your breath at the surface');return}
  if(secrets.blocked(player.x,player.z,0,true)){
    toast('Rock below · Dive in open water near the cave entrance');return;
  }
  if(shore.water(player.x,player.z)-shore.height(player.x,player.z)<1.18){
    toast('Swim a little deeper to dive');return;
  }
  swim.down=true;
  document.body.classList.add('submerged');
  if(!swim.diveHint){toast('Follow the glints · E to observe · C to photograph');swim.diveHint=true}
}
// Search outwards from the swimmer rather than retracing a potentially
// very long trip to an entry point that may now be underwater.
function nearestShore(reach=Infinity){
  const tide=shore.tide;
  let shallows=null;
  for(let r=.45;r<Math.min(reach,Math.hypot(world.width,world.length));r+=.6){
    const count=Math.ceil(2*Math.PI*r/.65);
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count;
      const x=player.x+r*Math.cos(angle),z=player.z+r*Math.sin(angle);
      if(!inBounds(x,z)||caveClosed(x,z)||treeAt(x,z,.16)||solidStructure(x,z,.16))continue;
      const depth=tide-shore.height(x,z);
      if(depth>.42||rocksAt(x,z)?.some(b=>inside(b,x,z,.18)))continue;
      if(depth<=-.08)return {x,z};
      if(!shallows&&r>1.5)shallows={x,z};
    }
  }
  return Number.isFinite(reach)?shallows:docks[0];
}
function returnSwimmer(){
  if(!swim.active)return;
  if(swim.down)surface();
  stop();swim.returning=true;
  route=[nearestShore()];
}
function stepAshore(rock){
  const goal=route.at(-1);
  const landing=rock&&rockLanding(rock);
  clearSwim();
  sea.ripple(player.x,player.z,time);
  player.y=floorHeight(player.x,player.z);
  onRock=!!rocksAt(player.x,player.z)?.some(b=>inside(b,player.x,player.z));
  fallSpeed=0;
  enterRegion(regionAt(player.x,player.z));
  route=[];
  if(boarding==='parked')findBoat();
  else if(goal&&landAt(goal.x,goal.z)===beach.island&&!caveClosed(goal.x,goal.z))
    route=pathTo(goal.x,goal.z);
  if(landing&&!aboard())startJump(landing);
}
function swimMove(dt){
  const goal=route[0];
  const dx=goal?goal.x-player.x:inputX(),dz=goal?goal.z-player.z:inputZ();
  const length=Math.hypot(dx,dz);
  const speed=lens?1.5:mix(2.4,swim.returning||boarding==='parked'?7:swim.down?3.45:4.6,swim.paddle);
  if(length>.01){
    const step=Math.min(length,dt*speed);
    const x=clamp(player.x+dx*step/length,world.west,world.east);
    const z=clamp(player.z+dz*step/length,world.north,world.south);
    if(caveClosed(x,z)||treeAt(x,z)||solidStructure(x,z)||swim.down&&secrets.blocked(x,z,0,true)){
      route=[];swim.returning=false;
    }else{
      player.x=x;player.z=z;
      const angle=Math.atan2(dx,dz)-walker.body.rotation.y;
      walker.body.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*10);
      stride+=step*2.6;
      if(!swim.down&&time-lastStep>.24){sea.ripple(x,z,time);lastStep=time}
    }
  }
  const level=shore.water(player.x,player.z),bed=shore.height(player.x,player.z);
  // Every coastline is a valid exit, including islands reached without a boat.
  // A boulder at the waterline doubles as a step, not an invisible wall.
  const rock=rocksAt(player.x,player.z)?.find(b=>inside(b,player.x,player.z)&&b.top>shore.tide-.3);
  if(shore.tide-bed<=wadeDepth||rock&&rockLanding(rock)){
    stepAshore(rock);return;
  }
  if(goal&&length<.1){
    route.shift();
    if(swim.returning)returnSwimmer();
  }
  if(swim.down&&(level-bed<.94||swim.air<=0)){
    surface();
    if(swim.air<=0)toast('Back at the surface · refilling air');
  }
  const depth=swim.down?Math.min(2.45,Math.max(.46,level-bed-1.04)):.115;
  player.y=mix(player.y,level-depth+.036*Math.sin(time*3),1-Math.exp(-dt*5));
  if(parkedBoat)boat.position.y=shore.water(boat.position.x,boat.position.z);
  enterRegion(reefAt(player.x,player.z)||openWater);
}

function createDiver(scene){
  const rig=group(scene),ink=0x112e40,trim=0xff972f,aqua=0x28c3b1;
  // Local +Z points from the fins toward the mask.
  oval(rig,ink,0,0,0,.25,.18,.48);
  oval(rig,trim,0,.028,.22,.29,.167,.23);
  oval(rig,0x263446,0,.06,.62,.31,.294,.32);
  oval(rig,0xb96740,0,.06,.77,.264,.25,.213);
  oval(rig,aqua,0,.108,.9,.3,.15,.105);
  oval(rig,ink,0,.108,.934,.28,.123,.096);
  oval(rig,0x94e9e2,0,.133,.973,.235,.082,.069);
  oval(rig,0xedb633,0,.187,-.035,.136,.139,.386);
  for(const sign of [-1,1]){
    oval(rig,ink,0,.19,.13*sign,.14,.14,.043);
    limb(rig,ink,[.22*sign,.05,.83],[.21*sign,.16,.25],.027);
  }
  const fins=[],arms=[];
  for(const s of [-1,1]){
    const leg=group(rig,s*.136,0,-.29);fins.push(leg);
    oval(leg,ink,0,0,-.26,.12,.11,.37);
    oval(leg,aqua,s*.044,0,-.78,.153,.048,.32).rotation.y=-.17*s;
    const arm=group(rig,s*.226,0,.29);arms.push(arm);
    limb(arm,ink,[0,0,0],[.33*s,0,-.36],.093);
    oval(arm,trim,.33*s,0,-.36,.083,.085,.11);
  }
  // A small trail of air over the mask; no DOM overlays in photographs.
  const bubbles=group(scene);
  const material=new THREE.MeshBasicMaterial({color:0xbbffff,transparent:true,opacity:.54,depthWrite:false});
  const bubble=new THREE.SphereGeometry(1,8,6);
  for(let i=0;i<12;i++)bubbles.add(new THREE.Mesh(bubble,material));
  // The physics origin changes from boots to waterline on entry. Keep the
  // rendered hips continuous even when crossing a steep bank or turning back.
  let feet=0,previousStride=0;
  const motion={offset:0,paddle:0,effort:0,stroke:0};
  function shorePose(dt){
    const moving=stride!==previousStride;
    previousStride=stride;
    if(jump||aboard()||voyage){
      swim.paddle=0;feet=player.y;
      return;
    }
    // A hike can cross shallow freshwater. Float at the local surface
    // without switching to the ocean, losing the trail or boarding a boat.
    const depth=(beach.inland?shore.water(player.x,player.z):shore.tide)-player.y;
    const floating=beach.inland?smooth(.55,.96,depth):0;
    const target=swim.active?1:Math.max(floating,.32*smooth(.38,swimDepth,depth));
    const easing=1-Math.exp(-dt*8);
    swim.paddle=mix(swim.paddle,target,easing);
    if(!target&&swim.paddle<.002){
      swim.paddle=0;feet=player.y;
      return;
    }
    motion.effort=mix(motion.effort,+moving,easing);
    motion.stroke+=dt*(2.8+motion.effort*3.6);
    motion.paddle=swim.paddle;
    const base=swim.active?player.y-.61:player.y+floating*(depth-.73);
    // A pier can be a full metre above the next sample. Ease up or down
    // instead of snapping the rendered model to the new collision height.
    const change=(base-feet)*(1-Math.exp(-dt*14));
    feet+=clamp(change,-5*dt,5*dt);
    motion.offset=feet-player.y;
    walker.pose(time,stride,moving,0,lens?.mode==='pool',motion);
  }
  return dt=>{
    shorePose(dt);
    if(swim.blend!==+swim.down){
      swim.blend=mix(swim.blend,+swim.down,1-Math.exp(-dt*5));
      if(Math.abs(swim.blend-Number(swim.down))<.001)swim.blend=Number(swim.down);
    }
    swim.air=clamp(swim.air+dt*(swim.down?-1.12:9),0,100);
    const show=!view.eye.enabled()&&(!lens||lens.mode==='pool');
    // Keep the explorer and their outfit at the surface. Change into dive
    // gear only once the player has slipped beneath the water.
    const submerged=swim.active&&swim.blend>.52;
    walker.body.visible=!submerged&&show&&!(aboard()&&lens?.mode==='pool');
    rig.visible=submerged&&show;
    piers.visible=swim.blend<.45;
    boat.visible=swim.active?!!parkedBoat&&swim.blend<.45:!aboard()||!lens||lens.mode==='camera';
    bubbles.visible=rig.visible&&swim.down;
    $('diveAction').hidden=!!(voyage||lens||(!swim.active&&!aboard()));
    $('returnSwim').hidden=!!(lens||!swim.active||!parkedBoat);
    $('parkBoat').hidden=!!(lens||voyage||swim.active||(!aboard()&&!besideBoat()));
    if(!$('parkBoat').hidden){
      const label=aboard()?'Park & exit':'Board boat';
      if($('parkLabel').textContent!==label)$('parkLabel').textContent=label;
    }
    $('toShore').hidden=!!(lens||!swim.active);
    $('depthGauge').hidden=!!(lens||!swim.active);
    if(!$('diveAction').hidden)$('diveLabel').textContent=swim.down?'Surface':'Dive';
    if(!swim.active)return;
    $('air').value=swim.air;
    $('depth').textContent=`${Math.max(0,shore.water(player.x,player.z)-player.y).toFixed(1)} m`;
    rig.position.copy(player);rig.rotation.y=walker.body.rotation.y;
    rig.rotation.x=-.22*(1-swim.blend)+.05*Math.sin(time*2);
    const kick=time*2.3+stride;
    fins.forEach((leg,i)=>{
      leg.rotation.x=(i?1:-1)*.32*Math.sin(kick);
      arms[i].rotation.y=(i?1:-1)*(.64*Math.cos(kick*.6)-.83);
    });
    if(bubbles.visible){
      bubbles.position.copy(player);
      bubbles.children.forEach((m,i)=>{
        const age=(time*.57+i/12)%1;
        m.position.set(.61*Math.sin(rig.rotation.y)+.21*Math.cos(i*2+age*6),.23+age*2.3,
          .61*Math.cos(rig.rotation.y)+.19*Math.sin(i+age*4));
        m.scale.setScalar(.052*Math.sin(Math.PI*age));
      });
    }
  };
}
