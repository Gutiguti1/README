// Store independent prints, not indexes into the rolling album.
function createCabinDecor(room,part,box){
  const storageKey='drift-cove:cabin-prints:v1';
  const loader=new THREE.TextureLoader();
  function frame(label,x,y,z,size){
    const mount=group(room,x,y,z);
    mount.visible=false;
    // Slightly taller mats compensate for the downward view of the wall.
    mount.scale.set(size,size*1.12,1);
    part(mount,box,0x522f26,0,0,0,1,1,.1);
    part(mount,box,0xf3ac48,0,0,.055,.94,.94,.035);
    part(mount,box,0xfff0ce,0,0,.08,.89,.89,.025);
    const picture=new THREE.Mesh(new THREE.PlaneGeometry(.8,.8),new THREE.MeshBasicMaterial());
    picture.position.z=.1;
    mount.add(picture);
    return {label,mount,picture,print:null};
  }
  // The first two slots retain their original save positions.
  const frames=[
    frame('Above the bed',-6.6,2.91,-5.48,2.04),
    frame('Above the fire',6.48,3.27,-4.49,1.6),
    frame('By the bed',-4.22,2.75,-5.48,1.75),
    frame('Left of window',-2.33,2.75,-5.48,1.75),
    frame('Right of window',2.33,2.75,-5.48,1.75),
    frame('By the fire',4.22,2.75,-5.48,1.75)
  ];
  const wall=[frames[0],...frames.slice(2),frames[1]];
  // A pair of woodblock-style landscape prints for an empty photo album.
  function landscapePrint(name,sky,sun,ridges){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=320;
    const c=canvas.getContext('2d');
    c.fillStyle=sky;c.fillRect(0,0,320,320);
    c.fillStyle=sun;c.beginPath();c.arc(209,101,58,0,Math.PI*2);c.fill();
    ridges.forEach((color,i)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(0,320);
      for(let j=0;j<=8;j++)c.lineTo(j*40,153+52*i+Math.sin(j*.9+i*2.3)*(56-i*13));
      c.lineTo(320,320);c.fill();
    });
    for(const [x,y,h] of [[42,290,134],[84,299,92],[270,310,66]]){
      c.fillRect(x-4,y-h,8,h);
      for(let j=0;j<3;j++){
        const top=y-h+j*h*.22,w=h*(.16+.04*j);
        c.beginPath();c.moveTo(x,top);c.lineTo(x+w,top+h*.42);c.lineTo(x-w,top+h*.42);c.fill();
      }
    }
    return {name,src:canvas.toDataURL('image/jpeg',.94)};
  }
  const art=[landscapePrint('Sunset ridge','#ffb168','#ffefae',['#da6e45','#933e40','#492e38']),
    landscapePrint('Moonlit pines','#86c3cc','#fff6cf',['#398994','#24606b','#123942'])];
  function display(slot,print){
    const material=slot.picture.material;
    slot.mount.visible=false;
    if(material.map)material.map.dispose();
    material.map=null;
    slot.print=print;
    if(!print)return;
    material.map=loader.load(print.src,texture=>{
      if(texture===material.map)slot.mount.visible=true;
    },undefined,()=>{
      if(slot.print===print){
        display(slot,null);
        if(!button.hidden)toast('Could not load this wall photo');
      }
    });
    material.map.colorSpace=THREE.SRGBColorSpace;
    material.needsUpdate=true;
  }

  const button=document.createElement('button');
  button.id='wallPhotos';
  button.className='paper';
  button.hidden=true;
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='<svg aria-hidden="true"><use href="#camera"/></svg>Decorate';
  $('cabinControls').append(button);
  let restored=false;
  function enter(){
    button.hidden=false;
    if(restored)return;
    restored=true;
    let saved;
  try{saved=JSON.parse(worldStorage.getItem(storageKey))}catch{return}
    if(!Array.isArray(saved))return;
    frames.forEach((slot,i)=>{
      const print=saved[i];
      if(guide.jpeg(print?.src)&&typeof print.name==='string'&&print.name.length<=100)
        display(slot,{name:print.name,src:print.src});
    });
  }
  function hang(slot,print){
    if(!journal.open||button.hidden||button.disabled||!$('cabinAlbum'))return;
    display(slot,print);
    journal.close();
    try{
      worldStorage.setItem(storageKey,JSON.stringify(frames.map(f=>f.print)));
      toast(print?`${print.name} · ${slot.label}`:'Wall photo removed');
    }catch{
      toast('Storage unavailable · Wall changed for this session only');
    }
  }

  // Use the game's own modal so movement, pointer input and Escape have the
  // same behavior as in the field guide. openPage also cancels pending walks.
  function open(target){
    if(button.hidden||button.disabled)return;
    const photos=guide.prints().filter(photo=>guide.jpeg(photo.src));
    let selected=target||wall.find(slot=>!slot.print)||wall[0];
    openPage(`<section id="cabinAlbum">
      <div class="label">Fern Cabin</div>
      <h2 id="title">Decorate</h2>
      <div class="garmentTabs decorTabs"><button aria-pressed="true">Wall decor</button><button id="toPlants">Plants</button><button id="toAquariums">Aquariums</button></div>
      <div class="wallSlots" role="group" aria-label="Choose a frame"></div>
      <button id="removePrint">Take down</button>
      <p id="wallPrompt" aria-live="polite"></p>
      <div class="wallPrints" role="group" aria-label="Photo album"></div>
      <p class="wallNote">Framed photos stay here even after they leave your album.</p>
    </section>`);
    const panel=$('cabinAlbum');
    const remove=$('removePrint');
    $('toPlants').onclick=cabin.plants.open;
    $('toAquariums').onclick=cabin.aquariums.open;
    const choices=wall.map(slot=>{
      const choice=document.createElement('button');
      choice.textContent=slot.label;
      if(slot.print){
        const img=new Image();
        img.alt=slot.print.name;
        img.src=slot.print.src;
        choice.prepend(img);
      }else{
        const empty=document.createElement('span');
        empty.textContent='Empty';
        choice.prepend(empty);
      }
      choice.onclick=()=>select(slot);
      panel.querySelector('.wallSlots').append(choice);
      return choice;
    });
    function select(slot){
      selected=slot;
      choices.forEach((choice,i)=>choice.setAttribute('aria-pressed',wall[i]===slot));
      remove.hidden=!slot.print;
      $('wallPrompt').textContent=photos.length?
        `Choose a photo or print to hang ${slot.label.toLowerCase()}.`:
        'Choose a print below, or take wildlife photos to hang your own.';
    }
    remove.onclick=()=>hang(selected,null);
    select(selected);
    const album=panel.querySelector('.wallPrints');
    [...photos,...art].forEach((photo,i)=>{
      const name=photo.animal?species[photo.animal.id].name:photo.name;
      const choice=document.createElement('button');
      choice.setAttribute('aria-label',`Hang ${name}, photo ${i+1}`);
      const img=new Image();
      img.alt='';
      img.src=photo.src;
      choice.append(img,name);
      choice.onclick=()=>hang(selected,{src:photo.src,name});
      album.append(choice);
    });
  }
  button.onclick=()=>open();
  const point=new THREE.Vector3();
  function pick(ray){
    for(const slot of wall){
      const {position,scale}=slot.mount;
      ray.at((position.z-ray.origin.z)/ray.direction.z,point);
      if(Math.abs(point.x-position.x)<scale.x/2&&Math.abs(point.y-position.y)<scale.y/2){
        open(slot);return true;
      }
    }
    return false;
  }
  return {button,enter,pick,leave(){button.hidden=true}};
}
