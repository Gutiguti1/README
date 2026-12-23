// Local metric geometry. Roads and building outlines come from the vector extract;
// finishes, equipment, planting and street furniture are architectural illustrations.
const T=window.THREE;

// World-space masks, built once from static geometry. Red is contact shade,
// green is distance from the shore, blue identifies natural sand margins.
// The port gets a finer contact mask so car and container shadows stay small.
const landscape={value:null},apron={value:null};
export function bakeSurfaces(data,scene){
  function layer(w,h,x,z,scale){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.setTransform(scale,0,0,scale,-x*scale,-z*scale);
    ctx.lineJoin='round';ctx.lineCap='round';
    return ctx;
  }
  const city=layer(3072,2304,-6000,-4500,.256);
  const dock=layer(2048,1024,-2400,-1200,.5);
  function outline(ctx,rings){
    ctx.beginPath();
    for(const ring of rings){
      if(!ring.length)continue;
      ctx.moveTo(...ring[0]);
      for(let i=1;i<ring.length;i++)ctx.lineTo(...ring[i]);
      ctx.closePath();
    }
  }
  for(const ctx of [city,dock]){
    ctx.strokeStyle='#750000';ctx.lineWidth=ctx===city?6:3;
    ctx.fillStyle='#ff0000';
    function footprint(r){
      if(ctx===dock&&(r[0][0]<-2700||r[0][0]>2000||Math.abs(r[0][1])>1400))return;
      outline(ctx,[r]);ctx.stroke();ctx.fill();
    }
    for(const [,r] of data.buildings)if(r.length)footprint(r);
    if(ctx===city)for(const r of data.homes)if(r.length)footprint(r);
    ctx.fillStyle='#9e0000';
    for(const [x,z] of ctx===city?data.trees:[...data.port.trees,...data.port.palms]){
      ctx.beginPath();ctx.arc(x,z,2.6,0,Math.PI*2);ctx.fill();
    }
  }
  // Only ground-level, solid blocks contribute. Exclude road paint, roofs,
  // overhead bridges, rigging and anything added by the live fleet.
  dock.fillStyle='#de0000';
  for(const mesh of scene.children){
    if(!mesh.isInstancedMesh||mesh.geometry.type!=='BoxGeometry')continue;
    const a=mesh.instanceMatrix.array;
    for(let i=0;i<a.length;i+=16){
      const x=a[i+12],y=a[i+13],z=a[i+14],h=a[i+5];
      if(x<-2400||x>1696||z<-1200||z>848||h<.42||y-h/2>4.45||y<4)continue;
      const w=Math.hypot(a[i],a[i+2]),d=Math.hypot(a[i+8],a[i+10]);
      if(w<.75||d<.75)continue;
      dock.save();dock.translate(x,z);dock.rotate(Math.atan2(a[i+2],a[i]));
      dock.fillRect(-w/2-.4,-d/2-.4,w+.8,d+.8);dock.restore();
    }
  }
  city.globalCompositeOperation='lighter';
  for(const rings of data.land){
    outline(city,rings);
    for(const [width,tone] of [[38,30],[20,45],[11,67],[5,100]]){
      city.strokeStyle=`rgb(0,${tone},0)`;city.lineWidth=width;city.stroke();
    }
  }
  for(const [kind,rings] of data.plots)if(kind==='sand'){
    outline(city,rings);
    city.fillStyle='#0000ff';city.fill('evenodd');
    city.lineWidth=30;city.strokeStyle='#0000bf';city.stroke();
  }
  for(const [ctx,uniform] of [[city,landscape],[dock,apron]]){
    uniform.value=new T.CanvasTexture(ctx.canvas);
    uniform.value.flipY=false;
  }
  return landscape.value;
}

