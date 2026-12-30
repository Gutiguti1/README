// Reuse the same three walkers on the coast and inland trails.
function createVisitors(scene,shore,rocks){
  const rand=randomSource(825);
  const walks=[];
  for(const region of habitats){
    const local=rocks.filter(r=>Math.abs(r.x-region.x)<35&&Math.abs(r.z-region.z)<36);
    const animals=encounters.filter(a=>a.region===region);
    function safe(x,z){
      if(treeAt(x,z,.12))return false;
      const y=shore.height(x,z);
      if(region.inland)return !inMarketSquare(x,z,1)&&regionAt(x,z)===region&&y>wildWater(x,z)+.15&&
        !blockedTerrain(x,z,.5)&&animals.every(a=>sq(a.x-x)+sq(a.z-z)>2.1);
      return y>-.24&&y<.94&&!caveInterior(x,z)&&!pierAt(x,z)&&
        !local.some(r=>sq(r.x-x)+sq(r.z-z)<sq(r.r+.54))&&
        !animals.some(a=>sq(a.x-x)+sq(a.z-z)<2.1);
    }
    // Start outside the animal's cover and look toward it when crouching.
    if(region===homeBase){
      walks.push({x:8.6,z:-83.6,dx:4,dz:.6,angle:1.42,look:-1.8,offset:1,pace:4,person:0});
    }
    for(let n=0;n<(region.inland?2:3);n++){
      for(let k=0;k<140;k++){
        const animal=animals[Math.floor(rand()*animals.length)];
        if(species[animal.id].kind==='bird')continue;
        const a=rand()*Math.PI*2,angle=a+(rand()-.5)*2.7;
        const x=animal.x+1.7*Math.sin(a),z=animal.z+1.7*Math.cos(a);
        const length=2.6+rand()*3.6,dx=length*Math.sin(angle),dz=length*Math.cos(angle);
        if(walks.some(w=>sq(w.x-x)+sq(w.z-z)<13*13))continue;
        if(region.id==='cove'&&Math.hypot(x,z+30)<5)continue;
        let ok=true,last=shore.height(x,z);
        for(let j=0;j<=20;j++){
          const u=x+dx*j/20,v=z+dz*j/20,h=shore.height(u,v);
          if(!safe(u,v)||Math.abs(last-h)>(region.inland?.34:.19)){ok=false;break}
          last=h;
        }
        if(!ok)continue;
        walks.push({x,z,dx,dz,angle,look:a+Math.PI,offset:rand()*84,pace:4+rand()*2,person:walks.length%3});
        break;
      }
    }
  }
  const palettes=[
    ['#4588a8','#f2e3b6','#643e31','#c56543',.95,'Mira','Wildlife photographer'],
    ['#ce5d45','#273f63','#362b37','#9eb57b',1.04,'Kai','Park ranger'],
    ['#347e6d','#94495d','#775343','#f4c578',.89,'Sol','Birdwatcher']
  ];
  const guests=palettes.map(([coat,hat,boots,pack,s,name,role],index)=>{
    const rig=explorer(scene);
    rig.person={name,role,coat,hat,index,turn:0};
    for(const [part,color] of Object.entries({Raincoat:coat,Hat:hat,Boots:boots,Backpack:pack}))rig.dye(part,color);
    rig.body.scale.setScalar(s);
    rig.body.visible=false;
    return rig;
  });
  let nearest=null;
  const prompt=$('talk');
  const walk=createGuidedWalk(shore);
  // Two regulars meet between shopping stops, then wander back to the
  // counters. Reuse the talkable trail visitors rather than copying NPCs.
  const shopping=[0,1].map(i=>{
    const s=i?1:-1;
    const stop=j=>({...marketFront[j].point(.83*s,2.34),angle:marketFront[j].angle+Math.PI});
    return [stop(i?2:1),stop(i?3:0),stop(i?6:4),
      {...streetPoint(s*.82,.74),angle:-s*Math.PI/2}];
  });
  function browse(rig,i,t,dt){
    const loop=shopping[i],step=t%48/12,n=Math.floor(step);
    const a=loop[n],b=loop[(n+1)%loop.length],phase=step-n;
    const f=clamp((phase-.35)/.65),walking=f>0&&f<1;
    // Step away from the display before turning onto the winding street.
    const x=mix(a.x,b.x,clamp((f-.14)/.72)),u=x-marketSite.x;
    const lane=marketSite.z+marketLane(u);
    const z=mix(mix(a.z,lane,smooth(0,.17,f)),b.z,smooth(.83,1,f));
    const d=Math.hypot(x-player.x,z-player.z);
    const angle=walking?Math.atan2(x-rig.body.position.x,z-rig.body.position.z):
      d<2.2?Math.atan2(player.x-x,player.z-z):a.angle;
    rig.body.position.set(x,shore.height(x,z),z);
    const delta=angle-rig.body.rotation.y;
    rig.body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-10*dt));
    rig.pose(t,t*6,walking);
    if(n===3&&!walking)rig.body.rotation.y+=.033*Math.sin(t*4+i);
  }
  function talk(rig=nearest){
    if(!rig||journal.open||lens||jump||voyage||swim.active||aboard()||cabin.indoors)return;
    const pos=rig.body.position;
    if(!rig.body.visible||pos.distanceTo(player)>4.5)return;
    const person=rig.person;
    const lines=visitorLines(person,pos);
    const offer=walk.invitation(rig);
    if(offer)lines.unshift(offer);
    if(rig===walk.leader)lines.unshift({text:walk.tip()});
    prompt.hidden=true;
    openPage(`<section class="conversation">
      <div class="speaker">
        <svg viewBox="0 0 60 60" aria-hidden="true">
          <circle cx="30" cy="30" r="30" fill="#d5e7d2"/>
          <path fill="${person.coat}" d="M9 51Q30 25 51 51Q30 69 9 51Z"/>
          <circle cx="30" cy="29" r="18" fill="#563830"/>
          <ellipse cx="30" cy="32" rx="15" ry="14" fill="#edaa77"/>
          <path fill="${person.hat}" d="M13 21C13 1 47 1 47 21Q62 25 30 26Q-2 25 13 21"/>
          <path fill="${person.coat}" d="M13 17Q30 20 47 17V21Q30 24 13 21Z"/>
          <g fill="#382936"><circle cx="24" cy="32" r="1.8"/><circle cx="36" cy="32" r="1.8"/></g>
          <path d="M27 38q3 3 6 0" stroke="#84462e"/>
        </svg>
        <div><div class="label">${person.role}</div><h2 id="title">${person.name}</h2></div>
      </div>
      <p id="speech" aria-live="polite"></p>
      <div class="replies"><button id="joinWalk" class="primary" hidden>Lead the way</button>
        <button id="nextLine">Tell me more</button>
        <button id="followTip">Track animal</button><button id="goodbye">Bye!</button></div>
    </section>`);
    let index=offer||rig===walk.leader?0:person.turn%lines.length;
    function next(){
      const line=lines[index],{text,animal}=line;
      index=(index+1)%lines.length;person.turn++;
      $('speech').textContent=text;
      $('joinWalk').hidden=line!==offer;
      $('nextLine').classList.toggle('primary',line!==offer);
      $('followTip').hidden=!animal||line===offer;
      $('followTip').onclick=()=>trackAnimal(animal);
    }
    next();
    if(offer)$('joinWalk').onclick=()=>walk.start(offer);
    $('nextLine').onclick=next;
    $('goodbye').onclick=()=>journal.close();
    $(offer?'joinWalk':'nextLine').focus({preventScroll:true});
  }
  prompt.onclick=()=>talk();
  function pick(x,y){
    if(lens||swim.active||aboard()||jump)return false;
    for(const guest of guests){
      if(!guest.body.visible)continue;
      const p=guest.body.position,[u,v]=screenPoint(p.x,p.y+.88,p.z);
      const scale=view.scaleAt(p);
      if(Math.abs(x-u)>Math.max(15,.55*scale)||Math.abs(y-v)>Math.max(19,.83*scale))continue;
      if(p.distanceTo(player)<=4.5)talk(guest);
      else route=pathTo(p.x,p.z);
      return true;
    }
    return false;
  }
  // Only recycle a walker once they're both distant and out of frame.
  // The margin covers their hat and feet, including when the camera turns.
  const projected=new THREE.Vector3();
  function inSight(p){
    if(sq(p.x-player.x)+sq(p.z-player.z)<18*18)return true;
    projected.set(p.x,p.y+.85,p.z).project(camera);
    return Math.abs(projected.z)<=1&&Math.abs(projected.x)<1.18&&Math.abs(projected.y)<1.3;
  }
  function stroll(rig,w,t){
    const age=(t+w.offset)%84;
    const arriving=age<w.pace,leaving=age>33-w.pace&&age<33;
    // Wait at the far end of the trail between scheduled visits.
    const f=arriving?1-age/w.pace:clamp(1-(33-age)/w.pace);
    const x=w.x+w.dx*f,z=w.z+w.dz*f;
    const close=sq(player.x-x)+sq(player.z-z)<4.5**2;
    rig.body.position.set(x,shore.height(x,z),z);
    rig.body.rotation.y=arriving?w.angle+Math.PI:leaving?w.angle:
      close?Math.atan2(player.x-x,player.z-z):w.look+.18*Math.sin(t*1.5);
    rig.pose(t,age*5.8,arriving||leaving,0,!close&&!arriving&&!leaving&&Math.sin(age*.72)<.3);
  }
  function update(t,player,night,dt){
    nearest=null;
    walk.update(dt);
    const atMarket=night<.7&&inMarketSquare(player.x,player.z,13);
    for(const rig of guests){
      if(rig===walk.leader)continue;
      if(atMarket&&rig.visit?.shop!=null)continue;
      if(rig.visit&&!inSight(rig.body.position))rig.visit=null;
      const i=rig.person.index;
      if(!rig.visit&&atMarket&&shopping[i])rig.visit={shop:i};
    }
    for(const w of walks){
      const rig=guests[w.person];
      if(night>=.7||rig===walk.leader||rig.visit||(t+w.offset)%84>33)continue;
      if(sq(player.x-w.x)+sq(player.z-w.z)<=28*28)rig.visit={trail:w};
    }
    let distance=4.5;
    for(const rig of guests){
      if(rig===walk.leader)continue;
      const visit=rig.visit;
      rig.body.visible=!!visit;
      if(!visit)continue;
      if(visit.trail)stroll(rig,visit.trail,t);
      else if(visit.shop!=null)browse(rig,visit.shop,t,dt);
      else rig.pose(t,0,false);
      const d=rig.body.position.distanceTo(player);
      if(d<=distance){nearest=rig;distance=d}
    }
    if(walk.leader){
      nearest=walk.leader.body.position.distanceTo(player)<=4.5?walk.leader:null;
    }
    prompt.hidden=!nearest||!!(walk.leader||lens||jump||voyage||swim.active||aboard());
    if(!prompt.hidden){
      const p=nearest.body.position,[x,y]=screenPoint(p.x,p.y+1.96,p.z);
      const label=`Talk to ${nearest.person.name}`;
      if(prompt.lastElementChild.textContent!==label)prompt.lastElementChild.textContent=label;
      prompt.style.left=clamp(x,80,innerWidth-80)+'px';
      prompt.style.top=Math.max(105,y)+'px';
    }
  }
  return {update,talk,pick,followSpeed:walk.followSpeed,record:walk.record,
    get onWalk(){return !!walk.leader},get following(){return walk.following},
    get subject(){return walk.subject}};
}

