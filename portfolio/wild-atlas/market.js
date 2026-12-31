function createMarket(scene,guide,walker){
  const {square,stalls,animate,merchant}=buildMarket(scene);
  const counters=[...stalls,merchant];
  for(const counter of counters){
    const {x,z,angle,w,d}=counter;
    counter.inverse=new THREE.Matrix4().makeRotationY(angle).setPosition(x,marketSite.y,z).invert();
    counter.bounds=new THREE.Box3(new THREE.Vector3(-w,0,-d),new THREE.Vector3(w,3,d));
  }
  const equipment=stalls[3],home=stalls[4],adoption=stalls[5],guides=stalls[6];
  const ranks=[['Amateur',0],['Hobbyist',5],['Enthusiast',15],['Semi-pro',30],['Professional',60]];
  const styles=[
    ['Poppy','#e65534'],['Honey','#e7a12a'],['Pine','#217768'],
    ['Lake','#4a86ae'],['Heather','#765386'],['Midnight','#33384a']
  ];
  const pieces=Object.keys(walker.wardrobe);
  const prices={Raincoat:50,Hat:20,Boots:30,Backpack:40};
  const catalog=pieces.flatMap(piece=>styles.map(([name,color],i)=>({
    piece,name,color,id:piece+color,price:prices[piece]+5*i
  })));
  const storageKey='wild-atlas:photographer:v1';
  const photoId=p=>`${p.key}:${p.time}`;
  const animalKey=a=>`${a.region.id}:${species[a.id].name}`;
  const findAnimal=key=>encounters.find(a=>animalKey(a)===key);
  // Price by subject, including jobs accepted before the payout increase.
  const migrationBonus=100;
  const reward=(a,migration)=>[90,170,310][species[a.id].rarity]+(a.region===homeBase?0:50)+(migration?migrationBonus:0);
  const wallet=()=>`<span class="wallet"><i aria-hidden="true"></i>${state.coins} coins</span>`;
  let state={coins:0,count:guide.prints().length,sold:[],completed:0,job:null,owned:[],outfit:{}};
  try{
    const saved=JSON.parse(worldStorage.getItem(storageKey));
    if(saved&&[saved.coins,saved.count,saved.completed].every(n=>Number.isSafeInteger(n)&&n>=0)
      &&Array.isArray(saved.owned)&&Array.isArray(saved.sold))state=saved;
  }catch{}
  if(state.job&&!findAnimal(state.job.key))state.job=null;
  if(state.job?.proof&&!guide.jpeg(state.job.proof))delete state.job.proof;
  const jobCompass=createWaypointCompass('jobCompass',hideJobGuide);
  let guidedJob=state.job&&!state.job.proof?findAnimal(state.job.key):null;
  state.plants=Array.isArray(state.plants)?state.plants.filter(p=>plantCatalog.some(k=>k.id===p?.id)):[];
  state.aquariumPlaces??={};
  state.fragmentsBought??={};
  state.garden??={kits:[],harvested:{}};
  // Migrate stock, active beds and nursery pots together with the kit refund.
  const retired=new Map([['fountain',110],['birdbath',55],['greenhouse',220],['garden',320]]);
  const refund=state.garden.kits.reduce((total,k)=>total+(retired.get(k.id)||0),0);
  let migrated=!!refund||!!state.garden.cuttings;
  state.coins+=refund;
  state.garden.kits=state.garden.kits.filter(k=>!retired.has(k.id));
  for(const kit of state.garden.kits){
    if(!kit.place)continue;
    const {x,z,w,d}=outdoorBounds(outdoorCatalog.find(item=>item.id===kit.id),kit.place);
    if(collectionReserved(x,z,w,d)||atMarket(x,z,Math.max(w,d)+.15)){kit.place=null;migrated=true}
  }
  for(const {id,region} of state.garden.cuttings||[]){
    if(plantCatalog.some(t=>t.id===id))state.plants.push({id,region,place:null});
  }
  delete state.garden.cuttings;
  const occupied=new Set(),displaced=[];
  for(const p of state.plants){
    const spot=p.place;
    // Older saves treated every unplaced wild cutting as backpack contents.
    p.carried=!spot&&(p.carried??!!p.region);
    // Before separate storage, only a displayed plant had a known building.
    if(p.carried)p.home=null;
    else if(spot)p.home=spot.display!=null?'collection':'cabin';
    else if(!['cabin','collection'].includes(p.home))p.home=p.region?'collection':'cabin';
    if(Number.isInteger(spot?.display)){
      if(displaySpots[spot.display]&&!occupied.has(spot.display))occupied.add(spot.display);
      else displaced.push(p);
      continue;
    }
    if(spot?.outdoor&&spot.z< -3){p.place=null;migrated=true;continue}
    if(!spot||typeof spot.outdoor!=='boolean'||![spot.x,spot.z].every(Number.isFinite)
      ||Math.abs(spot.x)>12||Math.abs(spot.z)>13)p.place=null;
  }
  // Keep surviving stands, fill gaps with displaced exhibits, and store any overflow.
  if(displaced.length){
    const free=displaySpots.map((_,i)=>i).filter(i=>!occupied.has(i));
    displaced.forEach((p,i)=>p.place=i<free.length?{display:free[i]}:null);
    migrated=true;
  }
  if(migrated)commit({});
  const owns=(piece,color)=>!color||state.owned.includes(piece+color);
  const hasItem=id=>state.owned.includes(id);
  const conservation=createConservation(scene,shore,hasItem);
  const center=stalls[7];
  for(const item of catalog)if(owns(item.piece,item.color)&&state.outfit?.[item.piece]===item.color)
    walker.dye(item.piece,item.color);
  // Keep the wallet and its corresponding purchase, sale or payout together.
  function commit(changes){
    const next={...state,...changes};
    try{worldStorage.setItem(storageKey,JSON.stringify(next))}
    catch{
      const error=$('marketError');
      if(error)error.textContent='Storage is full or unavailable. No coins or items changed.';
      else toast('Storage unavailable · Could not save photographer progress');
      return false;
    }
    if(next.job!==state.job){
      if(next.job&&!next.job.proof){
        guidedJob=findAnimal(next.job.key);
        tracking=null;
      }else hideJobGuide();
    }
    state=next;return true;
  }
  function rank(){return ranks.findLastIndex(([,min])=>state.count>=min)}
  function capture(animal,photo){
    const {job,count}=state;
    // Pin the actual submission outside the 24-shot rolling album until delivery.
    const match=job&&!job.proof&&(photo.rating?.taken??photo.time)>=(job.acceptedAt||0)&&findAnimal(job.key).id===animal.id&&
      (!job.migration||photo.rating?.source==='Trail camera'||inSeason(animal));
    const promotion=ranks[rank()+1]?.[1]===count+1;
    if(!commit({count:count+1,job:match?{...job,proof:photo.src}:job}))return;
    if(match)toast('Job photo ready · Show Eli at Fern Market');
    else if(promotion)toast(`Level up · ${ranks[rank()][0]} photographer`);
  }
  function progress(justShot=false){
    const i=rank(),[name,start]=ranks[i],next=ranks[i+1];
    const pct=next?(state.count-start)/(next[1]-start)*100:100;
    const promoted=justShot&&state.count===start;
    return `<div class="career"><div><strong>${promoted?'Level up! · ':''}${name} photographer</strong>${wallet()}</div>
      <div class="rankMeter"><i style="width:${pct}%"></i></div>
      <small>Level ${i+1} of ${ranks.length} · ${state.count} photo${state.count===1?'':'s'}${next?
        ` · ${next[1]-state.count} to ${next[0]}`:' · Highest rank'}</small></div>`;
  }
  const value=(a,p)=>[15,40,90][species[a.id].rarity]+Math.round(clamp((p.rating?.score||0)/100)*10);
  const sold=p=>state.sold.includes(photoId(p));
  function priceLabel(a,p){
    return sold(p)?'Print sold':`${value(a,p)} coins at Fern Market`;
  }
  function hideJobGuide(){
    guidedJob=null;
    jobCompass(null);
  }
  function showJobGuide(){
    const a=findAnimal(state.job.key);
    journal.close();
    if(!inSeason(a))return toast(`${species[a.id].name} visits in ${seasonHint(a)}`);
    stop();
    tracking=null;
    guidedJob=a;
    updateJobGuide();
  }
  function updateJobGuide(){
    if(!guidedJob)return;
    if(!inSeason(guidedJob))return jobCompass(null);
    // A job points to a habitat, never the encounter or its trail. Open water
    // has no region centre, so use a fixed stretch of sea beyond Sunbeam Reef.
    const {region,id}=guidedJob;
    const target=region===openWater?{x:0,z:6}:trailEnd(region);
    if(region===openWater?marine(beach):region.theme?reefAt(player.x,player.z)===region:
      beach===region&&Math.hypot(player.x-target.x,player.z-target.z)<10){
      hideJobGuide();
      toast(`${region.name} · ${region.theme?'Dive to look':'Look'} for ${species[id].name}${species[id].nocturnal?' after dark':''}`);
      return;
    }
    jobCompass(target,`Photo · ${region.name}`);
  }
  function jobStatus(){
    if(!state.job)return '';
    const a=findAnimal(state.job.key);
    const next=state.job.proof?'Show Eli at Fern Market':inSeason(a)?a.region.name:`Away until ${seasonHint(a)}`;
    return `${species[a.id].name} · ${next} · ${reward(a,state.job.migration)} coins`;
  }
  function kit(){
    return `${progress()}<details class="ranks"><summary>Photography ranks</summary>
      ${ranks.map(([name,min],i)=>`<div${rank()===i?' aria-current="step"':''}><span>${name}</span>${min} photos</div>`).join('')}
      </details>
      ${state.job?`<div class="fieldActions jobSummary"><span id="jobStatus">${jobStatus()}</span>
        <button id="jobLink" aria-describedby="jobStatus">${state.job.proof?'Return to Eli':'Show biome'}</button></div>`:''}`;
  }
  function bindKit(){
    if($('jobLink'))$('jobLink').onclick=()=>state.job.proof?hike(stalls[1]):showJobGuide();
  }
  function page(index,title,content,message=''){
    const seller=['Jun · Print buyer','Eli · Wildlife editor','Bea · Outfitter','Kai · Trail gear','Iris · Furnishings',null,'Mara · Guide desk','Robin · Park ranger',merchant.name][index];
    openPage(`<section class="marketPage"><div class="label">Fern Market</div>
      <h2 id="title">${title}</h2><div class="shopLine"><strong>${seller}</strong>${wallet()}</div>
      <div id="marketError" role="alert"></div>${message?`<div class="receipt" role="status">${message}</div>`:''}
      ${content}</section>`);
  }
  function prints(message){
    const photos=guide.prints().filter(p=>!sold(p));
    page(0,'Sell prints',`<p>Sell one print per photo. The original stays in your album.</p>
      <div class="shopRows">${photos.map((p,i)=>`<div><img src="${p.src}" alt="">
        <span>${species[p.animal.id].name}<small>${rarityNames[species[p.animal.id].rarity]}${p.rating?` · ${p.rating.score}/100`:''}</small></span>
        <button data-print="${i}">Sell · ${value(p.animal,p)}</button></div>`).join('')}</div>
      ${photos.length?'':'<p>No prints to sell. Take a wildlife photo with C, then bring it here.</p>'}
      <small>Common 15 · Rare 40 · Super rare 90<br>Up to 10 extra coins for photo quality.</small>`,message);
    for(const button of journal.querySelectorAll('[data-print]'))button.onclick=()=>{
      const p=photos[+button.dataset.print];
      if(sold(p))return;
      const amount=value(p.animal,p);
      const soldIds=guide.prints().filter(sold).map(photoId);
      if(commit({sold:[...soldIds,photoId(p)],coins:state.coins+amount}))
        prints(`Sold ${species[p.animal.id].name} · +${amount} coins`);
    };
  }
  function offers(){
    const groups=[encounters.filter(a=>a.region===homeBase),
      encounters.filter(a=>a.region!==homeBase&&a.region.island===0&&species[a.id].rarity<2),
      encounters.filter(a=>species[a.id].rarity===2)];
    const chosen=[];
    for(const [i,group] of groups.entries()){
      if(!group.length)continue;
      const start=(state.completed*(i?7:1)+i*13)%group.length;
      for(let j=0;j<group.length;j++){
        const a=group[(start+j)%group.length];
        if(windowsFor(a)||chosen.some(b=>b.id===a.id))continue;
        chosen.push(a);break;
      }
    }
    return chosen;
  }
  function migrationOffers(){
    // Each visitor gets one listing with its nearest known location.
    const distance=a=>sq(a.x-player.x)+sq(a.z-player.z);
    const visitors=encounters.filter(a=>windowsFor(a)&&inSeason(a)).sort((a,b)=>distance(a)-distance(b));
    return visitors.filter((a,i)=>visitors.findIndex(b=>b.id===a.id)===i);
  }
  function jobs(message,migration=false){
    const {job}=state;
    if(!job){
      const list=migration?migrationOffers():offers();
      page(1,'Photo jobs',`<div class="garmentTabs" role="group" aria-label="Job type">
          <button id="wildlifeJobs" aria-pressed="${!migration}">Wildlife</button>
          <button id="migrationJobs" aria-pressed="${migration}">Migrations</button></div>
        ${migration?`<strong>${currentSeason()} · Day ${fieldDay%daysPerSeason+1} of ${daysPerSeason}</strong>
          <p>Photograph a seasonal visitor and bring the shot back to Eli. Rewards include a ${migrationBonus}-coin bonus.</p>`:
          '<p>“I need a new wildlife photo. Pick a subject, then bring your shot back to me.”</p>'}
        <div class="shopRows">${list.map((a,i)=>`<div><img class="specimen" src="${portraits[a.id]}" alt="">
          <span>${species[a.id].name}<small>${a.region.name} · ${reward(a,migration)} coins</small>
            ${species[a.id].nocturnal?'<small>Night only</small>':''}
            ${migration?`<small>${seasonHint(a)}</small>`:''}</span>
          <button data-offer="${i}">Accept</button></div>`).join('')}</div>
        <small>One job at a time · ${state.completed} completed</small>`,message);
      $('wildlifeJobs').onclick=()=>jobs();
      $('migrationJobs').onclick=()=>jobs('',true);
      for(const b of journal.querySelectorAll('[data-offer]'))b.onclick=()=>{
        const a=list[+b.dataset.offer];
        if(!state.job&&commit({job:{key:animalKey(a),migration,acceptedAt:Date.now()}}))jobs(`Job accepted · Follow the arrow to ${a.region.name}`);
      };
      return;
    }
    const a=findAnimal(job.key),name=species[a.id].name,payout=reward(a,job.migration);
    page(1,name,`<img class="submission${job.proof?' ready':''}" alt="${name}" src="${job.proof||portraits[a.id]}">
      <strong>${payout} coins · ${a.region.name}</strong>
      ${species[a.id].nocturnal?'<div><small>Night only · Look after dark</small></div>':''}
      ${job.migration?`<div><small>Migration job · ${seasonHint(a)}</small></div>`:''}
      <p>${job.proof?'Your photo is ready. Show it to Eli to collect your reward.':!inSeason(a)?`Away for the season. Return in ${seasonHint(a)}.`:'Photograph this species with C. Any location counts. Bring the new shot back to Eli.'}</p>
      <button class="primary" id="assignment">${job.proof?'Show photo & collect':'Show biome'}</button>
      ${job.proof?'':'<button class="plain" id="dropJob">Cancel job</button>'}`,message);
    $('assignment').onclick=()=>{
      if(state.job!==job)return;
      if(!job.proof)return showJobGuide();
      if(commit({job:null,coins:state.coins+payout,completed:state.completed+1}))
        jobs(`Eli: “That’s the shot!” · +${payout} coins`,job.migration);
    };
    if($('dropJob'))$('dropJob').onclick=()=>{
      if(state.job===job&&commit({job:null}))jobs('Job cancelled',job.migration);
    };
  }
  function tours(message=''){
    const busy=visitors.onWalk||expedition.active;
    const {sites}=secrets;
    const fee=s=>hasItem(`guide:${s.id}`)?0:s.fee;
    const pass=hasItem(balloonPass.id);
    page(6,'Guides',`<div class="shopRows"><div>
      <svg class="tourIcon"><use href="#balloon"/></svg>
      <span>Hot air balloon<small>${pass?'Unlimited flights from this booth · Owned':'Buy once for unlimited flights from the Guides booth.'}</small></span>
      <button id="buyFlight" ${busy||!pass&&state.coins<balloonPass.price?'disabled':''}>${pass?'Take off':`Buy · ${balloonPass.price}`}</button>
      </div></div><h3>Hidden places</h3><p>${busy?'Finish or end your current tour before hiring a guide.':
      'Rowan will lead you to the site. Pay once per route and repeat it for free. Sea trips call your sailboat to the pier.'}</p>
      <div class="shopRows">${sites.map((s,i)=>`<div>
        <svg class="tourIcon" aria-hidden="true"><use href="#${s.icon}"/></svg>
        <span>${s.stage?s.name:s.kind}<small>${s.dive?'Sail & dive':s.island?'Sail & hike':'Hike'}${s.stage===2?' · Find recorded':s.stage?' · Visited':''}</small></span>
        <button class="hireGuide" data-tour="${i}" ${busy||fee(s)>state.coins?'disabled':''}>${fee(s)?`Hire · ${fee(s)}`:'Go again'}</button>
      </div>`).join('')}</div>
      <small>${sites.filter(s=>s.stage).length} of ${sites.length} visited · ${sites.filter(s=>s.stage===2).length} finds</small>
      ${sites.filter(s=>s.stage).map(s=>`<details class="tourNotes"><summary>${s.name}</summary>
        ${s.stage===2?`<b>${s.find}</b><br>${s.note}`:s.hint}</details>`).join('')}`,message);
    $('buyFlight').onclick=()=>{
      if(!journal.open||nearby()!==guides||visitors.onWalk||expedition.active)return;
      if(hasItem(balloonPass.id))return exploration.startBalloon();
      if(state.coins>=balloonPass.price&&commit({coins:state.coins-balloonPass.price,owned:[...state.owned,balloonPass.id]}))
        tours('Pass purchased. Return to this booth for every flight.');
    };
    for(const button of journal.querySelectorAll('[data-tour]'))button.onclick=()=>{
      const site=sites[+button.dataset.tour],cost=fee(site);
      if(!journal.open||nearby()!==guides||visitors.onWalk||expedition.active||cost>state.coins)return;
      if(cost&&!commit({coins:state.coins-cost,owned:[...state.owned,`guide:${site.id}`]}))return;
      journal.close();
      expedition.start(site);
    };
  }
  function rugIcon(item){
    return `<svg aria-hidden="true" viewBox="0 0 48 38" style="width:48px;height:38px;flex:none;stroke:none">
      <rect x="1" y="1" width="46" height="36" rx="2" fill="#62372c"/>
      <rect x="4" y="4" width="40" height="30" fill="#a34c34" stroke="#ffdb96" stroke-width="2"/>
      <rect x="7" y="7" width="34" height="24" fill="#${item.color.toString(16)}"/>
      ${[10,28].map(y=>`<path fill="#ffdb96" d="M12 ${y}l2-2 2 2-2 2zm10 0 2-2 2 2-2 2zm10 0 2-2 2 2-2 2z"/>`).join('')}
    </svg>`;
  }
  function saveGarden(changes,cutting){
    const next={garden:{...state.garden,...changes}};
    if(cutting)next.plants=[...state.plants,{...cutting,place:null,carried:true}];
    return commit(next);
  }
  function supplies(stall,message='',section=cabinFurniture){
    const furniture=stall===home&&section===cabinFurniture;
    const items=stall===equipment?[fieldTent,...photoSupplies,towerSupply]:
      furniture?[...cabinFurniture,...cabinRugs]:section;
    const outdoors=items===outdoorCatalog,plants=items===plantCatalog;
    const quantity=id=>state.garden.kits.filter(k=>k.id===id).length;
    const full=item=>outdoors?quantity(item.id)>=item.limit:!plants&&hasItem(item.id);
    function preview(item){
      if(plants)return `<img class="specimen" src="${plantImage(item)}" alt="">`;
      if(outdoors)return gardenIcon(item.id);
      if(items===aquariumCatalog)return aquariumIcon(item.capacity);
      return cabinRugs.includes(item)?rugIcon(item):'';
    }
    page(stalls.indexOf(stall),stall.name,`${stall===home?`<div class="garmentTabs homeTabs" role="group" aria-label="Home furnishings">
      <button id="homeFurniture" aria-pressed="${furniture}">Furniture</button>
      <button id="homeAquariums" aria-pressed="${items===aquariumCatalog}">Aquariums</button>
      <button id="homeOutdoors" aria-pressed="${outdoors}">Outdoors</button>
      <button id="homePlants" aria-pressed="${plants}">House Plants</button></div>`:''}
      ${outdoors?'<p>Open Backpack → Inventory to place furniture on clear, dry ground anywhere you explore.</p>':''}
      <div class="shopRows">${items.map(({id,name,description,price},i)=>
        `${furniture&&i===cabinFurniture.length?'<h3 class="fj-section">Rugs</h3>':''}
        <div>${preview(items[i])}<span>${name}<small>${description}${outdoors&&quantity(id)?` · ${quantity(id)} owned`:''}</small></span>
          <button data-supply="${i}" ${full(items[i])||price>state.coins?'disabled':''}>${full(items[i])?'Owned':`Buy · ${price}`}</button></div>`
      ).join('')}</div><small>${outdoors?'Move or pack up your furniture anytime for free.':
        plants?'Plants arrive in Fern Cabin under Decorate → Plants → Storage. Choose Pack to carry one to the Botanical Collection.':
        items===aquariumCatalog?'Place in Fern Cabin under Decorate → Aquariums. Buy coral fragments at the Conservation Center.':
        stall===equipment?'Set up your equipment from Backpack → Gear. All equipment is reusable.':'Furniture is delivered to your cabin.'}</small>`,message);
    if(stall===home){
      $('homeFurniture').onclick=()=>supplies(home);
      $('homeAquariums').onclick=()=>supplies(home,'',aquariumCatalog);
      $('homeOutdoors').onclick=()=>supplies(home,'',outdoorCatalog);
      $('homePlants').onclick=()=>supplies(home,'',plantCatalog);
    }
    for(const button of journal.querySelectorAll('[data-supply]'))button.onclick=()=>{
      const item=items[+button.dataset.supply];
      if(!journal.open||!button.isConnected||nearby()!==stall||full(item)||state.coins<item.price)return;
      if(plants){
        if(commit({coins:state.coins-item.price,plants:[...state.plants,{id:item.id,place:null,home:'cabin'}]}))
          supplies(home,`${item.name} delivered to Fern Cabin · Plant storage`,plantCatalog);
        return;
      }
      if(outdoors){
        const kits=[...state.garden.kits,{id:item.id,place:null}];
        if(commit({coins:state.coins-item.price,garden:{...state.garden,kits}}))
          supplies(home,`${item.name} added to Backpack → Inventory`,outdoorCatalog);
        return;
      }
      const purchase={coins:state.coins-item.price,owned:[...state.owned,item.id]};
      let receipt=`${item.name} ${stall===home?'delivered to Fern Cabin':'added to Backpack → Gear'}`;
      if(cabinFurniture.includes(item)){
        // Only free up the new furniture's footprint. Keep ownership and tank contents.
        const pots=state.plants.filter(p=>cabin.displacedBy(item.id,p.place));
        const tanks=aquariumCatalog.filter(t=>cabin.displacedBy(item.id,state.aquariumPlaces[t.id],t));
        if(pots.length)purchase.plants=state.plants.map(p=>pots.includes(p)?{...p,place:null}:p);
        if(tanks.length){
          purchase.aquariumPlaces={...state.aquariumPlaces};
          for(const tank of tanks)purchase.aquariumPlaces[tank.id]=null;
        }
        if(pots.length||tanks.length)receipt+=' · Overlapping items moved to storage under Decorate';
      }
      if(!commit(purchase))return;
      if(purchase.plants)cabin.plants.refresh();
      supplies(stall,receipt,section);
    };
  }
  function placeAquarium(item,place){
    if(!cabin.indoors||!hasItem(item.id))return false;
    return commit({aquariumPlaces:{...state.aquariumPlaces,[item.id]:place}});
  }
  function centerPage(active,content,message){
    const sections=[
      ['projects','Projects',projects],
      ['fragments','Coral Fragments',coralFragments]
    ];
    const tabs=`<div class="garmentTabs conservationTabs" role="group" aria-label="Conservation Center sections">
      ${sections.map(([id,label])=>`<button id="${id}" aria-pressed="${active===id}">${label}</button>`).join('')}
      </div>`;
    page(stalls.indexOf(center),center.name,tabs+content,message);
    for(const [id,,show] of sections)$(id).onclick=()=>show();
  }
  function coralFragments(message){
    centerPage('fragments',`<p>Grow each fragment for 12 game hours in a cabin aquarium, then transplant it on an ocean dive.</p>
      <div class="shopRows">${coralTypes.map(({id,name,price},i)=>`<div>${restoration.badge(id)}
        <span>${name}<small>${restoration.fragments(id)} in Backpack</small></span>
        <button data-fragment="${i}" ${state.coins<price?'disabled':''}>Buy · ${price}</button></div>`).join('')}</div>
      <small>Aquariums are sold at the Home booth.</small>`,message);
    for(const b of journal.querySelectorAll('[data-fragment]'))b.onclick=()=>{
      const {id,name,price}=coralTypes[+b.dataset.fragment];
      if(!journal.open||nearby()!==center||state.coins<price)return;
      const fragmentsBought={...state.fragmentsBought,[id]:(state.fragmentsBought[id]||0)+1};
      if(commit({coins:state.coins-price,fragmentsBought}))coralFragments(`${name} added to Animal carrier → Corals`);
    };
  }
  function projects(){
    const list=conservation.projects;
    const done=list.filter(p=>hasItem(p.key)).length;
    centerPage('projects',`<p>${done} of ${list.length} projects complete · One-time funding</p>
      <div class="shopRows">${list.map((p,i)=>`<div>
        <span>${p.title}<small>${p.name} · ${hasItem(p.key)?'Completed':`${p.cost} coins`}</small></span>
        <button data-project="${i}">${hasItem(p.key)?'Results':'Review'}</button></div>`).join('')}</div>
      <small>Sell prints or finish photo jobs to fund a project.</small>`);
    for(const b of journal.querySelectorAll('[data-project]'))b.onclick=()=>review(list[+b.dataset.project]);
  }
  function review(p){
    const funded=hasItem(p.key),short=p.cost-state.coins;
    page(stalls.indexOf(center),p.title,`<div class="projectPlan">
      <strong>${p.name} · ${funded?'Completed':'At risk'}</strong>
      ${funded?`<p>${p.result}</p>`:`<p>${p.threat}</p><p>${p.plan}</p>
      <button class="primary" id="fundProject" ${short>0?'disabled':''}>${p.action} · ${p.cost} coins</button>
      <small>${short>0?`${short} more coins needed`:`One-time payment · ${-short} coins remaining after funding`}</small>`}
      </div><div class="garmentTabs"><button id="allProjects">All projects</button><button id="visitSite">Show on map</button></div>`);
    $('allProjects').onclick=()=>projects();
    $('visitSite').onclick=()=>{
      if(nearby()!==center)return;
      stop();
      conservation.track(p);
      minimap.open(false,'project');
    };
    if(!funded)$('fundProject').onclick=()=>{
      if(!journal.open||nearby()!==center||hasItem(p.key)||state.coins<p.cost)return;
      if(commit({coins:state.coins-p.cost,owned:[...state.owned,p.key]}))review(p);
    };
  }
  function placePlant(index,place,pack=false){
    const site=cabin.indoors||cabin.plants.atPorch()?'cabin':garden.inside()?'collection':null;
    const plant=state.plants[index];
    if(!site||!plant||(!plant.carried&&plant.home!==site))return false;
    if(pack&&(plant.carried||place))return false;
    if(place&&(place.display!=null?'collection':'cabin')!==site)return false;
    if(place?.outdoor&&place.z< -1.9)return false;
    if(place?.display!=null&&(!Number.isInteger(place.display)||!displaySpots[place.display]||
      state.plants.some((p,i)=>i!==index&&p.place?.display===place.display)))return false;
    const plants=state.plants.slice();
    plants[index]={...plant,place,carried:pack,home:pack?null:site};
    if(!commit({plants}))return false;
    if(site==='collection'&&(place||plant.place))garden.refreshDisplays();
    return true;
  }
  function clothes(piece='Raincoat',message){
    const items=catalog.filter(c=>c.piece===piece);
    page(2,'Trail wear',`<div class="garmentTabs">${pieces.map(p=>`<button data-garment="${p}" aria-pressed="${p===piece}">${p}</button>`).join('')}</div>
      <div class="shopRows garments">${items.map(({name,price,color},i)=>{
        const owned=owns(piece,color);
        return `<div><i style="background:${color}"></i><span>${name}<small>${piece}</small></span>
          <button data-buy="${i}" ${owned||price>state.coins?'disabled':''}>${owned?'Owned':`Buy · ${price}`}</button></div>`;
      }).join('')}</div><button id="closet" class="plain">Open inventory</button>`,message);
    for(const b of journal.querySelectorAll('[data-garment]'))b.onclick=()=>clothes(b.dataset.garment);
    for(const b of journal.querySelectorAll('[data-buy]'))b.onclick=()=>{
      const item=items[+b.dataset.buy];
      if(owns(piece,item.color)||state.coins<item.price)return;
      if(commit({coins:state.coins-item.price,owned:[...state.owned,item.id]}))
        clothes(piece,`${item.name} ${piece} added to your inventory`);
    };
    $('closet').onclick=dressUp;
  }
  function equip(piece,color){
    if(!pieces.includes(piece)||!owns(piece,color))return false;
    if(!commit({outfit:{...state.outfit,[piece]:color}}))return false;
    walker.dye(piece,color);return true;
  }
  function wardrobe(piece){
    return [{name:'Original',color:''},...catalog.filter(item=>item.piece===piece&&owns(piece,item.color))]
      .map(item=>({...item,equipped:(state.outfit?.[piece]||'')===item.color}));
  }

  function seasonalShop(message){
    const ids=[['tulip','cherry'],['palm','sunflower'],['orange','lavender'],['pine','fern']][seasonIndex()];
    const goods=ids.map(id=>plantCatalog.find(p=>p.id===id));
    const cost=p=>Math.floor(p.price*.7);
    page(8,`${currentSeason()} flower cart`,`
      <p>Visiting on the first day of ${currentSeason().toLowerCase()}, 8 AM – 6 PM. Today’s plants are 30% off.</p>
      <div class="shopRows">${goods.map((p,i)=>`<div><img class="specimen" src="${plantImage(p)}" alt="">
        <span>${p.name}<small>${p.description}</small></span>
        <button data-bloom="${i}" ${state.coins<cost(p)?'disabled':''}>Buy · ${cost(p)}</button></div>`).join('')}</div>
      <small>Plants go straight into Backpack → Plants.</small>`,message);
    for(const b of journal.querySelectorAll('[data-bloom]'))b.onclick=()=>{
      const p=goods[+b.dataset.bloom];
      if(!journal.open||!b.isConnected||nearby()!==merchant||state.coins<cost(p))return;
      if(commit({coins:state.coins-cost(p),plants:[...state.plants,{id:p.id,carried:true,place:null,home:null}]}))
        seasonalShop(`${p.name} added to your Backpack.`);
    };
  }
  let destination=null;
  const hit=new THREE.Vector3(),localRay=new THREE.Ray();
  function canHike(){return !cabin.indoors&&!swim.active&&!aboard()&&!voyage&&beach.island===0}
  function nearby(){
    if(!square.visible||lens||jump||!canHike())return;
    let closest,best=Infinity;
    for(const p of counters){
      if(p===merchant&&!merchant.present())continue;
      const dx=player.x-p.x,dz=player.z-p.z,forward=dx*p.s+dz*p.c;
      if((p!==merchant&&forward<.5)||Math.abs(forward)>3.6||Math.abs(dx*p.c-dz*p.s)>2.05)continue;
      const dist=dx*dx+dz*dz;
      if(dist<best){best=dist;closest=p}
    }
    return closest;
  }
  function open(stall){
    if(!stall||nearby()!==stall)return;
    destination=null;
    if(stall===merchant)return seasonalShop();
    if(stall===center)return projects();
    if(stall===guides)return tours();
    if(stall===adoption)return trails.openAdoption();
    if(stall===equipment||stall===home)return supplies(stall);
    [prints,jobs,clothes][stalls.indexOf(stall)]();
  }
  // Follow the cobbles on the way in from the bridge and between shops.
  // Fall back to ordinary pathfinding if the player has furnished the lane.
  function streetRoute(x,z){
    const u=player.x-marketSite.x,end=x-marketSite.x;
    const fromBridge=u>22&&player.z>footbridge.z-10&&player.z<footbridge.z+10;
    if(!fromBridge&&(!inMarketSquare(player.x,player.z)||Math.abs(u-end)<5))return pathTo(x,z);
    const start=fromBridge?22:u,entry=streetPoint(start);
    const steps=pathTo(entry.x,entry.z);
    const n=Math.ceil(Math.abs(end-start)/2);
    for(let j=1;j<=n;j++){
      const p=streetPoint(mix(start,end,j/n)),last=steps.at(-1)||player;
      if(!lineFree(last.x,last.z,p.x,p.z,canWalk))return pathTo(x,z);
      steps.push(p);
    }
    const last=steps.at(-1)||player;
    if(!lineFree(last.x,last.z,x,z,canWalk))return pathTo(x,z);
    steps.push({x,z});
    return steps;
  }
  function hike(stall){
    if(!canHike()){
      journal.close();toast('Return to the mainland first · Fern Market is across the bridge west of the cabin');return;
    }
    if(journal.open)journal.close();
    stop();
    if(stall&&nearby()===stall)return open(stall);
    const {x,z}=stall?stall.point(0,stall===merchant?-2:2.35):marketSite;
    route=streetRoute(x,z);
    if(stall)destination={stall,route};
    else toast('Walking to Fern Market · Select a booth to visit');
  }
  function pick(ray){
    if(lens||jump||!square.visible||!canHike())return false;
    let closest=null,distance=Infinity;
    for(const s of counters){
      if(s===merchant&&!merchant.present())continue;
      localRay.copy(ray).applyMatrix4(s.inverse);
      if(!localRay.intersectBox(s.bounds,hit))continue;
      const d=localRay.origin.distanceToSquared(hit);
      if(d<distance){closest=s;distance=d}
    }
    if(closest)hike(closest);
    return !!closest;
  }
  function update(){
    conservation.update();
    updateJobGuide();
    square.visible=Math.abs(player.x-marketSite.x)<65&&Math.abs(player.z-marketSite.z)<65;
    if(square.visible)animate(time,sky.night,sky.dusk);
    if(!destination)return;
    if(destination.route!==route)destination=null;
    else if(!route.length){const {stall}=destination;destination=null;open(stall)}
  }
  return {capture,progress,kit,bindKit,priceLabel,jobStatus,equip,wardrobe,hike,pick,update,nearby,open,
    get projectTarget(){return conservation.target},stopProjectTracking:()=>conservation.track(null),
    get garden(){return state.garden},saveGarden,visitHome:()=>hike(home),
    placeAquarium,aquariumPlace:item=>state.aquariumPlaces[item.id],fragmentsBought:id=>state.fragmentsBought[id]||0,
    get plants(){return state.plants},placePlant,hasItem,visitEquipment:()=>hike(equipment),atGuides:()=>nearby()===guides,adoption};
}
