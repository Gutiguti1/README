// One layout drives the exhibit furniture, saved display numbers and hit testing.
const displayTables=[2.15,-2.15].flatMap(z=>[-4,4].map(x=>({x,z})));
const displaySpots=displayTables.flatMap(table=>[.6,-.6].flatMap(row=>
  [-1.5,0,1.5].map(offset=>({table,x:table.x+offset,z:table.z+row}))));
// Keep saved display IDs stable, but draw the plan from the back wall to the entrance.
const planOrder=(a,b)=>a.z-b.z||a.x-b.x;
const displayPlan=[...displayTables].sort(planOrder).map(table=>
  displaySpots.filter(s=>s.table===table).sort(planOrder).map(s=>displaySpots.indexOf(s)));

function collectionReserved(u,v,rx=0,rz=rx){
  const {x,z,w,d}=collectionSite;
  return Math.abs(u-x)<w+.5+rx&&Math.abs(v-z)<d+.5+rz||
    Math.abs(u-x)<1.6+rx&&Math.abs(v-z-d-2)<2.2+rz;
}

function createCollection(scene){
  const {x,y,z,w,d}=collectionSite;
  const {scale,heightScale}=collectionPlan;
  const {root,shell,door,cutaway}=buildGardenModel('collection');
  root.position.set(x,y,z);scene.add(root);
  const chest=buildPlantChest(root,0,.18,-collectionPlan.d+1);
  const exhibits=group(root);
  const inside=(u=player.x,v=player.z)=>atCollection(u,v);
  const byDoor=()=>Math.abs(player.x-x)<1.65&&Math.abs(player.z-z-d)<2.3;
  function blocked(u,v,r){
    if(!atCollection(u,v,r+.32))return false;
    const a=Math.abs(u-x),b=v-z;
    if(a>w-.32-r||b< -d+.32+r||b>d-.32-r&&a>1.3*scale-.22-r)return true;
    // The models and saved stand locations use plan coordinates. Keep the
    // player's clearance and pathfinding margins in world metres.
    const gap=.22+r;
    if(a<chest.w*scale+gap&&Math.abs(b-chest.root.position.z*scale)<chest.d*scale+gap)return true;
    return displayTables.some(t=>Math.abs(u-x-t.x*scale)<2.33*scale+gap&&Math.abs(b-t.z*scale)<1.25*scale+gap);
  }
  function refresh(){
    exhibits.clear();
    for(const p of market.plants){
      const spot=displaySpots[p.place?.display];
      if(!spot)continue;
      const type=plantCatalog.find(t=>t.id===p.id);
      const mesh=p.region?unpottedPlant(type):plantModel(type);
      const scale=['palm','pine','orange','cherry'].includes(p.id) ? .69 : .88;
      mesh.scale.setScalar(scale);
      mesh.position.set(spot.x,1.05-(p.region ? .53*scale : 0),spot.z);
      exhibits.add(mesh);
    }
  }
  refresh();
  function chooseSpot(plant,occupied,place,cancel){
    const type=plantCatalog.find(t=>t.id===plant.id);
    function stand(slot){
      const p=occupied.get(slot),kind=p&&plantCatalog.find(t=>t.id===p.id);
      const label=`Display ${slot+1} · ${p?kind.name:'Empty'}${p===plant?' · Current spot':''}`;
      return `<button data-spot="${slot}" aria-label="${label}" title="${label}"
        ${p?'disabled':''} ${p===plant?'aria-current="true"':''}>
        ${p?`<img alt="" src="${plantImage(kind,!!p.region)}">`:'+'}</button>`;
    }
    openPage(`<section class="marketPage collectionPage spotPicker">
      <div class="label">Botanical Collection</div><h2 id="title">Choose a spot</h2>
      <div class="placementSubject"><img alt="" src="${plantImage(type,!!plant.region)}">
        <span>${type.name}<small>Tap + to place on a stand.</small></span></div>
      <div id="marketError" role="alert"></div>
      <div class="displayPlan">${displayPlan.map(table=>`<div>${table.map(stand).join('')}</div>`).join('')}</div>
      <div class="label planEntrance">Entrance</div>
      <button class="plain" id="cancelSpot">Cancel</button></section>`);
    $('cancelSpot').onclick=cancel;
    for(const b of journal.querySelectorAll('[data-spot]:enabled'))b.onclick=()=>place(+b.dataset.spot);
  }
  function open(selected=null,requested=null,receipt=''){
    if(!inside()||exploration.mode)return;
    const plants=market.plants;
    const menu=plantInventory('collection',requested),{tab,sections}=menu;
    const occupied=new Map(sections['On display'].map(({p})=>[p.place.display,p]));
    const filled=occupied.has(selected),full=occupied.size===displaySpots.length;
    const rows=filled?sections['On display'].filter(({p})=>p===occupied.get(selected)):sections[tab];
    openPage(`<section class="marketPage collectionPage">
      <div class="label">${occupied.size} of ${displaySpots.length} on display</div>
      <h2 id="title">Botanical Collection</h2>
      ${filled?'':menu.tabs}
      <div id="marketError" role="alert"></div>
      ${receipt?`<div class="receipt" role="status">${receipt}</div>`:''}
      <p>${!rows.length?menu.empty:
        full?'Every spot is full. Store or pack a displayed plant to make room.':
        selected!=null?`Display ${selected+1} · ${filled?'Move, store or pack this plant.':'Choose a plant for this spot.'}`:
        tab==='Backpack'?'Store a plant for later or display it on a stand.':
        tab==='Storage'?'Display a plant on a stand or pack it to take it with you.':'Store plants here or pack them to carry to Fern Cabin.'}</p>
      ${menu.rows(rows,{direct:selected!=null&&!filled,full})}
      ${selected!=null?'<button class="plain" id="allExhibits">All plants</button>':''}</section>`);
    menu.bind((section,message,packed)=>open(filled?null:selected,filled?(packed?'Backpack':'Storage'):section,message));
    if($('allExhibits'))$('allExhibits').onclick=()=>open();
    function place(i,slot){
      if(!inside()||plants!==market.plants||!market.placePlant(i,{display:slot}))return;
      const name=plantCatalog.find(t=>t.id===plants[i].id).name;
      journal.close();toast(`${name} · Display ${slot+1}`);
    }
    for(const b of journal.querySelectorAll('[data-exhibit]'))b.onclick=()=>{
      const i=plantIndex(b);
      if(selected!=null&&!filled)return place(i,selected);
      const scroll=journal.scrollTop;
      chooseSpot(plants[i],occupied,slot=>place(i,slot),()=>{
        open(selected,tab);journal.scrollTop=scroll;
        const button=journal.querySelector(`[data-exhibit="${b.dataset.exhibit}"]`);
        const choice=button.parentElement.querySelector('.plantChoice');
        if(choice){choice.value=String(i);choice.onchange()}
        button.focus({preventScroll:true});
      });
    };
  }
  function visit(){
    if(inside())return open();
    journal.close();stop();
    if(swim.active||aboard()||beach.island!==0){toast('Return to the mainland on foot first');return}
    route=pathTo(x,z+d-2*scale);
    if(!route.length||!inside(route.at(-1).x,route.at(-1).z))toast('Approach the glass doors next to Fern Cabin');
  }
  function leave(){
    if(!inside())return;
    stop();route=pathTo(x,z+d+2);
  }
  $('leaveGreenhouse').onclick=leave;
  const hit=new THREE.Vector3(),box=new THREE.Box3(
    new THREE.Vector3(x-w,y,z-d),new THREE.Vector3(x+w,y+4.25*heightScale,z+d));
  function pick(ray){
    if(!inside()){
      if(!root.visible||!ray.intersectBox(box,hit))return false;
      visit();return true;
    }
    if(chest.hit(ray)){open();return true}
    ray.at((y+1.05*heightScale-ray.origin.y)/ray.direction.y,hit);
    const slot=displaySpots.findIndex(s=>Math.abs((hit.x-x)/scale-s.x)<.75&&Math.abs((hit.z-z)/scale-s.z)<.6);
    if(slot!==-1){open(slot);return true}
    ray.at((y+.16*heightScale-ray.origin.y)/ray.direction.y,hit);
    if(!inside(hit.x,hit.z))return false;
    if(hit.z-z>d-.6&&Math.abs(hit.x-x)<1.3*scale)leave();
    else if(!blocked(hit.x,hit.z,.1))route=pathTo(hit.x,hit.z);
    return true;
  }
  let entered=false;
  function update(dt,free){
    const indoors=inside()&&!exploration.mode;
    $('leaveGreenhouse').hidden=!indoors||!free;
    if(indoors&&!entered)toast('Tap the plant chest at the back or choose a display stand');
    entered=indoors;
    root.visible=atCollection(player.x,player.z,60);
    if(!root.visible)return;
    const behind=player.z<z-d&&atCollection(player.x,player.z,5);
    cutaway.visible=(indoors||behind)&&!view.eye.enabled()&&!exploration.mode;
    shell.visible=!cutaway.visible;
    door.position.x=mix(door.position.x,byDoor()?2.6:0,1-Math.exp(-dt*12));
  }
  return {visit,pick,update,inside,blocked,reserved:collectionReserved,refresh,
    get prompt(){return inside()?(chest.near((player.x-x)/scale,(player.z-z)/scale)?'Plant chest':'Manage plants'):byDoor()?'Enter collection':''}};
}
