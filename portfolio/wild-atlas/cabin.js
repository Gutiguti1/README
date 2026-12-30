const cabinFurniture=[
  {id:'coveCurtains',name:'Cove curtains',price:55,description:'Sea-green linen with gold ties for the cabin window.'},
  {id:'sunsetQuilt',name:'Sunset quilt',price:75,description:'A coral and honey patchwork quilt for the bed.'},
  {id:'fernLamp',name:'Fern lamp',price:95,description:'A warm brass floor lamp beside the potted fern.'},
  {id:'teaTable',name:'Cedar tea table',price:120,description:'A round cedar table set with a little blue mug.'},
  {id:'coralChair',name:'Coral armchair',price:165,description:'A cushioned reading chair with a striped pillow by the fire.'}
];
const cabinRugs=[
  {id:'emberRug',name:'Ember rug',price:45,description:'Rust red for the reading corner.',color:0xb9513b,x:5.82,z:-.38,w:4,d:3.55},
  {id:'mistRug',name:'Sea mist rug',price:60,description:'Soft blue-green beneath the bed.',color:0x3d8383,x:-5.45,z:-2.92,w:4.8,d:5.04},
  {id:'lagoonRug',name:'Lagoon rug',price:80,description:'Deep teal for the center of the room.',color:0x207872,x:0,z:.6,w:6.4,d:4.65}
];

