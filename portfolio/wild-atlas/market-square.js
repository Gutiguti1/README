// The stalls share one set of static instance batches, including the vendors.
function buildMarket(scene){
  const {x,y,z}=marketSite;
  const square=group(scene,x,y,z),box=new THREE.BoxGeometry(),parts=new THREE.Group();
  const wood=0x9a5737,oak=0xc68149,trim=0xffe2ab,dark=0x613a2a,cream=0xfff1cf;
  const stalls=[
    {name:'Photo prints',sign:'PRINTS',color:0x17857f,coat:'#347f81',hat:'#ffda86'},
    {name:'Photo jobs',sign:'JOBS',color:0xda542f,coat:'#864537',hat:'#346453'},
    {name:'Outfitter',sign:'OUTFITS',color:0x5969ab,coat:'#745090',hat:'#e67d5e'},
    {name:'Equipment',sign:'EQUIPMENT',color:0x477a3d,coat:'#c97837',hat:'#345340'},
    {name:'Home',sign:'HOME',color:0xba4365,coat:'#2a7d80',hat:'#ffbe56'},
    {name:'Dog adoption',sign:'ADOPT',color:0xe29127,coat:'#347268',hat:'#f5ac43'},
    {name:'Hire a guide',sign:'GUIDES',color:0x2874a1,coat:'#ad523b',hat:'#e8bd72'},
    {name:'Conservation Center',sign:'CONSERVATION',color:0x166067,coat:'#247867',hat:'#d9b174'}
  ];
  function sign(spot,label,color){
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=128;
    const c=canvas.getContext('2d');
    c.fillStyle='#55382a';c.fillRect(0,0,512,128);
    c.fillStyle='#ffefc9';c.fillRect(7,7,498,114);
    c.fillStyle='#193f3b';c.font='900 76px system-ui';c.textAlign='center';
    c.fillText(label,256,91,414);
    c.fillStyle='#'+color.toString(16).padStart(6,'0');
    for(const i of [34,478]){c.beginPath();c.arc(i,64,10,0,Math.PI*2);c.fill()}
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(2.45,.6125),new THREE.MeshBasicMaterial({map}));
    const mount=group(square,spot.u,0,spot.v);
    mount.rotation.y=spot.angle*.64;
    board.position.set(0,2.74,.44);board.rotation.x=-.72;mount.add(board);
  }
  stalls.forEach((stall,i)=>{
    const spot=marketFront[i],stand=group(parts,spot.u,0,spot.v);
    stand.rotation.y=spot.angle;
    Object.assign(stall,spot);
    const plank=(...args)=>shape(stand,box,...args);
    plank(dark,0,.01,0,3.65,.18,2.13);
    plank(wood,0,.8,-.91,3.43,1.56,.12);
    for(const s of [-1,1]){
      plank(dark,1.61*s,1.23,-.82,.14,2.56,.15);
      plank(wood,1.61*s,1.15,.42,.13,2.3,.13);
      plank(trim,1.61*s,1.92,.42,.145,.14,.145);
      plank(dark,1.36*s,2.04,-.81,.1,.98,.12).rotation.z=-s*.78;
    }
    for(let j=-4;j<=4;j++){
      const color=j%2?cream:stall.color;
      plank(color,j*.421,2.48,-.29,.424,.1,1.7).rotation.x=.28;
      plank(color,j*.421,2.18,.52,.423,.22,.08);
      oval(stand,color,j*.421,2.085,.52,.21,.13,.045);
      plank(j%2?wood:oak,j*.37,.46,.85,.362,.8,.15);
    }
    plank(dark,0,.88,.83,3.63,.15,.56);
    plank(trim,0,.97,.83,3.68,.055,.6);
    plank(stall.color,0,.51,.96,1.22,.83,.065);
    plank(cream,0,.17,1.01,1.22,.09,.04);
    sign(spot,stall.sign,stall.color);
    const vendor=explorer(stand);
    vendor.dye('Raincoat',stall.coat);vendor.dye('Hat',stall.hat);
    vendor.body.position.set(0,.12,.46);
    vendor.body.rotation.x=-.13;
    vendor.body.rotation.y=-spot.angle*.25;
    if(i===0){
      for(const s of [-1,1]){
        const a=s*1.15;
        plank(dark,a,1.3,.83,.74,.64,.075);
        plank(cream,a,1.3,.88,.65,.55,.03);
        plank(0x65c3cf,a,1.33,.9,.55,.36,.03);
        oval(stand,0xffcf55,a-.14,1.42,.93,.062,.062,.025);
        plank(0x47946d,a,1.23,.935,.55,.14,.033);
      }
      plank(cream,0,.56,1.015,.56,.34,.06);
      oval(stand,stall.color,0,.56,1.06,.13,.13,.04);
    }else if(i===1){
      for(const s of [-1,1]){
        plank(wood,s*1.06,1.35,.76,.73,.77,.09);
        plank(cream,s*1.06,1.35,.82,.54,.64,.03).rotation.z=s*.07;
        for(let k=0;k<3;k++)plank(0xb79772,s*1.06,1.22+k*.095,.85,.33,.028,.02);
        oval(stand,stall.color,s*1.06,1.6,.86,.045,.045,.04);
      }
      plank(cream,0,.67,1.03,.11,.29,.05);
      oval(stand,cream,0,.39,1.03,.066,.066,.04);
    }else if(i===2){
      for(const s of [-1,1])for(let k=0;k<3;k++)
        plank([0xf2b53e,0x25927e,0xd65a40,0x92bbe0][k+(s>0?1:0)],s*1.1,1.08+k*.14,.78,.77,.134,.52);
      plank(cream,0,.55,1.02,.36,.41,.04);
      for(const s of [-1,1])plank(cream,s*.23,.65,1.02,.18,.21,.04).rotation.z=s*.55;
    }else if(i===3){
      // Strapped bedrolls, a brass lantern and a tent emblem.
      for(const [h,color] of [[1.16,0xe47e34],[1.49,0x48898a]]){
        shape(stand,cylinder,color,-1.09,h,.82,.16,.83,.16).rotation.z=Math.PI/2;
        for(const s of [-1,1])
          shape(stand,cylinder,dark,-1.09+s*.23,h,.82,.17,.065,.17).rotation.z=Math.PI/2;
      }
      shape(stand,cylinder,0xffcf4e,1.13,1.29,.8,.19,.47,.19);
      for(const h of [1.05,1.53])shape(stand,cylinder,dark,1.13,h,.8,.24,.1,.24);
      for(const s of [-1,1])plank(cream,s*.16,.54,1.02,.09,.68,.05).rotation.z=s*.57;
    }else if(i===4){
      // A shaded table lamp and a potted fern flank the home counter.
      shape(stand,cylinder,wood,-1.1,1.24,.8,.05,.46,.05);
      shape(stand,cylinder,0xf5b440,-1.1,1.53,.8,.32,.32,.32);
      shape(stand,cylinder,dark,-1.1,1.04,.8,.23,.08,.23);
      shape(stand,cylinder,0xd16f4c,1.11,1.16,.81,.24,.33,.24);
      for(let k=-2;k<=2;k++)
        shape(stand,gem,k%2?0x3f8054:0x83b155,1.11+.13*k,1.46,.82,.12,.28,.14).rotation.z=-k*.55;
      plank(cream,0,.45,1.02,.5,.33,.04);
      for(const s of [-1,1])plank(cream,s*.17,.68,1.02,.1,.49,.05).rotation.z=s*.89;
      plank(stall.color,0,.4,1.06,.13,.23,.04);
    }else if(i===5){
      // Pip's padded perch, water bowl and a paw on the counter.
      plank(0x236e67,-1.05,1.04,.77,1.04,.12,.73);
      stall.perch={...spot.point(-1.05,.77),y:y+1.1};
      shape(stand,cylinder,0xb6482d,1.08,1.1,.83,.3,.21,.3);
      shape(stand,cylinder,cream,1.08,1.2,.83,.31,.06,.31);
      shape(stand,cylinder,0x69ccdf,1.08,1.23,.83,.26,.02,.26);
      oval(stand,cream,0,.43,1.03,.22,.16,.04);
      for(const s of [-1,1]){
        oval(stand,cream,s*.1,.73,1.03,.079,.105,.04);
        oval(stand,cream,s*.27,.61,1.03,.077,.095,.04);
      }
    }else if(i===6){
      // Trail maps, rolled charts and a compass rose.
      plank(cream,-1.08,1.32,.82,.8,.64,.08);
      plank(0x77c1c6,-1.08,1.32,.87,.71,.53,.04);
      oval(stand,0x618c46,-1.17,1.34,.9,.22,.18,.035);
      oval(stand,0xd45832,-1.08,1.39,.94,.055,.055,.02);
      for(let j=-1;j<=1;j++){
        shape(stand,cylinder,cream,1.09+j*.21,1.27,.78,.105,.55+.16*j,.105);
        shape(stand,cylinder,wood,1.09+j*.21,1.23,.78,.11,.075,.11);
      }
      oval(stand,cream,0,.55,1.02,.3,.3,.04);
      for(const s of [-1,1])plank(s>0?0xbf442f:dark,.055*s,.55+.115*s,1.07,.09,.24,.04).rotation.z=-.47;
    }else{
      // Ranger counter: a tiny forest, a globe, and a pine insignia.
      const pine=new THREE.ConeGeometry(1,1,7);
      for(let j=0;j<3;j++){
        const x=-1.37+j*.3;
        shape(stand,cylinder,wood,x,1.13,.86,.045,.28,.045);
        shape(stand,pine,j===1?0x195843:0x71a34b,x,j===1?1.51:1.38,.86,.24,j===1?.89:.55,.24);
        shape(stand,pine,cream,0,.46+j*.13,1.045,.28-.05*j,.29,.04);
      }
      plank(cream,0,.37,1.05,.084,.24,.04);
      plank(dark,1.09,1.05,.81,.61,.11,.48);
      oval(stand,0x57b8d4,1.09,1.46,.81,.36,.36,.36);
      oval(stand,0x8ebb47,1,1.57,1.09,.19,.16,.084);
      oval(stand,0x77af41,1.19,1.36,1.1,.1,.14,.076);
    }
  });
  const plaza=buildPlaza(square,parts,box,stalls);
  // Use the walking surface for the arched deck, stringers and handrails.
  const deck=group(parts,-x,footbridge.y-y,footbridge.z-z);
  const {halfLength:l,halfWidth:w}=footbridge;
  const rise=u=>deckHeight(u)-footbridge.y;
  function timber(a,b,h,v,color,thickness,width,gap=0){
    const dy=rise(b)-rise(a),length=Math.hypot(b-a,dy);
    shape(deck,box,color,(a+b)/2,h+(rise(a)+rise(b))/2,v,length-gap,thickness,width)
      .rotation.z=Math.atan2(dy,b-a);
  }
  const planks=24,step=2*l/planks;
  for(let i=0;i<planks;i++)timber(i*step-l,(i+1)*step-l,-.09,0,i%3?oak:wood,.18,2*w,.015);
  for(const s of [-1,1]){
    const edge=s*(w-.09);
    for(let i=0;i<6;i++){
      const a=(i-3)*l/3,b=(i-2)*l/3;
      timber(a,b,-.23,s*(w-.2),dark,.24,.21);
      timber(a,b,.64,edge,oak,.11,.14);
    }
    for(let i=-3;i<=3;i++){
      const u=i*l/3,top=rise(u)+.74,bottom=Math.abs(i)>=2?-1.84:rise(u)-.26;
      shape(deck,box,wood,u,(top+bottom)/2,edge,.18,top-bottom,.18);
      shape(deck,box,trim,u,top,edge,.23,.085,.23);
    }
  }
  batchScenery(parts,square,false);
  return {square,stalls,...plaza};
}

function batchScenery(parts,root,fade=true){
  const batches=new Map();
  parts.updateMatrixWorld(true);
  parts.traverse(m=>{
    if(!m.isMesh)return;
    if(!batches.has(m.geometry))batches.set(m.geometry,[]);
    batches.get(m.geometry).push(m);
  });
  const material=new THREE.MeshStandardMaterial({roughness:.87});
  if(fade)material.onBeforeCompile=fadeForeground;
  for(const [geo,items] of batches){
    const batch=new THREE.InstancedMesh(geo,material,items.length);
    items.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);batch.setColorAt(i,m.material.color)});
    batch.castShadow=batch.receiveShadow=true;root.add(batch);
  }
}
