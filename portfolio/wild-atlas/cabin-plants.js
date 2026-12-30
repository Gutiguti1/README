const plantCatalog=[
  {id:'fern',name:'Sword fern',price:15,description:'Arching fronds in a clay pot.',pot:0xc45e36},
  {id:'cactus',name:'Prickly pear',price:20,description:'A small cactus with coral blooms.',pot:0xe6a237},
  {id:'sunflower',name:'Sunflowers',price:25,description:'Golden flowers in blue ceramic.',pot:0x3079a4},
  {id:'lavender',name:'Lavender',price:30,description:'Violet flower spikes in ivory stoneware.',pot:0xf1d7ad},
  {id:'tulip',name:'Red tulips',price:30,description:'A bright cluster of scarlet cups.',pot:0x388784},
  {id:'daisy',name:'Oxeye daisies',price:35,description:'White petals with golden centers.',pot:0xc48055},
  {id:'palm',name:'Parlor palm',price:40,description:'Tall, sweeping leaves in a woven basket.',pot:0xc68f46},
  {id:'pine',name:'Little spruce',price:45,description:'Tiers of evergreen needles.',pot:0xa04932},
  {id:'orange',name:'Dwarf orange tree',price:55,description:'A little fruit tree in a sea-green pot.',pot:0x257a6c},
  {id:'cherry',name:'Flowering cherry',price:65,description:'A spreading crown of pink blossoms.',pot:0x456697}
];

// Bake each variety once. Wild plants, thumbnails and placed pots all
// use the same vertex-colored geometry, regardless of how many copies are bought.
const plantModels=new Map();
function plantModel(kind){
  if(plantModels.has(kind.id))return plantModels.get(kind.id).clone();
  const vertices=[],colors=[],matrix=new THREE.Object3D(),v=new THREE.Vector3(),tint=new THREE.Color();
  const pot=new THREE.CylinderGeometry(1,.74,1,12);
  function piece(geo,color,x,y,z,w,h,d,tilt=0,turn=0){
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);
    matrix.rotation.set(0,turn,tilt,'YXZ');matrix.updateMatrix();
    tint.setHex(color);
    const p=geo.attributes.position;
    for(let i=0;i<(geo.index?.count??p.count);i++){
      v.fromBufferAttribute(p,geo.index?geo.index.getX(i):i).applyMatrix4(matrix.matrix);
      vertices.push(v.x,v.y,v.z);colors.push(tint.r,tint.g,tint.b);
    }
  }
  const leaf=(...args)=>piece(gem,...args);
  const {id}=kind,green=0x326c44,lime=0x80ac42;
  piece(pot,kind.pot,0,.27,0,.41,.54,.41);
  piece(cylinder,kind.pot,0,.52,0,.44,.1,.44);
  piece(cylinder,0xffdf98,0,.43,0,.39,.045,.39);
  piece(cylinder,0x593d2a,0,.57,0,.38,.025,.38);
  const potVertices=vertices.length/3;
  if(id==='cactus'){
    leaf(0x418456,0,.93,0,.26,.52,.17);
    for(const s of [-1,1]){
      leaf(0x679d49,s*.26,1.07+s*.15,0,.18,.32,.14,-s*.6);
      leaf(0xeb4962,s*.38,1.36+s*.15,0,.105,.094,.1);
    }
  }else if(id==='pine'){
    piece(cylinder,0x854525,0,1,0,.084,1,.084);
    const cone=new THREE.ConeGeometry(1,1,9);
    for(let j=0;j<4;j++){
      const r=.73-.13*j;
      piece(cone,[0x1d5945,0x2b7755,0x3e9363,0x66a86e][j],0,1.29+j*.38,0,r,1.05,r);
    }
  }else if(id==='orange'||id==='cherry'){
    const pink=id==='cherry';
    piece(cylinder,0x83482b,0,1.05,0,.075,1,.075);
    leaf(pink?0xe27b97:green,0,1.67,0,.69,.68,.64);
    for(let i=0;i<9;i++){
      const angle=i*2.4,x=Math.sin(angle),z=Math.cos(angle),y=1.66+.25*Math.sin(i*4);
      leaf(pink?(i%2?0xffbed2:0xfa8fbc):(i%2?0x599436:0x438442),x*.44,y,z*.44,.35,.38,.35);
      leaf(pink?0xffe8ec:0xff8d1d,x*.73,y-.04,z*.73,.113,.121,.113);
    }
  }else if(['sunflower','tulip','daisy'].includes(id)){
    const white=id==='daisy';
    for(let i=-1;i<=1;i++){
      const h=(i===0?1.94:1.48+i*.13)-(id==='sunflower'?0:.27),x=i*.31;
      piece(cylinder,green,x,(h+.5)/2,0,.032,h-.5,.032);
      leaf(lime,x+.09,.95+i*.14,0,.105,.28,.11,-.88);
      if(id==='tulip'){
        for(let k=-1;k<=1;k++)leaf(k?0xd72444:0xff6443,x+k*.084,h,.08,.113,.247,.132,-k*.33);
        continue;
      }
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5;
        leaf(white?0xfffbef:j%2?0xffb414:0xffdc40,x+Math.sin(a)*.18,h+Math.cos(a)*.18,.08,.086,.151,.06,-a);
      }
      leaf(white?0xffb814:0x753e27,x,h,.145,.146,.146,.082);
    }
  }else{
    const palm=id==='palm',base=palm?1.36:.58;
    if(palm)piece(cylinder,0x986535,0,.99,0,.091,.88,.091);
    for(let i=0;i<15;i++){
      const a=i*2.4,c=Math.cos(a),s=-Math.sin(a),tilt=.27+(i%5)*.31;
      const r=(palm?.56:.42)*Math.sin(tilt),h=(palm?.62:.49)*Math.cos(tilt);
      leaf([green,lime,0x388254][i%3],c*r,base+h,s*r,.105,palm?.69:.5,.165,-tilt,a);
      if(id==='lavender'){
        const y=1.02+.22*Math.sin(i*2);
        piece(cylinder,green,c*.24,y-.17,s*.24,.018,.72,.018);
        leaf(i%2?0xb589d0:0x8863bd,c*.24,y+.22,s*.24,.075,.24,.075);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  geo.userData.potVertices=potVertices;
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));
  mesh.castShadow=mesh.receiveShadow=true;
  plantModels.set(id,mesh);
  return mesh.clone();
}

