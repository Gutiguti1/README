const outdoorCatalog=[
  {id:'bench',name:'Cedar bench',price:45,limit:6,w:2.4,d:.88,h:1.4,description:'A slatted seat for two.'},
  {id:'fence',name:'Picket fence',price:12,limit:24,w:2.5,d:.26,h:1.2,description:'One 2.5 m section. Join them end to end.'},
  {id:'lantern',name:'Path lantern',price:24,limit:10,w:.65,d:.65,h:2.4,description:'A warm light for the garden path.'}
];
function gardenIcon(id){
  const paths={
    bench:'M4 5h16v7H4zM4 9h16M2 15h20v2H2zM5 17v4m14-4v4',
    fence:'M4 21V5l2-2 2 2v16M16 21V5l2-2 2 2v16M2 10h20M2 16h20',
    lantern:'M5 8l7-5 7 5ZM7 8l1 8h8l1-8m-5 2v3m0 3v5M9 21h6'
  };
  return `<svg class="yardIcon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
}

function outdoorBounds(item,{x,z,turn}){
  return {x,z,w:(turn%2?item.d:item.w)/2,d:(turn%2?item.w:item.d)/2};
}
function createGarden(scene,shore){
  const models=[],catalog=new Map(outdoorCatalog.map(item=>[item.id,item]));
  const kits=()=>market.garden.kits;
  const collection=createCollection(scene);
  const ground=$('plotControls'),confirm=$('setPlant'),hint=$('plotText'),rotate=$('rotateGarden');
  let moving=null;
  const free=()=>!jump&&!swim.active&&!aboard()&&!voyage&&!lens&&!cabin.indoors&&!exploration.mode&&!camp.sleeping;
  const pad=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    transparent:true,opacity:.34,depthTest:false,depthWrite:false,side:THREE.DoubleSide
  }));
  pad.rotation.x=-Math.PI/2;pad.renderOrder=12;
  const border=new THREE.LineSegments(new THREE.EdgesGeometry(pad.geometry),
    new THREE.LineBasicMaterial({color:0xfff6b0,transparent:true,depthTest:false}));
  pad.add(border);border.renderOrder=13;
  const touch=(a,b,gap=0)=>Math.abs(a.x-b.x)<a.w+b.w+gap&&Math.abs(a.z-b.z)<a.d+b.d+gap;
  const contains=(a,x,z,r)=>Math.abs(a.x-x)<a.w+r&&Math.abs(a.z-z)<a.d+r;
  // Keep long hikes cheap: pathfinding only checks furnishings in the current cell.
  const cells=new Map(),cellKey=(x,z)=>Math.floor(x/8)+world.cols*Math.floor(z/8);
  function indexFurniture(){
    cells.clear();
    for(const m of models){
      const a=m?.area;
      if(!a)continue;
      const dx=a.w+1.3,dz=a.d+1.3;
      for(let x=Math.floor((a.x-dx)/8);x<=Math.floor((a.x+dx)/8);x++)
        for(let z=Math.floor((a.z-dz)/8);z<=Math.floor((a.z+dz)/8);z++){
          const key=x+world.cols*z;
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(m);
        }
    }
  }
  function blocked(x,z,margin=0){
    if(collection.blocked(x,z,margin))return true;
    const nearby=margin>1?models:cells.get(cellKey(x,z));
    if(!nearby)return false;
    for(const m of nearby){
      const a=m?.area;
      if(a&&contains(a,x,z,.3+margin))return true;
    }
    return false;
  }
  function model(i){
    if(!models[i]){
      const m=models[i]=buildGardenModel(kits()[i].id);
      scene.add(m.root);m.root.visible=false;
    }
    return models[i];
  }
  function put(m,p){
    m.root.position.set(p.x,shore.height(p.x,p.z),p.z);
    m.root.rotation.y=p.turn*Math.PI/2;
    m.root.visible=true;
  }
  function refresh(i){
    const kit=kits()[i];
    if(!kit.place&&!models[i])return;
    const m=model(i);
    m.area=kit.place?outdoorBounds(catalog.get(kit.id),kit.place):null;
    if(kit.place)put(m,kit.place);else m.root.visible=false;
  }
  kits().forEach((_,i)=>refresh(i));
  indexFurniture();
  function change(i,place){
    const next=kits().slice();next[i]={...next[i],place};
    if(!market.saveGarden({kits:next}))return false;
    refresh(i);indexFurniture();return true;
  }
  const canArrange=()=>free()&&!collection.inside()&&!visitors.onWalk&&!expedition.active;
  function location(i){
    const {x,z}=kits()[i].place;
    return `${regionAt(x,z).name} · ${Math.round(Math.hypot(x-player.x,z-player.z))} m`;
  }
  function inventoryRow({id,name},local){
    // Keep the original kit indices so moving one fence never moves its neighbors.
    const packed=[],placed=[];
    kits().forEach((kit,i)=>{
      if(kit.id===id)(kit.place?placed:packed).push(i);
    });
    const total=packed.length+placed.length;
    if(!total)return '';
    const first=packed[0]??placed[0];
    const count=total>1?` <b class="kitCount">${total}×</b>`:'';
    const status=packed.length?`${packed.length} packed`:'';
    const summary=total===1&&placed.length?location(first):
      [status,placed.length?`${placed.length} placed`:''].filter(Boolean).join(' · ');
    const choice=local&&placed.length&&total>1?`<select class="kitChoice" aria-label="Choose ${name.toLowerCase()}">
      ${packed.length?`<option value="${first}">Packed · ${packed.length}</option>`:''}
      ${placed.map((i,n)=>`<option value="${i}">${n+1}. ${location(i)}</option>`).join('')}</select>`:`<small>${summary}</small>`;
    return `<div data-kit="${id}">${gardenIcon(id)}<span>${name}${count}${choice}</span>
      <button class="storePot" data-pack="${first}" ${!local||packed.length?'hidden':''}>Pack</button>
      <button data-build="${first}" ${local?'':'disabled'}>${packed.length?'Place':'Move'}</button></div>`;
  }
  function inventory(){
    const local=canArrange();
    openPage(`<section class="marketPage"><div class="label">Backpack</div><h2 id="title">Inventory</h2>
      <div id="marketError" role="alert"></div>
      ${kits().length?`<p>${local?'Choose a clear, dry spot nearby. Rotate before placing.':
        'Finish your guided walk or go outdoors on foot to arrange furniture.'}</p>
        <div class="shopRows">${outdoorCatalog.map(item=>inventoryRow(item,local)).join('')}</div>`:
        '<p>Buy benches and decorations at Home → Outdoors in Fern Market.</p>'}
      <button class="plain" id="shopGarden">Visit Home booth</button>
      <button class="plain" id="backToKit">Back to Backpack</button></section>`);
    $('shopGarden').onclick=market.visitHome;
    $('backToKit').onclick=openKit;
    for(const select of journal.querySelectorAll('.kitChoice'))select.onchange=()=>{
      const row=select.closest('[data-kit]'),placed=!!kits()[+select.value].place;
      const pack=row.querySelector('[data-pack]'),build=row.querySelector('[data-build]');
      pack.dataset.pack=build.dataset.build=select.value;
      pack.hidden=!placed;
      build.textContent=placed?'Move':'Place';
    };
    for(const b of journal.querySelectorAll('[data-build]'))b.onclick=()=>begin(+b.dataset.build);
    for(const b of journal.querySelectorAll('[data-pack]'))b.onclick=()=>{
      if(canArrange()&&change(+b.dataset.pack,null))inventory();
    };
  }
  function invalid(a,i){
    if(!inBounds(a.x-a.w,a.z-a.d)||!inBounds(a.x+a.w,a.z+a.d))return 'Choose a spot inside the map';
    if(collection.reserved(a.x,a.z,a.w,a.d))return 'Leave the Botanical Collection and its path clear';
    if(contains(a,trailhead.x,trailhead.z,.85)||touch(a,{x:0,z:footbridge.z,w:footbridge.halfLength,d:footbridge.halfWidth},.4)||
      docks.some(p=>contains(a,p.x,p.z,1.6))||exploration.sites.some(p=>contains(a,p.x,p.z,1.25)))
      return 'Leave the trailhead, bridge and landings clear';
    if(touch(a,{...cabinSite,w:3.4,d:2.65},.35)||touch(a,{x:cabinSite.x+1.94,z:cabinSite.z-3.42,w:.85,d:.83})||
      touch(a,{x:cabinSite.x,z:-85,w:1.32,d:2.4})||touch(a,{x:11.12,z:-89.45,w:.8,d:.8}))
      return 'Leave the cabin, doors and paths clear';
    if(contains(a,player.x,player.z,.65))return 'Choose a spot away from your feet';
    if(models.some((m,j)=>i!==j&&m?.area&&touch(a,m.area,-.001)))return 'Leave space for the other furnishings';
    if(market.plants.some(({place:p})=>p?.outdoor&&contains(a,p.x+cabinSite.x,p.z+cabinSite.z,.5)))return 'Leave space around your plants';
    const y=shore.height(a.x,a.z);
    const nx=Math.ceil(a.w/.33),nz=Math.ceil(a.d/.33);
    for(let ix=-nx;ix<=nx;ix++)for(let iz=-nz;iz<=nz;iz++){
      const x=a.x+ix*a.w/nx,z=a.z+iz*a.d/nz,h=shore.height(x,z);
      if(landAt(x,z)!==landAt(player.x,player.z)||h<shore.water(x,z)+.06||caveClosed(x,z))
        return 'Choose dry land above the water';
      if(pierAt(x,z)||atMarket(x,z,1.5)||atRehab(x,z,1.45)||blockedTerrain(x,z,.3)||fixedStructure(x,z,.3))
        return 'Leave buildings and entrances clear';
      if(Math.abs(h-y)>.28||treeAt(x,z,.25)||rocksAt(x,z)?.some(b=>inside(b,x,z,.15))||
        camp.overlaps({x,z},.55)||photography.overlaps({x,z},.45))
        return 'Choose clear, level ground';
    }
    return '';
  }
  function preview({x,z}){
    const {item,i,turn}=moving;
    const p={x:Math.round(x*4)/4,z:Math.round(z*4)/4,turn},a=outdoorBounds(item,p);
    const issue=invalid(a,i);
    moving.place=p;confirm.disabled=!!issue;
    put(model(i),p);
    pad.scale.set(2*a.w,2*a.d,1);pad.position.copy(model(i).root.position);pad.position.y+=.08;
    pad.material.color.setHex(issue?0xf35e39:0xa6ed84);
    hint.textContent=issue||`${item.name} · Tap to reposition`;
  }
  function begin(i){
    if(!canArrange()){journal.close();toast('Arrange furniture outdoors on foot after your guided walk');return}
    const {id,place}=kits()[i],item=catalog.get(id);
    journal.close();stop();moving={i,item,turn:place?.turn||0};
    scene.add(pad);ground.hidden=rotate.hidden=false;
    document.body.classList.add('placing');
    if(place&&Math.hypot(place.x-player.x,place.z-player.z)<6)return preview(place);
    // Search around the explorer, starting just ahead in the current camera view.
    for(const r of [2.5,3.5,4.5,5.5])for(let n=0;n<16;n++){
      const angle=view.yaw+n*Math.PI/8;
      const p={x:Math.round((player.x-r*Math.sin(angle))*4)/4,
        z:Math.round((player.z-r*Math.cos(angle))*4)/4,turn:moving.turn};
      if(!invalid(outdoorBounds(item,p),i))return preview(p);
    }
    preview({x:player.x-2.5*view.sin,z:player.z-2.5*view.cos});
  }
  function cancel(){
    if(!moving)return;
    refresh(moving.i);moving=null;pad.removeFromParent();
    ground.hidden=rotate.hidden=true;document.body.classList.remove('placing');
  }
  rotate.onclick=()=>{if(moving){moving.turn=(moving.turn+1)%4;preview(moving.place)}};
  $('cancelPlant').addEventListener('click',cancel);
  confirm.addEventListener('click',()=>{
    if(!moving||confirm.disabled)return;
    const {i,item,place}=moving;
    if(!canArrange())return cancel();
    if(invalid(outdoorBounds(item,place),i))return preview(place);
    if(!change(i,place)){hint.textContent='Could not save the placement';return}
    cancel();toast(`${item.name} placed`);
  });
  function key(e){
    e.preventDefault();
    if(e.repeat)return;
    if(e.key==='Escape')cancel();
    if(e.key.toLowerCase()==='r')rotate.click();
    if(['enter','e'].includes(e.key.toLowerCase()))confirm.click();
  }
  function nearestItem(){
    if(!canArrange()||moving)return -1;
    let closest=-1,best=1.35;
    for(let i=0;i<models.length;i++){
      const a=models[i]?.area;
      if(!a)continue;
      // Measure from the edge so either end of a bench or fence is usable.
      const distance=Math.hypot(Math.max(0,Math.abs(player.x-a.x)-a.w),Math.max(0,Math.abs(player.z-a.z)-a.d));
      if(distance<best){best=distance;closest=i}
    }
    return closest;
  }
  function highlight(i){
    const {root,area:a}=models[i];
    // Each furnishing has its own batched material. Draw one selected frame
    // before the dialog pauses the scene, then restore the normal materials.
    const material=root.children.find(m=>m.isInstancedMesh).material;
    const previous=material.emissive.getHex();
    material.emissive.setHex(0xffae38);
    pad.position.set(a.x,root.position.y+.07,a.z);
    pad.scale.set(2*a.w+.28,2*a.d+.28,1);
    pad.material.color.setHex(0xffda65);
    scene.add(pad);
    try{sea.render(time,sky)}
    finally{material.emissive.setHex(previous);pad.removeFromParent()}
  }
  function selectItem(i){
    const {id,place}=kits()[i],item=catalog.get(id);
    const [,screenY]=screenPoint(place.x,models[i].root.position.y+item.h/2,place.z);
    highlight(i);
    openPage(`<section class="furnitureActions${screenY>innerHeight*.65?' above':''}">
      <h2 id="title">${gardenIcon(id)}${item.name}</h2>
      <div class="furnitureButtons">
        <button id="moveItem">Move</button>
        <button id="turnItem">Rotate</button>
        <button id="pickUpItem">Pick Up</button>
      </div>
      <div id="marketError" role="alert"></div></section>`);
    $('moveItem').onclick=()=>begin(i);
    $('turnItem').onclick=()=>{
      const next={...place,turn:(place.turn+1)%4};
      const issue=invalid(outdoorBounds(item,next),i);
      if(issue){$('marketError').textContent=issue;return}
      if(change(i,next))journal.close();
    };
    $('pickUpItem').onclick=()=>{
      if(!change(i,null))return;
      journal.close();toast(`${item.name} packed · Backpack → Inventory`);
    };
  }
  const bounds=new THREE.Box3(),hit=new THREE.Vector3();
  function pickItem(ray){
    if(!canArrange()||moving)return false;
    let closest=-1,best=Infinity;
    for(let i=0;i<models.length;i++){
      const m=models[i],a=m?.area;
      if(!a||!m.root.visible)continue;
      const y=m.root.position.y;
      bounds.min.set(a.x-a.w,y,a.z-a.d);
      bounds.max.set(a.x+a.w,y+catalog.get(kits()[i].id).h,a.z+a.d);
      if(!ray.intersectBox(bounds,hit))continue;
      const distance=hit.distanceToSquared(ray.origin);
      if(distance<best){best=distance;closest=i}
    }
    if(closest<0)return false;
    selectItem(closest);return true;
  }
  function interact(){
    const i=nearestItem();
    if(i<0)return collection.visit();
    selectItem(i);
  }
  function pick(ray){
    if(moving){preview(view.pick(ray));return true}
    return free()&&collection.pick(ray);
  }
  function update(dt){
    collection.update(dt,free());
    for(const [i,m] of models.entries()){
      if(!m)continue;
      const p=m.root.position;
      m.root.visible=moving?.i===i||!!m.area&&Math.abs(player.x-p.x)<65&&Math.abs(player.z-p.z)<65;
      if(m.root.visible&&p.z>=frontier)p.y=shore.height(p.x,p.z);
    }
  }
  return {update,blocked,pick,pickItem,key,inventory,inside:collection.inside,visit:collection.visit,interact,
    refreshDisplays:collection.refresh,reserved:collection.reserved,
    get placing(){return !!moving},
    get interior(){return collection.inside()&&!exploration.mode?collectionSite:null},
    get prompt(){
      const i=nearestItem();
      if(i>=0)return catalog.get(kits()[i].id).name;
      return free()?collection.prompt:'';
    }};
}
