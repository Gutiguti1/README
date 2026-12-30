const photoSupplies=[
  {id:'trailCameras',name:'Trail cameras × 2',price:85,
    description:'Two motion cameras. Each holds three photos of wildlife within 14 m, day or night.'},
  {id:'photoBlind',name:'Photography blind',price:95,
    description:'A portable camouflage shelter. Get close to shy animals without alarming them.'}
];

function buildPhotoGear(scene,blind){
  const root=group(scene),parts=new THREE.Group(),box=new THREE.BoxGeometry();
  const panel=(...args)=>shape(parts,box,...args);
  const forest=0x314c39,fern=0x779344,reed=0xbfad64,ink=0x172b29;
  if(blind){
    const fabric=new THREE.CylinderGeometry(1.03,1.36,1.9,8,1,false,Math.PI/8);
    shape(parts,fabric,forest,0,.9,0,1,1,1);
    shape(parts,new THREE.CylinderGeometry(.52,1.16,.48,8,1,false,Math.PI/8),fern,0,2.06,0,1,1,1);
    const rand=randomSource(974);
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4;
      const wall=group(parts);wall.rotation.y=angle;
      const strip=(color,y,d,w,h)=>shape(wall,box,color,0,y,d,w,h,.045).rotation.x=-.16;
      strip(0x202f25,.12,1.244,1.035,.21);
      strip(ink,1.38,1.043,.75,.37);
      strip(0xa89654,1.61,1.035,.89,.075);
      for(let j=0;j<14;j++){
        const y=.19+rand()*.93;
        const patch=shape(wall,gem,[reed,fern,0x536a39,0x253e34][j%4],
          (rand()-.5)*.77,y,1.267-y*.16,.11+rand()*.14,.08+rand()*.065,.043);
        patch.rotation.set(-.16,0,rand()*1.6-.8);
      }
      limb(wall,0x263828,[.511,-.18,1.276],[.39,1.87,.944],.035);
    }
    panel(ink,0,.59,1.25,.63,1.16,.04).rotation.x=-.17;
    panel(0xd89738,.18,.66,1.31,.066,.22,.05);
    for(let i=0;i<12;i++){
      const a=i*2.4;
      shape(parts,gem,i%3?forest:reed,.71*Math.sin(a),2.21,.71*Math.cos(a),.18,.075,.27).rotation.set(-.5,a,0,'YXZ');
    }
  }else{
    const brass=0xe8a449;
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3,x=.53*Math.sin(a),z=.53*Math.cos(a);
      limb(parts,ink,[x,-.16,z],[0,1.13,0],.052);
      limb(parts,brass,[x*.69,.34,z*.69],[x*.61,.435,z*.61],.063);
    }
    panel(forest,0,1.37,0,.63,.72,.4);
    panel(ink,0,1.4,.2,.53,.54,.09);
    panel(brass,0,1.76,0,.7,.08,.56);
    for(const [z,r,color] of [[.26,.229,0x567166],[.31,.19,ink],[.371,.128,0x538a97]])
      shape(parts,cylinder,color,0,1.43,z,r,.1,r).rotation.x=Math.PI/2;
    oval(parts,0xdffffa,-.04,1.484,.425,.049,.049,.02);
    panel(brass,0,1.11,-.22,.41,.08,.06);
    panel(ink,-.25,1.94,-.13,.046,.44,.046);
  }
  batchScenery(parts,root,false);
  if(!blind){
    const led=new THREE.Mesh(ball,new THREE.MeshBasicMaterial({color:0xaaff95}));
    led.position.set(.18,1.59,-.21);led.scale.setScalar(.065);root.add(led);
    root.userData.led=led;
  }
  root.visible=false;
  return root;
}

// A second, small eye-level pass through the same landscape and water shader.
// Only run on a trigger, before the main camera selects this frame's scenery.
function createTrailShutter(){
  const edge=352,frame=document.createElement('canvas');
  frame.width=frame.height=edge;
  const context=frame.getContext('2d'),pixels=context.createImageData(edge,edge);
  const raw=new Uint8Array(pixels.data.length);
  const eye=new THREE.PerspectiveCamera(30,1,.08,74);
  const shot={camera:eye,buffer:new THREE.WebGLRenderTarget(edge,edge,{depthTexture:new THREE.DepthTexture(edge,edge)}),
    target:new THREE.WebGLRenderTarget(edge,edge,{colorSpace:THREE.SRGBColorSpace})};
  function snap(device,a,hour,night){
    const body=a.model,at=body.position.clone(),rotation=body.quaternion.clone(),scale=body.scale.clone();
    const hidden=[],auto=renderer.shadowMap.autoUpdate,previous=renderer.getRenderTarget();
    const hide=obj=>{if(obj.visible){hidden.push(obj);obj.visible=false}};
    const live=body.visible&&!cabin.indoors;
    const visible=body.visible;
    try{
      // Far-away encounters are culled by the explorer camera; pose them at
      // their patrol coordinates without advancing their AI or moving the player.
      if(!live){
        const entry=species[a.id];
        const flight=entry.motion==='swoop'?1.6:entry.motion==='flutter'?1.1:.025;
        const perched=a.familyBodies&&body.position.y>shore.height(a.x,a.z)+1.9;
        if(!perched)body.position.set(a.x,shore.height(a.x,a.z)+flight,a.z);
        body.scale.setScalar(a.scale);
        body.rotation.set(0,Math.atan2(device.x-a.x,device.z-a.z)+.85*Math.sin(time+a.id),0);
      }
      body.visible=true;
      const {center,extent}=animalBounds[a.id];
      const aim=center.clone().multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
      eye.position.set(device.x,shore.height(device.x,device.z)+1.43,device.z);
      const distance=eye.position.distanceTo(aim);
      const zoom=clamp(.61*distance/(extent*body.scale.x),1,18);
      eye.fov=2*Math.atan(Math.tan(Math.PI/6)/zoom)*180/Math.PI;
      eye.lookAt(aim);eye.updateProjectionMatrix();eye.updateMatrixWorld();
      shot.yaw=Math.atan2(eye.position.x-aim.x,eye.position.z-aim.z);
      hide(walker.body);hide(device.model);
      for(const other of encounters)hide(other.star);
      shore.visibleRows(device.z,52);showScenery(device.x,52,device.z,52);
      sightline.value.set(0,0,-1);
      renderer.shadowMap.autoUpdate=false;
      sea.render(time,{night:night?.78:0,mist:.04,rain:0,pool:0,light:0,dusk:0},shot);
      renderer.readRenderTargetPixels(shot.target,0,0,edge,edge,raw);
      for(let y=0;y<edge;y++){
        const i=(edge-1-y)*edge*4;
        pixels.data.set(raw.subarray(i,i+edge*4),y*edge*4);
      }
      context.putImageData(pixels,0,0);
      const src=guide.encodePhoto(frame);
      if(!src)return;
      const action=live?a.action||'':'';
      const score=Math.round(61+20*clamp(1-distance/16)+(action?9:0));
      const label=`${String(Math.floor(hour)).padStart(2,'0')}:${String(Math.floor(hour*60)%60).padStart(2,'0')}`;
      return {id:a.id,region:a.region.id,src,rating:{score,action,distance:+distance.toFixed(1),
        zoom:+zoom.toFixed(1),hour:label,source:'Trail camera',taken:Date.now()}};
    }finally{
      renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=auto;
      body.position.copy(at);body.quaternion.copy(rotation);body.scale.copy(scale);body.visible=visible;
      for(const item of hidden)item.visible=true;
    }
  }
  return snap;
}
