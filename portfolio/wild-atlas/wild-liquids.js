// One flow coordinate on both sides of the lip. Flight is negative in the
// approach channel, zero at the ledge, and one at the plunge pool.
const spillShader=`
  float streamNoise(vec2 uv){return texture2D(pattern,uv/512.).r;}
  vec3 spillWater(float x,float flight,float time){
    float v=max(0.,flight);
    float age=flight-time*.758;
    float air=smoothstep(.04,.92,v);
    float meander=streamNoise(vec2(1.24*x,3.6*age))-.5;
    vec2 uv=vec2(x+.19*meander+.038*sin(10.*age+2.*x),age+.024*meander);
    float fold=streamNoise(uv*vec2(2.6,4.3));
    float ribbon=streamNoise(uv*vec2(8.4,8.)+fold*.68);
    float fine=streamNoise(uv*vec2(24.,16.)+.84*ribbon);
    float fleck=streamNoise(uv*vec2(38.,45.)+vec2(.7*fine,-.8*time));
    float cells=texture2D(pattern,uv*vec2(.52,.66)+.045*fold).b;
    float crest=smoothstep(-.35,.05,flight+.048*meander);
    float turbulence=.35*fold+.34*ribbon+.19*fine+.12*fleck;
    float lane=.5+.5*sin(4.1*x+.75*sin(2.3*x)+1.6*meander);
    float trough=clamp(.24+.5*turbulence+.18*lane+.18*meander,0.,1.);
    vec3 river=mix(vec3(.012,.235,.31),vec3(.11,.59,.57),turbulence);
    vec3 sheet=mix(vec3(.002,.085,.16),vec3(.046,.52,.59),trough);
    vec3 water=mix(river,sheet,crest);
    // Texture marks are carried by the water, not painted in vertical
    // stripes. Air entrainment grows down the drop, in uneven plumes.
    float plume=smoothstep(.68,1.05,v+.16*meander+.09*(lane-.5));
    float foam=.49*ribbon+.22*fine+.14*fleck+.15*cells;
    // The bottom of the curtain breaks into turbulent packets instead of
    // stretching each bright streak all the way to the pool.
    float boil=streamNoise(uv*vec2(9.,33.)+vec2(fine,.52*ribbon));
    foam=mix(foam,.43*boil+.32*fleck+.25*cells,air*.49);
    float white=smoothstep(.61,.85,foam+.064*crest+.08*air+.15*plume-.078*lane);
    water=mix(water,vec3(.39,.79,.87),.14*cells+.2*air+.31*plume);
    water=mix(water,vec3(.87,.985,1.),clamp(.86*white+.21*plume,0.,1.));
    float glint=smoothstep(.75,.94,.49*fine+.29*cells+.22*fleck);
    return water+vec3(.71,.88,.91)*glint;
  }`;

