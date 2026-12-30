function oceanCatalog(){
  const ink=0x112239,pearl=0xfff8e4,gold=0xffc331,ice=0xd5f5ef;
  const sides=[-1,1],dotGeo=new THREE.SphereGeometry(1,8,6),markGeo=new THREE.SphereGeometry(1,7,4);
  // Design in thousandths of a body length, including points on moving parts.
  function joint(g,name,x,z){
    const j=group(g,x/1000,0,z/1000);
    j.name=name;
    return j;
  }
  function bead(g,c,x,y,z,w,h=w,d=w,geo=dotGeo){
    return shape(g,geo,c,x/1000-g.position.x,y/1000,z/1000-g.position.z,w/1000,h/1000,d/1000);
  }
  function eye(g,s,x,y,z,r,rim=gold){
    bead(g,rim,s*x,y,z,r*.72,r*1.24,r*1.24);
    bead(g,ink,s*(x+r*.3),y,z+r*.12,r*.7,r,r,ball);
    bead(g,pearl,s*(x+r*.89),y+r*.4,z+r*.31,r*.23);
  }

  // Elliptical sections: [station, radii A/B, center B, center A].
  // Vertical fins specify the chord center (A) first, with B fixed at zero.
  // Reorient the same surface for swept wings (X) and upright fins (Y).
  function loft(g,rows,paint,axis='z',s=1,n=12){
    const pos=[],faces=[],colors=new Map();
    rows.forEach(([u,a,b,v=0,w=0],i)=>{
      for(let j=0;j<n;j++){
        const t=j*2*Math.PI/n,A=a*Math.sin(t)+w,B=b*Math.cos(t)+v;
        const [x,y,z]=axis==='z'?[A,B,u]:axis==='x'?[s*u,B,A]:[B-v,s*u,A+v];
        pos.push(x/1000-g.position.x,y/1000,z/1000-g.position.z);
        if(!i)continue;
        const k=i*n+j,l=i*n+(j+1)%n;
        const tri=(axis==='x'?-s:s)>0?[k-n,k,l,l,l-n,k-n]:[k-n,l,k,k-n,l-n,l];
        const c=typeof paint==='function'?paint((u+rows[i-1][0])/2,Math.cos(t+Math.PI/n),i):paint;
        if(!colors.has(c))colors.set(c,[]);
        colors.get(c).push(...tri);
        faces.push(...tri);
      }
    });
    const surface=new THREE.BufferGeometry();
    surface.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    surface.setIndex(faces);
    surface.computeVertexNormals();
    // Share smooth normals across paint boundaries. batch() reads material colors.
    for(const [c,indices] of colors){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',surface.attributes.position);
      geo.setAttribute('normal',surface.attributes.normal);
      geo.setIndex(indices);
      shape(g,geo,c,0,0,0,1,1,1);
    }
  }
  const wing=(g,s,c,rows)=>loft(g,rows,c,'x',s,10);
  const fin=(g,c,rows,s=1)=>loft(g,rows,c,'y',s,10);
  function section(rows,z){
    const i=rows.findIndex(r=>r[0]>=z);
    if(i<1)return rows[i<0?rows.length-1:0];
    const a=rows[i-1],b=rows[i],t=(z-a[0])/(b[0]-a[0]);
    return b.map((v,k)=>(a[k]||0)*(1-t)+t*v);
  }
  // Add stations for fine markings without changing the silhouette.
  function body(g,rows,paint,step=0){
    const path=[];
    rows.forEach((r,i)=>{
      if(i&&step)for(let z=rows[i-1][0]+step;z<r[0];z+=step)path.push(section(rows,z));
      path.push(r);
    });
    loft(g,path,paint,'z',1,24);
    return (s,z,a,c,r,d=r)=>{
      const [,w,h,y=0]=section(rows,z);
      const x=w*Math.sin(a),v=h*Math.cos(a);
      bead(g,c,s*x,y+v,z,r,r*.46,d,markGeo).rotation.z=-s*Math.atan2(x*h*h,v*w*w);
    };
  }
  function peduncle(g,c,under,w,h){
    const tail=joint(g,'tail',0,-242);
    loft(tail,[[-395,0,0],[-370,17,18],[-331,w*.62,h*.61],[-276,w*.88,h*.88],
      [-242,w,h],[-210,0,0]],(z,v)=>v<-.44?under:c);
    return tail;
  }

  function cetacean(kind){
    const g=group(),orca=kind==='orca',hump=kind==='hump',blue=kind==='blue';
    const common=kind==='common',dolphin=common||kind==='bottle';
    const c={orca:0x132034,hump:0x294960,blue:0x497ea0,common:0x233959,bottle:0x508faa}[kind];
    const under=orca?pearl:hump?0xbad8d9:ice;
    const rows=dolphin?
      [[-260,0,0],[-242,34,37],[-112,59,67],[40,80,87],[180,86,92],[285,78,84],[340,64,68],
       [380,46,43,-5],[397,36,25,-20],[476,21,16,-23],[500,0,0,-23]]:
      orca?[[ -260,0,0],[-242,46,52],[-145,76,90],[10,110,121],[155,127,130],
       [280,122,123],[376,100,100],[441,73,66,-6],[481,46,33,-17],[500,0,0,-17]]:
      [[-260,0,0],[-242,37,42],[-132,61,65],[0,81,85],[139,98,96],[260,100,91,-3],
       [354,93,77,-11],[436,72,54,-14],[483,39,29,-11],[500,0,0,-8]];
    const spot=body(g,rows,(z,v)=>{
      if(common&&v<.52*Math.abs(z-80)/225-.08&&v>-.53)return z>80?0xffc653:0x85bfc7;
      if(orca&&z<60&&z>-172&&v<-.24-Math.abs(z+103)*.004)return pearl;
      if(orca&&z<-48&&z>-148&&v>.49+Math.abs(z+98)*.006)return 0x8294a2;
      return v<(orca?-.69:z>270?-.18:-.39)?under:c;
    },common||orca?18:0);
    const tail=peduncle(g,c,under,...rows[1].slice(1));
    const span=dolphin?143:orca?176:197;
    for(const s of sides){
      wing(tail,s,(x,v)=>v<-.48?under:c,[[0,39,13,0,-369],[span*.32,60,16,1,-388],
        [span*.69,38,11,6,-418],[span*.92,17,6,10,-460],[span,0,0,13,-500]]);
      if(hump){
        wing(g,s,(x,v)=>x>163||v<-.4?pearl:c,[[55,55,21,-24,162],[114,62,20,-40,129],
          [191,47,13,-60,53],[248,42,12,-68,-26],[301,24,8,-66,-111],[323,0,0,-57,-176]]);
        for(let j=0;j<5;j++){
          bead(g,pearl,s*(175+j*27),-57-j*3,118-j*40,10,8,13);
          spot(s,346+j*28,.35+j*.12,0x658c9b,8);
          spot(s,332+j*29,1.24,0x658c9b,6);
        }
      }else{
        const size=orca?224:dolphin?153:192;
        wing(g,s,c,[[42,47,17,-25,162],[size*.6,orca?76:44,18,-46,118],
          [size*.87,orca?54:25,11,-66,59],[size,0,0,-73,orca?2:-31]]);
      }
      if(blue)for(let i=0;i<28;i++)spot(s,-176+i*21,.21+(i*17%23)*.054,0x75a8ba,5+i%6,10+i%7);
      if(orca){
        for(let j=0;j<6;j++)spot(s,233+17*j,1.02+j*.038,pearl,19+13*Math.sin(j*.62),23);
        eye(g,s,101,1,369,10,0x597083);
      }else if(dolphin){
        eye(g,s,74,3,305,11,0x9fcdd2);
        bead(g,ink,s*25,-25,431,4,3,54).rotation.y=-s*.19;
      }else{
        eye(g,s,98,-11,286,10,0x78a7b6);
        for(let i=0;i<13;i++)spot(s,298+i*15,1.55-i*.011,ink,3,11);
      }
    }
    fin(g,c,orca?[[89,92,30,25],[137,60,23,19],[221,32,12,9],[302,0,0,-20]]:
      dolphin?[[62,82,20,19],[101,48,14,6],[143,19,8,-19],[170,0,0,-64]]:
      [[53,58,17,-108],[80,32,11,-111],[blue?98:115,0,0,-145]]);
    bead(g,ink,0,dolphin?90:orca?129:95,dolphin?188:orca?176:179,10,4,14);
    return g;
  }

  function shark(kind){
    const g=group(),hammer=kind==='hammer',whale=kind==='whale',leopard=kind==='leopard';
    const c=whale?0x236582:leopard?0xab9474:hammer?0x508d99:0x537694;
    const w=whale?122:leopard?68:hammer?74:101,h=whale?106:leopard?68:hammer?76:111;
    const rows=[[-260,0,0],[-242,30,39],[-162,w*.56,h*.61],[-58,w*.8,h*.85],
      [86,w,h],[191,w,h*.97],[292,w*.88,h*.85],
      ...(whale?[[402,111,66,-4],[465,98,44,-10],[492,74,22,-12],[500,0,0,-12]]:
      hammer?[[402,54,43],[478,0,0]]:[[390,w*.64,h*.58],[465,w*.31,h*.26],[500,0,0]])];
    const spot=body(g,rows,(z,v)=>{
      if(v<-.32)return pearl;
      if(leopard&&v>.39&&Math.abs((z+325)%97-48)<(v>.7?24:17))return 0x503f42;
      return c;
    },leopard?12:0);
    const tail=peduncle(g,c,pearl,30,39);
    fin(tail,c,[[0,48,21,-362],[58,41,15,-388],[125,24,10,-445],[leopard?135:194,0,0,-500]]);
    fin(tail,c,[[0,48,21,-362],[54,28,13,-380],[leopard?77:145,0,0,leopard?-422:-462]],-1);
    fin(g,c,[[h*.66,91,24,62],[h,62,20,67],[h+68,32,11,48],[h+(hammer?146:108),0,0,9]]);
    fin(g,c,[[36,45,15,-180],[64,28,10,-182],[leopard?116:86,0,0,-203]]);
    if(hammer){
      for(const s of sides)wing(g,s,c,[[0,50,45,0,449],[75,46,32,0,434],[137,56,29,0,421],
        [176,52,28,1,417],[191,0,0,1,412]]);
    }
    if(whale)bead(g,ink,0,-13,493,82,13,6);
    for(const s of sides){
      const span=hammer?201:leopard?158:235;
      wing(g,s,(x,v)=>v<-.3?pearl:c,[[w*.5,64,19,-22,148],[w,60,17,-32,123],
        [span*.8,35,11,-51,45],[span,0,0,-61,-13]]);
      wing(g,s,c,[[26,38,12,-29,-110],[80,20,8,-36,-144],[102,0,0,-40,-170]]);
      for(let j=0;j<5;j++)spot(s,166+j*14,1.55,ink,23-j,3.6);
      if(hammer)eye(g,s,181,3,433,12);
      else if(whale)eye(g,s,103,2,448,10,0x95dbd8);
      else{
        eye(g,s,w*.7,9,368,11,0x9dc3c8);
        for(let i=0;i<9;i++)spot(s,365+12*i,1.86+i*.08,ink,3,10);
      }
      if(whale)for(let j=0;j<14;j++)for(let i=0;i<4;i++)
        spot(s,-178+j*47+i%2*12,.21+i*.39,ice,6+j%3,8);
      if(leopard)for(let j=0;j<12;j++)spot(s,-183+j*51,1.23+j%2*.31,0x483b3c,9,13);
    }
    return g;
  }

  function manta(){
    const g=group(),c=0x173455;
    body(g,[[-183,0,0],[-57,103,48],[118,161,71],[269,162,70],[352,137,52],[383,0,0]],
      (z,v)=>v<-.15?pearl:c);
    const tail=joint(g,'tail',0,-91);
    loft(tail,[[-500,0,0],[-477,4,4],[-198,11,11],[-103,24,18],[-65,0,0]],c);
    fin(g,c,[[14,55,12,-79],[48,28,8,-80],[89,0,0,-112]]);
    bead(g,ink,0,-9,364,115,25,17);
    for(const s of sides){
      const arm=joint(g,s<0?'leftWing':'rightWing',s*113,0);
      wing(arm,s,(x,v)=>v<-.16?pearl:c,[[65,211,41,0,112],[155,168,49,0,132],
        [263,126,35,2,114],[410,89,26,18,60],[554,52,17,54,-12],[685,0,0,111,-123]]);
      bead(arm,ice,s*221,34,204,33,9,94).rotation.y=-s*.98;
      bead(g,ice,s*84,59,232,31,10,74).rotation.y=s*.44;
      bead(g,c,s*119,2,398,34,29,105,ball).rotation.y=-s*.21;
      bead(g,ice,s*99,-15,421,18,17,77).rotation.y=-s*.21;
      eye(g,s,146,10,313,14,0x7abbbb);
    }
    return g;
  }

  function turtle(){
    const g=group(),skin=0x79ac52,rim=0xe2bb60;
    oval(g,0xffdd88,0,-.044,-.063,.291,.108,.366);
    oval(g,rim,0,-.002,-.069,.318,.093,.38);
    oval(g,0x49432a,0,.019,-.063,.3,.148,.364);
    // Raised, interlocking scutes follow the curve of the shell.
    for(let i=-2;i<=2;i++){
      const t=i*.38;
      shape(g,gem,i%2?0x819238:0xa0aa40,0,.022+.14*Math.cos(t),-.063+.35*Math.sin(t),
        .113,.034,.098).rotation.x=t*.52;
    }
    oval(g,skin,0,-.018,.301,.085,.077,.132);
    oval(g,skin,0,.009,.398,.107,.091,.106);
    oval(g,0xf9d57c,0,-.03,.432,.088,.048,.074);
    for(const s of sides){
      for(let i=0;i<4;i++){
        const t=(i-1.5)*.47;
        shape(g,gem,i%2?0x798535:0x939939,s*.163*Math.cos(t),.024+.116*Math.cos(t),-.063+.339*Math.sin(t),
          .103,.037,.102).rotation.set(.56*t,0,-s*.35);
      }
      for(let i=0;i<7;i++){
        const t=(i-3)*.36;
        bead(g,0xac7c33,s*257*Math.cos(t),95,-63+304*Math.sin(t),44,17,57,gem).rotation.y=-s*t;
      }
      const arm=joint(g,s<0?'leftWing':'rightWing',s*213,130);
      wing(arm,s,(x,v)=>v<-.42?rim:skin,[[145,60,27,-35,118],[259,77,32,-30,145],
        [363,61,24,-16,103],[484,44,16,-7,13],[572,0,0,9,-104]]);
      for(let i=0;i<5;i++)bead(arm,0x41754b,s*(293+i*52),1+i*2,142-i*36,17,8,22);
      bead(g,skin,s*201,-49,-375,68,32,134,ball).rotation.y=-s*.48;
      eye(g,s,89,19,444,21,0xf7df77);
      for(let i=0;i<3;i++)bead(g,0x3b7949,s*(28+i*17),93-i*8,389-i*12,12,7,14);
    }
    return g;
  }

  function fish(kind){
    const g=group(),tuna=kind==='tuna',tang=kind==='tang',idol=kind==='idol',clown=kind==='clown';
    const orange=0xff6820,azure=0x1567ee,purple=0xa13ee5;
    const c=tuna?0x17659a:tang?azure:clown?orange:idol?pearl:purple;
    const h=tuna?132:idol?281:tang?223:clown?186:155,w=tuna?97:idol?76:101;
    const rows=[[-260,0,0],[-242,38,54],[-192,w*.52,h*.44],[-90,w*.78,h*.78],
      [47,w,h],[186,w,h*.98],[292,w*.87,h*.82],[386,w*.58,h*.52],[455,w*.29,h*.24],[500,0,0]];
    const spot=body(g,rows,(z,v)=>{
      if(tuna)return v>.41?0x164571:v>.08?c:v>-.09?gold:v>-.55?0x85d6de:pearl;
      if(tang){
        const palette=((z-67)/127)**2+((v-.31)/.29)**2;
        return (v>.31&&v<.83&&z<329||z<128&&v>-.21&&v<.52)&&palette>1?ink:c;
      }
      if(idol)return z>354?gold:z>230||Math.abs(z+42+v*51)<81?ink:z<14?gold:pearl;
      if(clown){
        const d=Math.min(Math.abs(z-253+v*21)-37,Math.abs(z-11-42*(1-v*v))-44,Math.abs(z+197)-21);
        return d<0?pearl:d<16?ink:c;
      }
      return z<57+53*v?gold:z<103+53*v?0xf666a9:c;
    },13);
    const tailColor=clown?orange:idol?ink:gold;
    const tail=peduncle(g,tailColor,tailColor,38,54);
    for(const s of sides){
      if(tuna)fin(tail,gold,[[0,37,17,-369],[74,32,12,-401],[152,19,9,-449],[200,0,0,-500]],s);
      else fin(tail,(y,v)=>clown&&y>103||tang&&y>105?ink:tailColor,[[0,85,20,-408],
        [64,84,16,-413],[108,62,11,-432],[135,0,0,-461]],s);
      const side=tang?gold:tuna?0x2d81a8:clown?orange:idol?gold:0xe376ef;
      wing(g,s,side,[[w*.62,45,19,-11,193],[w+32,71,14,-21,137],[w+68,0,0,-42,tuna?-59:52]]);
      eye(g,s,w*.755,h*.18,331,tuna?24:30,idol?pearl:gold);
      if(!clown&&!tuna&&!idol&&!tang)
        for(let j=0;j<7;j++)spot(s,237+17*j,1.01+j*.069,ink,10,16);
    }
    if(tuna){
      fin(g,0x24587d,[[90,90,17,109],[149,51,12,127],[202,0,0,103]]);
      for(const s of sides){
        fin(g,gold,[[82,58,13,-78],[139,31,9,-101],[183,0,0,-216]],s);
        for(let i=0;i<4;i++)fin(g,gold,[[43-i*4,18,7,-180-i*39],[79-i*7,0,0,-201-i*39]],s);
      }
    }else{
      const edge=tang||clown?ink:idol?pearl:0xed71ac;
      for(const s of sides)fin(g,(y,v,i)=>i===3?edge:idol?ink:c,
        [[h*.39,164,14,-22],[h*.86,203,22,41],[h*1.13,164,13,58],[h*1.24,0,0,68]],s);
      if(idol)fin(g,pearl,[[244,64,14,131],[354,39,11,101],[428,24,8,8],[463,16,6,-145],[479,0,0,-311]]);
      else if(!tang&&!clown)for(const s of sides)bead(g,ink,15*s,166,139,8,22,24);
    }
    return g;
  }

  const entry=(name,habitat,fact,cm,variant,motion,scale,build)=>({name,habitat,fact,cm,variant,motion,scale,build});
  return [
    entry('Humpback whale','Coastal shelf','Humpbacks can blow a ring of bubbles around a school of fish, then rise through the middle to feed.',1500,'Ivory flippers','whale',7.3,()=>cetacean('hump')),
    entry('Orca','Cold straits','Each family has its own set of calls. Young orcas learn these calls by listening to their relatives.',700,'Silver saddle','whale',5.6,()=>cetacean('orca')),
    entry('Blue whale','Deep ocean','The largest animal on Earth feeds mostly on tiny shrimp-like animals called krill.',2600,'Blue mottling','whale',7.8,()=>cetacean('blue')),
    entry('Bottlenose dolphin','Sheltered bay','A dolphin can recognize a companion by its distinctive signature whistle.',310,'Slate blue','dolphin',2.8,()=>cetacean('bottle')),
    entry('Common dolphin','Open water','A golden patch near the head meets a pale gray patch near the tail to form an hourglass on each side.',220,'Gold hourglass','dolphin',2.55,()=>cetacean('common')),
    entry('Great white shark','Coastal shelf','A dark back blends into deep water from above, while a white belly blends into the bright surface from below.',480,'White belly','shark',4.3,()=>shark('white')),
    entry('Scalloped hammerhead','Seamount','Sensors spread across its wide head help this shark detect the faint electrical signals of hidden prey.',320,'Sea glass','shark',3.7,()=>shark('hammer')),
    entry('Whale shark','Warm open sea','The pattern of white spots behind the gills is unique to each whale shark. Scientists use it to recognize returning visitors.',1050,'Star spots','shark',5.35,()=>shark('whale')),
    entry('Leopard shark','Sandy shallows','Its mouth sits under its snout, just right for picking up crabs and worms from the seabed.',150,'Dark saddles','shark',2.95,()=>shark('leopard')),
    entry('Manta ray','Reef channel','The two curled fins beside its mouth unfurl to funnel plankton into its mouth as it swims.',390,'White shoulders','ray',3.55,manta),
    entry('Green sea turtle','Seagrass meadow','This turtle gets its name from the greenish fat beneath its shell, not the color of the shell itself.',110,'Olive mosaic','turtle',2.05,turtle),
    entry('Ocellaris clownfish','Anemone reef','A coating of mucus helps this little fish live among the stinging tentacles of a sea anemone.',10,'Three bands','fish',1.1,()=>fish('clown')),
    entry('Blue tang','Coral slope','A sharp spine on each side of the tail helps this reef fish defend itself.',27,'Blue palette','fish',1.28,()=>fish('tang')),
    entry('Yellowfin tuna','Open ocean','Small yellow fins called finlets line the top and bottom of the narrow tail stock.',155,'Gold finlets','fish',2,()=>fish('tuna')),
    entry('Moorish idol','Coral lagoon','Its long snout reaches into narrow cracks in the reef to pick out sponges and other food.',22,'Silk pennant','fish',1.32,()=>fish('idol')),
    entry('Royal gramma','Reef ledge','This fish often swims upside down under a ledge, keeping its belly toward the rock.',8,'Violet and gold','fish',1.12,()=>fish('gramma'))
  ];
}