export function surfaceMaterial(material,kind){
  material.defines={...material.defines,[`SURFACE_${kind}`]:1};
  material.onBeforeCompile=shader=>{
    shader.uniforms.landscape=landscape;shader.uniforms.apron=apron;
    shader.vertexShader='varying vec2 groundPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngroundPoint=position.xz;');
    shader.fragmentShader=`varying vec2 groundPoint;
      uniform sampler2D landscape,apron;
      float grit(vec2 p){
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1136,.0973));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=groundPoint;
      float footprint=max(length(dFdx(p)),length(dFdy(p)));
      float grain=(grit(floor(p*5.))-.5)*(1.-smoothstep(.07,.55,footprint));
      float age=(grit(floor(p*.36))-.5)*(1.-smoothstep(.3,4.,footprint));
      #ifndef SURFACE_ROOF
        vec2 worldUV=p/vec2(12000.,9000.)+.5;
        vec2 portUV=(p+vec2(2400.,1200.))/vec2(4096.,2048.);
        vec2 edgeUV=min(portUV,1.-portUV);
        float central=smoothstep(.0,.04,min(edgeUV.x,edgeUV.y));
        vec3 mask=texture2D(landscape,worldUV).rgb;
        float contact=mix(mask.r,texture2D(apron,portUV).r,central);
        diffuseColor.rgb*=1.-.43*contact;
        diffuseColor.rgb*=1.-.18*mask.g*mask.b;
      #endif
      #if defined(SURFACE_DOCK) || defined(SURFACE_ROOF)
      vec2 slab=vec2(p.x+.03*p.y,p.y-.03*p.x);
      vec2 panel=slab/vec2(12.,7.5);
      vec2 edge=abs(fract(panel+.5)-.5);
      vec2 aa=max(fwidth(panel),vec2(.001));
      float seam=1.-min(1.,min(edge.x/aa.x,edge.y/aa.y));
      float variation=fract(sin(dot(floor(panel),vec2(12.56,71.3)))*3123.47);
      float detail=1.-smoothstep(.01,.24,max(aa.x,aa.y));
      float wear=.5+.5*sin(.12*slab.x+sin(.09*slab.y)*2.);
      diffuseColor.rgb*=.98+((variation-.5)*.112+grain*.15-seam*.22-wear*.046)*detail;
      #elif defined(SURFACE_ROAD)
        diffuseColor.rgb*=.92+grain*.21+age*.075;
      #else
        diffuseColor.rgb*=.99+grain*.09+age*.055;
      #endif`);
  };
}

