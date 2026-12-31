// Passive bearings follow camera rotation without creating a walking route.
function createWaypointCompass(id,action){
  const compass=$(id),arrow=compass.querySelector('svg'),label=compass.querySelector('span');
  compass.onclick=typeof action==='function'?action:()=>minimap.open(false,action);
  return (target,name,arrived=false)=>{
    compass.hidden=!target||!!lens||!!voyage;
    if(compass.hidden)return;
    const dx=target.x-player.x,dz=target.z-player.z;
    arrow.style.visibility=arrived?'hidden':'visible';
    arrow.style.transform=`rotate(${Math.atan2(dx,-dz)+view.yaw}rad)`;
    const text=`${name} · ${arrived?'At release site':`${Math.ceil(Math.hypot(dx,dz))} m`}`;
    if(label.textContent!==text)label.textContent=text;
  };
}

// The HUD and full atlas share terrain, discovery history and waypoints.
function createMinimap(){
  const mini=$('miniChart');
  $('miniMap').onclick=()=>open();
  const base=document.createElement('canvas');
  const scale=2,w=base.width=world.width*scale,h=base.height=world.length*scale;
  const ctx=base.getContext('2d'),image=ctx.createImageData(w,h);
  const chartX=x=>(x-world.west)*scale,chartY=z=>(z-world.north)*scale;
  const palette={
    cove:[0xffda96,0x9aa867,0x77604e],
    rust:[0xc07850,0x847239,0x6b3b34],
    moss:[0x96c169,0x448053,0x31584a],
    wells:[0xe0bd81,0xbb996a,0x916949],
    flats:[0xf2daab,0xb6ac77],basalt:[0x675d69,0x483e4c],kelp:[0x9eaf79,0x406e51],
    caves:[0x9d90a2,0x675971],coral:[0xffdfac,0xe09978],mangrove:[0x81a468,0x457956]
  };
  // Bake the same soft, irregular habitat transitions used by the ground.
  const coastRow=chartY(frontier);
  const colors=[new Uint32Array(w*h),new Uint32Array(w*h)];
  const weights=new Float32Array(inland.length);
  const tint=(a,b,f)=>(Math.round(mix(a>>16,b>>16,f))<<16)|
    (Math.round(mix(a>>8&255,b>>8&255,f))<<8)|Math.round(mix(a&255,b&255,f));
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const x=world.west+i/scale,z=world.north+j/scale;
    const land=z<frontier-16?1:z>frontier+16?0:smooth(7,-7,z-inlandEdge(x));
    let ground=0;
    if(land){
      wildRegion(x,z,weights);
      let red=0,green=0,blue=0;
      for(let n=0;n<weights.length;n++)if(weights[n]){
        const rgb=inland[n].mapColor;
        red+=(rgb>>16)*weights[n];green+=(rgb>>8&255)*weights[n];blue+=(rgb&255)*weights[n];
      }
      ground=(red<<16)|(green<<8)|blue;
    }
    if(land<1){
      const {a,b,f}=biomes(x,z);
      for(let n=0;n<2;n++){
        const coast=tint(palette[a.id][n],palette[b.id][n],f);
        colors[n][k/4]=tint(coast,ground,land);
      }
    }else if(j>=coastRow)colors[0][k/4]=colors[1][k/4]=ground;
    if(j>=coastRow)continue;
    const alt=shore.height(x,z);
    const color=alt<wildWater(x,z)?0x59bfd2:lavaWidth(x,z)>0?0xf35a25:land===1?ground:colors[1][k/4];
    const slope=shore.height(x+.58,z+.58)-shore.height(x-.58,z-.58);
    const l=clamp(.84+.34*slope+.12*Math.sin(alt*2.4),.46,1.23);
    image.data[k]=(color>>16)*l;image.data[k+1]=((color>>8)&255)*l;
    image.data[k+2]=(color&255)*l;image.data[k+3]=255;
  }
  // The chart remembers a trail of visited cells, not screenshots of the coast.
  const fog=document.createElement('canvas');fog.width=w;fog.height=h;
  const mask=fog.getContext('2d');
  const dark='#102e39';
  mask.fillStyle=dark;mask.fillRect(0,0,w,h);
  mask.globalCompositeOperation='destination-out';
  const brush=document.createElement('canvas'),radius=scale*16;
  brush.width=brush.height=radius*2;
  const ink=brush.getContext('2d');
  const fade=ink.createRadialGradient(radius,radius,scale*11,radius,radius,radius);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
  ink.fillStyle=fade;ink.fillRect(0,0,brush.width,brush.height);
  const visited=new Set();
  function uncover(id){
    visited.add(id);
    const x=(id%160)*4+2,y=Math.floor(id/160)*4+2;
    mask.drawImage(brush,x-radius,y-radius);
  }
  try{
    const saved=worldStorage.getItem('wild-atlas:trail');
    if(saved)JSON.parse(saved).forEach(uncover);
    else JSON.parse(worldStorage.getItem('drift-cove:trail')||'[]').forEach(id=>uncover(id+160*80));
  }catch{}
  const saveTrail=()=>worldStorage.setItem('wild-atlas:trail',JSON.stringify([...visited]));
  const terrain=shore.bed.geometry.attributes.position.array;
  const xs=Int32Array.from({length:w},(_,i)=>Math.round((i/scale+world.west)/world.step+(world.cols-1)/2));
  const rows=Int32Array.from({length:h},(_,i)=>Math.round((i/scale+world.north)/world.step+(world.rows-1)/2)*world.cols);
  const stride=3*world.cols;
  let lastLevel=Infinity,lastPaint=-Infinity;
  function paint(){
    const level=shore.tide;
    if(Math.abs(level-lastLevel)<.035 && time-lastPaint<4)return;
    lastLevel=level;lastPaint=time;
    const pixels=image.data;
    for(let j=coastRow,k=4*coastRow*w;j<h;j++)for(let i=0;i<w;i++,k+=4){
      const x=world.west+i/scale,z=world.north+j/scale;
      const water=z< -56&&Math.abs(x)<12?level*smooth(frontier,-56,z):level;
      const p=3*(rows[j]+xs[i])+1,alt=terrain[p]-water;
      const color=alt<-.85?0x206c84:alt<-.48?0x329baa:alt<0?0x65c8bc:
        alt<.075?0xffefcb:colors[alt<.83?0:1][k/4];
      const light=clamp(1+(terrain[p+stride]-terrain[p-stride]+terrain[p-3]-terrain[p+3])*.42,.67,1.1);
      pixels[k]=(color>>16)*light;
      pixels[k+1]=((color>>8)&255)*light;
      pixels[k+2]=(color&255)*light;
      pixels[k+3]=255;
    }
    ctx.putImageData(image,0,0);
    ctx.fillStyle='#60574c';
    for(const b of obstacles){
      if(!inBounds(b.x,b.z)||b.top<level)continue;
      ctx.beginPath();ctx.ellipse(chartX(b.x),chartY(b.z),b.r*scale,b.r*scale*.84,-.45,0,2*Math.PI);ctx.fill();
    }
  }
  // Offset labels from trailheads, lakes and peaks instead of lining
  // them up in rows. Hit testing uses the same positions as the text.
  const labels=habitats.map(r=>{
    const t=territory[inland.indexOf(r)];
    const x=t?mix(r.x,t.x,.8):r.x;
    const z=t?r===homeBase?-104:r.z-6+1.5*(t.z-r.z):
      r.island?r.z+16+4*Math.sin(x*.16):r.z-19+4*Math.sin(x*.14);
    return {r,x,z};
  });
  function draw(canvas,focus){
    const c=canvas.getContext('2d');
    const x=chartX(player.x),y=chartY(player.z);
    const local=canvas===mini,span=local?scale*48:w,s=span/canvas.clientWidth;
    const zoom=canvas.width/span;
    c.setTransform(zoom,0,0,zoom,0,0);
    if(local){
      c.fillStyle=dark;c.fillRect(0,0,span,span);
      c.translate(span/2-x,span/2-y);
    }
    c.drawImage(base,0,0);
    if(!local){
      c.strokeStyle='#ffffffc4';c.lineWidth=1.3*s;
      c.beginPath();
      for(const p of view.corners)c.lineTo(chartX(p.x),chartY(p.z));
      c.closePath();c.stroke();
    }
    function dot(u,v,r,color){
      c.beginPath();c.arc(chartX(u),chartY(v),r*s,0,Math.PI*2);
      c.fillStyle=color;c.fill();c.strokeStyle='#fff9e9';c.lineWidth=1.8*s;c.stroke();
    }
    for(const a of encounters)if((!local||Math.abs(a.x-player.x)<25&&Math.abs(a.z-player.z)<25)&&guide.has(a))dot(a.x,a.z,3,'#12534b');
    for(const g of photography.gear)if(g.placed){
      dot(g.x,g.z,8,g.photos.length?'#c66224':'#254d44');
      c.save();c.translate(chartX(g.x),chartY(g.z));c.scale(s,s);
      c.strokeStyle='#fff9e9';c.lineWidth=1.5;
      if(g.tower){
        c.strokeRect(-4,-4,8,3);
        c.beginPath();c.moveTo(-2,-1);c.lineTo(-4,4);c.moveTo(2,-1);c.lineTo(4,4);c.stroke();
      }else if(g.blind){
        c.beginPath();c.moveTo(-4,3);c.lineTo(0,-4);c.lineTo(4,3);c.closePath();c.stroke();
      }else{
        c.strokeRect(-4.6,-3,9.2,6.5);c.beginPath();c.arc(0,.25,1.5,0,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    c.textAlign='center';c.textBaseline='middle';
    for(const d of docks){
      dot(d.x,d.z,10,'#184e62');
      c.fillStyle='white';c.font=`${15*s}px system-ui`;
      c.fillText('⚓︎',chartX(d.x),chartY(d.z));
    }
    for(const r of reefs){
      c.fillStyle='#4ed5bd55';
      c.beginPath();c.ellipse(chartX(r.x),chartY(r.z),r.rx*scale,r.rz*scale,0,0,Math.PI*2);c.fill();
      dot(r.x,r.z,10,'#c95140');
      c.save();c.translate(chartX(r.x),chartY(r.z));c.scale(s,s);
      c.lineWidth=1.8;c.lineCap='round';c.strokeStyle='#fff9e9';
      c.beginPath();c.moveTo(0,6);c.lineTo(0,-6);c.moveTo(0,2);c.lineTo(-5,-1);c.lineTo(-5,-4);
      c.moveTo(0,-1);c.lineTo(5,-3);c.lineTo(5,-6);c.stroke();c.restore();
    }
    for(const p of restoration.plots)dot(p.x,p.z,4,'#e96950');
    for(const site of exploration.sites){
      dot(site.x,site.z,7,'#176c9d');
      c.save();c.translate(chartX(site.x),chartY(site.z));c.scale(s,s);
      c.fillStyle='#ffdb75';c.rotate(.7);c.beginPath();c.ellipse(0,0,1.95,5.6,0,0,Math.PI*2);c.fill();
      c.fillStyle='#1e546b';c.fillRect(-1,-1.5,2,3);c.restore();
    }
    function wonderPin(site,active=false){
      dot(site.x,site.z,active?11:7,!active&&exploration.visited(site)?'#a14b28':'#675685');
      c.fillStyle=active?'#ffdf8a':'#fff9e9';c.font=`700 ${(active?17:12)*s}px system-ui`;
      c.fillText('✦',chartX(site.x),chartY(site.z));
    }
    for(const site of wonders.sites)wonderPin(site);
    function house(site,color){
      c.save();
      c.translate(chartX(site.x),chartY(site.z));c.scale(s,s);
      c.fillStyle=color;c.strokeStyle='#563733';c.lineWidth=1.5;
      c.beginPath();c.moveTo(-5,5);c.lineTo(-5,-1);c.lineTo(0,-6);
      c.lineTo(5,-1);c.lineTo(5,5);c.closePath();c.fill();c.stroke();
      c.fillStyle='#185753';c.fillRect(-1.5,1,3,4);
      c.restore();
    }
    house(cabinSite,'#ffdc92');
    for(const site of residents.sites)if(site.unlocked)house(site,'#ffad9c');
    house(collectionSite,'#abf7be');
    const release=rehab.releaseTarget();
    c.save();
    c.translate(chartX(rehabSite.x),chartY(rehabSite.z));c.scale(s,s);
    c.fillStyle='#126351';c.beginPath();c.arc(0,0,5.8,0,Math.PI*2);c.fill();
    c.fillStyle='#fffae7';c.fillRect(-3.8,-1.2,7.6,2.4);c.fillRect(-1.2,-3.8,2.4,7.6);
    c.restore();
    c.save();
    c.translate(chartX(marketSite.x),chartY(marketSite.z));c.scale(s,s);
    c.fillStyle='#81482d';c.fillRect(-5,-1,10,6);
    for(let j=0;j<5;j++){
      c.fillStyle=j%2?'#fff5cc':'#e9673a';c.fillRect(-6+j*2.4,-5,2.5,5);
    }
    c.restore();
    // Hide landmarks as well as terrain. Only active navigation can cross fog.
    c.drawImage(fog,0,0);
    if(!local){
      const narrow=canvas.clientWidth<600;
      c.font=`bold ${(narrow?11:13)*s}px Georgia`;
      c.lineWidth=3*s;c.strokeStyle='#163b43';c.fillStyle='#fff9e9';
      for(const {r,x,z} of labels){
        if(!discoveries.has(r.id))continue;
        const lines=narrow?r.name.split(' '):[r.name];
        lines.forEach((text,i)=>{
          const baseline=chartY(z)+(i-(lines.length-1)/2)*12*s;
          c.strokeText(text,chartX(x),baseline,112);c.fillText(text,chartX(x),baseline,112);
        });
      }
    }
    if(parkedBoat){
      const {x:u,z:v}=parkedBoat;
      dot(u,v,10,'#e79529');
      c.fillStyle='#163b43';c.font=`bold ${15*s}px system-ui`;
      c.fillText('⚓︎',chartX(u),chartY(v));
    }
    if(route.length){
      c.beginPath();c.moveTo(x,y);
      for(const p of route)c.lineTo(chartX(p.x),chartY(p.z));
      c.strokeStyle='#fff9e9';c.lineWidth=2.1*s;c.setLineDash([4*s,3*s]);c.stroke();c.setLineDash([]);
      const goal=route.at(-1);dot(goal.x,goal.z,4,'#e65b37');
    }
    if(tracking)dot(tracking.x,tracking.z,6.5,'#f5b21c');
    if(visitors.leader){
      const p=visitors.leader.body.position;
      dot(p.x,p.z,local?5:8,'#5646a2');
    }
    if(exploration.waypoint&&(!focus||focus==='wonder'))wonderPin(exploration.waypoint,true);
    c.save();
    c.translate(local?x:clamp(x,10*s,w-10*s),local?y:clamp(y,10*s,h-10*s));
    c.rotate(-walker.body.rotation.y);c.scale(s,s);
    c.shadowColor='#0c393f99';c.shadowBlur=5;
    c.beginPath();c.moveTo(0,12);c.lineTo(-8,-8);c.lineTo(0,-5);c.lineTo(8,-8);c.closePath();
    c.fillStyle='#f15432';c.fill();c.strokeStyle='#fff9e9';c.lineJoin='round';c.lineWidth=2.4;c.stroke();
    c.restore();
    const project=market.projectTarget;
    if(project&&(!focus||focus==='project')){
      c.save();c.translate(chartX(project.x),chartY(project.z));c.scale(s,s);
      c.rotate(Math.PI/4);
      c.fillStyle='#ffbd42';c.strokeStyle='#593e14';c.lineWidth=2;
      c.fillRect(-8,-8,16,16);c.strokeRect(-8,-8,16,16);
      c.fillStyle='#593e14';c.fillRect(-3,-3,6,6);c.restore();
    }
    const destination=focus==='rehab'||rehab.inboundPatient()?rehab.desk:release;
    if(destination&&focus!=='project'&&focus!=='wonder'){
      dot(destination.x,destination.z,local?8:11,'#138361');
      c.save();c.translate(chartX(destination.x),chartY(destination.z));c.scale(s,s);
      c.fillStyle='#fff9e9';c.fillRect(-6,-2,12,4);c.fillRect(-2,-6,4,12);c.restore();
    }
  }
  function open(fromKit=false,focus=null){
    if(!$('loading').hidden||(journal.open&&!fromKit&&!focus)||voyage||jump||exploration.busy)return;
    if(lens)setLens(null);
    const afloat=aboard(),release=rehab.releaseTarget(),project=market.projectTarget,ride=exploration.mode;
    const inbound=rehab.inboundPatient(),wonder=exploration.waypoint;
    if(focus){
      const isProject=focus==='project',toRehab=focus==='rehab',isWonder=focus==='wonder';
      const target=isWonder?wonder:isProject?project:toRehab?rehab.desk:release;
      if(!target)return;
      const region=isWonder||isProject?target.name:toRehab?'Wildlife Rehab':release.region.name;
      const site=isWonder?'Natural wonder':isProject?'Project site':toRehab?'Rehab entrance':'Release site';
      const distance=Math.ceil(Math.hypot(player.x-target.x,player.z-target.z));
      const label=isWonder?regionAt(target.x,target.z).name:isProject?'Conservation Center':toRehab?inbound?`${inbound.name} in carrier`:'Fern Falls':`Wildlife Rehab · ${release.name} in carrier`;
      openPage(`<div class="label">${label}</div>
        <h2 id="title">${region}</h2>
        <p>${isWonder?'Follow the arrow to the star on the map.':
          isProject?`<strong>${project.title}</strong><br>Follow the arrow to the gold diamond on the map.`:
          toRehab?'The <strong class="releaseKey">✚ green cross</strong> marks the entrance beside the Botanical Collection.':
          'Follow the arrow to the <strong class="releaseKey">✚ green cross</strong> in this animal’s home biome. Open the carrier there to release it.'}</p>
        <canvas id="chart" class="waypointChart" width="${2*w}" height="${2*h}" aria-label="${site} in ${region}"></canvas>
        <div class="map-key"><span>You</span><span class="${isWonder?'wonder':isProject?'projectKey':'releaseKey'}">${site} · ${distance} m</span></div>
        <button class="primary" id="closeWaypoint">Back to exploring</button>
        ${isWonder?'<button class="plain" id="stopWonder">Stop tracking</button>':''}
        ${isProject?'<button class="plain" id="stopProject">Stop tracking</button>':''}`,true);
      paint();draw($('chart'),focus);
      $('closeWaypoint').onclick=()=>journal.close();
      if(isWonder)$('stopWonder').onclick=exploration.clearWaypoint;
      if(isProject)$('stopProject').onclick=()=>{market.stopProjectTracking();journal.close()};
      return;
    }
    openPage(`<div class="atlasHeading">
        <div><div class="label">${discoveries.size} of ${habitats.length} regions discovered</div><h2 id="title">Wild Atlas</h2></div>
        <button id="exploreMap"><svg aria-hidden="true"><use href="#summit"/></svg>Explore</button>
      </div>
      <canvas id="chart" width="${2*w}" height="${2*h}" aria-label="Choose a destination"></canvas>
      <div class="map-key"><span>You</span><span>Spotted</span>${tracking?'<span>Tracking</span>':''}
        ${visitors.leader?`<span class="guideKey">${visitors.leader.person.name} · Guide</span>`:''}
        <span class="putIn">Kayak</span><span class="wonder">${wonder?`✦ ${wonder.name}`:'Wonders'}</span>
        ${release?`<span class="releaseKey">Release ${release.name} · ${release.region.name}</span>`:''}
        ${inbound?'<span class="releaseKey">Wildlife Rehab</span>':''}
        ${project?`<span class="projectKey">Project · ${project.name}</span>`:''}
        ${restoration.plots.length?'<span class="coralKey">Corals</span>':''}
        ${parkedBoat?'<span class="moored">Boat</span>':''}</div>
      <p>${ride==='balloon'?'Tap anywhere to fly there. Land over dry ground.':ride==='kayak'?'Tap connected water to paddle there.':ride==='tower'?'Climb down before hiking.':swim.active?'Tap any shore to swim there. Dive at coral markers.':afloat?'Select water to steer or an anchor to reach a pier.':'Tap the map to walk there. Swim or sail to the islands.'}</p>
      ${!ride&&beach.island===0?`<div class="hike"><select id="trails" aria-label="Choose a hiking destination">
        <option value="market">Fern Market</option>
        ${inbound?'':'<option value="rehab">Wildlife Rehab</option>'}
        <option value="collection">Botanical Collection</option>
        <optgroup label="Neighbors">${residents.sites.map((site,i)=>`<option value="resident:${i}">${site.unlocked?`${site.name} · ${site.role}`:`Discover ${site.region.name}`}</option>`).join('')}</optgroup>
        <optgroup label="Natural wonders">${wonders.sites.map((s,i)=>`<option value="wonder:${i}">${s.name}</option>`).join('')}</optgroup>
        ${[...inland,...mainland].map(r=>`<option value="${r.id}" ${r===beach?'selected':''}>${r.name}</option>`).join('')}
      </select><button class="primary" id="hike">Hike there</button></div>`:''}
      ${!ride&&parkedBoat?'<button id="findBoat" class="primary">Return to boat</button>':''}
      <button id="toBoat" class="primary">${ride?'Back to exploring':swim.active?'Swim to nearest shore':afloat?'Return to shore':parkedBoat?atDock()?'Pier options':'Walk to pier':atDock()?'Board boat':'Walk to boat'}</button>
      ${fromKit?'<button class="plain" id="backToKit">Back to Backpack</button>':''}`,true);
    if(fromKit)$('backToKit').onclick=openKit;
    $('exploreMap').onclick=()=>exploration.open(()=>{journal.close();open(fromKit)});
    if($('findBoat'))$('findBoat').onclick=()=>{journal.close();findBoat()};
    if($('trails'))$('trails').onchange=()=>{
      $('hike').textContent=$('trails').value.startsWith('wonder:')?'Track':'Hike there';
    };
    if($('hike'))$('hike').onclick=()=>{
      if($('trails').value==='market')return market.hike();
      if($('trails').value==='rehab')return rehab.hike();
      if($('trails').value==='collection')return garden.visit();
      const [kind,index]=$('trails').value.split(':');
      if(kind==='resident')return residents.hike(residents.sites[index]);
      if(kind==='wonder')return exploration.hike(wonders.sites[index]);
      const r=habitats.find(a=>a.id===$('trails').value);
      stop();journal.close();
      const {x,z}=trailEnd(r);
      route=pathTo(x,z);
      toast(Math.hypot(x-player.x,z-player.z)<1?`You're at ${r.name}`:`Hiking to ${r.name}`);
    };
    $('toBoat').onclick=()=>{journal.close();if(ride)return;if(swim.active)returnSwimmer();else goDock()};
    const chart=$('chart');
    paint();draw(chart);
    chart.onclick=e=>{
      const r=chart.getBoundingClientRect();
      let x=world.west+(e.clientX-r.left)*world.width/r.width;
      let z=world.north+(e.clientY-r.top)*world.length/r.height;
      const pinRadius=12*world.width/r.width;
      if(wonder&&Math.hypot(x-wonder.x,z-wonder.z)<pinRadius)return open(false,'wonder');
      if(inbound&&Math.hypot(x-rehab.desk.x,z-rehab.desk.z)<pinRadius)return open(false,'rehab');
      const releaseDistance=release?Math.hypot(x-release.x,z-release.z):Infinity;
      const projectDistance=project?Math.hypot(x-project.x,z-project.z):Infinity;
      if(Math.min(releaseDistance,projectDistance)<pinRadius)
        return open(false,projectDistance<releaseDistance?'project':'release');
      if(ride){journal.close();if(ride!=='tower')exploration.steer({x,z});return}
      if(!swim.active&&!afloat&&beach.island===0){
        const hit=s=>Math.hypot(x-s.x,z-s.z)<Math.max(3,8*world.width/r.width);
        const neighbor=residents.sites.find(site=>site.unlocked&&hit(site));
        if(neighbor)return residents.hike(neighbor);
        const distance=s=>Math.hypot(x-s.x,z-s.z);
        const closest=[cabinSite,collectionSite,rehabSite].sort((a,b)=>distance(a)-distance(b))[0];
        if(hit(closest)){
          if(closest===collectionSite)return garden.visit();
          if(closest===rehabSite)return rehab.hike();
          return cabin.approach();
        }
        const launch=exploration.sites.find(hit),landmark=wonders.sites.find(hit);
        if(launch||landmark)return exploration.hike(launch||landmark);
      }
      if(parkedBoat&&Math.hypot(x-parkedBoat.x,z-parkedBoat.z)<Math.max(4,10*world.width/r.width)){
        journal.close();return findBoat();
      }
      const reef=reefs.find(a=>Math.hypot(x-a.x,z-a.z)<Math.max(4,10*world.width/r.width));
      if(reef){x=reef.x;z=reef.z}
      stop();journal.close();
      if(swim.active){route=[{x,z}];return}
      if(afloat){
        const dock=!reef&&docks.find(d=>Math.hypot(d.x-x,d.z-z)<Math.max(6,12*world.width/r.width));
        if(dock)return steerTo(dock.x,dock.z,true);
        if(!navigable(x,z)){toast('Choose open water or an anchor to reach shore');return}
        return steerTo(x,z,true);
      }
      if(landAt(x,z)!==beach.island||docks.some(d=>Math.hypot(d.x-x,d.z-z)<6))return goDock();
      const device=photography.gear.find(g=>g.placed&&Math.hypot(g.x-x,g.z-z)<3.2);
      if(device)return photography.locate(device);
      if(atCabin(x,z,1))return cabin.approach();
      if(atRehab(x,z,1.5))return rehab.hike();
      if(inMarketSquare(x,z,1))return market.hike();
      const label=labels.find(a=>a.r.inland&&discoveries.has(a.r.id)&&Math.abs(x-a.x)<22&&Math.abs(z-a.z)<6);
      if(label)({x,z}=trailEnd(label.r));
      if(caveClosed(x,z))toast('Caves open at low tide · Rest in your cabin or tent');
      route=pathTo(x,z);
    };
  }
  let lastDraw=-Infinity,lastX,lastZ,heading;
  return {open,saveTrail,update(){
    const id=clamp(Math.floor(chartX(player.x)/4),0,159)+160*clamp(Math.floor(chartY(player.z)/4),0,159);
    if(!visited.has(id)){uncover(id);if(visited.size%4===1)saveTrail()}
    if(lens||time-lastDraw<1/20)return;
    if(lastX===player.x&&lastZ===player.z&&heading===walker.body.rotation.y&&time-lastDraw<.5)return;
    if(!mini.clientWidth)return;
    lastX=player.x;lastZ=player.z;heading=walker.body.rotation.y;lastDraw=time;
    if(!Number.isFinite(lastLevel)||player.z>frontier-24&&time-lastPaint>2)paint();
    draw(mini);
  }};
}
