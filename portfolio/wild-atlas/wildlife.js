// Open water is a field-guide location, not another island to discover.
const openWater={id:'ocean',name:'Open water'};
function registerWildlife(){
  for(const s of species)s.kind='pool';
  for(const [kind,entries] of [['pool',tidepoolCatalog()],['bird',birdCatalog()],['ocean',oceanCatalog()],['reef',reefCatalog()]]){
    for(const entry of entries)species.push({...entry,kind});
  }
  // Saved observations use the catalog index. New catalogs go at the end.
  for(const entry of [...landCatalog(),...habitatCatalog(),...nocturnalCatalog()])species.push({...entry,kind:'land'});
  species.push(...atlasCatalog());
}
registerWildlife();

// Global conservation categories are independent of local abundance. Names
// that cover several species and missing assessments aren't "Least concern".
// Reference: https://www.iucnredlist.org/ (global, not regional populations).
const rarityNames=['Common','Rare','Super rare'];
const conservationNames={
  CR:'Critically endangered',EN:'Endangered',VU:'Vulnerable',NT:'Near threatened',
  LC:'Least concern',DD:'Data deficient',group:'Varies by species',unknown:'Unverified'
};
function classifyWildlife(sites){
  const categories={
    CR:['Scalloped hammerhead','Giant clam'],
    EN:['Blue whale','Whale shark','Tiger','African bush elephant','Red panda','White-bellied pangolin'],
    VU:['Great white shark','Yellow seahorse','Polar bear','Red-crowned crane','Giant panda','Snowy owl','Great hornbill'],
    NT:['Snowy plover','Elegant tern','Leopard shark','Plains zebra','Keel-billed toucan','Resplendent quetzal'],
    DD:['Orca','Flamboyant cuttlefish'],
    group:['Shore crab','Hermit crab','Tidepool shrimp','Manta ray','Giraffe','Bumblebee','Firefly'],
    LC:[
      'Two-spot octopus','Baby giant Pacific octopus','California spiny lobster','Snowflake moray',
      'Western gull','Western sandpiper','Black oystercatcher','Brown pelican','Double-crested cormorant',
      'Great blue heron','Snowy egret','Belted kingfisher','Tufted puffin','Long-billed curlew','Harlequin duck','Osprey',
      'Humpback whale','Bottlenose dolphin','Common dolphin','Green sea turtle','Ocellaris clownfish','Blue tang',
      'Yellowfin tuna','Moorish idol','Royal gramma','Stoplight parrotfish','Copperband butterflyfish',
      'Emperor angelfish','Red lionfish','Blackspotted puffer','Six-line wrasse','Lyretail anthias',
      'Red fox','American black bear','White-tailed deer','Elk','Desert cottontail','Bighorn sheep','Arctic fox',
      'King penguin','Fennec fox','Common collared lizard','Red-eyed tree frog','Monarch butterfly','Bald eagle',
      'Scarlet macaw','Barn owl','Pileated woodpecker','Greater roadrunner','Greater flamingo','Rock ptarmigan',
      'Mallard','Blue dasher dragonfly','Leopard tortoise','Panther chameleon','Western diamondback',
      'Common raccoon','Big brown bat','Desert kangaroo rat','Aardvark'
    ]
  };
  const status=new Map();
  for(const [code,names] of Object.entries(categories))for(const name of names)status.set(name,code);
  const abundance=new Uint16Array(species.length);
  for(const a of sites)abundance[a.id]+=a.pod?.length??1;
  species.forEach((animal,id)=>{
    animal.abundance=abundance[id];
    animal.rarity=abundance[id]>=4?0:abundance[id]>=2?1:2;
    animal.conservation??=status.get(animal.name)??'unknown';
  });
}

function sightingRange(a){
  if(a.region.inland)return 4.5;
  if(a.region.theme)return 3.35;
  if(a.region===openWater)return 10+a.scale*.36;
  return species[a.id].kind==='bird'?5.3:2.05;
}
function cameraRange(a){
  if(a.region.inland)return 13;
  if(a.region.theme)return 9;
  return a.region===openWater?16:species[a.id].kind==='bird'?11:7;
}

