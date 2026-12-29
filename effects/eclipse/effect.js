/* Eclipse. All celestial bodies, relief, light and particles are generated here. */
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
  const options = { particles: 2000, speed: 0.6, glow: 1, stretch: 1 };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${clamp(a)})`;
  let seed = 748291;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const makeCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const {sin,cos,sqrt,exp,abs,min,max,floor,pow}=Math;
  const bell=x=>exp(-x*x);
  const ease=x=>x*x*(3-2*x);
  const W=1024, H=W/2, SIZE=404;
  const globe=makeCanvas(SIZE),gc=globe.getContext('2d');
  const image=gc.createImageData(SIZE,SIZE);
  const terrain=new Float32Array(W*H), east=new Float32Array(W*H), north=new Float32Array(W*H);

  // Periodic noise in longitude keeps the rotating terminator seamless.
  function makeRelief(){
    const height=new Float32Array(W*H);
    const octave=(n,amplitude)=>{
      const rows=n/2;
      const grid=Float32Array.from({length:n*rows},()=>random()-.5);
      const k=n/W;
      for(let y=0;y<H;y++){
        const iy=floor(y*k), a=iy*n,b=((iy+1)%rows)*n;
        const v=ease(y*k-iy);
        for(let x=0;x<W;x++){
          const ix=floor(x*k), j=(ix+1)%n, u=ease(x*k-ix);
          const value=mix(mix(grid[a+ix],grid[a+j],u),mix(grid[b+ix],grid[b+j],u),v);
          terrain[y*W+x]+=amplitude*value;
        }
      }
    };
    for (const [n,a] of [[8,.44],[16,.39],[32,.28],[64,.14],[128,.074],[256,.032],[512,.015]])octave(n,a);
    for(let i=0;i<terrain.length;i++){
      const m=terrain[i];
      terrain[i]=1+.217*m-.118*smooth(.012,.24,-m)+.006*(random()-.5);
      height[i]=m*.11;
    }
    // A shallow bowl, raised ejecta and a rounded lip for each impact.
    function crater(cx,cy,r,depth){
      const lat=sin(cy/H*Math.PI);
      const rx=r/max(.24,lat);
      for(let y=max(1,floor(cy-1.6*r));y<min(H-1,cy+1.6*r);y++){
        for(let x=floor(cx-1.6*rx);x<cx+1.6*rx;x++){
          const dx=(x-cx)/rx,dy=(y-cy)/r;
          const d=sqrt(dx*dx+dy*dy);
          if(d>1.55)continue;
          const i=y*W+((x+W)%W);
          const pit=1-smooth(.15,1.03,d);
          const lip=bell((d-1)/.218);
          height[i]+=depth*r*(.18*lip-.67*pit);
          terrain[i]+=.038*lip-.04*pit;
        }
      }
    }
    for(let i=0;i<660;i++)crater(random()*W,14+random()*(H-28),1.1+pow(random(),4)*6.95,.19+random()*.54);
    for(let i=0;i<24;i++)crater(random()*W,52+random()*(H-104),6+random()*9,.172+random()*.227);
    const impact=(u,v,r,d)=>crater(W*(.39+u),H*(.5+v),r,d);
    impact(.092,-.107,12,.81); impact(.069,-.092,4,.78);
    impact(-.082,.006,9,.42); impact(-.041,.027,6,.71);
    impact(-.002,.273,14,.48); impact(.104,.096,5,.72);
    impact(-.06,.18,10,.53); impact(.025,-.041,3,1.24);
    for(let i=W;i<W*(H-1);i++){
      east[i]=clamp(.5*(height[i+1]-height[i-1]),-1,1);
      north[i]=clamp(.5*(height[i+W]-height[i-W]),-1,1);
    }
  }
  makeRelief();

  // Cache the orthographic projection. Only the terrain lookup and light change per frame.
  const map=new Float32Array(SIZE*SIZE*9);
  let used=0;
  for(let iy=0;iy<SIZE;iy++)for(let ix=0;ix<SIZE;ix++){
    const x=(ix+.5)*2/SIZE-1,y=(iy+.5)*2/SIZE-1;
    const d=1-x*x-y*y;
    if(d<=0)continue;
    const z=sqrt(d);
    const row=floor((Math.asin(y)/Math.PI+.5)*(H-2)+1)*W;
    map[used++]=(iy*SIZE+ix)*4;
    map[used++]=Math.atan2(x,z)/TAU*W;
    map[used++]=row;
    map[used++]=x;
    map[used++]=y;
    map[used++]=z;
    map[used++]=clamp(.66*z-.44*x-.62*y);
    map[used++]=clamp(d*SIZE/4)*255;
    map[used++]=.93+.07*smooth(0,.33,z);
  }

  let lastMoon='';
  function lunarSurface(p,night,umbra) {
    const key=[p,night,umbra].map(x=>Math.round(x*1250)).join('/');
    if(key===lastMoon)return;
    lastMoon=key;
    const out=image.data;
    const spin=(.39-.307*p)*W;
    const sunFace=1-smooth(.495,.932,p);
    const ambient=1-night;
    for(let k=0;k<used;k+=9){
      const u=map[k+1]+spin+W;
      const col=u|0;
      const i=map[k+2]+(col&(W-1));
      const b=u-col;
      const x=map[k+3], y=map[k+4], z=map[k+5], fill=map[k+6];
      const value=(terrain[i]+b*(terrain[i+1]-terrain[i]))*map[k+8];
      const dx=east[i]+b*(east[i+1]-east[i]);
      const dy=north[i]+b*(north[i+1]-north[i]);
      const relief=dx*(.45*z+.19*x)+dy*(.51+.2*y);
      const diffuse=(128+84*fill+relief*39)*value;
      const angle=x-.513*z-.42*p-.093*y;
      const beam=smooth(-.035,.546,angle-.191*dx+.065*dy)*sunFace;
      const rim=beam*(145+15*value+76*night);
      const shadow=(7+23*fill+8*relief)*value;
      const base=mix(shadow,diffuse,ambient);
      const occlusion=1-umbra*.78;
      const cool=night*(1-night);
      const at=map[k];
      out[at]=occlusion*(base+rim-54*cool);
      out[at+1]=occlusion*(base+rim*.85-39*cool+.44*night);
      out[at+2]=occlusion*(base+rim*(.669-.256*night)+43*cool+5.3*night+1.6*ambient);
      out[at+3]=map[k+7];
    }
    gc.putImageData(image,0,0);
  }
  let viewportW, viewportH, left, upper, scale, dpr;
  const SUN_X = 530, Y = 300, R = 106, DAY_X = 270, DISTANCE = SUN_X - DAY_X;
  let position = 1, target = true, dragging = null, raf = 0, previous = 0;
  let motion = null, lastN = -1, velocity = 0, pullVelocity = 0;
  let echo = 0;
  // Wave time follows the overlap while approaching totality. Once closed,
  // the expanding ejecta and the adapting sky keep moving independently.
  const state={night:1,pulse:0,pull:0,phase:0,wave:3.08,fromDark:true,dawn:false,returning:false};
  let nightPeak=1, nightLow=1, nightArmed=false;
  const horizon=3.08;
  const shadeByPosition=p=>clamp((p-.316)/.684)**1.87;
  const approachWave=p=>min(.33,.387*clamp((p-.59)/.394)**1.67);
  function observeNightApproach(p) {
    // Ignore the deliberate anticipation/recoil of a click. Real departures
    // need 9% travel, then 5.5% back toward the sun before a new eruption.
    if(motion?.kind==='charge')return;
    nightLow=min(nightLow,p);
    if(nightPeak-p>=.09)nightArmed=true;
    if(nightArmed && p>=.87 && p-nightLow>=.055){
      state.fromDark=false;
      state.dawn=false;
      state.returning=true;
      state.wave=approachWave(p);
      nightArmed=false;
      nightPeak=nightLow=p;
    }
    if(!nightArmed){
      nightPeak=max(nightPeak,p);
      nightLow=p;
    }
  }
  function updateNight(dt=0) {
    const p=clamp(position), s=state;
    if(reduced.matches){
      s.dawn=false; s.wave=p*horizon; s.night=p; s.fromDark=p>.5;
      return;
    }
    observeNightApproach(p);
    if(!dt)return;
    const darkening=shadeByPosition(p);
    if(!s.fromDark){
      s.dawn=false;
      // Preserve sky continuity when reversing an unfinished dawn.
      s.night=s.returning?mix(s.night,darkening,1-exp(-9*dt)):darkening;
      s.wave=approachWave(p);
      if(p>=.984) s.fromDark=true;
    } else if(p>.977){
      // Give the gold limb a readable half-second at the default 0.6x,
      // then let the same 2000-particle field expand at its original rate.
      const goldEnd=.429;
      const slow=min(dt,max(0,(goldEnd-s.wave)/.33));
      s.wave=min(horizon,s.wave+slow*.33+(dt-slow));
      if(s.wave>=horizon)s.dawn=false;
      s.night=min(1,max(darkening,s.night+dt*3.4));
    } else {
      s.dawn=true;
      const floorTime=.94*smooth(.0,.86,p);
      // A short click crosses the track much faster than a slow drag. The
      // outer field catches up before the solar disk reaches full brightness.
      const catchUp=(1-smooth(.08,.69,p))*smooth(.89,1.47,s.wave);
      const rate=.87+1.48*smooth(.84,2.75,s.wave)+3.2*catchUp;
      if(p<.935 && s.wave>2.81)s.wave=2.81;
      if(s.wave>floorTime) s.wave=max(floorTime,s.wave-rate*dt);
      else s.wave=min(floorTime,s.wave+1.72*dt);
      const dim=max(smooth(.013,.86,p),.53*smooth(.49,1.36,s.wave));
      const strength=(dim-s.night)*7.4;
      s.night=clamp(s.night+clamp(strength,-1.17,.89)*dt);
      if(p<.002 && s.night<.006)s.night=0;
      if(s.wave<=.0002 && p<.002 && s.night===0){
        s.wave=0; s.fromDark=false; s.dawn=false;
      }
    }
  }

  const stars=[];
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
    backgroundScale = Math.min(scale * dpr, 1.7, Math.sqrt(1780000 / ((viewportW / scale) * (viewportH / scale))));
    backdrop.width = Math.ceil(viewportW / scale * backgroundScale);
    backdrop.height = Math.ceil(viewportH / scale * backgroundScale);
    skyKey = '';
    button.style.width = `${504 * scale}px`;
    button.style.height = `${240 * scale}px`;
    stars.length = 0;
    let hash=9345;
    const fixed=() => ((hash=Math.imul(hash,1664525)+1013904223|0)>>>0)/4294967296;
    for (let i = 0; i < 410; i++) {
      stars.push({x: left + fixed() * viewportW / scale, y: upper + fixed() * viewportH / scale,
        r:.32+fixed()**4*.73, a:.065+fixed()*.45});
    }
    for(const [x,y,r] of [[89,519,2.05],[570,60,1.7],[599,149,1.38],[750,48,1.36],[30,465,1.32],[639,488,1.15],[430,424,1.05],[691,529,1.43],[179,475,1.28],[335,76,1.15],[190,131,1.05]]){
      stars.push({x,y,r,a:.786});
    }
    wake();
  }
  const track = new Path2D();
  track.roundRect(148, 180, 504, 240, 120);
  const well = new Path2D();
  well.rect(-300, -300, 1400, 1200);
  well.roundRect(146,178,508,244,122);

  // Recessed translucent track. Precompute the two resting fields and
  // shade the stage independently of the moving lunar surface.
  function drawBackdrop(night, warmth, after) {
    const key=[night,warmth,after,options.glow].map(q=>Math.round(q*330)).join('/');
    if(key===skyKey)return;
    skyKey=key;
    ctx=back;
    const s=backgroundScale;
    const width=backdrop.width/s,height=backdrop.height/s;
    ctx.setTransform(s,0,0,s,-left*s,-upper*s);
    const twilight=4*night*(1-night);
    const red=mix(225,17,night)-13*twilight-4*after;
    const green=mix(225,17,night)-5*twilight-4*after;
    const blue=mix(225,22,night)+22*twilight-4*after;
    ctx.fillStyle=rgb(red,green,blue);
    ctx.fillRect(left-1,upper-1,width+2,height+2);
    const sunbeam=[255,mix(249,151,night),mix(229,76,night)];
    const warmAmount=warmth*(1-.302*night)*min(1,.69+.31*options.glow);
    const spread=mix(549,403,night);
    const floorColor=ctx.createRadialGradient(SUN_X,Y,0,SUN_X,Y,spread);
    floorColor.addColorStop(0,rgb(255,mix(252,163,night),mix(241,102,night),warmAmount));
    floorColor.addColorStop(.25,rgb(255,mix(249,172,night),mix(240,95,night),.925*warmAmount));
    floorColor.addColorStop(.65,rgb(252,mix(241,119,night),mix(228,74,night),.37*warmAmount));
    floorColor.addColorStop(1,rgb(253,230,212,0));
    ctx.fillStyle=floorColor;
    ctx.fillRect(left-1,upper-1,width+2,height+2);

    const offAxis=ctx.createLinearGradient(0,Y-335,0,Y+335);
    offAxis.addColorStop(0,rgb(249,237,220,.49*(1-night)));
    offAxis.addColorStop(.37,'#f5ebe100');
    offAxis.addColorStop(.63,'#f5ebe100');
    offAxis.addColorStop(1,rgb(249,237,220,.49*(1-night)));
    ctx.fillStyle=offAxis;ctx.fillRect(left-1,upper-1,width+2,height+2);
    ctx.save();
    ctx.clip(track);
    ctx.fillStyle=rgb(1,1,7,.302*night);
    ctx.fillRect(145,177,510,246);
    const inner=(x,y,blur,col)=>{
      ctx.shadowColor=col; ctx.shadowBlur=blur*s;
      ctx.shadowOffsetX=x*s;ctx.shadowOffsetY=y*s;
      ctx.fillStyle='#000'; ctx.fill(well,'evenodd');
    };
    inner(11,14,10,rgb(18,17,23,.318*(1-night)+.46*night));
    inner(1,2,4,rgb(13,15,21,.083*(1-night)));
    inner(-8,-10,15,rgb(255,255,255,1*(1-night)));
    ctx.shadowColor='transparent';
    const shade=ctx.createLinearGradient(173,0,633,0);
    shade.addColorStop(0,rgb(228,227,232,.035*(1-night)));
    shade.addColorStop(.65,rgb(...sunbeam,(.59-.50*night)*warmAmount));
    shade.addColorStop(1,rgb(254,251,231,.625*warmAmount*(1-night)));
    ctx.fillStyle=shade; ctx.fill(track);
    ctx.restore();
    ctx.lineWidth=1.06; ctx.strokeStyle=rgb(255,255,254,.375*(1-night)); ctx.stroke(track);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    glow(SUN_X,Y,316,[255,188,72],warmAmount*(.058+.19*night));
    glow(SUN_X,Y,155,[255,237,129],warmAmount*.09);
    ctx.restore();
    ctx=front;
  }

  function drawStars(night, fade) {
    if(night<.55||fade<=.002)return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const s of stars) {
      if(Math.hypot(s.x-clamp(s.x,DAY_X,SUN_X),s.y-Y)<121)continue;
      const a=s.a*fade*smooth(.55,.99,night);
      const c=s.x<49 || s.x>640 ? [255,217,178] : [157,183,236];
      circle(s.x,s.y,s.r,rgb(...c,a));
      if(s.r>1.02){
        glow(s.x,s.y,s.r*11,c,a*.137);
        glow(s.x,s.y,s.r*3.3,c,a*.405);
        circle(s.x,s.y,s.r*.51,rgb(254,250,230,a));
        if(s.r>1.45){
          const k=s.r*5.3;
          ctx.fillStyle=rgb(187,212,255,a*.42);
          ctx.fillRect(s.x-k,s.y-.32,k*2,.64);
          ctx.fillRect(s.x-.32,s.y-k,.64,k*2);
        }
      }
    }
    ctx.restore();
  }

  function drawSun(heat, pale, pull) {
    const r=98.8;
    const corona=ctx.createRadialGradient(SUN_X,Y,r-2,SUN_X,Y,r+19);
    corona.addColorStop(0,rgb(255,228,128,heat*.38*options.glow*(1-smooth(.8,.98,position))));
    corona.addColorStop(.24,rgb(255,241,148,heat*.19*options.glow*(1-smooth(.8,.98,position))));
    corona.addColorStop(1,'#fff0b000');
    circle(SUN_X,Y,r+19,corona);
    const body=ctx.createRadialGradient(SUN_X,Y,0,SUN_X,Y,r);
    const fill=(t,red,green,blue,warm)=>{
      body.addColorStop(t,rgb(mix(140,red,min(1,heat*1.27)),mix(54,green,heat*(.779+.221*pale)),mix(17,mix(warm,blue,pale),heat)));
    };
    fill(0,255,254,241,122);fill(.62,255,254,236,106);
    fill(.865,255,253,214,87);fill(.96,255,249,187,69);fill(1,255,230,120,59);
    circle(SUN_X,Y,r,body);
    ctx.strokeStyle=rgb(255,221,105,.32*heat);ctx.lineWidth=.7;ctx.stroke();
    if(abs(pull)>12 && heat>.12){
      const energy=clamp(abs(pull)/104)*.19*heat;
      glow(SUN_X+pull*.27,Y,r+24,[255,213,122],energy);
    }
  }

  // A particle has a bright tip and a tapered, coloured exposure behind it.
  // Reusing small brushes keeps thousands of different velocities affordable.
  const palette=[
    [255,222,142],[255,160,78],[255,126,63],[252,81,66],[251,71,93],
    [245,72,126],[180,88,190],[142,113,249],[140,135,255],[178,170,249]
  ];
  function brush(col,day) {
    const c=makeCanvas(56,12), b=c.getContext('2d');
    const data=b.createImageData(56,12);
    for(let y=0;y<12;y++)for(let x=0;x<56;x++){
      const i=(y*56+x)*4;
      const u=x/56, dy=(y-5.5)/1.02;
      const head=smooth(.15,1,u);
      const bright=day?0:.018+.093*head;
      for(let k=0;k<3;k++)data.data[i+k]=mix(col[k],255,bright);
      const shape=bell(dy/(.845+.19*head))+.105*bell(dy/2.3);
      data.data[i+3]=255*shape*mix(.20,1,pow(u,.75))*smooth(0,.032,u)*(1-smooth(.952,1,u));
    }
    b.putImageData(data,0,0);
    return c;
  }
  const fire=palette.map(c=>brush(c,false));
  const ash=palette.map((c,i)=>brush(i===0?[255,165,27]:i===1?[255,134,16]:c,true));
  // The largest flares start near the last exposed limb, leaving a
  // much quieter sector on the side facing the lunar shadow.
  const jets=[5.36,5.67,.04,.32,.46,1.812,2.25,3.39,4.48];
  const dust=Array.from({length:3000},(_,i)=>{
    const stream=i%jets.length;
    const scatter=(random()+random()+random()-1.5)*.409;
    return {
      a:random()<.138 ? random()*TAU : jets[stream]+scatter,
      seed:random(),delay:random()**1.53*.205, speed:random(), heat:random(),
      size:random(), depth:random(), alpha:.6+.4*random()
    };
  });
  function drawDust(pull) {
    const age=state.wave;
    if(!options.particles || age<.001 || age>=horizon || reduced.matches)return;
    const inward=state.dawn;
    const density=scale*dpr;
    const stretch=clamp(abs(pull)/100);
    const flick=clamp(abs(dragging?.speed||0)/850)*options.stretch;
    const early=1-smooth(.23,.695,age);
    const spread=smooth(.398,.79,age);
    const cold=smooth(.321,2.074,age);
    const quiet=1-smooth(1.53,2.98,age);
    const drift=state.phase*.35;
    const exposed=inward?smooth(.18,.772,1-state.night):0;
    const returning=Math.floor(options.particles*exposed);
    const centre=SUN_X+clamp(pull*.16,-14,14)*smooth(.22,.87,age);
    const recoil=smooth(.15,.6,age);
    const intensity=(inward ? .89 : 1)*(.76+.24*options.glow);
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<options.particles;i++){
      if(i===returning)ctx.globalCompositeOperation='lighter';
      const d=dust[i];
      const t=age-d.delay*(inward ? .62 : 1);
      if(t<=0)continue;
      const power=( .034+.98*d.speed**1.005)*(.81+.34*d.depth);
      const wind=cos(d.a+.62);
      const speed=power*(502+wind*80);
      const radius=97.5+speed*(t-.054*t*t)+13*d.seed;
      const spin=1.54+.55*power+.433*d.heat;
      const f=1-exp(-6*t);
      const bend=spin*(t+.044*f);
      const theta=d.a-bend+.22*(d.seed-.5)+d.delay*1.35-(.152+.042*d.depth)*drift
        +.195*(1-spread)+.49*spread;
      const cs=cos(theta),sn=sin(theta);
      const lag=pull*(.18+.51*d.depth)*(.66-.26*cs)*recoil;
      const x=centre+cs*radius+lag;
      const y=Y+sn*radius*(1-.08*stretch);
      if(x<left-114 || x>800-left+114 || y<upper-114 || y>600-upper+114)continue;
      const colorShift=inward ? clamp((radius-265)/64,-2.48,4.6)*(1-.85*cold) : 0;
      const hue=clamp(floor(7.34*cold+1.836*smooth(.02,.83,age)+(d.heat-.431)*3.76+colorShift),0,9);
      const tangent=spin*radius*(1+.27*(1-f))*(inward ? .7+.4*d.heat : 1);
      const radial=speed*(1-.108*t);
      const vx=cs*radial+sn*tangent, vy=sn*radial-cs*tangent;
      const length=(11+17*early+clamp((radius-100)*.088,0,43)+7*early*d.depth)
          *(.57+.719*d.size)*(.79+.249*power)*(1+.163*spread-.453*smooth(1.21,2.77,age))
          *(1+.46*stretch+.487*stretch*stretch+.82*flick*flick)
          *(inward ? .664+.117*power : 1-.33*early);
      const height=(5.21+6.13*d.depth)*(.945+.23*spread-.096*cold);
      const emergence=smooth(0,.093,t);
      const energy=emergence*quiet*d.alpha*intensity*(1.283+.23*spread-.48*cold)*(.68+.34*d.depth)*(inward ? .23+.58*smooth(.13,.9,age) : .471+.55*smooth(.17,.535,age));
      if(energy<.003)continue;
      const inv=density/sqrt(vx*vx+vy*vy)*(inward?-1:1);
      ctx.setTransform(inv*vx,inv*vy,-inv*vy,inv*vx,(x-left)*density,(y-upper)*density);
      ctx.globalAlpha=clamp(energy);
      ctx.drawImage(i<returning?ash[hue]:fire[hue],inward?-length*.37:-length*.79,-height*.5,length,height);
    }
    ctx.restore();
  }

  function ring(x, power, after) {
    if(power<.001 || !options.glow)return;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const g=ctx.createRadialGradient(x,Y,R-1,x,Y,R+119);
    const a=options.glow*power;
    g.addColorStop(0,rgb(255,246,208,1.22*a));
    g.addColorStop(.019,rgb(255,246,228,.85*a));
    g.addColorStop(.047,rgb(245,224,198,.43*a));
    g.addColorStop(.12,rgb(241,232,218,.24*a));
    g.addColorStop(.27,rgb(234,212,182,.11*a));
    g.addColorStop(.56,rgb(215,188,149,.046*a));
    g.addColorStop(1,rgb(190,160,132,0));
    circle(x,Y,R+119,g);
    ctx.translate(x,Y);
    // Numerous faint, uneven rays break the edge without crossing the disk.
    for(let j=0;j<63;j++){
      const a=j*2.399963,falloff=dust[j].speed;
      const radius=R+falloff*19;
      const k=(.047+after*.035)*power;
      glow(cos(a)*radius,sin(a)*radius,33+42*dust[j].heat,[246,235,221],k*dust[j].size);
    }
    ctx.restore();
  }
  function diamond(x, power) {
    if(!options.glow||power<.001)return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    glow(x,Y,301,[244,151,102],power*.51);
    glow(x,Y,124,[255,181,117],power*.492);
    glow(x,Y,43,[255,218,155],power*.73);
    glow(x,Y,19,[255,236,194],power);
    glow(x,Y,8.8,[255,255,238],power);
    ctx.restore();
  }

  function drawScene() {
    const mx=DAY_X+position*DISTANCE, p=clamp(position);
    const {night, wave, dawn}=state;
    const pull=reduced.matches?0:124*Math.tanh(state.pull*options.stretch/124);
    const after=dawn?0:smooth(.22,.4,wave)*(1-smooth(.44,1.22,wave));
    const heat=dawn ? clamp(.1+.514*(1-night)+.73*(1-smooth(.928,2.68,wave))) : 1;
    const pale=dawn?1-smooth(0,1.51,wave):1;
    const warmth=dawn ? clamp((1-smooth(1.1,2.74,wave))*.675+(.69*(1-night))) :
      1-smooth(.893,1.005,p);
    const obscured=smooth(.925,.994,p);
    const end=dawn ? 1 : smooth(1.24,2.82,wave);
    const rim=obscured*(.875-.493*end);
    const flare=dawn ? 0 : smooth(.87,.962,p)*(1-smooth(.37,.429,wave));
    const umbra=dawn ? smooth(.68,.945,night)*smooth(.27,.71,p)*(1-smooth(.886,.99,p)) : after;
    drawBackdrop(night,warmth,after);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(backdrop,0,0,canvas.width,canvas.height);
    ctx.setTransform(scale*dpr,0,0,scale*dpr,-left*scale*dpr,-upper*scale*dpr);
    drawStars(night,dawn?1:smooth(.84,2.6,wave));
    drawDust(pull);
    if(p<.996)drawSun(heat,pale,pull);
    ctx.save();
    const shadow=ctx.createRadialGradient(mx-4,Y+6,R*.83,mx-4,Y+6,R+55);
    shadow.addColorStop(0,rgb(33,27,24,.20*(1-night)));
    shadow.addColorStop(.39,rgb(42,34,30,.09*(1-night)));
    shadow.addColorStop(.72,rgb(48,35,22,.026*(1-night)));
    shadow.addColorStop(1,rgb(30,15,5,0));
    circle(mx-4,Y+6,R+55,shadow);
    ctx.restore();
    ring(mx,rim,after);
    lunarSurface(position,night,umbra);
    ctx.drawImage(globe,mx-R,Y-R,R*2,R*2);
    if(rim>.002 && options.glow>0){
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const g=ctx.createRadialGradient(mx,Y,R-10,mx,Y,R+.5);
      g.addColorStop(0,'#ffe8ce00');
      g.addColorStop(.72,rgb(250,242,230,.068*rim*options.glow));
      g.addColorStop(1,rgb(252,242,232,.4*rim*options.glow));
      circle(mx,Y,R+.5,g);
      ctx.restore();
    }
    diamond(mx+R*.99,flare);
    if(dawn && p<.69 && night>.065){
      ctx.save();ctx.globalCompositeOperation='lighter';
      const power=4*night*(1-night)*(1-smooth(.25,.69,p));
      glow(mx+R*.98,Y,113,[255,148,63],power*.208);
      ctx.restore();
    }
    if(night!==lastN){
      root.style.backgroundColor=rgb(mix(232,17,night),mix(232,17,night),mix(228,22,night));
      lastN=night;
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
    document.querySelector('meta[name="theme-color"]').content = target ? '#111116' : '#e8e8e5';
    if (changed) dispatchEvent(new CustomEvent('eclipsechange', {detail: {dark: target}}));
  }
  function settle(dark, notify = true) {
    motion = null;
    position = +Boolean(dark);
    velocity = 0;
    state.pull = pullVelocity = state.pulse = echo = 0;
    state.night=position;
    state.dawn=false;
    state.fromDark=!!position;
    state.wave=position*horizon;
    state.returning=false;
    nightPeak=nightLow=position;
    nightArmed=!dark;
    if(notify)emit(dark);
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
    if (dark === target && motion?.kind !== 'replay') return;
    const resting = !motion && !dragging && Math.abs(position - +target) < .001;
    attract(dark, velocity, resting);
  }
  function replay() {
    if(dragging){
      const id=dragging.id;
      dragging=null;
      root.classList.remove('dragging');
      if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    }
    if(reduced.matches){settle(true);return;}
    // Reset the picture without publishing a transient light-mode change.
    settle(false,false);
    emit(true);
    motion={kind:'replay',from:0,elapsed:0,age:0};
    wake();
  }
  function advance(dt) {
    if (dragging?.moved) {
      // Sampled hand velocity relaxes while the pointer is stationary.
      dragging.speed *= Math.exp(-11 * dt);
    } else if (motion && !dragging) {
      motion.elapsed += dt;
      motion.age += dt;
      if (motion.kind === 'replay') {
        const u=motion.elapsed, old=position;
        // A slow approach, a visible retreat, then totality (~2.1s at 0.6x).
        if(u<.4)position=.36*smooth(0,.4,u);
        else if(u<.62)position=mix(.36,.19,smooth(.4,.62,u));
        else position=mix(.19,1,smooth(.62,1.27,u));
        velocity=(position-old)/max(dt,.0001);
        if(u>=1.27){position=1;velocity=0;motion=null;}
      } else if (motion.kind === 'charge') {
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
    updateNight(dt);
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
    const active = !reduced.matches && (motion || dragging?.moved || (state.wave>0 && state.wave<horizon) || Math.abs(clamp(position)-state.night)>.001 || echo > 0 || state.pulse > .001 || Math.abs(state.pull) > .02 || Math.abs(pullVelocity) > .03);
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
    const interruptedReplay=motion?.kind==='replay';
    if(interruptedReplay){motion=null;velocity=0;}
    dragging = {interruptedReplay,id: event.pointerId, x: event.clientX, p: position, origin: target,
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
      if(cancelled && drag.interruptedReplay)attract(drag.origin);
      else if (!cancelled) choose(!target);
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
    replay,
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
  window.effect = Object.freeze({
    play: window.eclipse.toggle,
    setOptions: window.eclipse.setOptions,
    get dark() {return target;}
  });
  if(location.hash==='#day')settle(false);
  else if(!reduced.matches)state.wave=.33;
  resize();
})();
