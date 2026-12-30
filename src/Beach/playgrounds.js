'use strict';
// All four simulations use the same normalized desktop coordinates as the
// native icon rectangles. Time and random sources are explicit for replay.
function blocksPoint(o,x,y,p=0){
  return x>o.x-p&&x<o.x+o.w+p&&y>o.y-p&&y<o.y+o.h+p;
}
function inkParade(c,w,icons,canvas){
  const r=seed(1734),fields=groupsOf(icons,32),pens=[],paths=[],life=amount('linger');
  const palette=['#174b86','#d53948','#078672','#7247a5','#e08b14','#226eb1','#263c4b','#ee6935'];
  const state={pens,paths,fields,advance,show,tap,trace};
  c.fillStyle=ramp(c.createLinearGradient(0,0,w,1000),'#faf4e5','#fffef6','#f2e8d5');c.fillRect(0,0,w,1000);
  for(let i=0;i<42*w;i++){
    c.fillStyle=i%3?'#ac866316':'#fffedd88';c.fillRect(w*r(),1000*r(),.65+r()*2,.65);
  }
  for(let i=9;i<w;i+=24)for(let y=9;y<1000;y+=24)oval(c,i,y,.92,.92,'#657fa84d');
  for(const a of fields){
    const P=14,X=a.x-P,Y=a.y-P,A=a.w+2*P,B=a.h+2*P;
    panelRect(c,X,Y,A,B,10,'#ffe7a969');
    const ring=[];
    for(const [x,y,dx,dy] of [[X,Y,A,0],[X+A,Y,0,B],[X+A,Y+B,-A,0],[X,Y+B,0,-B]]){
      const n=Math.ceil((A+B)/17);
      for(let j=0;j<n;j++)ring.push([x+dx*j/n+r()*3,y+dy*j/n+r()*3]);
    }
    ring.push(ring[0]);
    for(let i=1;i<ring.length;i++)stroke(c,'#2d4d70c9',1.25+r()*1.15,...ring[i-1],...ring[i]);
    stroke(c,'#c8644fa3',2,X-3,Y+B-2,X+A*.36,Y+B+8,X+A+6,Y+B+3);
  }
  // Stroke alphabets, sampled with a small drift instead of printing text.
  const letters={
    h:'100807 0614334448',e:'0525443323130407183847',l:'201104071827',
    o:'23130407183847443323',w:'03081824284753',i:'13171828 1011',
    s:'431304152636271808',m:'03080513242825335458',u:'0307183744434847',
    n:'03080513334448',v:'03182843'
  };
  function handwriting(word){
    let x=0,all=[];
    for(const ch of word){
      for(const path of letters[ch].split(' ')){
        const line=[];
        for(let i=0;i<path.length;i+=2){
          const y=Number(path[i+1]);
          line.push([x+3.45*(Number(path[i])-.2*y),4.6*y+r()*1.9]);
        }
        all.push(line);
      }
      x+=20+r()*3;
    }
    return all;
  }
  function sketch(i){
    const circle=(a,b,u,v,phase=0)=>Array.from({length:43},(_,j)=>{
      const t=TAU*j/42+phase;return [a+u*Math.cos(t),b+v*Math.sin(t)];
    });
    if(i===0)return [circle(37,34,32,31),[[26,22],[26,31]],[[48,22],[48,31]],[[19,41],[27,49],[37,52],[47,50],[55,42]]];
    if(i===1)return [[[0,0],[32,65],[68,13],[37,44],[0,0],[95,28],[37,44],[32,65]]];
    if(i===2)return [Array.from({length:70},(_,j)=>{const a=TAU*j/69;return [40+38*Math.sin(a)**3,30-2.27*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))]})];
    if(i===3)return [Array.from({length:6},(_,j)=>[44+38*Math.sin(j*TAU*.4),44-39*Math.cos(j*TAU*.4)])];
    if(i===4)return [circle(38,34,10,10),...Array.from({length:7},(_,j)=>circle(38+21*Math.cos(j*TAU/7),34+21*Math.sin(j*TAU/7),12,12)),[[36,65],[36,82],[26,99]],[[32,90],[13,86],[11,76],[32,90]]];
    if(i===5)return [circle(42,43,20,20),...Array.from({length:12},(_,j)=>{
      const u=Math.cos(TAU*j/12),v=Math.sin(TAU*j/12);return [[42+u*26,43+v*26],[42+u*39,43+v*39]];
    })];
    if(i<11)return handwriting(['love','wow','sun','smile'][i-6]||'hello');
    return [Array.from({length:112},(_,j)=>[j*1.52,36+Math.sin(j*.19)*14+Math.cos(j*.17)*12+9*Math.sin(j*.05)])];
  }
  // Each pen follows a measured curve, independently of display refresh.
  // Lifted moves are separate from downstrokes, including between letters.
  const safe=(x,y)=>x>12&&x<w-12&&y>16&&y<985&&!fields.some(o=>blocksPoint(o,x,y,32));
  const clear=(x,y,u,v)=>{
    const n=Math.ceil(Math.hypot(u-x,v-y)/6)||1;
    for(let i=0;i<=n;i++)if(!safe(x+(u-x)*i/n,y+(v-y)*i/n))return false;
    return true;
  };
  const ease=a=>a*a*(3-2*a);
  function strokePath(line,down,rate){
    const pts=[],A=line[0],Z=line.at(-1);
    let len=0;
    for(let j=1;j<line.length;j++){
      const a=line[j-2]||A,b=line[j-1],d=line[j],e=line[j+1]||Z;
      const n=Math.max(2,Math.ceil(Math.hypot(d[0]-b[0],d[1]-b[1])/2.3));
      for(let i=j===1?0:1;i<=n;i++){
        const s=i/n,h=ease(s);
        const point=k=>b[k]+(d[k]-b[k])*h+.33*s*(1-s)*((1-s)*(d[k]-a[k])-s*(e[k]-b[k]));
        const x=point(0),y=point(1),last=pts.at(-1);
        if(last)len+=Math.hypot(x-last.x,y-last.y);
        pts.push({x,y,len});
      }
    }
    return {down,pts,len,duration:Math.max(down?.12:.16,len/rate*(down?1.13:1.6)),at:0,ix:0};
  }
  function propose(p,art,X,Y,U,V,first){
    const route=[];
    let px=p.x,py=p.y;
    for(const line of art){
      const xy=line.map(([x,y])=>[X+x*U-y*V+(r()-.5)*1.1,Y+x*V+y*U+(r()-.5)*1.3]);
      if(xy.some(q=>!safe(...q)))return;
      const [x,y]=xy[0],d=Math.hypot(x-px,y-py);
      if(!(first&&!route.length)&&d>.01){
        if(!clear(px,py,x,y))return;
        const bend=Math.min(30,.16*d)*(r()-.5)*2;
        const mid=[(px+x)*.5+(py-y)/d*bend,(py+y)*.5+(x-px)/d*bend];
        const move=strokePath([[px,py],mid,[x,y]],false,385);
        if(move.pts.some(z=>!safe(z.x,z.y)))return;
        route.push(move);
      }
      const part=strokePath(xy,true,p.speed);
      if(part.pts.some(z=>!safe(z.x,z.y)))return;
      route.push(part);
      [px,py]=xy.at(-1);
    }
    return route;
  }
  function duet(n){
    // Two inks meet at the edges of a star, a bloom, or a hot-air balloon.
    const arc=(x,y,a,b,start=0,end=TAU)=>Array.from({length:34},(_,i)=>{
      const u=start+(end-start)*i/33;return [x+Math.cos(u)*a,y+Math.sin(u)*b];
    });
    if(n%3===0)return [[arc(62,43,43,38),[[19,43],[26,68],[48,97],[76,97],[98,68],[105,43]]],
      [arc(62,43,20,38),[[37,84],[48,110],[76,110],[87,84]],[[46,112],[78,112],[74,127],[51,127],[46,112]]]];
    if(n%3===1)return [sketch(4).slice(1,8),[...sketch(4).slice(-2),arc(38,34,11,11),[[35,80],[59,63],[62,76],[35,80]]]];
    return [sketch(3),[arc(44,45,46,46),arc(44,45,50,50,.3,2.4)]];
  }
  function next(p,first){
    const partner=p.partner;
    const together=partner&&p.lead&&(first||(!partner.route&&partner.sleep<=0));
    const arts=together?duet(p.pairs):[sketch((p.id+7*p.round)%15)];
    const angle=(r()-.5)*(together?.34:.78),k=together?1.16:.91+.53*r(),U=Math.cos(angle)*k,V=Math.sin(angle)*k;
    const choices=[];
    for(let i=0;i<60;i++){
      const X=23+r()*(w-58),Y=74+r()*824;
      if(!safe(X,Y))continue;
      let cost=first?0:Math.hypot(p.x-X,p.y-Y);
      if(together&&!first)cost+=Math.hypot(partner.x-X,partner.y-Y);
      for(const q of pens)if(p!==q&&(!together||q!==partner)&&!q.hide&&Math.hypot(X-q.goalX,Y-q.goalY)<176)cost+=750;
      choices.push({X,Y,cost});
    }
    for(const {X,Y} of choices.sort((a,b)=>a.cost-b.cost)){
      const a=propose(p,arts[0],X,Y,U,V,first);
      if(!a)continue;
      const b=together&&propose(partner,arts[1],X,Y,U,V,first);
      if(together&&!b)continue;
      function start(q,route){
        q.route=route;q.goalX=X;q.goalY=Y;q.hide=false;q.round++;q.wait=0;q.idle=0;
        if(first){q.x=route[0].pts[0].x;q.y=route[0].pts[0].y}
      }
      start(p,a);
      if(together){
        start(partner,b);p.pairs++;partner.pairs++;
        const total=list=>list.reduce((v,s)=>v+s.duration,0);
        const end=Math.max(total(a),total(b));
        for(const list of [a,b]){
          const factor=Math.min(1.8,end/total(list));
          for(const s of list)s.duration*=factor;
        }
      }
      return;
    }
    p.wait=.45;
    if(together){p.partner=null;partner.partner=null}
  }
  let carry=0;
  function advance(dt){
    // Share one simulation clock across the whole crew, including pauses
    // and joint drawings, so 30 and 60 Hz replay exactly the same paths.
    carry+=dt;
    while(carry>=1/120-1e-10){stepPens(1/120);carry-=1/120}
  }
  function stepPens(dt){
    for(let i=paths.length-1;i>=0;i--)if((paths[i].age+=dt)>life+2)paths.splice(i,1);
    for(const p of pens){
      if(p.sleep>0){p.sleep=Math.max(0,p.sleep-dt);continue}
      if(p.wait>0){p.wait-=dt;continue}
      if(!p.route){
        p.idle+=dt;
        if(!p.partner||p.lead&&!p.partner.route||p.idle>1.75)next(p,p.hide);
        continue;
      }
      let left=dt;
      while(left>1e-8&&p.route){
        const s=p.route[0],use=Math.min(left,s.duration-s.at);
        s.at+=use;left-=use;p.t+=use;
        const u=clamp(s.at/s.duration),distance=s.len*(s.down?.34*u+.66*ease(u):ease(u));
        const points=s.pts;
        if(s.down&&(!s.line||s.line.age>life+2)){
          s.line={age:0,color:p.color,weight:p.weight,pts:[[p.x,p.y]],brush:p.brush};
          paths.push(s.line);
        }
        while(s.ix<points.length-2&&points[s.ix+1].len<=distance){
          const q=points[++s.ix];
          if(s.down)s.line.pts.push([q.x,q.y]);
        }
        const a=points[s.ix],b=points[s.ix+1],f=clamp((distance-a.len)/Math.max(.00001,b.len-a.len));
        p.x=a.x+(b.x-a.x)*f;p.y=a.y+(b.y-a.y)*f;
        p.lift=s.down?0:Math.sin(u*Math.PI);
        if(s.down){s.line.age=0;s.line.tip=[p.x,p.y]}
        const look=points[Math.min(points.length-1,s.ix+6)],back=points[Math.max(0,s.ix-4)];
        const heading=Math.atan2(look.y-back.y,look.x-back.x)-Math.PI/2+p.grip;
        // A damped wrist follows the tangent via the shorter arc.
        let delta=Math.atan2(Math.sin(heading-p.angle),Math.cos(heading-p.angle));
        const target=p.angle+delta;
        for(let h=use;h>1e-8;){
          const step=Math.min(h,1/120);h-=step;
          p.omega+=((target-p.angle)*99-17*p.omega)*step;
          p.angle+=clamp(p.omega,-5,5)*step;
        }
        if(u>=1-1e-9){
          if(s.down){s.line.pts.push([p.x,p.y]);s.line.tip=null}
          p.route.shift();
          if(!p.route.length){p.route=null;p.wait=.11+r()*.19}
        }
      }
    }
  }
  function tap(x,y){
    for(const p of pens)if(!p.hide&&Math.hypot(x-p.x,y-p.y)<242){
      p.turn=p.angle+Math.atan2(Math.sin(1.54-p.angle),Math.cos(1.54-p.angle));
      p.sleep=p.total=3.1+r()*1.15;
    }
    return true;
  }
  let cursor=null;
  function trace(x,y,begin,color,weight,rainbow){
    if(!Number.isFinite(x+y))return;
    if(begin){
      cursor=safe(x,y)?{x,y,hue:Math.round((x+y)%360),length:0}:null;return;
    }
    if(!cursor)return;
    const q=cursor,d=Math.hypot(q.x-x,q.y-y);
    if(d<1.1)return;
    if(!clear(q.x,q.y,x,y)){
      q.x=x;q.y=y;q.line=null;return;
    }
    if(!q.line||q.line.pts.length>256||q.line.age>life||rainbow&&q.length>15){
      q.line={age:0,weight,manual:true,pts:[[q.x,q.y]],color:rainbow?'hsl('+q.hue+' 76% 44%)':color};
      paths.push(q.line);q.hue=(q.hue+10)%360;q.length=0;
    }
    q.length+=d;q.line.pts.push([x,y]);q.line.age=0;q.x=x;q.y=y;
  }
  // Cache completed pen strokes as native paths. The animated tip stays
  // separate, so an advancing brush needs only one new segment per sample.
  function pathInk(c,line){
    const pts=line.pts;
    if(!line.cached){
      line.cached=new Path2D();line.cached.moveTo(...pts[0]);line.n=1;
    }
    function append(path,from,to,i){
      if(!line.brush){path.lineTo(...to);return}
      const angle=Math.atan2(to[1]-from[1],to[0]-from[0]);
      const rad=.5*line.weight*(.46+.27*Math.sin(i*.107)+.22*Math.abs(Math.sin(.59+angle)));
      const dx=rad*Math.sin(angle),dy=rad*Math.cos(angle);
      path.moveTo(from[0]+dx,from[1]-dy);
      path.arc(to[0],to[1],rad,angle-Math.PI/2,angle+Math.PI/2);
      path.arc(from[0],from[1],rad,angle+Math.PI/2,angle+1.5*Math.PI);path.closePath();
    }
    for(;line.n<pts.length;line.n++)append(line.cached,pts[line.n-1],pts[line.n],line.n);
    c.fillStyle=c.strokeStyle=line.color;c.lineWidth=line.weight;
    if(line.brush)c.fill(line.cached);else c.stroke(line.cached);
    if(line.tip)stroke(c,line.color,line.weight*(line.brush?.58:1),...pts.at(-1),...line.tip);
  }
  function barrel(c,p,b,L){
    const metal=ramp(c.createLinearGradient(-b,0,b,0),'#566977','#f8f6df','#90a3b2','#485768');
    if(p.brush){
      const lacquer=ramp(c.createLinearGradient(-b,0,b,0),'#392122','#e89d45','#963e1f','#381b26');
      c.beginPath();c.moveTo(-b*.74,-32);c.quadraticCurveTo(-b,-L*.65,-2,-L-13);
      c.quadraticCurveTo(0,-L-19,2,-L-13);c.quadraticCurveTo(b,-L*.65,b*.74,-32);
      c.fillStyle=lacquer;c.fill();
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-b*.3,-7,-b*1.4,-12,-b*.82,-24);
      c.lineTo(b*.82,-24);c.bezierCurveTo(b*1.44,-12,b*.78,-5,0,0);
      c.fillStyle=ramp(c.createLinearGradient(0,0,0,-24),p.color,p.color,'#5b3324','#d7854b');c.fill();
      for(let j=-2;j<=2;j++)stroke(c,'#fff6dc62',.62,j*.6,-5,j*2.1,-13,j*1.8,-23);
      panelRect(c,-b,-40,b*2,18,1.8,metal);
      for(const y of [-37,-34,-25])stroke(c,'#4e5056a3',.9,-b,y,b,y);
      stroke(c,'#ffdea5a8',1.45,-b*.4,-43,-1,-L-7);
    }else{
      polygon(c,p.weight>3?'#363b47':'#e6b987',-b,-17,0,1,b,-17);
      polygon(c,p.color,-2.5,-6,0,1,2.4,-6);
      panelRect(c,-b,-L,b*2,L-15,2,ramp(c.createLinearGradient(-b,0,b,0),'#152a3a',p.color,p.color,'#283041'));
      panelRect(c,-b*.48,-L+1,b*.34,L-17,1,'#ffffff51');
      panelRect(c,-b-1,-L-3,b*2+2,18,3,p.weight>3?'#354051':'#f98578');
      panelRect(c,-b-1,-L+12,b*2+2,5,1,metal);
      if(p.weight>3){
        panelRect(c,-b+2,-L+2,3,23,1.5,'#c8d6dd');
        for(let i=0;i<4;i++)stroke(c,'#fffad3bc',1,-b+2,-24-i*3,b-2,-24-i*3);
      }
    }
  }
  function show(c,t){
    c.save();c.lineCap='round';c.lineJoin='round';
    for(const line of paths){
      c.globalAlpha=.89*clamp((life+1.6-line.age)/1.9);
      if(typeof Path2D!=="undefined"){pathInk(c,line);continue}
      const points=line.pts;
      c.strokeStyle=line.color;
      if(line.brush){
        for(let i=1;i<=points.length;i++){
          const to=points[i]||line.tip;if(!to)break;
          const from=points[i-1];
          const pressure=.46+.27*Math.sin(i*.107)+.22*Math.abs(Math.sin(.59+Math.atan2(to[1]-from[1],to[0]-from[0])));
          stroke(c,line.color,line.weight*pressure,...from,...to);
        }
      }else{
        c.lineWidth=line.weight;c.beginPath();c.moveTo(...points[0]);
        for(let j=1;j<points.length;j++)c.lineTo(...points[j]);
        if(line.tip)c.lineTo(...line.tip);
        c.stroke();
      }
    }
    c.globalAlpha=1;
    for(const p of pens){
      if(p.hide)continue;
      const f=clamp(p.sleep>0?Math.min((p.total-p.sleep)*3,p.sleep*2.7):0),fall=ease(f);
      const a=p.angle+fall*(p.turn-p.angle),L=(77+fall*37)*p.scale;
      // The wrist tilts more upright near an icon, including during a fall.
      let len=L;
      const sa=Math.sin(a),ca=Math.cos(a);
      for(let j=14;j<=L;j+=5){
        const x=p.x+sa*j,y=p.y-ca*j;
        if(fields.some(o=>blocksPoint(o,x,y,23))){
          len=Math.max(12,j-6);break;
        }
      }
      c.save();c.translate(p.x,p.y);
      const b=p.brush?4+p.weight*.32:p.weight>3?9:4.7+p.weight*.36;
      const z=8*p.lift*(1-fall);
      stroke(c,'#5341332a',b*2.35,2+z,2+z,Math.sin(a)*len+23*(1-fall)+z,-Math.cos(a)*len+9+z);
      stroke(c,'#39242032',b*1.6,1+z,1+z,Math.sin(a)*len+17*(1-fall)+z,-Math.cos(a)*len+6+z);
      c.translate(0,-z);c.rotate(a);c.scale(1,len/L);
      if(canvas&&fall===0){
        p.art??=stamp(canvas,26,124,g=>{g.translate(0,59);barrel(g,p,b,L)},4);
        c.drawImage(p.art,-13,-121,26,124);
      }else barrel(c,p,b,L);
      c.restore();
      if(f>.8){c.fillStyle='#2e5379';c.font='italic bold 16px serif';c.fillText('z Z',p.x+20,p.y-31+5*Math.sin(t*4))}
    }
    c.restore();
  }
  for(let id=0;id<amount('pens');id++){
    pens.push({id,x:0,y:0,t:0,round:0,wait:0,sleep:0,hide:true,pairs:0,idle:0,omega:0,lift:0,
      brush:id%4===1,weight:[4.6,8.5,1.65,2.7,5.4,5.2,2.1][id%7],color:palette[id%8],turn:1.55,
      scale:.91+r()*.24,grip:(r()-.5)*1.5,angle:r()*TAU,speed:91+r()*75});
  }
  if(pens.length>=2){pens[0].partner=pens[1];pens[0].lead=true;pens[1].partner=pens[0]}
  for(const p of pens)if(p.hide)next(p,true);
  for(let i=0;i<95;i++)advance(1/48);
  return state;
}

