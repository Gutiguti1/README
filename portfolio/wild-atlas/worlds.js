// Load only the selected world's records. In particular, the title screen
// doesn't read every photo album, and saving a position doesn't rewrite one.
const worldStorage=(()=>{
  const $=id=>document.getElementById(id);
  const values=new Map(),dirty=new Set();
  let db,active,onChange;
  function open(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('wild-atlas',1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        db.createObjectStore('worlds',{keyPath:'id'});
        db.createObjectStore('records');
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  function read(store,range){
    return new Promise((resolve,reject)=>{
      const request=db.transaction(store).objectStore(store).getAll(range);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  // Keep the original save intact. Import only game keys, never other
  // storage belonging to the website that hosts Wild Atlas.
  function previousGame(){
    const records=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(/^(wild-atlas:|drift-cove:)/.test(key))records.push({key,value:localStorage.getItem(key)});
      }
    }catch{}
    return records;
  }
  function change(key,value){
    if(values.get(key)===value)return;
    if(value===undefined)values.delete(key);else values.set(key,value);
    dirty.add(key);
    onChange?.();
  }
  function save(checkpoint){
    const world={id:active.id,name:active.name,saved:Date.now(),checkpoint};
    const batch=new Map([...dirty].map(key=>[key,values.get(key)]));
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['worlds','records'],'readwrite');
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>{
        active=world;
        for(const [key,value] of batch)if(values.get(key)===value)dirty.delete(key);
        resolve(world.saved);
      };
      tx.objectStore('worlds').put(world);
      const store=tx.objectStore('records');
      for(const [key,value] of batch){
        const id=[world.id,key];
        if(value===undefined)store.delete(id);
        else store.put({key,value},id);
      }
    });
  }
  function choose(onPlay){
    return new Promise(resolve=>{
      let worlds=[],legacy=[],busy=false;
      const error=text=>{
        $('worldError').textContent=text;
        $('worldError').hidden=!text;
      };
      const unavailable='Cannot save worlds. Allow site storage or free up space, then try again.';
      function show(panel){
        for(const id of ['worldHome','worldList','createWorld'])$(id).hidden=id!==panel;
        $('worldBack').hidden=panel==='worldHome';
        error('');
      }
      async function play(world,create=false){
        if(busy)return;
        onPlay?.();
        busy=true;
        try{
          const records=create?[]:world.importing?legacy:
            await read('records',IDBKeyRange.bound([world.id],[world.id,[]]));
          values.clear();dirty.clear();active=world;
          for(const {key,value} of records){
            values.set(key,value);
            if(world.importing)dirty.add(key);
          }
          if(create||world.importing)await save(null);
          resolve();
        }catch{
          busy=false;
          error(unavailable);
        }
      }
      function render(){
        const latest=worlds[0];
        $('continueWorld').hidden=!latest;
        $('newWorld').classList.toggle('sunButton',!latest);
        $('chooseWorld').hidden=worlds.length<2;
        if(!latest)return;
        $('continueWorld').querySelector('small').textContent=latest.name;
        $('continueWorld').onclick=()=>play(latest);
        for(const world of worlds){
          const button=document.createElement('button'),detail=document.createElement('small');
          button.textContent=world.name;
          detail.textContent=world.saved?
            [world.checkpoint?.place,new Date(world.saved).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})].filter(Boolean).join(' · '):
            'Previous game';
          button.append(detail);button.onclick=()=>play(world);
          $('worldList').append(button);
        }
      }
      $('worldBack').onclick=()=>{show('worldHome');$('newWorld').focus()};
      $('chooseWorld').onclick=()=>{show('worldList');$('worldList').firstChild.focus()};
      const taken=name=>worlds.some(w=>w.name.toLowerCase()===name.toLowerCase());
      $('newWorld').disabled=true;
      $('newWorld').onclick=()=>{
        show('createWorld');
        let name='Fern Falls',i=1;
        while(taken(name))name=`Fern Falls ${++i}`;
        $('worldName').value=name;$('worldName').select();
      };
      $('createWorld').onsubmit=e=>{
        e.preventDefault();
        const name=$('worldName').value.trim();
        if(!name||taken(name)){
          error(name?'That world already exists. Choose another name.':'Enter a world name.');
          $('worldName').select();return;
        }
        const id=crypto.getRandomValues(new Uint32Array(4)).join('-');
        play({id,name},true);
      };
      open().then(async database=>{
        db=database;
        worlds=(await read('worlds')).sort((a,b)=>b.saved-a.saved);
        if(!worlds.some(w=>w.id==='legacy')){
          legacy=previousGame();
          if(legacy.length)worlds.push({name:'Fern Falls',id:'legacy',importing:true});
        }
        render();
        $('newWorld').disabled=false;
      }).catch(()=>error(unavailable));
    });
  }
  return {choose,save,get active(){return active},onChange(fn){onChange=fn},
    getItem:key=>values.get(key)??null,setItem:(key,value)=>change(key,String(value)),removeItem:key=>change(key)};
})();
