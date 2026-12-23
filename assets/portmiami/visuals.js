const T=window.THREE;
const noise=`
float hash(vec2 uv){
  vec3 v=fract(uv.xyx*vec3(.1031,.1099,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float field(vec2 st){
  vec2 cell=floor(st),p=fract(st);
  p=p*p*(3.-2.*p);
  return mix(mix(hash(cell),hash(cell+vec2(1,0)),p.x),
             mix(hash(cell+vec2(0,1)),hash(cell+1.),p.x),p.y);
}`;

export function atmosphere(scene,sun,renderer){
  const texture=new T.WebGLRenderTarget(900,500);
  const reflected=new T.PerspectiveCamera();
  const uniforms={
    t:{value:0},day:{value:1},wind:{value:1},sky:{value:scene.background},haze:{value:1},
    lightDir:{value:new T.Vector3()},picture:{value:texture.texture},cover:{value:.45},
    viewMirror:{value:new T.Matrix4()},reflecting:{value:0},
    depthMap:{value:null},depthRect:{value:new T.Vector4(0,0,1,1)},mapped:{value:0},
    breeze:{value:new T.Vector2(.8,.6)},coast:{value:null},mist:{value:0}
  };
  const sky=new T.Mesh(new T.SphereGeometry(21500,32,16),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
    fragmentShader:`varying vec3 dir; uniform vec3 sky,lightDir;uniform float day,t,cover,mist;
      ${noise}
      void main(){
        vec3 p=normalize(dir);
        float h=max(0.,p.y);
        float glow=max(0.,dot(p,lightDir));
        vec3 zenith=mix(vec3(.002,.006,.028),vec3(.045,.31,.72),day);
        float dusk=4.*day*(1.-day);
        vec3 horizon=mix(sky,vec3(1.,.39,.16),dusk*(.28+.68*glow));
        vec3 c=mix(horizon,zenith,1.-exp(-h*(3.45-1.55*mist)));
        vec2 uv=p.xz/(h+.12)+vec2(t*.003,0.);
        float f=field(uv)*.54+field(uv*2.34)*.28+field(uv*5.1)*.13+field(uv*12.)*.05;
        float clouds=smoothstep(.79-cover*.62,1.-cover*.62,f)*smoothstep(.005,.12,h);
        vec3 cloudLight=mix(vec3(.024,.044,.085),vec3(.99,.98,.96),day);
        c=mix(c,cloudLight*mix(vec3(1.42,.78,.63),vec3(1.),1.-dusk*glow),clouds*.92);
        c=mix(c,horizon,exp(-h*(20.-10.*mist))*.64);
        c+=vec3(1.,.78,.53)*day*(.22*pow(glow,12.)+.63*pow(glow,160.)+smoothstep(.99991,.99996,glow));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.renderOrder=-10;
  const water=new T.Mesh(new T.PlaneGeometry(52000,52000).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p;uniform vec3 sky,lightDir;uniform float t,day,wind,haze,reflecting;
      uniform sampler2D picture,depthMap,coast; uniform mat4 viewMirror;
      uniform vec4 depthRect; uniform vec2 breeze; uniform float mapped;
      ${noise}
      void main(){
        vec2 v=p.xz;float d=distance(cameraPosition,p);
        vec3 eye=normalize(cameraPosition-p);
        vec2 st=(v-depthRect.xy)/depthRect.zw,margin=min(st,1.-st);
        float coverage=mapped*smoothstep(0.,.035,min(margin.x,margin.y));
        float sand=field(v*.0043)*.65+field(v*.0011)*.35;
        float meters=mix(9.5+4.*sand,texture2D(depthMap,st).r*25.5,coverage);
        vec2 crosswind=vec2(-breeze.y,breeze.x);
        vec2 waves=vec2(dot(v,crosswind),dot(v,breeze));
        float pixel=max(length(dFdx(v)),length(dFdy(v)));
        float fine=1.-smoothstep(.35,3.,pixel);
        float a=field(waves*vec2(.023,.073)-vec2(.01,.145)*t*wind);
        float b=field(waves*vec2(.083,.28)+a*1.45-vec2(.08,.37)*t*wind);
        float ripple=mix(.5,field(waves*vec2(.35,.95)+b*1.6-vec2(.16,.74)*t*wind),fine);
        vec2 slope=(b-.5)*crosswind+(.46*ripple+.54*a-.5)*breeze;
        vec3 n=normalize(vec3(slope.x*.24*wind,1.,slope.y*.24*wind));
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
        vec2 landUV=v/vec2(12000.,9000.)+.5;
        float insideMap=1.-smoothstep(.489,.499,max(abs(landUV.x-.5),abs(landUV.y-.5)));
        vec2 shore=texture2D(coast,landUV).gb*insideMap;
        float shoal=(1.-smoothstep(2.,6.,meters))*coverage;
        vec2 sandUV=vec2(.83*v.x-.55*v.y,.55*v.x+.83*v.y);
        float bars=field(sandUV*vec2(.008,.013)+sand*3.);
        float bed=meters+(sand-.5)*2.1-shoal*(bars-.44)*1.8;
        vec3 bay=mix(vec3(.055,.49,.415),vec3(.008,.23,.249),smoothstep(.3,6.8,bed));
        vec3 c=mix(bay,vec3(.004,.074,.139),smoothstep(4.5,15.,bed));
        c=mix(c,vec3(.24,.54,.43),shoal*smoothstep(.56,.93,bars)*.27);
        float fringe=shore.x+.09*(b-.5)+.09*(ripple-.5);
        float surge=.5+.5*sin(25.*fringe+3.*a-t*(1.18+.26*wind));
        float beach=smoothstep(.09,.54,fringe+.12*surge)*shore.y;
        c=mix(c,vec3(.68,.64,.41),beach*.58);
        float foam=smoothstep(.29,.75,fringe+.34*shore.y)*smoothstep(.28,.86,b+surge*.42);
        c=mix(c,vec3(.77,.93,.9),foam*(.24+.46*shore.y)*(.4+.6*fine));
        c*=(.84+b*.16+ripple*.12+a*.04)*(.067+.933*day);
        vec4 projected=viewMirror*vec4(p,1.);
        vec2 uv=projected.xy/max(.01,projected.w)*.5+.5;
        vec3 mirrored=texture2D(picture,clamp(uv+slope*vec2(.009,.036)*wind,.001,.999)).rgb;
        vec3 reflected=mix(sky,mirrored,reflecting);
        float object=1.-smoothstep(.26,.65,reflected.b);
        c=mix(c,reflected,clamp(.025+fresnel*.62+object*.21*reflecting,0.,.76));
        float spec=max(0.,dot(reflect(-lightDir,n),eye));
        c+=day*(vec3(1.,.87,.64)*pow(spec,195.)+vec3(.13)*smoothstep(.78,.99,(a+b+ripple)/3.));
        float veil=1.-exp(-d*d*haze*haze);
        veil=max(veil,smoothstep(11200.,19300.,d));
        gl_FragColor=vec4(mix(c,sky,veil),1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky,water);
  let last=-Infinity,lastMatrix=new T.Matrix4(),lastProjection=new T.Matrix4();
  return {
    shoreline(texture){uniforms.coast.value=texture;},
    bathymetry({chart,grid},project){
      const [w,h]=chart.size,[west,south,east,north]=chart.bounds;
      const [x0,z0]=project(west,north),[x1,z1]=project(east,south);
      // Smooth a display-only copy. Exclude no-data cells from the average
      // so a shoreline doesn't turn into a deep trench.
      const pixels=new Uint8Array(grid.length);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let sum=0,weight=0;
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
          if(x+i<0||x+i>=w||y+j<0||y+j>=h)continue;
          const d=grid[(y+j)*w+x+i],k=(i?1:2)*(j?1:2);
          if(d!==255){sum+=k*d;weight+=k;}
        }
        pixels[y*w+x]=weight?Math.round(sum/weight):55;
      }
      const texture=new T.DataTexture(pixels,w,h,T.RedFormat);
      texture.magFilter=texture.minFilter=T.LinearFilter;
      texture.needsUpdate=true;
      uniforms.depthRect.value.set(x0,z0,x1-x0,z1-z0);
      uniforms.depthMap.value=texture;uniforms.mapped.value=1;
    },
    weather(cover,depth,mist){
      uniforms.cover.value=cover;
      uniforms.mist.value=mist;
      water.visible=!depth;
    },
    update(t,light,wind,level,from){
      uniforms.t.value=t;
      uniforms.day.value=light;
      uniforms.wind.value=T.MathUtils.clamp(wind/10,.4,2);
      const direction=(from??235)*Math.PI/180;
      uniforms.breeze.value.set(-Math.sin(direction),Math.cos(direction));
      uniforms.lightDir.value.copy(sun.position).normalize();
      water.position.y=level;
    },
    draw(camera,now,mirror=true){
      uniforms.haze.value=scene.fog.density;
      const strength=1-T.MathUtils.smoothstep(camera.position.y,1500,3300);
      uniforms.reflecting.value=mirror?strength:0;
      // Reproject between reflection passes; skip the extra draw overhead.
      if(mirror&&strength>0&&now-last>64&&(now-last>1200||!camera.matrixWorld.equals(lastMatrix)||!camera.projectionMatrix.equals(lastProjection))){
        const y=water.position.y;
        const point=camera.getWorldDirection(new T.Vector3()).add(camera.position);
        reflected.copy(camera);
        reflected.position.y=2*y-camera.position.y;
        reflected.up.set(0,-1,0);
        reflected.lookAt(point.x,2*y-point.y,point.z);
        reflected.updateMatrixWorld();
        uniforms.viewMirror.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
        water.visible=false;
        renderer.setRenderTarget(texture);
        renderer.render(scene,reflected);
        renderer.setRenderTarget(null);
        water.visible=true;
        lastMatrix.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix);last=now;
      }
      renderer.render(scene,camera);
    }
  };
}

// World-space glass facade grid. Derivatives blend out subpixel window divisions at distance.
export function facade(material,day){
  material.onBeforeCompile=shader=>{
    shader.uniforms.sunlight=day;
    shader.vertexShader='varying vec3 wallPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nwallPoint=position;');
    shader.fragmentShader=`varying vec3 wallPoint;uniform float sunlight;\n`+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 wp=wallPoint;
      float across=wp.x+wp.z*.79;
      float style=fract(dot(diffuseColor.rgb,vec3(7.3,13.1,29.2)));
      vec2 cell=vec2(across/mix(1.8,3.,style),(wp.y-3.7)/mix(3.24,3.96,style));
      vec2 f=fract(cell),aa=clamp(fwidth(cell),.005,.5);
      float glass=smoothstep(.07-aa.x,.07+aa.x,f.x)*smoothstep(.17-aa.y,.17+aa.y,f.y);
      float id=fract(sin(dot(floor(cell),vec2(5.327,22.17)))*5184.127);
      float cover=smoothstep(4.,7.,wp.y);
      float detail=1.-smoothstep(.35,1.25,max(fwidth(cell.y),fwidth(cell.x)));
      vec3 eye=normalize(cameraPosition-wp);
      float heightTint=smoothstep(4.,160.,wp.y);
      float sheen=clamp(.19+.58*heightTint+.21*abs(eye.x)+.12*sin(across*.042+eye.z*4.),0.,1.);
      vec3 reflection=mix(vec3(.029,.105,.148),vec3(.24,.49,.625),sheen);
      reflection*=mix(vec3(.78,1.04,1.),vec3(1.16,.99,.94),style);
      reflection+=vec3(.068)*id*detail;
      float mask=cover*mix(.66+.22*heightTint,glass,detail);
      diffuseColor.rgb=mix(diffuseColor.rgb,reflection,mask)*(1.-.33*smoothstep(.75,.92,f.y)*detail);
      float streak=fract(sin(floor(across*1.75)*17.51)*741.3);
      diffuseColor.rgb*=.81+.19*smoothstep(4.,26.,wp.y);
      diffuseColor.rgb*=1.-(.07+.11*streak)*detail*(1.-smoothstep(3.7,6.8,wp.y));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float office=fract(sin(floor(cell.y)*57.27+style*13.)*419.5);
      vec3 lamp=mix(vec3(1.,.53,.19),vec3(.54,.82,1.),step(.72,office));
      totalEmissiveRadiance+=(1.-sunlight)*mask*lamp*mix(.045+.1*office,step(.84-office*.19,id)*.84,detail);
      totalEmissiveRadiance+=mask*sunlight*reflection*.105;`);
  };
}