function populateReefs(scene,shore,encounters){
  const rand=randomSource(2007);
  const catalog=species.filter(s=>s.kind==='reef');
  reefs.forEach((region,site)=>{
    const {x,z,rx,rz}=region;
    // Each reef has its own community, with some overlapping ranges.
    catalog.forEach((entry,i)=>{
      if((i+site)%4===0)return;
      let u,v;
      for(let n=0;n<100;n++){
        u=x+(rand()-.5)*rx*1.64;v=z+(rand()-.5)*rz*1.6;
        if(reefRadius(region,u,v)>.72||shore.height(u,v)>-2)continue;
        if(!encounters.some(a=>a.region===region&&sq(a.x-u)+sq(a.z-v)<12))break;
      }
      const id=species.indexOf(entry),phase=rand()*6.28;
      const scale=entry.scale*(.95+rand()*.12);
      const bottom=entry.motion==='bottom',hover=entry.motion==='hover';
      const pod=Array.from({length:entry.motion==='school'?6:1},(_,j)=>{
        const body=makeAnimal(id);
        scene.add(body);body.visible=false;
        body.scale.setScalar(scale*(j?.7+.2*rand():1));
        return {body,tail:body.getObjectByName('tail')};
      });
      const a={id,region,x:u,z:v,scale,model:pod[0].body,active:true,hidden:false,
        size:Math.round(entry.cm*scale/entry.scale),variant:entry.variant,cover:'',pod,
        update(time,dt,player){
          const dx=u-player.x,dz=v-player.z,d=Math.hypot(dx,dz),near=d<30;
          if(!near){for(const part of pod)part.body.visible=false;return}
          const drift=bottom?null:reactionOffset(a,dx,dz,dt,.46);
          for(let j=0;j<pod.length;j++){
            const {body,tail}=pod[j];
            body.visible=true;
            const t=time*(hover?.52:.72)+phase-.33*j;
            const radius=bottom?0:hover?.23:1.08+.36*(j%3);
            const px=u+radius*Math.cos(t)+(drift?.x||0),pz=v+radius*.71*Math.sin(t)+j*.16+(drift?.z||0);
            if(!j){a.x=px;a.z=pz}
            const bed=shore.height(px,pz);
            const y=bottom?bed+.035:bed+(hover?.83:1.54)+.185*Math.sin(t*2.2+j);
            body.position.set(px,Math.min(-.64,y),pz);
            body.rotation.y=bottom?phase:hover?.55*Math.sin(t)+phase:Math.atan2(-Math.sin(t),.71*Math.cos(t));
            if(tail)tail.rotation.y=.42*Math.sin(8*time+phase+j);
            if(!bottom)body.rotation.z=.13*Math.cos(2*t);
          }
        }};
      encounters.push(a);
    });
  });
}
function birdBehavior(a,shore,phase){
  const {x,z,model,scale}=a;
  const left=model.getObjectByName('leftWing'),right=model.getObjectByName('rightWing');
  let takeoff=-20,alert=false;
  return (t,dt,player)=>{
    const dx=x-player.x,dz=z-player.z,d2=dx*dx+dz*dz;
    model.visible=d2<34*34;
    if(!model.visible){alert=false;a.x=x;a.z=z;return}
    // Let the explorer observe quietly from a distance. Fly a circuit
    // when startled and land back in the same patch after a few seconds.
    const alarm=sq(a.startle??2.2);
    const safe=!dt||observingQuietly();
    if(safe||d2>alarm+12)alert=false;
    if(!safe&&d2<alarm&&!alert&&t-takeoff>10){takeoff=t;alert=true}
    const f=clamp((t-takeoff)/8.6);
    // Ease the first and last fifth of the circuit into the walking pace.
    const arc=2*Math.PI*(f<.2?2.5*f*f:f>.8?.8-2.5*sq(1-f):f-.1)/.8;
    const flight=smooth(0,.18,f)*smooth(1,.79,f);
    const wander=.64*Math.sin(.64*t+phase);
    const angle=phase+.9;
    const u=3.65*Math.sin(arc),v=2.4*(1-Math.cos(arc));
    const approach=a.temperament==='Curious'?reactionOffset(a,dx,dz,dt,.55,1,true):null;
    const interested=approach&&flight<.1&&Math.hypot(approach.x,approach.z)>.3;
    a.x=x+wander*Math.cos(angle)+u*Math.cos(angle)-v*Math.sin(angle)+(approach?.x||0);
    a.z=z+wander*Math.sin(angle)+u*Math.sin(angle)+v*Math.cos(angle)+(approach?.z||0);
    const ground=shore.height(a.x,a.z);
    const h=mix(ground,Math.max(ground,shore.height(x,z),.4)+2.1,flight);
    model.position.set(a.x,h+.018+.05*flight*Math.sin(arc*9),a.z);
    const peck=Math.pow(Math.max(0,Math.cos(t*1.9+phase)),9);
    a.action=flight>.35?'In flight':interested?'Investigating':peck>.82?'Foraging':'';
    const yaw=Math.atan2(3.65*Math.cos(arc),2.4*Math.sin(arc))-angle;
    turnAnimal(model,interested?Math.atan2(-dx,-dz):yaw+(1-flight)*(.55*Math.sin(t*.73+phase)-.6),dt);
    model.rotation.x=(1-flight)*.21*peck-.12*flight;
    const flap=flight*(1.37+.67*Math.sin(t*11+phase));
    for(const wing of [left,right]){
      wing.rotation.z=wing===left?-flap:flap;
      wing.scale.y=1+flight*1.55;
    }
    model.scale.set(scale,scale*(1-.07*peck),scale);
  };
}