const unpottedModels=new Map();
function unpottedPlant(kind){
  if(!unpottedModels.has(kind.id)){
    const plant=plantModel(kind);
    plant.geometry=plant.geometry.clone();
    plant.geometry.setDrawRange(plant.geometry.userData.potVertices,Infinity);
    unpottedModels.set(kind.id,plant);
  }
  return unpottedModels.get(kind.id).clone();
}

function plantImage(kind,cutting=false){
  const key=cutting?'cuttingImage':'image';
  if(kind[key])return kind[key];
  const plant=cutting?unpottedPlant(kind):plantModel(kind);
  const studio=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1.42,1.42,1.42,-1.42,.1,10);
  cam.position.set(1,2.5,5);cam.lookAt(0,1.16,0);
  if(cutting){
    // Frame only the visible stems and leaves, without the pot's empty space.
    const bounds=new THREE.Box3(),point=new THREE.Vector3(),geo=plant.geometry;
    for(let i=geo.drawRange.start;i<geo.attributes.position.count;i++)
      bounds.expandByPoint(point.fromBufferAttribute(geo.attributes.position,i));
    const size=bounds.getSize(new THREE.Vector3());
    bounds.getCenter(plant.position).negate();
    plant.position.y+=1.16;
    cam.zoom=2.36/Math.max(size.x,size.y,size.z);
    cam.updateProjectionMatrix();
  }
  const sun=new THREE.DirectionalLight(0xfff2d2,2.3);
  sun.position.set(2,4,3);studio.add(plant,sun,new THREE.HemisphereLight(0xffffff,0xfad6aa,1.8));
  const size=144,target=new THREE.WebGLRenderTarget(size,size,{colorSpace:THREE.SRGBColorSpace});
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=canvas.height=size;
  const pixels=new Uint8Array(size*size*4),data=ctx.createImageData(size,size);
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(target);renderer.render(studio,cam);
  renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
  renderer.setRenderTarget(previous);target.dispose();
  for(let i=0;i<size;i++)data.data.set(pixels.subarray(i*size*4,(i+1)*size*4),(size-i-1)*size*4);
  ctx.putImageData(data,0,0);
  return kind[key]=canvas.toDataURL();
}