// The cabin has a fixed cutaway view indoors. Keep the outdoor scene and
// camera intact while the same explorer, including their outfit, is inside.
function createCabin(scene,walker){
  const {x,y,z}=cabinSite,doorZ=z+3.22;
  const house=group(scene,x,y,z),room=new THREE.Scene();
  const indoorCamera=new THREE.OrthographicCamera(-6,6,5,-5,.1,60);
  indoorCamera.position.set(0,16.7,22);indoorCamera.lookAt(0,2.05,0);
  function frameRoom(){
    const aspect=innerWidth/innerHeight,h=Math.max(6.85,9.15/aspect);
    Object.assign(indoorCamera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});
    indoorCamera.updateProjectionMatrix();indoorCamera.updateMatrixWorld();
  }
  room.background=new THREE.Color(0x1b3436);
  const oak=0x955135,wood=0xca8050,beam=0x62372c,trim=0xffdb96,teal=0x207872;
  const box=new THREE.BoxGeometry(),round=new THREE.CylinderGeometry(1,1,1,12);
  const gable=new THREE.CylinderGeometry(1,1,1,3);
  const outside=new THREE.MeshStandardMaterial({roughness:.9,flatShading:true});
  outside.onBeforeCompile=fadeForeground;
  const inside=new THREE.MeshStandardMaterial({roughness:.86,flatShading:true});
  const glass=new THREE.MeshBasicMaterial({color:0xffcc6b});
  // Batch repeated planks, roof ribs, stones and trim by material and shape.
  const batches=new Map(),pose=new THREE.Object3D();
  function part(parent,geo,color,u,v,w,a,b,c,rz=0,rx=0){
    const mat=color.isMaterial?color:parent===house?outside:inside;
    const key=`${parent.id}:${geo.id}:${mat.id}`;
    if(!batches.has(key))batches.set(key,{parent,geo,mat,items:[]});
    pose.position.set(u,v,w);pose.scale.set(a,b,c);pose.rotation.set(rx,0,rz);
    pose.updateMatrix();
    batches.get(key).items.push([pose.matrix.clone(),new THREE.Color(color.isMaterial?0xffffff:color)]);
  }
  const plank=(...args)=>part(house,box,...args);
  const board=(...args)=>part(room,box,...args);
  plank(beam,0,-.2,0,6.2,.76,4.65);
  for(let j=0;j<9;j++)plank([wood,0xb86b3e,0xc37743][j%3],0,.34+j*.34,0,6,.326,4.5);
  for(const side of [-1,1]){
    for(const end of [-1,1])plank(beam,side*2.93,1.65,end*2.22,.25,3.3,.25);
    const u=side*1.93;
    plank(beam,u,1.72,2.29,1.55,1.52,.15);
    plank(glass,u,1.72,2.38,1.28,1.23,.05);
    plank(trim,u,1.72,2.43,.075,1.31,.08);
    plank(trim,u,1.72,2.43,1.32,.075,.08);
    plank(trim,u,2.48,2.4,1.74,.13,.25);
    plank(oak,u,.98,2.52,1.55,.32,.48);
    for(let j=-2;j<=2;j++){
      part(house,gem,j%2?0x5a913b:0x39703e,u+j*.28,1.2,2.58,.24,.22,.23);
      part(house,gem,j%2?0xffc347:0xff7352,u+j*.28,1.38,2.6,.1,.1,.1);
    }
    const slope=-side*Math.atan(.56);
    plank(0x205451,side*1.75,4.06,0,4.13,.27,5.72,slope);
    for(let j=-4;j<=4;j++)plank(0x367770,side*1.75,4.22,j*.67,4.16,.11,.09,slope);
    plank(trim,side*1.75,4.04,2.9,4.18,.21,.13,slope);
  }
  // A triangular prism, rotated so its ridge runs toward the front door.
  part(house,gable,oak,0,3.77,0,3.65,4.52,1.23,0,-Math.PI/2);
  plank(0x3c8176,0,5.12,0,.27,.24,5.88);
  plank(beam,0,3.13,2.3,6.3,.22,.24);
  part(house,round,trim,0,3.92,2.32,.49,.17,.49,0,Math.PI/2);
  part(house,round,glass,0,3.92,2.42,.36,.08,.36,0,Math.PI/2);
  plank(beam,0,3.92,2.48,.06,.76,.08);
  plank(beam,0,3.92,2.48,.76,.06,.08);
  plank(beam,0,1.39,2.32,1.64,2.76,.23);
  plank(teal,0,1.39,2.47,1.33,2.42,.13);
  plank(0x19575a,0,.91,2.55,1.04,1.13,.06);
  plank(glass,0,2.05,2.55,.62,.56,.06,Math.PI/4);
  part(house,gem,0xfac05a,.47,1.28,2.61,.095,.095,.095);
  plank(trim,0,2.77,2.53,1.97,.17,.58);
  plank(oak,0,.09,2.74,2.13,.22,.9);
  plank(wood,0,.025,3.34,2.42,.13,.39);
  // Rear door and backyard path.
  plank(beam,1.94,1.4,-2.31,1.71,2.82,.21);
  plank(teal,1.94,1.39,-2.45,1.38,2.5,.11);
  plank(glass,1.94,2,-2.53,.77,.66,.075);
  plank(oak,1.94,.1,-2.79,2.12,.2,.91);
  for(let j=0;j<7;j++)plank(j%2?0x8c5044:0xab644c,1.96,4.02+.24*j,-.84,.82,.235,.82);
  plank(0x594747,1.96,5.6,-.84,1.03,.19,1.03);
  const smoke=Array.from({length:5},()=>{
    const puff=new THREE.Mesh(gem,new THREE.MeshBasicMaterial({color:0xfff2df,transparent:true,depthWrite:false}));
    house.add(puff);return puff;
  });

  // Open-front timber room, with the bed and hearth in opposite corners.
  board(beam,0,-.2,0,17.12,.38,11.68);
  for(let j=0;j<29;j++){
    let left=-8.5;
    for(let i=0;i<4;i++){
      const right=i===3?8.5:left+(i===0?2.2+(j*3%5)*.9:4.8);
      board([0xd88c52,0xca7e4c,0xd3864a,0xde965c][(i*3+j*7)%4],
        (left+right)/2,0,-5.6+j*.4,right-left-.014,.06,.39);
      left=right;
    }
  }
  for(let j=0;j<14;j++){
    board(j%2?wood:0xbe7045,0,.15+.3*j,-5.7,17,.29,.21);
    for(const side of [-1,1])board(j%2?oak:0xa66140,8.42*side,.15+.3*j,0,.2,.29,11.5);
  }
  for(const side of [-1,1]){
    for(const end of [-5.7,0,5.7])board(beam,side*8.4,2.1,end,.32,4.3,.32);
    board(beam,side*8.4,4.25,0,.34,.23,11.68);
    board(beam,side*5.24,2.1,-5.57,.17,4.2,.19);
    board(beam,side*8.24,.23,0,.19,.38,11.56);
  }
  board(beam,0,4.25,-5.69,17.14,.24,.32);
  board(beam,0,.23,-5.53,16.7,.38,.2);
  const pane=new THREE.MeshBasicMaterial();
  board(beam,0,2.43,-5.53,2.52,2.36,.2);
  board(pane,0,2.43,-5.4,2.21,2.09,.08);
  for(let j=0;j<5;j++){
    const u=-.86+j*.43;
    for(let k=0;k<3;k++)board(0x285851,u,1.52+k*.21,-5.32-k*.01,.49-k*.11,.49-k*.11,.04,Math.PI/4);
  }
  board(trim,0,2.43,-5.24,.1,2.18,.11);
  board(trim,0,2.43,-5.24,2.29,.1,.11);
  board(beam,0,1.28,-5.18,2.72,.15,.54);
  for(let j=0;j<4;j++)board([teal,0xb73f38,trim,oak][j],-.9+j*.16,1.6,-5.13,.14,.49+.06*(j%2),.28);
  // A low library under the prints, with room for the explorer to walk past.
  for(const side of [-1,1]){
    board(beam,side*3.3,.69,-5.29,3.21,1.27,.43);
    for(let row=0;row<2;row++){
      for(let i=-9;i<=9;i++){
        const h=.34+((i+10)*7+row)%5*.044;
        board([trim,teal,0xb44334,0x345468,0xe19b39][(i+9+row*2)%5],
          side*3.3+i*.155,.18+row*.57+h/2,-5.03,.14,h,.36);
      }
      board(oak,side*3.3,.7+row*.58,-5.12,3.4,.1,.79);
    }
  }
  const rugs={};
  for(const {id,x,z,w,d,color} of cabinRugs){
    const rug=rugs[id]=group(room,x,0,z);
    [beam,trim,0xa34c34,color].forEach((col,i)=>part(rug,box,col,0,.048+i*.011,0,w-i*.21,.014,d-i*.21));
    for(const s of [-1,1])for(let j=-2;j<=2;j++){
      part(rug,box,trim,j*(w-.98)/5,.094,s*(d/2-.56),.15,.15,.012,Math.PI/4,-Math.PI/2);
    }
  }
  board(beam,0,.06,5.18,2.56,.06,1.17);
  for(let j=-4;j<=4;j++)board(wood,j*.27,.1,5.18,.2,.04,1.04);
  const bed=group(room,-6.6,0,-3.8),hearth=group(room,6.48,0,-4.98);
  const bedding=(...args)=>part(bed,box,...args);
  const stone=(...args)=>part(hearth,box,...args);
  for(const side of [-1,1])for(const end of [-1,1])
    bedding(beam,side*.94,end<0?.74:.44,end*1.47,.17,end<0?1.48:.88,.17);
  bedding(oak,0,.94,-1.5,1.98,.9,.15);
  bedding(beam,0,.43,0,2.04,.34,3.06);
  bedding(0xffe5b8,0,.69,0,1.96,.31,2.94);
  part(bed,ball,0xfff1cf,0,.94,-.94,.8,.18,.43);
  bedding(teal,0,.83,.49,2.06,.27,1.99);
  for(let j=0;j<3;j++)bedding(j===1?0xe78e43:0xf8cd80,0,.98,-.32+j*.13,2.08,.05,.115);
  for(let j=-1;j<=1;j++)bedding(0x54a599,j*.6,.976,.65,.28,.03,.28);
  bedding(oak,0,.59,1.52,2.11,.39,.14);
  stone(0x302431,0,.96,-.28,2.39,1.9,.52);
  stone(0x66514c,0,.14,.17,2.84,.26,1.45);
  for(let j=0;j<5;j++)for(const side of [-1,1])
    stone([0x856862,0xa08475,0x725959][(j+side+2)%3],side*1.01,.41+j*.29,.16,.48,.275,.89);
  for(let j=-1;j<=1;j++)stone(0x9d8271,j*.82,1.87,.16,.8,.43,.88);
  stone(beam,0,2.14,.15,2.87,.19,1.12);
  for(let j=0;j<5;j++)stone(j%2?0x845447:0x945e4b,0,2.37+j*.285,-.25,1.57,.27,.59);
  for(const s of [-1,1])stone(0x492928,0,.42,.51,1.39,.18,.24,s*.19);
  for(let j=0;j<3;j++)stone([0xe8a949,teal,0xe36a40][j],.82+j*.16,2.48,.27,.14,.52-.06*j,.34);
  // A plant in a glazed pot by the foot of the bed.
  part(room,round,0xa5492c,-7.32,.36,3.92,.42,.68,.42);
  for(let i=-2;i<=2;i++)part(room,gem,i%2?0x4c953f:0x26705a,-7.32+i*.18,1.05-.07*Math.abs(i),3.92,.2,.56,.24,-i*.44);

  // Each purchase has its own batch so re-entering only toggles visibility.
  const coveCurtains=group(room,0,2.43,-5.03);
  const sunsetQuilt=group(bed,0,1.01,.78);
  const fernLamp=group(room,-6.12,0,4.18);
  const teaTable=group(room,5.02,0,.03);
  const coralChair=group(room,6.68,0,-.6);
  const furniture={coveCurtains,sunsetQuilt,fernLamp,teaTable,coralChair,...rugs};
  const brass=0xe99e3e,coral=0xcf5142,linen=0xffe6ab;
  part(coveCurtains,box,beam,0,1.2,0,2.82,.08,.09);
  for(const side of [-1,1]){
    part(coveCurtains,ball,brass,side*1.42,1.2,0,.09,.09,.09);
    for(let j=0;j<3;j++){
      const u=side*(1.08+j*.1),color=j===1?0x318e80:teal;
      part(coveCurtains,box,color,u-.09*side,.48,j%2*.04,.15,1.52,.1,.14*side);
      part(coveCurtains,box,color,u-.06*side,-.66,j%2*.04,.16,.84,.11,-.16*side);
    }
    part(coveCurtains,box,brass,side*1.18,-.25,.05,.43,.12,.16);
  }
  part(sunsetQuilt,box,coral,0,0,0,2.12,.09,1.5);
  for(let j=-2;j<=2;j++){
    for(let k=-1;k<=1;k++)
      part(sunsetQuilt,box,(j+k)%2?brass:linen,j*.408,.05,k*.4,.26,.26,.02,Math.PI/4,-Math.PI/2);
    part(sunsetQuilt,box,brass,j*.41,-.12,.72,.38,.24,.06);
  }
  part(fernLamp,round,beam,0,.1,0,.36,.14,.36);
  part(fernLamp,round,brass,0,.93,0,.055,1.7,.055);
  part(fernLamp,new THREE.CylinderGeometry(.29,.49,.61,10),new THREE.MeshBasicMaterial({color:0xffdf8c}),0,1.88,0,1,1,1);
  part(fernLamp,round,teal,0,1.61,0,.49,.09,.49);
  part(fernLamp,round,brass,0,2.18,0,.31,.06,.31);
  part(fernLamp,ball,brass,0,2.26,0,.08,.09,.08);

  part(teaTable,round,beam,0,.12,0,.38,.15,.38);
  part(teaTable,round,oak,0,.42,0,.13,.54,.13);
  part(teaTable,round,beam,0,.69,0,.57,.13,.57);
  part(teaTable,round,wood,0,.78,0,.58,.09,.58);
  part(teaTable,round,linen,0,.84,0,.23,.035,.23);
  part(teaTable,round,0x347fad,0,.98,0,.13,.25,.13);
  part(teaTable,round,beam,0,1.11,0,.106,.01,.106);
  part(teaTable,ball,0x347fad,.14,.98,0,.072,.078,.039);
  coralChair.rotation.y=-.4;
  const chair=(...args)=>part(coralChair,box,...args);
  for(const side of [-1,1]){
    for(const end of [-1,1])chair(beam,side*.51,.19,end*.46,.14,.34,.14);
    chair(0xab3b35,side*.61,.63,0,.24,.7,1.26);
    chair(coral,side*.61,1,0,.27,.15,1.32);
  }
  chair(0xab3b35,0,.4,0,1.25,.29,1.2);
  chair(coral,0,.64,.08,.99,.24,1.12);
  chair(coral,0,1.08,-.52,1.36,1.17,.3,0,-.12);
  chair(linen,0,1.09,-.13,.75,.66,.28,.15,-.23);
  for(const u of [-.15,.15])chair(teal,u,1.12,.025,.1,.64,.02,.15,-.23);

  const decor=createCabinDecor(room,part,box);
  for(const {parent,geo,mat,items} of batches.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
  }
  const embers=group(hearth,0,.41,.29);
  // Curved tongues of fire with smaller hot cores in front of the logs.
  const tongue=new THREE.ConeGeometry(1,2,7,4);
  const vertices=tongue.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const t=(vertices.getY(i)+1)/2,r=.76+.63*Math.sin(t*Math.PI);
    vertices.setX(i,vertices.getX(i)*r+.48*t*t);
    vertices.setZ(i,vertices.getZ(i)*r);
  }
  const flames=Array.from({length:12},(_,i)=>{
    const flame=new THREE.Mesh(tongue,new THREE.MeshBasicMaterial({color:[0xff5012,0xff9721,0xffde54][Math.floor(i/4)]}));
    embers.add(flame);return flame;
  });
  const glow=new THREE.PointLight(0xff8425,9,6);
  glow.position.set(0,.55,.78);embers.add(glow);
  const ambient=new THREE.HemisphereLight(0xffedce,0xc28e86,1.72);
  const sunbeam=new THREE.DirectionalLight(0xffedd0,2.2);
  sunbeam.position.set(-3,8,4);sunbeam.castShadow=true;
  Object.assign(sunbeam.shadow.camera,{left:-12,right:12,top:12,bottom:-12});
  sunbeam.shadow.normalBias=.025;sunbeam.shadow.mapSize.set(1024,1024);
  room.add(ambient,sunbeam);

  let indoors=false,entering=false,sleeping=false,lit=true;
  const waypoints=[];
  const action=$('cabinAction'),exit=$('leaveCabin'),position=walker.body.position;
  const plants=createCabinPlants(room,house,shore,floorSpot);
  const aquariums=createAquariums(room,floorSpot,walkInside,position);
  const chest=buildPlantChest(room,2.55,.09,4.45);
  chest.root.visible=false;
  const floorItems=[
    [bed,1.05,1.58],[hearth,1.44,.94],[teaTable,.57,.57],[coralChair,.88,.88],[fernLamp,.4,.4],
    [chest.root,chest.w,chest.d]
  ];
  // A pot needs only its round base, not the clearance used for walking paths.
  const potRadius=.44;
  function touchesPot(x,z,p,w,d){
    return sq(Math.max(0,Math.abs(x-p.x)-w))+sq(Math.max(0,Math.abs(z-p.z)-d))<sq(potRadius);
  }
  function potFits(x,z,index){
    if(Math.abs(x)<.82&&z>3.2||Math.hypot(x-position.x,z-position.z)<.8||
      Math.hypot(x+7.32,z-3.92)<.88||plants.blocked(x,z,false,.2,index))return false;
    for(const [item,w,d] of floorItems){
      if(item.visible&&touchesPot(x,z,item.position,w,d))return false;
    }
    for(const item of aquariumCatalog){
      const p=market.aquariumPlace(item);
      if(p&&touchesPot(x,z,p,item.w,item.d))return false;
    }
    return true;
  }
  function displacedBy(id,p,tank){
    if(!p||p.outdoor||p.display!=null)return false;
    return floorItems.some(([item,w,d])=>item===furniture[id]&&(tank?
      Math.abs(p.x-item.position.x)<w+tank.w&&Math.abs(p.z-item.position.z)<d+tank.d:
      touchesPot(p.x,p.z,item.position,w,d)));
  }
  function floorSpot(x,z,tank=null,potIndex=-1){
    if(Math.abs(x)>8.5||z< -5.6||z>5.85)return null;
    const w=tank?tank.w:potRadius,d=tank?tank.d:potRadius;
    const edge=8.18-w,back=-4.77+d,front=5.78-d;
    x=clamp(x,-edge,edge);z=clamp(z,back,front);
    const fits=(u,v)=>tank?clearFloor(u,v,0,tank):potFits(u,v,potIndex);
    if(fits(x,z))return {x,z};
    // Snap a near miss to the nearest free spot, never across the room.
    for(const radius of [.1,.2,.3,.45,.6,.75,.9]){
      for(let i=0;i<24;i++){
        const angle=i*Math.PI/12,u=x+radius*Math.cos(angle),v=z+radius*Math.sin(angle);
        if(Math.abs(u)<=edge&&v>=back&&v<=front&&fits(u,v))return {x:u,z:v};
      }
    }
    return null;
  }
  function clearFloor(u,v,margin=0,placing=null){
    const w=placing?placing.w:.34+margin,d=placing?placing.d:w;
    if(Math.abs(u)>8.18-w||v< -4.77+d||v>5.78-d)return false;
    const overlaps=(p,a,b)=>Math.abs(u-p.x)<a+w&&Math.abs(v-p.z)<b+d;
    for(const item of aquariumCatalog){
      const p=market.aquariumPlace(item);
      if(p&&item!==placing&&overlaps(p,item.w,item.d))return false;
    }
    if(placing&&(overlaps(position,.5,.5)||Math.abs(u)<w+.46&&v+d>3.5||
      market.plants.some(({place:p})=>p&&p.outdoor===false&&touchesPot(p.x,p.z,{x:u,z:v},w,d))))return false;
    for(const [item,a,b] of floorItems){
      if(item.visible&&overlaps(item.position,a,b))return false;
    }
    if(placing)return !overlaps({x:-7.32,z:3.92},.48,.48);
    return Math.hypot(u+7.32,v-3.92)>=.48+w&&!plants.blocked(u,v,false,margin);
  }
  const floor=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const bounds=new THREE.Box3(new THREE.Vector3(x-3,y,z-2.25),new THREE.Vector3(x+3,y+4.35,z+2.46));
  const hit=new THREE.Vector3();
  function atBackDoor(){
    return position.z<z-2.5&&Math.hypot(position.x-x-1.94,position.z-z+3.42)<1.8;
  }
  function nearDoor(){
    return !indoors&&!jump&&!lens&&!voyage&&!swim.active&&
      (atBackDoor()||position.z>z+2.5&&Math.hypot(position.x-x,position.z-doorZ)<2.1);
  }
  function approach(){
    if(nearDoor())return enter();
    stop();route=position.z<z?pathTo(x+1.94,z-3.42):pathTo(x,doorZ);entering=true;
  }
  function enter(){
    if(journal.open||!nearDoor())return;
    stop();indoors=true;
    frameRoom();
    for(const [id,model] of Object.entries(furniture))model.visible=market.hasItem(id);
    // Existing saves may have plants or aquariums beside the entrance.
    if(!chest.root.visible){
      const sites=[2.55,-2.55,5.1,-4.4,6.9].map(x=>({x,z:4.45}));
      for(let z=3.5;z>=-4;z-=.5)for(let x=7;x>=-7;x-=.5)sites.push({x,z});
      const spot=sites.find(p=>clearFloor(p.x,p.z,0,chest));
      if(spot)chest.root.position.set(spot.x,.09,spot.z);
      chest.root.visible=true;
    }
    aquariums.refresh();
    decor.enter();
    room.add(walker.body);walker.body.visible=true;position.set(0,.1,3.97);walker.body.rotation.y=Math.PI;
    document.body.classList.add('indoors');
    $('location-name').textContent='Fern Cabin';$('phase').textContent='Fern Falls';
    $('locations').disabled=$('weather').disabled=true;
    $('toast').hidden=true;canvas.focus({preventScroll:true});
  }
  function leave(back=false){
    if(!indoors||sleeping||journal.open)return;
    stop();indoors=false;
    decor.leave();
    scene.add(walker.body);
    const px=back?x+1.94:x,pz=back?z-3.42:doorZ+.42;
    position.set(px,shore.height(px,pz),pz);walker.body.rotation.y=back?Math.PI:0;
    document.body.classList.remove('indoors');
    $('location-name').textContent=homeBase.name;
    $('locations').disabled=$('weather').disabled=false;
    action.hidden=true;canvas.focus({preventScroll:true});
  }
  function use(what){
    if(!indoors||sleeping||journal.open)return;
    stop();
    if(what==='exit')return leave();
    if(what==='plants')return plants.open();
    if(aquariumCatalog.includes(what))return restoration.nursery(what);
    if(what==='fire'){lit=!lit;return}
    if(what==='bed')chooseSleep('Fern Cabin',sleep);
  }
  function sleep(wake){
    sleeping=true;
    decor.button.disabled=true;
    const bedside=position.clone();
    position.set(bed.position.x,.75,bed.position.z+.33);
    walker.body.rotation.set(-1.12,0,0);
    document.body.classList.add('sleeping');
    setTimeout(()=>{
      position.copy(bedside);walker.body.rotation.set(0,Math.PI/2,0);
      wake();sleeping=false;
      decor.button.disabled=false;
      document.body.classList.remove('sleeping');
    },1400);
  }
  function nearby(){
    if(Math.abs(position.x-bed.position.x)<2.12&&position.z< -1.3)return 'bed';
    if(Math.abs(position.x-hearth.position.x)<2.12&&position.z< -2.64)return 'fire';
    if(Math.abs(position.x)<1.23&&position.z>4.55)return 'exit';
    if(chest.near(position.x,position.z))return 'plants';
    return aquariums.nearby();
  }
  action.onclick=()=>use(nearby());
  exit.onclick=()=>leave();
  $('backDoor').onclick=()=>leave(true);
  function key(e){
    const k=e.key.toLowerCase();
    if(sleeping||journal.open)return;
    if(aquariums.placing){
      if(k==='escape')aquariums.cancel();
      else if(!e.repeat&&(k==='e'||k==='enter'))$('setPlant').click();
      return;
    }
    if(k==='escape')leave();
    else if(k==='e'&&!e.repeat)use(nearby());
    else if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
      e.preventDefault();waypoints.length=0;keys.add(k);
    }
  }
  function walkInside(u,v,what){
    if(!clearFloor(u,v,.12))return false;
    const path=pathTo(u,v,false,{from:position,passable:clearFloor,spacing:.23,limit:4800});
    if(!path.length)return false;
    path.at(-1).use=what;
    waypoints.push(...path);
    return true;
  }
  function pick(pointer,ray){
    if(journal.open)return true;
    if(plants.placing||aquariums.placing){
      if(indoors)ray.setFromCamera(pointer,indoorCamera);
      const placement=aquariums.placing?aquariums:plants;
      placement.preview(indoors?ray.ray.intersectPlane(floor,hit):view.pick(ray.ray));
      return true;
    }
    if(!indoors){
      if(!lens&&!jump&&!swim.active&&!aboard()&&house.visible&&ray.ray.intersectBox(bounds,hit)){
        approach();return true;
      }
      return false;
    }
    if(sleeping)return true;
    keys.clear();ray.setFromCamera(pointer,indoorCamera);
    if(chest.hit(ray.ray)){use('plants');return true}
    if(aquariums.pick(ray)||decor.pick(ray.ray))return true;
    if(ray.intersectObject(bed,true).length){
      if(!walkInside(-4.9,-3.21,'bed')&&!walkInside(-6.6,-1.56,'bed'))walkInside(-4.9,-4.21,'bed');
    }else if(ray.intersectObject(hearth,true).length){
      if(!walkInside(6.48,-3.24,'fire')&&!walkInside(5.32,-3.24,'fire'))walkInside(7.6,-3.24,'fire');
    }
    else if(ray.ray.intersectPlane(floor,hit)){
      if(Math.abs(hit.x)<1.22&&hit.z>4.65)walkInside(0,5.14,'exit');
      else walkInside(clamp(hit.x,-7.64,7.64),clamp(hit.z,-4.22,5.18));
    }
    return true;
  }
  function update(){
    house.visible=Math.abs(position.x-x)<65&&Math.abs(position.z-z)<65;
    if(!house.visible)return;
    for(const [i,puff] of smoke.entries()){
      puff.visible=lit;
      const f=(time*.34+i*.2)%1;
      puff.position.set(1.96+f*f*1.44,5.73+f*2.9,-.84+.22*Math.sin(time+4*f));
      puff.scale.setScalar(.14+f*.52);puff.material.opacity=.46*(1-f);
    }
    if(plants.placing||!nearDoor()){if(!route.length)entering=false;return}
    if((entering&&!route.length)||(!route.length&&!atBackDoor()&&inputZ()<-.1&&
      Math.abs(position.x-x)<.74&&position.z<doorZ-.25))enter();
  }
  function render(dt){
    const goal=waypoints[0];
    const dx=goal?goal.x-position.x:across(),dz=goal?goal.z-position.z:along();
    const dist=Math.hypot(dx,dz),step=Math.min(dist,dt*4.6);
    let moving=false;
    if(dist>.01){
      const u=position.x+dx*step/dist,v=position.z+dz*step/dist;
      if(clearFloor(u,position.z)&&position.x!==u){position.x=u;moving=true}
      if(clearFloor(position.x,v)&&position.z!==v){position.z=v;moving=true}
      if(!moving)waypoints.length=0;
      const turn=Math.atan2(dx,dz)-walker.body.rotation.y;
      walker.body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
      stride+=step*3.4;
    }
    if(goal&&dist<=.02){waypoints.shift();if(goal.use)use(goal.use)}
    if(!indoors)return;
    if(!goal&&position.z>=5.16&&Math.abs(position.x)<1.12&&along()>0)return leave();
    walker.pose(time,stride,moving);
    const what=nearby();
    action.hidden=!what||sleeping;
    const label=what==='bed'?'Sleep':what==='exit'?'Go outside':what==='plants'?'Plant chest':what?.name||(lit?'Put out fire':'Light fire');
    if(what&&action.lastElementChild.textContent!==label)action.lastElementChild.textContent=label;
    ambient.intensity=1.8-.76*sky.night;sunbeam.intensity=2.05-1.64*sky.night;
    pane.color.setHex(0x99e9ef).lerp(moonlight,sky.night);
    embers.visible=lit;
    glow.intensity=10+Math.sin(time*11)+.6*Math.sin(time*17);
    flames.forEach((flame,i)=>{
      const layer=Math.floor(i/4),side=i%4-1.5;
      const h=(.57-.093*Math.abs(side)+.11*Math.sin(time*8+i*4))*(1-.27*layer);
      flame.position.set(side*.28+.04*Math.sin(time*5+i),h,.21*layer);
      flame.scale.set(.23-.03*layer,h,.17);flame.rotation.z=.27*Math.sin(time*7+i);
    });
    if(innerWidth/innerHeight!==indoorCamera.right/indoorCamera.top)frameRoom();
    aquariums.update();
    renderer.render(room,indoorCamera);
  }
  const moonlight=new THREE.Color(0x344e87);
  function restore(saved){
    lit=saved.fire!==false;
    if(!saved.indoors)return;
    position.set(x,y,doorZ);
    enter();
    if(indoors&&clearFloor(saved.x,saved.z))position.set(saved.x,.1,saved.z);
  }
  return {get indoors(){return indoors},get lit(){return lit},restore,plants,aquariums,displacedBy,nearDoor,enter,approach,key,pick,update,render,cancel(){entering=false;waypoints.length=0}};
}
