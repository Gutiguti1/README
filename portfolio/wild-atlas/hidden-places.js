// Landmarks share the world's height field, tide and swimming controls.
// Each site has two journal states: entering the place and examining its find.
function createHiddenPlaces(scene,shore){
  const sites=[
    {
      id:'hollow',name:'Spiral Hollow',kind:'Underground cave',icon:'summit',
      ...hollowSite,dx:-.8,dz:-2.1,build:hollow,fee:25,island:0,
      clue:'Follow the trail northwest into Amberwood. Violet crystals mark the cave entrance among the maples.',
      hint:'Trace the spiral in the back wall.',action:'Brush off silt',
      find:'An ammonite in the mountain',
      note:'A coil of stone chambers lies under the silt. An ammonite once floated here, long before this seabed rose into the hills.'
    },{
      id:'wreck',name:'The Kestrel',kind:'Shipwreck',icon:'sailboat',
      x:-28,z:-4,dx:2.85,dz:-.55,build:wreck,dive:true,fee:45,
      clue:'Look west of Sunbeam Reef for a torn red pennant above the waves.',
      hint:'Search the stern beneath the wheel.',action:'Open sea chest',
      find:'A brass astrolabe',
      note:'The lid has kept the scale free of coral. Sailors hung the heavy ring upright and sighted a star through the turning arm to work out their latitude.'
    },{
      id:'pool',name:'Rosewater Pool',kind:'Secret lagoon',icon:'pool',
      x:46,z:48,dx:-1,dz:-1.7,build:lagoon,fee:55,island:2,
      clue:'On the east island, slip between the leaning palms just west of the middle of Coral Lagoon.',
      hint:'Watch the fluted pink shell by the sea fans.',action:'Watch shell',
      find:'A midnight pearl',
      note:'The valves part just far enough to show a blue-black pearl. The mollusk has wrapped it in layer after layer of nacre. You leave it where it grew.'
    },{
      id:'bells',name:'Bell Vault',kind:'Underwater cavern',icon:'waves',
      x:24,z:12,dx:.65,dz:-2.05,build:vault,dive:true,fee:65,
      clue:'Swim west from Rainbow Reef. Look for bubbles between two dark spires off the island’s northwest tip.',
      hint:'Follow the blue lights to the little bell.',action:'Watch the bell',
      find:'A bloom of moon jellies',
      note:'One bell pulses out of the cleft, then the whole chamber stirs. Four pale loops show through each bell: the unmistakable shape of a moon jelly.'
    }
  ];
  const key='wild-atlas:hidden-places';
  try{
    const saved=JSON.parse(worldStorage.getItem(key)||'{}');
    for(const s of sites)if([1,2].includes(saved?.[s.id]))s.stage=saved[s.id];
  }catch{}
  function record(site,stage){
    site.stage=stage;
    try{
      worldStorage.setItem(key,JSON.stringify(Object.fromEntries(sites.map(s=>[s.id,s.stage||0]))));
    }catch{} // Discovery still works for this session without storage.
  }
  // Bake small parts into one vertex-colored mesh per stationary or moving
  // assembly. No per-rock, plank, polyp or leaf objects in the scene graph.
  const {sin,cos,PI}=Math,tau=2*PI,rand=randomSource(7719);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const rock=new THREE.DodecahedronGeometry(1),gemstone=new THREE.IcosahedronGeometry(1);
  const cube=new THREE.BoxGeometry(),pole=new THREE.CylinderGeometry(1,1,1,7);
  const spike=new THREE.ConeGeometry(1,1,6),orb=new THREE.SphereGeometry(1,12,8);
  const hoop=new THREE.TorusGeometry(1,.095,5,24);
  const stonework=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  stonework.onBeforeCompile=fadeForeground;
  const shine=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const dummy=new THREE.Object3D(),point=new THREE.Vector3(),tone=new THREE.Color();
  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
  let positions,colors;
  function batch(root,draw,material=stonework){
    positions=[];colors=[];
    draw();
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    positions=colors=null;
    g.computeVertexNormals();
    const m=new THREE.Mesh(g,material);
    m.receiveShadow=material!==shine;
    root.add(m);
    return m;
  }
  function face(c,...vertices){
    tone.setHex(c);
    for(const v of vertices){
      positions.push(...v);
      colors.push(tone.r,tone.g,tone.b);
    }
  }
  function part(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    if(rx===null)dummy.quaternion.setFromUnitVectors(up,axis.normalize());
    else dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();
    tone.setHex(c);
    const p=g.attributes.position;
    for(let i=0;i<(g.index?.count??p.count);i++){
      point.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(dummy.matrix);
      positions.push(point.x,point.y,point.z);
      colors.push(tone.r,tone.g,tone.b);
    }
  }
  function beam(c,a,b,r,d=0){
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    part(d?cube:pole,c,(b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2,r,axis.length()+.01,d||r,null);
  }
  const lump=(c,x,y,z,w,h,d=w,a=rand()*tau)=>part(rock,c,x,y,z,w,h,d,.08,a,.12);
  const floor=(s,x,z)=>shore.height(s.x+x,s.z+z)-s.root.position.y;
  // Use the same rock positions for movement as for rendering. The roof
  // cuts away independently, and the open ends of each arc form the door.
  function solid(s,x,z,w,d){
    (s.walls??=[]).push({x,z,w,d});
  }
  function blocked(x,z,margin=0,underwater=false){
    for(const s of sites){
      if(!s.walls||!!s.dive!==underwater)continue;
      const u=x-s.x,v=z-s.z;
      if(Math.abs(u)>6.5+margin||Math.abs(v)>6.5+margin)continue;
      for(const b of s.walls)if(sq((u-b.x)/(b.w+margin))+sq((v-b.z)/(b.d+margin))<1)return true;
    }
    return false;
  }
  // Follow the triangles of the ravine rather than replacing its walkable
  // slope. A thin layer of shaded scree stays behind when the roof cuts away.
  function scree(s){
    const step=.64;
    const vertex=(x,z)=>[x,floor(s,x,z)+.016,z];
    for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
      const x=(Math.round(s.x/step)+i)*step-s.x,z=(Math.round(s.z/step)+j)*step-s.z;
      const r=Math.hypot(x+step/2,z+step/2)+.4*rand();
      if(r>4.35)continue;
      const a=vertex(x,z),b=vertex(x,z+step),c=vertex(x+step,z+step),d=vertex(x+step,z);
      const palette=r>3.4?[0x75635b,0x827651]:[0x44394c,0x514451,0x584b54];
      face(pick(palette),a,b,d);face(pick(palette),b,c,d);
    }
  }
  function scatter(s,range,palette){
    for(let i=0;i<88;i++){
      const a=rand()*tau,r=range*(.35+.77*rand()),x=r*cos(a),z=.8*r*sin(a);
      const w=.055+.24*rand()**2;
      part(gemstone,pick(palette),x,floor(s,x,z)+.02,z,w,w*.5,w*.73,0,a);
    }
  }
  function fan(x,y,z,size,color){
    const base=[x,y+.23*size,z];
    beam(color,[x,y-.05,z],base,.08*size);
    for(let j=-2;j<=2;j++){
      const p=[x+j*.23*size,y+(.83-.08*j*j)*size,z+.1*sin(j)];
      beam(color,base,p,.053*size);
      for(const side of [-1,1]){
        const tip=[p[0]+(.045*j+.093*side)*size,p[1]+(.1+.24*rand())*size,p[2]+.06*side];
        beam(color,p,tip,.038*size);
        part(gemstone,0xffdaad,...tip,.052,.062,.052);
      }
    }
  }
  // The approach is open to the south. Dissolve the roof when the trailing
  // camera passes over the chamber; retain it from inside at eye level.
  function ceiling(s,draw){
    const mat=stonework.clone(),cut={value:0};
    mat.onBeforeCompile=shader=>{
      fadeForeground(shader);
      shader.uniforms.cut=cut;
      shader.fragmentShader='uniform float cut;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          if(fract(dot(gl_FragCoord.xy,vec2(.75488,.56984)))<cut)discard;`);
    };
    const roof=batch(s.root,draw,mat);
    s.cutaway=d=>{
      cut.value=view.eye.enabled()||s.dive&&!swim.down?0:smooth(7,4.35,d);
      roof.visible=cut.value<1;
    };
  }
  function quartz(x,y,z,size){
    for(let i=-1;i<=1;i++){
      const h=size*(i?.64:1),r=h*.18,lean=i*.42;
      part(pole,i?0x885fd4:0xbb8bfa,x+i*r*1.2,y+h*.31,z,r,h*.73,r,0,0,-lean);
      part(spike,0xf4caff,x+i*r*1.2+sin(lean)*h*.47,y+h*.31+cos(lean)*h*.47,z,r,h*.27,r,0,0,-lean);
    }
  }
  function hollow(s){
    const shale=[0x42374c,0x56495e,0x675c70,0x776572],moss=[0x609036,0x7caa3e,0x4d7738];
    const y0=floor(s,s.dx,s.dz)+.94;
    s.sparkHeight=y0+1.3;
    batch(s.root,()=>{
      // The bottom of the natural ravine is several metres below the lip.
      scree(s);
      for(let i=0;i<=20;i++){
        const a=-2.53+i*.253,x=4.35*sin(a),z=-4.65*cos(a),y=floor(s,x,z);
        solid(s,x*.97,z*.97,1.72,1.59);
        const top=4.15+.64*cos(a)+.43*rand(),h=Math.max(1.4,top-y);
        lump(pick(shale),x,y+.31*h,z,1.53,h*.82,1.42);
        lump(pick(shale),x*.94,y+.04,z*.94,1.58,1.14,1.38);
        lump(pick(moss),x,y+h*.99,z,1.44,.57,1.22);
        if(i%3===1)quartz(x*.64,floor(s,x*.64,z*.64),z*.64,.65+rand()*.6);
      }
      for(const side of [-1,1])for(let j=0;j<6;j++){
        const x=side*(1.7+.42*rand()),z=3+j*.84;
        quartz(x,floor(s,x,z),z,.98-j*.115);
      }
      scatter(s,4.65,shale);
      // A tilted block of fossil limestone faces the entrance.
      solid(s,s.dx,s.dz-.2,1.7,.84);
      lump(0x976453,s.dx,y0-.29,s.dz-.22,1.62,1.4,.7,0);
      lump(0x593e49,s.dx,y0-.05,s.dz-.08,1.22,1.19,.53,0);
      let last;
      for(let j=0;j<=49;j++){
        const t=j/49,a=t*PI*4.5,r=.08+.77*t*t,p=[s.dx+r*cos(a),y0+r*sin(a),s.dz+.45];
        if(last)beam(j%3===0?0xffdc86:0xe59446,last,p,.053+.085*t);
        last=p;
      }
    });
    ceiling(s,()=>{
      for(let i=-2;i<=2;i++){
        const x=i*1.63;
        lump(0x615967,x,4.46,-.25,2.42,1.2,5.23,0);
        lump(pick(moss),x,5.23,-.25,2.24,.79,4.95,0);
        lump(pick(shale),x,3.81,3.64,1.46,.89,1.54);
        for(let j=0;j<4;j++){
          const h=.26+rand()*.68;
          part(spike,0x89758a,x+rand()-.5,3.16-h*.34,3.57+rand()*.68,.19,h,.21,PI);
        }
      }
    });
    const crust=batch(s.root,()=>{
      for(let i=0;i<14;i++){
        const a=i*2.4,r=.74*Math.sqrt(i/14);
        lump(pick([0x9d806d,0xbaa184,0xc4a57f]),r*cos(a),r*sin(a),0,.41,.36,.2);
      }
    });
    s.animate=t=>{
      crust.position.set(s.dx,y0-t*1.17,s.dz+.62);
      crust.scale.setScalar(1-.97*t);crust.visible=t<1;
    };
  }
  function wreck(s){
    const timbers=[0x6d3929,0x985434,0xac6943,0x7f4631],brass=0xf5ad42,iron=0x285453;
    batch(s.root,()=>{
      scatter(s,6,timbers);
      const width=i=>1.94*Math.sin(.13+i*.257)**.65;
      for(let i=0;i<=10;i++){
        const x=i-5,r=width(i);
        for(const side of [-1,1]){
          const broken=side>0&&i>2&&i<9;
          const foot=[x,.1,0],knee=[x,.48,side*r*.78],rim=[x+.2,broken?.77:2.08+.23*cos(i*.63),side*r];
          beam(0x583124,foot,knee,.13,.17);
          beam(0x583124,knee,rim,.15,.17);
          if(i===10)continue;
          for(let j=0;j<6;j++){
            if(broken&&j>0||j>1&&rand()<.16)continue;
            const h=.32+j*.277+.22*cos(i*.63);
            const plank=k=>[k-5,h,side*width(k)*(.78+.044*j)];
            beam(j===5?iron:pick(timbers),plank(i),plank(i+1),.24,.15);
          }
        }
        if(i>0&&i<10)part(cube,pick(timbers),x,.31,0,.95,.15,r*1.6);
      }
      // The mast breaks the surface, with a forked pennant and slack stays.
      const mast=[-2.44,5.26,-1.04];
      beam(0x83412a,[-1.45,.23,-.72],mast,.16);
      beam(0x9a5937,[-4.56,3.25,-1],[-.32,2.72,-.88],.09);
      for(const end of [[-5,.8,0],[2,1.88,-1.67]])beam(0x624839,[-2.29,4.5,-.96],end,.032);
      face(0xd9322b,mast,[-2.3,4.47,-1],[ -1.45,4.79,-.83]);
      face(0xfd6838,mast,[-1.45,4.79,-.83],[-.76,5.03,-1.15]);
      face(0xd9322b,[-2.3,4.47,-1],[-1.45,4.79,-.83],[-.88,4.38,-1.16]);
      beam(0x654334,[-5,.22,0],[-6.92,2.84,-.45],.13);
      beam(iron,[3.92,.32,-1.1],[3.92,2.25,-1.1],.12);
      part(hoop,brass,3.92,2.16,-1,.58,.58,.58);
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        beam(0xc9863c,[3.92,2.16,-1],[3.92+.74*cos(a),2.16+.74*sin(a),-1],.047);
      }
      for(const [x,z] of [[-4,1],[-2,-1.7],[.8,1.88],[4.6,1.4],[5.5,1]])fan(x,.09,z,1.08,0xff6941);
      part(cube,0x754030,s.dx,.69,s.dz,1.56,.64,.93);
      for(const x of [-.6,.6])part(cube,brass,s.dx+x,.69,s.dz,.12,.67,.97);
      part(cube,brass,s.dx,.96,s.dz+.49,.24,.26,.06);
    });
    const lid=batch(s.root,()=>{
      part(cube,0x96512c,0,.09,.47,1.6,.23,.98);
      for(const x of [-.6,.6])part(cube,brass,x,.09,.47,.13,.28,1.01);
    });
    lid.position.set(s.dx,1.02,s.dz-.46);
    const relic=batch(s.root,()=>{
      part(hoop,0xffd452,0,0,0,.45,.45,.45);
      part(hoop,brass,0,.54,0,.092,.092,.092);
      for(let j=0;j<4;j++){
        const a=tau*j/4;
        beam(brass,[0,0,0],[.45*cos(a),.45*sin(a),0],.042);
      }
      beam(0xfff4ad,[-.36,-.24,.065],[.36,.24,.065],.05);
    },shine);
    s.animate=t=>{
      lid.rotation.x=-1.76*t;
      relic.position.set(s.dx,.7+t*.98,s.dz+.12);
      relic.scale.setScalar(t);relic.visible=t>0;
    };
  }
  function palm(x,y,z,size){
    let last=[x,y,z];
    for(let i=1;i<=9;i++){
      const next=[x-Math.sign(x)*size*i*i*.016,y+size*i*.5,z+i*.064];
      beam(i%2?0x915231:0xb97542,last,next,size*(.26-.011*i));
      last=next;
    }
    for(let i=0;i<11;i++){
      const a=i*2.4,reach=size*(i%2?2.8:2.2);
      const at=(t,w=0,h=0)=>[last[0]+reach*(sin(a)*t+cos(a)*w),
        last[1]+size*(sin(t*PI)*.83-(i%2?.88:-.15)*t+h),last[2]+reach*(cos(a)*t-sin(a)*w)];
      for(let j=0;j<6;j++)for(const side of [-1,1]){
        const t=j/6,next=(j+1)/6,w=side*.14*sin((t+.1)*PI);
        const c=side===1?0x36a452:0x187559;
        face(c,at(t),at(next),at(next,w,-.23));
        face(c,at(t),at(next,w,-.23),at(t+.04,w,-.14));
      }
    }
  }
  function lagoon(s){
    const colors=[0x957567,0xc09071,0xe4bc8b,0xffdbac];
    batch(s.root,()=>{
      scatter(s,5,colors);
      for(let i=0;i<26;i++){
        if(i<2||i===25||i===8||i===18)continue;
        const a=tau*i/26,x=5.19*sin(a),z=4.9*cos(a);
        const h=.57+1.28*rand()*smooth(2,-3,z);
        lump(pick(colors),x,-.05,z,1.23,h,1.15);
        lump(0x477846,x,h*.73,z,.96,.21,.82);
        if(i%2===0)fan(x*.8,0,z*.8,1.04,pick([0xff585c,0xff8954,0xe85691]));
      }
      palm(-4.8,0,-1.3,1.13);palm(4.68,0,-2.3,.94);palm(4.03,0,-3.16,.7);
      for(const sign of [-1,1])fan(s.dx+sign*1.46,0,s.dz-.5,1.3,0xff5f83);
      lump(0x995565,s.dx,.44,s.dz,1.44,.65,1.09);
      part(orb,0x283980,s.dx,1.09,s.dz,.36,.36,.36);
      part(orb,0xbffaf4,s.dx-.13,1.29,s.dz+.26,.086,.071,.056);
    });
    const shell=batch(s.root,()=>{
      for(let j=-6;j<=6;j++){
        const a=j*.18;
        part(rock,j%2?0xff7f93:0xffc7b4,.65*sin(a),.21,.8*cos(a),.23,.36,1.01,0,a);
        part(gemstone,0xffedcd,1.43*sin(a),.13,1.58*cos(a),.19,.22,.26,0,a);
      }
    });
    shell.position.set(s.dx,.99,s.dz-.73);
    s.animate=t=>shell.rotation.x=-1.13*t;
  }
  function vault(s){
    const basalt=[0x213953,0x36476d,0x425881,0x293c5e];
    batch(s.root,()=>{
      scatter(s,5,basalt);
      for(let i=0;i<=22;i++){
        const a=-2.55+i*5.1/22,x=4.65*sin(a),z=-4.53*cos(a);
        solid(s,x,z,1.49,1.42);
        solid(s,x*.81,z*.81,1.08,1.04);
        const h=i===0?4.92:i===22?4.5:2.9+.58*rand();
        part(pole,pick(basalt),x,h*.47,z,1.21,h*1.14,1.15,.1*cos(a),a,-.1*sin(a));
        part(pole,pick(basalt),x*.81,.49,z*.81,.82,1.42*rand()+.58,.78,0,a);
        if(i%3===1)fan(x*.71,.53,z*.71,.98,0xc669f8);
      }
      for(let i=0;i<55;i++){
        const a=-2.63+5.26*rand(),r=2.83+.73*rand(),h=.44+.69*rand();
        const x=r*sin(a),z=-r*cos(a);
        part(pole,0x168c91,x,h*.46,z,.1,h,.1);
        part(gemstone,0x53ffdb,x,h,z,.16,.21,.16);
      }
    });
    ceiling(s,()=>{
      for(let j=-2;j<=2;j++){
        lump(0x364972,j*1.58,3.01,0,2.21,.65,4.95,0);
        for(let k=0;k<5;k++)part(spike,0x6676a7,j*1.56+rand()-.5,2.55,3+rand(),.18,.46+rand()*.53,.18,PI);
      }
    });
    const bloom=batch(s.root,()=>{
      for(let i=0;i<8;i++){
        const a=i*2.4,x=sin(a)*1.94,z=cos(a)*1.55,y=sin(3.13*a)*.52;
        const r=.21+.16*rand();
        part(orb,i%2?0x69e3ff:0xbc9bf8,x,y,z,r,r*.54,r);
        for(let j=0;j<5;j++){
          const b=j*tau/5;
          beam(0xbbf8ff,[x+.64*r*cos(b),y,z+.64*r*sin(b)],[x+r*cos(b+.55),y-.56-r*rand(),z+r*sin(b+.55)],.023);
        }
      }
    },shine);
    const bell=batch(s.root,()=>{
      part(orb,0x60daff,0,0,0,.56,.34,.56);
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        part(hoop,0xe2fffb,.135*cos(a),.33,.135*sin(a),.105,.105,.105,PI/2);
      }
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        beam(0x9ff6ff,[.4*sin(a),0,.4*cos(a)],[.49*sin(a+.58),-.67-.2*rand(),.49*cos(a+.58)],.025);
      }
    },shine);
    const foam=batch(s.root,()=>{
      for(let i=0;i<26;i++){
        const r=.03+.073*rand();
        part(gemstone,0xd7ffff,rand()*1.46-.73,rand()*.31,rand()*.76-.38,r,r,r);
      }
    },shine);
    s.animate=t=>{
      const pulse=sin(time*2.3);
      foam.visible=!swim.down;
      foam.position.set(0,shore.water(s.x,s.z+4)-s.root.position.y-.12+.08*pulse,4);
      bell.position.set(s.dx,1.41+.11*pulse,s.dz+.44*t);
      bell.scale.y=1+.15*pulse;
      bloom.position.set(0,1.67+.19*cos(time*1.6),-.17);
      bloom.rotation.y=time*.16;
      bloom.visible=t>0;bloom.scale.setScalar(t);
    };
  }

  for(const s of sites){
    s.root=group(scene,s.x,shore.height(s.x,s.z),s.z);
    s.root.name=s.name;s.root.visible=false;
    s.reveal=s.stage===2?1:0;
    s.build(s);
  }
  const spark=batch(scene,()=>{
    for(const [x,y,r] of [[0,0,.27],[.26,.2,.115],[-.22,-.13,.075]]){
      for(const sign of [-1,1]){
        face(0xffda64,[x-r*.72,y,0],[x+r*.72,y,0],[x,y+sign*r*.22,0]);
        face(0xfff6b2,[x-r*.18,y,.01],[x+r*.18,y,.01],[x,y+sign*r,.01]);
      }
    }
  },shine);
  spark.visible=false;
  function eligible(){
    return !exploration.mode&&!journal.open&&!cabin.indoors&&!jump&&!voyage&&!aboard()&&!lens&&!targetAnimal&&!boarding&&!swim.returning;
  }
  // Evaluate against current coordinates, even when the HUD runs before update.
  function nearby(){
    if(!eligible())return;
    for(const s of sites){
      if(s.stage===2)continue;
      const x=player.x-s.x,z=player.z-s.z;
      if(s.dive&&!swim.down){
        if(swim.active&&x*x+z*z<36)return s;
      }else if(Math.hypot(x-s.dx,z-s.dz)<2.35)return s;
    }
  }
  function interact(){
    const s=nearby();
    if(!s)return;
    if(s.dive&&!swim.down)return toggleDive();
    stop();
    record(s,2);
    toast(`${s.find} · Notes saved at the Guides stall`);
  }
  function update(dt){
    spark.visible=false;
    for(const s of sites){
      const d=Math.hypot(player.x-s.x,player.z-s.z);
      s.root.visible=d<63;
      if(!s.root.visible)continue;
      if(s.stage===2)s.reveal=Math.min(1,s.reveal+dt*1.24);
      s.cutaway?.(d);
      s.animate(smooth(0,1,s.reveal));
      if(d>10||s.dive&&!swim.down||!eligible())continue;
      if(!s.stage&&d<3.84){
        record(s,1);
        toast(`${s.name} · ${s.hint}`);
      }
      if(s.stage===2)continue;
      spark.visible=true;
      spark.position.set(s.x+s.dx,s.root.position.y+(s.sparkHeight??(s.dive?2.18:2.04))+.1*sin(time*3),s.z+s.dz);
      spark.quaternion.copy(camera.quaternion);
      spark.scale.setScalar(.87+.23*sin(time*4.5));
    }
  }
  return {sites,update,interact,blocked,get prompt(){
    const s=nearby();
    if(!s)return '';
    return s.dive&&!swim.down?(s.id==='wreck'?'Dive to wreck':'Dive to vault'):s.action;
  }};
}
