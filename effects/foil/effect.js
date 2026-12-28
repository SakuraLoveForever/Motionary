/* Original engraved geometry and procedural holographic material. */
(() => {
  'use strict';
  const main = document.querySelector('main');
  const card = document.querySelector('.card');
  const engraving = document.querySelector('#engraving');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const options = { strength: 1, speed: 1 };
  const position = { x: -.4, y: -.24, tx: -.4, ty: -.24 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let raf = 0, last = 0, phase = .9, engaged = false, playing = 0, disposed = false;
  // Concentric superformula curves form an original optical engraving.
  let marks = '';
  for (let ring = 0; ring < 28; ring++) {
    const points = [];
    for (let j = 0; j <= 320; j++) {
      const a = j / 320 * Math.PI * 2;
      const petal = Math.pow(Math.abs(Math.cos(a * 2)), .6);
      const radius = (20 + ring * 4.45) * (.74 + petal * .26);
      const twist = a + ring * .019;
      points.push((200 + Math.cos(twist) * radius).toFixed(2) + ',' + (200 + Math.sin(twist) * radius).toFixed(2));
    }
    marks += '<polyline points="' + points.join(' ') + '" stroke="url(#line)" stroke-width="' + (ring % 4 ? '.8' : '1.2') + '" opacity="' + (ring % 4 ? '.82' : '.96') + '"/>';
  }
  engraving.innerHTML = marks;
  function paint() {
    const x = position.x * options.strength, y = position.y * options.strength;
    card.style.setProperty('--rx', (6 - y * 14).toFixed(3) + 'deg');
    card.style.setProperty('--ry', (x * 22).toFixed(3) + 'deg');
    card.style.setProperty('--rz', (-9 + x * 3).toFixed(3) + 'deg');
    card.style.setProperty('--mx', (50 + x * 26).toFixed(3) + '%');
    card.style.setProperty('--my', (42 + y * 27).toFixed(3) + '%');
    card.style.setProperty('--hue', (x * 17 + y * 11).toFixed(3) + 'deg');
  }
  function request() {
    if (!raf && !document.hidden && !disposed && !reduced.matches) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : .016;
    last = now;
    phase += dt * options.speed;
    if (!engaged) {
      position.tx = -.35 + Math.sin(phase * .55) * .13;
      position.ty = -.24 + Math.cos(phase * .43) * .12;
    }
    if (playing > 0) {
      playing = Math.max(0, playing - dt * options.speed);
      const u = 1 - playing / 1.6;
      position.tx = Math.sin(u * Math.PI * 2) * .82 - .2;
      position.ty = -Math.cos(u * Math.PI * 2) * .58;
    }
    const blend = 1 - Math.exp(-dt * 7);
    position.x += (position.tx - position.x) * blend;
    position.y += (position.ty - position.y) * blend;
    paint();
    request();
  }
  function point(x, y) {
    engaged = true;
    position.tx = clamp(x / innerWidth * 2 - 1, -1, 1);
    position.ty = clamp(y / innerHeight * 2 - 1, -1, 1);
    if (reduced.matches) {
      position.x = position.tx;
      position.y = position.ty;
      paint();
    } else request();
  }
  function play() {
    if (reduced.matches) {
      position.x = -position.x;
      position.y = -position.y;
      position.tx = position.x;
      position.ty = position.y;
      paint();
    } else { playing = 1.6; request(); }
  }
  main.addEventListener('pointermove', event => point(event.clientX, event.clientY));
  main.addEventListener('pointerdown', event => {
    main.setPointerCapture(event.pointerId);
    point(event.clientX, event.clientY);
  });
  main.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') engaged = false;
    else play();
  });
  main.addEventListener('pointerleave', () => { engaged = false; request(); });
  main.addEventListener('pointercancel', () => { engaged = false; request(); });
  main.addEventListener('keydown', event => {
    if ([' ', 'Enter'].includes(event.key)) {
      event.preventDefault();
      if (!event.repeat) play();
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      engaged = true;
      if (event.key === 'ArrowLeft') position.tx = clamp(position.tx - .18, -1, 1);
      if (event.key === 'ArrowRight') position.tx = clamp(position.tx + .18, -1, 1);
      if (event.key === 'ArrowUp') position.ty = clamp(position.ty - .18, -1, 1);
      if (event.key === 'ArrowDown') position.ty = clamp(position.ty + .18, -1, 1);
      if (reduced.matches) { position.x = position.tx; position.y = position.ty; paint(); }
      else request();
    }
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else request();
  });
  reduced.addEventListener('change', () => {
    last = 0;
    if (reduced.matches) { cancelAnimationFrame(raf); raf = 0; paint(); }
    else request();
  });
  window.effect = Object.freeze({
    play,
    setOptions(values = {}) {
      for (const [key, min, max] of [['strength', .2, 2], ['speed', .5, 2]]) {
        if (Number.isFinite(values[key])) options[key] = clamp(values[key], min, max);
      }
      paint();
      request();
    },
    destroy() { disposed = true; cancelAnimationFrame(raf); raf = 0; }
  });
  paint();
  request();
})();
