import {boatModel,design} from './boats.js';
// The browser requests a bounded display snapshot, never a server-side feed or track archive.
const endpoint='https://ais.openwaters.io/v1/vessels?bbox=25.732,-80.219,25.812,-80.101&kind=vessel&max_age=1800&max_age_moving=600';
const T=window.THREE;
const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<max;
export function fresh(s,now=Date.now()){
  return s.seen<=now+60000 && now-s.seen<((s.speed??0)>=1?600000:1800000);
}
export function parseShips(features,now=Date.now()){
  const byID=new Map();
  for(const {properties:p,geometry:g} of features){
    if(!p||g?.type!=='Point'||p.kind!=='vessel')continue;
    if(p.source!=='aishub'&&!/^udp:/.test(p.source))continue;
    const [lon,lat]=g.coordinates,id=Number(p.mmsi),seen=Date.parse(p.seen);
    if(!valid(lat,25.732,25.812)||!valid(lon,-80.219,-80.101)||!Number.isInteger(id)||id<=0)continue;
    const speed=valid(p.sog,0,102.3)?p.sog:null;
    if(!fresh({seen,speed},now)||byID.get(id)?.seen>=seen)continue;
    const type=p.type, trueHeading=valid(p.heading,0,360);
    const heading=trueHeading?p.heading:speed>=1&&valid(p.cog,0,360)?p.cog:null;
    const kind=type>=60&&type<70?'Passenger':type>=70&&type<80?'Cargo':
      type>=80&&type<90?'Tanker':type===52?'Tug':type===36?'Sailboat':type===37?'Pleasure craft':
      [50,51,54,55,58].includes(type)?'Service':'Other';
    // Implausible antenna offsets and dimensions are common on small transponders.
    const max=['Pleasure craft','Other','Sailboat','Tug'].includes(kind)?125:430;
    const minRatio=kind==='Pleasure craft'?2.4:kind==='Passenger'&&p.length>=135?4:1.65;
    const measured=valid(p.length,4,max)&&valid(p.beam,1.5,80)&&p.length>=p.beam*minRatio&&p.length<p.beam*12;
    const length=measured?p.length:kind==='Tug'?24:12;
    const beam=measured?p.beam:length*.27;
    const offsets=measured&&[p.to_bow,p.to_stern,p.to_port,p.to_starboard].every(v=>valid(v,0,430))&&
      p.to_bow+p.to_stern===length&&p.to_port+p.to_starboard===beam&&trueHeading;
    byID.set(id,{id,source:p.source,name:String(p.name||'').trim()||`MMSI ${id}`,lat,lon,seen,speed,
      kind,heading,trueHeading,length,beam,measured,
      forward:offsets?(p.to_bow-p.to_stern)/2:0,right:offsets?(p.to_starboard-p.to_port)/2:0});
  }
  return [...byID.values()].sort((a,b)=>b.length-a.length||a.id-b.id);
}
export async function readTraffic(){
  const r=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('AIS feed unavailable');
  const {features}=await r.json();
  return {ships:parseShips(features),fetched:Date.now()/1000,next:Date.now()/1000+30};
}

const paint=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x283037,shininess:36});
// Feathered prop wash and two diverging wave crests, shared by moving boats.
const wake=new T.PlaneGeometry(3.6,1.8).rotateX(-Math.PI/2).translate(0,0,1.35);
const wakePaint=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{seconds:{value:0}},
  vertexShader:`varying vec2 point;
    void main(){
      point=vec2(position.x,uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying vec2 point;uniform float seconds;
    void main(){
      float z=1.-point.y, x=abs(point.x);
      float a=sin(point.x*23.+sin(z*38.-seconds*2.3));
      float b=sin(z*81.-seconds*4.9+a*2.3);
      float detail=1.-smoothstep(.01,.08,fwidth(z));
      float foam=.71+(.17*a+.12*b)*detail;
      float edge=x-.31-z*1.29+.035*a;
      float crest=1.-smoothstep(.01,.06+z*.09,abs(edge));
      float echo=1.-smoothstep(0.,.095,abs(edge+.27*z));
      float wash=1.-smoothstep(.03,.3+z*.74,x);
      float falloff=smoothstep(0.,.04,z)*(1.-smoothstep(.12,1.,z));
      gl_FragColor=vec4(.75,.95,.96,(.6*crest+.28*echo+.51*wash)*falloff*foam);
      #include <colorspace_fragment>
    }`
});

