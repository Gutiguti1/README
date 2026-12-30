function tidepoolCatalog() {
  const ink=0x24203c, cream=0xfff1c4, gold=0xffb32c, sides=[-1,1], turn=2*Math.PI;
  const lift='Lift rock', part='Part seaweed', peek='Inspect crevice';
  const bead=new THREE.SphereGeometry(1,8,6), taper=new THREE.CylinderGeometry(.44,1,1,8);
  const dot=(g,c,...args)=>shape(g,bead,c,...args);
  function spoke(g,i,n) {
    const p=group(g);p.rotation.y=turn*i/n;return p;
  }
  function point(g,c,a,b,r) {
    const v=new THREE.Vector3(...a), d=new THREE.Vector3(...b).sub(v);
    const m=shape(g,taper,c,...v.addScaledVector(d,.5).toArray(),r,d.length(),r);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  }
  function eye(g,x,y,z,r) {
    dot(g,ink,x,y,z,r,r,r);
    dot(g,0xffffff,x-r*.23,y+r*.5,z+r*.75,r*.27,r*.27,r*.27);
  }

  function shrimp(g,mantis=false) {
    const shell=mantis?0x078678:0xff7449, band=mantis?0x80d253:0xffde89;
    oval(g,shell,0,.205,.091,.144,.147,.217);
    for(let i=0;i<5;i++){
      const t=i/4;
      dot(g,i%2?band:shell,0,.238-.172*t*t,-.086-.278*t,.133-.061*t,.123-.063*t,.095);
    }
    for(let i=-1;i<=1;i++)
      dot(g,i? shell:band,i*.076,.045,-.443,.065,.045,.112).rotation.y=-i*.63;
    for(const s of sides){
      for(let i=0;i<4;i++){
        const z=.151-.073*i,k=[s*.19,.113,z-.04];
        point(g,band,[s*.08,.17,z],k,.025);
        point(g,shell,k,[s*.234,.012,z+.05],.017);
      }
      const x=s*.105,y=mantis?.376:.283;
      limb(g,shell,[s*.06,.212,.167],[x,y,.24],.035);
      point(g,band,[s*.046,.224,.235],[s*.28,.278,.544],.014);
      if(mantis){
        oval(g,0x50dbff,x,y,.247,.08,.075,.061);
        dot(g,ink,x,y,.274,.079,.019,.044);
        oval(g,0x4556cb,s*.174,.159,.254,.071,.086,.145).rotation.x=-.6;
        oval(g,0xff5227,s*.19,.214,.339,.08,.099,.08);
        for(let i=0;i<3;i++)dot(g,ink,s*.087,.32,.18-i*.08,.027,.018,.025);
      }else eye(g,x,y,.238,.046);
    }
    if(!mantis)point(g,shell,[0,.309,.154],[0,.349,.412],.043);
  }

  function brittle(g) {
    for(let i=0;i<5;i++){
      const p=spoke(g,i,5);
      let a=[0,.066,.09];
      for(let j=0;j<7;j++){
        const b=[.083*Math.sin(j*.82),.053-.005*j,.16+j*.062];
        const r=.043-.0045*j;
        point(p,0x723555,a,b,r*1.18);
        dot(p,j%2?0xb64440:0xffb85e,...b,r,r,r);
        a=b;
      }
      dot(p,cream,0,.139,.082,.021,.014,.042);
    }
    oval(g,0xa03251,0,.073,0,.156,.073,.156);
    dot(g,gold,0,.149,0,.035,.014,.035);
  }

  function bat(g) {
    // A continuous, webbed outline rather than five separate arms.
    const vertices=[0,.192,0], indices=[], n=50;
    for(let i=0;i<n;i++){
      const a=turn*i/n, r=.35+.11*Math.cos(5*a)+.032*Math.cos(10*a);
      const j=1+3*i,k=1+3*((i+1)%n);
      for(const [d,h] of [[.59,.133],[1,.046],[.95,0]])
        vertices.push(r*d*Math.sin(a),h,r*d*Math.cos(a));
      indices.push(0,j,k,j,j+1,k,k,j+1,k+1,j+1,j+2,k+1,k+1,j+2,k+2);
    }
    const web=new THREE.BufferGeometry();
    web.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    web.setIndex(indices);web.computeVertexNormals();
    shape(g,web,0xdd4169,0,0,0,1,1,1);
    for(let i=0;i<5;i++){
      const p=spoke(g,i,5);
      dot(p,0xff9668,0,.148,.187,.059,.024,.148).rotation.x=.225;
      for(const s of sides)dot(p,cream,s*.066,.15,.126,.023,.018,.026);
      dot(p,gold,0,.097,.368,.03,.018,.034);
    }
  }

  function chiton(g) {
    oval(g,0x45533a,0,.095,0,.315,.095,.495);
    for(let i=0;i<8;i++){
      const z=(i-3.5)*.11, t=Math.sqrt(1-4*z*z);
      for(const s of sides){
        dot(g,i%2?0x5ab299:0x398580,s*.083*t,.068+.12*t,z,.133*t,.057,.095).rotation.z=-s*.26;
        dot(g,0xc4d855,s*.248*t,.091+.046*t,z,.034,.033,.043);
      }
    }
  }

  function cucumber(g) {
    oval(g,0x96333b,0,.172,0,.219,.172,.501);
    for(let i=0;i<7;i++){
      const z=(i-3)*.125, t=Math.sqrt(1-4*z*z);
      for(const s of [-1,0,1]){
        const x=s*.16*t, y=.172+(.139-.052*Math.abs(s))*t;
        point(g,i%2?0xfb733d:0xffab58,[x,y,z],[x*1.46,y+.104,z+.039],.052*t);
      }
    }
  }

  function moon(g) {
    oval(g,0xe8ac86,0,.106,0,.371,.106,.5);
    oval(g,0xffd39d,0,.156,.27,.265,.113,.193);
    oval(g,0xa85838,0,.336,-.087,.303,.3,.316);
    const p=group(g,0,.335,-.087);p.rotation.z=-.62;
    for(let i=0;i<3;i++){
      const r=.31-.081*i;
      oval(p,[0xfbc37c,0xd87c48,0xffd899][i],0,.095+.109*i,-.035*i,r,.179-.032*i,r);
    }
    dot(p,0x984529,0,.42,-.07,.066,.028,.066);
    for(const s of sides)point(g,0xcc815d,[s*.136,.159,.341],[s*.265,.266,.506],.034);
  }

  function mussels(g) {
    for(const i of [-1,0,1]){
      const p=group(g,i*.185,0,i===0?.06:-.054);p.rotation.y=i*.49;
      p.scale.setScalar(i===0?1:.81);
      oval(p,0x232143,0,.165,.033,.193,.165,.437);
      oval(p,0x3d518b,0,.216,.095,.181,.166,.359);
      for(const s of sides){
        dot(p,0x6999c1,s*.084,.345,.112,.027,.021,.215).rotation.y=s*.14;
        dot(p,0xe5af67,s*.099,.224,-.205,.031,.028,.071);
      }
      dot(p,0x181939,0,.376,.113,.013,.01,.163);
    }
  }

  function barnacles(g) {
    for(const [x,z,k] of [[-.21,-.12,1],[.191,-.12,.82],[.048,.202,.75],[-.29,.193,.48],[.334,.128,.52]]){
      const p=group(g,x,0,z);p.scale.setScalar(k);
      shape(p,taper,0xe9bc96,0,.192,0,.254,.384,.254);
      for(let i=0;i<7;i++)
        point(spoke(p,i,7),cream,[0,.023,.203],[0,.391,.105],.066);
      shape(p,cylinder,0x593755,0,.386,0,.094,.014,.094);
      for(const s of sides)dot(p,0xcb8568,s*.05,.395,0,.031,.02,.074);
    }
  }

  function limpet(g) {
    oval(g,0x392d4a,0,.096,0,.401,.096,.5);
    shape(g,taper,0xd68653,0,.24,0,.321,.271,.39);
    for(let i=0;i<14;i++){
      const a=turn*i/14,x=.314*Math.sin(a),z=.38*Math.cos(a);
      point(g,i%2?cream:0xffb24b,[x,.124,z],[x*.4,.379,z*.4],.033);
    }
    oval(g,cream,0,.374,0,.147,.038,.175);
    oval(g,ink,0,.401,0,.078,.02,.101);
  }

  function dollar(g) {
    oval(g,0x573771,0,.078,0,.474,.078,.5);
    oval(g,0x9265a2,0,.093,0,.437,.083,.465);
    for(let i=0;i<5;i++){
      const p=spoke(g,i,5);
      for(const s of sides){
        dot(p,0xffd9b1,s*.036,.162,.166,.033,.015,.133).rotation.set(.082,-s*.17,0);
        dot(p,0xc795bd,s*.062,.125,.351,.019,.014,.019);
      }
      dot(p,cream,0,.143,.289,.033,.014,.03);
    }
  }

  function sandCrab(g) {
    oval(g,0xcf8b64,0,.181,.035,.296,.181,.378);
    for(let i=0;i<4;i++)dot(g,i%2?0xedd4ae:0xb76e56,0,.18-i*.032,-.157-i*.064,.256-i*.043,.126-i*.019,.112);
    oval(g,0xf4c595,0,.243,.123,.27,.167,.288);
    for(const s of sides){
      for(let i=0;i<4;i++)
        dot(g,0xffdeab,s*(.276-.016*i),.076,.181-.121*i,.077,.076,.141).rotation.y=-s*.73;
      limb(g,cream,[s*.11,.28,.277],[s*.147,.361,.394],.033);
      eye(g,s*.147,.365,.398,.044);
      for(let i=0;i<3;i++)point(g,0xe4904c,[s*.045,.2,.327],[s*(.103+i*.079),.258,.545-i*.031],.018);
      dot(g,0xb86f51,s*.092,.398,.154,.026,.014,.039);
    }
  }

  function shawl(g) {
    oval(g,0x8137bf,0,.097,0,.138,.097,.514);
    for(const s of sides){
      point(g,0xbc85ff,[s*.038,.107,.381],[s*.164,.188,.534],.031);
      oval(g,0xfe3741,s*.067,.263,.302,.038,.145,.042).rotation.z=-s*.18;
      for(let i=0;i<8;i++){
        const h=.165-.009*i;
        const p=group(g,s*.082,.128,.204-.081*i);p.rotation.set(-.53,0,-s*(.38+.52*(i%2)));
        dot(p,0xff6215,0,h,0,.05,h,.044);
        dot(p,gold,0,h*1.8,0,.029,.044,.031);
      }
    }
  }

  function bunny(g) {
    oval(g,0xffe8cc,0,.116,0,.274,.116,.495);
    oval(g,0xfffbeb,0,.207,0,.303,.203,.452);
    for(const s of sides){
      const p=group(g,s*.104,.318,.233);p.rotation.z=-s*.32;
      oval(p,ink,0,.128,0,.058,.171,.064);
      dot(p,cream,0,.145,.05,.021,.092,.023);
    }
    for(let i=0;i<16;i++){
      const a=i*2.4,r=Math.sqrt(i/18);
      dot(g,i%3?ink:0xd99866,.299*r*Math.sin(a),.206+.207*Math.sqrt(1-r*r),.443*r*Math.cos(a),.024,.029,.024);
    }
    for(let i=-2;i<=2;i++)dot(g,ink,i*.046,.349,-.312,.039,.092,.046).rotation.z=-i*.51;
  }

  function hare(g) {
    oval(g,0x6c334a,0,.137,0,.269,.137,.502);
    oval(g,0xaf5862,0,.23,.276,.167,.197,.181);
    for(const s of sides){
      oval(g,0x943451,s*.135,.244,-.128,.18,.201,.355).rotation.z=-s*.39;
      oval(g,0xe58774,s*.174,.414,-.138,.065,.049,.257).rotation.y=s*.21;
      oval(g,0x7c294b,s*.096,.49,.252,.063,.177,.055).rotation.set(-.22,0,-s*.28);
      point(g,0xdf8166,[s*.076,.219,.368],[s*.203,.304,.506],.057);
      for(let i=0;i<4;i++)dot(g,0xffb782,s*(.235+.043*Math.sin(i)),.35,-.298+i*.107,.033,.027,.038);
    }
  }

  function blenny(g) {
    oval(g,0x559645,0,.134,.021,.119,.134,.423);
    oval(g,0x97c44c,0,.163,.293,.178,.157,.192);
    oval(g,0xffdb78,0,.109,.429,.118,.043,.065);
    oval(g,0xfca839,0,.136,-.411,.033,.119,.137);
    oval(g,0xf6b93d,0,.269,-.071,.034,.085,.337).rotation.x=-.16;
    for(const s of sides){
      for(let i=0;i<5;i++)dot(g,0x1b664e,s*(.107-.009*i),.17,.153-.105*i,.034,.084,.033).rotation.x=.29;
      oval(g,0xe0c343,s*.169,.09,.131,.114,.041,.162).rotation.y=-s*.66;
      oval(g,gold,s*.113,.272,.368,.071,.074,.062);
      eye(g,s*.121,.285,.397,.049);
      for(let i=0;i<3;i++)point(g,0x387845,[s*.112,.306,.316],[s*(.061+i*.057),.453-.022*i,.284],.023);
    }
  }

  function moray(g) {
    for(let i=0;i<13;i++){
      const t=i/12,r=.138-.096*t,x=.152*Math.sin(7*t),z=.261-.778*t;
      dot(g,cream,x,r,z,r,r,r*1.37);
      if(i%2===0){
        dot(g,ink,x,1.77*r,z,r*.82,r*.35,r*.68);
        dot(g,gold,x,2.08*r,z,r*.34,r*.13,r*.31);
      }
    }
    oval(g,cream,0,.172,.34,.167,.15,.206);
    oval(g,ink,0,.138,.458,.133,.043,.109);
    oval(g,0xf4c574,0,.093,.436,.135,.054,.132);
    for(const s of sides){
      oval(g,ink,s*.116,.249,.396,.053,.051,.067);
      dot(g,gold,s*.133,.264,.432,.03,.03,.034);
      point(g,gold,[s*.056,.212,.493],[s*.08,.264,.558],.017);
    }
  }

  function anemone(g) {
    oval(g,0x188a83,0,.175,0,.312,.175,.312);
    oval(g,0x79d6a1,0,.309,0,.327,.071,.327);
    for(let i=0;i<22;i++){
      const p=spoke(g,i,22),h=i%2?.218:.163;
      p.position.y=.291;p.translateZ(i%2?.178:.255);p.rotateX(i%2?.31:.79);
      dot(p,i%2?0x86ebbc:0x5bc2af,0,h*.79,0,.046,h,.048);
      dot(p,0xcf72eb,0,h*1.69,0,.042,.056,.041);
    }
    oval(g,0xffcb61,0,.378,0,.105,.024,.105);
    oval(g,0x753669,0,.399,0,.063,.014,.023);
  }

  function trees(g) {
    for(const s of sides){
      const p=group(g,s*.127,.0406,0);p.rotation.z=-s*.347;
      oval(p,0xbd713b,0,.106,0,.118,.143,.118);
      for(let i=0;i<15;i++){
        const r=.211-.011*i;
        const f=spoke(p,i,4.4);
        dot(f,i%4<2?0xff6428:0xffb91c,0,.192+.036*i,r*.39,r*.71,.038,r).rotation.x=-.22;
      }
    }
  }

  function scallop(g) {
    oval(g,0xffaf85,0,.103,-.068,.389,.103,.351);
    oval(g,0xeb2f24,0,.173,0,.414,.12,.334);
    const lid=group(g,0,.119,-.344);lid.rotation.x=-.569;
    oval(lid,0xffc9a4,0,0,.288,.386,.064,.328);
    for(let i=-4;i<=4;i++)
      point(lid,cream,[0,.039,.04],[.351*Math.sin(i*.333),.042,.314+.289*Math.cos(i*.333)],.037);
    for(let i=-9;i<=9;i++){
      const p=spoke(g,i,26);
      point(p,i%2?0xfc482e:0xff872b,[0,.186,.263],[.062,i%2?.317:.154,.464+.044*Math.sin(i*4)],.024);
    }
  }

  function entry(name,habitat,fact,cm,variant,regions,scale,cover,motion,draw) {
    return {name,habitat,fact,cm,variant,regions:regions.split(' '),scale,cover,motion,
      build(){const g=group();draw(g);return g}};
  }
  return [
    entry('Tidepool shrimp','Eelgrass fringe','A snap of its tail sends this shrimp shooting backward, away from danger.',5,'Apricot bands','cove moss kelp wells',.72,part,'swim',shrimp),
    entry('Daisy brittle star','Under stones','It rows with its flexible arms instead of walking on tube feet like a sea star.',16,'Copper rings','rust caves kelp basalt',.95,lift,'crawl',brittle),
    entry('Bat star','Low reef','The webbing between its short arms looks like the skin of a bat wing.',17,'Rose speckle','cove wells kelp moss',.98,'','crawl',bat),
    entry('Mossy chiton','Damp rock','Eight overlapping shell plates let it bend around uneven rock without losing its armor.',6,'Jade plates','rust moss basalt',.73,lift,'crawl',chiton),
    entry('Warty sea cucumber','Rocky shallows','Sticky tentacles around its mouth pick up tiny bits of food from the seafloor.',24,'Amber spikes','kelp wells caves',1.08,'','crawl',cucumber),
    entry('Lewis’s moon snail','Sand channels','It wraps a clam in its enormous foot and drills a neat round hole through the shell.',11,'Honey swirl','flats cove wells',.87,'','crawl',moon),
    entry('California mussel','Wave-washed rock','A mussel spins strong threads from its foot to anchor itself against crashing waves.',13,'Midnight blue','rust moss basalt',.91,'','still',mussels),
    entry('Thatched barnacle','Splash zone','When the tide comes in, feathery legs reach through the shell to sweep up food.',3,'Ivory ridges','rust basalt cove',.65,'','still',barnacles),
    entry('Giant keyhole limpet','Low ledges','Water flows over its gills and out through the opening at the top of its shell.',10,'Sunburst','kelp moss caves',.8,lift,'crawl',limpet),
    entry('Eccentric sand dollar','Sheltered sand','The five petals on its back contain rows of tiny pores for breathing tube feet.',9,'Plum flower','flats cove wells',.83,'','still',dollar),
    entry('Pacific sand crab','Swash line','It digs backward into wet sand and holds feathery antennae in the retreating waves to catch plankton.',4,'Sand stripes','flats cove',.69,'','scuttle',sandCrab),
    entry('Spanish shawl','Hydroid beds','When threatened, this sea slug can swim by bending its whole body from side to side.',5,'Tangerine fringe','rust kelp wells',.77,part,'crawl',shawl),
    entry('Sea bunny','Sponge patches','Its bunny ears detect scents. The fluffy tuft at the other end is a cluster of gills.',2,'Ink freckles','coral mangrove basalt',.63,lift,'crawl',bunny),
    entry('California sea hare','Algae beds','A startled sea hare can release a cloud of purple ink made with pigments from red algae.',28,'Wine red','moss kelp rust',1.1,part,'crawl',hare),
    entry('Seaweed blenny','Weedy shallows','The little tufts above its eyes are called cirri. They help break up its outline among algae.',8,'Olive bars','mangrove coral flats',.82,part,'swim',blenny),
    entry('Snowflake moray','Reef cracks','Opening and closing its mouth pumps water over its gills, even when it is resting.',58,'Gold rosettes','coral basalt mangrove',1.15,peek,'swim',moray),
    entry('Aggregating anemone','Rock colonies','One anemone can split in two. A whole patch of neighbors may be identical copies.',6,'Lilac tips','moss rust basalt',.78,'','retract',anemone),
    entry('Christmas tree worm','Living coral','Both spiral crowns belong to one worm. They catch food and also take in oxygen.',4,'Citrus spirals','coral mangrove',.74,'','retract',trees),
    entry('Peacock mantis shrimp','Rubble burrow','Its club-shaped front limbs strike so fast that tiny bubbles form and collapse in the water.',15,'Peacock spots','coral mangrove flats',.98,peek,'scuttle',g=>shrimp(g,true)),
    entry('Flame scallop','Shaded ledge','By clapping its shells together it can squirt out water and dart away from danger.',8,'Scarlet fringe','coral caves mangrove',.84,peek,'retract',scallop)
  ];
}
