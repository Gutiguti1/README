'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha:false});
const plate = document.createElement('canvas');
const photo = plate.getContext('2d', {alpha:false});
const mask = document.createElement('canvas');
mask.width=mask.height=64;
const thumbnail=mask.getContext('2d',{willReadFrequently:true});
let pixels;
function hasContent([l,t,r,b]) {
  // Skip tiles that only contain the black background.
  for(let y=Math.floor(t*64);y<b*64;y++) {
    for(let x=Math.floor(l*64);x<r*64;x++) {
      const p=(y*64+x)*4;
      if(pixels[p]+pixels[p+1]+pixels[p+2]>45)return true;
    }
  }
  return false;
}
const size = canvas.width;
const originalWords = 'EARTH ORBIT CLOUDS AFRICA OCEAN ATLAS EQUATOR PLANET BLUE MARBLE POLAR COAST CYCLONE TROPICS SEA ICE CLIMATE WATER WIND AIR';
let words = originalWords.split(' ');

// Held compositions traced in the coordinate space of the recording.
// Each tile is [left, top, right, bottom, stretch threshold].
const layouts = {
  '82:92': [81,84,603,597,[
    [204,84,307,118,92],[204,118,307,186,15],[81,186,210,256,32],[210,186,307,256,88],
    [81,256,210,328,44],[210,256,307,328,26],[307,84,355,187,89],[355,84,389,187,24],
    [389,84,463,128,12],[389,128,463,187,43],[463,84,521,122,92],[463,122,521,187,28],
    [521,122,580,187,61],[307,187,495,255,36],[307,255,495,328,41],[495,187,544,328,58],
    [544,187,580,328,22],[580,187,633,328,19],[633,187,684,328,13],
    [81,328,135,489,31],[135,328,184,427,82],[184,328,222,367,54],[184,367,222,427,49],
    [222,328,275,489,34],[275,328,307,423,21],[135,427,184,489,89],[184,427,222,489,10],
    [275,423,307,489,94],[135,489,201,535,94],[201,489,253,535,96],[253,489,307,535,80],
    [307,328,385,372,20],[307,372,385,423,16],[385,328,468,385,37],[385,385,468,423,96],
    [307,423,336,455,83],[336,423,385,455,85],[307,455,336,483,93],[336,455,385,483,87],
    [385,423,468,483,91],[468,328,581,483,55],[581,328,644,420,86],[581,420,644,483,85],
    [644,420,684,483,99],[307,483,468,535,40],[307,535,399,576,86],[399,535,468,576,78],
    [307,576,468,681,94],[468,483,568,535,92],[568,483,644,535,92]
  ]],
  '37:92': [245,247,270,266,[
    [245,247,305,423,93],[305,247,341,357,22],[341,247,394,294,28],[341,294,394,357,61],
    [394,247,454,311,16],[454,247,515,311,89],[394,311,454,357,32],[454,311,515,357,42],
    [305,357,315,423,95],[315,357,394,423,38],[245,423,325,458,90],[325,423,394,513,89],
    [394,357,467,444,19],[467,357,515,444,52],[394,444,429,483,11],[394,483,467,513,80]
  ]],
  '66:80': [139,142,480,479,[
    [204,142,298,175,96],[204,175,298,210,29],[139,210,217,261,90],[217,210,298,261,42],
    [298,142,421,261,65],[139,261,298,307,32],[139,307,204,356,39],[204,307,298,356,13],
    [298,261,421,356,23],[421,142,517,191,30],[421,191,450,216,54],[450,191,478,216,15],
    [478,191,517,236,38],[421,216,478,258,59],[478,236,517,258,29],[517,142,619,258,92],
    [421,258,543,295,42],[543,258,570,295,77],[570,258,619,295,45],[421,295,543,356,49],
    [543,295,619,356,56],[139,356,181,500,25],[181,356,218,500,37],[218,356,260,405,46],
    [260,356,292,405,10],[218,405,260,490,95],[260,405,292,490,17],[292,356,340,469,67],
    [340,356,421,469,38],[292,469,340,547,14],[292,547,340,621,93],[340,469,386,621,60],
    [386,469,421,621,18],[421,356,538,407,44],[421,407,538,475,31],[421,475,538,560,87],
    [421,560,538,621,94],[538,356,619,621,22]
  ]],
  '66:90': [139,142,480,479,[
    [253,142,308,184,37],[213,184,253,215,58],[253,184,308,215,22],[169,215,213,248,88],
    [169,248,213,276,16],[213,215,308,276,83],[139,276,206,330,18],[206,276,308,330,48],
    [308,142,429,198,22],[308,235,438,265,49],[308,265,438,296,29],[429,142,619,198,88],
    [438,235,619,269,30],[308,198,429,235,32],[429,198,619,235,34],[438,269,549,330,94],
    [549,296,619,330,18],[308,296,343,345,29],[343,296,390,345,12],[390,296,438,333,23],
    [139,330,169,373,68],[169,330,207,373,61],[207,330,308,373,38],[308,345,343,373,15],
    [343,345,390,373,8],[390,333,438,373,19],[438,330,489,373,66],[489,330,549,373,48],
    [549,330,619,373,28],[139,373,207,421,59],[207,373,265,450,31],[139,421,207,450,14],
    [265,373,308,450,11],[207,450,308,502,96],[139,450,207,502,87],[308,373,380,505,16],
    [380,373,481,505,31],[481,373,558,421,43],[481,421,558,452,12],[308,505,339,552,9],
    [339,505,380,552,84],[380,505,425,558,16],[425,505,481,558,81],[308,552,339,621,66],
    [339,552,380,621,39],[380,558,425,621,20],[425,558,481,589,42],[425,589,481,621,33],
    [481,452,529,489,83],[529,452,558,489,96],[558,373,619,489,18]
  ]],
  '66:91': [139,142,480,479,[
    [187,142,244,260,54],[139,260,187,391,86],[187,260,244,391,16],[244,142,327,391,25],
    [327,142,390,391,91],[390,142,438,177,43],[390,177,438,210,59],[390,210,466,251,52],
    [438,142,466,210,94],[390,251,466,391,85],[327,391,397,423,29],[397,391,454,423,80],
    [517,254,556,391,89],[466,142,517,391,27],[517,142,556,254,19],[556,142,619,391,65],
    [454,391,619,452,90],[139,391,259,503,7],[259,391,300,449,28],[300,391,327,528,16],
    [327,423,397,474,81],[397,423,454,474,33],[327,474,393,528,86],[393,474,454,528,21],
    [454,452,560,503,66],[560,452,619,503,98],[327,528,380,621,97],[380,528,454,621,94]
  ]],
  '81:91': [84,86,592,592,[
    [84,308,150,399,67],[150,213,181,399,17],[181,213,234,295,78],[181,295,234,399,9],
    [234,86,445,399,22],[445,86,538,399,40],[538,126,584,198,33],[538,198,608,319,18],
    [608,198,676,319,80],[538,319,565,399,93],[565,319,608,399,62],[608,319,676,399,28],
    [84,399,127,474,17],[127,399,157,428,32],[157,399,186,428,66],[127,428,186,474,11],
    [186,399,297,486,61],[297,399,331,486,12],[331,399,382,486,20],[382,399,445,549,64],
    [445,399,497,478,59],[497,399,560,478,72],[560,399,676,440,20],[560,440,676,478,80],
    [297,549,445,611,19],[297,611,368,678,26],[368,611,402,678,32],[402,611,445,678,38]
  ]],
  '81:60': [84,86,592,592,[
    [84,86,194,283,91],[84,283,194,400,89],[84,400,194,469,5],[194,86,259,139,31],
    [194,139,259,234,60],[259,86,376,141,25],[259,141,301,234,68],[301,141,376,234,12],
    [194,234,289,469,14],[289,234,376,469,28],[376,86,509,269,39],[509,123,544,158,19],
    [509,158,602,269,37],[602,229,648,269,50],[648,229,676,269,49],[376,269,509,396,92],
    [509,269,540,375,12],[540,269,569,375,95],[569,269,602,375,18],[602,269,676,375,28],
    [376,396,447,469,73],[447,396,509,469,52],[509,375,555,469,35],[555,375,589,469,46],
    [589,375,676,469,58],[84,469,143,509,85],[143,469,247,509,96],[247,469,298,570,89],
    [298,469,333,678,18],[333,469,376,678,94],[376,469,429,503,69],[429,469,469,503,87],
    [376,503,421,564,95],[421,503,469,564,57],[376,564,450,678,31],[450,564,562,678,90],
    [469,469,562,503,99],[562,469,633,517,29]
  ]]
};

