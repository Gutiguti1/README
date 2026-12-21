// Coordinates use the shorter viewport edge as one unit, like the ripple shader.
function createAlgae() {
  const capacity = 1800;
  const vertices = new Float32Array(capacity * 6);
  const ambient = [];
  const bloom = [];
  const random = Math.random;
  const turn = Math.PI * 2;
  let width, height, scale;
  let previous;

  function resize(w, h) {
    const short = Math.min(w, h);
    width = w / short;
    height = h / short;
    scale = Math.min(1.4, Math.max(.8, 740 / short));
    previous = null;
    ambient.length = bloom.length = 0;
    const count = Math.min(680, Math.round(285 * width * height / scale ** 2));
    for (let i = 0; i < count; i++) {
      // Local clusters with occasional larger cells in the foreground.
      const parent = i % 5 ? ambient[i - i % 5] : null;
      const a = random() * turn;
      const r = random() ** 2 * .12;
      const depth = random();
      ambient.push({
        x: parent ? parent.x + r * Math.cos(a) : random() * width,
        y: parent ? parent.y + r * Math.sin(a) : random() * height,
        vx: 0, vy: 0, seed: random(), depth,
        radius: scale * (.0012 + .005 * random() ** 3 + .014 * random() ** 20),
      });
    }
  }

  function disturb(x, y, now, tap) {
    const reach = tap ? .2 : .105;
    for (const cell of ambient) {
      const dx = cell.x - x, dy = cell.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist >= reach) continue;
      const push = (1 - dist / reach) * (tap ? .35 : .16) / (dist + .001);
      cell.vx = cell.vx * .45 + dx * push;
      cell.vy = cell.vy * .45 + dy * push;
    }

    // A colony starts at one point. Staggered daughter cells follow the
    // same current, then separate along individual paths.
    const families = tap ? 14 : 2;
    for (let i = 0; i < families; i++) {
      const a = random() * turn;
      const speed = (.012 + .059 * random()) * (tap ? 1.85 : 1);
      const seed = random();
      const radius = (.004 + .007 * random()) * scale;
      for (let child = 0; child < 4; child++) {
        const angle = a + child * 2.4;
        bloom.push({
          x, y, start: now, delay: child * (.13 + seed * .09),
          life: 2.3 + random() * 1.6,
          vx: speed * Math.cos(a), vy: speed * Math.sin(a),
          dx: child ? Math.cos(angle) * .025 : 0,
          dy: child ? Math.sin(angle) * .025 : 0,
          radius: child ? radius * (.4 + .42 * random()) : radius,
          seed, depth: .38 + random() * .45,
        });
      }
    }
    const excess = bloom.length + ambient.length - capacity;
    if (excess > 0) bloom.splice(0, excess);
  }

  function interact(x, y, now, tap) {
    // Sample by distance, not pointer event frequency. Never bridge a gap
    // after the pointer leaves the page or a new finger touches down.
    if (!tap && previous && now - previous.time < .18) {
      const dx = x - previous.x, dy = y - previous.y;
      const steps = Math.min(12, Math.floor(Math.hypot(dx, dy) / (.026 * scale)));
      if (!steps) return;
      for (let i = 1; i <= steps; i++) {
        disturb(previous.x + dx * i / steps, previous.y + dy * i / steps, now, false);
      }
    } else {
      disturb(x, y, now, tap);
    }
    previous = { x, y, time: now };
  }

  function update(time, dt) {
    let n = 0;
    function point(x, y, radius, alpha, cell) {
      vertices[n++] = x;
      vertices[n++] = y;
      vertices[n++] = radius;
      vertices[n++] = alpha;
      vertices[n++] = cell.seed;
      vertices[n++] = cell.depth;
    }

    const drag = Math.exp(-dt * 3.2);
    for (const c of ambient) {
      const rate = .004 + c.depth * .01;
      c.x += dt * (c.vx + rate * (.42 + Math.sin(8 * c.y + time * .32)));
      c.y += dt * (c.vy + rate * (Math.cos(7 * c.x + time * .24) - .55));
      c.vx *= drag;
      c.vy *= drag;
      if (c.x < -.04) c.x += width + .08;
      if (c.x > width + .04) c.x -= width + .08;
      if (c.y < -.04) c.y += height + .08;
      if (c.y > height + .04) c.y -= height + .08;
      point(c.x, c.y, c.radius, .26 + .44 * c.depth, c);
    }

    let alive = 0;
    for (const c of bloom) {
      const age = time - c.start;
      const t = age - c.delay;
      if (t >= c.life) continue;
      bloom[alive++] = c;
      if (t < 0) continue;
      const spread = 1 - Math.exp(-age * 2);
      const growth = 1 - Math.exp(-t * 6);
      const fade = 1 - (t / c.life) ** 2;
      const x = c.x + c.vx * spread + c.dx * t + .014 * age * Math.sin(c.seed * turn + age);
      const y = c.y + c.vy * spread + c.dy * t - .016 * age;
      point(x, y, c.radius * growth, growth * fade * .93, c);
    }
    bloom.length = alive;
    return vertices.subarray(0, n);
  }

  function endTrail() {
    previous = null;
  }

  return { resize, interact, update, endTrail };
}
