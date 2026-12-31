// The instanced forest has no individual tree meshes to parent a nest to.
// Retain the real fork and colors without consuming any extra random values.
const nestingBranches=[];
function growWilderness({inland,shore,instance,lawnInstance,clear,plantTree}){
  nestingBranches.length=0;
  const {sin,cos,PI}=Math,tau=2*PI,golden=2.4;
  const stone=new THREE.IcosahedronGeometry(1),wood=new THREE.CylinderGeometry(.77,1,1,6);
  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
  const rotation=new THREE.Euler(),q=new THREE.Quaternion();

  // Bake folds, pointed hems and root-to-tip shading into the shared meshes.
  // Each grass clump or flower costs just one transform in the landscape batch.
  function facets(draw){
    const points=[],colors=[];
    function face(a,b,c,both=false){
      for(const [x,y,z,r=1,g=r,blue=r] of [a,b,c]){
        points.push(x,y,z);
        colors.push(r,g,blue);
      }
      if(both)face(c,b,a);
    }
    draw(face);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    return geo;
  }
  const polar=(a,r,h,...shade)=>[r*sin(a),h,r*cos(a),...shade];
  const grass=facets(face=>{
    for(let i=0;i<7;i++){
      const a=i*golden,r=.29+.12*(i%4),h=1-.105*(i%5);
      const foot=polar(a,.09,-.13,.31),tip=polar(a,r,h,1.24);
      const l=polar(a-.57,r*.45,h*.41,.77),m=polar(a,r*.34,h*.45),b=polar(a+.57,r*.45,h*.41,.68);
      face(foot,l,m,true);face(m,l,tip,true);
      face(foot,m,b,true);face(b,m,tip,true);
    }
  });
  const leaf=facets(face=>{
    const base=[0,0,0,.46],rib=[0,.62,.51],tip=[0,.39,1,1.19];
    for(const k of [-1,1]){
      const a=[k*.82,.32,.29,.66],b=[k,.41,.66,.89];
      face(base,rib,a,true);face(rib,a,b,true);face(rib,b,tip,true);
    }
  });
  const bloom=facets(face=>{
    const base=[0,-.1,0,.13,.38,.16],heart=[0,1,0,1.6,1,.25];
    for(let j=0;j<5;j++){
      const a=tau*j/5,l=polar(a-.63,.33,.9,.82),r=polar(a+.63,.33,.9,.82);
      face(l,r,heart,true);
      const tip=polar(a,1,1.13,1.42);
      face(l,polar(a-.41,.81,1.08),tip,true);
      face(l,tip,r,true);face(tip,polar(a+.41,.81,1.08),r,true);
      if(j<2)face(base,polar(a,.076,1,.21,.48,.15),polar(a+PI,.076,1,.21,.48,.15),true);
    }
  });
  const skirt=facets(face=>{
    const rim=i=>polar(i*PI/8,i%2?.74:1,i%2?.16:0,i%2?.77:.54);
    for(let i=0;i<16;i++){
      face(rim(i),rim(i+1),[0,1,0,1.32]);
      face(rim(i+1),rim(i),[0,.05,0,.35]);
    }
  });
  const spike=new THREE.ConeGeometry(1,1,6);
  let rand;
  const range=(lo,hi)=>lo+(hi-lo)*rand(),pick=list=>list[Math.floor(rand()*list.length)];
  const point=(p,a,r,h)=>[p[0]+sin(a)*r,p[1]+h,p[2]+cos(a)*r];
  const ground=(x,z)=>[x,shore.height(x,z),z];
  const lump=(p,c,w,h,d=w,a=0)=>instance(stone,c,...p,w,h,d,0,a);
  function stem(p,end,r,c){
    axis.set(end[0]-p[0],end[1]-p[1],end[2]-p[2]);
    const length=axis.length();
    rotation.setFromQuaternion(q.setFromUnitVectors(up,axis.normalize()));
    instance(wood,c,(p[0]+end[0])/2,(p[1]+end[1])/2,(p[2]+end[2])/2,
      r,length+r*.45,r,rotation.x,rotation.y,rotation.z);
  }
  function fan(p,s,colors,n=7){
    const a=rand()*tau;
    for(let i=0;i<n;i++){
      const l=s*range(.7,1.14);
      instance(leaf,pick(colors),...p,.21*l,l*(i%2?1.36:.8),l,0,a+i*golden);
    }
  }

  // Pairs of deep and sunlit foliage keep entire crowns in the same season.
  const crowns={
    acacia:[[0x727631,0xb7b63d],[0x617a2c,0x9ca737]],
    baobab:[[0x687832,0xa2a33a]],
    maple:[[0xac3928,0xeb5a27],[0xb85625,0xff932b],[0xa32735,0xe64132],[0xd88824,0xffc237]],
    birch:[[0xa17923,0xf5b82f],[0xbc6522,0xff9829]],
    pine:[[0x194e42,0x418150],[0x205845,0x568f49]],
    kapok:[[0x105133,0x318a43],[0x155d3b,0x6aad32]],
    willow:[[0x40733b,0x91ad42],[0x3e7648,0x76a849]],
    juniper:[[0x385c49,0x7b9753],[0x516336,0x9f9b42]],
    blossom:[[0xe78391,0xffc3b8],[0xa2bb50,0xe4e879]],
    frost:[[0x45647a,0xc6e4ee],[0x677b8e,0xe8f6fc]]
  };
  function broadleaf(p,s,type){
    const [base,light]=pick(crowns[type]),a=tau*rand();
    const acacia=type==='acacia',giant=type==='baobab',birch=type==='birch';
    const jungle=type==='kapok',willow=type==='willow',flat=acacia||type==='pine';
    const bent=type==='juniper'||type==='frost';
    const bark=birch?0xe8d8b3:giant?0x9d6b4a:jungle?0x624031:0x664133;
    const radius=giant?.55:jungle?.32:birch?.13:.21;
    const fork=point(p,a,s*(bent?.76:.19),s*(giant||flat?1.94:1.53));
    if(flat||jungle||type==='maple')nestingBranches.push({p,fork,type,bark,base,light});
    stem(point(p,a,0,-.24),fork,radius*s,bark);
    if(jungle||giant)for(let j=0;j<4;j++){
      const [x,,z]=point(p,a+j*1.57,.8*s,0);
      stem([x,shore.height(x,z)-.12,z],point(p,a,.09*s,1.18*s),s*.19,bark);
    }
    if(birch)for(let i=1;i<=3;i++)
      lump(point(p,a,.038*i*s,.32*i*s),0x634339,.135*s,.056*s,.135*s);
    const count=birch?3:4;
    for(let j=0;j<count;j++){
      const b=a+j*golden,d=(j===0?.16:acacia?1.29:birch?.55:.86)*s;
      const h=s*(j===0?1.53:range(.64,1.25));
      const tip=point(fork,b,d,h);
      stem(fork,tip,s*(giant?.2:.105),bark);
      const w=s*(acacia?1.39:birch?.81:giant?.82:1.09),v=s*(flat?.45:birch?1.04:.82);
      lump(tip,base,w,v,w*.92,b);
      lump(point(tip,b,.08*w,.5*v),light,w*.87,v*.73,w*.77,b+.43);
      if(willow||jungle){
        // Drooping willow switches and thin lianas hang from the outer limbs.
        for(let k=-1;k<=1;k++){
          const root=point(tip,b+k*.61,w*.67,0),drop=range(.75,1.67)*s;
          if(willow)lump(point(root,b,.12*s,-drop*.46),k?base:light,.27*s,drop*.76,.29*s);
          else if(k===0)stem(root,point(root,b,.08*s,-drop),.034*s,0x577631);
        }
      }
    }
  }
  function spruce(p,s,type){
    const snow=type==='snow',cypress=type==='cypress',burnt=type==='ash';
    const colors=snow?[0x163949,0x225360,0x3b7374,0x689b92]:
      type==='larch'?[0x82632b,0xb98424,0xe9a632,0xffcd5b]:
      burnt?[0x352934,0x48343b,0x5d4140,0x9f4c32]:
      cypress?[0x305d46,0x387659,0x639051,0x95b95a]:
      pick([[0x123933,0x1a5840,0x32754a,0x619744],[0x123b3c,0x1a5651,0x2d7060,0x529275]]);
    stem(point(p,0,0,-.23),point(p,0,0,3.95*s),.19*s,burnt?0x342732:0x614235);
    const a=rand()*tau;
    for(let j=0;j<4;j++){
      const w=(1.32-.224*j)*s*(cypress?.69:1);
      const root=point(p,a+j*golden,.07*s,s*(.77+.79*j)),yaw=a+.49*j;
      instance(skirt,colors[j],...root,w,1.92*s,w,0,yaw);
      if(snow)instance(skirt,j<2?0xb9dae4:0xeaf6fc,...point(root,0,0,.39*s),w*.87,1.67*s,w*.87,0,yaw+.12);
    }
  }
  function cane(p,s,type){
    const gold=type==='gold',bark=gold?0xdcaa47:0x78a84a,ring=gold?0x975d32:0x3a703d;
    const colors=gold?[0x668b2e,0xadc83b]:[0x257645,0x589533,0x90bb36],a=rand()*tau;
    for(let i=0;i<3;i++){
      const b=a+golden*i,[x,,z]=point(p,b,.36*s,0);
      const foot=ground(x,z),h=range(3.1,4.91)*s;
      const at=t=>point(foot,b,t*.49*s,t*h);
      stem(at(-.05),at(1),.097*s,bark);
      for(let j=1;j<=5;j++){
        const t=j*.19;
        stem(at(t-.006),at(t+.006),.106*s,ring);
        if(j<3)continue;
        const c=b+j*golden;
        instance(leaf,pick(colors),...at(t),.13*s,.74*s,.94*s,0,c);
        instance(leaf,pick(colors),...at(t),.11*s,.53*s,.76*s,0,c+.64);
      }
    }
  }
  function dryTree(p,s,type){
    const yucca=type==='yucca',ice=type==='rime',cactus=type==='saguaro';
    const bark=cactus?0x438455:ice?0xa9ccd7:yucca?0x986038:0x4c3331;
    const a=range(.97,2.23),h=s*range(2.49,3.55);
    const top=point(p,a,cactus?0:.24*s,h);
    stem(point(p,0,0,-.21),top,(cactus?.32:.21)*s,bark);
    function end(tip){
      if(yucca)fan(tip,.84*s,[0x697538,0x9c9e45,0xcab35a]);
      if(cactus){
        lump(tip,0x609c53,.23*s,.26*s);
        if(rand()<.66)lump(point(tip,0,0,.24*s),0xff5459,.133*s,.15*s);
      }
    }
    end(top);
    for(const side of [-1,1]){
      const b=a+(side<0?PI:0),t=range(.26,.57);
      const joint=point(p,a,cactus?0:.24*t*s,h*t);
      const elbow=point(joint,b,.73*s,(cactus?.15:.54)*s);
      const tip=point(elbow,b,(cactus?0:.33)*s,s*range(.62,1.28));
      const r=(cactus?.216:.129)*s;
      stem(joint,elbow,r,bark);stem(elbow,tip,r,bark);
      if(!cactus&&!yucca)stem(elbow,point(elbow,b+1.4,.52*s,.58*s),.065*s,bark);
      end(tip);
    }
  }
  function tree(p,s,type){
    if(crowns[type])broadleaf(p,s,type);
    else if(['fir','snow','ash','larch','cypress'].includes(type))spruce(p,s,type);
    else if(type==='jade'||type==='gold')cane(p,s,type);
    else if(type==='banana'){
      const tip=point(p,0,0,1.68*s);
      stem(point(p,0,0,-.18),tip,.16*s,0x88963d);
      fan(tip,1.93*s,[0x14623e,0x298b42,0x62b03c,0x93c539],11);
      lump(point(tip,0,.18*s,-.3*s),0xcc4d56,.16*s,.43*s);
    }else dryTree(p,s,type);
  }

  // Trees, understory, ground scatter. Repeated entries weight the dominant
  // species; each palette runs from shade to tip, then local flowers and scree.
  const flora={
    savanna:{
      trees:['acacia','acacia','baobab'],count:30,shrubs:['thorn','bush','spires'],
      greens:[0x878233,0xc39941,0xe5be54,0xffda71],flowers:[0xff9437,0xffe87a],rocks:[0x9c6245,0xc48b56]},
    woodland:{
      trees:['maple','maple','birch'],count:50,shrubs:['bush','berry','fan'],
      greens:[0x82422d,0xa56329,0xc4882d,0xe9ac3d],flowers:[0xfc5532,0xffb632,0xffed94],rocks:[0x635458,0x9e8272]},
    falls:{
      trees:['fir','fir','pine'],count:56,shrubs:['fan','berry','bush'],
      greens:[0x296442,0x4a8439,0x73a638,0xa3bd42],flowers:[0x91beff,0xfff4cf,0xf192b3],rocks:[0x425260,0x75868a]},
    jungle:{
      trees:['kapok','banana'],count:51,shrubs:['fan','fan','berry','spires'],
      greens:[0x195439,0x217b45,0x459e37,0x88c833],flowers:[0xff5037,0xff9832,0xff549c],rocks:[0x34534b,0x61745b]},
    wetland:{
      trees:['willow','cypress'],count:31,shrubs:['reeds','reeds','fan','bush'],
      greens:[0x317064,0x62953a,0x9baa3b,0xc9bb53],flowers:[0xc696ff,0xffebb5],rocks:[0x4b5950,0x827557]},
    desert:{
      trees:['saguaro','saguaro','yucca'],count:28,shrubs:['pear','fan','thorn'],
      greens:[0x407662,0x739053,0xc2a252,0xe3bf6e],flowers:[0xfd4673,0xff9e32],rocks:[0xbc7351,0xe79d62]},
    canyon:{
      trees:['juniper','yucca'],count:24,shrubs:['fan','pear','spires'],
      greens:[0x466b60,0x719669,0xba903e,0xe5a842],flowers:[0xff7128,0xffce50],rocks:[0x97442e,0xcd7041]},
    meadow:{
      trees:['blossom','fir'],count:19,shrubs:['bush','spires','berry'],
      greens:[0x397f45,0x6ea538,0x9abb3b,0xc0d94a],flowers:[0xfff9e1,0xffce30,0xec60a2,0x8962ee,0x71adff],rocks:[0x637370,0x9b9f83]},
    bamboo:{
      trees:['jade','jade','gold','maple'],count:48,shrubs:['fan','bush','berry'],
      greens:[0x275944,0x4b8736,0x91ac34,0xcacf54],flowers:[0xff9090,0xf9f4bd],rocks:[0x3d4c4c,0x758577]},
    volcano:{
      trees:['snag','ash'],count:17,shrubs:['thorn','spires','fan'],
      greens:[0x513145,0x853b30,0xc7522a,0xe68233],flowers:[0xff541c,0xffac2d],rocks:[0x2e2839,0x574450]},
    badlands:{
      trees:['yucca','snag'],count:24,shrubs:['thorn','fan','pear'],
      greens:[0x7a553d,0x977141,0xbe8f50,0xe5b570],flowers:[0xe75031,0xffcd47],rocks:[0x984535,0xce6d46]},
    taiga:{
      trees:['snow','snow','larch','fir'],count:56,shrubs:['berry','bush','spires'],
      greens:[0x254d46,0x437260,0x89904b,0xb6a052],flowers:[0xea637a,0xb598f3],rocks:[0x485264,0x798896]},
    alpine:{
      trees:['snow','snow','frost'],count:26,shrubs:['bush','spires','ice'],
      greens:[0x3f6a72,0x69947e,0x98bcb6,0xdcf3f0],flowers:[0xadb4ff,0xfffbf5],rocks:[0x596482,0xa1b2c5]},
    tundra:{
      trees:['frost','snow'],count:18,shrubs:['berry','spires','bush'],
      greens:[0x6d4947,0x9b543e,0xc07c42,0xcda556],flowers:[0xff8eac,0xffefd4,0xd687ee],rocks:[0x565872,0x8f8992]},
    glacier:{
      trees:['rime','snow'],count:10,shrubs:['ice','ice','fan','bush'],
      greens:[0x45718a,0x5f96a2,0x8ecedd,0xd6f5fd],flowers:[0xcbe8ff,0xffffff],rocks:[0x496886,0x98c4db]}
  };
  function shrub(p,s,f){
    const kind=pick(f.shrubs),a=tau*rand(),colors=f.greens;
    if(kind==='fan')return fan(p,s,colors.slice(0,3));
    if(kind==='pear'){
      lump(point(p,0,0,.34*s),0x428465,.3*s,.47*s,.16*s);
      for(const k of [-1,1]){
        const pad=point(p,1.57,k*.29*s,range(.64,.9)*s);
        instance(stone,0x74a747,...pad,.24*s,.38*s,.13*s,0,.25,-k*.51);
        lump(point(pad,1.57,k*.14*s,.31*s),pick(f.flowers),.115*s,.13*s);
      }
    }else if(kind==='reeds'||kind==='spires'){
      const reeds=kind==='reeds',c=reeds?0x854428:pick(f.flowers);
      instance(grass,colors[1],...p,s,s*(reeds?1.04:.57),s,0,a);
      for(let i=0;i<3;i++){
        const root=point(p,a+i*golden,.23*s,-.07);
        const tip=point(root,a+i*golden,.12*s,range(.64,1.13)*s*(reeds?1.45:1));
        stem(root,tip,.027*s,colors[0]);
        lump(tip,c,(reeds?.067:.113)*s,.22*s);
      }
    }else if(kind==='ice'){
      for(let i=0;i<4;i++){
        const b=a+i*golden,h=(i?range(.49,1.36):1.83)*s,w=h*.21;
        const root=point(p,b,i?.36*s:0,h*.37);
        instance(spike,i?colors[2]:colors[3],...root,w,h,w,.16*sin(b),b,.23*cos(b));
      }
    }else{
      const low=kind==='thorn'?.52:1;
      for(let i=0;i<4;i++){
        const b=a+i*golden,tip=point(p,b,i?.42*s:0,(i?.21:.39)*low*s);
        lump(tip,colors[i?i%2:2],.56*s,.48*low*s,.48*s,b);
        if(kind==='berry')lump(point(tip,b,.26*s,.36*s),f.flowers[0],.097*s,.088*s);
      }
    }
  }
  function scree(p,s,f,snow){
    const a=rand()*tau;
    for(let j=0;j<5;j++){
      const b=a+j*golden,[x,,z]=point(p,b,j?s*range(.52,1.31):0,0);
      const root=j?ground(x,z):p,w=s*(j?range(.13,.48):.78),h=w*range(.43,1.14);
      lump(root,pick(f.rocks),w,h,w*.76,b);
      if(!j&&snow)lump(point(root,0,0,h*.51),0xe3f3fc,w*.89,h*.58,w*.69,b);
    }
  }
  // Distribute loose drifts, not a grid. Check both the trunk footprint and
  // its projected crown to keep the view of protected spots open from +Z.
  const nestPine={x:-7.2,z:-91.8};
  const trunks=[];
  // Include exposed roots, low conifer branches and bamboo clusters,
  // without blocking the whole canopy of high-crowned trees.
  const footprint={baobab:.93,kapok:.89,birch:.22,banana:.34,jade:.59,gold:.59,
    fir:1.07,snow:1.07,ash:1.07,larch:1.07,cypress:.76,juniper:.66,frost:.66,saguaro:.68};
  for(const {id,x:cx,z:cz} of inland){
    const f=flora[id];
    if(!f)continue;
    rand=randomSource(73409+cx*2371+cz*3917);
    const cold=['alpine','tundra','glacier'].includes(id);
    const sparse=cold||['volcano','canyon','badlands','desert'].includes(id);
    const meadow=id==='meadow',jungle=id==='jungle';
    const inside=(x,z,r)=>z<frontier-r&&z>=world.north&&Math.abs(x)<=world.east&&regionAt(x,z).id===id;
    let planted=0;
    for(let t=0;t<f.count*6&&planted<f.count;t++){
      const x=cx+range(-45,45),z=cz+range(-42,42),type=pick(f.trees);
      let s=range(.66,1.07);
      if(cold||type==='juniper')s*=id==='tundra'?.53:.81;
      const w=s*(type==='acacia'?2.66:['jade','gold','saguaro'].includes(type)?1.25:1.91);
      if(!inside(x,z,w)||!clear(x,z,w)||!clear(x,z-3.86*s,w))continue;
      if(id==='falls'&&Math.hypot(x-nestPine.x,z-nestPine.z)<2.6)continue;
      if(trunks.some(([u,v,r])=>(u-x)**2+(v-z)**2<(r+w+1.85)**2))continue;
      const p=ground(x,z);
      if(Math.abs(shore.height(x+.63,z)-shore.height(x-.63,z))>.86||
        Math.abs(shore.height(x,z+.63)-shore.height(x,z-.63))>.86)continue;
      trunks.push([x,z,w]);
      plantTree(x,z,s*(footprint[type]??.36),()=>tree(p,s,type));
      planted++;
    }
    const patches=sparse?68:meadow?190:128;
    for(let i=0;i<patches*2;i++){
      const u=cx+range(-45,45),v=cz+range(-42,42),a=rand()*tau;
      if(!inside(u,v,0))continue;
      const accent=pick(f.flowers),flowers=meadow||rand()<(sparse?.17:.44);
      const n=meadow?10:7;
      for(let j=0;j<n;j++){
        const b=a+j*golden,d=range(.19,1)*Math.sqrt(j);
        const x=u+2*d*sin(b),z=v+d*cos(b),s=range(.46,1.1);
        if(!inside(x,z,.45)||!clear(x,z,.45))continue;
        const p=ground(x,z);
        if(flowers&&j%2){
          instance(bloom,accent,...p,.19*s,.58*s,.19*s,0,b);
        }else{
          const h=(sparse?.33:jungle?.64:.48)*s;
          instance(grass,pick(f.greens),...p,.78*s,h,.78*s,0,b);
        }
      }
    }
    const bushes=sparse?72:jungle?135:100,rocks=sparse?93:52;
    for(let i=0;i<2*(bushes+rocks);i++){
      const x=cx+range(-45,45),z=cz+range(-42,42),s=range(.49,1.31);
      const r=(i<2*bushes?1.17:1.79)*s;
      if(!inside(x,z,r)||!clear(x,z,r))continue;
      const p=ground(x,z);
      if(i<2*bushes)shrub(p,s,f);
      else scree(p,s,f,cold||id==='taiga');
    }
  }
  // Keep a pine overlooking the pool even if a change to the cabin clearing
  // shifts the seeded grove. Add it last so the other habitats stay put.
  const {x,z}=nestPine;
  plantTree(x,z,.33,()=>broadleaf(ground(x,z),.92,'pine'));

  // Keep the middle walkable and the views from each doorway open. Only
  // these low, decorative plants bypass the village's scenery exclusion.
  rand=randomSource(36721);
  const flowers=[...flora.falls.flowers,0xffdc59,0xfff9e1];
  const borders=[[14,-79.6],[15.1,-80.1],[23.2,-82.1],[26.6,-78.3],[36.4,-81.4],
    [40,-79.4],[16.3,-73.8],[22.8,-71.2],[31.7,-74.1],[39.1,-72.8],[47.7,-76.3]];
  function lawnPatch(cx,cz,count,color){
    const angle=rand()*tau;
    for(let i=0;i<count;i++){
      const a=angle+i*golden,r=range(.2,.55)*Math.sqrt(i);
      const x=cx+1.45*r*sin(a),z=cz+.72*r*cos(a);
      if(lawnEdge(x,z)>-.4||pathWidth(x,z)<1.45)continue;
      const p=ground(x,z),s=range(.65,1.1);
      lawnInstance(grass,pick(flora.meadow.greens),...p,.43*s,.27*s,.43*s,0,a);
      if(color&&i%2===0)lawnInstance(bloom,color,...p,.15*s,.43*s,.15*s,0,a);
    }
  }
  for(const [x,z] of borders){
    const s=range(.46,.85),base=ground(x,z);
    for(let i=0;i<4;i++){
      const p=point(base,i*golden,i?.52*s:0,(i?.22:.42)*s);
      lawnInstance(stone,flora.falls.greens[i?i%2:2],...p,.62*s,(i?.4:.51)*s,.53*s,0,i);
    }
    lawnPatch(x+range(-.8,.8),z+.57,10,pick(flowers));
  }
  for(let i=0;i<45;i++){
    lawnPatch(range(12,49),range(-82,-71),i%3?3:7,i%3?null:pick(flowers));
  }

  // A broken crown of mossy stones around the upwelling, open downstream.
  rand=randomSource(21933);
  for(let i=0;i<14;i++){
    const a=1.46+i*.26,r=range(2.1,3.6),w=range(.48,1.2);
    const x=fernSpring.x+r*sin(a),z=fernSpring.z+r*cos(a);
    const y=shore.height(x,z),h=Math.max(.35,fernSpring.level-y)+w*.48;
    lump([x,y,z],pick(flora.falls.rocks),w,h,w*.87,a);
    if(i%3)lump([x,y+h*.79,z],pick([0x60814a,0x526b3b]),w*.73,h*.25,w*.61,a);
  }
  const rushes={...flora.wetland,shrubs:['reeds']};
  for(let i=0;i<450;i++){
    const x=range(-9,8),z=range(-129,-113),p=ground(x,z);
    const height=p[1]-fernSpring.level;
    if(height<-.16||height>.42||wildWater(x,z)!==fernSpring.level)continue;
    if(height<.07)shrub(p,range(.46,.77),rushes);
    else if(i%3)scree(p,range(.19,.57),flora.falls,false);
    else fan(p,range(.42,.76),flora.falls.greens);
  }

  // Trace the shallow shelf with small rafts of lilies and cattails. Reuse
  // the forest batches and a separate seed so the upland groves stay put.
  rand=randomSource(48153);
  for(let i=0;i<1400;i++){
    const x=range(36,155),z=range(-179,-76);
    if(wildWater(x,z)!==reedLevel||!wildClear(x,z,1.3)||Math.hypot(x-128,z+92)<6)continue;
    const depth=reedLevel-shore.height(x,z);
    if(depth<.035||depth>.28)continue;
    if(depth<.13){
      shrub(ground(x,z),range(.57,.94),{...flora.wetland,shrubs:['reeds']});
      continue;
    }
    const a=rand()*tau;
    for(let j=0;j<6;j++){
      const [u,,v]=point([x,reedLevel,z],a+j*golden,.38*Math.sqrt(j),0);
      const h=reedLevel-shore.height(u,v);
      if(h<.035||h>.42)continue;
      const w=range(.13,.25);
      lump([u,reedLevel+.025,v],pick([0x529856,0x7aaa45,0x417e47]),w,.033,w*.86,a+j);
      if(j===0)instance(bloom,pick([0xff8999,0xffedc7]),u,reedLevel+.04,v,.14,.105,.14,0,a);
    }
  }
}
