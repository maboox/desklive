'use strict';
// All four simulations use the same normalized desktop coordinates as the
// native icon rectangles. Time and random sources are explicit for replay.
function blocksPoint(o,x,y,p=0){
  return x>o.x-p&&x<o.x+o.w+p&&y>o.y-p&&y<o.y+o.h+p;
}
function inkParade(c,w,icons){
  const r=seed(1734),fields=groupsOf(icons,32),pens=[],paths=[],life=amount('linger');
  const palette=['#174b86','#d53948','#078672','#7247a5','#e08b14','#226eb1','#263c4b','#ee6935'];
  const state={pens,paths,fields,advance,show,tap};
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
  // Reserve the space swept by the raised barrel as well as the pen tip.
  const safe=(x,y)=>fields.every(o=>x<o.x-90||x>o.x+o.w+29||y<o.y-27||y>o.y+o.h+109);
  function next(p,first){
    const kind=(p.id+7*p.round++)%15,art=sketch(kind);
    const a=(r()-.5)*.81,k=.79+.63*r(),U=Math.cos(a)*k,V=Math.sin(a)*k,points=[];
    for(const line of art)for(let j=0;j<line.length;j++){
      const [x,y]=line[j], [x0,y0]=line[j-1]||line[j];
      const n=Math.max(1,Math.ceil(Math.hypot(x-x0,y-y0)*k/3));
      for(let i=1;i<=n;i++){
        const X=x0+(x-x0)*i/n,Y=y0+(y-y0)*i/n;
        points.push({x:X*U-Y*V,y:X*V+Y*U,down:j>0});
      }
    }
    let choice=null,cost=Infinity;
    for(let i=0;i<75;i++){
      const x=15+r()*(w-30),y=85+r()*890;
      if(points.some(v=>v.x+x<6||v.x+x>w-8||v.y+y<45||v.y+y>990||!safe(v.x+x,v.y+y)))continue;
      let d=first?0:Math.hypot(x-p.x,y-p.y);
      if(!first&&d>0){
        let blocked=false;
        for(let j=0;j<d;j+=7)if(!safe(p.x+(x-p.x)*j/d,p.y+(y-p.y)*j/d)){blocked=true;break}
        if(blocked)continue;
      }
      for(const q of pens)if(p!==q&&Math.hypot(x-q.x,y-q.y)<184)d+=680;
      if(d<cost){choice={x,y};cost=d}
      if(d<175)break;
    }
    if(!choice){p.wait=.6;p.route=null;if(first)p.hide=true;return}
    const {x,y}=choice;
    if(first){p.x=x;p.y=y}
    p.route=points.map((q,i)=>({...q,x:q.x+x+Math.sin(i*.22)*.95+r()*.63,y:q.y+y+Math.cos(i*.13)*1.12+r()*.68}));
    p.hide=false;p.index=0;p.line=null;
  }
  function advance(dt){
    for(let i=paths.length-1;i>=0;i--)if((paths[i].age+=dt)>life+2)paths.splice(i,1);
    for(const p of pens){
      if(p.sleep>0){p.sleep=Math.max(0,p.sleep-dt);continue}
      if(p.wait>0){p.wait-=dt;continue}
      if(!p.route){next(p,!!p.hide);continue}
      const q=p.route[p.index],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),k=d?Math.min(1,dt*(q.down?p.speed:388)/d):1;
      p.x+=dx*k;p.y+=dy*k;p.t+=dt;
      if(q.down){
        if(p.line&&p.line.age>life+2)p.line=null;
        if(!p.line){
          const from=p.route[p.index-1];
          p.line={age:0,color:p.color,weight:p.weight,pts:[[from.x,from.y]]};paths.push(p.line);
        }
        p.line.age=0;
        if(k===1)p.line.pts.push([p.x,p.y]);
      }else p.line=null;
      if(k===1){
        p.hide=false;
        if(++p.index>=p.route.length){p.route=null;p.wait=r()*.58}
      }
    }
  }
  function tap(x,y){
    for(const p of pens)if(!p.hide&&Math.hypot(x-p.x,y-p.y)<242){
      p.turn=fields.some(o=>blocksPoint(o,p.x+82,p.y,66))?-1.48:1.55;
      p.sleep=p.total=3.1+r()*1.15;
    }
    return true;
  }
  function show(c,t){
    for(const line of paths){
      c.save();c.globalAlpha=.89*clamp((life+1.6-line.age)/1.9);
      c.lineWidth=line.weight;c.strokeStyle=line.color;c.beginPath();c.moveTo(...line.pts[0]);
      for(let j=1;j<line.pts.length;j++)c.lineTo(...line.pts[j]);c.stroke();c.restore();
    }
    for(const p of pens){
      if(p.hide)continue;
      const falling=p.sleep>0?Math.min(1,(p.total-p.sleep)*3,p.sleep*2.7):0;
      const f=falling*falling*(3-2*falling),a=p.angle+f*(p.turn-p.angle)+.065*Math.sin(p.t*6),len=(78+34*f)*p.scale;
      c.save();c.translate(p.x,p.y);
      stroke(c,'#372b2540',p.weight*2.7,1,1,Math.sin(a)*len+22*(1-f),-Math.cos(a)*len*(.25+.75*f)+6);
      c.rotate(a);
      const b=p.weight>3?9:5.8;
      polygon(c,p.weight>3?'#363b47':'#e6b987',-b,-17,0,1,b,-17);
      polygon(c,p.color,-2.5,-6,0,1,2.4,-6);
      panelRect(c,-b,-len,b*2,len-15,2,ramp(c.createLinearGradient(-b,0,b,0),'#152a3a',p.color,p.color,'#283041'));
      panelRect(c,-b*.48,-len+1,b*.34,len-17,1,'#ffffff51');
      panelRect(c,-b-1,-len-3,b*2+2,18,3,p.weight>3?'#354051':'#f98578');
      panelRect(c,-b-1,-len+12,b*2+2,5,1,ramp(c.createLinearGradient(-b,0,b,0),'#767477','#fffbee','#867b72'));
      if(p.weight>3){
        panelRect(c,-b+2,-len+2,3,23,1.5,'#c8d6dd');
        for(let i=0;i<4;i++)stroke(c,'#fffad3bc',1,-b+2,-24-i*3,b-2,-24-i*3);
      }
      c.restore();
      if(f>.8){
        c.save();c.fillStyle='#2e5379';c.font='italic bold 16px serif';
        c.fillText('z Z',p.x+20,p.y-31+5*Math.sin(t*4));c.restore();
      }
    }
  }
  for(let id=0;id<amount('pens');id++){
    const p={id,x:0,y:0,t:0,round:0,wait:0,sleep:0,weight:id%3?2.36:4.7,color:palette[id%8],turn:1.55,scale:.91+r()*.24,angle:.28+r()*.48,speed:122+r()*108};
    next(p,true);pens.push(p);
  }
  for(let i=0;i<95;i++)advance(1/48);
  return state;
}