export function streets(data,block,flush,triangle,bucket,groundLayer,closeBlock){
  // Shared batches for sidewalks, asphalt and painted markings.
  const curb=bucket(),asphalt=bucket(),paint=bucket();
  // Count unique arms at shared vector nodes, not every bend in a street.
  const junctions=new Map(),expressways=new Set();
  for(const [width,path] of data.roads){
    if(width<6)continue;
    for(let i=1;i<path.length;i++){
      const a=path[i-1].join(','),b=path[i].join(',');
      if(a===b)continue;
      if(width>=11){expressways.add(a);expressways.add(b);}
      if(!junctions.has(a))junctions.set(a,new Set());
      if(!junctions.has(b))junctions.set(b,new Set());
      junctions.get(a).add(b);junctions.get(b).add(a);
    }
  }
  const crossing=p=>junctions.get(p.join(','))?.size>=3;
  const colors=new Map();
  function ink(c){
    if(!colors.has(c))colors.set(c,new T.Color(c));
    return colors.get(c);
  }
  for(const [width,path] of data.roads){
    const rail=width===4;
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i];
      const length=Math.hypot(u-x,v-z);
      if(length<.1)continue;
      const a=(u-x)/length,b=(v-z)/length;
      const port=x>-2220&&x<1490&&z>x*.46-145&&z<665;
      const first=width>=6&&crossing(path[i-1]),last=width>=6&&crossing(path[i]);
      const begin=first?width*.6+5:0,end=last?length-width*.6-5:length;
      const angle=Math.atan2(b,a);
      const fitting=(t,y,o,l,h,d,c)=>closeBlock(x+t*a-o*b,y,z+t*b+o*a,l,h,d,c,angle);
      function band(batch,h,off,w,col,start=-.4,end=length+.4){
        const point=(t,y)=>[x+t*a-y*b,h,z+t*b+y*a];
        const p=point(start,off-w/2),q=point(start,off+w/2);
        const r=point(end,off+w/2),s=point(end,off-w/2);
        triangle(batch,p,q,r,ink(col));triangle(batch,p,r,s,ink(col));
      }
      // The narrow causeway embankments fall below the water layer's resolution.
      if(width===11&&x>-1260&&x<1280&&Math.abs(z-.476*x+427)<50){
        block((x+u)/2,1.22,(z+v)/2,length+.9,4.62,27,0xb3ab94,angle);
        block((x+u)/2,3.58,(z+v)/2,length+.9,.23,25,0x8aa567,angle);
        for(let d=10;d<length;d+=52){
          block(x+a*d-6*b,8.1,z+b*d+6*a,.27,9,.27,0x627383);
          block(x+a*d-5*b,12.6,z+b*d+5*a,.4,.32,2.5,0xc9d1ce,angle);
        }
      }
      if(width>=6)band(curb,3.83,0,width+2.7,0xd1cfc1);
      band(asphalt,3.88,0,width,rail?0x776f65:width<4?0xdad4bd:width<6?0x90969a:0x58636c);
      if(rail){
        for(const dir of [-1,1])band(paint,3.96,dir*.75,.21,0xc6c8c8);
        if(port)for(let t=0;t<length;t+=1.75)band(asphalt,3.91,0,2.9,0x4d4744,t,t+.38);
      }else if(width>=7&&end>begin){
        for(const dir of [-1,1])band(paint,3.96,dir*(width/2-.33),.16,0xfaf7e2,begin,end);
        if(port||width>=10){
          for(let t=begin+1;t<end;t+=9)band(paint,3.97,0,.24,0xffe09a,t,Math.min(end,t+4));
        }else band(paint,3.96,0,.18,0xffe7ad,begin,end);
      }
      if(width>=6&&width<=10&&length>27){
        for(const dir of [-1,1]){
          if(!(dir===1?first:last))continue;
          const node=dir===1?path[i-1]:path[i];
          const key=node.join(',');
          if(expressways.has(key))continue;
          // A fork at a ramp can have three arms but no crossing street.
          const transverse=[...junctions.get(key)].some(other=>{
            const [east,south]=other.split(',').map(Number);
            const dx=east-node[0],dz=south-node[1];
            return Math.abs(a*dz-b*dx)>.77*Math.hypot(dx,dz);
          });
          if(!transverse)continue;
          const t=dir===1?begin-3:end+3;
          for(let o=.68-width*.5;o<width*.5-.35;o+=1.05)band(paint,3.98,o,.5,0xece9dc,t-1.45,t+1.45);
          band(paint,3.98,-dir*width*.24,width*.44,0xf6f4e7,t+dir*2.35-.2,t+dir*2.35+.2);
          if(width<8)continue;
          const side=-dir*(width*.5+.68);
          fitting(t,6.7,side,.21,5.74,.21,0x536370);
          fitting(t,9.54,side*.5,.17,.19,Math.abs(side)+.35,0x687782);
          for(const k of [.21,.62]){
            fitting(t,9.09,side*k,.39,1.25,.54,0xe7aa42);
            // Unlit lenses, not a representation of a live signal phase.
            for(const dy of [-.36,0,.36])fitting(t+dir*.23,9.09+dy,side*k,.11,.27,.27,0x203039);
          }
        }
      }
      if(width>=11&&length>40){
        for(const side of [-1,1]){
          const off=side*(width*.5+.48);
          fitting(length/2,4.64,off,length,.34,.18,0xa9b3af);
          for(let t=1;t<length;t+=5.4)fitting(t,4.28,off,.15,.84,.18,0x707878);
        }
        if(length>125&&Math.abs(x)<2850&&Math.abs(z)<1400){
          const t=length*.58;
          for(const side of [-1,1])fitting(t,7.9,side*(width*.5+1),.36,8.2,.36,0x889598);
          fitting(t,11.8,0,.42,.4,width+2.7,0x9eacaf);
          for(const side of [-1,1]){
            const o=side*width*.25;
            fitting(t,10.9,o,.23,2.27,4.86,0xf0f3e9);
            fitting(t,10.9,o,.27,2.08,4.66,0x12614e);
            for(const face of [-1,1]){
              fitting(t+face*.15,10.97,o,.06,1.13,.156,0xecf2e8);
              for(let j=0;j<4;j++)fitting(t+face*.15,10.4+j*.1,o,.06,.1,.18+j*.19,0xecf2e8);
            }
          }
        }
      }
    }
  }
  groundLayer(curb);
  groundLayer(asphalt,false,'ROAD');
  groundLayer(paint);
  // Bridge decks, expansion gaps, safe edges and paired concrete piers.
  for(const [type,path] of data.bridges){
    const w=({motorway:14,trunk:13,primary:11,secondary:9,rail:5,tertiary:8})[type]||4;
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],len=Math.hypot(u-x,v-z);
      const a=Math.atan2(v-z,u-x),cs=Math.cos(a),sn=Math.sin(a);
      const piece=(d,y,o,l,h,b,c)=>block(x+d*cs-o*sn,y,z+d*sn+o*cs,l,h,b,c,a);
      piece(len/2,5.7,0,len+.7,2.1,w,0xb8bcb6);
      piece(len/2,6.88,0,len+.75,.3,w,0x555f67);
      if(w<7)continue;
      for(const s of [-1,1])piece(len/2,7.42,s*(w/2-.26),len+.6,.89,.49,0xe6e3d4);
      for(let t=0;t<len;t+=10)piece(t,7.05,0,Math.min(4,len-t),.07,.24,0xf7e6ae);
      for(let t=0;t<len;t+=48){
        piece(t,4,0,3.6,1.5,w*.92,0xadb7b7);
        for(const s of [-1,1])piece(t,1.4,s*w*.3,2.9,5,2.7,0xabb9b9);
      }
    }
  }
  flush(0);
}

