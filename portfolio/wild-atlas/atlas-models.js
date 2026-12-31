// The fauna batcher keeps these named pivots for walking, wing and tail motion.
const atlasBead=new THREE.SphereGeometry(1,9,7);
const atlasTip=new THREE.ConeGeometry(1,1,7);
function atlasModel(form,coat,accent){
  const g=group(),sides=[-1,1],ink=0x211d30,white=0xfff9e6,cream=0xffe3b4,gold=0xffac24;
  const is=(...forms)=>forms.includes(form);
  const dot=(p,c,x,y,z,w,h=w,d=w)=>shape(p,atlasBead,c,x,y,z,w,h,d);
  const pivot=(p,name,...xyz)=>{const joint=group(p,...xyz);joint.name=name;return joint};
  const wing=(s,y,z,x)=>pivot(g,s<0?'leftWing':'rightWing',s*x,y,z);
  function point(p,color,a,b,r){
    const v=new THREE.Vector3(...a),axis=new THREE.Vector3(...b).sub(v);
    const m=shape(p,atlasTip,color,...v.addScaledVector(axis,.5).toArray(),r,axis.length(),r);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  }
  function eye(p,x,y,z,r){
    dot(p,ink,x,y,z,r,r*1.12,r);
    dot(p,white,x+r*.23,y+r*.46,z+r*.77,r*.3);
  }
  if(is('leather','sunflower')){
    const arms=is('leather')?5:19;
    dot(g,coat,0,.07,0,.23,.105,.23);
    for(let i=0;i<arms;i++){
      const ray=group(g);
      ray.rotation.y=i*2*Math.PI/arms;
      const r=arms===5?.14:.055;
      for(let j=0;j<5;j++){
        const u=.025*Math.sin(i+j*.9),z=.15+.073*j,k=1-.14*j;
        dot(ray,coat,u,.056*k,z,r*k,.084*k,.096*k);
        dot(ray,accent,u,.13*k,z,.03*k,.022,.037*k);
      }
    }
    return g;
  }
  if(is('lined','sally')){
    dot(g,coat,0,.16,0,.26,.117,.205);
    for(let j=-2;j<=2;j++)dot(g,accent,0,.276-.011*j*j,j*.068,.165,.009,.012);
    for(const s of sides){
      eye(g,s*.118,.229,.16,.043);
      for(let i=0;i<4;i++){
        const z=.12-i*.087,knee=[s*(.4-.013*i),.184,z*1.95];
        limb(g,coat,[s*.13,.14,z],knee,.035);
        point(g,i%2?accent:coat,knee,[s*.512,0,z*2.6],.049);
      }
      limb(g,accent,[s*.19,.11,.1],[s*.32,.21,.28],.045);
      dot(g,coat,s*.32,.21,.31,.093,.081,.09);
      for(const k of sides)point(g,cream,[s*.32,.21+k*.043,.35],[s*.29,.21+k*.055,.459],.034);
    }
    return g;
  }
  if(is('morpho','buckeye','brimstone','swallowtail','peacockWing')){
    dot(g,ink,0,0,0,.038,.043,.194);
    for(const s of sides){
      limb(g,ink,[0,0,.13],[s*.096,.065,.264],.009);
      const w=wing(s,0,0,.02);
      for(const k of sides){
        const r=k>0?.262:.192,x=s*(r-.012),z=k*.135;
        dot(w,ink,x,0,z,r,.027,.184).rotation.y=-s*k*.51;
        dot(w,coat,x,.004,z,r*.9,.03,.156).rotation.y=-s*k*.51;
        if(is('buckeye','peacockWing')){
          dot(w,cream,x*1.27,.031,z,.079,.009,.073);
          dot(w,ink,x*1.27,.04,z,.06,.008,.057);
          dot(w,accent,x*1.27,.047,z,.033,.007,.033);
        }else if(is('swallowtail')){
          for(let i=0;i<3;i++)dot(w,ink,x*(.75+.34*i),.032,z,.018,.006,.092-i*.019);
          if(k<0){
            point(w,ink,[x,0,z],[x*1.42,0,-.4],.039);
            dot(w,accent,x,.04,z-.06,.044,.007,.052);
          }
        }else dot(w,accent,x,.034,z,.027,.006,.036);
      }
    }
    return g;
  }
  if(is('tang','angel','threadfin','blacktip','cardinalfish','mandarin')){
    const shark=is('blacktip'),slim=is('mandarin','blacktip'),h=slim?.117:is('cardinalfish')?.158:.244;
    const d=shark?.57:.36;
    dot(g,coat,0,0,0,.113,h,d);
    const tail=pivot(g,'tail',0,0,-d*.76);
    dot(tail,coat,0,0,-.064,.061,.068,.14);
    for(const s of sides){
      eye(g,s*.081,h*.28,d*.65,.029);
      const long=shark&&s===1?.34:.166;
      point(tail,is('tang')?coat:accent,[0,0,-.09],[0,s*long,-.323],.071);
      dot(g,shark?coat:accent,s*.113,-h*.13,.037,.034,.048,.139).rotation.y=-s*.65;
      if(shark){
        point(g,coat,[s*.069,-.04,.107],[s*.313,-.089,-.117],.064);
        point(g,accent,[s*.22,-.075,-.041],[s*.327,-.09,-.133],.027);
        for(let i=0;i<4;i++)dot(g,0x475765,s*.105,.002,.18-.024*i,.005,.034,.005);
      }else if(is('angel','cardinalfish')){
        const count=is('angel')?7:3;
        for(let j=0;j<count;j++){
          const t=(j/(count-1)-.5)*1.24,k=Math.sqrt(1-t*t);
          const stripe=dot(g,accent,s*.103*k,0,t*d,.018,h*k,.035);
          stripe.rotation.x=.13;
          for(let i=-1;i<=1;i++)dot(g,white,s*(.122-.014*i*i)*k,h*i*.48*k,t*d,.011);
        }
      }else if(is('threadfin')){
        dot(g,ink,s*.082,.028,.218,.025,.16,.036).rotation.x=-.2;
        dot(g,ink,s*.084,.126,-.13,.022,.052,.044);
        for(let i=-1;i<=1;i++)dot(g,0xd9b57f,s*.109,-.036,i*.067,.009,.099,.009).rotation.x=.62;
      }else if(is('mandarin')){
        for(let i=-3;i<=3;i++){
          const x=s*(.108-.005*i*i),y=.041*Math.sin(i*2),z=i*.071;
          dot(g,accent,x,y,z,.024,.053,.052);
          dot(g,0x206dff,x+s*.016,y,z,.016,.03,.029);
        }
      }else dot(g,white,s*.055,0,-.285,.018,.016,.05);
    }
    if(shark){
      dot(g,white,0,-.059,.06,.097,.068,.471);
      point(g,coat,[0,.07,0],[0,.277,-.107],.095);
      point(g,accent,[0,.21,-.073],[0,.293,-.114],.034);
    }else{
      dot(g,accent,0,h*.74,-.09,.027,h*.44,.223);
      if(is('threadfin','cardinalfish'))point(g,accent,[0,h,-.06],[0,h+.146,-.425],.028);
      if(is('tang','threadfin'))dot(g,coat,0,-.038,.333,.048,.051,.07);
    }
    return g;
  }
  if(is('cardinal','jay','robin','roller','peacock','puffin','loon','spoonbill','stilt','avocet')){
    const wader=is('spoonbill','avocet','stilt'),long=wader||is('peacock','loon');
    const y=wader?.56:.283,hy=y+(long?.36:.218);
    const chest=is('robin','roller')?accent:is('peacock','cardinal')?coat:white;
    dot(g,coat,0,y,-.04,.177,.178,.289);
    dot(g,chest,0,y-.028,.061,.16,.155,.219);
    if(long)limb(g,coat,[0,y,.129],[0,hy,.194],.081);
    const head=group(g,0,hy,.18);
    dot(head,is('avocet')?accent:coat,0,0,0,.14,.14,.139);
    const bill=is('cardinal','puffin')?0xff6920:is('spoonbill')?0x635455:ink;
    point(head,bill,[0,-.016,.098],[0,is('avocet')?.073:-.021,wader?.52:.274],is('puffin')?.101:wader?.035:.057);
    if(is('spoonbill'))dot(head,bill,0,-.021,.491,.072,.018,.085);
    if(is('cardinal','jay'))point(head,coat,[0,.08,-.013],[0,.246,-.117],.089);
    if(is('peacock'))for(let j=-1;j<=1;j++)limb(head,accent,[0,.117,0],[j*.061,.241,-.05],.016);
    for(const s of sides){
      if(is('puffin','jay','cardinal','stilt'))dot(head,is('cardinal')?ink:white,s*.085,-.009,.071,.059,.084,.074);
      eye(head,s*.1,.023,.097,.024);
      const leg=is('stilt')?accent:wader?0xa3806a:gold;
      limb(g,leg,[s*.067,y-.078,0],[s*.067,.019,-.011],wader?.014:.022);
      dot(g,leg,s*.067,.021,.035,.042,.02,.081);
      const w=wing(s,y+.084,0,.146);
      dot(w,is('spoonbill')?accent:coat,s*.052,-.093,-.046,.068,.135,.236);
      for(let i=0;i<4;i++){
        dot(w,is('avocet','jay','roller')?ink:coat,s*.069,-.092-i*.03,-.229+i*.04,.042,.052,.17);
        if(is('jay','loon'))dot(w,white,s*.116,-.03-i*.047,-.093,.012,.012,.07);
      }
    }
    const t=pivot(g,'tail',0,y,-.217);
    if(is('peacock')){
      for(let j=-5;j<=5;j++){
        const feather=group(t);feather.rotation.z=j*.209;
        dot(feather,accent,0,.46,-.26,.124,.604,.085).rotation.x=-.37;
        dot(feather,gold,0,.833,-.327,.069,.086,.019);
        dot(feather,coat,0,.84,-.307,.043,.061,.017);
      }
    }else dot(t,is('roller')?0x244bb9:coat,0,.019,-.107,.105,.047,is('roller','jay')?.319:.151);
    return g;
  }

  // Mix body profiles, ear shapes, coat markings and antlers independently.
  const small=is('squirrel','chipmunk','pika','hare'),stocky=is('bison','yak','muskox','boar','capybara');
  const deer=is('moose','reindeer','ibex','goat','oryx','gazelle');
  const tall=deer||is('maned'),cat=is('lion','cheetah','leopard','lynx','jaguar');
  const y=tall?.445:small?.19:is('otter','badger')?.183:stocky?.32:.319;
  const w=stocky?.222:.151,h=stocky?.222:small?.144:.155,d=small?.217:.345;
  const hy=y+(deer?.22:stocky?.069:small?.119:.129),hz=d+.06;
  dot(g,coat,0,y,0,w,h,d+.024);
  dot(g,cream,0,y-h*.56,0,w*.77,h*.52,d*.77);
  for(const s of sides)for(const end of sides){
    const leg=pivot(g,(end>0?'front':'back')+(s>0?'Right':'Left'),s*w*.64,y,end*d*.61);
    const r=stocky?.063:small?.035:.042;
    limb(leg,is('maned','badger')?accent:coat,[0,0,0],[0,-y+.032,0],r);
    dot(leg,deer||stocky?ink:coat,0,-y+.036,.015,r*1.24,.039,r*1.48);
    if(small&&end<0)dot(leg,coat,0,-.026,0,.092,.121,.118);
  }
  const head=pivot(g,'head',0,hy,hz);
  if(deer)limb(g,coat,[0,y,.16],[0,hy,.37],.123);
  if(is('lion'))dot(g,accent,0,hy-.028,hz-.081,.257,.272,.185);
  if(is('bison','boar','maned'))dot(g,accent,0,y+.1,.125,w*1.05,h*1.07,.232);
  if(is('wolf','chipmunk','badger'))dot(g,accent,0,y+.067,0,w*.79,.103,d*.95);
  const face=is('badger','oryx','gazelle')?white:coat;
  dot(head,face,0,0,0,.163,.151,.154);
  const nose=cat||small?.147:.21;
  dot(head,is('moose','capybara','boar')?accent:cream,0,-.052,nose*.71,.113,.074,nose*.58);
  dot(head,ink,0,-.034,nose*1.27,.044,.03,.028);
  if(is('goat','moose','reindeer'))point(head,is('reindeer')?white:coat,[0,-.07,0],[0,-.321,-.032],.092);
  for(const s of sides){
    if(is('badger','oryx','gazelle','cheetah'))dot(head,ink,s*.082,0,.11,.039,.118,.042).rotation.z=-s*.29;
    eye(head,s*.093,.027,.13,.025);
    if(is('wolf','lynx','maned','squirrel')){
      point(head,coat,[s*.096,.08,0],[s*.143,.254,0],.074);
      if(is('lynx','squirrel'))point(head,accent,[s*.137,.207,0],[s*.148,.301,0],.026);
    }else{
      const r=is('painted')?.102:.061;
      dot(head,is('hare','painted')?accent:coat,s*.118,is('hare')?.225:.118,0,r,is('hare')?.216:r,.044).rotation.z=-s*.31;
      if(is('hare'))dot(head,coat,s*.112,.208,.016,.051,.175,.039).rotation.z=-s*.31;
    }
    if(is('cheetah','jaguar','leopard','lynx','painted')){
      for(let i=0;i<12;i++){
        const z=(i%4-1.5)*.127+.018*Math.sin(i),v=(Math.floor(i/4)-1)*.085;
        const x=s*w*Math.sqrt(1-(z/(d+.024))**2-(v/h)**2);
        const r=is('painted')?.078:is('leopard','jaguar')?.044:.024;
        dot(g,is('painted')&&i%3?white:accent,x,y+v,z,.014,r,r);
        if(is('leopard','jaguar'))dot(g,coat,x+s*.011,y+v,z,.007,.022,.025);
      }
    }
    if(is('chipmunk','gazelle','oryx'))dot(g,is('chipmunk')?white:ink,s*w*.92,y+.028,0,.021,.025,d*.78);
    if(is('yak','muskox'))for(let j=-3;j<=3;j++)
      point(g,coat,[s*.146,y+.046,.083*j],[s*.183,.042,.083*j],.092);
    if(is('boar'))point(head,cream,[s*.099,-.104,.146],[s*.163,.03,.214],.033);
    if(is('moose','reindeer')){
      limb(head,accent,[s*.071,.103,0],[s*.257,.235,-.081],.029);
      if(is('moose'))dot(head,accent,s*.264,.249,-.06,.153,.081,.094).rotation.z=s*.43;
      for(let j=0;j<4;j++){
        const x=s*(.141+.071*j),v=.204+.03*j;
        if(j)limb(head,accent,[x-s*.071,v-.03,-.061],[x,v,-.061],.021);
        point(head,accent,[x,v,-.061],[x+s*.062,v+.13+.04*Math.sin(j),.015],.022);
      }
    }else if(is('bison','yak','muskox')){
      const bend=[s*.238,is('muskox')?-.092:.092,0];
      limb(head,cream,[s*.06,.123,0],bend,.04);
      point(head,cream,bend,[s*.304,is('muskox')?.03:.244,.062],.042);
    }else if(deer){
      const length=is('oryx')?.68:is('ibex')?.46:is('gazelle')?.32:.22;
      point(head,accent,[s*.067,.081,0],[s*.133,.1+length,-length*(is('ibex')?1.1:.46)],.042);
    }
  }
  if(!is('pika','capybara')){
    const t=pivot(g,'tail',0,y+.024,-d*.84);
    if(is('squirrel','chipmunk')){
      dot(t,accent,0,.148,-.09,.101,.227,.102).rotation.x=-.41;
      dot(t,coat,0,.31,-.032,.098,.102,.173);
    }else if(is('hare','lynx'))dot(t,is('hare')?white:ink,0,0,-.084,.083);
    else if(cat){
      const r=is('leopard')?.066:.032;
      limb(t,coat,[0,0,0],[0,-.113,-.302],r);
      limb(t,coat,[0,-.113,-.302],[0,.051,-.482],r);
      dot(t,accent,0,.054,-.483,r+.018);
    }else if(is('otter'))point(t,coat,[0,0,0],[0,-.118,-.532],.096);
    else if(is('wolf','maned','painted')){
      dot(t,coat,0,-.073,-.162,.067,.088,.226).rotation.x=-.44;
      dot(t,white,0,-.151,-.324,.054,.053,.083).rotation.x=-.44;
    }else dot(t,accent,0,-.079,-.104,.043,.123,.048).rotation.x=.37;
  }
  return g;
}
