// The beach and water share a world-space grid. Positive Z points out to sea.
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x));
const mix = (a,b,t) => a+(b-a)*t;
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
function randomSource(seed) {
  return () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
const random=randomSource(4723);
const lattice=Float32Array.from({length:65536},()=>random());
function noise(x,z) {
  const i=Math.floor(x), j=Math.floor(z);
  const at=(a,b)=>lattice[(a&255)+((b&255)<<8)];
  const u=smooth(0,1,x-i), v=smooth(0,1,z-j);
  return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);
}
const sq=x=>x*x;
function coast(x) {
  return 2.8-2.45*Math.sin(x*.32-.47)+1.25*Math.cos(x*.64+.3)+1.5*(noise(x*.43,8)-.5);
}
function creek(z) {return 4.7+Math.sin(z*.53)*1.55+.7*Math.cos(z*1.12)}
function elevation(x,z,line) {
  const bend=noise(x*.52,z*.52)-.5, broad=noise(x*.21,z*.21)-.5;
  const inland=line-z;
  let y=Math.min(.53+.073*Math.max(0,-z-5),inland*.25)-.08;
  y+=.38*broad+.13*bend+.055*(noise(x*1.6,z*1.6)-.5);
  // Branching channels, hollows, and a chain of offshore bars.
  const channel=Math.min(Math.abs(x-creek(z)),Math.abs(x+10+2.5*Math.sin(z*.45+1)),
    Math.abs(x-20-1.85*Math.cos(z*.68)),Math.abs(x+23+Math.sin(z*.64)));
  const c=channel+.45*bend+.35*broad;
  y=Math.min(y,-.42+.19*c*c+.16*broad+.055*bend+Math.max(0,-z-12)*.36);
  const pools=[[-5.6,-2.9,3.1,2.35],[7.6,-5.1,4,2.6],[-15,-7,4,2.1],
    [14,1,3,3],[-21,1.5,3.6,2.8],[23,-7,3,2.7],[1,-10,3.5,2.4]];
  for (const [px,pz,w,h] of pools) {
    const d=sq((x-px)/w)+sq((z-pz)/h)+.32*bend+.3*broad;
    y=Math.min(y,-.56+.57*d+.08*bend);
  }
  const bar=z-6.7+Math.sin(.52*x)*1.65+2*broad-(line-coast(x));
  y=Math.max(y, .09-.24*bar*bar+.47*Math.sin(.54*x-1)+.28*bend-.25);
  return Math.max(-3.8,y);
}

// Tileable grain, light caustics, and cellular foam. Generated locally, once.
function makeTextures() {
  const n=512, data=new Uint8Array(n*n*4), sand=new Uint8Array(n*n*4);
  const points=Array.from({length:144},()=>[.12+random()*.76,.12+random()*.76]);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const x=i/n*12,z=j/n*12,k=(i+n*j)*4;
    let d1=10,d2=10;
    for(let a=Math.floor(x)-1;a<=Math.floor(x)+1;a++)
      for(let b=Math.floor(z)-1;b<=Math.floor(z)+1;b++){
        const p=points[(a+12)%12+12*((b+12)%12)];
        const d=sq(a+p[0]-x)+sq(b+p[1]-z);
        if(d<d1){d2=d1;d1=d} else if(d<d2)d2=d;
      }
    const edge=Math.sqrt(d2)-Math.sqrt(d1);
    data[k]=random()*255;
    data[k+1]=255*Math.exp(-edge*12);
    data[k+2]=255*clamp(1-edge*1.75);
    data[k+3]=255*clamp(Math.sqrt(d1));
    const grain=clamp(.92+.14*(random()-.5)-(random()>.993?.19:0));
    sand[k]=sand[k+1]=sand[k+2]=grain*255;sand[k+3]=255;
  }
  function texture(buf) {
    const tex=new THREE.DataTexture(buf,n,n);
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps=tex.needsUpdate=true;
    return tex;
  }
  const grain=texture(sand);
  grain.repeat.set((world.cols-1)*world.step/4,(world.rows-1)*world.step/4);
  return {grain,patterns:texture(data)};
}

