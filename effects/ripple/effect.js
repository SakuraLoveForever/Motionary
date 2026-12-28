/* Original procedural typography for Motionary. No image or font assets. */
(() => {
  'use strict';
  const root = document.querySelector('main');
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const source = document.createElement('canvas');
  const type = source.getContext('2d');
  const warped = document.createElement('canvas');
  const warp = warped.getContext('2d', { alpha: false });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const options = { strength: 1, speed: 1 };
  const pointer = { x: .5, y: .5, targetX: .5, targetY: .5 };
  const waves = [];
  const ink = '#10140b';
  let width = 0, height = 0, ratio = 1, raf = 0, previous = 0, phase = 1.8;
  let lastMove = -1e4, disposed = false;

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  function resize() {
    width = innerWidth;
    height = innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    source.width = Math.ceil(width * 1.55);
    source.height = Math.ceil(height * 1.7);
    warped.width = source.width;
    warped.height = source.height;
    const sw = source.width, sh = source.height;
    type.fillStyle = '#cefa50';
    type.fillRect(0, 0, sw, sh);
    type.fillStyle = ink;
    type.textBaseline = 'middle';
    const rows = width < height ? 6 : 5;
    const line = sh / rows;
    type.font = '900 ' + Math.round(line * 1.27) + 'px Impact, "Arial Black", sans-serif';
    const word = 'RIPPLE', wordWidth = type.measureText(word).width;
    const scaleX = (width * (width < height ? 1.38 : 1.01)) / wordWidth;
    type.save();
    type.scale(scaleX, 1);
    for (let i = -1; i <= rows; i++) {
      const rowOffset = (i % 2 ? -.13 : .015) * width;
      const x = (sw / 2 - wordWidth * scaleX / 2 + rowOffset) / scaleX;
      type.fillText(word, x, line * (i + .5));
    }
    type.restore();
    draw();
    request();
  }
  function addWave(x = .5, y = .5) {
    if (reduce.matches) {
      phase += 1.3;
      pointer.x = pointer.targetX = x;
      pointer.y = pointer.targetY = y;
      draw();
      return;
    }
    waves.push({ x, y, age: 0 });
    if (waves.length > 7) waves.shift();
    request();
  }
  function draw() {
    const sw = source.width, sh = source.height;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '#cefa50';
    ctx.fillRect(0, 0, width, height);
    warp.fillStyle = '#cefa50';
    warp.fillRect(0, 0, sw, sh);
    const amplitude = Math.min(width * .057, height * .07) * options.strength;
    const strip = Math.max(2, Math.round(width / 390));
    for (let x = 0; x < sw; x += strip) {
      const normalized = (x - sw / 2) / width;
      let displacement = Math.sin(normalized * 7.7 + phase) * amplitude
        + Math.sin(normalized * 13.1 - phase * .54) * amplitude * .27;
      const focus = normalized - (pointer.x - .5) * .7;
      displacement += Math.sin(focus * 8 + phase * .4) * amplitude * .44 * Math.exp(-focus * focus * 4);
      let stretch = 1 + Math.cos(normalized * 5 + phase * .7) * .1 * options.strength;
      for (const wave of waves) {
        const distance = Math.abs(normalized - (wave.x - .5));
        const t = distance * 9 - wave.age * 6;
        const decay = Math.exp(-wave.age * 1.55 - distance * 1.3);
        displacement += Math.sin(t) * amplitude * 1.25 * decay;
        stretch += Math.cos(t) * .075 * decay;
      }
      const shear = (pointer.y - .5) * amplitude * Math.cos(normalized * 4);
      warp.drawImage(source, x, 0, strip, sh, x, displacement + shear + sh * (1 - stretch) / 2, strip, sh * stretch);
    }
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-.095);
    ctx.drawImage(warped, -sw / 2, -sh / 2);
    ctx.restore();
    // Thin registration marks frame the typographic print.
    ctx.strokeStyle = 'rgba(16,20,11,.65)';
    ctx.lineWidth = 1;
    const inset = Math.max(15, Math.min(width, height) * .032);
    const arm = 15;
    ctx.beginPath();
    for (const [x,y,sx,sy] of [[inset,inset,1,1],[width-inset,inset,-1,1],[inset,height-inset,1,-1],[width-inset,height-inset,-1,-1]]) {
      ctx.moveTo(x, y + sy * arm);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * arm, y);
    }
    ctx.stroke();
  }
  function request() {
    if (!raf && !document.hidden && !reduce.matches && !disposed) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    const dt = previous ? Math.min((now - previous) / 1000, .05) : .016;
    previous = now;
    phase += dt * .65 * options.speed;
    pointer.x += (pointer.targetX - pointer.x) * .09;
    pointer.y += (pointer.targetY - pointer.y) * .09;
    for (const wave of waves) wave.age += dt * options.speed;
    while (waves.length && waves[0].age > 3.5) waves.shift();
    draw();
    request();
  }
  root.addEventListener('pointermove', event => {
    pointer.targetX = clamp(event.clientX / width, 0, 1);
    pointer.targetY = clamp(event.clientY / height, 0, 1);
    if (event.buttons && performance.now() - lastMove > 140) {
      lastMove = performance.now();
      addWave(pointer.targetX, pointer.targetY);
    }
    if (reduce.matches) draw();
  });
  root.addEventListener('pointerdown', event => {
    root.setPointerCapture(event.pointerId);
    addWave(event.clientX / width, event.clientY / height);
  });
  root.addEventListener('pointerleave', () => {
    pointer.targetX = pointer.targetY = .5;
  });
  root.addEventListener('keydown', event => {
    if ([' ', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) addWave(event.key === 'ArrowLeft' ? .25 : event.key === 'ArrowRight' ? .75 : .5, .5);
    }
  });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else request();
  });
  reduce.addEventListener('change', () => {
    previous = 0;
    if (reduce.matches) { cancelAnimationFrame(raf); raf = 0; draw(); }
    else request();
  });
  window.effect = Object.freeze({
    play() { addWave(.5, .5); },
    setOptions(values = {}) {
      for (const [key, min, max] of [['strength', .2, 2], ['speed', .5, 2]]) {
        if (Number.isFinite(values[key])) options[key] = clamp(values[key], min, max);
      }
      draw();
      request();
    },
    destroy() { disposed = true; cancelAnimationFrame(raf); raf = 0; }
  });
  resize();
})();
