// The chamber and the simulation share the same 408 × 600 coordinates.
function makeFlatHourglass(canvas) {
  const ctx = canvas.getContext('2d');
  const wall = new Path2D();
  function widthAt(y) {
    const t = Math.min(1, Math.abs(y - 300) / 210);
    return 14 + 149 * (1 - (1-t)**2.1) * 1.12*t/(t+.12);
  }
  // Cache inward normals so rolling grains follow the drawn curves.
  const edges = Array.from({length: 601}, (_, y) => {
    const width = widthAt(y);
    if (y >= 54 && y <= 546) wall.lineTo(width, y);
    const slope = (widthAt(y+1) - widthAt(y-1))/2;
    const length = Math.hypot(1, slope);
    return {width, nx: -1/length, ny: slope/length};
  });

  let seed = 150;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grains = [];
  function add(x, y) {
    grains.push({x, y, vx: 0, vy: 0, r: 6.8+random()*1.5, tint: random()-.5, upper: y < 285});
  }
  for (let row = 0; row < 14; row++) {
    const offset = (row%2)*8;
    for (let x = -144+offset; x <= 144; x += 16) {
      const y = 277-row*14;
      if (Math.abs(x) < widthAt(y)-14 && y > 130-.25*Math.abs(x)) add(x, y);
      const base = 545-row*14;
      if (base > 421+.59*Math.abs(x)) add(x, base);
    }
  }
  for (let y = 304; y < 420; y += 30) add(0, y);

  function frame() {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e0e8ef';
    ctx.lineWidth = 4;
    ctx.stroke(wall);
    ctx.save();
    ctx.scale(-1,1);
    ctx.stroke(wall);
    ctx.restore();
    ctx.lineWidth = 15;
    for (const y of [38,562]) {
      ctx.beginPath();
      ctx.moveTo(-172,y);
      ctx.lineTo(172,y);
      ctx.stroke();
    }
  }

  function contain(g) {
    const edge = edges[Math.round(g.y)];
    const nx = Math.sign(g.x)*edge.nx, ny = edge.ny;
    const overlap = g.r + 4 + (edge.width-Math.abs(g.x))*edge.nx;
    if (overlap > 0) {
      g.x += nx*overlap;
      g.y += ny*overlap;
      const impact = Math.min(0, g.vx*nx + g.vy*ny);
      g.vx -= 1.32*impact*nx;
      g.vy -= 1.32*impact*ny;
    }
    if (g.y - g.r < 49) {
      g.y = 49 + g.r;
      g.vy = Math.max(0, g.vy);
    }
    const floor = g.upper ? 284 : 551;
    if (g.y + g.r > floor) {
      g.y = floor - g.r;
      g.vy = -Math.max(0, g.vy)*.16;
      g.vx *= .78;
    }
  }

  function collide(a, b) {
    const dx = b.x-a.x, dy = b.y-a.y;
    const d2 = dx*dx + dy*dy, min = a.r + b.r;
    if (d2 >= min*min || !d2) return;
    const d = Math.sqrt(d2), nx = dx/d, ny = dy/d;
    // Give the grain passing through the narrow neck right of way.
    const push = min-d;
    const weight = a === passing ? 0 : b === passing ? 1 : .5;
    a.x -= nx*push*weight;
    a.y -= ny*push*weight;
    b.x += nx*push*(1-weight);
    b.y += ny*push*(1-weight);
    const vx = b.vx-a.vx, vy = b.vy-a.vy;
    const speed = vx*nx + vy*ny;
    if (speed >= 0) return;
    // Packed sand has more effective mass than a freely falling grain.
    // Glancing hits send grains sideways; slow contacts lose energy.
    const fast = speed < -100;
    const aWeight = fast && Math.abs(a.vy) < 75 ? 5 : 1;
    const bWeight = fast && Math.abs(b.vy) < 75 ? 5 : 1;
    const impulse = -speed*(fast ? 1.72 : 1);
    const friction = (vy*nx - vx*ny)*(fast ? .12 : .65);
    const ix = impulse*nx + friction*ny, iy = impulse*ny - friction*nx;
    const share = bWeight/(aWeight+bWeight);
    a.vx -= ix*share;
    a.vy -= iy*share;
    b.vx += ix*(1-share);
    b.vy += iy*(1-share);
  }

  // Cells are wider than the largest grain; only inspect adjoining cells.
  const cells = new Int32Array(22*34);
  const next = new Int32Array(grains.length);
  function contacts() {
    cells.fill(-1);
    for (let i = 0; i < grains.length; i++) {
      const g = grains[i];
      const cell = Math.floor((g.x+198)/18) + 22*Math.floor(g.y/18);
      for (let row = cell-22; row <= cell+22; row += 22) {
        for (let c = row-1; c <= row+1; c++) {
          for (let j = cells[c]; j >= 0; j = next[j]) collide(g, grains[j]);
        }
      }
      next[i] = cells[cell];
      cells[cell] = i;
      contain(g);
    }
  }

  // Open the throat for one grain at a time, without changing its position.
  let passing = null;
  function release() {
    let best = -Infinity;
    for (const g of grains) {
      const score = g.y - .4*Math.abs(g.x);
      if (g.upper && score > best) {
        best = score;
        passing = g;
      }
    }
    if (!passing) {
      // Let the final grain land before lifting the glass.
      turn = -.85;
      return;
    }
    if (passing.y < 250) {
      passing = null;
      return;
    }
    passing.upper = false;
    gate -= .145;
  }

  // At the end of the half-turn, express the same positions in the
  // upright frame. No grains are created, removed or moved between piles.
  function finishTurn() {
    for (const g of grains) {
      g.x = -g.x;
      g.y = 600-g.y;
      g.vx = g.vy = 0;
      g.upper = true;
    }
    turn = null;
    gate = 0;
  }

  const step = 1/120;
  const turnDuration = 1.5;
  let turn = null;
  let previous = 0, remainder = 0, gate = 0;
  function advance(flow) {
    remainder += Math.min(.1, flow-previous);
    previous = flow;
    while (remainder >= step) {
      remainder -= step;
      if (turn !== null) {
        turn += step;
        if (turn >= 0) {
          if (turn >= turnDuration) finishTurn();
          continue;
        }
      } else {
        gate = Math.min(.15, gate+step);
        if (!passing && gate >= .145) release();
      }
      for (const g of grains) {
        if (g === passing) {
          g.vx = -g.x*20;
          g.vy = 210;
        } else if (g.upper) {
          // Keep the full chamber from compressing the rows at the neck.
          g.vx *= .91;
          g.vy *= .86;
        } else if (g.vx*g.vx + g.vy*g.vy < 80*80) {
          g.vx *= .91;
          g.vy *= .93;
        }
        g.vy += 930*step;
        g.x += g.vx*step;
        g.y += g.vy*step;
      }
      // Several passes propagate contact forces through the packed rows.
      for (let pass = 0; pass < 7; pass++) contacts();
      if (passing && passing.y >= 300) {
        passing.vx = (random()-.5)*54;
        passing = null;
      }
    }
  }

  const cool = ['#a3deff','#7dc9ff','#55aaff','#398cff','#296fe6','#2053c5'];
  const warm = ['#ffca79','#ffab56','#ff8b3e','#ff6934','#f44827','#d82b24'];
  function sand(angle) {
    const sin = Math.sin(angle), cos = Math.cos(angle);
    for (const g of grains) {
      const x = g.x*cos - (g.y-300)*sin;
      const y = 300 + g.x*sin + (g.y-300)*cos;
      const depth = y < 300 ? (y+.23*Math.abs(x)-120)/26 : (y-.32*Math.abs(x)-425)/22;
      const index = Math.max(0, Math.min(5, Math.floor(depth+g.tint*1.8)));
      ctx.fillStyle = y < 300 ? cool[index] : y < 330 ? '#98d5ff' :
        y < 360 ? '#f5ebd8' : warm[index];
      ctx.beginPath();
      ctx.arc(g.x,g.y,g.r-.9,0,2*Math.PI);
      ctx.fill();
    }
  }

  function resize() {
    const ratio = Math.min(3,devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth*ratio);
    canvas.height = Math.round(canvas.clientHeight*ratio);
  }
  function draw(rate, flow) {
    if (rate) advance(flow);
    const {width, height} = canvas;
    const p = Math.max(0, turn ?? 0)/turnDuration;
    const angle = Math.PI*p*p*(3-2*p);
    // Keep both end caps inside the canvas throughout the rotation.
    const c = Math.abs(Math.cos(angle)), s = Math.sin(angle);
    const scale = Math.min(width/408,height/600,
      width/(368*c+598*s),height/(548*c+368*s));
    ctx.resetTransform();
    ctx.clearRect(0,0,width,height);
    ctx.setTransform(scale,0,0,scale,width/2,height/2);
    ctx.rotate(angle);
    ctx.translate(0,-300);
    frame();
    sand(angle);
  }
  return {resize,draw};
}
