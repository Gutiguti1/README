const coralTypes=[
  {id:'stag',name:'Staghorn coral',color:0xff6547,price:15},
  {id:'fan',name:'Sea fan',color:0xf26db6,price:20},
  {id:'plate',name:'Plate coral',color:0xffbd38,price:25}
];
const aquariumCatalog=[
  {id:'smallTank',name:'Small aquarium',capacity:1,price:200},
  {id:'mediumTank',name:'Medium aquarium',capacity:2,price:450},
  {id:'largeTank',name:'Large aquarium',capacity:3,price:800}
].map(item=>({...item,w:.76*item.capacity+.09,d:.71,
  description:`Grow ${item.capacity} coral${item.capacity===1?'':'s'} at a time.`}));

function coralModel(parent,kind){
  const root=group(parent),type=coralTypes.find(c=>c.id===kind);
  type.material??=new THREE.MeshStandardMaterial({color:type.color,vertexColors:true,
    side:THREE.DoubleSide,flatShading:true,emissive:type.color,emissiveIntensity:.18});
  function sprig(x,y,z,w,h){
    const mesh=new THREE.Mesh(reefShapes[kind],type.material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,w);root.add(mesh);
  }
  if(kind==='plate'){
    sprig(0,0,0,.5,.9);sprig(-.36,0,.09,.44,.58);sprig(.33,0,.21,.39,.33);
  }else sprig(0,0,0,kind==='fan'?.82:1,1);
  return root;
}

// A small striped reef fish shared by the aquariums and established reefs.
let reefFish;
function nurseryFish(){
  if(!reefFish){
    const parts=group();
    oval(parts,0xff7816,0,0,0,.26,.146,.09);
    for(const x of [-.09,.09])oval(parts,0xfff4cc,x,0,0,.041,.148,.096);
    shape(parts,gem,0xffab26,-.29,0,0,.108,.14,.045);
    for(const s of [-1,1])oval(parts,0x142838,.164,.03,s*.066,.029,.029,.018);
    reefFish=group();batchScenery(parts,reefFish,false);
  }
  return reefFish.clone();
}

