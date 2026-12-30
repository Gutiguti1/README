function buildGardenModel(id){
  const root=new THREE.Group(),parts=new THREE.Group(),box=new THREE.BoxGeometry(),sides=[-1,1];
  const plank=(...a)=>shape(parts,box,...a),detail=(...a)=>shape(parts,gem,...a);
  const drum=(c,y,r,h,x=0,z=0)=>shape(parts,cylinder,c,x,y,z,r,h,r);
  const beam=0x633c30,cedar=0xa85f37,honey=0xd58c4b,cream=0xffe2ae,gold=0xf5b540;
  const pine=0x184e43,sage=0x338171,iron=0x253f42;
  let shell,door,cutaway;

  if(id==='collection'){
    shell=group(root);door=group(shell);
    const frame=new THREE.Group(),panel=new THREE.Group();
    const rail=(...a)=>shape(frame,box,...a),trim=(...a)=>shape(panel,box,...a);
    const {w,d,scale,heightScale}=collectionPlan,panes=[],front=d,eave=3.9,ridge=6.1;
    root.scale.set(scale,heightScale,scale);
    function pane(a,b,c,d){panes.push(...a,...b,...c);if(d)panes.push(...a,...c,...d)}
    // Limestone tile, a green mosaic walk and brass-edged display islands.
    plank(0x8d7557,0,-.04,0,2*w+.2,.31,2*d+.2);
    for(let i=-w;i<w;i++)for(let j=-d;j<d;j++)
      plank((i+j)%2?0xf2dfb9:0xead5ac,i+.5,.13,j+.5,.977,.055,.977);
    plank(0x286958,0,.16,0,2.35,.02,2*d);
    for(const s of sides)plank(0xf8c966,1.06*s,.176,0,.046,.014,2*d);
    for(let j=1-d;j<d;j++){
      plank(j%2?0x68a17a:0xdcb664,0,.181,j,.27,.018,.27).rotation.y=Math.PI/4;
    }
    for(const {x,z} of displayTables){
      plank(pine,x,.51,z,4.36,.67,2.2);
      plank(0x99532a,x,.86,z,4.66,.12,2.5);
      plank(honey,x,.954,z,4.58,.092,2.42);
      for(const s of sides){
        plank(gold,x,.7,z+s*1.105,4.36,.048,.035);
        for(const u of [-2.05,-.75,.75,2.05])plank(sage,x+u,.46,z+s*1.11,.08,.48,.07);
      }
    }
    for(const {x,z} of displaySpots){
      drum(0x955938,1.01,.54,.034,x,z);
      drum(0xf3ce85,1.032,.48,.02,x,z);
      drum(0x885631,1.048,.083,.02,x,z);
    }
    // Three glazed vaults, with a higher central nave over the main walk.
    const nave=2.8,wing=(w-nave)/2;
    for(const [mid,run,top] of [[wing-w,wing,4.95],[0,nave,ridge],[w-wing,wing,4.95]]){
      rail(pine,mid,top,0,.2,.21,2*d+.38);
      rail(gold,mid,top+.12,0,.07,.07,2*d+.4);
      for(const s of sides){
        const x=mid+s*run,z=s*d;
        pane([x,eave,-d],[x,eave,d],[mid,top,d],[mid,top,-d]);
        pane([mid-run,eave,z],[mid+run,eave,z],[mid,top,z]);
        rail(sage,mid+s*run*.5,(top+eave)/2,0,.07,.09,2*d);
        rail(pine,mid,(top+eave)/2,z,.12,top-eave,.15);
        for(let j=-d;j<=d;j+=2){
          const end=Math.abs(j)===d;
          rail(end?pine:sage,mid+s*run*.5,(top+eave)/2,j,Math.hypot(run,top-eave)+.15,end?.19:.105,end?.2:.085)
            .rotation.z=-s*Math.atan2(top-eave,run);
        }
        shape(frame,cylinder,gold,mid,top+.28,z,.08,.5,.08);
        shape(frame,gem,gold,mid,top+.6,z,.17,.24,.17);
      }
    }
    for(const s of sides){
      const x=s*w,z=s*d;
      pane([x,.55,-d],[x,.55,d],[x,eave,d],[x,eave,-d]);
      pane([s*1.3,.55,d],[x,.55,d],[x,eave,d],[s*1.3,eave,d]);
      for(const [y,h,c] of [[.32,.48,0xb87343],[.58,.14,cream],[.69,.1,pine],[2.8,.08,sage],[eave,.2,pine]]){
        const bar=y<1?plank:rail;
        bar(c,x,y,0,.22,h,2*d+.12);
        bar(c,w*s/2,y,-d,w,h,.22);
        bar(c,(w+1.3)*s/2,y,d,w-1.3,h,.22);
      }
      for(let j=-d;j<=d;j+=2)rail(pine,x,2.24,j,.17,3.39,.16);
      for(const u of [1.3,nave,nave+wing/2,w-wing,w-wing/2,w]){
        const thick=u===nave||u===w||u===1.3;
        rail(thick?pine:sage,s*u,2.24,z,thick?.23:.095,3.45,.21);
        rail(thick?pine:sage,-s*u,2.24,z,thick?.23:.095,3.45,.21);
        if(thick)for(const t of sides)rail(gold,t*u,3.6,z,.29,.15,.27);
      }
      rail(pine,nave*s,eave,0,.2,.23,d*2+.24);
      plank(cream,1.66*s,.39,d+.26,.53,.81,.58);
      detail(gold,1.66*s,.95,d+.26,.23,.27,.23);
    }
    pane([-w,.55,-d],[w,.55,-d],[w,eave,-d],[-w,eave,-d]);
    // Keep the outdoor approach connected to the village path.
    for(let i=0;i<5;i++)plank(i%2?0xbfa87b:0xe2c793,0,.055,d+(.47+i*.81)/scale,2.54,.15,.76/scale);
    const glass=new THREE.BufferGeometry();
    glass.setAttribute('position',new THREE.Float32BufferAttribute(panes,3));
    const glazing=new THREE.MeshBasicMaterial({
      color:0x97e9e6,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true
    });
    shell.add(new THREE.Mesh(glass,glazing));
    // The low perimeter remains visible when the player walks inside.
    cutaway=group(root);cutaway.visible=false;
    const outline=new THREE.Group();
    const sill=(...args)=>shape(outline,box,...args);
    const rear=new THREE.Mesh(new THREE.PlaneGeometry(2*w,1.65),glazing);
    rear.position.set(0,1.48,-d);cutaway.add(rear);
    sill(pine,0,2.32,-d,2*w,.14,.16);
    for(let j=-w;j<=w;j+=2)sill(sage,j,1.5,-d,.115,1.68,.13);
    for(const s of sides){
      const side=new THREE.Mesh(new THREE.PlaneGeometry(2*d,1.04),glazing);
      side.rotation.y=Math.PI/2;side.position.set(s*w,1.2,0);cutaway.add(side);
      sill(pine,s*w,1.72,0,.15,.12,2*d);
      for(let j=-d;j<=d;j+=2)sill(sage,s*w,1.2,j,.12,1.1,.12);
    }
    batchScenery(outline,cutaway,false);
    const windowPane=new THREE.Mesh(new THREE.PlaneGeometry(2.56,2.6),glazing);
    windowPane.position.set(0,1.7,front+.14);door.add(windowPane);
    for(const s of sides){
      trim(pine,s*1.23,1.65,d+.16,.13,3,.13);
      shape(frame,gem,gold,s*.32,4.96,d+.16,.24,.59,.12).rotation.z=-s*.76;
      shape(panel,gem,gold,s*.17,1.54,d+.28,.075,.22,.08);
    }
    trim(sage,0,.58,d+.16,2.5,.83,.12);
    trim(pine,0,1.62,d+.16,.09,2.95,.14);
    for(const y of [1,2.38,3.07])trim(pine,0,y,d+.16,2.5,.1,.13);
    rail(pine,0,3.61,d+.2,9.15,1.1,.27);
    for(const y of [3.08,4.14])rail(gold,0,y,d+.22,9.28,.07,.34);
    const sign=document.createElement('canvas');sign.width=1024;sign.height=128;
    const ctx=sign.getContext('2d');
    ctx.fillStyle='#fff1bb';ctx.font='bold 68px Georgia';ctx.textAlign='center';
    ctx.fillText('BOTANICAL COLLECTION',512,87,984);
    const ink=new THREE.CanvasTexture(sign);ink.colorSpace=THREE.SRGBColorSpace;
    const plaque=new THREE.Mesh(new THREE.PlaneGeometry(8.95,.99),new THREE.MeshBasicMaterial({map:ink,transparent:true}));
    plaque.position.set(0,3.61,d+.35);shell.add(plaque);
    batchScenery(frame,shell,false);
    batchScenery(panel,door,false);
  }else if(id==='bench'){
    for(let j=0;j<4;j++)plank(j%2?honey:0xc8793f,0,.52,.36-j*.18,2.36,.092,.16);
    const back=-.44+.085*Math.sin(.22)+.0415*Math.cos(.22);
    for(let j=0;j<3;j++)plank(j===2?honey:0xc8793f,0,.78+j*.197,back+(2-j)*.044,2.4,.17,.083).rotation.x=-.22;
    for(const s of sides){
      const x=s*.994;
      for(const z of [-.274,.303])plank(beam,x,.16,z,.134,.62,.134);
      plank(cedar,x,.415,.036,.155,.12,.744);
      plank(beam,x,.83,-.296,.11,.837,.1).rotation.x=-.22;
      plank(cedar,x,.645,.29,.09,.25,.09);
      plank(honey,x,.793,.034,.17,.078,.707);
      for(let j=0;j<3;j++)detail(gold,x,.78+j*.197,-.253-j*.044,.032,.032,.016);
    }
    plank(cedar,0,.3,-.274,2,.125,.09);
  }else if(id==='fence'){
    const tip=new THREE.CylinderGeometry(1,1,1,3);
    for(const y of [.3,.77])plank(cedar,0,y,-.056,2.5,.12,.1);
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.3125,post=i===1||i===6;
      if(post){
        plank(honey,x,.475,0,.218,1.25,.215);
        plank(cream,x,1.128,0,.26,.075,.26);
        plank(cedar,x,1.18,0,.19,.045,.19);
      }else{
        plank(cream,x,.51,.054,.17,.92,.1);
        shape(parts,tip,cream,x,1.01,.054,.0982,.1,.08).rotation.x=-Math.PI/2;
        for(const y of [.3,.77])plank(cedar,x,y,.109,.032,.032,.016);
      }
    }
  }else if(id==='lantern'){
    plank(iron,0,.045,0,.32,.39,.32);
    plank(pine,0,.78,0,.167,1.19,.167);
    for(const y of [.25,1.23])plank(gold,0,y,0,.218,.065,.218);
    for(const y of [1.35,1.97])plank(iron,0,y,0,.54,.088,.54);
    for(const s of sides)for(const t of sides)plank(pine,s*.215,1.66,t*.215,.048,.56,.048);
    const light=new THREE.Mesh(box,new THREE.MeshBasicMaterial({color:0xffdf87}));
    light.position.y=1.66;light.scale.set(.405,.54,.405);root.add(light);
    const glow=new THREE.Mesh(gem,new THREE.MeshBasicMaterial({color:0xffae46,transparent:true,
      opacity:.18,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.BackSide}));
    glow.position.y=1.66;glow.scale.set(.34,.44,.34);root.add(glow);
    plank(gold,0,2.015,0,.65,.048,.65);
    shape(parts,new THREE.ConeGeometry(1,1,4).rotateY(Math.PI/4),pine,0,2.16,0,.455,.26,.455);
    detail(gold,0,2.333,0,.076,.1,.076);
  }
  batchScenery(parts,root,false);
  return {root,shell,door,cutaway};
}
