function nocturnalCatalog(){
  const ink=0x262035,cream=0xffedcc,rose=0xf18d83,sides=[-1,1];
  const bead=new THREE.SphereGeometry(1,10,7),point=new THREE.ConeGeometry(1,1,8);
  const dot=(g,c,x,y,z,w,h=w,d=w)=>shape(g,bead,c,x,y,z,w,h,d);
  function joint(g,name,x,y,z){
    const part=group(g,x,y,z);part.name=name;return part;
  }
  function eye(g,x,y,z,r){
    dot(g,ink,x,y,z,r,r*1.1,r);
    dot(g,0xfffbef,x-r*.21,y+r*.43,z+r*.83,r*.3);
  }
  function paws(g,coat,foot,x,y,z,r){
    for(const s of sides){
      dot(g,coat,s*x,y*.62,z,r,y*.62,r*1.22);
      dot(g,foot,s*x,r*.7,z+r*.46,r*1.16,r*.7,r*1.45);
    }
  }

  function raccoon(){
    const g=group(),fur=0x9496a3,mask=0x433a4c;
    dot(g,fur,0,.269,-.038,.214,.2,.331);
    dot(g,cream,0,.24,.158,.165,.143,.164);
    for(const z of [-.21,.16])paws(g,mask,ink,.122,.21,z,.058);
    const head=joint(g,'head',0,.402,.255);
    dot(head,fur,0,0,0,.242,.187,.176);
    for(const s of sides){
      dot(head,cream,s*.153,.129,-.024,.082,.093,.05);
      dot(head,mask,s*.153,.136,.003,.062,.067,.038);
      dot(head,cream,s*.108,-.024,.102,.14,.104,.079);
      dot(head,mask,s*.115,.001,.136,.131,.059,.064).rotation.z=-s*.23;
      eye(head,s*.102,.014,.19,.033);
    }
    dot(head,cream,0,-.047,.173,.084,.064,.087);
    dot(head,ink,0,-.025,.244,.048,.033,.03);
    const tail=joint(g,'tail',0,.267,-.282);
    for(let i=0;i<8;i++){
      const r=.095-.003*sq(i-3);
      dot(tail,i%2?mask:0xc1bfbb,0,.016*i,-.06*i,r,r,.066);
    }
    return g;
  }

  function bat(){
    const g=group(),fur=0x904c37,leather=0x4d344f;
    dot(g,fur,0,0,-.044,.118,.118,.211);
    dot(g,0xe39662,0,-.039,.052,.116,.097,.151);
    dot(g,fur,0,.059,.154,.14,.139,.128);
    dot(g,0xf1ac79,0,.027,.252,.081,.049,.057);
    dot(g,ink,0,.046,.3,.036,.02,.021);
    for(const s of sides){
      dot(g,leather,s*.108,.181,.139,.058,.099,.034).rotation.z=-s*.32;
      dot(g,rose,s*.11,.191,.16,.034,.071,.018).rotation.z=-s*.32;
      eye(g,s*.068,.083,.257,.026);
      const w=joint(g,s<0?'leftWing':'rightWing',s*.083,.036,.035);
      // Scallops between elongated fingers give each wing a bat silhouette.
      const web=new THREE.Shape();
      web.moveTo(0,.045);
      web.lineTo(s*.32,.201);
      web.quadraticCurveTo(s*.576,.175,s*.765,-.101);
      web.quadraticCurveTo(s*.547,-.032,s*.484,-.193);
      web.quadraticCurveTo(s*.35,-.091,s*.271,-.245);
      web.quadraticCurveTo(s*.112,-.133,0,-.25);
      web.closePath();
      const skin=new THREE.ExtrudeGeometry(web,{depth:.014,bevelEnabled:false,curveSegments:7});
      shape(w,skin,leather,0,.007,0,1,1,1).rotation.x=Math.PI/2;
      const wrist=[s*.32,0,.201];
      limb(w,fur,[0,0,.04],wrist,.023);
      for(const [x,z] of [[.765,-.101],[.484,-.193],[.271,-.245],[0,-.25]])
        limb(w,0xb5786b,wrist,[s*x,0,z],.011);
    }
    return g;
  }

  function luna(){
    const g=group(),jade=0x93ed98,wine=0x98335d;
    dot(g,cream,0,0,0,.07,.078,.285);
    dot(g,0xfff9d5,0,.018,.182,.096,.093,.124);
    for(const s of sides){
      eye(g,s*.068,.044,.252,.028);
      dot(g,0xffca59,s*.088,.088,.351,.037,.017,.134).rotation.y=s*.56;
      const w=joint(g,s<0?'leftWing':'rightWing',s*.048,0,0);
      dot(w,0xc8f795,s*.213,0,-.151,.24,.034,.215);
      dot(w,jade,s*.274,0,-.402,.06,.023,.256).rotation.y=-s*.37;
      dot(w,0xdafb9a,s*.332,.004,-.614,.046,.019,.113).rotation.y=s*.17;
      dot(w,wine,s*.31,.018,.13,.398,.037,.207).rotation.y=-s*.31;
      dot(w,jade,s*.299,.027,.094,.394,.042,.196).rotation.y=-s*.31;
      for(const [x,z] of [[.354,.129],[.243,-.169]]){
        dot(w,wine,s*x,.057,z,.076,.019,.059);
        dot(w,0xffd868,s*x,.066,z,.059,.014,.049);
        dot(w,0x486475,s*x,.074,z,.039,.011,.036);
        dot(w,cream,s*x,.081,z,.016,.008,.025);
      }
    }
    return g;
  }

  function kangarooRat(){
    const g=group(),sand=0xf0b467,brown=0x87452e;
    dot(g,sand,0,.244,-.058,.172,.179,.22);
    dot(g,cream,0,.233,.039,.148,.17,.145);
    dot(g,sand,0,.413,.136,.194,.166,.181);
    dot(g,cream,0,.369,.244,.15,.088,.105);
    dot(g,rose,0,.393,.346,.033,.021,.02);
    for(const s of sides){
      dot(g,brown,s*.139,.538,.064,.081,.095,.046).rotation.z=-s*.3;
      dot(g,rose,s*.144,.541,.083,.063,.075,.038).rotation.z=-s*.3;
      dot(g,cream,s*.123,.446,.239,.067,.074,.043);
      eye(g,s*.123,.448,.251,.054);
      dot(g,sand,s*.145,.173,-.069,.084,.124,.132).rotation.x=.55;
      dot(g,cream,s*.141,.037,.027,.057,.037,.169);
      dot(g,cream,s*.093,.264,.172,.034,.038,.079).rotation.x=.25;
      for(const y of [.353,.379])limb(g,brown,[s*.087,y,.312],[s*.248,y+.017,.329],.004);
    }
    const tail=joint(g,'tail',0,.198,-.223);
    for(let i=0;i<12;i++){
      const y=-.079*Math.sin(i*.35),z=-.047*i;
      dot(tail,brown,0,y,z,.024,.023,.043);
      dot(tail,cream,0,y-.015,z,.022,.014,.042);
    }
    dot(tail,ink,0,.082,-.566,.041,.047,.103).rotation.x=.36;
    dot(tail,cream,0,.119,-.651,.033,.034,.068).rotation.x=.36;
    return g;
  }

  function aardvark(){
    const g=group(),coat=0xc68c72,clay=0x874d44;
    dot(g,coat,0,.327,-.082,.247,.24,.398);
    paws(g,coat,clay,.157,.301,-.244,.086);
    const feet=joint(g,'forelegs',0,.242,.165);
    for(const s of sides){
      dot(feet,coat,s*.126,-.089,0,.06,.138,.078);
      for(let i=-1;i<=1;i++)dot(feet,cream,s*.126+.034*i,-.204,.057,.023,.032,.083);
    }
    const head=joint(g,'head',0,.357,.249);
    dot(head,coat,0,.052,.072,.168,.159,.211);
    dot(head,coat,0,-.032,.256,.103,.094,.207).rotation.x=.34;
    dot(head,rose,0,-.094,.42,.089,.066,.049);
    for(const s of sides){
      dot(head,clay,s*.032,-.087,.461,.014,.018,.01);
      dot(head,clay,s*.12,.277,-.026,.066,.196,.048).rotation.set(-.36,0,-s*.27);
      dot(head,rose,s*.12,.277,0,.045,.151,.034).rotation.set(-.36,0,-s*.27);
      eye(head,s*.133,.078,.19,.023);
    }
    const tail=joint(g,'tail',0,.33,-.371);
    shape(tail,point,coat,0,-.095,-.215,.104,.505,.104).rotation.x=-1.99;
    return g;
  }

  function pangolin(){
    const g=group(),hide=0xedb979,plates=[0x81433d,0xad6244,0xcf8753];
    dot(g,hide,0,.221,0,.182,.171,.338);
    for(const z of [-.161,.164])paws(g,hide,cream,.114,.181,z,.048);
    const head=joint(g,'head',0,.239,.249);
    dot(head,hide,0,-.029,.085,.142,.114,.162);
    dot(head,hide,0,-.058,.212,.075,.064,.113);
    dot(head,ink,0,-.058,.311,.034,.025,.025);
    for(const s of sides)eye(head,s*.098,-.013,.19,.025);
    // Overlapping rows continue down the prehensile tail.
    function row(parent,z,y,r,i){
      for(let j=-2;j<=2;j++){
        const a=.68*j+.12*(i%2);
        const plate=shape(parent,gem,plates[(i+Math.abs(j))%3],
          r*Math.sin(a),y+r*Math.cos(a),z,r*.47,.042,.119);
        plate.rotation.set(.34,0,-a,'ZXY');
      }
    }
    for(let i=0;i<6;i++)row(g,.235-.091*i,.216,.201-.013*sq(i-2.5),i);
    const tail=joint(g,'tail',0,.22,-.235);
    for(let i=0;i<6;i++)row(tail,-.063-i*.082,-.021*i,.131-.019*i,i);
    return g;
  }

  // These clearings are already open in the seeded forest. In particular,
  // reserving them during landscape generation leaves nest trees in place.
  function entry(name,habitat,fact,cm,variant,homes,scale,motion,build){
    return {name,habitat,fact,cm,variant,homes,regions:Object.keys(homes),scale,motion,build,nocturnal:true};
  }
  return [
    entry('Common raccoon','Wooded edges','A raccoon feels its way through the dark with sensitive front paws. Look for five long fingers on each print.',
      78,'Black mask',{falls:[-12,-78],woodland:[-57.5,-86.5],wetland:[131.5,-94.5]},1.04,'forage',raccoon),
    entry('Big brown bat','Open flight paths','A bat listens for echoes of its calls. As it closes in on a beetle, the calls speed up into a feeding buzz.',
      13,'Chestnut',{falls:[3,-83],woodland:[-77,-101.5],canyon:[-72,-136.5],meadow:[-11,-156]},.84,'swoop',bat),
    entry('Luna moth','Forest glades','The long tails on its hindwings twist in flight. Their echoes can lure a hunting bat away from the moth’s body.',
      10,'Moon green',{woodland:[-70,-84],meadow:[-3.5,-139.5]},.74,'flutter',luna),
    entry('Desert kangaroo rat','Sandy burrows','It carries seeds back to its burrow in fur-lined cheek pouches. A long, tufted tail helps it balance as it bounds on two feet.',
      33,'Sand and cream',{desert:[-131,-138],canyon:[-58,-162],badlands:[-117.5,-209.5]},.84,'hop',kangarooRat),
    entry('Aardvark','Savanna clearings','An aardvark digs into termite mounds with powerful front claws. It can close its nostrils to keep out the dust.',
      156,'Dusty rose',{savanna:[-121,-85]},1.37,'dig',aardvark),
    entry('White-bellied pangolin','Forest floor','This pangolin grips branches with its long tail. When threatened, it curls up to protect its soft belly behind a shield of scales.',
      85,'Copper scales',{jungle:[58.5,-83.5]},1.08,'curl',pangolin)
  ];
}