// A packed bed of spring-mounted spheres. Neighbors exchange horizontal
// impulses while airborne balls are rendered in a separate depth pass.
function ballPit(c,w,icons,canvas,scale){
  const r=seed(2922),balls=[],white=[],sprites=[],pitch=Math.max(amount('diameter'),Math.sqrt(w*1000/1550));
  const colors=[['#ffac80','#ff5338','#91123a'],['#fff488','#ffc537','#dd6310'],['#85f6ff','#12c0da','#175692'],['#ff9bce','#fb4e8d','#9a2471'],['#b2a1ff','#716af8','#422892'],['#baffcd','#35dba5','#0d806e'],['#a4d3ff','#548cff','#2236b8']];
  c.fillStyle='#192646';c.fillRect(0,0,w,1000);
  function sphere(ctx,x,y,radius,colors,plain=false){
    ctx.save();ctx.translate(x,y);ctx.scale(radius,radius);
    const [a,b,d]=colors;
    oval(ctx,0,0,1,1,ramp(ctx.createRadialGradient(-.36,-.45,.02,0,0,1.05),a,b,b,d));
    if(!plain){
      haze(ctx,-.36,-.49,.46,.34,'#ffffff8e',-.6);
      oval(ctx,-.41,-.52,.185,.092,'#ffffffe2',-.57);
      oval(ctx,-.19,-.6,.045,.053,'#ffffffc0');
      ctx.strokeStyle='#fffbf02a';ctx.lineWidth=.04;ctx.beginPath();ctx.arc(0,0,.92,.35,1.55);ctx.stroke();
    }
    ctx.restore();
  }
  for(const a of groupsOf(icons,42)){
    const x=a.x+a.w/2,y=a.y+a.h/2,R=Math.hypot(a.w,a.h)*.5+17;
    white.push({x,y,R});
  }
  for(const color of colors){
    const px=Math.ceil(Math.max(98,scale*pitch*1.6)),buffer=canvas(px,px),b=buffer.getContext('2d');
    b.scale(px/3,px/3);haze(b,1.67,1.82,1.29,1.18,'#0e112de6');
    sphere(b,1.5,1.5,1,color);sprites.push(buffer);
  }
  for(let row=0;row*pitch*.84<1000+pitch;row++)for(let i=-1;i*pitch<w+pitch;i++){
    const x=(i+(row%2)*.5+r()*.24)*pitch,y=(row*.84+r()*.2)*pitch,R=pitch*(.48+r()*.073);
    if(white.some(o=>Math.hypot(o.x-x,o.y-y)<o.R+R*.26))continue;
    balls.push({x,y,X:x,Y:y,R,vx:0,vy:0,z:0,vz:0,id:Math.floor(r()*colors.length),depth:r()});
  }
  balls.sort((a,b)=>a.depth-b.depth);
  function tap(x,y){
    for(const b of balls){
      const d=Math.hypot(b.x-x,b.y-y),force=clamp(1-d/Math.max(306,pitch*4.25));
      if(!force)continue;
      const a=Math.atan2(b.y-y,b.x-x)+(r()-.5)*.49;
      b.vx+=Math.cos(a)*force*990;b.vy+=Math.sin(a)*force*990;b.vz=(483+r()*425)*Math.sqrt(force);
    }
    state.active=4.8;return true;
  }
  function advance(dt){
    if(state.active<=0)return;
    state.active-=dt;
    const sub=Math.max(1,Math.ceil(dt*65)),step=dt/sub;
    for(let n=0;n<sub;n++){
      const buckets=new Map(),stride=Math.ceil(w/(pitch*1.18))+12;
      for(const b of balls){
        if(state.active<=0){Object.assign(b,{x:b.X,y:b.Y,z:0,vx:0,vy:0,vz:0});continue}
        b.vz-=1480*step;b.z+=b.vz*step;
        if(b.z<0){b.z=0;b.vz=b.vz< -86?-b.vz*.33:0}
        const drag=b.z>10?3.3:8.2;
        b.vx+=((b.X-b.x)*19-drag*b.vx)*step;b.vy+=((b.Y-b.y)*19-drag*b.vy)*step;
        b.x+=b.vx*step;b.y+=b.vy*step;
        if(b.x< -pitch||b.x>w+pitch)b.vx*=-.58;
        if(b.y< -pitch||b.y>1000+pitch)b.vy*=-.58;
        b.x=clamp(b.x,-pitch,w+pitch);b.y=clamp(b.y,-pitch,1000+pitch);
        for(const o of white){
          const dx=b.x-o.x,dy=b.y-o.y,d=Math.hypot(dx,dy)||1,m=Math.min(o.R+b.R*.72,Math.hypot(b.X-o.x,b.Y-o.y));
          if(d<m){
            b.x+=dx/d*(m-d);b.y+=dy/d*(m-d);
            const kick=Math.min(0,(b.vx*dx+b.vy*dy)/d)*1.37;
            b.vx-=kick*dx/d;b.vy-=kick*dy/d;
          }
        }
        const key=Math.floor(b.x/(pitch*1.18))+stride*Math.floor(b.y/(pitch*1.18));
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          const near=buckets.get(key+i+j*stride);if(!near)continue;
          for(const q of near){
            const dx=q.x-b.x,dy=q.y-b.y,d=Math.hypot(dx,dy,b.z-q.z)||.1;
            if(d>(b.R+q.R)*.92)continue;
            const impact=Math.min(0,((q.vx-b.vx)*dx+(q.vy-b.vy)*dy)/d)*.58;
            b.vx+=dx/d*impact;b.vy+=dy/d*impact;q.vx-=dx/d*impact;q.vy-=dy/d*impact;
          }
        }
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(b);
      }
    }
  }
  function show(c){
    const flying=[];
    const paintBall=b=>{
      const R=b.R*(1+b.z*.0015);
      c.drawImage(sprites[b.id],b.x-R*1.5,b.y-b.z*.45-R*1.5,R*3,R*3);
    };
    for(const b of balls){
      if(b.z>1){haze(c,b.x+9,b.y+12,b.R*1.42,b.R,'#1416329a');flying.push(b)}
      else paintBall(b);
    }
    for(const b of flying.sort((a,b)=>a.z-b.z))paintBall(b);
    for(const o of white){
      haze(c,o.x+8,o.y+12,o.R*1.36,o.R*1.33,'#0d1536e6');
      sphere(c,o.x,o.y,o.R,['#ffffff','#fff','#dde5ed'],true);
    }
  }
  const state={balls,white,active:0,advance,show,tap};return state;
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
      const n={x,y,i,j,id:nodes.length,links:[],adj:[],glow:true};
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
  c.fillStyle=ramp(c.createLinearGradient(0,0,w,1000),'#101831','#172648','#20183b');c.fillRect(0,0,w,1000);
  for(let i=0;i<3000;i++)oval(c,w*r(),r()*1000,.6,.7,'#c9dded35');
  const radius=Math.min(U,V)*.36;c.lineCap='round';c.lineJoin='round';
  for(const [d,color] of [[13,'#0ebdac23'],[6,'#2aa8bc'],[3.8,'#5ff1c7'],[1.4,'#1799aa'],[0,'#071329']]){
    c.strokeStyle=color;c.lineWidth=2*radius+d;c.beginPath();
    for(const [n,q] of routes){c.moveTo(n.x,n.y);c.lineTo(q.x,q.y)}
    c.stroke();
  }
  for(const o of homes){
    const x=o.x-13,y=o.y-13,W=o.w+26,H=o.h+26;
    panelRect(c,x,y,W,H,15,'#2c2348','#c583ff',2.4);
    panelRect(c,x+6,y+6,W-12,H-12,11,'#443669','#9376c5',1);
    for(let k=0;k<3;k++)stroke(c,'#fdb5ff',2,x+10+k*9,y+H-2,x+16+k*9,y+H-7);
  }
  const state={area,homes,agents:[],go:null,turns:0,round:0,delay:0,advance,show,tap};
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
    state.round++;state.go=null;state.agents=[];
    function spawn(n,rate){state.agents.push({at:n,to:n,prev:n,x:n.x,y:n.y,rate,tail:[]})}
    spawn(nearest(w*.47,480),153);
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
    if(n.glow){n.glow=false;state.left--}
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
    for(const [i,b] of state.agents.entries()){
      if(b.x===b.to.x&&b.y===b.to.y){
        b.prev=b.at;b.at=b.to;b.to=decide(b,i);
      }
      const dx=b.to.x-b.x,dy=b.to.y-b.y,d=Math.hypot(dx,dy);
      b.angle=Math.atan2(dy,dx);
      if(!b.tail.length||Math.hypot(b.x-b.tail[0].x,b.y-b.tail[0].y)>3){
        b.tail.unshift({x:b.x,y:b.y});if(b.tail.length>12)b.tail.pop();
      }
      const k=d?Math.min(1,b.rate*dt/d):1;
      b.x+=dx*k;b.y+=dy*k;
      const hero=state.agents[0];
      if((i&&Math.hypot(b.x-hero.x,b.y-hero.y)<28)||!state.left)state.delay=1.3;
    }
  }
  function show(c,t){
    for(const n of area)if(n.glow){
      const s=3.1+Math.sin(n.i*.5+n.j*.3+t*2)*.75;
      if(n.id%11===0)haze(c,n.x,n.y,19,19,'#ffb733b9');
      polygon(c,n.id%11===0?'#ffbf57':'#9aeacb',n.x-s,n.y,n.x,n.y-s*1.52,n.x+s,n.y,n.x,n.y+s*1.52);
    }
    if(state.go){
      const {x,y}=state.go.node;
      c.beginPath();c.arc(x,y,13+Math.sin(t*7)*4,0,TAU);c.strokeStyle='#ffcb53';c.lineWidth=2.8;c.stroke();
    }
    for(const [j,b] of state.agents.entries()){
      const color=['#ffbf32','#ff4766','#b47aff','#47cdff','#ff875b','#fb6ec9','#92b5ff'][j];
      for(const [k,q] of b.tail.entries())oval(c,q.x,q.y,5-k*.4,5-k*.4,color+'35');
      haze(c,b.x,b.y,42,42,color+'9b');
      c.save();c.translate(b.x,b.y);c.rotate(b.angle);
      if(j===0){
        if(state.delay>0){
          for(let k=0;k<15;k++){c.rotate(TAU/15);oval(c,31*(1.31-state.delay),0,3,2,'#ffce54')}
        }else{
          for(const k of [-1,1])oval(c,0,11*k,11,4+Math.sin(t*27)*2.8,'#e1fffbcf',-.48*k);
          oval(c,-5,0,11.5,8.5,ramp(c.createLinearGradient(-14,-4,2,5),'#fffabd','#ffc036','#ed6c20'));
          oval(c,7,0,9,10,'#412752');
          for(const k of [-1,1])oval(c,10,4*k,3.7,2.1,'#ffeac0');
        }
      }else{
        polygon(c,color,17,0,-12,-15,-6,0,-12,15);
        polygon(c,'#371d50',11,0,-7,-9,-3,0,-7,9);
        oval(c,3,0,4,4,'#fff5ed');
        for(const k of [-1,1])stroke(c,color,2.6,-14,5*k,-17,12*k);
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
  const bodyY=x=>Math.sin(u+x*.043)*17*Math.pow(clamp((25-x)/90),2.2);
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
function koiGarden(c,w,icons){
  const r=seed(29637),pads=[],koi=[],food=[],rings=[],state={pads,koi,food,rings,eaten:0,advance,show,tap};
  c.fillStyle=ramp(c.createLinearGradient(0,0,w,986),'#12455a','#208378','#0c4d58','#147975','#153d54');c.fillRect(0,0,w,1000);
  for(let i=0;i<67;i++)haze(c,w*r(),r()*1000,130+290*r(),90+180*r(),i%2?'#4ed3af61':'#012f49a8',r()*TAU);
  for(let i=0;i<2400;i++){
    const a=TAU*r(),x=(.5+.54*Math.cos(a)*(.67+r()*.45))*w,y=500+514*Math.sin(a)*(.64+r()*.52),s=4+r()*27;
    oval(c,x+3,y+5,s,s*.71,'#062b3951',a);
    oval(c,x,y,s,s*.71,ramp(c.createLinearGradient(x-s,y-s,x+s,y+s),i%3?'#8ccc9f55':'#5aaabb52','#05485861'),a);
  }
  for(let i=0;i<10000;i++){
    const x=w*r(),y=1000*r();oval(c,x,y,r()*1.32,.81,'#d7eed333');
  }
  for(const o of groupsOf(icons,37)){
    const x=o.x+o.w/2,y=o.y+o.h/2,A=o.w*.59+32,B=o.h*.66+26;
    pads.push({x,y,A,B});
    haze(c,x+14,y+23,A*1.32,B*1.45,'#011e37d9');
    oval(c,x,y,A,B,ramp(c.createLinearGradient(x-A,y-B,x+A,y+B),'#fffffe','#e4ede3','#96c0c6'));
    oval(c,x,y,A-7,B-7,ramp(c.createLinearGradient(x-A,y-B,x+A,y+B),'#84aab5','#e3edf0','#fffff9'));
  }
  const open=(x,y,k=0)=>x>=k&&x<=w-k&&y>=k&&y<=1000-k&&pads.every(o=>((x-o.x)/(o.A+k))**2+((y-o.y)/(o.B+k))**2>=1);
  function lily(x,y,s,bloom){
    c.save();c.translate(x,y);c.rotate(r()*TAU);
    haze(c,4,10,s*1.35,s*1.3,'#021d32d7');
    c.beginPath();c.moveTo(0,0);c.arc(0,0,s,.24,TAU-.2);c.closePath();
    c.fillStyle=ramp(c.createLinearGradient(-s,-s,s,s),'#d0e472','#66af54','#27725a','#1a5e54');c.fill();
    c.strokeStyle='#d3ec9c9b';c.lineWidth=.9;c.stroke();
    for(let i=.29;i<6;i+=.3)stroke(c,'#e4f6b44d',.94,0,0,Math.cos(i+.14)*s*.48,Math.sin(i+.14)*s*.46,Math.cos(i)*s,Math.sin(i)*s);
    for(let i=0;i<7;i++){
      const a=1+r()*4.6,d=r()*s*.82,X=Math.cos(a)*d,Y=Math.sin(a)*d,m=.7+r()*2;
      oval(c,X,Y,m,m,'#227f684d');oval(c,X-.7,Y-.7,m*.56,m*.56,'#ecffffe6');
    }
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
    const size=.59+r()*.59;
    for(let k=0;k<200;k++){
      const x=r()*w,y=r()*1000;
      if(!open(x,y,70*size)||koi.some(b=>Math.hypot(b.x-x,b.y-y)<135))continue;
      koi.push({x,y,size,id,a:r()*TAU,ph:r()*TAU,beat:3.3+r()*1.4,variant:id%5,speed:30});break;
    }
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
  function advance(dt,t){
    for(let i=rings.length-1;i>=0;i--)if((rings[i].t+=dt)>2.6)rings.splice(i,1);
    for(let i=food.length-1;i>=0;i--)if((food[i].age+=dt)>food[i].ttl)food.splice(i,1);
    for(const b of koi){
      let dist=Infinity,target=null;
      const mouthX=b.x+Math.cos(b.a)*47*b.size,mouthY=b.y+Math.sin(b.a)*47*b.size;
      for(const q of food){
        const d=Math.hypot(q.x-mouthX,q.y-mouthY);
        if(d<dist){dist=d;target=q}
      }
      if(target&&dist<17&&target.age>.23){
        food.splice(food.indexOf(target),1);state.eaten++;
        if(rings.length<16)rings.push({x:target.x,y:target.y,t:1.55});
      }
      let aim=target?Math.atan2(target.y-b.y,target.x-b.x):b.a+.49*Math.sin(t*.85+b.ph)+.34;
      const speed=target?Math.min(151,61+dist*.38):32+9*Math.cos(t*.64+b.ph);
      b.speed+=(speed-b.speed)*Math.min(1,dt*2);
      let dx=Math.cos(aim),dy=Math.sin(aim);
      for(const q of koi)if(q!==b){
        const X=b.x-q.x,Y=b.y-q.y,d=Math.hypot(X,Y)||1;
        if(d<89){const f=(1-d/89)*(target?.58:1.9);dx+=X*f/d;dy+=Y*f/d}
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
      else b.a+=dt*2.8;
    }
  }
  function show(c,t){
    for(const b of koi)paintKoi(c,b,t,true);
    for(const b of koi)paintKoi(c,b,t,false);
    // Reflected strips break into short, shifting glints.
    for(let i=0;i<192;i++){
      const x=(i*93.6+Math.sin(t*.65+i)*24)%w,y=i*287.596%1000;
      const a=Math.cos(i*2.3+t*.86);
      if(!open(x,y,28)||a<0)continue;
      c.save();c.globalAlpha=a*.26;
      stroke(c,'#d9fff6',.82+1.15*a,x,y,x+12,y+a*6,x+22,y-a*4,x+33,y+1);
      c.restore();
    }
    for(const q of rings){
      c.save();c.globalAlpha=clamp(1-q.t/2.6);
      for(let j=0;j<3;j++){
        const d=(q.t+.08)*55-j*14;if(d<2)continue;
        c.beginPath();c.ellipse(q.x,q.y,d,d*.88,0,0,TAU);c.strokeStyle='#b4fff4bb';c.lineWidth=1.5;c.stroke();
      }
      c.restore();
    }
    for(const q of food){
      const y=q.y-Math.max(0,1-4*q.age)**2*93+Math.sin(t*2+q.phase)*1.5;
      oval(c,q.x+3,q.y+4,3.5,3,'#112e3f73');
      oval(c,q.x,y,3.7,3.3,'#a85b1f');oval(c,q.x-.6,y-1,2.47,2.27,'#ffd882');
    }
  }
  return state;
}
