import {fresh} from './fleet.js';

const minute=60000,day=1440*minute;
let database,lastSeen=new Map();
function openHistory(){
  if(!database)database=new Promise((resolve,reject)=>{
    const request=indexedDB.open('portmiami-replay',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('reports',{keyPath:['seen','id']});
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  return database;
}

// A successful snapshot marks time even when every ship is still broadcasting
// the same fix. ID 0 is reserved for these markers, never a vessel.
export async function recordTraffic(ships){
  if(!ships.length)return;
  const now=Date.now(),db=await openHistory();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('reports','readwrite'),store=tx.objectStore('reports');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
    // Allow the first frame to use fixes already valid at the 24-hour cutoff.
    store.delete(IDBKeyRange.upperBound([now-day-30*minute]));
    store.put({seen:now,id:0});
    for(const ship of ships){
      if(ship.seen!==lastSeen.get(ship.id))store.put({...ship,captured:now});
    }
  });
  lastSeen=new Map(ships.map(s=>[s.id,s.seen]));
}

export async function harborHistory(signal){
  const db=await openHistory(),now=Date.now(),from=now-day;
  const tracks=new Map(),times=new Set();
  let lower=[from-30*minute];
  // Read in time order, keeping the vessel metadata once per track.
  while(!signal.aborted){
    const rows=await new Promise((resolve,reject)=>{
      const store=db.transaction('reports').objectStore('reports');
      const request=store.getAll(IDBKeyRange.bound(lower,[now,Infinity],true),3000);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>resolve(request.result);
    });
    for(const s of rows){
      if(!s.id){
        if(s.seen>=from)times.add(s.seen);
        continue;
      }
      // Older recordings only have AIS timestamps. Start at the first
      // repeated observation, not an isolated fix from before recording.
      if(!s.captured&&tracks.has(s.id)&&s.seen>=from)times.add(s.seen);
      if(!tracks.has(s.id))tracks.set(s.id,{model:s,points:[]});
      const {seen,lon,lat,speed,heading}=s;
      tracks.get(s.id).points.push({seen,lon,lat,speed,heading});
    }
    if(rows.length<3000)break;
    const last=rows[rows.length-1];
    lower=[last.seen,last.id];
  }
  return {tracks:[...tracks.values()].sort((a,b)=>b.model.length-a.model.length),...timeline(times)};
}

// Both scrubbing and playback use recorded time, so an overnight outage
// jumps straight to the next snapshot instead of showing an empty harbor.
export function timeline(times){
  const spans=[];
  let duration=0;
  for(const at of times){
    const last=spans[spans.length-1];
    if(!last||at-last.end>2*minute){
      if(last)duration+=1000;
      spans.push({start:at,end:at,offset:duration});
    }else{
      duration+=at-last.end;
      last.end=at;
    }
  }
  function timestamp(elapsed){
    const span=spans.find(s=>elapsed<=s.offset+s.end-s.start)||spans[spans.length-1];
    return Math.min(span.end,span.start+Math.max(0,elapsed-span.offset));
  }
  return {spans,duration,timestamp};
}

export function archiveFrame(tracks,at){
  const ships=[];
  for(const {model,points} of tracks){
    let lo=0,hi=points.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(points[mid].seen<=at)lo=mid+1;else hi=mid;
    }
    const p=points[lo-1],q=points[lo];
    // A gap too long for interpolation doesn't invalidate the last fix.
    // Use the live fleet's expiry: 30 minutes stopped, 10 minutes moving.
    if(!p||!fresh(p,at))continue;
    const gap=q&&q.seen-p.seen;
    const k=gap>0&&gap<=5*minute?(at-p.seen)/gap:0;
    const mix=field=>k?p[field]+(q[field]-p[field])*k:p[field];
    let heading=p.heading;
    if(k&&heading!=null&&q.heading!=null)heading=(heading+k*((q.heading-heading+540)%360-180)+360)%360;
    ships.push({...model,id:-model.id,lon:mix('lon'),lat:mix('lat'),speed:p.speed,heading,seen:at});
  }
  return ships;
}
