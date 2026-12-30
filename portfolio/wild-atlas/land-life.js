function landCatalog(){
  const ink=0x251f34,cream=0xffedcf,snow=0xfffcf1,rose=0xf49b86,gold=0xffac26;
  const sides=[-1,1],bead=new THREE.SphereGeometry(1,8,6);
  const taper=new THREE.CylinderGeometry(.08,1,1,7),post=new THREE.CylinderGeometry(1,1,1,8);
  const dot=(g,c,x,y,z,w,h=w,d=w)=>shape(g,bead,c,x,y,z,w,h,d);
  function point(g,c,a,b,r){
    const p=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(p);
    const m=shape(g,taper,c,...p.addScaledVector(v,.5).toArray(),r,v.length(),r);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    return m;
  }
  function joint(g,name,x,y,z){
    const part=group(g,x,y,z);part.name=name;return part;
  }
  function eyes(g,x,y,z,r){
    for(const s of sides){
      oval(g,ink,s*x,y,z,r,1.2*r,r);
      dot(g,snow,s*x-.26*r,y+.47*r,z+.82*r,.29*r);
    }
  }
  function legs(g,coat,foot,x,z,h,r){
    for(const s of sides)for(const end of sides){
      const leg=joint(g,(end>0?'front':'back')+(s>0?'Right':'Left'),s*x,h,end*z);
      shape(leg,post,coat,0,-h*.44,0,r,h*.88,r);
      dot(leg,foot,0,r*.7-h,r*.22,r*1.15,r*.7,r*1.42);
    }
  }
  function muzzle(g,c,z,w){
    dot(g,c,0,-.044,z,w,w*.66,w*.84);
    dot(g,ink,0,-.022,z+w*.74,w*.44,w*.31,w*.29);
  }

  function fox(kind){
    const g=group(),polar=kind==='arctic',sand=kind==='fennec';
    const fur=polar?0xd6e8fa:sand?0xf4c477:0xe7541d;
    const bib=polar?snow:cream,boots=polar?0xa2bcd4:sand?0xc58954:0x462735;
    legs(g,boots,boots,.094,.15,.275,.041);
    dot(g,fur,0,.275,0,.167,polar?.188:.151,.294);
    dot(g,bib,0,.285,.166,.139,.143,.151);
    const head=group(g,0,.441,.245);
    dot(head,fur,0,0,0,.202,.179,.176);
    for(const s of sides){
      const ear=group(head,s*.12,.112,-.025);
      ear.rotation.z=-s*(sand?.47:.29);
      const h=polar?.112:sand?.285:.181,w=sand?.113:.077;
      shape(ear,taper,sand?fur:boots,0,h/2,0,w,h,w*.68);
      shape(ear,taper,polar?0xd8bad0:rose,0,h*.41,w*.29,w*.76,h*.74,w*.44);
      dot(head,bib,s*.095,-.06,.067,.116,.066,.097).rotation.z=s*.18;
    }
    muzzle(head,bib,.163,.085);
    eyes(head,.091,.014,.153,.023);
    const tail=joint(g,'tail',0,.29,-.216);
    dot(tail,fur,0,.038,-.16,.104,.115,.217).rotation.x=.31;
    point(tail,sand?ink:bib,[0,.079,-.274],[0,.186,-.466],.089);
    return g;
  }

  function bear(kind){
    const g=group(),polar=kind==='polar',panda=kind==='panda';
    const coat=polar?0xf4f6ec:panda?snow:0x403447;
    const socks=polar?0xd6e4eb:ink;
    legs(g,socks,socks,.141,.209,.35,.088);
    dot(g,coat,0,.355,-.053,.26,.255,.375);
    dot(g,panda?ink:coat,0,.392,.168,.253,.25,.201);
    const head=group(g,0,.538,.34);
    dot(head,coat,0,0,0,.237,.209,.201);
    for(const s of sides){
      dot(head,socks,s*.166,.146,-.024,.079,.083,.055);
      dot(head,polar?0xaab6c3:0x71505a,s*.166,.15,.014,.044,.049,.023);
      if(panda)dot(head,ink,s*.109,.011,.156,.059,.086,.036).rotation.z=s*.48;
    }
    eyes(head,.099,.02,panda?.19:.176,.026);
    muzzle(head,polar?0xe0e8e6:panda?cream:0xbd8660,polar?.221:.184,.115);
    dot(g,coat,0,.343,-.402,.056);
    return g;
  }

  function rabbit(){
    const g=group(),fur=0xc59472;
    dot(g,fur,0,.272,-.073,.215,.229,.259);
    dot(g,cream,0,.259,.087,.162,.187,.17);
    dot(g,snow,0,.286,-.333,.097);
    const head=group(g,0,.479,.142);
    dot(head,fur,0,0,0,.193,.173,.182);
    for(const s of sides){
      dot(g,fur,s*.145,.17,-.118,.116,.161,.16);
      dot(g,cream,s*.154,.054,-.009,.077,.054,.145);
      dot(g,fur,s*.089,.131,.175,.058,.131,.066);
      const ear=group(head,s*.072,.1,-.04);
      ear.rotation.set(-.19,0,-s*(s<0?.23:.42));
      dot(ear,fur,0,.151,0,.065,.209,.06);
      dot(ear,rose,0,.159,.037,.041,.166,.029);
      dot(head,cream,s*.047,-.049,.153,.068,.056,.053);
    }
    eyes(head,.109,.014,.147,.029);
    dot(head,0xac5060,0,-.016,.209,.025,.019,.016);
    return g;
  }

  // Paint continuous bands around the flanks, bending the seams toward the rump.
  function stripes(g,c,y,w,h,d,count){
    const rings=[0],n=16;
    for(let i=0;i<count;i++){
      const mid=(i+.5)/count;
      rings.push(mid-.15/count,mid+.15/count);
    }
    rings.push(1);
    const vertices=[],faces=[[],[]];
    rings.forEach((t,i)=>{
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n,b=t*Math.PI+.17*Math.sin(t*Math.PI)*Math.cos(a);
        vertices.push(w*Math.sin(b)*Math.sin(a),h*Math.sin(b)*Math.cos(a),d*Math.cos(b));
        if(!i)continue;
        const k=i*n+j,l=i*n+(j+1)%n;
        faces[i%2===0&&j!==7&&j!==8?1:0].push(k-n,l,k,l,k-n,l-n);
      }
    });
    const shell=new THREE.BufferGeometry();
    shell.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    shell.setIndex(faces.flat());shell.computeVertexNormals();
    faces.forEach((index,i)=>{
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',shell.attributes.position);
      geo.setAttribute('normal',shell.attributes.normal);geo.setIndex(index);
      shape(g,geo,i?ink:c,0,y,0,1,1,1);
    });
  }

  function hoofed(kind){
    const elk=kind==='elk',ram=kind==='ram',tall=kind==='giraffe',zebra=kind==='zebra';
    const g=group(),coat=elk?0xc4935f:ram?0xa67c60:tall?0xffbf4d:zebra?snow:0xc77742;
    const neck=elk?0x694134:coat,patch=0x9e4827;
    const y=tall?.508:ram?.343:.407,headY=tall?.998:ram?.53:.671;
    legs(g,coat,ink,.102,.184,y,ram?.052:.037);
    if(zebra)stripes(g,coat,y,.169,.168,.339,7);
    else dot(g,coat,0,y,0,.176,.17,.339);
    const collar=group(g,0,(y+headY)/2,.247);
    collar.rotation.x=tall?.229:.43;
    const length=(headY-y)*.56+.046;
    dot(collar,neck,0,0,0,elk?.145:.111,length,.122);
    if(zebra||tall){
      dot(collar,zebra?ink:patch,0,.023,-.102,.036,length,.053);
      if(zebra)for(const dy of [-.076,.014,.096])
        dot(collar,ink,0,dy,0,.114,.021,.124).rotation.x=.31;
    }
    const head=group(g,0,headY,.329);
    dot(head,neck,0,0,0,.137,.137,.135);
    muzzle(head,zebra?0x54485a:cream,.133,.09);
    eyes(head,.089,.015,.102,.022);
    const tail=joint(g,'tail',0,y+.044,-.282);
    if(zebra||tall){
      limb(tail,coat,[0,0,0],[0,-.203,-.092],.016);
      dot(tail,ink,0,-.211,-.094,.034,.072,.038);
    }else dot(tail,cream,0,.004,-.056,.048,.064,.094).rotation.x=.49;
    for(const s of sides){
      dot(head,neck,s*.136,.084,-.023,.047,.107,.046).rotation.z=-s*.87;
      dot(head,rose,s*.146,.093,.005,.024,.072,.023).rotation.z=-s*.87;
      if(elk){
        const base=[s*.085,.081,0],fork=[s*.208,.211,-.081],tip=[s*.305,.325,-.209];
        limb(head,0xe9c388,base,fork,.024);
        point(head,cream,fork,tip,.026);
        point(head,cream,fork,[s*.197,.355,-.024],.02);
        point(head,cream,[s*.133,.131,-.03],[s*.144,.225,.074],.019);
      }else if(ram){
        const horn=new THREE.TorusGeometry(.108,.043,6,12,Math.PI*1.65);
        shape(head,horn,0xeabe80,s*.144,.041,-.012,1,1,1).rotation.set(.38,Math.PI/2,0);
      }else if(tall){
        limb(head,patch,[s*.06,.097,0],[s*.06,.184,0],.016);
        dot(head,patch,s*.06,.184,0,.028);
        for(const [x,dy,z,r] of [[.139,0,-.158,.071],[.138,.073,-.036,.064],[.153,-.046,.064,.06],[.139,.045,.142,.048]])
          dot(g,patch,s*x,y+dy,z,r*.49,r,r);
        for(let i=0;i<4;i++)
          dot(collar,patch,s*(i===3?.083:.095),i*.101-.123,i%2?.032:-.031,.029,.058,.046);
      }else if(zebra){
        dot(head,ink,s*.05,.079,.084,.021,.076,.028).rotation.x=-.41;
      }else{
        for(let i=0;i<5;i++)
          dot(g,cream,s*(i%2?.144:.112),y+(i%2?.067:.107),i*.069-.192,.021);
      }
    }
    return g;
  }

  function elephant(){
    const g=group(),skin=0x8794b3;
    legs(g,skin,0xb7bfd0,.158,.18,.381,.094);
    dot(g,skin,0,.412,-.071,.315,.3,.389);
    dot(g,skin,0,.545,.263,.251,.251,.21);
    for(const s of sides){
      dot(g,skin,s*.252,.519,.208,.204,.24,.093).rotation.z=-s*.37;
      dot(g,0xc397a9,s*.291,.528,.253,.13,.17,.055).rotation.z=-s*.37;
      point(g,cream,[s*.105,.411,.397],[s*.158,.364,.598],.038);
    }
    eyes(g,.127,.532,.436,.026);
    limb(g,skin,[0,.53,.405],[0,.236,.496],.075);
    dot(g,skin,0,.238,.496,.075);
    limb(g,skin,[0,.234,.486],[0,.159,.609],.061);
    limb(g,skin,[0,.154,.581],[0,.226,.684],.052);
    const tail=joint(g,'tail',0,.431,-.416);
    limb(tail,skin,[0,0,0],[0,-.223,-.068],.019);
    dot(tail,ink,0,-.231,-.067,.031,.052,.028);
    return g;
  }

  function cat(panda){
    const g=group(),fur=panda?0xc84722:0xf78822,dark=panda?0x542737:ink;
    legs(g,panda?dark:fur,panda?dark:cream,.111,.176,.265,.055);
    if(panda){
      dot(g,dark,0,.245,0,.175,.151,.292);
      dot(g,fur,0,.314,-.037,.188,.15,.29);
    }else stripes(g,fur,.29,.186,.174,.344,6);
    const head=group(g,0,.418,.283);
    dot(head,fur,0,0,0,.21,.186,.166);
    for(const s of sides){
      dot(head,panda?cream:ink,s*.151,.132,-.013,.072,.082,.049);
      dot(head,panda?dark:cream,s*.151,.133,.014,.046,.049,.029);
      dot(head,cream,s*.075,-.052,.128,.086,.061,.064);
      if(panda){
        dot(head,cream,s*.11,.078,.109,.044,.03,.035);
        dot(head,cream,s*.152,-.005,.078,.044,.096,.04).rotation.z=s*.54;
      }else{
        dot(head,ink,s*.061,.123,.099,.019,.072,.019).rotation.x=-.65;
        dot(head,ink,s*.176,.019,.08,.032,.018,.053).rotation.y=s*.47;
      }
    }
    eyes(head,.099,.016,.146,.024);
    dot(head,ink,0,-.022,.189,.033,.022,.022);
    const tail=joint(g,'tail',0,.316,-.263);
    for(let i=0;i<7;i++){
      const r=panda?.078:.037;
      dot(tail,i%2?fur:panda?0xffae58:ink,0,.008*i*i,-.054*i,r,r,.058);
    }
    return g;
  }

  function penguin(){
    const g=group(),coat=0x283249;
    dot(g,coat,0,.403,-.036,.257,.397,.235);
    dot(g,snow,0,.394,.058,.226,.342,.193);
    dot(g,gold,0,.632,.104,.169,.113,.099);
    dot(g,ink,0,.784,.026,.187,.198,.19);
    for(const s of sides){
      dot(g,ink,s*.114,.045,.082,.103,.045,.168);
      dot(g,gold,s*.157,.731,.015,.045,.094,.093);
      dot(g,snow,s*.095,.809,.176,.036);
      dot(g,coat,s*.269,.417,-.052,.056,.248,.108).rotation.set(.27,0,s*.31);
    }
    eyes(g,.095,.81,.198,.021);
    point(g,0xf28229,[0,.756,.182],[0,.735,.408],.055);
    return g;
  }

  function crane(){
    const g=group();
    for(const s of sides){
      limb(g,ink,[s*.074,.023,0],[s*.074,.485,0],.017);
      dot(g,ink,s*.074,.019,.038,.039,.019,.092);
      dot(g,ink,s*.087,.428,-.146,.109,.1,.233).rotation.x=-.25;
      dot(g,snow,s*.088,.487,-.066,.118,.116,.213);
    }
    dot(g,snow,0,.48,0,.175,.164,.299);
    limb(g,ink,[0,.504,.189],[0,.846,.108],.056);
    limb(g,snow,[0,.518,.146],[0,.863,.067],.038);
    dot(g,snow,0,.875,.16,.105,.106,.135);
    dot(g,0xe42a36,0,.96,.162,.08,.033,.082);
    point(g,0xb59b59,[0,.864,.267],[0,.835,.553],.044);
    eyes(g,.078,.89,.237,.02);
    return g;
  }

  function frog(){
    const g=group(),leaf=0x74cd36;
    dot(g,leaf,0,.229,-.028,.246,.198,.31);
    dot(g,cream,0,.205,.104,.218,.155,.219);
    dot(g,leaf,0,.363,.174,.302,.167,.214);
    for(const s of sides){
      dot(g,0x2999be,s*.21,.218,-.038,.065,.113,.173);
      dot(g,leaf,s*.274,.145,-.163,.133,.132,.242).rotation.y=-s*.41;
      limb(g,leaf,[s*.157,.29,.122],[s*.264,.05,.254],.061);
      for(let i=-1;i<=1;i++)
        dot(g,0xff7824,s*(.278+i*.056),.036,.307-.021*Math.abs(i),.038,.036,.093).rotation.y=s*i*.47;
      dot(g,leaf,s*.169,.482,.206,.117);
      dot(g,0xff3d29,s*.178,.485,.269,.098,.098,.069);
      dot(g,ink,s*.181,.489,.332,.027,.069,.019);
      dot(g,snow,s*.159,.53,.342,.016);
    }
    return g;
  }

  function lizard(){
    const g=group(),blue=0x21acaf;
    dot(g,blue,0,.125,-.016,.147,.114,.281);
    dot(g,ink,0,.153,.166,.137,.117,.076);
    dot(g,cream,0,.155,.197,.132,.112,.066);
    dot(g,ink,0,.16,.222,.135,.11,.063);
    dot(g,0xf1be49,0,.181,.324,.155,.123,.18);
    eyes(g,.12,.228,.397,.023);
    for(const s of sides){
      for(const end of sides){
        const knee=[s*.226,.091,end*.079];
        limb(g,blue,[s*.085,.117,end*.152],knee,.041);
        limb(g,blue,knee,[s*.257,.037,end*.199],.032);
        dot(g,gold,s*.261,.025,end*.201,.044,.025,.084);
      }
      for(let i=0;i<5;i++)dot(g,cream,s*.078,.209,i*.056-.116,.019);
    }
    const tail=joint(g,'tail',0,.117,-.207);
    point(tail,blue,[0,0,0],[0,-.085,-.478],.088);
    return g;
  }

  function butterfly(){
    const g=group();
    dot(g,ink,0,.056,0,.043,.056,.235);
    dot(g,ink,0,.062,.202,.056);
    for(const s of sides){
      limb(g,ink,[0,.076,.229],[s*.098,.126,.337],.008);
      dot(g,ink,s*.098,.126,.337,.015);
      const wing=joint(g,s<0?'leftWing':'rightWing',s*.026,.062,0);
      for(const front of [false,true]){
        const panel=group(wing,s*(front?.255:.191),0,front?.123:-.137);
        panel.rotation.y=s*(front?-.59:.51);
        const w=front?.313:.228,h=front?.18:.159;
        dot(panel,ink,0,0,0,w,.021,h);
        dot(panel,front?0xff7718:0xff9b24,-s*.018,0,0,w*.83,.025,h*.81);
        for(const dz of [-1,1]){
          dot(panel,ink,0,0,dz*h*.22,w*.82,.027,.008).rotation.y=-s*dz*.19;
          dot(panel,cream,s*w*.78,0,dz*h*.4,.019,.019,.015);
        }
        dot(panel,cream,s*w*.89,0,0,.016);
      }
    }
    return g;
  }

  function entry(name,habitat,fact,cm,variant,regions,scale,motion,build){
    return {name,habitat,fact,cm,variant,regions,scale,motion,build};
  }
  return [
    entry('Red fox','Forest clearings','A fox can hear a mouse moving under snow and dive headfirst to catch it.',
      95,'Rust red',['woodland','falls','meadow','taiga'],1.14,'wander',()=>fox('red')),
    entry('American black bear','Wooded slopes','A black bear cub uses curved claws to climb trees long before it can outrun danger.',
      155,'Charcoal',['woodland','falls','taiga','volcano'],1.88,'wander',()=>bear('black')),
    entry('White-tailed deer','Edges of woods','A startled deer lifts its tail, flashing the white underside like a warning flag.',
      145,'Spotted tan',['woodland','falls','meadow','wetland'],1.48,'graze',()=>hoofed('deer')),
    entry('Elk','Mountain clearings','Bull elk shed their antlers each year. The new pair grows under a soft skin called velvet.',
      235,'Tawny brown',['falls','meadow','alpine','taiga'],1.95,'graze',()=>hoofed('elk')),
    entry('Desert cottontail','Grassy scrub','The white puff under this rabbit’s tail shows best as it bounds away.',
      39,'Sandy brown',['desert','badlands','canyon','meadow'],.78,'hop',rabbit),
    entry('Bighorn sheep','Rocky ledges','A bighorn’s hooves have hard outer edges and soft inner pads that grip steep rock.',
      165,'Chestnut',['canyon','alpine','volcano','badlands'],1.56,'graze',()=>hoofed('ram')),
    entry('Arctic fox','Snowy ground','Even the soles of an Arctic fox’s paws grow fur to keep out the cold.',
      86,'Winter white',['tundra','glacier','alpine'],1,'wander',()=>fox('arctic')),
    entry('King penguin','Cold island shores','A parent balances its single egg on its feet under a warm fold of skin.',
      92,'Golden collar',['glacier','tundra'],1.06,'wander',penguin),
    entry('Polar bear','Ice margins','Tiny bumps on a polar bear’s paw pads help it grip slippery ice.',
      245,'Ivory',['tundra','glacier'],2.23,'wander',()=>bear('polar')),
    entry('Plains zebra','Open grasslands','Each zebra has a different stripe pattern. Even the two sides of one zebra differ.',
      225,'Black stripes',['savanna'],1.78,'graze',()=>hoofed('zebra')),
    entry('Giraffe','Scattered trees','A giraffe has just seven neck bones, the same number as a human.',
      485,'Honey spots',['savanna'],2.38,'graze',()=>hoofed('giraffe')),
    entry('African bush elephant','Watering holes','An elephant draws water into its trunk, then squirts it into its mouth to drink.',
      580,'Slate gray',['savanna','wetland'],2.34,'wander',elephant),
    entry('Fennec fox','Sandy flats','Blood flowing through those huge ears releases heat into the desert air.',
      59,'Pale sand',['desert','badlands'],.88,'wander',()=>fox('fennec')),
    entry('Common collared lizard','Sunlit rocks','When sprinting, this lizard can lift its front feet and run on just its hind legs.',
      31,'Turquoise',['desert','canyon','badlands','volcano'],.81,'wander',lizard),
    entry('Tiger','Dense cover','A tiger’s stripes break up its outline as it moves through tall grass.',
      265,'Amber stripes',['jungle','bamboo','wetland','taiga'],1.8,'wander',()=>cat(false)),
    entry('Red panda','Bamboo under firs','A red panda wraps its long ringed tail around its face like a scarf when it sleeps.',
      99,'Cinnamon',['bamboo'],1.04,'wander',()=>cat(true)),
    entry('Red-crowned crane','Marshy grass','Two cranes often call together in a tightly timed duet that helps keep the pair together.',
      151,'Scarlet crown',['wetland','meadow','taiga'],1.43,'wander',crane),
    entry('Red-eyed tree frog','Leaves near water','Sticky toe pads let this frog cling to the underside of a smooth leaf.',
      6,'Lime green',['wetland','jungle'],.72,'hop',frog),
    entry('Monarch butterfly','Flowering clearings','Monarch caterpillars eat milkweed and store bitter chemicals that discourage predators.',
      10,'Orange lace',['meadow','woodland','canyon','jungle'],.73,'flutter',butterfly),
    entry('Giant panda','Mountain bamboo','A giant panda grips bamboo with a special wrist bone that works like a thumb.',
      145,'Black and white',['bamboo'],1.61,'graze',()=>bear('panda'))
  ];
}