// A seeded binary subdivision gives repeatable new cuts as the scale or coverage changes.
function randomStream(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}
function layout(scale, coverage, complexity) {
  const key = `${scale}:${coverage}`;
  if (complexity === 100 && layouts[key]) return layouts[key];
  const rand = randomStream(scale*117287 + coverage*73129 + complexity*3199);
  const cells = [[0,0,1,1]];
  const count = Math.round((.18 + complexity*.0082) * (10 + scale*.57) * (.58 + rand()*.8));
  const min = Math.min(.11, 4.4/scale);
  for (let j=0; j<count*5 && cells.length<count; j++) {
    const i = Math.floor(rand()*cells.length);
    const [x,y,r,b] = cells[i], w=r-x, h=b-y;
    const column = w>h*1.85 || (h<w*1.85 && rand()<.5);
    const length = column?w:h;
    if (length < min*2) continue;
    const t = min + rand()*(length-2*min);
    if (column) cells.splice(i,1,[x,y,x+t,b],[x+t,y,r,b]);
    else cells.splice(i,1,[x,y,r,y+t],[x,y+t,r,b]);
  }
  const active = cells.filter(cell => rand()*100 < coverage && hasContent(cell));
  return [0,0,1,1,active.map(cell=>[...cell,1+Math.floor(rand()*100)])];
}
function draw([scale,coverage,strength,vertical,grid,text],complexity=100) {
  const [ox,oy,W,H,tiles]=layout(scale,coverage,complexity);
  const side=Math.round(size*scale/100), origin=Math.round((size-side)/2);
  const X=x=>Math.round((x-ox)/W*side), Y=y=>Math.round((y-oy)/H*side);
  ctx.fillStyle='#000';
  ctx.fillRect(0,0,size,size);
  ctx.save();
  ctx.translate(origin,origin);
  ctx.drawImage(plate,0,0,side,side);
  const rand=randomStream(scale*2537+coverage*6337);
  const boxes=tiles.map(([l,t,r,b,threshold])=>{
    const x=X(l), y=Y(t), w=X(r)-x, h=Y(b)-y;
    const down=rand()*100<vertical;
    const stretch=threshold<=strength;
    if(stretch) {
      // Sample one scanline from the untouched plate, never a previously stretched tile.
      const ratio=size/side;
      const sx=down?x*ratio:Math.floor((x+w/2)*ratio);
      const sy=down?Math.floor((y+h/2)*ratio):y*ratio;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(plate,sx,sy,down?w*ratio:1,down?1:h*ratio,x,y,w,h);
    }
    return {x,y,w,h,mark:stretch?(down?'↓':'→'):''};
  });
  ctx.imageSmoothingEnabled=true;
  boxes.forEach(({x,y,w,h,mark},i)=>{
    if(grid) {
      ctx.strokeStyle='rgba(255,255,255,.42)';
      ctx.lineWidth=size/840;
      ctx.strokeRect(x,y,w,h);
    }
    if(!text || !words.length) return;
    const u=size/760;
    ctx.save();
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.fillStyle='#fff';
    ctx.shadowColor='#000';
    ctx.shadowBlur=2*u;
    const font=(i%7===2||i%11===4)?10:8;
    ctx.font=`bold ${font*u}px Menlo,monospace`;
    ctx.fillText(words[i%words.length],x+4*u,y+(font+3)*u);
    ctx.font=`bold ${7.5*u}px Menlo,monospace`;
    ctx.fillText(`${i+1}${mark}`,x+4*u,y+(font+14)*u);
    ctx.restore();
  });
  ctx.restore();
}