// A bed of spring-mounted spheres with projected circle contacts.
function ballPit(c,w,icons,canvas,scale){
  const r=seed(2922),balls=[],white=[],sprites=[],pitch=Math.max(amount('diameter'),Math.sqrt(w*1000/1550));
  const colors=[['#ffac80','#ff5338','#91123a'],['#fff488','#ffc537','#dd6310'],['#85f6ff','#12c0da','#175692'],['#ff9bce','#fb4e8d','#9a2471'],['#b2a1ff','#716af8','#422892'],['#baffcd','#35dba5','#0d806e'],['#a4d3ff','#548cff','#2236b8']];
  c.fillStyle='#192646';c.fillRect(0,0,w,1000);
  function sphere(ctx,x,y,radius,colors,plain=false){
    ctx.save();ctx.translate(x,y);ctx.scale(radius,radius);
    const [a,b,d]=colors;
    oval(ctx,0,0,1,1,ramp(ctx.createRadialGradient(-.36,-.45,.02,0,0,1.05),a,b,b,d));
    if(plain){
      const porcelain=ctx.createRadialGradient(-.36,-.46,.04,-.08,-.09,1.16);
      for(const [d,tint] of [[0,'#ffffff'],[.36,'#f3fcff'],[.63,'#e1e9fa'],[.79,'#c7cde8'],[.925,'#929cc0'],[1,'#cbdcf9']])porcelain.addColorStop(d,tint);
      oval(ctx,0,0,1,1,porcelain);
      haze(ctx,-.48,-.52,.38,.26,'#ffffffeb',-.5);
      oval(ctx,-.46,-.57,.196,.079,'#ffffffee',-.63);
      oval(ctx,-.21,-.714,.054,.039,'#ffffffed',-.46);
      ctx.strokeStyle='#fcffff8a';ctx.lineWidth=.024;ctx.beginPath();ctx.arc(0,0,.953,2.77,4.76);ctx.stroke();
      ctx.strokeStyle='#fff9ff8a';ctx.lineWidth=.017;ctx.beginPath();ctx.arc(0,0,.955,.55,2.12);ctx.stroke();
    }else{
      haze(ctx,-.36,-.49,.46,.34,'#ffffff8e',-.6);
      oval(ctx,-.41,-.52,.185,.092,'#ffffffe2',-.57);
      oval(ctx,-.19,-.6,.045,.053,'#ffffffc0');
      ctx.strokeStyle='#fffbf02a';ctx.lineWidth=.04;ctx.beginPath();ctx.arc(0,0,.92,.35,1.55);ctx.stroke();
    }
    ctx.restore();
  }
  for(const color of colors){
    const px=Math.ceil(Math.max(98,scale*pitch*1.6)),buffer=canvas(px,px),b=buffer.getContext('2d');
    b.scale(px/3,px/3);haze(b,1.67,1.82,1.29,1.18,'#0e112de6');
    sphere(b,1.5,1.5,1,color);sprites.push(buffer);
  }
  // Irregular close packing. The centre and radius used for contact are
  // exactly those painted, including the perspective change during flight.
  for(let row=0;row*pitch*.884<1000+pitch;row++)for(let i=-1;i*pitch<w+pitch;i++){
    const ox=(i+.5*(row%2)+.18*Math.sin(row*.84)+.28*(r()-.5))*pitch*1.018;
    const oy=(row*.884+.12*Math.sin(i*.65)+.23*(r()-.5))*pitch;
    const size=pitch*(.452+r()*.083);
    balls.push({x:ox,y:oy,X:ox,Y:oy,ox,oy,size,R:size,goal:size,from:size,
      vx:0,vy:0,z:0,vz:0,id:Math.floor(r()*colors.length),depth:r()});
  }
  balls.sort((a,b)=>a.depth-b.depth);
  const cell=pitch*1.18,stride=Math.ceil(w/cell)+11;
  const heads=new Int32Array(stride*(Math.ceil(1000/cell)+11)),next=new Int32Array(balls.length);
  const gap=.32;
  // Resolve penetration as well as velocity. White balls are heavy, with
  // spring-loaded centres and a short leash so their icons never move.
  function solve(list,anchors,impulse,finish=false){
    heads.fill(-1);
    for(let i=0;i<list.length;i++){
      const b=list[i];
      if(!b.R)continue;
      for(const o of anchors){
        const limit=o.R+b.R+gap,dx=b.x-o.x,dy=b.y-o.y;
        if(!o.R||Math.abs(dx)>=limit||Math.abs(dy)>=limit)continue;
        const ds=dx*dx+dy*dy;
        if(ds>=limit*limit)continue;
        const d=Math.sqrt(ds);
        if(finish){b.fit=Math.min(b.fit,Math.max(0,d-o.R-gap));continue}
        const nx=d?dx/d:1,ny=d?dy/d:0;
        b.x+=nx*(limit-d);b.y+=ny*(limit-d);
        if(impulse){
          const recoil=clamp((b.R/o.R)**2,.035,.28);
          const kick=Math.min(0,(b.vx-o.vx)*nx+(b.vy-o.vy)*ny)*1.45/(1+recoil);
          b.vx-=nx*kick;b.vy-=ny*kick;o.vx+=nx*kick*recoil;o.vy+=ny*kick*recoil;
        }
      }
      const col=clamp(5+Math.floor(b.x/cell),1,stride-2);
      const row=clamp(5+Math.floor(b.y/cell),1,heads.length/stride-2);
      const key=col+stride*row;
      for(let y=key-stride;y<=key+stride;y+=stride)for(let k=y-1;k<=y+1;k++){
        for(let m=heads[k];m!==-1;m=next[m]){
          const q=list[m],dx=b.x-q.x,dy=b.y-q.y,ds=dx*dx+dy*dy;
          const limit=b.R+q.R+gap;
          if(ds>=limit*limit)continue;
          const d=Math.sqrt(ds);
          if(finish){
            // A dense cluster may still be under pressure after the bounded
            // solver. Share any remaining compression between both skins.
            const ratio=Math.max(0,d-gap)/(b.R+q.R);
            b.fit=Math.min(b.fit,b.R*ratio);q.fit=Math.min(q.fit,q.R*ratio);
            continue;
          }
          const nx=d?dx/d:1,ny=d?dy/d:0;
          const a=q.R*q.R/(q.R*q.R+b.R*b.R),push=limit-d;
          b.x+=nx*push*a;b.y+=ny*push*a;q.x-=nx*push*(1-a);q.y-=ny*push*(1-a);
          if(impulse){
            const kick=Math.min(0,(b.vx-q.vx)*nx+(b.vy-q.vy)*ny)*1.35;
            b.vx-=nx*kick*a;b.vy-=ny*kick*a;q.vx+=nx*kick*(1-a);q.vy+=ny*kick*(1-a);
          }
        }
      }
      next[i]=heads[key];heads[key]=i;
    }
  }
  function fit(list,anchors){
    for(const b of list)b.fit=b.R;
    solve(list,anchors,false,true);
    for(const b of list)b.R=b.fit;
  }
  // Merge reservations that cannot fit side by side even with full recoil.
  function islands(anchors){
    const groups=[];
    for(const a of groupsOf(anchors,42)){
      let {x,y,w,h}=a;
      for(let i=0;i<groups.length;){
        const o=groups[i];
        if(Math.hypot(x+w/2-o.x,y+h/2-o.y)>=Math.hypot(w,h)/2+17+o.R+15){i++;continue}
        const l=Math.min(x,o.l),u=Math.min(y,o.u);
        w=Math.max(x+w,o.l+o.w)-l;h=Math.max(y+h,o.u+o.h)-u;
        x=l;y=u;groups.splice(i,1);i=0;
      }
      groups.push({l:x,u:y,w,h,x:x+w/2,y:y+h/2,R:Math.hypot(w,h)/2+17});
    }
    return groups;
  }
  // Relax the initial jitter once. These coordinates remain the exact
  // unoccupied rest pose even after many edits and layout reversals.
  for(let i=0;i<32;i++)solve(balls,[],false);
  fit(balls,[]);
  for(const b of balls){b.ox=b.x;b.oy=b.y;b.size=b.R}
  let fade=1;
  function rehome(anchors,snap=false){
    const goals=islands(anchors),unclaimed=new Set(white),matched=new Map();
    // Keep exact matches first. When a folder joins a neighbour or moves
    // less than a diameter, roll the existing sphere into the new space.
    // Two separate growth animations here would leave a hole, then pop.
    for(const goal of goals){
      const same=white.find(v=>unclaimed.has(v)&&Math.abs(v.X-goal.x)<.01&&Math.abs(v.Y-goal.y)<.01);
      if(same){matched.set(goal,same);unclaimed.delete(same)}
    }
    for(const goal of goals){
      const {x:X,y:Y,R}=goal;
      let o=matched.get(goal);
      if(!o){
        let nearest=Infinity;
        for(const v of unclaimed){
          const d=Math.hypot(X-v.x,Y-v.y);
          if(v.R>0&&d<R+v.R+gap&&d<nearest){o=v;nearest=d}
        }
      }
      if(!o){
        o={x:X,y:Y,X,Y,R:0,alpha:0,vx:0,vy:0,contacts:[]};
        white.push(o);
      }
      o.X=X;o.Y=Y;o.dest=R;unclaimed.delete(o);
    }
    for(const o of unclaimed){o.dest=0;o.X=o.x;o.Y=o.y}
    for(const o of white){
      o.px=o.startX=o.x;o.py=o.startY=o.y;
      o.from=o.R;o.opacity=o.alpha;o.contacts=[];
      const reach=Math.max(o.R,o.dest)+3.6*pitch+Math.hypot(o.x-o.X,o.y-o.Y);
      for(const b of balls)if((b.ox-o.X)**2+(b.oy-o.Y)**2<reach*reach)o.contacts.push(b);
    }
    const bed=balls.map(b=>({x:b.ox,y:b.oy,R:b.size}));
    for(const b of bed)for(const o of goals){
      if((b.x-o.x)**2+(b.y-o.y)**2<(o.R+.12*b.R)**2){b.R=0;break}
    }
    // Compute a valid resting pose only when the layout changes.
    if(goals.length){
      for(let i=0;i<28;i++)solve(bed,goals,false);
      fit(bed,goals);
    }
    for(let i=0;i<balls.length;i++){
      const b=balls[i],p=bed[i];
      b.X=p.x;b.Y=p.y;b.from=b.R/(1+.075*Math.min(1,b.z/210));b.goal=p.R;
    }
    fade=snap?1:0;
    if(snap)settle();else state.active=Math.max(state.active,3.8);
  }
  function settle(){
    for(const b of balls){
      b.x=b.X;b.y=b.Y;b.R=b.goal;b.z=b.vx=b.vy=b.vz=0;
    }
    for(const o of white){o.x=o.X;o.y=o.Y;o.vx=o.vy=0;o.R=o.dest;o.alpha=1}
    state.active=0;
  }
  function tap(x,y){
    for(const b of balls){
      if(!b.R)continue;
      const d=Math.hypot(b.x-x,b.y-y),force=clamp(1-d/Math.max(306,pitch*4.25));
      if(!force)continue;
      const a=Math.atan2(b.y-y,b.x-x)+(r()-.5)*.49;
      b.vx+=Math.cos(a)*force*990;b.vy+=Math.sin(a)*force*990;b.vz=(483+r()*425)*Math.sqrt(force);
    }
    for(const o of white){
      const d=Math.hypot(x-o.x,y-o.y),p=clamp(1-d/(o.R+120))*68;
      const a=Math.atan2(o.y-y,o.x-x);
      o.vx+=p*Math.cos(a);o.vy+=p*Math.sin(a);
    }
    state.active=4.8;return true;
  }
  function advance(dt){
    if(state.active<=0||dt<=0)return;
    const sub=Math.max(1,Math.ceil(dt*60)),step=dt/sub;
    for(let n=0;n<sub;n++){
      state.active-=step;
      if(state.active<=0){settle();return}
      fade=Math.min(1,fade+step/1.04);
      const t=fade*fade*(3-2*fade);
      for(let j=white.length-1;j>=0;j--){
        const o=white[j];
        if(fade===1&&!o.dest){white.splice(j,1);continue}
        o.R=o.from+(o.dest-o.from)*t;o.alpha=o.opacity+((o.dest?1:0)-o.opacity)*t;
        if(o.px!==o.X||o.py!==o.Y){
          const px=o.X+(o.startX-o.X)*(1-t),py=o.Y+(o.startY-o.Y)*(1-t);
          o.x+=px-o.px;o.y+=py-o.py;o.px=px;o.py=py;
        }
        o.vx+=((o.px-o.x)*68-o.vx*8.6)*step;o.vy+=((o.py-o.y)*68-o.vy*8.6)*step;
        o.x+=o.vx*step;o.y+=o.vy*step;
        const d=Math.hypot(o.x-o.px,o.y-o.py);
        if(d>7){o.x=o.px+(o.x-o.px)*7/d;o.y=o.py+(o.y-o.py)*7/d;o.vx*=.61;o.vy*=.61}
      }
      // Repeated drags can interrupt a split or a merge. Reserve the older
      // sphere's space until its neighbour can grow without crossing it.
      if(fade<1)for(let i=1;i<white.length;i++)for(let j=0;j<i;j++){
        const a=white[j],b=white[i];
        if(!a.R||!b.R)continue;
        const room=Math.hypot(a.x-b.x,a.y-b.y)-gap;
        if(room>=a.R+b.R)continue;
        if(a.from>=b.from)b.R=Math.max(0,room-a.R);
        else a.R=Math.max(0,room-b.R);
      }
      for(const b of balls){
        const nominal=b.from+(b.goal-b.from)*t;
        if(nominal<.2){b.R=0;b.x=b.X;b.y=b.Y;b.vx=b.vy=b.vz=b.z=0;continue}
        const lastZ=b.z;
        b.vz-=1480*step;b.z+=b.vz*step;
        if(b.z<0){b.z=0;b.vz=b.vz< -86?-b.vz*.33:0}
        const drag=b.z>10?3.3:8.2;
        b.vx+=((b.X-b.x)*19-drag*b.vx)*step;b.vy+=((b.Y-b.y)*19-drag*b.vy)*step;
        b.x+=b.vx*step;b.y+=b.vy*step-(b.z-lastZ)*.16;
        b.R=nominal*(1+.075*Math.min(1,b.z/210));
        const left=Math.min(-pitch,b.X),right=Math.max(w+pitch,b.X);
        const top=Math.min(-pitch,b.Y),bottom=Math.max(1000+pitch,b.Y);
        if(b.x<left||b.x>right)b.vx*=-.58;
        if(b.y<top||b.y>bottom)b.vy*=-.58;
        b.x=clamp(b.x,left,right);b.y=clamp(b.y,top,bottom);
        if(fade<1)for(const o of white){
          if(!o.R)continue;
          const dx=b.x-o.x,dy=b.y-o.y;
          if(dx*dx+dy*dy>= (o.R+b.R)**2)continue;
          if(!b.goal||!b.from)b.R=Math.min(b.R,Math.max(0,Math.sqrt(dx*dx+dy*dy)-o.R-gap));
        }
      }
      solve(balls,white,true);
      if(state.active<.88){
        const k=step/(state.active+step);
        for(const b of balls){b.x+=(b.X-b.x)*k;b.y+=(b.Y-b.y)*k}
      }
    }
    solve(balls,white,false);
    fit(balls,white);
  }
  function show(c){
    for(const b of balls){
      const R=b.R;
      if(R<.2||b.x< -R*1.5||b.x>w+R*1.5||b.y< -R*1.5||b.y>1000+R*1.5)continue;
      if(b.z>1)haze(c,b.x+9,b.y+12+b.z*.16,R*1.42,R,'#1416329a');
      c.drawImage(sprites[b.id],b.x-R*1.5,b.y-R*1.5,R*3,R*3);
    }
    for(const o of white){
      if(o.R<1)continue;
      c.save();c.globalAlpha=o.alpha;
      haze(c,o.x+9,o.y+14,o.R*1.22,o.R*1.24,'#0d1536d6');
      sphere(c,o.x,o.y,o.R,['#ffffff','#fff','#dde5ed'],true);
      c.beginPath();c.arc(o.x,o.y,o.R-.5,0,TAU);c.clip();
      for(const b of o.contacts){
        if(!b.R||b.z>20)continue;
        const dx=b.x-o.x,dy=b.y-o.y,d=dx*dx+dy*dy;
        if(d>(o.R+1.75*b.R)**2||!d)continue;
        const k=o.R/Math.sqrt(d);
        haze(c,o.x+dx*k,o.y+dy*k,b.R*.84,b.R*.61,colors[b.id][1]+'55',Math.atan2(dy,dx)+1.57);
      }
      c.restore();
    }
  }
  const state={balls,white,active:0,advance,show,tap,rehome};
  rehome(icons,true);
  return state;
}

