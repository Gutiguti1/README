species.push(
  {name:'Opalescent nudibranch',habitat:'Red algae',fact:'The bright plumes on its back are called cerata. This sea slug can store stinging cells from its prey in their tips.'},
  {name:'Baby giant Pacific octopus',habitat:'Under a ledge',fact:'A hatchling starts life drifting among plankton. When it settles on the bottom, even a small gap under a rock can make a good den.'},
  {name:'Tidepool sculpin',habitat:'Deep tide pool',fact:'A sculpin can learn the shape of its pool at high tide and remember where to jump if the water gets too warm.'},
  {name:'California spiny lobster',habitat:'Reef at night',nocturnal:true,fact:'At night this lobster leaves its shelter to forage. Instead of large claws, it has long, spiny antennae that help keep predators away.'}
);

// Bake the little shapes into shared, vertex-colored meshes. Keep joints
// and color-changing skin separate so each animal can move independently.
const faunaShapes=(()=>{
  const templates=new Map();
  const finish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});
  function batch(g,name='',skin=0) {
    const positions=[],normals=[],colors=[],indices=[];
    g.updateMatrixWorld(true);
    g.traverse(m=>{
      if(!m.isMesh)return;
      const geo=m.geometry.clone().applyMatrix4(m.matrixWorld);
      const {position,normal}=geo.attributes,offset=positions.length/3;
      const color=skin?new THREE.Color(0xffffff):m.material.color;
      positions.push(...position.array);
      normals.push(...normal.array);
      for(let i=0;i<position.count;i++)colors.push(color.r,color.g,color.b);
      if(geo.index)for(const i of geo.index.array)indices.push(offset+i);
      else for(let i=0;i<position.count;i++)indices.push(offset+i);
    });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const mesh=new THREE.Mesh(geo,skin?finish.clone():finish);
    if(skin)mesh.material.color.setHex(skin);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }

  function nudibranch(g) {
    oval(g,0x46d9df,0,.105,0,.166,.1,.56);
    oval(g,0x6136bf,0,.167,.052,.124,.094,.428);
    oval(g,0xfff6bf,0,.255,.073,.029,.018,.348);
    for(const s of [-1,1]){
      limb(g,0x8bfaf4,[s*.052,.15,.388],[s*.165,.211,.577],.025);
      oval(g,0xffa822,s*.07,.325,.33,.033,.136,.039).rotation.x=.27;
      for(let i=0;i<7;i++){
        const h=.18-.014*i,z=.2-.089*i;
        for(const j of [0,1]){
          const x=s*(.135+.071*j-.009*i),y=.19+h*.55-.041*j;
          const plume=oval(g,j?0xd82482:0xff573e,x,y,z,.047,h,.055);
          plume.rotation.set(-.48,0,-s*(.42+.48*j));
          const tip=new THREE.Vector3(0,h*.9,0).applyQuaternion(plume.quaternion).add(plume.position);
          oval(g,0xffed9c,tip.x,tip.y,tip.z,.031,.042,.033);
        }
      }
    }
  }

  function hatchling(g) {
    const coral=0xfe755d;
    for(let i=0;i<8;i++){
      const arm=group(g);arm.rotation.y=i*Math.PI/4;
      for(let j=0;j<5;j++){
        const r=.09-j*.011;
        oval(arm,coral,.011*j*j,.105-.012*j+.085*Math.max(0,j-3),.14+.066*j,r,r,r*1.33);
      }
    }
    oval(g,coral,0,.392,-.048,.308,.358,.32);
    for(const s of [-1,1]){
      oval(g,0xffc08b,s*.143,.335,.192,.134,.133,.102);
      oval(g,0x362047,s*.151,.353,.247,.095,.106,.079);
      oval(g,0xfff5d7,s*.151-.024,.411,.303,.027,.028,.026);
      for(let i=0;i<3;i++)oval(g,0xffb281,s*(.065+i*.068),.716-.042*i,.058,.04,.027,.043);
    }
  }

  function sculpin(g,tail) {
    oval(g,0x197e88,0,.2,.016,.177,.151,.44);
    oval(g,0x4ac3b6,0,.187,.25,.244,.165,.251);
    oval(g,0xffdf98,0,.135,.432,.149,.052,.086);
    for(let i=0;i<4;i++)oval(g,0x154a63,0,.299-i*.012,.119-.117*i,.15-.019*i,.076,.037);
    oval(g,0xffb838,0,.363,-.026,.022,.093,.196).rotation.x=.22;
    for(const s of [-1,1]){
      oval(g,0xf4ac46,s*.23,.15,.014,.132,.038,.192).rotation.y=-s*.69;
      oval(g,0xffcb56,s*.126,.298,.346,.071,.073,.066);
      oval(g,0x172b42,s*.133,.321,.377,.042,.045,.044);
      oval(tail,0x2cc2cb,s*.073,.2,-.158,.086,.054,.144).rotation.y=-s*.57;
    }
    oval(tail,0x245474,0,.2,-.033,.069,.086,.113);
  }

  function lobster(g,feelers) {
    oval(g,0xb93019,0,.199,.096,.194,.151,.286);
    for(let i=0;i<5;i++){
      oval(g,i%2?0xfc9e35:0xd84a23,0,.171-i*.018,-.133-i*.07,.159-.011*i,.106,.07);
    }
    for(const s of [-1,1]){
      oval(g,0xef5625,s*.073,.073,-.469,.092,.036,.12).rotation.y=-s*.43;
      oval(g,0x241536,s*.101,.313,.296,.042,.048,.043);
      for(let j=0;j<5;j++){
        const z=.216-.085*j,knee=[s*.307,.153,z*1.6];
        limb(g,0xe85a22,[s*.12,.213,z],knee,.026);
        limb(g,0xfda742,knee,[s*.393,.028,z*1.97],.018);
        oval(g,0xffdc80,s*.091,.334-j*.008,z,.022,.028,.026);
      }
      limb(feelers,0xffbc4c,[s*.078,0,0],[s*.19,.092,.067],.026);
      limb(feelers,0xf46a27,[s*.19,.092,.067],[s*.473,.183,.321],.013);
    }
  }

  const morphs={
    0:{0xee481d:0x9a39c7,0xe8441d:0xbf57d9,0xff5824:0xb740ce,0xffb257:0xffde93},
    1:{0xd8371b:0x1292ba,0xff9952:0x68f6e2},
    2:{0x259d70:0xa42563,0x5ce197:0xff628c,0xa4ed67:0xffbbad}
  };
  function build(id,rare) {
    const result=group(),body=id<8?animal(id):group(),joint=group();
    if(rare)body.traverse(m=>{
      if(!m.isMesh)return;
      const tint=morphs[id][m.material.color.getHex()];
      if(tint)m.material=new THREE.MeshStandardMaterial({color:tint});
    });
    if(id===8)nudibranch(body);
    if(id===9)hatchling(body);
    if(id===10)sculpin(body,joint);
    if(id===11)lobster(body,joint);
    if(id===6||id===9){
      const coral=id===6?0xe45739:0xfe755d;
      for(const part of [...body.children]){
        if(part.isGroup||part.material.color.getHex()===coral)joint.add(part);
      }
      result.add(batch(joint,'skin',coral));
    }else if(id===10||id===11){
      const fin=batch(joint,'joint');
      if(id===10)fin.position.z=-.31;
      else fin.position.set(0,.255,.263);
      result.add(fin);
    }
    result.add(batch(body));
    return result;
  }

  function shelter(action) {
    const g=group();
    if(action==='Lift rock'){
      shape(g,gem,0x725c55,0,.19,0,.93,.49,.777).rotation.y=.53;
      shape(g,gem,0x928072,.08,.36,-.026,.69,.35,.614).rotation.y=-.26;
      for(let i=0;i<6;i++){
        const x=.16+.124*Math.sin(i*2.4),z=.105+.12*Math.cos(i*2.4);
        shape(g,cylinder,0xe2c7a2,x,.65,z,.061,.089,.061);
        shape(g,cylinder,0x776156,x,.697,z,.034,.009,.034);
      }
    }else if(action==='Part seaweed'){
      // A clump is mirrored about the animal. The two roots stay planted.
      for(let i=0;i<9;i++){
        const f=group(g,.054*Math.cos(i*2.4),0,.46*Math.sin(i*2.4));
        f.rotation.z=.11+.68*(i%4)/3;
        f.rotation.x=.32*Math.sin(i*4);
        const h=.69+.29*Math.cos(i*2);
        oval(f,[0x117663,0x3c9b51,0x89bd42][i%3],0,h*.48,0,.109,h*.61,.073);
        if(i%2)oval(f,0xaace54,0,h,0,.051,.074,.05);
      }
    }else{
      shape(g,gem,0x443940,0,.11,0,.99,.31,.76);
      for(const s of [-1,1]){
        shape(g,gem,0x6b5550,s*.612,.23,0,.487,.52,.736).rotation.z=-s*.26;
        shape(g,gem,0x94806e,s*.52,.436,-.121,.486,.315,.485);
        shape(g,gem,0x839848,s*.57,.687,-.044,.295,.085,.268);
      }
    }
    return batch(g);
  }
  return {
    model(id,rare=false){
      const key=rare?`rare:${id}`:id;
      if(!templates.has(key)){
        const entry=species[id];
        // Bake each rigid part once; every sighting reuses its geometry.
        if(entry.build){
          const raw=entry.build(),model=group();
          for(const name of ['leftWing','rightWing','tail','head','forelegs',...walkingLegs]){
            const joint=raw.getObjectByName(name);
            if(!joint)continue;
            raw.updateMatrixWorld(true);
            const pivot=joint.getWorldPosition(new THREE.Vector3());
            joint.removeFromParent();joint.position.set(0,0,0);
            const part=batch(joint,name);
            part.position.copy(pivot);model.add(part);
          }
          model.add(batch(raw));
          templates.set(key,model);
        }else templates.set(key,build(id,rare));
      }
      const model=templates.get(key).clone();
      const skin=model.getObjectByName('skin');
      if(skin)skin.material=skin.material.clone();
      return model;
    },
    cover(action){
      if(!templates.has(action))templates.set(action,shelter(action));
      return templates.get(action).clone();
    }
  };
})();

