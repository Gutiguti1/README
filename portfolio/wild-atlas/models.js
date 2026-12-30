const group=(parent,x=0,y=0,z=0)=>{
  const g=new THREE.Group();
  g.position.set(x,y,z);
  if(parent)parent.add(g);
  return g;
};
const mats=new Map();
const ball=new THREE.SphereGeometry(1,16,12);
const gem=new THREE.DodecahedronGeometry(1);
const cylinder=new THREE.CylinderGeometry(1,1,1,24);
function shape(parent,geometry,color,x,y,z,w,h,d) {
  if(!mats.has(color))mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.78}));
  const m=new THREE.Mesh(geometry,mats.get(color));
  m.scale.set(w,h,d);m.position.set(x,y,z);
  m.castShadow=true;m.receiveShadow=true;parent.add(m);
  return m;
}
const oval=(parent,color,...args)=>shape(parent,ball,color,...args);
function limb(parent,color,a,b,r) {
  const v=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
  const center=v.clone().lerp(end,.5);
  const m=shape(parent,cylinder,color,...center.toArray(),r,v.distanceTo(end),r);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(v).normalize());
  return m;
}
function explorer(scene) {
  const body=group(scene), jacket=group(body,0,.53,0);
  const legs=[],arms=[];
  const skin=0xb96641, ink=0x382936, gold=0xffa516, boot=0x264357;
  for(const s of [-1,1]){
    const leg=group(body,.138*s,.51,0);
    legs.push(leg);
    oval(leg,0x3d6675,0,-.135,0,.108,.215,.105);
    oval(leg,boot,0,-.38,.05,.128,.114,.17);
    shape(leg,cylinder,boot,0,-.28,0,.119,.17,.122);
    const arm=group(jacket,s*.272,.39,0);arms.push(arm);
    arm.rotation.z=s*.21;
    oval(arm,gold,0,-.126,0,.115,.198,.123);
    oval(arm,skin,0,-.31,0,.087,.102,.086);
  }
  shape(jacket,new THREE.CylinderGeometry(.239,.303,.49,20),gold,0,.2,0,1,1,1);
  oval(jacket,0xf98016,0,.44,-.057,.329,.116,.269);
  oval(jacket,0x207c77,0,.238,-.257,.247,.264,.16);
  oval(jacket,0x59b6a2,0,.325,-.34,.242,.127,.095);
  for(const s of [-1,1]){
    oval(jacket,0x366258,s*.176,.35,.143,.042,.168,.084);
    oval(jacket,0xffca69,.125*s,.29,-.432,.028,.032,.012);
  }
  const head=group(jacket,0,.716,.025);
  oval(head,0x532e29,0,.038,-.079,.364,.365,.337);
  oval(head,0xe69a64,0,0,.023,.337,.31,.331);
  for(const s of [-1,1]){
    oval(head,ink,s*.124,-.027,.328,.031,.047,.024);
    oval(head,0xde7755,s*.206,-.094,.267,.051,.024,.019);
    oval(head,0x68382b,s*.255,.14,.184,.116,.17,.108);
  }
  const hat=group(head,0,.194,-.026);
  hat.rotation.x=-.19;
  oval(hat,0xffcf7b,0,0,0,.541,.068,.514);
  oval(hat,0xf5b955,0,.108,0,.37,.241,.356);
  shape(hat,cylinder,0xcf4928,0,.094,0,.377,.09,.362);
  oval(hat,0xf25d32,-.291,.109,-.207,.132,.081,.094);
  const wardrobe={Raincoat:[gold,0xf98016],Hat:[0xffcf7b,0xf5b955],Boots:[boot],Backpack:[0x207c77,0x59b6a2]};
  body.traverse(m=>{
    if(!m.isMesh)return;
    for(const [piece,palette] of Object.entries(wardrobe)){
      const i=palette.findIndex(color=>m.material===mats.get(color));
      if(i<0)continue;
      m.material=m.material.clone();m.userData={piece,i,original:palette[i]};
    }
  });
  return {body,wardrobe,dye(piece,color){
    body.traverse(m=>{
      if(m.userData.piece!==piece)return;
      m.material.color.set(color||m.userData.original);
      if(color&&m.userData.i)m.material.color.multiplyScalar(.72);
    });
  },row(t,effort){
    const stroke=Math.sin(t*4.4)*effort;
    jacket.position.y=.27;
    jacket.rotation.set(.09+.04*stroke,0,.1*stroke);
    head.rotation.x=0;
    legs.forEach((leg,i)=>{
      const side=i?1:-1;
      leg.position.y=.28;
      leg.rotation.x=-1.42;
      arms[i].rotation.set(-1.39+side*.69*stroke,0,side*.37);
    });
  },pose(t,stride,moving,lift=0,crouch=false,water=null){
    const paddle=water?.paddle??0,offset=water?.offset??0;
    const stroke=water?.stroke??0,effort=water?.effort??0;
    legs.forEach((leg,i)=>{
      const step=moving?Math.sin(stride+i*Math.PI)*.62:lift*(i?.78:-.52);
      const kick=Math.sin(stroke*2+i*Math.PI)*(.14+.21*effort);
      leg.position.y=.51+offset;
      leg.rotation.x=mix(step,.68+.62*effort+kick,paddle);
      // Reach forward, sweep out to the sides, then recover under the chest.
      arms[i].rotation.x=mix(-step*.76,-1.32-(.25+.66*effort)*Math.cos(stroke),paddle);
      arms[i].rotation.z=(i?1:-1)*mix(.21+lift*1.38,.95+.52*Math.sin(stroke),paddle);
    });
    const bounce=moving?.051*Math.abs(Math.sin(stride)):.012*Math.sin(t*2.2);
    jacket.position.y=offset+mix((crouch?.29:.53)+bounce-.045*lift,.53+.025*Math.sin(stroke),paddle);
    jacket.rotation.x=mix(crouch?.52:0,.62+.43*effort,paddle);
    jacket.rotation.z=.06*paddle*Math.sin(stroke);
    head.rotation.x=-jacket.rotation.x*paddle*.89;
  }};
}