function createShore(scene) {
  const {step,cols,rows}=world,size=cols*rows;
  const width=(cols-1)*step,length=(rows-1)*step;
  const grid=new THREE.PlaneGeometry(width,length,cols-1,rows-1);
  grid.rotateX(-Math.PI/2);
  const pos=grid.attributes.position;
  const colors=new THREE.BufferAttribute(new Float32Array(3*size),3);
  grid.setAttribute('color',colors);
  const {grain,patterns}=makeTextures();
  const bed=new THREE.Mesh(grid,new THREE.MeshStandardMaterial({
    vertexColors:true,map:grain,roughness:.91
  }));
  bed.receiveShadow=true;scene.add(bed);
  const interior=createInterior(scene);
  const floats=()=>new Float32Array(size);
  const sand=floats(), moisture=floats(), tint=floats();
  const phase=floats(), exposure=floats();
  const occlusion=floats().fill(1);
  const normals=grid.attributes.normal;
  for(const attr of [pos,colors,normals])attr.setUsage(THREE.DynamicDrawUsage);
  buildProfiles();
  const albedo=new Float32Array(size*3),erosion=floats();
  function paint(i) {
    const shade=tint[i]*occlusion[i]*(1-.38*moisture[i]),k=3*i;
    colors.setXYZ(i,albedo[k]*shade,albedo[k+1]*shade,albedo[k+2]*shade);
  }
  for(let i=0;i<size;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const {h,dist}=terrainAt(x,z,albedo,i,erosion);
    sand[i]=h;
    pos.setY(i,h);
    tint[i]=.83+.18*noise(x*.42,z*.42)+.1*noise(2*x,z*2)+.06*noise(x*4,z*5);
    moisture[i]=.9*(1-smooth(.06,.45,h));
    paint(i);
    exposure[i]=smooth(-4,1.3,dist)*.89+.11;
    const waveZ=z<3?z:z<48?6-z:z-90;
    const coastal=mix(waveZ+14,dist,smooth(4,12,Math.abs(z-3)));
    phase[i]=waveZ*.78+.28*coastal+.81*Math.sin(.62*x+.17*z)+.48*Math.sin(.86*x-.5*z)
      +.46*noise(x*.72,z*.7);
  }
  // A regular height field only needs four neighboring samples per normal.
  // Include a one-cell halo around the changed rows for lighting continuity.
  function updateNormals(start,end){
    const first=Math.max(cols,start-cols),last=Math.min(size-cols,end+cols);
    const out=normals.array;
    for(let i=first;i<last;i++){
      if(i%cols===0||i%cols===cols-1)continue;
      const x=sand[i-1]-sand[i+1],z=sand[i-cols]-sand[i+cols];
      const r=1/Math.sqrt(x*x+4*step*step+z*z);
      out[3*i]=x*r;out[3*i+1]=2*step*r;out[3*i+2]=z*r;
    }
    upload(normals,first,last);
  }
  function upload(attr,first,end){
    attr.clearUpdateRanges();
    attr.addUpdateRange(3*first,3*(end-first));
    attr.needsUpdate=true;
  }
  updateNormals(0,size);
  function shade(x,z,r) {
    const u=(x+width/2)/step,v=(z+length/2)/step,w=r*1.65/step;
    for(let a=Math.ceil(u-w);a<=u+w;a++)for(let b=Math.ceil(v-w);b<=v+w;b++){
      const i=a+b*cols;
      const darkness=1-smooth(.18,1,(sq(a-u)+sq(b-v))/sq(w));
      occlusion[i]=Math.min(occlusion[i],1-.46*darkness);
      paint(i);
    }
  }
  function sample(field,x,z,stride=1){
    const u=clamp((x+width/2)/step,0,cols-1.001),v=clamp((z+length/2)/step,0,rows-1.001);
    const i=(Math.floor(u)+cols*Math.floor(v))*stride,j=i+cols*stride,s=u%1,t=v%1;
    return mix(mix(field[i],field[i+stride],s),mix(field[j],field[j+stride],s),t);
  }
  function applyGround(data){
    let low=size,high=-1;
    for(let i=0;i<size;i++){
      if(sand[i]===data[i])continue;
      low=Math.min(low,i);high=i;
      sand[i]=data[i];
      pos.array[3*i+1]=sand[i];
    }
    if(high>=low){
      upload(pos,low,high+1);
      updateNormals(low,high+1);
    }
    low=size;high=-1;
    for(let i=0;i<size;i++){
      if(moisture[i]===data[size+i])continue;
      low=Math.min(low,i);high=i;
      moisture[i]=data[size+i];paint(i);
    }
    if(high>=low)upload(colors,low,high+1);
  }
  function waterMap(){
    const tex=new THREE.DataTexture(null,cols,rows);
    tex.magFilter=tex.minFilter=THREE.LinearFilter;
    return tex;
  }
  let surface=waterMap(),previousSurface=waterMap(),blend=1;
  let worker,local,queued,current,prior,requestedTime=0;
  const inputs=()=>({cols,base:sand.slice(),phase,exposure,moisture:moisture.slice(),
    erosion,step});
  function useLocal(){
    worker?.terminate();worker=null;
    local=createSurf(inputs());
  }
  try{
    if(location.protocol==='file:')useLocal();
    else {
      worker=new Worker('surf.js?v=12');
      worker.onmessage=({data})=>{queued=data};
      worker.onerror=()=>{
        useLocal();
        queued=local({t:requestedTime});
      };
      worker.postMessage({init:inputs()});
    }
  }catch{useLocal()}
  // Only one outstanding request, even when the journal or tab is paused.
  // Transfer the retired buffers back instead of allocating on every tick.
  function request(t,pixels,ground){
    requestedTime=t;
    const location=cabin.indoors?cabinSite:player;
    const request={t,pixels,ground,x:location.x,z:location.z};
    if(local){queued=local(request);return}
    const buffers=[];
    if(pixels)buffers.push(pixels.buffer);
    if(ground)buffers.push(ground.buffer);
    worker.postMessage(request,buffers);
  }
  let started=false;
  function update(t){
    if(!started){started=true;request(t)}
    if(queued && (!current || t>=current.t)){
      const retired=prior?.pixels;
      prior=current;current=queued;queued=null;
      [previousSurface,surface]=[surface,previousSurface];
      surface.image.data=current.pixels;
      surface.needsUpdate=true;
      if(current.ground)applyGround(current.ground);
      request(Math.max(current.t+(cabin.indoors||player.z<frontier-24?.35:1/30),t+1/60),retired,current.ground);
    }
    if(!current)return false;
    blend=prior?clamp((t-prior.t)/(current.t-prior.t)):1;
    return true;
  }
  function visibleRows(z,radius){
    interior.visible(z,radius);
    const first=Math.max(Math.round((frontier+length/2)/step),Math.floor((z+length/2-radius)/step));
    const end=Math.min(rows-1,Math.ceil((z+length/2+radius)/step));
    const indices=(cols-1)*6;
    bed.visible=end>first;
    grid.setDrawRange(first*indices,Math.max(0,end-first)*indices);
  }
  return {update,patterns,bed,shade,visibleRows,updateLiquids:interior.updateLiquids,
    height:(x,z)=>z<frontier?interior.height(x,z):sample(sand,x,z),
    water(x,z){
      if(z<frontier)return wildWater(x,z);
      const a=sample((prior||current).pixels,x,z,4),b=sample(current.pixels,x,z,4);
      const surface=mix(a,b,blend)/255-.4;
      return z< -56&&Math.abs(x)<12?surface*smooth(frontier,-56,z):surface;
    },
    get surface(){return surface},
    get previousSurface(){return prior?previousSurface:surface},
    get blend(){return blend},
    get tide(){return current?.tide??-.142}
  };
}

