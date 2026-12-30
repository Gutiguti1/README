function reefCatalog(){
  const ink=0x151d3d,white=0xfff9df,gold=0xffc52c,aqua=0x36f4dc,blue=0x2655cd;
  const rose=0xef3078,orange=0xff7325,rust=0xae3023,sides=[-1,1],turn=2*Math.PI;
  const bead=new THREE.SphereGeometry(1,8,6),cone=new THREE.CylinderGeometry(.08,1,1,7);
  const dot=(g,c,x,y,z,w,h=w,d=w)=>shape(g,bead,c,x,y,z,w,h,d);
  function spike(g,c,a,b,r){
    const v=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(v);
    const m=shape(g,cone,c,...v.addScaledVector(d,.5).toArray(),r,d.length(),r);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  }
  function eye(g,s,x,y,z,r,rim=gold){
    dot(g,rim,s*x,y,z,r*.83,r*1.28,r*1.28);
    dot(g,ink,s*(x+r*.34),y,z,r*.79,r,r);
    dot(g,white,s*(x+r),y+r*.36,z+r*.28,r*.24);
  }

  // Rings run from tail to nose. Paint each patch with a solid material for batching.
  function skin(g,w,h,profile,paint){
    const points=[],faces=new Map(),n=24;
    profile.forEach(([z,r],i)=>{
      for(let j=0;j<n;j++){
        const t=turn*j/n;
        points.push(w*r*Math.sin(t),h*r*Math.cos(t),z);
        if(!i)continue;
        const k=i*n+j,l=i*n+(j+1)%n;
        const c=paint((z+profile[i-1][0])/2,Math.cos(t+Math.PI/n),Math.min(j,n-1-j));
        if(!faces.has(c))faces.set(c,[]);
        faces.get(c).push(k-n,k,l,l,l-n,k-n);
      }
    });
    const surface=new THREE.BufferGeometry();
    surface.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    surface.setIndex([...faces.values()].flat());
    surface.computeVertexNormals();
    for(const [c,indices] of faces){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',surface.attributes.position);
      geo.setAttribute('normal',surface.attributes.normal);
      geo.setIndex(indices);
      shape(g,geo,c,0,0,0,1,1,1);
    }
  }
  function tail(g,c,edge,span,fork=false){
    const j=group(g,0,0,-.245);j.name='tail';
    dot(j,c,0,0,-.036,.043,.06,.095);
    for(const s of sides){
      oval(j,edge,0,s*span*.43,-.158,.016,span*.61,.107).rotation.x=-s*.42;
      oval(j,c,0,s*span*.39,-.138,.022,span*.54,.096).rotation.x=-s*.42;
      if(fork)spike(j,edge,[0,s*.029,-.067],[0,s*span*1.44,-.267],.027);
    }
  }
  function fish(kind){
    const g=group(),parrot=kind==='parrot',copper=kind==='copper',angel=kind==='angel';
    const lion=kind==='lion',wrasse=kind==='wrasse',anthias=kind==='anthias';
    const w=parrot?.145:copper?.069:angel?.087:lion?.137:.094;
    const h=parrot?.18:copper?.288:angel?.257:lion?.177:wrasse?.115:.143;
    const green=0x049b82,amber=0xff9125,violet=0x7231bd;
    const c=parrot?green:copper?amber:angel?blue:lion?rust:wrasse?violet:rose;
    const edge=parrot?aqua:copper?white:angel?gold:lion?white:wrasse?0x68df57:orange;
    const profile=[[-.31,0],[-.27,.29],[-.225,.34],[-.18,.46],[-.13,.61],[-.08,.75],
      [-.03,.86],[.02,.94],[.07,.99],[.12,1],[.17,.99],[.22,.95],[.27,.87],[.32,.76],
      [.37,copper?.47:.61],[.41,copper?.21:.45],[.45,copper?.12:.28],[parrot?.474:.5,0]];
    skin(g,w,h,profile,(z,v,row)=>{
      if(parrot)return v<-.55?0x76e9ae:z<-.18?0x20cdb7:z>.22&&v>.22?0x167483:green;
      if(copper)return z<-.18?ink:z<-.08||z>=.02&&z<.12||z>=.27&&z<.37||z>.41?amber:white;
      if(angel)return z>.22?Math.abs(v-.24)<.36?ink:white:z>.12?ink:Math.cos(18*v+z*6)>0?gold:blue;
      if(lion)return Math.sin(48*z+v*1.8)>.1?white:v<-.5?orange:rust;
      if(wrasse)return z<-.18?edge:z>.27||row%2?orange:violet;
      return v<-.52?0xffcb73:v>.45?rose:orange;
    });
    tail(g,angel?gold:c,edge,anthias?.105:wrasse?.11:.144,parrot||anthias);
    for(const s of sides){
      eye(g,s,w*.76,h*.21,.32,.031,copper?ink:white);
      if(lion){
        // Banded rays spread out like fingers on each side of the head.
        for(let i=0;i<8;i++){
          const a=[s*.1,-.027,.202],b=[s*(.34+.092*Math.sin(i*.47)),.126-i*.077,.14-i*.069];
          const p=t=>a.map((v,k)=>v+(b[k]-v)*t);
          limb(g,rust,a,p(.62),.021);
          limb(g,white,p(.62),p(.8),.016);
          spike(g,rust,p(.8),b,.017);
        }
        spike(g,rust,[s*.091,.068,.32],[s*.139,.224,.351],.023);
        spike(g,white,[s*.07,-.074,.36],[s*.145,-.21,.441],.016);
        continue;
      }
      const height=angel||copper?.66:.47;
      oval(g,c,0,s*h*.77,.036,.024,h*height,.256).rotation.x=-s*.16;
      oval(g,edge,0,s*h*.81,.029,.014,h*height,.25).rotation.x=-s*.16;
      oval(g,angel?gold:parrot?rose:edge,s*(w+.025),-.031,.107,.024,.058,.14).rotation.set(-.26,-s*.39,0);
      if(copper){
        dot(g,white,s*.042,.137,-.082,.021,.083,.077);
        dot(g,ink,s*.055,.137,-.082,.017,.064,.058);
      }else if(angel){
        spike(g,blue,[0,s*.21,.002],[0,s*.296,-.357],.044);
      }else if(parrot){
        dot(g,gold,s*.06,.044,-.209,.014,.033,.039);
        for(let i=0;i<4;i++)dot(g,aqua,s*(.142-i*.009),-.006-i*.016,.219+i*.037,.012,.013,.033);
        for(let i=0;i<5;i++)dot(g,0x40d6bb,s*w*(.72+.16*Math.sin(i*.62)),.081,-.024+.052*i,.014,.022,.026);
      }else if(wrasse){
        dot(g,ink,s*.034,.028,-.231,.017,.024,.024);
      }else{
        spike(g,rose,[s*.023,-.075,.168],[s*.067,-.289,-.067],.022);
        dot(g,violet,s*.087,-.008,.253,.009,.011,.091).rotation.x=-.39;
      }
    }
    if(lion)for(let i=0;i<11;i++){
      const z=.254-i*.04;
      spike(g,i%2?rust:orange,[0,.072,z],[0,.414-.012*i,z-.028-i*.016],.027);
    }
    if(parrot){
      dot(g,white,0,.008,.438,.076,.058,.064);
      dot(g,ink,0,-.026,.464,.067,.012,.034);
      dot(g,white,0,-.048,.439,.06,.03,.05);
    }
    if(copper)dot(g,amber,0,0,.459,.021,.031,.053);
    if(anthias)spike(g,rose,[0,.103,.176],[0,.289,.094],.027);
    return g;
  }

  function puffer(){
    const g=group();
    oval(g,gold,0,0,.084,.326,.337,.387);
    oval(g,white,0,-.1,.096,.297,.237,.34);
    tail(g,orange,gold,.107);
    for(const s of sides){
      for(let j=0;j<5;j++)for(let i=0;i<6;i++){
        const t=.55+j*.459,a=.46+i*.505+.12*(j%2);
        dot(g,ink,s*.323*Math.sin(t)*Math.sin(a),.334*Math.cos(t),.084+.383*Math.sin(t)*Math.cos(a),.022);
      }
      eye(g,s,.185,.098,.382,.059,aqua);
      oval(g,orange,s*.332,-.034,.089,.087,.036,.104).rotation.z=s*.41;
    }
    dot(g,orange,0,-.049,.454,.098,.066,.049);
    dot(g,ink,0,-.049,.495,.051,.027,.012);
    return g;
  }
  function seahorse(){
    const g=group();
    oval(g,gold,0,.014,.008,.104,.222,.136).rotation.x=-.29;
    oval(g,0xffe681,0,-.015,.084,.082,.155,.077);
    oval(g,orange,0,.213,-.061,.079,.153,.08).rotation.x=.36;
    oval(g,gold,0,.329,.012,.107,.103,.134);
    limb(g,gold,[0,.33,.086],[0,.275,.299],.038);
    dot(g,orange,0,.275,.299,.052,.049,.032);
    dot(g,ink,0,.275,.327,.03,.029,.01);
    for(let i=-1;i<=1;i++)spike(g,orange,[0,.381,i*.042],[0,.5-.034*Math.abs(i),i*.061-.035],.031);
    for(const s of sides){
      eye(g,s,.09,.346,.069,.035,orange);
      for(let i=0;i<6;i++)dot(g,white,s*.095*Math.sin(.57+i*.4),.148-.053*i,-.016,.015);
    }
    for(let i=0;i<6;i++)spike(g,orange,[0,.166-i*.04,-.075],[0,.177-i*.048,-.248+.005*i*i],.029);
    // Taper into a tight grasping spiral.
    for(let i=0;i<=24;i++){
      const t=i*.27,r=.18-.006*i;
      dot(g,i%4?gold:orange,0,-.341+r*Math.cos(t),-.054-r*Math.sin(t),.069-.002*i);
    }
    return g;
  }
  function clam(){
    const g=group();
    oval(g,0xba795e,0,.16,0,.437,.16,.249);
    oval(g,ink,0,.299,0,.454,.094,.206);
    for(const s of sides)for(let i=-3;i<=3;i++){
      const x=i*.137,f=1-.053*i*i,y=.341+.035*Math.cos(i*3);
      oval(g,i%2?0xffd799:0xffeed1,x*.91,.198,s*.155*f,.117,.184,.127*f).rotation.z=-i*.101;
      oval(g,blue,x,y,s*.134*f,.112,.078,.132*f);
      dot(g,aqua,x,y+.039,s*.18*f,.097,.05,.078*f);
      dot(g,ink,x,y+.079,s*.182*f,.038,.017,.033);
      dot(g,0x83ff97,x,y+.091,s*.182*f,.018,.008,.016);
    }
    return g;
  }
  function cleaner(){
    const g=group(),red=0xe82533;
    oval(g,orange,0,.184,.018,.085,.094,.172);
    for(let i=0;i<8;i++){
      const z=.111-i*.068,y=.24+.022*i-.006*i*i,w=.087-i*.005;
      dot(g,red,0,y,z,w,w*.7,.076);
      dot(g,white,0,y+w*.64,z,.023,.012,.064);
    }
    for(let i=-1;i<=1;i++)dot(g,i?red:white,i*.043,.075,-.422,.036,.024,.093).rotation.y=-i*.5;
    for(const s of sides){
      eye(g,s,.061,.242,.168,.029,red);
      for(let i=0;i<4;i++){
        const z=.088-i*.062,k=[s*.162,.15,z-.03];
        limb(g,gold,[s*.04,.186,z],k,.014);
        limb(g,white,k,[s*.209,.01,z+.035],.01);
        dot(g,white,s*.209,.01,z+.035,.01,.01,.018);
      }
      for(const j of [0,1])spike(g,white,[s*.038,.239,.156],[s*(.17+j*.233),.489-j*.186,.52-j*.139],.012);
      limb(g,red,[s*.044,.147,.113],[s*.125,.132,.263],.017);
      dot(g,white,s*.125,.132,.28,.023,.019,.044);
    }
    return g;
  }
  function star(){
    const g=group();
    oval(g,blue,0,.085,0,.158,.085,.158);
    for(let i=0;i<5;i++){
      const arm=group(g);arm.rotation.y=i*turn/5;
      for(let j=0;j<7;j++){
        const z=.111+.054*j,r=.087-.006*j,x=.055*Math.sin(j*.38+i)*j/6;
        dot(arm,blue,x,r,z,r,r,.087);
        dot(arm,0x41acff,x,r*2,z,.024,.012,.031);
        for(const s of sides)dot(arm,0x133da4,x+s*r*.74,r*1.61,z,.012);
      }
    }
    return g;
  }
  function cuttle(){
    const g=group(),plum=0x793664;
    skin(g,.197,.154,[[-.5,0],[-.46,.55],[-.4,.79],[-.34,.91],[-.28,.97],[-.22,1],
      [-.16,1],[-.1,.99],[-.04,.93],[.02,.82],[.08,.68],[.14,0]],
      (z,v)=>v<-.45?white:Math.sin(z*54+v*4)>0?plum:gold);
    oval(g,plum,0,0,.161,.184,.114,.138);
    for(const s of sides){
      for(let i=0;i<11;i++){
        const z=.049-i*.049,x=.2*Math.sqrt(1-((z+.19)/.316)**2);
        dot(g,i%2?orange:gold,s*x,.028*Math.sin(i*1.1),z,.055,.019,.071);
      }
      dot(g,gold,s*.146,.037,.201,.074,.073,.073);
      for(let i=-1;i<=1;i++)dot(g,ink,s*(.216-.014*Math.abs(i)),.041,.201+i*.029,.012,.013,.026).rotation.x=-i*.67;
      for(let i=0;i<4;i++){
        const k=[s*(.027+i*.042),-.083+.023*i,.356-i*.014];
        limb(g,white,[s*.058,0,.197],k,.03);
        spike(g,rose,k,[s*(.051+i*.058),-.029+.037*i,.512-i*.033],.032);
      }
    }
    return g;
  }
  const entry=(name,habitat,fact,cm,variant,motion,scale,build)=>({name,habitat,fact,cm,variant,motion,scale,build});
  return [
    entry('Stoplight parrotfish','Reef crest','Its fused teeth form a beak that scrapes algae off the reef. Ground-up bits of rock come out as sand.',42,'Emerald and mint','fish',1.34,()=>fish('parrot')),
    entry('Copperband butterflyfish','Coral garden','A long narrow snout lets it pick tiny animals from cracks between corals.',18,'Copper bands','fish',1.03,()=>fish('copper')),
    entry('Emperor angelfish','Reef wall','Young emperors wear blue and white rings. As they grow, the rings give way to yellow stripes.',35,'Gold on blue','fish',1.23,()=>fish('angel')),
    entry('Red lionfish','Reef ledge','Wide striped fins herd prey into corners. The sharp spines on its back carry venom.',33,'Russet rays','hover',1.21,()=>fish('lion')),
    entry('Blackspotted puffer','Sandy lagoon','When threatened, it gulps water into a stretchy stomach until it is almost round.',28,'Lemon spots','fish',.98,puffer),
    entry('Yellow seahorse','Seagrass patch','The male carries eggs in a pouch on his belly and gives birth to tiny seahorses.',15,'Honey gold','hover',.73,seahorse),
    entry('Six-line wrasse','Branching coral','At night this wrasse can wrap itself in a cocoon of mucus tucked into a reef crevice.',8,'Violet stripes','fish',.76,()=>fish('wrasse')),
    entry('Lyretail anthias','Reef drop-off','Schools face into the current to catch drifting plankton, then dart back into the coral for shelter.',11,'Tangerine pink','school',.65,()=>fish('anthias')),
    entry('Giant clam','Sunlit reef','Tiny algae living in the colorful mantle use sunlight to make food that they share with the clam.',110,'Turquoise folds','bottom',1.49,clam),
    entry('Skunk cleaner shrimp','Cleaning station','Fish visit this shrimp to have parasites picked from their scales, gills and even their mouths.',6,'Scarlet and white','bottom',.68,cleaner),
    entry('Blue reef star','Coral rubble','A blue sea star can grow a new arm. Sometimes a detached arm can even grow a new star.',29,'Cobalt blue','bottom',.91,star),
    entry('Flamboyant cuttlefish','Sandy reef flat','This small cuttlefish often walks across the sand using two arms and a pair of flaps beneath its body.',8,'Plum and pink','hover',.89,cuttle)
  ];
}