const $=id=>document.getElementById(id);
const settings=[
  ['Zoom',82,'Move right to make Earth larger, left to make it smaller.'],
  ['Detail',100,'Move right for more, smaller tiles or left for fewer, larger tiles.'],
  ['Affected Area',92,'Select how much of Earth can change. Turn on Grid to see the tiles.'],
  ['Distortion',74,'Set how many selected tiles stretch into stripes, from none to all.'],
  ['Horizontal / Vertical',0,'Move left for horizontal stripes, right for vertical, or center for both.']
];
let openInfo=null;
function closeInfo(){
  if(!openInfo)return;
  $(openInfo.getAttribute('aria-controls')).hidden=true;
  openInfo.setAttribute('aria-expanded','false');
  openInfo=null;
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.info,.hint'))closeInfo();
});
document.addEventListener('focusin',e=>{
  if(e.target!==openInfo)closeInfo();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && openInfo){
    openInfo.focus();
    closeInfo();
  }
});
const ranges=settings.map(([name,initial,description],i)=>{
  const row=document.createElement('div');
  row.className='control';
  row.innerHTML=`<div class="name">
        <label for="slider-${i}">${name}</label>
        <button type="button" class="info" aria-label="About ${name}" aria-controls="hint-${i}" aria-expanded="false">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/>
            <circle cx="10" cy="6" r="1.2"/><path d="M9 9h2v6H9z"/>
          </svg>
        </button>
        <span aria-hidden="true"></span>
      </div>
      <input type="range" id="slider-${i}" min="${i===0?30:0}" max="100" value="${initial}" aria-describedby="hint-${i}" disabled>
      <div class="hint" id="hint-${i}" hidden>${description}</div>`;
  $('controls').append(row);
  const info=row.querySelector('.info');
  info.onclick=()=>{
    const wasOpen=openInfo===info;
    closeInfo();
    if(wasOpen)return;
    openInfo=info;
    info.setAttribute('aria-expanded','true');
    $(`hint-${i}`).hidden=false;
  };
  const el=row.querySelector('input');
  el.addEventListener('input',render);
  return el;
});
const grid=$('grid'), labels=$('labels');
function render() {
  ranges.forEach((el,i)=>{
    el.style.setProperty('--p',`${100*(el.value-el.min)/(el.max-el.min)}%`);
    const value=Number(el.value);
    const text=i===4?`${100-value}H/${value}V`:`${value}%`;
    el.previousElementSibling.lastElementChild.textContent=text;
    el.setAttribute('aria-valuetext',i===4?`${100-value}% horizontal, ${value}% vertical`:text);
  });
  const [scale,detail,coverage,strength,vertical]=ranges.map(el=>el.valueAsNumber);
  draw([scale,coverage,strength,vertical,grid.checked,labels.checked],detail);
}
grid.onchange=labels.onchange=render;
const image=new Image();
image.onload=()=>{
  plate.width=plate.height=size;
  photo.fillStyle='#000';photo.fillRect(0,0,size,size);
  const scale=size/Math.max(image.width,image.height);
  const w=image.width*scale,h=image.height*scale;
  photo.imageSmoothingQuality='high';
  photo.drawImage(image,(size-w)/2,(size-h)/2,w,h);
  thumbnail.drawImage(plate,0,0,64,64);
  pixels=thumbnail.getImageData(0,0,64,64).data;
  [...ranges,grid,labels].forEach(el=>el.disabled=false);
  render();
};
image.onerror=()=>{$('error').textContent='Earth image could not load.'};
image.src='earth.jpg?v=2';
