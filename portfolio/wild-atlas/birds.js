function birdCatalog() {
  const white=0xfff9e9, snow=0xfaffff, ink=0x202239, black=0x101527, slate=0x52637a,
    gold=0xffbf28, orange=0xff7024, pink=0xed967b, brown=0x714532, sand=0xdcb784;
  const sides=[-1,1], bead=new THREE.SphereGeometry(1,10,7);
  const point=new THREE.CylinderGeometry(.08,1,1,10);
  const mark=(p,c,...args)=>shape(p,bead,c,...args);
  const entry=(name,habitat,fact,cm,variant,regions,scale,build)=>
    ({name,habitat,fact,cm,variant,regions:regions.split(' '),scale,build});

  // A tapered stroke from base to tip, useful for bills and trailing plumes.
  function taper(p,c,a,b,r,depth=r) {
    const v=new THREE.Vector3(...a),delta=new THREE.Vector3(...b).sub(v);
    const m=shape(p,point,c,...v.addScaledVector(delta,.5).toArray(),r,delta.length(),depth);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    return m;
  }

  function bird({back,breast=white,face=breast,wing=back,tip=ink,tail=tip,leg=ink,foot=leg,
    iris=white,y=.32,w=.176,h=.177,d=.29,r=.145,hy=y+.174,hz=.198,
    web=false,fork=false,bar,spots,mirror,reach=1}) {
    const g=group(), head=group(g,0,hy,hz);
    oval(g,back,0,y,-.025,w,h,d).rotation.x=-.15;
    oval(g,breast,0,y-.025,.048,w*.96,h*.958,d*.882).rotation.x=-.18;
    if(!fork)oval(g,tail,0,y+.038,-d-.043,w*.68,.039,.154*reach).rotation.x=.15;
    for(const s of sides) {
      if(fork)oval(g,tail,s*.077,y+.042,-d-.092,.044,.024,.201).rotation.y=-s*.38;
      const x=s*w*.44,ankle=[x,(y-.5*h)*.54,-.055];
      limb(g,leg,[x,y-h*.45,.035],ankle,.018);
      limb(g,leg,ankle,[x,.02,.006],.014);
      if(web)mark(g,foot,x,.021,.048,.057,.021,.089).rotation.y=s*.18;
      else for(const i of [-1,0,1])
        mark(g,foot,x+.021*i,.012,.044,.012,.012,i?.057:.073).rotation.y=i*.49;

      // The negative local Y axis swings outwards on a mirrored Z flap.
      const a=group(g,s*w*.79,y+h*.7,.036);
      a.name=s<0?'leftWing':'rightWing';
      for(let i=0;i<3;i++){
        const feather=mark(a,tip,s*(.031+.013*i),-h*(.52+.34*i),-d*(.77-.106*i),
          .037,h*.335,d*reach*(.99-.091*i));
        feather.rotation.x=.075-i*.15;
      }
      oval(a,wing,s*.043,-.64*h,-.32*d,.067,.78*h,.976*d).rotation.x=.105;
      if(mirror)mark(a,mirror,s*.052,-.082,-.456,.019,.028,.045);
      if(bar)mark(a,bar,s*.093,-.72*h,-.59*d,.021,.126*h,.52*d).rotation.x=.21;
      if(spots)for(let i=0;i<3;i++)
        mark(a,spots,s*.105,-h*(.52+.18*(i%2)),.03-.071*i,.012,.017,.031).rotation.x=.42;
    }

    // Head markings and bills use the same local coordinates at every head size.
    head.scale.setScalar(r/.15);
    oval(head,face,0,0,0,.15,.148,.156);
    for(const s of sides) {
      mark(head,iris,s*.115,.024,.093,.039,.042,.036);
      mark(head,black,s*.126,.025,.105,.032,.034,.031);
      mark(head,snow,s*.135,.037,.128,.009,.01,.009);
    }
    function cap(c) {oval(head,c,0,.073,-.013,.155,.088,.157).rotation.x=.15}
    function stripe(c,dy,dz,height,length,angle=0) {
      for(const s of sides)
        mark(head,c,s*.134,dy,dz,.028,height,length).rotation.set(angle,s*.15,0);
    }
    function bill(c,length,width,height=width,drop=.025) {
      taper(head,c,[0,-.014,.113],[0,-.014-drop,.113+length],width,height);
    }
    return {g,head,cap,stripe,bill};
  }

  function wader(blue) {
    const coat=blue?0x7795ae:snow, neck=blue?0xc9ac94:white;
    const {g,head,bill,stripe}=bird({back:coat,breast:blue?0xc5d3d9:white,face:white,
      tip:blue?slate:0xd3e5eb,leg:blue?0x806a53:ink,foot:blue?0x95734f:gold,iris:gold,
      y:.516,h:.146,w:.143,d:.252,r:.104,hy:.893,hz:.227,reach:.86});
    // Two bends make the characteristic folded S of a heron's neck.
    oval(g,neck,0,.623,.166,.087,.171,.093).rotation.x=.27;
    oval(g,neck,0,.759,.156,.072,.16,.074).rotation.x=-.42;
    oval(g,neck,0,.844,.162,.069,.073,.105).rotation.x=-.49;
    bill(blue?0xf4a32a:ink,.427,.046,.054,.008);
    stripe(blue?ink:gold,.04,.036,.024,.105,-.15);
    for(const s of sides) {
      taper(head,blue?ink:white,[s*.085,.083,-.054],[s*.047,.025,-.38],.033);
      taper(g,white,[s*.038,.677,.238],[s*.057,.435,.255],.032);
      if(blue)for(let i=0;i<3;i++)
        mark(g,slate,s*.031,.624-.054*i,.257-.007*i,.011,.025,.011);
    }
    return g;
  }

  return [
    entry('Western gull','Rocky shore','A chick taps the red spot on its parent’s bill to ask for food.',
      64,'Slate mantle','cove rust wells kelp',1.16,()=>{
      const {g,head}=bird({back:slate,wing:0x73859c,leg:pink,web:true,iris:gold,reach:1.08,mirror:snow});
      oval(head,gold,0,-.019,.201,.056,.045,.123);
      mark(head,orange,0,-.047,.275,.041,.028,.047);
      mark(head,0xe63d28,0,-.055,.261,.045,.022,.031);
      return g;
    }),
    entry('Western sandpiper','Wet sand','This little sandpiper grazes on a thin film of microscopic life on the mud.',
      16,'Rufous shoulders','cove moss flats mangrove',.71,()=>{
      const {g,cap,stripe,bill}=bird({back:0xb76838,wing:0x946348,tip:brown,spots:sand,
        y:.324,h:.157,w:.154,d:.249,hz:.19,hy:.465,r:.124});
      cap(0xc47740);stripe(brown,.016,-.013,.021,.125);bill(ink,.238,.027,.027,.062);
      for(const s of sides)for(let i=0;i<3;i++)
        mark(g,brown,s*(.069+i*.025),.371-i*.024,.237-i*.022,.011,.019,.012);
      return g;
    }),
    entry('Snowy plover','Dry sand','Its nest is a shallow scrape in the sand, often lined with tiny shell fragments.',
      16,'Sandy crown','cove flats coral',.73,()=>{
      const {g,head,cap,stripe,bill}=bird({back:sand,wing:0xcba77a,tip:0x906844,
        y:.295,d:.223,r:.154,hz:.153,leg:slate,bar:white});
      cap(sand);stripe(ink,.012,-.029,.028,.115);bill(black,.125,.034);
      mark(head,ink,0,.087,.113,.094,.027,.029);
      for(const s of sides)
        oval(g,ink,s*.125,.37,.147,.049,.041,.1).rotation.y=-s*.56;
      return g;
    }),
    entry('Black oystercatcher','Mussel beds','It slips its flat bill between open mussel shells and cuts the muscle holding them shut.',
      44,'Coal and scarlet','rust moss caves basalt',1,()=>{
      const {g,head,bill}=bird({back:0x493f42,breast:0x383342,face:ink,wing:0x584948,
        leg:pink,iris:0xff4820,hy:.53,hz:.199,y:.348});
      bill(0xff4e15,.312,.041,.052,.008);
      for(const s of sides)mark(head,gold,s*.132,.024,.111,.029,.03,.024);
      for(const s of sides)mark(head,black,s*.144,.025,.124,.018,.02,.016);
      return g;
    }),
    entry('Brown pelican','Open coast','After a plunge dive, a pelican drains water from its stretchy pouch before swallowing its catch.',
      120,'Golden crown','kelp wells coral mangrove',1.65,()=>{
      const {g,head,cap}=bird({back:0x706359,breast:0x89796d,face:white,wing:0x9c9181,bar:0xd5c8b0,
        leg:slate,web:true,w:.211,h:.214,y:.307,r:.136,hy:.664,hz:.142});
      oval(g,white,0,.507,.124,.124,.209,.119).rotation.x=-.27;
      oval(g,0x813e2c,0,.533,.068,.102,.182,.097).rotation.x=-.36;
      cap(0xffdb79);
      oval(head,0xe69957,0,-.104,.31,.087,.093,.249).rotation.x=.079;
      oval(head,0xffda94,0,-.023,.338,.09,.036,.277).rotation.x=.172;
      mark(head,orange,0,-.08,.59,.038,.045,.034);
      return g;
    }),
    entry('Double-crested cormorant','Rock ledges','After fishing, it often stands with its wings spread to dry its feathers.',
      81,'Bronze black','rust kelp caves basalt',1.27,()=>{
      const {g,head,bill}=bird({back:ink,breast:0x233748,wing:0x445059,spots:0x756457,
        iris:0x3dd9cf,web:true,r:.121,y:.296,hy:.681,hz:.205,w:.151,reach:1.17});
      oval(g,ink,0,.489,.167,.095,.243,.1).rotation.x=.18;
      oval(head,orange,0,-.065,.088,.128,.066,.111);
      bill(0xf1b453,.254,.045,.043,.015);
      mark(head,0xd39b53,0,-.047,.341,.022,.049,.025).rotation.x=.22;
      for(const s of sides)taper(head,ink,[s*.08,.104,-.031],[s*.203,.168,-.134],.036);
      return g;
    }),
    entry('Great blue heron','Tidal channels','A bend in its neck lets it strike at fish with a sudden thrust of its bill.',
      115,'Blue gray','cove moss flats mangrove',1.67,()=>wader(true)),
    entry('Snowy egret','Lagoon shallows','It shakes a bright yellow foot underwater to flush small prey out of hiding.',
      61,'Snow white','wells flats coral mangrove',1.26,()=>wader(false)),
    entry('Belted kingfisher','Creek mouth','A pair digs a long tunnel into a steep bank and raises its chicks in a chamber at the end.',
      31,'Blue belt','moss wells mangrove',.85,()=>{
      const blue=0x326080;
      const {g,head,bill}=bird({back:blue,face:blue,wing:0x427d9b,spots:white,
        tip:0x263e60,leg:0x875647,y:.26,h:.179,d:.226,r:.186,hz:.128,hy:.487});
      oval(g,blue,0,.297,.071,.175,.092,.205);
      oval(g,white,0,.368,.092,.184,.064,.19);
      for(let i=-2;i<=2;i++)
        taper(head,blue,[.045*i,.086,-.032],[.067*i,.191-.019*Math.abs(i),-.237],.053);
      for(const s of sides)mark(head,white,s*.129,-.04,-.063,.023,.026,.038);
      bill(ink,.246,.047,.053,.006);
      return g;
    }),
    entry('Tufted puffin','Sea cliffs','A puffin can hold several fish against the roof of its mouth while catching another.',
      40,'Golden tufts','kelp caves basalt',1.02,()=>{
      const {g,head,bill}=bird({back:ink,breast:0x252638,wing:0x393949,tip:black,web:true,
        leg:orange,y:.301,w:.198,h:.232,d:.218,r:.174,hy:.568,hz:.103,iris:orange});
      for(const s of sides){
        oval(head,white,s*.092,-.013,.042,.067,.109,.106);
        taper(head,0xffda69,[s*.125,.083,.052],[s*.18,-.074,-.233],.047);
      }
      bill(0xfd5424,.215,.078,.122,.067);
      oval(head,gold,0,-.019,.146,.081,.106,.035);
      return g;
    }),
    entry('Elegant tern','Sandy spits','It dives bill first into the sea to catch small schooling fish such as anchovies.',
      41,'Black crest','flats wells coral',.9,()=>{
      const {g,head,cap,bill}=bird({back:0xa0b3c3,wing:0xc2d2de,tip:slate,tail:white,
        fork:true,y:.243,h:.137,w:.136,d:.261,r:.122,hy:.394,hz:.19,reach:1.12});
      cap(black);bill(orange,.317,.041,.049,.047);
      for(const s of sides)taper(head,black,[s*.041,.081,-.065],[s*.074,.016,-.313],.066);
      return g;
    }),
    entry('Long-billed curlew','Mudflats','Its curved bill reaches deep into burrows to catch shrimp and small crabs.',
      58,'Cinnamon buff','flats moss rust',1.07,()=>{
      const {g,head,cap,stripe}=bird({back:0xb57845,breast:0xf0cd93,face:sand,wing:0xbc8248,
        spots:brown,tip:0x8a4c30,leg:slate,y:.401,h:.166,r:.122,hz:.21,hy:.605});
      cap(0xb88655);stripe(brown,.015,-.02,.016,.124);
      const curve=[[0,-.015,.116],[0,-.018,.247],[0,-.043,.371],[0,-.093,.485],[0,-.179,.591]];
      for(let i=0;i<4;i++)limb(head,i?ink:pink,curve[i],curve[i+1],.028-.003*i);
      for(const s of sides)for(let i=0;i<3;i++)
        mark(g,0x966341,s*(.05+.026*i),.479-.032*i,.268-.012*i,.011,.027,.01);
      return g;
    }),
    entry('Harlequin duck','Wave-washed rocks','It dives in rough surf and uses its feet to hold position while feeding among rocks.',
      42,'Chestnut flanks','rust kelp basalt caves',.96,()=>{
      const blue=0x344963;
      const {g,head}=bird({back:blue,breast:blue,wing:0xb55128,bar:white,tip:ink,
        leg:slate,web:true,y:.259,h:.181,w:.207,d:.309,r:.151,hy:.479,hz:.168});
      oval(g,white,0,.38,.15,.161,.044,.151);
      for(const s of sides){
        mark(head,white,s*.069,.017,.126,.04,.089,.031);
        mark(head,white,s*.14,-.01,-.047,.021,.033,.033);
        mark(head,0xb55128,s*.073,.114,-.041,.034,.024,.097).rotation.x=-.36;
      }
      oval(head,0x849eaf,0,-.039,.198,.076,.037,.115).rotation.x=.17;
      return g;
    }),
    entry('Osprey','Fishing grounds','It can reverse an outer toe to grip a slippery fish with two toes on each side.',
      56,'Dark eye mask','wells coral basalt',1.24,()=>{
      const {g,head,stripe}=bird({back:0x513b37,wing:0x694c3f,tip:0x392e32,spots:0xa78768,
        iris:gold,leg:0x92989d,foot:ink,y:.329,h:.205,r:.152,hy:.577,hz:.129,reach:1.16});
      stripe(0x402d2c,.017,-.005,.048,.146,-.19);
      for(const s of sides){
        taper(head,brown,[s*.1,.033,-.037],[s*.081,-.129,-.214],.042);
        mark(head,white,s*.112,.069,.079,.034,.023,.075).rotation.x=.31;
      }
      oval(head,slate,0,-.008,.149,.062,.049,.057);
      oval(head,ink,0,-.019,.192,.051,.047,.065);
      taper(head,black,[0,-.03,.23],[0,-.112,.209],.033);
      return g;
    })
  ];
}