// Included in the ocean pass. Reconstruct the actual submerged terrain,
// explorer and wildlife instead of covering them with opaque pond meshes.
const freshwaterShader=`
  ${spillShader}
  vec3 freshwater(vec3 bed,vec3 color,float t){
    // Match the local water tables in wildWater(). Keep the two reaches
    // separate so a view from below the cliff can't flood the falls.
    bool eastern=bed.x>35. && bed.x<158. && bed.z< -68. && bed.z>(bed.x<96. ? -188. : -125.);
    bool oasis=abs(bed.x+118.)<8. && abs(bed.z+141.)<7.;
    bool spring=bed.z< -113. && length((bed.xz+vec2(.5,122.))*vec2(.8,1.))<8.5;
    bool stream=spring||(abs(bed.x)<12. && bed.z>-121. && bed.z< -56.);
    bool upper=stream && bed.z< -96. && bed.y>8.;
    if(!(eastern||oasis||stream))return color;
    float level=eastern?${reedLevel}:oasis?3.35:upper?${fernSpring.level}:1.62*(1.-smoothstep(-77.,-64.,bed.z));
    if(stream&&bed.z>=-64.)level=(sea(bed.xz).r-.4)*smoothstep(-64.,-56.,bed.z);
    float depth=level-bed.y;
    if(depth<-.09||eye.y<level)return color;
    vec2 slope=(eye.xz-bed.xz)/max(.01,eye.y-bed.y);
    vec2 p=bed.xz+depth*slope;
    float impact=0.,lip=0.,mask=1.;
    vec2 drift=vec2(.09,.055);
    // Follow both channels south, then east into the reed beds. Cool
    // headwaters turn green gradually, even across biome boundaries.
    float marsh=eastern?smoothstep(97.,132.,p.x):0.;
    vec3 shallow=mix(vec3(.032,.59,.54),vec3(.105,.42,.29),marsh);
    vec3 deep=mix(vec3(.004,.18,.29),vec3(.018,.155,.155),marsh);
    float distant=0.;
    vec3 lake=color;
    if(eastern){
      // From the balloon, skip subpixel wave, caustic and ripple samples.
      vec3 ray=eye-bed;
      distant=smoothstep(2304.,4096.,dot(ray,ray));
      if(distant>0.){
        vec3 tint=mix(shallow,deep,smoothstep(.05,1.16,depth));
        lake=mix(color,tint+vec3(.045,.08,.09),smoothstep(0.,.34,depth));
        if(distant>=1.)return lake;
      }
      float arms=smoothstep(-159.,-148.,p.y)*(1.-smoothstep(-118.,-105.,p.y));
      float run=smoothstep(64.,80.,p.x)*(1.-smoothstep(100.,119.,p.x));
      drift+=vec2(.29*cos(.15*(p.y+166.)+(p.x<63. ? 1.52 : -.38)),.36)*arms;
      drift+=vec2(.38,.29*cos(.14*(p.x-72.)))*run*(1.-arms);
    }
    if(stream){
      if(upper){
        float bend=2.9*sin((p.y+97.54)*.22);
        lip=smoothstep(-101.6,-98.76,p.y);
        float widen=1.5*(1.-smoothstep(-105.,-99.,p.y));
        // Let the actual banks close the pool rather than fading out the water.
        float run=smoothstep(-119.,-111.,p.y);
        float channel=abs(p.x-bend*(1.-lip));
        mask=(1.-smoothstep(-98.3,-97.5,p.y))*
          (1.-smoothstep(3.05+widen,3.75+widen,channel)*smoothstep(-113.,-108.,p.y));
        if(!spring && bed.z< -113. && abs(bed.x-2.9*sin((bed.z+97.54)*.22))>6.1)return color;
        drift=mix(vec2(.18,.14),vec2(.54*cos((p.y+97.54)*.22),.85),run);
      }else{
        mask=smoothstep(-94.35,-93.96,p.y);
        impact=1.-smoothstep(.43,4.7,length(vec2(max(abs(p.x)-2.15,0.),p.y+93.5)));
        float slopeX=.775*cos((p.y+93.)*.25);
        drift=mix(vec2(-.11,.51),vec2(slopeX,1.)*.72,smoothstep(-84.,-76.,p.y));
      }
    }
    if(mask<=0.)return color;
    // Broad crossing swells break up the reflection; smaller ripples
    // advect downstream. The oasis and reed beds only catch the wind.
    vec2 flow=p-drift*t;
    vec2 warp=vec2(cloud(flow*1.7+vec2(.21*t,0.)),
                   cloud(p.yx*2.1+vec2(.29,-.16)*t))-.5;
    float swell=sin(2.4*p.x+3.7*p.y-2.1*t+warp.x)+.58*sin(5.*p.x-2.3*p.y+1.45*t);
    float energy=.69+.46*impact+.22*lip;
    float wave=energy*(.025*swell+.069*warp.y);
    depth+=wave;
    if(depth<-.018)return color;
    p+=slope*wave;
    vec2 uv=flow+warp*.16;
    vec2 normal=waveNormal(uv,t*.68)*energy+.095*warp;
    float rings=disturbances(p,t,normal);
    float froth=0.;
    if(spring){
      vec2 offset=p-vec2(${fernSpring.x},${fernSpring.z});
      float d=length(offset)+.07*warp.x;
      float pulse=sin(d*12.-t*5.+.35*sin(2.*t));
      float ripple=(1.-smoothstep(.25,2.6,d))*pulse;
      normal+=.23*ripple*offset/max(.18,d);
      rings+=.36*max(0.,ripple);
      froth=(1.-smoothstep(.12,.68,d+.16*warp.y))*smoothstep(.35,.78,cloud(p*6.+vec2(.3,-.8)*t));
      shallow+=vec3(0.,.1,.08)*(1.-smoothstep(1.,5.,d));
      deep+=vec3(0.,.15,.095)*(1.-smoothstep(.3,4.6,d));
    }
    if(impact>0.){
      // Advect the foam away from the impact line. Using distance along
      // the outgoing current keeps each crest expanding around the sides.
      vec2 r=p-vec2(0.,-93.55);
      r.x-=clamp(r.x,-2.15,2.15)*.87;
      float d=length(r)+.32*warp.x+.14*sin(3.4*p.x+.86*t);
      float surge=sin(9.*d-8.2*t+1.1*sin(p.x*3.-t));
      normal+=impact*.2*surge*r/max(.25,length(r));
      vec2 bubbles=vec2(p.x-.12*t,d-.94*t)+warp*.36;
      float lace=texture2D(pattern,bubbles*.32).b;
      float eddies=cloud(bubbles*4.1);
      float churn=impact*(.51+.1*surge)+.36*(1.-smoothstep(.38,1.9,d));
      froth=smoothstep(.85,1.27,churn+.38*lace+.48*eddies+.19*warp.y);
      froth=max(froth,(.38+.29*eddies)*(1.-smoothstep(.38,1.56,d))+.14*impact);
    }
    float wet=mask*smoothstep(-.015,.055,depth);
    vec3 floorColor=refractBed(color,(normal*.48+warp*.09)*smoothstep(0.,.36,depth),level+wave);
    vec2 ca=bed.xz*.132+warp*.016+normal*.006;
    floorColor*=1.+1.32*caustics(ca,drift*t*.035+vec2(.007,-.012)*t)*smoothstep(.02,.34,depth);
    vec3 tint=mix(shallow,deep,smoothstep(.13,.95,depth+.18*warp.x));
    vec3 transmission=exp(-vec3(5.8,2.55,2.08)*max(depth,0.)*(1.+.26*marsh));
    vec3 water=mix(tint,floorColor,transmission);
    float shine=dot(normal,vec2(.46,.91))+.11*warp.x;
    float fresnel=1.-inversesqrt(1.+dot(slope,slope));
    float reflection=clamp(.028+.19*fresnel+.56*shine+.032*swell,.014,.36);
    water=mix(water,vec3(.53,.88,.98),reflection);
    water+=vec3(1.,.98,.81)*(1.18*smoothstep(.122,.217,shine)+.54*rings);
    float fringe=(1.-smoothstep(.015,.105,depth))*(.22+.46*warp.y);
    water=mix(water,vec3(.81,.98,1.),clamp(fringe+froth,0.,1.));
    if(lip>0.)water=mix(water,spillWater(p.x,(p.y+97.55)/4.1,t),lip*smoothstep(.02,.21,depth));
    return mix(mix(color,water,wet),lake,distant);
  }`;