const species=[
  {name:'Ochre sea star',x:2.65,z:1.45,habitat:'Sandbar edge',fact:'Hundreds of tiny tube feet help this sea star grip rocks and pull mussel shells apart.'},
  {name:'Shore crab',x:-3.9,z:-1.88,habitat:'Rocky pool',fact:'Look at the legs on either side. Their joints make it much easier for this crab to scuttle sideways than forward.'},
  {name:'Giant green anemone',x:8.55,z:-5.86,habitat:'Sheltered pool',fact:'Tiny algae living inside its tissues share the sugars they make in sunlight with their animal host.'},
  {name:'Purple sea urchin',x:-13.9,z:-6.2,habitat:'Rocky pool',fact:'Between its spines, little tube feet can lift loose shells and seaweed onto its back.'},
  {name:'Hermit crab',x:14.2,z:2.5,habitat:'Wet sand',fact:'A hermit crab protects its soft abdomen in an empty snail shell. As it grows, it has to find a bigger home.'},
  {name:'Blueband hermit',x:-21.7,z:2.65,habitat:'Channel mouth',fact:'Bright blue bands on the walking legs help tell this small hermit crab apart from other species.'},
  {name:'Two-spot octopus',x:22,z:-6.5,habitat:'Rock crevice',fact:'The blue spots below its real eyes are false eyes. They can make this little octopus look much larger to a predator.'},
  {name:'Sea lemon',x:1.32,z:-9.02,habitat:'Still pool',fact:'The two little horns are called rhinophores. This yellow sea slug uses them to sense chemicals in the water.'}
];
function animal(id) {
  const g=group(), black=0x211d36;
  if(id===0) {
    for(let i=0;i<5;i++){
      const arm=group(g);arm.rotation.y=i*Math.PI*.4+.36;
      const cone=shape(arm,new THREE.CylinderGeometry(.043,.166,.45,10),0xee481d,0,.12,.292,1,1,.72);
      cone.rotation.x=1.73;
      oval(arm,0xe8441d,0,.082,.514,.044,.035,.043);
      for(let j=0;j<4;j++)oval(arm,0xffb257,0,.237-j*.03,.125+j*.092,.024,.018,.026);
    }
    oval(g,0xff5824,0,.14,0,.207,.113,.207);
  } else if(id===1||id===4||id===5) {
    const red=id===1?0xd8371b:id===4?0xec7128:0x2b7793;
    if(id!==1){
      oval(g,id===4?0xf1b885:0xef986a,0,.323,-.126,.312,.304,.341);
      for(let j=0;j<4;j++)oval(g,j%2?0xf6c890:0x9a533e,.05*j,.42+j*.05,-.23-j*.031,
        .268-j*.052,.17-j*.023,.204-j*.038);
    }
    oval(g,red,0,.183,.054,.326,.149,.231);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        limb(g,red,[s*.2,.16,.14-j*.125],[s*.42,.11,.15-j*.175],.04);
        limb(g,id===5?0x61dced:red,[s*.42,.11,.15-j*.175],[s*.51,.03,.2-j*.2],.033);
      }
      limb(g,red,[.22*s,.14,.14],[.36*s,.19,.31],.059);
      oval(g,red,s*.356,.226,.35,.124,.105,.132);
      oval(g,0xff9952,s*.417,.23,.442,.05,.071,.095);
      oval(g,red,s*.124,.28,.19,.062,.112,.054);
      oval(g,black,s*.124,.36,.212,.045,.056,.046);
    }
  } else if(id===2 || id===3) {
    const green=id===2;
    oval(g,green?0x259d70:0x613085,0,.19,0,.335,.199,.335);
    for(let j=0;j<74;j++) {
      const a=j*2.4,h=j/78,r=Math.sqrt(1-h*h);
      const v=[r*Math.cos(a),h,r*Math.sin(a)];
      const m=shape(g,green?ball:new THREE.ConeGeometry(.032,.29,5),
        green?(j%2?0x5ce197:0xa4ed67):(j%2?0x773694:0x452350),
        v[0]*.329,.179+v[1]*.23,v[2]*.329,green?.034:1,green?.176:1,green?.034:1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
        new THREE.Vector3(v[0],h+(green?.94:0),v[2]).normalize());
    }
    if(green)oval(g,0xffd866,0,.517,0,.133,.032,.133);
  } else if(id===6) {
    const c=0xe45739;
    for(let j=0;j<8;j++){
      const arm=group(g);arm.rotation.y=j*Math.PI/4;
      for(let k=0;k<7;k++)
        oval(arm,c,.1*Math.sin(k*.64),.118-.009*k,.145+.079*k,.112-.012*k,.088-.008*k,.114-.01*k);
    }
    oval(g,c,0,.372,-.092,.288,.338,.319);
    for(const s of [-1,1]){
      oval(g,0xffc656,.172*s,.351,.185,.09,.092,.075);
      oval(g,black,.181*s,.353,.241,.057,.025,.032);
      oval(g,0x39a6ff,.25*s,.24,.119,.051,.06,.048);
    }
  } else {
    oval(g,0xffb407,0,.166,0,.248,.155,.478);
    for(let j=0;j<28;j++){
      const a=j*2.4,r=Math.sqrt(j/28);
      oval(g,0xffdb41,.204*Math.sin(a)*r,.316-.073*r,.418*Math.cos(a)*r,.046,.046,.047);
    }
    for(const s of [-1,1])oval(g,0xef8620,s*.098,.325,.283,.047,.134,.052);
  }
  return g;
}

