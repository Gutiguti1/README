// Three sheltered recovery pens facing the beach.
function buildRehabCenter(scene){
  const {x,y,z}=rehabSite;
  const center=group(scene,x,y,z),parts=new THREE.Group();
  const box=new THREE.BoxGeometry(),board=(...args)=>shape(parts,box,...args);
  const cedar=0xa66442,dark=0x643a31,cream=0xffe6ae,leaf=0x197668,red=0xbe4833;
  board(dark,0,.06,0,6.65,.28,4.34);
  for(let i=0;i<16;i++)board(i%2?0xcd8b55:0xe6a969,(i-7.5)*.409,.212,0,.399,.07,4.26);
  for(let i=0;i<8;i++)board(i%2?0xf8d494:cream,0,.39+i*.34,-.48,6.5,.33,3.12);
  board(leaf,0,.53,1.09,6.52,.55,.09);
  for(const s of [-1,1]){
    board(dark,3.17*s,1.6,-1.96,.21,3.12,.23);
    board(cedar,3.17*s,1.56,1.1,.18,3.1,.21);
    board(dark,2.04*s,1.96,1.13,1.61,1.55,.1);
    board(0x85c8c3,2.04*s,1.96,1.2,1.42,1.32,.07);
    board(cream,2.04*s,1.96,1.28,1.48,.08,.07);
    board(cream,2.04*s,1.96,1.28,.08,1.4,.07);
    board(leaf,2.04*s,1.2,1.27,1.76,.13,.34);
    board(red,0,3.5,-.45+s*1.03,6.95,.22,2.49).rotation.x=s*.5;
    for(let i=-5;i<=5;i++)
      board(0xe5633e,i*.654,3.61,-.45+s*1.03,.095,.09,2.49).rotation.x=s*.5;
    board(dark,0,2.89,-.45+s*2.15,7,.19,.23);
  }
  board(0xf09a54,0,4.13,-.45,7,.19,.21);
  for(let j=0;j<6;j++)board(cedar,0,3.03+j*.19,-.45,6.49,.19,3.82-j*.64);
  board(dark,0,1.62,1.15,1.65,2.59,.13);
  board(leaf,0,1.62,1.24,1.45,2.37,.09);
  board(cream,0,2.14,1.31,1.04,.88,.04);
  for(const vertical of [false,true])
    board(leaf,0,2.14,1.355,vertical?.19:.68,vertical?.66:.19,.06);
  // A painted fascia tilts toward the field camera like the market signs.
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#114c48';c.fillRect(0,0,768,128);
  c.strokeStyle=c.fillStyle='#ffefc9';c.lineWidth=5;c.strokeRect(8,8,752,112);
  c.font='900 75px system-ui';c.textAlign='center';c.fillText('WILDLIFE REHAB',384,92,686);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.8,.8),new THREE.MeshBasicMaterial({map}));
  sign.position.set(0,3.49,1.46);sign.rotation.x=-.63;center.add(sign);
  const beds=[];
  for(let i=-1;i<=1;i++){
    const u=i*2.09;
    board(dark,u,.34,1.69,1.95,.2,1.1);
    board(0xe7ad52,u,.45,1.69,1.84,.12,1.04);
    board(0xffdc87,u,.52,1.67,1.67,.05,.9);
    for(const s of [-1,1])board(cedar,u+.93*s,.56,1.69,.09,.48,1.13);
    shape(parts,cylinder,leaf,u+.68,.63,1.96,.18,.15,.18);
    shape(parts,cylinder,0x87d2d9,u+.68,.71,1.96,.145,.012,.145);
    beds.push(group(center,u-.12,.56,1.7));
  }
  batchScenery(parts,center);
  return {center,beds,bounds:new THREE.Box3(new THREE.Vector3(x-3.4,y,z-2.2),new THREE.Vector3(x+3.4,y+3.92,z+2.25))};
}
