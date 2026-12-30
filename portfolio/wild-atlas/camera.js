// Project foreground fragments onto the subject's depth plane. A soft
// dithered opening keeps the depth buffer usable for water and shadows.
const sightline={value:new THREE.Vector3()};
const fadeSightline=`
  float ahead=subject.z-vViewPosition.z;
  if(ahead>.1){
    float d=length(vViewPosition.xy*(subject.z/vViewPosition.z)-subject.xy);
    float fade=(1.-smoothstep(.5,1.42,d))*smoothstep(.1,.85,ahead);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(grain<fade*.96)discard;
  }`;
function fadeForeground(shader){
  shader.uniforms.subject=sightline;
  shader.fragmentShader='uniform vec3 subject;\n'+shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+fadeSightline);
}

// Angles are measured from the south side of the map, looking north.
// Keeping a single heading for the camera, steering and map avoids drift.
function createTrailCamera(canvas,camera,player,focus,shore,tap){
  const rad=Math.PI/180,normalZoom=.79,normalPitch=35;
  let heading=0,tilt=normalPitch,zoom=normalZoom;
  let pitch=normalPitch,span=0,speed=0,age=0;
  const previous=player.clone(),lead=new THREE.Vector2(),target=new THREE.Vector3();
  const velocity=new THREE.Vector3(),axis=new THREE.Vector3();
  const view={
    yaw:0,sin:0,cos:1,width:0,height:0,
    corners:Array.from({length:4},()=>new THREE.Vector3()),
    update,reset,pick,scaleAt,magnify
  };
  view.eye=createEyeView(view);
  function reset(){
    if(view.eye.enabled())return view.eye.reset();
    heading=view.yaw-Math.atan2(view.sin,view.cos);
    tilt=normalPitch;zoom=normalZoom;
  }
  function magnify(factor){
    if(cabin.indoors)return;
    if(lens){
      lens.manualZoom=true;
      lens.zoom=lens.mode==='camera'?clamp(lens.zoom*factor,concealed?.55:1,12):clamp(lens.zoom*factor,.55,7);
    }
    else if(view.eye.enabled())return;
    else zoom=clamp(zoom*factor,.55,1.95);
  }
  function rotate(dx,dy){
    if(cabin.indoors)return;
    if(view.eye.enabled())return view.eye.turn(dx,dy);
    heading-=dx*.006;
    tilt=clamp(tilt+dy*.14,27,58);
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    magnify(Math.exp(-e.deltaY*.0012));
  },{passive:false});
  // Defer touch walking until release so adding a second finger never
  // sends the explorer to the first contact point.
  const fingers=new Map();
  let drag=null,gesture=false,press=null;
  canvas.addEventListener('pointerdown',e=>{
    if(journal.open||!$('loading').hidden)return;
    if(e.pointerType==='touch'){
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,e);
      if(fingers.size===1)press=e;
      if(fingers.size>1)gesture=true;
    }else if(e.button===2||e.button===0&&view.eye.enabled()){
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      drag=press=e;gesture=e.button===2;canvas.style.cursor='grabbing';
    }else if(e.button===0)tap(e);
  });
  canvas.addEventListener('pointermove',e=>{
    if(press&&press.pointerId===e.pointerId&&Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY)>4)gesture=true;
    if(drag?.pointerId===e.pointerId){
      if(gesture)rotate(e.clientX-drag.clientX,e.clientY-drag.clientY);
      drag=e;
    }
    const last=fingers.get(e.pointerId);
    if(!last)return;
    if(fingers.size===2){
      const other=[...fingers.values()].find(p=>p.pointerId!==e.pointerId);
      const distance=p=>Math.max(20,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      magnify(distance(e)/distance(last));
      rotate((e.clientX-last.clientX)/2,(e.clientY-last.clientY)/2);
    }else if(gesture&&fingers.size===1&&view.eye.enabled())rotate(e.clientX-last.clientX,e.clientY-last.clientY);
    fingers.set(e.pointerId,e);
  });
  function release(e){
    if(drag?.pointerId===e.pointerId){
      if(!gesture&&e.type==='pointerup')tap(e);
      drag=press=null;gesture=false;canvas.style.cursor='';
    }
    if(!fingers.delete(e.pointerId))return;
    if(!gesture&&e.type==='pointerup')tap(e);
    if(!fingers.size){gesture=false;press=null}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  addEventListener('blur',()=>{drag=press=null;gesture=false;fingers.clear();canvas.style.cursor=''});
  addEventListener('keydown',e=>{
    if(cabin.indoors||garden?.placing||journal.open||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key.toLowerCase()==='r')reset();
    if(e.key==='['||e.key===']'){
      const sign=e.key==='['?-1:1;
      if(view.eye.enabled())view.eye.turn(-sign*60,0);else heading+=sign*rad*15;
    }
    if(lens?.mode==='camera'&&['+','=','-'].includes(e.key))magnify(e.key==='-'?.8:1.25);
  });

  // Exact critically damped spring, stable even when a frame takes longer.
  function follow(dt,rate){
    const decay=Math.exp(-rate*dt);
    for(const key of ['x','y','z']){
      const delta=focus[key]-target[key],v=velocity[key]+rate*delta;
      focus[key]=target[key]+(delta+v*dt)*decay;
      velocity[key]=(velocity[key]-rate*v*dt)*decay;
    }
  }
  function update(dt){
    const dx=player.x-previous.x,dz=player.z-previous.z;
    previous.copy(player);
    const distance=Math.hypot(dx,dz),first=view.eye.enabled();
    const snap=(!first&&view.eye.exit())||!age||distance>12;
    age+=dt;
    const afloat=aboard()||!!voyage,dive=swim.blend;
    const speedNow=distance>1.6?0:Math.min(distance/Math.max(.001,dt),11);
    const ease=rate=>snap?1:1-Math.exp(-dt*rate);
    speed=mix(speed,speedNow,ease(4.4));
    if(first)return view.eye.update(dt,speed);
    view.yaw=mix(view.yaw,heading,ease(18));
    const s=view.sin=Math.sin(view.yaw),c=view.cos=Math.cos(view.yaw);
    // Lift over the roof as the explorer comes out of the rear door.
    const yard=lens?0:smooth(8,5.6,Math.abs(player.x-gardenSite.x))*
      smooth(6.9,5,Math.abs(player.z-gardenSite.z));
    const falls=lens?0:smooth(22,7,Math.hypot(player.x,player.z+88))*smooth(-99,-92,player.z)*smooth(-.9,.4,c);
    const summit=lens?0:smooth(14,25,player.y);
    const crater=lens?0:smooth(18,6,peakDistance(player.x,player.z));
    const aspect=innerWidth/innerHeight;
    // Leave both the falls and the cabin door in frame on portrait screens.
    const portrait=smooth(.84,.5,aspect);
    const inspect=!lens&&near&&!afloat&&!jump?1-smooth(.25,2.6,speed):0;
    const wide=1+.14*smooth(4.3,9,speed)+.11*Number(afloat)+.14*summit+(.07+.22*portrait)*falls-.105*inspect;
    const base=Math.max(12,14.6*aspect);
    const desired=lens?base/lens.zoom:Math.min(base,26*normalZoom*aspect)*wide/(zoom*(1+.36*dive));
    const air=exploration.mode==='balloon',tower=exploration.mode==='tower';
    const building=garden?.placing,glasshouse=!lens&&!building&&garden?.interior;
    const goalSpan=building?Math.max(15,16*aspect)*clamp(1/zoom,.9,1.35):
      glasshouse?Math.max(2*glasshouse.w+1.2,(2*glasshouse.d+1.3)*aspect)*clamp(normalZoom/zoom,.85,1.35):
      air?aspect*clamp((24+exploration.height*.52)/zoom,28,55):
      tower?aspect*clamp(19/zoom,16,36):Math.min(50,(33+5*portrait)*aspect,desired);
    span=mix(span,goalSpan,ease(lens?12:glasshouse?7:4));
    view.width=span;view.height=span/aspect;
    const framing=clamp(view.height/18);
    const leadScale=speedNow>.1&&!lens?Math.min(4,speedNow*.44,span*.18)/Math.max(.001,distance):0;
    lead.x=mix(lead.x,dx*leadScale,ease(5));
    lead.y=mix(lead.y,dz*leadScale,ease(5));
    const aim=lensFocus();
    target.copy(aim);
    if(exploration.mode){
      target.x+=lead.x;target.z+=lead.y;
      target.y=player.y+(air?1.5:tower?-1.15:.64);
    }else if(!lens){
      target.x+=lead.x-1.45*falls*framing*(1-portrait);
      target.z+=lead.y-2*falls*framing-2.5*crater*framing;
      const ground=swim.active||afloat?player.y:floorHeight(player.x,player.z);
      target.y=ground+(swim.active?.05:.8)+framing*(3.3*falls+1.2*crater);
      if(jump)target.y+=clamp(player.y-ground,0,2)*.2;
      if(building)target.set(player.x,ground+.55,player.z);
      if(glasshouse)target.set(mix(player.x,glasshouse.x,.85),glasshouse.y+.6,mix(player.z,glasshouse.z,.86)-.16);
    }else if(lens.subject&&!lens.subject.pod)target.y+=Math.min(.48,(lens.subject.scale||.4)*.3);
    if(snap){focus.copy(target);velocity.setScalar(0)}
    else follow(dt,lens?17:afloat?12:10);

    const fov=30+6*dive;
    const range=view.height/(2*Math.tan(fov*rad/2));
    // Look farther along the reef, but keep a downward angle so the
    // seafloor remains visible. Steepen locally if a ridge blocks the view.
    const desiredPitch=air?clamp(tilt+11,38,67):clamp(tilt-11*dive-3*summit,23,58);
    let clearPitch=mix(desiredPitch,Math.max(54,desiredPitch),yard);
    const eye=aim;
    if(eye.z<frontier+26||lens){
      for(let d=.9;d<Math.min(range,31);d+=.72){
        const rise=shore.height(eye.x+d*s,eye.z+d*c)-eye.y-.38;
        if(rise>0)clearPitch=Math.max(clearPitch,Math.atan2(rise,d)/rad+4);
      }
    }
    pitch=mix(pitch,building?clamp(clearPitch,62,73):glasshouse?53:Math.min(73,clearPitch),ease(clearPitch>pitch?10:4.5));
    const a=pitch*rad,back=range*Math.cos(a);
    camera.position.set(focus.x+back*s,focus.y+range*Math.sin(a),focus.z+back*c);
    camera.lookAt(focus);
    camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    sightline.value.copy(eye);
    if(lens)sightline.value.y+=Math.min(.48,(lens.subject?.scale||0)*.3);
    else sightline.value.y+=swim.active||afloat?.18:.95;
    sightline.value.applyMatrix4(camera.matrixWorldInverse).negate();

    // Intersect the four corner rays with the focus plane. The same footprint
    // drives the chart and the visible terrain/scenery window as we orbit.
    let minX=focus.x,maxX=minX,minZ=focus.z,maxZ=minZ;
    for(let i=0;i<4;i++){
      const corner=view.corners[i];
      corner.set(i===0||i===3?-1:1,i<2?1:-1,.5).unproject(camera).sub(camera.position);
      corner.multiplyScalar((focus.y-camera.position.y)/corner.y).add(camera.position);
      corner.sub(focus).clampLength(0,64).add(focus);
      minX=Math.min(minX,corner.x);maxX=Math.max(maxX,corner.x);
      minZ=Math.min(minZ,corner.z);maxZ=Math.max(maxZ,corner.z);
    }
    const padding=Math.min(29,9+Math.max(0,focus.y));
    const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
    const halfDepth=(maxZ-minZ)/2+padding;
    shore.visibleRows(z,halfDepth);
    showScenery(x,(maxX-minX)/2+padding,z,halfDepth);
  }
  function scaleAt(point){
    const depth=-axis.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
    return innerHeight*camera.projectionMatrix.elements[5]/(2*Math.max(camera.near,depth));
  }
  function pick(ray){
    // Follow the actual oblique ray instead of assuming north is screen-up.
    const {origin,direction}=ray;
    const surface=swim.active?Math.min(player.y,focus.y):shore.tide;
    const point=new THREE.Vector3();
    const first=view.eye.enabled();
    const end=first?42:Math.min(camera.far,(surface-origin.y)/direction.y);
    const start=first?0:Math.max(0,(34-origin.y)/direction.y);
    const above=t=>{
      ray.at(t,point);
      if(first&&swim.active&&swim.down)return point.y>shore.height(point.x,point.z);
      const water=exploration.mode==='kayak'?shore.water(point.x,point.z):surface;
      return point.y>Math.max(water,shore.height(point.x,point.z));
    };
    let low=start,high=end;
    for(let d=start;d<end;d+=.32){
      if(!above(d)){high=d;break}
      low=d;
    }
    if(first&&high===end)return ray.at(9,point);
    for(let i=0;i<8;i++){
      const d=(low+high)/2;
      if(above(d))low=d;else high=d;
    }
    return ray.at(high,point);
  }
  return view;
}
