// Optional Three.js layers. No model here supplies observations to the live feeds.
const T=window.THREE;

let depthRequest;
export function depthData(){
  if(!depthRequest)depthRequest=Promise.all([
    fetch('channels.json').then(r=>r.json()),
    fetch('depths.bin').then(r=>r.arrayBuffer()).then(b=>new Uint8Array(b))
  ]).then(([chart,grid])=>{
    if(grid.length!==chart.size[0]*chart.size[1])throw Error('Incomplete elevation grid');
    return {chart,grid};
  }).catch(error=>{depthRequest=null;throw error;});
  return depthRequest;
}

export async function seabed(scene,project){
  const {chart,grid}=await depthData();
  const [w,h]=chart.size,[west,south,east,north]=chart.bounds;
  const group=new T.Group(),mesh=new T.BufferGeometry();
  const points=new Float32Array(grid.length*3),colors=new Float32Array(points.length),indices=[];
  const stops=[0x8ee7cb,0x25c0c3,0x088ea9,0x11688d,0x13456e,0x102646].map(c=>new T.Color(c));
  const color=new T.Color();
  const [x0]=project(west,north),[x1]=project(east,north);
  for(let row=0;row<h;row++){
    const [,z]=project(west,north-(north-south)*(row+.5)/h);
    for(let col=0;col<w;col++){
      const i=row*w+col,depth=grid[i]===255?0:grid[i]/10;
      points.set([x0+(col+.5)*(x1-x0)/w,-depth*8-.6,z],3*i);
      const band=Math.min(4.99,depth/3.6),k=Math.floor(band);
      if(grid[i]===255)color.setHex(0x668992);
      else color.copy(stops[k]).lerp(stops[k+1],band-k);
      color.toArray(colors,i*3);
      if(col&&row){
        // Keep the mesh closed at the shoreline. Dropping partial triangles
        // exposes the background through sawtooth gaps at oblique angles.
        indices.push(i-w-1,i-1,i-w,i-1,i,i-w);
      }
    }
  }
  mesh.setAttribute('position',new T.BufferAttribute(points,3));
  mesh.setAttribute('color',new T.BufferAttribute(colors,3));
  mesh.setIndex(indices);
  const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
  paint.onBeforeCompile=shader=>{
    shader.vertexShader='varying float depthBand;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndepthBand=(-position.y-.6)/16.;');
    shader.fragmentShader='varying float depthBand;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float width=max(.001,fwidth(depthBand));
      float contour=1.-smoothstep(0.,width,abs(fract(depthBand+.5)-.5));
      diffuseColor.rgb+=vec3(.05,.09,.09)*contour*step(.1,depthBand)*(1.-smoothstep(.09,.55,width));`);
  };
  group.add(new T.Mesh(mesh,paint));
  const base=new T.Mesh(new T.PlaneGeometry(38000,38000).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x344b5a}));
  base.position.y=-216;group.add(base);
  const lines=[];
  for(const {ring} of chart.areas){
    for(let i=1;i<ring.length;i++)for(const pt of [ring[i-1],ring[i]]){
      const [x,z]=project(...pt);lines.push(x,1,z);
    }
  }
  const boundaries=new T.BufferGeometry();
  boundaries.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  group.add(new T.LineSegments(boundaries,new T.LineBasicMaterial({color:0xffe09c,transparent:true,opacity:.96,fog:false})));
  group.visible=false;scene.add(group);
  return group;
}

export function radarLayer(scene,project){
  const paint=new T.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,opacity:.72,side:T.DoubleSide});
  const plane=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),paint);
  plane.visible=false;scene.add(plane);
  let stamp=null;
  return frame=>{
    if(!frame){plane.visible=false;stamp=null;return;}
    if(frame.observed===stamp)return;
    stamp=frame.observed;
    const [west,south,east,north]=frame.bounds;
    const [l,t]=project(west,north),[r,b]=project(east,south);
    plane.scale.set(r-l,1,b-t);plane.position.set((l+r)/2,32,(t+b)/2);
    plane.visible=false;
    new T.TextureLoader().load('data:image/png;base64,'+frame.png,texture=>{
      if(stamp!==frame.observed){texture.dispose();return;}
      texture.colorSpace=T.SRGBColorSpace;
      paint.map?.dispose();paint.map=texture;paint.needsUpdate=true;plane.visible=true;
    });
  };
}

export function flags(scene,block,instances){
  const list=[];
  for(const [x,z] of [[1358,548],[1220,522],[725,270],[166,58],[-880,-377],[-1620,-735]]){
    block(x,13.7,z,.24,20,.24,0xe1ded2);
    const cloth=new T.PlaneGeometry(7,3.8,10,1).translate(3.5,21.6,0);
    const flag=new T.Mesh(cloth,new T.MeshLambertMaterial({color:list.length%2?0xf4ac3f:0x007f90,side:T.DoubleSide}));
    flag.position.set(x,0,z);scene.add(flag);list.push(flag);
  }
  instances(0);
  return (t,from,wind)=>{
    for(const flag of list){
      flag.visible=Number.isFinite(from)&&wind>0;
      if(!flag.visible)continue;
      flag.rotation.y=-(from+90)*Math.PI/180;
      const p=flag.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i);
        p.setZ(i,x*.1*Math.sin(x*1.3-t*Math.min(8,wind*.45)));
      }
      p.needsUpdate=true;
    }
  };
}
