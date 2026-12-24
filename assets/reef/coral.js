// A fixed, illustrative planting plan. Habitat and attachment points come from
// the survey grid; no colony shape, color or size is a biological observation.
const T=window.THREE, tau=Math.PI*2;
const v=(...args)=>new T.Vector3(...args);
const light=`
  uniform mat4 projectionMatrix;
  float shimmer(vec2 p){
    p*=.156;
    p+=.51*sin(p.yx*1.35+sin(p*.82));
    float a=sin(p.x+.9*cos(p.y))+sin(p.y*1.27+.8*cos(p.x))+sin(dot(p,vec2(.74,-1.14)));
    return pow(max(0.,1.-abs(a)*.83),5.);
  }
  vec3 water(vec3 c,vec3 q){
    float shallow=smoothstep(-120.,112.,q.y);
    float rays=sin(q.x*.024+q.z*.013+q.y*.011)+.45*sin(q.x*.088-q.z*.016+q.y*.021);
    float beam=.095*rays+.19*shimmer(q.xz+q.y*.16);
    c*=vec3(.81,.99,1.)+vec3(.22,.06,-.06)*shallow+beam;
    // In the close view, let distant colonies recede into blue water.
    float close=smoothstep(.004,.016,projectionMatrix[1][1]);
    float back=smoothstep(-.58,.84,(projectionMatrix*viewMatrix*vec4(q,1.)).y);
    float haze=.04+.13*(1.-shallow)+.09*smoothstep(15.,400.,-q.z)+close*.41*back;
    return mix(c,vec3(.016,.34,.42),haze);
  }`;

export const naturalSurface=`
  uniform sampler2D cover;
  uniform vec2 extent;
  ${light}
  vec3 bottomColor(vec3 q,vec3 norm,float rise){
    vec2 p=q.xz;
    vec3 mask=texture2D(cover,p/extent+.5).rgb;
    float grit=noise(p*.84),fine=noise(p*.31),mottle=noise(p*.077);
    float reef=smoothstep(.22,.83,mask.r+.55*(fine-.5)+.36*(mottle-.5));
    float slope=1.-max(0.,norm.y);
    float sun=max(0.,dot(norm,normalize(vec3(-.52,.88,-.32))));
    float shallows=smoothstep(-86.,94.,q.y);
    float ripples=sin(p.y*2.2+.4*p.x+mottle*8.+sin(p.x*.18));
    vec3 sand=mix(vec3(.42,.67,.64),vec3(.97,.914,.71),shallows);
    sand*=.89+.13*mottle+.05*ripples+.09*grit;
    vec3 stone=mix(vec3(.084,.26,.27),vec3(.54,.57,.34),smoothstep(.14,.86,mottle*.36+grit*.3+fine*.34));
    stone=mix(stone,vec3(.52,.31,.34),.72*smoothstep(.48,.88,noise(p*.18+24.)));
    vec3 c=mix(sand,stone,clamp(reef+slope*.67,0.,1.));
    c=mix(c,vec3(.16,.395,.246)*(.56+grit),mask.g);
    // Show net deposits over the 2016 habitat. A fixed, uneven fringe lets
    // the edge of each sand patch advance and retreat as the survey morphs.
    float fringe=.18*(mottle-.5)+.09*(fine-.5)+.025*ripples;
    float drift=smoothstep(.14,.51,rise+fringe)*smoothstep(0.,.18,rise);
    vec3 deposit=mix(vec3(.70,.77,.62),vec3(1.,.88,.62),.42+.48*shallows);
    deposit*=.94+.05*grit+.06*ripples+.07*mottle;
    c=mix(c,deposit,drift*clamp(mask.r+mask.g+.35,0.,1.));
    c*=.56+.53*sun+.1*norm.y;
    c*=1.-.68*mask.b*(1.-.91*drift);
    return water(c,q);
  }`;

const colonyVertex=`
  attribute vec3 tint;
  attribute float detail;
  varying vec3 paint,normalV,local,world;
  varying float accent;
  void main(){
    vec4 pos=instanceMatrix*vec4(position,1.);
    world=pos.xyz;
    normalV=normalize(mat3(instanceMatrix)*normal);
    paint=tint; accent=detail; local=position;
    gl_Position=projectionMatrix*modelViewMatrix*pos;
  }`;
const colonyFragment=`
  varying vec3 paint,normalV,local,world;
  varying float accent;
  uniform float brain;
  ${light}
  void main(){
    vec3 n=normalize(normalV);
    if(!gl_FrontFacing)n=-n;
    vec3 sun=normalize(vec3(-.52,.88,-.32));
    vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
    float lightness=.64+.48*max(0.,dot(n,sun))+.13*n.y;
    vec3 q=local*32.;
    float folds=sin(q.x+2.*sin(q.y*.57+q.z*.46))+sin(q.z+1.7*cos(q.x*.61-q.y*.5))+sin(q.y);
    float lines=smoothstep(.035,.62,abs(folds));
    float nearDetail=1.-smoothstep(.5,2.6,length(fwidth(q)));
    float relief=mix(1.,.56+.56*lines,brain*nearDetail);
    vec3 color=paint*lightness*relief*(.69+.31*smoothstep(-.05,.59,local.y));
    color=mix(color,vec3(1.,.89,.69),.56*max(accent,0.));
    color*=1.+.86*min(accent,0.);
    color+=.09*pow(1.-abs(dot(eye,n)),3.);
    gl_FragColor=vec4(water(color,world),1.);
  }`;

