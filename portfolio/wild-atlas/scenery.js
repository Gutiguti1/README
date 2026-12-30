function addIslandScenery({regions,shore,rand,instance,clear,rock,tuft,blade,pick,stones,plantTree}){
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  const joint=new THREE.CylinderGeometry(.84,1,1,7);
  const basalt=new THREE.CylinderGeometry(1,1,1,6);
  const bud=new THREE.IcosahedronGeometry(1);
  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
  const rotation=new THREE.Euler(),q=new THREE.Quaternion();
  function branch(a,b,r,color){
    const [x,y,z]=a;
    axis.set(b[0]-x,b[1]-y,b[2]-z);
    const length=axis.length();
    rotation.setFromQuaternion(q.setFromUnitVectors(up,axis.normalize()));
    instance(joint,color,(x+b[0])/2,(y+b[1])/2,(z+b[2])/2,r,length+r*.45,r,
      rotation.x,rotation.y,rotation.z);
  }

  // Fold each blade along a midrib. The palm leaf droops and has split edges;
  // the kelp ribbon curls upward and is visible from either side of the bed.
  function leafGeometry(palm){
    const points=[],indices=[],steps=palm?12:7;
    for(let i=0;i<=steps;i++){
      const t=i/steps, w=(.02+sin(Math.PI*t))*(palm&&i%2?.57:1);
      const x=palm?0:.32*sin(7*t),y=palm?t*(2.2-3.1*t):t;
      const z=palm?t:t*t+.12*sin(t*5);
      points.push(x-w,y,z,x,y+.09*w,z-.07*w,x+w,y,z);
      if(!i)continue;
      for(let k=3*i-3;k<3*i-1;k++)
        indices.push(k,k+3,k+1,k+1,k+3,k+4,k+1,k+3,k,k+4,k+3,k+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setIndex(indices);
    // Separate front and back vertices so their normals don't cancel.
    const folded=geo.toNonIndexed();
    folded.computeVertexNormals();
    return folded;
  }
  const palmLeaf=leafGeometry(true),ribbon=leafGeometry(false);

  // A broken fan of hexagonal lava columns, with a coppery seam below
  // the weathered tops. Stagger the rows to share edges.
  function columns(x,z,size){
    const r=.55*size;
    for(let j=-2;j<=2;j++)for(let i=-3;i<=3;i++){
      const u=x+Math.sqrt(3)*r*(i+(j&1)*.5),v=z+j*1.5*r;
      const d=Math.hypot(i*.28+j*.09,j*.41);
      if(d>1.1||!clear(u,v,r))continue;
      const y=shore.height(u,v)-.3;
      const h=.4+size*(.34+3.5*Math.max(0,1-d)**1.4+.58*rand());
      instance(basalt,pick([0x302c39,0x393745,0x443b44,0x272938]),u,y+h/2,v,r,h,r);
      if(rand()<.32)instance(basalt,0xab5036,u,y+h-.13,v,r*1.01,.055,r*1.01);
      instance(basalt,pick([0x645960,0x555462,0x766168]),u,y+h,v,r*.99,.08,r*.99);
    }
  }
  function kelp(x,z,s){
    for(let i=0;i<4;i++){
      const a=i*2.4,u=x+.45*sin(a)*s,v=z+.45*cos(a)*s,y=shore.height(u,v);
      const h=(1.1+rand()*1.45)*s;
      const tip=[u+.23*s,y+h,v+.13*s];
      branch([u,y-.09,v],tip,.034*s,0x735c2b);
      for(let k=0;k<5;k++){
        const t=.26+k*.18,b=a+k*2.4;
        instance(ribbon,pick([0x38784f,0x7f9c36,0x427e33,0xb5ac3e]),
          u+.23*s*t,y+h*t,v+.13*s*t,.16*s,.82*s,(.56+rand()*.59)*s,0,b);
      }
      instance(bud,0xdca642,...tip,.11*s,.16*s,.11*s);
    }
  }
  function fir(x,z,s){
    const y=shore.height(x,z);
    branch([x,y-.2,z],[x,y+3.7*s,z],.19*s,0x704835);
    for(let i=0;i<4;i++){
      const w=(1.26-i*.22)*s;
      instance(blade,[0x184839,0x225f49,0x347757,0x529259][i],
        x,y+(1.72+i*.82)*s,z,w,2.15*s,w,0,i*.72);
    }
  }
  function arch(x,z){
    // Keep the floor and approach open. Only the stepped outer buttresses
    // use terrain colliders: a collider overhead would lift the player.
    const y=Math.max(.2,shore.height(x,z));
    const shale=[0x594959,0x716071,0x867380,0x675972];
    for(const side of [-1,1]){
      for(const [dx,dz,r] of [[5.7,1.1,.84],[4.7,.4,1.3],[3.55,-.6,1.72],
        [3.7,-2.9,1.91],[5.15,-3.3,1.28],[4.3,2.1,.69]]){
        rock(x+side*dx,z+dz,r);
      }
      for(const {dx,dz} of moonPillars){
        const u=x+side*dx,v=z+dz;
        const foot=shore.height(u,v)-.48,h=y+2.22-foot;
        instance(basalt,pick(shale),u,foot+h/2,v,1.35,h,1.58,0,.15*side);
        instance(gem,pick(shale),u,y+2.2,v,1.5,1.23,1.63,0,rand(),side*.24);
      }
    }
    for(let i=-4;i<=4;i++){
      const a=i*.32,u=x+3.06*sin(a),v=z-.28+.21*cos(i*3);
      const top=y+1.48+2.54*cos(a);
      instance(gem,pick(shale),u,top,v,1.28,1.07,1.76,.08,0,-a);
      instance(gem,0x45394f,u,top-.36,v-.93,1.25,.94,1.6,0,0,-a);
      if(i%2===0)instance(gem,0x779350,u,top+.78,v,.9,.34,1.02,0,.22,-a*.6);
    }
    // Pale mineral teeth pick out the shadowed inner rim.
    for(const i of [-3,-2,1,2,3]){
      instance(blade,0xc4aba0,x+i*.54,y+2.99-.07*i*i,z+.22,.21,.52+rand()*.48,.21,Math.PI);
    }
  }
  function palm(x,z,s){
    const y=shore.height(x,z),a=tau*rand();
    const trunk=t=>[x+1.06*s*t*t*sin(a),y+s*(4.2*t-.1),z+1.06*s*t*t*cos(a)];
    for(let i=0;i<9;i++)
      branch(trunk(i/9),trunk((i+1)/9),(.23-.01*i)*s,i%2?0x986037:0xb37b45);
    const [u,h,v]=trunk(1);
    for(let i=0;i<11;i++){
      const b=a+i*2.4;
      instance(palmLeaf,pick([0x24845a,0x54a23d,0x84bb38,0x369842]),
        u,h,v,.54*s,1.35*s,(1.8+rand()*.65)*s,i%2?-.46:.16,b,0);
      if(i<3)instance(bud,0xaf6326,u+.23*s*sin(b),h-.16*s,v+.23*s*cos(b),.2*s,.24*s,.2*s);
    }
    tuft(x,z,1.34*s);
  }
  function fan(x,z,s){
    const y=shore.height(x,z),a=rand()*Math.PI;
    const color=pick([0xec5946,0xff9561,0xc65796,0x9061c4]);
    const point=(d,h)=>[x+s*d*cos(a),y+s*h,z+s*d*sin(a)];
    const base=point(0,.22);
    branch(point(0,-.1),base,.145*s,color);
    for(let i=-2;i<=2;i++){
      const h=.77-.065*i*i+.16*rand(),elbow=point(.33*i,h);
      branch(base,elbow,.086*s,color);
      for(const side of [-1,1]){
        const end=point(.38*i+side*.106,h+.18+rand()*.26);
        branch(elbow,end,.061*s,color);
        instance(bud,0xffdfac,...end,.069*s,.078*s,.069*s);
      }
    }
  }
  function mangrove(x,z,s){
    const y=shore.height(x,z),knee=[x,y+s*1.29,z],fork=[x+.24*s,y+s*2.35,z-.18*s];
    branch(knee,fork,.32*s,0x784633);
    for(let i=0;i<7;i++){
      const a=i*tau/7+rand()*.35,dx=s*sin(a),dz=s*cos(a);
      const bend=[x+.92*dx,y+(.72+rand()*.52)*s,z+.92*dz];
      const u=x+1.42*dx,v=z+1.42*dz;
      branch(knee,bend,.155*s,0x854634);
      branch(bend,[u,shore.height(u,v)-.15,v],.123*s,0x65352d);
      if(i%2)continue;
      const crown=[x+dx,y+(2.68+rand()*.98)*s,z+dz];
      branch(fork,crown,.18*s,0x6d4031);
      instance(gem,pick([0x226748,0x377636,0x408041]),...crown,1.52*s,.99*s,1.32*s,0,a);
      instance(gem,pick([0x75a337,0x94b640,0x62a94c]),crown[0],crown[1]+.51*s,crown[2],
        1.22*s,.73*s,1.17*s,0,a+.37);
    }
  }

  for(const region of regions){
    const {id,x:cx,z:cz}=region;
    const palette={
      basalt:[0x282835,0x514453,0x974c39],kelp:[0x46594d,0x877443,0x3c4140],
      caves:[0x50435c,0xa89cab,...stones],coral:[0xffc9a9,0xffecd6,0xcb9861],
      mangrove:[0x764337,0x503e34,0xa39759]
    }[id];
    if(!palette)continue;
    const width=cx<0?23:32;
    function space(x,z,r){
      return Math.abs(x-cx)+r<=width&&Math.abs(z-cz)+r<=28&&
        Math.hypot(Math.abs(x)-84,z-22)>6+r&&clear(x,z,r);
    }
    // Find a suitable patch near each landmark, checking both its footprint
    // and the area behind its crown in the fixed, south-facing camera view.
    function place(make,anchors,r,min,max,height){
      for(const [dx,dz,s] of anchors){
        for(let i=0;i<45;i++){
          const a=i*2.4,d=Math.sqrt(i)*1.16;
          const x=cx+dx+sin(a)*d,z=cz+dz+cos(a)*d,y=shore.height(x,z);
          if(y<min||y>max||!space(x,z,r*s)||!clear(x,z-height*s,r*s))continue;
          const radius=make===fir?1.05:make===palm?.37:make===mangrove?1.48:0;
          if(radius)plantTree(x,z,radius*s,()=>make(x,z,s));
          else make(x,z,s);
          break;
        }
      }
    }
    if(id==='basalt'){
      place(columns,[[-12,-13,1.22],[3,-7,1.42],[15,6,.9],[-10,9,1],[-2,20,.66],[14,-18,.76]],3.7,-.78,4,2);
    }else if(id==='kelp'){
      place(fir,[[-17,-14,1],[-14,-15,1.3],[-12,-13,.76],[11,-7,.9],[14,-8,1.22],
        [17,-7,.85],[-11,8,.87],[-8,7,1.07],[7,16,.94]],1.6,.2,4,4.2);
      place(kelp,[[-17,-4,.92],[-9,-8,1.1],[3,-15,.86],[15,-16,1.12],[-4,5,.86],
        [7,3,1.1],[16,8,.88],[-15,17,.96],[-3,19,1.08],[12,22,.94]],1.9,-1.55,-.14,1.6);
    }else if(id==='caves'){
      arch(cx,cz);
      place(columns,[[-13,-14,.91],[13,-9,.83],[14,14,.74],[-14,11,.67]],3.7,-.74,4,2);
    }else if(id==='coral'){
      place(palm,[[-21,-9,1.12],[-17,-7,.78],[-9,10,.95],[4,-10,1.24],[8,-11,.84],
        [17,7,1],[21,9,.82],[-17,18,.85],[23,-14,1.1]],3.6,.16,4,4.4);
      place(fan,Array.from({length:36},()=>[rand()*55-27.5,rand()*46-23,.58+rand()*.69]),1,-1.02,-.16,.62);
    }else{
      place(mangrove,[[-24,-12,1.08],[-19,-10,.8],[-11,-17,1.2],[2,-13,1.08],
        [8,-15,.83],[19,-6,1.26],[24,-3,.88],[-16,3,1.15],[-10,6,.87],[6,4,.98],
        [12,7,.82],[-23,16,.94],[1,16,1.14],[20,17,1.09]],2.75,-.48,.52,3.5);
    }
    for(let i=0;i<140;i++){
      const x=cx+(2*rand()-1)*(width-1),z=cz+rand()*50-25,y=shore.height(x,z);
      if(y<-.86||!space(x,z,.64)||(id==='caves'&&Math.abs(x-cx)<3&&Math.abs(z-cz)<9))continue;
      if(i%5===0&&id!=='coral')rock(x,z,.33+rand()*.45);
      else if(i%3===0&&id!=='basalt')tuft(x,z,.49+rand()*.72,y<.12);
      for(let j=0;j<4;j++){
        const u=x+rand()-.5,v=z+rand()-.5,r=.04+rand()**3*.16;
        instance(bud,pick(palette),u,shore.height(u,v)+r*.08,v,r,r*.57,r*.79,0,rand()*tau);
      }
    }
  }
}

function buildHarbor(scene,docks){
  const box=new THREE.BoxGeometry(),post=new THREE.CylinderGeometry(1,1,1,10);
  const oak=0x88482d,honey=0xcb8246,cream=0xffedc2,red=0xf04329,ink=0x214055,teal=0x168e90;
  const pier=group(),parts=new Map(),dummy=new THREE.Object3D();
  function piece(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!parts.has(geo))parts.set(geo,[]);
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();
    parts.get(geo).push([dummy.matrix.clone(),new THREE.Color(color)]);
  }
  for(let i=0;i<15;i++){
    const z=-4+(i+.5)/3;
    piece(box,[honey,0xd09555,0xbe7441,0xe1a264][i%4],0,.39,z,2.4,.14,.321);
    for(const s of [-1,1])piece(post,ink,s*.91,.462,z,.024,.006,.024);
  }
  for(const s of [-1,1]){
    const x=s*1.16;
    piece(box,oak,x*.8,.22,-1.5,.2,.23,4.98);
    for(const z of [-3.74,-1.5,.75]){
      piece(post,oak,x,-.55,z,.143,3.08,.143);
      piece(post,honey,x,1,z,.151,.052,.151);
      for(let i=0;i<3;i++)piece(post,cream,x,.74+.053*i,z,.16,.045,.16);
    }
    for(let i=0;i<2;i++)for(let j=0;j<6;j++){
      const z=-3.74+i*2.24+(j+.5)*2.24/6,t=(j-2.5)/3;
      piece(post,0xe3b66a,x,.59+.23*t*t,z,.032,.405,.032,Math.PI/2-.4*t);
    }
  }
  piece(post,ink,1.16,1.78,.75,.045,1.82,.045);
  piece(post,honey,1.16,2.71,.75,.085,.09,.085);
  const flag=new THREE.Shape();
  flag.moveTo(0,0);flag.lineTo(1.05,-.12);flag.lineTo(.79,-.32);
  flag.lineTo(1.05,-.59);flag.lineTo(0,-.54);flag.closePath();
  piece(new THREE.ExtrudeGeometry(flag,{depth:.025,bevelEnabled:false}),red,1.16,2.59,.75,1,1,1);
  piece(box,cream,1.39,2.307,.76,.09,.55,.045,0,0,-.04);
  const material=new THREE.MeshStandardMaterial({roughness:.78,flatShading:true});
  for(const [geo,batch] of parts){
    const mesh=new THREE.InstancedMesh(geo,material,batch.length);
    batch.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.castShadow=mesh.receiveShadow=true;
    pier.add(mesh);
  }
  const piers=group(scene);
  for(const {x,z,dir} of docks){
    const dock=pier.clone();
    dock.position.set(x,0,z);dock.rotation.y=dir<0?Math.PI:0;
    piers.add(dock);
  }

  // Loft a single painted hull from keel to gunwale, then turn inward to
  // the footwell. The raised prow faces local +Z; y=0 is the waterline.
  const boat=group(scene),vertices=[],colors=[];
  const side=[[.58,-1.44],[.72,-.94],[.79,-.15],[.75,.61],[.59,1.15],[.32,1.55]];
  const rim=[...side,[0,1.82],...side.slice().reverse().map(([x,z])=>[-x,z])];
  const ring=(scale,y,lift=0)=>rim.map(([x,z])=>[x*scale,y+lift*Math.max(0,z-.44)**2,z*scale]);
  function paint(a,b,c,color){
    vertices.push(...a,...b,...c);
    const rgb=new THREE.Color(color).toArray();
    colors.push(...rgb,...rgb,...rgb);
  }
  let lower=ring(.61,-.28);
  for(const [scale,y,lift,color] of [[.91,.02,0,ink],[.95,.19,.02,teal],
    [.966,.24,.03,cream],[.994,.4,.08,teal],[1,.47,.08,red],[.87,.47,.08,honey],
    [.83,.22,0,oak],[0,.22,0,0xd18c50]]){
    const upper=ring(scale,y,lift);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      paint(lower[i],upper[i],lower[j],color);
      if(scale)paint(upper[i],upper[j],lower[j],color);
    }
    lower=upper;
  }
  const hull=new THREE.BufferGeometry();
  hull.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  hull.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  hull.computeVertexNormals();
  const shell=new THREE.Mesh(hull,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  shell.castShadow=shell.receiveShadow=true;boat.add(shell);
  for(const z of [-.89,.88]){
    shape(boat,box,oak,0,.346,z,1.21,.1,.36);
    shape(boat,box,0xe9af68,0,.412,z,1.26,.055,.36);
  }
  for(const s of [-1,1]){
    limb(boat,cream,[s*.72,.45,.31],[s*.83,.31,.31],.024);
    oval(boat,cream,s*.83,.25,.31,.095,.18,.095);
  }
  // Transom rudder and tiller. Keep the original footprint at the pier.
  shape(boat,box,teal,0,-.09,-1.58,.095,.93,.33).rotation.x=-.18;
  limb(boat,oak,[0,.24,-1.5],[0,.58,-1.48],.058);
  limb(boat,honey,[0,.56,-1.48],[.26,.61,-.54],.044);

  const rig=group(boat,0,0,.82),main=group(rig);
  const mastTop=4.96,boomHeight=2.04;
  shape(rig,post,honey,0,2.59,0,.056,mastTop-.22,.056);
  shape(rig,post,ink,0,.58,0,.086,.38,.086);
  oval(rig,red,0,mastTop,0,.084,.091,.084);
  limb(main,oak,[0,boomHeight,0],[0,boomHeight+.08,-2.26],.043);
  limb(rig,cream,[0,4.39,0],[0,.65,.96],.014);
  const pennant=group(rig,0,4.89,0);
  shape(pennant,new THREE.ShapeGeometry(flag),red,0,0,0,.74,.62,1).material=
    new THREE.MeshStandardMaterial({color:red,side:THREE.DoubleSide});

  // Each panel follows a curved cross section. A second, fuller shape
  // lets the cloth catch the breeze without rebuilding it every frame.
  function sail(parent,jib){
    const points=[],full=[],tints=[];
    const rows=12,cols=8;
    function vertex(i,j,color){
      const u=i/cols,v=j/rows,w=u*(1-v);
      const y=jib?mix(1.48,4.25,v)-.72*w:mix(boomHeight+.05,4.51,v)+.08*w;
      const z=jib?.06*(1-v)+.84*w:-.06-2.1*w;
      const bow=Math.sin(Math.PI*u)*(1-v)*(jib?-.22:.52*smooth(0,.28,v));
      points.push(bow*.52,y,z);
      full.push(bow,y,z);
      tints.push(...color);
    }
    for(let j=0;j<rows;j++){
      const stripe=jib?teal:red;
      const tint=new THREE.Color(j===0||j===9?stripe:j===8&&!jib?0xffb239:0xfff7db).toArray();
      for(let i=0;i<cols;i++){
        vertex(i,j,tint);vertex(i+1,j,tint);vertex(i,j+1,tint);
        if(j+1<rows){
          vertex(i+1,j,tint);vertex(i+1,j+1,tint);vertex(i,j+1,tint);
        }
      }
    }
    const cloth=new THREE.BufferGeometry();
    cloth.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    cloth.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    cloth.morphAttributes.position=[new THREE.Float32BufferAttribute(full,3)];
    const canvas=new THREE.Mesh(cloth,new THREE.MeshStandardMaterial({
      vertexColors:true,side:THREE.DoubleSide,flatShading:true,roughness:1
    }));
    canvas.castShadow=true;
    parent.add(canvas);
    return canvas;
  }
  const mainsail=sail(main,false),jib=sail(rig,true);
  function trimSails(t,speed,photographing){
    // The camera sits immediately behind the mast when taking photos.
    rig.visible=!photographing;
    const breeze=Math.sin(t*1.58+boat.rotation.y);
    main.rotation.y=.76-.23*speed+.065*breeze;
    pennant.rotation.y=.86+.28*speed+.13*Math.sin(t*5.8)+.09*breeze;
    mainsail.morphTargetInfluences[0]=.26+.55*speed+.15*breeze;
    jib.morphTargetInfluences[0]=.4+.4*speed+.14*Math.sin(t*2.6);
  }
  return {boat,piers,trimSails};
}
