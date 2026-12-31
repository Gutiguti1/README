// Original Wild Atlas score. Each bar is a chord followed by [beat, MIDI note]
// pairs for the right hand. All instruments and room reflections are synthesized.
const atlasPieces=[
  {
    name:'Morning at Fern Falls',bpm:68,beats:4,gap:19,
    bars:[
      [[38,45,52,54], .5,69, 2,76, 3,74],
      [[35,42,50,54], 1,73, 2.5,69],
      [[31,38,47,54], 0,71, 1.5,69, 2,66],
      [[33,40,47,50], 1,64],
      [[38,45,52,54], .5,69, 2,76, 2.75,78, 3.5,76],
      [[37,45,52,57], 0,73, 2,69],
      [[35,42,50,57], .5,66, 1.5,71, 3,74],
      [[31,38,47,54], 1,69],
      [[40,47,54,55], 0,67, 1,71, 2.5,78],
      [[42,49,54,57], .5,76, 2,73],
      [[31,38,47,54], 0,74, 1.5,71, 2,69, 3.5,66],
      [[33,40,47,52], .5,64, 2.5,69],
      [[35,42,50,54], 0,74, 1,76, 2,78, 3,81],
      [[31,38,47,54], 1,78, 2.5,74],
      [[33,40,47,49], 0,71, 1.5,69, 3,64],
      [[38,45,52,54], .5,62]
    ]
  },
  {
    name:'Glasswater',bpm:84,beats:6,gap:28,
    bars:[
      [[36,43,50,55], 1,76, 3,79, 5,74],
      [[33,40,48,55], 0,72, 3,69],
      [[29,36,45,52], 1,67, 2,69, 4,76],
      [[31,38,47,50], 0,74],
      [[40,47,55,59], 1,79, 2,83, 4,81],
      [[33,40,48,55], 0,76, 3,72, 5,71],
      [[38,45,53,60], 1,69, 3,65, 4,64],
      [[31,38,48,55], 0,62, 5,67],
      [[29,36,45,52], 1,72, 3,76, 5,79],
      [[40,47,55,59], 0,83, 2,79, 3,76],
      [[33,40,48,55], 1,81, 3,79, 4,76, 5,72],
      [[38,45,53,60], 1,74],
      [[29,36,45,52], 0,69, 2,72, 4,79],
      [[31,38,47,52], 1,76, 3,74, 5,71],
      [[36,43,50,52], 0,72, 3,67],
      [[36,43,52,55]]
    ]
  },
  {
    name:'Pinewild After Dark',bpm:56,beats:4,gap:34,
    bars:[
      [[33,40,48,55], 1,71, 2.5,72],
      [[29,36,45,52], .5,76, 3,69],
      [[36,43,50,52], 1,67, 2,64],
      [[31,38,47,50]],
      [[33,40,48,55], .5,71, 2,72, 3,76],
      [[40,47,50,55], 1,79, 2.5,74],
      [[29,36,45,52], .5,72, 1.5,69, 3,67],
      [[38,45,53,60], 1,65],
      [[34,41,50,53], 0,62, 1,65, 2.5,69],
      [[29,36,45,52], 1,72, 3,76],
      [[36,43,50,55], .5,74, 2,67, 3.5,64],
      [[40,47,50,55], 1,59],
      [[38,45,53,60], .5,65, 1.5,69, 3,72],
      [[29,36,45,52], 0,76, 2,72, 3,67],
      [[33,40,48,55], .5,69, 2.5,64],
      [[33,40,48,52], 1,60]
    ]
  }
];

