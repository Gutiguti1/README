// One GPU particle cloud. Wrap in world space so turning, zooming or
// walking through a flurry doesn't drag the snow along with the screen.
function createSnow(scene){
  const count=10500,rand=randomSource(3646);
  const points=new THREE.BufferGeometry();
  points.setAttribute('position',new THREE.BufferAttribute(Float32Array.from({length:count*3},rand),3));
  points.setAttribute('variation',new THREE.BufferAttribute(Float32Array.from({length:count*3},rand),3));
  const uniforms={elapsed:{value:0},strength:{value:0},gust:{value:new THREE.Vector2()},
    origin:{value:new THREE.Vector3()},pixels:{value:0}};
  const material=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 variation;
      uniform float elapsed,strength,pixels;
      uniform vec3 origin;
      uniform vec2 gust;
      varying float opacity,softness,spin;
      void main(){
        float t=elapsed;
        float size=variation.x;
        float phase=variation.y*6.283185;
        float fall=.85+1.14*size+.52*position.x;
        float sway=t*(.76+position.y*.84)+phase;
        vec3 span=vec3(64.,34.,64.);
        vec3 p=position*span;
        p.y-=fall*t+.13*sin(sway*1.6);
        p.xz+=gust*(.76+.39*position.z)
             +vec2(.38*sin(sway)+.14*sin(2.1*sway),.31*cos(sway*.87+phase));
        vec3 local=mod(p-origin+span*.5,span)-span*.5;
        vec3 edge=1.-smoothstep(span*.39,span*.5,abs(local));
        vec4 mv=viewMatrix*vec4(origin+local,1.);
        float depth=max(.1,-mv.z);
        float diameter=(.046+.096*size*size)*pixels/depth;
        softness=smoothstep(6.,17.,diameter);
        spin=sway*1.43;
        float density=smoothstep(variation.z,variation.z+.085,strength*(1.44-.34*strength));
        opacity=density*edge.x*edge.y*edge.z*smoothstep(1.3,5.,depth)
          *(.69+.25*size+.06*sin(spin))*(1.-.69*softness);
        gl_PointSize=clamp(diameter,2.,22.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float opacity,softness,spin;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p.x*=1.13+.18*sin(spin);
        float d=dot(p,p);
        float core=1.-smoothstep(.09,.65,d);
        float halo=1.-smoothstep(.1,1.,d);
        vec3 tint=mix(vec3(.98,1.,1.),vec3(.54,.75,.96),smoothstep(.08,.65,d));
        gl_FragColor=vec4(tint,opacity*mix(.72*core+.28*halo,halo*halo,softness));
      }`
  });
  const flakes=new THREE.Points(points,material);
  flakes.frustumCulled=false;flakes.visible=false;
  scene.add(flakes);
  return (t,dt,amount)=>{
    flakes.visible=amount>.001;
    if(!flakes.visible)return;
    uniforms.elapsed.value=t;
    uniforms.strength.value=amount;
    uniforms.origin.value.copy(focus);
    uniforms.origin.value.y+=5;
    uniforms.pixels.value=canvas.height*.5*camera.projectionMatrix.elements[5];
    // Integrate wind velocity so a weather change never teleports flakes.
    uniforms.gust.value.x+=dt*(.38+amount*1.28+.83*Math.sin(.66*t)+.43*Math.sin(1.31*t));
    uniforms.gust.value.y+=dt*(.25+.64*Math.cos(.47*t));
  };
}

function createWildEffects(scene,shore){
  const {sin,cos,PI}=Math, tau=2*PI;
  const falls=group(scene,0,1.62,-93.8), vent=group(scene,128,19.5,-155);
  falls.visible=vent.visible=false;
  const clock={value:0}, dusk={value:0};
  const phase=x=>x-Math.floor(x);
  const seed=i=>phase(sin(i*73.61+1.34)*43758.5453);

  // Start in the river with a horizontal tangent, then follow a ballistic
  // arc. Neighbouring streams share vertices even as their speeds differ.
  const curtain=new THREE.PlaneGeometry(6.4,1,96,52);
  const positions=curtain.attributes.position,uvs=curtain.attributes.uv;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),flight=1.368*(1-uvs.getY(i))-.35;
    const v=Math.max(0,flight);
    const bank=(x/3.2)**4;
    const speed=.23*sin(2.7*x)+.1*cos(6.2*x)-.68*bank;
    const lip=.115*sin(2.8*x)+.045*cos(5.6*x);
    const z=-3.75+4.1*flight+speed*v+lip*smooth(-.35,.12,flight);
    positions.setXYZ(i,x,8.42-8.54*v*v,z);
    uvs.setY(i,flight);
  }
  curtain.computeBoundingSphere();
  const water=new THREE.ShaderMaterial({
    uniforms:{clock,dusk,subject:sightline,pattern:{value:shore.patterns}},side:THREE.DoubleSide,
    vertexShader:`
      uniform float clock;
      varying vec2 flow;
      varying vec3 vViewPosition;
      void main(){
        vec3 p=position;
        float v=max(0.,uv.y), phase=uv.y-.758*clock;
        float wave=11.*phase+p.x*2.1+.68*sin(4.*p.x+phase*7.);
        float fold=.065*sin(wave)+.034*sin(19.*phase-5.6*p.x);
        // Surface ripples roll forward into depth folds on the drop.
        p.y+=fold*(1.-smoothstep(-.05,.38,v))*.54;
        p.z+=smoothstep(-.15,.36,uv.y)*(.13*sin(5.3*phase+3.*p.x)+fold);
        p.x+=v*(.065*sin(wave)+.07*sin(5.*phase+1.6*p.x))+.21*v*v*(uv.x-.5);
        flow=vec2(position.x,uv.y);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vViewPosition=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float clock,dusk;
      uniform sampler2D pattern;
      uniform vec3 subject;
      varying vec2 flow;
      varying vec3 vViewPosition;
      ${spillShader}
      void main(){
        ${fadeSightline}
        vec3 c=spillWater(flow.x,flow.y,clock);
        vec3 normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        float angle=abs(dot(normal,normalize(vViewPosition)));
        float face=smoothstep(-.18,.2,flow.y);
        c*=1.+face*(.17*normal.x-.08);
        c=mix(c,vec3(.77,.96,1.),face*(.04+.52*pow(1.-min(1.,angle),3.)));
        c+=vec3(.012,.085,.074)*dusk*face;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  falls.add(new THREE.Mesh(curtain,water));

  const pose=new THREE.Object3D(), tint=new THREE.Color();
  function batch(parent,geometry,material,count){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The parent is range-culled; moving instances have no fixed local bounds.
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  }
  function put(mesh,i,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  const stone=batch(falls,gem,new THREE.MeshStandardMaterial({roughness:.37}),12);
  stone.material.onBeforeCompile=fadeForeground;
  for(let i=0;i<stone.count;i++){
    const s=i%2?1:-1,k=i>>1;
    const x=[3.55,3.44,3.57,3.72,3.25,2.99][k],y=[7.6,5.6,3.8,1.3,.34,.07][k];
    put(stone,i,s*(x+.12*seed(i)),y,-3.2+.77*k+.22*seed(i+4),
      .64+.28*seed(i+2),k<4?1.21+seed(i):.38+.45*seed(i),.82,.25,3*seed(i),s*.24);
    stone.setColorAt(i,tint.setHex([0x4a6261,0x374e54,0x526762,0x405757][i%4]));
  }

  // Soft view-facing mist and ember halos, without texture downloads.
  function haze(parent,count,color,opacity,hot=false){
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      blending:hot?THREE.AdditiveBlending:THREE.NormalBlending,
      uniforms:{tint:{value:new THREE.Color(color)},opacity:{value:opacity}},
      vertexShader:`
        varying vec2 st;
        void main(){
          st=uv*2.-1.;
          vec4 center=modelViewMatrix*instanceMatrix[3];
          center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float opacity;
        varying vec2 st;
        void main(){
          float f=max(0.,1.-dot(st,st));
          gl_FragColor=vec4(tint,opacity*f*f);
          #include <colorspace_fragment>
        }`
    });
    const mesh=batch(parent,new THREE.PlaneGeometry(2,2),material,count);
    mesh.renderOrder=3;
    return mesh;
  }
  const froth=haze(falls,46,0xe0ffff,.41);
  const spindrift=104;
  const spray=batch(falls,new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({color:0xe5ffff,transparent:true,opacity:.79,depthWrite:false}),spindrift+156);
  const mist=haze(falls,19,0xc4f8ff,.21);
  function cascade(t){
    clock.value=t;
    for(let i=0;i<froth.count;i++){
      const u=phase(t*(.8+.6*seed(i+5))+seed(i+11));
      const r=sin(PI*u)*(.42+.39*seed(i+1));
      put(froth,i,5.15*(seed(i+19)-.5)+.31*u*cos(i),.13+.43*sin(PI*u),
        .29+u*(.59+.47*seed(i+7)),r,r*.76,1);
    }
    // Fine droplets leave the faster folds, then follow their own arc
    // just ahead of the main sheet. Their long axes follow the velocity.
    for(let i=0;i<spindrift;i++){
      const v=phase(t*.758+seed(i+12)),x=5.89*(seed(i+6)-.5);
      const forward=4.32+.23*sin(2.7*x)+.68*seed(i+4)-.68*(x/3.2)**4;
      const r=(.008+.016*seed(i+13))*smooth(.08,.4,v);
      put(spray,i,x+v*(seed(i+3)-.5)*.43,8.42-8.54*v*v,-3.75+forward*v,
        r,r*(1+3.4*v),r,-Math.atan2(forward,17.08*v),0,0);
    }
    for(let i=spindrift;i<spray.count;i++){
      const h=.16+1.46*seed(i+7)**3, a=tau*seed(i+4);
      const u=phase(t/Math.sqrt(8*h/9.81)+seed(i));
      const r=(.014+.033*seed(i+12))*(1-.45*u);
      put(spray,i,5.55*(seed(i+8)-.5)+u*cos(a)*.87,4*h*u*(1-u),
        .27+u*(.37+1.37*Math.abs(sin(a))),r,r*(1.1+1.6*Math.abs(1-2*u)),r,
        .44*(1-2*u),0,-.36*cos(a)*(1-2*u));
    }
    for(let i=0;i<mist.count;i++){
      const u=phase(.43*t+seed(i)),r=sin(PI*u)*(.69+seed(i+3));
      put(mist,i,5.9*(seed(i+9)-.5)+.48*u,.21+u*(1.2+seed(i+1)),
        .55+.79*u,r,r*.81,1);
    }
    for(const mesh of [froth,spray,mist])mesh.instanceMatrix.needsUpdate=true;
  }

  // Each billow rolls outward in the updraft, glowing from below near the
  // vent and fading to cooler ash as the wind takes it over the north rim.
  const smoke=batch(vent,gem,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{dusk},
    vertexShader:`
      varying vec3 shade;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float height=p.y;
        float light=.66+.32*dot(n,vec3(-.51,.81,.29));
        float heat=1.-smoothstep(.3,5.5,height+.85*n.y);
        shade=vec3(light,heat,height);
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 shade;
      uniform float dusk;
      void main(){
        vec3 ash=mix(vec3(.09,.073,.095),vec3(.52,.49,.54),smoothstep(2.,15.,shade.z));
        vec3 c=ash*shade.x+vec3(1.,.144,.022)*shade.y*(.52+dusk);
        gl_FragColor=vec4(c,.54*(1.-smoothstep(7.,15.,shade.z)));
        #include <colorspace_fragment>
      }`
  }),22);
  const sparks=batch(vent,new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial(),84);
  const lava=batch(vent,gem,new THREE.MeshBasicMaterial(),54);
  const halos=haze(vent,sparks.count+10,0xff5711,.59,true);
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,tint.setHex(i%3?0xff9135:0xffed83));
  const trail=[0xffdf5a,0xff8a19,0xf63b0a,0xb52e16,0x84251d,0x60232a].map(hex=>new THREE.Color(hex));
  function eruption(t){
    const cycle=Math.floor(t/5.8),age=t-cycle*5.8;
    const pulse=Math.exp(-3*(age-.65)**2);
    for(let i=0;i<smoke.count;i++){
      const u=phase(t*.125+i/smoke.count),a=i*2.4+u*3;
      const width=(.4+1.14*seed(i)+.9*u),r=(.79+1.69*u+.58*seed(i+2))*Math.min(1,10*u);
      put(smoke,i,5*u*u+width*cos(a)+.54*sin(5*u+t*.63),15*u,
        -1.25-3*u+width*sin(a),r,r*.86,r,t*.31+i,a,-t*.18);
    }
    for(let i=0;i<sparks.count;i++){
      const u=phase(t*(.29+.32*seed(i+1))+seed(i)),a=i*2.4+u*1.9;
      const w=.68+seed(i+2)*1.5+2.6*u;
      const x=cos(a)*w+2*u*u,y=u*(4.5+7.8*seed(i+7)),z=sin(a)*w-u;
      const r=(.039+.068*seed(i+5))*sin(PI*u)**.56*(.86+.14*sin(12*t+i));
      put(sparks,i,x,y,z,r,1.86*r,r,.15,a,.28*sin(a));
      put(halos,i,x,y,z,r*4,r*4,1);
    }
    lava.count=0;
    for(let i=0;i<9;i++){
      const key=cycle*19+i,a=2.4*key,life=1.43+.94*seed(key+11);
      const u=(age-.61*seed(key))/life,dist=1.4+2.1*seed(key+4);
      const h=1.35*life*life,r=.102+.159*seed(key+3);
      for(let j=0;j<trail.length;j++){
        const p=u-j*.019;
        if(p<=0||p>=1)continue;
        const s=r*(1-.132*j);
        put(lava,lava.count,cos(a)*dist*p,4*h*p*(1-p),sin(a)*dist*p,
          s,s*(1+Math.abs(1-2*p)),s,a,0,p*PI);
        lava.setColorAt(lava.count++,trail[j]);
      }
      const v=Math.max(0,Math.min(1,u)),glow=u>0&&u<1?r*4:0;
      put(halos,sparks.count+i,cos(a)*dist*v,4*h*v*(1-v),sin(a)*dist*v,glow,glow,1);
    }
    const fire=3.9+.24*sin(t*7)+.13*sin(t*13)+1.22*pulse;
    put(halos,halos.count-1,0,.81,0,fire,fire*.76,1);
    if(lava.count)lava.instanceColor.needsUpdate=true;
    for(const mesh of [smoke,sparks,lava,halos])mesh.instanceMatrix.needsUpdate=true;
  }

  return (time,player,night=0)=>{
    falls.visible=player.x**2+(player.z+96)**2<=2500;
    vent.visible=(player.x-128)**2+(player.z+155)**2<=2500;
    dusk.value=+night;
    if(falls.visible)cascade(time);
    if(vent.visible)eruption(time);
  };
}