// Both buildings use the same cedar chest, with a sprout inlaid in its lid.
function buildPlantChest(parent,x,y,z){
  const root=group(parent,x,y,z),parts=new THREE.Group(),box=new THREE.BoxGeometry();
  const board=(...args)=>shape(parts,box,...args);
  const wood=0xbb6b34,edge=0x663922,green=0x146055,gold=0xffbf48;
  board(edge,0,.46,0,1.84,.85,1.02);
  for(let i=0;i<3;i++)board(i===1?0xdb8c46:wood,0,.26+i*.21,0,1.88,.19,1.05);
  board(edge,0,.89,0,1.99,.17,1.15);
  board(green,0,1,0,1.94,.13,1.1);
  for(const side of [-1,1]){
    board(edge,.72*side,.45,0,.16,.87,1.09);
    board(gold,.72*side,.98,0,.14,.21,1.14);
    board(gold,.72*side,.24,.56,.09,.09,.04);
    board(gold,.96*side,.54,0,.08,.13,.46);
    shape(parts,gem,side===1?0xe6fa96:0xb0de69,.19*side,1.09,-.09,.25,.046,.13).rotation.y=side*.56;
  }
  board(0xe6fa96,0,1.09,.18,.064,.046,.34);
  board(gold,0,.79,.59,.3,.37,.1);
  board(edge,0,.76,.65,.08,.14,.025);
  batchScenery(parts,root,false);
  const localBounds=new THREE.Box3(new THREE.Vector3(-1,0,-.58),new THREE.Vector3(1,1.14,.66));
  const bounds=new THREE.Box3();
  function hit(ray){
    root.updateWorldMatrix(true,false);
    return ray.intersectsBox(bounds.copy(localBounds).applyMatrix4(root.matrixWorld));
  }
  function near(u,v){
    return Math.abs(u-root.position.x)<1.9&&Math.abs(v-root.position.z)<1.65;
  }
  return {root,hit,near,w:1,d:.6};
}

// Stack only in the menu. Each specimen keeps its source, placement and save index.
function plantStacks(items){
  const stacks=new Map();
  for(const item of items){
    const id=item.p.id;
    if(!stacks.has(id))stacks.set(id,[]);
    stacks.get(id).push(item);
  }
  return [...stacks.values()];
}
function plantSource(p){
  return p.region?habitats.find(r=>r.id===p.region)?.name||'Wild cutting':'House plant';
}
function plantCount(n){
  return n>1?` <b class="plantCount">${n}×</b>`:'';
}
function plantChoice(stack,name){
  const choices=new Map();
  for(const {p,i} of stack){
    const spot=p.place;
    let label=plantSource(p);
    if(spot?.display!=null)label=`Display ${spot.display+1}`;
    else if(spot){
      label=spot.outdoor?'Porch':'Fern Cabin';
      if(stack.length>1)label+=` · ${spot.x<0?'Left':'Right'}, ${spot.z<0?'back':'front'}`;
    }
    // Copies from the same source are interchangeable until placed.
    if(!spot&&[...choices.values()].includes(label))continue;
    choices.set(i,label);
  }
  if(choices.size===1)return `<small>${choices.values().next().value}</small>`;
  return `<select class="plantChoice" aria-label="Choose which ${name} to use">${[...choices].map(([i,label])=>
    `<option value="${i}">${label}</option>`).join('')}</select>`;
}
function plantIndex(button){
  const row=button.parentElement;
  return +(row.querySelector('.plantChoice')?.value??row.dataset.plantIndex);
}