// A tour belongs to a real encounter, not a second copy of the animal.
// Both walkers use the same path until the guide steps aside at the lookout.
function createGuidedWalk(shore){
  const hud=$('guidedWalk'),control=$('walkControl'),status=$('walkStatus');
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  let tour=null;
  const following=()=>!!tour&&tour.route===route&&route.length>0;
  function passable(x,z,margin){
    if(!canWalk(x,z,margin)||pierAt(x,z))return false;
    const water=z<frontier?wildWater(x,z):shore.tide;
    return shore.height(x,z)>water-.35;
  }
  function trail(from,to){
    const path=pathTo(to.x,to.z,false,{from,passable,spacing:.5,limit:3600});
    let last=from;
    for(const point of path){
      if(!lineFree(last.x,last.z,point.x,point.z,passable))return [];
      last=point;
    }
    return path;
  }
  function lookout(from,a){
    const angle=Math.atan2(from.x-a.x,from.z-a.z);
    const range=species[a.id].kind==='pool'?1.35:a.region.inland?2.55:3.55;
    for(const turn of [0,.84,-.84,1.65,-1.65,Math.PI]){
      const sin=Math.sin(angle+turn),cos=Math.cos(angle+turn);
      const spot={x:a.x+range*sin,z:a.z+range*cos};
      if(!passable(spot.x,spot.z,.23))continue;
      for(const side of [1.7,-1.7]){
        const aside={x:spot.x+side*cos,z:spot.z-side*sin};
        if(lineFree(spot.x,spot.z,aside.x,aside.z,passable))return {spot,aside};
      }
    }
  }
  function invitation(rig){
    if(tour||expedition.active||onRock||rig.until>time)return;
    const from=rig.body.position,person=rig.person,region=regionAt(from.x,from.z);
    const candidates=encounters.filter(a=>a.region===region&&available(a)&&
      distance(from,a)>7&&distance(from,a)<26&&distance(player,a)>sightingRange(a)+2);
    function score(a){
      const s=species[a.id];
      const specialty=person.index===0?!a.hidden&&s.rarity>0:
        person.index===1?a.hidden||s.kind==='land':s.kind==='bird'||s.motion==='flutter';
      return (guide.has(a)?12:0)+(specialty?0:8)+Math.abs(distance(from,a)-15)*.5+
        (person.last===a?24:0);
    }
    candidates.sort((a,b)=>score(a)-score(b));
    if(!candidates.length)return;
    const approach=trail(player,from);
    if(!approach.length)return;
    for(const animal of candidates.slice(0,5)){
      const stop=lookout(from,animal);
      if(!stop)continue;
      const path=trail(from,stop.spot);
      if(!path.length)continue;
      const subject=commonName(animal);
      const text=[
        `Want to look for the ${subject} with me? I know a spot where we can get a photo without getting too close.`,
        `I’ve been keeping an eye on the ${subject} around here. Want to come look with me? I’ll show you where to stand.`,
        `Want to help me spot the ${subject}? I’ll take you to a good lookout. Keep an eye out for movement.`
      ][person.index];
      return {rig,animal,text,approach,path,...stop};
    }
  }
  function start(offer){
    journal.close();
    const {rig,animal,approach,path,aside}=offer;
    rig.person.last=animal;
    route=[...approach,...path];
    tour={...offer,route,steps:[...path,aside],stride:0,arrived:false};
    $('walkSpecies').textContent=species[animal.id].name;
    $('walkPortrait').src=portraits[animal.id];
    hud.hidden=false;
    refresh();
  }
  function end(){
    if(!tour)return;
    if(following())stop();
    tour.rig.visit={resting:true};
    tour.rig.until=time+3;
    tour=null;hud.hidden=true;
  }
  function record(animal){
    if(tour?.animal!==animal)return;
    const name=tour.rig.person.name;
    end();
    return name;
  }
  function tip(){
    const {animal,arrived}=tour;
    if(arrived&&animal.hidden)return `Look under the cover by that glint. I think the ${commonName(animal)} is hiding there.`;
    return arrived?`There’s the ${commonName(animal)}! ${species[animal.id].fact}`:
      `We’re looking for the ${commonName(animal)}. I’ll wait here if you want to stop and look around.`;
  }
  function refresh(){
    const {rig,animal,arrived}=tour,name=rig.person.name;
    const ready=arrived&&near===animal;
    const label=ready?`${name} · ${animal.hidden?animal.cover:'Observe or photograph'}`:
      following()?`Following ${name}`:arrived?`${name} · Approach`:`Follow ${name}`;
    if(status.textContent===label)return;
    status.textContent=label;
    control.disabled=ready;
    control.title=following()?'Pause walk':ready?'Use Observe or the camera':'Resume walk';
    control.setAttribute('aria-label',`${label} · ${species[animal.id].name} · ${control.title}`);
  }
  control.onclick=()=>{
    if(expedition.active)return expedition.toggle();
    if(!tour||jump||lens||onRock)return;
    if(following()){stop();refresh();return}
    const {rig,steps,spot,animal}=tour;
    const target=steps.length>1?rig.body.position:spot;
    const next=trail(player,target);
    if(!next.length){toast('Move closer to the trail to rejoin');return}
    stop();
    route=tour.route=[...next,...steps.slice(0,-1)];
    if(tour.arrived&&distance(spot,animal)>sightingRange(animal)){
      const closer=lookout(spot,animal);
      if(closer)route.push(...trail(spot,closer.spot));
    }
    refresh();
  };
  $('leaveWalk').onclick=()=>expedition.active?expedition.end():end();
  function followSpeed(speed){
    if(expedition.following)return Math.min(5.4,speed);
    if(!following()||tour.steps.length<2)return speed;
    // Use distance along the path, so the player doesn't cut a corner
    // through a tree when the guide turns.
    const {rig,steps}=tour;
    let gap=-distance(rig.body.position,steps[0]),last=player;
    for(const p of route){
      gap+=distance(last,p);last=p;
      if(p===steps[0])break;
    }
    return Math.min(speed,Math.max(0,gap-1.65)*3);
  }
  function update(dt){
    if(!tour)return;
    const {rig,animal,steps}=tour,p=rig.body.position;
    if(!available(animal)||swim.active||voyage||aboard()||distance(player,p)>28){
      toast(`Walk with ${rig.person.name} ended`);end();return;
    }
    rig.body.visible=true;
    const steppingAside=steps.length===1&&distance(player,tour.spot)<2;
    const moving=steps.length&&(following()||steppingAside)&&!jump&&distance(p,player)<5.8;
    const goal=moving?steps[0]:steps.length?player:animal;
    const angle=Math.atan2(goal.x-p.x,goal.z-p.z)-rig.body.rotation.y;
    rig.body.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*9);
    if(moving){
      const d=distance(p,goal),step=Math.min(d,dt*2.35);
      const f=step/(d||1);
      p.x=mix(p.x,goal.x,f);p.z=mix(p.z,goal.z,f);
      tour.stride+=step*3.4;
      if(step===d)steps.shift();
    }
    p.y=shore.height(p.x,p.z);
    rig.pose(time,tour.stride,!!moving,0,!steps.length);
    if(!steps.length&&!tour.arrived&&distance(p,player)<4){
      tour.arrived=true;
      toast(`${rig.person.name}: ${tip()}`);
    }
    refresh();
  }
  return {invitation,start,record,update,followSpeed,tip,
    get leader(){return tour?.rig},get following(){return following()},
    get subject(){return tour?.arrived&&distance(player,tour.rig.body.position)<5?tour.animal:null}};
}

