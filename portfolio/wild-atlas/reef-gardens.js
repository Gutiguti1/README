// The cabin nursery and transplanted colonies use the native reef shapes.
const reefShapes={patches:[]};
function plantReefs({reefs,shore,instance,clear}){
  const rand=randomSource(72813),pick=a=>a[Math.floor(rand()*a.length)];
  const tau=2*Math.PI,{sin,cos}=Math;
  const stone=new THREE.IcosahedronGeometry(1);

  // Bake the small details into shared meshes. Vertex tints multiply each
  // colony's color, from the shadowed foot to the sunlit growing edges.
  function sculpt(draw){
    const vertices=[],colors=[];
    function face(a,b,c){
      for(const [x,y,z,k] of [a,b,c]){
        vertices.push(x,y,z);
        colors.push(k,k*k**.16,.14*k+.86*k*k);
      }
    }
    function join(a,b){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        if(a[i]!==a[j])face(a[i],a[j],b[i]);
        if(b[i]!==b[j])face(b[i],a[j],b[j]);
      }
    }
    draw(join,face);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    return geo;
  }
  // Revolve a profile, turning back inside the lip for a hollow sponge.
  function coral(n,profile,warp){
    return sculpt(join=>{
      let last;
      for(const [r,y,k] of profile){
        const ring=r?Array.from({length:n},(_,i)=>warp(tau*i/n,r,y,k,i)):
          Array(n).fill([0,y,0,k]);
        if(last)join(last,ring);
        last=ring;
      }
    });
  }
  const vase=coral(8,[[.48,-.13,.45],[.96,.59,.88],[.8,.87,1],[1,1,1.6],
    [.68,1,1.45],[.52,.76,.15],[0,.57,.04]],(a,r,y,k)=>
    [r*sin(a)+.67*y*y,y,r*cos(a),k]);
  const plate=coral(10,[[.15,-.18,.4],[.21,.62,.62],[1,.91,1.3],[1,.96,1.65],
    [.88,.94,1.1],[0,.87,.68]],(a,r,y,k)=>{
    const w=r*(.92+.08*sin(3*a+.5));
    return [w*sin(a),y+.04*r*cos(3*a),w*cos(a),k];
  });
  const dome=coral(14,[[.88,-.22,.5],[1,.31,.84],[.71,.78,1],[0,1,1.2]],
    (a,r,y,k,i)=>{
      const w=i%2?r:.86*r;
      return [w*sin(a+.36*y),y,w*cos(a+.36*y),i%2?k:k*.54];
    });

  // Forked antlers grow in the round. The gorgonian forks instead spread
  // in a rippled plane, with windows of open water between the fingers.
  function branches(flat){
    return sculpt(join=>{
      function twig(points){
        let last;
        for(const [x,y,z,r] of points){
          const k=r?.53+.65*y:1.95;
          const ring=r?[0,tau/3,2*tau/3].map(a=>[x+r*sin(a),y,z+r*cos(a),k]):
            Array(3).fill([x,y,z,k]);
          if(last)join(last,ring);
          last=ring;
        }
      }
      const root=[0,.19,0,flat?.073:.13];
      twig([[0,-.13,0,.16],root]);
      for(let i=0;i<7;i++){
        const t=(i-3)/3,a=i*2.4;
        const x=flat?t:.72*sin(a),z=flat?.13*sin(6*t):.72*cos(a);
        const h=flat?1-.32*t*t:.79+.21*rand();
        const r=flat?.037:.076;
        const fork=[.7*x,.53*h,.7*z,r];
        twig([root,fork,[x,.86*h,z,r*.78],[x,h,z,0]]);
        for(const side of [-1,1]){
          const u=x*.84+side*(flat?.118:.19*cos(a)),v=z*.84-side*(flat?.05:.19*sin(a));
          twig([fork,[u,.75*h,v,r*.68],[u+.04,.93*h,v,0]]);
        }
      }
    });
  }
  const fan=branches(true),stag=branches(false);
  Object.assign(reefShapes,{fan,stag,plate,dome});
  const ribbon=sculpt(join=>{
    let last;
    for(const [y,w] of [[-.13,.42],[.34,1],[.73,.81],[1,0]]){
      const x=.46*sin(y*7),z=y*y+.12*sin(6*y),k=.42+.86*y;
      const edge=w?[[x-w,y,z,k],[x+w,y,z+.18,k]]:Array(2).fill([x,y,z,k]);
      if(last)join(last,edge);
      last=edge;
    }
  });

  const rock=[0x546978,0x746078,0x897477,0x436c69,0x695e72];
  const greens=[0x3ba37d,0x76b949,0x2d9676,0xb4c94b];
  const gardens={
    lagoon:{mix:[stag,stag,plate,dome,vase,fan],colors:[0xff6869,0xff9761,0xe472ba,0x9965ed,0x51dcc6]},
    garden:{mix:[plate,plate,stag,dome,dome,fan,vase],colors:[0xffb642,0xf2744c,0xff9382,0xb3d94e,0x41ceae]},
    shelf:{mix:[fan,fan,fan,vase,plate,stag,dome],colors:[0xef4870,0xf47d47,0xc764df,0x9884ed,0xffba55]}
  };
  for(const reef of reefs){
    const {x:cx,z:cz,rx,rz,theme}=reef,{mix,colors}=gardens[theme];
    const patches=[];
    function space(x,z,r){
      if(z-r<-6&&Math.abs(x-9)<1.9+r||z+r>4&&Math.abs(x+84)<1.9+r)return false;
      if(((x-cx)/rx)**2+((z-cz)/rz)**2>1)return false;
      // A meandering sandy channel between the two banks.
      return Math.abs(z-cz-1.18*sin(.38*(x-cx)))>.65+r&&clear(x,z,r);
    }
    function grow(kind,color,x,z,size){
      const y=shore.height(x,z);
      if(y>-.88)return;
      const s=Math.min(size,(-.55-y)/(kind===fan?1.6:kind===stag?1.28:1));
      if(!space(x,z,s))return;
      const a=tau*rand();
      // Satellite growths follow the local slope, even on a steep shelf.
      function offset(geo,b,r,w,h,d){
        const u=x+r*sin(b),v=z+r*cos(b),bed=shore.height(u,v);
        if(bed<=-.88)instance(geo,color,u,bed,v,w,Math.min(h,-.55-bed),d,0,b+1.57);
      }
      instance(stone,pick(rock),x,y,z,.74*s,.31*s,.59*s,0,a);
      if(kind===plate){
        for(let i=0;i<3;i++){
          const b=a+2.4*i,w=s*(.78-.13*i);
          offset(plate,b,.21*s,w,s*(.48+.26*i),w*.87);
        }
      }else if(kind===vase){
        for(let i=0;i<4;i++){
          const b=a+i*2.4,d=.25*Math.sqrt(i)*s,w=(.12+.09*rand())*s;
          offset(vase,b,d,w,s*(1-.14*i),w);
        }
      }else if(kind===dome){
        instance(dome,color,x,y,z,.78*s,.82*s,.73*s,0,a);
        for(let i=0;i<3;i++)offset(stone,a+2.4*i,.62*s,.36*s,.46*s,.32*s);
      }else if(kind===fan){
        instance(fan,color,x,y,z,.96*s,1.6*s,.79*s,0,(rand()-.5)*1.9);
      }else{
        instance(stag,color,x,y,z,s,1.28*s,s,0,a);
      }
    }
    for(let n=0;n<320&&patches.length<20;n++){
      const x=cx+(rand()*2-1)*rx,z=cz+(rand()*2-1)*rz,s=.79+.79*rand();
      if(!space(x,z,.76*s)||shore.height(x,z)>-1.14||
        patches.some(p=>Math.hypot(x-p.x,z-p.z)<1.23*(s+p.s)))continue;
      patches.push({x,z,s});
      reefShapes.patches.push({x,z,s});
      const main=pick(mix),color=pick(colors),accent=pick(colors);
      grow(main,color,x,z,s);
      for(let i=0;i<15;i++){
        const a=2.4*i+n,d=s*(.76+.083*i),u=x+d*sin(a),v=z+d*cos(a);
        if(i<5){
          grow(i%3?pick(mix):main,i%3?accent:color,u,v,s*(.35+.42*rand()));
          continue;
        }
        const y=shore.height(u,v),w=.14+rand()**2*.46;
        if(y>-.88||!space(u,v,w+.09))continue;
        if(i%2){
          const h=Math.min(-.55-y,s*(.28+rand()*(theme==='shelf'?1.36:.79)));
          for(let j=0;j<6;j++){
            instance(ribbon,pick(greens),u,y,v,.04+.055*rand(),h*(1-.11*j),w,0,a+2.4*j);
          }
        }else if(i===14&&rand()<.48){
          instance(dome,0xffd6af,u,y,v,.21,.105,.16,0,a);
        }else{
          instance(stone,pick(rock),u,y,v,w,.54*w,.81*w,0,a);
          instance(stone,pick([accent,0x78904d,0xb76078]),u,y+.32*w,v,.78*w,.3*w,.67*w,0,a);
        }
      }
    }
  }
}