const walkingLegs=['frontLeft','frontRight','backRight','backLeft'];
function makeAnimal(id){return faunaShapes.model(id)}

// Opposite feet move together. Drive the gait by ground actually covered
// so animals standing at the water's edge don't keep walking in place.
function animalGait(model,scale,phase){
  const legs=walkingLegs.map(name=>model.getObjectByName(name));
  if(!legs[0])return null;
  const length=legs[0].position.y*scale;
  let swing=0;
  return (distance,dt)=>{
    const effort=clamp(distance/Math.max(.001,dt*length*2.8));
    swing=mix(swing,.52*effort,1-Math.exp(-dt*9));
    phase+=Math.min(13*dt,Math.PI*distance/(length*Math.max(.28,swing*2)));
    const angle=swing*Math.sin(phase);
    legs[0].rotation.x=legs[2].rotation.x=angle;
    legs[1].rotation.x=legs[3].rotation.x=-angle;
  };
}

function createFauna(scene,shore,regions) {
  const encounters=[];
  const extras=[[8,10,11],[9,10],[8,9,11],[10,11],[8,9,10],[8,11],[9,10,11],[8,10],[8,9],[9,10,11]];
  const cm=[24,7,19,8,5,4,31,11,4,5,12,38];
  const depths=[-.06,.04,-.28,-.26,.12,-.12,-.24,-.18,-.25,-.29,-.54,-.35];
  const colors=['Orange','Brick red','Leaf green','Purple','Amber','Blue-banded',
    'Coral red','Lemon yellow','Opalescent','Hatchling','Sea green','Rust red'];
  const rareColors=['Violet','Turquoise','Rose'];
  const lift='Lift rock',part='Part seaweed',peek='Inspect crevice';
  const cove=regions.find(r=>r.id==='cove')||regions.reduce((a,b)=>
    Math.hypot(a.x,a.z+30)<Math.hypot(b.x,b.z+30)?a:b);
  const bounds=typeof world==='undefined'?null:world;
  const rand=randomSource(76191);

  // Sample the live beach, favoring level patches at each species' depth.
  // The cove's first three discoveries are landmarks, independent of the seed.
  function home(region,id) {
    if(region===cove&&id===0)return [2.65,-28.55];
    const entry=species[id],bird=entry.kind==='bird';
    const depth=depths[id]??(bird?.26:entry.motion==='swim'?-.5:entry.motion==='scuttle'?.03:-.18);
    const anchor=region===cove&&(id===1||id===6);
    let best,score=Infinity;
    for(let i=0;i<160;i++){
      const near=anchor&&i<80;
      const x=near?(id===1?-4:-2.1)+(rand()-.5)*(id===1 ? .7 : 4):region.x+39*(rand()-.5);
      const z=near?(id===1?-30:-24.8)+(rand()-.5)*(id===1 ? .7 : 3):region.z+27*(rand()-.5);
      if(entry.build&&(caveInterior(x,z)||sq(x)+sq(z+30)<12||regionAt(x,z)!==region))continue;
      if(bounds&&(x<bounds.west+1||x>bounds.east-1||z<bounds.north+1||z>bounds.south-1))continue;
      if(docks.some(d=>(x-d.x)**2+(z-d.z)**2<36))continue;
      const h=shore.height(x,z);
      if(h<(bird?-.02:-.84))continue;
      const separation=i<120?4.2:2.6;
      if(encounters.some(a=>(a.x-x)**2+(a.z-z)**2<separation**2))continue;
      const slope=Math.abs(shore.height(x+.52,z)-shore.height(x-.52,z))+
        Math.abs(shore.height(x,z+.52)-shore.height(x,z-.52));
      const cost=Math.abs(h-depth)+slope*.49+rand()*.11-(near?10:0);
      if(cost<score){best=[x,z];score=cost}
    }
    // Keep the rare slug in the arch opening, clear of its stone pillars.
    if(region.id==='caves'&&id===8)return [-36.23,49.35];
    return best||[region.x,region.z];
  }

  function spawn(region,index,id) {
    const entry=species[id];
    const [x,z]=home(region,id),phase=rand()*Math.PI*2;
    const rare=id<3&&index===[7,5,8][id];
    const young=!rare&&id<8&&(id+index*3)%8===4;
    const size=Math.max(1,Math.round((cm[id]??entry.cm)*(young ? .47 : 1)*(.86+.28*rand())));
    const scale=(entry.scale??(id===9 ? .71 : young ? .66 : 1))*(.93+.13*rand());
    const variant=entry.variant??(rare?rareColors[id]:young?'Juvenile':colors[id]);
    const cover=entry.cover??(id===1||id===9?lift:id===6||id===3&&index%2?peek:
      id===8||id===5||id===7&&index%2?part:'');
    const model=faunaShapes.model(id,rare);
    const skin=model.getObjectByName('skin'),joint=model.getObjectByName('joint');
    const pigment=skin?.material.color.clone(),stone=skin&&new THREE.Color(0x826b5b);
    const shelter=cover&&faunaShapes.cover(cover);
    const other=cover===part&&shelter.clone();
    if(shelter)scene.add(shelter);
    if(other)scene.add(other);
    scene.add(model);
    model.position.set(x,shore.height(x,z)+.021,z);
    model.scale.setScalar(scale);
    model.rotation.y=(phase-3)*.29;
    let opening=cover?0:1,flight=0,side=0,startle=0,swim=phase;
    const a={id,region,x,z,model,size,variant,cover,scale,hidden:!!cover,active:!entry.nocturnal,
      reveal(){
        if(!a.active||!a.hidden)return;
        a.hidden=false;
      },
      update(time,dt,player,night){
        a.active=(!entry.nocturnal||!!night)&&(!caveInterior(x,z)||shore.tide<=-.08);
        const dx=x-player.x,dz=z-player.z,d2=dx*dx+dz*dz;
        const visible=a.active&&d2<=34*34;
        model.visible=visible&&!a.hidden;
        if(shelter)shelter.visible=visible;
        if(other)other.visible=visible;
        if(!visible)return;
        const t=time+phase;
        if(!a.hidden)opening=Math.min(1,opening+dt*1.68);
        const open=opening*opening*(3-2*opening);
        if(shelter){
          if(cover===lift){
            const back=z-1.27*open;
            shelter.position.set(x,shore.height(x,back)+.86*Math.sin(open*Math.PI),back);
            shelter.rotation.x=-Math.PI*open;
            shelter.position.y+=.49*open;
          }else if(cover===part){
            const sway=.087*Math.sin(2.3*t);
            shelter.position.set(x+.41,shore.height(x+.41,z),z);
            other.position.set(x-.41,shore.height(x-.41,z),z);
            other.scale.x=-1;
            shelter.rotation.z=sway-1.57*open;
            other.rotation.z=sway+1.57*open;
          }else{
            shelter.position.set(x,shore.height(x,z-.66),z-.66);
          }
        }
        if(a.hidden)return;

        let u=x,v=z,sy=1+.037*Math.sin(t*2.2),width=1,liftY=0;
        const alarm=dt&&!observingQuietly()?sq(a.startle??2.3):0;
        if(!alarm)side=0;
        a.action='';
        if(id===1||id===4||id===5||id===11||entry.motion==='scuttle'){
          // Commit to one escape direction; don't flip as the walker passes.
          if(!side&&d2<alarm)side=dx<0?-1:1;
          if(d2>alarm+8)side=0;
          const target=side*(id===1?1.08:.68);
          const move=(target-flight)*(1-Math.exp(-dt*(side?4:1.3)));
          flight+=clamp(move,-dt*1.55,dt*1.55);
          if(side&&Math.abs(target-flight)>.35)a.action='Scuttling';
          u+=flight+.109*Math.sin(t*1.6);
          turnAnimal(model,.16*Math.sin(t*1.7)-.17*side,dt);
          model.rotation.z=.092*Math.sin(t*34)*Math.abs(target-flight);
          if(joint)joint.rotation.x=.24*Math.sin(t*2.7);
        }else if(id===2||skin||entry.motion==='retract'){
          const tense=d2<alarm;
          startle+=((tense?1:0)-startle)*(1-Math.exp(-dt*(tense?8:1.2)));
          if(tense&&startle<.85)a.action=skin?'Camouflaging':'Retracting';
          if(skin){
            skin.material.color.copy(pigment).lerp(stone,startle*.93);
            sy-=.29*startle;
            width+=.096*Math.sin(t*2.6)+.08*startle;
            model.rotation.y=.32*Math.sin(t*1.13);
          }else{
            sy-=.67*startle;
            width-=.35*startle;
            model.rotation.z=.069*Math.sin(t*2.5)*(1-startle);
          }
        }else if(id===10||entry.motion==='swim'){
          // Burst into a tight circuit, then settle back into a slow patrol.
          if(d2<alarm&&!side){startle=1;side=1}
          if(d2>alarm+7)side=0;
          flight+=(startle-flight)*(1-Math.exp(-dt*5));
          startle*=Math.exp(-dt*1.65);
          if(flight>.45)a.action='Darting';
          swim+=dt*(.88+flight*3.2);
          const r=.52+.34*flight;
          u+=r*Math.sin(swim);v+=r*.69*Math.cos(swim);
          model.rotation.y=Math.atan2(Math.cos(swim),-.69*Math.sin(swim));
          if(joint)joint.rotation.y=.55*Math.sin(10*swim);
          else model.rotation.y+=.13*Math.sin(10*swim);
          liftY=.045+.026*Math.sin(3*t);
        }else if(id===7||id===8||entry.motion==='crawl'){
          v+=.16*Math.sin(t*.54);
          width+=.044*Math.sin(t*3);
          model.rotation.y=.29*Math.sin(t*.87);
        }
        if(cover===peek)v+=.23-.81*(1-open);
        model.position.set(u,shore.height(u,v)+.021+liftY,v);
        const s=scale*(.08+.92*open);
        model.scale.set(s*width,s*sy,s*width);
      }
    };
    if(entry.kind==='bird')a.update=birdBehavior(a,shore,phase);
    a.update(0,0,{x:0,z:-30},false);
    encounters.push(a);
  }
  regions.forEach((region,i)=>{
    for(const id of [0,1,2,3,4,5,6,7,...extras[i]])spawn(region,i,id);
  });
  // Keep the original seeded sightings stable for returning players.
  species.forEach((entry,id)=>{
    if(entry.kind==='ocean')encounters.push(oceanEncounter(scene,shore,entry,id));
    else if(entry.regions)regions.forEach((r,i)=>{
      if(entry.regions.includes(r.id))spawn(r,i,id);
    });
  });
  populateReefs(scene,shore,encounters);
  populateUplands(scene,shore,encounters);
  populateNocturnal(scene,shore,encounters);
  return encounters;
}

