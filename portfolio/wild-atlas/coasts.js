// Walkable area, plus enough terrain behind the edges for the widest camera.
const world={west:-160,east:160,north:-236,south:84,step:.32,cols:1153,rows:721};
world.width=world.east-world.west;
world.length=world.south-world.north;

// Each shore has a terrain profile, tide exposure, and its own observation log.
const beaches=[
  {id:'cove',name:'Drift Cove',description:'Sandbars & winding channels',seed:952,
    water:[.014,.54,.50],deep:[.006,.135,.21],sun:0xffedcf,sky:0xfff9f3,bounce:0xf0ae8d,erosion:1},
  {id:'rust',name:'Rust Point',description:'Jagged reef & red rockweed',seed:602,
    water:[.16,.39,.38],deep:[.056,.16,.21],sun:0xffe2be,sky:0xdde8ee,bounce:0xca8771,erosion:0,
    stones:[0x704636,0x923c23,0x543837,0xab512e,0x442e31,0x814131]},
  {id:'moss',name:'Moss Ledge',description:'Green ledges & tidal creeks',seed:792,
    water:[.045,.36,.42],deep:[.015,.105,.17],sun:0xfff2dc,sky:0xd9f5ff,bounce:0x879b97,erosion:0,
    stones:[0x414642,0x47564e,0x4b5345,0x55594d,0x373c38]},
  {id:'wells',name:'Blue Wells',description:'Sandstone & deep blue pools',seed:109,
    water:[.013,.235,.45],deep:[.004,.039,.125],sun:0xffedc9,sky:0xe2f3ff,bounce:0xe1b88a,erosion:0,
    stones:[0xb38e5d,0x98764c,0x79664d,0xe3b781,0x846345]},
  {id:'flats',name:'Ripple Flats',description:'Rippled sand & shallow streams',seed:134,
    water:[.17,.435,.565],deep:[.036,.20,.33],sun:0xffefd7,sky:0xe3f6ff,bounce:0xead7bd,erosion:.12,
    stones:[0xb29c79,0xceae83,0x99775a,0xab926c]}
];
let beach=beaches[0];
const observationKey=b=>b.id==='cove'?'drift-cove:observations':`drift-cove:${b.id}:observations`;

function shoreLine(x,beach){
  const cape=smooth(12,36,Math.abs(x))*(5+6.4*Math.sin(.146*x)+3*Math.cos(.32*x));
  switch(beach.id){
    case 'rust':return cape+5.1+1.3*Math.sin(.45*x)+1.4*(noise(x*.32,13)-.5);
    case 'moss':return cape+6.3+1.55*Math.sin(x*.37+.5);
    case 'wells':return cape+6+1.65*Math.sin(.23*x)-.52*Math.cos(x*.81);
    case 'flats':return cape+6.5+1.15*Math.cos(.28*x);
    default:return cape+coast(x);
  }
}