// The backpack travels with the player. Storage and displays belong to one building.
function plantInventory(site,requested){
  const plants=market.plants,sections={Backpack:[],Storage:[],'On display':[]};
  const collection=site==='collection';
  plants.forEach((p,i)=>{
    if(!p.carried&&p.home!==site)return;
    sections[p.carried?'Backpack':p.place?'On display':'Storage'].push({p,i});
  });
  const tab=requested??Object.keys(sections).find(key=>sections[key].length)??'Backpack';
  const tabs=`<div class="garmentTabs plantTabs" role="group" aria-label="Plant inventory">${Object.entries(sections).map(([key,items])=>
    `<button data-section="${key}" aria-pressed="${key===tab}">${key} <span>${items.length}</span></button>`).join('')}</div>`;
  const empty={
    Backpack:'No plants in your backpack. Collect a cutting in the wild or pack a plant from storage or display.',
    Storage:collection?'Store a cutting here or bring a plant from Fern Cabin.':'Store a cutting here or buy a house plant at Fern Market.',
    'On display':collection?'No plants on display in the collection.':'No plants on display in the cabin or on the porch.'
  };
  function rows(items,{direct=false,full=false,outdoor=false}={}){
    return `<div class="shopRows">${plantStacks(items).map(stack=>{
      const {p,i}=stack[0];
      const t=plantCatalog.find(k=>k.id===p.id);
      const action=direct?(p.place?'Move here':'Place here'):p.place?'Move':outdoor?'Place':'Display';
      return `<div data-plant-index="${i}"><img class="specimen" alt="" src="${plantImage(t,!!p.region&&(collection||!p.place))}">
        <span>${t.name}${plantCount(stack.length)}${plantChoice(stack,t.name)}</span>
        ${!p.carried&&!direct?`<button class="storePot" data-pack-plant="${i}">Pack</button>`:''}
        ${p.carried||p.place&&!direct?`<button class="storePot" data-store="${i}">Store</button>`:''}
        <button ${collection?'data-exhibit':'data-plant'}="${i}" ${full?'disabled':''}>${action}</button></div>`;
    }).join('')}</div>`;
  }
  function bind(reopen){
    for(const b of journal.querySelectorAll('[data-section]'))b.onclick=()=>reopen(b.dataset.section);
    for(const select of journal.querySelectorAll('.plantChoice'))select.onchange=()=>{
      const p=plants[+select.value],t=plantCatalog.find(k=>k.id===p.id);
      select.closest('[data-plant-index]').querySelector('img').src=plantImage(t,!!p.region&&(collection||!p.place));
    };
    for(const b of journal.querySelectorAll('[data-store],[data-pack-plant]'))b.onclick=()=>{
      const pack=b.hasAttribute('data-pack-plant'),i=plantIndex(b);
      if(!b.isConnected||plants!==market.plants||!market.placePlant(i,null,pack))return;
      if(!collection&&plants[i].place)cabin.plants.refresh();
      const name=plantCatalog.find(t=>t.id===plants[i].id).name;
      reopen(tab,pack?`${name} packed · Backpack → Plants`:`${name} moved to Storage`,pack);
    };
  }
  return {sections,tab,tabs,rows,empty:empty[tab],bind};
}

