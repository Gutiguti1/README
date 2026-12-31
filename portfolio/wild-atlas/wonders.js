// The centres are for modelling; the chart pins are on footpaths, not in
// the water or against the back of the cave. Keep the southern approaches open.
const prismCave={name:'Prism Crystal Cave',x:-122,z:-193,stop:0,clear:7.6,
  description:'Follow the blue crystals through the southern arch. Mineral-rich water left six-sided quartz towers in this hollow beneath the mesas.'};
const wonderSites=[
  {name:'Skyburst Geyser',x:-81,z:-159,stop:4.2,clear:5.3,
    description:'Watch the vent between eruptions. Steam builds beneath the canyon rim until it lifts a whole column of water.'},
  {name:'Opal Hot Spring',x:-76,z:-192,stop:4.6,clear:6.4,
    description:'Steam drifts through the pines. Each new film of dissolved minerals adds another pale ledge around the turquoise pool.'},
  {name:'Cathedral Redwoods',x:-82,z:-91,stop:1.5,clear:9.3,
    description:'Look up between the cinnamon-red trunks. A second forest of ferns and mosses can grow high in a redwood’s crown.'},
  prismCave
];

// Used by landscape's clearing predicate, before the scenery batches are baked.
function clearWonderSite(x,z){
  if(x> -68||z> -79)return false;
  for(const s of wonderSites){
    const dx=x-s.x,dz=z-s.z;
    if(dx*dx+dz*dz<s.clear*s.clear||Math.abs(dx)<3.4&&dz>0&&dz<(s===prismCave?24:10))return true;
  }
  return false;
}

