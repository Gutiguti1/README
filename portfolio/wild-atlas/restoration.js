function createRestoration(scene,shore,registerTree){
  const key='wild-atlas:restoration:v1',nurseryHours=12,reefHours=48;
  const kinds=coralTypes.map(c=>c.id);
  const name=id=>coralTypes.find(c=>c.id===id).name;
  const clock=()=>fieldDay*24+gameHour();
  let last=clock(),checkpoint=0;
  let state={hours:0,tanks:{},used:{},stock:{stag:0,fan:0,plate:0},plots:[]};
  try{
    const saved=JSON.parse(worldStorage.getItem(key));
    if(saved&&Number.isFinite(saved.hours)&&saved.tanks&&
      kinds.every(k=>Number.isSafeInteger(saved.stock[k])&&saved.stock[k]>=0)&&Array.isArray(saved.plots)){
      // Retire the old built-in tanks without losing their occupants.
      if(Array.isArray(saved.tanks)){
        coralTypes.forEach(({id},i)=>{if(Number.isFinite(saved.tanks[i]))saved.stock[id]++});
        saved.tanks={};saved.used={};
      }
      const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&inBounds(p.x,p.z);
      // Keep trees from older saves as permanent scenery, not active plots.
      delete saved.stock.tree;
      saved.scenery=(Array.isArray(saved.scenery)?saved.scenery:saved.plots.filter(p=>p?.kind==='tree'))
        .filter(valid).map(({x,z})=>({x,z}));
      saved.plots=saved.plots.filter(p=>valid(p)&&kinds.includes(p.kind)&&Number.isFinite(p.at));
      state=saved;
    }
  }catch{}
  // Save the inventory and the matching tank or planting as one change.
  function commit(changes,quiet=false){
    const next={...state,...changes};
    try{worldStorage.setItem(key,JSON.stringify(next))}
    catch{
      if(!quiet){
        const error=$('restoreError')||$('marketError');
        if(error&&journal.open)error.textContent='Could not save. Free some storage and try again.';
        else toast('Could not save · No supplies used');
      }
      return false;
    }
    state=next;return true;
  }
  // Purchases are saved with the wallet; usage is saved with the growing coral.
  const fragments=id=>market.fragmentsBought(id)-(state.used[id]||0);
  const tankKind=(item,i)=>state.tanks[item.id]?.[i]?.kind;
  function tankProgress(item,i){
    const slot=state.tanks[item.id]?.[i];
    return slot?clamp((state.hours-slot.at)/nurseryHours):null;
  }
  function nursery(item,message=''){
    if(!cabin.indoors||!market.hasItem(item.id)||!market.aquariumPlace(item))return;
    const slots=state.tanks[item.id]||Array(item.capacity).fill(null);
    const free=slots.indexOf(null);
    openPage(`<section class="marketPage"><div class="label">Fern Cabin · Coral nursery</div><h2 id="title">${item.name}</h2>
      <p>${slots.filter(Boolean).length} of ${item.capacity} spaces filled · Corals grow in ${nurseryHours} game hours. Sleeping counts.</p>
      <div id="restoreError" role="alert"></div>${message?`<div class="receipt" role="status">${message}</div>`:''}
      <div class="shopRows">${slots.map((slot,i)=>{
        if(!slot)return '';
        const p=tankProgress(item,i),kind=slot.kind;
        return `<div>${badge(kind)}<span>${name(kind)}<small>${p===1?'Ready to transplant':`${Math.ceil((1-p)*nurseryHours)} h left`}</small>
          <progress class="growMeter" aria-label="${name(kind)} growth" value="${p}" max="1"></progress></span>
          <button data-collect="${i}" ${p===1?'':'disabled'}>${p===1?'Collect':'Growing'}</button></div>`;
      }).join('')}</div>
      ${free===-1?'':`<h3>Coral fragments</h3><div class="shopRows">${coralTypes.map(({id,name})=>
        `<div>${badge(id)}<span>${name}<small>${fragments(id)} available</small></span>
        <button data-start="${id}" ${fragments(id)>0?'':'disabled'}>Start</button></div>`).join('')}</div>
        <small>Buy fragments at the Conservation Center. </small>`}
      <small>Collect mature coral to carry it in your animal carrier.</small>
      <button class="plain" id="checkCoral">Animal carrier → Corals</button></section>`);
    $('checkCoral').onclick=()=>rehab.openCarrier('coral',item);
    function saveSlot(i,slot,changes,receipt){
      const next=slots.slice();next[i]=slot;
      if(commit({...changes,tanks:{...state.tanks,[item.id]:next}}))nursery(item,receipt);
    }
    for(const b of journal.querySelectorAll('[data-start]'))b.onclick=()=>{
      const kind=b.dataset.start;
      if(!journal.open||!b.isConnected||free<0||fragments(kind)<1)return;
      const used={...state.used,[kind]:(state.used[kind]||0)+1};
      saveSlot(free,{kind,at:state.hours},{used},`${name(kind)} started`);
    };
    for(const b of journal.querySelectorAll('[data-collect]'))b.onclick=()=>{
      const i=+b.dataset.collect,kind=slots[i].kind;
      if(!journal.open||!b.isConnected||tankProgress(item,i)!==1)return;
      const stock={...state.stock,[kind]:state.stock[kind]+1};
      saveSlot(i,null,{stock},`${name(kind)} added to Animal carrier → Corals`);
    };
  }
  function badge(kind){
    const icon=kind==='fan'?'seaFan':kind==='plate'?'shelfCoral':'antlerCoral';
    return `<svg class="habitatIcon ${kind}" aria-hidden="true"><use href="#${icon}"/></svg>`;
  }
  const age=p=>clamp((state.hours-p.at)/reefHours);
  function restriction(){
    if(cabin.indoors||lens||exploration.mode||voyage||jump||visitors.onWalk||expedition.active||camp.sleeping)
      return 'Finish your current activity before planting.';
    return swim.down&&player.z>=-24?'':'Dive in the ocean to plant coral. Look for coral symbols on the map.';
  }
  function carriedCorals(){
    return kinds.reduce((total,id)=>total+state.stock[id]+fragments(id),0);
  }
  function showCoral(content){
    const plots=state.plots,blocked=restriction();
    function row(kind){
      const count=state.stock[kind],raw=fragments(kind);
      return `<div>${badge(kind)}<span>${name(kind)}<small>${raw} fragment${raw===1?'':'s'} · ${count} ready to plant</small></span>
        <button data-grow="${kind}" ${!count||blocked?'disabled':''}>Plant</button></div>`;
    }
    const tally=`${plots.filter(p=>age(p)===1).length} mature · ${plots.length} planted`;
    const recent=plots.length?`<div class="fj-section">Recent plantings</div>${plots.slice(-5).reverse().map(p=>{
        const where=reefAt(p.x,p.z)||openWater;
        const progress=age(p);
        return `<div class="growLog"><span>${name(p.kind)} · ${where.name}</span><b>${progress===1?'Mature':Math.floor(progress*100)+'%'}</b>
          <progress class="growMeter" aria-label="${name(p.kind)} growth" max="1" value="${progress}"></progress></div>`;
      }).join('')}`:'';
    content.innerHTML=`<div class="shopRows">${coralTypes.map(c=>row(c.id)).join('')}</div>
      <p class="fj-hint">${coralHint()}</p>
      <div class="fj-section">Progress <b>${tally}</b></div>${recent}`;
    for(const b of content.querySelectorAll('[data-grow]'))b.onclick=()=>begin(b.dataset.grow);
  }
  function coralHint(){
    const ready=aquariumCatalog.reduce((n,item)=>n+(state.tanks[item.id]?.filter((_,i)=>tankProgress(item,i)===1).length||0),0);
    const tip=ready?`${ready} ready to collect at Fern Cabin.`:
      !aquariumCatalog.some(item=>market.hasItem(item.id))?'Buy an aquarium at Home and coral fragments at the Conservation Center.':
      !aquariumCatalog.some(market.aquariumPlace)?'Place your aquarium in Fern Cabin under Decorate → Aquariums.':
      'Buy fragments at the Conservation Center. Grow them in your aquarium for 12 game hours, then collect them.';
    return `${tip} ${swim.down&&player.z>=-24?'Plant on clear seabed. Fish gather as colonies mature over two game days.':'Dive in the ocean to plant mature coral. Look for coral symbols on the map.'}`;
  }

  const plots=[];
  function nativeTree(x,z){
    const region=regionAt(x,z).id;
    if(region==='woodland')return Math.sin(x*7.4+z*3.1)>.2?'maple':'amber';
    if(region==='taiga'||region==='falls'&&Math.cos(x*4+z)<0)return 'pine';
    return 'broadleaf';
  }
  for(const {x,z} of state.scenery||[]){
    const root=group(scene,x,shore.height(x,z),z);
    const {tree,growth}=forestModel(nativeTree(x,z));
    root.add(growth);
    root.rotation.y=x+z;
    const dx=(shore.height(x+1,z)-shore.height(x-1,z))*.5;
    const dz=(shore.height(x,z+1)-shore.height(x,z-1))*.5;
    growth.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
      new THREE.Vector3(-dx,1,-dz).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),-root.rotation.y));
    // Keep only groundcover at the two old planting sites on the bank
    // below Conservation. Do not create an invisible trunk collider.
    if(Math.hypot(x+9.04,z+78.75)<.25||Math.hypot(x+13.98,z+71.88)<.25)continue;
    root.add(tree);
    tree.scale.setScalar(.9+.14*Math.sin(x*3+z));
    registerTree(x,z,.22);
  }
  function attach(p){
    const {x,z,kind}=p,root=group(scene,x,shore.height(x,z),z);
    root.visible=false;
    const colony=coralModel(root,kind),growth=group(root);
    for(let j=0;j<4;j++){
      const u=.79*Math.sin(j*2.4+x),v=.79*Math.cos(j*2.4+x);
      const bud=coralModel(growth,coralTypes[j%3].id);
      bud.position.set(u,shore.height(x+u,z+v)-root.position.y,v);
      bud.rotation.y=j*.8;bud.scale.setScalar(.5+.07*j);
    }
    const fish=[nurseryFish(),nurseryFish(),nurseryFish()];
    root.add(...fish);
    plots.push({p,root,colony,growth,fish});
  }
  state.plots.forEach(attach);
  function update(){
    // Count actual play and time skipped by sleep, not time spent offline.
    const now=clock();
    state.hours+=Math.max(0,now-last);last=now;
    if(state.hours-checkpoint>=1){checkpoint=state.hours;commit({},true)}
    if(cabin.indoors)return;
    if(placing&&restriction())cancel();
    for(const {p,root,colony,growth,fish} of plots){
      root.visible=sq(player.x-p.x)+sq(player.z-p.z)<900;
      if(!root.visible)continue;
      const f=age(p);
      colony.scale.setScalar(.32+.85*f);
      growth.scale.setScalar(smooth(.15,.95,f));
      fish.forEach((body,j)=>{
        const a=time*(.68+.08*j)+j*2.1+p.x;
        body.visible=f>.48+.2*j;
        if(!body.visible)return;
        body.position.set(1.28*Math.sin(a),1.24+.17*Math.sin(3*a),.93*Math.cos(a));
        body.rotation.y=Math.atan2(.93*Math.sin(a),1.28*Math.cos(a));
        body.scale.setScalar(.62+.2*smooth(.48,1,f));
      });
      growth.visible=growth.scale.x>.01;
    }
  }

  const controls=$('restoreControls'),hint=$('restoreHint'),confirm=$('plantHere');
  const ring=new THREE.Mesh(new THREE.RingGeometry(.8,.89,44),
    new THREE.MeshBasicMaterial({color:0xddff98,transparent:true,depthTest:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.renderOrder=15;
  const previews=new Map();
  let placing=null,preview=null;
  function invalid(x,z){
    const d=Math.hypot(x-player.x,z-player.z);
    if(!inBounds(x,z)||d<1.6||d>7)return 'Choose a spot 1.6–7 m away.';
    const y=shore.height(x,z);
    if(z< -24||y> -1.95||pierAt(x,z)||rocksAt(x,z)?.some(b=>inside(b,x,z,.7)))
      return 'Choose clear ocean floor in deeper water.';
    if(reefShapes.patches.some(p=>sq(p.x-x)+sq(p.z-z)<sq(p.s+1)))return 'Leave space beside the existing reef.';
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const h=shore.height(x+u,z+v);
      if(Math.abs(y-h)>.78||h> -1.5)return 'Look for flatter ground.';
    }
    return state.plots.some(p=>sq(p.x-x)+sq(p.z-z)<sq(2.8))?'Leave room for the planting to grow.':'';
  }
  function position(x,z){
    const issue=invalid(x,z);
    if(!previews.has(placing)){
      const model=coralModel(null,placing);
      model.scale.setScalar(.32);previews.set(placing,model);
    }
    preview?.removeFromParent();
    preview=previews.get(placing);scene.add(preview);
    confirm.disabled=!!issue;
    hint.textContent=issue||`${name(placing)} · Tap to reposition`;
    ring.material.color.setHex(issue?0xff8050:0xcfff88);
    ring.position.set(x,shore.height(x,z)+.06,z);
    preview.position.copy(ring.position);preview.visible=!issue;
  }
  function begin(kind){
    if(!kinds.includes(kind)||!state.stock[kind]||restriction())return;
    journal.close();stop();placing=kind;
    scene.add(ring);
    document.body.classList.add('restoring');controls.hidden=false;
    for(const r of [2.7,4.25,6])for(let j=0;j<18;j++){
      const a=walker.body.rotation.y+j*2.4,x=player.x+r*Math.sin(a),z=player.z+r*Math.cos(a);
      if(!invalid(x,z))return position(x,z);
    }
    position(player.x,player.z-2.7);
  }
  function pick(ray){
    // Intersect the seabed rather than the surface above the diver.
    const p=new THREE.Vector3();
    for(let d=0;d<camera.far;d+=.12){
      ray.at(d,p);
      if(p.y<=shore.height(p.x,p.z)){position(p.x,p.z);return}
    }
  }
  function cancel(){
    preview?.removeFromParent();ring.removeFromParent();placing=preview=null;
    controls.hidden=true;document.body.classList.remove('restoring');
  }
  function plant(){
    if(!placing||restriction()||!state.stock[placing]||confirm.disabled)return;
    const {x,z}=ring.position;
    if(invalid(x,z))return position(x,z);
    const p={kind:placing,x,z,at:state.hours},stock={...state.stock};
    stock[placing]--;
    if(!commit({stock,plots:[...state.plots,p]}))return;
    attach(p);cancel();
    toast(`${name(p.kind)} planted · Watch it grow in Animal carrier → Corals`);
  }
  confirm.onclick=plant;$('cancelRestore').onclick=cancel;
  return {update,tankKind,tankProgress,fragments,badge,nursery,carriedCorals,showCoral,pick,plant,cancel,get placing(){return !!placing},
    save:()=>commit({},true),get hours(){return state.hours},get plots(){return state.plots}};
}