function createCabinPlants(room,house,shore,floorSpot){
  const inside=group(room),outside=group(house);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.52,.61,36),
    new THREE.MeshBasicMaterial({color:0xfffbca,depthTest:false,transparent:true,opacity:.95}));
  ring.rotation.x=-Math.PI/2;ring.renderOrder=10;
  const kindOf=p=>plantCatalog.find(k=>k.id===p.id);
  const controls=$('plotControls'),confirm=$('setPlant');
  let moving=null;
  function position(model,place){
    const {x,z,outdoor}=place;
    (outdoor?outside:inside).add(model);
    const y=outdoor?shore.height(cabinSite.x+x,cabinSite.z+z)-cabinSite.y:.09;
    model.position.set(x,y,z);
  }
  function refresh(){
    inside.clear();outside.clear();
    market.plants.forEach((p,i)=>{
      if(!p.place||p.place.display!=null)return;
      const mesh=plantModel(kindOf(p));mesh.userData.pot=i;
      position(mesh,p.place);
    });
  }
  function blocked(x,z,outdoor=false,margin=0,except=-1){
    if(outdoor){
      x-=cabinSite.x;z-=cabinSite.z;
      if(x< -6||x>12||z< -14||z>9)return false;
    }
    return market.plants.some(({place:p},i)=>i!==except&&p&&p.outdoor===outdoor&&
      sq(x-p.x)+sq(z-p.z)<sq(.68+margin));
  }
  function open(){
    showPlants();
  }
  function showPlants(requested,receipt=''){
    const outdoor=!cabin.indoors;
    if(outdoor&&!atPorch())return;
    const menu=plantInventory('cabin',requested);
    const items=menu.sections[menu.tab];
    const where=outdoor?'on the porch':'inside Fern Cabin';
    openPage(`<section class="marketPage collectionPage"><div class="label">${outdoor?'Cabin porch':'Fern Cabin'}</div>
      <h2 id="title">Plants</h2>
      ${outdoor?'':`<div class="garmentTabs decorTabs"><button id="toWalls">Wall decor</button><button aria-pressed="true">Plants</button><button id="toAquariums">Aquariums</button></div>`}
      ${menu.tabs}
      <div id="marketError" role="alert"></div>
      ${receipt?`<div class="receipt" role="status">${receipt}</div>`:''}
      <p>${!items.length?menu.empty:menu.tab==='Backpack'?`Store a plant at home or display it ${where}.`:
        menu.tab==='Storage'?`Display a plant ${where} or pack it to take it with you.`:
        'Store plants at home or pack them to carry to the Botanical Collection.'}</p>
      ${menu.rows(items,{outdoor})}
      ${outdoor?'<button class="plain" id="backToKit">Back to Backpack</button>':''}</section>`);
    menu.bind(showPlants);
    if(outdoor)$('backToKit').onclick=openKit;
    else{
      $('toWalls').onclick=()=>$('wallPhotos').click();
      $('toAquariums').onclick=cabin.aquariums.open;
    }
    for(const b of journal.querySelectorAll('[data-plant]'))b.onclick=()=>arrange(plantIndex(b));
  }
  function arrange(index){
    const outdoor=!cabin.indoors,kind=kindOf(market.plants[index]);
    moving={index,outdoor,model:plantModel(kind)};
    for(const root of [inside,outside])for(const mesh of root.children)
      if(mesh.userData.pot===index)mesh.visible=false;
    journal.close();document.body.classList.add('placing');
    controls.hidden=false;confirm.disabled=true;
    $('plotText').textContent=outdoor?'Tap beside the porch':'Tap anywhere on the cabin floor';
  }
  function preview(point){
    if(!moving)return;
    const {outdoor,index,model}=moving;
    const x=point.x-(outdoor?cabinSite.x:0),z=point.z-(outdoor?cabinSite.z:0);
    if(outdoor){
      const u=x+cabinSite.x,v=z+cabinSite.z;
      const clear=Math.abs(x)<=4.6&&z>=-1.9&&z<=7.6&&Math.abs(x)>1.64&&
        !blockedTerrain(u,v,.48)&&!treeAt(u,v,.45)&&!rocksAt(u,v)?.some(b=>insideRock(b,u,v))&&
        shore.height(u,v)>shore.water(u,v)+.15;
      moving.place=clear&&!garden.reserved(u,v,.5)&&!garden.blocked(u,v,.2)&&Math.hypot(player.x-u,player.z-v)>1&&!blocked(u,v,true,.55,index)?{x,z,outdoor}:null;
    }else{
      const spot=floorSpot(x,z,null,index);
      moving.place=spot?{...spot,outdoor}:null;
    }
    confirm.disabled=!moving.place;
    if(!moving.place){
      ring.removeFromParent();model.removeFromParent();
      $('plotText').textContent=outdoor?'Choose clear porch space':'Tap an open spot on the cabin floor';
      return;
    }
    position(model,moving.place);
    model.parent.add(ring);ring.position.copy(model.position);ring.position.y+=.04;
    $('plotText').textContent=`${kindOf(market.plants[index]).name} · Tap to reposition`;
  }
  function insideRock(b,x,z){return sq(b.x-x)+sq(b.z-z)<sq(b.r+.42)}
  function cancel(){
    if(!moving)return;
    moving=null;controls.hidden=true;document.body.classList.remove('placing');
    refresh();
  }
  confirm.onclick=()=>{
    if(!moving?.place)return;
    if(market.placePlant(moving.index,moving.place)){cancel();toast('Plant placed')}
    else $('plotText').textContent='Could not save. Free some storage and try again.';
  };
  $('cancelPlant').onclick=cancel;
  function atPorch(){
    return !lens&&!jump&&!swim.active&&!voyage&&!camp.sleeping&&
      Math.abs(player.x-cabinSite.x)<6&&player.z>=cabinSite.z-1.9&&player.z<cabinSite.z+9;
  }
  return {open,arrange,atPorch,refresh,blocked,preview,cancel,get placing(){return !!moving}};
}