// Lava still needs a raised surface that follows the cone of the volcano.
function createWildLiquids(scene,height){
  const clock={value:0},shade={value:0};
  function lavaSurface(x,z,w,h){
    const step=.24;
    const geo=new THREE.PlaneGeometry(w,h,Math.ceil(w/step),Math.ceil(h/step));
    geo.rotateX(-Math.PI/2);geo.translate(x,0,z);
    const pos=geo.attributes.position;
    const depth=new THREE.BufferAttribute(new Float32Array(pos.count),1);
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getZ(i),ground=height(u,v);
      const d=peakDistance(u,v);
      pos.setY(i,d<4.34?Math.max(ground+.09,19.55):ground+.116);
      depth.setX(i,lavaWidth(u,v));
    }
    geo.setAttribute('submersion',depth);
    const mat=new THREE.ShaderMaterial({
      uniforms:{clock,shade},
      vertexShader:`
        varying vec2 p;
        varying float h;
        attribute float submersion;
        void main(){
          p=position.xz;h=submersion;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 p;
        varying float h;
        uniform float clock,shade;
        float hash(vec2 v){return fract(sin(dot(v,vec2(24.64,71.43)))*15236.78);}
        float noise2(vec2 v){
          vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
        }
        void main(){
          if(h<0.)discard;
          float t=clock;
            vec2 q=p-vec2(128.,-155.);
            vec2 flow=q/max(3.,length(q));
            float shift=fract(t*.26);
            vec2 uv=1.6*q+vec2(.11,-.18)*t;
            float cloud=mix(noise2(uv-flow*shift*2.4),noise2(uv+flow*(1.-shift)*2.4),smoothstep(.0,1.,shift));
            cloud+=.37*noise2(4.*q+vec2(.35,-.46)*t);
            float fire=smoothstep(.21,.93,cloud+.19*sin(t*1.3+length(q)*2.));
            vec3 col=mix(vec3(.54,.012,.004),vec3(1.55,.55,.025),fire);
            col=mix(col,vec3(.097,.029,.026),smoothstep(.81,1.,cloud)*.94);
            col+=vec3(.95,.22,.005)*(1.-smoothstep(.0,.19,h));
            col*=1.+shade*1.5;
          gl_FragColor=vec4(col,1.);
        }`
    });
    const mesh=new THREE.Mesh(geo,mat);
    scene.add(mesh);return mesh;
  }
  const lava=lavaSurface(128,-155,47,47);
  return (time,player,night)=>{
    clock.value=time;shade.value=night;
    lava.visible=sq(player.x-128)+sq(player.z+155)<sq(82);
  };
}
