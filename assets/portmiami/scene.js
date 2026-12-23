/* Metric Web Mercator tangent plane. +X east, +Z south; coordinates match build_map.py. */
import {createFleet} from './fleet.js';
import {seabed,depthData,radarLayer,flags} from './overlays.js';
import {atmosphere,facade,cargoSkin,district,towerDetails} from './visuals.js';
import {streets,surfaceMaterial,bakeSurfaces,canopy,yardEquipment,parking,revetment,serviceYard} from './streets.js';
const T=window.THREE, PI=Math.PI, rad=PI/180, V=T.Vector3, clamp=T.MathUtils.clamp;
const root=document.querySelector('#map'), canvas=document.querySelector('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
const scene=new T.Scene(), camera=new T.PerspectiveCamera(33,1,4,30000);
const ambient=new T.HemisphereLight(0xeaf6ff,0xe0d9cf,1.95);
const sun=new T.DirectionalLight(0xffefdb,2.3);
scene.add(ambient,sun,sun.target);
scene.fog=new T.FogExp2(0xcce1eb,.000117);
scene.background=scene.fog.color;
renderer.shadowMap.enabled=true;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);
Object.assign(sun.shadow.camera,{left:-2600,right:2600,top:2350,bottom:-2350,near:10,far:12300});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.00012;
sun.shadow.normalBias=.7;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const home=[330,234,2670,.26,1.01];
const minDistance=38;
const presets={Port:home,Point:[1303,532,706,.48,1.06],Cargo:[564,504,1360,.263,1.08],Cruise:[-620,-314,2450,.32,2.72],Bay:[-200,-150,8200,1.02,0],City:[-3080,-45,2480,.3,1.42]};
presets.Channels=[1050,320,7760,1.27,-.18];
presets.Replay=[-266,-32,4750,.91,-.37];
const view=home.slice(),goal=home.slice();
let changed=true, daylight=true, light=1,wind=8,level=0,labels=[],mode='overview',selected='',origin,scale;
const cranes=[],fleet=createFleet(scene,project);
const facadeLight={value:1};
let following=null,terrain=null,terrainLoad=null,depth=false,archiveTime=null,liveShips=[],liveAvailable=false;
let currentPreset='Port';
let windFlags,radar,from=null,cover=.45,visibility=1;
const terminalNames=[
  ['V',-1965,-941],['G',-1805,-863],['F',-1638,-783],['E',-1342,-637],
  ['D',-1192,-572],['C',-990,-481],['B',-750,-363],['A',65,-18],['AA',520,175],['J',-1720,-272]
];
const wharfSlots={4:-321,5:-234,6:-154,7:14,8:95,9:184,10:1275,11:357,12:456,13:643,14:744,15:939,16:1030};
function project(lon,lat){
  const m=6378137*scale;
  return [(lon-origin[0])*rad*m,(Math.asinh(Math.tan(origin[1]*rad))-Math.asinh(Math.tan(lat*rad)))*m];
}
function go(p){
  following=null;
  for(let i=0;i<5;i++)goal[i]=p[i];
  goal[4]+=Math.round((view[4]-goal[4])/(2*PI))*2*PI;
  changed=true;
}
function preset(key,instant=false){
  currentPreset=key;
  const p=presets[key].slice();
  p[2]*=Math.max(1,1.5/camera.aspect);
  go(p);
  if(instant)Object.assign(view,goal);
}
function resize(){
  const w=root.clientWidth,h=root.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(4100000/(w*h))));
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  if(!selected&&!following)preset(currentPreset,true);
  changed=true;
}
new ResizeObserver(resize).observe(root);
resize();
function updateCamera(){
  const [x,z,d,p,a]=view;
  const y=2+10*T.MathUtils.smoothstep(d,minDistance,245);
  camera.position.set(x+d*Math.cos(p)*Math.sin(a),y+d*Math.sin(p),z+d*Math.cos(p)*Math.cos(a));
  // At bay scale a fixed 4 m near plane loses whole meters of precision.
  // Leave the downtown skyline and close-up vessel views inside the frustum.
  const near=Math.max(4,(camera.position.y-400)*.5);
  if(camera.near!==near){
    camera.near=near;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(x,y,z);
  camera.updateMatrixWorld();
  const mist=archiveTime===null?visibility:1;
  scene.fog.density=depth ? .000037 : .39/(d+1750)*mist*(1+.09*(1-light));
  document.querySelector('#north svg').style.transform=`rotate(${a}rad)`;
  document.querySelector('#closer').disabled=goal[2]<=minDistance;
  document.querySelector('#farther').disabled=goal[2]>=10500;
}
const picker=new T.Raycaster(),plane=new T.Plane(new V(0,1,0),-4);
function hit(x,y){
  const b=canvas.getBoundingClientRect();
  picker.setFromCamera({x:2*(x-b.left)/b.width-1,y:1-2*(y-b.top)/b.height},camera);
  return picker.ray.intersectPlane(plane,new V());
}
function travel(x,z){
  goal[0]=clamp(x,-6000,6000);
  goal[1]=clamp(z,-4500,4500);
}
function zoom(k,x,y){
  const d=clamp(goal[2]*k,minDistance,10500);
  const pos=x==null?null:hit(x,y);
  if(pos&&d<goal[2]){
    const step=1-d/goal[2];
    travel(goal[0]+(pos.x-goal[0])*step,goal[1]+(pos.z-goal[1])*step);
  }
  goal[2]=d;
}
const touches=new Map();
function span(){
  const [a,b]=touches.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
}
canvas.onpointerdown=e=>{
  following=null;
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointermove=e=>{
  const last=touches.get(e.pointerId);
  if(!last)return;
  const before=touches.size===2?span():0;
  const x=e.clientX,y=e.clientY;
  touches.set(e.pointerId,{x,y});
  if(before){
    const [a,b]=touches.values();
    zoom(before/Math.max(1,span()),(a.x+b.x)/2,(a.y+b.y)/2);
  }else if(e.buttons===2||e.shiftKey){
    const a=hit(last.x,last.y),b=hit(x,y);
    if(a&&b)travel(goal[0]+a.x-b.x,goal[1]+a.z-b.z);
  }else{
    goal[4]-=(x-last.x)*.005;
    goal[3]=clamp(goal[3]+(y-last.y)*.004,.18,1.55);
  }
};
for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>touches.delete(e.pointerId));
canvas.oncontextmenu=e=>e.preventDefault();
canvas.ondblclick=e=>zoom(.44,e.clientX,e.clientY);
root.addEventListener('wheel',e=>{
  if(!e.target.closest('canvas,#labels'))return;
  e.preventDefault();
  zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?0.04:0.0016),-.34,.34)),e.clientX,e.clientY);
},{passive:false});
canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft')goal[4]-=.18;
  else if(e.key==='ArrowRight')goal[4]+=.18;
  else if(e.key==='ArrowUp')goal[3]=Math.min(1.55,goal[3]+.12);
  else if(e.key==='ArrowDown')goal[3]=Math.max(.18,goal[3]-.12);
  else if(e.key==='Home')preset('Port');
  else if(e.key==='+'||e.key==='-')zoom(e.key==='+' ? .75 : 1.33);
  else return;
  e.preventDefault();
};
document.querySelector('#closer').onclick=()=>zoom(.7);
document.querySelector('#farther').onclick=()=>zoom(1/.7);
document.querySelector('#north').onclick=()=>goal[4]=Math.round(view[4]/(2*PI))*2*PI;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{selected='';preset(b.dataset.view);});