// Lantern Run. An amber firefly gathers light seeds between patrolling
// sentinels. Both the artwork and the pathfinder use the same carved graph.
function lanternRun(c,w,icons){
  const r=seed(67921),cols=Math.max(3,Math.round(w/72)),rows=14,U=w/cols,V=1000/rows;
  const homes=groupsOf(icons,32),nodes=[],grid=[];
  const within=(a,b)=>a>=0&&a<cols&&b>=0&&b<rows;
  for(let j=0;j<rows;j++){
    grid[j]=[];
    for(let i=0;i<cols;i++){
      const x=(i+.5)*U,y=(j+.5)*V;
      if(homes.some(o=>blocksPoint(o,x,y,43)))continue;
      const n={x,y,i,j,id:nodes.length,links:[],adj:[],glow:true,crystal:(i+3*j)%9===4&&(i*7+j)%3!==1};
      nodes.push(n);grid[j][i]=n;
    }
  }
  for(const n of nodes)for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const q=within(n.i+a,n.j+b)&&grid[n.j+b][n.i+a];if(q)n.adj.push(q);
  }
  const link=(a,b)=>{if(!a.links.includes(b)){a.links.push(b);b.links.push(a)}};
  let area=[];
  for(const start of nodes){
    if(start.seen)continue;
    const stack=[start],group=[start];start.seen=true;
    while(stack.length){
      const n=stack.at(-1),options=n.adj.filter(q=>!q.seen);
      if(!options.length){stack.pop();continue}
      const q=options[Math.floor(options.length*r())];
      q.seen=true;link(n,q);stack.push(q);group.push(q);
    }
    if(group.length>area.length)area=group;
  }
  for(const n of nodes)for(const q of n.adj)if(n.links.length===1||r()<.185)link(n,q);
  const routes=area.flatMap(n=>n.links.filter(q=>n.id<q.id).map(q=>[n,q]));
  c.fillStyle=ramp(c.createLinearGradient(0,0,w,1000),'#160e39','#10102d','#280e41');c.fillRect(0,0,w,1000);
  for(let i=0;i<3000;i++)oval(c,w*r(),r()*1000,.6,.7,'#c9dded35');
  const radius=Math.min(U,V)*.329;c.lineCap='round';c.lineJoin='round';
  for(const [d,color] of [[20,'#702cff19'],[15,'#623bfa50'],[10,'#4320a5'],[7,'#6755ec'],[5,'#4adeff'],[2.2,'#3151c0'],[0,'#080c22']]){
    c.strokeStyle=color;c.lineWidth=2*radius+d;c.beginPath();
    for(const [n,q] of routes){c.moveTo(n.x,n.y);c.lineTo(q.x,q.y)}
    c.stroke();
  }
  for(const n of area){
    if(n.links.length===1){
      c.save();c.translate(n.x,n.y);
      for(let j=0;j<4;j++){c.rotate(Math.PI/2);stroke(c,'#ee6fb2',1.8,11,-7,15,0,11,7)}
      c.restore();
    }
  }
  for(const o of homes){
    const x=o.x-13,y=o.y-13,W=o.w+26,H=o.h+26;
    panelRect(c,x,y,W,H,15,'#2c2348','#c583ff',2.4);
    panelRect(c,x+6,y+6,W-12,H-12,11,'#443669','#9376c5',1);
    for(const dir of [-1,1]){
      const u=x+W*.5;
      for(let k=0;k<3;k++)stroke(c,'#fb82c7',2,u+dir*(10+k*8),y+H-4,u+dir*(5+k*8),y+H-9);
      panelRect(c,u-15,y-2,30,4,2,'#8efaff');
    }
  }
  const state={area,homes,agents:[],go:null,charge:0,round:0,delay:0,bursts:[],advance,show,tap};
  const nearest=(x,y)=>area.reduce((best,n)=>!best||Math.hypot(n.x-x,n.y-y)<Math.hypot(best.x-x,best.y-y)?n:best,null);
  function distances(sources){
    const d=new Float32Array(nodes.length).fill(1e4),q=[...sources];
    for(const o of sources)d[o.id]=0;
    for(let i=0;i<q.length;i++)for(const p of q[i].links)if(d[p.id]>d[q[i].id]+1){d[p.id]=d[q[i].id]+1;q.push(p)}
    return d;
  }
  function restart(){
    if(!area.length)return;
    for(const n of area)n.glow=true;
    state.round++;state.go=null;state.agents=[];state.charge=0;state.bursts=[];
    function spawn(n,rate){state.agents.push({at:n,to:n,prev:n,x:n.x,y:n.y,rate,tail:[]})}
    spawn(nearest(w*.47,480),172);
    for(let j=0;j<amount('hunters')&&j<area.length/12;j++){
      const costs=distances(state.agents.map(b=>b.at));
      const n=area.reduce((a,b)=>costs[a.id]>costs[b.id]?a:b);
      if(costs[n.id]<4)break;spawn(n,90+r()*26);
    }
    state.left=area.length;
  }
  function tap(x,y){
    const goal=nearest(x,y);
    if(!goal)return false;
    state.go={node:goal,costs:distances([goal]),life:11};return true;
  }
  function decide(b,j){
    const n=b.at,player=state.agents[0];
    if(!n.links.length)return n;
    if(j){
      const d=distances([j%2?player.to:player.at]);
      const opts=n.links.filter(o=>o!==b.prev);
      if(!opts.length)return n.links[0];
      if(r()<.32)return opts[Math.floor(r()*opts.length)];
      return opts.reduce((a,q)=>d[a.id]<d[q.id]?a:q);
    }
    if(n.glow){
      n.glow=false;state.left--;
      state.bursts.push({x:n.x,y:n.y,t:0,crystal:n.crystal});
      if(n.crystal&&state.left<area.length-1)state.charge=2.65;
    }
    if(n===state.go?.node)state.go=null;
    const danger=distances(state.agents.slice(1).flatMap(a=>[a.at,a.to]));
    const targets=state.go?.costs||distances(area.filter(o=>o.glow));
    const evaluate=o=>{
      let value=(o.glow?3:0)-(o===b.prev?4:0)-targets[o.id]*(state.go?9:3)+r();
      const escape=Math.max(...o.links.map(p=>Math.min(7,danger[p.id])));
      return value+escape*.58-(danger[o.id]===0?300:danger[o.id]===1?98:danger[o.id]===2?23:0)-(o.links.length===1?14:0);
    };
    return n.links.map(q=>[q,evaluate(q)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  function advance(dt){
    if(!state.agents.length||dt<=0)return;
    if(state.delay>0){state.delay-=dt;if(state.delay<=0)restart();return}
    if(state.go&&(state.go.life-=dt)<=0)state.go=null;
    state.charge=Math.max(0,state.charge-dt);
    for(const spark of state.bursts)spark.t+=dt;
    state.bursts=state.bursts.filter(o=>o.t<.57);
    for(const [i,b] of state.agents.entries()){
      if(Math.hypot(b.x-b.to.x,b.y-b.to.y)<.001){
        b.prev=b.at;b.at=b.to;b.to=decide(b,i);
      }
      const dx=b.to.x-b.x,dy=b.to.y-b.y,d=Math.hypot(dx,dy);
      const a=Math.atan2(dy,dx);
      b.angle??=a;
      b.angle+=Math.atan2(Math.sin(a-b.angle),Math.cos(a-b.angle))*(1-Math.exp(-dt*23));
      if(!b.tail.length||Math.hypot(b.x-b.tail[0].x,b.y-b.tail[0].y)>3){
        b.tail.unshift({x:b.x,y:b.y});if(b.tail.length>12)b.tail.pop();
      }
      const k=d?Math.min(1,b.rate*dt/d*(state.charge>0?(i?.37:1.28):1)):1;
      b.x+=dx*k;b.y+=dy*k;
      const hero=state.agents[0];
      if((i&&!state.charge&&Math.hypot(b.x-hero.x,b.y-hero.y)<30)||!state.left)state.delay=1.3;
    }
  }
  let trail,trailLeft=-1,trailRound=-1;
  function show(c,t){
    // Connectivity changes only when a dot is eaten or a round starts.
    c.fillStyle='#ffeab4';
    if(!trail||trailLeft!==state.left||trailRound!==state.round){
      trail=typeof Path2D==='undefined'?null:new Path2D();
      trailLeft=state.left;trailRound=state.round;
      const path=trail||c;
      if(!trail)c.beginPath();
      for(const n of area)if(n.glow){
        if(!n.crystal){path.moveTo(n.x+3.4,n.y);path.arc(n.x,n.y,3.4,0,TAU)}
        for(const q of n.links){
          if(!q.glow||q.id<n.id)continue;
          for(let j=1;j<3;j++){
            const x=n.x+(q.x-n.x)*j/3,y=n.y+(q.y-n.y)*j/3;
            path.moveTo(x+2.25,y);path.arc(x,y,2.25,0,TAU);
          }
        }
      }
    }
    if(trail)c.fill(trail);else c.fill();
    for(const n of area)if(n.glow&&n.crystal){
      const size=8+Math.sin(n.i*.5+n.j*.3+t*4)*1.3;
      c.save();c.translate(n.x,n.y);haze(c,0,0,27,27,'#f761afa3');
      polygon(c,'#ff57a9',-size,0,0,-12,size,0,0,12);
      polygon(c,'#ffce87',-size,0,0,-12,2,-1,0,9);
      stroke(c,'#fff5cd',2,-size,0,0,-12,size,0);
      c.restore();
    }
    for(const b of state.bursts){
      c.save();c.translate(b.x,b.y);c.globalAlpha=clamp(1-b.t/.57);
      for(let i=0;i<8;i++){
        c.rotate(TAU/8);const d=b.t*(b.crystal?140:48);
        stroke(c,b.crystal?'#ff88d8':'#ffe49e',2,d,0,d+5,0);
      }
      c.restore();
    }
    if(state.go){
      const {x,y}=state.go.node;
      c.beginPath();c.arc(x,y,13+Math.sin(t*7)*4,0,TAU);c.strokeStyle='#ffcb53';c.lineWidth=2.8;c.stroke();
    }
    for(const [j,b] of state.agents.entries()){
      const color=['#ffbf32','#ff4766','#b47aff','#47cdff','#ff875b','#fb6ec9','#92b5ff'][j];
      for(const [k,q] of b.tail.entries())oval(c,q.x,q.y,5-k*.4,5-k*.4,color+'35');
      haze(c,b.x,b.y,42,42,color+'9b');
      c.save();c.translate(b.x,b.y);c.rotate(b.angle||0);c.scale(1.23,1.23);
      if(state.charge>0){
        c.beginPath();c.arc(0,0,19,0,TAU*state.charge/2.65);c.strokeStyle=j?'#58aaca':'#ffb8ed';c.lineWidth=2;c.stroke();
      }
      if(j===0){
        if(state.delay>0){
          for(let k=0;k<15;k++){c.rotate(TAU/15);oval(c,31*(1.31-state.delay),0,3,2,'#ffce54')}
        }else{
          for(const k of [-1,1]){
            oval(c,-4,10*k,11,4.7+Math.sin(t*31)*2.8,'#d7faffdb',-.53*k);
            stroke(c,'#ffe9ae',1.45,8,5*k,16,11*k);
            oval(c,16,11*k,1.7,1.7,'#ffcc42');
          }
          oval(c,-6,0,12,8.5,ramp(c.createLinearGradient(-18,-5,2,6),'#fffabd','#ffc036','#ed6c20'));
          for(let x=-7;x<0;x+=5)stroke(c,'#ad4b25',1.55,x-1,-7,x+1,0,x-1,7);
          oval(c,8,0,9,10,'#4f285c');
          for(const k of [-1,1]){
            oval(c,11,4*k,3.7,3.1,'#fffbdd');
            oval(c,12.4,4*k,1.72,1.78,'#301532');
          }
        }
      }else{
        const body=state.charge>0?'#62dcec':color;
        for(const k of [-1,1]){
          const v=1.6*Math.sin(t*15+j);
          polygon(c,body,-6,k*5,-17,k*(11+v),-10,k*15,4,k*9);
          stroke(c,'#ffe6e4',1.2,-14,k*(11+v),-10,k*14);
        }
        polygon(c,body,16,0,5,-12,-8,-10,-14,0,-8,10,5,12);
        polygon(c,'#231942',13,0,4,-8,-6,-6,-9,0,-6,6,4,8);
        oval(c,3,0,5.6,5.6,'#fffad9');oval(c,4.5,0,3.5,3.5,body);oval(c,6,0,1.9,1.9,'#301137');
      }
      c.restore();
    }
  }
  restart();return state;
}

// Koi are drawn about a traveling, curved spine. Their flank markings,
// paired fins and two lobes of the tail all move with that spine.
function paintKoi(c,b,t,shadow){
  const u=t*b.beat+b.ph,tail=Math.sin(u)*10;
  c.save();c.translate(b.x+(shadow?10:0),b.y+(shadow?18:0));c.rotate(b.a);c.scale(b.size,b.size);
  const K=b.variant;
  const [base,dorsal,accent]=[['#fff8df','#f14b1d','#272934'],['#ffde72','#ff8a08','#ae4c16'],['#183844','#ffe8cb','#fc6231'],['#fffbed','#dc2a14','#ee4c19'],['#fff4cd','#ff7933','#d73521']][K];
  const bodyY=x=>b.still?0:Math.sin(u+x*.043)*17*Math.pow(clamp((25-x)/90),2.2);
  const w=x=>Math.sqrt(Math.max(0,1-((x+9)/58)**2))*(13.9+7*(x+9)/58);
  const g=shadow?'#06293677':ramp(c.createLinearGradient(0,-20,0,20),'#c9efeb83',base+'ed','#fffff8bc','#a3e4d990');
  const end=bodyY(-65);
  for(const k of [-1,1]){
    c.save();c.translate(-61,end);c.rotate(-tail*.036);
    c.beginPath();c.moveTo(6,0);c.bezierCurveTo(-3,4*k,-15,21*k,-39,18*k);c.quadraticCurveTo(-19,2*k,2,-1*k);c.fillStyle=g;c.fill();
    if(!shadow)for(let i=1;i<=4;i++)stroke(c,'#63544346',.67,1,1*k,-13,i*2.7*k,-33,(7+i*2.34)*k);
    c.restore();
    for(const [x,length] of [[17,25],[-25,12]]){
      const y=bodyY(x)+w(x)*k*.73;
      c.save();c.translate(x,y);c.rotate(k*Math.sin(u*1.14)*.17);
      c.beginPath();c.moveTo(3,-2*k);c.bezierCurveTo(8,length*k,-16,length*.78*k,-length,length*.56*k);c.quadraticCurveTo(-length*.7,6*k,-8,-3*k);
      c.fillStyle=g;c.fill();
      if(!shadow)for(let j=0;j<5;j++)stroke(c,'#9164384d',.66,-3,0,-6,9*k,(-.84+j*.18)*length,length*.63*k);
      c.restore();
    }
  }
  c.beginPath();c.moveTo(-67,end);
  for(let x=-66;x<=49;x++)c.lineTo(x,bodyY(x)-w(x));
  for(let x=49;x>=-66;x--)c.lineTo(x,bodyY(x)+w(x));
  c.closePath();
  if(shadow){c.fillStyle='#061d2f70';c.fill();c.restore();return}
  c.fillStyle=base;c.fill();c.save();c.clip();
  const pattern=seed(b.id*5217+72);
  for(let j=0;j<7;j++){
    const x=34-j*14,y=bodyY(x)+(pattern()-.5)*16;
    const color=(K!==3&&j%3===2)?accent:dorsal;
    if(j&&pattern()<.24)continue;
    for(let i=0;i<5;i++)oval(c,x+(pattern()-.5)*13,y+(pattern()-.5)*13,3+pattern()*7,4+pattern()*6,color,pattern()*TAU);
  }
  for(let j=0;j<17;j++){
    const x=22-j*4.85;
    for(let k=-3;k<=3;k++){
      const y=bodyY(x)+k*5+(j%2)*2.5;
      stroke(c,'#fffada56',.69,x,y-2.5,x-3.8,y,x,y+2.5);
    }
  }
  panelRect(c,-70,-25,130,50,0,ramp(c.createLinearGradient(0,-18,0,18),'#04364575','#ffffff18','#ffeeb13d','#31172b1e','#042c40a1'));
  for(const k of [-1,1])stroke(c,'#6d352b6c',1,27,k*3,19,k*10,26,k*17);
  stroke(c,'#fffef696',2.4,11,bodyY(11),-5,bodyY(-5)-3,-36,bodyY(-36));
  c.restore();
  for(const k of [-1,1]){
    oval(c,35,12.5*k,3.8,2.7,'#e1ba79',-.63*k);oval(c,35.6,12.7*k,2.5,2.1,'#0c1820');
    oval(c,36.3,12.2*k,.88,.84,'#fffef6');
    stroke(c,'#ffd9a8b8',1,47,k*4,51,k*10,45,k*14);
  }
  c.restore();
}
// Fluted porcelain, hand-thrown pebble and scalloped lotus rims. The
// superellipse protects the corners of rectangular groups of shortcuts.
function porcelainPad(a,index,canvas,scale){
  const x=a.x+a.w/2,y=a.y+a.h/2,A=a.w*.57+34,B=a.h*.57+32;
  const type=index%3,shape=type===1?3.7:type===2?3.1:2.55;
  const outline=[];
  for(let j=0;j<144;j++){
    const u=j*TAU/144,co=Math.cos(u),si=Math.sin(u);
    const radial=1+(type===0?.054*Math.cos(u*8):type===1?.032*Math.sin(3*u+.2)+.025*Math.cos(5*u):.048*Math.sin(6*u+.38));
    const k=radial/(Math.abs(co)**shape+Math.abs(si)**shape)**(1/shape);
    outline.push([co*k,si*k]);
  }
  const pad={x,y,A,B,outline,shape,phase:index*2.39};
  if(!canvas)return pad;
  const W=2*A*1.14+36,H=2*B*1.14+42,s=Math.min(Math.max(1.45,scale),2300/Math.max(W,H));
  const tex=canvas(Math.ceil(W*s),Math.ceil(H*s)),b=tex.getContext('2d');b.scale(s,s);b.translate(W/2,H/2);
  function layer(inset,v,colors,edge,width){
    b.beginPath();
    for(const [u,z] of outline)b.lineTo(u*(A-inset),v+z*(B-inset));
    b.closePath();
    b.fillStyle=ramp(b.createLinearGradient(-A*.61,-B,A*.57,B),...colors);b.fill();
    if(edge){b.strokeStyle=edge;b.lineWidth=width;b.stroke()}
  }
  layer(0,8,['#e7fff5','#a0d4c9','#497685','#274b69'],'#18556f',1.8);
  layer(0,0,['#f5fff7','#fcf5dd','#c2dfe2','#8eb1bb'],'#fafff5',2);
  layer(5,0,['#b7d4d7','#638b9c','#ffffef','#fff7db'],'#8d9fa3',1.1);
  layer(8,0,['#92b9c2','#dee9ed','#fffff7','#fffce4'],'#e8c783',1.45);
  layer(13,1,['#bad6db','#e4edef','#fcfff8','#f9f4dc'],'#f6fffda8',1.4);
  // A cobalt and gold brush border on the lip.
  for(let j=0;j<outline.length;j+=3){
    const [u,v]=outline[j];
    oval(b,u*(A-4),v*(B-4),j%9?.94:1.75,1.1,j%9?'#ad834a':'#2c6e8e',j*TAU/144);
  }
  return {...pad,tex,W,H};
}
function floatPorcelain(c,p,t){
  const phase=p.phase+t*1.28,lift=Math.sin(phase),d=2.2*lift;
  c.save();c.translate(p.x+1.6*Math.cos(phase*.79),p.y+d);c.rotate(.016*Math.sin(phase*.67));
  haze(c,13,22+d,p.A*1.41,p.B*1.43,'#012438e8');
  for(let n=0;n<3;n++){
    const age=(t*.36+n/3+p.phase)%1,k=age*34;
    c.lineWidth=1.65-age;c.strokeStyle='#d5fff9';
    for(let i=0;i<6;i++){
      c.globalAlpha=.68*Math.sin(age*Math.PI)*(.6+.4*Math.cos(phase+i*5));
      c.beginPath();
      for(let j=0;j<19;j++){
        const at=(i*24+j+Math.floor(t*2)%144)%144,[x,y]=p.outline[at];
        const dy=1.5*Math.sin(phase+at*.31);
        c.lineTo(x*(p.A+3+k+dy),5+y*(p.B+2+k+dy));
      }
      c.stroke();
    }
  }
  c.globalAlpha=1;
  if(p.tex)c.drawImage(p.tex,-p.W/2,-p.H/2,p.W,p.H);
  c.restore();
}

// Paint a set of river stones once. Individual strata, wet highlights,
// quartz seams, patches of algae and the cast shadow follow the outline.
function gravelBed(c,w,canvas){
  const r=seed(949729);
  c.fillStyle=ramp(c.createLinearGradient(0,0,w,986),'#12455a','#208378','#0c4d58','#147975','#153d54');c.fillRect(0,0,w,1000);
  for(let i=0;i<67;i++)haze(c,w*r(),r()*1000,130+290*r(),90+180*r(),i%2?'#4ed3af61':'#012f49a8',r()*TAU);
  if(!canvas)return;
  const palettes=[['#bde5ba','#648e74','#25565c'],['#8fcac7','#567995','#1b4557'],['#cec692','#827757','#394c50'],['#99b6be','#576d71','#294358'],['#e1ddc2','#8a9386','#395d64']];
  const stones=Array.from({length:42},(_,id)=>{
    const tex=canvas(208,206),g=tex.getContext('2d');
    g.translate(99,90);g.scale(2,2);
    const [hi,mid,lo]=palettes[id%5],dots=[],n=8+Math.floor(r()*6);
    for(let i=0;i<n;i++){
      const a=i*TAU/n,d=30+r()*14;
      dots.push([Math.cos(a)*d,Math.sin(a)*d*(.66+.23*r())]);
    }
    function contour(dx,dy,k){
      g.beginPath();
      const p=dots.at(-1),q=dots[0];
      g.moveTo((p[0]+q[0])*k/2+dx,(p[1]+q[1])*k/2+dy);
      for(let j=0;j<n;j++){
        const [x,y]=dots[j],[u,v]=dots[(j+1)%n];
        g.quadraticCurveTo(x*k+dx,y*k+dy,(x+u)*k/2+dx,(y+v)*k/2+dy);
      }
      g.closePath();
    }
    haze(g,5,11,45,38,'#001c2bf0');
    contour(2,7,1);g.fillStyle='#082734b5';g.fill();
    contour(0,0,1);g.fillStyle=ramp(g.createLinearGradient(-18,-31,17,26),hi,mid,mid,lo,'#102b3b');g.fill();
    g.save();g.clip();
    contour(-4,-6,.87);g.fillStyle=ramp(g.createLinearGradient(-18,-25,0,15),hi+'ab',hi+'1c',lo+'14');g.fill();
    for(let j=0;j<7;j++){
      const x=r()*82-41,y=r()*65-35;
      polygon(g,j%2?'#0c323825':'#ffffef17',x,y,x+13,y-12,x+22,y-9,x+9,y+8);
    }
    if(id%3===0)for(let k=0;k<2;k++){
      const x=(r()-.5)*43,y=(r()-.5)*22;
      stroke(g,k?'#b8e4ba88':'#16384087',1.2-k*.46,x-14,-36,x-6,y-8,x,y,x-1,y+4,x+18,36);
    }
    for(let k=0;k<196;k++){
      const x=r()*80-40,y=r()*69-35;
      oval(g,x,y,.26+r()**4*1.6,.33+r()*.66,k%3?'#143b4147':'#fff3d683',r()*3);
    }
    if(id%4===0)for(let j=0;j<97;j++){
      const x=17*r()-32,y=14*Math.sin(x*.13)+r()*21-17;
      oval(g,x,y,1+r()*3,1+r()*2,j%2?'#8eb857aa':'#497457cc',r()*TAU);
    }
    g.restore();return tex;
  });
  const sites=[];
  for(let j=0;j<1750;j++){
    const a=TAU*r(),d=.68+r()*.55,x=(.5+.54*Math.cos(a)*d)*w,y=500+514*Math.sin(a)*d;
    if(x< -60||x>w+60||y< -60||y>1060)continue;
    const size=(6+50*r()**3)*clamp((d-.55)*2.6,.3,1);
    sites.push({x,y,size,id:j%42,angle:(r()-.5)*1.59,alpha:clamp((d-.62)*1.95,.08,.77)});
  }
  sites.sort((a,b)=>a.size-b.size);
  for(const b of sites){
    c.save();c.translate(b.x,b.y);c.rotate(b.angle);c.globalAlpha=b.alpha;
    c.drawImage(stones[b.id],-b.size*1.28,-b.size*1.24,b.size*2.7,b.size*2.7);c.restore();
  }
  for(let i=0;i<9400;i++)oval(c,w*r(),r()*1000,r()*1.32,.81,'#d7eed333');
}

function koiGarden(c,w,icons,canvas,scale=1,prior){
  const blooms=[];
  const r=seed(29637),pads=[],koi=[],food=[],rings=[],state={blooms,pads,koi,food,rings,eaten:0,advance,show,tap};
  if(!prior)gravelBed(c,w,canvas);
  for(const o of groupsOf(icons,37))pads.push(porcelainPad(o,pads.length,canvas,scale));
  const open=(x,y,k=0)=>x>=k&&x<=w-k&&y>=k&&y<=1000-k&&pads.every(o=>{
    const u=Math.abs(x-o.x)/(o.A*1.055+k),v=Math.abs(y-o.y)/(o.B*1.055+k);
    return u>=1||v>=1||u**o.shape+v**o.shape>=1;
  });
  function lily(x,y,s,bloom){
    if(!canvas)return;
    const P=2*s+19,k=Math.min(3,Math.max(scale,1.66)),tex=canvas(Math.ceil(P*2*k),Math.ceil(P*2*k));
    const c=tex.getContext('2d');c.scale(k,k);c.translate(P-x,P-y);
    blooms.push({x,y,tex,P,bloom,phase:.008*x+.012*y});
    c.save();c.translate(x,y);c.rotate(r()*TAU);
    haze(c,4,10,s*1.35,s*1.3,'#021d32d7');
    const tint=Math.floor(r()*3),hues=[
      ['#f5e883','#a6cb5c','#469359','#23614b','#145355'],
      ['#dcf6a0','#89ce7f','#46977c','#226558','#1e4853'],
      ['#dfff89','#79c267','#26855e','#18664f','#12455a']][tint];
    const scallop=7+Math.floor(r()*6),tilt=r()*TAU;
    const edge=a=>s*(.95+.044*Math.cos(a*scallop)+.047*Math.sin(5*a+tilt)+.026*Math.cos(3*a-.45)+.016*Math.sin(23*a));
    c.save();c.scale(1,.82+r()*.19);
    c.beginPath();c.moveTo(-.08*s,0);c.quadraticCurveTo(.59*s,.011*s,edge(.16)*.98,s*.16);
    for(let j=0;j<=140;j++){
      const a=.16+(TAU-.35)*j/140,d=edge(a);
      c.lineTo(d*Math.cos(a),d*Math.sin(a));
    }
    c.quadraticCurveTo(s*.61,-s*.029,-.08*s,0);c.closePath();
    c.fillStyle=ramp(c.createLinearGradient(-s,-s,s,s),...hues);c.fill();
    c.lineWidth=1.35;c.strokeStyle='#cbe983d4';c.stroke();c.save();c.clip();
    const u=-s*.09;
    for(let i=0;i<22;i++){
      const a=.12+(TAU-.22)*i/22,dx=Math.cos(a),dy=Math.sin(a),l=edge(a);
      const x=dx*l,y=dy*l;
      c.beginPath();c.moveTo(u,0);c.quadraticCurveTo(x*.56-y*.046,y*.56+x*.046,x,y);
      c.lineTo(x-y*.16,y+x*.16);c.closePath();c.fillStyle=i%2?'#103f422c':'#f7ffbc1d';c.fill();
      stroke(c,'#20464054',1.3,u,.8,x*.48,y*.54,x,y);
      stroke(c,'#edffb79c',.68,u,0,x*.48,y*.54,x,y);
      for(let j=1;j<=4;j++){
        const k=.26+j*.127;
        stroke(c,'#c7ef996e',.5,x*k,y*k,x*(k+.12)-y*.085,y*(k+.12)+x*.085);
      }
    }
    for(let i=0;i<143;i++){
      const a=r()*TAU,d=Math.sqrt(r())*s;
      oval(c,d*Math.cos(a),d*Math.sin(a),.28+r()*.93,.53,i%3?'#17473254':'#f3fead55');
    }
    haze(c,u,0,s*.44,s*.38,'#d3fa9189');oval(c,u,0,2.1,1.9,'#ffec91');
    for(let i=0;i<7;i++){
      const a=.54+r()*5.2,d=r()*s*.79,x=Math.cos(a)*d,y=Math.sin(a)*d,m=.6+r()**3*3.1;
      oval(c,x+1,y+1.6,m,m*.92,'#1039439c');
      oval(c,x,y,m,m*.92,ramp(c.createLinearGradient(x,y-m,x,y+m),'#d0fff8','#88deef40','#ecffe5'));
      oval(c,x-m*.27,y-m*.45,m*.33,m*.21,'#ffffff');
    }
    c.restore();c.restore();
    if(bloom){
      haze(c,4,5,39,39,'#2c4846a6');
      for(let j=0;j<21;j++){
        c.rotate(2.4);const l=32-j*.88;
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-15,-l*.5,0,-l);c.quadraticCurveTo(14,-l*.5,0,0);
        c.fillStyle=ramp(c.createLinearGradient(0,0,0,-l),'#ffb294','#fff5eb',j<11?'#ff739e':'#ffb8cf');c.fill();
      }
      oval(c,0,0,6,6,'#ffb137');for(let i=0;i<13;i++)oval(c,r()*9-4,r()*8-4,1.3,1.3,'#fff69c');
    }
    c.restore();
  }
  for(let i=0;i<amount('lotus');i++){
    const x=r()*w,y=r()<.5?r()*174:1000-r()*174;
    if(!pads.every(o=>Math.hypot(o.x-x,o.y-y)>Math.max(o.A,o.B)+112))continue;
    for(let j=0;j<3;j++)lily(x+r()*124-62,y+r()*114-57,16+r()*31,false);
    lily(x,y,33+r()*18,true);
  }
  for(let id=0;id<amount('koi');id++){
    const existing=prior?.koi.find(q=>q.id===id);
    if(existing&&open(existing.x,existing.y,62*existing.size)){
      koi.push({...existing,goal:null});continue;
    }
    const size=.59+r()*.59;
    for(let k=0;k<200;k++){
      const x=r()*w,y=r()*1000;
      if(!open(x,y,70*size)||koi.some(b=>Math.hypot(b.x-x,b.y-y)<135))continue;
      koi.push({x,y,size,id,swim:r()*TAU,a:r()*TAU,ph:r()*TAU,beat:3.3+r()*1.4,variant:id%5,speed:42});break;
    }
  }
  // The koi keep their starting positions while new lilies appear along the banks.
  const age=typeof gardenAge==='function'?gardenAge():0,margin=seed(871);
  for(let i=0;i<age*5;i++){
    const x=(i%2?.91:.09)*w+(margin()-.5)*w*.12,y=175+margin()*650;
    if(!open(x,y,82)||blooms.some(b=>Math.hypot(b.x-x,b.y-y)<78))continue;
    lily(x+35,y+21,28,false);lily(x-18,y+28,22,false);lily(x,y,38,true);
  }
  function tap(x,y){
    if(!open(x,y))return false;
    rings.push({x,y,t:0});
    if(rings.length>10)rings.shift();
    for(let i=0;i<13;i++){
      const a=r()*TAU,d=5+51*r(),X=clamp(x+Math.cos(a)*d,13,w-13),Y=clamp(y+Math.sin(a)*d,13,987);
      if(open(X,Y,6))food.push({x:X,y:Y,age:0,ttl:13+r()*3,phase:r()*TAU});
    }
    if(food.length>72)food.splice(0,food.length-72);
    return true;
  }
  // Prefer long, unobstructed swims. Each fish keeps its own destination
  // until arrival. A new heading is never accumulated from a constant yaw.
  function roam(b){
    const inset=61*b.size;
    let best=-1,goal=null;
    for(let k=0;k<26;k++){
      const x=inset+20+r()*(w-2*inset-40),y=inset+20+r()*(960-2*inset);
      const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy);
      if(d<80)continue;
      let clear=true;
      for(let n=1,N=Math.ceil(d/30);n<=N;n++){
        if(!open(b.x+dx*n/N,b.y+dy*n/N,inset+1)){clear=false;break}
      }
      const score=Math.min(d,830)*(.7+.5*r())+130*(Math.cos(b.a)*dx+Math.sin(b.a)*dy)/d;
      if(clear&&score>best){best=score;goal={x,y}}
    }
    b.goal=goal||{x:w/2,y:500};b.patience=goal?17+r()*5:1.4;
  }
  function advance(dt,t){
    for(let i=rings.length-1;i>=0;i--)if((rings[i].t+=dt)>2.6)rings.splice(i,1);
    for(let i=food.length-1;i>=0;i--)if((food[i].age+=dt)>food[i].ttl)food.splice(i,1);
    for(const b of koi){
      let dist=Infinity,target=null;
      const mouthX=b.x+Math.cos(b.a)*47*b.size,mouthY=b.y+Math.sin(b.a)*47*b.size;
      for(const q of food){
        const d=(q.x-mouthX)**2+(q.y-mouthY)**2;
        if(d<dist){dist=d;target=q}
      }
      if(target)dist=Math.sqrt(dist);
      if(target&&dist<17&&target.age>.23){
        food.splice(food.indexOf(target),1);state.eaten++;
        if(rings.length<16)rings.push({x:target.x,y:target.y,t:1.55});
      }
      b.patience=(b.patience||0)-dt;
      if(!target&&(!b.goal||b.patience<=0||Math.hypot(b.x-b.goal.x,b.y-b.goal.y)<63))roam(b);
      const mark=target||b.goal;
      let aim=Math.atan2(mark.y-b.y,mark.x-b.x);
      if(!target)aim+=.15*Math.sin(.71*t+b.ph)+.095*Math.sin(.34*t-b.ph);
      else b.goal=null;
      const speed=target?Math.min(178,65+dist*.42):62+16*Math.cos(t*.64+b.ph);
      b.swim+=dt*b.beat*(.81+b.speed*.0048);
      b.speed+=(speed-b.speed)*Math.min(1,dt*2);
      let dx=Math.cos(aim),dy=Math.sin(aim);
      for(const q of koi)if(q!==b){
        const X=b.x-q.x,Y=b.y-q.y,d2=X*X+Y*Y;
        if(d2>=89*89)continue;
        const d=Math.sqrt(d2)||1,f=(1-d/89)*(target?.58:1.9);dx+=X*f/d;dy+=Y*f/d;
      }
      for(const o of pads){
        const X=(b.x-o.x)/(o.A+37),Y=(b.y-o.y)/(o.B+37),d=Math.hypot(X,Y)||1;
        if(d<1.6){
          const a=Math.max(0,1.6-d)*(target?2.45:3.2);
          dx+=(X-Y*.95)*a/d;dy+=(Y+X*.95)*a/d;
        }
      }
      const inset=61*b.size;
      dx+=clamp((inset+62-b.x)/48)*2-clamp((b.x+inset+62-w)/48)*2;
      dy+=clamp((inset+62-b.y)/48)*2-clamp((b.y+inset+62-1000)/48)*2;
      aim=Math.atan2(dy,dx);
      const da=Math.atan2(Math.sin(aim-b.a),Math.cos(aim-b.a));
      b.a+=clamp(da,-dt*2.57,dt*2.57);
      const step=b.speed*dt*clamp(1-Math.abs(da)*.49,.18,1);
      const x=b.x+Math.cos(b.a)*step,y=b.y+Math.sin(b.a)*step;
      if(open(x,y,inset)){b.x=x;b.y=y}
      else {
        b.goal=null;
        const center=Math.atan2(500-b.y,w*.5-b.x);
        b.a+=clamp(Math.atan2(Math.sin(center-b.a),Math.cos(center-b.a)),-dt*2.3,dt*2.3);
      }
    }
  }
  function show(c,t,gpu=false){
    if(!gpu){
      for(const b of koi)paintKoi(c,b,t,true);
      for(const b of koi)paintKoi(c,b,t,false);
    }
    for(const {x,y,P,tex,phase} of blooms){
      const sway=2.6*Math.sin(t*.8+phase);
      c.drawImage(tex,x-P+sway,y-P+1.6*Math.sin(t+phase),P*2,P*2);
    }
    // Small glints lie above the fish. The actual feeding wave lives in
    // the shared height field below, with no fixed rings painted on top.
    for(const b of koi){
      const glint=Math.sin(b.swim*.54+b.ph);
      if(glint<.17)continue;
      c.save();c.translate(b.x,b.y);c.rotate(b.a);c.scale(b.size,b.size);
      c.globalAlpha=glint*.49;c.strokeStyle='#e2ffff';c.lineWidth=1.6;
      for(const k of [-1,1]){
        c.beginPath();c.moveTo(47,k*8);c.quadraticCurveTo(32,k*28,-11,k*(27+glint*3));c.stroke();
      }
      c.restore();
    }
    for(const q of rings){
      const alpha=clamp(1-q.t/1.94);if(!alpha)continue;
      c.save();c.globalAlpha=alpha*.82;c.beginPath();c.fillStyle='#e1fff6';
      for(let j=0;j<14;j++){
        const a=j*2.39,d=q.t*(23+12*Math.sin(j*78));
        const x=q.x+Math.cos(a)*d,y=q.y+Math.sin(a)*d;
        c.moveTo(x+Math.cos(a)*1.5,y+Math.sin(a)*1.5);c.ellipse(x,y,1.5,1.1,a,0,TAU);
      }
      c.fill();c.restore();
    }
    for(const p of pads)floatPorcelain(c,p,t);
    for(const q of food){
      const y=q.y-Math.max(0,1-4*q.age)**2*93+Math.sin(t*2+q.phase)*1.5;
      oval(c,q.x+3,q.y+4,3.5,3,'#112e3f73');
      oval(c,q.x,y,3.7,3.3,'#a85b1f');oval(c,q.x-.6,y-1,2.47,2.27,'#ffd882');
    }
  }
  return state;
}

