// A wild plant supplies one cutting per game day. Leave the parent in place.
function createBotany(scene,shore){
  const speciesByHabitat={
    falls:['fern','daisy'],woodland:['cherry','fern'],meadow:['tulip','sunflower','daisy'],
    jungle:['palm','orange'],wetland:['fern','daisy'],bamboo:['cherry','palm'],
    savanna:['sunflower','orange'],desert:['cactus'],badlands:['cactus','lavender'],
    canyon:['lavender','cactus'],alpine:['pine'],taiga:['pine','fern'],tundra:['lavender'],
    cove:['daisy'],wells:['lavender'],moss:['fern'],rust:['cactus'],flats:['sunflower'],
    coral:['palm','orange'],mangrove:['palm'],caves:['fern'],kelp:['daisy'],basalt:['lavender']
  };
  const types=new Map(plantCatalog.map(type=>[type.id,type]));
  const sites=[];
  const leaf=document.createElement('canvas');leaf.width=leaf.height=96;
  const ctx=leaf.getContext('2d');
  ctx.fillStyle='#175e48';ctx.strokeStyle='#fff7db';ctx.lineWidth=6;
  ctx.beginPath();ctx.arc(48,47,39,0,2*Math.PI);ctx.fill();ctx.stroke();
  ctx.fillStyle='#cdf091';ctx.fill(new Path2D('M29 61Q16 28 70 25Q72 75 35 66L28 74 22 70 52 40Z'));
  const texture=new THREE.CanvasTexture(leaf);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map:texture,depthWrite:false});
  const picked=s=>market.garden.harvested[s.key]===fieldDay;
  function addSite(region,id,key,cx,cz){
    // The same deterministic search works on sloped trails and tidal islands.
    for(let j=0;j<320;j++){
      const a=j*2.4,r=.86*Math.sqrt(j),x=cx+r*Math.cos(a),z=cz+r*Math.sin(a);
      const y=shore.height(x,z);
      if(!inBounds(x,z)||regionAt(x,z)!==region||y<(region.inland?wildWater(x,z)+.22:.4)||
        blockedTerrain(x,z,1)||atMarket(x,z,4)||atRehab(x,z,3)||inGarden(x,z,1.5)||lawnEdge(x,z)<2||
        pierAt(x,z)||caveInterior(x,z)||treeAt(x,z,.35)||solidStructure(x,z,1)||
        residents.sites.some(s=>Math.abs(x-s.x)<4.5&&Math.abs(z-s.z)<5)||rocksAt(x,z)?.some(b=>inside(b,x,z,.65))||
        Math.abs(shore.height(x+.55,z)-shore.height(x-.55,z))>.64||
        Math.abs(shore.height(x,z+.55)-shore.height(x,z-.55))>.64||
        sites.some(s=>sq(s.x-x)+sq(s.z-z)<25))continue;
      const type=types.get(id),root=group(scene,x,y,z);
      root.visible=false;
      const plant=unpottedPlant(type);
      const scale=id==='pine'||id==='palm'||id==='orange'||id==='cherry'?.82:1;
      plant.scale.setScalar(scale);plant.position.y=-.56*scale;
      root.add(plant);
      const marker=new THREE.Sprite(material);marker.scale.setScalar(.68);
      root.add(marker);
      sites.push({id,key,type,region,root,marker,x,z});return;
    }
  }
  for(const region of habitats){
    const ids=speciesByHabitat[region.id];
    if(!ids)continue;
    const base=region.inland?trailEnd(region):{x:region.x,z:region.z+(region.island?3:-15)};
    for(let i=0;i<4;i++){
      const a=i*2.4+region.x,r=i===0?4:11+4*i;
      addSite(region,ids[i%ids.length],`${region.id}:${i}`,base.x+r*Math.cos(a),base.z+r*Math.sin(a));
    }
  }
  const free=()=>!cabin.indoors&&!swim.active&&!aboard()&&!jump&&!voyage&&!lens&&!exploration.mode&&!camp.sleeping;
  const distance=s=>Math.hypot(s.x-player.x,s.z-player.z);
  let near=null,trip=null;
  function take(site){
    if(!free()||picked(site)||distance(site)>2.55)return false;
    const harvested={...market.garden.harvested,[site.key]:fieldDay};
    if(market.saveGarden({harvested},{id:site.id,region:site.region.id})){
      site.marker.visible=false;near=null;
      toast(`${site.type.name} cutting · Backpack → Plants`);
    }
    return true;
  }
  function find(s){
    if(!s)return;
    journal.close();stop();
    if(!free()||s.region.island!==beach.island){toast('Go ashore in this region first');return}
    if(take(s))return;
    route=pathTo(s.x,s.z);
    if(!route.length){toast('Approach the plant on foot');return}
    trip={s,route};toast(`Looking for ${s.type.name.toLowerCase()} · ${s.region.name}`);
  }
  function pick(ray){
    if(!free())return false;
    for(const s of sites){
      if(!s.root.visible||!s.marker.visible)continue;
      const point=s.root.position.clone();point.y+=.75;
      if(ray.distanceSqToPoint(point)>.52&&ray.distanceSqToPoint(s.marker.getWorldPosition(point))>.22)continue;
      find(s);return true;
    }
    return false;
  }
  function update(){
    near=null;
    if(trip&&route!==trip.route)trip=null;
    if(trip&&!route.length){
      const s=trip.s;trip=null;
      if(!journal.open)take(s);
    }
    const active=free()&&!garden.placing&&!garden.inside();
    for(const s of sites){
      if(Math.abs(s.x-player.x)>35||Math.abs(s.z-player.z)>35){s.root.visible=false;continue}
      const d=distance(s);
      s.root.visible=d<32&&!swim.down;
      if(!s.root.visible)continue;
      if(!s.region.inland)s.root.position.y=shore.height(s.x,s.z);
      s.marker.visible=active&&d<13&&!picked(s);
      if(!s.marker.visible)continue;
      s.marker.position.y=2.05+.07*Math.sin(2*time+s.x);
      if(d<=2.55&&(!near||d<distance(near)))near=s;
    }
  }
  function showCuttings(){
    if(cabin.plants.atPorch())return cabin.plants.open();
    const carried=market.plants.filter(p=>p.carried).map(p=>({p}));
    openPage(`<section class="marketPage"><div class="label">Backpack · ${carried.length} carried</div>
      <h2 id="title">Plants</h2>
      <p>Open Plants near Fern Cabin’s front porch to place plants outside. Use the plant chests inside the cabin or Botanical Collection for indoor displays.</p>
      ${carried.length?`<div class="shopRows">${plantStacks(carried).map(stack=>{
        const {p}=stack[0],t=plantCatalog.find(k=>k.id===p.id);
        const sources=[...new Set(stack.map(item=>plantSource(item.p)))];
        return `<div><img class="specimen" alt="" src="${plantImage(t,!!p.region)}"><span>${t.name}${plantCount(stack.length)}<small>${sources.join(' · ')}</small></span></div>`;
      }).join('')}</div>`:'<small>Tap a green leaf in the wild or choose Pack on a stored or displayed plant.</small>'}
      <button class="plain" id="backToKit">Back to Backpack</button></section>`);
    $('backToKit').onclick=openKit;
  }
  return {showCuttings,update,pick,sites,interact:()=>!!near&&take(near),
    get prompt(){return near?`Collect ${near.type.name}`:''}};
}