// NOAA fractional-year solar approximation. Coordinates are east-positive.
function illuminate(){
  const now=new Date(),minutes=now.getUTCHours()*60+now.getUTCMinutes();
  const day=(now-Date.UTC(now.getUTCFullYear(),0,1))/86400000;
  const a=2*PI*(day-.5)/365;
  const eq=229.18*(.000075+.001868*Math.cos(a)-.032077*Math.sin(a)-.014615*Math.cos(2*a)-.040849*Math.sin(2*a));
  const dec=.006918-.399912*Math.cos(a)+.070257*Math.sin(a)-.006758*Math.cos(2*a)+.000907*Math.sin(2*a)-.002697*Math.cos(3*a)+.00148*Math.sin(3*a);
  const hour=(minutes/4+eq/4-80.16-180)*rad,lat=25.772*rad;
  const y=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour);
  const z=Math.sin(lat)*Math.cos(dec)*Math.cos(hour)-Math.cos(lat)*Math.sin(dec);
  sun.position.set(-Math.cos(dec)*Math.sin(hour),Math.max(.09,y),z).normalize().multiplyScalar(5900);
  light=T.MathUtils.smoothstep(y,-.12,.23);
  // Day value also drives facade and floodlight emission.
  facadeLight.value=light;
  daylight=y>0;
  const twilight=4*light*(1-light);
  ambient.intensity=.49+light*1.37;
  ambient.color.set(0x789bd0).lerp(new T.Color(0xe9f5ff),light);
  ambient.groundColor.set(0x554054).lerp(new T.Color(0xe5d9c7),light);
  sun.intensity=daylight?2.82*T.MathUtils.smoothstep(y,0,.12):0;
  sun.color.set(0xff9851).lerp(new T.Color(0xfff5df),T.MathUtils.smoothstep(y,.01,.38));
  scene.background.set(0x102038).lerp(new T.Color(0xcbe2ed),light).lerp(new T.Color(0xffb086),twilight*.56);
  renderer.shadowMap.needsUpdate=true;
  changed=true;
}
illuminate();
setInterval(illuminate,60000);
const world=atmosphere(scene,sun,renderer);

