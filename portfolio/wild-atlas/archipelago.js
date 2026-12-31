// All positions (including the boat and the chart) use one continuous grid.
const mainland=[beaches[1],beaches[2],beaches[0],beaches[4],beaches[3]];
mainland.forEach((r,i)=>Object.assign(r,{x:(i-2)*64,z:-30,island:0}));
const islands=[
  ['basalt','Ember Strand',-133,1,0x403b46,0x1f202d,[.032,.31,.38]],
  ['kelp','Kelp Sound',-84,1,0x91815a,0x3b4e3d,[.012,.33,.27]],
  ['caves','Moon Caves',-35,1,0x766579,0x3d354a,[.055,.21,.35]],
  ['coral','Coral Lagoon',49,2,0xffe8b5,0xd19777,[.015,.75,.62]],
  ['mangrove','Rootwater',119,2,0xa4a358,0x614631,[.09,.35,.22]]
].map(([id,name,x,island,high,low,water])=>({id,name,x,z:48,island,high,low,water,
  deep:[.007,.11,.17],erosion:id==='basalt'?.18:0}));
const regions=[...mainland,...islands];
const reefs=[
  {id:'garden',name:'Sunbeam Reef',x:1,z:-11,rx:16,rz:7,theme:'garden'},
  {id:'shelf',name:'Fan Reef',x:-87,z:9,rx:15,rz:8,theme:'shelf'},
  {id:'lagoon',name:'Rainbow Reef',x:49,z:11,rx:17,rz:8,theme:'lagoon'}
];
const reefRadius=(r,x,z)=>sq((x-r.x)/r.rx)+sq((z-r.z)/r.rz);
function reefAt(x,z){return reefs.find(r=>reefRadius(r,x,z)<1.08)}
const docks=[
  {x:9,z:-25,dir:1,label:'Mainland',island:0},
  {x:-84,z:22,dir:-1,label:'West island',island:1},
  {x:84,z:22,dir:-1,label:'East island',island:2}
];
const tracks=[mainland,islands.slice(0,3),islands.slice(3)];
const landAt=(x,z)=>z<3?0:x<0?1:2;
function biomes(x,z){
  const list=tracks[landAt(x,z)];
  const v=x+20*(noise(x*.021+18,z*.038+3)-.5)+4*Math.sin(z*.18+x*.053)
    +5*(noise(x*.084,z*.095)-.5);
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i],edge=(a.x+b.x)/2;
    if(v<edge+9)return {a,b,f:smooth(edge-9,edge+9,v)};
  }
  const a=list.at(-1);
  return {a,b:a,f:0};
}
// The mesh join stays fixed; the habitat boundary winds across it.
function inlandEdge(x){
  return frontier+12*(noise(x*.032,17)-.5)+2.4*Math.sin(x*.19);
}
// Both meshes sample this rolling strip at their shared edge. A fixed
// elevation there would leave a straight trench across the entire world.
function coastalRise(x,z){
  return 1.56+.51*Math.sin(.115*x+.13*z)+.69*(noise(x*.09,z*.1)-.5)
    -.089*(z-frontier)+.42*smooth(30,52,x);
}
function regionAt(x,z){
  if(z<frontier-9||z<frontier+9&&z<inlandEdge(x))return wildRegion(x,z);
  const {a,b,f}=biomes(x,z);
  return f<.5?a:b;
}
function caveInterior(x,z){return sq((x+35)/4.6)+sq((z-48)/4.1)<1}
const moonPillars=Array.from({length:3},(_,i)=>({dx:3.24+.27*i,dz:-1.67*i}));
function moonWall(x,z,margin=0){
  const u=Math.abs(x+35),v=z-48;
  if(u>5.6+margin||v< -5.3-margin||v>1.9+margin)return false;
  return moonPillars.some(p=>sq((u-p.dx)/(1.59+margin))+sq((v-p.dz)/(1.82+margin))<1);
}
function pierAt(x,z){
  return docks.find(d=>Math.abs(x-d.x)<1.22 && (z-d.z)*d.dir>=-4 && (z-d.z)*d.dir<=1);
}
function buildProfiles(){
  const sandColor=new THREE.Color();
  for(const r of regions){
    if(!r.island){
      r.pigment=coastPigment(r)||(()=>sandColor.setHex(0xffd299));
    }else{
      const high=new THREE.Color(r.high),low=new THREE.Color(r.low),c=new THREE.Color();
      r.pigment=(x,z,y)=>c.copy(low).lerp(high,clamp(.52+.48*y+.66*(noise(x*.63,z*.63)-.5)))
        .multiplyScalar(.79+.38*noise(3*x,3*z));
    }
  }
}
function regionHeight(r,x,z){
  const u=x-r.x,v=z-r.z;
  if(!r.island){
    const line=shoreLine(u,r);
    const h=coastHeight(u,v,line,r);
    // Farther offshore only a spring tide exposes these sand spits.
    const spit=Math.abs(u-16+2*Math.sin(v*.55));
    if(v>2&&spit<4)return Math.max(h,-.215-.025*sq(v-10)-.055*spit*spit);
    return h;
  }
  const n=noise(.21*x,.19*z)-.5,f=noise(1.24*x,1.24*z)-.5;
  const ripple=Math.sin(u*.51+.8*Math.sin(v*.63)+n);
  switch(r.id){
    case 'kelp':return -.19+.48*ripple+.73*n+.13*f;
    case 'basalt':return .28+.62*n+.16*f+.28*ripple-.6*Math.cos(.31*v+.28*u);
    case 'caves':return .1+.58*n+.21*f+.36*ripple+.83*smooth(3,9,-v);
    case 'coral':return .28+.48*n+.12*f-.83*smooth(12,6,Math.hypot(.8*u,v))+.15*ripple;
    case 'mangrove':return -.08+.65*n+.13*f+.39*Math.sin(v*.61+2.4*Math.sin(.25*u));
  }
}
function terrainAt(x,z,albedo,i,erosion){
  const {a,b,f}=biomes(x,z);
  let h=regionHeight(a,x,z);
  if(f)h=mix(h,regionHeight(b,x,z),f);
  const n=noise(x*.19,z*.25)-.5;
  let dist;
  if(!a.island){
    dist=z-mix(shoreLine(x-a.x,a),shoreLine(x-b.x,b),f)+30;
    h=Math.min(h,(-z-9)*.34);
  }else{
    const across=a.island===1?x+84:x-84;
    const bay=3.6*Math.sin(.083*x)+2.2*Math.cos(.17*x+1.7);
    const radius=Math.hypot(across/77,(z-48+bay)/30);
    dist=(radius-1)*30+n*3.9+1.25*Math.cos(.43*x)+7*(noise(.052*x,.048*z)-.5);
    h=Math.min(Math.max(-.76,h),-dist*.49+.11);
    if(caveInterior(x,z))h=-.285+.04*n;
  }
  // Start all reef shelves from the same ocean depth on either side of the
  // mainland/island split. Otherwise the shelf preserves a submerged step.
  h=Math.max(-3.8,h);
  const reef=z>-22&&z<23&&reefs.find(r=>reefRadius(r,x,z)<1.55);
  let reefMix=0;
  if(reef){
    reefMix=smooth(1.55,.81,reefRadius(reef,x,z));
    const shelf=-3.15+.84*n+.24*Math.sin(.86*x+Math.sin(z))+.14*Math.cos(1.23*z);
    h=mix(h,shelf,reefMix);
  }
  const dock=docks[a.island],along=(z-dock.z)*dock.dir;
  const channel=smooth(5.5,1.25,Math.abs(x-dock.x));
  if(channel>0&&along>-9&&along<20){
    const ramp=mix(.38,-2.8,smooth(-3,3,along));
    h=mix(h,ramp,channel*smooth(-9,-4,along)*smooth(20,13,along));
  }
  if(pierAt(x,z))h=.415;
  h=Math.max(-3.8,h);
  let ca=a.pigment(x-a.x,z-a.z,h);
  if(f)ca.lerp(b.pigment(x-b.x,z-b.z,h),f);
  // The island ownership line is for navigation, not a material boundary.
  // Blend cave rock into coral sand across a winding strip of the channel.
  if(a.island&&Math.abs(x)<12){
    const west=islands[2],east=islands[3];
    const mixSand=smooth(-9,9,x+3.5*n+1.2*Math.sin(.29*z));
    ca=west.pigment(x-west.x,z-west.z,h)
      .lerp(east.pigment(x-east.x,z-east.z,h),mixSand);
  }
  // A continuous layer of sediment covers the deep bed. Sample in world
  // coordinates so patches continue through all the surface biome borders.
  if(h<-.65){
    const sediment=Math.max(smooth(-.65,-3.55,h+.32*n),smooth(8,2,Math.abs(z-3)));
    const grain=noise(x*.093+12,z*.12+27)+.38*n+.14*noise(x*1.3,z*1.3);
    ca.r=mix(ca.r,.11+.24*grain,sediment);
    ca.g=mix(ca.g,.16+.18*grain,sediment);
    ca.b=mix(ca.b,.18+.12*grain,sediment);
  }
  if(z<frontier+16){
    const fade=smooth(frontier+9+5*Math.sin(.09*x)+3*n,frontier,z);
    h=mix(h,coastalRise(x,z),fade);
    ca.lerp(seamGrass,fade);
  }
  const channelBed=riverBed(x,z,h);
  const riverCut=h-channelBed;
  h=channelBed;
  if(riverCut>0)ca.lerp(riverGravel,smooth(0,.82,riverCut)*.74);
  ca.toArray(albedo,3*i);
  if(reef){
    const grit=.75+.3*noise(3*x,3*z)+.27*n;
    albedo[3*i]=mix(ca.r,grit*.76,reefMix);
    albedo[3*i+1]=mix(ca.g,grit*.79,reefMix);
    albedo[3*i+2]=mix(ca.b,grit*.55,reefMix);
  }
  erosion[i]=Math.abs(x-dock.x)<4?0:mix(a.erosion,b.erosion,f)*(1-reefMix)*(1-smooth(0,.35,riverCut));
  return {h,dist};
}
const seamGrass=new THREE.Color(0x96a45f);
const riverGravel=new THREE.Color(0x887763);