export function canopy(scene,trees,land){
  let seed=713;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const material=new T.MeshLambertMaterial({flatShading:true});
  const crown=new T.IcosahedronGeometry(1),stem=new T.CylinderGeometry(.22,.42,1,5,1,true);
  const leaves=[0x34664f,0x4d824c,0x65944e,0x779c52,0x487853,0x558653,0x8baf55,0x467344];
  // Broad, low mangrove clusters follow the northern Virginia Key shoreline.
  const shore=land.find(([r])=>r.some(([x,z])=>z>4400&&x>0&&x<2000))?.[0]||[];
  const inward=Math.sign(shore.reduce((sum,[x,z],i)=>{
    const [u,v]=shore[(i+1)%shore.length];
    return sum+x*v-z*u;
  },0));
  for(let i=1;i<shore.length;i++){
    const [x,z]=shore[i-1],[u,v]=shore[i],len=Math.hypot(u-x,v-z);
    if(z>3890||z<1570||len<4)continue;
    for(let t=2;t<len;t+=3+rand()*4){
      if(rand()<.27)continue;
      const off=inward*(1+rand()*6);
      trees.push([x+((u-x)*t-(v-z)*off)/len,z+((v-z)*t+(u-x)*off)/len,true]);
    }
  }
  // Partition by neighborhood. Distant stands keep their main crown but
  // do not submit tens of thousands of tiny trunk and branch triangles.
  const stands=new Map();
  for(const tree of trees){
    const key=Math.floor(tree[0]/1200)*100+Math.floor(tree[1]/1200);
    if(!stands.has(key))stands.set(key,[]);
    stands.get(key).push(tree);
  }
  const transform=new T.Object3D(),tone=new T.Color();
  for(const group of stands.values()){
    const foliage=new T.InstancedMesh(crown,material,group.length);
    const branches=new T.InstancedMesh(crown,material,group.length);
    const trunks=new T.InstancedMesh(stem,material,group.length);
    const lod=new T.LOD(),detail=new T.Group();
    const cx=group.reduce((s,p)=>s+p[0],0)/group.length;
    const cz=group.reduce((s,p)=>s+p[1],0)/group.length;
    for(const [i,[x,z,mangrove]] of group.entries()){
      const r=2.3+rand()*3.6,h=3.7+r*(mangrove ? .47 : 1.17+rand()*.79);
      const spread=mangrove?1.13:.8+rand()*.32;
      transform.position.set(x-cx,(3.7+h)/2,z-cz);
      transform.rotation.set(0,0,0);transform.scale.set(1,h-3.7,1);
      transform.updateMatrix();trunks.setMatrixAt(i,transform.matrix);
      trunks.setColorAt(i,tone.setHex(0x705c47));
      tone.setHex(mangrove?0x386f49:leaves[Math.floor(rand()*leaves.length)]);
      transform.position.set(x,h,z);
      transform.rotation.set(rand()*.24,rand()*6,rand()*.28);
      transform.scale.set(r*spread,r*(mangrove ? .56 : .81+rand()*.36),r);
      transform.updateMatrix();foliage.setMatrixAt(i,transform.matrix);
      foliage.setColorAt(i,tone.multiplyScalar(.87+rand()*.2));
      transform.position.set(x-cx+r*.48,h+r*.28,z-cz+r*.24);
      transform.scale.multiplyScalar(.74);
      transform.updateMatrix();branches.setMatrixAt(i,transform.matrix);
      branches.setColorAt(i,tone.multiplyScalar(1.23));
    }
    foliage.castShadow=foliage.receiveShadow=true;
    detail.add(branches,trunks);lod.position.set(cx,0,cz);
    lod.addLevel(detail,0);lod.addLevel(new T.Group(),2350,.14);
    scene.add(foliage,lod);
  }
}

