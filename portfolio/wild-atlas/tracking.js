// The field guide and this page select the same encounter.
function createTracking(scene,shore){
  const key='wild-atlas:trail-dog:v1';
  let saved;
  try{saved=JSON.parse(worldStorage.getItem(key))}catch{}
  let adopted=saved?.adopted===true,along=adopted&&saved?.along!==false,lead=saved?.lead!==false;
  const finds=new Set(Array.isArray(saved?.finds)?saved.finds:[]);
  const ranks=['Pup','Scout','Tracker','Trail expert'],milestones=[0,1,3,6];
  const rank=()=>milestones.filter(n=>finds.size>=n).length-1;
  const reach=()=>along?36+rank()*10:30;
  function save(){
    try{worldStorage.setItem(key,JSON.stringify({adopted,along,lead,finds:[...finds]}))}catch{}
  }
  const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
  const ashore=()=>!cabin.indoors&&!voyage&&!swim.active&&!aboard()&&!marine(beach);
  const local=a=>a&&a.region.island===beach.island&&available(a);
  const identity=a=>`${a.region.id}:${a.id}`;
  const signs={
    paw:'Paw prints',hoof:'Hoofprints',claw:'Scratch marks',feather:'Feathers',
    leaf:'Nibbled leaves',eddy:'Ripples'
  };
  function sign(a){
    const {name,kind,motion}=species[a.id];
    if(kind==='bird'||motion==='perch'||/eagle|macaw|toucan|owl|woodpecker|roadrunner|flamingo|ptarmigan|hornbill|mallard|quetzal|penguin|crane/i.test(name))return 'feather';
    if(/deer|elk|sheep|zebra|giraffe|moose|ibex|goat|bison|musk ox|gemsbok|gazelle|boar|yak/i.test(name))return 'hoof';
    if(motion==='flutter'||/butterfly|firefly|bee|dragonfly|ladybug/i.test(name))return 'leaf';
    if(/bear|tiger|lizard|scorpion|tortoise|chameleon|diamondback|crab|lobster/i.test(name))return 'claw';
    return kind==='pool'?'eddy':'paw';
  }
  function clues(a){
    const kind=sign(a);
    if(kind==='claw'&&/bear|tiger/i.test(species[a.id].name))return ['claw','paw','paw'];
    if(kind==='paw'&&/fox|panda/i.test(species[a.id].name))return ['paw','paw','claw'];
    return [kind];
  }

  let subject=null,reward='';
  function record(a){
    // Observing clears tracking before journal.record; the shutter clears it after.
    if(!along||!ashore()||a!==(tracking||subject)||!local(a)||distance(player,a)>cameraRange(a))return;
    const id=identity(a);
    if(finds.has(id))return;
    const before=rank();
    finds.add(id);save();
    reward=rank()>before?`Pip is now a ${ranks[rank()]} · ${reach()} m search range`:
      `Pip found the ${species[a.id].name.toLowerCase()} · ${finds.size} finds`;
  }

  const portrait=`<svg class="pip" viewBox="0 0 84 84" aria-hidden="true">
    <circle cx="42" cy="42" r="42" fill="#b8dfce"/>
    <path fill="#fff4d7" d="M14 73L26 55H58L70 73Q42 95 14 73"/>
    <path fill="#d64c28" d="M20 56L42 78L64 56Z"/>
    <path fill="#492f2b" d="M12 39L14 8Q17 3 33 21H51Q67 3 70 8L72 39L65 54L42 67L19 54Z"/>
    <path fill="#d77a38" d="M18 15L28 23L18 31ZM66 15L56 23L66 31ZM13 43L34 38H50L71 43L62 56L42 62L22 56Z"/>
    <path fill="#fff4d7" d="M37 20H47L46 36L58 51L55 60L42 66L29 60L26 51L38 36Z"/>
    <path d="M24 32L31 30M53 30L60 32" stroke="#fab465" stroke-width="4"/>
    <g fill="#231d23"><circle cx="28" cy="39" r="4"/><circle cx="56" cy="39" r="4"/>
    <path d="M34 49Q42 45 50 49L48 53L42 57L36 53Z"/></g>
    <path d="M35 57Q42 63 49 57" stroke="#492f2b" stroke-width="2.5"/>
    <path d="M38 60Q42 71 46 60" fill="#ef8172"/>
    <path d="M27 38h.3M55 38h.3" stroke="white" stroke-width="2.6"/>
  </svg>`;
  function openAdoption(){
    if(market.nearby()!==market.adoption)return;
    const action=!adopted?'Adopt Pip · Free':along?'Let Pip rest here':'Take Pip along';
    openPage(`<div class="trail-page">
      <div class="label">Fern Market · Nia</div><h2 id="title">Dog adoption</h2>
      <section class="trail-pup">
        <div>${portrait}<div><strong>Pip</strong><small>${adopted?ranks[rank()]:'Sheepdog'}</small>
          <p>${!adopted?'“Pip loves a long walk and has a nose for wildlife. Would you like to take him home?”':
            along?'“Pip can stay with me while you explore. Call him back whenever you like.”':
            '“Pip’s been keeping me company. Ready for another walk?”'}</p>
        </div></div>
        <div class="trail-commands"><button class="primary" id="adoptDog">${action}</button></div>
      </section>
      <p>${adopted?`${finds.size} tracked ${finds.size===1?'find':'finds'} · `:''}Use Tracks &amp; dog (H) to follow wildlife together.</p>
    </div>`);
    $('adoptDog').onclick=()=>{
      if(!journal.open||market.nearby()!==market.adoption)return;
      const first=!adopted;
      adopted=true;along=!along;save();
      journal.close();
      toast(first?'Welcome, Pip! Press H to find a trail':along?'Pip is coming along':'Pip is resting with Nia');
    };
  }
  function open(){
    if(voyage||jump||cabin.indoors)return;
    if(lens)setLens(null);
    const land=ashore(),level=rank(),next=milestones[level+1];
    const candidates=land?encounters.filter(a=>local(a)&&a!==tracking&&distance(player,a)<=reach()):[];
    // Prefer a new discovery a short walk away to an animal already at our feet.
    const score=a=>distance(player,a)+(guide.has(a)?14:0)+(distance(player,a)<sightingRange(a)?24:0);
    candidates.sort((a,b)=>score(a)-score(b));
    const choices=candidates.slice(0,5);
    const pick=candidates.find(a=>!finds.has(identity(a)))||choices[0];
    const label=a=>species[a.id].name;
    const active=tracking&&(land&&local(tracking)&&distance(player,tracking)<=reach()?
      `${Math.ceil(distance(player,tracking))} m`:'Trail paused');
    const commands=along?`
      <button class="primary" id="pipSearch" ${pick?'':'disabled'}>Find a trail</button>
      <button id="pipLead">${lead?'Heel':'Lead'}</button>
      <button id="pipCall">Rest</button>`:
      `<button id="pipCall" class="primary">${adopted?'Call Pip':'Visit adoption center'}</button>`;
    const training=!adopted?'Adopt Pip for free at Fern Market. He can sniff out nearby animals.':
      !along?'Pip is resting. Call your dog back to search together.':
      swim.active?swim.down?'Pip is diving beside you. His scuba gear comes off when you surface.':'Pip is paddling beside you. Dive and he’ll follow in his own gear.':
      aboard()?'Pip is aboard. He’ll swim or dive with you when you jump in.':
      `${lead?'Pip scouts ahead.':'Pip walks at your side.'} ${next?`Log ${next-finds.size} more tracked ${next-finds.size===1?'find':'finds'} to search ${reach()+10} m.`:'Pip knows the longest search routes.'}`;
    openPage(`<div class="trail-page">
      <div class="label">Backpack</div><h2 id="title">Tracks &amp; dog</h2>
      <section class="trail-pup">
        <div>${portrait}<div><strong>${adopted?'Pip':'Meet Pip'}</strong>
          ${adopted?`<small>${ranks[level]} · ${finds.size} ${finds.size===1?'find':'finds'}</small>`:''}
          <p>${training}</p></div></div>
        <div class="trail-commands">${commands}</div>
      </section>
      ${tracking?`<button class="trail-active" id="trailStop"><span>${label(tracking)} · ${active}</span>Stop</button>`:''}
      ${land?`<div class="label">Nearby signs · ${reach()} m</div>
        ${choices.length?`<div class="tool-list">${choices.map((a,i)=>`<button data-trail="${i}">
          <img alt="" src="${stamp(sign(a)).image.toDataURL()}">
          <span>${label(a)}<small>${signs[sign(a)]} · ${Math.ceil(distance(player,a))} m${distance(player,a)<sightingRange(a)?' · In reach':''}</small></span>
          <b>Track</b></button>`).join('')}</div>`:
          `<p>${tracking?'No other fresh signs nearby.':'No fresh signs here. Try another clearing or pick an animal in the field guide.'}</p>`}
        <p>Follow the marks on foot. ${audio?.on?'Listen for sounds from the animal’s direction.':'Turn on nature sounds for directional clues.'}
          ${along?'Observe or photograph each tracked species once per region to train Pip.':''}</p>`:
        '<p>Pick up trails on shore. Use the field guide to track marine life.</p>'}
      <button id="trailGuide" class="plain">Open field guide</button>
    </div>`);
    function start(a){
      trackAnimal(a);
      toast(`${along&&lead?'Follow Pip':signs[sign(a)]} · ${label(a)}`);
    }
    for(const b of journal.querySelectorAll('[data-trail]'))b.onclick=()=>start(choices[b.dataset.trail]);
    $('trailGuide').onclick=()=>guide.open();
    if(tracking)$('trailStop').onclick=()=>{tracking=null;subject=null;open()};
    $('pipCall').onclick=()=>{
      if(!adopted)return market.hike(market.adoption);
      along=!along;save();open();
    };
    if(along){
      $('pipLead').onclick=()=>{lead=!lead;save();open()};
      if(pick)$('pipSearch').onclick=()=>{lead=true;save();start(pick)};
    }
  }

  // Canvas north is the direction of travel. Reuse the same outlined marks
  // in the kit and on both light sand and dark forest floors.
  const stamps=new Map();
  function stamp(kind){
    if(stamps.has(kind))return stamps.get(kind);
    const tile=document.createElement('canvas');tile.width=tile.height=128;
    const c=tile.getContext('2d'),dark='#452d24',light='#ffe5a2';
    c.lineJoin=c.lineCap='round';
    function draw(path,fill=dark,edge=light,width=5){
      c.fillStyle=fill;c.strokeStyle=edge;c.lineWidth=width;
      c.stroke(path);c.fill(path);
    }
    function oval(x,y,w,h,angle){
      const path=new Path2D();path.ellipse(x,y,w,h,angle,0,Math.PI*2);draw(path);
    }
    if(kind==='paw'){
      draw(new Path2D('M33 87 Q64 30 95 87 Q108 119 70 106 Q64 103 58 106 Q20 119 33 87Z'));
      for(const s of [-1,1]){
        oval(64+s*15,32,11,17,.14*s);oval(64+s*40,54,10,15,.38*s);
      }
    }else if(kind==='hoof'){
      for(const s of [-1,1]){
        c.save();c.translate(64,0);c.scale(s,1);
        draw(new Path2D('M12 14 Q49 39 40 85 Q19 98 6 82 Q4 39 12 14Z'));
        oval(26,106,8,6,0);c.restore();
      }
    }else if(kind==='claw'){
      for(let i=-1;i<=1;i++){
        c.save();c.translate(i*28,Math.abs(i)*7);
        draw(new Path2D('M42 107 Q40 49 83 8 Q61 48 57 84Z'),dark,'#ffd27b',6);
        c.restore();
      }
    }else if(kind==='eddy'){
      for(let i=0;i<3;i++){
        const y=18+i*32;
        draw(new Path2D(`M14 ${y+14}Q64 ${y-19} 114 ${y+14}Q64 ${y+1} 14 ${y+14}Z`),'#99f2df','#24534f');
      }
    }else{
      const feather=kind==='feather';
      draw(new Path2D(feather?'M42 95 Q9 30 98 8 L90 41 L76 51 L89 48 Q77 86 42 95Z':
        'M36 99 Q2 50 92 10 Q75 39 106 39 L99 63 Q74 58 82 85 Q60 103 36 99Z'),
        feather?'#3a928d':'#98bb53',dark,9);
      draw(new Path2D('M42 95 Q10 32 98 8 Q66 47 42 95Z'),feather?'#fff7db':'#e6f19a',light,3);
      c.strokeStyle=dark;c.lineWidth=5;
      c.stroke(new Path2D('M29 116 Q58 54 83 28 M63 59 L78 54 M52 77 L70 70'));
    }
    const map=new THREE.CanvasTexture(tile);map.colorSpace=THREE.SRGBColorSpace;
    stamps.set(kind,map);return map;
  }

  // Keep a short, fixed pool of decals. Warp each grid onto the height field
  // only when laying a trail, never per vertex on the render loop.
  const marks=group(scene),slots=[];
  function lay(i,p,kind){
    let m=slots[i];
    if(!m){
      m=new THREE.Mesh(new THREE.PlaneGeometry(1,1,4,4),new THREE.MeshBasicMaterial({
        transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
      }));
      marks.add(m);slots.push(m);
    }
    m.material.map=stamp(kind);
    const {position,uv}=m.geometry.attributes,s=Math.sin(p.angle),c=Math.cos(p.angle);
    const size=kind==='feather'||kind==='claw'?.94:.76;
    m.position.set(p.x,shore.height(p.x,p.z),p.z);
    for(let j=0;j<position.count;j++){
      const u=(uv.getX(j)-.5)*size,v=(uv.getY(j)-.5)*size;
      const dx=v*s-u*c,dz=v*c+u*s;
      position.setXYZ(j,dx,shore.height(p.x+dx,p.z+dz)-m.position.y+.042,dz);
    }
    position.needsUpdate=true;m.geometry.computeBoundingSphere();
    m.visible=true;
  }
  const dry=(x,z)=>shore.height(x,z)>(z<frontier?wildWater(x,z):shore.tide)-.28;
  const passable=(x,z,margin=.16)=>canWalk(x,z,margin)&&dry(x,z);
  const clear=(a,b)=>lineFree(a.x,a.z,b.x,b.z,passable);
  const point=(p,angle,d)=>({x:p.x+Math.sin(angle)*d,z:p.z+Math.cos(angle)*d});
  const bearing=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
  let trail=[],origin,goal,recheck=0;
  function plan(a){
    origin={x:player.x,z:player.z};goal={x:a.x,z:a.z};
    trail=[];recheck=1.6;
    const angle=bearing(player,a),d=distance(player,a),limit=Math.min(21,d-sightingRange(a)*.55);
    // Aim for a lookout, not the animal's exact cell (often a tree or pool).
    let route=[];
    for(let r=limit;r>.8;r-=.65){
      const end=point(player,angle,r);
      if(!passable(end.x,end.z,.2))continue;
      route=pathTo(end.x,end.z,false,{from:origin,passable,spacing:.64,limit:5000});
      break;
    }
    // A river can disconnect the search grid. Show only the reachable
    // approach to the bank, then let Pip point across the gap.
    if(!route.length){
      let edge=origin;
      for(let r=.3;r<=limit;r+=.3){
        const p=point(origin,angle,r);
        if(!clear(edge,p))break;
        edge=p;
      }
      if(edge!==origin)route.push(edge);
    }
    const kinds=clues(a);
    let last=origin,gap=1.06;
    for(const next of route){
      if(!clear(last,next))break;
      const yaw=bearing(last,next),length=distance(last,next);
      for(;gap<length&&trail.length<16;gap+=1.27){
        const p=point(last,yaw,gap),side=trail.length%2?1:-1;
        const offset=point(p,yaw+Math.PI/2,.12*side);
        const hit=passable(offset.x,offset.z,.22)?offset:p;
        hit.angle=yaw+.085*side;
        lay(trail.length,hit,kinds[trail.length%kinds.length]);
        trail.push(hit);
      }
      gap-=length;last=next;
      if(trail.length===16)break;
    }
    for(let i=trail.length;i<slots.length;i++)slots[i].visible=false;
  }
  function followTrail(a,dt){
    recheck-=dt;
    let index=0,best=origin?distance(player,origin):Infinity;
    for(let i=0;i<trail.length;i++){
      const d=distance(player,trail[i]);
      if(d<best){best=d;index=i+1}
    }
    // Leave signs pinned to the ground as the player walks past them.
    if(!origin||best>2.1||distance(goal,a)>1.8||
      (recheck<=0&&(distance(goal,a)>.75||index>=trail.length-2&&distance(player,origin)>1))){
      plan(a);index=0;
    }
    for(let i=0;i<trail.length;i++){
      const m=slots[i],p=trail[i],d=distance(player,p);
      m.visible=i>=index-1&&d<16;
      if(!m.visible)continue;
      m.position.y=shore.height(p.x,p.z);
      m.material.opacity=smooth(.32,1,d)*smooth(16,11,d)*(i<index?.32:.96);
    }
    return index;
  }

  // Black-and-tan sheepdog. One instanced mesh per moving joint, sharing
  // the game's faceted gem and a single vertex-tinted coat material.
  function makeDog(){
    const body=group(scene),material=new THREE.MeshStandardMaterial({roughness:.88});
    body.name='Pip';
    body.visible=false;
    const coat=0x48302b,tan=0xd77936,cream=0xfff1d2,ink=0x241e23;
    const tmp=new THREE.Object3D();
    function part(x,y,z,pieces){
      const joint=new THREE.InstancedMesh(gem,material,pieces.length);
      pieces.forEach(([color,u,v,w,sx,sy,sz,rx=0,ry=0,rz=0],i)=>{
        tmp.position.set(u,v,w);tmp.rotation.set(rx,ry,rz);tmp.scale.set(sx,sy,sz);
        tmp.updateMatrix();joint.setMatrixAt(i,tmp.matrix);joint.setColorAt(i,new THREE.Color(color));
      });
      joint.position.set(x,y,z);joint.castShadow=joint.receiveShadow=true;
      body.add(joint);return joint;
    }
    const back=part(0,.44,0,[
      [tan,0,-.03,0,.215,.19,.43],[coat,0,.04,-.035,.24,.21,.45],
      [cream,0,.04,.255,.235,.26,.22],[cream,0,.15,.24,.26,.19,.225],
      [0xdd4825,0,.19,.3,.267,.094,.236,-.35],[0xffbe38,0,.115,.519,.052,.06,.032]
    ]);
    const face=[
      [coat,0,0,0,.294,.255,.26],[cream,0,.085,.175,.074,.17,.092],
      [cream,0,-.086,.231,.165,.114,.142],[0xe8796f,0,-.18,.309,.057,.06,.033],
      [ink,0,-.044,.347,.079,.058,.049]
    ];
    const legs=[];
    for(const s of [-1,1]){
      face.push([coat,.178*s,.178,-.064,.098,.206,.095,-.24,0,-s*.4],
        [tan,.181*s,.216,.009,.058,.116,.038,-.18,0,-s*.4],
        [tan,.172*s,-.076,.114,.101,.091,.111],
        [tan,.127*s,.101,.181,.055,.03,.042,0,0,-s*.24],
        [ink,.129*s,.031,.222,.042,.05,.038],
        [0xffffff,.126*s,.049,.254,.015,.015,.011]);
      for(const end of [-1,1]){
        const leg=part(s*.135,.416,end*.256,[
          [end===1?cream:tan,0,-.126,0,.085,.185,.096],
          [cream,0,-.285,0,.065,.118,.067],[cream,0,-.359,.035,.081,.061,.108]
        ]);
        legs.push({leg,phase:s*end,end});
      }
    }
    const head=part(0,.777,.368,face);
    const tail=part(0,.5,-.32,[
      [coat,0,.089,-.17,.102,.11,.259,.48],
      [cream,0,.228,-.364,.084,.1,.155,.91]
    ]);
    // Attach the mask to the head, cylinders to the spine and flippers to
    // the rear paws so the equipment follows the same joints as the coat.
    const navy=0x102d40,teal=0x17cbc5,lemon=0xffbd26;
    const harness=[],mask=[
      [navy,0,.025,0,.323,.075,.26],
      [teal,0,.027,.226,.319,.16,.119],
      [navy,0,.026,.252,.294,.138,.118],
      [navy,0,-.15,.347,.105,.091,.069],
      [lemon,0,-.15,.398,.065,.06,.032]
    ];
    for(const s of [-1,1]){
      mask.push([0x80e2ee,s*.132,.028,.314,.126,.101,.072],
        [0xffffff,s*.132-.035,.064,.374,.041,.016,.012,0,0,.45]);
      harness.push([teal,s*.185,.015,-.05,.103,.2,.337],
        [lemon,s*.12,.27,-.065,.127,.127,.33],
        [navy,s*.12,.266,-.233,.132,.131,.051],
        [navy,s*.12,.266,.099,.132,.131,.048],
        [navy,s*.12,.265,.242,.061,.063,.077]);
    }
    harness.push([navy,.273,.187,.197,.031,.036,.255,-.14,-.48],
      [navy,.346,.173,.52,.033,.033,.212,-.12,.23],
      [navy,.207,.171,.693,.032,.032,.2,0,-1.42]);
    const visor=part(0,0,0,mask),pack=part(0,0,0,harness);
    head.add(visor);back.add(pack);
    const gear=[visor,pack];
    for(const {leg,end} of legs)if(end<0){
      const fin=part(0,-.42,0,[[navy,0,.032,.02,.104,.105,.125],
        [teal,0,-.147,.024,.141,.22,.046],[lemon,0,-.276,.025,.119,.046,.05]]);
      leg.add(fin);gear.push(fin);
    }
    const bubbles=new THREE.InstancedMesh(gem,new THREE.MeshBasicMaterial({
      color:0xc2ffff,transparent:true,opacity:.62,depthWrite:false
    }),8);
    bubbles.frustumCulled=false;body.add(bubbles);
    function breathe(){
      for(let i=0;i<bubbles.count;i++){
        const age=(time*.72+i/bubbles.count)%1;
        tmp.position.set(.08+.17*Math.sin(i*4+age*4),.56+1.52*age,.68-age*.42+.09*Math.cos(i));
        tmp.rotation.set(0,0,0);
        tmp.scale.setScalar((.024+.013*(i%3))*Math.sin(Math.PI*age));
        tmp.updateMatrix();bubbles.setMatrixAt(i,tmp.matrix);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    }
    let step=0,stroke=0,paddle=0;
    function animate(dt,speed,working,pointing,wet=0,diving=false,lift=0){
      paddle=mix(paddle,wet,1-Math.exp(-dt*12));
      stroke+=dt*(5+clamp(speed/4)*5);
      for(const piece of gear)piece.visible=diving;
      bubbles.visible=diving&&swim.down;
      if(bubbles.visible)breathe();
      step+=dt*speed*5.6;
      const run=clamp(speed/3),bob=.03*run*Math.abs(Math.sin(step));
      back.position.y=.44+bob;
      head.position.y=.777+bob-(working&&!pointing?.155:0);
      head.position.z=working&&!pointing?.47:.368;
      head.rotation.x=working&&!pointing?.69+.15*Math.sin(time*8):-.08+.052*Math.sin(time*3);
      head.rotation.z=pointing?.14:.056*Math.cos(time*2);
      tail.rotation.y=(working?.61:.4)*Math.sin(time*(working?11:6));
      tail.rotation.x=pointing?.55:.12;
      for(const {leg,phase} of legs)leg.rotation.x=run*phase*.62*Math.sin(step);
      if(pointing)legs[1].leg.rotation.x=-.68;
      if(lift){
        head.rotation.x-=lift*.17;
        tail.rotation.x-=lift*.42;
        for(const {leg,end} of legs)leg.rotation.x=-end*lift*.98;
        return;
      }
      if(paddle>.001){
        head.position.y=mix(head.position.y,diving?.63:.82+.024*Math.sin(stroke),paddle);
        head.position.z=mix(head.position.z,diving?.457:.4,paddle);
        head.rotation.x=mix(head.rotation.x,diving?0:-.21,paddle);
        tail.rotation.y=.24*Math.sin(stroke);
        tail.rotation.x=mix(tail.rotation.x,-.25,paddle);
        for(const {leg,phase,end} of legs){
          const kick=end<0?(diving?1.47:1.04)+phase*.38*Math.sin(stroke):
            .22+phase*.82*Math.sin(stroke+.8);
          leg.rotation.x=mix(leg.rotation.x,kick,paddle);
        }
      }
    }
    return {body,animate};
  }
  let dog,offTrail=false,lastRipple=-1,hop=null;
  function showAtCenter(dt){
    const spot=market.adoption.perch;
    if(distance(player,spot)>33){if(dog)dog.body.visible=false;return}
    dog??=makeDog();
    offTrail=true;
    dog.body.visible=true;
    dog.body.position.copy(spot);
    dog.body.rotation.y=clamp(bearing(spot,player),-.72,.72);
    dog.animate(dt,0,false,false);
  }
  function rideAlong(dt){
    dog??=makeDog();
    offTrail=true;
    const {body}=dog;
    body.visible=boat.visible;
    body.position.set(.36,.43,.84).applyQuaternion(boat.quaternion).add(boat.position);
    body.rotation.y=boat.rotation.y;
    dog.animate(dt,0,false,false);
  }
  // Pip's footing is independent of whether the player is standing on a rock.
  function clearOfWalls(x,z,margin=.16){
    return inBounds(x,z)&&!treeAt(x,z,margin)&&!caveClosed(x,z)&&!blockedTerrain(x,z,margin)&&!photography.blocks(x,z,margin)&&!solidStructure(x,z,margin)&&
      (swim.active||landAt(x,z)===beach.island);
  }
  function dogRockAt(x,z,margin=.16){
    return rocksAt(x,z)?.some(b=>inside(b,x,z,margin)&&(!swim.active||b.top>player.y-.48));
  }
  function dogPassable(x,z,margin=.16){
    return clearOfWalls(x,z,margin)&&!dogRockAt(x,z,margin);
  }
  function planHop(p,dest,gap){
    const reach=Math.min(2.9,gap-(dest===player?.74:0));
    if(reach<.46)return;
    const angle=bearing(p,dest);
    const ahead=point(p,angle,Math.min(reach,.55));
    if(!dogRockAt(ahead.x,ahead.z)&&!dogRockAt(p.x,p.z))return;

    // Prefer a clear patch beyond the obstacle. On wider or clustered
    // boulders, use a high facet as a stepping stone for the next bound.
    let end,best=-Infinity;
    for(const turn of [0,.48,-.48]){
      for(let d=reach;d>=.45;d-=.18){
        const q=point(p,angle+turn,d);
        if(!lineFree(p.x,p.z,q.x,q.z,clearOfWalls))continue;
        const bare=dogPassable(q.x,q.z,.24);
        const ground=shore.height(q.x,q.z);
        const top=bare?ground:rockHeight(q.x,q.z);
        if(!bare&&top<ground+.08)continue;
        if(top<shore.water(q.x,q.z)-.62||distance(q,player)<.56)continue;
        const score=(bare?2:Math.min(1.6,top-ground))+.5*d-Math.abs(turn);
        if(score>best){best=score;end={...q,y:top}}
        if(bare)break;
      }
      if(end)break;
    }
    if(!end)return;
    const length=distance(p,end);
    let height=.38+length*.14;
    // Sample the real facets only at takeoff, including overlapping rocks.
    for(let i=1;i<16;i++){
      const t=i/16,f=smooth(.08,.92,t);
      const y=floorHeight(mix(p.x,end.x,f),mix(p.z,end.z,f));
      height=Math.max(height,(y+.14-mix(p.y,end.y,f))/(4*t*(1-t)));
    }
    hop={from:p.clone(),end,age:0,height,duration:.26+.09*length+.055*height};
    dog.body.rotation.y=bearing(p,end);
  }
  function bound(dt){
    const {from,end,duration,height}=hop;
    const t=clamp((hop.age+=dt)/duration),f=smooth(.08,.92,t),lift=4*t*(1-t);
    dog.body.position.set(mix(from.x,end.x,f),mix(from.y,end.y,f)+height*lift,mix(from.z,end.z,f));
    dog.animate(dt,0,false,false,0,false,lift);
    if(t===1){
      if(shore.water(end.x,end.z)>end.y-.04)sea.ripple(end.x,end.z,time);
      hop=null;
    }
  }
  function swimSpot(angle){
    for(const offset of [0,-.66,.66,-1.35,1.35,Math.PI]){
      const spot=point(player,angle+offset,1.65);
      if(!dogPassable(spot.x,spot.z)||pierAt(spot.x,spot.z))continue;
      if(parkedBoat&&distance(spot,parkedBoat)<1.95)continue;
      if(shore.height(spot.x,spot.z)>player.y-.5)continue;
      if(lineFree(player.x,player.z,spot.x,spot.z,dogPassable))return spot;
    }
    return player;
  }
  function followDog(dt,a,index){
    dog??=makeDog();
    const {body}=dog,p=body.position,working=lead&&!!a;
    const swimming=swim.active,diving=swimming&&swim.blend>.52;
    const heel=walker.body.rotation.y+(swimming?1.93:2.24);
    const reset=offTrail||!body.visible||(!hop&&distance(p,player)>7);
    offTrail=false;
    if(reset||swimming)hop=null;
    if(hop)return bound(dt);
    const atGoal=working&&distance(player,a)<=sightingRange(a);
    let dest=swimming?swimSpot(heel):null;
    if(reset){
      let spot=dest;
      for(let i=0;!spot&&i<8;i++){
        const q=point(player,heel+i*Math.PI/4,1.22);
        if(dogPassable(q.x,q.z,.22)&&lineFree(player.x,player.z,q.x,q.z,clearOfWalls))spot=q;
      }
      if(!spot&&onRock)spot=player;
      if(!spot){body.visible=false;return}
      p.set(spot.x,floorHeight(spot.x,spot.z),spot.z);body.visible=true;
      body.rotation.y=walker.body.rotation.y;
    }
    if(working&&!atGoal){
      for(let i=Math.min(index+1+rank(),trail.length-1);i>=index;i--){
        if(clear(p,trail[i])){dest=trail[i];break}
      }
    }
    if(!dest){
      const beside=point(player,heel,1.18);
      dest=dogPassable(beside.x,beside.z)&&lineFree(p.x,p.z,beside.x,beside.z,clearOfWalls)?beside:player;
    }
    const gap=distance(p,dest),speed=Math.min(10,Math.max(0,gap-(dest===player?.94:.14))*5);
    const moving=speed>.35,pointing=working&&!moving;
    const facing=swimming&&!moving?walker.body.rotation.y:bearing(p,moving?dest:working?a:player);
    const turn=facing-body.rotation.y;
    body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*11);
    let step=0;
    if(moving&&dt>0){
      if(!swimming){
        planHop(p,dest,gap);
        if(hop)return bound(dt);
      }
      const next=point(p,bearing(p,dest),Math.min(gap,dt*speed));
      if(dogPassable(next.x,next.z)||(!swimming&&clearOfWalls(next.x,next.z)&&
        Math.abs(floorHeight(next.x,next.z)-p.y)<.18)){
        step=distance(p,next);p.x=next.x;p.z=next.z;
      }
    }
    const ground=swimming?shore.height(p.x,p.z):floorHeight(p.x,p.z),surface=shore.water(p.x,p.z);
    const wet=swimming?1:smooth(.28,.55,surface-ground);
    const float=surface-.465+.022*Math.sin(time*4);
    const depth=swimming?mix(float,player.y-.4,swim.blend):float;
    const y=Math.max(ground,depth);
    p.y=reset||!wet?y:Math.max(ground,mix(p.y,y,1-Math.exp(-dt*15)));
    if(wet>.6&&swim.blend<.2&&time-lastRipple>(moving?.38:1.25)){
      sea.ripple(p.x,p.z,time);lastRipple=time;
    }
    dog.animate(dt,dt?step/dt:0,working,pointing,wet,diving);
  }

  // Short synthesized calls, steered in camera space without changing the
  // game's listener or creating a second audio context.
  let output,noiseBuffer,nextCall=0;
  function listen(a,dt){
    if(!a||!audio?.on||audio.ctx.state!=='running'){
      output?.disconnect();output=null;nextCall=0;return;
    }
    const {ctx}=audio,d=distance(player,a),dx=a.x-player.x,dz=a.z-player.z;
    if(!output){
      const pan=ctx.createStereoPanner(),level=ctx.createGain(),filter=ctx.createBiquadFilter();
      level.gain.value=0;
      filter.connect(pan).connect(level).connect(audio.ambience);
      output={filter,pan,level,disconnect:()=>level.disconnect()};
    }
    const {filter,pan,level}=output,now=ctx.currentTime;
    pan.pan.setTargetAtTime((dx*view.cos-dz*view.sin)/(d||1),now,.04);
    filter.frequency.setTargetAtTime(3500-1750*(dx*view.sin+dz*view.cos)/(d||1),now,.06);
    level.gain.setTargetAtTime(.11/(1+d*.095),now,.04);
    nextCall-=dt;
    if(nextCall>0)return;
    nextCall=3.2+Math.random()*1.4;
    function note(delay,length,from,to,volume){
      const t=now+delay,env=ctx.createGain();
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(volume,t+.022);
      env.gain.exponentialRampToValueAtTime(.0001,t+length);env.connect(filter);
      let source;
      if(from){
        source=ctx.createOscillator();
        source.frequency.setValueAtTime(from,t);source.frequency.exponentialRampToValueAtTime(to,t+length);
      }else{
        if(!noiseBuffer){
          noiseBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.45),ctx.sampleRate);
          const data=noiseBuffer.getChannelData(0);
          for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        }
        source=ctx.createBufferSource();source.buffer=noiseBuffer;
      }
      source.connect(env);source.start(t);source.stop(t+length);
    }
    const kind=sign(a);
    if(kind==='feather'){
      const pitch=/owl/i.test(species[a.id].name)?480:1450+45*(a.id%12);
      note(0,.26,pitch,pitch*.7,.62);note(.21,.21,pitch*.81,pitch*1.3,.48);
    }else if(kind==='eddy'){
      note(0,.18,440,970,.63);note(.12,.19,600,1220,.47);
    }else{
      note(0,.35,0,0,.91);note(.22,.22,0,0,.68);
      if(kind!=='leaf'){note(.01,.18,188,84,.72);note(.24,.15,140,82,.51)}
    }
  }
  function update(dt){
    if(reward&&!journal.open){toast(reward);reward=''}
    if(along&&exploration.mode){
      dog??=makeDog();offTrail=true;marks.visible=false;listen(null,dt);
      const {body}=dog;
      const mode=exploration.mode;
      body.visible=!lens;
      if(mode==='tower'){
        const g=photography.tower;
        const x=g.x+2.2*Math.sin(g.angle),z=g.z+2.2*Math.cos(g.angle);
        body.position.set(x,shore.height(x,z),z);
        body.rotation.y=g.angle+Math.PI;
      }else{
        const vehicle=exploration.models[mode];
        body.position.set(mode==='kayak'?0:.51,mode==='kayak'?.23:.12,mode==='kayak'?-.86:0)
          .applyQuaternion(vehicle.quaternion).add(vehicle.position);
        body.rotation.y=vehicle.rotation.y;
      }
      dog.animate(dt,0,false,false);return;
    }
    const land=ashore();
    const a=land&&local(tracking)&&distance(player,tracking)<=reach()?tracking:null;
    if(a!==subject){
      subject=a;origin=null;trail=[];listen(null,dt);
    }
    const active=land&&!lens&&!journal.open;
    listen(active?a:null,dt);
    marks.visible=!!(active&&a&&distance(player,a)>sightingRange(a));
    const index=marks.visible?followTrail(a,dt):0;
    if(!along)showAtCenter(dt);
    else if(aboard()||voyage)rideAlong(dt);
    else if(active||swim.active)followDog(dt,a,index);
    else if(dog)dog.body.visible=false;
  }
  return {update,open,openAdoption,record};
}