function landscape(scene,shore) {
  const rand=randomSource(beach.seed);
  const obstacles=[], batches=new Map(), dummy=new THREE.Object3D();
  // Trees are solid from the roots up, unlike climbable rocks. Store their
  // footprints in the same small cells used for local movement queries.
  const treeBins=new Map();
  let planting=false,skipTree=false;
  const clearing=(x,z)=>lawnEdge(x,z)<.7||inGarden(x,z,1.35)||atRehab(x,z,1.15)||
    clearWonderSite(x,z)||
    Math.abs(x-hollowSite.x)<5.6&&Math.abs(z-hollowSite.z-1)<6.7||
    inMarketSquare(x,z,.9)||Math.abs(x)<footbridge.halfLength+2&&Math.abs(z-footbridge.z)<2.1;
  function plantTree(x,z,radius,draw){
    // Consume the same seeded random values even at the cabin clearing,
    // so adding collision does not reshuffle the rest of the forest.
    const inSightline=Math.abs(x-marketSite.x)<marketSite.halfWidth+2&&z>marketSite.z-1&&z<marketSite.z+16||
      Math.abs(x-rehabSite.x)<5&&z>rehabSite.z&&z<rehabSite.z+14;
    if(clearing(x,z)||inSightline){
      skipTree=true;draw();skipTree=false;return;
    }
    registerTree(x,z,radius);
    planting=true;draw();planting=false;
  }
  function registerTree(x,z,radius){
    const tree={x,z,r:radius+.32};
    const reach=tree.r+.25;
    for(let i=Math.floor((x-reach)/2);i<=Math.floor((x+reach)/2);i++)
      for(let j=Math.floor((z-reach)/2);j<=Math.floor((z+reach)/2);j++){
        const key=i+world.cols*j;
        if(!treeBins.has(key))treeBins.set(key,[]);
        treeBins.get(key).push(tree);
      }
    return tree;
  }
  function treeAt(x,z,margin=0){
    const local=treeBins.get(Math.floor(x/2)+world.cols*Math.floor(z/2));
    if(local)for(const tree of local)if(sq(x-tree.x)+sq(z-tree.z)<sq(tree.r+margin))return tree;
  }
  const stones=beach.stones||[0x62504a,0x776059,0x9d7862,0x574849,0x70594f,0x524549];
  const pick=a=>a[Math.floor(rand()*a.length)];
  function instance(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(skipTree||(!planting&&clearing(x,z)))return;
    batch(geo,color,x,y,z,w,h,d,rx,ry,rz);
  }
  function batch(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    // Split the long beach into strips so distant scenery can be skipped.
    const top=Math.floor(z/26)*26,key=geo.id+':'+Math.floor(x/18)+':'+top+':'+planting;
    if(!batches.has(key))batches.set(key,{geo,items:[],left:Math.floor(x/18)*18,top,solid:planting});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(),new THREE.Color(color)]);
  }
  const crags=(moss,rust)=>Array.from({length:4},()=>{
    const geo=new THREE.DodecahedronGeometry(1,moss||rust?1:0);
    const v=geo.attributes.position;
    const caps=new THREE.BufferAttribute(new Float32Array(v.count*3),3);
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
      const r=.8+.44*noise(x*4+geo.id%17,z*3-y*4);
      if(moss){
        const fleck=noise(x*7,z*8),cover=smooth(.08,.48,y+fleck*.23);
        const color=new THREE.Color(0x323b40).lerp(new THREE.Color(0x84be46),cover);
        color.multiplyScalar(.63+.66*fleck);
        caps.setXYZ(i,color.r,color.g,color.b);
        v.setXYZ(i,x*r,Math.min(.76,y*1.45)+.09*fleck,z*r);
      }else if(rust)v.setXYZ(i,x*r+.25*y,y*r,z*r*.79);
      else v.setXYZ(i,x*r,y*r,z*r);
    }
    if(moss)geo.setAttribute('color',caps);
    geo.computeVertexNormals();
    return geo;
  });
  const blade=new THREE.ConeGeometry(1,1,4);
  const rockMaterial=new THREE.MeshBasicMaterial();
  const ordinary=crags(false,false),green=crags(true,false),red=crags(false,true);
  const clear=(x,z,r)=>sq(x)+sq(z+30)>sq(r+1.4) &&
    docks.every(d=>sq(x-d.x)+sq(z-d.z)>sq(r+5)) &&
    encounters.every(a=>sq(x-a.x)+sq(z-a.z)>sq(r+.92));
  function rock(x,z,r){
    if(z> -78&&z< -20&&Math.abs(x-riverX(z))<r+riverWidth(z)*.5)return;
    if(!clear(x,z,r)||shore.height(x,z)<-1.65)return;
    const region=regionAt(x,z),moss=region.id==='moss',rust=region.id==='rust';
    const y=shore.height(x,z),h=r*(moss?.44+rand()*.34:rust?.62+rand()*.92:.44+rand()*.65);
    const geometry=pick(moss?green:rust?red:ordinary);
    instance(geometry,moss?0xffffff:pick(region.stones||stones),x,y+.05*r,z,r,h,r*.87,
      rand()*(moss?.1:.4),rust?.57+rand()*.58:rand()*6,rand()*(moss?.08:.35));
    if(r>.2)shore.shade(x,z,r);
    if(h>.39){
      // Raycast a single instance's real facets without adding any draw calls.
      const collider=new THREE.Mesh(geometry,rockMaterial);
      collider.matrixWorld.copy(dummy.matrix);
      collider.userData.index=obstacles.length;
      obstacles.push({x,z,r:r*.79+.19,top:y+.05*r+h,collider});
    }
  }
  function tuft(x,z,scale,marine=false) {
    const colors=marine?[0x1c6351,0x3d8057,0x6a9542]:[0x84903f,0x687a33,0xb5af54,0xcfaa49];
    const y=shore.height(x,z)-.08;
    for(let j=0;j<15;j++) {
      const a=rand()*6.28,r=.21*rand()*scale,h=(.27+rand()*.53)*scale;
      instance(blade,pick(colors),x+Math.sin(a)*r,y+h*.39,z+Math.cos(a)*r,.054*scale,h,.068*scale,rand()*.92,a,.13);
    }
  }
  for(const [x,v0,r] of [[-6.9,-.94,1.26],[-4.5,-4.9,.91],[6.75,-2.11,1.24],
    [1.6,-6.3,.73],[-9,4,1.1],[10,5,1.3],[-14,-3,1.2],[16,-3,1.5],
    [-23,-7,1.4],[25,-4,1.7],[-2.5,6.6,.77],[.8,8,.51],[-18,2,1.07],
    ...Array.from({length:52},(_,i)=>[rand()*62-31,(i%3===0?-27:-10)-rand()*7,.53+rand()*1.35])]){
    const z=v0-30;
    rock(x,z,r);
    for(let i=0;i<12;i++){
      const a=rand()*6.28,d=r*(.69+rand()*1.38);
      const u=x+d*Math.cos(a),v=z+d*Math.sin(a);
      rock(u,v,r*(.09+.62*rand()**2));
      if(shore.height(u,v)>.26 && i%3===0)tuft(u,v,.63+rand()*.76);
    }
  }
  for(let i=0;i<1270;i++){
    const x=rand()*64-32,z=rand()*60-76,y=shore.height(x,z);
    if(!clear(x,z,.12))continue;
    if(z<-36 && y>.33)tuft(x,z,.61+rand()*.95);
    if(y<-.43 && y>-2.5){
      if(rand()<.71)tuft(x,z,.5+rand()*.88,true);
      rock(x,z,.22+rand()*.52);
    }
    for(let j=0;j<11;j++){
      const u=x+(rand()-.5)*2.6,v=z+(rand()-.5)*2.2;
      const r=.016+.116*rand()**4;
      instance(gem,pick([...stones,0xf7dbb3,0xffead2,0xcd9676]),u,shore.height(u,v)+r*.07,v,r,r*.57,r*.82,0,rand()*6);
    }
  }
  const kit={regions,shore,rand,instance,clear,rock,tuft,blade,pick,stones,plantTree};
  for(const r of mainland)if(r.id!=='cove')dressCoast({...kit,stones:r.stones},r);
  addIslandScenery(kit);
  plantReefs({...kit,reefs});
  growWilderness({inland,shore,instance,lawnInstance:batch,plantTree,clear:(x,z,r=0)=>
    z<frontier&&wildClear(x,z,r)&&shore.height(x,z)>wildWater(x,z)+.02&&clear(x,z,r)});
  const strips=[],pebbles=[];
  const sceneryMaterials=[false,true].map(vertexColors=>{
    const mat=new THREE.MeshStandardMaterial({flatShading:true,vertexColors});
    mat.onBeforeCompile=fadeForeground;
    return mat;
  });
  const treeMaterials=[false,true].map(vertexColors=>new THREE.MeshStandardMaterial({flatShading:true,vertexColors}));
  for(const {geo,items:batch,left,top,solid} of batches.values()){
    const materials=solid?treeMaterials:sceneryMaterials;
    const mesh=new THREE.InstancedMesh(geo,materials[+geo.hasAttribute('color')],batch.length);
    batch.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
    strips.push({mesh,left,top});
    if(geo===gem)pebbles.push(mesh);
  }
  function showScenery(x,halfWidth,z,halfDepth){
    for(const {mesh,left,top} of strips)mesh.visible=x+halfWidth>left&&x-halfWidth<left+18&&z+halfDepth>top&&z-halfDepth<top+26;
  }
  // Small stones settle with the sand, while large boulders stay anchored.
  function settle(){
    if(!beach.erosion)return;
    for(const mesh of pebbles){
      if(!mesh.visible)continue;
      const matrices=mesh.instanceMatrix.array;
      for(let i=12;i<matrices.length;i+=16){
        if(matrices[i+1]>.82||matrices[i+1]<-1.3)continue;
        matrices[i+1]=shore.height(matrices[i],matrices[i+2]);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {obstacles,settle,showScenery,treeAt,registerTree};
}
