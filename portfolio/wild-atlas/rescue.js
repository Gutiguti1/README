function createRescue(scene,shore){
  const {center,beds,bounds}=buildRehabCenter(scene);
  const desk={x:rehabSite.x,z:rehabSite.z+3.42};
  const key='wild-atlas:rehab:v1',hit=new THREE.Vector3();
  let saved={};
  try{
    const value=JSON.parse(worldStorage.getItem(key));
    if(value&&typeof value==='object'&&!Array.isArray(value))saved=value;
  }catch{}
  // These are separate patients, not the resident animals that lead families
  // and appear in photography jobs. Rescuing one never removes a species.
  const cases=[
    ['falls','Red fox',11.12,-89.45,'A young fox is limping beside the cabin path.','Sore paw','Prepare soft bedding'],
    ['woodland','Pileated woodpecker',-55,-98,'A woodpecker is grounded beneath the trees.','Bruised wing','Set up a quiet perch'],
    ['desert','Fennec fox',-136,-153,'A small fox is exhausted in the hot sand.','Heat exhaustion','Prepare a shaded den'],
    ['meadow','Desert cottontail',8,-145,'A rabbit is holding one foot off the ground.','Injured foot','Prepare a hay bed'],
    ['bamboo','Red panda',58,-144,'A red panda is struggling to climb.','Strained leg','Set out bamboo shoots'],
    ['savanna','Leopard tortoise',-121,-88,'A tortoise is trapped in a loop of discarded cord.','Shell abrasion','Prepare a warm shelter'],
    ['tundra','Arctic fox',71,-202,'A fox is shivering in the undergrowth.','Cold stress','Line the sleeping den'],
    ['wetland','Mallard',120,-96,'A duck is tangled in fishing line beside the marsh.','Injured wing','Prepare a shallow bath']
  ].map(([id,name,x,z,story,injury,care])=>{
    const region=inland.find(r=>r.id===id),animal=species.findIndex(s=>s.name===name);
    // Pick a dry, reachable patch even if the scenery seed changes.
    for(let i=0;i<250;i++){
      const r=.75*Math.sqrt(i),u=x+Math.sin(i*2.4)*r,v=z+Math.cos(i*2.4)*r;
      if(regionAt(u,v)===region&&!blockedTerrain(u,v,1)&&!treeAt(u,v,.65)&&
        shore.height(u,v)>shore.water(u,v)+.18&&Math.abs(shore.height(u,v+.6)-shore.height(u,v-.6))<.56){
        x=u;z=v;break;
      }
    }
    const state=saved[id];
    if(!['rescue','care','travel','released'].includes(state?.phase)||!Number.isSafeInteger(state.day)||
      state.day<0||state.day>fieldDay)delete saved[id];
    return {id,region,animal,name,x,z,story,injury,care};
  });
  const releasedAnimals=[];
  const phase=p=>saved[p.id]?.phase||'field';
  const patient=p=>phase(p)==='care';
  const carrier=()=>cases.find(p=>phase(p)==='travel'||phase(p)==='rescue');
  const releaseTarget=()=>cases.find(p=>phase(p)==='travel');
  const inboundPatient=()=>cases.find(p=>phase(p)==='rescue');
  const releaseGuide=createWaypointCompass('releaseCompass','release');
  const rehabGuide=createWaypointCompass('rehabCompass','rehab');
  function showReleaseMap(){
    if(releaseTarget())minimap.open(false,'release');
  }
  function guideCarrier(){
    const p=releaseTarget();
    releaseGuide(p,p?.region.name,p&&distance(p)<2.55&&isFree());
    rehabGuide(inboundPatient()&&!nearby()?desk:null,'Wildlife Rehab');
  }
  const remaining=p=>Math.max(0,saved[p.id].day+(saved[p.id].helped?2:3)-fieldDay);
  const distance=p=>Math.hypot(player.x-p.x,player.z-p.z);
  const isFree=()=>!cabin.indoors&&!jump&&!lens&&!voyage&&!swim.active&&!aboard()&&!camp.sleeping;
  const nearby=()=>isFree()&&Math.abs(player.x-desk.x)<3.85&&player.z>rehabSite.z+2.3&&player.z<desk.z+1.47;
  function save(p,state){
    const next={...saved,[p.id]:state};
    try{worldStorage.setItem(key,JSON.stringify(next))}
    catch{toast('Could not save the rescue. Free some storage and try again.');journal.close();return false}
    saved=next;
    arrange();
    return true;
  }

  // A single animal moves between the field, a recovery bed and the release site.
  const disc=new THREE.CircleGeometry(.34,24),bar=new THREE.BoxGeometry(.38,.105,.035);
  const white=new THREE.MeshBasicMaterial({color:0xfff8dd});
  const markers=[0xcb4e30,0x157367].map(color=>new THREE.MeshBasicMaterial({color}));
  function prepare(p){
    if(p.body)return;
    const body=p.body=makeAnimal(p.animal);
    scene.add(body);
    p.scale=1.27/animalBounds[p.animal].extent;
    p.height=animalBounds[p.animal].center.y*2*p.scale;
    const marker=p.marker=group(scene);
    marker.add(new THREE.Mesh(disc,markers[0]));
    for(const angle of [0,Math.PI/2]){
      const cross=new THREE.Mesh(bar,white);
      cross.position.z=.03;cross.rotation.z=angle;marker.add(cross);
    }
    marker.visible=false;
  }
  function arrange(){
    let slot=0;
    for(const p of cases){
      if(!p.body&&!patient(p))continue;
      prepare(p);
      const resting=patient(p);
      (resting?beds[slot++]:scene).add(p.body);
      p.body.visible=resting;p.marker.visible=false;
      if(resting)p.body.position.set(0,0,0);
    }
  }
  arrange();
  let destination=null,alertDay=fieldDay;
  function travel(where){
    if(where===releaseTarget())return showReleaseMap();
    if(where===desk&&inboundPatient())return minimap.open(false,'rehab');
    if(journal.open)journal.close();
    stop();
    if(!isFree()||beach.island!==0){toast('Return to the mainland to start this walk');return}
    // Stop a step short so the explorer doesn't stand on the patient.
    let {x,z}=where;
    if(where!==desk){
      for(const angle of [0,.8,-.8,1.57,-1.57,Math.PI]){
        const u=x+1.6*Math.sin(angle),v=z+1.6*Math.cos(angle);
        if(canWalk(u,v,.28)&&shore.height(u,v)>shore.water(u,v)&&lineFree(x,z,u,v)){
          x=u;z=v;break;
        }
      }
    }
    route=pathTo(x,z);
    destination={where,route};
  }
  function localCase(){
    if(!isFree())return;
    return cases.find(p=>(phase(p)==='field'||phase(p)==='travel')&&distance(p)<2.55);
  }
  function openCarrier(tab,aquarium){
    const p=carrier(),inbound=p&&phase(p)==='rescue',atDesk=nearby();
    const count=restoration.carriedCorals();
    const atSite=p&&!inbound&&localCase()===p;
    const action=atSite?'Open carrier':atDesk&&inbound?'Admit to Wildlife Rehab':
      p&&!inbound?`View ${p.region.name} on map`:atDesk?'Visit Wildlife Rehab':'View Wildlife Rehab on map';
    openPage(`<section class="rehab marketPage restorePage"><div class="label">Backpack</div><h2 id="title">Animal carrier</h2>
      ${aquarium?'':`<div class="garmentTabs restoreTabs" role="group" aria-label="Carrier contents">
        <button id="carrierWildlife">Wildlife${p?' · 1':''}</button>
        <button id="carrierCorals">Corals${count?` · ${count}`:''}</button>
      </div>`}
      <div id="carriedCorals" hidden></div>
      <div id="carriedWildlife" hidden>
      ${p?`<img class="patientPortrait" src="${portraits[p.animal]}" alt="">
        <h3>${p.name} · ${inbound?p.injury:'Recovered'}</h3>
        <p>${inbound?'Follow the arrow to Wildlife Rehab, just right of the Botanical Collection. Recovery starts at check-in.':
          `Release this animal at the green cross in ${p.region.name}.`}</p>`:
        '<p>No wildlife in your carrier. Look for the orange cross over an injured animal, or check the field reports at Wildlife Rehab.</p>'}
      <button class="primary" id="carrierAction">${action}</button></div>
      <button class="plain" id="backToKit">${aquarium?'Back to aquarium':'Back to Backpack'}</button></section>`);
    $('backToKit').onclick=aquarium?()=>restoration.nursery(aquarium):openKit;
    function select(coral){
      $('carriedWildlife').hidden=coral;
      $('carriedCorals').hidden=!coral;
      if(coral)restoration.showCoral($('carriedCorals'));
      if(aquarium)return;
      $('carrierWildlife').setAttribute('aria-pressed',String(!coral));
      $('carrierCorals').setAttribute('aria-pressed',String(coral));
    }
    if(!aquarium){
      $('carrierWildlife').onclick=()=>select(false);
      $('carrierCorals').onclick=()=>select(true);
    }
    select(tab==='coral'||(!p&&(count>0||!!swim.down)));
    $('carrierAction').onclick=()=>{
      if(p!==carrier())return;
      if(atSite)return showCase(p);
      if(inbound&&atDesk)return admit(p);
      if(p&&!inbound)return showReleaseMap();
      if(atDesk)return open();
      minimap.open(false,'rehab');
    };
  }
  function admit(p){
    if(!nearby()||phase(p)!=='rescue'||cases.filter(patient).length>=beds.length)return;
    if(save(p,{phase:'care',day:fieldDay})){guideCarrier();open()}
  }
  function showCase(p){
    const release=phase(p)==='travel',full=cases.filter(patient).length>=beds.length,busy=!!carrier();
    openPage(`<section class="rehab"><div class="label">${p.region.name} · ${release?'Return to the wild':'Wildlife rescue'}</div>
      <h2 id="title">${p.name}</h2>
      <img class="patientPortrait" src="${portraits[p.animal]}" alt="">
      <p>${release?'You’re back in familiar habitat. Open the carrier and watch from a distance.':p.story}</p>
      <p>${release?'':busy?'Your animal carrier is already occupied. Finish the current trip first.':
        full?'All three beds are occupied. Release a recovered animal to make space.':
        'Carry this animal to Wildlife Rehab, just right of the Botanical Collection. Recovery takes two to three in-game days.'}</p>
      <button id="patientAction" class="primary">${release?'Open carrier':busy?'View carrier':full?'View Wildlife Rehab on map':'Place in carrier'}</button>
      <button class="plain" id="later">Not now</button></section>`);
    $('later').onclick=()=>journal.close();
    $('patientAction').onclick=()=>{
      if(!journal.open||localCase()!==p)return;
      if(!release&&carrier())return openCarrier();
      if(!release&&full)return minimap.open(false,'rehab');
      if(release){
        if(!save(p,{phase:'released',day:fieldDay}))return;
        p.start=time;
        journal.close();toast(`${p.name} released · ${p.region.name}`);
      }else if(save(p,{phase:'rescue',day:fieldDay})){
        destination=null;stop();guideCarrier();journal.close();
        toast(`${p.name} in carrier · Follow the arrow to Wildlife Rehab`);
      }
    };
  }
  function open(){
    if(!nearby())return;
    const patients=cases.filter(patient),ride=carrier(),inbound=ride&&phase(ride)==='rescue';
    const reports=cases.filter(p=>phase(p)==='field').sort((a,b)=>distance(a)-distance(b));
    const released=cases.filter(p=>phase(p)==='released');
    const portrait=p=>`<img class="specimen" src="${portraits[p.animal]}" alt="">`;
    openPage(`<section class="rehab marketPage"><div class="label">Fern Falls · Day ${fieldDay+1}</div>
      <h2 id="title">Wildlife Rehab</h2>
      <div class="shopLine"><strong>${patients.length} of ${beds.length} beds occupied</strong><span>${released.length} released</span></div>
      ${ride?`<div class="returnTrip"><strong>${ride.name} · In your carrier</strong>
        <button id="carrierDesk">${inbound?'Admit to Wildlife Rehab':`View ${ride.region.name} on map`}</button></div>`:''}
      ${patients.length?patients.map(p=>{
        const left=remaining(p),helped=saved[p.id].helped,wait=left?`${left} day${left===1?'':'s'} left`:'Ready for release';
        return `<article class="patient"><div>${portrait(p)}<div><strong>${p.name}</strong>
          <small>${left?`${p.region.name} · ${p.injury}`:`Home biome: ${p.region.name}`}</small><b>${wait}</b></div></div>
          <progress value="${(helped?2:3)-left}" max="${helped?2:3}" aria-label="${p.name} recovery"></progress>
          ${left&&helped?'<small>Care given · Resting under the team’s supervision</small>':
          `<button data-care="${p.id}" ${!left&&ride?'disabled':''}>${left?p.care:ride?'Carrier in use':'Take animal & view map'}</button>`}</article>`;
      }).join('')+'<small>The team provides daily care. Help once to shorten recovery by one day. Sleep in your cabin or tent to pass time.</small>':
        '<p>Look for an orange cross over an injured animal. Bring it here in your Backpack’s animal carrier.</p>'}
      ${reports.length?`<h3>Field reports</h3><div class="shopRows">${reports.map(p=>`<div>${portrait(p)}
        <span>${p.name}<small>${p.region.name}</small></span><button data-report="${p.id}">Find</button></div>`).join('')}</div>`:''}
      ${released.length?`<h3>Back in the wild</h3>${released.map(p=>`<p>${p.name} · ${p.region.name} · Day ${saved[p.id].day+1}</p>`).join('')}`:''}
      </section>`);
    if(ride)$('carrierDesk').onclick=()=>inbound?admit(ride):showReleaseMap();
    for(const b of journal.querySelectorAll('[data-report]'))b.onclick=()=>travel(cases.find(p=>p.id===b.dataset.report));
    for(const b of journal.querySelectorAll('[data-care]'))b.onclick=()=>{
      const p=patients.find(p=>p.id===b.dataset.care);
      if(!nearby()||!patient(p))return;
      if(remaining(p)){
        if(save(p,{...saved[p.id],helped:true}))open();
      }else if(!carrier()&&save(p,{...saved[p.id],phase:'travel'})){
        destination=null;stop();guideCarrier();showReleaseMap();
      }
    };
  }
  function interact(){
    if(nearby()){open();return true}
    const p=localCase();
    if(!p)return false;
    showCase(p);return true;
  }
  function pick(ray){
    if(!isFree())return false;
    if(center.visible&&ray.intersectBox(bounds,hit)){
      if(nearby())open();else travel(desk);
      return true;
    }
    for(const p of cases){
      if(p.subject&&p.body.visible&&ray.distanceSqToPoint(p.body.position)<.55){
        if(distance(p.body.position)<sightingRange(p.subject))logSighting(p.subject);
        else travel(p);
        return true;
      }
      if(!p.marker?.visible)continue;
      if(ray.distanceSqToPoint(p.marker.position)>.32&&
        (!p.body.visible||ray.distanceSqToPoint(p.body.position)>.64))continue;
      if(localCase()===p)showCase(p);
      else if(phase(p)==='travel')toast(`Move closer to release the ${p.name.toLowerCase()}`);
      else travel(p);
      return true;
    }
    return false;
  }
  function update(){
    guideCarrier();
    center.visible=distance(desk)<62;
    if(destination){
      if(destination.route!==route)destination=null;
      else if(!route.length){
        const {where}=destination;destination=null;
        if(!journal.open&&distance(where)<2.5){
          if(where.subject)logSighting(where.subject);
          else interact();
        }
      }
    }
    if(alertDay!==fieldDay){
      alertDay=fieldDay;
      const ready=cases.find(p=>patient(p)&&!remaining(p));
      if(ready)toast(`${ready.name} ready for release · Visit Wildlife Rehab`);
    }
    for(const p of cases){
      const state=phase(p),resting=state==='care',free=state==='released';
      if(state==='rescue'){
        if(p.body)p.body.visible=p.marker.visible=false;
        continue;
      }
      if(resting&&!center.visible)continue;
      if(!resting&&distance(p)>32){
        if(p.body)p.body.visible=p.marker.visible=false;
        continue;
      }
      prepare(p);
      const {body,marker,scale}=p;
      body.visible=state!=='travel';
      marker.visible=!resting&&!free&&!lens;
      const t=time+p.x;
      if(resting){
        const ready=!remaining(p);
        body.scale.setScalar(scale*.74);
        body.scale.y*=ready?1:.76+.025*Math.sin(3*t);
        body.rotation.set(ready?0:.09,.55+.12*Math.sin(t),0);
        continue;
      }
      if(marker.visible){
        marker.children[0].material=markers[state==='travel'?1:0];
        marker.position.set(p.x,shore.height(p.x,p.z)+p.height+.54+.08*Math.sin(t*3),p.z);
        marker.quaternion.copy(camera.quaternion);
      }
      if(!body.visible)continue;
      const age=p.start===undefined?10:Math.max(0,time-p.start);
      const u=free?Math.min(1,age/2.3):0;
      let x=p.x,z=p.z;
      if(free){
        if(!p.subject){
          const entry=species[p.animal];
          p.subject={id:p.animal,region:p.region,model:body,active:true,variant:entry.variant,size:entry.cm};
          releasedAnimals.push(p.subject);
        }
        const a=p.subject;
        const nx=x+u*(1.6+.66*Math.sin(t*.92)),nz=z-u*(.92+.61*Math.cos(t*.92));
        if(!blockedTerrain(nx,nz)&&!treeAt(nx,nz)&&shore.height(nx,nz)>shore.water(nx,nz)){
          a.x=nx;a.z=nz;
        }
        x=a.x??p.x;z=a.z??p.z;
        a.action=age<4?'Returning to the wild':'';
      }
      const hop=free&&age<2.3?.15*Math.abs(Math.sin(age*10)):0;
      body.position.set(x,shore.height(x,z)+.035+hop,z);
      body.scale.set(scale,scale*(free?1:.66+.025*Math.sin(t*3)),scale);
      body.rotation.set(free?0:.16,free?(age<2.3?2.14:Math.PI/2-t*.92):.7,free?0:-.16);
    }
  }
  return {update,pick,interact,releasedAnimals,hike:()=>travel(desk),carrier,openCarrier,releaseTarget,inboundPatient,desk,
    get prompt(){
      if(nearby())return 'Wildlife Rehab';
      const p=localCase();
      return p?(phase(p)==='travel'?'Release animal':'Rescue animal'):'';
    }};
}
