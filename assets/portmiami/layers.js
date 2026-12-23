import {createReplay} from './replay.js';
const rad=Math.PI/180;
const $=id=>document.getElementById(id);
const presets={weather:'Bay',depth:'Channels',history:'Replay'};
const channels=[
  ['Government Cut',3490,1320,2610],['Fisher Island basin',1690,785,1750],
  ['Fisherman’s Channel',750,769,1950],['Main Channel',-812,-615,2480],
  ['Dodge Island Cut',-1172,120,1940],['Lummus Island basin',-443,701,1650]
];
const external=(url,text)=>`<a class="external" href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const weatherURL='https://forecast.weather.gov/shmrn.php?mz=amz630';
const ago=minutes=>Date.now()-minutes*60000;

export function createLayers({map,feeds,paint,clean,title,row,article,time,date,updated}){
  let active='',depthReady=false,loading=0,failed=false,radarOn=true;
  const replay=createReplay({map,paint,title,time,date,showKey});
  const key=$('layerKey');
  const data=k=>feeds[k]?.data;
  const valid=k=>feeds[k]&&!feeds[k].error&&feeds[k].next*1000>Date.now();
  const when=d=>`${date(d)} · ${time(d)} ET`;
  const pending=k=>`<p class="meta">${feeds[k]?'Unavailable · retrying automatically':'Connecting…'}</p>`;
  const screen=()=>active==='history'||active==='depth';
  function alerts(){
    if(!valid('alerts'))return [];
    return data('alerts').filter(a=>Date.parse(a.expires)>Date.now()&&Date.parse(a.ends||a.expires)>Date.now())
      .sort((a,b)=>Date.parse(a.onset||a.effective)-Date.parse(b.onset||b.effective));
  }
  function weather(){
    const radar=data('radar'),obs=data('sky');
    const clouds=({BKN:'Broken clouds',OVC:'Overcast',SCT:'Scattered clouds',FEW:'Few clouds',CLR:'Clear',SKC:'Clear'})[obs?.cover];
    const air=data('aqi'),storms=data('storms');
    const notices=alerts().map(a=>{
      const start=a.onset||a.effective;
      const timing=Date.parse(start)>Date.now()?`Starts ${when(start)}`:`Until ${when(a.ends||a.expires)}`;
      return `<details class="advisory"><summary>${clean(a.event)}<span class="meta">${timing}</span></summary><p>${clean(a.description)}</p></details>`;
    }).join('');
    return article('Biscayne Bay',valid('alerts')?notices||'<p>No active zone alerts reported.</p>':pending('alerts'))+
      article('Regional radar',radar?`<div class="radar"><img src="data:image/png;base64,${radar.png}" alt="Radar reflectivity within 40 km of PortMiami">
        <b>PortMiami</b><span>N ↑</span><small>20 km</small></div>
        <p class="meta ${radarFresh()?'':'warn'}">NOAA · ${radarFresh()?'':'Last known · '}${when(radar.observed)}<br>North up · Green to red: increasing reflectivity. Clear areas have no displayed return.</p>`:pending('radar'),
        `<button class="link" data-radar aria-pressed="${radarOn}" ${radarFresh()?'':'disabled'}>3D overlay: ${radarOn?'On':'Off'}</button>`)+
      article('Atlantic storms',valid('storms')?(storms.map(s=>{
        const lat=parseFloat(s.latitudeNumeric??s.latitude);
        const lon=s.longitudeNumeric!=null?Number(s.longitudeNumeric):-Math.abs(parseFloat(s.longitude));
        const h=Math.sin((lat-25.772)*rad/2)**2+Math.cos(lat*rad)*Math.cos(25.772*rad)*Math.sin((lon+80.16)*rad/2)**2;
        const distance=Math.round(12742*Math.asin(Math.sqrt(h)));
        return row(clean(s.name||s.id),Number.isFinite(distance)?`${distance.toLocaleString()} km`:'—',clean(s.classification||s.id)+' · from port');
      }).join('')||'<p>No active Atlantic systems listed by NHC.</p>')+`<p class="meta">${updated('storms')}</p>`:pending('storms'))+
      article('Miami air quality',air?air.map(a=>row(clean(a.pollutant),`${a.aqi} AQI`,clean(a.category)+' · '+time(a.observed)+' ET')).join('')+
        `<p class="meta">${!valid('aqi')||Date.parse(air[0].observed)<ago(180)?'Last known · ':''}AirNow · ${date(air[0].observed)} · Preliminary regional readings, not dock sensors.</p>`:pending('aqi'))+
      article('Airport weather',obs?row('Visibility',`${clean(obs.visib??'—')} mi`,`${valid('sky')&&obs.obsTime*1000>ago(120)?'':'Last known · '}${when(obs.obsTime*1000)}`)+
        `<p>KMIA · ${clouds||'Sky cover unavailable'}${obs.wxString?' · '+clean(obs.wxString):''}. Airport sky and rain inform the scene; conditions at the port can differ.</p>`:pending('sky'))+
      external(weatherURL,'NWS marine forecast')+external('https://www.nhc.noaa.gov/','Hurricane tracks & advisories')+
      external('https://www.airnow.gov/','AirNow');
  }
  const status=()=>failed?'<p class="warn">Layer unavailable. <button class="link" data-retry>Try again</button></p>':'<p>Loading NOAA data…</p>';
  function depth(){
    if(!depthReady)return status();
    return article('Seabed relief',`<div class="scale"></div><div class="section-head meta"><span>0 m</span><span>6 m</span><span>12 m</span><span>18+ m</span></div>
      <p>Approximate depth below the NOAA elevation mosaic’s reference surface. Relief is exaggerated 8×. Gray indicates missing coverage.</p>
      <p>Gold lines outline charted dredged areas. Contours are spaced 2 m apart. Not current soundings or a navigation chart.</p>`)+
      article('Channels & turning basins',channels.map(([name],i)=>`<button class="row" data-reach="${i}">${name}<span class="link">Locate</span></button>`).join(''))+
      external('https://www.ncei.noaa.gov/products/digital-elevation-models','NOAA elevation models')+
      external('https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer/228','NOAA ENC dredged areas');
  }
  function reach(i){
    const [name,x,z,d]=channels[i];map.focus(name,x,z,d,.16,.97);
  }
  function labels(){
    const pin=(text,x,z,click,style='')=>({text,anchor:map.at(x,z),style,click});
    if(active==='depth')return depthReady?channels.map(([n,x,z],i)=>pin(n,x,z,()=>reach(i))):[];
    if(active==='history')return replay.labels();
    return [];
  }
  function showKey(){
    const text={depth:depthReady?'NOAA · Depth relief ×8':'',history:replay.key(),
      weather:radarOn&&radarFresh()?`Radar · ${time(data('radar').observed)} ET`:''}[active];
    key.hidden=!text;key.textContent=text||'';
  }
  const radarFresh=()=>valid('radar')&&Date.parse(data('radar')?.observed)>ago(20);
  function conditions(){
    map.radar(active==='weather'&&radarOn&&radarFresh()?data('radar'):null);
    const sky=data('sky');
    $('rain').hidden=screen()||!valid('sky')||!(sky?.obsTime*1000>ago(120))||!/RA|DZ/.test(sky.wxString||'');
    showKey();
  }
  async function select(next){
    if(active==='history')replay.close();
    map.showDepth(false);
    active=presets[next]?next:'';
    if(!active){conditions();return;}
    failed=false;
    map.preset(presets[active]);
    if(next==='history')replay.open();
    conditions();
    if(next!=='depth')return;
    const request=++loading;
    try{
      if(!depthReady)await map.loadDepth();
      depthReady=true;
      if(active===next&&request===loading)map.showDepth(true);
    }catch{if(request===loading)failed=true;}
    if(active===next&&request===loading){showKey();paint();}
  }
  function click(d){
    if(active==='history')return replay.click(d);
    if('retry' in d){select(active);paint();$('panel').scrollTop=0;}
    if('radar' in d){radarOn=!radarOn;conditions();paint();}
    if(d.reach!=null)reach(+d.reach);
  }
  return {weather,depth,playback:replay.panel,labels,click,conditions,select,
    recorded:replay.recorded,seek:replay.seek,
    get active(){return !!active;},get staticView(){return screen();}};
}