function populateUplands(scene,shore,encounters){
  for(const region of inland){
    const rand=randomSource(43873+region.x*331+region.z*23);
    const start=trailEnd(region);
    const residents=[];
    species.forEach((entry,id)=>{
      if(entry.kind!=='land'||entry.nocturnal||!entry.regions.includes(region.id))return;
      const flying=entry.motion==='flutter';
      function suitable(x,z){
        if(lawnEdge(x,z)<1.5||inMarketSquare(x,z,.4))return false;
        const h=shore.height(x,z);
        return regionAt(x,z)===region&&!blockedTerrain(x,z)&&!inGarden(x,z,1.25)&&h>wildWater(x,z)+.14&&
          Math.abs(h-shore.height(x+.45,z))<.55&&Math.abs(h-shore.height(x,z+.45))<.55;
      }
      let x,z,clearing,bestGap=-1;
      for(let k=0;k<260;k++){
        x=region.x+46*(rand()-.5);z=region.z+41*(rand()-.5);
        if(k<75&&residents.length<3){
          // Keep the bear's home range on the wooded ridge above the stalls.
          const offsets=region===homeBase?[[-12,1],[11,-26],[4,6]]:[[-7,-3],[7,-4],[1,7]];
          const [dx,dz]=offsets[residents.length];
          x=start.x+dx+(rand()-.5)*5;z=start.z+dz+(rand()-.5)*5;
        }
        if(!suitable(x,z)||Math.hypot(x-start.x,z-start.z)<5||clearWonderSite(x,z)||
          Math.hypot(x-hollowSite.x,z-hollowSite.z)<7)continue;
        // Crowded habitats may run out of seven-metre gaps. Keep the best
        // valid clearing instead of spawning at the last rejected sample.
        const gap=residents.reduce((d,a)=>Math.min(d,sq(x-a.x)+sq(z-a.z)),Infinity);
        if(gap>bestGap){bestGap=gap;clearing={x,z}}
        if(gap>49)break;
      }
      if(!clearing)return;
      x=clearing.x;z=clearing.z;
      const model=makeAnimal(id),tail=model.getObjectByName('tail');
      const left=model.getObjectByName('leftWing'),right=model.getObjectByName('rightWing');
      const sizeFactor=.86+.23*rand(),scale=entry.scale*sizeFactor;
      const phase=rand()*6.28;
      const gait=animalGait(model,scale,phase);
      const a={id,region,x,z,model,active:true,hidden:false,scale,variant:entry.variant,
        size:Math.max(1,Math.round(entry.cm*sizeFactor)),
        update(time,dt,player){
          model.visible=sq(player.x-x)+sq(player.z-z)<36*36;
          if(!model.visible)return;
          const t=phase+time*(flying?.68:.34);
          const dx=x-player.x,dz=z-player.z,dist=Math.hypot(dx,dz);
          const reaction=reactionOffset(a,dx,dz,dt),alert=reaction.alert;
          const interested=!observingQuietly()&&a.temperament==='Curious'&&dist<7;
          const wander=1-.76*smooth(7.5,4,dist)*Number(interested);
          let u=x+Math.sin(t)*(flying?1.63:1.05)*wander+reaction.x;
          let v=z+.77*Math.sin(t*1.48)*wander+reaction.z;
          // Walk around the fabric even when the observer inside is hidden.
          const blind=photography.blind;
          if(blind.placed){
            const ex=a.x-blind.x,ez=a.z-blind.z,r=1.48+.56*scale;
            const length=Math.hypot(ex,ez)||1;
            const push=Math.max(0,r-((u-blind.x)*ex+(v-blind.z)*ez)/length);
            u+=push*ex/length;v+=push*ez/length;
          }
          const gap=Math.hypot(u-a.x,v-a.z);
          const pace=flying?1.95:interested?.96:1.18+.66*alert;
          const heading=Math.atan2(u-a.x,v-a.z);
          // Let the head lead a sharp change of course before the feet follow.
          const alignment=flying?1:smooth(-.6,.85,Math.cos(heading-model.rotation.y));
          const rate=Math.min(1-Math.exp(-dt*3.2),dt*pace/Math.max(.001,gap))*(.18+.82*alignment);
          const nx=mix(a.x,u,rate),nz=mix(a.z,v,rate);
          const clear=(flying?lawnEdge(nx,nz)>1&&!inMarketSquare(nx,nz):suitable(nx,nz)&&!treeAt(nx,nz))&&
            (!wonders.blocked(nx,nz,.12)||wonders.blocked(a.x,a.z,.12));
          if(clear){
            if(interested&&gap<.43)turnAnimal(model,Math.atan2(player.x-a.x,player.z-a.z),dt);
            else if(gap>.052)turnAnimal(model,heading,dt,flying?3.4:2.35);
            a.x=nx;a.z=nz;
          }
          gait?.(clear?gap*rate:0,dt);
          const ground=Math.max(shore.height(a.x,a.z),wildWater(a.x,a.z));
          const hop=entry.motion==='hop'?Math.max(0,Math.sin(5*time+phase))**3*.33:0;
          a.action=hop>.27?'Mid-hop':interested?'Investigating':alert>.75?'Keeping distance':
            entry.motion==='graze'&&Math.sin(t*4)>.88?'Grazing':'';
          const lift=flying?1.23+alert*.82+.36*Math.sin(t*3):.012+hop;
          model.position.set(a.x,ground+lift,a.z);
          model.rotation.x=entry.motion==='graze'?.13*(1-alert)*Math.max(0,Math.sin(t*4)):0;
          model.scale.set(scale,scale*(1+.022*Math.sin(t*8)),scale);
          if(tail)tail.rotation.y=.39*Math.sin(t*9);
          if(left)left.rotation.z=-.93-.77*Math.sin(time*10+phase);
          if(right)right.rotation.z=.93+.77*Math.sin(time*10+phase);
        }};
      if(entry.motion==='perch')a.update=birdBehavior(a,shore,phase);
      model.visible=false;scene.add(model);residents.push(a);encounters.push(a);
    });
  }
}