function populateNocturnal(scene,shore,encounters){
  species.forEach((entry,id)=>{
    if(!entry.homes)return;
    const {scale,variant,motion}=entry;
    const bat=motion==='swoop',moth=motion==='flutter',hopping=motion==='hop';
    const rate=bat?1.14:moth?.72:hopping?.79:.39;
    const rx=bat?2.42:moth?1.29:hopping?1.12:.95,rz=bat?1.18:moth?.81:rx*.65;
    for(const [site,[x,z]] of Object.entries(entry.homes)){
      const region=inland.find(r=>r.id===site);
      // A flight crossing the bridge must not follow the ground sample as it
      // switches between the deck and riverbed at the edge of each railing.
      const crossesBridge=bat&&Math.abs(x)<footbridge.halfLength+rx&&Math.abs(z-footbridge.z)<footbridge.halfWidth+rz;
      const flightFloor=crossesBridge?deckHeight(0)+.65:null;
      const model=makeAnimal(id),tail=model.getObjectByName('tail'),head=model.getObjectByName('head');
      const left=model.getObjectByName('leftWing'),right=model.getObjectByName('rightWing');
      const feet=model.getObjectByName('forelegs'),phase=x*.39+z*.68;
      model.visible=false;model.scale.setScalar(scale);scene.add(model);
      const a={id,region,x,z,model,scale,variant,size:entry.cm,hidden:false,active:false,
        update(time,dt,player,night){
          // A distant animal still has a trackable position and a time window.
          a.active=!!night;
          model.visible=a.active&&sq(player.x-x)+sq(player.z-z)<36*36;
          a.action='';
          if(!a.active)return;
          // The bat crosses the same clearing twice per figure eight.
          const t=phase+time*rate,b=bat?2*t-Math.PI/2:t;
          const u=x+rx*Math.sin(t),v=z+rz*Math.cos(b);
          if(!model.visible){a.x=u;a.z=v;return}
          const drift=reactionOffset(a,x-player.x,z-player.z,dt,.55);
          const dx=u+drift.x-a.x,dz=v+drift.z-a.z;
          const step=Math.min(1,dt*(bat?3.7:1.3)/Math.max(.001,Math.hypot(dx,dz)));
          const nx=a.x+step*dx,nz=a.z+step*dz;
          if(bat||moth||!blockedTerrain(nx,nz)&&!treeAt(nx,nz)&&!wonders.blocked(nx,nz,.1)&&shore.height(nx,nz)>shore.water(nx,nz)){
            a.x=nx;a.z=nz;
          }
          const alarm=observingQuietly()?0:
            smooth(a.startle+1.75,a.startle*.6,Math.hypot(player.x-a.x,player.z-a.z));
          const alert=a.alarm=mix(a.alarm||0,alarm,1-Math.exp(-dt*3));
          const yaw=bat?Math.atan2(rx*Math.cos(t),-2*rz*Math.sin(b)):Math.atan2(dx,dz);
          let lift=.015,pitch=0,bank=0;
          if(bat||moth){
            const dive=Math.max(0,Math.sin(2*t))**3;
            const flap=Math.sin(time*(bat?18:9)+phase);
            left.rotation.z=bat?-.67*flap:-.73-.69*flap;
            right.rotation.z=-left.rotation.z;
            lift=bat?2.12-.99*dive+.26*alert:1.08+.31*Math.sin(3*t)+.38*alert;
            bank=(bat?.48:.23)*Math.sin(t);
            pitch=bat?.32*Math.cos(2*t):-.14;
            if(bat&&dive>.54)a.action='Swooping';
            if(moth&&flap>.63)a.action='Fluttering';
          }else if(motion==='forage'){
            const sniff=(1-alert)*Math.max(0,Math.sin(3*t));
            head.rotation.set(.86*sniff-.18*alert,.42*Math.sin(4*t),0);
            tail.rotation.y=.32*Math.sin(3*t);
            lift+=.033*Math.abs(Math.sin(10*t));
            if(sniff>.58)a.action='Sniffing';
          }else if(hopping){
            const hop=Math.max(0,Math.sin(9*t));
            lift+=hop*(.31+.21*alert);
            tail.rotation.set(.38*hop,.27*Math.sin(3*t),0);
            pitch=-.21*hop*Math.cos(9*t);
            if(hop>.58)a.action='Bounding';
          }else if(motion==='dig'){
            const dig=(1-alert)*smooth(-.33,.34,Math.sin(2*t));
            head.rotation.x=dig*(.44+.076*Math.cos(time*9));
            feet.rotation.x=dig*.58*Math.sin(time*9);
            tail.rotation.y=.27*Math.sin(3*t);
            if(dig>.61)a.action='Digging';
          }else{
            head.rotation.x=.91*alert;
            tail.rotation.set(2.52*alert,.33*Math.sin(4*t)*(1-alert),0);
            model.scale.set(scale,scale*(1+.16*alert),scale*(1-.23*alert));
            if(alert>.6)a.action='Tucking in';
          }
          model.position.set(a.x,(flightFloor??shore.height(a.x,a.z))+lift,a.z);
          turnAnimal(model,yaw,dt,bat?5.5:2.6);
          model.rotation.set(pitch,model.rotation.y,bank,'YXZ');
        }};
      encounters.push(a);
    }
  });
}
