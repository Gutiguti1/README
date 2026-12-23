// Original, reusable ship designs. Local bow is -Z. X/Y are in beams and
// Z is in ship lengths, so AIS dimensions and the crane clearance test agree.
const T=window.THREE,pi=Math.PI;
const cache=new Map();
const white=0xf8faf7,pearl=0xdce5e7,steel=0x94a8af,glass=0x153c51,
      navy=0x102c46,black=0x202c35,teak=0xc69260,tan=0xdfbc90,orange=0xf67526;

export function design(s){
  if(s.kind==='Passenger')return s.length>=135?'liner':s.length/s.beam<3.3?'catamaran':'ferry';
  if(s.kind==='Cargo')return 'container';
  if(s.kind==='Tanker')return 'tanker';
  if(s.kind==='Tug')return 'tug';
  if(s.kind==='Sailboat')return 'sloop';
  if(s.length>=125)return 'supply';
  if(s.kind==='Service')return 'service';
  if(s.length>=31)return 'yacht';
  if(s.length>=14)return 'cruiser';
  return 'launch';
}

export function boatModel(type,variant,detail,close=false){
  // Replay uses negative IDs. Keep the live vessel's livery.
  variant=Math.abs(variant);
  const key=`${type}:${variant}:${detail}:${close}`;
  if(cache.has(key))return cache.get(key);
  const positions=[],colors=[],tint=new T.Color();
  const ratio=({liner:8,container:6.5,tanker:6,supply:7,yacht:5,tug:2.5,catamaran:2.4})[type]||3.6;
  const accent=[0x17465f,0x097877,0x375678,0x384755][variant];
  function tri(color,a,b,c){
    positions.push(...a,...b,...c);
    tint.setHex(color);
    for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
  }
  function quad(color,a,b,c,d){
    tri(color,a,b,c);tri(color,a,c,d);
  }
  function join(color,lower,upper){
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      quad(color,lower[i],upper[i],upper[j],lower[j]);
    }
  }
  function cap(color,ring,center){
    for(let i=0;i<ring.length;i++)tri(color,center,ring[i],ring[(i+1)%ring.length]);
  }
  function box(color,x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,f=z-d/2,r=z+d/2,t=y+h;
    const p=[a,y,f],q=[b,y,f],u=[b,y,r],v=[a,y,r];
    const P=[a,t,f],Q=[b,t,f],U=[b,t,r],V=[a,t,r];
    quad(color,P,V,U,Q);quad(color,p,P,Q,q);quad(color,q,Q,U,u);
    quad(color,u,U,V,v);quad(color,v,V,P,p);
  }
  // Rails and stays use a circular cross-section in physical space.
  function tube(color,a,b,r){
    if(!detail&&r<.01)return;
    const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],(b[2]-a[2])*ratio).normalize();
    const n=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const m=new T.Vector3().crossVectors(axis,n);
    const edge=p=>[0,1,2,3,4].map(i=>{
      const t=2*pi*i/5,c=r*Math.cos(t),s=r*Math.sin(t);
      return [p[0]+n.x*c+m.x*s,p[1]+n.y*c+m.y*s,p[2]+(n.z*c+m.z*s)/ratio];
    });
    join(color,edge(a),edge(b));
  }
  // Rounded caps for radar domes, tenders, fenders and tanks.
  function pod(color,x,y,z,w,h,d){
    let prev;
    const steps=detail?6:3,count=detail?12:6;
    for(let i=0;i<=steps;i++){
      const a=pi*(i/steps-.5),k=Math.cos(a)/2;
      const ring=Array.from({length:count},(_,j)=>{
        const b=j*2*pi/count;
        return [x+w*k*Math.cos(b),y+h*.5*Math.sin(a),z+d*k*Math.sin(b)];
      });
      if(prev)join(color,prev,ring);
      prev=ring;
    }
  }
  // Rounded decks can step back at either end, giving the glass a rake.
  function deck(color,y,h,front,back,width,rake=0,taper=1,x=0,round=.26){
    function loop(level,f,b,w){
      const rx=w*round,rz=Math.min((b-f)*.38,rx/ratio);
      const ring=[],steps=detail?5:2;
      for(let i=0;i<4;i++){
        const cx=x+(i===0||i===3?1:-1)*(w/2-rx),cz=i<2?b-rz:f+rz;
        for(let j=0;j<=steps;j++){
          const a=(i+j/steps)*pi/2;
          ring.push([cx+rx*Math.cos(a),level,cz+rz*Math.sin(a)]);
        }
      }
      return ring;
    }
    const bottom=loop(y,front,back,width),top=loop(y+h,front+rake,back,width*taper);
    join(color,bottom,top);
    cap(color,top,[x,y+h,(front+rake+back)/2]);
    cap(color,bottom,[x,y,(front+back)/2]);
  }
  // Loft curved sections through keel, waterline, flared topsides and gunwale.
  function hull(color,height,bowLength,sternWidth,offset=0,breadth=1){
    const samples=detail?32:14;
    const sheer=height*.29;
    function point(t,side,y,scale){
      const bow=Math.max(0,1-t/bowLength),stern=Math.max(0,(t-.77)/.23);
      const half=.5*(1-bow*bow)*(1-(1-sternWidth)*stern**3);
      const rise=sheer*bow**2*Math.max(0,y/height);
      return [offset+side*scale*breadth*half,y+rise,t-.5+bow*(1-scale)*.16];
    }
    const ring=(y,scale)=>Array.from({length:2*(samples+1)},(_,i)=>
      i<=samples?point(i/samples,1,y,scale):point((samples*2+1-i)/samples,-1,y,scale));
    let prev=ring(-.18,.54);
    const layers=[[0x803a35,.014,.86],[navy,.033,.9]];
    if(type==='liner'){
      // Build the accent stripe into the hull so it cannot flicker against it.
      const scale=y=>.9+.073*(y-.033)/(height*.65-.033);
      layers.push([color,.071,scale(.071)],[variant?navy:0xc5ab75,.09,scale(.09)]);
    }
    layers.push([color,height*.65,.973],[color,height,.998],[white,height+.012,1]);
    for(const [c,y,w] of layers){
      const next=ring(y,w);
      join(c,prev,next);prev=next;
    }
    const floor=ring(height+.013,.94);
    join(white,prev,floor);
    cap(type==='container'||type==='tanker'?0x798084:tan,floor,[offset,height+.013,0]);
    if(!detail)return;
    const railHeight=Math.min(.16,.115/ratio*3.4);
    for(const side of [-1,1]){
      let last;
      for(let i=0;i<=samples;i++){
        const p=point(i/samples,side,height+.013,.98),q=[p[0],p[1]+railHeight,p[2]];
        if(i%2===0)tube(steel,p,q,.007/ratio);
        if(last)tube(white,last,q,.009/ratio);
        last=q;
      }
    }
  }
  function mast(y,z,h){
    box(white,0,y,z,.022,h,.022/ratio);
    tube(white,[-.115,y+h*.7,z],[.115,y+h*.7,z],.008);
    tube(steel,[0,y,z-.045],[0,y+h*.7,z],.004);
    box(black,0,y+h*.8,z,.15,.019,.008);
    pod(white,0,y+h,z,.041,.041,.041/ratio);
    if(close){
      for(const s of [-1,1]){
        tube(steel,[s*.087,y+h*.7,z],[s*.087,y+h*1.14,z],.003);
        pod(s<0?0xcc402e:0x279d75,s*.114,y+h*.72,z,.022,.022,.022/ratio);
      }
      box(pearl,0,y+h*.43,z,.21,.014,.017);
    }
  }
  function railing(x,y,start,end,height,posts){
    for(const k of [.5,1])tube(white,[x,y+k*height,start],[x,y+k*height,end],.0028);
    for(let i=0;i<=posts;i++){
      const z=start+(end-start)*i/posts;
      tube(steel,[x,y,z],[x,y+height,z],.0027);
    }
  }
  function cabin(y,h,f,b,w,rake){
    deck(white,y,h*.36,f,b,w,.009);
    deck(glass,y+h*.36,h*.55,f+.009,b-.009,w*.99,rake,.87);
    deck(white,y+h*.91,h*.09,f+rake-.013,b+.018,w*.98);
    if(detail)for(const s of [-1,1]){
      for(let j=1;j<5;j++){
        const z=f+rake+.02+(b-f-rake-.06)*j/5;
        tube(pearl,[s*w*.496,y+h*.36,z],[s*w*.431,y+h*.91,z],.007);
      }
    }
    if(close)for(let i=-2;i<=2;i++){
      const x=i*w*.105;
      tube(white,[x,y+h*.35,f+.007],[x*.87,y+h*.92,f+rake+.007],.005);
    }
  }
  function motors(count){
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*.205;
      deck(black,.03,.23,.473,.543,.127,0,.83,x);
      deck(0x303f4e,.214,.19,.463,.54,.18,.012,.91,x);
      deck(steel,.365,.014,.476,.541,.171,0,1,x);
    }
  }
  function yacht(){
    const big=type==='yacht',sail=type==='sloop',open=type==='launch',service=type==='service';
    const h=sail ? .224 : big ? .34 : .263;
    hull(sail||variant===0?white:accent,h,sail ? .43 : .35,sail ? .45 : .78);
    if(close){
      pod(steel,0,h+.055,-.376,.085,.06,.028);
      tube(black,[0,h+.064,-.38],[0,h+.098,-.482],.008);
      for(const s of [-1,1]){
        box(pearl,s*.355,h+.018,.35,.06,.03,.013);
        tube(steel,[s*.355,h+.053,.322],[s*.355,h+.053,.378],.009);
      }
    }
    if(detail)for(const side of [-1,1]){
      for(let i=0;i<(big?14:5);i++){
        const z=-.139+i*(big ? .039 : .1);
        pod(glass,side*.485,h*.66,z,.025,big ? .048 : .062,big ? .027 : .052);
      }
      for(const z of [-.13,.21,.389])box(steel,side*.428,h+.015,z,.027,.018,.04);
    }
    if(sail){
      cabin(h+.012,.179,-.26,.184,.65,.035);
      deck(navy,h+.018,.047,.21,.395,.49);
      const top=h+3.9;
      box(white,0,h,-.07,.024,3.9,.007);
      box(pearl,0,h+.56,.107,.041,.058,.36);
      pod(accent,0,h+.617,.105,.089,.098,.337);
      for(const side of [-1,1]){
        tube(steel,[0,top,-.07],[side*.43,h+.02,-.013],.004);
        tube(white,[0,top,-.07],[0,h+.067,side*.462],.005);
      }
      for(const y of [1.5,2.61])box(white,0,y,-.07,.5,.017,.007);
      return;
    }
    if(open){
      deck(white,h+.014,.109,-.35,-.22,.39);
      deck(tan,h+.125,.023,-.34,-.225,.369);
      cabin(h+.013,.324,-.154,.084,.42,.053);
      for(const s of [-1,1])for(const z of [-.08,.11])
        tube(steel,[s*.169,h+.02,z],[s*.21,.925,z+.036],.012);
      deck(white,.919,.035,-.129,.186,.632,.012);
      deck(accent,.954,.014,-.097,.15,.515);
      deck(white,h+.015,.228,.14,.21,.61);
      deck(white,h+.016,.144,.354,.437,.648);
      deck(tan,h+.16,.046,.354,.437,.632);
      motors(variant===2?3:2);
      return;
    }
    const floor=h+.015,sport=!big&&!service&&variant===1;
    const aft=big ? .315 : sport ? .139 : .209;
    const cabinHeight=big ? .293 : sport ? .251 : .332;
    deck(white,floor,.102,-.34,.398,.779,.045,.96);
    cabin(floor+.102,cabinHeight,-.256,aft,.794,sport ? .116 : .078);
    const upper=floor+.102+cabinHeight;
    deck(sport?accent:white,upper,.018,sport ? -.153 : -.173,aft+.037,.743);
    if(big||service||variant===2){
      const flybridge=big ? .244 : .21;
      cabin(upper+.018,flybridge,-.154,.164,.652,.054);
      const roof=upper+.018+flybridge;
      for(const side of [-1,1]){
        pod(white,.177*side,roof+.063,.09,.117,.134,.117/ratio);
        tube(white,[.29*side,roof,.128],[.218*side,roof+.167,.169],.021);
      }
      deck(service?orange:white,roof+.154,.029,.062,.192,.487);
      mast(roof+.177,.151,.229);
    }else if(variant===0){
      // Open flybridge: curved windbreak, helm seats and a cantilevered hardtop.
      deck(teak,upper+.018,.012,-.097,.211,.651);
      deck(glass,upper+.03,.089,-.108,-.061,.581,.019,.91);
      for(const s of [-1,1]){
        deck(tan,upper+.03,.09,-.042,.004,.176,0,1,s*.137);
        deck(white,upper+.03,.114,.109,.172,.224,0,1,s*.157);
        tube(steel,[s*.247,upper+.03,-.028],[s*.231,upper+.34,.025],.014);
        tube(white,[s*.269,upper+.03,.168],[s*.222,upper+.34,.107],.024);
      }
      deck(white,upper+.34,.029,-.045,.17,.601);
      deck(accent,upper+.369,.007,-.01,.129,.456);
      mast(upper+.376,.108,.205);
    }else{
      for(const s of [-1,1]){
        deck(glass,upper+.018,.009,-.104,.046,.232,0,1,s*.128);
        tube(white,[s*.344,upper+.01,.113],[s*.284,upper+.13,.154],.019);
      }
      deck(white,upper+.123,.025,.142,.179,.594);
      pod(white,.128,upper+.185,.157,.103,.086,.032);
      mast(upper+.145,.153,.179);
    }
    // Foredeck sun pads, inset aft seating and a low swim platform.
    for(const s of [-1,1]){
      deck(tan,floor+.102,.034,-.329,-.25,.195,0,1,s*.102);
      deck(white,floor+.136,.025,-.279,-.249,.191,0,1,s*.102);
    }
    deck(teak,floor+.103,.008,aft+.002,.389,.657);
    if(!big){
      deck(tan,floor+.111,.074,.293,.367,.584);
      deck(white,floor+.168,.094,.344,.373,.601);
      for(const s of [-1,1])deck(white,floor+.112,.111,.247,.358,.069,0,1,s*.289);
      if(detail)for(let k=-5;k<=5;k++)box(0xac804e,k*.046,floor+.111,aft/2+.195,.002,.001,.385-aft);
    }
    deck(teak,.142,.055,.44,.52,.671);
    for(let j=0;j<4;j++)box(white,0,.174+j*.042,.484-j*.019,.445,.04,.019);
    if(close){
      for(const x of [.205,.307])tube(steel,[x,.05,.513],[x,.24,.513],.008);
      for(const y of [.08,.144,.208])box(steel,.256,y,.516,.115,.008,.006);
      if(big)for(const s of [-1,1]){
        railing(s*.36,upper+.019,-.082,.291,.072,9);
        box(tan,s*.205,upper+.021,.234,.177,.049,.074);
        box(white,s*.205,upper+.07,.264,.18,.043,.012);
      }
    }
    if(service)for(const s of [-1,1])box(s<0?0xc72c22:0x288aff,s*.095,upper+.257,-.05,.113,.037,.022);
  }
  function passenger(){
    const cat=type==='catamaran';
    if(cat){
      for(const side of [-1,1])hull(accent,.162,.285,.82,.347*side,.274);
      deck(white,.135,.068,-.351,.47,.972,0,1,0,.09);
    }else hull(accent,.249,.284,.823);
    const y=cat ? .204 : .265,h=cat ? .16 : .273;
    cabin(y,h,-.295,.398,.864,.041);
    deck(white,y+h,.029,-.299,.436,.935);
    cabin(y+h+.028,h*.89,-.233,.065,.652,.046);
    mast(y+h*1.89+.029,-.022,.204);
    for(const s of [-1,1]){
      for(let i=0;i<4;i++)pod(orange,s*.439,y+h+.061,.118+i*.063,.052,.065,.056);
      if(detail)for(let j=0;j<6;j++)box(pearl,s*.166,y+h+.028,.129+j*.044,.26,.056,.021);
      if(close)railing(s*.368,y+h+.029,.071,.405,.093,9);
    }
  }
  function liner(){
    hull(variant===0?navy:white,.405,.239,.762);
    // Set back successive passenger decks and round both ends. Leave the
    // forecastle exposed, and step the aft terraces down toward the stern.
    const floors=10;
    for(let j=0;j<floors;j++){
      const y=.419+j*.084,f=-.361+j*.0048,b=.462-j*.009;
      const w=.915-j*.003;
      deck(j===0?navy:glass,y,.069,f,b,w,.004,.991,0,.39);
      deck(white,y+.069,.015,f-.003,b+.004,w+.041,0,1,0,.39);
      deck(0x75a7b8,y+.002,.024,f-.001,b+.001,w+.015,0,1,0,.39);
      if(detail&&j>0)for(const side of [-1,1]){
        for(let i=0;i<52;i++){
          const z=f+.054+i*(b-f-.108)/51;
          box(i%6===0?white:pearl,side*w*.5,y+.021,z,.022,.049,.00142);
        }
      }
    }
    for(const s of [-1,1]){
      for(let i=0;i<12;i++){
        const z=-.265+i*.054;
        pod(orange,s*.489,.456,z,.101,.115,.046);
        deck(white,.482,.023,z-.017,z+.017,.087,0,1,s*.489);
        if(close){
          box(navy,s*.532,.469,z,.011,.018,.03);
          for(const dir of [-1,1]){
            const hook=z+dir*.014;
            tube(steel,[s*.452,.542,hook],[s*.514,.533,hook],.006);
            tube(steel,[s*.514,.533,hook],[s*.514,.492,hook],.002);
          }
        }
      }
      if(detail)for(let j=0;j<3;j++)for(let i=0;i<66;i++){
        const z=-.25+i*.0103;
        box(variant?navy:0x718a9c,s*(.477+j*.004),.21+j*.059,z,.022,.025,.0056);
      }
    }
    const y=.419+floors*.084;
    if(close){
      for(const side of [-1,1]){
        railing(side*.435,y+.027,.216,.331,.036,8);
        railing(side*.424,y+.139,-.13,.195,.034,18);
        for(let i=0;i<18;i++){
          const z=-.118+i*.017;
          box(white,side*.387,y+.134,z,.085,.018,.006);
          box(0x5696ae,side*.387,y+.152,z,.077,.006,.0054);
        }
        for(let i=0;i<5;i++){
          const z=.218+i*.021;
          box(teak,side*.241,y+.036,z,.083,.013,.012);
          box(pearl,side*.269,y+.049,z,.024,.024,.012);
        }
      }
      for(let j=-8;j<=8;j++)box(white,j*.039,y+.025,-.361,.006,.076,.009);
      for(const x of [-.13,.13]){
        box(steel,x,.436,-.408,.046,.035,.018);
        tube(white,[x,.469,-.408],[x,.48,-.443],.007);
      }
    }
    deck(white,y,.026,-.349,.381,.937);
    deck(teak,y+.026,.007,-.214,.349,.874);
    deck(glass,y+.025,.074,-.356,-.283,1.084,-.009,.998);
    deck(white,y+.099,.021,-.369,-.28,1.122);
    cabin(y+.026,.146,-.286,-.157,.748,.023);
    mast(y+.172,-.226,.269);
    for(const side of [-1,1]){
      deck(white,y+.03,.107,-.149,.214,.099,0,1,.39*side);
      pod(white,side*.239,y+.23,-.183,.151,.151,.019);
      pod(white,side*.214,y+.125,.117,.116,.116,.015);
      if(detail)for(let i=0;i<22;i++)box(0x4f8caa,side*.275,y+.036,-.117+i*.009,.067,.015,.006);
    }
    for(const z of [-.068,.262]){
      deck(white,y+.032,.022,z-.051,z+.051,.341,0,1,0,.426);
      deck(0x31bfc4,y+.054,.009,z-.045,z+.045,.279,0,1,0,.425);
    }
    deck(white,y+.033,.122,.117,.211,.56);
    deck([navy,0xb83939,0x214967,0x155570][variant],y+.155,.215,.126,.202,.406,.023,.81);
    deck(black,y+.369,.043,.148,.205,.362);
    for(const x of [-.092,0,.092])pod(black,x,y+.416,.18,.084,.083,.019);
  }
  function tug(){
    hull(navy,.245,.247,.736);
    deck(black,.213,.084,-.428,.483,1.005,0,1,0,.415);
    cabin(.301,.244,-.273,.17,.72,.037);
    cabin(.545,.221,-.245,.064,.645,-.02);
    deck(orange,.764,.046,-.282,.087,.691);
    mast(.81,-.043,.32);
    for(const s of [-1,1]){
      deck(orange,.305,.294,.095,.196,.127,.023,.94,s*.268);
      deck(black,.599,.069,.123,.196,.124,0,1,s*.268);
      for(let i=0;i<7;i++)pod(black,s*.49,.219,-.245+i*.093,.092,.198,.078);
    }
    pod(black,0,.23,-.429,.689,.22,.145);
    deck(steel,.307,.095,.235,.393,.413);
    box(orange,0,.404,.33,.314,.065,.052);
    if(close){
      for(const s of [-1,1])railing(s*.409,.301,.204,.409,.116,5);
      tube(steel,[-.147,.51,.303],[.147,.51,.303],.059);
      for(let i=-4;i<=4;i++)tube(tan,[i*.026,.51,.303],[i*.026+.015,.51,.303],.069);
    }
  }
  function merchant(){
    const tanker=type==='tanker',cargo=type==='container';
    hull(type==='supply'?white:tanker?0x91352c:accent,.298,.212,.67);
    deck(white,.31,.05,-.459,-.361,.424,0,1,0,.477);
    mast(.357,-.408,.162);
    if(cargo){
      const palette=[0x94392d,0xc94e35,0x206282,0x267c80,0xdedbcd,0xd4912d,0x274861,0x697d4f];
      let seed=variant+14;
      const rand=()=>((seed=seed*16807%2147483647)/2147483647);
      const bays=variant%2?15:13,across=variant%2?13:11;
      const len=.663/bays,w=.891/across;
      for(let j=0;j<bays;j++){
        const tier=2+Math.floor(rand()*3);
        for(let i=0;i<across;i++){
          if(j===0&&(i===0||i===across-1))continue;
          const stack=tier+(rand()>.75?1:0);
          const x=(i-(across-1)/2)*w,z=-.337+(j+.5)*len;
          for(let k=0;k<stack;k++){
            const color=palette[Math.floor(rand()*palette.length)];
            if(detail||k===stack-1)box(color,x,.311+(detail?k*w:0),z,w*.962,w*(detail ? .968 : stack-.032),len*.951);
          }
        }
      }
    }else if(tanker){
      for(let i=0;i<7;i++){
        const z=-.296+i*.093;
        for(const s of [-1,1])deck(0xab4d36,.311,.055,z-.038,z+.038,.386,0,1,s*.238);
        tube(steel,[-.42,.395,z],[.42,.395,z],.012);
      }
      for(let i=-3;i<=3;i++)box(i%2?steel:pearl,.043*i,.404,0,.026,.028,.69);
    }else{
      for(let i=0;i<4;i++)cabin(.31+i*.082,.082,-.311+i*.012,.348,.81-i*.028,.005);
    }
    const base=cargo||tanker ? .311 : .64,z=cargo||tanker ? .39 : .31;
    const floors=cargo||tanker?6:3;
    for(let i=0;i<floors;i++){
      const y=base+i*.084;
      deck(white,y,.084,z-.044,z+.034,.65);
      box(glass,0,y+.037,z-.0445,.541,.026,.002);
      for(const s of [-1,1])box(steel,s*.328,y+.073,z,.054,.01,.066);
      if(detail)for(let j=-5;j<=5;j++)box(white,j*.049,y+.037,z-.046,.02,.026,.003);
    }
    const y=base+floors*.084;
    deck(glass,y,.073,z-.05,z+.012,.951,-.005);
    deck(white,y+.073,.019,z-.059,z+.022,.985);
    mast(y+.092,z-.009,.237);
    deck(0xb94836,base,.433,z+.033,z+.077,.283);
    deck(black,base+.433,.057,z+.033,z+.077,.285);
    if(close){
      for(let i=-8;i<=8;i++)box(white,i*.042,y,z-.055,.006,.076,.009);
      for(const s of [-1,1]){
        railing(s*.46,y+.094,z-.044,z+.008,.031,4);
        for(let i=0;i<floors;i++){
          for(let j=0;j<3;j++)box(glass,s*.326,base+i*.084+.033,z-.027+j*.016,.004,.024,.009);
        }
        for(const dz of [-.014,.014]){
          tube(white,[s*.32,base+.213,z+dz],[s*.395,base+.203,z+dz],.008);
          tube(steel,[s*.39,base+.203,z+dz],[s*.39,base+.132,z+dz],.002);
        }
        box(white,s*.371,base+.15,z,.083,.022,.028);
      }
      if(tanker)for(let j=-3;j<=3;j++){
        box(orange,.226,.366,j*.093,.063,.051,.012);
        tube(steel,[.226,.417,j*.093],[.094,.417,j*.093],.008);
      }
    }
    for(const s of [-1,1])pod(orange,s*.364,base+.113,z,.108,.096,.041);
  }
  if(type==='liner')liner();
  else if(type==='catamaran'||type==='ferry')passenger();
  else if(type==='tug')tug();
  else if(['container','tanker','supply'].includes(type))merchant();
  else yacht();

  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  mesh.computeBoundingBox();
  cache.set(key,mesh);
  return mesh;
}