function createScore(ctx,output){
  const room=ctx.createConvolver(),wet=ctx.createGain();
  const impulse=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);
  for(let channel=0;channel<2;channel++){
    const samples=impulse.getChannelData(channel);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**3;
  }
  room.buffer=impulse;
  wet.gain.value=.32;
  room.connect(wet).connect(output);
  const felt=ctx.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.32,.15,.045,.024,.01]));
  function note(pitch,at,volume,length,pad=false){
    const tone=ctx.createOscillator(),env=ctx.createGain(),pan=ctx.createStereoPanner();
    const frequency=440*2**((pitch-69)/12);
    tone.frequency.value=frequency;
    pan.pan.value=Math.max(-.45,Math.min(.45,(pitch-57)/58));
    env.gain.setValueAtTime(0,at);
    if(pad){
      tone.detune.value=4;
      env.gain.linearRampToValueAtTime(volume,at+1.6);
      env.gain.linearRampToValueAtTime(0,at+length);
    }else{
      // A short bright attack melts into a softer, slightly detuned string.
      const string=ctx.createOscillator(),body=ctx.createGain();
      string.frequency.value=frequency;
      string.detune.value=-3;
      body.gain.value=.48;
      string.connect(body).connect(env);
      string.start(at);string.stop(at+length);
      tone.setPeriodicWave(felt);
      env.gain.linearRampToValueAtTime(volume,at+.014);
      env.gain.exponentialRampToValueAtTime(volume*.32,at+.45);
      env.gain.exponentialRampToValueAtTime(.0001,at+length);
    }
    tone.connect(env).connect(pan);
    pan.connect(room);pan.connect(output);
    tone.start(at);tone.stop(at+length);
  }
  let piece=0,bar=0,next=ctx.currentTime+.18;
  // Schedule on the audio clock, not the frame clock. Never replay missed bars.
  return function schedule(){
    if(next>ctx.currentTime+.65)return;
    next=Math.max(next,ctx.currentTime+.03);
    const {bars,beats,bpm,gap}=atlasPieces[piece],beat=60/bpm;
    const [chord,...melody]=bars[bar];
    const pattern=beats===6?[0,1,2,4]:piece===2?[0,.06,1.5,2]:[0,.5,1,2.5];
    chord.forEach((pitch,i)=>{
      if(i<3||bar%4!==3)note(pitch,next+beat*pattern[i],i===0?.088:.052,4.3);
      if(i>0&&bar>0&&bar<bars.length-1)note(pitch,next,.012,beat*beats+2,true);
    });
    for(let i=0;i<melody.length;i+=2){
      note(melody[i+1],next+beat*melody[i]+.022,i===0?.13:.105,3.7);
    }
    next+=beat*beats;
    if(++bar===bars.length){
      bar=0;piece=(piece+1)%atlasPieces.length;next+=gap;
    }
  };
}

// Unlock on the title-screen gesture (before any asynchronous save loading).
let atlasContext;
function unlockAudio(){
  try{
    atlasContext??=new AudioContext();
    atlasContext.resume().catch(()=>{});
  }catch{} // Audio is optional on browsers without Web Audio.
}

function createGameAudio(){
  const ctx=atlasContext,button=$('sound'),music=$('musicVolume'),nature=$('natureVolume');
  if(!ctx){
    button.hidden=$('audioLevels').hidden=true;
    return null;
  }
  let muted=false;
  const key='wildAtlas.audio';
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved){
      muted=saved.muted===true;
      music.value=saved.music;
      nature.value=saved.nature;
    }
  }catch{}
  const score=ctx.createGain(),ambience=ctx.createGain();
  score.gain.value=ambience.gain.value=0;
  score.connect(ctx.destination);ambience.connect(ctx.destination);
  const schedule=createScore(ctx,score);
  // Filtered surf and directional animal calls share the nature fader.
  const size=ctx.sampleRate*8,buf=ctx.createBuffer(2,size,ctx.sampleRate);
  for(let channel=0;channel<2;channel++){
    const arr=buf.getChannelData(channel);
    let prev=0;
    for(let i=0;i<size;i++)arr[i]=prev=prev*.96+(Math.random()-.5)*.18;
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
  filter.frequency.value=940;gain.gain.value=0;src.buffer=buf;src.loop=true;
  src.connect(filter).connect(gain).connect(ambience);src.start();
  const enabled=()=>!muted&&(+music.value>0||+nature.value>0);
  function sync(){
    const on=enabled();
    button.setAttribute('aria-pressed',on);
    button.title=on?'Mute game audio':'Enable game audio';
    button.querySelector('use').setAttribute('href',on?'#audio':'#mute');
    score.gain.setTargetAtTime(+music.value/100,ctx.currentTime,.08);
    ambience.gain.setTargetAtTime(+nature.value/100,ctx.currentTime,.08);
    if(!on||document.hidden||$('pauseMenu').open)ctx.suspend().catch(()=>{});
    else ctx.resume().catch(()=>{});
  }
  function save(){
    sync();
    try{localStorage.setItem(key,JSON.stringify({muted,music:music.value,nature:nature.value}))}catch{}
  }
  button.onclick=()=>{
    muted=enabled();
    if(!+music.value&&!+nature.value){
      music.value=music.defaultValue;nature.value=nature.defaultValue;
    }
    save();
  };
  music.oninput=nature.oninput=()=>{muted=false;save()};
  document.addEventListener('visibilitychange',sync);
  sync();
  return {ctx,ambience,sync,get on(){return !muted&&+nature.value>0},
    update(time,reading){
      if(ctx.state!=='running')return;
      if(+music.value>0)schedule();
      const swell=.5+.5*Math.sin(time*1.54);
      gain.gain.setTargetAtTime((.12+.19*swell)*(reading?.45:1),ctx.currentTime,.19);
      filter.frequency.setTargetAtTime(850+940*swell,ctx.currentTime,.3);
    }
  };
}