export function yardEquipment(block,flush,{aisles,staging:lanes,lots}){
  for(const [n,[x,z,a,columns,blocked]] of aisles.entries()){
    const cs=Math.cos(a),sn=Math.sin(a);
    const part=(u,y,v,w,h,d,color)=>block(x+u*cs-v*sn,y,z+u*sn+v*cs,w,h,d,color,a);
    const bays=[];
    for(let j=0;j<columns;j++){
      if(blocked.includes(j))continue;
      const k=j*13.3;
      bays.push(k);
      part(k,3.8,2.6,13.3,.17,13,0x969b9c);
      for(const side of [-1,1])part(k,3.94,2.6+side*6.3,13.3,.08,.32,0xffcf60);
      part(k-6.48,3.94,2.6,.24,.09,12,0xf1ecde);
      if(j%4===0){
        for(let mark=-3;mark<=3;mark++)
          part(k+mark*1.55,3.83,10.9,.7,.07,3.6,0xf4e7c3);
      }else{
        part(k,3.94,8.48,4.7,.08,.22,0xf4e7c3);
        part(k,3.94,-3.28,4.7,.08,.22,0xf4e7c3);
      }
    }
    // Rubber-tired gantries flank the stacks, leaving a truck lane underneath.
    const u=bays[(n*7+3)%bays.length];
    const paint=[0x007780,0x2387a0,0xe29226,0x13797e,0x31719c][(n+columns)%5];
    for(const s of [-1,1]){
      const v=2.6+s*9.4;
      for(const t of [-1,1]){
        part(u+t*5,4.55,v,3.6,1.75,1.56,0x263443);
        part(u+t*5,14.35,v,1.12,18.2,1.13,paint);
        part(u+t*5,23.7,2.6,1.55,1.8,23,paint);
      }
      part(u,6.5,v,13,1.95,1.3,paint);
      part(u,23,v,12,2,1.45,paint);
    }
    part(u,24.72,3,11,1.15,4.1,0xf2e6cd);
    part(u-5,21.7,3,2.1,2.25,3.5,0xf6ad36);
    part(u-5,21.87,3,2.22,1.26,3.62,0x184958);
    for(const s of [-1,1]){
      part(u+s*4.7,21.7,0,.24,4.6,.24,0x455363);
      part(u+s*4.7,24.9,0,.32,.35,21,0xf2c14b);
      for(let y=7;y<23;y+=.8)part(u+5.72,y,s*9.4,.22,.11,1.32,0xf2bd48);
      for(const side of [-1,1])part(u+5.72,15,s*9.4+side*.61,.2,16.4,.14,0x667379);
    }
    part(u,19.35,0,10.1,.65,2.48,0xf2af2f);
    // Paired lifting cables and safety markings on the wheel trucks.
    for(const end of [-1,1]){
      part(u+end*3.8,21.5,0,.11,4,.11,0x273a44);
      for(const side of [-1,1])part(u+end*5,5.48,side*9.4,3.7,.3,1.6,0xeeb343);
    }
    // Static yard tractors and trailers, never treated as operational telemetry.
    for(let bay=2+n%4;bay<bays.length-1;bay+=9){
      const j=bays[bay],v=15.4;
      part(j,4.61,v,16,.83,2.54,0x334452);
      part(j+6.5,6.08,v,3,2.46,2.6,n%2?0xe9e7d8:0xffad42);
      part(j+6.6,6.49,v,3.1,.84,2.65,0x234357);
      part(j-1.7,6.38,v,12.2,2.6,2.49,n%2?0xb54f3c:0x427397);
      for(const t of [-7,-5,4,7])part(j+t,4.29,v,1.17,1.14,2.65,0x292e32);
      for(const t of [-1,1]){
        part(j+7.99,5.27,v+t*.86,.14,.26,.46,0xffe6ad);
        part(j+6.96,6.51,v+t*1.53,.46,.42,.17,0x162631);
      }
    }
  }
  // Trailer staging by the inland gate and the western freight apron.
  let seed=231;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function staging(x,z,a,count,rows,depth=23){
    const cs=Math.cos(a),sn=Math.sin(a);
    const place=(u,y,v,w,h,d,c)=>block(x+u*cs-v*sn,y,z+u*sn+v*cs,w,h,d,c,a);
    for(let row=0;row<rows;row++){
      const v=row*34;
      place(count*2.3,3.79,v,count*4.6,.16,depth,0x858d90);
      for(let i=0;i<count;i++){
        const u=4.6*i;
        place(u,3.95,v,.22,.14,depth-1,0xeaddb6);
        if(rand()>.66)continue;
        place(u+2.3,4.62,v,2.5,.55,13.6,0x3b4a54);
        place(u+2.3,6.21,v,2.52,2.65,13,[0xf5f3e9,0xcfd9da,0xb6c3c7,0xb0553b,0x315775][Math.floor(rand()*5)]);
        for(const t of [-5,4,5])place(u+2.3,4.23,v+t,2.62,.95,1,0x26333f);
      }
    }
  }
  for(const lane of lanes)staging(...lane);
  staging(1384,611,.03,7,1,16);
  staging(1323,588,.03,5,1,16);
  staging(1146,579,.03,13,1,16);
  for(const [kind,x,z,a,n] of lots){
    if(kind==='trailers')staging(x,z,a,3*n,1,15);
    if(kind==='boxes'){
      const length=n*13.3;
      block(x+length*.5*Math.cos(a),3.79,z+length*.5*Math.sin(a),length,.16,11,0x90999b,a);
    }
  }
  // Eight inspection bays with striping, islands, glazing and canopy columns.
  for(let j=0;j<8;j++){
    const x=57+j*7;
    block(x,3.84,288,6.95,.26,57,0x606b74);
    block(x-3,4.17,288,1.28,.56,23,0xf1c051);
    block(x-3,5.7,288,1.8,3.2,4.1,0xeff2e9);
    block(x-3,6.2,288,1.88,1.19,4.18,0x1d5061);
    for(const s of [-1,1])block(x-3,8.2,288+7*s,.53,9.2,.53,0x17808d);
    block(x,12.93,288,7.05,.95,18,0xf7f3e6);
    block(x,12.47,297,7.02,1.14,.56,0x126c78);
  }
  flush(0);
}

