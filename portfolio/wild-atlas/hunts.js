// Short, local excursions by the actual field-guide subjects. Prey and spray
// are scenery, never encounters, family members or population changes.
function createHunts(scene,shore){
  const hunters=[],random=randomSource(7381),pi=Math.PI;
  const distance=p=>Math.hypot(player.x-p.x,player.z-p.z);
  const turn=(from,to,k)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*k;
  const point=(x,y,z)=>new THREE.Vector3(x,y,z);
  for(const a of encounters){
    const name=species[a.id].name;
    const eagle=name==='Bald eagle'&&a.region===homeBase&&!!a.familyBodies;
    if(eagle||name==='Red fox')hunters.push({a,eagle,wait:eagle?3:13});
  }

  // Wildlife has already positioned the marker. Move it by the same delta
  // as the adult so photos, map coordinates and the glint stay together.
  function move(a,p,action){
    const old=a.model.position;
    if(a.star.visible)a.star.position.sub(old).add(p);
    old.copy(p);a.x=p.x;a.z=p.z;a.action=action;
  }
  function fishing(a){
    const bird=a.model,home=bird.position.clone(),nest=a.familyBodies[0].position;
    const left=bird.getObjectByName('leftWing'),right=bird.getObjectByName('rightWing');
    const level=shore.water(0,-89),strike=point(.65,level+.048,-88.85);
    // Equal heights either side of the strike give a level tangent right
    // at the surface. Climb above the nest before crossing the eaglets.
    const path=new THREE.CatmullRomCurve3([
      home,point(home.x+1,home.y+1.45,home.z+.7),point(-1.65,level+1.25,-88.5),
      strike,point(2.95,level+1.25,-89.2),point(3.55,home.y+.46,-90.8),
      point(.35,home.y+1.4,-91.6),point(home.x+1.12,home.y+1.48,home.z-.68),home
    ],false,'catmullrom');
    const props=group(scene),fish=group(props),tail=group(fish,0,0,-.29);
    props.name='Fern Falls fishing';
    oval(fish,0x399c9f,0,0,0,.101,.132,.356);
    oval(fish,0xffe1a9,0,-.045,.014,.104,.081,.312);
    for(const s of [-1,1]){
      oval(fish,0xf58a55,s*.094,0,.01,.012,.023,.214);
      oval(fish,0x18253a,s*.065,.032,.24,.023,.025,.023);
      shape(tail,gem,0xf99750,0,s*.066,-.072,.031,.058,.136).rotation.x=s*.62;
    }
    const splash=group(props,strike.x,level,strike.z);
    for(let i=0;i<13;i++)shape(splash,gem,i%2?0xbaffff:0xffffff,0,0,0,.04,.07,.04);
    const p=point(0,0,0),direction=p.clone();
    let t=0,scared=false,caught=false,sprayAge=2,lift=0;
    function tick(dt,alert){
      if(!observingQuietly()&&(alert||distance(nest)<3.5||distance(home)<3.5))scared=true;
      if(scared&&t<1.3)return false;
      t+=dt*(1+.18*lift);
      const q=clamp((t-1.3)/.79,0,8),flight=smooth(0,.64,q)*smooth(8,7.27,q);
      const open=smooth(.57,1.45,t)*smooth(8,7.44,q);
      const dip=smooth(2,3,q)*smooth(4,3,q);
      if(q<8){
        path.getPoint(q/8,p);path.getTangent(q/8,direction);
        // Break off a dive if an observer enters the flight path.
        if(scared)lift=Math.min(1,lift+dt*1.6);
        p.y+=2.6*smooth(0,1,lift)*dip;
        const yaw=Math.atan2(direction.x,direction.z),bank=.31*smooth(4,5,q)*smooth(7,5.6,q);
        const pitch=-.49*direction.y*flight+.23*(1-flight)*open;
        bird.rotation.set(mix(bird.rotation.x,pitch,open),turn(bird.rotation.y,yaw,open),bank,'YXZ');
        const flap=(.13+.54*Math.sin(11*t))*(1-dip)+.44*dip;
        for(const [wing,s] of [[left,-1],[right,1]]){
          wing.rotation.set(0,mix(wing.rotation.y,0,open),mix(wing.rotation.z,s*flap,open),'YXZ');
        }
        move(a,p,scared?'Returning to guard':q===0?'Watching for fish':q<3?'Swooping for a fish':'Carrying a fish');
      }else{
        move(a,home,scared?'Guarding the nest':'Feeding eaglets');
        if(scared||t>9.45)return false;
        const feed=Math.sin((t-7.62)*pi/1.83)**2;
        bird.rotation.x=mix(bird.rotation.x,.45,feed);
        for(const chick of a.familyBodies.slice(1))chick.rotation.x-=.18*feed;
      }
      const handoff=smooth(7.4,8,q);
      if(q>=3&&!caught&&!scared){
        caught=true;sprayAge=0;
        sea.ripple(strike.x,strike.z,time);
      }
      fish.visible=caught||q<3&&!scared;
      if(caught){
        // The bird's origin is between the toes, not at its body center.
        fish.position.set(0,-.084*a.scale,.03*a.scale).applyQuaternion(bird.quaternion).add(bird.position);
        fish.position.lerp(point(nest.x-.24,nest.y+.29,nest.z+.34),handoff);
        fish.rotation.set(.06*Math.sin(t*16),turn(bird.rotation.y-pi/2,pi/2,handoff),0,'YXZ');
        fish.scale.setScalar(1-smooth(7.94,9.35,t));
      }else{
        const u=clamp(t/3.67),leap=Math.max(0,Math.sin(2*pi*u-.86));
        fish.position.set(strike.x-.46*(1-u),level-.065-.28*(1-smooth(0,.31,u))+.35*leap,
          strike.z-2.72*(1-u));
        fish.rotation.set(-.52*leap*Math.cos(2*pi*u-.86),.16+.12*Math.sin(t*7),0,'YXZ');
      }
      tail.rotation.y=.52*Math.sin(21*t);
      splash.visible=sprayAge<.78;
      if(splash.visible)splash.children.forEach((drop,i)=>{
        const age=clamp(sprayAge/(.47+.025*i)),r=age*(.55+.21*(i%4));
        drop.position.set(r*Math.sin(i*2.4),age*(1-age)*(1.8+.53*(i%5)),r*Math.cos(i*2.4));
        drop.visible=age<1;
      });
      sprayAge+=dt;
      return true;
    }
    return {props,tick,stop(){move(a,home,a.action)}};
  }

  // Check a complete out-and-back lane, including the rabbit's sideways cut.
  // Never run through a trunk, stall, bridge railing or the plunge pool.
  function lane(home){
    for(let i=0;i<18;i++){
      const yaw=.38+i*2.4,s=Math.sin(yaw),c=Math.cos(yaw);
      function at(d){
        const bend=.59*smooth(2,3.6,d)*smooth(5,3.6,d);
        const x=home.x+d*s+bend*c,z=home.z+d*c-bend*s;
        return point(x,shore.height(x,z),z);
      }
      let prev=home;
      for(let j=1;j<=31;j++){
        const p=at(j*.2),{x,y,z}=p;
        if(distance(p)<2.5||blockedTerrain(x,z,.43)||treeAt(x,z,.4)||inGarden(x,z,.4)||
          Math.abs(x)<footbridge.halfLength+.48&&Math.abs(z-footbridge.z)<footbridge.halfWidth+.46||
          rocksAt(x,z)?.some(b=>sq(x-b.x)+sq(z-b.z)<sq(b.r+.39))||
          y<shore.water(x,z)+.16||Math.abs(y-prev.y)>.118)break;
        if(j===31)return {at,yaw};
        prev=p;
      }
    }
  }
  function chase(a){
    const fox=a.model,home=fox.position.clone(),route=lane(home);
    if(!route)return;
    const {at,yaw}=route,initial=fox.rotation.y,tail=fox.getObjectByName('tail');
    const kits=(a.familyBodies||[]).map(body=>({body,p:body.position.clone()}));
    function heading(d){
      const delta=at(d+.1).sub(at(d-.1));
      return Math.atan2(delta.x,delta.z);
    }
    const props=group(scene),rabbit=makeAnimal(species.findIndex(s=>s.name==='Desert cottontail'));
    props.name='Cottontail run';props.add(rabbit);
    const burrow=group(props);
    burrow.position.copy(at(6.2));
    oval(burrow,0x624431,0,.015,0,.44,.094,.4);
    oval(burrow,0x312632,0,.07,0,.31,.061,.29);
    burrow.rotation.y=yaw;
    for(let i=-2;i<=2;i++)oval(burrow,i%2?0x789840:0x527b39,i*.17,.19,.28,.108,.34,.12).rotation.z=-i*.31;
    let t=0;
    function tick(dt,alert){
      t+=dt;
      if(t>=7.9||!observingQuietly()&&(alert||kits.some(k=>distance(k.p)<3.5)||distance(rabbit.position)<1.4))return false;
      const out=clamp((t-.25)/1.94),dash=clamp((t-3.04)/1.68);
      const running=out>0&&out<1||dash>0&&dash<1;
      const r=6.2-4.05*out+4.05*dash;
      const hop=running?Math.abs(Math.sin(pi*(out*4+dash*3))):0;
      rabbit.visible=t<4.73;
      rabbit.position.copy(at(r));rabbit.position.y+=.026+.33*hop;
      rabbit.rotation.set(-.17*hop,heading(r)+pi*(1-smooth(2.53,3.05,t)),0,'YXZ');
      rabbit.scale.setScalar(.8*smooth(.21,.53,t)*smooth(4.73,4.46,t));
      burrow.scale.setScalar(smooth(0,.32,t)*smooth(7.85,6.84,t));

      const stalk=smooth(1.18,2.93,t),run=clamp((t-3.19)/1.37),back=clamp((t-5.37)/2.48);
      const d=(.79*stalk+3.58*run)*(1-back),p=at(d);
      const step=Math.abs(Math.sin(pi*(run*3+back*5)));
      const sneak=smooth(1,2.42,t)*smooth(3.43,3,t);
      const reverse=pi*smooth(4.77,5.4,t);
      const angle=heading(d)+reverse;
      const slope=Math.atan((at(d-.1).y-at(d+.1).y)*5)*Math.cos(reverse);
      p.y+=.021+step*(back?.084:.17);
      fox.rotation.set(slope+.08*sneak-.095*step,turn(initial,angle,smooth(.18,1.34,t)),0,'YXZ');
      fox.scale.set(a.scale,a.scale*(1-.19*sneak),a.scale);
      tail.rotation.y=.38*Math.sin(t*8);
      move(a,p,t<3.19?'Stalking a rabbit':t<4.72?'Chasing a rabbit':'Returning from the chase');
      // Let the kits watch from cover, then hand them back to family AI.
      for(const {body,p} of kits){
        if(t<1.6){p.copy(body.position);continue}
        body.position.copy(p);
        body.rotation.y=turn(body.rotation.y,Math.atan2(a.x-p.x,a.z-p.z),smooth(1.6,2.2,t));
        body.scale.y=body.scale.x*(1-.23*smooth(1,3,t)*smooth(7.9,6,t));
      }
      return true;
    }
    return {props,tick,stop(){if(!fox.visible)move(a,home,'')}};
  }

  function update(dt){
    for(const h of hunters){
      const {a,eagle}=h;
      const ready=a.model.visible&&!a.injured&&!a.inCare&&!a.hidden&&!voyage&&available(a);
      const alert=!observingQuietly()&&(distance(a)<Math.max(eagle?2:3.6,a.startle||0)||/^Guarding/.test(a.action));
      if(!h.hunt){
        if(!ready||alert||distance(a)>18)continue;
        h.wait-=dt;
        if(h.wait>0)continue;
        h.hunt=eagle?fishing(a):chase(a);
        if(!h.hunt){h.wait=2;continue}
      }
      if(ready&&h.hunt.tick(dt,alert))continue;
      h.hunt.stop();
      h.hunt.props.removeFromParent();
      h.hunt=null;h.wait=24+random()*19;
    }
  }
  return {update};
}
