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
  const options = { particles: 2000, speed: 1, glow: 1 };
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
  let position = 1, velocity = 0, target = true, dragging = null, raf = 0, previous = 0;
  let burst = -100, burstDirection = 1, time = 0, lastN = -1;
  const stars = [], particles = Array.from({length: 3000}, (_, i) => ({
    a: random() * TAU, speed: .18 + random() ** 1.6 * 1.7, spin: .68 + random() * .75,
    delay: random() * .22, size: .55 + random(), color: random(), alpha: .2 + random() * .8,
    arm: i % 5
  }));
  function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
  function glow(x, y, r, col, alpha) {
    alpha *= options.glow;
    if (alpha < .001) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgb(...col, alpha)); g.addColorStop(.23, rgb(...col, alpha * .68));
    g.addColorStop(.6, rgb(...col, alpha * .19)); g.addColorStop(1, rgb(...col, 0));
    circle(x, y, r, g);
  }
  function brush(col) {
    const c = makeCanvas(60, 12), d = c.getContext('2d');
    const g = d.createLinearGradient(0, 0, 60, 0);
    g.addColorStop(0, rgb(...col, 0)); g.addColorStop(.76, rgb(...col, .75)); g.addColorStop(1, rgb(255, 255, 246, 1));
    d.fillStyle = g; d.beginPath(); d.moveTo(0, 6); d.lineTo(56, 3.9); d.lineTo(60, 6); d.lineTo(56, 8.1); d.closePath(); d.fill();
    return c;
  }
  const brushes = [[255, 218, 140], [255, 158, 82], [104, 221, 237], [128, 175, 255], [191, 158, 255]].map(brush);
  function resize() {
    viewportW = innerWidth; viewportH = innerHeight;
    scale = Math.min(viewportW / (viewportW < viewportH ? 640 : 800), viewportH / 520);
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2700000 / (viewportW * viewportH)));
    canvas.width = Math.round(viewportW * dpr); canvas.height = Math.round(viewportH * dpr);
    left = 400 - viewportW / scale / 2; upper = Y - viewportH / scale / 2;
    backgroundScale = Math.min(scale * dpr, 1.2, Math.sqrt(880000 / ((viewportW / scale) * (viewportH / scale))));
    backdrop.width = Math.ceil(viewportW / scale * backgroundScale);
    backdrop.height = Math.ceil(viewportH / scale * backgroundScale);skyKey = '';
    button.style.width = `${504 * scale}px`; button.style.height = `${240 * scale}px`;
    stars.length = 0;
    for (let i = 0; i < 275; i++) stars.push({x: left + random() * viewportW / scale, y: upper + random() * viewportH / scale, r: .32 + random() ** 5 * 1.3, a: .2 + random() * .7});
    wake();
  }
  function drawScene() {
    const p = clamp(position), night = smooth(.25, .91, p);
    const age = time - burst;
    const pulse = age < 2.6 ? smooth(0, .13, age) * (1 - smooth(.85, 2.6, age)) : 0;
    const mx = DAY_X + position * DISTANCE;
    const mw = viewportW / scale, mh = viewportH / scale;
    const key = `${night.toFixed(3)}/${p.toFixed(3)}/${options.glow}`;
    if (key !== skyKey) {
    skyKey = key;ctx = back;
    ctx.setTransform(backgroundScale, 0, 0, backgroundScale, -left * backgroundScale, -upper * backgroundScale);
    ctx.fillStyle = rgb(mix(232, 10, night), mix(232, 15, night), mix(228, 24, night));
    ctx.fillRect(left - 1, upper - 1, mw + 2, mh + 2);
    glow(SUN_X + 65, Y - 35, 485, [255, 247, 221], (1 - night) * .68);

    if (night > .01) {
      ctx.save();ctx.globalAlpha = night;
      for (const s of stars) {
        ctx.fillStyle = rgb(178, 208, 241, s.a);circle(s.x, s.y, s.r, ctx.fillStyle);
        if (s.r > 1.1) glow(s.x, s.y, s.r * 7, [174, 214, 255], s.a * .21);
      }
      ctx.restore();
    }
    const track = new Path2D();track.roundRect(150, 180, 504, 240, 120);
    ctx.save();ctx.clip(track);
    ctx.fillStyle = rgb(mix(218, 6, night), mix(219, 10, night), mix(218, 17, night));ctx.fillRect(150, 180, 504, 240);
    const well = new Path2D();well.rect(-300, -300, 1400, 1200);well.addPath(track);
    ctx.save();ctx.translate(5, 9);ctx.shadowColor = rgb(0, 0, 0, .55);ctx.shadowBlur = 12 * backgroundScale;
    ctx.fillStyle = rgb(46, 49, 53, .3);ctx.fill(well, 'evenodd');ctx.restore();
    ctx.save();ctx.translate(-5, -9);ctx.shadowColor = rgb(255, 255, 250, .8 * (1 - night));ctx.shadowBlur = 9 * backgroundScale;
    ctx.fillStyle = rgb(255, 255, 245, .6 * (1 - night));ctx.fill(well, 'evenodd');ctx.restore();
    glow(SUN_X + 54, Y, 205, [255, 248, 228], .84 * (1 - night));
    ctx.restore();
    const solar = 1 - smooth(.9, .998, p);
    if (solar > 0) {
      glow(SUN_X, Y, 210, [255, 210, 127], .55 * solar);
      glow(SUN_X + 22, Y, 148, [255, 250, 208], .9 * solar * (1 - night));
      const sun = ctx.createRadialGradient(SUN_X - 9, Y - 8, 1, SUN_X, Y, 101);
      sun.addColorStop(0, rgb(255, mix(252, 189, night), mix(225, 103, night)));
      sun.addColorStop(.77, rgb(255, mix(249, 164, night), mix(198, 69, night)));
      sun.addColorStop(1, rgb(246, mix(215, 114, night), mix(128, 42, night)));
      ctx.globalAlpha = solar;circle(SUN_X, Y, 101, sun);ctx.globalAlpha = 1;
    }
    ctx = front;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, -left * scale * dpr, -upper * scale * dpr);
    glow(SUN_X + 80, Y + 10, 338, [255, 167, 85], pulse * .21 * (1 - age / 3));
    drawParticles(age, pulse, mx, night);
    const corona = smooth(.88, 1, p) * (.25 + pulse * .75);
    if (corona > .005) {
      glow(mx, Y, 223, [146, 211, 244], corona * .25);
      const g = ctx.createRadialGradient(mx, Y, R - 2, mx, Y, R + 24);
      g.addColorStop(0, rgb(240, 249, 255, .7 * corona * options.glow));
      g.addColorStop(.09, rgb(230, 244, 255, corona * options.glow));
      g.addColorStop(.22, rgb(173, 217, 245, .24 * corona * options.glow));g.addColorStop(1, 'transparent');
      circle(mx, Y, R + 24, g);
    }
    glow(mx + 3, Y + 11, 128, [12, 14, 19], .30 * (1 - night));
    lunarSurface(position, night);
    ctx.drawImage(globe, mx - R, Y - R, R * 2, R * 2);
    const diamond = (1 - smooth(.02, .105, Math.abs(1 - p))) * pulse;
    if (diamond > .002) {
      ctx.globalCompositeOperation = 'lighter';glow(mx + R - 3, Y - 3, 112, [255, 186, 104], diamond * .54);
      glow(mx + R - 3, Y - 3, 26, [255, 251, 225], diamond * .9);ctx.globalCompositeOperation = 'source-over';
    }
    if (night !== lastN) {root.style.backgroundColor = rgb(mix(232, 10, night), mix(232, 15, night), mix(228, 24, night));lastN = night;}
  }
  function drawParticles(age, pulse, center, night) {
    if (!options.particles || pulse < .001 || reduced.matches) return;
    ctx.save();ctx.globalCompositeOperation = night > .6 ? 'lighter' : 'source-over';
    const density = scale * dpr;
    for (let i = 0; i < options.particles; i++) {
      const q = particles[i], life = age - q.delay;
      if (life < 0) continue;
      const travel = burstDirection > 0 ? life : 2.2 - life;
      const radius = 109 + q.speed * (travel * 165 + travel * travel * 65);
      if (radius < 108) continue;
      const angle = q.a + q.arm * .16 - q.spin * (travel * 2.1 + Math.log(radius / 109));
      const cs = Math.cos(angle), sn = Math.sin(angle);
      const x = SUN_X + cs * radius, y = Y + sn * radius;
      if (x < left - 30 || x > left + viewportW / scale + 30 || y < upper - 30 || y > upper + viewportH / scale + 30) continue;
      const tangent = Math.atan2(-cs + sn * .31, sn + cs * .31);
      const dx = Math.cos(tangent), dy = Math.sin(tangent);
      const len = (10 + radius * .047) * q.size;
      const ink = life < .47 ? (q.color > .53 ? 1 : 0) : 2 + Math.min(2, Math.floor(q.color * 3));
      ctx.globalAlpha = pulse * q.alpha * smooth(0, .13, life) * .93;
      ctx.setTransform(density * dx, density * dy, -density * dy, density * dx, (x - left) * density, (y - upper) * density);
      ctx.drawImage(brushes[ink], -len, -3 * q.size, len, 6 * q.size);
    }
    ctx.restore();
  }
  function wake() {
    if (!raf && !document.hidden) {previous = performance.now();raf = requestAnimationFrame(tick);}
  }
  function emit() {
    root.dataset.theme = target ? 'dark' : 'light';
    button.setAttribute('aria-checked', String(target));
    document.querySelector('meta[name="theme-color"]').content = target ? '#0b1019' : '#e8e8e5';
    dispatchEvent(new CustomEvent('eclipsechange', {detail: {dark: target}}));
  }
  function choose(dark) {
    const changed = target !== Boolean(dark);
    target = Boolean(dark);
    if (changed) {burst = time;burstDirection = target ? 1 : -1;emit();}
    if (reduced.matches) {position = +target;velocity = 0;burst = -100;}
    wake();
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.12, Math.max(.001, (now - previous) / 1000 || .016)) * options.speed;
    previous = now;time += dt;
    if (!dragging?.moved) {
      const delta = +target - position;
      const steps = Math.ceil(dt * 120), step = dt / steps;
      for (let i = 0; i < steps; i++) {
        velocity += ((+target - position) * 82 - velocity * 15.8) * step;
        position += velocity * step;
      }
      if (Math.abs(delta) < .00017 && Math.abs(velocity) < .001) {position = +target;velocity = 0;}
    }
    drawScene();
    const active = Math.abs(position - +target) > .00001 || Math.abs(velocity) > .00001 || time - burst < 2.65;
    if (active && !dragging?.moved && !document.hidden) raf = requestAnimationFrame(tick);
  }
  button.addEventListener('pointerdown', event => {
    if (dragging || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    dragging = {id: event.pointerId, x: event.clientX, p: position, origin: target, moved: false};
  });
  button.addEventListener('pointermove', event => {
    if (!dragging || dragging.id !== event.pointerId) return;
    const distance = event.clientX - dragging.x;
    if (!dragging.moved && Math.abs(distance) < 4) return;
    dragging.moved = true;
    root.classList.add('dragging');
    position = clamp(dragging.p + distance / (DISTANCE * scale));velocity = 0;
    if (reduced.matches) position = position > .5 ? 1 : 0;
    wake();
  });
  function release(event, cancelled = false) {
    if (!dragging || dragging.id !== event.pointerId) return;
    const drag = dragging;dragging = null;root.classList.remove('dragging');
    if (cancelled) choose(drag.origin);
    else if (drag.moved) {
      const dark = position > .5;
      if (dark === target) {burst = time;burstDirection = dark ? 1 : -1;}
      choose(dark);
    } else choose(!target);
    wake();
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
  reduced.addEventListener('change', () => {if (reduced.matches) {position = +target;velocity = 0;burst = -100;}wake();});
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {cancelAnimationFrame(raf);raf = 0;} else {previous = performance.now();wake();}
  });
  window.eclipse = Object.freeze({
    toggle() {choose(!target);},
    setOptions(values = {}) {
      if (!values || typeof values !== 'object') return;
      for (const [key, min, max] of [['particles', 0, 3000], ['speed', .5, 2], ['glow', 0, 2]]) {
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
