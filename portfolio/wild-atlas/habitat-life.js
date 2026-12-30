function habitatCatalog() {
  const ink=0x201d35,cream=0xffefc5,snow=0xfaffff,gold=0xffc32a,orange=0xff7620,
    red=0xf33936,slate=0x596586,chestnut=0x894533,teal=0x008979;
  const sides=[-1,1],bead=new THREE.SphereGeometry(1,10,8),point=new THREE.ConeGeometry(1,1,10);
  const dot=(p,c,...args)=>shape(p,bead,c,...args);
  const entry=(name,habitat,fact,cm,variant,regions,scale,motion,build)=>
    ({name,habitat,fact,cm,variant,regions:regions.split(' '),scale,motion,build});

  function tip(p,c,a,b,r) {
    const start=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(start);
    const m=shape(p,point,c,...start.addScaledVector(v,.5).toArray(),r,v.length(),r);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
  }
  function eyes(p,x,y,z,r,rim=cream) {
    for(const s of sides){
      dot(p,rim,s*x,y,z,r*1.3,r*1.35,r);
      dot(p,ink,s*(x+.15*r),y,z+.34*r,r,r*1.05,.88*r);
      dot(p,snow,s*(x+.24*r),y+.4*r,z+1.09*r,.28*r,.28*r,.25*r);
    }
  }
  // Keep animated pivots at root level so batching preserves their local axes.
  function wing(g,s,x,y,z) {
    const w=group(g,s*x,y,z);
    w.name=s<0?'leftWing':'rightWing';
    return w;
  }
  function tail(g,y,z) {
    const t=group(g,0,y,z);
    t.name='tail';
    return t;
  }

  function bird({coat,belly=coat,face=coat,cover=coat,primary=ink,feet=gold,iris=cream,
    y=.32,w=.18,h=.21,d=.24,hy=.555,hz=.13,r=.16,span=0,web=false,plume=coat,reach=.23}) {
    const g=group(),head=group(g,0,hy,hz);
    oval(g,coat,0,y,-.025,w,h,d).rotation.x=.28;
    oval(g,belly,0,y-.024,.045,w*.94,h*.93,d*.84).rotation.x=.28;
    head.scale.setScalar(r/.16);
    oval(head,face,0,0,0,.16,.155,.16);
    eyes(head,.12,.02,.099,.029,iris);
    for(const s of sides){
      const x=s*w*.45;
      limb(g,feet,[x,y,.02],[x,.034,-.018],.021);
      dot(g,feet,x,.026,.025,web?.077:.047,.026,web?.105:.079).rotation.y=s*.18;
      dot(g,plume,s*.041,y+.02,-d-reach*.29,.071,.036,reach*.71).rotation.set(.12,-s*.14,0);
      if(span){
        const a=wing(g,s,w*.73,y+h*.43,0);
        oval(a,cover,s*span*.35,.035,0,span*.46,.064,d*.85).rotation.z=s*.14;
        for(let i=0;i<4;i++){
          const feather=dot(a,primary,s*span*(.78-.067*i),.091,.094-.083*i,
            span*(.36-.022*i),.034,.062);
          feather.rotation.set(0,s*(.31*i-.18),s*.17);
        }
      }else{
        oval(g,cover,s*w,y,-.066,.065,h*.74,d*1.02).rotation.x=-.24;
        dot(g,primary,s*w,y-.047,-d*.89,.053,h*.42,d*.69).rotation.x=-.33;
      }
    }
    return {g,head};
  }
  function owl(arctic) {
    const g=group(),coat=arctic?snow:0xcb783a,bar=arctic?slate:0x793e31;
    oval(g,coat,0,.344,-.057,.244,.308,.266);
    oval(g,arctic?snow:cream,0,.324,.065,.224,.271,.213);
    oval(g,coat,0,.338,-.342,.129,.048,.177).rotation.x=-.36;
    oval(g,coat,0,.615,.07,.299,.245,.244);
    for(const s of sides){
      dot(g,arctic?snow:gold,s*.104,.046,.096,.077,.046,.103);
      const a=wing(g,s,.188,.487,0);
      if(arctic){
        oval(a,snow,s*.219,.013,-.064,.296,.086,.218);
        for(let i=0;i<4;i++){
          dot(a,0xdce6f1,s*(.444-i*.039),.039,.064-i*.101,.209,.044,.08).rotation.y=s*i*.23;
          dot(a,bar,s*.328,.09,.045-i*.073,.045,.011,.016);
        }
      }else{
        oval(a,coat,s*.078,-.091,-.055,.094,.199,.264).rotation.x=-.55;
        for(let i=0;i<3;i++)
          dot(a,bar,s*.165,-.041-.049*i,-.027-.04*i,.012,.019,.075).rotation.x=-.54;
      }
      // Paired facial discs converge below the bill on a barn owl.
      oval(g,arctic?0xdce6f1:0x993f28,s*.106,.609,.244,.154,.19,.072).rotation.z=-s*.47;
      oval(g,arctic?snow:cream,s*.103,.609,.257,.143,.181,.075).rotation.z=-s*.47;
      for(let i=0;i<3;i++)
        dot(g,bar,s*(.047+i*.043),.267+i*.036,.274-.016*i,.022,.012,.012).rotation.z=s*.48;
    }
    eyes(g,.115,.638,.331,.058,arctic?gold:0xdba273);
    tip(g,arctic?ink:0xe99c55,[0,.619,.315],[0,.496,.387],.046);
    return g;
  }

  function insect(coat,headColor=ink,feelers=true) {
    const g=group();
    oval(g,coat,0,.208,.064,.163,.14,.189);
    oval(g,headColor,0,.231,.265,.158,.145,.146);
    eyes(g,.101,.255,.362,.048,snow);
    for(const s of sides){
      if(feelers){
        limb(g,ink,[s*.061,.319,.297],[s*.157,.458,.371],.012);
        dot(g,ink,s*.157,.458,.371,.026,.026,.026);
      }
      for(let i=-1;i<=1;i++){
        const knee=[s*.249,.158,.04+i*.16];
        limb(g,ink,[s*.072,.177,.04+i*.089],knee,.022);
        limb(g,ink,knee,[s*.302,.008,.04+i*.214],.018);
      }
    }
    return g;
  }
  function reptile(skin) {
    const g=group();
    oval(g,skin,0,.166,.019,.222,.142,.338);
    for(const s of sides)for(const end of sides){
      const knee=[s*.25,.119,end*.17];
      limb(g,skin,[s*.12,.167,end*.123],knee,.058);
      limb(g,skin,knee,[s*.265,.045,end*.214],.052);
      oval(g,skin,s*.265,.04,end*.214+.025,.067,.04,.092);
    }
    return g;
  }

  return [
    entry('Bald eagle','Cold riverbanks','Young bald eagles take about five years to grow their white head and tail feathers.',
      84,'White hood','falls wetland taiga glacier alpine',1.43,'flutter',()=>{
      const {g,head}=bird({coat:0x54302b,cover:0x764034,face:snow,plume:snow,span:.64,
        iris:gold,y:.308,h:.19,d:.301,hy:.488,hz:.207,reach:.21});
      oval(g,snow,0,.427,.178,.172,.128,.157);
      for(const s of sides){
        dot(head,snow,s*.117,.071,.086,.047,.019,.075).rotation.x=.33;
        tip(head,snow,[s*.088,-.064,.028],[s*.12,-.203,-.068],.062);
      }
      oval(head,gold,0,-.012,.191,.069,.059,.102);
      tip(head,orange,[0,-.025,.257],[0,-.131,.239],.045);
      return g;
    }),
    entry('Scarlet macaw','High forest canopy','Two toes point forward and two point back, helping a macaw hold food like a hand.',
      86,'Rainbow wings','jungle',1.16,'flutter',()=>{
      const {g,head}=bird({coat:red,cover:gold,primary:0x185ee8,span:.47,feet:slate,
        plume:0x2148bf,reach:.375,hy:.557,hz:.159});
      for(const s of sides){
        const a=g.getObjectByName(s<0?'leftWing':'rightWing');
        oval(a,red,s*.088,.069,.038,.16,.058,.16);
        dot(head,cream,s*.127,.004,.038,.049,.09,.09);
        dot(g,red,s*.025,.368,-.413,.042,.026,.253).rotation.x=.14;
      }
      oval(head,ink,0,-.066,.18,.071,.058,.073);
      oval(head,cream,0,.005,.191,.083,.078,.092);
      tip(head,ink,[0,.011,.259],[0,-.105,.244],.043);
      return g;
    }),
    entry('Keel-billed toucan','Fruiting trees','Its enormous bill stays light thanks to a network of thin bony supports inside.',
      52,'Lime bill','jungle',1.03,'hop',()=>{
      const {g,head}=bird({coat:ink,cover:0x244263,belly:gold,face:ink,feet:0x4298cb,
        iris:0x52d3c1,hz:.096,r:.181,reach:.199});
      oval(head,gold,0,-.073,.062,.147,.126,.125);
      oval(head,0xa4da29,0,.019,.307,.104,.091,.236);
      oval(head,orange,0,.008,.251,.11,.058,.121);
      oval(head,0xd92d52,0,.003,.483,.075,.071,.072);
      dot(head,teal,0,-.044,.303,.088,.033,.197);
      dot(g,red,0,.216,-.246,.117,.069,.099);
      return g;
    }),
    entry('Barn owl','Open grassland','Its heart-shaped face funnels faint sounds toward ear openings at different heights.',
      36,'Heart mask','meadow woodland savanna',1.04,'flutter',()=>owl(false)),
    entry('Pileated woodpecker','Old tree trunks','It chisels long rectangular holes in dead wood to reach carpenter ants.',
      44,'Scarlet crest','woodland falls taiga',.98,'hop',()=>{
      const {g,head}=bird({coat:ink,cover:0x363952,feet:slate,h:.259,d:.204,w:.148,
        hy:.615,hz:.089,r:.144,reach:.292});
      oval(head,red,0,.115,-.032,.154,.078,.168);
      tip(head,red,[0,.124,-.071],[0,.234,-.292],.091);
      tip(head,slate,[0,-.021,.113],[0,-.029,.399],.067);
      for(const s of sides){
        dot(head,snow,s*.135,-.038,-.01,.032,.032,.139).rotation.x=-.24;
        dot(g,snow,s*.115,.479,.048,.026,.149,.054).rotation.x=-.43;
        dot(head,red,s*.14,-.069,.06,.023,.024,.068);
      }
      return g;
    }),
    entry('Greater roadrunner','Dry scrub','Its two forward and two backward toes leave X-shaped tracks in the dust.',
      56,'Blue eye streak','desert canyon badlands savanna volcano',1.08,'wander',()=>{
      const {g,head}=bird({coat:0x96604a,belly:cream,cover:0x574047,feet:0xbd8152,iris:gold,
        y:.342,w:.135,h:.141,d:.251,hy:.542,hz:.234,r:.123,reach:.338,plume:ink});
      oval(g,cream,0,.439,.178,.096,.158,.092).rotation.x=.46;
      tip(head,ink,[0,-.017,.12],[0,-.052,.392],.056);
      for(const s of sides){
        tip(head,0x56343a,[s*.046,.107,-.012],[s*.082,.196,-.236],.065);
        dot(head,0x18bbec,s*.149,.014,-.026,.026,.032,.089);
        dot(head,orange,s*.119,.019,-.107,.024,.029,.04);
        for(let i=0;i<3;i++)dot(g,cream,s*.194,.375-i*.036,-.067-i*.024,.012,.011,.069);
      }
      return g;
    }),
    entry('Greater flamingo','Shallow lakes','It turns its head upside down to strain tiny organisms from the water.',
      135,'Coral plumes','wetland savanna',1.4,'wander',()=>{
      const rose=0xff94ad;
      const {g,head}=bird({coat:rose,cover:0xff5369,belly:0xffc9ca,feet:0xf9597c,web:true,
        y:.522,w:.164,h:.148,d:.259,hy:.978,hz:.242,r:.108,iris:gold});
      const bend=[[0,.54,.15],[0,.681,.253],[0,.84,.128],[0,.946,.181]];
      for(let i=1;i<bend.length;i++){
        limb(g,rose,bend[i-1],bend[i],.053);
        dot(g,rose,...bend[i],.053,.053,.053);
      }
      oval(head,0xff6289,0,-.032,.194,.074,.08,.107).rotation.x=.28;
      oval(head,ink,0,-.117,.264,.059,.119,.063).rotation.x=-.36;
      return g;
    }),
    entry('Snowy owl','Open snowfields','Thick feathers cover even its toes, keeping its feet warm on snow.',
      61,'Snow bars','tundra glacier taiga alpine',1.24,'flutter',()=>owl(true)),
    entry('Rock ptarmigan','Rocky snowline','It changes into white winter plumage but keeps its black tail feathers.',
      35,'Winter white','alpine glacier tundra',.94,'graze',()=>{
      const {g,head}=bird({coat:snow,cover:0xe5efff,feet:snow,plume:ink,reach:.177,
        y:.278,w:.221,h:.211,d:.309,hy:.466,hz:.211,r:.145,iris:ink});
      tip(head,ink,[0,-.016,.131],[0,-.044,.281],.047);
      for(const s of sides){
        dot(head,red,s*.13,.067,.062,.031,.026,.069);
        dot(head,ink,s*.147,.011,.015,.02,.022,.088);
        dot(g,snow,s*.102,.082,.017,.072,.079,.091);
      }
      return g;
    }),
    entry('Great hornbill','Tall forest','A nesting female seals herself inside a tree cavity, leaving a slit for food deliveries.',
      112,'Golden casque','jungle bamboo',1.28,'hop',()=>{
      const {g,head}=bird({coat:ink,cover:0x36334d,belly:cream,face:cream,iris:red,feet:slate,
        h:.24,hy:.605,hz:.084,reach:.272,plume:snow});
      oval(head,gold,0,.006,.279,.086,.079,.214).rotation.x=.18;
      tip(head,orange,[0,-.018,.413],[0,-.131,.522],.057);
      oval(head,orange,0,.123,.178,.104,.065,.196).rotation.x=.12;
      oval(head,gold,0,.16,.225,.099,.055,.131);
      for(const s of sides){
        dot(head,ink,s*.145,.006,.028,.027,.07,.091);
        dot(g,snow,s*.233,.271,-.148,.019,.04,.166).rotation.x=-.24;
      }
      return g;
    }),
    entry('Mallard','Pond edges','It tips forward with its tail in the air to reach plants below the surface.',
      58,'Emerald head','wetland woodland taiga',1.06,'graze',()=>{
      const {g,head}=bird({coat:0xad9f96,belly:0xdad2bf,cover:0x817977,face:teal,feet:orange,
        web:true,y:.247,w:.206,h:.166,d:.307,hy:.478,hz:.203,r:.151,reach:.186,plume:ink});
      oval(g,chestnut,0,.287,.171,.193,.158,.168);
      oval(g,snow,0,.392,.188,.149,.038,.141);
      oval(head,gold,0,-.046,.217,.104,.037,.158).rotation.x=.116;
      for(const s of sides){
        dot(g,snow,s*.259,.247,-.133,.017,.054,.135);
        dot(g,0x423ad6,s*.267,.247,-.133,.017,.034,.13);
      }
      return g;
    }),
    entry('Resplendent quetzal','Cloud forest','The male’s long green streamers are feathers that grow over the true tail.',
      100,'Jade streamers','jungle',1.06,'flutter',()=>{
      const {g,head}=bird({coat:teal,belly:red,cover:0x15c994,primary:0x13546c,feet:slate,
        span:.375,y:.305,w:.149,h:.183,d:.21,hy:.507,hz:.151,r:.148,plume:snow});
      tip(head,gold,[0,-.014,.122],[0,-.051,.268],.053);
      oval(head,0x23cf94,0,.11,-.033,.144,.107,.131);
      const t=tail(g,.374,-.131);
      for(const s of sides){
        oval(t,0x12bc85,s*.052,.035,-.197,.047,.025,.249).rotation.x=.13;
        oval(t,teal,s*.069,.039,-.443,.031,.022,.205).rotation.x=-.191;
      }
      return g;
    }),
    entry('Seven-spotted ladybug','Leafy stems','Both the adult beetle and its larvae hunt plant-sucking aphids.',
      .8,'Seven spots','meadow woodland falls',.57,'wander',()=>{
      const g=insect(ink);
      oval(g,ink,0,.236,-.073,.317,.232,.362);
      for(const s of sides){
        oval(g,red,s*.131,.247,-.086,.201,.231,.355);
        dot(g,cream,s*.167,.319,.196,.058,.056,.043);
        for(const [x,y,z] of [[.142,.466,-.03],[.265,.406,-.138],[.11,.415,-.305]])
          dot(g,ink,s*x,y,z,.056,.034,.056);
      }
      dot(g,ink,0,.398,.134,.066,.046,.062);
      return g;
    }),
    entry('Blue dasher dragonfly','Reedy pools','Its six legs form a basket that catches smaller insects in flight.',
      4,'Powder blue','wetland falls meadow bamboo',.68,'flutter',()=>{
      const g=insect(0x0c86d7,0x219dbc,false);
      for(let i=0;i<7;i++)
        dot(g,i===6?ink:0x38cfff,0,.216,-.132-i*.071,.068-.004*i,.06-.003*i,.061);
      for(const s of sides){
        oval(g,teal,s*.102,.292,.272,.089,.1,.095);
        const a=wing(g,s,.071,.316,.047);
        for(const dir of sides){
          dot(a,dir>0?0xdbfbff:0x92dcff,s*.285,.035,dir*.101,.324,.02,.081)
            .rotation.set(0,-s*dir*.28,s*.13);
          dot(a,0x33658f,s*.533,.068,dir*.184,.044,.016,.022);
        }
      }
      return g;
    }),
    entry('Bumblebee','Wildflower patches','It can shake pollen loose from a flower by vibrating its flight muscles.',
      2,'Honey bands','meadow falls tundra woodland',.61,'flutter',()=>{
      const g=insect(gold);
      for(let i=0;i<4;i++){
        const radius=[.192,.207,.187,.128][i];
        oval(g,[ink,gold,ink,cream][i],0,.229,-.055-i*.099,radius,radius,.119);
      }
      for(const s of sides){
        const a=wing(g,s,.072,.336,.041);
        oval(a,0xe6fbff,s*.161,.069,-.105,.219,.038,.126).rotation.set(0,s*.56,s*.41);
        dot(a,0xa3dbff,s*.109,.034,-.194,.136,.027,.088).rotation.y=s*.83;
        dot(g,orange,s*.269,.096,-.152,.054,.069,.052);
      }
      return g;
    }),
    entry('Firefly','Damp forest edges','Many firefly species have their own flash pattern for finding a mate.',
      1.5,'Lemon lantern','wetland bamboo jungle woodland',.58,'flutter',()=>{
      const g=insect(orange,0x393353);
      oval(g,0x42315a,0,.207,-.117,.171,.134,.237);
      oval(g,0xc4ff33,0,.196,-.335,.153,.129,.173);
      oval(g,0xfffe93,0,.198,-.413,.123,.109,.114);
      for(const s of sides){
        const a=wing(g,s,.064,.327,.095);
        oval(a,0xa1eefd,s*.198,.043,-.164,.098,.019,.292).rotation.y=-s*.86;
        oval(a,0x323352,s*.087,.064,-.19,.084,.041,.239).rotation.y=-s*.38;
      }
      return g;
    }),
    entry('Desert hairy scorpion','Under flat stones','Tiny hairs on its legs sense vibrations from prey moving across sand.',
      14,'Amber pincers','desert canyon badlands volcano',.79,'wander',()=>{
      const g=group(),amber=0xe0882b;
      oval(g,0x78384a,0,.145,-.027,.177,.102,.296);
      for(let i=0;i<4;i++)dot(g,amber,0,.189,.106-i*.09,.148,.064,.062);
      eyes(g,.074,.212,.178,.03,gold);
      for(const s of sides){
        for(let i=0;i<4;i++){
          const z=.127-.097*i,knee=[s*.267,.138,z*1.38];
          limb(g,amber,[s*.104,.135,z],knee,.022);
          limb(g,gold,knee,[s*.35,.013,z*1.79],.02);
        }
        limb(g,amber,[s*.101,.127,.118],[s*.26,.176,.305],.052);
        oval(g,orange,s*.254,.184,.334,.104,.085,.124);
        tip(g,amber,[s*.304,.19,.395],[s*.25,.202,.56],.053);
        tip(g,gold,[s*.199,.19,.396],[s*.211,.202,.517],.042);
      }
      const t=tail(g,.162,-.224);
      for(const [y,z] of [[.02,-.061],[.087,-.161],[.192,-.208],[.294,-.19],[.37,-.101],[.375,.011]])
        dot(t,amber,0,y,z,.073,.076,.08);
      tip(t,0x632344,[0,.375,.041],[0,.219,.127],.061);
      return g;
    }),
    entry('Leopard tortoise','Dry grassland','The bones of its shell include its ribs and part of its backbone.',
      45,'Honeycomb shell','savanna desert badlands',1.04,'graze',()=>{
      const g=reptile(0xb3994a);
      const dome=new THREE.SphereGeometry(1,16,8,0,2*Math.PI,0,Math.PI/2);
      shape(g,dome,0x66393a,0,.221,-.049,.319,.289,.397);
      oval(g,0xffbb4a,0,.191,-.049,.335,.076,.409);
      for(let i=-1;i<=1;i++){
        const panel=group(g,0,.221,-.049);
        panel.rotation.x=i*.62;
        for(let j=-1;j<=1;j++){
          const tile=group(panel);
          tile.rotation.z=j*.83;
          shape(tile,gem,0xf4a932,0,.292,.037*i,.147,.051,.169);
          dot(tile,chestnut,0,.33,.037*i,.064,.015,.082);
        }
      }
      oval(g,0xa2af44,0,.231,.367,.13,.122,.169);
      eyes(g,.1,.267,.446,.032);
      return g;
    }),
    entry('Panther chameleon','Sunlit branches','Its eyes can swivel separately to look in two directions at once.',
      43,'Turquoise bars','jungle bamboo savanna',.95,'wander',()=>{
      const lime=0x8bdb34,g=reptile(lime);
      oval(g,0x3ecf67,0,.26,.018,.166,.221,.325);
      oval(g,lime,0,.314,.289,.181,.157,.196);
      tip(g,0x40bc57,[0,.408,.257],[0,.557,.149],.103);
      for(const s of sides){
        for(let i=0;i<3;i++)
          dot(g,teal,s*(.16-.023*Math.abs(i-1)),.271,.121-i*.137,.03,.149,.036).rotation.x=-.36;
        oval(g,gold,s*.158,.368,.337,.079,.079,.079);
      }
      eyes(g,.197,.389,.379,.031,0x2fac7d);
      const t=tail(g,.239,-.221);
      // A tightening spiral curls up from the body, viewed from either side.
      for(let i=0;i<=18;i++){
        const a=.41*i,r=.205-.0087*i,size=.059-.0016*i;
        dot(t,i%4?lime:teal,0,.004+r*Math.sin(a),-.19+r*Math.cos(a),size,size,size);
      }
      return g;
    }),
    entry('Western diamondback','Rocky scrub','The rattle grows a new hollow segment each time the snake sheds its skin.',
      120,'Copper diamonds','desert badlands canyon volcano',1.12,'wander',()=>{
      const g=group(),sand=0xf2ad51;
      for(let i=0;i<19;i++){
        const x=.197*Math.sin(i*.39),z=.318-.043*i,r=.102-.0028*i;
        dot(g,sand,x,r,z,r,r,r);
        if(i%3===1)shape(g,gem,chestnut,x,r*1.94,z,r*.73,.018,r*.63).rotation.y=.72;
      }
      oval(g,sand,0,.151,.36,.144,.094,.158);
      oval(g,cream,0,.107,.406,.124,.05,.13);
      eyes(g,.107,.192,.414,.032,gold);
      for(const s of sides)tip(g,red,[0,.136,.512],[s*.038,.129,.608],.014);
      const t=group(g,.131,.052,-.449);
      t.name='tail';
      for(let i=0;i<5;i++)
        dot(t,i<2?(i?ink:cream):0xd28842,i*.021,.034*i,-.021*i,.046-.004*i,.041,.045-.004*i);
      return g;
    })
  ];
}
