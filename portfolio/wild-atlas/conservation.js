// Site changes use the same purchase record as the wallet, including on reload.
function createConservation(scene,shore,protectedSite){
  const projects=[
    {id:'forest',region:'woodland',title:'Save the old forest',cost:1200,action:'Buy land',
      threat:'Logging crews have marked a grove in Amberwood. Owls and other cavity nesters depend on its older trees.',
      plan:'Buy the land as a permanent wildlife reserve. Rangers remove the survey flags and plant saplings around the old stumps.',
      result:'The grove is protected from logging. Young trees are growing beside the old stumps.'},
    {id:'beach',region:'cove',title:'Clear the tide line',cost:150,action:'Fund cleanup',
      threat:'Plastic bottles and cans are washing up near snowy plover habitat in Drift Cove.',
      plan:'Send a shoreline crew to remove the litter along the nesting beach.',
      result:'The cleanup crew removed the bottles and cans from the nesting beach.'},
    {id:'flowers',region:'meadow',title:'Bring back wildflowers',cost:300,action:'Plant flowers',
      threat:'A worn patch in Bloom Valley leaves butterflies with fewer places to feed.',
      plan:'Reseed the clearing with clusters of nectar-rich native flowers.',
      result:'Native flowers are blooming again in the clearing.'},
    {id:'marsh',region:'wetland',title:'Restore the reed beds',cost:550,action:'Restore marsh',
      threat:'Dumped tires are crowding the edge of Reed Marsh where cranes shelter their young.',
      plan:'Remove the tires and replant the marsh edge with reeds for cover.',
      result:'The tires are gone and new reed beds provide shelter for marsh birds.'}
  ];
  const box=new THREE.BoxGeometry(),cone=new THREE.ConeGeometry(1,1,8);
  const tire=new THREE.TorusGeometry(.34,.115,6,14);
  for(const p of projects){
    const region=habitats.find(r=>r.id===p.region);
    p.key=`conservation:${p.id}`;p.name=region.name;
    p.x=region.x;p.z=region.z;
    if(p.id==='beach'){p.x=-3;p.z=-38}
  }
  function build(p){
    const root=group(scene),before=group(root),after=group(root);
    const damage=new THREE.Group(),repair=new THREE.Group();
    const rand=randomSource(47183);
    const timber=0x884f2c;
    const part=(parent,geo,...args)=>shape(parent,geo,...args);
    for(let i=0;i<18;i++){
      // Leave an open approach from the south, and don't bury props in trees.
      const angle=i*2.4,r=1.7+rand()*3.3;
      const x=p.x+Math.sin(angle)*r,z=p.z+Math.cos(angle)*r;
      const y=shore.height(x,z);
      if(treeAt(x,z,.45)||rockHeight(x,z)>y+.08||Math.abs(p.x-x)<.9&&z>p.z)continue;
      if(p.id==='forest'){
        if(i%2)continue;
        for(const parts of [damage,repair]){
          part(parts,cylinder,timber,x,y+.13,z,.32,.5,.32);
          part(parts,cylinder,0xd4a66b,x,y+.39,z,.29,.024,.29);
        }
        part(damage,box,timber,x,y+.86,z,.065,1.05,.065);
        part(damage,box,0xff5729,x+.2,y+1.21,z,.47,.26,.05);
        part(repair,cylinder,timber,x+.39,y+.27,z,.06,.88,.06);
        for(let j=0;j<3;j++)
          part(repair,cone,j===2?0x77a343:0x387541,x+.39,y+.69+j*.28,z,.48-.1*j,.73,.48-.1*j);
      }else if(p.id==='beach'){
        if(y<.09)continue;
        const bottle=group(damage,x,y+.11,z);
        bottle.rotation.set(0,rand()*6,1.47);
        part(bottle,cylinder,i%2?0x54bfcd:0xe05031,0,0,0,.11,.36,.11);
        part(bottle,cylinder,0xffefd2,0,0,0,.113,.115,.113);
        if(i%2)part(bottle,cylinder,0x37588c,0,.22,0,.065,.11,.065);
      }else if(p.id==='marsh'){
        if(y<1.48||y>2.34)continue;
        if(i%2)part(damage,tire,0x373234,x,y+.15,z,1,1,1).rotation.x=1.25;
        for(let j=-2;j<=2;j++){
          const h=.79+rand()*.74;
          part(repair,box,0x638039,x+.14*j,y+h*.44,z,.06,h*1.22,.06).rotation.z=-.09*j;
          part(repair,gem,0x8a4825,x+.19*j,y+h,z,.079,.23,.079);
        }
      }else{
        for(let j=-2;j<=2;j++){
          const h=.27+rand()*.35,u=x+.18*j,v=z+rand()*.42;
          const base=shore.height(u,v);
          part(repair,box,0x508440,u,base+h*.47,v,.045,h,.045);
          for(let k=0;k<5;k++){
            const a=k*Math.PI*.4;
            part(repair,gem,[0xffecb4,0xf69135,0xb476da,0xec6256][i%4],
              u+.117*Math.sin(a),base+h,v+.117*Math.cos(a),.103,.077,.103);
          }
          part(repair,gem,0xffc028,u,base+h+.055,v,.095,.084,.095);
        }
      }
    }
    // The same trail marker switches from a warning to a reserve sign.
    const x=p.x,z=p.z-1.6,y=shore.height(x,z);
    for(const parts of [damage,repair]){
      part(parts,box,timber,x,y+.63,z,.15,1.52,.15);
      part(parts,box,0xffdea0,x,y+1.29,z,1.14,.88,.14);
      part(parts,box,parts===repair?0x1d6958:0xbb592a,x,y+1.29,z+.08,1.04,.78,.06);
    }
    part(damage,box,0xfff0c6,x,y+1.4,z+.13,.105,.34,.048);
    part(damage,gem,0xfff0c6,x,y+1.08,z+.13,.075,.075,.05);
    for(const s of [-1,1])
      part(repair,box,0xfff1cd,x+s*.13,y+1.27+s*.055,z+.13,.1,s>0?.59:.31,.04).rotation.z=-s*.72;
    batchScenery(damage,before);batchScenery(repair,after);
    return {root,before,after};
  }
  const guideProject=createWaypointCompass('projectCompass','project');
  const trackingKey='wild-atlas:project-target';
  let current=null,target=null;
  try{
    const id=worldStorage.getItem(trackingKey);
    target=projects.find(p=>p.id===id)||null;
  }catch{}
  function track(project){
    target=project;
    guideProject(target,target?.name);
    try{
      if(target)worldStorage.setItem(trackingKey,target.id);
      else worldStorage.removeItem(trackingKey);
    }catch{} // Keep guiding for this session if storage is unavailable.
  }
  function update(){
    let next=null;
    for(const p of projects){
      const dist=sq(player.x-p.x)+sq(player.z-p.z);
      if(dist<33*33){
        const site=p.site??=build(p);
        site.root.visible=true;
        site.after.visible=protectedSite(p.key);
        site.before.visible=!site.after.visible;
        if(dist<6*6)next=p;
      }else if(p.site)p.site.root.visible=false;
    }
    const arrived=target&&target===next&&!jump&&!voyage&&!lens&&!swim.active&&!aboard()&&!exploration.mode;
    if(arrived)track(null);
    else if(target)guideProject(target,target.name);
    if(next&&(arrived||next!==current)&&!lens&&!journal.open)
      toast(`${next.name} · ${protectedSite(next.key)?next.result:next.title+' · Visit the Conservation Center'}`);
    current=next;
  }
  return {projects,update,track,get target(){return target}};
}
