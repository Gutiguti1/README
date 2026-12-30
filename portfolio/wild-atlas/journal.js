// The game owns the dialog, movement and camera. Only bind controls inside our page.
function createJournal() {
  const notesKey = 'drift-cove:journal:v1';
  const albumKey = 'drift-cove:photos:v1';
  const photoLimit = 24, maxChars = 72000;
  const regionId = region => region.id ?? region;
  const key = e => `${regionId(e.region)}:${e.id}`;
  const animals = new Map(encounters.map(e => [key(e), e]));
  const locations=[...habitats,openWater,...reefs];
  const collection={id:'collection',name:'All wildlife'};
  const local = region => [...animals.values()].filter(e => regionId(e.region) === regionId(region));
  const unlocked = region => marine(region) || regionId(region) === beach.id || discoveries.has(regionId(region)) || local(region).some(has);
  const area = e => e.region;
  const escape = value => String(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const jpeg = src => typeof src === 'string' && src.length <= maxChars &&
    /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(src);

  function read(storageKey) {
    try {
      const value = JSON.parse(worldStorage.getItem(storageKey));
      if (Array.isArray(value)) return value;
    } catch {}
    return [];
  }
  function save(storageKey, data) {
    try {
      worldStorage.setItem(storageKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  // Keep the original per-beach name lists readable by older versions. An old
  // sighting has no measurements or date, so it cannot count toward today's work.
  const notes = new Map();
  for (const region of locations) {
    const names = read(observationKey(region));
    for (const e of local(region)) {
      if (names.includes(species[e.id].name)) notes.set(key(e), null);
    }
  }
  const validTime = t => Number.isSafeInteger(t) && t > 0 && t < 8640000000000000;
  const validNote = n => n && animals.has(n.key) && validTime(n.time) &&
    Number.isFinite(n.size) && n.size > 0 && typeof n.variant === 'string' && n.variant.length <= 100;
  for (const n of read(notesKey).filter(validNote)) notes.set(n.key, n);
  const photos = read(albumKey).filter(p => validNote(p) && jpeg(p.src)).slice(0, photoLimit);

  const has = e => notes.has(key(e));
  const count = (region = beach) => local(region).filter(has).length;
  const tally = region => `${count(region)} / ${local(region).length}`;
  function refresh() {
    $('count').textContent = tally(beach);
  }

  // Convert the local calendar date to a day number, independent of DST.
  function day(t) {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }
  function research(now) {
    const today = day(now);
    const seen = [...notes.values()].filter(n => n && day(n.time) === today);
    const shots = seen.filter(n => validTime(n.photoTime) && day(n.photoTime) === today);
    const unique = (list, field) => new Set(list.map(n => field(animals.get(n.key)))).size;
    const bySpecies = e => e.id;
    const byBeach = e => regionId(e.region);
    const byHabitat = e => species[e.id].habitat;
    // Keep the daily target stable as the player crosses region boundaries.
    const base=local(habitats[today%habitats.length]).filter(e=>!windowsFor(e));
    const target=base[Math.floor(today/habitats.length)%base.length];
    const focus = {
      icon:'compass', name:'Species spotlight', target,
      task:`Observe ${species[target.id].name} · ${target.region.name}`,
      value:Number(seen.some(n => animals.get(n.key).id === target.id)), goal:1
    };
    const surveys = [
      {name:'Wildlife survey', task:'Observe 4 different species', value:unique(seen, bySpecies), goal:4},
      {name:'Regional survey', task:'Observe wildlife in 2 different regions', value:unique(seen, byBeach), goal:2},
      {name:'Habitat survey', task:'Observe wildlife in 3 different habitats', value:unique(seen, byHabitat), goal:3}
    ];
    const assignments = [
      {name:'Photo study', task:'Photograph 2 different species', value:unique(shots, bySpecies), goal:2},
      {name:'Habitat portraits', task:'Photograph animals in 2 different habitats', value:unique(shots, byHabitat), goal:2},
      {name:'In focus', task:`Photograph ${species[target.id].name}`,
        value:Number(shots.some(n => animals.get(n.key).id === target.id)), goal:1}
    ];
    return [focus, {icon:'waves', ...surveys[today % 3]}, {icon:'camera', ...assignments[today % 3]}];
  }
  const done = goal => goal.value >= goal.goal;

  // Finish encoding before opening the result, so the album, job and rank
  // always refer to the same shutter press, even on high-detail frames.
  function encodePhoto(frame) {
    let src=frame.toDataURL('image/jpeg',.8);
    if(!jpeg(src)){
      const thumb=document.createElement('canvas');
      for(const edge of [320,200]){
        thumb.width=thumb.height=edge;
        thumb.getContext('2d').drawImage(frame,0,0,edge,edge);
        src=thumb.toDataURL('image/jpeg',.76);
        if(jpeg(src))break;
      }
    }
    return jpeg(src)?src:null;
  }
  function storePhoto(note, frame) {
    const src=jpeg(frame)?frame:encodePhoto(frame);
    if(!src){toast('Could not save this photo');return false}
    const photo={...note,src};
    const next=[photo,...photos].sort((a,b)=>b.time-a.time).slice(0,photoLimit);
    const stored=save(albumKey,next);
    if(!stored&&typeof frame==='string')return false;
    photos.splice(0,photos.length,...next);
    market.capture(animals.get(note.key),photo);
    if(!stored)toast('Storage full or unavailable · Photo kept for this session');
    return true;
  }
  let sharedSighting=null;
  function record(e, frame = null, rating = null) {
    const remote=jpeg(frame);
    const fresh = !has(e), time = Math.max(Date.now(),(photos[0]?.time||0)+1);
    const before = research(time).filter(done).length;
    const photo = remote||frame instanceof HTMLCanvasElement;
    const companion=!remote&&visitors.record(e);
    if(!remote){trails.record(e);families.record(e)}
    const note = {
      key:key(e), time, size:e.size, variant:e.variant,
      companion:companion||notes.get(key(e))?.companion,
      photoTime:photo ? time : notes.get(key(e))?.photoTime
    };
    if(remote){
      if(photos.some(p=>p.key===note.key&&p.rating?.taken===rating.taken))return false;
      if(!storePhoto({...note,rating},frame))return null;
    }
    sharedSighting=companion?note:null;
    notes.set(note.key, note);
    const region = area(e);
    if (fresh) save(observationKey(region), local(region).filter(has).map(a => species[a.id].name));
    const saved = save(notesKey, [...notes.values()].filter(Boolean));
    refresh();
    const complete = research(time).filter(done).length;
    if (!saved) toast('Storage unavailable · Notes kept for this session');
    else if (complete > before) toast(complete === 3 ? 'Daily research complete!' : `Daily research · ${complete} of 3 complete`);
    if (photo&&!remote) storePhoto({...note,rating}, frame);
    return fresh;
  }

  const paths = {
    book:'M12 6Q8 3 2 5v15q5-2 10 1 5-3 10-1V5Q16 3 12 6v15',
    families:'M7 15Q12 6 17 15C22 22 16 21 12 20S2 22 7 15ZM4 8a1.8 2.4 0 1 0 .01 0M9 3a1.8 2.6 0 1 0 .01 0M15 3a1.8 2.6 0 1 0 .01 0M20 8a1.8 2.4 0 1 0 .01 0',
    camera:'M3 6h4l2-3h6l2 3h4q1 0 1 2v11q0 1-1 1H3q-1 0-1-1V8q0-2 1-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    check:'m5 12 4 4L19 6',
    daily:'M8 4H5q-2 0-2 2v14q0 1 2 1h14q2 0 2-1V6q0-2-2-2h-3M8 2h8v5H8zM8 14l3 3 5-6',
    compass:'M21 3 3 11l8 2 2 8z',
    waves:'M2 8q3 3 6 0t6 0 8 0M2 14q3 3 6 0t6 0 8 0',
    back:'M20 12H4m7-7-7 7 7 7',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const date = t => new Date(t).toLocaleDateString(undefined, {month:'short', day:'numeric', year:'numeric'});
  const clock = t => new Date(t).toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
  const title = (label, name) => `<div class="label">${escape(label)}</div><h2 id="title">${escape(name)}</h2>`;
  const track = `<button class="fj-track">${icon('compass')}Track animal</button>`;
  const back = text => `<button class="fj-back">${icon('back')}${text}</button>`;
  function page(html, section) {
    const sections = [['book','Field guide',open], ['families','Families',()=>families.open(page)],
      ['camera','Album',album], ['daily','Daily goals',goals]];
    const nav = section ? `<nav aria-label="Field journal">${sections.map(([id, label]) =>
      `<button ${section === id ? 'aria-current="page"' : ''}>${icon(id)}${label}</button>`).join('')}</nav>` : '';
    openPage(`<div class="fj">${section ? title('Wild Atlas', 'Field journal') + nav : ''}${html}</div>`);
    const root = $('page').querySelector('.fj');
    root.querySelectorAll('nav button').forEach((button, i) => {
      button.onclick = () => sections[i][2]();
    });
    return root;
  }
  function follow(e) {
    trackAnimal(e);
  }
  function open(region = beach,rarity='',status='') {
    const all=region===collection;
    if (!all&&(!locations.includes(region)||!unlocked(region))) region = beach;
    // One card per species in the collection; regional sightings remain independent.
    const roster=all?species.map((s,id)=>{
      const sites=encounters.filter(a=>a.id===id);
      return sites.find(has)||sites.find(a=>a.region===beach)||sites.find(a=>unlocked(a.region))||sites[0];
    }):local(region);
    const list=roster.filter(e=>{
      const animal=species[e.id];
      return (!rarity||String(animal.rarity)===rarity)&&(!status||animal.conservation===status);
    });
    const here = region.id === beach.id;
    const visited = [collection,...inland.filter(unlocked),...regions.filter(unlocked),openWater,...reefs];
    const picker = `<select aria-label="Wildlife to browse">${visited.map(r =>
      `<option ${r.id === region.id ? 'selected' : ''}>${escape(r.name)}${r.id === beach.id ? ' · Here' : ''}</option>`).join('')}</select>`;
    const seen=list.filter(has).length;
    const hint = !list.length?'No matches here. Try All wildlife or clear a filter.':seen===list.length?'All matching species recorded!':region.theme&&!swim.down?
      'Swim out to a coral marker or take your boat, then press Q to dive.':region===openWater&&!here?
      'At any pier, choose Take the helm to explore the channel.':
      'Select a silhouette to track it. Open a portrait for field notes.';
    const sections=[['land','Inland wildlife'],['pool','Tide pools'],['bird','Coastal birds'],['ocean','Open water'],['reef','Coral reefs']];
    const options=(values,chosen)=>Object.entries(values).map(([id,label])=>
      `<option value="${id}" ${id===chosen?'selected':''}>${label}</option>`).join('');
    const root = page(`
      <div class="fj-line">${picker}<b>${seen} / ${list.length} species</b></div>
      <div class="fj-meter" style="--fill:${list.length?100*seen/list.length:0}%"></div>
      <div class="fj-filters">
        <label>In-game rarity<select id="rarityFilter"><option value="">All rarities</option>${options(rarityNames,rarity)}</select></label>
        <label>Conservation<select id="statusFilter"><option value="">All statuses</option>${options(conservationNames,status)}</select></label>
      </div>
      <p class="fj-hint">${hint}</p>
      ${sections.map(([kind,title])=>{
        const section=list.filter(e=>species[e.id].kind===kind);
        if(!section.length)return '';
        return `<div class="fj-section">${title}<b>${section.filter(has).length} / ${section.length}</b></div>
        <div class="fj-grid">${section.map(e => {
        const known = has(e), animal = species[e.id];
        const photographed = photos.some(p => p.key === key(e));
        return `<button data-index="${list.indexOf(e)}" class="fj-species ${known ? '' : 'unknown'}">
          <img src="${escape(portraits[e.id])}" alt="">
          ${known ? escape(animal.name) : `<span>${icon('compass')}${escape(all||kind!=='pool'?animal.name:animal.habitat)}</span>`}
          <small class="fj-rank tier-${animal.rarity}">${rarityNames[animal.rarity]}${animal.nocturnal?' · Night only':''}</small>
          <small class="fj-status status-${animal.conservation}">${conservationNames[animal.conservation]}</small>
          ${known && photographed ? icon('camera') : ''}
        </button>`;
        }).join('')}</div>`;
      }).join('')}`, 'book');
    const select=root.querySelector('.fj-line select');
    const apply=()=>open(visited[select.selectedIndex],$('rarityFilter').value,$('statusFilter').value);
    root.querySelectorAll('select').forEach(el=>el.onchange=apply);
    root.querySelectorAll('.fj-species').forEach(button => {
      const e = list[+button.dataset.index];
      button.onclick = () => has(e) ? show(e,false,()=>open(region,rarity,status)) : follow(e);
    });
  }
  function metadata(e, note) {
    const row = (label, text) => `<div><dt>${label}</dt><dd>${escape(text)}</dd></div>`;
    const animal=species[e.id];
    return `<dl class="fj-notes">
      ${row('In-game rarity',rarityNames[animal.rarity])}${row('Global conservation',conservationNames[animal.conservation])}
      ${row('Location', area(e).name)}${row('Habitat', animal.habitat)}
      ${e.temperament?row('Temperament',e.temperament):''}
      ${animal.nocturnal?row('Activity','After dark'):''}
      ${note?.companion?row('Spotted with',note.companion):''}
      ${note ? row('Size', note.size>=100?`${+(note.size/100).toFixed(2)} m`:`${note.size} cm`) + row('Variant', note.variant) +
        row('Date', date(note.time)) + row('Time', clock(note.time)) : ''}
    </dl>`;
  }
  function photoRating(photo) {
    const r=photo?.rating;
    if(!r||!Number.isInteger(r.score))return '';
    return `<p class="fj-hint"><b>Photo score · ${r.score}/100</b>${r.action?' · '+escape(r.action):''}
      <br>${escape(r.zoom)}× zoom · ${escape(r.distance)} m away
      ${r.source?`<br>${escape(r.source)}${r.hour?' · '+escape(r.hour):''}`:''}</p>`;
  }
  function show(e, fresh = false,returnTo = null,justShot = false) {
    const region = area(e);
    if (!unlocked(region) || !has(e)) return open();
    const animal = species[e.id], note = notes.get(key(e));
    const label = fresh ? (count(region) === local(region).length ? 'Local guide complete!' : 'New discovery') : 'Field notes';
    const latest = photos.find(p => p.key === key(e));
    const root = page(`
      ${title(label, animal.name)}
      ${note&&note===sharedSighting?`<p class="fj-hint">Walk complete · Found with ${escape(note.companion)}</p>`:''}
      ${justShot&&latest?`<img class="fj-photo" src="${latest.src}" alt="${escape(animal.name)}">${photoRating(latest)}
        <strong>${market.priceLabel(e,latest)}</strong>${market.progress(true)}
        ${market.jobStatus()?`<p class="fj-hint">${market.jobStatus()}</p>`:''}`:
        `<img class="portrait" src="${escape(portraits[e.id])}" alt="">`}
      <p>${escape(animal.fact)}</p>
      ${seasonHint(e)?`<p>Visits in ${seasonHint(e)}</p>`:''}
      ${families.description(e)?`<p>${escape(families.description(e))}</p>`:''}
      ${metadata(e, note)}
      <p class="fj-hint">${animal.abundance} in Wild Atlas · ${animal.conservation==='group'?'This name covers multiple species.':
        animal.conservation==='unknown'?'Global status not verified.':
        `<a href="https://www.iucnredlist.org/search?query=${encodeURIComponent(animal.name.replace(/^Baby /,''))}&searchType=species" target="_blank" rel="noopener noreferrer">IUCN Red List ↗</a>`}</p>
      ${!note ? '<p class="fj-hint">Observe again to log measurements and time.</p>' : ''}
      ${latest ? `<button class="fj-latest"><img src="${latest.src}" alt="">View latest photo</button>` : ''}
      <div class="fj-actions"><button class="primary">Keep exploring</button>${region.id === beach.id ? track : ''}</div>
      ${back(`Field guide · ${tally(region)}`)}`);
    sharedSighting=null;
    root.querySelector('.primary').onclick = () => journal.close();
    root.querySelector('.fj-back').onclick = returnTo||(()=>open(region));
    const tracker = root.querySelector('.fj-track');
    if (tracker) tracker.onclick = () => follow(e);
    if (latest) root.querySelector('.fj-latest').onclick = () => viewPhoto(latest);
  }
  function album() {
    const visible = photos.filter(p => unlocked(animals.get(p.key).region));
    const root = page(market.progress()+(visible.length ? `
      <div class="fj-line"><strong>Photo album</strong><b>${visible.length} / ${photoLimit} photos</b></div>
      <p class="fj-hint">Your latest ${photoLimit} photos. Open one to save a copy.</p>
      <div class="fj-album">${visible.map(p => {
        const e = animals.get(p.key);
        return `<button><img src="${p.src}" loading="lazy" alt="">
          ${escape(species[e.id].name)}<small>${Number.isInteger(p.rating?.score)?p.rating.score+'/100 · ':''}${escape(area(e).name)} · ${date(p.time)}</small>
          <small>${p.rating?.source?escape(p.rating.source)+' · ':''}${market.priceLabel(e,p)}</small></button>`;
      }).join('')}</div>` : `
      <div class="fj-empty">${icon('camera')}<strong>No photos yet</strong>
        <p>Use the camera near an animal to add its portrait and field notes here. Your latest ${photoLimit} photos stay in the album.</p>
        <button class="primary">Keep exploring</button></div>`), 'camera');
    if (!visible.length) root.querySelector('.primary').onclick = () => journal.close();
    root.querySelectorAll('.fj-album button').forEach((button, i) => {
      button.onclick = () => viewPhoto(visible[i]);
    });
  }
  function viewPhoto(photo) {
    const e = animals.get(photo.key);
    if (!unlocked(e.region)) return album();
    const root = page(`
      ${title('Photo album', species[e.id].name)}
      <img class="fj-photo" src="${photo.src}" alt="${escape(species[e.id].name)}">
      ${photoRating(photo)}
      <strong>${market.priceLabel(e,photo)}</strong>
      ${metadata(e, photo)}
      <div class="fj-actions">
        <a class="primary" download="wild-atlas-${photo.time}.jpg" href="${photo.src}">${icon('download')}Save photo</a>
        ${regionId(e.region) === beach.id ? track : ''}
      </div>${back('Photo album')}`);
    root.querySelector('.fj-back').onclick = album;
    const tracker = root.querySelector('.fj-track');
    if (tracker) tracker.onclick = () => follow(e);
  }
  function goals() {
    const now = Date.now(), tasks = research(now), total = tasks.filter(done).length;
    const root = page(`
      <div class="fj-line"><strong>${date(now)}</strong><b>${total} / ${tasks.length} complete</b></div>
      <p class="fj-hint">Across all regions · Resets at local midnight</p>
      ${tasks.map(g => `<section class="fj-goal ${done(g) ? 'fj-done' : ''}">
        ${icon(done(g) ? 'check' : g.icon)}
        <div><strong>${g.name}</strong><div>${escape(g.task)}</div>
          <div class="fj-meter" style="--fill:${100 * Math.min(g.value / g.goal, 1)}%"></div>
          ${g.target && !done(g) ? track : ''}
        </div><b>${Math.min(g.value, g.goal)} / ${g.goal}</b>
      </section>`).join('')}
      <p class="fj-hint">${total === tasks.length ? 'Research complete! New assignments tomorrow.' :
        'Repeat sightings count today. A photo also records an observation.'}</p>`, 'daily');
    const tracker = root.querySelector('.fj-track');
    if (tracker) tracker.onclick = () => follow(tasks[0].target);
  }

  refresh();
  const prints=()=>photos.map(p=>({...p,animal:animals.get(p.key)}));
  return {open, record, show, has, count, refresh, prints, jpeg, encodePhoto, album};
}
