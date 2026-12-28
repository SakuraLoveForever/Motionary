/* Procedural moon, orbit and stardust. All surface data is generated here. */
(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const front = canvas.getContext('2d', { alpha: false });
  let ctx = front;
  const backdrop = document.createElement('canvas');
  const back = backdrop.getContext('2d', {alpha: false});
  let skyKey = '', backgroundScale = 1;
  const button = document.querySelector('button');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = 2 * Math.PI;
  const options = { particles: 2000, speed: 1, glow: 1, stretch: 1 };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${clamp(a)})`;
  let seed = 748291;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const makeCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const W = 1024, H = 512;
  const heights = new Float32Array(W * H), albedo = new Float32Array(W * H);
  const bumpX = new Float32Array(W * H), bumpY = new Float32Array(W * H);
  const noiseFields = [16, 32, 64, 128, 256].map(size => ({ size, values: Float32Array.from({ length: size * size }, random) }));
  function noise(u, v, field) {
    const {size, values} = field;
    const x = u * size, y = v * size;
    const ix = Math.floor(x), iy = Math.floor(y);
    const tx = smooth(0, 1, x - ix), ty = smooth(0, 1, y - iy);
    const at = (a, b) => values[((b % size + size) % size) * size + ((a % size + size) % size)];
    return mix(mix(at(ix, iy), at(ix + 1, iy), tx), mix(at(ix, iy + 1), at(ix + 1, iy + 1), tx), ty);
  }
  // Low frequency maria, fine regolith and impact relief use independent seeds.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, u = x / W, v = y / H;
      let value = 0, sum = 0;
      noiseFields.forEach((field, octave) => { const a = 1 / (1 << octave); value += a * noise(u, v, field); sum += a; });
      const maria = smooth(.48, .7, noise(u + .21, v + .18, noiseFields[0]));
      heights[i] = (value / sum - .5) * .037;
      albedo[i] = .56 + value * .32 - maria * .26 + (random() - .5) * .055;
    }
  }
  for (let k = 0; k < 740; k++) {
    const cx = random() * W, cy = 24 + random() * (H - 48);
    const r = 1.4 + Math.pow(random(), 3.1) * 37;
    const stretch = 1 / Math.max(.37, Math.sin(cy / H * Math.PI));
    const rx = Math.min(80, r * stretch), margin = Math.ceil(rx * 1.19);
    const depth = .0055 + r * .00055;
    for (let y = Math.max(0, Math.floor(cy - r * 1.2)); y <= Math.min(H - 1, Math.ceil(cy + r * 1.2)); y++) {
      for (let x = Math.floor(cx - margin); x <= Math.ceil(cx + margin); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / r;
        const d = Math.hypot(dx, dy);
        if (d > 1.18) continue;
        const i = y * W + ((x % W + W) % W);
        const bowl = d < .87 ? -depth * (1 - (d / .87) ** 2) : 0;
        const rim = depth * .48 * Math.exp(-Math.pow((d - .9) / .095, 2));
        const peak = r > 13 ? depth * .19 * Math.exp(-Math.pow(d / .16, 2)) : 0;
        heights[i] += bowl + rim + peak;
        albedo[i] += .036 * Math.exp(-Math.pow((d - .92) / .16, 2)) - .019 * (1 - smooth(.1, .85, d));
      }
    }
  }
  for (let y = 1; y < H - 1; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      bumpX[i] = clamp((heights[y * W + ((x + 1) % W)] - heights[y * W + ((x - 1 + W) % W)]) * 22, -.65, .65);
      bumpY[i] = clamp((heights[i + W] - heights[i - W]) * 18, -.65, .65);
    }
  }
  const globe = makeCanvas(300), gc = globe.getContext('2d');
  const image = gc.createImageData(300, 300), points = [];
  for (let y = 0; y < 300; y++) {
    for (let x = 0; x < 300; x++) {
      const nx = (x + .5 - 150) / 150, ny = (y + .5 - 150) / 150;
      const q = 1 - nx * nx - ny * ny;
      if (q <= 0) continue;
      const nz = Math.sqrt(q);
      points.push((y * 300 + x) * 4, nx, ny, nz, Math.atan2(nx, nz) / TAU, Math.floor((Math.asin(ny) / Math.PI + .5) * (H - 2)) * W);
    }
  }
  const pixels = new Float32Array(points);
  let lastMoon = '';
  function lunarSurface(p, night) {
    const key = `${p.toFixed(3)}/${night.toFixed(3)}`;
    if (key === lastMoon) return;
    lastMoon = key;
    const out = image.data;
    const rotation = .345 + p * .22;
    const ambient = mix(.39, .045, night);
    const sun = mix(.91, .055, night);
    for (let k = 0; k < pixels.length; k += 6) {
      const at = pixels[k], x = pixels[k + 1], y = pixels[k + 2], z = pixels[k + 3];
      const u = ((pixels[k + 4] + rotation) % 1 + 1) % 1;
      const i = pixels[k + 5] + Math.floor(u * W);
      const bx = bumpX[i], by = bumpY[i];
      const nx = x + z * bx, ny = y + by, nz = z - x * bx - y * by;
      const norm = 1 / Math.hypot(nx, ny, nz);
      const light = Math.max(0, (.88 * nx - .22 * ny + .42 * nz) * norm);
      const occlusion = 1 - .20 * smooth(.88, 1, Math.hypot(x, y));
      const base = albedo[i] * (ambient + sun * (light ** .72)) * occlusion;
      const rim = Math.pow(1 - z, 4) * .016 * night;
      out[at] = clamp(base * 235 + rim * 110, 0, 255);
      out[at + 1] = clamp(base * 237 + night * 2 + rim * 176, 0, 255);
      out[at + 2] = clamp(base * 235 + night * 5 + rim * 230, 0, 255);
      out[at + 3] = clamp(qEdge(z) * 255, 0, 255);
    }
    gc.putImageData(image, 0, 0);
  }
  function qEdge(z) { return Math.min(1, z * 28); }
  let viewportW, viewportH, left, upper, scale, dpr;
  const SUN_X = 530, Y = 300, R = 106, DAY_X = 270, DISTANCE = SUN_X - DAY_X;
  let position = 1, target = true, dragging = null, raf = 0, previous = 0;
  let motion = null, lastN = -1, velocity = 0, pullVelocity = 0;
  let echo = 0;
  const state = {night: 1, pulse: 0, pull: 0, phase: 0};

  // The horizon follows the hand exactly. Its field has independent momentum.
  function updateNight() {
    const p = clamp(position);
    const field = state.pulse * Math.sin(Math.PI * p) * .30;
    state.night = clamp(smooth(.04, .95, p) + field);
  }

  // Positions use the same coordinate space as the switch. Only the field
  // lags behind the pointer, so the physical hit target stays on the rail.
  const cool = [93, 188, 255], warm = [255, 148, 63];
  const stars = [];
  const particles = Array.from({length: 3000}, () => ({
    angle: random() * TAU, orbit: random(), depth: random(),
    color: random(), size: .45 + random(), alpha: .22 + random() * .78,
  }));
  const fibers = Array.from({length: 72}, () => ({
    layer: random() ** 1.7, angle: random() * TAU,
    speed: .38 + random(), alpha: .04 + random() ** 2 * .32,
  }));
  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function glow(x, y, r, col, alpha) {
    alpha *= options.glow;
    if (alpha < .001) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(...col, alpha));
    g.addColorStop(.23, rgb(...col, alpha * .56));
    g.addColorStop(.6, rgb(...col, alpha * .14));
    g.addColorStop(1, rgb(...col, 0));
    circle(x, y, r, g);
  }
  function brush(col) {
    const c = makeCanvas(48, 8), d = c.getContext('2d');
    const g = d.createLinearGradient(0, 0, 48, 0);
    g.addColorStop(0, rgb(...col, 0));
    g.addColorStop(.7, rgb(...col, .72));
    g.addColorStop(1, rgb(255, 255, 249, 1));
    d.fillStyle = g;
    d.beginPath();
    d.moveTo(0, 4);
    d.lineTo(46, 2.5);
    d.lineTo(48, 4);
    d.lineTo(46, 5.5);
    d.closePath();
    d.fill();
    return c;
  }
  const brushes = [cool, [157, 152, 255], [181, 238, 255], warm, [255, 216, 158]].map(brush);
  function resize() {
    viewportW = innerWidth;
    viewportH = innerHeight;
    scale = Math.min(viewportW / (viewportW < viewportH ? 640 : 800), viewportH / 520);
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2700000 / (viewportW * viewportH)));
    canvas.width = Math.round(viewportW * dpr);
    canvas.height = Math.round(viewportH * dpr);
    // Work back from the backing store so fractional DPR never shifts the axis.
    left = 400 - canvas.width / (2 * scale * dpr);
    upper = Y - canvas.height / (2 * scale * dpr);
    backgroundScale = Math.min(scale * dpr, 1.25, Math.sqrt(880000 / ((viewportW / scale) * (viewportH / scale))));
    backdrop.width = Math.ceil(viewportW / scale * backgroundScale);
    backdrop.height = Math.ceil(viewportH / scale * backgroundScale);
    skyKey = '';
    button.style.width = `${504 * scale}px`;
    button.style.height = `${240 * scale}px`;
    stars.length = 0;
    for (let i = 0; i < 350; i++) {
      stars.push({x: left + random() * viewportW / scale, y: upper + random() * viewportH / scale,
        r: .32 + random() ** 6 * 1.28, a: .16 + random() * .7});
    }
    wake();
  }
  const track = new Path2D();
  track.roundRect(148, 180, 504, 240, 120);
  const well = new Path2D();
  well.rect(-300, -300, 1400, 1200);
  well.addPath(track);

  function drawBackdrop(night) {
    const key = [night.toFixed(3), options.glow].join('/');
    if (key === skyKey) return;
    skyKey = key;
    ctx = back;
    const s = backgroundScale;
    ctx.setTransform(s, 0, 0, s, -left * s, -upper * s);
    const dusk = 4 * night * (1 - night);
    ctx.fillStyle = rgb(mix(232, 6, night) - dusk * 43,
      mix(232, 10, night) - dusk * 29, mix(228, 19, night) - dusk * 2);
    ctx.fillRect(left - 2, upper - 2, backdrop.width / s + 4, backdrop.height / s + 4);
    glow(SUN_X + 65, Y, 485, [255, 247, 221], (1 - night) * .68);
    glow(DAY_X, Y - 40, 420, [36, 70, 125], night * .26);
    glow(SUN_X + 55, Y, 453, [255, 157, 96], dusk * .45);
    ctx.save();
    ctx.clip(track);
    ctx.fillStyle = rgb(mix(218, 2, night), mix(219, 4, night), mix(218, 11, night));
    ctx.fillRect(148, 180, 504, 240);
    ctx.save();
    ctx.translate(5, 9);
    ctx.shadowColor = rgb(0, 0, 0, .55);
    ctx.shadowBlur = 12 * s;
    ctx.fillStyle = rgb(46, 49, 53, .3 * (1 - night));
    ctx.fill(well, 'evenodd');
    ctx.restore();
    ctx.save();
    ctx.translate(-5, -9);
    ctx.shadowColor = rgb(255, 255, 250, .8 * (1 - night));
    ctx.shadowBlur = 9 * s;
    ctx.fillStyle = rgb(255, 255, 245, .6 * (1 - night));
    ctx.fill(well, 'evenodd');
    ctx.restore();
    glow(SUN_X + 54, Y, 205, [255, 248, 228], .84 * (1 - night));
    ctx.restore();
    ctx.strokeStyle = rgb(166, 210, 255, night * .11);
    ctx.lineWidth = 1;
    ctx.stroke(track);
    ctx = front;
  }

  // As the sphere approaches, draw out the sun's near limb and pinch its
  // opposite edge. Both halves share the same centre line, even on reversal.
  function drawSun(p, night, pull, pulse) {
    const solar = 1 - smooth(.9, .998, p);
    if (solar > 0) {
      glow(SUN_X, Y, 210, [255, 182, 100], .56 * solar);
      glow(SUN_X + 22, Y, 148, [255, 250, 208], .9 * solar * (1 - night));
      const sun = ctx.createRadialGradient(SUN_X - 9, Y - 8, 1, SUN_X, Y, 101);
      sun.addColorStop(0, rgb(255, mix(252, 201, night), mix(225, 111, night)));
      sun.addColorStop(.77, rgb(255, mix(249, 148, night), mix(198, 58, night)));
      sun.addColorStop(1, rgb(246, mix(215, 100, night), mix(128, 34, night)));
      const force = pulse * smooth(0, .22, p) * (1 - smooth(.56, 1, p));
      const reach = force * (22 * options.stretch + Math.abs(pull) * .52);
      const squash = Math.min(.18, reach / 520);
      ctx.save();
      ctx.translate(SUN_X, Y);
      ctx.scale(1, 1 - squash);
      ctx.globalAlpha = solar;
      ctx.beginPath();
      ctx.moveTo(0, -101);
      ctx.bezierCurveTo(-56, -101, -101 - reach * .48, -51, -101 - reach, 0);
      ctx.bezierCurveTo(-101 - reach * .48, 51, -56, 101, 0, 101);
      ctx.arc(0, 0, 101, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
      ctx.clip();
      ctx.translate(-SUN_X, -Y);
      ctx.fillStyle = sun;
      ctx.fillRect(SUN_X - 101 - reach, Y - 101, 203 + reach, 202);
      glow(SUN_X - 94 - reach, Y, 118, [255, 248, 185], force * .9);
      ctx.restore();
    }
  }

  // Radially deflect nearby stars, then shear the outer field in the
  // direction of the trailing rim. Distant stars stay nearly stationary.
  function drawStars(mx, night, pull) {
    if (night < .01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of stars) {
      const x = s.x - mx, y = s.y - Y;
      const d = Math.max(.1, Math.hypot(x, y));
      const bend = night * R * R / (d * d + R * R);
      const sx = mx + x * (1 + bend) + pull * bend * .85;
      const sy = Y + y * (1 + bend);
      if (Math.hypot(sx - clamp(sx, DAY_X, SUN_X), sy - Y) < 120) continue;
      const a = night * s.a;
      circle(sx, sy, s.r * (.7 + bend), rgb(171, 205, 248, a));
      if (s.r > 1.26) {
        glow(sx, sy, s.r * 8, [145, 192, 255], a * .31);
        ctx.fillStyle = rgb(208, 229, 255, .36 * a);
        ctx.fillRect(sx - 4, sy - .38, 8, .76);
        ctx.fillRect(sx - .38, sy - 4, .76, 8);
      }
    }
    ctx.restore();
  }

  function drawDust(mx, phase, pulse, pull, night) {
    if (!options.particles || pulse < .001) return;
    const density = scale * dpr;
    const speed = Math.min(1, Math.abs(pull) / 95);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < options.particles; i++) {
      const q = particles[i];
      // A continuous inward spiral, with faster angular motion near the core.
      const u = (q.orbit + phase * (.13 + q.depth * .09)) % 1;
      const radius = R + 6 + (1 - u) ** 2 * (410 + q.depth * 240);
      const angle = q.angle + phase * .5 + u * u * 5.8;
      const cs = Math.cos(angle), sn = Math.sin(angle);
      const lag = pull * (.5 + q.depth) * (.55 + cs * Math.sign(pull) * .46);
      const x = mx + cs * radius + lag, y = Y + sn * radius * (1 - .23 * speed);
      if (x < left - 46 || x > 800 - left + 46 || y < upper - 46 || y > 600 - upper + 46) continue;
      const vx = -sn - cs * (1 - u) * .8, vy = cs - sn * (1 - u) * .8;
      const length = (3 + 12 * u + speed * 21) * q.size;
      const norm = density / Math.hypot(vx, vy);
      const ink = cs + .54 * (q.color - .5) > 0 ? (q.color > .56 ? 3 : 4) : Math.floor(q.color * 3);
      ctx.globalAlpha = pulse * q.alpha * (.32 + speed * .35) * smooth(0, .22, u) * (1 - smooth(.88, 1, u));
      ctx.setTransform(norm * vx, norm * vy, -norm * vy, norm * vx, (x - left) * density, (y - upper) * density);
      ctx.drawImage(brushes[ink], -length, -3.3 * q.size, length, 6.6 * q.size);
    }
    ctx.restore();
  }

  // The near part of the disk passes in front of the silhouette. Light from
  // its far side bends over the horizon. Layers have different response times.
  function drawDisk(mx, phase, power, pull, frontHalf) {
    if (power < .002) return;
    const stretch = clamp(Math.abs(pull) / 105);
    const radius = 202 + stretch * 35;
    const tilt = -.127 + pull * .00042;
    ctx.save();
    ctx.translate(mx, Y);
    ctx.globalCompositeOperation = 'lighter';
    const color = ctx.createLinearGradient(-radius + pull, 0, radius + pull, 0);
    color.addColorStop(0, '#4774ff');
    color.addColorStop(.20, '#56b7ff');
    color.addColorStop(.39, '#cef5ff');
    color.addColorStop(.57, '#fff1dc');
    color.addColorStop(.76, '#ffb25e');
    color.addColorStop(1, '#f2541a');
    ctx.strokeStyle = color;
    const strength = Math.min(1.5, .27 + .73 * options.glow) * power;
    function stroke(layer, phaseOffset, width, alpha, count) {
      const span = radius * (.79 + .62 * layer);
      const orbit = 21 + layer * 29;
      ctx.beginPath();
      for (let i = 0; i <= count; i++) {
        const a = Math.PI * i / count;
        const cos = Math.cos(a), sin = Math.sin(a);
        const wave = Math.sin(phaseOffset + a * 5) * sin;
        const lag = pull * (.24 + .81 * layer) * (1 - .67 * sin * sin);
        const x = span * cos + lag + wave * 3;
        // The projected far rim approaches the circular photon ring at x=0.
        const lens = 1 / (1 + (x / (R * .99)) ** 4);
        const rise = (R + 3 + 20 * layer - orbit) * lens;
        const y = (frontHalf ? orbit : -orbit - rise) * sin + tilt * x + wave * (2 + layer * 3);
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = width;
      ctx.globalAlpha = clamp(strength * alpha);
      ctx.stroke();
    }
    for (const [width, alpha] of [[57,.026],[31,.05],[15,.09],[6,.17],[1.4,.84]]) {
      stroke(.24, phase * 1.55, width, alpha, 86);
    }
    for (const f of fibers) {
      stroke(f.layer, f.angle + phase * f.speed * 2.25, .48 + f.alpha * 1.6, f.alpha * (1 - .57 * f.layer), 72);
    }
    ctx.globalAlpha = Math.min(1, strength * .32);
    const x = (pull < 0 ? -1 : 1) * radius * .91 + pull * .42;
    glow(x, tilt * x, 46, x < 0 ? cool : warm, .38);
    ctx.restore();
  }

  // A soft trailing edge stretches while the horizon and its centre stay put.
  function drawWake(mx, pull, phase, pulse, night) {
    const reach = Math.abs(pull);
    if (reach < 1 || pulse < .001) return;
    const sign = Math.sign(pull);
    const tension = smooth(0, 70, reach) * pulse;
    const tint = sign > 0 ? warm : cool;
    ctx.save();
    ctx.translate(mx, Y);
    ctx.scale(sign, 1);
    const gradient = ctx.createLinearGradient(0, 0, R + reach, 0);
    gradient.addColorStop(0, 'rgba(5,7,18,0)');
    gradient.addColorStop(.43, 'rgba(4,7,19,.94)');
    gradient.addColorStop(.86, 'rgba(16,18,29,.73)');
    gradient.addColorStop(1, 'rgba(29,25,40,0)');
    ctx.globalAlpha = tension * (.43 + .57 * night);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, -R);
    ctx.bezierCurveTo(88, -R, 85 + reach * .46, -38, R + reach, 0);
    ctx.bezierCurveTo(85 + reach * .46, 38, 88, R, 0, R);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgb(...tint);
    for (let i = 0; i < 22; i++) {
      const u = i / 21;
      const tail = reach * (.28 + u * .84);
      const wobble = Math.sin(i * .73 + phase * 4) * u * 6;
      ctx.lineWidth = i % 5 === 0 ? 2.1 : .85;
      ctx.globalAlpha = tension * (.24 - .19 * u);
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) {
        const a = (k / 60 - .5) * Math.PI;
        const c = Math.cos(a);
        const x = (R + 2) * c + tail * c ** (2.15 + u);
        const y = (R + 2) * Math.sin(a) + wobble * c;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScene() {
    const mx = DAY_X + position * DISTANCE;
    const {night, phase} = state;
    const pulse = reduced.matches ? 0 : state.pulse;
    const pull = reduced.matches ? 0 : 158 * Math.tanh(state.pull * options.stretch / 158);
    const strength = clamp(.6 * night + pulse * .82);
    const disk = (.32 * night + pulse * .60) * smooth(.06, .72, night);
    drawBackdrop(night);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, -left * scale * dpr, -upper * scale * dpr);
    drawStars(mx, night, pull);
    drawSun(clamp(position), night, pull, pulse);
    glow(mx - 86, Y, 246, cool, (.11 + .23 * pulse) * night);
    glow(mx + 100, Y, 236, warm, (.14 + .31 * pulse) * night);
    drawDust(mx, phase, pulse, pull, night);
    drawWake(mx, pull, phase, pulse, night);
    drawDisk(mx, phase, disk, pull, false);
    if (strength > .001) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(mx, Y, R - 2, mx, Y, R + 47);
      const a = strength * options.glow;
      g.addColorStop(0, rgb(209, 244, 255, .85 * a));
      g.addColorStop(.05, rgb(255, 247, 233, a));
      g.addColorStop(.10, rgb(224, 234, 255, .47 * a));
      g.addColorStop(.26, rgb(139, 166, 226, .19 * a));
      g.addColorStop(1, 'rgba(96,132,212,0)');
      circle(mx, Y, R + 47, g);
      ctx.restore();
    }
    glow(mx, Y + 8, 147, [12, 14, 19], .42 * (1 - night));
    lunarSurface(position, night);
    ctx.drawImage(globe, mx - R, Y - R, R * 2, R * 2);
    if (strength > .001) {
      ctx.save();
      circle(mx, Y, R - .6, rgb(0, 2, 9, .74 * night));
      const rim = ctx.createLinearGradient(mx - R, Y, mx + R, Y);
      rim.addColorStop(0, '#79ceff');
      rim.addColorStop(.46, '#e2f8ff');
      rim.addColorStop(.68, '#fff9ea');
      rim.addColorStop(1, '#ffa147');
      ctx.beginPath();
      ctx.arc(mx, Y, R, 0, TAU);
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = rim;
      ctx.globalAlpha = strength;
      ctx.stroke();
      ctx.restore();
    }
    drawDisk(mx, phase, disk, pull, true);
    if (night > .01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of [-1, 1]) {
        const angle = -.115 + .15 * Math.sin(phase * 2) * pulse;
        const x = mx + s * Math.cos(angle) * R;
        const y = Y + s * Math.sin(angle) * R;
        const color = s < 0 ? cool : warm;
        const power = (.18 + .69 * pulse + Math.max(0, pull * s / 230)) * night;
        glow(x, y, 93, color, power * .57);
        glow(x, y, 31, color, power * .78);
        glow(x, y, 10, [255, 249, 235], power);
      }
      ctx.restore();
    }
    if (night !== lastN) {
      root.style.backgroundColor = rgb(mix(232, 6, night), mix(232, 10, night), mix(228, 19, night));
      lastN = night;
    }
  }
  function wake() {
    if (!raf && !document.hidden) {
      previous = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function emit(dark) {
    const changed = target !== Boolean(dark);
    target = Boolean(dark);
    root.dataset.theme = target ? 'dark' : 'light';
    button.setAttribute('aria-checked', String(target));
    document.querySelector('meta[name="theme-color"]').content = target ? '#0b1019' : '#e8e8e5';
    if (changed) dispatchEvent(new CustomEvent('eclipsechange', {detail: {dark: target}}));
  }
  function settle(dark) {
    motion = null;
    position = +Boolean(dark);
    velocity = 0;
    state.pull = pullVelocity = state.pulse = echo = 0;
    emit(dark);
    updateNight();
    wake();
  }
  function attract(dark, speed = 0, charged = false) {
    emit(dark);
    if (reduced.matches) {settle(dark);return;}
    velocity = clamp(speed, -3.2, 3.2);
    motion = {kind: charged ? 'charge' : 'spring', from: position, elapsed: 0, age: 0};
    echo = .86;
    state.pulse = Math.max(state.pulse, .44);
    wake();
  }
  function choose(dark) {
    dark = Boolean(dark);
    if (dark === target) return;
    const resting = !motion && !dragging && Math.abs(position - +target) < .001;
    attract(dark, velocity, resting);
  }
  function advance(dt) {
    if (dragging?.moved) {
      // Sampled hand velocity relaxes while the pointer is stationary.
      dragging.speed *= Math.exp(-11 * dt);
    } else if (motion && !dragging) {
      motion.elapsed += dt;
      motion.age += dt;
      if (motion.kind === 'charge') {
        const direction = +target - motion.from;
        const u = motion.elapsed;
        const old = position;
        if (u < .16) {
          position = motion.from + direction * .095 * smooth(0, .16, u);
        } else if (u < .29) {
          position = motion.from + direction * mix(.095, .032, smooth(.16, .29, u));
        } else {
          position = motion.from + direction * .032;
          velocity = direction * .22;
          motion.kind = 'spring';
          motion.elapsed = 0;
        }
        if (motion.kind === 'charge') velocity = (position - old) / Math.max(dt, .0001);
      } else {
        // Small substeps keep the rebound stable on slow frames and fast settings.
        velocity += ((+target - position) * 240 - velocity * 25) * dt;
        position += velocity * dt;
        position = clamp(position, -.035, 1.035);
        if ((Math.abs(position - +target) < .00012 && Math.abs(velocity) < .002) || motion.age > 1.65) {
          position = +target;
          velocity = 0;
          motion = null;
        }
      }
    }
    const holding = Boolean(dragging?.moved);
    if (holding) echo = .86;
    else echo = Math.max(0, echo - dt * .58);
    const activePulse = motion?.kind === 'charge' ? .48 : motion ? .86 : echo;
    const pulseGoal = holding ? .82 : activePulse;
    state.pulse += (pulseGoal - state.pulse) * (1 - Math.exp(-9 * dt));
    const speed = holding ? dragging.speed : velocity * DISTANCE;
    const bias = holding ? dragging.bias : 0;
    const pullGoal = clamp(bias - speed * .075, -112, 112);
    pullVelocity += ((pullGoal - state.pull) * 250 - pullVelocity * 21) * dt;
    state.pull += pullVelocity * dt;
    if (state.pulse > .001 || holding) state.phase += dt * (.65 + .6 * Math.min(1, Math.abs(state.pull) / 100));
    updateNight();
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.12, Math.max(0, (now - previous) / 1000)) * options.speed;
    previous = now;
    if (reduced.matches) {
      if (!dragging?.moved) position = +target;
      state.pull = state.pulse = 0;
      updateNight();
    } else {
      const steps = Math.max(1, Math.ceil(dt * 180));
      for (let i = 0; i < steps; i++) advance(dt / steps);
    }
    const active = !reduced.matches && (motion || dragging?.moved || echo > 0 || state.pulse > .001 || Math.abs(state.pull) > .02 || Math.abs(pullVelocity) > .03);
    if (!active) {
      state.pulse = state.pull = pullVelocity = 0;
      updateNight();
    }
    drawScene();
    if (active && !document.hidden && !raf) raf = requestAnimationFrame(tick);
  }
  button.addEventListener('pointerdown', event => {
    if (dragging || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    dragging = {id: event.pointerId, x: event.clientX, p: position, origin: target,
      lastX: event.clientX, lastAt: performance.now(), speed: 0, bias: 0, moved: false};
  });
  button.addEventListener('pointermove', event => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const distance = event.clientX - dragging.x;
    if (!dragging.moved && Math.abs(distance) < 4) return;
    dragging.moved = true;
    motion = null;
    velocity = 0;
    root.classList.add('dragging');
    const now = performance.now();
    const dx = (event.clientX - dragging.lastX) / scale;
    const seconds = Math.max(.012, (now - dragging.lastAt) / 1000);
    const handSpeed = clamp(dx / seconds, -1800, 1800);
    dragging.speed = mix(dragging.speed, handSpeed, .68);
    if (Math.abs(dx) > .1) {
      dragging.bias = -Math.sign(dx) * (25 + Math.min(17, Math.abs(distance / scale) * .065));
      // Give the field a visible response on the first actual movement.
      state.pull = mix(state.pull, clamp(dragging.bias - dragging.speed * .045, -106, 106), .32);
    }
    dragging.lastX = event.clientX;
    dragging.lastAt = now;
    position = clamp(dragging.p + distance / (DISTANCE * scale));
    if (reduced.matches) {
      position = position > .5 ? 1 : 0;
      state.pulse = state.pull = 0;
    } else {
      echo = .86;
      state.pulse = Math.max(state.pulse, .62);
    }
    updateNight();
    wake();
  });
  function release(event, cancelled = false) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;
    dragging = null;
    root.classList.remove('dragging');
    if (!drag.moved) {
      if (!cancelled) choose(!target);
      wake();
      return;
    }
    const dark = cancelled ? drag.origin : position > .5;
    attract(dark, cancelled ? 0 : drag.speed / DISTANCE);
  }
  button.addEventListener('pointerup', event => release(event));
  button.addEventListener('pointercancel', event => release(event, true));
  button.addEventListener('lostpointercapture', event => release(event, true));
  button.addEventListener('click', event => {if (event.detail === 0 && !dragging) choose(!target);});
  button.addEventListener('keydown', event => {if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault();});
  addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || dragging) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {event.preventDefault();choose(event.key === 'ArrowRight');}
    else if ((event.key === ' ' || event.key === 'Enter') && event.target !== button) {event.preventDefault();choose(!target);}
  });
  reduced.addEventListener('change', () => {if (reduced.matches) settle(target);else wake();});
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {cancelAnimationFrame(raf);raf = 0;} else wake();
  });
  window.eclipse = Object.freeze({
    toggle() {choose(!target);},
    setOptions(values = {}) {
      if (!values || typeof values !== 'object') return;
      for (const [key, min, max] of [['particles', 0, 3000], ['speed', .5, 2], ['glow', 0, 2], ['stretch', 0, 2]]) {
        if (typeof values[key] === 'number' && Number.isFinite(values[key])) options[key] = clamp(values[key], min, max);
      }
      options.particles = Math.round(options.particles);
      wake();
    },
    get dark() {return target;},
    get options() {return {...options};}
  });
  resize();
})();
