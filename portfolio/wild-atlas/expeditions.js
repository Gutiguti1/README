// Use the player's normal route, sailboat and dive controls. Replacing the
// route with manual input pauses the escort instead of fighting the player.
function createExpedition(scene,shore){
  const hud=$('guidedWalk'),button=$('walkControl'),icon=$('tourIcon');
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  let site,rig,path,goal,leg,waiting=false;
  const following=()=>!!site&&path===route&&route.length>0;
  function start(destination){
    site=destination;
    if(!rig){
      rig=explorer(scene);
      rig.dye('Raincoat','#217ca0');rig.dye('Hat','#d85239');rig.dye('Backpack','#e09b3e');
    }
    $('walkPortrait').hidden=true;
    icon.removeAttribute('hidden');icon.firstElementChild.setAttribute('href',`#${site.icon}`);
    $('walkSpecies').textContent=site.kind;
    button.disabled=false;hud.hidden=false;
    navigate();
    toast(`Rowan: ${site.island===0?site.clue:'Follow me to the mainland pier.'}`);
  }
  function end(){
    if(!site)return;
    if(path===route)stop();
    site=path=goal=null;waiting=false;
    rig.body.visible=false;hud.hidden=true;icon.setAttribute('hidden','');
    $('walkPortrait').hidden=false;
  }
  function refresh(){
    const label=waiting?'Dive with Rowan':!following()?'Resume with Rowan':
      leg==='pier'?'To the pier':leg==='sea'?'Sailing with Rowan':'Following Rowan';
    const status=$('walkStatus');
    if(status.textContent===label)return;
    status.textContent=label;
    button.title=waiting?'Dive':following()?'Pause tour':'Resume tour';
    button.setAttribute('aria-label',`${label} · ${site.kind} · ${button.title}`);
  }
  function navigate(){
    stop();waiting=false;
    if(aboard()){
      leg='sea';
      goal=site.dive?site:docks[site.island];
      steerTo(goal.x,goal.z,true);
    }else if(swim.active&&site.dive&&distance(player,site)<8){
      if(!swim.down){waiting=true;path=null;refresh();return}
      leg='find';goal={x:site.x+site.dx,z:site.z+site.dz};
      route=site.id==='bells'?pathTo(goal.x,goal.z,false,{
        from:player,limit:14000,passable:(x,z,r)=>!secrets.blocked(x,z,r,true)&&shore.water(x,z)-shore.height(x,z)>.95
      }):[goal];
    }else if(swim.active){
      toast('Return to shore or board your boat to resume');return;
    }else if(beach.island===site.island){
      leg='find';goal={x:site.x+site.dx,z:site.z+site.dz};
      // The ammonite is embedded in the back wall. Stop just in front of it.
      if(site.id==='hollow')goal.z+=1.35;
      route=pathTo(goal.x,goal.z);
    }else{
      leg='pier';goal=docks[beach.island];
      route=pathTo(goal.x,goal.z);
    }
    path=route;
    refresh();
  }
  function toggle(){
    if(lens||jump||voyage||journal.open||camp.sleeping)return;
    if(following()){stop();refresh();return}
    if(waiting&&!swim.down){
      toggleDive();
      if(!swim.down)return;
    }
    navigate();
  }
  function lead(){
    const body=rig.body,p=body.position;
    if(aboard()){
      const angle=boat.rotation.y;
      p.set(boat.position.x-.96*Math.sin(angle),boat.position.y+.24,boat.position.z-.96*Math.cos(angle));
      body.rotation.y=angle;
      rig.pose(time,0,false,0,true);return;
    }
    // Sample along the polyline so the guide takes the same corners as the player.
    if(following()){
      let gap=1.9;
      p.copy(player);
      for(const point of route){
        const d=distance(p,point);
        if(!d)continue;
        const f=Math.min(1,gap/d);
        body.rotation.y=Math.atan2(point.x-p.x,point.z-p.z);
        p.x=mix(p.x,point.x,f);p.z=mix(p.z,point.z,f);
        gap-=d;if(gap<=0)break;
      }
    }else body.rotation.y=Math.atan2(player.x-p.x,player.z-p.z);
    p.y=swim.active?player.y-.7:shore.height(p.x,p.z);
    rig.pose(time,stride,following(),0,false,swim.active?{paddle:1,stroke:time*4,effort:.5}:null);
  }
  function update(){
    if(!site)return;
    rig.body.visible=false;
    if(voyage||jump||lens||camp.sleeping||journal.open)return;
    if(waiting){
      if(distance(player,site)>7){waiting=false;refresh();return}
      if(swim.down)navigate();
    }else if(path===route){
      if(leg==='pier'&&atDock()){
        berthAtPier(goal);takeHelm();navigate();
        toast(`Rowan: ${site.clue}`);
      }else if(leg==='sea'&&aboard()){
        if(!site.dive&&landing()===goal){
          disembark(goal);navigate();
        }else if(site.dive&&distance(player,site)<.85){
          stop();boatSpeed=0;path=null;waiting=true;
          toast('Rowan: We’re here. Tap Dive or press Q to follow me down.');
        }
      }else if(leg==='find'&&distance(player,goal)<(site.id==='hollow'?.8:1.5)&&(!site.dive||swim.down)){
        toast(`Rowan: ${site.name} · ${site.stage===2?site.find:site.hint}`);
        end();return;
      }
    }
    if(!waiting&&!following())path=null;
    refresh();
    if(following()||waiting||distance(player,rig.body.position)<8){
      rig.body.visible=true;lead();
    }
  }
  return {start,end,toggle,update,get active(){return !!site},get following(){return following()}};
}