export function serviceYard(scene,port,block,flush){
  const placements=[];
  for(const [x,z] of port.tanks){
    block(x,3.91,z,34,.38,14,0x9ba4a4,.03);
    for(const u of [-10.7,0,10.7]){
      const h=u===0?11:9;
      for(const [y,r,t,color] of [[h/2+4,4.65,h,0xedece4],[4.6,4.74,.8,0x52959d],
        [h+4,4.78,.38,0xc6d4d0],[h+4.24,4.35,.2,0xf9f4e9],[h+4.62,.9,.67,0x8c9da1]]){
        placements.push([x+u,y,z+.03*u,r,t,color]);
      }
      block(x+u,4+h*.5,z+.03*u+4.72,.44,h,.3,0x56666b);
    }
    block(x,5.3,z+5.44,31,.53,.51,0xc78639,.03);
    for(let j=-14;j<=14;j+=4)block(x+j,4.75,z+5.44+j*.03,.34,1.45,.34,0x51666e);
  }
  const tank=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,24),new T.MeshLambertMaterial(),placements.length);
  placements.forEach(([x,y,z,r,h,c],i)=>{
    tank.setMatrixAt(i,new T.Matrix4().makeScale(r,h,r).setPosition(x,y,z));
    tank.setColorAt(i,new T.Color(c));
  });
  tank.castShadow=tank.receiveShadow=true;scene.add(tank);
  // East service apron: fenced chassis storage beyond the crane rails, a
  // narrow maintenance landing and piles at the angled return of the seawall.
  for(let j=0;j<7;j++){
    const x=1385+j*4.1,z=631+.03*(x-1385);
    for(const s of [-1,1])block(x+s*.88,4.79,z,.33,.42,12.6,0xb27237,.03);
    for(const v of [-5.9,0,5.9])block(x,4.81,z+v,2.5,.34,.4,0x526470,.03);
    for(const v of [-5,-3.9,4.7])block(x,4.29,z+v,2.47,1.16,1,0x273439,.03);
  }
  for(let j=0;j<=14;j++)block(1382+j*2.5,4.96,639+j*.075,.15,2.6,.15,0x566672);
  for(const y of [4.1,5.1,6.1])block(1399.5,y,639.53,35,.12,.14,0x819295,.03);
  const angle=-.76;
  const pier=(u,y,v,w,h,d,c)=>block(1436+u*Math.cos(angle)-v*Math.sin(angle),y,
    638+u*Math.sin(angle)+v*Math.cos(angle),w,h,d,c,angle);
  pier(0,2.84,5,3.7,.94,12,0xb8ae94);
  pier(0,2.7,11,32,.92,3.6,0x998873);
  for(let u=-15;u<=15;u+=5)for(const s of [-1,1]){
    pier(u,1.18,11+s*1.76,.64,5.38,.64,0x514d46);
    pier(u,3.9,11+s*1.76,.72,.32,.72,0xf0eadd);
  }
  flush(0);
}