// Project the rendered hull into the crane's frame: u runs along the quay,
// v runs from the rail out to sea. Use the displayed pose, including AIS offsets.
export function berthAt(crane,items){
  const ca=Math.cos(crane.angle),sa=Math.sin(crane.angle);
  let target=null;
  for(const {group,record:s,ship} of items){
    if(!group.visible)continue;
    const dx=group.position.x-crane.x,dz=group.position.z-crane.z;
    const u=dx*ca+dz*sa,v=dz*ca-dx*sa;
    if(Math.abs(u)>s.length+7||Math.abs(v)>s.length+crane.reach)continue;
    const angle=-group.rotation.y-crane.angle;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const halfU=(Math.abs(sin)*s.length+Math.abs(cos)*s.beam*1.16)/2;
    const halfV=(Math.abs(cos)*s.length+Math.abs(sin)*s.beam*1.16)/2;
    if(Math.abs(u)>halfU+7||v-halfV>crane.reach||v+halfV< -24)continue;

    // Don't work over ambiguous traffic, passing vessels, bows or sterns.
    if(target||s.kind!=='Cargo'||!s.measured||s.heading==null||s.speed==null||
       s.speed>.5||Math.abs(cos)>.21)return null;
    const along=u/sin;
    const lane=v+along*cos;
    const gap=lane-s.beam/(2*Math.abs(sin));
    if(Math.abs(along)+7>.34*s.length||gap< -2||gap>12||lane<5||lane>crane.reach-9)return null;

    // Bound every triangle intersecting the entire swept strip, including
    // container stacks, bridge and mast. The spreader spans 12.56 x 3.48 m.
    const vertices=ship.geometry.attributes.position.array;
    let top=-Infinity;
    for(let i=0;i<vertices.length;i+=9){
      let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity,high=-Infinity;
      for(let j=i;j<i+9;j+=3){
        const x=vertices[j]*s.beam,z=vertices[j+2]*s.length;
        const a=u+x*cos-z*sin,b=v+x*sin+z*cos;
        left=Math.min(left,a);right=Math.max(right,a);
        near=Math.min(near,b);far=Math.max(far,b);
        high=Math.max(high,vertices[j+1]);
      }
      if(left>7||right< -7||near>lane+2.5||far< -24)continue;
      if(near< -17)return null;
      top=Math.max(top,high);
    }
    // Allow for the lower corners of the spreader plus two meters of air.
    const maxDrop=crane.railY-(group.position.y+top*s.beam)-3.5;
    if(!Number.isFinite(maxDrop)||maxDrop<=10)return null;
    target={id:s.id,name:s.name,lane,maxDrop};
  }
  return target;
}

