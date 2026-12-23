// GitHub Pages hosts static files. Fetch public, CORS-enabled sources directly.
// AIS is kept separate in fleet.js and never included in the hosted snapshot.
const reportsURL='https://raw.githubusercontent.com/Gutiguti1/README/portmiami-data/reports.json';
const periods={level:300,wind:300,air:300,sea:300,tides:3600,alerts:180,radar:240,schedule:900};
const products={level:'water_level',wind:'wind',air:'air_temperature',sea:'water_temperature',tides:'predictions'};
const lifetimes={cranes:900,sky:3600,storms:3600,aqi:5400};
const now=()=>Date.now()/1000;

async function request(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(18000),credentials:'omit'});
  if(!r.ok)throw Error(`Source returned ${r.status}`);
  return r;
}

let snapshot,recheck=0;
async function report(key){
  if(!snapshot||now()>=recheck){
    recheck=now()+120;
    snapshot=request(reportsURL).then(r=>r.json())
      .catch(()=>request(new URL('./reports.json',import.meta.url)).then(r=>r.json()));
  }
  const entry=(await snapshot)[key];
  if(!entry?.data||!Number.isFinite(entry.fetched))throw Error('No report');
  const expires=entry.fetched+lifetimes[key];
  return {...entry,expires,error:expires<=now(),next:expires>now()?Math.min(expires,recheck):recheck};
}

async function noaa(key){
  const product=products[key]||'currents';
  const params=new URLSearchParams({
    station:product==='currents'?key:key==='tides'?'8723170':'8723214',
    product,time_zone:'gmt',format:'json',application:'PortMiamiDigitalTwin',
    units:['wind','currents'].includes(product)?'english':'metric'
  });
  if(key==='level'||key==='tides')params.set('datum','MLLW');
  if(key==='tides'){
    params.set('begin_date',new Date().toISOString().slice(0,10).replaceAll('-',''));
    params.set('range','48');
    params.set('interval','hilo');
  }else params.set('date',product==='currents'?'recent':'latest');
  const r=await request('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?'+params);
  const result=await r.json();
  return key==='tides'?result.predictions:result.data?.at(-1);
}

async function radar(){
  const wms='https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&';
  const caps=await (await request(wms+'request=GetCapabilities')).text();
  const observed=caps.match(/<Dimension name="time" default="([\d:T.Z-]+)"/)?.[1];
  if(!observed)throw Error('Missing radar time');
  const bounds=[-80.56,25.412,-79.76,26.132];
  const query=new URLSearchParams({request:'GetMap',version:'1.1.1',layers:'conus_bref_qcd',
    styles:'',format:'image/png',transparent:'true',srs:'EPSG:4326',time:observed,
    bbox:bounds.join(','),width:512,height:512});
  const image=await (await request(wms+query)).blob();
  if(image.type!=='image/png')throw Error('Missing radar image');
  const png=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(image);
  });
  return {observed,bounds,png};
}

export async function readFeed(key){
  if(key in lifetimes)return report(key);
  let data;
  if(key==='radar')data=await radar();
  else if(key==='alerts'){
    const r=await request('https://api.weather.gov/alerts/active?zone=AMZ630');
    data=(await r.json()).features.map(f=>f.properties)
      .filter(p=>p.status==='Actual'&&p.messageType!=='Cancel');
  }else if(key==='schedule'){
    const r=await request('https://pomtoc.com/wp-json/pomtoc/v1/schedule');
    data=await r.json();
    if(!Array.isArray(data.voyages))throw Error('Missing cargo schedule');
  }else data=await noaa(key);
  if(!data)throw Error('Missing observations');
  const fetched=now();
  return {data,fetched,next:fetched+(periods[key]||600),error:false};
}
