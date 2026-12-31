// The northern sheet meets a complete row of the coastal grid at z = -64.
// It is static: the ocean worker never has to process mountains or forests.
const frontier=-64;
const inland=[
  ['savanna','Acacia Plain',0xdca84b,0x9eae49],
  ['woodland','Amberwood',0x9c7336,0xd8a848],
  ['falls','Fern Falls',0x568b46,0xa8c765],
  ['jungle','Rainforest',0x296546,0x74af48],
  ['wetland','Reed Marsh',0x547c50,0x9aaf5d],
  ['desert','Sunstone Dunes',0xd88647,0xffdb90],
  ['canyon','Redrock Canyon',0xa14d32,0xe3995c],
  ['meadow','Bloom Valley',0x76af4f,0xc8d668],
  ['bamboo','Bamboo Grove',0x478647,0xaec556],
  ['volcano','Mount Cinder',0x322c38,0x80605a],
  ['badlands','Painted Mesas',0xab5038,0xeba675],
  ['taiga','Pinewild',0x34615a,0x95ad83],
  ['alpine','Frostpeak',0x65778a,0xfaffff],
  ['tundra','Lichen Moor',0x767e70,0xc5c79d],
  ['glacier','Crystal Icefield',0x60add8,0xe3fbff]
].map(([id,name,dark,light],i)=>({
  id,name,inland:true,island:0,x:(i%5-2)*64,z:-92-58*Math.floor(i/5),
  dark:new THREE.Color(dark),light:new THREE.Color(light),mapColor:light,
  erosion:0,water:beaches[0].water,deep:beaches[0].deep
}));
const habitats=[...regions,...inland];
const homeBase=inland[2];
const trailhead={x:5.7,z:-86.3};
const cabinSite={x:17,z:-91,y:3.12};
// Keep the glass doors on the cabin frontage. Scale both horizontal axes
// together for one third of the former footprint, with standing headroom.
const collectionPlan={w:8,d:5,scale:Math.sqrt(1/3),heightScale:.7};
const collectionSite={x:cabinSite.x+10.5,z:cabinSite.z+2.5-collectionPlan.d*collectionPlan.scale,y:cabinSite.y,
  w:collectionPlan.w*collectionPlan.scale,d:collectionPlan.d*collectionPlan.scale};
const rehabSite={x:cabinSite.x+28,z:cabinSite.z,y:cabinSite.y};
// The buildings sit on a level shelf; the green curves away towards the sea.
const lawnSite={x:29.25,z:-83,halfWidth:20.75,halfDepth:13};
function atRehab(x,z,margin=0){
  return Math.abs(x-rehabSite.x)<3.55+margin&&Math.abs(z-rehabSite.z)<2.53+margin;
}
const gardenSite={x:cabinSite.x+6,z:cabinSite.z-8};
function atCollection(x,z,margin=0){
  return Math.abs(x-collectionSite.x)<collectionSite.w+margin&&Math.abs(z-collectionSite.z)<collectionSite.d+margin;
}
function inGarden(x,z,margin=0){
  return atCollection(x,z,margin)||sq((x-gardenSite.x)/(6.8+margin))+sq((z-gardenSite.z)/(4.6+margin))<1;
}
const footbridge={z:-83.2,halfLength:5.6,halfWidth:1.18,y:2.46,rise:2};
function deckHeight(x){
  return footbridge.y+footbridge.rise*Math.max(0,1-sq(x/footbridge.halfLength));
}
// Local +X runs back to the bridge. Keep the last few metres straight so
// the stone street and its walking line meet the timber deck at the landing.
const marketSite={x:-29.5,z:footbridge.z,y:footbridge.y,halfWidth:21.5};
function marketLane(u){
  return -3.45*Math.sin(.212*u)*smooth(23.5,15.5,u);
}
function streetPoint(u,offset=0){
  return {x:marketSite.x+u,z:marketSite.z+marketLane(u)+offset};
}
function marketSpot(u,v,angle=0,w=1.97,d=1.44){
  const x=marketSite.x+u,z=marketSite.z+v,s=Math.sin(angle),c=Math.cos(angle);
  return {u,v,x,z,angle,s,c,w,d,
    point:(across,forward)=>({x:x+c*across+s*forward,z:z-s*across+c*forward}),
    contains(a,b,r=0){
      return Math.abs((a-x)*c-(b-z)*s)<w+r&&Math.abs((a-x)*s+(b-z)*c)<d+r;
    }};
}
// Vary the setbacks independently of the road's bends. Leave the near
// verge for low furniture so the roofs never hide a second row of shops.
const storefront=(u,setback,angle)=>marketSpot(u,marketLane(u)-setback,angle);
const marketFront=[
  storefront(-7.65,4.05,-.13),storefront(-2.9,4.85,.51),
  storefront(2.7,4.1,.34),storefront(8.15,4.55,-.18),
  storefront(-14.6,5.25,-.47),storefront(-20.2,4.15,-.21),
  storefront(14,5.25,-.47),storefront(19.4,4.2,-.12)
];
const puppyRun=marketSpot(-24.9,-7.7,0,2.1,2.15);
const marketCart=marketSpot(-.7,marketLane(-.7)+5.2,.49,1.67,1);
const marketSeats=[marketSpot(-12.7,marketLane(-12.7)+4.8,-.54,2.55,1.15),
  marketSpot(8.8,marketLane(8.8)+5.1,-.24,2.55,1.15)];
