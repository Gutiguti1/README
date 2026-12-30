// One family belongs to one existing encounter. The adult remains the map,
// field guide and photo subject; its young never create extra species entries.
function createFamilies(scene,shore){
  const sites=new Map(),saveKey='wild-atlas:families:v1';
  let saved={};
  try{saved=JSON.parse(worldStorage.getItem(saveKey))||{}}catch{}
  function site(region,name,young,clue,note,kind='follow',count=2,treeType){
    const a=encounters.find(e=>e.region.id===region&&species[e.id].name===name);
    if(!a)return;
    const key=`${region}:${name}`;
    const rank=saved[key]===2?2:saved[key]===1?1:0;
    const f={a,key,name,young,clue,note,kind,count,rank,x:a.x,z:a.z,
      phase:a.id*2.4,awake:false,guard:0,quiet:0};
    if(treeType&&!perch(f,treeType))return;
    a.familyBodies=[];
    sites.set(a,f);
  }
  site('falls','Red fox','Two kits','Look for cream tail tips in the clearing west of the cabin.',
    'The kits spring apart to play, then slip behind the adult when startled.');
  site('falls','American black bear','Twin cubs','Search the wooded ridge north of the cabin for two cinnamon muzzles.',
    'The cubs tumble along opposite flanks. Their mother turns to stand between you and the pair.','bear');
  site('woodland','White-tailed deer','A spotted fawn','Look low in the grass beside the doe.',
    'The fawn ventures out beside the doe, then crouches close behind her.','follow',1);
  site('desert','Fennec fox','Two kits','Watch for two sets of large ears against the pale dunes.',
    'The kits bound out from behind the adult and swivel back toward it.');
  site('tundra','Arctic fox','Two kits','Look for dark noses moving against the snow.',
    'The kits take turns pouncing while the adult keeps watch.');
  site('glacier','Polar bear','Twin cubs','Scan the ice for two little shadows following a larger one.',
    'The cubs explore side by side until their mother turns to shield them.','bear');
  site('jungle','Tiger','Two striped cubs','Look for short striped tails in the dense cover.',
    'The cubs stalk along either side of their mother and spring out in turns.');
  site('bamboo','Giant panda','A cub','Look for a second pair of black ears among the bamboo.',
    'The cub shuffles out alongside its mother, never far from her front paws.','bear',1);
  site('savanna','Plains zebra','A foal','Follow the adult’s stripes down to a much smaller set.',
    'The foal trots out beside the mare and falls in behind her when she turns.','follow',1);
  site('wetland','Red-crowned crane','Reed nest','Look for a low raft of golden stems in marsh grass.',
    'A rust-colored hatchling stretches above the woven rim while its sibling pecks at the reeds.','reed');
  site('alpine','Rock ptarmigan','Grass nest','Search the snowline for a straw rim and mottled down.',
    'The chicks lift their striped heads out of the dry grass when the hen folds her wings.','grass');
  site('cove','Snowy plover','Shell scrape','Look for pale shell chips in a shallow hollow on the sand.',
    'The sand-colored hatchlings stand up, breaking their camouflage among the shell chips.','sand');
  site('rust','Western gull','Grass nest','Scan the shore for a ring of dry stems and a speckled egg.',
    'The downy chicks stretch up toward the adult’s bill and bob for food.','grass');
  site('moss','Black oystercatcher','Pebble scrape','Look for a pale egg between dark pebbles near the mussel beds.',
    'Two charcoal chicks rise from the pebbles as the adult lowers its wings.','stone');
  site('coral','Elegant tern','Sand scrape','Search the spit for broken eggshell and tiny black-tipped bills.',
    'The chicks peek out above the sand and tip their bills toward the adult.','sand');
  site('falls','Bald eagle','Two eaglets','Look across the pool for a stick nest in a pine on the west bank.',
    'The eaglets stretch up in turn as the adult bends its golden bill toward them.','bough',2,'pine');
  site('woodland','Barn owl','Two owlets','Look for pale faces peeking out of a broken maple limb.',
    'The owlets huddle low in the hollow when the adult turns to face you.','hollow',2,'maple');
  site('jungle','Scarlet macaw','Tree hollow · Two eggs','Follow the red wings to a hollow in a kapok branch.',
    'The macaw leans over the white eggs, then lifts its head to scan the canopy.','hollow',0,'kapok');
  site('savanna','Greater roadrunner','Twig nest · Three eggs','Scan the low forks of acacias for a shallow twig basket.',
    'The parent dips its long bill into the nest and stands watch beside the eggs.','bough',0,'acacia');

  // Set the encounter itself on the branch before the first wildlife tick:
  // tracking, the observation radius and the star all use the adult's position.
  function perch(f,type){
    const {a}=f,target=a.region===homeBase?{x:-4.3,z:-90}:a;
    let best=Infinity;
    for(const tree of nestingBranches){
      const [x,,z]=tree.p;
      if(tree.type!==type||regionAt(x,z)!==a.region||!treeAt(x,z))continue;
      const side=target.x>x?1:-1;
      const u=tree.fork[0]+side*2.85,v=tree.fork[2]+1.9;
      const d=sq(u-target.x)+sq(v-target.z);
      if(d>=best||!clear(u,v,.7)||regionAt(u,v)!==a.region)continue;
      best=d;f.tree=tree;f.side=side;f.x=u;f.z=v;
    }
    if(!f.tree)return false;
    const scale=f.scale=clamp(a.scale,1.12,1.46);
    a.x=f.x-f.side*.64*scale;a.z=f.z-.18*scale;
    f.y=Math.max(f.tree.fork[1]+.95,shore.height(a.x,a.z)+2.15,shore.height(f.x,f.z)+2.15);
    a.model.position.set(a.x,f.y+.06*scale,a.z);
    a.model.scale.setScalar(a.scale);
    const left=a.model.getObjectByName('leftWing'),right=a.model.getObjectByName('rightWing');
    a.update=(t,dt,player)=>{
      a.model.visible=sq(player.x-a.x)+sq(player.z-a.z)<33*33;
      if(!a.model.visible)return;
      const watch=Math.atan2(player.x-a.x,player.z-a.z);
      const dip=f.dip=(1-f.guard)*Math.max(0,Math.sin(t*1.55+f.phase))**3;
      const yaw=f.side*(1.13+.19*dip)+.18*Math.sin(t*1.8);
      turnAnimal(a.model,turn(yaw,watch,f.guard),dt,2.3);
      a.model.rotation.set(.03*Math.sin(t*3)+dip*(f.count?.31:.55),a.model.rotation.y,0,'YXZ');
      if(left&&right){
        const fold=f.name==='Barn owl'?0:1.14*(1-f.guard);
        const flap=f.guard*(.42+.19*Math.sin(t*7))-.24*fold;
        left.rotation.set(0,-fold,-flap,'YXZ');right.rotation.set(0,fold,flap,'YXZ');
      }
      a.action=f.guard>.6?'Guarding the nest':f.count?'Tending chicks':'Tending eggs';
    };
    return true;
  }

  // Bake the little rigid shapes once per design. All twigs, egg markings,
  // shell fragments and feathers in a nest cost a single draw call together.
  const templates=new Map(),finish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
  const bead=new THREE.SphereGeometry(1,9,6),point=new THREE.ConeGeometry(1,1,7);
  const sides=[-1,1],cream=0xffefd1,ink=0x28202d;
  function detail(key,draw){
    if(!templates.has(key)){
      const g=group(),positions=[],normals=[],colors=[],indices=[];
      const dot=(color,x,y,z,w,h=w,d=w,geo=bead)=>shape(g,geo,color,x,y,z,w,h,d);
      draw(dot,g);
      g.updateMatrixWorld();
      for(const part of g.children){
        const geo=part.geometry.clone().applyMatrix4(part.matrixWorld);
        const {position,normal}=geo.attributes,offset=positions.length/3,c=part.material.color;
        positions.push(...position.array);normals.push(...normal.array);
        for(let i=0;i<position.count;i++)colors.push(c.r,c.g,c.b);
        if(geo.index)for(const i of geo.index.array)indices.push(offset+i);
        else for(let i=0;i<position.count;i++)indices.push(offset+i);
      }
      const geometry=new THREE.BufferGeometry();
      for(const [name,data] of [['position',positions],['normal',normals],['color',colors]])
        geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
      geometry.setIndex(indices);
      templates.set(key,geometry);
    }
    const body=new THREE.Mesh(templates.get(key),finish);
    body.receiveShadow=body.castShadow=true;
    return body;
  }
  function branch(f,dot,g){
    const {fork,bark,base,light}=f.tree,{side:s,scale}=f;
    const start=[(fork[0]-f.x)/scale,(fork[1]-f.y)/scale,(fork[2]-f.z)/scale];
    const joint=[-s*.68,-.056,-.19];
    limb(g,bark,start,joint,.112);
    const forkTip=[-s*.86,-.17,.56];
    limb(g,bark,start.map((v,i)=>mix(v,joint[i],.7)),forkTip,.064);
    dot(base,...forkTip,.42,.19,.29,gem);
    dot(light,-s*.92,-.07,.59,.33,.14,.23,gem);
    for(const k of sides){
      const tip=[s*.59,-.14,k*.28];
      limb(g,bark,joint,tip,.094);
      dot(k<0?light:base,s*.68,-.12,k*.33,.21,.065,.11,gem).rotation.y=-s*k*.56;
    }
    if(f.kind==='hollow'){
      // Broken, open front lets a ground-level observer see into the wood.
      for(let i=0;i<13;i++){
        const a=i*.36-.59,h=.14+.22*Math.sin(i*Math.PI/12);
        dot(i%3?bark:0x875335,.44*Math.cos(a),h-.18,-.39*Math.sin(a),.125,h,.12,gem);
      }
    }
  }
  function nest(f){
    const {kind,tree}=f;
    return detail(tree?f.key:kind,(dot,g)=>{
      if(tree)branch(f,dot,g);
      const random=randomSource(803),woven=!!tree||kind==='grass'||kind==='reed';
      const sand=kind==='sand',reed=kind==='reed';
      const palette=woven?[0x805239,0xcc9552,0xf6cc7c,reed?0x92a351:0xac6b3b]:
        sand?[0xffecd1,0xcca277,0xf9c6a6,0xf9ddaa]:[0x544653,0x948381,0xd6bba5,0xffebd3];
      dot(woven?0x734532:sand?0xb88d66:0x61515a,0,-.04,0,.49,.13,.44);
      dot(woven?0xb27b43:sand?0xe6bc8a:0x958477,0,.026,0,.41,.069,.37);
      for(let i=0;i<(woven?60:34);i++){
        const angle=i*2.4,r=.32+.13*random(),x=Math.sin(angle)*r,z=Math.cos(angle)*r*.91;
        const color=palette[i%4],y=.045+(r-.32)*(woven?.79:.25);
        if(woven){
          const stalk=dot(color,x,y,z,.15+random()*.12,.018,.031,gem);
          stalk.rotation.set(.22*random(),angle+.33*(random()-.5),.32*(random()-.5),'YXZ');
        }else{
          const size=.035+random()*.056;
          dot(color,x,y,z,size,size*(sand?.4:.72),size*.74,gem).rotation.set(random(),angle,.17);
        }
      }
      if(tree){
        const eggs=f.count?0:kind==='hollow'?2:3;
        for(let i=0;i<eggs;i++){
          dot(0xfff8dc,i===2?0:i?.15:-.15,.24,i===2?-.16:.056,.12,.165,.12).rotation.z=i?.23:-.28;
        }
        return;
      }
      // Speckles sit on the curved surface, not on a decal floating over it.
      const egg=reed?0xc7ab7a:kind==='stone'?0xe4d9a7:0xf7deb0;
      dot(egg,.093,.199,-.108,.099,.126,.097);
      for(let i=0;i<17;i++){
        const a=i*2.4,h=random()*1.5-.55,r=Math.sqrt(1-h*h);
        dot(i%3?0x815445:0xb68a5e,.093+.098*r*Math.sin(a),.199+.125*h,
          -.108+.096*r*Math.cos(a),.009+.01*random(),.012,.014,gem);
      }
      // Cracked cup under the hatchling, with a few chips on the rim.
      for(let i=0;i<13;i++){
        const a=i*2*Math.PI/13;
        dot(cream,-.128+.115*Math.sin(a),.13,.022+.11*Math.cos(a),.044,
          .065+.057*random(),.021,point).rotation.set(.33,a,0,'YXZ');
      }
      for(let i=0;i<5;i++)
        dot(cream,.05+i*.054,.122,.28-.083*(i%2),.039,.017,.057,gem).rotation.set(.23,i,.29);
    });
  }
  function chick(f){
    return detail(f.name,dot=>{
      const dark=f.kind==='stone',crane=f.kind==='reed',gull=f.name==='Western gull';
      const owl=f.name==='Barn owl';
      const down=owl?0xfffbef:f.tree?0xc9c1b7:dark?0x71616a:crane?0xf29b41:gull?0xc7b49c:0xeac282;
      const cap=owl?0xe0cdb4:f.tree?0x796e69:dark?0x443846:crane?0xd37830:0x916446,bib=dark?0xa99a95:cream;
      dot(down,0,.246,-.025,.224,.19,.246);
      dot(bib,0,.218,.07,.194,.153,.186);
      dot(down,0,.448,.109,.204,.19,.186);
      dot(cap,0,.55,.072,.171,.102,.16);
      dot(down,0,.619,.014,.051,.092,.041,point).rotation.x=-.69;
      dot(crane||gull||f.tree?0xe99838:ink,0,.425,.324,.066,crane?.213:.153,.05,point).rotation.x=1.5;
      for(const s of sides){
        dot(0xc67d42,s*.084,.038,.044,.061,.038,.09);
        dot(down,s*.194,.26,-.078,.071,.116,.17).rotation.x=-.36;
        dot(bib,s*.109,.393,.202,.074,.061,.058);
        dot(ink,s*.125,.473,.246,.041,.045,.039);
        dot(0xfffcf2,s*.121,.49,.276,.013);
        if(!crane){
          dot(cap,s*.177,.481,.082,.026,.027,.127);
          for(let i=0;i<3;i++)
            dot(cap,s*.25,.282-.039*i,-.035-.056*i,.016,.021,.027,gem);
        }
      }
    });
  }
  function cub(f){
    return detail(f.name,dot=>{
      const polar=f.name==='Polar bear',panda=f.name==='Giant panda';
      const fur=polar||panda?0xfff9e7:0x514353,paws=polar?0xcddae0:0x302633;
      dot(fur,0,.335,-.063,.27,.253,.318);
      dot(panda?paws:fur,0,.354,.119,.258,.237,.203);
      dot(fur,0,.332,-.37,.08);
      dot(fur,0,.557,.284,.284,.249,.237);
      for(const s of sides){
        for(const end of sides){
          dot(paws,s*.147,.137,end*.174,.094,.139,.11);
          dot(paws,s*.147,.076,end*.174+.036,.109,.073,.119);
        }
        dot(paws,s*.193,.736,.238,.104,.106,.071);
        dot(polar?0xdcbfbe:0x95605c,s*.193,.742,.29,.058,.062,.033);
        if(panda)dot(paws,s*.122,.574,.464,.071,.097,.051).rotation.z=s*.47;
        dot(ink,s*.117,.581,panda?.505:.492,.036,.041,.032);
        dot(0xffffff,s*.114,.595,panda?.532:.519,.011);
      }
      dot(polar?0xe0ded7:panda?cream:0xd6a06d,0,.497,.495,.135,.098,.112);
      dot(ink,0,.535,.588,.064,.044,.035);
    });
  }

  // The shoreline moves. Pick a high, level patch near the original home
  // once, then follow the live sand height rather than the flying parent.
  function clear(x,z,r){
    return !blockedTerrain(x,z,r)&&!treeAt(x,z,r)&&
      !rocksAt(x,z)?.some(b=>sq(b.x-x)+sq(b.z-z)<sq(b.r+r));
  }
  function placeNest(f){
    const n=f.nest=nest(f);
    if(f.tree){
      n.position.set(f.x,f.y,f.z);n.scale.setScalar(f.scale);n.updateMatrix();
      scene.add(n);f.a.familyBodies.push(n);
      return;
    }
    const scale=clamp(f.a.scale,.91,1.22);
    n.scale.setScalar(scale);
    let best=Infinity;
    for(let i=0;i<32;i++){
      const angle=f.phase+i*2.4,r=(.94+.24*(i%4))*scale;
      const x=f.x+r*Math.sin(angle),z=f.z+r*Math.cos(angle),y=shore.height(x,z);
      if(!clear(x,z,.46*scale)||caveInterior(x,z))continue;
      const slope=Math.abs(shore.height(x+.4,z)-shore.height(x-.4,z))+
        Math.abs(shore.height(x,z+.4)-shore.height(x,z-.4));
      const score=6*Math.max(0,shore.water(x,z)+(f.a.region.inland?.14:.54)-y)+slope+.09*r;
      if(score<best){best=score;n.position.set(x,y,z)}
    }
    if(!Number.isFinite(best))n.position.set(f.x,shore.height(f.x,f.z),f.z);
    scene.add(n);
  }
  function build(f){
    const {a,kind}=f;
    if(kind!=='follow'&&kind!=='bear')placeNest(f);
    f.left=a.model.getObjectByName('leftWing');
    f.right=a.model.getObjectByName('rightWing');
    f.kids=[];
    for(let i=0;i<f.count;i++){
      const body=f.nest?chick(f):kind==='bear'?cub(f):makeAnimal(a.id);
      const size=f.nest?f.nest.scale.x*(f.tree?.64:.56):a.scale*(kind==='bear'?.48:.55);
      const scale=size*(i?.91:1);
      body.scale.setScalar(scale);
      scene.add(body);a.familyBodies.push(body);
      f.kids.push({body,scale,tail:body.getObjectByName('tail'),side:i?1:-1,
        gait:f.nest?null:animalGait(body,scale,f.phase+i)});
    }
  }
  function turn(angle,target,factor){
    return angle+Math.atan2(Math.sin(target-angle),Math.cos(target-angle))*factor;
  }
  function brood(f,t,dt){
    const {a,nest:n,guard}=f,{x,z}=n.position;
    if(f.tree){
      for(const {body,scale,side} of f.kids){
        const begging=(1-guard)*Math.max(0,Math.sin(t*3+side))**4;
        const stretch=Math.max(f.dip*(side===f.side?.65:1),begging);
        body.position.set(side*.17,.085+.055*stretch,.07).applyMatrix4(n.matrix);
        body.scale.set(scale,scale*(.89+.28*stretch-.36*guard),scale);
        const yaw=Math.atan2(a.x-body.position.x,a.z-body.position.z);
        body.rotation.set(.17*guard-.34*stretch,turn(.36*Math.sin(t+side),yaw,.74*stretch),.1*side,'YXZ');
      }
      return;
    }
    n.position.y=shore.height(x,z);
    n.rotation.set(Math.atan((shore.height(x,z-.4)-shore.height(x,z+.4))/.8),0,
      Math.atan((shore.height(x+.4,z)-shore.height(x-.4,z))/.8));
    n.updateMatrix();
    const airborne=a.model.position.y>shore.height(a.x,a.z)+.12;
    if(!airborne){
      const toward=Math.atan2(player.x-a.x,player.z-a.z);
      turnAnimal(a.model,toward,dt*guard,2.3);
      if(f.left&&f.right){
        const flare=guard*(1.2+.17*Math.sin(t*7));
        f.left.rotation.z=-flare;f.right.rotation.z=flare;
      }
      if(guard>.6)a.action='Shielding the nest';
      else if(f.quiet>=3)a.action='Tending chicks';
    }
    for(const {body,scale,side} of f.kids){
      const bob=Math.max(0,Math.sin(t*3+side))**4;
      const lift=(1-guard)*(.72+.28*bob);
      body.position.set(side<0?-.128:.181,.081+.036*lift,side<0?.022:.124).applyMatrix4(n.matrix);
      body.scale.set(scale,scale*(.45+.65*lift),scale);
      const p=body.position;
      body.rotation.set(.24*guard-.18*bob,Math.atan2(a.x-p.x,a.z-p.z)+.43*Math.sin(t+side),.08*side);
    }
  }
  function follow(f,t,dt){
    const {a,guard}=f;
    const toward=Math.atan2(player.x-a.x,player.z-a.z);
    turnAnimal(a.model,toward,dt*guard,2.4);
    if(guard>.58)a.action='Guarding young';
    else if(f.quiet>=3)a.action=f.count===1?'Leading the young':'Watching over the pair';
    const yaw=a.model.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw);
    for(const {body,side,scale,tail,gait} of f.kids){
      const play=Math.max(0,Math.sin(t*2.7+side*1.57))**5*(1-guard);
      const out=side*a.scale*(.63+.11*Math.sin(t*1.6)-guard*.39);
      const back=a.scale*(.21+.64*guard+.17*Math.cos(t*1.9+side)-.29*play);
      let x=a.x+out*c-back*s,z=a.z-out*s-back*c;
      if(!clear(x,z,.12)||shore.height(x,z)<=shore.water(x,z)){
        x=mix(x,a.x,.48);z=mix(z,a.z,.48);
      }
      const p=body.position;
      const step=f.awake?Math.min(1-Math.exp(-dt*4.6),dt*2.25/Math.max(.001,Math.hypot(x-p.x,z-p.z))):1;
      const direction=Math.atan2(x-p.x,z-p.z);
      const walking=f.awake&&sq(x-p.x)+sq(z-p.z)>.022;
      if(f.awake)gait?.(step*Math.hypot(x-p.x,z-p.z),dt);
      p.x=mix(p.x,x,step);p.z=mix(p.z,z,step);
      const bounce=walking?.045*Math.abs(Math.sin(t*11+side)):0;
      p.y=Math.max(shore.height(p.x,p.z),shore.water(p.x,p.z))+.012+scale*(bounce+.15*play);
      const target=walking?direction:yaw-side*.36+.3*Math.sin(t*2+side);
      if(f.awake)turnAnimal(body,target,dt,3.2);
      body.rotation.set(.06*Math.sin(t*3+side)-.21*play,f.awake?body.rotation.y:target,side*(bounce+.052*play),'YXZ');
      body.scale.set(scale,scale*(1-.24*guard+.025*Math.sin(t*4)),scale*.92);
      if(tail)tail.rotation.y=.54*Math.sin(t*5+side);
    }
  }
  function update(dt){
    for(const f of sites.values()){
      const {a}=f,d2=sq(player.x-a.x)+sq(player.z-a.z);
      if(!a.model.visible||d2>33*33||a.hidden||voyage||!available(a)){
        if(f.awake){
          if(f.nest)f.nest.visible=false;
          for(const body of a.familyBodies)body.visible=false;
          f.awake=false;f.quiet=f.guard=0;
        }
        continue;
      }
      if(!f.kids)build(f);
      if(!f.awake){
        if(f.nest)f.nest.visible=true;
        for(const body of a.familyBodies)body.visible=true;
      }
      const p=f.nest?.position||a;
      const distance=Math.min(Math.sqrt(d2),Math.hypot(player.x-p.x,player.z-p.z));
      const hidden=observingQuietly();
      const alert=hidden?0:smooth(3.5,1.95,distance);
      f.guard=mix(f.guard,alert,1-Math.exp(-dt*(alert>f.guard?6:2.6)));
      const before=f.quiet;
      f.quiet=(hidden||distance>=3)&&d2<=144?Math.min(3,f.quiet+dt):0;
      if(f.nest)brood(f,time+f.phase,dt);
      else follow(f,time+f.phase,dt);
      f.awake=true;
      if(!f.prompted&&f.rank<2&&before<3&&f.quiet===3&&(near===a||tracking===a)&&!journal.open&&!lens&&$('toast').hidden){
        f.prompted=true;
        toast(`${f.young} · Observe or photograph now for a behavior note`);
      }
    }
  }
  function record(a){
    const f=sites.get(a);
    if(!f||a.hidden||!available(a))return;
    const rank=f.quiet>=3?2:1;
    if(rank<=f.rank)return;
    f.rank=rank;
    const data={};
    for(const site of sites.values())if(site.rank)data[site.key]=site.rank;
    try{worldStorage.setItem(saveKey,JSON.stringify(data))}
    catch{toast('Storage unavailable · Family notes kept for this session')}
  }
  function description(a){
    const f=sites.get(a);
    if(!f)return '';
    if(!f.rank)return `Family clue · ${f.clue}`;
    return `${f.young} · ${f.rank===2?f.note:'Give the family 3 m of space for 3 seconds, then observe again for a behavior note.'}`;
  }
  function open(page,filter=0){
    const all=[...sites.values()];
    const found=all.filter(f=>f.rank).length,notes=all.filter(f=>f.rank===2).length;
    const list=all.filter(f=>!filter||(filter===1?!f.rank:f.rank===1));
    const distance=f=>Math.hypot(player.x-f.a.x,player.z-f.a.z);
    list.sort((u,v)=>Number(v.a.region===beach)-Number(u.a.region===beach)||
      Number(available(v.a))-Number(available(u.a))||distance(u)-distance(v));
    const root=page(`
      <div class="fj-line"><strong>Animal families</strong>
        <select aria-label="Family clues">${['All sites','Unseen','To study'].map((text,i)=>
          `<option ${filter===i?'selected':''}>${text}</option>`).join('')}</select>
      </div>
      <div class="fj-line"><b>${found} / ${all.length} found</b><b>${notes} / ${all.length} behavior notes</b></div>
      <div class="fj-meter" style="--fill:${100*found/(all.length||1)}%"></div>
      <p class="fj-hint">${filter===2?'These families still need a behavior note.':'Observe or photograph a family to record it.'} Stay 3–12 m away for 3 seconds before recording to learn how the young behave.</p>
      ${list.map(({a,name,young,rank,clue,note},index)=>{
        const ready=available(a);
        return `<div class="fj-goal ${rank?'fj-done':''}">
          <img src="${portraits[a.id]}" width="50" alt="">
          <div><strong>${name}</strong><b>${a.region.name}${a.region===beach?' · Here':''}</b>
            <div>${young} · ${rank===2?note:clue}</div>
            ${ready?`<button class="fj-track" data-site="${index}">Track family · ${Math.ceil(distance(list[index]))} m</button>`:
              `<small>${marine(beach)?'Go ashore to track':'Not here right now'}</small>`}
          </div><small>${rank===2?'Noted':rank?'Found':''}</small></div>`;
      }).join('')||`<p class="fj-empty">${filter===1?'All families found.':found?'All discovered families have behavior notes.':'Find a family to start your notes.'}</p>`}`, 'families');
    const select=root.querySelector('select');
    select.onchange=()=>open(page,select.selectedIndex);
    root.querySelectorAll('[data-site]').forEach(button=>button.onclick=()=>trackAnimal(list[+button.dataset.site].a));
  }
  return {update,open,record,description};
}
