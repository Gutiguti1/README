function createResidents(scene,shore){
  const sites=[
    {name:'Nori',role:'Marine biologist',home:'Beacon House',region:habitats.find(r=>r.id==='flats'),
      coat:'#175982',hat:'#ffac34',pack:'#f36540'},
    {name:'Linnea',role:'Botanist',home:'Clover Cottage',region:habitats.find(r=>r.id==='meadow'),
      coat:'#ab4263',hat:'#ffdf91',pack:'#386445'}
  ];
  const box=new THREE.BoxGeometry(),cone=new THREE.ConeGeometry(1,1,12);
  const cream=0xffefd0,wood=0x965432,oak=0xcb874b,dark=0x593a32,glass=0x72cfdf;
  const sea=0x176174,coral=0xef5635,gold=0xffb52a,leaf=0x327355;
  const sides=[-1,1];

  // Survey the whole footprint, including the greeting spot and its approach.
  // Use the dry ridge behind the flats, not the moving tide or a random seed.
  function survey(site){
    const r=site.region,coast=!r.inland;
    const animals=encounters.filter(a=>a.region===r);
    let best=Infinity;
    function consider(x,z){
      if(regionAt(x,z)!==r||animals.some(a=>sq(a.x-x)+sq(a.z-z-1)<36)||
        obstacles.some(b=>sq(b.x-x)+sq(b.z-z-1)<sq(b.r+5)))return;
      let low=Infinity,high=-Infinity;
      for(let i=-6;i<=6;i++)for(let j=-5;j<=10;j++){
        const u=x+i*.5,v=z+j*.5;
        if(treeAt(u,v,.24)||blockedTerrain(u,v,.24)||photography.blocks(u,v,.35))return;
        const h=shore.height(u,v);
        // Beacon House sits on pilings over tidal channels; only the
        // greeting spot and the end of the trail must stay above high tide.
        if(h<(coast?-.12:wildWater(u,v)+.35))return;
        low=Math.min(low,h);high=Math.max(high,h);
      }
      if(coast&&Math.min(shore.height(x-.78,z+3),shore.height(x+.55,z+4.4))<.38)return;
      const score=high-low+.012*Math.abs(x-r.x)+.025*Math.abs(z-(coast?-44:-143));
      if(score<best){
        best=score;
        Object.assign(site,{x,z,y:high+(coast?.36:.09),low});
      }
    }
    if(coast){
      for(const z of [-44,-45,-43,-46,-61])for(let x=46;x<=82;x++)consider(x,z);
    }else{
      // West of the valley's conservation plot and the main hiking trail.
      for(let x=-22;x<=-10;x++)for(let z=-165;z<=-134;z++)consider(x,z);
    }
    if(!Number.isFinite(best)){
      const [x,z]=coast?[63,-44]:[-10,-146],y=shore.height(x,z);
      Object.assign(site,{x,z,y:y+(coast?.56:.15),low:y-.65});
    }
  }

  function home(site){
    const parts=group(),coast=!site.region.inland;
    const plank=(...args)=>shape(parts,box,...args);
    const round=(...args)=>shape(parts,cylinder,...args);
    const stone=(...args)=>shape(parts,gem,...args);
    const depth=site.y-site.low+.16;
    const wall=coast?sea:0xffcc84,trim=coast?cream:wood;
    // Timber piles under the station; a stone footing under the cottage.
    if(coast){
      for(const x of [-2.12,0,2.12])for(const z of [-1.5,1.68])
        round(dark,x,-depth/2,z,.16,depth,.16);
    }else plank(0x947567,0,-depth/2,0,4.65,depth,3.44);
    plank(dark,0,-.09,.1,4.96,.23,3.98);
    plank(oak,0,.025,.1,4.99,.08,4);
    plank(wall,0,1.23,0,4.54,2.38,3.35);
    for(const s of sides){
      for(const t of sides)plank(trim,s*2.21,1.23,t*1.65,.17,2.45,.17);
      plank(cream,s*2.28,1.35,0,.08,1.24,1.48);
      plank(glass,s*2.33,1.35,0,.06,1.04,1.28);
      plank(trim,s*2.38,1.35,0,.06,1.16,.08);
    }
    const door=coast?.47:0;
    plank(trim,door,1.04,1.7,1.15,2.02,.14);
    plank(coast?coral:leaf,door,.99,1.8,.93,1.88,.1);
    stone(gold,door+.32,.98,1.89,.075,.075,.075);
    function port(x,y,z,r){
      round(cream,x,y,z,r,.12,r).rotation.x=Math.PI/2;
      round(glass,x,y,z+.07,r*.78,.07,r*.78).rotation.x=Math.PI/2;
      plank(cream,x,y,z+.12,.055,r*1.58,.05);
    }
    port(door,1.48,1.86,.25);
    if(coast){
      // A low metal roof, striped beacon, glazed lantern and lookout rail.
      plank(sea,0,2.33,0,4.54,.37,3.32).rotation.x=.09;
      plank(0x25425b,0,2.59,0,5.14,.25,4.02).rotation.x=.09;
      for(let i=-4;i<=4;i++)plank(0x43718a,.53*i,2.73,0,.054,.06,4.03).rotation.x=.09;
      port(1.6,1.39,1.71,.43);
      for(const s of sides){
        plank(cream,1.7*s,.47,1.98,1.47,.095,.09);
        for(const x of [1.02,1.72,2.39])plank(cream,s*x,.36,1.98,.085,.72,.085);
      }
      const x=-1.33,z=1.08;
      round(cream,x,2.1,z,.87,4.1,.87);
      for(const h of [1,2.05,3.54])round(coral,x,h,z,.89,.46,.89);
      round(sea,x,4.12,z,1.05,.18,1.05);
      round(0xffdc76,x,4.6,z,.61,.85,.61);
      for(const s of sides)for(const t of sides)round(sea,x+.44*s,4.6,z+.44*t,.057,.9,.057);
      shape(parts,cone,coral,x,5.29,z,.97,.68,.97);
      stone(gold,x,5.65,z,.13,.16,.13);
      // A life ring on the rail facing the sea.
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        plank(i%3?cream:coral,-1.68+.31*Math.sin(a),.66+.31*Math.cos(a),2.08,.19,.15,.15).rotation.z=-a;
      }
    }else{
      // Step the timber gable up under a steep moss-green tiled roof.
      for(let i=0;i<10;i++)plank(i%2?oak:0xd79452,0,2.48+.16*i,0,4.54-.45*i,.17,3.34);
      for(const s of sides){
        for(let i=0;i<6;i++){
          const x=.23+i*.46;
          plank(i%2?leaf:0x428766,x*s,4.21-.71*x,0,.66,.18,4.06).rotation.z=-s*.62;
        }
        plank(dark,1.37*s,3.15,1.99,3.42,.16,.15).rotation.z=-s*.62;
        const x=1.44*s;
        plank(cream,x,1.34,1.72,1.15,1.27,.1);
        plank(glass,x,1.34,1.79,.98,1.1,.06);
        plank(cream,x,1.34,1.85,.08,1.13,.07);
        plank(cream,x,1.39,1.85,1.03,.08,.07);
        plank(wood,x,.69,1.9,1.26,.33,.39);
        for(let i=-2;i<=2;i++){
          const u=x+i*.23;
          stone(leaf,u,.93,1.96,.19,.18,.18);
          stone(i%2?gold:0xf65e83,u,1.04+.08*Math.cos(i*4),2.03,.13,.15,.13);
        }
      }
      plank(leaf,0,4.2,0,.26,.22,4.13);
      plank(0xb65b42,1.53,3.58,-.85,.59,1.72,.64);
      plank(dark,1.53,4.46,-.85,.76,.2,.81);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        stone(cream,.28*Math.sin(a),2.97+.28*Math.cos(a),1.8,.12,.24,.09).rotation.z=-a;
      }
      stone(gold,0,2.97,1.88,.21,.21,.12);
    }
    batchScenery(parts,site.root);
  }

  function resident(site){
    const parts=group(),rig=explorer(parts);
    rig.dye('Raincoat',site.coat);rig.dye('Hat',site.hat);rig.dye('Backpack',site.pack);
    if(site.region.inland){
      // A pressed daisy pinned to the brim.
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        oval(parts,cream,.23+.083*Math.sin(a),1.61+.083*Math.cos(a),.33,.045,.078,.04).rotation.z=-a;
      }
      oval(parts,gold,.23,1.61,.38,.067,.067,.045);
    }else{
      for(const s of sides){
        shape(parts,cylinder,0x243342,.09*s,.88,.285,.083,.21,.083).rotation.x=-.38;
        shape(parts,cylinder,glass,.09*s,.79,.325,.07,.035,.07).rotation.x=-.38;
      }
    }
    const spot=group(scene,site.x-.78,shore.height(site.x-.78,site.z+3),site.z+3);
    batchScenery(parts,spot,false);
    return spot;
  }

  for(const site of sites){
    survey(site);
    site.unlocked=discoveries.has(site.region.id);
    site.root=group(scene,site.x,site.y,site.z);
    home(site);
    site.person=resident(site);
    site.root.visible=site.person.visible=site.unlocked;
  }
  function blocked(x,z,margin=0){
    for(const site of sites){
      if(!site.unlocked||Math.abs(x-site.x)>2.69+margin)continue;
      if(z>site.z-2.09-margin&&z<site.z+2.32+margin)return true;
      const p=site.person.position;
      if(sq(x-p.x)+sq(z-p.z)<sq(.59+margin))return true;
    }
    return false;
  }
  function onFoot(){
    return !journal.open&&!lens&&!jump&&!swim.active&&!aboard()&&!voyage&&!cabin.indoors&&
      !exploration.mode&&!camp.sleeping&&!photography.placing&&!restoration.placing&&!cabin.plants.placing;
  }
  function nearby(){
    if(onFoot())return sites.find(s=>s.unlocked&&player.z>s.z+1.8&&s.person.position.distanceTo(player)<3.65);
  }
  function talk(site){
    const coast=!site.region.inland;
    const local=encounters.filter(a=>a.region===site.region&&available(a)&&
      (coast?species[a.id].kind==='pool':species[a.id].cm<=10));
    const unseen=local.filter(a=>!guide.has(a));
    const list=unseen.length?unseen:local;
    const intro=coast?
      'I keep a tide diary up in the lantern room. See those little ripples in the sand? Every time the sea pulls back, I check which ones have started moving.':
      'My first herbarium was a stack of books under my bed. Now I press a flower from each season and sketch the little visitors that land on it.';
    const tip=coast?(shore.tide<-.08?
      'Low tide! Watch the edges of the pools for a glint. Lift the cover there, then take a closer look before the water comes back.':
      'The lower pools are under water. I set my tent up on dry sand and sleep until low tide. The same beach looks completely different then.'):
      sky.night>.55?'At night I put my sketchbook away and look for the pale wings of a luna moth. Try your flashlight near the flowers.':
      ['I mark the first bumblebee of spring in my notebook. Listen for a change in pitch as it shakes pollen loose.',
        'Monarchs visit in summer. Look for orange wings above the blooms. A quick photo counts as an observation, too.',
        'The monarchs are still here in autumn. Watch the last flowers for orange wings before winter comes.',
        'Winter is seed time in my workshop. When spring comes back, look for blue dasher dragonflies over the valley.'][seasonIndex()];
    openPage(`<section class="conversation">
      <div class="speaker"><svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="30" fill="${coast?'#bde9ed':'#d9ebbf'}"/>
        <path fill="${site.coat}" d="M8 50Q30 22 52 50Q30 70 8 50"/>
        <circle cx="30" cy="29" r="18" fill="#532e29"/><circle cx="30" cy="31" r="15" fill="#e69a64"/>
        <path fill="${site.hat}" d="M13 20C13 0 47 0 47 20Q66 29 30 27Q-6 29 13 20"/>
        <path fill="${site.coat}" d="M13 16Q30 19 47 16V21Q30 24 13 21"/>
        <g fill="#382936"><circle cx="24" cy="32" r="2"/><circle cx="36" cy="32" r="2"/></g>
        <path d="M27 38q3 4 6 0" fill="none" style="stroke:#8d4025;stroke-width:2"/>
      </svg><div><div class="label">${site.role} · ${site.home}</div><h2 id="title">${site.name}</h2></div></div>
      <p id="speech" aria-live="polite"></p><div class="replies">
        <button id="localTip">${coast?'How’s the tide?':'What’s in season?'}</button>
        <button class="primary" id="fieldNotes">Field notes</button>
        <button id="followTip" hidden>Track animal</button><button id="goodbye">Bye!</button>
      </div></section>`);
    $('speech').textContent=intro;
    $('localTip').onclick=()=>{$('speech').textContent=tip;$('followTip').hidden=true};
    let index=0;
    $('fieldNotes').hidden=!list.length;
    $('fieldNotes').onclick=()=>{
      const a=list[index++%list.length];
      const subject=commonName(a);
      $('speech').textContent=(guide.has(a)?`You’ve recorded the ${subject} too! `:
        `I’d look for the ${subject} next. `)+species[a.id].fact;
      $('fieldNotes').textContent='Next note';
      $('followTip').hidden=false;
      $('followTip').onclick=()=>trackAnimal(a);
    };
    $('goodbye').onclick=()=>journal.close();
    $('localTip').focus({preventScroll:true});
  }
  function interact(){
    const site=nearby();
    if(!site)return false;
    talk(site);
    return true;
  }
  let visit=null;
  function hike(site){
    if(journal.open)journal.close();
    if(exploration.mode==='balloon')return exploration.steer(site);
    if(!onFoot()||beach.island!==0||visitors.onWalk||expedition.active){
      toast('Finish your walk or return to the mainland on foot');return;
    }
    if(nearby()===site)return talk(site);
    stop();
    // The trail ends on open ground in the biome, never inside the new home.
    route=pathTo(site.x+.55,site.z+4.4);
    visit={site,route};
    toast(`Hiking to ${site.unlocked?site.name:site.region.name}`);
  }
  const picker=new THREE.Raycaster();
  function pick(ray){
    if(!onFoot())return false;
    picker.ray.copy(ray);
    for(const s of sites){
      if(!s.root.visible)continue;
      if(picker.intersectObject(s.person).length||picker.intersectObject(s.root).length){
        hike(s);return true;
      }
    }
    return false;
  }
  function update(dt){
    for(const site of sites){
      if(!site.unlocked&&discoveries.has(site.region.id)){
        site.unlocked=true;
        toast(`${site.region.name} · Unlocked ${site.home} · Meet ${site.name}, ${site.role.toLowerCase()}`);
        // A route planned before discovery could run straight through the house.
        const goal=route.at(-1);
        if(goal&&!swim.active&&!exploration.mode&&!visitors.onWalk&&!expedition.active){
          // Other destinations also use route identity to detect cancellation.
          route.splice(0,route.length,...pathTo(goal.x,goal.z));
        }
      }
      const p=site.person.position,dx=player.x-p.x,dz=player.z-p.z,d2=dx*dx+dz*dz;
      site.root.visible=site.unlocked&&d2<75*75;
      site.person.visible=site.unlocked&&d2<40*40;
      if(!site.person.visible)continue;
      const turn=(d2<30?Math.atan2(dx,dz):.35*Math.sin(time*.67))-site.person.rotation.y;
      site.person.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*6);
      site.person.rotation.z=.017*Math.sin(time*2);
    }
    if(visit&&visit.route!==route)visit=null;
    if(visit&&!route.length){
      const {site}=visit;visit=null;
      if(nearby()===site)talk(site);
    }
  }
  return {sites,update,pick,interact,get prompt(){
    const site=nearby();
    return site?`Talk to ${site.name}`:'';
  },blocked,hike};
}