// Distances to two neighboring cells: the gaps between cells cut through
// the moss terraces, while their centers hollow out the sandstone wells.
function cells(x,z){
  let first=10,second=10,seed=0;
  const ix=Math.floor(x),iz=Math.floor(z);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
    const k=(i&255)+((j&255)<<8);
    const dx=i+.15+.7*lattice[k]-x,dz=j+.15+.7*lattice[k^3582]-z;
    const distance=dx*dx+dz*dz;
    if(distance<first){second=first;first=distance;seed=lattice[k^27121]}
    else if(distance<second)second=distance;
  }
  return {distance:Math.sqrt(first),gap:Math.sqrt(second)-Math.sqrt(first),seed};
}
function coastHeight(x,z,line,beach){
  const h=beach.id==='cove'?elevation(x,z,line):profileHeight(x,z,line,beach);
  if(z>=-10 && Math.abs(x)<22)return h;
  // A second belt of tide pools runs behind the dunes, with several
  // winding cuts leading back out to the sea.
  const offset=(beach.seed%17)*.42;
  const n=noise(.24*x+offset,.33*z)-.5;
  const back=z+21+2.7*Math.sin(.17*x+offset)+1.3*Math.cos(.41*x)+n*2;
  const cut=Math.abs(Math.sin((x+3*Math.sin(z*.27)+offset)*.091));
  let bank=Math.min(h,.33+1.3*Math.abs(n)+.42*noise(x*.08,z*.12));
  if(z< -10){
    const depth=.48+.22*Math.sin(.31*x+offset);
    const pool=-depth+.069*back*back+.26*n;
    bank=Math.min(bank,pool);
  }
  if(z<line && Math.abs(x)>22 && z> -25){
    bank=Math.min(bank,-.49+6.3*cut*cut+.27*n+.18*Math.sin(z*.61));
  }
  if(Math.abs(x)>27 && z>line-1){
    // A submerged ridge keeps some outer pools reachable even at low tide.
    const bar=z-line-3.4-1.2*Math.sin(.47*x);
    const shoal=-.28+.53*Math.cos(.37*x)+n*.51-.225*bar*bar;
    bank=Math.max(bank,shoal);
  }
  const edge=Math.max(smooth(10,18,-z),smooth(22,35,Math.abs(x)));
  return mix(h,bank,edge);
}
function profileHeight(x,z,line,beach){
  const fine=noise(2.7*x,2.7*z)-.5,medium=noise(.69*x,.69*z)-.5;
  const broad=noise(.19*x,.19*z)-.5,land=line-z;
  const inland=smooth(6,16,-z)*(1-smooth(12,19,-z))+.85*smooth(26,38,-z);
  let h;
  if(beach.id==='rust'){
    const ridge=noise(.78*x+.6*z+broad,.31*z-.14*x)-.5;
    h=.045+.81*ridge+1.04*broad+.4*medium+.24*fine;
    h+=inland*(1.65+.75*Math.sin(x*.47))+.75*smooth(6,13,x)*smooth(1,9,-z);
  }else if(beach.id==='moss'){
    const p=cells((x+.36*z+medium*.67)/4.3,(z-.17*x+.82*broad+.23*medium)/3.15);
    const shelf=smooth(.065,.31,p.gap+medium*.082);
    h=mix(-.62+.25*broad,.27+.62*p.seed+.29*broad,shelf)+.067*fine+.1*medium;
    h+=inland*(1.32+.4*Math.cos(x*.62));
  }else if(beach.id==='wells'){
    const p=cells((x+1.35*broad+.68*medium)/3.14,(z+.72*medium-.16*x)/2.5);
    const radius=.11+.36*p.seed+.12*medium+.08*broad;
    const rim=smooth(radius-.18,radius+.075,p.distance+.028*fine);
    h=mix(-.36-.42*p.seed,.28+.27*broad+.105*medium,rim)+.066*fine;
    h+=inland*.72;
  }else{
    const phase=x+.17*z+.23*Math.sin(.72*z+.34*x)+.66*broad+.25*medium;
    const valley=Math.pow(.5+.5*Math.cos(4.25*phase),1.6);
    const creek=Math.exp(-sq((z-1.8-1.52*Math.sin(.47*x)-broad*1.8)/1.28));
    h=.15+.13*broad+.047*medium-.304*valley-.106*creek-.009*Math.max(-8,z)+.018*fine+inland*.64;
  }
  const slope=beach.id==='flats'?.17:.49;
  const offshore=land*slope+.24*medium+.19*broad;
  h=mix(h,offshore,smooth(1.48,-1.6,land));
  // A dry, unobstructed arrival spot, blended into the local terrain.
  const spawn=beach.id==='moss'?.61:beach.id==='flats'?.185:.33;
  return Math.max(-3.8,mix(spawn+.045*medium,h,smooth(.47,1.75,Math.hypot(x,z))));
}

// Store the local stone/algae pigment independently from animated wetness.
const pigmentPalettes={
  rust:[0x514548,0xb0623e,0x8b9d39],
  moss:[0x26353b,0x25613e,0x93c959],
  wells:[0x4f463f,0x987858,0xe2cca1],
  flats:[0xb69971,0xd3bb90,0xf5dfb8]
};
function coastPigment(beach){
  const palette=pigmentPalettes[beach.id];
  if(!palette)return null;
  const [low,mid,high]=palette.map(c=>new THREE.Color(c));
  const algae=new THREE.Color(0x869340);
  const color=new THREE.Color();
  return (x,z,y)=>{
    const n=noise(x*.84,z*.84),grain=noise(x*4,z*4),patch=noise(x*.27+44,z*.27-18);
    const mottled=.47*n+.33*patch+.2*grain;
    switch(beach.id){
      case 'rust':
        color.copy(low).lerp(mid,clamp(-.22+y*.61+mottled*1.15));
        color.lerp(high,smooth(.52,.79,patch*.7+n*.3)*smooth(-.1,.87,y));
        break;
      case 'moss':
        color.copy(mid).lerp(high,clamp((mottled-.31)*2.05));
        color.lerp(low,1-smooth(.16,.48,y+.33*(n-.5)));
        break;
      case 'wells':
        color.copy(mid).lerp(high,clamp(mottled*1.56-.29));
        color.lerp(low,1-smooth(-.3,.35,y+.13*(n-.5)));
        color.lerp(algae,smooth(.56,.81,.64*patch+.26*n+.1*grain)*smooth(-.13,.28,y));
        break;
      case 'flats':color.copy(low).lerp(high,clamp(.44+.78*y+.51*(mottled-.5)));break;
    }
    return color.multiplyScalar(.74+.38*grain+.12*n);
  };
}