const marketDisplays=[
  marketSpot(-10.65,-1.65,-.55,.82,.65),marketSpot(11,-7.58,-.32,.84,.83),
  marketSpot(-17.65,-5.3,-.24,.96,.83),marketSpot(16.85,-4.25,-.51,.83,.62),
  marketSpot(14,-9.15,0,1.05,1.05)
];
const marketObstacles=[...marketFront,...marketDisplays,...marketSeats,puppyRun,marketCart];
function inMarketSquare(x,z,r=0){
  const u=x-marketSite.x,v=z-marketSite.z;
  if(u< -28-r||u>22+r||v< -13-r||v>11+r)return false;
  const side=v-marketLane(u);
  return side> -9.4-r&&side<6.7+r;
}
const hollowSite={x:-72,z:-109};
function greenEnd(x){
  return lawnSite.z+lawnSite.halfDepth+1.48*Math.sin(.31*x)+.63*Math.cos(.67*x);
}
function lawnEdge(x,z){
  const side=Math.abs(x-lawnSite.x)-lawnSite.halfWidth;
  const end=z> -78?greenEnd(x):lawnSite.z+lawnSite.halfDepth;
  const front=z-end;
  // Round the corners where the meadow runs into the surrounding forest.
  if(side> -5&&front> -5)return Math.hypot(side+5,front+5)-5;
  return Math.max(side,front,lawnSite.z-lawnSite.halfDepth-z);
}
function atMarket(x,z,margin=0){
  if(!inMarketSquare(x,z,margin))return false;
  for(const p of marketObstacles)if(p.contains(x,z,margin))return true;
  return false;
}
function atCabin(x,z,margin=0){
  return Math.abs(x-cabinSite.x)<3.32+margin&&Math.abs(z-cabinSite.z)<2.58+margin;
}
function trailEnd(region){
  if(region===homeBase)return trailhead;
  if(region.id==='volcano')return {x:128,z:-148};
  return region;
}
// Keep the trail destinations fixed, but give each habitat a different
// footprint. The same distance field drives terrain, labels and plantings.
const territory=inland.map((r,i)=>({
  x:r.x+7*Math.sin(i*4.27),z:r.z+6*Math.cos(i*2.38),
  stretch:1+.19*Math.sin(i*2.4+.6),tilt:.35*Math.cos(i*3.69)
}));
function wildRegion(x,z,weights){
  const u=x+23*(noise(x*.021+17,z*.024)-.5)+7*(noise(x*.065,z*.071)-.5);
  const v=z+21*(noise(x*.025,z*.019+7)-.5)+6*(noise(x*.069+4,z*.062)-.5);
  let nearest=Infinity,index=0;
  for(let i=0;i<territory.length;i++){
    const t=territory[i],dx=u-t.x,dz=v-t.z;
    let d=dx*dx*t.stretch+dz*dz/t.stretch+dx*dz*t.tilt;
    if(inland[i]===homeBase){
      // Fern Falls follows the river and the two arms of the village.
      d=Math.min(d,sq(.74*x)+sq(z+96),sq(u+36)+sq(v+83)+240,sq(u-33)+sq(v+86)+220);
    }
    if(weights)weights[i]=d;
    if(d<nearest){nearest=d;index=i}
  }
  if(weights){
    let total=0;
    for(let i=0;i<weights.length;i++){
      weights[i]=smooth(1550,0,weights[i]-nearest);
      total+=weights[i];
    }
    for(let i=0;i<weights.length;i++)weights[i]/=total;
  }
  if(inMarketSquare(x,z,1)||lawnEdge(x,z)<1||inGarden(x,z))return homeBase;
  return inland[index];
}
const peakDistance=(x,z)=>Math.hypot(x-128,z+155);
function lavaWidth(x,z){
  const d=peakDistance(x,z);
  if(d<4.35)return 4.35-d;
  if(d>23)return -1;
  const t=Math.atan2(x-128,z+155);
  const flow=Math.min(...[.45,-.92,2.41,-2.35].map((a,i)=>
    Math.abs(t-a-.12*Math.sin(d*.41+i)-.06*Math.cos(d*.9+i))*d));
  return (.49+.36*Math.sin(.73*d)**2)*smooth(23,16,d)-flow;
}
function riverX(z){
  if(z< -96)return 2.9*Math.sin((z+97.54)*.22);
  const bend=3.1*Math.sin((z+93)*.25)-1.4;
  return mix(bend,-11+2.3*Math.sin((z+47)*.23),smooth(-56,-31,z));
}
const fernSpring={x:-3.4,z:-124.3,level:10.04};
// Round the confluence of the spring pool and the first bend of the river.
function headwaterBank(x,z,n,f){
  const pool=Math.min(Math.hypot((x+.65)*.78,z+122)-5.55,
    Math.hypot(x-fernSpring.x,z-fernSpring.z)-3.8);
  const v=Math.max(z,-118.5),channel=Math.hypot(x-riverX(v),z-v)-4.2;
  const round=Math.max(0,2.4-Math.abs(pool-channel));
  return Math.min(pool,channel)-round*round/9.6+.6*n+.12*f+.29*Math.sin(.52*x-.61*z);
}
// Both terrain grids meet at z = -64. Cut the same channel through both,
// widening it into a tidal inlet west of the mainland pier.
function riverLevel(z){return 1.62*smooth(-64,-77,z)}
function riverWidth(z){return 4.15+.3*Math.sin(z*.74)+2.25*smooth(-42,-23,z)}
function riverBed(x,z,h){
  if(z< -79||z> -18||Math.abs(x)>21)return h;
  const d=Math.abs(x-riverX(z))/riverWidth(z);
  if(d>=1)return h;
  const bed=riverLevel(z)-.83-.55*smooth(-40,-22,z)+.34*d*d;
  const weight=smooth(-79,-75,z)*smooth(-18,-23,z)*smooth(1,.5,d);
  return mix(h,Math.min(h,bed),weight);
}
const paddleSites=[
  {name:'Kingfisher Lake',x:54,z:-93.2},
  {name:'Jade Lake',x:62,z:-152.5},
  {name:'Orchid River',x:88,z:-92.5},
  {name:'Reedwater Lake',x:145,z:-82.2}
];
// Both arms of the bamboo river meet the eastbound channel. Carve the
// entire loop after biome blending so no ridge can dam a junction.
const reedLevel=1.64;
function easternBank(x,z,n,f){
  const v=clamp(z,-166,-99),w=Math.min(v,-107),u=clamp(x,55,121);
  const west=49+4.65*Math.sin((w+166)*.159+1.52)+1.15*Math.sin((w+160)*.27);
  const east=78+5.6*Math.sin((v+164)*.145-.38)+1.3*Math.sin((v+164)*.29);
  const bend=-104+5.45*Math.sin((u-72)*.14)+1.15*Math.sin((u-72)*.3);
  let d=Math.min(
    Math.hypot(x-west,z-w)-5.6-.55*Math.sin(z*.32),
    Math.hypot(x-east,z-v)-5.9+.55*Math.sin(z*.3),
    Math.hypot(x-u,z-bend)-6.4-.85*Math.sin(x*.26));
  // Overlapping coves, two little islands, and a dry peninsula for the
  // conservation site at Reed Marsh. Negative distances are underwater.
  if(z< -140){
    d=Math.min(d,Math.hypot((x-63)*.57,z+165)-10.5,Math.hypot(x-75,z+168)-9.6);
    d=Math.max(d,2.4-Math.hypot((x-64)*.72,z+167));
  }else if(z> -131){
    d=Math.min(d,Math.hypot((x-56)*.76,z+107)-10.8,Math.hypot(x-62,z+105)-9.5,
      Math.hypot((x-125)*.45,z+105.5)-9.2,Math.hypot(x-143,(z+97)*.76)-10.1);
    d=Math.max(d,2.1-Math.hypot((x-139)*.75,z+102));
  }
  return d+.85*n+.16*f+.35*Math.sin(.34*x+.27*z);
}
function wildWater(x,z){
  if(Math.abs(x)<17&&z<=frontier&&z> -131){
    if(z<=-97.3&&(Math.hypot((x+.5)*.8,z+122)<8.5||
      z> -121&&Math.abs(x-riverX(z))<6.1))return fernSpring.level;
    if(z>=-94.15)return riverLevel(z);
  }
  if(x>35&&x<158&&z< -68&&z>(x<96?-188:-125))return reedLevel;
  if(Math.abs(x+118)<8&&Math.abs(z+141)<7)return 3.35;
  return 0;
}
function blockedTerrain(x,z,margin=0){
  if(z>frontier)return false;
  if(atCabin(x,z,margin)||atMarket(x,z,margin)||atRehab(x,z,margin))return true;
  if(Math.abs(x-128)<24&&Math.abs(z+155)<24&&lavaWidth(x,z)>-margin)return true;
  return Math.abs(z+96)<2+margin&&Math.abs(x)<11+margin;
}
function pathWidth(x,z){
  const path=7.8+3.1*Math.sin(.125*(z+84))+1.1*Math.sin(.28*(z+83));
  const lane=footbridge.z-1+.68*Math.sin((x-14)*.27)+.26*Math.sin(.62*x);
  let fork=mix(-85+2.4*Math.sin(.13*x)+Math.sin(.42*x),lane,
    smooth(7,14,x)*smooth(55,rehabSite.x,x));
  if(x<0&&x> -65)fork=mix(fork,marketSite.z+marketLane(x-marketSite.x),smooth(-65,-55,x)*smooth(0,-5,x));
  const branch=Math.max(Math.abs(x-rehabSite.x),rehabSite.z+2-z,z-fork);
  return Math.min(Math.abs(x-path),Math.abs(z-fork),branch);
}
function wildClear(x,z,r){
  if(x>35&&paddleSites.some(p=>sq(x-p.x)+sq(z-p.z)<sq(3+r)))return false;
  if(Math.abs(x)<13&&z>-100&&z<-78){
    if(Math.abs(x)<5&&z<-88||Math.hypot(x-4,z+85)<2+r)return false;
  }
  if(Math.abs(x-128)<24&&Math.abs(z+155)<24&&(peakDistance(x,z)<6+r||lavaWidth(x,z)>-r))return false;
  return pathWidth(x,z)>r+.6;
}
// Profiles are evaluated only when building the terrain, then sampled from
// the same geometry for animal placement, the chart, and player movement.
function wildSample(r,x,z,n,f,out){
  const u=x-r.x,v=z-r.z;
  const wave=Math.sin(x*.26+z*.14)+Math.cos(z*.29-x*.11);
  const ridge=Math.abs(Math.sin(u*.16+Math.cos(v*.21)+.8*n));
  const rolls=wave*.32+n*1.15+f*.16;
  let y=2.72+rolls,k=.52+.36*n+.21*f+.08*wave;
  switch(r.id){
    case 'savanna': y=2.54+.68*rolls+1.9*ridge;break;
    case 'woodland': y=3.7+1.53*rolls+.74*ridge;break;
    case 'falls': {
      const ramp=smooth(5,14,Math.abs(x));
      const ledge=z+ramp*(1.5*n+.65*wave);
      const shelf=smooth(-94.6+6*ramp,-97.4-6*ramp,ledge);
      const outside=smooth(5.3,19,Math.abs(x));
      const river=Math.abs(x-riverX(z));
      const basin=Math.hypot(x,(z+90)*1.21)+n*.55+.13*f;
      const widen=smooth(-99,-105,z);
      const upstream=smooth(4.45+1.55*widen,2.35+1.2*widen,river)*smooth(-126,-117,z);
      const downstream=Math.max(smooth(7.35,5.05,basin),smooth(4.2,2.05,river)*smooth(-68,-76,z));
      const edge=smooth(3,7,Math.abs(x));
      const cut=mix(downstream,upstream,shelf);
      y=mix(2.33,10.83,shelf)-cut*1.38+rolls*.38*edge;
      y=mix(y,1.35+shelf*8.35,(1-edge)*smooth(6,2,Math.abs(z+96)));
      // Pinch the banks in at the lip so the river meets the falling sheets.
      y+=smooth(3.02,4.3,Math.abs(x))*smooth(4.2,1.6,Math.abs(z+96))*1.3;
      y+=outside*(2.35+1.32*wave+2.16*n);
      k-=.28*cut;
      break;
    }
    case 'jungle': y=3.7+1.5*rolls+ridge*1.6;break;
    case 'wetland': {
      const bank=smooth(18,24,Math.hypot(u*.8,v));
      y=1.64+.83*n+.085*f+.37*wave+.28*Math.sin(.65*v+.4*u)+1.72*bank;
      k+=.37*(y-1.64);break;
    }
    case 'desert': {
      const d=u*.34+1.2*Math.sin(.15*v)+.32*n;
      const dune=Math.pow(.5+.5*Math.sin(d+.39*Math.cos(d)),1.47);
      y=4.5+dune*3.2+1.15*wave+.42*n+.054*f;
      y=mix(y,2.92+.12*n,smooth(8,4,Math.hypot(x+118,1.16*(z+141))));
      k=.37+.39*dune+.086*Math.sin(4.1*u+v+3*n)+.13*f;
      break;
    }
    case 'canyon':case 'badlands': {
      const channel=Math.abs(u+7.6*Math.sin(.14*v)+n*2.4);
      const d=r.id==='canyon'?channel:11*ridge+5*Math.sin(.26*v)+4*n;
      y=3.4+.57*rolls+smooth(5,7.3,d)*3.28+smooth(9,11,d)*2.37+
        smooth(12.5,15,d)*3.15+smooth(17,20,d)*2.3;
      k=.52+.26*Math.sin(4.14*y+.3*f)+.1*n+.09*wave;
      break;
    }
    case 'meadow': y=6.35+1.32*rolls+1.28*ridge;break;
    case 'bamboo': y=4.15+rolls+.66*ridge;break;
    case 'volcano': {
      const d=peakDistance(x,z);
      const cone=18.25*Math.pow(smooth(29,3.3,d),1.65);
      const cracks=.47*Math.sin(14*Math.atan2(u,v+5)+d*.42)+.75*n+.31*f;
      y=3.22+cone+cracks*smooth(4,10,d)-4.32*smooth(4.85,3.55,d);
      k=.46+.24*n+.15*f+.25*cracks;break;
    }
    case 'taiga': y=7+1.52*rolls+1.63*ridge;break;
    case 'alpine': {
      const peak=(dx,dz,h)=>h*Math.pow(clamp(1-Math.hypot(u-dx,v-dz)/29),1.3);
      y=7.64+Math.max(peak(0,-3,20.5),peak(-20,7,14.6),peak(19,3,16.4))+
        2.08*n+.36*f+1.46*ridge;
      k=.16+.82*smooth(10,19,y+.69*wave)+.19*f;break;
    }
    case 'tundra': y=6.72+.82*rolls+2.35*ridge;k+=.16*wave;break;
    case 'glacier': {
      const split=Math.abs(Math.sin(.42*x+1.2*Math.sin(.19*z)+.6*n));
      y=9.46+rolls+3.1*smooth(.11,.54,split)+4.13*smooth(-205,-230,z);
      k=.085+.91*split+.1*f;break;
    }
  }
  out.copy(r.dark).lerp(r.light,clamp(k));
  return Math.max(.82,y);
}
function createInterior(scene){
  const step=.64,cols=577,rows=321,width=step*(cols-1),length=step*(rows-1);
  const flat=new THREE.PlaneGeometry(width,length,cols-1,rows-1);
  flat.rotateX(-Math.PI/2);flat.translate(0,0,frontier-length/2);
  const pos=flat.attributes.position,colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
  const c=new THREE.Color(),d=new THREE.Color(),path=new THREE.Color(0xba9059);
  const weights=new Float32Array(inland.length);
  const grass=new THREE.Color(0x96a45f),green=new THREE.Color(0x72ac52),stone=new THREE.Color(0x665a50);
  const sunGrass=new THREE.Color(0xb4c75f);
  const gravel=new THREE.Color(0xe0bd7b),silt=new THREE.Color(0x447271);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    wildRegion(x,z,weights);
    const n=(noise(x*.14,z*.13)-.5)*1.75,f=(noise(x*1.1,z*1.1)-.5)*1.76;
    let y=0;
    c.setRGB(0,0,0);
    for(let k=0;k<weights.length;k++){
      if(!weights[k])continue;
      y+=weights[k]*wildSample(inland[k],x,z,n,f,d);
      c.add(d.multiplyScalar(weights[k]));
    }
    const seam=smooth(frontier,frontier-15-6*Math.sin(.09*x)-4*n,z);
    const coast=coastalRise(x,z);
    y=mix(coast,y,seam);c.lerp(grass,1-seam);
    // A broad, shallow wash runs south from the crystal arch. Lower only the
    // obstructing ridge, leaving the floor and the low ground on either side.
    const u=x-prismCave.x,v=z-prismCave.z;
    if(v>3&&v<34&&Math.abs(u)<17){
      const bend=1.4*Math.sin((v-5)*.24);
      const across=Math.abs(u-bend)+.55*n;
      const width=4.4+2.2*smooth(5,15,v);
      const wash=smooth(3,5.5,v)*smooth(34,21,v)*smooth(width+7,width,across);
      const floor=3.04+2.56*smooth(7,31,v)+.13*n+.045*f+.014*across*across;
      y=mix(y,Math.min(y,floor),wash);
      c.lerp(gravel,wash*(.25+.24*smooth(3.5,.6,across)+.08*f));
    }
    // Ease the green into the riverbank and forest over broad, uneven slopes.
    // Fade the ripples out at the building foundations and the coastal seam.
    const bank=lawnEdge(x,z);
    if(x>2&&x<60&&z> -120){
      const front=smooth(-87,-79,z);
      const bend=front*(1.42*Math.sin(z*.45)+1.5*n);
      const west=smooth(6.5-3.5*front,8.5+3.4*front-bend,x);
      const east=smooth(54+3*front,50-2*front,x-bend);
      // A shallow hollow behind the rear door, flanked by two rolling
      // shoulders. Start the climb beyond both foundations and ease back
      // into the original ridge before the upper trail and lake.
      const hollow=Math.exp(-sq((x-gardenSite.x+1.6)/6.8));
      const toe=-96-3.1*hollow+.66*Math.sin(x*.52);
      const climb=smooth(toe,toe-15-2*Math.sin(x*.34),z);
      const hillside=smooth(8,15,x)*smooth(41,33,x);
      const rear=mix(smooth(-100,-96,z),1-climb,hillside);
      const level=west*east*rear;
      const terrace=smooth(frontier,greenEnd(x)-2+1.4*n,z);
      const ripple=.11*Math.sin(x*.44+z*.27)+.08*Math.cos(z*.62-x*.17)+.12*n;
      const rise=smooth(-94.9,-101,z);
      const folds=.55*Math.sin(.29*x+.23*z)+.28*Math.cos(.48*x-.16*z)+.28*n;
      const crest=11.7+folds-2.7*smooth(26,37,x);
      y=mix(y,crest,hillside*rise*smooth(-120,-108,z));
      y=mix(y,mix(coast,cabinSite.y+front*ripple+rise*hillside*folds*.53,terrace),level);
      const patch=noise(x*.26+3,z*.25);
      const tint=(front*terrace+rise*hillside)*level;
      c.lerp(grass,.6*level).lerp(green,tint*(.7-.32*n));
      c.lerp(sunGrass,tint*(.11+.54*smooth(.35,.86,patch+.25*n)));
    }
    const mx=x-marketSite.x,mz=z-marketSite.z;
    if(mx> -36&&mx<24&&mz> -22&&mz<19){
      const offset=mz-marketLane(mx);
      const edge=Math.max(-28-mx,-9.3-offset,(offset-7)*.7);
      const blend=smooth(-5.8,-7.4,x)*smooth(6.4,0,edge+.52*n)*smooth(frontier,frontier-5,z);
      y=mix(y,marketSite.y,blend);
      let walk=Math.abs(offset)-1.65-.15*Math.cos(mx*.7);
      for(const p of marketFront){
        if(Math.abs(mx-p.u)>4)continue;
        const across=(mx-p.u)*p.c-(mz-p.v)*p.s;
        const forward=(mx-p.u)*p.s+(mz-p.v)*p.c;
        walk=Math.min(walk,Math.max(Math.abs(across)-1.3,-forward,offset-.3));
      }
      c.lerp(grass,blend*.6).lerp(green,blend*(.46+.33*n));
      c.lerp(path,.96*blend*smooth(.85,-.3,walk+.31*n+.2*f));
    }
    const landing=Math.abs(Math.abs(x)-footbridge.halfLength);
    const lane=Math.abs(z-footbridge.z);
    if(landing<3&&lane<3){
      y=mix(y,footbridge.y-.075,smooth(3,.6,landing)*smooth(3,1.15,lane));
      c.lerp(path,smooth(3,.7,landing)*smooth(1.6,.7,lane));
    }
    if(x< -footbridge.halfLength&&x>marketSite.x+marketSite.halfWidth&&lane<2.5){
      const along=smooth(-footbridge.halfLength,marketSite.x+marketSite.halfWidth,x);
      const weight=smooth(2.5,footbridge.halfWidth,lane);
      y=mix(y,footbridge.y-.075*(1-along),weight);
      c.lerp(path,.9*weight);
    }
    y=riverBed(x,z,y);
    // Carve the pool after biome blending: the valley beyond the spring is
    // lower than its waterline, so lift a continuous, uneven rim around it.
    if(Math.abs(x)<18&&z> -139&&z< -108){
      const edge=headwaterBank(x,z,n,f);
      const blend=smooth(7,2,edge)*smooth(-108,-115,z);
      const ridge=smooth(8,1,Math.hypot((x+3)*.74,z+129))*smooth(-1,2.7,edge);
      const depth=mix(1.33,.64,smooth(-120,-113,z));
      const shelf=mix(-depth,1.05,smooth(-2.55,2.55,edge))+.12*n+.04*f;
      y=mix(y,fernSpring.level+shelf+1.86*ridge,blend);
      c.lerp(silt,blend*smooth(.6,-1.6,edge)*.8);
      c.lerp(gravel,blend*smooth(1.55,.1,Math.abs(edge+.22*n))*.72);
    }
    if(Math.abs(x)<13&&Math.abs(z+96)<4){
      const cliff=smooth(3.45,1.3,Math.abs(z+96)+n+.32*f)*smooth(13,8,Math.abs(x));
      c.lerp(stone,cliff*.93).multiplyScalar(1+cliff*(.36*f+.18*Math.sin(y*4)));
    }
    const level=wildWater(x,z);
    if(level===reedLevel){
      y=mix(y,Math.max(y,level+.35+.17*n),smooth(-77,-71,z));
      const edge=easternBank(x,z,n,f);
      if(edge<8){
        const blend=smooth(8,1.7,edge)*smooth(35,39,x)*smooth(158,154,x);
        const shelf=1.95*smooth(-3.75,2.9,edge)-1.17;
        y=mix(y,level+shelf+.1*n+.045*f,blend);
        c.lerp(gravel,.89*smooth(2.2,.35,edge+.3*n));
        c.lerp(silt,.86*smooth(-.1,-2.8,edge));
        // Ease the lake bank into the village terrace before the kayak landing.
        const terrace=smooth(3,0,bank);
        y=mix(y,cabinSite.y,terrace);
        c.lerp(grass,.88*terrace);
      }else if(y<level)c.lerp(stone,.7);
    }else if(y<level)c.lerp(stone,.7);
    if(z>-183&&Math.abs(x)<94&&y>level+.2){
      const verge=bank<2?smooth(2,-1,bank):0;
      const trail=1-smooth(.43,1.42,pathWidth(x,z)+.21*f+verge*(.28*n+.16*f));
      c.lerp(path,trail*.78);
    }
    c.multiplyScalar(.94+.11*f+.12*(noise(3*x,3*z)-.5));
    pos.setY(i,y);colors.setXYZ(i,c.r,c.g,c.b);
  }
  flat.setAttribute('color',colors);flat.computeVertexNormals();
  const bed=new THREE.Mesh(flat,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,flatShading:true}));
  bed.receiveShadow=true;scene.add(bed);
  function height(x,z){
    if(Math.abs(z-footbridge.z)<footbridge.halfWidth&&Math.abs(x)<footbridge.halfLength)return deckHeight(x);
    const u=clamp(x/step+(cols-1)/2,0,cols-1.001),v=clamp(rows-1+(z-frontier)/step,0,rows-1.001);
    const i=Math.floor(u)+Math.floor(v)*cols;
    return mix(mix(pos.getY(i),pos.getY(i+1),u%1),mix(pos.getY(i+cols),pos.getY(i+cols+1),u%1),v%1);
  }
  const updateLiquids=createWildLiquids(scene,height);
  function visible(z,radius){
    bed.visible=z-radius<frontier;
    const start=clamp(Math.floor((z-radius-frontier+length)/step),0,rows-1);
    const end=clamp(Math.ceil((z+radius-frontier+length)/step),0,rows-1);
    flat.setDrawRange(start*(cols-1)*6,(end-start)*(cols-1)*6);
  }
  return {height,visible,updateLiquids};
}
