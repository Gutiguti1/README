// A moving surface projects light onto the lettering. Suspended cells sit
// between those layers, so they refract less than the floor beneath them.
function createWater(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;

  const quad = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv * 2. - 1., 0., 1.);
    }`;

  const surface = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform vec2 size;
    uniform float time, motion;
    uniform vec4 drops[12];

    // Four independent wave trains, each travelling in a different direction.
    vec2 waves(vec2 p, float t) {
      const vec4 x = vec4(.91, -.38, -.77, .12);
      const vec4 y = vec4(.41, .93, -.64, -.99);
      vec4 phase = (x*p.x + y*p.y)*vec4(1., 1.32, .83, 1.12)
                 + t*vec4(1., -1.15, -.91, 1.07);
      vec4 s = sin(phase + vec4(2.1, 4.2, .5, .3));
      return vec2(dot(x,s), dot(y,s));
    }

    void main() {
      vec2 p = uv * size;
      float t = time * .56;
      mat2 rot = mat2(.8, .6, -.6, .8);
      vec2 swell = waves(p*9., t*.53);
      vec2 q = p + .026*swell;
      vec2 slope = .27*swell + .31*waves(q*28., t);
      slope += .25*waves(rot*q*46., t*1.24);
      slope += .16*waves(q*73. + slope*.6, -t*1.6);
      slope += .073*waves(rot*q*110. + slope*.9, t*2.);
      slope += .035*waves(q*168. + slope, -t*2.35);
      slope *= motion;

      for (int i=0; i<12; i++) {
        vec4 drop = drops[i];
        if (drop.w == 0.) break;
        vec2 delta = p - drop.xy;
        float r = length(delta);
        float age = drop.z;
        float d = r - age*.31;
        float width = .028 + age*.046;
        if (abs(d) < width*3.) {
          float envelope = exp(-d*d/(width*width) - 1.95*age);
          float ring = sin(185.*d - 2.*age)*envelope;
          slope += delta/(r+.006) * (ring*drop.w);
        }
      }
      // Pack each slope into two channels. An 8-bit slope produces visible
      // steps when adjacent mesh vertices nearly project to the same point.
      vec2 encoded = clamp(.5 + slope/6., 0., 1.) * 255.;
      color = vec4(floor(encoded)/255., fract(encoded));
    }`;

  // Project a regular mesh through the surface. Folded triangles overlap and
  // add light; the change in area gives the intensity of each focused ray.
  const project = `#version 300 es
    uniform sampler2D normals;
    uniform vec2 grid, size;
    out vec2 source;
    void main() {
      float n = float(gl_VertexID);
      vec2 uv = vec2(mod(n, grid.x+1.), floor(n/(grid.x+1.))) / grid;
      vec4 data = textureLod(normals, uv, 0.);
      vec2 slope = (data.rg + data.ba/255. - .5)*6.;
      source = uv;
      gl_Position = vec4(2.*(uv - .026*slope/size) - 1., 0., 1.);
    }`;

  const light = `#version 300 es
    precision highp float;
    in vec2 source;
    out vec4 color;
    uniform vec2 resolution;
    void main() {
      vec2 pos = source*resolution;
      float density = abs(determinant(mat2(dFdx(pos),dFdy(pos))));
      color = vec4(vec3(.11*density), 1.);
    }`;

  const cells = `#version 300 es
    layout(location=0) in vec4 cell;
    layout(location=1) in vec2 traits;
    uniform vec2 size;
    uniform float pixels;
    out vec3 detail;
    void main() {
      gl_Position = vec4(cell.xy / size * 2. - 1., 0., 1.);
      gl_PointSize = max(2., 4.*cell.z*pixels);
      detail = vec3(traits, cell.w);
    }`;

  const membrane = `#version 300 es
    precision highp float;
    in vec3 detail;
    out vec4 color;
    void main() {
      float seed = detail.x;
      float depth = detail.y;
      vec2 p = 4.*(gl_PointCoord - .5);
      float a = seed * 31.;
      p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
      p.y *= 1. + .65*seed;
      float r = length(p);
      float blur = .055 + .55*pow(abs(depth-.62)*1.65, 3.) + fwidth(r)*.45;
      float skin = 1.-smoothstep(.84-blur, .84+blur, r);
      float rim = skin * smoothstep(.62-blur, .79+blur, r);
      float inner = 1.-smoothstep(.1, .37+blur, length(p-vec2(.29,.08)));
      float flecks = 1.-smoothstep(.06, .19+blur, length(p+vec2(.27,.22)));
      float halo = exp(-1.65*r*r);
      vec3 pigment = mix(vec3(.14,.83,.48), vec3(.78,.99,.25), seed);
      float alpha = (.22*skin + .92*rim + .62*inner + .51*flecks + .24*halo)*detail.z;
      color = vec4(pigment + vec3(.17,.11,.09)*(rim + inner), alpha);
    }`;

  const view = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 color;
    uniform sampler2D normals, rays, ink, organisms;
    uniform vec2 size;
    uniform vec3 tint;
    uniform float time;

    // The mark leans 126 pixels over its 299-pixel height. Keep that
    // angle in physical screen space, even on a portrait viewport.
    float sunlight(vec2 p, vec2 slope) {
      float u = p.x + (126./299.)*p.y + .006*slope.x;
      u += .013*sin(time*.19 + p.y*3.);
      float wide = .5 + .5*cos(11.*u + .44*sin(18.*u + time*.23));
      float streaks = .5 + .5*cos(33.*u + sin(17.*u - time*.26));
      float threads = .5 + .5*cos(103.*u + 2.*sin(31.*u + time*.33));
      float band = 1. - smoothstep(.025,.072,abs(fract(u*1.75+.055)-.5));
      return pow(wide, 2.) * (.34 + .48*streaks + .18*threads) + .22*band;
    }

    void main() {
      vec2 st = vec2(uv.x, 1.-uv.y);
      vec4 data = texture(normals, st);
      vec2 slope = (data.rg + data.ba/255. - .5)*6.;
      vec2 offset = slope * .022 / size;
      vec2 floorUV = st + offset;
      float beam = textureLod(rays, floorUV, .69).r;
      float glow = textureLod(rays, floorUV, 2.45).r;
      float light = max(0., beam*.8 + glow*.49 - .074);
      vec2 edge = min(st, 1.-st)*size;
      light *= smoothstep(0., .08, min(edge.x,edge.y));
      vec2 p = st*size;
      float shafts = sunlight(p, slope) * exp(-st.y*1.75);
      float depth = .5 + .25*sin(5.*p.x + 3.*p.y + .16*time + .22*slope.x)
                       + .25*cos(7.*p.y - 2.*p.x - .12*time + .21*slope.y);
      float sky = exp(-1.8*distance(st,vec2(.58,.16)));
      float shade = .5 + .5*sin(slope.x*1.8 - slope.y*1.35);
      vec3 water = tint * (.23 + .53*sky + .16*shade + .33*depth);
      water += mix(vec3(.0,.035,.062), vec3(.08,.105,.002), depth*depth);
      water += (tint*.65 + vec3(.19,.23,.15))*light;
      water += vec3(.016,.038,.03) * pow(shade, 6.);
      water += vec3(.16,.28,.12)*shafts*(.62 + depth + light);

      // Separate wavelengths very slightly, most visibly on sharp type edges.
      vec3 letters = vec3(texture(ink, floorUV-offset*.068).a,
                          texture(ink, floorUV).a,
                          texture(ink, floorUV+offset*.085).a);
      vec3 paper = vec3(.73,.76,.8) + .12*shade + .06*sky + .83*light;
      vec3 scene = mix(water, paper, letters);
      vec4 cells = texture(organisms, st + .45*offset);
      float visibility = 1. - .55*letters.g;
      scene = scene*(1.-visibility*cells.a) + cells.rgb*visibility*(.75 + shafts + light);
      vec2 reflection = slope - vec2(.86,-.81);
      float spec = dot(reflection, reflection);
      scene += vec3(.8,.93,1.) * (.11*exp(-16.*spec) + .66*exp(-165.*spec));

      float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      color = vec4(scene + .019*(grain-.5), 1.);
    }`;

  function program(vs, fs) {
    const id = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      throw new Error(gl.getAttachedShaders(id).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(id));
    }
    const locations = {};
    return {
      use: () => gl.useProgram(id),
      at: key => locations[key] ??= gl.getUniformLocation(id, key)
    };
  }
  const wave = program(quad, surface);
  const focus = program(project, light);
  const plankton = program(cells, membrane);
  const render = program(quad, view);

  function texture(unit, mip = false) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  function target(unit) {
    const tex = texture(unit, unit === 1);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return fbo;
  }
  const normals = target(0);
  const rays = target(1);
  texture(2);
  const organisms = target(3);
  const points = gl.createVertexArray();
  const pointBuffer = gl.createBuffer();
  gl.bindVertexArray(points);
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
  gl.bindVertexArray(null);
  render.use();
  gl.uniform1i(render.at('rays'), 1);
  gl.uniform1i(render.at('ink'), 2);
  gl.uniform1i(render.at('organisms'), 3);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.disable(gl.DITHER);
  let w, h, count;

  function resize(width, height) {
    const short = Math.min(width, height);
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2800000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const sx = width/short, sy = height/short;
    const res = Math.min(800, 1200 / Math.max(sx, sy));
    w = Math.round(sx*res);
    h = Math.round(sy*res);
    for (const unit of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const pass of [wave, focus, render, plankton]) {
      pass.use();
      gl.uniform2f(pass.at('size'), sx, sy);
    }
    plankton.use();
    gl.uniform1f(plankton.at('pixels'), Math.min(canvas.width, canvas.height));
    const cols = Math.round(w/4), rows = Math.round(h/4);
    const indices = new Uint32Array(cols * rows * 6);
    count = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = y*(cols+1)+x, b = a+cols+1;
        indices[count++] = a;
        indices[count++] = a+1;
        indices[count++] = b;
        indices[count++] = b;
        indices[count++] = a+1;
        indices[count++] = b+1;
      }
    }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    focus.use();
    gl.uniform2f(focus.at('grid'), cols, rows);
    gl.uniform2f(focus.at('resolution'), w, h);
  }

  function lettering(image) {
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  function draw(time, drops, tint, motion, particles) {
    gl.viewport(0, 0, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, normals);
    wave.use();
    gl.uniform1f(wave.at('time'), time);
    gl.uniform1f(wave.at('motion'), motion);
    gl.uniform4fv(wave.at('drops[0]'), drops);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, rays);
    focus.use();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, organisms);
    gl.activeTexture(gl.TEXTURE1);
    gl.generateMipmap(gl.TEXTURE_2D);

    gl.viewport(0, 0, canvas.width, canvas.height);
    plankton.use();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(points);
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particles, gl.STREAM_DRAW);
    gl.drawArrays(gl.POINTS, 0, particles.length / 6);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    render.use();
    gl.uniform1f(render.at('time'), time);
    gl.uniform3fv(render.at('tint'), tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { resize, lettering, draw };
}