function commonName(animal){
  return species[animal.id].name.replace(/^[A-Z][a-z]+/,word=>
    ['African','American','Arctic','California','Pacific','Spanish','Western'].includes(word)?word:word.toLowerCase());
}
function visitorLines(person,pos){
  const region=regionAt(pos.x,pos.z);
  const local=encounters.filter(a=>a.region===region&&available(a)&&Math.hypot(a.x-pos.x,a.z-pos.z)<22);
  const distance=a=>Math.hypot(a.x-pos.x,a.z-pos.z);
  const bird=a=>species[a.id].kind==='bird'||species[a.id].motion==='flutter';
  const score=a=>distance(a)+(guide.has(a)?6:0)-(person.index===2&&bird(a)?10:0);
  local.sort((a,b)=>score(a)-score(b));
  const lines=[];
  if(inMarketSquare(pos.x,pos.z)){
    lines.push({text:fieldDay%daysPerSeason===0?
      'The flower cart has a visiting florist today, from eight until six. I always check the seasonal bargains.':
      'A new florist comes to the cart on the first day of each season. The plants change every visit.'});
    lines.push({text:person.index===0?'I bring my prints to Jun, then check next door with Eli for a new photo assignment.':
      'Mara keeps the balloon by the Guides stall. You can see the whole valley from up there.'});
  }
  for(const animal of local.slice(0,2)){
    const s=species[animal.id];
    const dir=Math.round(Math.atan2(animal.x-pos.x,pos.z-animal.z)*4/Math.PI);
    const where=distance(animal)<3?'right here':`just ${['north','northeast','east','southeast','south','southwest','west','northwest'][(dir+8)%8]} of us`;
    const subject=commonName(animal);
    const text=[
      `I’ve been trying to photograph the ${subject} ${where}. ${s.fact}`,
      `Keep an eye out for the ${subject} ${where}. ${s.fact}`,
      `See that movement ${where}? I spotted a${/^[aeiou]/.test(subject)?'n':''} ${subject}. ${s.fact}`
    ][person.index];
    lines.push({text,animal});
  }
  const tips={
    falls:'See that path beside the spray? Go around the rocks to climb above the falls. Bloom Valley is farther north.',
    volcano:'I stick to the dark rock on the south side of the crater. You can see the bursts of lava from there.',
    savanna:'I look between the acacia trees first. A long neck is much easier to spot against the open grass.',
    woodland:'Stand still by the edge of the trees for a moment. A flick of a tail can give away a fox.',
    jungle:'I thought that flash of red was a flower. Then it flew away! Look for macaws between the trees.',
    wetland:'I scan the edges of the reeds for long legs. The cranes blend in surprisingly well.',
    desert:'There’s a little oasis southeast of the dunes’ center. I like to stop there on my way across the sand.',
    canyon:'Have you seen the bands of color in those cliffs? The canyon floor gives you the best view of them.',
    meadow:'Look down among the flowers. Some of the best subjects here have six legs.',
    bamboo:'Two kinds of panda live here. The red one has a long, ringed tail.',
    badlands:'Warm, exposed rocks are good places to look for lizards. Watch where you step around the scorpions.',
    taiga:'Look between the dark trunks for antlers. I find elk easier to spot in the gaps.',
    alpine:'It’s easy to miss the ptarmigan against the snow. Watch for the little dark eyes.',
    tundra:'See those low plants? Out here the wind makes it hard for tall trees to grow.',
    glacier:'Look for movement against the blue ice. White fur almost disappears against the snow.',
    caves:caveClosed(-35,48)?'The cave is flooded. Sleep until low tide in your cabin or tent and we can explore it then.':'The tide is low enough to enter Moon Caves right now.',
    coral:'Rainbow Reef is straight north of the lagoon. Look for the coral symbol on your map.',
    kelp:'Fan Reef lies off the north shore. Dive at the coral marker to see what lives below the kelp.'
  };
  const tide=shore.tide<-.08?'The tide is low. Look under the ledges before the water comes back in.':
    'The water is covering the lower pools. I’d try the upper rocks for now.';
  const conditions=sky.snow>.2?'Fresh snow makes it hard to see pale animals. Look for movement instead.':
    sky.rain>.2?'Rain makes little rings everywhere. I watch for ripples that move against the others.':
    sky.mist>.2?'The mist won’t last long. I’m checking the ground close by until it lifts.':
    sky.dusk>.2?'In this light I keep my flashlight handy. It’s easy to miss an animal in the shadows.':null;
  const advice=[
    'For a close-up, open the camera and tap the animal to focus. A photo counts as a field observation, too.',
    'I use the map to plan my walks. Pick a destination and start hiking. You can take over at any time.',
    'I pick a silhouette in the field guide when I’m looking for an animal. It gives me a direction to follow.'
  ][person.index];
  lines.splice(person.index===1?0:1,0,{text:tips[region.id]||tide});
  if(conditions)lines.splice(1,0,{text:conditions});
  lines.push({text:advice});
  return lines;
}