function createWonders(scene,shore){
  const {PI,sin,cos}=Math,tau=2*PI,rand=randomSource(29571);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const sites=wonderSites.map(({name,x,z,stop,description})=>({name,x,z:z+stop,description}));
  const clock={value:0},pose=new THREE.Object3D(),tone=new THREE.Color(),point=new THREE.Vector3();
  const stone=new THREE.IcosahedronGeometry(1),boulder=new THREE.DodecahedronGeometry(1);
  const solid=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  solid.onBeforeCompile=fadeForeground;
  const luminous=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});

  // Bake stationary facets once per site and material. All geometry, animation
  // and collision below are in local metres relative to the same terrain sample.
  let positions,colors;
  function bake(s,draw,material=solid){
    positions=[];colors=[];
    draw();
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    positions=colors=null;
    if(material!==luminous)g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,material);
    mesh.castShadow=mesh.receiveShadow=material!==luminous;
    s.root.add(mesh);
    return mesh;
  }
  function face(c,a,b,d){
    positions.push(...a,...b,...d);
    tone.setHex(c);
    for(let i=0;i<3;i++)colors.push(tone.r,tone.g,tone.b);
  }
  const ring=(n,at)=>Array.from({length:n},(_,i)=>at(tau*i/n,i));
  function strip(a,b,color,n=a.length){
    for(let i=0;i<n;i++){
      const j=(i+1)%a.length,c=Array.isArray(color)?color[i%color.length]:color;
      face(c,a[i],a[j],b[i]);face(c,b[i],a[j],b[j]);
    }
  }
  function lump(c,x,y,z,w,h,d=w,yaw=0,g=stone){
    pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.set(w,h,d);
    pose.updateMatrix();tone.setHex(c);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(pose.matrix);
      positions.push(point.x,point.y,point.z);colors.push(tone.r,tone.g,tone.b);
    }
  }
  function fern(s,x,z,size){
    const y=s.floor(x,z)-.04;
    for(let i=0;i<9;i++){
      const a=i*2.4+x,r=size*(.46+.55*rand());
      const p=(t,h,w=0)=>[x+r*(t*sin(a)+w*cos(a)),y+r*h,z+r*(t*cos(a)-w*sin(a))];
      const foot=p(0,0),rib=p(.46,.59),tip=p(1,.38);
      for(const sign of [-1,1]){
        const edge=p(.5,.47,sign*.14);
        face(sign===1?0x487832:0x226347,foot,rib,edge);
        face(sign===1?0x9bc544:0x62a843,rib,edge,tip);
      }
    }
  }

  // A single instance buffer per moving flock, including camera-facing steam
  // and light motes. Their whole site is culled before any matrices are touched.
  function moving(s,geometry,material,count){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    s.root.add(mesh);
    return mesh;
  }
  function put(mesh,i,x,y,z,w,h,d){
    pose.matrix.makeScale(w,h,d).setPosition(x,y,z);
    mesh.setMatrixAt(i,pose.matrix);
  }
  const quad=new THREE.PlaneGeometry(2,2);
  function haze(s,count,color,glow=false){
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending,
      uniforms:{tint:{value:new THREE.Color(color)}},
      vertexShader:`
        varying vec2 st;
        varying float alpha;
        void main(){
          st=uv*2.-1.;
          alpha=instanceMatrix[2].z;
          vec4 p=modelViewMatrix*instanceMatrix[3];
          p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float alpha;
        uniform vec3 tint;
        void main(){
          float f=max(0.,1.-dot(st,st));
          gl_FragColor=vec4(tint,alpha*f*f);
          #include <colorspace_fragment>
        }`
    });
    return moving(s,quad,mat,count);
  }
  function steam(s,level,vent){
    const mist=haze(s,vent?35:26,0xe5fcff);
    return (t,rise)=>{
      for(let i=0;i<mist.count;i++){
        const u=(i*.618+t*(.23+.05*sin(i)))%1,a=i*2.4;
        const r=vent?.32+1.25*u:1.4+1.1*cos(i),w=.48+u*(vent?1.65:1.05);
        put(mist,i,r*cos(a)+u*(1.5+.54*sin(t+a)),level+rise*u,r*.74*sin(a)+.33*u,
          w,w*(vent?1.16:.79),sin(PI*u)*(vent?.33:.19));
      }
      mist.instanceMatrix.needsUpdate=true;
    };
  }

  // Build up a mineral skirt from below the ground to a genuinely horizontal
  // waterline. The last contour doubles as the water mesh's exact shoreline.
  function basin(s,vent){
    const w=vent?1.1:3.88,d=vent?.96:2.76;
    const edge=ring(48,a=>{
      const r=1+.058*cos(3*a)+.043*sin(5*a)+.021*sin(11*a);
      return [w*r*sin(a),d*r*cos(a)];
    });
    let level=vent?1.14:.14;
    for(const [x,z] of edge)level=Math.max(level,s.floor(x,z)+.14);
    s.block(0,0,vent?2.95:4.72,vent?2.7:3.61);
    bake(s,()=>{
      let rim=edge.map(([x,z])=>{
        const k=vent?2.85:1.32;
        return [x*k,s.floor(x*k,z*k)-.19,z*k];
      });
      const bands=vent?
        [[2.28,-.76,0xbc6535],[2.03,-.66,0xe7a44d],[1.79,-.6,0xffda91],[1.6,-.29,0xcd8949],[1.42,-.22,0xf9d995],[1.2,.11,0xffedc3]]:
        [[1.21,-.23,0x976551],[1.16,-.13,0xd08d5e],[1.13,.025,0xeeb977],[1.065,.09,0xffedc7]];
      for(const [k,h,c] of [...bands,[1,0,0xfff7dc]]){
        const next=edge.map(([x,z],i)=>[x*k,level+h+(k===1?0:.042*sin(i*1.72)),z*k]);
        strip(rim,next,c);rim=next;
      }
      for(let i=0;i<48;i++){
        const [x,z]=edge[i],k=vent?1.26+rand()*1.15:1.12+rand()*.14;
        const r=(vent?.12:.14)+rand()*(vent?.22:.19);
        lump(pick([0xf4d4a7,0xffecd2,0xe5a557]),x*k,level+(vent?.56-.58*k:-.08),z*k,r,r*.63,r*.88,i);
      }
      if(!vent)for(let i=0;i<14;i++){
        const a=-1.72+i*.262,x=4.41*sin(a),z=-3.23*cos(a),y=s.floor(x,z);
        const r=.53+.52*rand(),h=level-y+r*(.32+rand()*.65);
        lump(pick([0x475665,0x676476,0x685346]),x,y,z,r,h,r,i,boulder);
        lump(0x6c953f,x,y+h*.8,z,r*.84,.19,r*.8,i);
        fern(s,x*1.24,z*1.27,.85);
        s.block(x,z,r+.19);
      }
    });
    const g=new THREE.BufferGeometry(),p=[],depth=[];
    edge.forEach(([x,z],i)=>{
      const [u,v]=edge[(i+1)%edge.length];
      p.push(0,level,0,x,level,z,u,level,v);depth.push(0,1,1);
    });
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('radius',new THREE.Float32BufferAttribute(depth,1));
    const water=new THREE.ShaderMaterial({
      uniforms:{clock,pattern:{value:shore.patterns}},
      vertexShader:`
        attribute float radius;
        varying float r;
        varying vec2 p;
        void main(){
          r=radius;p=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float clock;
        uniform sampler2D pattern;
        varying float r;
        varying vec2 p;
        void main(){
          vec2 drift=vec2(.024,-.016)*clock;
          float a=texture2D(pattern,p*.114+drift).g;
          float b=texture2D(pattern,p.yx*.16-drift).g;
          vec3 pool=mix(vec3(.002,.144,.29),vec3(.012,.77,.7),smoothstep(.1,.79,r));
          pool=mix(pool,vec3(.7,1.,.84),smoothstep(.77,1.,r+.028*a));
          for(int i=0;i<4;i++){
            float j=float(i),u=fract(clock*.52+j*.38);
            float d=length(p-vec2(1.81*sin(j*4.),1.06*sin(j*2.)));
            pool+=.39*(1.-u)*(1.-smoothstep(.0,.033,abs(d-u*.67)));
          }
          gl_FragColor=vec4(pool+(.09*(a+b)+.67*a*b)*vec3(.64,1.,1.),1.);
          #include <colorspace_fragment>
        }`
    });
    s.root.add(new THREE.Mesh(g,water));
    return level;
  }
  function geyser(s){
    const level=basin(s,true),plume=steam(s,level,true);
    const spray=moving(s,stone,new THREE.MeshBasicMaterial(),168);
    for(let i=0;i<spray.count;i++)spray.setColorAt(i,tone.setHex(pick(
      i<68?[0x53d3ed,0x92f0ff,0xbaf6ff,0xefffff]:[0xc8faff,0xffffff])));
    // A tight foamy core and a slower shower of detached, falling droplets.
    return t=>{
      const phase=(t+1.2)%8.6,power=smooth(.7,1.63,phase)*smooth(5.75,3.48,phase);
      const height=.39+.15*sin(9*t)+power*(9.4+.7*sin(6*t)+.43*sin(14*t));
      for(let i=0;i<spray.count;i++){
        const jet=i<68,u=(i*.618+t*(jet?1.15:.48+.055*sin(i)))%1,a=i*2.4;
        const r=jet?.19+u*.25:u*(1.23+cos(i)*.53)*(1+power*.83);
        const y=jet?u*height*(.88+.12*sin(i)):4*u*(1-u)*height*(.83+.32*sin(7*i+1));
        const w=jet?(.27+.075*sin(i))*(1-.46*u):(.05+.037*cos(i*4))*sin(PI*u);
        put(spray,i,r*cos(a)+.026*y*sin(t*3),level+y,r*sin(a),w,
          jet?w+height*.047:w*(1+power*2.36*Math.abs(1-2*u)),w);
      }
      spray.instanceMatrix.needsUpdate=true;
      plume(t,3.4+height);
    };
  }
  function spring(s){
    const level=basin(s,false),plume=steam(s,level,false);
    const bubbles=moving(s,stone,new THREE.MeshBasicMaterial({color:0xd5ffff}),28);
    return t=>{
      plume(t,2.31);
      for(let i=0;i<bubbles.count;i++){
        const j=i%4,u=(i*.71+t*.52)%1,r=(.031+.021*sin(i))*sin(PI*u);
        put(bubbles,i,1.81*sin(j*4)+.25*sin(i*4),level+.09*u,1.06*sin(j*2)+.23*cos(i),r,r,r);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    };
  }

  function redwoods(s){
    const bark=[0x6c3023,0x913b25,0xb7592e,0x77311f,0x522420,0xa74b2a];
    const trees=[[-5.9,2.1,17,1.03],[5.7,1.3,20,1.17],[-4.3,-4.5,22,1.35],
      [3.9,-5.3,24,1.49],[-.55,-2.65,28,1.75]];
    bake(s,()=>{
      for(const [x,z,h,w] of trees){
        const y=s.floor(x,z),angle=rand()*tau;
        s.block(x,z,w*1.21+.3);
        // Fluted trunks continue right into the spreading, terrain-fitted roots.
        const grooves=ring(26,(a,i)=>i%2?pick(bark.slice(0,4)):pick(bark.slice(3)));
        let previous;
        for(const [height,r] of [[-.4,1.56],[.43,1.27],[2.7,1],[h*.43,.76],[h*.78,.44],[h*.96,.1]]){
          const next=ring(26,(a,i)=>{
            const k=r*w*(i%2?1:.86)+.04*sin(i*7+height),b=a+angle+.035*sin(height);
            const u=x+k*sin(b),v=z+k*cos(b);
            return [u,height<0?s.floor(u,v)+height:y+height,v];
          });
          if(previous)strip(previous,next,grooves);
          previous=next;
        }
        for(let i=0;i<8;i++){
          const a=i*tau/8+angle,u=x+1.71*w*sin(a),v=z+1.71*w*cos(a);
          const root=[u,s.floor(u,v)-.08,v],top=[x+.88*w*sin(a),y+w*(1.25+rand()),z+.88*w*cos(a)];
          const edge=b=>[x+.97*w*sin(b),y-.36,z+.97*w*cos(b)];
          face(0xa44929,root,edge(a-.35),top);face(0x703222,root,top,edge(a+.35));
          fern(s,u,v,.65+rand()*.58);
          if(i%2===0)for(let j=0;j<3;j++){
            const b=a+j*.13;
            lump(j%2?0xef9a36:0xffca6d,x+1.07*w*sin(b),y+.81+j*.2,z+1.07*w*cos(b),.28,.071,.26,b);
          }
        }
        // Bare lower limbs give way to whorls of deep green, sun-tipped boughs.
        for(let i=0;i<34;i++){
          const t=i/34,a=angle+2.4*i,reach=(.92+.33*rand())*(1.5+1.45*w)*(1-.71*t*t);
          const u=x+reach*sin(a),v=z+reach*cos(a),b=y+h*(.34+.61*t);
          const end=[u,b+.56,v],base=[x,b,z];
          for(const sign of [-1,1]){
            const side=[x+.33*sign*cos(a),b+.55,z-.33*sign*sin(a)];
            face(0x69341f,base,side,end);
          }
          if(i<4)continue;
          const crown=t>.73?0x438445:pick([0x154a3e,0x1a593b,0x256648]);
          lump(crown,u,b+.76,v,reach*.57,1.07,reach*.81,a,boulder);
          lump(t>.73?0x75a846:0x388448,u,b+1.34,v,reach*.53,.84,reach*.66,a);
        }
        lump(0x549547,x,y+h-.94,z,1.26,2.21,1.35,angle,boulder);
      }
    });
    const pollen=haze(s,58,0xffdd77,true);
    return t=>{
      for(let i=0;i<pollen.count;i++){
        const u=(.078*t+i*.618)%1,w=.045+.03*sin(i);
        put(pollen,i,6*sin(7*i)+sin(t+i),.6+u*7,4*cos(i)+.58*sin(t+i),w,w,sin(PI*u));
      }
      pollen.instanceMatrix.needsUpdate=true;
    };
  }

  function cavern(s){
    const shale=[0x383051,0x453654,0x30324c,0x52405b],sandstone=[0xae593b,0x974835,0x863c33,0xa04e40];
    // Leave a four-metre gap at +Z. The same arc defines the cliff, inner
    // wall, collision and roof seam, so there's no invisible door or back way.
    const arc=Array.from({length:19},(_,i)=>(i-9)*2.66/9);
    const wall=(r,h)=>arc.map((a,i)=>{
      const k=r+.18*cos(i*7),x=k*sin(a),z=-k*1.04*cos(a);
      return [x,h===null?s.floor(x,z)-1.2:h+.19*sin(i*5),z];
    });
    const base=wall(6.16,null),outer=wall(5.78,4.16),inner=wall(3.94,3.57),foot=wall(4.27,null);
    const geodes=[[-.55,-2.86,3.28,0],[1.84,-2.36,2.36,1],[-2.69,-1.9,1.93,2]];
    for(const sign of [-1,1]){
      geodes.push([sign*3.21,.24,1.81,1],[sign*2.83,2.15,1.1,2],
        [sign*2.39,4.1,1.63,0],[sign*2.34,5.44,.72,1]);
    }
    bake(s,()=>{
      // Match the .64 m inland grid and its triangle diagonal underfoot.
      const step=.64;
      const vertex=(x,z)=>[x,s.floor(x,z)+.019,z];
      for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
        const x=(Math.round(s.x/step)+i)*step-s.x,z=(Math.round(s.z/step)+j)*step-s.z;
        if(Math.hypot(x+.32,z+.32)>4.98+.28*rand())continue;
        const a=vertex(x,z),b=vertex(x,z+step),c=vertex(x+step,z+step),d=vertex(x+step,z);
        face(pick(shale),a,b,d);face(pick(shale),b,c,d);
      }
      const shelf=wall(6.04,2.65),band=wall(5.93,3);
      strip(base,shelf,sandstone,18);strip(shelf,band,0xe89a61,18);
      strip(band,outer,sandstone,18);strip(foot,inner,shale,18);
      strip(inner,outer,shale,18);
      for(const i of [0,18]){
        face(shale[0],foot[i],base[i],shelf[i]);face(shale[1],foot[i],shelf[i],inner[i]);
        face(shale[2],inner[i],shelf[i],band[i]);face(shale[3],inner[i],band[i],outer[i]);
      }
      for(const a of arc){
        const x=5.1*sin(a),z=-5.3*cos(a);
        s.block(x,z,1.49);
        lump(pick(sandstone),x,s.floor(x,z)+.45,z,1.45,1.76,1.26,a,boulder);
      }
      for(const [x,z,h] of geodes){
        s.block(x,z,.36+h*.24);
        lump(0x282243,x,s.floor(x,z),z,h*.29,.32,h*.29,x,boulder);
      }
    });

    const cut={value:0},vault=solid.clone();
    vault.onBeforeCompile=shader=>{
      fadeForeground(shader);
      shader.uniforms.cut=cut;
      shader.fragmentShader='uniform float cut;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if(fract(dot(gl_FragCoord.xy,vec2(.75488,.56984)))<cut)discard;`);
    };
    const roof=bake(s,()=>{
      const ridge=wall(4.82,5.83),cap=wall(3.11,6.22);
      strip(outer,ridge,sandstone);strip(ridge,cap,0xdb8153);
      for(let i=0;i<arc.length;i++){
        const j=(i+1)%arc.length;
        face(pick(sandstone),cap[i],cap[j],[-1,6.8,-1]);
        face(pick(shale),inner[i],inner[j],[0,4.85,-.55]);
      }
      // Close the arch across the mouth, above the clear walking lane.
      strip([inner[0],inner[18]],[outer[0],outer[18]],0x633e47,1);
      for(let i=-3;i<=3;i++){
        lump(pick(sandstone),i*.71,4.23-.07*i*i,4.44,1.13,1.04,1.1,i,boulder);
        const x=i*.65;
        face(0x645471,[x-.22,3.95,4.5],[x+.21,3.92,4.59],[x,2.93+.43*rand(),4.64]);
      }
    },vault);

    const palettes=[
      [0x324fc6,0x1fa8df,0x44ecff,0xcaffff],[0x6741b5,0x9860f0,0xdf86ff,0xffdaff],
      [0x107583,0x1ac4b9,0x73ffd0,0xe1ffef]
    ];
    const tips=[];
    bake(s,()=>{
      for(const [x,z,h,id] of geodes){
        const y=s.floor(x,z),colors=palettes[id];
        for(let i=0;i<7;i++){
          const a=i*2.4+x,r=i?h*.14:0,height=h*(i?.27+.44*rand():1),w=height*.135;
          const lean=i?.44:.067;
          const p=(t,b,k)=>[x+(r+t*height*lean)*sin(a)+w*k*sin(b),y-.08+t*height,z+(r+t*height*lean)*cos(a)+w*k*cos(b)];
          const start=ring(6,b=>p(0,b,1)),end=ring(6,b=>p(.78,b,.93)),tip=p(1,0,0);
          for(let j=0;j<6;j++){
            const k=(j+1)%6;
            face(colors[j%2],start[j],start[k],end[j]);
            face(colors[1+j%2],end[j],start[k],end[k]);
            face(colors[2+j%2],end[j],end[k],tip);
          }
          if(i<3)tips.push(tip);
        }
      }
    },luminous);
    const lights=haze(s,tips.length,0x78cfff,true);
    return t=>{
      // Keep the vault overhead at eye level. Cut it away for an orbiting
      // camera on entry; fadeForeground opens a sightline through side walls.
      const above=player.y>s.root.position.y+6;
      cut.value=view.eye.enabled()||above?0:smooth(7.3,5.3,Math.hypot(player.x-s.x,player.z-s.z));
      roof.visible=cut.value<1;
      tips.forEach(([x,y,z],i)=>{
        const pulse=.5+.5*sin(2.1*t+5*i),r=i%3?.17+.19*pulse:1.03;
        put(lights,i,x,y,z,r,r,.22+.42*pulse);
      });
      lights.instanceMatrix.needsUpdate=true;
    };
  }

  const builders=[geyser,spring,redwoods,cavern];
  const scenes=wonderSites.map(({x,z,name},i)=>{
    const y=shore.height(x,z),root=group(scene,x,y,z),solids=[];
    root.name=name;root.visible=false;
    const s={x,z,root,solids,floor:(u,v)=>shore.height(x+u,z+v)-y,
      block:(u,v,w,d=w)=>solids.push({x:x+u,z:z+v,w,d})};
    s.animate=builders[i](s);
    return s;
  });
  function blocked(x,z,margin=0){
    // Route planning can query the entire mainland, including culled sites.
    if(x> -68+margin||z> -81+margin)return false;
    for(const s of scenes){
      if(Math.abs(x-s.x)>9+margin||Math.abs(z-s.z)>9+margin)continue;
      for(const b of s.solids)if(sq((x-b.x)/(b.w+margin))+sq((z-b.z)/(b.d+margin))<1)return true;
    }
    return false;
  }
  function update(dt){
    clock.value+=dt;
    for(const s of scenes){
      s.root.visible=sq(player.x-s.x)+sq(player.z-s.z)<70*70;
      if(s.root.visible)s.animate(clock.value);
    }
  }
  return {sites,update,blocked};
}