// Projecting balconies and vertical fins follow actual angled tower edges.
export function towerDetails(ring,roof,block,closeBlock){
  let longest=0,edge;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    const length=Math.hypot(u-x,v-z);
    if(length>longest){longest=length;edge=[(x+u)/2,(z+v)/2,Math.atan2(v-z,u-x)];}
  }
  if(longest<13)return;
  const [x,z,angle]=edge,style=Math.abs(Math.floor(x+z))%4;
  const span=Math.min(longest-2,64);
  block(x,roof+.49,z,longest,.99,.74,0xe1e6df,angle);
  // Continue the facade around return walls, with angled brow canopies
  // at podium level and stepped crowns on the taller office towers.
  for(let i=0;i<ring.length;i++){
    const [px,pz]=ring[i],[qx,qz]=ring[(i+1)%ring.length];
    const w=Math.hypot(qx-px,qz-pz),a=Math.atan2(qz-pz,qx-px);
    if(w<8)continue;
    const cx=(px+qx)*.5,cz=(pz+qz)*.5;
    const edgePart=(u,y,width,h,d,c)=>closeBlock(cx+u*Math.cos(a),y,cz+u*Math.sin(a),width,h,d,c,a);
    if(w!==longest){
      block(cx,roof+.38,cz,w,.79,.61,0xc3d2d5,a);
      if(w>=15&&style===3){
        for(let y=roof-3.68;y>18;y-=3.68)block(cx,y,cz,w-.9,.32,2.48,0xdddeda,a);
      }
    }
    if(roof>135&&style===1){
      for(let j=0;j<3;j++){
        block(cx,roof+j*1.3+1.4,cz,w*(.9-j*.18),1.35,1.55,0x8bb2bf,a);
      }
    }
    if(w<16)continue;
    edgePart(0,9,w-.6,.49,3.45,0xd8d6cd);
    edgePart(0,12.4,w-.75,.36,1.15,0xa9c4ca);
    for(let u=-w/2+2;u<w*.5-1;u+=4.7){
      edgePart(u,6.35,.43,5.32,1.24,0xdce0de);
      edgePart(u,roof+.6,.21,1.24,.96,0x788e97);
    }
  }
  if(style===0||style===3){
    const step=style?3.68:4.1;
    for(let y=roof-step;y>18;y-=step){
      block(x,y,z,span,.36,3.65,0xe7e4d7,angle);
      block(x,y+.74,z,span-.5,1.14,3.17,0x719ba5,angle);
      for(const s of [-1,1])closeBlock(x-s*Math.sin(angle)*1.61,y+1.34,z+s*Math.cos(angle)*1.61,span-.38,.11,.12,0xe3ebe7,angle);
    }
  }else{
    for(let j=-1;j<=1;j++){
      const u=j*span*.39;
      block(x+Math.cos(angle)*u,roof*.5+5,z+Math.sin(angle)*u,1.35,roof-6,1.5,0xd7dfde,angle);
    }
    for(let y=roof-4;y>30;y-=24)block(x,y,z,span,1.08,1.6,0x9cbdc3,angle);
  }
}

