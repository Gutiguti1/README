function buildExplorationModels(scene){
  const kayak=group(scene),balloon=group(scene),tower=group(scene);
  kayak.visible=balloon.visible=tower.visible=false;
  const shaft=group(kayak),box=new THREE.BoxGeometry();
  const ink=0x20394a,teal=0x087c80,mint=0x66e1bc,cream=0xffefba;
  const brass=0xffb23c,coral=0xf35132,leather=0x803e2b;
  const board=(parent,...args)=>shape(parent,box,...args);

  // Cut all the colored panels of a shell into one flat-shaded mesh.
  function shell(parent,draw,unlit=false){
    const points=[],colors=[],tone=new THREE.Color();
    function face(color,a,b,c,d){
      tone.setHex(color);
      for(const v of d?[a,b,c,a,c,d]:[a,b,c]){
        points.push(...v);
        colors.push(tone.r,tone.g,tone.b);
      }
    }
    draw(face);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const options={vertexColors:true,side:THREE.DoubleSide};
    const material=unlit?new THREE.MeshBasicMaterial(options):new THREE.MeshStandardMaterial(options);
    const mesh=new THREE.Mesh(geo,material);
    mesh.castShadow=mesh.receiveShadow=!unlit;
    parent.add(mesh);
    return mesh;
  }

  function buildKayak(){
    const parts=group(),blade=group();
    // Longitudinal stations: z, half beam, sheer height, cockpit half-width.
    const stations=[
      [-1.59,.018,.32,0],[-1.34,.20,.26,0],[-1,.35,.22,0],[-.73,.435,.20,0],
      [-.57,.48,.19,.30],[-.23,.525,.18,.406],[.23,.52,.18,.40],[.52,.48,.19,.30],
      [.72,.43,.2,0],[1.02,.34,.23,0],[1.38,.16,.30,0],[1.61,.014,.35,0]
    ];
    shell(kayak,face=>{
      for(const s of [-1,1]){
        const sections=stations.map(([z,w,h,opening])=>{
          const p=(x,y)=>[s*x,y,z];
          return [p(0,h-.37),p(.72*w,h-.32),p(.97*w,h-.13),p(w,h-.095),
            p(w,h-.035),p(.95*w,h),p(opening,h+.025),p(opening,.026),p(0,.026)];
        });
        for(let i=1;i<sections.length;i++){
          const a=sections[i-1],b=sections[i];
          const deck=i<=3||i>=9?brass:0x16b6a8;
          const paint=[ink,teal,cream,0x0e9896,mint,deck];
          for(let k=0;k<paint.length;k++)face(paint[k],a[k],b[k],b[k+1],a[k+1]);
          if(a[6][0]||b[6][0]){
            face(0x1b5360,a[6],b[6],b[7],a[7]);
            if(a[7][0])face(ink,a[7],b[8],a[8]);
            if(b[7][0])face(ink,a[7],b[7],b[8]);
            limb(parts,ink,a[6],b[6],.027);
          }
        }
        for(const end of [sections[0],sections[sections.length-1]]){
          for(let k=1;k<6;k++)face(teal,end[0],end[k],end[k+1]);
        }
      }
    });
    // Low seat for the crouching explorer at (0,.025,-.14), facing +Z.
    oval(parts,0x30546a,0,.137,-.14,.35,.094,.34);
    oval(parts,ink,0,.29,-.484,.33,.22,.082).rotation.x=-.19;
    oval(parts,teal,0,.32,-.445,.285,.165,.077).rotation.x=-.19;
    // A gasketed aft hatch, crossed deck lines, and carry loops.
    for(const [r,y,c] of [[.247,.246,ink],[.195,.264,teal],[.077,.285,cream]])
      shape(parts,cylinder,c,0,y,-1.013,r,.025,r).rotation.x=.125;
    for(const s of [-1,1]){
      const ties=[[.797,.311,.228],[1.02,.26,.254],[1.23,.17,.295]];
      for(let i=0;i<ties.length;i++){
        const [z,w,h]=ties[i];
        oval(parts,ink,w*s,h,z,.037,.022,.037);
        if(i){
          const [pz,pw,ph]=ties[i-1];
          limb(parts,ink,[w*s,h,z],[-s*pw,ph,pz],.013);
        }
      }
      const y=s>0?.368:.333;
      for(const x of [-.078,.078])limb(parts,ink,[x,y-.04,s*1.39],[x,y,s*1.477],.015);
      limb(parts,ink,[-.09,y,s*1.477],[.09,y,s*1.477],.022);
    }
    batchScenery(parts,kayak,false);
    limb(blade,ink,[-1.11,0,0],[1.11,0,0],.025);
    for(const s of [-1,1]){
      const sleeve=(color,x1,x2,r)=>limb(blade,color,[s*x1,0,0],[s*x2,0,0],r);
      sleeve(cream,.235,.49,.031);
      sleeve(brass,.776,.822,.05);
      oval(blade,coral,s*1.135,0,0,.315,.131,.038);
      oval(blade,brass,s*1.176,0,0,.246,.111,.044);
      oval(blade,cream,s*1.059,0,0,.203,.025,.049);
    }
    batchScenery(blade,shaft,false);
  }

  function paddle(t,effort){
    const phase=t*4.2,swing=Math.sin(phase)*effort;
    shaft.position.set(0,.51+.038*effort+.009*Math.sin(t*2),.323+.048*swing*swing);
    shaft.rotation.set(.58+.34*swing,.32*Math.cos(phase)*effort,.54*swing,'YZX');
  }

  function buildBalloon(){
    // Each gore bulges between its seams. The sunburst and vent stay visible from above.
    const gores=16,step=Math.PI*2/gores;
    const profile=[[2.98,.78],[3.22,.81],[3.64,1.08],[4.43,1.86],[5.23,2.56],
      [5.88,2.97],[6.17,3.086],[6.56,3.196],[6.95,3.24],[7.42,3.196],
      [8.13,2.986],[8.77,2.58],[9.29,2.04],[9.67,1.426],[9.85,.92],
      [9.94,.69],[9.99,.51],[10.02,.37]];
    shell(balloon,face=>{
      for(let i=0;i<gores;i++){
        const main=[0xe73c32,0xff8c24,0xffcb45,0xff7041][i%4];
        const crown=i%2?cream:0xffaf26;
        const paint=[teal,brass,main,main,main,cream,teal,teal,cream,main,main,main,main,crown,cream,teal,brass];
        const ring=profile.map(([y,r])=>{
          return [0,.25,.5,.75,1].map(u=>{
            const angle=step*(i+u),radius=r*(1-.032*Math.pow(2*u-1,2));
            return [radius*Math.sin(angle),y,radius*Math.cos(angle)];
          });
        });
        for(let j=0;j<paint.length;j++){
          const a=ring[j],b=ring[j+1];
          for(let k=0;k<4;k++){
            // Diamond inlay stitched into the equatorial teal ribbon.
            if((j===6||j===7)&&(k===1||k===2)){
              const edge=j===6?a:b,mid=j===6?b:a;
              face(i%2?brass:cream,edge[2],mid[k],mid[k+1]);
              face(teal,edge[k],edge[k+1],mid[k===1?1:3]);
            }else face(paint[j],a[k],a[k+1],b[k+1],b[k]);
          }
        }
        const vent=ring[ring.length-1];
        for(let k=0;k<4;k++)face(coral,vent[k],vent[k+1],[0,10.065,0]);
      }
    });
    const parts=group();
    board(parts,leather,0,-.067,0,1.33,.134,1.33);
    for(let i=0;i<4;i++){
      const side=group(parts);
      side.rotation.y=i*Math.PI/2;
      // Staggered willow splints, bound corners and a padded rim.
      for(let row=0;row<7;row++){
        const y=.045+row*.09,z=.618+row*.012;
        board(side,row%2?0xc17936:0xd78c3e,0,y,z,2*z,.092,.068);
        for(let col=-5;col<=5;col++){
          if((row+col)%2===0)
            board(side,row%2?0xe6a34c:0xf3b759,col*z*.172,y,z+.032,z*.166,.079,.026);
        }
      }
      board(side,leather,0,.662,.706,1.506,.102,.118);
      board(side,brass,0,.576,.74,1.398,.038,.027);
      limb(side,leather,[.607,0,.607],[.7,.684,.7],.073);
      limb(side,brass,[.7,.625,.7],[.7,.751,.7],.079);
      limb(side,ink,[.7,.7,.7],[.423,2.094,.423],.027);
      limb(side,ink,[.423,2.094,.423],[-.423,2.094,.423],.032);
      for(const p of [.08,.69]){
        const q=Math.sqrt(.78*.78-p*p);
        limb(side,0x75422e,[.423,2.094,.423],[p,3.035,q],.02);
      }
      limb(side,brass,[.423,2.094,.423],[0,2.115,0],.026);
      limb(side,leather,[.42,.68,.72],[.42,.436,.819],.021);
      oval(side,cream,.42,.306,.813,.126,.18,.108);
      oval(side,leather,.42,.444,.813,.067,.046,.066);
    }
    for(const [y,r,h,c] of [[2.12,.277,.108,ink],[2.22,.198,.14,leather],
      [2.24,.218,.045,brass],[2.315,.24,.068,ink],[2.365,.21,.043,brass]])
      shape(parts,cylinder,c,0,y,0,r,h,r);
    batchScenery(parts,balloon,false);
    // One emissive-looking jet, without adding a light to the whole scene.
    return shell(balloon,face=>{
      const point=(i,y,r)=>[r*Math.sin(i*Math.PI/5),y,r*Math.cos(i*Math.PI/5)];
      for(let i=0;i<10;i++){
        const a=point(i,0,.136),b=point(i+1,0,.136);
        const c=point(i+1,.34,.202),d=point(i,.34,.202);
        face(0xfff9a1,a,b,c,d);
        face(i%2?0xff8826:0xffc832,d,c,[.038,1,0]);
      }
    },true);
  }

  function burn(t,lift){
    const shimmer=.046*Math.sin(t*21)+.033*Math.sin(t*37);
    const width=.52+.55*lift+shimmer;
    flame.scale.set(width,.234+1.095*lift+shimmer,width);
    flame.rotation.y=t*2.3;
  }

  function buildTower(){
    const parts=group(),oak=0xad6436,pine=0xe5a255,dark=0x683927;
    // Square timbers, splayed feet and bolted cross-braces.
    function timber(parent,color,a,b,w,d=w){
      const start=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(start);
      const beam=board(parent,color,...start.addScaledVector(v,.5).toArray(),w,v.length(),d);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    }
    for(let i=0;i<4;i++){
      const side=group(parts);
      side.rotation.y=i*Math.PI/2;
      timber(side,oak,[.985,0,.985],[.776,4.86,.776],.175);
      board(side,teal,.978,.157,.978,.211,.314,.211);
      board(side,brass,.97,.33,.97,.213,.044,.213);
      board(side,dark,0,.57,.965,2.04,.143,.13);
      board(side,oak,0,2.695,.871,1.94,.156,.15);
      for(const s of [-1,1]){
        timber(side,s>0?pine:oak,[-s*.927,.63,.96+s*.063],[s*.75,4.646,.79+s*.063],.126,.094);
        timber(side,oak,[s*.8,3.983,.81],[s*1.015,4.73,1.015],.118);
      }
      limb(side,brass,[0,2.66,.936],[0,2.66,.997],.067);
      board(side,teal,0,4.78,1.019,2.173,.25,.129);
      board(side,mint,0,4.846,1.085,2.164,.039,.015);
      board(side,dark,.982,5.338,.982,.135,1.014,.135);
      board(side,teal,.982,5.82,.982,.169,.157,.169);
      board(side,brass,.982,5.916,.982,.182,.052,.182);
      // Leave the top of the ladder open, and all rails below eye level.
      for(const x of i===0?[-.696,.696]:[0]){
        const length=i===0?.585:1.97;
        board(side,oak,x,5.39,.982,length,.071,.077);
        board(side,pine,x,5.767,.982,length,.1,.141);
        if(i===0)board(side,dark,Math.sign(x)*.407,5.39,.982,.095,.86,.095);
      }
    }
    for(let i=-5;i<=5;i++)board(parts,[0xd68d4b,pine,0xeab46c][(i+5)%3],i*.198,4.95,0,.192,.1,2.176);
    for(const s of [-1,1]){
      timber(parts,dark,[s*.39,0,1.42],[s*.39,4.997,1.092],.115);
      board(parts,teal,s*.39,.119,1.412,.139,.238,.137);
    }
    for(let i=1;i<=14;i++){
      const y=i/3;
      board(parts,i%3?pine:0xcf8341,0,y,1.454-y*.066,.896,.086,.136);
    }
    // Compact brass spotting scope on the back corner of the railing.
    const scope=group(parts,-.68,5.807,-.982);
    limb(scope,ink,[0,0,0],[0,.203,0],.04);
    const barrel=group(scope,0,.203,0);
    barrel.rotation.set(-.12,-2.67,0,'YXZ');
    for(const [z,r,h,c] of [[-.215,.054,.137,ink],[0,.092,.353,brass],
      [.168,.114,.093,teal],[.218,.086,.013,mint]])
      shape(barrel,cylinder,c,0,0,z,r,h,r).rotation.x=Math.PI/2;
    batchScenery(parts,tower,false);
  }

  buildKayak();
  const flame=buildBalloon();
  flame.position.y=2.378;
  buildTower();
  paddle(0,0);
  burn(0,0);
  return {kayak,balloon,tower,paddle,burn};
}