export function createFleet(scene,project){
  const items=new Map();
  let coast=[];
  function setShore(land){
    coast=land.flatMap(rings=>rings.flatMap(r=>r.map(([x,z],i)=>{
      const [u,v]=r[(i+1)%r.length],dx=u-x,dz=v-z;
      return {x,z,dx,dz,len2:dx*dx+dz*dz};
    }))).filter(edge=>edge.len2>4);
  }
  // For a first report with no heading, align the model to a nearby quay
  // rather than letting a north-facing bow project inland. Never move the fix.
  function dockAngle(x,z,length){
    let nearest=(length*.55)**2,angle=0;
    for(const edge of coast){
      const {dx,dz,len2}=edge;
      if(len2<(length*.25)**2)continue;
      const a=x-edge.x,b=z-edge.z;
      const t=T.MathUtils.clamp((a*dx+b*dz)/len2,0,1);
      const distance=(a-t*dx)**2+(b-t*dz)**2;
      if(distance<nearest){nearest=distance;angle=Math.atan2(dx,-dz);}
    }
    return angle;
  }
  function update(records,immediate=false){
    const ids=new Set(records.map(r=>r.id));
    for(const [id,item] of items)if(!ids.has(id)){
      scene.remove(item.group);items.delete(id);
    }
    for(const s of records){
      let item=items.get(s.id);
      if(item?.record.seen===s.seen)continue;
      const type=design(s),lod=item?.lod??0;
      const model=boatModel(type,s.id%4,lod>0,lod===2);
      if(!item){
        const group=new T.Group(),ship=new T.Mesh(model,paint),foam=new T.Mesh(wake,wakePaint);
        ship.receiveShadow=true;
        group.add(ship,foam);scene.add(group);
        item={group,ship,foam,anchor:new T.Vector3()};
        items.set(s.id,item);
      }
      const {group,ship,foam}=item;
      const [x,z]=project(s.lon,s.lat);
      const a=s.heading!==null?s.heading*Math.PI/180:item.record?-group.rotation.y:dockAngle(x,z,s.length);
      const end=new T.Vector3(x+s.forward*Math.sin(a)+s.right*Math.cos(a),0,z-s.forward*Math.cos(a)+s.right*Math.sin(a));
      ship.geometry=model;
      group.scale.set(s.beam,s.beam,s.length);
      foam.visible=s.heading!==null&&s.speed>3;
      if(foam.visible){
        const trail=T.MathUtils.clamp(s.speed/11,.42,1.8);
        foam.scale.set(Math.sqrt(trail),1,trail);
        foam.position.z=.45*(1-trail);
      }
      const transition=!immediate&&item.record&&end.distanceTo(group.position)<500&&s.speed>0.5;
      const delta=-a-group.rotation.y;
      Object.assign(item,{record:s,type,lod,start:performance.now(),from:group.position.clone(),end,
        angle:group.rotation.y,turn:Math.atan2(Math.sin(delta),Math.cos(delta)),
        duration:transition?Math.min(30000,Math.max(1000,s.seen-item.record.seen)):0});
    }
  }
  function animate(now,water,reduced,eye,utc=Date.now()){
    let moving=false;
    wakePaint.uniforms.seconds.value=reduced?0:now/1000;
    for(const item of items.values()){
      const {group,record,from,end,angle,turn,start,duration,anchor}=item;
      group.visible=fresh(record,utc);
      if(!group.visible)continue;
      const k=reduced||!duration?1:T.MathUtils.clamp((now-start)/duration,0,1);
      group.position.lerpVectors(from,end,k);
      group.rotation.y=angle+turn*k;
      group.position.y=water+.13;
      // Hysteresis keeps fittings from popping on and off during a pan.
      // Keep actual container tiers for the crane headroom calculation.
      const range=eye?eye.distanceToSquared(group.position)/record.length**2:0;
      const close=range<(item.lod===2?8:6.5)**2;
      const detailed=item.type==='container'||range<(item.lod?16:14)**2;
      const lod=close?2:detailed?1:0;
      if(lod!==item.lod){
        item.ship.geometry=boatModel(item.type,record.id%4,detailed,close);
        item.lod=lod;
      }
      const height=item.ship.geometry.boundingBox.max.y;
      anchor.copy(group.position).y+=record.beam*height+Math.min(5,record.beam*.6);
      moving=moving||k<1;
    }
    return moving;
  }
  return {update,animate,setShore,anchor:id=>items.get(id)?.anchor,
    rotation:id=>items.get(id)?.group.rotation.y??0,berth:crane=>berthAt(crane,items.values())};
}
