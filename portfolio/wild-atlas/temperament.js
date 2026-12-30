// Stable per resident, independent of random draws used for scenery or migration.
function assignTemperaments(animals){
  const profiles=['Calm','Curious','Wary','Extremely shy'];
  const startle=[1.25,1.05,2.55,4.4];
  for(const a of animals){
    const s=species[a.id];
    if(a.familyBodies){a.temperament='Protective';a.startle=2.2;continue}
    if(s.motion==='bottom'||s.kind==='pool'&&!['scuttle','retract','swim'].includes(s.motion)&&
      ![1,2,4,5,10,11].includes(a.id))continue;
    let hash=0;
    for(const letter of s.name+':'+a.region.id)hash=(Math.imul(hash,31)+letter.charCodeAt(0))|0;
    let profile=(hash^(hash>>>16))&3;
    if(a.region===homeBase&&s.name==='White-tailed deer'||s.motion==='dolphin')profile=1;
    if(s.name==='Elk'||s.name==='Desert cottontail')profile=3;
    if(s.kind==='pool'&&profile===1)profile=0;
    a.temperament=profiles[profile];a.startle=startle[profile];
  }
}

function observingQuietly(){
  return concealed||exploration.mode==='balloon'||exploration.mode==='tower';
}

// Signed distance from the usual patrol. Even a curious animal leaves space.
function wildlifeResponse(a,d){
  if(observingQuietly())return 0;
  switch(a.temperament){
    case 'Curious': return smooth(8,3,d)*clamp(2.1-d,-2.5,1.6);
    case 'Calm': return smooth(2.3,.7,d)*.78;
    case 'Extremely shy': return smooth(10,3.2,d)*3.65;
    default: return smooth(5.6,1.6,d)*1.65;
  }
}

// Keep the reaction separate from the patrol. Once spooked, pick a side
// and finish the retreat instead of mirroring every step of the explorer.
function reactionOffset(a,dx,dz,dt,strength=1,range=1,approachOnly=false){
  const state=a.response??={x:0,z:0,vx:0,vz:0,hold:0,ux:0,uz:0,alert:0};
  const d=Math.hypot(dx,dz),response=wildlifeResponse(a,d*range);
  const retreat=approachOnly?Math.min(0,response):response;
  const magnitude=retreat*strength;
  state.hold=Math.max(0,state.hold-dt);
  if(retreat<=0)state.hold=0;
  if(!state.hold&&d>.06){
    // Include the distance already travelled: passing the home point
    // shouldn't turn an animal back toward the player.
    const x=dx+(retreat>0?state.x:0),z=dz+(retreat>0?state.z:0);
    const len=Math.hypot(x,z);
    if(len>.15){
      state.ux=x/len;state.uz=z/len;
      if(retreat>.35)state.hold=.85;
    }
  }
  const ease=1-Math.exp(-dt*5.2);
  const speed=(retreat>.35?1.65:.86)*strength;
  const x=state.ux*magnitude-state.x,z=state.uz*magnitude-state.z;
  const gain=Math.min(1.45,speed/Math.max(.001,Math.hypot(x,z)));
  state.vx+=ease*(x*gain-state.vx);state.vz+=ease*(z*gain-state.vz);
  state.x+=state.vx*dt;state.z+=state.vz*dt;
  state.alert+=ease*(clamp(retreat*.7)-state.alert);
  return state;
}

function turnAnimal(model,heading,dt,limit=2.65){
  const delta=heading-model.rotation.y;
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
  model.rotation.y+=clamp(angle*(1-Math.exp(-dt*5)),-dt*limit,dt*limit);
}
