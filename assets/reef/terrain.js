import {coralLayer,naturalSurface} from './coral.js';
// Coordinates are east, elevation, south, in meters. Exaggeration is visual only.
const T=window.THREE, exaggeration=18;
const vertex=`
  attribute float habitat,baseline;
  varying vec3 point,n;
  varying float kind,rise;
  void main(){
    point=position; n=normal; kind=habitat;
    rise=(position.y-baseline)/${exaggeration.toFixed(1)};
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragment=`
  varying vec3 point,n;
  varying float kind,rise;
  uniform bool showReef;
  float hash(vec2 p){
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  ${naturalSurface}
  vec3 depth(float d){
    vec3 c=mix(vec3(.035,.16,.30),vec3(.055,.48,.61),smoothstep(2.,7.,d));
    c=mix(c,vec3(.22,.83,.76),smoothstep(7.,11.,d));
    return mix(c,vec3(.98,.91,.65),smoothstep(11.,15.,d));
  }
  void main(){
    float y=point.y/18.-10.;
    vec2 p=point.xz;
    vec3 normal=normalize(n);
    if(showReef){
      gl_FragColor=vec4(bottomColor(point,normal,rise),1.);
      return;
    }
    float diffuse=max(0.,dot(normal,normalize(vec3(-.65,.78,-.54))));
    vec3 c=depth(y+17.);
    float rock=smoothstep(3.5,4.5,kind);
    float textureLight=.52*noise(p*.045)+.29*noise(p*.19)+.19*noise(p*.54);
    float grain=hash(gl_FragCoord.xy)-.5;
    float brightness=.56+.63*diffuse+.10*normal.y;
    c*=brightness+(.14+rock*.28)*(textureLight-.5)+.057*grain;
    float line=abs(fract(y+.5)-.5);
    float aa=max(.001,fwidth(y));
    float contour=(1.-smoothstep(0.,aa*.95,line))*(1.-smoothstep(.15,.6,aa));
    c=mix(c,vec3(.76,1.,.99),.14*contour);
    c+=vec3(.015,.063,.084)*(1.-smoothstep(-320.,140.,point.z));
    gl_FragColor=vec4(c,1.);
  }`;
const sideShader=`
  varying vec3 pos;
  void main(){
    float y=pos.y/18.-10.;
    float fade=smoothstep(-21.,-5.,y);
    float stripe=abs(fract(y*.5+.5)-.5);
    float aa=max(.001,fwidth(y)*.45);
    vec3 c=mix(vec3(.022,.095,.144),vec3(.05,.38,.41),fade);
    c+=vec3(.08,.27,.27)*(1.-smoothstep(0.,aa,stripe))*.53;
    c+=.018*sin(y*22.+.9*sin(pos.x*.034+pos.z*.02));
    gl_FragColor=vec4(c,1.);
  }`;

export function terrain(canvas,meta,grids,habitats,select){
  const {w,h,step}=meta, size=w*h;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  const uniforms={showReef:{value:false}};
  const geometry=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(size*3),3);
  const height=mm=>mm===-32768?0:(mm/1000+10)*exaggeration;
  const baseline=new T.BufferAttribute(Float32Array.from(grids[0],height),1);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('baseline',baseline);
  geometry.setAttribute('habitat',new T.BufferAttribute(habitats,1));
  const indices=[], edges=[];
  const good=i=>i>=0&&i<size&&grids[0][i]!==-32768;
  const cell=i=>i>=0&&i<size-w&&i%w!==w-1&&good(i)&&good(i+1)&&good(i+w)&&good(i+w+1);
  for(let i=0;i<size;i++){
    xyz.setXYZ(i,(i%w-(w-1)/2)*step,0,(Math.floor(i/w)-(h-1)/2)*step);
    if(!cell(i))continue;
    indices.push(i,i+w,i+1,i+1,i+w,i+w+1);
    if(!cell(i-w))edges.push(i,i+1);
    if(!cell(i+w))edges.push(i+w,i+w+1);
    if(!cell(i-1))edges.push(i,i+w);
    if(!cell(i+1))edges.push(i+1,i+w+1);
  }
  geometry.setIndex(indices);
  const reef=coralLayer(meta,habitats,cell,xyz);
  uniforms.cover={value:reef.cover};
  uniforms.extent={value:reef.extent};
  reef.group.visible=false;
  scene.add(reef.group);
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment
  }));
  const walls=new T.BufferGeometry(), wallPos=new T.BufferAttribute(new Float32Array(edges.length*6),3);
  walls.setAttribute('position',wallPos);
  const quads=[];
  for(let i=0;i<edges.length;i+=2){
    const j=i*2;
    quads.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  walls.setIndex(quads);
  const sides=new T.Mesh(walls,new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:`varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:sideShader}));
  scene.add(mesh,sides);
  let year=1,mode='terrain',yaw=-.43,tilt=.50,zoom=1,panX=0,panY=0;
  const labels=document.querySelector('#labels');
  const stage=canvas.parentElement;
  const samples=[{i:45*w+135},{i:225*w+195},{i:195*w+405}];
  const point=new T.Vector3();
  let selected=null;
  for(const s of samples){
    const marker=document.createElement('button');
    marker.className='marker';
    marker.innerHTML=`<span>${meta.types[habitats[s.i]]}</span>`;
    marker.onclick=()=>select(s.i);
    s.button=marker;
    labels.append(marker);
  }
  const pin=document.createElement('div');
  pin.className='marker';
  pin.style.pointerEvents='none';
  labels.append(pin);
  function position(i,el){
    point.fromBufferAttribute(xyz,i).project(camera);
    const x=point.x*.5+.5,y=.5-point.y*.5;
    el.style.left=x*100+'%';el.style.top=y*100+'%';
    el.hidden=x<.09||x>.9||y<.14||y>.96;
  }
  function draw(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const span=Math.max(1340*height/width,Math.max(850,1060*Math.sin(tilt)+260*Math.cos(tilt)))/zoom;
    camera.left=panX-span*width/height/2;camera.right=panX+span*width/height/2;
    camera.top=panY+span/2;camera.bottom=panY-span/2;
    camera.position.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(2700);
    camera.lookAt(0,0,0);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    for(const [k,s] of samples.entries()){
      position(s.i,s.button);
      if(selected!=null||width<640&&k!==1||width<920&&k===2||Math.abs(Math.sin(yaw))>.88||
        mode==='reef'&&zoom>2)s.button.hidden=true;
    }
    if(selected!=null)position(selected,pin);else pin.hidden=true;
    stage.classList.toggle('close-view',zoom>1.15);
  }
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    draw();
  }
  function shape(){
    xyz.needsUpdate=true;
    if(reef.group.visible)reef.attach(baseline);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    for(let k=0;k<edges.length;k++){
      const i=edges[k],x=xyz.getX(i),z=xyz.getZ(i);
      wallPos.setXYZ(2*k,x,xyz.getY(i),z);
      wallPos.setXYZ(2*k+1,x,-186,z);
    }
    wallPos.needsUpdate=true;
    walls.computeBoundingSphere();
    draw();
  }
  let frame;
  function update(next,view,animate=true){
    cancelAnimationFrame(frame);
    const from=xyz.array.filter((_,j)=>j%3===1);
    const moving=animate&&year!==next&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=moving?(view==='reef'?1600:700):0;
    year=next;mode=view;
    reef.group.visible=mode==='reef';
    uniforms.showReef.value=reef.group.visible;
    const start=performance.now();
    function tick(now){
      const t=duration?Math.min(1,(now-start)/duration):1;
      const eased=t*t*(3-2*t);
      for(let i=0;i<size;i++){
        const target=height(grids[year][i]);
        xyz.setY(i,from[i]+(target-from[i])*eased);
      }
      shape();
      if(t<1)frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function mark(i){selected=i;draw();}
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  function pan(dx,dy){
    const scale=(camera.top-camera.bottom)/canvas.clientHeight;
    panX=clamp(panX-dx*scale,-500,500);panY=clamp(panY+dy*scale,-380,380);
    draw();
  }
  function magnify(factor,x=0,y=0){
    const previous=zoom;
    zoom=clamp(zoom*factor,.72,14);
    const adjust=previous/zoom-1;
    pan(adjust*x,adjust*y);
  }
  function reset(){yaw=-.43;tilt=.50;zoom=1;panX=panY=0;select(null);}
  function orbit(dx,dy){yaw-=dx;tilt=clamp(tilt+dy,.12,1.54);draw();}
  const active=new Map();
  let distance=0,travel=0;
  function span(){
    const [a,b]=active.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);active.set(e.pointerId,e);
    if(active.size===1)travel=0;
    if(active.size===2){distance=span();travel=100;}
  };
  canvas.onpointermove=e=>{
    const prev=active.get(e.pointerId);
    if(!prev)return;
    active.set(e.pointerId,e);
    const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY;
    if(active.size===2){
      pan(dx/2,dy/2);
      const d=span();magnify(d/Math.max(distance,1));distance=d;return;
    }
    travel+=Math.hypot(dx,dy);
    if(travel>4){
      if(e.shiftKey||e.buttons===2)pan(dx,dy);
      else orbit(dx*.006,dy*.005);
    }
  };
  canvas.onpointercancel=e=>active.delete(e.pointerId);
  canvas.onpointerup=e=>{
    if(!active.delete(e.pointerId)||travel>4)return;
    const r=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
    const hit=ray.intersectObject(mesh)[0];
    if(!hit){select(null);return;}
    const {a,b,c}=hit.face;
    const dist=i=>point.fromBufferAttribute(xyz,i).distanceToSquared(hit.point);
    select([a,b,c].sort((i,j)=>dist(i)-dist(j))[0]);
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    magnify(Math.exp(-e.deltaY*.0015),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2);
  },{passive:false});
  canvas.onkeydown=e=>{
    const actions={ArrowLeft:()=>orbit(-.1,0),ArrowRight:()=>orbit(.1,0),ArrowUp:()=>orbit(0,.09),
      ArrowDown:()=>orbit(0,-.09),Home:reset,'+':()=>magnify(1.22),'=':()=>magnify(1.22),'-':()=>magnify(.82)};
    if(actions[e.key]){e.preventDefault();actions[e.key]();}
  };
  document.querySelector('#in').onclick=()=>magnify(1.22);
  document.querySelector('#out').onclick=()=>magnify(.82);
  document.querySelector('#reset').onclick=reset;
  new ResizeObserver(resize).observe(canvas);
  resize();
  return {update,mark};
}