export function cargoSkin(material){
  // One mipmapped atlas for corrugated sides, sun-bleached tops and doors.
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const ctx=c.getContext('2d');
  let seed=179;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  ctx.fillStyle='#fafafa';ctx.fillRect(0,0,512,512);
  for(const y of [0,172,344]){
    ctx.fillStyle='#999';ctx.fillRect(0,y,512,7);ctx.fillRect(0,y+160,512,8);
    for(let i=9;i<507;i+=y===344?48:12){
      ctx.fillStyle=y===0?'#c5c7c9':'#a3a6a7';ctx.fillRect(i,y+7,4,153);
      ctx.fillStyle='#fff';ctx.fillRect(i+4,y+7,2,153);
    }
    for(let i=0;i<220;i++){
      ctx.fillStyle=`rgba(121,77,47,${rand()*.32})`;
      ctx.fillRect(rand()*512,y+rand()*14,rand()*5,rand()**3*65);
    }
    for(const x of [0,500]){
      ctx.fillStyle='#b5b5b5';ctx.fillRect(x,y,12,165);
      ctx.fillStyle='#5a5a5a';ctx.fillRect(x+2,y+4,8,6);
    }
  }
  for(const x of [62,187,311,436]){
    ctx.fillStyle='#656565';ctx.fillRect(x,352,12,152);
    ctx.fillStyle='#eee';ctx.fillRect(x+2,352,6,150);
    ctx.fillStyle='#555';ctx.fillRect(x-15,451,38,6);
  }
  ctx.fillStyle='#525252';ctx.fillRect(251,349,8,156);
  ctx.fillStyle='#ded6a5';ctx.fillRect(366,379,48,31);
  ctx.fillStyle='#444';ctx.fillRect(27,192,42,14);
  for(let i=0;i<3;i++)ctx.fillRect(413,197+i*7,51-i*9,3);
  const map=new T.CanvasTexture(c);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  material.map=map;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      float strip=abs(normal.x)>.5?0.:(abs(normal.y)>.5?344.:172.);
      vMapUv.y=(strip+2.+uv.y*164.)/512.;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float panelY=mod(vMapUv.y*512.,172.)/168.;
      float lid=step(.668,vMapUv.y);
      float sideLight=.67+.33*smoothstep(0.,.39,panelY);
      diffuseColor.rgb*=mix(sideLight,1.,lid);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.55,.5),.074*lid);`);
  };
}

// Pastel office blocks, loading doors, roof plant and shade canopies. Coordinates
// are fitted to open parcels by build_port.py, not live building observations.
function portBuildings(port,block,tri,bucket,finish){
  const cream=0xfff4de,glass=0x235770;
  for(const [x,z,w,d,a,levels,paint] of port.offices){
    const cs=Math.cos(a),sn=Math.sin(a),h=levels*4.1+1.2,roof=3.7+h;
    const part=(u,y,v,l,t,b,c)=>block(x+cs*u-sn*v,y,z+sn*u+cs*v,l,t,b,c,a);
    part(0,3.7+h/2,0,w,h,d,paint);
    part(0,4.24,0,w+.2,1.06,d+.2,cream);
    part(0,roof+.2,0,w+1.2,.48,d+1.2,cream);
    part(0,roof+.48,0,w-1.3,.12,d-1.3,0xc4cecb);
    part(-w*.28,roof+1.5,0,w*.22,2.1,d*.34,0xeaf0e8);
    for(let i=0;i<w/13;i++){
      part(i*4,roof+1,1,3,1.12,2.1,0x91a4a9);
      part(i*4,roof+1.61,1,2.4,.12,1.68,0x50636b);
    }
    for(const s of [-1,1]){
      const v=s*d/2;
      for(let i=0;i<levels;i++){
        const y=6.23+i*4.1;
        if(i>0||levels>2){
          for(let u=-w/2+2.4;u<w/2-1;u+=3.75){
            part(u,y,v,2.18,2.13,.2,glass);
            part(u,y-1.09,v,2.48,.21,.48,cream);
          }
        }else{
          for(let u=-w/2+3;u<w/2-2;u+=5.4){
            part(u,5.8,v,4.55,4.1,.21,0x4f6469);
            part(u,6.34,v+s*.13,3.94,2.91,.2,0xcad2ce);
            part(u,7.96,v+s*.56,4.95,.32,1.48,cream);
          }
        }
        for(let t=-d/2+2;t<d/2-1;t+=3.68)
          part(s*w/2,y,t,.22,2.12,1.86,glass);
      }
      part(-w*.27,3.7+h/2,v,4.55,h,.86,cream);
      part(-w*.27,3.7+h/2,v+s*.48,2.58,h-.5,.25,0x44889a);
      part(-w*.27,7.92,v+s*1.18,7,.49,3.5,cream);
      for(const side of [-1,1])part(-w*.27+side*3,5.78,v+s*2.6,.32,4.15,.32,cream);
    }
  }
  // Hip roofs follow the low buildings on the rounded end of Dodge Island.
  const tiles=bucket();
  function hip(x,z,w,d,a,y){
    const p=(u,v,h)=>[x+u*Math.cos(a)-v*Math.sin(a),y+h,z+u*Math.sin(a)+v*Math.cos(a)];
    const e=w/2+.7,f=d/2+.7,r=Math.min(e*.64,f*.76);
    const A=p(-e,-f,0),B=p(e,-f,0),C=p(e,f,0),D=p(-e,f,0);
    const L=p(r-e,0,r*.51),R=p(e-r,0,r*.51);
    const terra=new T.Color(0xc25d39),sun=new T.Color(0xe3834d);
    tri(tiles,A,L,B,terra);tri(tiles,B,L,R,terra);tri(tiles,B,R,C,sun);
    tri(tiles,C,R,D,sun);tri(tiles,D,R,L,sun);tri(tiles,D,L,A,terra);
    block(x,y-.1,z,w+1.46,.38,d+1.46,cream,a);
    block(x,y+r*.51,z,w+1.4-2*r,.28,.4,0xa3462d,a);
  }
  hip(1469.4,597.1,31.6,12.6,1.85,13.97);
  hip(1472,577,18,9,.23,13.97);
  hip(1436,595.5,15.5,10,.28,12.93);
  hip(1408.7,554.3,18.8,11.5,1.61,10.95);
  hip(1375,616.4,10,8,.03,11.95);
  finish(tiles);
}

// Static waterfront landmarks, kept separate from live vessels and labels.
function bayside(block,beam,tri,bucket,finish,lights){
  const white=0xe8ece6,blue=0x295b72;
  const wheel=(a,x=0,r=25)=>new T.Vector3(-2467+x,34+Math.cos(a)*r,-577+Math.sin(a)*r);
  block(-2467,5,-577,18,2.6,48,0xc2b395);
  for(const side of [-1,1]){
    for(const foot of [-1,1])beam(wheel(0,side*2,0),new T.Vector3(-2467+side*7,5,-577+foot*13),1.1,white);
  }
  for(let i=0;i<42;i++){
    const a=i*Math.PI/21,b=(i+1)*Math.PI/21;
    for(const side of [-1,1]){
      beam(wheel(a,side),wheel(b,side),.54,white);
      if(i%2===0)beam(wheel(0,-side*2,0),wheel(a,side),.2,0xc4cbce);
    }
    const p=wheel(a);
    block(p.x,p.y-1.2,p.z,3.2,2,2.24,blue);
    block(p.x,p.y-.11,p.z,3.45,.28,2.44,white);
    lights.push(p.x,p.y,p.z);
  }
  // The low oval arena on Biscayne Boulevard has a raised central roof
  // surrounded by a shallow, ribbed skirt over the mapped outer walls.
  const shell=bucket(),silver=new T.Color(0xc9d5d7),ivory=new T.Color(white);
  const oval=(a,k,y)=>new T.Vector3(-2801+79*k*Math.cos(a),y,-1042+63*k*Math.sin(a));
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
    const p=oval(a,1,53.2),q=oval(b,1,53.2),r=oval(a,.7,61),s=oval(b,.7,61);
    tri(shell,p.toArray(),r.toArray(),q.toArray(),silver);
    tri(shell,q.toArray(),r.toArray(),s.toArray(),silver);
    tri(shell,r.toArray(),[-2801,63,-1042],s.toArray(),ivory);
    if(i%2===0)beam(p,r,.62,white);
    beam(p,q,1.5,white);
  }
  finish(shell);
  // Finger piers on the marina side, clear of the main shipping channel.
  block(-2629,2,-773,6,1.2,152,0xccbf9e);
  for(let z=-840;z<-690;z+=36){
    block(-2601,1.65,z,58,.8,3.5,0xe3d2ad);
    for(let x=-2618;x<=-2574;x+=11){
      block(x,1.58,z+7,1.45,.6,13,0xcfb88e);
      for(const dz of [1,13]){
        block(x,2.05,z+dz,.58,4.65,.58,0x574937);
        block(x,4.45,z+dz,.7,.35,.7,white);
      }
    }
    lights.push(-2573,4.8,z);
  }
}

// Sculpted canopies and exposed ribs at the cruise front. Profiles are visual approximations.
export function district(scene,block,beam,flush,tri,bucket,finish,day,port){
  const V=T.Vector3,white=0xeceee9,blue=0x3c7288;
  const lights=[],leaves=bucket();
  bayside(block,beam,tri,bucket,finish,lights);
  flush(0);
  portBuildings(port,block,tri,bucket,finish);
  function hall(x,z,w,d,h,rise,style){
    const a=.445,cs=Math.cos(a),sn=Math.sin(a);
    const pt=(u,y,v)=>new V(x+u*cs-v*sn,y,z+u*sn+v*cs);
    const slab=(u,y,v,l,r,b,col)=>{
      const p=pt(u,y,v);block(p.x,p.y,p.z,l,r,b,col,a);
    };
    function yAt(u){
      const t=u/w+.5;
      if(style==='crown')return h+rise*(1-Math.abs((2*t%1)*2-1));
      if(style==='wave')return h+rise*(.54-.46*Math.cos(t*6*Math.PI));
      if(style==='sail')return h+rise*(.43+.37*Math.sin(t*Math.PI)+.2*Math.cos(t*4*Math.PI));
      return h+rise*Math.sqrt(Math.max(0,1-4*u*u/(w*w)));
    }
    const widthAt=u=>d*.5*(style==='pearl'?Math.sqrt(Math.max(.07,1-3.8*u*u/(w*w))):1);
    const roof=bucket(),paint=new T.Color(white);
    for(let i=0;i<40;i++){
      const l=w*(i/40-.5),r=l+w/40,yl=yAt(l),yr=yAt(r);
      const dl=widthAt(l),dr=widthAt(r);
      const a=pt(l,yl,-dl).toArray(),b=pt(r,yr,-dr).toArray(),
            c=pt(l,yl,dl).toArray(),e=pt(r,yr,dr).toArray();
      tri(roof,a,c,b,paint);tri(roof,b,c,e,paint);
      const glass=new T.Color(i%3===0?0x6d9bae:blue);
      for(const side of [-1,1]){
        const q=side*(dl-2),s=side*(dr-2),base=pt(l,7,q).toArray(),top=pt(l,yl,q).toArray();
        tri(roof,base,top,pt(r,yr,s).toArray(),glass);
        tri(roof,base,pt(r,yr,s).toArray(),pt(r,7,s).toArray(),glass);
        beam(pt(l,yl,side*dl),pt(r,yr,side*dr),1.3,white);
        beam(pt(l,3.7,q),pt(l,yl,q),.44,0xc5d9dd);
        if(style==='crown'||style==='sail')beam(pt(l,10,q),pt(r,yr,s),.39,white);
        if(i%4===0)lights.push(...pt(l,yl+.85,side*dl).toArray());
      }
      if(i%2===0){
        slab(l,yl+.35,0,.68,.64,dl*2,0xc1ced1);
      }
    }
    if(style!=='pearl'){
      slab(0,h/2+1,0,w-3,h-4,d-5,blue);
      slab(0,9,0,w+6,.9,d+7,white);
      for(let y=12;y<h-1;y+=4)slab(0,y,0,w-2,.5,d-3.8,0xbdd6de);
    }
    // Street-side porte-cochère and glazing with a shaded entry recess.
    for(const u of [-w*.22,w*.22]){
      const v=widthAt(u);
      slab(u,8.6,v+4,w*.29,.76,13,white);
      slab(u,6.18,v,Math.min(22,w*.21),4.8,.85,0x204f65);
      for(const sign of [-1,1]){
        slab(u+sign*w*.12,6.2,v+9,.52,5,.52,0xe2ebe7);
        slab(u+sign*3.2,6.08,v+.55,.22,4.8,.22,white);
      }
      lights.push(...pt(u,8.1,v+10).toArray());
    }
    // Boarding galleries are parked on land, never projected into AIS hulls.
    const edge=x<0?-66:x<380?-127:-119;
    const quay=(edge+.477*x-z)/1.108;
    for(const u of style==='pearl'?[-w*.29,0,w*.29]:[-w*.26,w*.26]){
      const v=quay+4,reach=-v-widthAt(u)+3;
      if(reach<2)continue;
      slab(u,13.7,v+reach/2,5,3.7,reach,0x518999);
      slab(u,15.75,v+reach/2,5.5,.54,reach,white);
      slab(u+6,13.7,v,17,3.8,5.2,0x38718d);
      for(const y of [11.7,15.8])slab(u+6,y,v,17.6,.5,5.8,white);
      for(let j=-2;j<15;j+=2)slab(u+j,13.7,v-2.64,.19,4,.21,white);
      for(const support of [u,u+12]){
        slab(support,7.7,v,.94,8,1.35,0xa3b5bb);
        slab(support,4.18,v,2.55,1,4,0x3c4956);
      }
    }
    finish(roof);
  }
  hall(-751,-372,226,63,28,8,'wave');
  hall(-269,-157,238,60,21,17,'pearl');
  hall(87,-35,173,58,34,14,'crown');
  hall(513,165,300,54,22,13,'sail');
  hall(-1199,-577,107,46,21.5,6,'arch');
  hall(-999,-483,122,45,21,6,'wave');
  // A continuous dock edge and alternating bollards make the quay legible at ground level.
  function wharf(x,z,angle,len){
    const along=(u,v)=>[x+Math.cos(angle)*u-Math.sin(angle)*v,z+Math.sin(angle)*u+Math.cos(angle)*v];
    for(const offset of [-5,-35]){
      const [u,v]=along(len/2,offset);
      block(u,3.91,v,len,.35,.67,0x45525b,angle);
    }
    for(let i=0;i<len;i+=13){
      const [u,v]=along(i,-.9);
      block(u,4,v,12.92,.68,1.8,i%2?0xcac8b9:0xdcdad0,angle);
      block(u,4.45,v,1.05,.94,1.05,0xf6aa33,angle);
      const [fx,fz]=along(i,.77);
      block(fx,2.12,fz,2.2,4.25,1.35,0x243132,angle);
    }
  }
  wharf(-99,616,.03,1507);wharf(-407,466,.45,340);
  // Fit the coping, rubber fenders and recessed ladders to the two stepped
  // passenger quays. Positive local v is the landward side of these segments.
  for(const [x,z,u,v] of [[-2022,-1033,-44,-88],[-20,-137,380,55],[380,55,1065,369]]){
    const len=Math.hypot(u-x,v-z),a=Math.atan2(v-z,u-x),c=Math.cos(a),s=Math.sin(a);
    const piece=(t,y,off,w,h,d,col)=>block(x+c*t-s*off,y,z+s*t+c*off,w,h,d,col,a);
    piece(len/2,3.88,1,len,.4,2.2,0xcac5b9);
    piece(len/2,4.11,.36,len,.11,.27,0xf1c358);
    for(let t=6;t<len-4;t+=12){
      piece(t,1.85,-.21,2.2,4.1,.94,0x293b43);
      piece(t,4.42,1.45,.95,.8,.76,0x304047);
      piece(t,4.88,1.45,1.43,.24,.95,0xf0b446);
      if((t-6)%60===0){
        for(const dx of [-.42,.42])piece(t+4+dx,2.2,-.21,.13,4.9,.19,0xf3bd53);
        for(let y=.65;y<4.4;y+=.52)piece(t+4,y,-.24,.86,.1,.15,0xd6dbce);
      }
    }
  }
  flush(0);
  // Floodlight towers and illustrated palm rows along the passenger frontage.
  let seed=917;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let x=-1800;x<1300;x+=114){
    const z=x<0?x*.47+210:537+x*.03;
    const h=x<0?23:35;
    block(x,h/2+4,z,.6,h,.6,0x7c878e);
    block(x,h+4,z,4,.7,2.1,0x768188);
    lights.push(x,h+5,z);
  }
  function palm(x,z){
    const h=8+rand()*8,crown=new V(x+rand()*3-1,h+3,z+rand()*2-1);
    const bend=new V(x+(crown.x-x)*.27,3.5+h*.55,z+(crown.z-z)*.23);
    beam(new V(x,3.7,z),bend,.52,0x876752);
    beam(bend,crown,.38,0xa98965);
    for(let j=0;j<12;j++){
      const a=j*2.4+rand(),r=3+rand()*2.3;
      const point=(u,v,w)=>[crown.x+Math.cos(a)*u-Math.sin(a)*v,crown.y+w,crown.z+Math.sin(a)*u+Math.cos(a)*v];
      const color=new T.Color([0x286641,0x438142,0x447431,0x6d9a4b][j%4]);
      const lift=.75+rand()*1.8,drop=rand()*3.4;
      const p=point(r*.42,-.66,lift),q=point(r*.42,.66,lift),ridge=point(r*.42,0,lift+.35);
      const l=point(r*.78,-.45,lift*.55-drop*.3),m=point(r*.78,.45,lift*.55-drop*.3);
      const sunlit=color.clone().multiplyScalar(1.25);
      tri(leaves,crown.toArray(),p,ridge,color);tri(leaves,crown.toArray(),ridge,q,sunlit);
      tri(leaves,p,l,ridge,color);tri(leaves,ridge,l,m,color);
      tri(leaves,ridge,m,q,sunlit);tri(leaves,l,point(r,0,-drop),m,sunlit);
    }
  }
  for(const [x,z] of port.palms)palm(x,z);
  finish(leaves);
  flush(0);
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(lights,3));
  const halo=document.createElement('canvas');halo.width=halo.height=32;
  const ctx=halo.getContext('2d'),falloff=ctx.createRadialGradient(16,16,0,16,16,16);
  falloff.addColorStop(0,'white');falloff.addColorStop(.17,'#fff9d4da');
  falloff.addColorStop(.42,'#ffe7b55c');falloff.addColorStop(1,'#ffdda000');
  ctx.fillStyle=falloff;ctx.fillRect(0,0,32,32);
  const bulbs=new T.Points(points,new T.PointsMaterial({size:13,color:0xffe5be,map:new T.CanvasTexture(halo),
    transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  bulbs.onBeforeRender=()=>bulbs.material.opacity=(1-day.value)*.9;
  scene.add(bulbs);
}
