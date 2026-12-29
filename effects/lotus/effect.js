/* Lotus Pond. All geometry, materials, lighting and motion are generated locally. */
(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const button = document.querySelector('button');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const {sin, cos, sqrt, pow, abs, min, max} = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  function randomStream(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
  }

  const options = {speed: 1, fireflies: 100, water: 1, glow: 1};
  const ranges = {speed: [.5, 2], fireflies: [0, 200], water: [0, 2], glow: [0, 2]};
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: false, depth: false});
  const size = {w: 0, h: 0, scale: 1};
  let target = location.hash !== '#day', phase = Number(target), time = 0;
  let previous = 0, frame = 0, drag = null, waterTime = 0;
  let droplet = target ? -10 : .49;
  const waves = new Float32Array(16);
  let ring = 0;
  function splash(x, y, strength = 1) {
    if (motion.matches) return;
    waves.set([x, y, time, strength], 4 * ring);
    ring = (ring + 1) % 4;
    requestDraw();
  }

  // Reusable textures for the pool. Origins are measured from the middle of the track.
  function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c.getContext('2d');
  }

  function lilyPads() {
    const ctx = surface(1920, 900);
    const random = randomStream(5103);
    ctx.scale(1.5, 1.5);
    ctx.translate(640, 300);
    function pad(x, y, r, a, aspect) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a); ctx.scale(r, r * aspect);
      const leaf = new Path2D();
      const width = .101 + random() * .115;
      const n = 18, step = (TAU - 2 * width) / n;
      const edge = t => 1 - .02 * cos((t - width) * TAU / step) + .035 * sin(t * 3) + .026 * cos(t * 5);
      leaf.moveTo(.05, 0);
      for (let j = 0; j <= n * 9; j++) {
        const t = width + j * step / 9, d = edge(t);
        leaf.lineTo(d * cos(t), d * sin(t));
      }
      leaf.closePath();
      const g = ctx.createRadialGradient(.03, .02, 0, 0, 0, 1.04);
      g.addColorStop(0, '#a5dc93'); g.addColorStop(.1, '#619b55');
      g.addColorStop(.44, '#327a47'); g.addColorStop(.88, '#174631');
      g.addColorStop(1, '#32674c');
      ctx.shadowColor = '#001d1fc9'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 9;
      ctx.fillStyle = g; ctx.fill(leaf);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#c0eda65a'; ctx.lineWidth = .011; ctx.stroke(leaf);
      ctx.clip(leaf);
      for (let j = 0; j < n; j++) {
        const t = width + j * step;
        ctx.save(); ctx.rotate(t);
        const line = ctx.createLinearGradient(0, 0, 0, .22);
        line.addColorStop(0, '#041f203c'); line.addColorStop(.46, '#00192629');
        line.addColorStop(1, '#c9e88212');
        ctx.fillStyle = line;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1.2, 0);
        ctx.lineTo(1.2, 1.2 * Math.tan(step)); ctx.fill();
        ctx.lineWidth = .007; ctx.strokeStyle = '#cff69025';
        for (let k = 0; k < 8; k++) {
          const l = k * .1 + .1;
          ctx.beginPath(); ctx.moveTo(l, 0); ctx.lineTo(l * 1.18, .2 * l); ctx.stroke();
        }
        ctx.strokeStyle = '#d8f6954d'; ctx.lineWidth = .014;
        ctx.beginPath(); ctx.moveTo(.012, 0); ctx.quadraticCurveTo(.56, -.018, edge(t), 0); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    pad(-439, -121, 78, -.32, .84);
    pad(-345, -165, 37, -1.96, .92);
    pad(-487, -32, 33, .75, .86);
    pad(-132, 194, 45, 1.88, .94);
    pad(-55, 205, 21, 1.22, .96);
    pad(68, -194, 30, -2, .88);
    pad(411, 130, 76, 2.48, .83);
    pad(474, 54, 36, 2.86, .81);
    return ctx.canvas;
  }

  // Cast the silhouettes of branches on the stone, at two different focal distances.
  function canopy() {
    const ctx = surface(1280, 900);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1280, 900);
    const random = randomStream(731);
    for (let layer = 0; layer < 2; layer++) {
      const ink = surface(1280, 900);
      ink.fillStyle = ink.strokeStyle = '#fff';
      ink.lineCap = 'round';
      function branch(x, y, a, l, depth) {
        const nx = x + l * cos(a), ny = y + l * sin(a);
        ink.beginPath(); ink.moveTo(x, y);
        ink.quadraticCurveTo(x + l * .44 * cos(a + .14), y + l * .44 * sin(a + .14), nx, ny);
        ink.lineWidth = l * .061; ink.stroke();
        if (depth) {
          branch(nx, ny, a - .2 - random() * .61, l * (.66 + random() * .22), depth - 1);
          branch(nx, ny, a + .18 + random() * .66, l * (.67 + random() * .23), depth - 1);
        }
        if (depth < 3) {
          for (let i = 0; i < 7; i++) {
            const b = a + (random() - .5) * 3.7;
            const h = 13 + random() * 30, px = nx + random() * h * cos(b), py = ny + random() * h * sin(b);
            ink.save(); ink.translate(px, py); ink.rotate(b);
            ink.beginPath(); ink.moveTo(0, 0); ink.quadraticCurveTo(.57 * h, -.64 * h, h, 0);
            ink.quadraticCurveTo(.6 * h, .56 * h, 0, 0); ink.fill(); ink.restore();
          }
        }
      }
      const offset = layer * 48;
      branch(-101, 157 + offset, .16, 132, 4);
      branch(-38, 817 + offset, -.72, 103, 4);
      branch(1340, 99 + offset, 2.78, 125, 4);
      branch(1405, 762 - offset, 3.88, 143, 4);
      ctx.globalAlpha = layer ? .51 : .77;
      ctx.filter = layer ? 'blur(5.3px)' : 'blur(16px)';
      ctx.drawImage(ink.canvas, 0, 0);
    }
    return ctx.canvas;
  }

  // A single indexed mesh holds the petal grids, stalks, pollen and seed head.
  function makeLotus() {
    const random = randomStream(8731), data = [], indices = [];
    function grid(cols, rows, vertex) {
      const first = data.length / 10;
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          vertex(i / cols, j / rows);
          if (i && j) {
            const k = first + j * (cols + 1) + i;
            indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
          }
        }
      }
    }
    [12, 11, 10, 9, 7].forEach((number, layer) => {
      for (let i = 0; i < number; i++) {
        const angle = (i / number + .016 + layer * .028) * TAU + (random() - .5) * .148;
        const length = .939 + random() * .105, width = .91 + random() * .146;
        const roll = random() * 2 - 1, curl = random();
        grid(16, 28, (x, y) => data.push(x * 2 - 1, y, layer, angle, length, width, 0, roll, curl, 0));
      }
    });

    function ellipsoid(kind, x, y, z, rx, ry, rz, n, shade = 1) {
      grid(n, max(4, n >> 1), (u, v) => {
        const a = u * TAU, b = (v - .5) * Math.PI;
        const nx = cos(b) * cos(a), ny = cos(b) * sin(a), nz = sin(b);
        data.push(x + rx * nx, y + ry * ny, z + rz * nz, nx / rx, ny / ry, nz / rz, kind, shade, u, v);
      });
    }
    ellipsoid(1, 0, 0, 101, 35, 35, 20, 44);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996323, r = 28.5 * sqrt(i / 22), z = 101 + 20 * sqrt(1 - r * r / 1225);
      ellipsoid(2, r * cos(a), r * sin(a), z, 3.8, 3.8, 4.05, 10, .78 + .25 * random());
    }
    for (let i = 0; i < 170; i++) {
      const a = i * 2.39996323, r = 40 + 28 * pow(i / 170, .77);
      const height = 133 - .46 * (r - 40) + random() * 21;
      const w = 2 + 1.4 * random();
      const shade = .74 + .3 * random();
      grid(5, 3, (u, v) => {
        const l = mix(27, r, v * (.54 + .46 * v));
        const dx = cos(TAU * u), dy = sin(TAU * u);
        data.push(l * cos(a) + 1.05 * dx, l * sin(a) + 1.05 * dy,
          mix(66, height, v), dx, dy, .01, 3, shade, u, v);
      });
      ellipsoid(4, r * cos(a), r * sin(a), height, w, w, w * 1.45, 7, shade);
    }
    return {vertices: new Float32Array(data), indices: new Uint16Array(indices)};
  }

  const lotusVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 coord;
    layout(location=1) in vec3 attr;
    layout(location=2) in vec4 info;
    uniform float phase;
    uniform bool lightView;
    out vec3 xyz, normal, shadowPos;
    out vec4 petal, part;

    // Two joints per petal. The wide outer whorl stands up first, then curls inward.
    vec3 petalPosition(float u, float t, float i) {
      float k = i * .25;
      float shift = info.y * .034;
      float lift = smoothstep(.07 + .185*k + shift, .66 + .126*k, phase);
      float curl = smoothstep(.365 + .122*k, .924 + .023*k + .84*shift, phase);
      float h = 1. - t;
      float profile = pow(max(.0001, sin(3.14159 * pow(t, 1.31))), .83);
      float edge = profile * (u*u * (22.+info.y*7.) + u*(10. + 12.*info.y));
      float radius = mix(326., 192., k) * attr.y;
      float flatR = mix(13. + 8.*h, radius, t);
      float flatZ = 2. + 81.*k + (14. + 26.*k)*t + edge
                  + (26.*info.z + 23.*k)*t*t*t - 66.*t*h + 23.*info.y*t;
      float cupR = mix(19., 222. - k * 97., t) + (38. - 19.*k) * sin(t * 3.14159);
      float cupZ = mix(8.+k*34., 169. + 19.*k + info.y*14., t*t) + .56*edge;
      float skirt = 1.-smoothstep(.0,.24,k);
      float foldedR = 18.*h*h*h + (279. - 137.*k)*3.*h*h*t + (224. - 82.*k)*3.*h*t*t
                    + (48. - k*13. + info.y*15.)*t*t*t;
      foldedR = mix(foldedR, 30.*h + (158. + 34.*info.z)*t + 58.*sin(3.1416*t), skirt) * attr.y - profile * (u*u*9.5 + u*(7.+info.z*5.));
      float foldedZ = (10. + k*42.)*h*h*h + (1. + 53.*k)*3.*h*h*t + (224. - k*24.)*3.*h*t*t
                    + (255. - k*24. + info.y*13.)*t*t*t + edge*.48;
      foldedZ = mix(foldedZ, 9. + (96.+info.y*50.)*t*t + info.y*15.*t, skirt);
      foldedZ -= (u*u*25. + 7.*u)*profile*t;
      foldedZ += (info.z-.48)*18.*t;
      float r = mix(mix(flatR, cupR*attr.y, lift), foldedR, curl);
      float z = mix(mix(flatZ, cupZ, lift), foldedZ, curl);
      float a = attr.x + shift*t + (info.z-.5)*.21*t*t + .061*lift + .23*curl;
      float width = mix(99., 76., k) * profile * attr.z * (1. + .108*curl - .406*curl*skirt);
      float bend = mix(.05, .64, lift) + .34*curl;
      float arc = u * bend * width / max(50., r);
      vec2 axis = vec2(cos(a+arc), sin(a+arc));
      vec2 xy = axis*r + vec2(-axis.y,axis.x)*u*width*(1. - bend);
      return vec3(xy, z);
    }
    void main() {
      part = info;
      if(info.x < .5) {
        float u = coord.x, t = coord.y, i = coord.z;
        xyz = petalPosition(u,t,i);
        if(!lightView) {
          vec3 along = petalPosition(u, min(1., t+.002), i)-petalPosition(u, max(0., t-.002), i);
          vec3 across = petalPosition(u+.002,t,i)-xyz;
          normal = normalize(cross(along,across));
          petal = vec4(u, t, i*.25, attr.x);
        }
      } else {
        xyz = coord; normal = normalize(attr);
        float closed = smoothstep(.38,1.,phase);
        xyz.xy *= 1.-.108*closed;
        xyz.z += closed * 27.;
        petal = vec4(0.);
      }
      vec3 sun = vec3((xyz.xy + vec2(.36,.54)*xyz.z)/430., -.0025*xyz.z);
      shadowPos = sun*.5+.5;
      vec3 eye = vec3(xyz.x, .935*xyz.y - .355*xyz.z + 29. + 15.*phase, -.355*xyz.y - .935*xyz.z);
      gl_Position = vec4(lightView ? sun : eye / vec3(380.,380.,520.), 1.);
    }`;

  const lotusFragment = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 xyz, normal, shadowPos;
    in vec4 petal, part;
    uniform float phase;
    uniform sampler2DShadow depths;
    uniform sampler2D noiseTex;
    out vec4 color;
    float sat(float x) { return clamp(x,0.,1.); }
    float shade(vec3 n) {
      float b = .004+.003*(1.-abs(n.z));
      vec3 p = vec3(shadowPos.xy, shadowPos.z-b);
      float v = 0.;
      for (int i=0;i<12;i++) {
        float a = float(i) * 2.39996;
        vec2 offset = vec2(cos(a),sin(a)) * (.0013 + .00069 * float(i));
        v += texture(depths, p + vec3(offset,0.));
      }
      return v/12.;
    }
    vec3 petalColor(vec3 n, float diffuse, float shadow, float spec) {
      float u = petal.x, t = petal.y, k = petal.z;
      float edge = pow(abs(u), 3.3);
      float ridge = exp(-32.*u*u);
      float s = t + .085*edge;
      float core = pow(k, 2.7) * (1.-smoothstep(.58,1.07,s));
      float line = u * (1. + .16*t) + .018*sin(11.*t + u*4. + petal.w);
      vec2 fibers = texture(noiseTex, vec2(line*.29+petal.w,t*.016)).rg-.5;
      float vein = .069 * fibers.x + .034 * fibers.y + .034*exp(-abs(u)*118.);
      float light = sat(.17 + .78*diffuse + .21*ridge + .22*spec);
      vec3 base = mix(vec3(.73,.055,.257),vec3(1.,.38,.61),.24+.73*t);
      base = mix(base, vec3(1.,.78,.81), (.37+.18*k)*ridge+.29*light);
      base = mix(base, vec3(1.,.93,.81), sat(1.22*core + .19*k*ridge));
      float pigment = smoothstep(.63-.028*(1.-k),1.063,s);
      base = mix(base,vec3(.98,.031,.324),.94*pigment);
      base += vec3(.065,.064,.085) * (ridge + .75*spec);
      base *= vec3(1.,.95,.97) * (.74+.26*light);
      base += vec3(.095,.077,.055)*light;
      // Transmitted daylight stays pink in the shade of the higher whorls.
      base *= mix(vec3(.568,.441,.512),vec3(1.),shadow);
      base += (1.-shadow) * vec3(.087,.045,.052);
      base += vec3(1.,.78,.88) * (vein + .19*pow(abs(u),18.));
      base += .055*pow(t,16.) * vec3(.95,.43,.55);
      base += vec3(.15,.12,.1)*max(0.,-n.y-.1)*smoothstep(.3,.99,t);
      base += vec3(.072,.073,.097)*exp(-78.*(u-.115)*(u-.115))*s;
      base *= vec3(1.,.94,1.)*(1.-.12*smoothstep(0.,182.,xyz.y)*(1.-k));

      float reach = length(vec2(xyz.x,xyz.y*.935-xyz.z*.355+63.));
      float lamp = 1.-smoothstep(19.,224.,reach);
      float warm = smoothstep(.45,.99,phase);
      float strength = (.47+.19*diffuse+.31*shadow) * (.49+.5*smoothstep(0.,130.,xyz.z));
      vec3 night = mix(vec3(.53,.084,.196),vec3(1.,.30,.41),strength);
      night = mix(night,vec3(1.,.53,.23),lamp*.88);
      night += vec3(.125,.117,.036)*lamp*lamp;
      night += (.036+.084*lamp) * shadow + vec3(.086,.06,.12)*ridge;
      night += vec3(.19,.15,.205) * pow(abs(u),10.) + vec3(.061,.102,.146)*pow(t,7.);
      night *= .41 + .59*smoothstep(8.,193.,xyz.z);
      night *= .68 + .32*smoothstep(.1,.57,shadow+lamp*.16);
      night += vein*.4;
      night += vec3(.082,.098,.075)*exp(-32.*(u-.25)*(u-.25))*lamp;
      night += (1.-smoothstep(.0,.22,k))*vec3(.135,.041,.061);
      night += vec3(.018,.005,.049)*smoothstep(.45,.83,t);
      night += vec3(.068,.025,.152)*abs(n.x)*.9;
      night -= vec3(.09,.050,.052)*pow(abs(u),3.)*(1.-lamp);
      night *= 1. - .16*smoothstep(.53,.93,t)*(1.-shadow);
      night += vec3(.113,.09,.1)*exp(-130.*(abs(u)-.92)*(abs(u)-.92))*smoothstep(.4,1.,t);
      vec3 result = mix(base,night,warm);

      // Small beads of dew: a bent highlight, dark contact rim and lower glint.
      vec2 cell = vec2((u+.06)*2.65, t*5.4) + petal.w;
      vec4 rnd = texture(noiseTex,(floor(cell)+.5+floor(petal.w*196.))/256.);
      vec2 d = (fract(cell)-.5 + .57*(rnd.xy-.5)) * vec2(1.28,1.);
      d /= .038+.139*rnd.z*rnd.z;
      float l = length(d);
      if (rnd.w>.61 && t>.48 && k<.8 && l<1.45 && abs(u)<.9) {
        float f = 1.-smoothstep(.22,.58,phase);
        float shine = exp(-38.*dot(d+vec2(.25,.42),d+vec2(.25,.42))) + .65*exp(-38.*pow(abs(l-.82),2.))*sat(d.y+.1);
        result += f * (vec3(.118,.143,.153)*(1.-smoothstep(.87,1.,l)) + shine -
             .18 * smoothstep(.76,1.,l)*(1.-smoothstep(1.,1.32,l)));
      }
      return result;
    }
    void main() {
      vec3 n = normalize(normal);
      vec3 view = vec3(0.,.355,.935), sun = normalize(vec3(-.36,-.54,1.));
      if (dot(n,view)<0.) n = -n;
      float diffuse = max(0.,dot(n,sun));
      float spec = pow(max(dot(n,normalize(sun+view)),0.),12.);
      float visibility = shade(n);
      vec3 col;
      if (part.x<.5) {
        col = petalColor(n,diffuse,visibility,spec);
      } else {
        vec3 gold = vec3(.99,.71,.061);
        if (part.x<1.5) gold = vec3(1.,.851,.146);
        else if (part.x<2.5) gold = vec3(.86,.468,.043);
        else if (part.x<3.5) gold = vec3(1.,.793,.29);
        else gold = vec3(1.,.62,.052);
        col = gold * (.48+.62*diffuse)*part.y + spec*.32;
        col *= .70+.30*visibility;
        col += vec3(.14,.088,.0);
        col += smoothstep(.3,.78,phase) * vec3(.57,.36,.018);
      }
      color = vec4(col,1.);
    }`;

  const sceneVertex = `#version 300 es
    precision highp float;
    uniform vec2 viewSize;
    out vec2 pixel;
    void main() {
      vec2 corner = vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
      pixel = corner * vec2(.5,-.5)*viewSize;
      gl_Position = vec4(corner,0.,1.);
    }`;
  const sceneFragment = `#version 300 es
    precision highp float;
    in vec2 pixel;
    out vec4 color;
    uniform sampler2D noiseTex, leaves, branches, bloom;
    uniform vec4 waves[4];
    uniform float phase, time, waterTime, dropAge, glow;
    uniform vec2 center;
    uniform float zoom, angle;
    float sat(float v) { return clamp(v,0.,1.); }
    float bell(float v) { return exp(-v*v); }
    float distanceToPond(vec2 p) { return length(vec2(max(abs(p.x)-329.,0.),p.y))-255.; }
    float noise(vec2 v) { return texture(noiseTex,(v+.5)/256.).r-.5; }
    vec2 field(vec2 v) { return texture(noiseTex,(v+.5)/256.).gb-.5; }
    mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float fbm(vec2 p) {
      float v = 0., w = .66;
      for(int i=0;i<5;i++){
        v += w * noise(p);
        p = mat2(1.63,1.24,-1.24,1.63)*p + 5.;
        w *= .53;
      }
      return v;
    }
    vec3 stone(vec2 p, float night, float edge) {
      vec2 a = p / vec2(2060.,1450.);
      vec2 shift = vec2(9.*sin(time*.39),6.*cos(time*.6));
      vec2 uv = (pixel + shift)/vec2(2050.,1440.);
      uv.x += .21*smoothstep(.39,1.16,abs(uv.y))*sin(uv.y*5.);
      float shade = texture(branches,uv+.5).r;
      float vignette = exp(-dot(a,a)*6.2);
      vec3 day = mix(vec3(.876,.843,.738),vec3(1.,.985,.894),vignette);
      day -= shade * vec3(.265,.213,.149) * (.57+.51*(1.-vignette));
      vec3 blue = mix(vec3(.03,.063,.107),vec3(.128,.246,.366),vignette*(.54+.46*vignette));
      blue *= 1.-.24*shade;
      float dusk = 4.*night*(1.-night);
      float across = smoothstep(-755.,770.,p.x+.3*p.y);
      vec3 col = mix(day,blue,sat(night + dusk*(.52 - across)*.39));
      col += vec3(.22,.047,.053) * dusk * across;
      col -= .046*shade*dusk;
      float rim = bell((edge+5.+p.y*.046)/14.);
      col += (rim*.15 + .023*bell(edge/50.)) * (1.-.81*night);
      col -= vec3(.103,.092,.078)*bell((edge-7.+p.y*(-.03))/8.)*sat(p.y*.006+.45);
      return col;
    }
    vec3 brass(vec2 p,float edge,float night) {
      float gleam = .5 + .5*sin(.011*p.x+.004*p.y);
      float f = .58+.26*gleam+.39*bell((p.x-420.)/108.)-.19*p.y/240.;
      vec3 gold = mix(vec3(.61,.32,.125),vec3(1.,.874,.498),sat(f));
      gold += vec3(.22,.26,.38)*bell((p.x+533.)/37.);
      gold = mix(gold, gold*vec3(.455,.495,.59) + vec3(.42)*bell((p.x-569.)/80.),night);
      gold *= 1.-.45*bell((edge+1.)/1.3);
      gold += vec3(.35, .31,.26)*bell((edge+3.65)/1.15);
      gold *= 1.-.58*smoothstep(4.8,7.,-edge);
      return gold;
    }
    // The ripple profile displaces both the caustics and their reflections.
    vec3 ripple(vec2 d, float age, float speed, float wavelength) {
      float r = length(d);
      float x = r-age*speed + age*7.*noise(d*.038+age*.3);
      float env = bell((x+10.)/33.)*smoothstep(0.,.053,age)*(1.-smoothstep(.09,1.14,age));
      float a = x/wavelength;
      return vec3(d/max(1.,r)*sin(a),cos(a)*(.7+.19*sin(atan(d.y,d.x)*3.))+.18)*env;
    }
    vec3 water(vec2 p, float night, float edge) {
      float t = waterTime;
      vec3 wave = vec3(0.);
      for (int i=0;i<4;i++) {
        vec4 drop = waves[i];
        float age = time-drop.z;
        if (age>0. && age<1.6) {
          if (drop.w>0.) wave += ripple(p-drop.xy,age,402.,3.75)*drop.w;
          if (drop.w<0.) wave -= ripple(p-drop.xy,age,348.,5.25)*drop.w;
        }
      }
      if (dropAge>.45 && dropAge<1.65) {
        wave += ripple(p-vec2(-144.,65.),dropAge-.45,407.,3.91);
      }
      float travel = 4.*phase*(1.-phase);
      vec2 wake = p - center/zoom;
      float r = length(wake);
      float swell = sin(r*.09-t*4.)*bell((r-249.)/155.)*travel;
      wave += vec3(wake/max(1.,r)*.225,.18)*swell;
      vec2 q = p + wave.xy * 19.;
      vec2 f = field(q*.0048 + vec2(t*.041,t*.06));
      vec2 v = field(q*.012 + f*.98 + vec2(-t*.12,t*.12));
      vec2 g = field(q*.039 + v*1.2 - t*.28);
      vec2 h = field(q*.086+g*.85 + v + t*.336);
      vec2 n = f*.5+v*.81+g*.51+h*.24;
      vec2 warp = q + n*36. + 11.*field(q*.15 + n*.89 + t*.26);
      float light = fbm(warp*.006 + vec2(t*.055,0.));
      float mote = noise(warp*.014 - t*.19);
      float path = fbm(warp*vec2(.008,.024) + vec2(t*.21,-t*.124));
      float band = bell((path+.03)*10.);
      float filigree = fbm(q*.018 + (n+v)*.64+t*.067);
      float glint = bell((filigree-.08)*31.)*smoothstep(-.31,.27,-light);
      float caustic = bell((light+.11)*17.)*.39 + .26*bell((mote+.17)*15.) + .65*glint;
      float sun = bell((warp.x+272.-48.*n.x)/86.);
      float sunLight = sun*(.49 + .39*n.y + 1.33*band + .34*caustic);
      float depth = .53 - .28*cos(p.x*.008 + p.y*.003) + p.y*.00072;
      float shallows = sat(depth + .56*light + .21*path + .09*n.x);
      vec3 daylight = mix(vec3(.042,.201,.196),vec3(.202,.641,.638),shallows);
      daylight += vec3(.13,.159,.166)*light + vec3(.164,.166,.149)*caustic*(.42+shallows);
      daylight += vec3(.52,.42,.31)*sunLight*.46;
      daylight += vec3(.061,.112,.09)*band*(.36+shallows*.53) + vec3(.032,.068,.071)*filigree;
      daylight += vec3(.128,.124,.099)*n.y;
      vec3 midnight = mix(vec3(.018,.047,.092),vec3(.066,.144,.244),.56+.36*light+.15*n.x);
      midnight += vec3(.106,.172,.279)*(light+.51*path+.26*caustic+.17*band);
      vec2 moon = q - vec2(284.,-35.);
      vec2 wrinkles = field(vec2(q.x*.017,q.y*.139)+v*.8+t*.32);
      moon += vec2(14.,5.)*(wrinkles*1.34+n*.56+h*.74) + vec2(2.95,0.)*sin(moon.y*.5+n.x*1.7+t*1.45);
      float disc = length(moon);
      float pool = bell(moon.x/143.);
      float sheen = pool*(.30+1.19*band+path*.35+.16*caustic);
      midnight += vec3(.122,.255,.407)*sheen*(.1+1.26*smoothstep(-86.,163.,moon.y));
      midnight += vec3(.104,.205,.38)*bell(disc/128.);
      vec3 luna = vec3(.768,.921,1.) + vec3(.266,.152,.049)*(light -.16 + n.y*.53 + path*.39 + fbm(moon*.125+h*1.6)*.98);
      midnight = mix(midnight,luna,(1.-smoothstep(93.,99.,disc))*.98);
      vec3 col = mix(daylight,midnight,night);
      col += (wave.z*.304 + wave.x*.124) * mix(vec3(1.),vec3(.56,.73,1.),night);
      col *= 1.-.64*exp(.032*min(0.,edge+9.));
      col += vec3(.53,.61,.57)*bell((edge+19.+n.x*1.4)/1.55)*(.52-.32*night);
      col += vec3(.33,.38,.41)*bell((edge+11.)/1.5)*.6;

      vec2 drift = vec2(sin(t*1.3+p.x*.008),cos(t*1.65+p.x*.018))*3.;
      vec4 pad = texture(leaves,.5+(p + drift + wave.xy*4.)/vec2(1280.,600.));
      vec3 leaf = mix(pad.rgb,pad.rgb*vec3(.185,.465,.66)+vec3(.002,.034,.081),night);
      col = mix(col,leaf,pad.a*.884);
      col += vec3(.12,.15,.067)*pad.a*fbm(p*.116)*(1.-.74*night);
      col += pad.a*wave.z*.042;

      vec2 ref = (p*zoom-center-vec2(0.,106.)) * vec2(1.,1.17) + 8.*n;
      vec4 reflected = textureLod(bloom,clamp(ref/760.+.5,0.,1.),2.65);
      col = col*(1.-.33*reflected.a)+reflected.rgb*vec3(.138,.128,.146);
      return col;
    }
    vec3 dew(vec3 base) {
      for(int i=0;i<3;i++) {
        float k = float(i);
        float f = (dropAge - k*.061)/.45;
        if (f>0. && f<1.) {
          vec2 path = vec2(mix(37.,-144.+6.*k,f),mix(87.,85.,f)-(46.+k*14.)*4.*f*(1.-f));
          float radius = (14.-k*4.)*smoothstep(0.,.18,f)*(1.-smoothstep(.89,1.,f));
          vec2 d = (pixel-path)/max(.01,radius);
          float r = length(d);
          float spec = bell(length(d-vec2(-.31,-.51))*5.);
          vec3 liquid = mix(vec3(.37,.78,.8),vec3(.08,.44,.47),smoothstep(-.45,.25,d.y));
          liquid += .38*bell((r-.79)*6.)+.82*spec+.32*bell((d.y-.47)*6.);
          base = mix(base,liquid,(1.-smoothstep(.89,1.06,r))*.88);
        }
      }
      return base;
    }
    void main() {
      vec2 p = (pixel - vec2(0.,20.))/zoom;
      float night = smoothstep(.135,.84,phase);
      float d = distanceToPond(p);
      float aa = max(.62,fwidth(d)*.57);
      vec3 col = vec3(0.);
      if (d>-aa) col = stone(p,night,d);
      if (d<aa && d>-7.-aa) col = mix(col,brass(p,d,night),1.-smoothstep(-aa,aa,d));
      if (d<-7.+aa) col = mix(col,water(p,night,d),1.-smoothstep(-7.-aa,-7.+aa,d));
      vec2 pos = pixel - center;
      vec2 uv = rot(-angle)*pos/760.+.5;
      if(max(abs(pos.x),abs(pos.y))<410.) {
        vec2 sh = rot(-angle)*(pos-vec2(20.,37.))/760.+.5;
        float occlusion = textureLod(bloom,sh,5.18).a;
        col *= 1.-occlusion*mix(.45,.47,night);
        vec4 petal = texture(bloom,uv);
        col = col*(1.-petal.a)+petal.rgb;
        vec2 offset = pos + vec2(0.,35.);
        float lum = length(offset);
        col += vec3(.158,.068,.018)*bell(lum/176.)*night*glow;
        col += vec3(.265,.216,.036)*bell(lum/58.)*night*glow;
      }
      if (dropAge>0. && dropAge<.59 && abs(pixel.x)<180. && abs(pixel.y)<118.) col = dew(col);
      float dust = texture(noiseTex,gl_FragCoord.xy/256.).a-.5;
      color = vec4(col+.012*dust,1.);
    }`;

  function program(vertex, fragment) {
    const obj = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(obj,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(obj);
    if (!gl.getProgramParameter(obj,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(obj));
    const u = {};
    for (let i=0; i<gl.getProgramParameter(obj,gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(obj,i).name;
      u[name.replace('[0]','')] = gl.getUniformLocation(obj,name);
    }
    return {use: () => gl.useProgram(obj), u};
  }

  function texture(unit, w, h, source, depth = false, repeat = false) {
    const tex = gl.createTexture(), target = gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(target,tex);
    const param = (key, value) => gl.texParameteri(target,key,value);
    param(gl.TEXTURE_MIN_FILTER, gl.LINEAR); param(gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    param(gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    param(gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (depth) {
      gl.texImage2D(target,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      param(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      param(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
    } else {
      gl.texImage2D(target,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
    }
    return tex;
  }

  function renderer() {
    const shadow = program(lotusVertex, '#version 300 es\nprecision highp float; void main() {}');
    const flower = program(lotusVertex,lotusFragment);
    const scene = program(sceneVertex,sceneFragment);
    const seed = randomStream(1917);
    texture(0,256,256,Uint8Array.from({length: 256*256*4}, () => seed()*256),false,true);
    texture(1,1920,900,lilyPads());
    texture(2,1280,900,canopy());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);
    const units = {noiseTex:0, leaves:1, branches:2, depths:3, bloom:4};
    for (const p of [flower, scene]) {
      p.use();
      for (const [key, unit] of Object.entries(units)) if (p.u[key]) gl.uniform1i(p.u[key],unit);
    }
    const {vertices, indices} = makeLotus();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    for (const [loc, count, offset] of [[0,3,0],[1,3,3],[2,4,6]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,count,gl.FLOAT,false,40,offset*4);
    }
    gl.bindVertexArray(null);

    const resolution = 1024;
    const map = gl.createFramebuffer(), layer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,map);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,
      texture(3,resolution,resolution,null,true),0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,
      texture(4,resolution,resolution,null),0);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const depthBuffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,resolution,resolution);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const sparks = particles();
    let lastPhase = -1;
    function renderLotus() {
      // The resting flower floats as a whole. Rebuild the two projections only during folding.
      if (lastPhase===phase) return;
      lastPhase = phase;
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao);
      gl.viewport(0,0,resolution,resolution);
      for (const [p, target] of [[shadow,map],[flower,layer]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        p.use();
        gl.uniform1f(p.u.phase,phase);
        gl.uniform1i(p.u.lightView,p===shadow ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, indices.length,gl.UNSIGNED_SHORT,0);
      }
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE4);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    return (x,y,zoom,angle) => {
      renderLotus();
      gl.viewport(0,0,canvas.width,canvas.height);
      scene.use();
      const {u} = scene;
      gl.uniform2f(u.viewSize,size.w,size.h);
      gl.uniform1f(u.time,time);
      gl.uniform1f(u.phase,phase);
      gl.uniform1f(u.zoom,zoom);
      gl.uniform1f(u.angle,angle);
      gl.uniform1f(u.waterTime,waterTime);
      gl.uniform1f(u.dropAge,motion.matches ? -10 : time-droplet);
      gl.uniform1f(u.glow,options.glow);
      gl.uniform2f(u.center,x,y);
      gl.uniform4fv(u.waves,waves);
      gl.drawArrays(gl.TRIANGLES,0,3);
      sparks(x,y);
    };
  }

  // Each mote winds around the flower, then settles on its own slowly moving path.
  function particles() {
    const spark = program(`#version 300 es
      precision highp float;
      layout(location=0) in vec4 point;
      layout(location=1) in vec4 style;
      uniform vec2 viewSize;
      out vec2 pos;
      out vec4 tint;
      out float blur;
      void main() {
        vec2 vertex = vec2((gl_VertexID==0||gl_VertexID==2) ? -1.:1.,gl_VertexID<2 ? -1.:1.);
        vec2 axis = vec2(cos(style.x),sin(style.x));
        pos = vertex*9.;
        vec2 offset = axis*pos.x*point.w + vec2(-axis.y,axis.x)*pos.y*point.z;
        gl_Position = vec4((point.xy+offset)*vec2(2.,-2.)/viewSize,0.,1.);
        tint = vec4(mix(vec3(1.,.48,.125),vec3(1.,.99,.454),style.y),style.z);
        blur = style.w;
      }`,`#version 300 es
      precision highp float;
      in vec2 pos;
      in vec4 tint;
      in float blur;
      uniform float glow;
      out vec4 color;
      void main() {
        float r = dot(pos,pos);
        vec3 body = mix(tint.rgb,vec3(1.,.98,.78),.35);
        vec3 value = body*exp(-r*(1.45-blur)) + glow*tint.rgb*(.196*exp(-.215*r)+.100*exp(-.049*r));
        color = vec4(value*tint.a,1.);
      }`);
    const random = randomStream(9992), all = [];
    for (let i=0; i<2000; i++) {
      all.push({
        u:random()-.5, v:random()-.5, phase:TAU*random(), speed:.4+.86*random(),
        radius:random(), depth:random(), a:random(), heat:random(), size:random(),
      });
    }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    const data = new Float32Array(all.length*8);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
      gl.vertexAttribDivisor(i,1);
    }
    gl.bindVertexArray(null);

    return (cx,cy) => {
      const twirl = smooth(.12,.63,phase)*(1-smooth(.675,1,phase));
      const drift = smooth(.47,1,phase);
      const dusk = smooth(.33,.85,phase);
      const count = Math.round(options.fireflies*10);
      let used = 0;
      for (let i=0;i<count;i++) {
        const p = all[i];
        const isFly = i%9===0, isDust = !isFly && i%8===1;
        if (!isFly && !isDust && twirl<.005) continue;
        const t = time*p.speed+p.phase;
        const pulse = .5+.5*sin(t*2.4+4*sin(t*.48));
        const ambient = .009+.033*pulse;
        const landX = p.u*(size.w+105) + 23*cos(t*.65) + 14*sin(t*1.4);
        const landY = p.v*(size.h+94) + 22*sin(t*.87) + 18*cos(t*1.28);
        const dx = landX - cx, dy = landY - cy;
        const spiral = isFly ? drift : smooth(.59,1.08,phase);
        const speed = 6.9+p.speed*2.1;
        const orbit = Math.atan2(dy,dx) + (1-spiral)*((phase-.94)*speed + sin(t)*.20);
        const shell = (isFly ? 126 : 53) + 152*p.radius + (isFly ? 69 : 238)*p.a*twirl;
        const radius = mix(shell,sqrt(dx*dx+dy*dy),spiral);
        let x = cx+cos(orbit)*radius, y = cy+sin(orbit)*radius;
        let alpha, w, h, blur = 0;
        if (isFly) {
          blur = p.depth>.82 ? 1.19 : .12;
          w = (1.55+p.size*4.03)*(1-.36*twirl)*(blur>1 ? 1.51 : 1);
          h = w*(1+.85*twirl);
          alpha = (dusk*1.17+twirl*.45)*(.22+.78*pulse)*(blur>1 ? .27 : 1.);
        } else if (isDust) {
          x = landX; y = landY;
          alpha = ambient*(2.6+.9*dusk);
          w = h = 1.05 + p.size*2.16;
        } else {
          w = .51 + p.size*p.size*1.28;
          h = w*(1.8+2.17*twirl);
          alpha = twirl*(.24+.82*pulse)*(.21+.63*p.depth) * (1-smooth(205,520,radius)*.63);
        }
        if(alpha<.009 || abs(x)>size.w*.5+48 || abs(y)>size.h*.5+48) continue;
        const j = used*8;
        data[j]=x; data[j+1]=y; data[j+2]=w; data[j+3]=h;
        data[j+4]=orbit+Math.PI*.5; data[j+5]=p.heat; data[j+6]=alpha; data[j+7]=blur;
        used++;
      }
      if(!used) return;
      spark.use();
      gl.uniform2f(spark.u.viewSize,size.w,size.h);
      gl.uniform1f(spark.u.glow,options.glow);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,used*8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,used);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    };
  }

  // A lighter 2D rendering path for browsers where WebGL 2 is disabled.
  function fallback() {
    const ctx = canvas.getContext('2d',{alpha:false});
    const pads = lilyPads(), shade = canopy();
    const random = randomStream(8935);
    const surfaceLight = surface(1180,520);
    for (let i=0;i<1600;i++) {
      const x = random()*1180, y = random()*520, len = 5 + random()*42;
      surfaceLight.strokeStyle = i%3 ? '#c0fff530' : '#001c3b24';
      surfaceLight.lineWidth = 1 + random()*3;
      surfaceLight.beginPath(); surfaceLight.moveTo(x,y);
      surfaceLight.quadraticCurveTo(x+len*.52,y+random()*23-11,x+len,y+random()*14-7);
      surfaceLight.stroke();
    }
    const fireflies = Array.from({length:200},()=>[random()-.5,random()-.5,random()*TAU,random()]);
    function gradient(x,y,r,colors) {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
      return g;
    }
    function spot(x,y,r,color) {
      ctx.fillStyle=color;
      ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
    }
    const rose = surface(800,800);
    function flower(night) {
      rose.setTransform(1,0,0,1,400,400);
      rose.clearRect(-400,-400,800,800);
      rose.scale(1,.935);
      const bud = smooth(.57,1,night);
      for (let row=0;row<5;row++) {
        const count=12-row, k=row*.25;
        const close=smooth(.08+.14*k,.83+.16*k,phase);
        const reach=mix(320-143*k,174-52*k,close);
        for(let j=0;j<count;j++){
          const a=(j/count+row*.037)*TAU;
          const r=reach*(1+.046*sin(j*4+row));
          const point=r*(1-bud*.25);
          rose.save();
          rose.rotate(a);
          const g = rose.createLinearGradient(0,0,0,-r);
          g.addColorStop(0,'#ffce77');
          g.addColorStop(.38,k>.6?'#fff2cc':'#8a233f');
          g.addColorStop(.74,night>.6?'#ff8555':k>.6?'#ffd8dc':'#ff88ac');
          g.addColorStop(1,night>.6?'#e94d67':'#ed1e66');
          rose.beginPath(); rose.moveTo(0,0);
          const w = (116-31*k)*(1-.34*close);
          rose.bezierCurveTo(-.59*w,-r*.35,-w,-r*(.69+.52*bud),0,-point);
          rose.bezierCurveTo(w,-r*(.71+.52*bud),.89*w,-r*.36,0,0);
          rose.shadowColor='#640c37a8'; rose.shadowBlur=15;
          rose.fillStyle=g; rose.fill();
          rose.restore();
        }
      }
      rose.translate(0,-39*bud); rose.scale(1-.23*bud,1-.23*bud);
      const seed = randomStream(753);
      for(let i=0;i<144;i++){
        const a=TAU*seed(),r=25+seed()*40;
        rose.fillStyle=i%2?'#c7781b':'#ffd856';
        rose.beginPath(); rose.arc(r*cos(a),r*sin(a),3.1,0,TAU); rose.fill();
      }
      rose.fillStyle='#fcca29'; rose.beginPath(); rose.arc(0,0,32,0,TAU); rose.fill();
      for(let i=0;i<19;i++){
        const a=2.4*i,r=sqrt(i)*6.2;
        rose.fillStyle='#aa5612'; rose.beginPath(); rose.arc(r*cos(a),r*sin(a),3.2,0,TAU); rose.fill();
      }
    }
    let last=-1;
    return (x,y,zoom,angle)=>{
      const n=smooth(.08,.92,phase);
      ctx.setTransform(canvas.width/size.w,0,0,canvas.height/size.h,canvas.width*.5,canvas.height*.5);
      ctx.fillStyle=gradient(0,0,1200,['#fffceb','#e2d8bc']);
      ctx.fillRect(-size.w/2,-size.h/2,size.w,size.h);
      ctx.globalCompositeOperation='multiply'; ctx.globalAlpha=.105;
      ctx.drawImage(shade,-size.w/2,-size.h/2,size.w,size.h);
      ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=n;
      ctx.fillStyle=gradient(0,0,1100,['#244564','#071426']);
      ctx.fillRect(-size.w/2,-size.h/2,size.w,size.h); ctx.globalAlpha=1;
      ctx.save(); ctx.translate(0,20); ctx.scale(zoom,zoom);
      ctx.beginPath(); ctx.roundRect(-581,-252,1162,504,252);
      ctx.fillStyle=gradient(-270,-60,647,['#afe5cf','#298b8d','#0c3941']); ctx.fill();
      ctx.lineWidth=8; ctx.strokeStyle='#bc995d'; ctx.stroke(); ctx.clip();
      ctx.globalAlpha=n; ctx.fillStyle=gradient(270,-40,455,['#477abb','#0c233c','#071324']);
      ctx.fillRect(-585,-260,1170,520); spot(281,-33,95,'#cbf1ff');
      ctx.globalAlpha=.64;
      for(let i=0;i<260;i++){
        const t=waterTime, y=2*i;
        const off=9*sin(i*.126+t)+5*cos(.079*i-t*1.27);
        ctx.drawImage(surfaceLight.canvas,0,y,1180,2,-598+off,y-260,1196,2);
      }
      ctx.globalAlpha=.48;
      for(let i=0;i<65;i++){
        const x=mix(-266,281,n)+sin(i*3.3+waterTime)*61;
        const y=(i*47)%478-239;
        const r=9+7*cos(i*6.33+waterTime);
        ctx.save(); ctx.translate(0,y); ctx.scale(1,.15);
        spot(x,0,r*2,gradient(x,0,r*2,['#c8f8ff84','#d5ffff00']));
        ctx.restore();
      }
      for(let i=0;i<waves.length;i+=4) {
        const age=time-waves[i+2];
        if (waves[i+3] && age<1.5) {
          ctx.globalAlpha=.57*(1-age/1.5);
          ctx.strokeStyle='#c8eeff'; ctx.lineWidth=4;
          ctx.beginPath(); ctx.arc(waves[i],waves[i+1],age*404,0,TAU); ctx.stroke();
        }
      }
      ctx.globalAlpha=.92-.51*n; ctx.drawImage(pads,-640,-300,1280,600); ctx.restore();
      if (last!==phase) { flower(n); last=phase; }
      ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
      ctx.shadowOffsetY=canvas.height/size.h*24; ctx.shadowBlur=canvas.width/size.w*33;
      ctx.shadowColor='#2409178c'; ctx.drawImage(rose.canvas,-400,-400); ctx.restore();
      ctx.globalAlpha=n;
      spot(x,y-36,185,gradient(x,y-36,185,['#ffff88a5','#ff86429c','#ff893200']));
      for(let i=0;i<options.fireflies;i++) {
        const [u,v,a,d]=fireflies[i], t=a+time;
        const px=u*size.w+22*sin(t), py=v*size.h+21*cos(t*.7);
        ctx.globalAlpha=n*(.57+.41*sin(t*1.38));
        spot(px,py,d*4+1,'#fff5ac');
        if (options.glow) spot(px,py,30*options.glow,gradient(px,py,30*options.glow,['#ffbe5174','#ffd84615','#ffd84600']));
      }
      ctx.globalAlpha=1;
    };
  }

  let draw, contextLost = false;
  function resize() {
    const w = max(1,innerWidth), h = max(1,innerHeight);
    // Use more of a narrow viewport without clipping the open blossom.
    const width = mix(1480,1920,smooth(.59,1.78,w/h));
    size.scale = min(w/width,h/932);
    size.w = w/size.scale; size.h = h/size.scale;
    const dpr = min(devicePixelRatio || 1,2.5,sqrt(2790000/(w*h)));
    canvas.width = max(1,Math.round(w*dpr)); canvas.height = max(1,Math.round(h*dpr));
    button.style.width = 1284*size.scale+'px';
    button.style.height = 606*size.scale+'px';
    button.style.marginTop = 20*size.scale+'px';
    requestDraw();
  }
  function render() {
    const swell = sin(phase*Math.PI);
    const zoom = 1+.055*smooth(0,1,phase)+.012*swell;
    const x = mix(287,-309,smooth(.17,.88,phase)) + 4*sin(time*1.69);
    const y = 1 + 4*sin(time*1.94) - 8*swell;
    draw(x,y,zoom,.012*sin(time*.91)+.16*swell);
  }
  function tick(now) {
    frame = 0;
    const dt = previous ? max(0,(now-previous)*.001) : 0;
    previous = now;
    if (!motion.matches) {
      time += dt*options.speed;
      waterTime += dt*options.speed*options.water;
    }
    if (!drag) {
      const before = phase, delta = Number(target)-phase;
      phase += Math.sign(delta)*min(abs(delta),motion.matches ? 1 : dt*options.speed/2.37);
      if (before<.71 && phase>=.71) splash(-292,15,-.255);
      if (!motion.matches && !target && phase<.054 && (before>=.054 || time-droplet>7.5)) {
        droplet = time;
      }
    }
    render();
    if (!motion.matches) requestDraw();
  }
  function requestDraw() {
    if (!frame && !document.hidden && !contextLost) frame = requestAnimationFrame(tick);
  }
  function setNight(value) {
    if (!value && target && phase<.054) droplet = time;
    target = value;
    button.setAttribute('aria-checked',String(target));
    document.documentElement.dataset.theme = target ? 'dark' : 'light';
    if (motion.matches) phase = Number(value);
    requestDraw();
  }
  function play() {
    splash(target ? 237 : -147,target ? -24 : 68);
    setNight(!target);
  }
  function localPoint(e) {
    return [(e.clientX-innerWidth*.5)/size.scale, (e.clientY-innerHeight*.5)/size.scale-20];
  }
  button.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || drag) return;
    const [x,y] = localPoint(e);
    drag = {id:e.pointerId,x,phase,moved:false};
    button.setPointerCapture(e.pointerId);
    if (time-droplet>.78 || time-droplet<.2 || Math.hypot(x+144,y-65)>110) splash(x,y,.8);
  });
  button.addEventListener('pointermove',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const [x] = localPoint(e), dx = x - drag.x;
    if (abs(dx)*size.scale>6) drag.moved = true;
    if (drag.moved && !motion.matches) {
      phase = clamp(drag.phase-dx/610);
      requestDraw();
    }
  });
  button.addEventListener('pointerup',e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const [x] = localPoint(e);
    const toNight = drag.moved ? (motion.matches ? x<0 : phase>.5) : !target;
    drag = null;
    setNight(toNight);
  });
  function cancelDrag(e) {
    if (drag?.id===e.pointerId) { drag = null; setNight(target); }
  }
  button.addEventListener('pointercancel',cancelDrag);
  button.addEventListener('lostpointercapture',cancelDrag);
  button.addEventListener('click',e=>{ if (e.detail===0) play(); });
  button.addEventListener('keydown',e=>{
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      setNight(e.key==='ArrowLeft');
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if (frame) cancelAnimationFrame(frame);
    previous = frame = 0;
    requestDraw();
  });
  motion.addEventListener('change',()=>{
    previous = 0;
    waves.fill(0);
    setNight(target);
  });
  window.addEventListener('resize',resize);
  window.effect = {
    play,
    get dark() {return target;},
    setOptions(patch) {
      for (const key of Object.keys(ranges)) {
        if (Number.isFinite(patch?.[key])) options[key]=clamp(patch[key],...ranges[key]);
      }
      requestDraw();
    }
  };
  function init() {
    contextLost = false;
    draw = gl ? renderer() : fallback();
    resize();
    setNight(target);
    render();
  }
  canvas.addEventListener('webglcontextlost', e=>{
    e.preventDefault();
    contextLost = true;
    cancelAnimationFrame(frame);
    frame = previous = 0;
  });
  canvas.addEventListener('webglcontextrestored',init);
  init();
})();