function dressCoast({shore,rand,instance,clear,rock,tuft,blade,pick,stones},beach){
  const rust=beach.id==='rust',moss=beach.id==='moss',wells=beach.id==='wells';
  const wrack=rust?[0x862d17,0xad4520,0x67311c,0xad5828]:[0x62912d,0x73a935,0xa4c349,0x446e29];
  const gravel=stones.concat(rust?[0x40272a,0xb44a25]:[0xf2ddb5,0xe8bc93]);
  const cobble=new THREE.IcosahedronGeometry(1);
  function fronds(x,z,y,scale,colors){
    const a=rand()*6;
    for(let i=0;i<9;i++){
      const angle=a+rand()*2.8, len=scale*(.16+.27*rand());
      instance(blade,pick(colors),x+.27*len*Math.sin(angle),y+.055*scale,
        z+.27*len*Math.cos(angle),.048*scale,len,.041*scale,.56+rand()*.92,angle,.14);
    }
  }
  // Slanted outcrops split the red reef. On the green coast, isolated
  // boulders emerge from larger shelves modeled directly in the terrain.
  if(rust || moss){
    for(let k=0;k<(rust?94:54);k++){
      const x=beach.x+rand()*62-31,z=beach.z+rand()*56-42;
      const r=.4+rand()*(z<beach.z-8?1.53:.89);
      if(moss&&shore.height(x,z)<.1)continue;
      rock(x,z,r);
      for(let j=0;j<(rust?8:3);j++){
        const u=x+(rand()-.5)*r*3.6,v=z-.67*(u-x)+(rand()-.5)*1.5;
        rock(u,v,r*(.17+.54*rand()));
      }
    }
  }
  for(let k=0;k<47;k++){
    const x=beach.x+rand()*62-31,z=beach.z+(k%3===0?-27:-10)-rand()*7;
    if(rust||moss)rock(x,z,1+rand()*1.58);
    if(rust||(!wells&&!moss))tuft(x,z,1+rand());
  }
  for(let k=0;k<(moss?3900:rust?2600:1400);k++){
    const x=beach.x+rand()*64-32,z=beach.z+rand()*59-42,y=shore.height(x,z);
    if(y< -1.8||!clear(x,z,.13))continue;
    if(rust && noise(x*.68,z*.6)>.44 && y>-.52){
      const colors=y>.34||rand()<.22?[0x9c9d23,0x77822a,0x536a20]:wrack;
      fronds(x,z,y,.76+rand()*1.38,colors);
    }
    if(moss && y>.15 && y<.82 && shore.height(x,z+.29)<y-.2){
      // Curtains of sea lettuce over the lip of a ledge.
      for(let i=0;i<9;i++){
        const u=x+(rand()-.5)*.52,len=.14+rand()*.32;
        instance(blade,pick(wrack),u,shore.height(u,z)-len*.37,z+.13,.046,len,.035,2.72,0,.13);
      }
    }
    if(wells && Math.abs(y)<.27 && noise(x*.42,z*.42)>.55)fronds(x,z,y,.56,wrack);
    if((wells||moss) && y<-.32 && rand()<.25)tuft(x,z,.48,true);
    if(moss&&rand()<.9)continue;
    const count=rust?7:wells?3:2;
    for(let i=0;i<count;i++){
      const u=x+(rand()-.5)*1.3,v=z+(rand()-.5)*1.15;
      const r=.014+(rust?.19:.083)*rand()**3;
      instance(gem,pick(gravel),u,shore.height(u,v),v,r,r*.63,r*.76,0,rand()*6);
    }
    if(!rust&&!moss&&!wells&&rand()<.085){
      // Pairs of shell valves along the ripples.
      const a=rand()*6;
      for(const side of [-1,1])
        instance(cobble,pick([0xefe3cd,0xf3b08c,0xe4d0bc]),x+side*.082*Math.cos(a),
          y+.019,z-side*.082*Math.sin(a),.092,.045,.123,0,a,side*.24);
    }
  }
}