// Sixteen independent home ranges in the deep channel. A small pod
// shares a single discovery, not a separate journal entry for every fish.
function oceanEncounter(scene,shore,entry,id){
  const {motion,scale}=entry;
  const mammals=motion==='whale'||motion==='dolphin';
  const index=species.filter(s=>s.kind==='ocean').indexOf(entry);
  // Distribute neighboring entries across the channel instead of grouping
  // all whales or all fish together. Every route crosses several ranges.
  const slot=(index*7+8)%16;
  const homeX=(slot-7.5)*18.4,homeZ=slot%2?1.1:5.2;
  const phase=index*2.4,rate=motion==='dolphin'?.46:motion==='fish'?.42:.245;
  const count=motion==='dolphin'?3:motion==='fish'?5:1;
  const pod=Array.from({length:count},(_,i)=>{
    const body=makeAnimal(id);
    body.scale.setScalar(scale*(i===0?1:.66+(i%3)*.09));
    body.visible=false;scene.add(body);
    return {body,tail:body.getObjectByName('tail'),surfaced:false};
  });
  const mist=motion==='whale'?whaleSpout(scene):null;
  let breath=-10;
  const a={id,region:openWater,x:homeX,z:homeZ,scale,model:pod[0].body,active:true,hidden:false,
    size:entry.cm,variant:entry.variant,cover:'',pod,update(time,dt,player){
      const dx=homeX-player.x,dz=homeZ-player.z,d=Math.hypot(dx,dz),near=d<36;
      const drift=near?reactionOffset(a,dx,dz,dt,.78,.65):null;
      const cx=homeX+(drift?.x||0),cz=homeZ+(drift?.z||0);
      const angle=phase+time*rate;
      const rx=motion==='fish'?3.4:5.25,rz=motion==='fish'?1.6:2.85;
      a.x=cx+rx*Math.cos(angle);a.z=cz+rz*Math.sin(angle);
      if(mist)mist.visible=false;
      for(let i=0;i<pod.length;i++){
        const part=pod[i],body=part.body;
        body.visible=near;
        if(!near)continue;
        const t=angle-i*(mammals?.46:.25);
        const lane=i?(i%2?1:-1)*(mammals?1.68:.67):0;
        const x=cx+(rx+lane)*Math.cos(t),z=cz+(rz+lane)*Math.sin(t);
        const direction=Math.atan2(-rx*Math.sin(t),rz*Math.cos(t));
        const level=shore.water(x,z);
        const swell=Math.sin(t*3.1),leap=motion==='dolphin'?Math.max(0,swell):0;
        const depth=motion==='whale'?scale*(.122-.092*swell):
          motion==='shark'?scale*(.115-.044*swell):.35+.14*Math.sin(t*2);
        // Dive under the hull instead of showing through it.
        const avoid=observingQuietly()?0:smooth(1.15+scale*.45,.35,Math.hypot(x-player.x,z-player.z));
        const clearance=part.clearance=mix(part.clearance||0,avoid,1-Math.exp(-dt*(avoid>.2?5:2.2)));
        const y=level-depth+leap**3*1.18-clearance*(1.35+scale*.14);
        body.position.set(x,Math.max(shore.height(x,z)+.12,y),z);
        body.rotation.set(-.035*swell-.72*leap*Math.cos(t*3.1),direction,
          .09*Math.sin(t*2)+(motion==='ray'?.14*Math.cos(t*5):0),'YXZ');
        if(part.tail)part.tail.rotation[mammals?'x':'y']=.36*Math.sin(time*(mammals?3:5)+i);
        const breaks=mammals&&y>level-.065*scale;
        part.action=motion==='dolphin'&&leap>.86?'Leaping':breaks?'Surfacing':'';
        if(breaks&&!part.surfaced){
          sea.ripple(x,z,time);
          if(mist&&time-breath>5)breath=time;
        }
        if(mist&&time-breath<1.4){
          part.action='Spouting';
          const age=(time-breath)/1.4;
          mist.visible=true;
          mist.position.set(x+Math.sin(direction)*scale*.24,y+scale*.086,z+Math.cos(direction)*scale*.24);
          mist.scale.set(.26+age,.25+Math.sin(age*Math.PI)*.9,.26+age);
          mist.material.opacity=.74*(1-age);
        }
        part.surfaced=breaks;
      }
    }};
  return a;
}

function whaleSpout(scene){
  const spray=new THREE.BufferGeometry(),points=[];
  for(let i=0;i<105;i++){
    const t=i/105,r=t*(.18+.33*Math.sin(39*i));
    points.push(Math.cos(i*2.4)*r,2*t-.45*t*t+.13*Math.sin(i),Math.sin(i*2.4)*r);
  }
  spray.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const mist=new THREE.Points(spray,new THREE.PointsMaterial({
    color:0xdefff9,size:2.6,transparent:true,depthWrite:false
  }));
  mist.visible=false;scene.add(mist);return mist;
}