// Stationary vehicle rows. Paint and parking pads use triangles rather than
// thousands of extra cubes. Small details are batched by terminal for culling.
export function parking(port,block,flush,triangle,bucket,groundLayer){
  const asphalt=bucket(),white=new T.Color(0xf2ead5);
  const paint=[0xf3f4ed,0xe3e7e5,0xf5f2e9,0x8c9ca6,0x32455a,0x273644,0xb44432,0x417390,0xc4ced3];
  let seed=627;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const groups=new Map();
  for(const [kind,x,z,a,n] of port.lots){
    if(kind!=='parking')continue;
    const key=Math.floor(x/420);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push([x,z,a,n]);
  }
  for(const rows of groups.values()){
    for(const [x,z,a,n] of rows){
      const cs=Math.cos(a),sn=Math.sin(a),length=n*14;
      const point=(u,y,v)=>[x+u*cs-v*sn,y,z+u*sn+v*cs];
      function stripe(u,w,y,color){
        const p=point(u,y,-3),q=point(u,y,3),r=point(u+w,y,3),s=point(u+w,y,-3);
        triangle(asphalt,p,q,r,color);triangle(asphalt,p,r,s,color);
      }
      stripe(0,length,3.8,new T.Color().setScalar(.15+random()*.07));
      const occupancy=.43+random()*.49;
      for(let i=0;i<n*5;i++){
        const u=i*2.8;
        stripe(u,.12,3.87,white);
        if(random()>occupancy)continue;
        const v=random()-.5,car=paint[Math.floor(random()*paint.length)];
        const span=4.1+random()*.9,h=random()<.28?1.12:.83;
        const part=(y,dz,w,r,d,c)=>block(...point(u+1.45,y,v+dz),w,r,d,c,a);
        part(4.06,0,1.79,.51,span-.35,0x24313b);
        part(4.36,0,1.91,.59,span,car);
        part(4.56+h*.45,.12,1.75,h,span*.65,0x2a4555);
        part(4.59+h,.18,1.69,.13,span*.47,car);
      }
    }
    flush(0);
  }
  groundLayer(asphalt,false,'ROAD');
}

// Broken limestone edge along the non-berthing shoreline of the east point.
export function revetment(scene,shore){
  let seed=408;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const boulders=[],transform=new T.Object3D();
  for(let i=1;i<shore.length;i++){
    const [x,z]=shore[i-1],[u,v]=shore[i];
    if(x<1065||u<1065||Math.max(z,v)>629)continue;
    const d=Math.hypot(u-x,v-z),cs=(u-x)/d,sn=(v-z)/d;
    for(let t=0;t<d;t+=1.1+rand()*.55){
      for(let j=0;j<4;j++){
        const offset=j*1.18+rand()*.7-.63;
        transform.position.set(x+cs*t-sn*offset,3-j*1.04+rand()*.48,z+sn*t+cs*offset);
        transform.rotation.set(rand()*4,rand()*6,rand()*3);
        transform.scale.set(.85+rand()*.68,.77+rand()*.58,.96+rand()*.62);
        transform.updateMatrix();
        boulders.push([transform.matrix.clone(),new T.Color(0xc6bda6).multiplyScalar(.44+rand()*.76)]);
      }
    }
  }
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial(),boulders.length);
  boulders.forEach(([m,c],i)=>{rocks.setMatrixAt(i,m);rocks.setColorAt(i,c);});
  rocks.receiveShadow=rocks.castShadow=true;
  scene.add(rocks);
}
