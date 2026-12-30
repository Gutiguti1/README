function aquariumIcon(capacity){
  const w=16*capacity;
  return `<svg width="54" height="42" viewBox="-27 0 54 42" aria-hidden="true">
    <rect x="${-w/2}" y="7" width="${w}" height="25" fill="#84dccc"/>
    <rect x="${-w/2}" y="30" width="${w}" height="8" rx="1" fill="#9f5e38"/>
    ${Array.from({length:capacity},(_,i)=>`<g transform="translate(${16*i-w/2},0)">
      <rect x=".7" y="6" width="14.6" height="24" fill="none" stroke="#164c4d" stroke-width="1.5"/>
      <path d="M6 29v-7m0 4-3-3m3 4 4-4" stroke="#d24f35" stroke-width="2" stroke-linecap="round"/>
      <path d="M4 13l4 3-4 3z" fill="#ff8325"/><ellipse cx="9" cy="16" rx="4" ry="2.5" fill="#ff8325"/>
      <circle cx="11" cy="15.6" r=".8" fill="#163934"/><circle cx="12" cy="11" r="1" fill="white"/>
      <path d="M6 34h4" stroke="#ffde92" stroke-width="1.5"/></g>`).join('')}
  </svg>`;
}

function createAquariums(room,floorSpot,walkInside,position){
  const models=new Map(),controls=$('plotControls'),confirm=$('setPlant'),hint=$('plotText');
  let moving=null;
  function refresh(){
    for(const item of aquariumCatalog){
      const place=market.aquariumPlace(item);
      if(!place&&!models.has(item))continue;
      if(!models.has(item))models.set(item,buildNursery(room,item));
      const {root}=models.get(item);
      root.visible=!!place;
      if(place)root.position.set(place.x,.09,place.z);
    }
  }
  function open(){
    if(!cabin.indoors)return;
    const owned=aquariumCatalog.filter(item=>market.hasItem(item.id));
    openPage(`<section class="marketPage"><div class="label">Fern Cabin</div><h2 id="title">Aquariums</h2>
      <div class="garmentTabs decorTabs"><button id="toWalls">Wall decor</button><button id="toPlants">Plants</button>
        <button aria-pressed="true">Aquariums</button></div>
      <div id="marketError" role="alert"></div>
      <p>${owned.length?'Place an aquarium on open floor, then tap it to grow coral. Moving it keeps your corals safe.':'Buy an aquarium at the Home booth in Fern Market.'}</p>
      <div class="shopRows">${owned.map((item,i)=>{
        const placed=market.aquariumPlace(item);
        return `<div>${aquariumIcon(item.capacity)}<span>${item.name}<small>${placed?'In cabin':'In storage'} · ${item.description}</small></span>
          <button data-arrange="${i}">${placed?'Move':'Place'}</button></div>`;
      }).join('')}</div><small>Coral fragments are available at the Conservation Center.</small></section>`);
    $('toWalls').onclick=()=>$('wallPhotos').click();
    $('toPlants').onclick=cabin.plants.open;
    for(const b of journal.querySelectorAll('[data-arrange]'))b.onclick=()=>arrange(owned[+b.dataset.arrange]);
  }
  function arrange(item){
    if(!cabin.indoors||!market.hasItem(item.id))return;
    if(!models.has(item))models.set(item,buildNursery(room,item));
    moving={item,root:models.get(item).root};
    journal.close();document.body.classList.add('placing');
    controls.hidden=false;confirm.disabled=true;
    hint.textContent=`${item.name} · Tap anywhere on the cabin floor`;
  }
  function preview({x,z}){
    const {item,root}=moving;
    moving.place=floorSpot(x,z,item);
    confirm.disabled=!moving.place;
    root.visible=!!moving.place;
    if(moving.place)root.position.set(moving.place.x,.09,moving.place.z);
    hint.textContent=moving.place?`${item.name} · Tap to reposition`:'Tap a spot with room for the aquarium';
  }
  function cancel(){
    if(!moving)return;
    moving=null;controls.hidden=true;document.body.classList.remove('placing');refresh();
  }
  confirm.addEventListener('click',()=>{
    if(!moving?.place)return;
    if(market.placeAquarium(moving.item,moving.place)){cancel();toast('Aquarium placed')}
    else hint.textContent='Could not save. Free some storage and try again.';
  });
  $('cancelPlant').addEventListener('click',cancel);
  function closeTo(item){
    const p=market.aquariumPlace(item);
    return p&&Math.abs(position.x-p.x)<item.w+1.1&&Math.abs(position.z-p.z)<item.d+1.2;
  }
  function pick(ray){
    const hit=ray.intersectObjects([...models.values()].filter(m=>m.root.visible).map(m=>m.root),true)[0];
    if(!hit)return false;
    let root=hit.object;
    while(root.parent!==room)root=root.parent;
    const item=[...models].find(([,m])=>m.root===root)[0];
    if(closeTo(item))restoration.nursery(item);
    else{
      const {x,z}=root.position;
      // Look for walkable approaches even if the long side is against a wall.
      const offsets=[[0,1.55],[item.w+.8,0],[-item.w-.8,0],[0,-1.55]];
      for(const s of [-1,1])offsets.push([s*item.w,1.55],[s*item.w,-1.55]);
      if(!offsets.some(([u,v])=>walkInside(x+u,z+v,item)))toast('Move the aquarium to leave more room around it.');
    }
    return true;
  }
  function update(){
    for(const model of models.values())if(model.root.visible)model.update();
  }
  return {open,arrange,refresh,pick,update,preview,cancel,nearby:()=>aquariumCatalog.find(closeTo),get placing(){return !!moving}};
}
