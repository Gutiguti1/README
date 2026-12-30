const fieldTent={id:'fieldTent',name:'Tent',price:75,description:'Reusable two-pole tent with a lantern. Camp on dry land in any region.'};

function createCamp(scene){
  const tent=group(scene),box=new THREE.BoxGeometry();
  const canvas=0xe67535,trim=0xffce77,rope=0xffe4aa,pine=0x1b5954;
  tent.visible=false;
  shape(tent,box,pine,0,.055,0,2.65,.17,2.65);
  const panel=new THREE.Shape();
  panel.moveTo(-1.28,0);panel.lineTo(0,1.99);panel.lineTo(1.28,0);panel.closePath();
  const triangle=new THREE.ShapeGeometry(panel);
  shape(tent,triangle,canvas,0,.1,1.28,1,1,1);
  shape(tent,triangle,pine,0,.1,-1.28,1,1,1).rotation.y=Math.PI;
  shape(tent,triangle,trim,0,.1,1.29,.72,.84,1);
  shape(tent,triangle,0x49382b,0,.1,1.3,.64,.77,1);
  shape(tent,box,0x528080,0,.135,1.42,1.3,.09,.39);
  for(const side of [-1,1]){
    shape(tent,box,canvas,.68*side,1.1,0,.075,2.48,2.84).rotation.z=side*.57;
    shape(tent,box,pine,1.27*side,.2,0,.09,.29,2.86).rotation.z=side*.57;
    for(const z of [-1.41,1.41]){
      limb(tent,trim,[0,2.15,z],[side*1.37,.045,z],.045);
      limb(tent,rope,[side*.72,1.15,z],[side*1.8,.07,z],.014);
      limb(tent,0x60382a,[side*1.8,-.12,z],[side*1.87,.26,z],.04);
    }
  }
  limb(tent,trim,[0,2.14,-1.48],[0,2.14,1.48],.065);
  const lamp=group(tent,-1.05,.16,1.57);
  for(const h of [0,.36])shape(lamp,cylinder,pine,0,h,0,.16,.07,.16);
  const glass=new THREE.Mesh(cylinder,new THREE.MeshBasicMaterial({color:0xffde72}));
  glass.scale.set(.128,.33,.128);glass.position.y=.18;lamp.add(glass);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({color:0xffb92d,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false}));
  const light=document.createElement('canvas');light.width=light.height=64;
  const ctx=light.getContext('2d'),fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);glow.material.map=new THREE.CanvasTexture(light);
  glow.scale.setScalar(2.35);glow.position.set(0,.2,.15);lamp.add(glow);

  const hud=$('campActions');
  // The model is also visible during placement, before the campsite is usable.
  const gear={item:fieldTent.id,model:tent,placed:false};
  let sleeping=false,started=0,wake;
  function pack(){
    gear.placed=false;tent.visible=false;hud.hidden=true;
  }
  function valid({x,z,angle}){
    if(photography.overlaps({x,z},1.9)||garden.reserved(x,z,1.9))return 'Leave space around other equipment and buildings.';
    if(encounters.some(a=>a.model.visible&&sq(a.x-x)+sq(a.z-z)<sq(a.familyBodies?3.2:2.1)))
      return 'Give the animals a little more room.';
    const y=shore.height(x,z);
    for(const dx of [-1.25,0,1.25])for(const dz of [-1.25,0,1.25]){
      const u=x+dx*Math.cos(angle)+dz*Math.sin(angle),v=z+dz*Math.cos(angle)-dx*Math.sin(angle);
      const h=shore.height(u,v);
      if(!canWalk(u,v,.23)||pierAt(u,v)||h<=shore.water(u,v)+.08||Math.abs(y-h)>=.68)
        return 'Choose clear, level ground above the water.';
    }
    return '';
  }
  $('packTent').onclick=pack;
  $('sleepOutside').onclick=()=>{
    if(hud.hidden||sleeping||!gear.placed||journal.open||lens||jump||swim.active||aboard()||cabin.indoors)return;
    chooseSleep(fieldTent.name,finish=>{
      sleeping=true;started=time;wake=finish;
      document.body.classList.add('camping');
      hud.hidden=true;
    });
  };
  function update(){
    if(!gear.placed)return;
    if(sleeping){
      walker.body.visible=false;
      if(time-started>=2.4){
        wake();wake=null;
        sleeping=false;walker.body.visible=true;
        document.body.classList.remove('camping');
      }
    }
    const d=Math.hypot(player.x-tent.position.x,player.z-tent.position.z);
    if(!sleeping&&(d>12||swim.active||aboard()||voyage)){pack();return}
    hud.hidden=!!(sleeping||lens||d>6||jump);
    glow.material.opacity=sky.night*(.7+.08*Math.sin(time*3));
  }
  return {gear,valid,pack,update,get sleeping(){return sleeping},
    overlaps:(p,r)=>gear.placed&&Math.hypot(p.x-tent.position.x,p.z-tent.position.z)<r+1.9};
}