// Batch the georeferenced polygons into shared meshes.
const bucket=()=>({positions:[],colors:[]});
function triangle(buf,a,b,c,color){
  for(const v of [a,b,c]){
    buf.positions.push(...v);
    buf.colors.push(color.r,color.g,color.b);
  }
}
function polygon(rings,h,top,sides,shade,surface,base=0){
  const coords=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
  const faces=T.ShapeUtils.triangulateShape(coords[0],coords.slice(1));
  const vs=coords.flat().map(p=>[p.x,h,p.y]);
  const color=new T.Color(surface);
  for(const [a,b,c] of faces)triangle(top,vs[a],vs[c],vs[b],color);
  if(!sides)return;
  for(const r of rings){
    const reverse=T.ShapeUtils.isClockWise(r.map(([x,z])=>new T.Vector2(x,z)));
    for(let i=0;i<r.length;i++){
      const [x,z]=r[i],[u,v]=r[(i+1)%r.length];
      const a=[x,h,z],b=[u,h,v],c=[x,base,z],d=[u,base,v];
      triangle(sides,a,reverse?b:c,reverse?c:b,shade);
      triangle(sides,d,reverse?c:b,reverse?b:c,shade);
    }
  }
}
function finish(buf,cast=true){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(buf.positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(buf.colors,3));
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.receiveShadow=true;mesh.castShadow=cast;scene.add(mesh);
  return mesh;
}
const boxes=[],transform=new T.Object3D(),cube=new T.BoxGeometry();
const detailTiles=new Map(),closeMeshes=[];
function block(x,y,z,w,h,d,color,angle=0,parts=boxes){
  transform.position.set(x,y,z);transform.scale.set(w,h,d);
  transform.rotation.set(0,-angle,0);
  transform.updateMatrix();
  parts.push([transform.matrix.clone(),color]);
}
// Small fittings share a mesh per block and never cast cached shadows
// while hidden. Leave a margin around each tile to avoid abrupt transitions.
function closeBlock(x,y,z,w,h,d,color,angle=0){
  const key=Math.floor(x/480)*100+Math.floor(z/480);
  if(!detailTiles.has(key))detailTiles.set(key,[]);
  block(x,y,z,w,h,d,color,angle,detailTiles.get(key));
}
function finishDetails(){
  const material=new T.MeshLambertMaterial();
  for(const parts of detailTiles.values()){
    const mesh=new T.InstancedMesh(cube,material,parts.length);
    parts.forEach(([mx,c],i)=>{mesh.setMatrixAt(i,mx);mesh.setColorAt(i,new T.Color(c));});
    mesh.computeBoundingSphere();
    mesh.visible=false;mesh.receiveShadow=true;
    closeMeshes.push(mesh);scene.add(mesh);
  }
  detailTiles.clear();
}
function beam(a,b,w,col){
  const delta=b.clone().sub(a);
  transform.position.lerpVectors(a,b,.5);transform.scale.set(w,delta.length(),w);
  transform.quaternion.setFromUnitVectors(new V(0,1,0),delta.normalize());
  transform.updateMatrix();
  boxes.push([transform.matrix.clone(),col]);
}
function instances(from){
  const parts=boxes.splice(from);
  const m=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),parts.length);
  parts.forEach(([mx,c],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,new T.Color(c));});
  m.castShadow=m.receiveShadow=true;scene.add(m);
  return m;
}
function inside(ring,x,z){
  let contained=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j];
    if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))contained=!contained;
  }
  return contained;
}
// Add a narrow sloping berm only along the exposed Atlantic beach. Keep
// engineered cuts vertical and the original shoreline for AIS calculations.
function beachSlope(land){
  const beach=bucket(),dry=new T.Color(0xe3cb9f),wet=new T.Color(0xbda77f);
  const ring=land.find(([r])=>r.some(([x,z])=>x>3700&&z<-3500))?.[0];
  if(!ring)return;
  function profile(x,z){
    const width=10+1.75*Math.sin(.046*z)+.84*Math.cos(.174*z)+.39*Math.sin(.49*z);
    return [[x,3.74,z],[x+.63*width,1.18,z],[x+width,-1.3,z]];
  }
  for(let i=1;i<ring.length;i++){
    const [x,z]=ring[i-1],[u,v]=ring[i];
    if(x<2900||z>896||v<-3555||z<=v)continue;
    // Reject inland canals on the far side of the same island.
    const mid=(z+v)/2;
    if(ring.some(([a,b],j)=>{
      const [c,d]=ring[(j+1)%ring.length];
      return (b>mid)!==(d>mid)&&a+(mid-b)*(c-a)/(d-b)>(x+u)/2+.01;
    }))continue;
    let prev=profile(x,z);
    const steps=Math.ceil(Math.hypot(u-x,v-z)/4);
    for(let n=1;n<=steps;n++){
      const next=profile(x+(u-x)*n/steps,z+(v-z)*n/steps);
      for(let k=0;k<2;k++){
        triangle(beach,prev[k],prev[k+1],next[k],k?wet:dry);
        triangle(beach,prev[k+1],next[k+1],next[k],k?wet:dry);
      }
      prev=next;
    }
  }
  if(beach.positions.length)surfaceMaterial(finish(beach,false).material,'LAND');
}
function buildTerrain(data,heights){
  origin=data.origin;scale=data.scale;
  const ground=bucket(),dock=bucket(),walls=bucket(),gardens=bucket();
  // Draw flat surfaces after the sky and before all 3D objects. Their paint
  // order, not centimeter-scale depth differences, decides which color wins.
  // Keep depth writes so trees, buildings, bridges and water occlude normally.
  let order=-8;
  function groundLayer(batch,base=false,kind='LAND'){
    const mesh=finish(batch,false);
    surfaceMaterial(mesh.material,kind);
    mesh.renderOrder=order++;
    if(!base){
      mesh.material.side=T.FrontSide;
      mesh.material.depthFunc=T.AlwaysDepth;
    }
    return mesh;
  }
  for(const [i,r] of data.land.entries()){
    const central=i===data.dock;
    polygon(r,3.7,central?dock:ground,walls,new T.Color(central?0x596876:0xaca68e),central?0xc6c5bb:0xaabb86,-1);
  }
  // The source includes overlapping land-use and land-cover polygons.
  const surfaces={paving:0xb9bfba,parking:0x9ba3a5,sand:0xead9af,grass:0x96b96b,wood:0x648c55};
  for(const [kind,color] of Object.entries(surfaces)){
    for(const [type,rings] of data.plots){
      if(type===kind)polygon(rings,3.73,gardens,null,null,color);
    }
  }
  const port=data.port;
  for(const [i,r] of port.lawns.entries())
    polygon(r,3.79,gardens,null,null,[0x88ac51,0x7f9f50,0x92b65e][i%3]);
  for(const r of port.walks)polygon(r,3.89,gardens,null,null,0xe9d3af);
  groundLayer(ground,true);
  groundLayer(dock,true,'DOCK');
  groundLayer(gardens);
  parking(port,block,instances,triangle,bucket,groundLayer);
  streets(data,block,instances,triangle,bucket,groundLayer,closeBlock);
  canopy(scene,data.trees.concat(port.trees),data.land);
  revetment(scene,data.land[data.dock][0]);
  beachSlope(data.land);
  const roofColors=[0xded8c9,0xe9e5d9,0xd2d2c7,0xf2eee4,0xbac4c4,0xd2b69d];
  const houseColors=[0xd99b79,0xece0c9,0xd1b09a,0xa9b9b9,0xe7d6bb];
  const glass=[0x7396a8,0xbed2d9,0x669caa,0xe0e6e5,0xa9c6cb];
  const stucco=[0xffe1ae,0xc8e3e2,0x76b6bd,0xf1b187,0xd4dad5,0xf2efe4,0x8cb0c5];
  const metal=[0xdde4e2,0xf3f1e7,0xbacacf,0xc7cbcb,0xe3e4d9];
  // Only one member of each coplanar group owns the merged exterior.
  // An empty list means its geometry was included in another footprint.
  const neighborhoods=new Map();
  function building(key,ring,y,shade,roof){
    const shells=data.shells?.[key]??[[ring]];
    for(const rings of shells){
      const [x,z]=rings[0][0];
      const tile=Math.floor(x/1600)*100+Math.floor(z/1600);
      if(!neighborhoods.has(tile))neighborhoods.set(tile,{tops:bucket(),sides:bucket()});
      const {tops,sides}=neighborhoods.get(tile);
      polygon(rings,y,tops,sides,shade,roof,3.65);
      if(x<-2450&&y>66)towerDetails(rings[0],y,block,closeBlock);
    }
  }
  for(const [i,r] of data.homes.entries()){
    if(r.length<3)continue;
    building('home'+i,r,8.5+(i%4)*.81,new T.Color(0xece6db),houseColors[i%houseColors.length]);
  }
  for(const [i,[mapped,r]] of data.buildings.entries()){
    if(r.length<3)continue;
    const [x,z]=r[0];
    const central=x>-2200&&x<1510&&z>-1070&&z<680&&inside(data.land[data.dock][0],x,z);
    const height=heights[i]??mapped;
    const downtown=x<-2500&&height>25;
    const h=central&&height===5&&Math.max(...r.map(p=>p[0]))-Math.min(...r.map(p=>p[0]))>100?16:height;
    const shade=new T.Color(downtown?glass[i%glass.length]:central?stucco[i%stucco.length]:0xdedfd9);
    building(i,r,3.7+h,shade,central?metal[i%metal.length]:roofColors[i%roofColors.length]);
    if(data.shells?.[i]?.length===0)continue;
    if((downtown&&h>60)||(central&&h>10)){
      const xs=r.map(p=>p[0]),zs=r.map(p=>p[1]);
      const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs);
      const cx=Math.min(...xs)+.5*w,cz=Math.min(...zs)+.5*d;
      if(w>12&&d>12&&[-1,1].every(s=>[-1,1].every(t=>inside(r,cx+s*w*.19,cz+t*d*.17)))){
        block(cx,h+5,cz,w*.36,3,d*.31,0xa6b1b2);
        block(cx,h+6.6,cz,w*.37,.46,d*.32,0xe4e6e0);
        // Louvered air handlers, fan housings and parallel service conduits.
        const span=Math.min(w*.11,d*.105,3.4);
        for(const side of [-1,1]){
          const px=cx+side*w*.105;
          closeBlock(px,h+7.53,cz,span,1.4,span*1.6,0x788b91);
          for(let t=-2;t<=2;t++)closeBlock(px,h+8.28,cz+t*span*.27,span+.12,.12,span*.15,0xcdd6d5);
          for(const t of [-1,1])closeBlock(px+span*.26*t,h+6.99,cz+d*.107,.18,.26,d*.093,0x7d9196);
        }
        if(downtown&&i%3===0)block(cx,h+9.8,cz,w*.22,6,d*.23,0xc5d1d1);
      }
    }
  }
  // Separate geographic batches let Three.js skip entire offscreen districts.
  finish(walls,false);
  for(const {sides,tops} of neighborhoods.values()){
    facade(finish(sides).material,facadeLight);
    surfaceMaterial(finish(tops).material,'ROOF');
  }
  instances(0);
}
function buildYards(port){
  // Illustrative stacks over rows visible in county imagery, never used for inventory counts.
  const palette=[0x9b4731,0xcc4632,0x147e98,0x204673,0xaf342c,0x158377,0xe3ded1,0xe19428,0x43628a,0x932747,0xbc562b,0x267ba6];
  let seed=405;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function yard(x,z,angle,length,blocked,overflow=false){
    for(let j=0;j<length;j++){
      if(blocked.includes(j)||rand()<(overflow ? .18 : .06))continue;
      const a=j*13.3+(overflow?6.65:0),b=overflow?-3.975:0;
      const count=2+Math.floor((overflow?2:4)*rand());
      const line=palette[Math.floor(rand()*palette.length)];
      const u=x+a*Math.cos(angle)-b*Math.sin(angle),v=z+a*Math.sin(angle)+b*Math.cos(angle);
      for(let k=0;k<4;k++){
        const offset=(overflow?k:k-.5)*2.65;
        const tiers=Math.max(1,count-(rand()<.4?1:0));
        const half=rand()<.12;
        for(let level=0;level<tiers;level++){
          for(const shift of half?[-3.06,3.06]:[0]){
            const paint=rand()<.48?line:palette[Math.floor(rand()*palette.length)];
            block(u-offset*Math.sin(angle)+shift*Math.cos(angle),5.18+2.62*level,
              v+offset*Math.cos(angle)+shift*Math.sin(angle),half?6.02:12.2,2.58,2.48,paint,angle);
          }
        }
      }
    }
  }
  for(const params of port.aisles)yard(...params);
  for(const [kind,x,z,a,n] of port.lots)if(kind==='boxes')yard(x,z,a,n,[],true);
  cargoSkin(instances(0).material);
  yardEquipment(block,instances,port);
  serviceYard(scene,port,block,instances);
}
// The operator publishes availability, not encoders. A cycle needs both
// current service status and a reachable cargo hold on a berthed vessel.
function craneRig(id,x,z,angle,height){
  const frame=new T.Group(),trolley=new T.Group();
  frame.name=`C${id}`;
  frame.position.set(x,3.7+height,z);
  frame.rotation.y=-angle;
  scene.add(frame);
  frame.add(trolley);
  function attach(){
    const mesh=instances(0);
    // The scene caches its sun shadow map; moving parts must not leave baked shadows.
    mesh.castShadow=false;
    trolley.add(mesh);
    return mesh;
  }
  block(0,-2.5,0,10,2.1,6,0xf2ac26);
  block(4,-5.1,0,3.6,3.8,4.5,0xe0ecee);
  block(4,-5.1,0,3.7,1.85,4.7,0x224051);
  attach();
  for(const i of [-1,1])for(const j of [-1,1]){
    block(i*4.3,-.5,j*1.25,.19,1,.19,0x233744);
  }
  const cables=attach();
  cables.position.y=-3.5;
  block(0,0,0,12.3,1.65,3.2,0xffad19);
  block(0,.98,0,7.6,.46,2.7,0x344552);
  for(const side of [-1,1]){
    block(side*5.9,-.12,0,.76,1.85,3.48,0xe36b20);
    block(side*4.3,.9,0,.74,.9,2.8,0xf8c147);
  }
  const spreader=attach();
  function pose(v,drop){
    trolley.position.z=v;
    cables.scale.y=drop-3.5;
    spreader.position.y=-drop;
  }
  pose(-21,10);
  let phase=.16;
  const period=34+(id%5)*2;
  const ease=T.MathUtils.smootherstep;
  return (seconds,target)=>{
    if(!target){
      phase=.16;
      pose(-21,10);
      return;
    }
    phase=(phase+seconds/period)%1;
    // Complete each lift before translating. Only lower at the two stops.
    const traverse=ease(phase,.16,.39)-ease(phase,.62,.85);
    const shore=1-ease(phase,0,.16)+ease(phase,.85,1);
    const water=ease(phase,.39,.5)-ease(phase,.5,.62);
    const drop=10+shore*(height-16)+water*(target.maxDrop-10);
    pose(-21+(21+target.lane)*traverse,drop);
  };
}
function buildCranes(){
  // Approximate positions within the wharf groups. Reach / lift from PMCM specifications.
  for(const [id,x] of Object.entries(wharfSlots)){
    const n=Number(id),a=x< -100 ? .45 : .03,z=x< -100?617+(x+100)*.487:617+(x+100)*.03;
    const reach=n<11?45.4:n<13?65:68, lift=n<11?30.5:n<13?40:43;
    const height=lift+12, color=n<11?0xe5ebe7:0x0a959a;
    const pos=(u,y,v)=>new V(x+u*Math.cos(a)-v*Math.sin(a),3.7+y,z+u*Math.sin(a)+v*Math.cos(a));
    const bar=(u,y,v,w,h,d,c=color)=>{const p=pos(u,y,v);block(p.x,p.y,p.z,w,h,d,c,a);};
    const truss=(b,c,w=1.55,k=color)=>beam(pos(...b),pos(...c),w,k);
    for(const side of [-1,1]){
      const foot=side*12,head=side*4;
      for(const leg of [-35,-5]){
        bar(foot,1.9,leg,3.7,3.8,13,0x263c47);
        bar(foot,4,leg,4,1.3,14,0x098d91);
        truss([foot,4,leg],[head,height,leg],2.9);
        truss([foot,5,leg],[0,17,leg],1.2);
      }
      bar(side*10,16,-20,2.7,2.6,33);
      truss([side*10,16,-35],[head,height,-5]);
      truss([side*10,16,-5],[head,height,-35]);
      const tip=reach-5;
      bar(head,height,(tip-61)/2,2.7,3.2,tip+61);
      bar(head,height+1.9,(tip-61)/2,2.85,.62,tip+61,n<11?0x429599:0xd5e7e7);
      bar(head,height+12,-6,2.4,25,3.2);
      truss([head,height,-40],[head,height+24,-6],2.2);
      for(const end of [-58,20,tip-2])truss([head,height+24,-6],[head,height+2,end],.48,0x475866);
    }
    for(let i=-58;i<reach-6;i+=6)bar(0,height,i,8,.72,.86);
    bar(0,height+24,-6,11,2,3.5);
    bar(0,height+4.6,-49,13,7,15,0xecf0e8);
    bar(0,height+8.3,-49,13.5,.65,15.5);
    bar(0,height+25.4,-6,1.3,1.4,1.3,0xee6144);
    const model=instances(0);
    cranes.push({id:n,x,z,angle:a,railY:3.7+height,reach,lift,model,anchor:pos(0,height+27,-6),
      advance:craneRig(n,x,z,a,height),enabledUntil:0,target:null});
  }
}
function setLabels(list){
  const layer=document.querySelector('#labels');
  labels=list.map(item=>{
    const el=document.createElement(item.click?'button':'span');
    el.className='pin '+(item.style||'');
    el.textContent=item.text;
    if(item.click)el.onclick=item.click;
    if(item.style==='ship')el.setAttribute('aria-label',item.text);
    return {...item,el};
  });
  // Measure all full names in one layout pass before collapsing distant boats.
  layer.replaceChildren(...labels.map(item=>item.el));
  for(const item of labels){
    item.width=item.el.offsetWidth;
    item.height=item.el.offsetHeight;
  }
  changed=true;
}
function updateLabels(){
  const places=[],p=new V(),w=root.clientWidth,h=root.clientHeight;
  for(const {el,anchor,id,width,height,style,compact} of labels.slice().sort((a,b)=>Number(b.id===selected)-Number(a.id===selected))){
    p.copy(anchor).project(camera);
    const x=(1+p.x)*w/2,y=(1-p.y)*h/2;
    if(Math.abs(p.z)>1||x<5||x>w-5||y<16||y>h-28){
      el.style.visibility='hidden';
      continue;
    }
    const active=!!selected&&id===selected;
    // Distance to this boat matters in an oblique view: the opposite shore may
    // still be several kilometers away when the nearest boats fill the screen.
    let head=compact&&!active&&camera.position.distanceToSquared(anchor)>850**2;
    if(!head){
      const box=[x-width/2,y-height-17,x+width/2,y+2];
      const crowded=box[0]<5||box[2]>w-5||y<height+12||
        places.some(b=>b[0]<box[2]+4&&b[2]>box[0]-4&&b[1]<box[3]&&b[3]>box[1]);
      if(!crowded)places.push(box);
      else if(style==='ship')head=true;
      else{el.style.visibility='hidden';continue;}
    }
    el.classList.toggle('pinhead',!!head);
    el.classList.toggle('selected',active);
    el.style.visibility='visible';
    el.style.translate=`${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }
}
let then=0,lastMotion=0,trafficAvailable=false;
function updateCranes(seconds){
  const utc=Date.now();
  let changedTarget=false;
  for(const crane of cranes){
    const target=archiveTime===null&&trafficAvailable&&utc<crane.enabledUntil?fleet.berth(crane):null;
    if(target?.id!==crane.target?.id){
      crane.advance(0,null);
      changedTarget=true;
    }
    crane.target=target;
    if(target&&!reduced)crane.advance(seconds,target);
  }
  if(changedTarget)document.dispatchEvent(new Event('craneberthchange'));
}
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||now-then<(changed?14:29))return;
  const historical=archiveTime!==null;
  const moving=fleet.animate(now,historical?0:level,reduced,camera.position,archiveTime??Date.now());
  const tracked=following&&fleet.anchor(following);
  if(tracked)travel(tracked.x,tracked.z);
  const blend=1-Math.exp(-Math.min(50,now-lastMotion)/123);
  lastMotion=now;
  for(let i=0;i<5;i++){
    const d=goal[i]-view[i];
    if(!d)continue;
    view[i]+=reduced||Math.abs(d)<.0001?d:d*blend;
    changed=true;
  }
  if(!changed&&(reduced||now-then<75))return;
  updateCranes(Math.min((now-then)/1000,.25));
  if(changed){
    updateCamera();
    for(const mesh of closeMeshes){
      const sphere=mesh.boundingSphere;
      const range=sphere.radius+(mesh.visible?1050:900);
      mesh.visible=camera.position.distanceToSquared(sphere.center)<range*range;
    }
  }
  if(changed||moving&&(mode==='vessels'||mode==='overview'))updateLabels();
  const t=reduced?0:now/1000;
  windFlags(t,historical?null:from,wind);
  world.weather(historical ? .45 : cover,depth,historical ? .18 : clamp(.25*cover+.45*(visibility-1),0,1));
  world.update(t,light,historical?8:wind,historical?0:level,historical?null:from);
  world.draw(camera,now,!depth);
  then=now;changed=false;
}
export async function createMap(){
  const [geo,heights]=await Promise.all([fetch('map.json').then(r=>r.json()),fetch('heights.json').then(r=>r.json())]);
  fleet.setShore(geo.land);
  buildTerrain(geo,heights);buildYards(geo.port);buildCranes();
  depthData().then(data=>{world.bathymetry(data,project);changed=true;})
    .catch(()=>console.warn('Water shading is using the open-water fallback.'));
  district(scene,block,beam,instances,triangle,bucket,finish,facadeLight,geo.port);
  world.shoreline(bakeSurfaces(geo,scene));
  finishDetails();
  windFlags=flags(scene,block,instances);
  radar=radarLayer(scene,project);
  requestAnimationFrame(frame);
  return {cranes,terminalNames,project,setLabels,preset,anchor:fleet.anchor,
    setCraneService(ids,expires){
      for(const crane of cranes)crane.enabledUntil=ids.has(crane.id)?expires:0;
      changed=true;
    },
    updateShips(records,available){
      liveShips=records;liveAvailable=available;
      if(archiveTime!==null)return;
      trafficAvailable=available;fleet.update(records);changed=true;
    },
    replay(records,utc){
      if(utc===null||archiveTime===null||!records.length){following=null;selected='';}
      archiveTime=utc;
      trafficAvailable=utc===null&&liveAvailable;
      fleet.update(utc===null?liveShips:records,true);
      changed=true;
    },
    async loadDepth(){
      if(!terrainLoad)terrainLoad=seabed(scene,project);
      try{terrain=await terrainLoad;}catch(error){terrainLoad=null;throw error;}
    },
    showDepth(on){
      depth=!!terrain&&on;
      if(terrain)terrain.visible=depth;
      changed=true;
    },
    radar(frame){radar(frame);changed=true;},
    follow(vessel){
      const a=fleet.anchor(vessel.id);
      if(!a)return;
      selected='ship'+vessel.id;
      const yaw=2.13+fleet.rotation(vessel.id);
      const passenger=vessel.kind==='Passenger'&&vessel.length>120;
      const fromWater=(Math.cos(yaw)>0)===passenger?yaw+PI:yaw;
      const small=vessel.length<60;
      const fit=Math.max(1,1.25/camera.aspect);
      const distance=small?Math.max(52,vessel.length*2.6*fit,vessel.beam*(vessel.kind==='Sailboat'?14:7))
                          :Math.max(245,vessel.length*1.84*fit);
      go([a.x,a.z,distance,small ? .48 : .27,fromWater]);
      following=vessel.id;
    },
    at:(x,z,y=20)=>new V(x,y,z),
    focus(id,x,z,d=820,yaw=-.15,pitch=.62){selected=id;go([x,z,d,pitch,yaw]);},
    section(next){
      if(next===mode)return;
      mode=next;selected='';
      preset(next==='cranes'?'Cargo':'Port');
    },
    conditions(water,speed,direction,sky){
      level=water||0;wind=speed??8;from=direction;
      cover=({CLR:0,SKC:0,FEW:.2,SCT:.44,BKN:.73,OVC:1})[sky?.cover]??.45;
      const miles=parseFloat(sky?.visib);
      visibility=Number.isFinite(miles)?clamp(10/Math.max(miles,.25),1,4):1;
      changed=true;
    }
  };
}
