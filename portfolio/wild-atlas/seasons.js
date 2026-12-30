// Local migration windows are game seasons, not the computer's calendar.
const seasonNames=['Spring','Summer','Autumn','Winter'];
const migrations=new Map([
  ['Osprey',[0,1]],['Blue dasher dragonfly',[0,1]],['Western sandpiper',[0,2]],
  ['Elegant tern',[1]],['Whale shark',[1]],['Monarch butterfly',[1,2]],
  ['Long-billed curlew',[2]],['Harlequin duck',[2,3]],['Snowy owl',[3]],
  ['Greater flamingo',[3,0]]
]);
const dayKey='wild-atlas:calendar',daysPerSeason=2;
let fieldDay=0;
try{
  const day=Number(worldStorage.getItem(dayKey));
  if(Number.isSafeInteger(day)&&day>0)fieldDay=day;
}catch{}
const seasonIndex=()=>Math.floor(fieldDay/daysPerSeason)%4;
const currentSeason=()=>seasonNames[seasonIndex()];
const windowsFor=a=>migrations.get(species[a.id].name);
const inSeason=a=>!windowsFor(a)||windowsFor(a).includes(seasonIndex());
const seasonHint=a=>windowsFor(a)?.map(i=>seasonNames[i]).join(' / ')||'';
function advanceDay(){
  const before=currentSeason();
  fieldDay++;
  try{worldStorage.setItem(dayKey,String(fieldDay))}catch{}
  if(before!==currentSeason()){
    if(targetAnimal&&!inSeason(targetAnimal))targetAnimal=null;
    toast(`${currentSeason()} has arrived · New migration jobs at Fern Market`);
  }
}
function chooseSleep(place,start){
  openPage(`<div class="label">${place}</div><h2 id="title">Rest until</h2>
    <div class="rest"><button id="dawn">Morning</button><button id="dark">Night</button><button id="low">Low tide</button></div>`);
  function sleep(hour){
    if(!journal.open)return;
    journal.close();
    const before=gameHour(),day=fieldDay;
    // The animation takes a few seconds. Count midnight from the moment
    // the player chose to sleep, not from the end of the fade.
    start(()=>{
      if(hour===null)time=Math.floor((time+108)/216)*216+108;
      else setHour(hour);
      if(hour===null?gameHour()<before:hour<=before)advanceDay();
      photography.sleep(day,before);
      toast(hour===null?'Spring low tide · Watch for exposed sandbars':
        hour===8?`Good morning · 8:00 AM · ${currentSeason()}`:`Nightfall · 9:00 PM · ${currentSeason()}`);
    });
  }
  $('dawn').onclick=()=>sleep(8);
  $('dark').onclick=()=>sleep(21);
  $('low').onclick=()=>sleep(null);
}