// Render the whole beach to a color/depth pair. Reconstructing the visible
// floor keeps submerged rocks, animals, and the explorer in the same water.
function createSea(renderer,scene,camera,shore) {
  const buffer=new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1)});
  const screen=new THREE.Scene(), quadCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const rings=Array.from({length:8},()=>new THREE.Vector3(0,0,-10));
  const uniforms={
    beach:{value:buffer.texture},distanceMap:{value:buffer.depthTexture},
    waves:{value:null},previousWaves:{value:null},blend:{value:1},pattern:{value:shore.patterns},
    waveSpan:{value:new THREE.Vector2(world.cols*world.step,world.rows*world.step)},
    shallowColor:{value:new THREE.Vector3(...beach.water)},deepColor:{value:new THREE.Vector3(...beach.deep)},
    absorption:{value:beach.id==='wells'?1.63:beach.id==='flats'?1.68:1},
    reflections:{value:beach.id==='flats'?.24:beach.id==='moss'?.145:beach.id==='wells'?.046:.085},
    clock:{value:0},inverseView:{value:new THREE.Matrix4()},span:{value:new THREE.Vector2()},
    eye:{value:camera.position},center:{value:new THREE.Vector3()},heading:{value:new THREE.Vector2()},
    focalDepth:{value:0},pixelStep:{value:new THREE.Vector2()},eyeLevel:{value:false},
    ripples:{value:rings},night:{value:0},mist:{value:0},dusk:{value:0},
    lamp:{value:new THREE.Vector3()},poolView:{value:0},rainfall:{value:0},
    skiff:{value:new THREE.Vector4()},diveMix:{value:0}
  };
  const material=new THREE.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 st;
    uniform sampler2D beach,distanceMap,waves,previousWaves,pattern;
    uniform float clock,blend,night,mist,dusk,poolView,rainfall,diveMix;
    uniform vec3 lamp,eye,center;
    uniform float focalDepth;
    uniform vec2 pixelStep;
    uniform bool eyeLevel;
    uniform vec2 heading;
    uniform vec3 shallowColor,deepColor;
    uniform float absorption,reflections;
    uniform mat4 inverseView;
    uniform vec2 span,waveSpan;
    uniform vec3 ripples[8];
    uniform vec4 skiff;
    vec3 world(vec2 uv){
      vec4 hit=inverseView*vec4(uv*2.-1.,texture2D(distanceMap,uv).r*2.-1.,1.);
      return hit.xyz/hit.w;
    }
    vec4 sea(vec2 p){
      vec2 uv=.5+p/waveSpan;
      return mix(texture2D(previousWaves,uv),texture2D(waves,uv),blend);
    }
    float n(vec2 p){return texture2D(pattern,p/512.).r;}
    float cloud(vec2 p){return .52*n(p)+.3*n(2.13*p)+.18*n(4.37*p);}
    float chop(vec2 p,float t){
      return .46*n(p*vec2(2.6,5.6)+vec2(t,t*1.6))
           + .34*n(p*vec2(5.3,9.7)-vec2(t*.84,t*.92))
           + .20*n(p*vec2(12.,19.)+vec2(.3,t*2.));
    }
    vec2 waveNormal(vec2 uv,float t){
      float h=chop(uv,t);
      return vec2(chop(uv+vec2(.045,0.),t),chop(uv+vec2(0.,.045),t))-h;
    }
    float disturbances(vec2 p,float t,inout vec2 normal){
      float rings=0.;
      for(int i=0;i<8;i++){
        float age=t-ripples[i].z;
        if(age>0. && age<1.6){
          vec2 r=p-ripples[i].xy;
          float d=length(r)-age*.93;
          float wave=exp(-abs(d)*19.)*(1.-age/1.6);
          normal+=wave*r*.31;
          rings+=wave;
        }
      }
      return rings;
    }
    vec3 refractBed(vec3 color,vec2 bend,float level){
      bend=vec2(dot(bend,heading),dot(bend,vec2(heading.y,-heading.x)))/span;
      vec2 offset=clamp(st+bend,vec2(.001),vec2(.999));
      if(world(offset).y<level)return texture2D(beach,offset).rgb;
      return color;
    }
    float caustics(vec2 uv,vec2 drift){
      float a=texture2D(pattern,uv+drift).g;
      float b=texture2D(pattern,uv.yx*1.23-drift*.81).g;
      return .39*(a+b)+2.1*a*b;
    }
    ${freshwaterShader}
    // Keep the focused depth band sharp and soften nearer and farther
    // surfaces. Reject foreground taps to avoid bright subject halos.
    vec3 lensBlur(vec3 color,float depth){
      float blur=smoothstep(.09,.72,abs(depth-focalDepth)/focalDepth);
      if(blur<.025)return color;
      vec2 offset=vec2(.29,0.);
      vec3 sum=color;
      float weight=1.;
      for(int i=0;i<12;i++){
        vec2 uv=st+offset*pixelStep*blur;
        float other=length(world(uv)-eye);
        float w=smoothstep(.035,.15,abs(other-focalDepth)/focalDepth);
        sum+=texture2D(beach,uv).rgb*w;
        weight+=w;
        offset=mat2(-.737,.675,-.675,-.737)*offset*sqrt(1.+1./(float(i)+1.));
      }
      return sum/weight;
    }
    void main(){
      vec3 floorPos=world(st);
      vec3 color=texture2D(beach,st).rgb;
      if(focalDepth>0.)color=lensBlur(color,length(floorPos-eye));
      vec3 original=color;
      if(absorption>1.1){
        vec2 stone=floorPos.xz+floorPos.y*vec2(.41,.73);
        color*=.71+.58*cloud(stone*vec2(7.,12.));
      }
      float t=clock;
      vec3 plankton=vec3(0.);
      if(floorPos.z<${frontier}.){
        color=freshwater(floorPos,color,t);
      }else if(floorPos.y<.72){
        // Intersect each perspective ray with mean sea level, then correct
        // it for the local wave height. Ripples stay anchored during orbit.
        vec2 slope=(eye.xz-floorPos.xz)/max(.01,eye.y-floorPos.y);
        vec2 p=floorPos.xz-floorPos.y*slope;
        p+=(sea(p).r-.4)*slope;
        vec4 surf=sea(p);
        float depth=surf.r-.4-floorPos.y;
        vec2 flow=vec2(.16*t,.43*t);
        vec2 warp=vec2(cloud(2.3*p+flow),cloud(2.5*p-flow))-.5;
        depth+=.045*warp.y;
        if(depth>-.025){
          vec2 uv=p+warp*.12;
          vec2 normal=waveNormal(uv,t);
          normal+=vec2(sea(p+vec2(.18,0.)).r,sea(p+vec2(0.,.18)).r)-surf.r;
          if(absorption>1.1){
            normal*=mix(.46,1.,smoothstep(2.,7.,p.y));
          }
          float rings=disturbances(p,t,normal);
          float wet=smoothstep(-.015,.045,depth);
          float deep=smoothstep(0.,2.7,depth);
          // In the channel a shallow hit is a swimming animal, not a change
          // in seabed. Keep the surrounding water blue through its silhouette.
          float channel=1.-smoothstep(8.,14.,abs(p.y-2.));
          float swimming=channel*(1.-smoothstep(1.6,2.95,depth));
          vec2 bend=(normal*.36+warp*.12)*min(1.,depth*3.)*(1.-swimming*.66);
          color=refractBed(color,bend,surf.r-.4);
          // Moving caustic network projected onto the bottom.
          vec2 caustic=floorPos.xz*.142+warp*.018+normal*.002;
          color*=1.+caustics(caustic,flow*.021)*smoothstep(.03,.38,depth);
          vec3 ocean=mix(shallowColor,deepColor,max(channel,deep));
          ocean=mix(ocean,deepColor,smoothstep(.22,.92,depth)*smoothstep(1.4,1.63,absorption));
          ocean=mix(ocean,vec3(.47,.38,.19),surf.b*.56);
          vec3 transmission=exp(-vec3(2.4,.94,.85)*max(0.,depth)*absorption*(1.-.66*swimming));
          vec3 water=color*transmission+ocean*(1.-transmission);
          float sky=clamp(reflections+normal.y*.54+warp.x*.16,.015,.38);
          water=mix(water,vec3(.54,.91,1.),sky*(1.-.4*swimming));
          float flicker=normal.y*.93+normal.x*.42+.15*warp.y;
          float sun=smoothstep(.18,.32,flicker);
          water+=vec3(1.,.96,.8)*(sun*1.48+max(0.,flicker)*.17+rings*.62);
          vec2 trail=uv+warp*.31+vec2(.03*sin(t+p.y*2.),.29*t);
          float cells=texture2D(pattern,trail*.27).b;
          float lace=cloud(trail*9.3)*.56+cells*.31+n(trail*38.)*.13;
          float edge=(1.-smoothstep(.0,.061,abs(depth-.028)))*(.13+surf.a*.85);
          float breakLine=smoothstep(.88,.99,surf.a+warp.x*.16);
          float crest=surf.g*(.86+warp.x*.74)+.22*breakLine*(1.-deep);
          float froth=smoothstep(.81,1.12,crest*.73+lace*.92+edge*.63);
          float streak=smoothstep(.94,1.,surf.a+warp.y*.16)*smoothstep(.51,.81,lace);
          water=mix(water,vec3(.93,1.,.97),clamp(froth+.55*edge+.66*streak,0.,1.));
          float wakeLight=0.;
          if(dot(skiff.zw,skiff.zw)>.5){
            vec2 wake=p-skiff.xy;
            float aft=-dot(wake,skiff.zw);
            float side=abs(dot(wake,vec2(skiff.w,-skiff.z)));
            float trail=smoothstep(.4,1.6,aft)*(1.-smoothstep(2.,12.,aft));
            float wedge=1.-smoothstep(.12,.58,abs(side-.47-.29*aft+warp.x*.52));
            float bubbles=(1.-smoothstep(.0,1.1,side))*(1.-smoothstep(2.,7.,aft));
            wakeLight=trail*(wedge+bubbles)*(.19+.7*lace);
            water=mix(water,vec3(.78,1.,.94),wakeLight);
          }
          water=mix(water,color*vec3(.67,1.12,1.25)+vec3(.0,.065,.1),poolView*.89*(1.-channel*deep));
          color=mix(color,water,wet);
          if(night>.01){
            // Plankton congregate in sheltered bays and flash when disturbed.
            float bay=min(distance(p,vec2(0.,-30.)),min(distance(p,vec2(49.,48.)),distance(p,vec2(-84.,48.))));
            float bloom=(1.-smoothstep(16.,32.,bay))*(1.-smoothstep(.54,1.85,depth));
            float colony=smoothstep(.28,.73,cloud(uv*.58+flow*.11)+.12*warp.x);
            float sparks=smoothstep(.8,.97,n(uv*10.+.26*flow));
            float agitation=.82*rings+.67*wakeLight;
            float foam=.6*froth+.48*streak+.36*edge+.23*crest;
            float veil=bloom*(.035+(.12+.4*cells)*colony+foam);
            float flash=(.13+bloom)*(agitation+foam*.66+sparks*(.1+colony*1.35+agitation));
            plankton=night*wet*(veil*vec3(.005,.33,.88)+flash*vec3(.055,1.04,.97)+agitation*vec3(.01,.46,.76));
          }
        }
      }
      // Fade the river current into the live tide across the upper beach.
      if(floorPos.z>=${frontier}.&&floorPos.z< -56.&&abs(floorPos.x)<12.){
        color=mix(freshwater(floorPos,original,t),color,smoothstep(${frontier}.,-56.,floorPos.z));
      }
      float light=lamp.z*(1.-smoothstep(1.,6.,distance(floorPos.xz,lamp.xy)));
      // Bake the actual lamp positions into the night pass, with no
      // additional shadow-casting lights or per-frame uniform updates.
      vec2 street=floorPos.xz-vec2(${marketSite.x},${marketSite.z});
      if(night>.001 && abs(street.x)<26. && street.y<6. && street.y> -14.){
        float nearest=36.;
        ${marketFront.map(p=>`{
          vec2 d=street-vec2(${(p.u+p.s).toFixed(3)},${(p.v+p.c).toFixed(3)});
          nearest=min(nearest,dot(d,d));
        }`).join('\n')}
        float glow=(1.-smoothstep(1.5,26.,nearest))*(1.-smoothstep(5.8,8.,floorPos.y));
        light=max(light,night*.76*glow);
      }
      color*=mix(vec3(1.),vec3(.14,.26,.54),night*(1.-light));
      color+=plankton;
      color*=mix(vec3(1.),vec3(1.24,.73,.57),dusk);
      color+=vec3(.14,.11,.046)*light;
      color=mix(color,vec3(.61,.72,.74)*(1.-night*.79),mist*(.37+.57*st.y));
      if(rainfall>.01){
        vec2 rainUV=gl_FragCoord.xy;
        rainUV.x-=rainUV.y*.23;
        float drops=n(vec2(rainUV.x*.68,rainUV.y*.042+clock*31.));
        color+=rainfall*.36*smoothstep(.81,.97,drops);
      }
      color+=vec3(.0,.048,.071)*poolView;
      float range=distance(floorPos.xz,center.xz);
      float edge=max(smoothstep(165.,183.,abs(floorPos.x)),max(
        smoothstep(91.,114.,floorPos.z),smoothstep(243.,267.,-floorPos.z)));
      float horizon=max(edge,smoothstep(40.,63.,range));
      vec3 sky=mix(vec3(.18,.53,.64),vec3(.68,.85,.88),smoothstep(.3,1.,st.y));
      if(eyeLevel){
        vec3 dir=normalize(floorPos-eye);
        float up=smoothstep(-.08,.74,dir.y);
        sky=mix(vec3(.73,.87,.87),vec3(.105,.43,.79),up);
        vec2 cloudUV=dir.xz/max(.13,dir.y+.22)*4.1+vec2(t*.036,0.);
        sky=mix(sky,vec3(.96,.96,.92),smoothstep(.51,.77,cloud(cloudUV))*.63*up);
        sky=mix(sky,vec3(.98,.46,.26),dusk*(1.-up)*.65);
        sky=mix(sky,vec3(.038,.093,.22),night);
        horizon=max(horizon,step(.999999,texture2D(distanceMap,st).r));
      }
      color=mix(color,sky*(1.-night*.83),horizon);
      if(diveMix>.001){
        // Below the surface: look through the water column instead of a layer
        // of reflections. Light and suspended plankton drift at different rates.
        vec2 uv=floorPos.xz;
        vec2 flow=vec2(.13*t,.2*t);
        vec2 caustic=.132*uv+.024*vec2(cloud(uv+flow),cloud(uv-flow));
        float a=texture2D(pattern,caustic+.012*flow).g;
        float b=texture2D(pattern,caustic.yx*1.21-.016*flow).g;
        float shaft=st.x-.24*st.y;
        float rays=pow(cloud(vec2(shaft*42.+sin(t*.29),t*.36)),3.)*smoothstep(.0,1.3,st.y);
        float lampGlow=lamp.z*(1.-smoothstep(.4,5.3,distance(uv,lamp.xy)));
        float depth=clamp(-floorPos.y*.25,0.,1.);
        vec3 reef=original*mix(vec3(1.,1.06,1.09),vec3(.54,.82,.96),depth);
        reef*=.93+.29*(a+b)+1.18*a*b;
        reef*=mix(vec3(1.),vec3(.17,.39,.67),night*(1.-lampGlow));
        reef+=vec3(.2,.15,.06)*lampGlow;
        float haze=.032+.32*pow(st.y,4.)+.33*dot(st-.5,st-.5)+.37*smoothstep(-.65,.5,floorPos.y);
        vec3 blue=mix(vec3(.002,.08,.19),vec3(.005,.37,.54),st.y)*(1.-night*.74);
        haze=max(haze,max(horizon,smoothstep(7.,36.,range)));
        reef=mix(reef,blue,haze)+vec3(.002,.026,.053)*(1.-night*.74);
        reef+=vec3(.16,.42,.48)*rays*(1.-night*.83);
        vec2 dust=st*span*1.4-vec2(.16*sin(t*.57),.21*t);
        vec2 cell=floor(dust);
        vec2 drift=vec2(n(cell*3.7),n(cell.yx*2.1));
        float mote=1.-smoothstep(.004,.046,length(fract(dust)-.12-.76*drift));
        reef+=vec3(.39,.84,.84)*mote*smoothstep(.67,.96,n(cell*7.2));
        color=mix(color,reef,diveMix);
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  });
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
  let index=0;
  return {
    ripple(x,z,t){rings[index++%rings.length].set(x,z,t)},
    resize(w,h){
      buffer.setSize(w,h);
      uniforms.pixelStep.value.set(1/w,1/h).multiplyScalar(Math.min(7,h*.006));
    },
    render(t,sky,shot=null){
      const eye=shot?.camera??camera,center=shot?.camera.position??focus;
      const input=shot?.buffer??buffer;
      uniforms.eye.value=eye.position;
      if(shot){
        uniforms.span.value.setScalar(18*Math.tan(eye.fov*Math.PI/360));
        uniforms.heading.value.set(Math.cos(shot.yaw),-Math.sin(shot.yaw));
      }else{
        uniforms.span.value.set(view.width,view.height);
        uniforms.heading.value.set(view.cos,-view.sin);
      }
      uniforms.center.value.copy(center);
      uniforms.eyeLevel.value=!!shot||view.eye.enabled();
      uniforms.focalDepth.value=shot?0:view.eye.depth;
      uniforms.diveMix.value=shot?0:swim.blend;
      const {a,b,f}=biomes(center.x,center.z);
      const offshore=1-smooth(4,15,Math.abs(center.z-3));
      for(let i=0;i<3;i++){
        uniforms.shallowColor.value.setComponent(i,mix(mix(a.water[i],b.water[i],f),beaches[0].water[i],offshore));
        uniforms.deepColor.value.setComponent(i,mix(mix(a.deep[i],b.deep[i],f),beaches[0].deep[i],offshore));
      }
      const wake=voyage||beach===openWater&&boatSpeed>1;
      uniforms.skiff.value.set(boat.position.x,boat.position.z,wake?Math.sin(boat.rotation.y):0,wake?Math.cos(boat.rotation.y):0);
      const density=r=>r.id==='wells'?1.63:r.erosion===0?1.16:1;
      uniforms.absorption.value=center.z<frontier?1:mix(mix(density(a),density(b),f),1,offshore);
      uniforms.reflections.value=mix(a.id==='flats'?.2:.085,b.id==='flats'?.2:.085,f);
      uniforms.night.value=sky.night;uniforms.dusk.value=sky.dusk;
      uniforms.rainfall.value=sky.rain;
      uniforms.mist.value=sky.mist;uniforms.poolView.value=sky.pool;
      uniforms.lamp.value.set(player.x,player.z,sky.light);
      uniforms.beach.value=input.texture;
      uniforms.distanceMap.value=input.depthTexture;
      renderer.setRenderTarget(input);
      renderer.render(scene,eye);
      uniforms.inverseView.value.multiplyMatrices(eye.matrixWorld,eye.projectionMatrixInverse);
      uniforms.clock.value=t;
      uniforms.waves.value=shore.surface;
      uniforms.previousWaves.value=shore.previousSurface;
      uniforms.blend.value=shore.blend;
      renderer.setRenderTarget(shot?.target??null);
      renderer.render(screen,quadCamera);
    }
  };
}
