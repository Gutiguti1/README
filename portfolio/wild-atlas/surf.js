// Shared by the worker and the offline fallback. Each step produces one
// water texture, plus a height/moisture snapshot every fourth step.
function createSurf({cols,base,phase,exposure,moisture,erosion,step}) {
  const size=base.length, sand=base.slice();
  const foam=new Float32Array(size), silt=new Float32Array(size);
  const delta=new Float32Array(size), breaking=new Uint8Array(size);
  const limit=x=>Math.max(0,Math.min(1,x));
  function ease(a,b,x) {
    const f=limit((x-a)/(b-a));
    return f*f*(3-2*f);
  }

  // Apply paired transfers together so moving sediment conserves sand.
  function transfer(i,strength) {
    const side=Math.cos(phase[i]+sand[i]*3)>.1?1:-1;
    let to=i+cols, best=-1;
    for(const offset of [cols,cols+side,side,-side,-cols]) {
      const slope=sand[i]-sand[i+offset];
      const score=slope+(offset>=cols-1?.036:0);
      if(score>best) {best=score;to=i+offset}
    }
    if(best<=0 || base[to]<-1 || base[to]>.65)return;
    const amount=Math.min(erosion[i],erosion[to])*Math.min(.028,strength*(best*.24+.003),
      .43+sand[i]-base[i],.37+base[to]-sand[to]);
    if(amount<=0)return;
    delta[i]-=amount;delta[to]+=amount;
    silt[to]=Math.min(1,silt[to]+amount*27);
  }
  function slump(i,j) {
    const diff=sand[i]-sand[j];
    if(Math.abs(diff)>.103){
      const flow=(diff-Math.sign(diff)*.103)*.14*Math.min(erosion[i],erosion[j]);
      delta[i]-=flow;delta[j]+=flow;
    }
  }
  let last=-1, tick=0, spareGround;
  return function advance({t,x=0,z=-30,pixels=new Uint8Array(size*4),ground}) {
    if(ground)spareGround=ground;
    const dt=Math.min(.1,t-last);last=t;
    const tide=.036-(.178+.153*Math.pow(Math.sin(t*Math.PI/216),8))*Math.cos(t*Math.PI/54);
    const retreat=Math.exp(-dt*1.3),settle=Math.exp(-dt*.78);
    const bedTick=tick++%4===0;
    // Keep a halo beyond the widest camera, including when travelling by boat.
    const rows=size/cols,lo=Math.max(1,Math.floor(rows/2+(z-33)/step));
    const hi=Math.min(rows-1,Math.ceil(rows/2+(z+33)/step));
    const west=Math.max(1,Math.floor(cols/2+(x-28)/step)),east=Math.min(cols-1,Math.ceil(cols/2+(x+28)/step));
    for(let row=lo;row<hi;row++)for(let col=west;col<east;col++){
      const i=row*cols+col,e=exposure[i];
      const level=tide;
      const a=phase[i]+t*1.54+.34*Math.sin(.57*phase[i]+.76*t);
      const crest=Math.max(0,Math.sin(a));
      const surge=crest*crest*crest;
      const h=level+e*(.32*surge+.075*Math.sin(a*.51+.48*t)-.036)+.015*Math.sin(a);
      const depth=h-sand[i];
      const surf=ease(-.05,.045,depth)*(1-ease(.12,.94,depth))*e;
      const force=surge*surf;
      foam[i]=Math.max(foam[i]*retreat,force*1.07);
      silt[i]*=settle;
      if(erosion[i] && force>.22 && !breaking[i]){
        breaking[i]=1;
        transfer(i,.45+force);
      } else if(surge<.08)breaking[i]=0;
      if(bedTick)moisture[i]=Math.max(moisture[i]*.987,ease(-.14,.015,depth)*.94);
      const k=i*4;
      pixels[k]=limit(h+.4)*255;
      pixels[k+1]=limit(foam[i])*255;
      pixels[k+2]=255*silt[i];
      pixels[k+3]=255*limit(e*surge);
    }
    const frame={t,tide,pixels};
    if(bedTick) {
      for(let row=lo;row<hi;row++)for(let col=west;col<east;col++){
        const i=row*cols+col;
        if(!erosion[i]||moisture[i]<.72||base[i]<-.96||base[i]>.64)continue;
        slump(i,i+1);slump(i,i+cols);
      }
      for(let i=(lo-1)*cols;i<(hi+1)*cols;i++)if(delta[i]!==0){
        sand[i]+=delta[i];delta[i]=0;
      }
      frame.ground=spareGround||new Float32Array(size*2);
      spareGround=null;
      frame.ground.set(sand);
      frame.ground.set(moisture,size);
    }
    return frame;
  };
}

if(typeof document==='undefined'){
  let advance;
  self.onmessage=({data})=>{
    if(data.init){advance=createSurf(data.init);return}
    const frame=advance(data);
    const buffers=[frame.pixels.buffer];
    if(frame.ground)buffers.push(frame.ground.buffer);
    self.postMessage(frame,buffers);
  };
}