// Cache the original vector artwork at 3x. A 24 by 10 articulated mesh
// bends along each fish's spine, with separate fin beats and a tail fan.
// One instanced draw includes the shadows, regardless of school size.
function createShoal(g,canvas){
  const vs=`#version 300 es
    precision highp float;
    uniform vec4 fish[52];
    uniform int count;
    uniform vec2 extent;
    uniform float t;
    out vec2 uv;
    out vec2 point;
    flat out float shadow;
    void main(){
      int id=gl_InstanceID%count;
      vec4 pose=fish[id*2], motion=fish[id*2+1];
      shadow=gl_InstanceID<count?1.:0.;
      int quad=gl_VertexID/6,k=gl_VertexID%6;
      vec2 corner=vec2((k==1||k==2||k==4)?1.:0.,(k==2||k==4||k==5)?1.:0.);
      vec2 grid=(vec2(quad%24,quad/24)+corner)/vec2(24.,10.);
      uv=(grid+vec2(id%4,id/4))/vec2(4.,7.);
      vec2 v=grid*vec2(164.,88.)-vec2(106.,44.);
      float u=motion.x,f=clamp((26.-v.x)/98.,0.,1.4);
      float bend=sin(u+v.x*.042)*f*f*motion.y;
      float fan=smoothstep(58.,94.,-v.x);
      float fin=smoothstep(10.,28.,abs(v.y))*(1.-smoothstep(20.,48.,abs(v.x)));
      v.x+=fin*3.1*cos(u*1.18)+fan*3.*cos(u);
      v.y=v.y*(1.+.085*fin*sin(u*1.18)+.14*fan*cos(u))+bend;
      v.x+=.145*v.y*f*sin(u+.042*v.x);
      vec2 dir=pose.zw;
      point=pose.xy+mat2(dir.x,dir.y,-dir.y,dir.x)*v;
      point+=shadow*vec2(11.,19.)*motion.z;
      point+=vec2(.92*sin(point.y*.066+t*1.3),.75*cos(point.x*.063-t*1.62));
      gl_Position=vec4((point/extent*2.-1.)*vec2(1.,-1.),0.,1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec2 uv;
    in vec2 point;
    flat in float shadow;
    uniform highp sampler2D markings;
    uniform highp sampler2D grain;
    uniform float t;
    out vec4 color;
    void main(){
      if(shadow>.5){
        float a=textureLod(markings,uv,3.).a*.36;
        color=vec4(vec3(.006,.093,.149)*a,a);
      }else{
        vec4 art=texture(markings,uv);
        vec2 shift=vec2(sin(t*.76+point.x*.022),cos(t*.52-point.y*.019))*2.4;
        float line=texture(grain,(point*.274+shift+vec2(.96,-.41)*t)/512.).g;
        vec3 gloss=vec3(.63,.98,1.)*exp(-19.*line)*.26;
        color=vec4((art.rgb*.95+(gloss+vec3(.002,.047,.061))*art.a)*.97,art.a*.97);
      }
    }`;
  const prog=g.createProgram();
  for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
    const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);
    if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
    g.attachShader(prog,sh);g.deleteShader(sh);
  }
  g.linkProgram(prog);
  if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));
  const loc=name=>g.getUniformLocation(prog,name);
  const transforms=loc('fish[0]'),extent=loc('extent'),size=loc('count'),time=loc('t');
  const data=new Float32Array(26*8),tex=g.createTexture();
  const sheet=canvas(4*164*3,7*88*3),c=sheet.getContext('2d');c.scale(3,3);
  for(let id=0;id<26;id++){
    paintKoi(c,{x:106+(id%4)*164,y:44+Math.floor(id/4)*88,a:0,size:1,variant:id%5,id,beat:0,ph:0,still:true},0,false);
  }
  g.activeTexture(g.TEXTURE4);g.bindTexture(g.TEXTURE_2D,tex);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,sheet);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  g.activeTexture(g.TEXTURE0);sheet.width=sheet.height=1;
  g.useProgram(prog);g.uniform1i(loc('markings'),4);g.uniform1i(loc('grain'),1);
  return {
    draw(school,width,t){
      if(!school.length)return;
      g.useProgram(prog);g.uniform1f(time,t);g.uniform2f(extent,width,1000);g.uniform1i(size,school.length);
      let i=0;
      for(const b of school){
        data[i++]=b.x;data[i++]=b.y;data[i++]=Math.cos(b.a)*b.size;data[i++]=Math.sin(b.a)*b.size;
        data[i++]=b.swim;data[i++]=10.4+b.speed*.044;data[i++]=b.size;data[i++]=0;
      }
      g.uniform4fv(transforms,data);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
      g.drawArraysInstanced(g.TRIANGLES,0,24*10*6,school.length*2);
      g.disable(g.BLEND);
    },
    dispose(){g.deleteTexture(tex);g.deleteProgram(prog)}
  };
}