// Each prototype is a set of tapered sweeps and lobes, instanced across the reef.
function prototype(type,random){
  const vertices=[],indices=[],marks=[];
  function ring(count,fn,previous){
    const first=marks.length;
    for(let i=0;i<count;i++){
      const [p,detail=0]=fn(i*tau/count,i);
      vertices.push(p.x,p.y,p.z);marks.push(detail);
      if(previous!=null){
        const j=(i+1)%count;
        indices.push(previous+i,first+i,previous+j,previous+j,first+i,first+j);
      }
    }
    return first;
  }
  function limb(a,b,r,s,tip=0,facets=5){
    const axis=b.clone().sub(a).normalize();
    const u=v().crossVectors(axis,Math.abs(axis.x)>.85?v(0,0,1):v(1,0,0)).normalize();
    const z=v().crossVectors(u,axis);
    function section(center,radius,mark,prev){
      return ring(facets,t=>[center.clone().addScaledVector(u,radius*Math.cos(t))
        .addScaledVector(z,radius*Math.sin(t)),mark],prev);
    }
    const end=section(b,s,tip,section(a,r,0));
    if(tip) section(b.clone().addScaledVector(axis,s*.68),.001,tip,end);
  }
  if(type==='antler'){
    const root=v(0,-.22,0);
    for(let k=0;k<7;k++){
      const angle=tau*k/7, radius=.32+random()*.48;
      const joint=v(radius*Math.cos(angle),.32+random()*.34,radius*Math.sin(angle));
      limb(root,joint,.125,.072);
      for(let j=-1;j<=1;j++){
        const yaw=angle+j*1.34;
        const end=joint.clone().add(v(Math.cos(yaw)*.29,.18+random()*.38,Math.sin(yaw)*.29));
        limb(joint,end,.075,.041,.37);
        const fork=end.clone().lerp(joint,.36);
        limb(fork,fork.clone().add(v(.15*Math.sin(yaw),.27,-.15*Math.cos(yaw))),.048,.022,.9);
      }
    }
  }else if(type==='fan'){
    function split(start,angle,len,level){
      const end=start.clone().add(v(Math.sin(angle)*len,Math.cos(angle)*len,(random()-.5)*len*.56));
      limb(start,end,.006+level*.009,.005+level*.006,level===0?.6:0,4);
      if(level)for(const side of [-1,1])split(end,angle*.83+side*(.22+random()*.56),len*.77,level-1);
    }
    const joint=v(0,.17,0);
    limb(v(0,-.29,0),joint,.09,.066);
    for(const angle of [-1.18,-.48,.04,.65,1.21])split(joint,angle,.39,4);
  }else if(type==='plate'){
    limb(v(0,-.3,0),v(0,.84,0),.21,.094);
    for(let k=0;k<5;k++){
      const angle=k*2.4, radius=.55+random()*.24-k*.052;
      const cx=.37*Math.cos(angle),cz=.37*Math.sin(angle);
      let prev;
      for(const [r,dy,edge] of [[.01,-.07,0],[.82,-.01,0],[1,.08,.74],[.94,.1,.95],[.72,.06,.12],[.01,.015,0]]){
        prev=ring(19,t=>{
          const spread=r*radius*(1+.12*Math.sin(5*t+k)+.09*Math.sin(3*t));
          return [v(cx+spread*Math.cos(t),.12+.16*k+dy+r*(.087*Math.sin(t+angle)+.025*Math.cos(5*t)),cz+spread*Math.sin(t)),edge];
        },prev);
      }
    }
  }else if(type==='sponge'){
    for(let k=0;k<6;k++){
      const t=tau*k/6, height=.53+.8*random(),radius=.112+random()*.117;
      let prev;
      for(const [h,r,m] of [[-.17,.65,0],[.54,1,0],[.96,.83,.1],[1,.92,.82],[1,.63,.6],[.88,.57,-.65],[.5,.06,-1]]){
        prev=ring(9,a=>[v((.23+h*.22)*Math.cos(t)+radius*r*Math.cos(a),height*h,(.23+h*.22)*Math.sin(t)+radius*r*Math.sin(a)),m],prev);
      }
    }
  }else if(type==='grass'){
    for(let k=0;k<18;k++){
      const x=random()-.5,z=random()-.5;
      limb(v(x,-.13,z),v(x+.23+random()*.26,.32+random()*.55,z+.18*random()),.054,.006,.21,3);
    }
  }else{
    for(let k=0;k<3;k++){
      const cx=k?.55*Math.cos(3*k):0,cz=k?.45*Math.sin(k*4):0,r=k?.39:.73;
      let prev;
      for(let j=0;j<=7;j++){
        const a=j===7?Math.PI/2:j*.33-.76;
        prev=ring(13,t=>{
          const rad=r*(1+.067*Math.cos(5*t+k)+.04*Math.sin(7*t+j));
          return [v(cx+rad*Math.cos(a)*Math.cos(t),.09+rad*Math.sin(a),cz+rad*Math.cos(a)*Math.sin(t))];
        },prev);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('detail',new T.Float32BufferAttribute(marks,1));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function coralLayer(meta,habitats,cell,xyz){
  const {w,h,step}=meta;
  const group=new T.Group();
  let seed=31415;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const plans={
    antler:['#fa9b76','#ffc477','#f4826c','#edb364','#e6d592'],
    plate:['#d87654','#da9052','#c36265','#ec9a78','#a482ae'],
    sponge:['#ffb527','#fc8946','#bf557d','#ffc557'],
    fan:['#ce7fce','#ee7499','#b896ef','#e06590'],
    mound:['#cda558','#8fb26f','#c2bd6e','#5fa999','#b6846c','#84b8a4'],
    grass:['#649c47','#9eb957','#4b8e61']
  };
  const batches=Object.fromEntries(Object.keys(plans).map(key=>[key,[]]));
  const pixels=new Uint8Array(w*h*4);
  const cover=new T.DataTexture(pixels,w,h);
  cover.minFilter=cover.magFilter=T.LinearFilter;
  for(let i=0;i<w*h;i++){
    pixels[i*4]=[25,0,15,110,155,232,250,255,16][habitats[i]];
    pixels[i*4+1]=habitats[i]===2?230:0;
  }
  function plant(i,type,r){
    const colors=plans[type];
    const tint=new T.Color(colors[Math.floor(random()*colors.length)]).convertLinearToSRGB();
    tint.multiplyScalar(.8+random()*.28);
    batches[type].push({i,r,tint,angle:random()*tau});
    // Ambient contact shading is baked once in horizontal survey coordinates.
    const radius=Math.ceil(1.25*r/step);
    for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
      const shade=Math.max(0,1-(x*x+y*y)/(radius*radius));
      const k=4*(i+y*w+x)+2;
      pixels[k]=Math.max(pixels[k],220*shade*shade);
    }
  }
  const types=['mound','mound','mound','plate','plate','antler','antler','fan','sponge'];
  for(let y=9;y<h-9;y+=4)for(let x=9;x<w-9;x+=4){
    const i=(y+Math.floor(random()*4))*w+x+Math.floor(random()*4);
    if(!cell(i)||!cell(i-w-1))continue;
    const habitat=habitats[i];
    if(habitat===2){plant(i,'grass',4+random()*5);continue;}
    if(habitat<3||habitat>7)continue;
    const patch=.56+.24*Math.sin(x*.142+Math.sin(y*.21)*2)+.19*Math.cos(y*.22+x*.08);
    const likelihood=habitat===3?.08:habitat===4?.27:1;
    if(random()>likelihood*patch)continue;
    const type=types[Math.floor(random()*types.length)];
    const factor=type==='sponge'?.78:type==='fan'?1.25:1;
    plant(i,type,(3.8+random()**2*9.5)*factor);
  }
  cover.needsUpdate=true;
  const groups=[];
  for(const [type,sites] of Object.entries(batches)){
    if(!sites.length)continue;
    const geo=prototype(type,random);
    const colors=new Float32Array(sites.length*3);
    geo.setAttribute('tint',new T.InstancedBufferAttribute(colors,3));
    const material=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:colonyVertex,
      fragmentShader:colonyFragment,uniforms:{brain:{value:type==='mound'?1:0}}});
    const mesh=new T.InstancedMesh(geo,material,sites.length);
    mesh.frustumCulled=false;
    const matrix=new T.Matrix4();
    sites.forEach(({i,r,angle,tint},k)=>{
      matrix.makeRotationY(angle).scale(v(r,r*(1+random()*.6),r));
      matrix.setPosition(xyz.getX(i),0,xyz.getZ(i));
      mesh.setMatrixAt(k,matrix);
      tint.toArray(colors,3*k);
    });
    group.add(mesh);
    groups.push({mesh,sites});
  }
  function attach(base){
    for(const {mesh,sites} of groups){
      const attr=mesh.instanceMatrix;
      // Deposits hide colonies by depth testing, not by fading or scaling.
      // Where the bed falls below the original surface, avoid floating roots.
      sites.forEach(({i},k)=>{attr.array[k*16+13]=Math.min(base.getX(i),xyz.getY(i));});
      attr.needsUpdate=true;
    }
  }
  return {group,attach,cover,extent:new T.Vector2(w*step,h*step)};
}
