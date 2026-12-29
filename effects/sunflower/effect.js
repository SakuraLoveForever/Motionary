/* Sunflower Toggle. The flower, the recessed track and every particle are drawn locally. */
(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  const button = document.querySelector('button');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const {cos, sin, PI, sqrt, abs, min, max, hypot, exp, pow} = Math;
  const TAU = PI * 2, GOLDEN = PI * (3-sqrt(5));
  const clamp = (x, low=0, high=1) => max(low,min(high,x));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = (a,b,x) => {
    const t=clamp((x-a)/(b-a));
    return t*t*(3-2*t);
  };
  const arc = a => (a%TAU + TAU)%TAU;
  function randomStream(seed) {
    return () => ((seed = Math.imul(1664525,seed)+1013904223 | 0) >>> 0) / 4294967296;
  }
  const settings = {speed:1, scatter:1, lights:100, glow:1};
  const bounds = {speed:[.5,2],scatter:[.5,1.6],lights:[0,200],glow:[0,2]};
  const scene = {w:1440,h:1080,scale:1,density:1};
  const half=270, track=209;
  const targetDay = location.hash==='#day';
  let dark = !targetDay, transition=null, drag=null;
  let clock=0, previous=0, raf=0, breeze=0, settling=0;
  const pointer={x:0,y:0,inside:false};

  function buffer(w,h=w,cpu=false) {
    const c=document.createElement('canvas');
    c.width=Math.ceil(w); c.height=Math.ceil(h);
    return c.getContext('2d',{willReadFrequently:cpu});
  }
  function gradient(g, colors) {
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function radial(c,x,y,r,colors) {
    return gradient(c.createRadialGradient(x,y,0,x,y,r),colors);
  }
  function dot(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,TAU);
    c.fillStyle=fill; c.fill();
  }
  function rgb(r,g,b,a=1) {
    return 'rgba('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+','+a+')';
  }
  function drawAt(c,image,x,y,w,h=w) {
    c.drawImage(image,x-w/2,y-h/2,w,h);
  }

  // Recessed elliptical ends with a narrow rim and a wider, softer inner shadow.
  const recess=new Path2D();
  recess.roundRect(-half-track,-track,2*(half+track),2*track,track);
  function trackLayer(night) {
    const {w,h,density}=scene;
    const c=buffer(canvas.width,canvas.height);
    c.translate(c.canvas.width/2,c.canvas.height/2); c.scale(density,density);
    c.fillStyle=radial(c,0,0,hypot(w,h)*.57,night
      ? ['#141f30','#121c2d','#101a29'] : ['#f2e9d9','#f0e7d8','#ebe3d4']);
    c.fillRect(-w/2-1,-h/2-1,w+2,h+2);
    c.save();
    c.shadowColor=night?'#42597b2d':'#fffdf0d9'; c.shadowOffsetY=11*density; c.shadowBlur=19*density;
    c.lineWidth=5; c.strokeStyle=night?'#19243a':'#f2e8d8'; c.stroke(recess);
    c.restore();
    c.save(); c.clip(recess);
    c.fillStyle=radial(c,-131,0,650,night?['#111b2b','#111b2b','#101927']:['#eee2cd','#eaddc8','#e8dac5']);
    c.fill(recess);
    const outside=new Path2D(recess);
    outside.rect(-1100,-1000,2200,2000);
    function inner(x,y,blur,colour) {
      c.shadowColor=colour; c.shadowOffsetX=x*density; c.shadowOffsetY=y*density;
      c.shadowBlur=blur*density; c.fillStyle='#000'; c.fill(outside,'evenodd');
    }
    inner(39,57,24,night?'#00030dce':'#2c282272');
    inner(5,5,11,night?'#000008bd':'#39302755');
    inner(1,-2,6,night?'#05091892':'#54443132');
    c.restore();
    const soft=buffer(canvas.width,canvas.height);
    soft.fillStyle=night?'#111b2b':'#efe6d6'; soft.fillRect(0,0,canvas.width,canvas.height);
    soft.filter='blur('+2.95*density+'px)';
    soft.drawImage(c.canvas,0,0);
    return soft.canvas;
  }
  const wash=buffer(1), grit=buffer(160);
  function makeGrain() {
    const pixels=grit.createImageData(160,160), random=randomStream(181);
    for(let i=0;i<pixels.data.length;i+=4) {
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=random()*255;
      pixels.data[i+3]=255;
    }
    grit.putImageData(pixels,0,0);
    return ctx.createPattern(grit.canvas,'repeat');
  }
  const grain=makeGrain();
  let dayField, nightField;
  function background(day,x) {
    const {w,h,density}=scene;
    const W=canvas.width,H=canvas.height;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(day>=1?dayField:nightField,0,0);
    if(day>0 && day<1) {
      wash.setTransform(1,0,0,1,0,0);
      wash.globalCompositeOperation='source-over';
      wash.drawImage(dayField,0,0);
      wash.globalCompositeOperation='source-atop';
      wash.fillStyle=rgb(150,61,6,.33*(1-day));
      wash.fillRect(0,0,W,H);
      wash.globalCompositeOperation='destination-in';
      const radius=(hypot(w*.5+abs(x),h*.5)+870)*day;
      const g=wash.createRadialGradient(W*.5+x*density,H*.5,0,W*.5+x*density,H*.5,radius*density);
      const l=clamp(1-830/radius,0,.997);
      g.addColorStop(0,rgb(0,0,0,clamp(day*4.1)));
      g.addColorStop(l,rgb(0,0,0,clamp(day*4.1)));
      g.addColorStop(mix(l,1,.55),'#0007'); g.addColorStop(1,'#0000');
      wash.fillStyle=g; wash.fillRect(0,0,W,H);
      ctx.drawImage(wash.canvas,0,0);
    }
    if(day>0 && day<1) {
      const warm=ctx.createRadialGradient(W*.5+x*density,H*.5,0,W*.5+x*density,H*.5,1120*density);
      warm.addColorStop(0,'#ff9a4020'); warm.addColorStop(.54,'#cc67122e'); warm.addColorStop(1,'#ca600000');
      ctx.globalAlpha=sin(day*PI);
      ctx.fillStyle=warm; ctx.fillRect(0,0,W,H);
    }
    ctx.globalAlpha=.005; ctx.fillStyle=grain; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1;
    ctx.setTransform(density,0,0,density,W*.5,H*.5);
  }

  // Put florets on a Fermat spiral. Increasing the radius by sqrt(i) keeps their density even.
  function disc(night) {
    const c=buffer(650,650,true), rng=randomStream(8803);
    c.setTransform(2,0,0,2,325,325);
    dot(c,0,0,111,radial(c,-12,-17,132,night
      ? ['#101824','#0e121c','#180f12','#090606'] : ['#503b24','#322217','#27150d','#6e340d']));
    const total=704;
    for(let i=total-1;i>=0;i--){
      const a=GOLDEN*i+.12, t=sqrt((i+.35)/total);
      const u=cos(a), v=sin(a), noise=rng(), type=rng();
      const ray=pow(.5+.5*cos(a*17+.26*sin(a*6)),2);
      const outer=ease(.73,1,t);
      const radius=107*t+(12*ray+noise*4)*outer;
      const x=u*radius,y=v*radius;
      const size=4.35+.46*noise+.31*t;
      const spike=outer*(2+5*ray+4*noise);
      const tilt=.33*t;
      c.save(); c.translate(x,y); c.rotate(a);
      const length=size+spike+.76*t;
      c.fillStyle=night?'#040912':'#36200d';
      c.beginPath(); c.ellipse(0,0,length+.1,size+.13,0,0,TAU); c.fill();
      const sun=(.83-.27*t*t-.22*(u+v)*t)*(.8+.32*noise);
      let base,light,dim;
      if(night){
        const ember=type>.963 && t>.21;
        light=ember?'#eca454':rgb(86*sun+61*outer,96*sun+13*outer,130*sun-36*outer);
        base=ember?'#884718':rgb(18+29*outer,24-6*outer,38-28*outer);
        dim='#060914';
      } else {
        const floret=ease(.765,1.01,t);
        light=rgb(146*sun+126*floret,129*sun+(69+68*noise)*floret,81*sun+17*floret);
        base=rgb(65-22*t+(95+43*type)*floret,45-17*t+(31+57*noise)*floret,31-12*t);
        dim=rgb(24+26*outer,13+7*outer,9);
      }
      const dx=(-u*.42-v*.56+tilt),dy=(v*.42-u*.56);
      c.save();
      c.scale(length/size,1);
      const g=c.createRadialGradient(dx*size*.54,dy*size*.54,.14,0,0,size);
      g.addColorStop(0,light); g.addColorStop(.57,base); g.addColorStop(1,dim);
      dot(c,0,0,size,g); c.restore();
      if(outer>.7){
        c.fillStyle=night?'#813f2262':noise>.44?'#fedc72':'#e9a629';
        c.beginPath(); c.ellipse(length*.78,0,2.45+noise*1.45,.5+noise*.36,0,0,TAU); c.fill();
      }
      c.restore();
    }
    if(!night){
      for(let i=0;i<174;i++){
        const a=rng()*TAU,r=111+pow(rng(),2)*36;
        dot(c,cos(a)*r,sin(a)*r,.56+1.15*rng(),rng()>.45?'#ffe67cde':'#ffca39c2');
      }
    }
    return c.canvas;
  }
  const brownDisc=disc(false), navyDisc=disc(true);
  function sepals(c,open,day,rotation) {
    c.save(); c.rotate(rotation);
    dot(c,0,0,130,'#17200c');
    const count=22;
    for(let i=0;i<count;i++){
      c.rotate(TAU/count);
      const l=140+open*(65+12*sin(6.2*i))+4*cos(3*i);
      const w=53-9*open;
      const g=c.createLinearGradient(85,-32,l,13);
      g.addColorStop(0,'#141c08');
      g.addColorStop(.65,rgb(24+day*42,58+day*46,27+day*7));
      g.addColorStop(1,rgb(9+day*89,18+day*97,9+day*28));
      c.beginPath(); c.moveTo(60,0);
      c.bezierCurveTo(81,-w,125,-w,l,2);
      c.bezierCurveTo(120,w,78,w,60,0);
      c.fillStyle=g; c.fill();
    }
    c.restore();
  }

  const petals=[];
  const rand=randomStream(2137448);
  [28,23,17].forEach((n,layer)=>{
    for(let i=0;i<n;i++){
      const a=TAU*(i+(.04+.44*layer))/n+.119*(rand()-.5);
      const root=79+12*rand();
      const length=[231,198,165][layer]+(rand()-.5)*54+10*sin(5*a+layer);
      const delay=.034+.56*rand()+.078*(1-cos(a));
      petals.push({
        a, layer, length, root, halfWidth:21.65+rand()*7.1+layer*.94,
        curve:(rand()-.5)*20, bend:(rand()-.24)*32, roll:(rand()-.5)*.92,
        tint:rand(), skew:(rand()-.5)*.173, pitch:(rand()-.5)*.42,
        loosen:delay, speed:536+rand()*411, drift:(rand()-.5)*492,
        twist:(rand()-.5)*9.7, tumble:(rand()-.5)*3.25,
        spin:(rand()-.5)*6.1, forward:rand()*1.13-.24, depth:rand(),
        order:arc(a+.745)/TAU, jump:.62+rand()*.44,
      });
    }
  });
  // Each ray has a curled midrib and lifted margins. Project its two edges
  // in perspective so that the front, the narrow profile and the back are distinct.
  function petal(c,p,x,y,yaw,tilt,roll,growth,age,day,detail=false) {
    const cy=cos(yaw),sy=sin(yaw),ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
    const ux=cy*ct,uy=sy*ct,uz=st;
    const vx=-sy*cr-cy*st*sr,vy=cy*cr-sy*st*sr,vz=ct*sr;
    const nx=sy*sr-cy*st*cr,ny=-cy*sr-sy*st*cr,nz=ct*cr;
    const length=p.length*growth, spread=p.halfWidth*sqrt(growth)*(1-.22*ease(0,.29,age));
    const z=age*540*p.forward, curvature=p.bend+sin(age*4)*10, focal=1760;
    const rows=age?13:21, path=new Path2D();
    function edge(s,w) {
      const f=pow(max(0,sin(PI*pow(s,1.12))),.76);
      const r=(s-.5)*length;
      const t=spread*f*(w+.065*sin(4*s+p.a*2)) + (s-.5)*p.curve*growth;
      const h=curvature*growth*(4*s*(1-s)-.55)+f*w*w*7.75+6.6*growth*s*s*s;
      const perspective=focal/(focal-(z+r*uz+t*vz+h*nz));
      return [(r*ux+t*vx+h*nx)*perspective,(r*uy+t*vy+h*ny)*perspective];
    }
    const start=edge(0,0),end=edge(1,0);
    path.moveTo(...start);
    for(let i=1;i<=rows;i++) path.lineTo(...edge(i/rows,-1));
    for(let i=rows-1;i>=0;i--) path.lineTo(...edge(i/rows,1));
    path.closePath();
    c.save(); c.translate(x,y);
    const flying=ease(.01,.34,age);
    const normalLight=abs(.84*nz-.31*nx-.42*ny);
    const light=clamp(.51+.505*normalLight+.056*p.tint+.014*p.layer,.4,1.024);
    const energy=mix(.37+.31*p.tint+.39*normalLight,1,day);
    const f=energy*mix(light,.47+.53*normalLight,flying)*(1-.19*flying*ease(.1,.46,age)*(1-p.depth));
    const sun=mix(.94+.042*p.tint,1,day);
    const g=c.createLinearGradient(...start,...end);
    g.addColorStop(0,rgb(138*f,43*f,4));
    g.addColorStop(.24,rgb(208*f,100*f*sun,7*f));
    g.addColorStop( .61,rgb(248*f,(155+26*p.tint)*f*sun,9+19*p.tint));
    g.addColorStop( .91,rgb(250*f,(160+25*p.tint)*f*sun,18+27*p.tint));
    g.addColorStop(1,rgb(242*f,151*f*sun,16));
    c.fillStyle=g;
    if(detail||!age){
      c.shadowColor=rgb(58,25,0,.59*(1-age/.125));
      const unit=detail?1.18:.73;
      c.shadowBlur=abs(unit)*12.5;
      c.shadowOffsetX=detail ? unit*(5*cy+8*sy) : 4; c.shadowOffsetY=detail ? unit*(8*cy-5*sy) : 5;
    }
    c.fill(path);
    c.shadowColor='transparent';
    c.clip(path);
    if(detail){
      const darkSide=nx+ny>0;
      const sides=c.createLinearGradient(...edge(.53,-1),...edge(.53,1));
      sides.addColorStop(0,darkSide?'#6523003a':'#ffe28940');
      sides.addColorStop(.48,'#ffad1000');
      sides.addColorStop(1,darkSide?'#ffe79940':'#7329003a');
      c.fillStyle=sides; c.fill(path);
      for(let k=-4;k<=4;k++){
        const w=k*.19;
        c.beginPath(); c.moveTo(...edge(.035,w));
        for(let j=1;j<10;j++) c.lineTo(...edge(j*.1,w+.036*sin(j*.63+p.a)));
        c.lineTo(...end);
        c.lineWidth=k%2?1.36:1.9;
        c.strokeStyle=k%2?'#fff4970e':'#9640060f'; c.stroke();
      }
    }
    if(flying>0){
      const glint=exp(-5.2*(1-normalLight));
      c.globalCompositeOperation='lighter';
      dot(c,0,0,39,radial(c,0,0,39,[rgb(255,166,56,.19*flying), '#ff7c0000']));
      dot(c,0,0,13,radial(c,0,0,13,[rgb(255,217,132,flying*(.26+glint*.44)), '#ffb35300']));
    }
    c.restore();
  }

  // The switch moves faster than the petals. A loose petal keeps its own
  // launch point and velocity, even after the head has reached the other side.
  const travel=t=>ease(.083,.936,t);
  const duskX=t=>half-2*half*travel(t);
  const dawnX=t=>-half+2*half*travel(t);
  const spinOut=t=>-.09*ease(0,.22,t)+2.37*ease(.15,.98,t)+.47*ease(.8,1.46,t);
  const spinIn=t=>-5.04*(1-ease(.421,.962,t))-(2*TAU-spinOut(2)-5.04)*(1-ease(.086,.575,t));
  const nightLength=2.06, dayLength=1.79;
  function moment() {
    const t=transition?.t||0;
    const dusk=transition ? transition.dusk : !dark;
    const x=dusk ? duskX(t) : dawnX(t);
    const day=dusk ? 1-ease(.26,.725,t) : ease(.684,1.21,t);
    const sun=dusk ? 1-ease(.215,.756,t) : ease(.435,.995,t);
    const turn=dusk ? spinOut(t) : spinIn(t);
    const open=dusk ? 1-ease(1.01,1.64,t) : ease(.36,.96,t);
    const discAngle=turn;
    return {x,day,sun,turn,open,dusk,t,discAngle};
  }
  // Bake only the resting surface once. The rays that unfurl or fly still use the
  // curved, projected mesh, without redrawing veins on dozens of resting petals.
  const tileW=374, tileH=164, texel=1.19, columns=8;
  const atlas=buffer(tileW*columns,tileH*Math.ceil(petals.length/columns),true);
  petals.forEach((p,i)=>{
    p.sx=(i%columns)*tileW; p.sy=Math.floor(i/columns)*tileH;
    atlas.setTransform(texel,0,0,texel,p.sx+tileW/2,p.sy+tileH/2);
    atlas.rotate(-p.a-p.skew);
    petal(atlas,p,0,0,p.a+p.skew,p.pitch,p.roll,1,0,1,true);
  });
  const head=buffer(940), flight=buffer(1,1,true), shades=buffer(232), dazzle=buffer(1), cast=buffer(1), focusLayer=buffer(1);
  const headScale=940/800;
  let lastHead='';
  function paintHead(m) {
    const {x,day,sun,turn,open,dusk,t}=m;
    const key=dusk+':'+min(t,dusk?1.65:1.592).toFixed(4);
    if(lastHead===key)return;
    lastHead=key;
    head.setTransform(headScale,0,0,headScale,470,470);
    head.clearRect(-400,-400,800,800);
    sepals(head,open,sun,turn);
    for(const p of petals){
      let size=1, roll=p.roll, tilt=p.pitch, a=p.a+turn, still=true;
      if(dusk){
        if(t>=p.loosen)continue;
        const loosen=ease(max(0,p.loosen-.29),p.loosen,t);
        tilt+=.22*loosen; roll+=.18*loosen*sin(p.a*5);
      } else {
        const start=.417+.91*p.order+.013*p.layer+.026*p.tint;
        const u=clamp((t-start)/.204);
        if(!u)continue;
        size=ease(0,.86,u)+.092*sin(PI*ease(.45,1,u));
        still=u===1;
        roll+=(1-u)*1.05;
        tilt+=(1-u)*1.18;
        a-=.27*(1-u);
      }
      const r=p.root+.5*p.length*size*cos(tilt);
      if(still) {
        head.save();
        head.translate(r*cos(a),r*sin(a));
        head.rotate(a+p.skew);
        const w=tileW/texel*cos(tilt)/cos(p.pitch),h=tileH/texel*cos(roll)/cos(p.roll);
        head.drawImage(atlas.canvas,p.sx,p.sy,tileW,tileH,-w*.5,-h*.5,w,h);
        head.restore();
      } else {
        petal(head,p,r*cos(a),r*sin(a),a+p.skew,tilt,roll,size,0,sun);
      }
    }
    head.save();
    head.rotate(m.discAngle);
    dot(head,0,0,157,radial(head,0,0,157,['#201008','#271004cc','#42160089','#42160000']));
    if(sun<1) {
      head.globalCompositeOperation='source-atop';
      head.fillStyle=rgb(32,10,0,.51*(1-sun)*open);
      head.fillRect(-520,-520,1040,1040);
      head.globalCompositeOperation='source-over';
      drawAt(head,navyDisc,0,0,325);
    }
    if(sun>0){
      head.globalAlpha=sun;
      drawAt(head,brownDisc,0,0,325);
    }
    head.restore();
    shades.clearRect(0,0,232,232);
    shades.filter='blur(3.7px)';
    shades.drawImage(head.canvas,0,0,232,232);
    shades.filter='none';
    shades.globalCompositeOperation='source-in';
    shades.fillStyle='#08070b'; shades.fillRect(0,0,232,232);
    shades.globalCompositeOperation='source-over';
  }
  function placeHead(m) {
    paintHead(m);
    ctx.save();
    if(m.sun<.05)ctx.clip(recess);
    ctx.globalAlpha=.65-m.sun*.349;
    drawAt(ctx,shades.canvas,m.x+mix(97,49,m.sun),mix(99,48,m.sun),800);
    ctx.restore();
    ctx.save();
    ctx.translate(m.x,0);
    ctx.rotate(breeze);
    const motion=m.dusk ? ease(.18,.54,m.t)*(1-ease(.57,.91,m.t)) : ease(.29,.68,m.t)*(1-ease(.74,1.03,m.t));
    if(motion>.16)ctx.filter='blur('+(scene.density*1.92*motion)+'px)';
    drawAt(ctx,head.canvas,0,0,800);
    ctx.restore();
  }

  function airborne(m){
    if(!m.dusk || m.t<=.028 || m.t>2.01)return false;
    const {w,h}=scene;
    const scale=flight.canvas.width/w;
    flight.setTransform(scale,0,0,scale,flight.canvas.width/2,flight.canvas.height/2);
    flight.clearRect(-w/2-2,-h/2-2,w+4,h+4);
    let count=0;
    for(const p of petals){
      const age=m.t-p.loosen;
      if(age<0)continue;
      const progress=clamp(age/(.93+.33*p.depth));
      if(progress>=1)continue;
      const a=p.a+spinOut(p.loosen);
      const theta=a+.475*sin(p.a*23)+.32*age;
      const reach=p.root+p.length*.5*cos(p.pitch+.22);
      const distance=p.speed*age*(1-.085*age)*settings.scatter;
      const drag=p.drift*age*.56;
      const x=duskX(p.loosen)+cos(a)*reach+distance*cos(theta)-drag*sin(theta)-67*age;
      const y=sin(a)*reach+distance*sin(theta)+drag*cos(theta)+age*age*131;
      if(abs(x)>w/2+210 || abs(y)>h/2+210)continue;
      count++;
      const lift=age*(1.28-.27*age);
      const tilt=p.pitch+.22+sin(lift*p.tumble*1.26)*.86;
      const roll=p.roll+.18*sin(p.a*5)+lift*p.twist;
      const yaw=a+p.skew+p.spin*lift+.56*age;
      const size=1-.11*ease(.015,.49,age)-.8*ease(.63,1,progress);
      flight.globalAlpha=1-ease(.75,1,progress);
      petal(flight,p,x,y,yaw,tilt,roll,size,age,m.sun);
    }
    if(!count)return false;
    if(m.day>.01) {
      const cw=cast.canvas.width,ch=cast.canvas.height;
      cast.clearRect(0,0,cw,ch);
      cast.filter='blur(4px)';
      cast.drawImage(flight.canvas,0,0,cw,ch);
      cast.filter='none';
      cast.globalCompositeOperation='source-in';
      cast.fillStyle='#1a1211'; cast.fillRect(0,0,cw,ch);
      cast.globalCompositeOperation='source-over';
      ctx.save(); ctx.globalAlpha=.24*m.day;
      ctx.drawImage(cast.canvas,-w/2+73,-h/2+68,w,h);
      ctx.restore();
    }
    return true;
  }
  function diffuse(source,blur) {
    const raster=focusLayer.canvas;
    focusLayer.clearRect(0,0,raster.width,raster.height);
    focusLayer.filter='blur('+blur*raster.width/scene.w+'px)';
    focusLayer.drawImage(source,0,0,raster.width,raster.height);
    focusLayer.filter='none';
    ctx.drawImage(raster,0,0,canvas.width,canvas.height);
  }
  function drawFlying() {
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    diffuse(flight.canvas,2.54);
    ctx.restore();
  }

  // Small pollen grains are separate from the lanterns that linger after dusk.
  const motes=Array.from({length:1550},()=>({
    angle:TAU*rand(), speed:.44+rand()*.88, phase:TAU*rand(),
    radius:rand(), delay:rand(), size:rand(), drift:rand()-.5,
    x:rand()-.5, y:rand()-.5, z:rand(),
  }));
  function sprite(colors) {
    const c=buffer(160);
    dot(c,80,80,80,radial(c,80,80,80,colors));
    return c.canvas;
  }
  const ember=sprite(['#ffdf9fff','#ffcf87ff','#ffbb58b9','#eb822f26','#ff852200']);
  const halo=sprite(['#ffa74785','#f28c3b44','#ef7c2920','#f3812508','#ff861800']);
  const haze=sprite(['#ffab5350','#ff994135','#f2903f1d','#fc883208','#ff963000']);
  const streak=sprite(['#ffd78cff','#ffb258e1','#ff98366b','#ff942120','#ff8d1700']);

  function pollen(m) {
    if(m.day>=1 && (!m.dusk || m.t<.083))return;
    if(!settings.lights)return;
    const count=Math.floor(settings.lights*7.7);
    const {w,h}=scene;
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    for(let i=0;i<count;i++){
      const p=motes[i];
      const age=m.t-.084-.63*p.delay;
      let dx,dy,x,y,alpha;
      if(m.dusk && age>0 && age<1.43){
        const a=p.angle+.49*age+p.drift;
        const distance=(92+age*710*p.speed)*settings.scatter;
        x=duskX(m.t-age)+cos(a)*distance;
        y=sin(a)*distance;
        const len=mix(10,53,p.radius)*ease(0,.31,age)*(1-ease(.39,1.38,age));
        dx=len*cos(a+.23); dy=len*sin(a+.23);
        alpha=(.072+.43*p.size)*ease(0,.22,age)*(1-ease(.49,1.34,age));
      } else {
        const t=clock*p.speed*.52+p.phase;
        x=p.x*w+cos(t)*22; y=p.y*h+sin(t)*27;
        const pull=m.dusk?0:ease(.03,.53,m.t)*(1-ease(.54,1,m.t));
        const vx=m.x-x,vy=-y;
        dx=1.3*sin(t)+.026*vy*pull; dy=1.75*cos(t)+.022*vx*pull;
        alpha=(.019+.149*p.size*p.size)*(1-m.day)*(1+pull);
        if(m.dusk)alpha*=ease(.9,1.83,m.t);
      }
      if(alpha<.009||abs(x)>w/2+60||abs(y)>h/2+60)continue;
      ctx.strokeStyle='#ffc279'; ctx.lineWidth=.83+1.77*p.z;
      ctx.globalAlpha=alpha;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-dx,y-dy); ctx.stroke();
    }
    ctx.restore();
  }
  function lightsLayer(ctx,m) {
    const {w,h}=scene;
    const n=Math.round(settings.lights*.54);
    ctx.save();
    ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    for(let i=0;i<n;i++){
      const p=motes[i];
      const time=clock*p.speed*.64+p.phase;
      const x0=p.x*(w+58)+sin(time)*53+sin(time*2.1)*11;
      const y0=p.y*(h+74)+cos(time*.85)*63;
      const dx=x0-m.x;
      const d=hypot(dx,y0);
      const a0=Math.atan2(y0,dx);
      const intro=.736+p.delay*.78;
      const appear=m.dusk?ease(intro,intro+.43,m.t):1;
      if(!appear)continue;
      // The approach is staggered. The moving light leads the petal that grows behind it.
      const start=p.delay*.64;
      const q=m.dusk?0:clamp((m.t-start)/(.58+p.size*.22));
      if(q>=1)continue;
      const u=ease(0,1,q);
      const angle=a0+u*(5.2+2.2*p.z);
      const r=mix(d,104,u);
      const x=m.x+r*cos(angle), y=r*sin(angle);
      const arcLength=min(.56,115/max(r,35))*sin(q*PI);
      const magnitude=appear*(1-ease(.77,1,q))*(1-ease(.95,1.34,m.t)*(m.dusk?0:1));
      const power=(.77+.16*cos(time*2.5)+.09*sin(time*4.1));
      const core=13+21*p.size;
      if(arcLength>.022){
        const end=angle+arcLength*.53;
        ctx.beginPath(); ctx.arc(m.x,0,r,end-arcLength,end);
        ctx.strokeStyle='#ffad54'; ctx.lineWidth=14+p.size*10;
        ctx.globalAlpha=clamp(magnitude*.097*settings.glow); ctx.stroke();
        ctx.lineWidth=4+p.size*6; ctx.strokeStyle='#ffc576';
        ctx.globalAlpha=magnitude*.67*(1-.66*m.day); ctx.stroke();
      }
      const moving=sin(q*PI);
      const nearness=pointer.inside ? exp(-hypot(x-pointer.x,y-pointer.y)*.008):0;
      const focus=ease(.91,3.92,settling);
      const intensity=clamp(.035+.36*focus+.17*nearness)*(1-.67*ease(0,.18,q))*(.35+.65*ease(110,255,d));
      if(settings.glow>0){
        ctx.globalAlpha=clamp(settings.glow*magnitude*(.22+.83*power)*intensity*(1-.86*moving));
        drawAt(ctx,haze,x,y,275+234*p.z);
        ctx.globalAlpha=clamp(settings.glow*magnitude*power*.58*(1-.64*moving));
        drawAt(ctx,halo,x,y,core*(3.7+1.3*p.z));
      }
      ctx.globalAlpha=clamp(magnitude*power*1.11*(1-.85*moving)*(1-.55*m.day));
      drawAt(ctx,ember,x,y,core*(1-.34*moving));
      if(q>.56 && settings.glow>0){
        ctx.globalAlpha=clamp(settings.glow*magnitude*ease(.56,.86,q)*.256);
        drawAt(ctx,streak,x,y,80);
      }
    }
    ctx.restore();
  }

  function nightLights(m) {
    if(!settings.lights || (m.dusk?m.t<.73:m.t>1.35))return;
    const {width:w,height:h}=dazzle.canvas;
    dazzle.setTransform(1,0,0,1,0,0);
    dazzle.clearRect(0,0,w,h);
    dazzle.setTransform(w/scene.w,0,0,h/scene.h,w*.5,h*.5);
    lightsLayer(dazzle,m);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalCompositeOperation='lighter';
    diffuse(dazzle.canvas, m.dusk?1.59:1.59+ease(.02,.45,m.t));
    ctx.restore();
  }

  function resize(){
    const w=max(1,innerWidth),h=max(1,innerHeight);
    const scale=min(w/1440,h/950);
    const resolution=min(devicePixelRatio||1,2.6,sqrt(2740000/(w*h)));
    canvas.width=Math.round(w*resolution); canvas.height=Math.round(h*resolution);
    scene.w=w/scale; scene.h=h/scale; scene.scale=scale;
    scene.density=canvas.width/scene.w;
    button.style.width=(2*(half+track)*scale)+'px';
    button.style.height=(2*track*scale)+'px';
    flight.canvas.width=Math.round(scene.w*min(.39,scene.density));
    flight.canvas.height=Math.round(scene.h*min(.39,scene.density));
    dazzle.canvas.width=Math.round(scene.w*min(.445,scene.density));
    dazzle.canvas.height=Math.round(scene.h*min(.445,scene.density));
    focusLayer.canvas.width=dazzle.canvas.width;
    focusLayer.canvas.height=dazzle.canvas.height;
    cast.canvas.width=Math.round(scene.w*.18);
    cast.canvas.height=Math.round(scene.h*.18);
    wash.canvas.width=canvas.width; wash.canvas.height=canvas.height;
    dayField=trackLayer(false); nightField=trackLayer(true);
    render();
  }

  let lastHit='';
  function updateHitArea(m) {
    const shift=Math.round(m.x*scene.scale), diameter=Math.round((282+380*m.open)*scene.scale);
    const key=shift+'/'+diameter;
    if(lastHit===key)return;
    lastHit=key;
    button.style.setProperty('--shift',shift+'px');
    button.style.setProperty('--diameter',diameter+'px');
  }
  function render() {
    const m=moment();
    background(m.day,m.x);
    const flying=airborne(m);
    placeHead(m);
    pollen(m);
    if(flying)drawFlying();
    nightLights(m);
    updateHitArea(m);
  }
  function requestDraw() {
    if(!raf && !document.hidden)raf=requestAnimationFrame(tick);
  }
  function tick(now) {
    raf=0;
    const dt=previous?max(0,now-previous)*.001*settings.speed:0;
    previous=now;
    if(!reduce.matches){
      clock+=dt;
      if(transition && !drag?.moved && dt>0){
        const length=transition.dusk?nightLength:dayLength;
        transition.t+=dark===transition.dusk?dt:-dt;
        if(transition.t>=length || transition.t<=0)transition=null;
      }
      if(transition?.dusk)settling=transition.t;
      else if(!transition)settling=dark?min(settling+dt,5):0;
      breeze=.008*sin(clock*1.28)+.003*sin(clock*2.37);
    }
    render();
    if(!reduce.matches)requestDraw();
  }
  function updateTheme() {
    button.setAttribute('aria-checked',String(dark));
    document.documentElement.dataset.theme=dark?'dark':'light';
  }
  function select(isNight) {
    if(isNight!==dark && !transition && !reduce.matches)transition={dusk:isNight,t:0};
    dark=isNight;
    if(reduce.matches){transition=null;settling=dark?5:0;}
    updateTheme(); requestDraw();
  }
  function play(){select(!dark);}
  function locate(e) {
    pointer.x=(e.clientX-innerWidth/2)/scene.scale;
    pointer.y=(e.clientY-innerHeight/2)/scene.scale;
    pointer.inside=true;
  }
  function dragTime(u) {
    // Inverse smoothstep keeps the head directly under the pointer when scrubbing.
    return mix(.083,.936,.5-Math.sin(Math.asin(1-2*clamp(u))/3));
  }
  button.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || drag || e.button!==0)return;
    locate(e);
    drag={id:e.pointerId,x:pointer.x,head:moment().x,moved:false};
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove',e=>{
    locate(e);
    if(!drag||e.pointerId!==drag.id)return;
    const dx=pointer.x-drag.x;
    if(abs(dx)*scene.scale>6)drag.moved=true;
    if(!drag.moved||reduce.matches)return;
    transition ||= {dusk:!dark,t:0};
    const dest=clamp(drag.head+dx,-half,half);
    transition.t=dragTime(.5+(transition.dusk?-dest:dest)/(2*half));
    requestDraw();
  });
  button.addEventListener('pointerleave',()=>{pointer.inside=false;});
  button.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    locate(e);
    const next=drag.moved ? (reduce.matches?pointer.x<0:moment().x<0) : !dark;
    drag=null;
    select(next);
  });
  function cancel(e){
    if(drag?.id===e.pointerId){drag=null;select(dark);}
  }
  button.addEventListener('pointercancel',cancel);
  button.addEventListener('lostpointercapture',cancel);
  button.addEventListener('click',e=>{if(!e.detail)play();});
  button.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault(); select(e.key==='ArrowLeft');
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(raf)cancelAnimationFrame(raf);
    previous=raf=0; requestDraw();
  });
  reduce.addEventListener('change',()=>{
    previous=breeze=0; select(dark);
  });
  window.addEventListener('resize',resize);
  window.effect={
    play,
    get dark(){return dark;},
    setOptions(patch) {
      for(const key of Object.keys(bounds)){
        if(Number.isFinite(patch?.[key]))settings[key]=clamp(patch[key],...bounds[key]);
      }
      requestDraw();
    }
  };
  settling=dark?5:0;
  updateTheme(); resize(); requestDraw();
})();
