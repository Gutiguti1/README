// Coordinates here are relative to the middle of Market Street. Everything
// stationary joins the stall batches, including the paving and garden beds.
function buildPlaza(square,parts,box,stalls){
  const wood=0x995133,oak=0xc77c40,bark=0x593930,ivory=0xffedc3,teal=0x24796f;
  const gold=0xffbd3c,coral=0xe9613c,ink=0x303e43,leaf=0x428755;
  const cone=new THREE.ConeGeometry(1,1,9),tile=new THREE.CylinderGeometry(1,1,1,7);
  const rand=randomSource(4832),tau=Math.PI*2;
  const block=(g,c,...args)=>shape(g,box,c,...args);
  const pot=(g,c,...args)=>shape(g,cylinder,c,...args);
  function mount(p,parent=parts){
    const g=group(parent,p.u,0,p.v);
    g.rotation.y=p.angle;
    return g;
  }
  const paving=[0xd3b68f,0xdec5a1,0xcba47f,0xb6967d,0xd2b498,0xbc9d81];
  function pebble(u,v,w,d,angle){
    shape(parts,tile,paving[Math.floor(rand()*paving.length)],u,.009+rand()*.009,v,w,.04,d).rotation.y=angle;
  }
  // Offset courses follow the same sweep as the dirt underlay. Let them
  // thin out into stepping stones where the lane joins the woodland trail.
  for(let row=-3;row<=3;row++){
    for(let u=-27+rand()*.55;u<22.8;u+=.54+rand()*.09){
      if(rand()>smooth(-28,-21,u)*(Math.abs(row)===3?.57:.94))continue;
      const v=marketLane(u)+row*.41+(rand()-.5)*.11;
      const slope=marketLane(u+.5)-marketLane(u-.5);
      const angle=-Math.atan(slope);
      const r=.31+rand()*.054;
      pebble(u,v,r*Math.hypot(1,slope),(.22+rand()*.04)*Math.cos(angle),angle+rand()*.28-.14);
    }
  }
  for(const p of marketFront){
    for(let j=0;j<8;j++)for(let k=-1;k<=1;k++){
      const pt=p.point(k*.54+rand()*.18-.09,1.55+j*.47);
      const u=pt.x-marketSite.x,v=pt.z-marketSite.z;
      if(v<marketLane(u)-1.43)pebble(u,v,.3,.24,p.angle);
    }
  }

  function plant(g,x,z,s=1,color=coral){
    pot(g,0xbe603f,x,.23*s,z,.29*s,.46*s,.29*s);
    pot(g,0xed965e,x,.45*s,z,.34*s,.1*s,.34*s);
    for(let i=-2;i<=2;i++){
      shape(g,gem,i%2?leaf:0x8cb542,x+i*s*.12,.65*s,z,.14*s,.35*s,.16*s).rotation.z=-i*.51;
      if(i%2)shape(g,gem,color,x+i*s*.18,.93*s,z+.08*s,.14*s,.14*s,.14*s);
    }
  }
  // Garden pockets between shops and on the grassy side of each bend.
  for(const [x,z,width] of [[-22.6,-6,1.05],[-12,-3.6,1.48],[-5.2,-2.7,.85],
    [.2,-4.3,1.15],[5.7,-7.3,.95],[16.9,-5.9,1],[-18.4,2,1.85],
    [-6.1,6.65,2.4],[4.4,1.9,1.48],[14.7,4.5,2.2],[19,4.4,1.35]]){
    const petals=[ivory,0xf191aa,gold,0xb59ae3][Math.floor(rand()*4)];
    for(let j=0;j<22;j++){
      const a=rand()*tau,r=Math.sqrt(rand()),u=x+width*r*Math.sin(a),v=z+r*Math.cos(a);
      if(Math.abs(v-marketLane(u))<2.05)continue;
      const h=.12+.21*rand();
      shape(parts,gem,j%2?leaf:0x739846,u,h*.5,v,.29,h,.24);
      if(j%3)shape(parts,gem,petals,u,h*1.46,v,.106,.099,.11);
    }
  }
  const shades=Array.from({length:10},(_,j)=>new THREE.CylinderGeometry(.07,1.41,.55,1,1,false,j*tau/10,tau/10));
  for(const spot of marketSeats){
    const g=mount(spot),side=Math.sign(spot.u);
    const bench=group(g,-side*.48,0,0);
    for(const i of [-1,1]){
      block(bench,bark,i*.91,.36,0,.13,.72,.52);
      block(bench,wood,i*.91,.68,.29,.11,1.17,.1);
    }
    for(let j=-1;j<=1;j++)block(bench,oak,0,.57,j*.23,2.42,.12,.21);
    for(let j=0;j<2;j++)block(bench,oak,0,.9+.25*j,.29,2.42,.21,.12);
    const x=side*1.63;
    pot(g,wood,x,1.13,0,.052,2.26,.052);
    pot(g,oak,x,.78,0,.62,.13,.62);
    shades.forEach((wedge,j)=>shape(g,wedge,j%2?ivory:side<0?teal:coral,x,2.4,0,1,1,1));
    oval(g,gold,x,2.7,0,.11,.13,.11);
    plant(g,-side*2.06,0,.94,gold);
    for(let j=0;j<12;j++){
      const u=-2.16+.38*j;
      shape(g,gem,j%2?leaf:0x719d42,u,.19,.81,.35,.29,.32);
      shape(g,gem,[ivory,gold,coral][j%3],u,.43+rand()*.13,.8,.13,.13,.13);
    }
  }

  // A little gallery between the photographer and the furniture display.
  const [gallery,gear,home,chart,mooring]=marketDisplays.map(p=>mount(p));
  block(gallery,wood,0,1.16,0,1.66,2.26,.16);
  block(gallery,bark,0,2.33,0,1.91,.14,.39);
  for(let j=0;j<2;j++){
    const h=.73+j*.98;
    limb(gallery,ivory,[-.74,h+.44,.12],[.74,h+.44,.12],.02);
    for(const k of [-1,1]){
      const frame=group(gallery,k*.39,h,.16);
      frame.rotation.z=.11*k*(j?1:-1);
      block(frame,ivory,0,0,0,.65,.75,.07);
      block(frame,j?0x6cb6cd:0xf29953,0,.04,.045,.54,.54,.04);
      oval(frame,gold,.12,.16,.08,.08,.08,.028);
      shape(frame,cone,k===1?leaf:teal,-.03,-.04,.09,.24,.35,.03);
      block(frame,oak,0,.38,.1,.078,.22,.06);
    }
  }
  // Canvas tent, rucksack, coiled rope and ice axe.
  for(const k of [-1,1]){
    block(gear,k>0?0x3f8976:0xe89833,k*.45,.62,0,.08,1.54,1.48).rotation.z=k*.63;
    limb(gear,ivory,[0,1.26,.75],[k*.86,.03,.75],.038);
  }
  block(gear,coral,.56,.46,.84,.55,.8,.34);
  block(gear,oak,.56,.52,1.03,.4,.36,.11);
  for(const k of [-1,1])block(gear,bark,.56+k*.16,.47,1.1,.052,.77,.035);
  const coil=new THREE.TorusGeometry(.24,.052,5,14);
  for(let j=0;j<3;j++)shape(gear,coil,gold,-.35,.32,.84+j*.07,1,1,1);
  limb(gear,wood,[-.82,0,.6],[-.62,1.4,.53],.046);
  block(gear,ink,-.62,1.38,.53,.53,.1,.13);
  block(home,wood,0,.12,0,1.97,.24,1.54);
  block(home,teal,0,.55,.1,1,.65,.93);
  block(home,0x60af96,0,1,-.27,1.02,.87,.28);
  for(const s of [-1,1])block(home,teal,s*.46,.82,.13,.19,.33,.92);
  block(home,ivory,0,.98,0,.57,.45,.21).rotation.z=.17;
  plant(home,-.83,.33,.81,gold);plant(home,.76,-.35,1.18);
  block(chart,bark,0,1.22,0,1.9,2.32,.14);
  block(chart,ivory,0,1.38,.08,1.72,1.64,.045);
  block(chart,0x69b8c4,0,1.38,.13,1.52,1.46,.042);
  for(let j=0;j<6;j++){
    const a=j*1.18;
    oval(chart,j%2?0x84a952:0xbac969,.4*Math.sin(a),1.35+.39*Math.cos(a),.16,.28,.23,.03);
    oval(chart,coral,.4*Math.sin(a),1.35+.39*Math.cos(a),.21,.061,.061,.04);
  }
  const ranger=mount(stalls[7]);
  for(const k of [-1,1])plant(ranger,k*1.54,1.32,.88,k===1?ivory:gold);
  for(const p of [stalls[2],stalls[4],stalls[6]])plant(mount(p),-1.49,1.18,.72,ivory);
  // Reuse the flight model when the balloon is moored by Guides.
  const tether=group(square,marketDisplays[4].u,0,marketDisplays[4].v);
  for(const k of [-1,1])pot(mooring,wood,k*.98,.29,.4,.09,.58,.09);
  let balloon;

  const pen=mount(puppyRun);
  for(let j=0;j<4;j++){
    const rail=group(pen);rail.rotation.y=j*tau/4;
    for(let k=-4;k<=4;k++){
      block(rail,ivory,k*.45,.36,1.89,.16,.72,.1);
      shape(rail,cone,ivory,k*.45,.78,1.89,.12,.14,.1);
    }
    for(const h of [.22,.56])block(rail,oak,0,h,1.84,3.86,.084,.084);
  }
  const pups=[0xde8b43,0x674130,0xf1d7a4].map(color=>{
    const body=group(square,puppyRun.u,0,puppyRun.v),model=group();
    oval(model,color,0,.32,0,.22,.21,.38);
    oval(model,color,0,.55,.28,.27,.265,.24);
    oval(model,ivory,0,.48,.46,.17,.13,.12);
    oval(model,ink,0,.51,.56,.07,.06,.05);
    for(const k of [-1,1]){
      oval(model,bark,.23*k,.59,.25,.09,.19,.12);
      oval(model,ink,k*.11,.59,.493,.034,.042,.03);
      for(const l of [-1,1])oval(model,ivory,k*.13,.14,l*.2,.089,.155,.1);
    }
    limb(model,color,[0,.34,-.27],[0,.57,-.54],.062);
    batchScenery(model,body,false);return body;
  });
  const toy=oval(square,coral,puppyRun.u,.15,puppyRun.v,.16,.16,.16);

  // Season-specific bunting, flowers and produce rotate at the same time
  // as the game's migration calendar. Only one set is ever drawn.
  const seasons=[0xf190a6,0xffc234,0xe16a2b,0x91cee9].map((color,i)=>{
    const g=group(),root=group(square);
    for(const p of marketFront){
      const stand=mount(p,g);
      for(const s of [-1,1]){
        const x=s*1.58;
        if(i===3){
          shape(stand,cone,0xe4fbff,x,1.88,.58,.12,.46,.12).rotation.z=Math.PI;
          if(s===1)block(stand,ivory,0,2.78,-1,3.8,.1,.23);
        }else if(i===2){
          oval(stand,color,x,1.19,.93,.22,.18,.2);
          pot(stand,leaf,x,1.39,.93,.033,.09,.033);
        }else{
          for(let k=0;k<5;k++)oval(stand,color,x+.1*Math.sin(k*tau/5),1.94+.1*Math.cos(k*tau/5),.61,.09,.09,.05);
          oval(stand,i?bark:ivory,x,1.94,.67,.072,.072,.038);
        }
      }
    }
    batchScenery(g,root,false);root.visible=false;return root;
  });
  const bulbs=[],flags=group();
  const sockets=marketFront.map(p=>p.point(0,.26));
  for(let i=0;i<sockets.length;i++){
    const p=sockets[i];p.x-=marketSite.x;p.z-=marketSite.z;
    pot(parts,bark,p.x,3.05,p.z,.041,1.5,.041);
  }
  const order=[5,4,0,1,2,3,6,7];
  for(let i=1;i<order.length;i++){
    const a=sockets[order[i-1]],b=sockets[order[i]];
    const at=t=>[mix(a.x,b.x,t),3.82-.49*Math.sin(t*Math.PI),mix(a.z,b.z,t)];
    for(let j=0;j<6;j++){
      limb(parts,ink,at(j/6),at((j+1)/6),.018);
      const [x,y,z]=at((j+.5)/6);
      if(j%2===0)shape(flags,cone,ivory,x,y-.16,z,.145,.31,.096).rotation.z=Math.PI;
      else bulbs.push([x,y-.12,z]);
    }
  }
  const pennants=group(square);
  batchScenery(flags,pennants,false);
  const glass=new THREE.MeshStandardMaterial({color:0xffdb78,emissive:0xffab36});
  const lamps=new THREE.InstancedMesh(ball,glass,bulbs.length);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#ffe794');gradient.addColorStop(.32,'#ffa94088');gradient.addColorStop(1,'#ff7b2500');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const glow=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const halos=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.58,1.58),glow,bulbs.length);
  bulbs.forEach(([x,y,z],i)=>{
    lamps.setMatrixAt(i,new THREE.Matrix4().makeScale(.1,.14,.1).setPosition(x,y,z));
    halos.setMatrixAt(i,new THREE.Matrix4().makeRotationX(-1).setPosition(x,y,z));
  });
  square.add(lamps,halos);

  const merchant={...marketCart,
    present:()=>fieldDay%daysPerSeason===0&&gameHour()>=8&&gameHour()<18,
    get name(){return ['May','Rio','Rowan','Neve'][seasonIndex()]+' · Visiting florist'}};
  const cart=mount(merchant);
  block(cart,wood,0,.58,0,2.86,.56,1.06);
  block(cart,oak,0,.88,0,3.02,.11,1.24);
  for(const s of [-1,1]){
    pot(cart,bark,s*1.46,.41,0,.42,.13,.42).rotation.z=Math.PI/2;
    pot(cart,gold,s*1.54,.41,0,.15,.14,.15).rotation.z=Math.PI/2;
  }
  const pots=group(cart,0,.94,0);
  for(let i=-2;i<=2;i++)plant(pots,i*.57,.02,.8,[gold,ivory,coral][Math.abs(i)]);
  const seller=mount(merchant,square);
  const outfit=group(),rig=explorer(outfit);rig.body.rotation.y=Math.PI;rig.body.position.z=.82;
  rig.dye('Hat','#fbde94');rig.dye('Raincoat','#fafafa');
  batchScenery(outfit,seller,false);
  let lastSeason=-1;
  function animate(t,night,dusk){
    const season=seasonIndex();
    if(lastSeason!==season){
      seasons.forEach((g,i)=>g.visible=i===season);
      pennants.children[0].material.color.setHex([0xff81ab,0xfbb129,0xe36c25,0xb2eaff][season]);
      seller.children[0].material.color.setHex([0xffcdde,0xffdf91,0xf69564,0xb1e2ff][season]);
      lastSeason=season;
    }
    seller.visible=merchant.present();
    const warmth=Math.max(night,dusk*.68);
    glass.emissiveIntensity=.12+warmth*2.2;
    halos.visible=warmth>.03;glow.opacity=warmth;
    if(!balloon){
      balloon=exploration.models.balloon.clone();
      balloon.scale.setScalar(.58);tether.add(balloon);
      for(const k of [-1,1])limb(tether,wood,[k*.98,.56,.4],[k*.39,1.14,.37],.022);
    }
    tether.visible=exploration.mode!=='balloon';
    balloon.visible=true;balloon.position.y=.77+.066*Math.sin(t*1.35);
    balloon.rotation.z=.031*Math.sin(t*.92);
    const chase=t*.91+.39*Math.sin(t*1.36);
    toy.position.x=puppyRun.u+.68*Math.sin(chase);
    toy.position.z=puppyRun.v+.6*Math.cos(chase);
    pups.forEach((body,i)=>{
      const a=chase+i*tau/3-.62;
      const r=1.02+.19*Math.sin(t*2.1-i);
      body.position.set(puppyRun.u+r*Math.sin(a),.13*Math.max(0,Math.sin(a*6)),puppyRun.v+r*Math.cos(a));
      body.rotation.y=a+Math.PI/2+.52+.23*Math.sin(a*2);
    });
  }
  return {animate,merchant};
}