function buildNursery(room,item){
  const root=group(room),frame=group(),box=new THREE.BoxGeometry();
  const panel=(...args)=>shape(frame,box,...args);
  const dark=0x163d42,rim=0xffd490;
  panel(0x603826,0,.45,0,2*item.w-.22,.86,1.24);
  panel(dark,0,.92,0,2*item.w,.16,2*item.d);
  const glass=new THREE.MeshBasicMaterial({color:0x2bdef0,transparent:true,opacity:.18,depthWrite:false});
  const surface=new THREE.MeshBasicMaterial({color:0x50ebf5,transparent:true,opacity:.36,depthWrite:false});
  const tanks=Array.from({length:item.capacity},(_,i)=>{
    const x=(i-(item.capacity-1)/2)*1.52;
    panel(0xb76a3b,x,.47,.63,1.4,.65,.06);
    panel(rim,x,.64,.68,.35,.052,.055);
    panel(0x07626e,x,1.64,-.55,1.46,1.32,.065);
    panel(0xf8cb86,x,1.03,0,1.46,.115,1.1);
    panel(dark,x,2.24,-.55,1.51,.12,.13);
    panel(dark,x,2.24,.55,1.51,.085,.085);
    panel(0x84f3ea,x,2.19,-.46,1.32,.06,.065);
    for(const s of [-1,1]){
      panel(dark,x+s*.702,1.63,.55,.055,1.26,.065);
      panel(dark,x+s*.702,2.24,0,.075,.085,1.14);
      for(let k=0;k<3;k++){
        shape(frame,gem,k%2?0x30ac89:0x82cd67,x+s*(.49+.06*k),1.22,-.23+k*.12,.06,.27+.05*k,.07).rotation.z=s*(k-1)*.33;
        shape(frame,gem,k%2?0x966f60:0xf0b476,x+s*(.4+.09*k),1.1,.22-k*.09,.13,.1,.13);
      }
    }
    const water=new THREE.Mesh(box,glass);water.scale.set(1.44,1.12,1.12);
    water.position.set(x,1.64,0);root.add(water);
    const top=new THREE.Mesh(box,surface);top.scale.set(1.34,.012,1);
    top.position.set(x,2.15,0);root.add(top);
    const fish=nurseryFish();root.add(fish);
    const bubbles=Array.from({length:4},()=>oval(root,0xb6ffff,0,0,0,.025,.025,.025));
    return {x,fish,bubbles};
  });
  batchScenery(frame,root,false);
  function update(){
    tanks.forEach((tank,i)=>{
      const {x,fish,bubbles}=tank,t=time*1.24+i*2.1+x;
      const kind=restoration.tankKind(item,i);
      if(tank.kind!==kind){
        tank.coral?.removeFromParent();
        tank.kind=kind;
        tank.coral=kind?coralModel(root,kind):null;
        tank.coral?.position.set(x,1.09,.04);
      }
      if(kind)tank.coral.scale.setScalar(.25+.52*restoration.tankProgress(item,i));
      fish.position.set(x+.44*Math.sin(t),1.89+.1*Math.cos(2*t),.32+.09*Math.cos(t));
      fish.rotation.y=Math.atan2(.23*Math.sin(t),Math.cos(t));
      fish.scale.setScalar(.58);
      bubbles.forEach((b,k)=>{
        const age=(t*.44+k*.25)%1;
        b.position.set(x+.51+.042*Math.sin(t+age*8),1.13+age,.27);
        b.scale.setScalar(.018+.019*age);
      });
    });
  }
  return {root,update};
}

// Growing tree and groundcover batches are shared between nearby plantings.
const forestTemplates=new Map();
function forestModel(kind){
  if(!forestTemplates.has(kind)){
    const trunk=group(),floor=group(),tree=group(),growth=group();
    shape(trunk,cylinder,0x744334,0,1.37,0,.205,2.92,.205);
    if(kind==='pine'){
      const cone=new THREE.ConeGeometry(1,1,9);
      for(let j=0;j<4;j++){
        const w=1.32-.195*j;
        shape(trunk,cone,[0x174c41,0x22654b,0x347c55,0x649949][j],0,2.15+j*.84,0,w,2,w);
      }
    }else{
      const leaves=kind==='amber'?[0xb04425,0xd26325,0xed8a28,0xffb839]:
        kind==='maple'?[0x85272d,0xb13522,0xe3481e,0xf55b27]:[0x347045,0x448034,0x639b3a,0x80ab3e];
      for(let j=0;j<6;j++){
        const x=.87*Math.sin(j*2.4),z=.87*Math.cos(j*2.4),h=2.38+.22*j;
        limb(trunk,0x734330,[0,1.17+j*.18,0],[x,h,z],.117);
        shape(trunk,gem,leaves[j%3],x,h,z,1.03,1,1.06);
      }
      shape(trunk,gem,leaves[3],0,3.94,0,1.25,1.06,1.3);
    }
    for(let i=0;i<13;i++){
      const x=(.4+i*.067)*Math.sin(2.4*i),z=(.4+i*.067)*Math.cos(2.4*i);
      shape(floor,gem,i%2?0x4b8d3d:0x92b843,x,.16,z,.16,.36,.12).rotation.z=Math.sin(i);
      if(i%3===0)shape(floor,gem,i%2?0xffbc30:0xffead8,x,.49,z,.11,.088,.11);
    }
    batchScenery(trunk,tree);batchScenery(floor,growth);
    forestTemplates.set(kind,{tree,growth});
  }
  const {tree,growth}=forestTemplates.get(kind);
  return {tree:tree.clone(),growth:growth.clone()};
}
