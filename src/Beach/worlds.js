// Studio miniatures. All dimensions are in the same 1000-unit space as the desktop.
// The expensive ground paintings are baked once per layout. Moving parts never
// need a full-frame pixel read or a network asset.
function speckles(c,w,h,r,n,color){
  c.fillStyle=color;
  for(let i=0;i<n;i++)c.fillRect(r()*w,r()*h,r()*2+.3,r()*1.7+.3);
}
function alpineTrack(w){
  // Sample the closed spline once, then walk it by length. Each axle uses
  // its own distance on the rail, even at the tightest hairpins.
  const knots=[[.08,350],[.24,102],[.41,202],[.59,306],[.79,165],[.93,353],[.845,723],[.68,865],[.52,681],[.398,564],[.29,670],[.15,794],[.055,604]];
  const points=[],n=knots.length;
  let length=0;
  for(let i=0;i<n;i++)for(let j=0;j<=96;j++){
    if(i&&j===0)continue;
    const t=j/96;
    const axis=k=>{
      const [a,b,d,e]=[-1,0,1,2].map(z=>knots[(i+z+n)%n][k]);
      return b+.5*t*(d-a+t*(2*a-5*b+4*d-e+t*(3*(b-d)+e-a)));
    };
    const x=axis(0)*w,y=axis(1),p=points.at(-1);
    if(p)length+=Math.hypot(x-p.x,y-p.y);
    points.push({x,y,length});
  }
  function at(s){
    s=(s%length+length)%length;
    let a=0,b=points.length-1;
    while(b-a>1){let k=(a+b)>>1;if(points[k].length>s)b=k;else a=k}
    const u=points[a],v=points[b],d=(s-u.length)/(v.length-u.length);
    return {x:u.x+(v.x-u.x)*d,y:u.y+(v.y-u.y)*d,angle:Math.atan2(v.y-u.y,v.x-u.x)};
  }
  return {points,length,at};
}
function railway(c,w,icons,canvas,scale){
  const r=seed(7923),rail=alpineTrack(w),plots=groupsOf(icons,51),wood=[],lights=[],level=gardenAge();
  const river=y=>w*(.49+.084*Math.sin(y*.007-.8)+.035*Math.sin(y*.015+.35));
  const near=(x,y,n)=>plots.some(a=>x>a.x-n&&x<a.x+a.w+n&&y>a.y-n&&y<a.y+a.h+n);
  const sparse=rail.points.filter((_,i)=>!(i%4));
  const clear=(x,y,n)=>Math.abs(x-river(y))>82+n&&!near(x,y,n)&&!sparse.some(p=>(p.x-x)**2+(p.y-y)**2<(43+n)**2);
  function trail(points,color,size,off=0){
    c.strokeStyle=color;c.lineWidth=size;c.beginPath();
    for(const p of points)c.lineTo(p.x,p.y+off);
    c.stroke();
  }
  c.lineCap=c.lineJoin='round';
  c.fillStyle=ramp(c.createLinearGradient(0,0,w*.5,1000),'#36755e','#92bd5e','#d1d875','#80af62','#417e63');
  c.fillRect(0,0,w,1000);
  for(let i=0;i<220;i++)haze(c,r()*w,r()*1000,60+240*r(),75+120*r(),['#ffef9160','#12614a5a','#45855566'][i%3],-.55);
  // Terraced fields with a cut grass edge.
  for(let i=0;i<40;i++){
    const x=r()*w,y=r()*1100,h=39+65*r();
    c.save();c.translate(x,y);c.rotate(-.64+.32*r());
    for(let j=0;j<12;j++)stroke(c,i%3?'#fce48139':'#14554422',7,0,j*9,h,j*9+6,h*1.72,j*9-13);
    c.restore();
  }
  for(let i=0;i<w*13;i++){
    const x=r()*w,y=r()*1000;
    stroke(c,i%3?'#275f3c3b':'#f9ffbc78',.6+r(),x,y,x+r()*4,y-1-r()*4);
  }
  const banks=Array.from({length:265},(_,i)=>({x:river(i*5-150),y:i*5-150}));
  for(const [color,size] of [['#57653f',156],['#bcad7d',151],['#ead9af',134],['#bdebd2',114],['#64c3b8',107],['#219b9e',80],['#19889a',48]])trail(banks,color,size);
  for(let i=0;i<1700;i++){
    const y=r()*1010,x=river(y),a=(r()-.5)*95;
    stroke(c,i%3?'#bdfff45a':'#074f7260',r()*2,x+a,y,river(y+6)+a,y+6);
    if(i%4===0){
      const v=x+(i%8?-1:1)*(56+22*r())*Math.hypot(1,(river(y+1)-x));
      oval(c,v,y,3+r()*8,2+r()*4,'#405f538c');
      oval(c,v-1,y-2,2+r()*6,1+r()*3,'#e1ddc2af');
    }
  }
  // Old road through the village, bridge decks span both river crossings.
  for(const [col,size] of [['#876d4e60',23],['#ecd5a3',19],['#ffedc5',12]]){
    stroke(c,col,size,w*.06,-20,w*.03,498,w*.36,315,w*.33,1080);
    stroke(c,col,size,w*.7,-4,w*.76,494,w*.58,501,w*1.1,600);
  }
  const conifers=Array.from({length:9},(_,j)=>stamp(canvas,106,132,g=>{
    g.fillStyle='#624b31';g.fillRect(-3,17,7,28);
    const palette=[['#133f3e','#29675a','#509465','#8fb557'],['#194941','#367558','#80a94c','#bdd25e'],['#163f49','#24625e','#4c9582','#80bc8c']][j%3];
    for(let k=0;k<6;k++){
      const y=30-k*12,b=35-k*4+j%2*4;
      for(let a=0;a<15;a++){
        const d=(a-7)/7,u=b*d,v=y+10*(1-Math.abs(d))+r()*6;
        polygon(g,palette[d>0?0:1],0,y-33,u-b*.24,v-7,u,v,u+b*.24,v-7);
        polygon(g,palette[d>.05?1:d<-.17?3:2],-1,y-33,u-4,v-8,u,v-3);
      }
    }
  },1.55));
  function cottage(g,x,y,s,key){
    g.save();g.translate(x,y);g.scale(s,s);
    polygon(g,'#21493e65',-42,10,26,-18,80,17,19,44);
    polygon(g,'#fff3cf',-44,-48,10,-32,10,17,-44,0);
    polygon(g,'#c69a72',10,-32,28,-62,47,-46,47,0,10,17);
    for(let j=0;j<3;j++){
      const u=-37+j*16,v=-31+j*5;
      g.fillStyle='#13545a';g.fillRect(u-3,v-3,13,16);
      g.fillStyle='#ffe39c';g.fillRect(u,v,7,10);
      stroke(g,'#945033',1.4,u+3,v,u+3,v+10);
    }
    polygon(g,'#6f4436',20,-16,34,-23,34,5,20,12);
    polygon(g,'#542d26',-53,-44,-32,-79,28,-67,55,-45,10,-22);
    const red=key%4;
    polygon(g,red?'#d64530':'#236474',-53,-49,-32,-83,29,-67,9,-30);
    polygon(g,red?'#903025':'#204052',9,-30,29,-67,53,-50,50,-46,29,-60,12,-26);
    for(let i=1;i<12;i++)stroke(g,'#fff6b556',2,-53+i*5,-50+i*1.56,-32+i*5,-82+i*1.35);
    stroke(g,'#ffb77b',3,-32,-82,28,-66);
    g.fillStyle='#713d2d';g.fillRect(-21,-85,8,19);g.fillStyle='#ffddab';g.fillRect(-24,-86,14,4);
    g.restore();lights.push({x:x-15*s,y:y-17*s});
  }
  const occupied=[];
  for(let j=0;j<580;j++){
    const x=r()*w,y=r()*1060;
    if(occupied.length>=amount('cabins')+3*level)break;
    if(!clear(x,y,78)||occupied.some(p=>(p.x-x)**2+(p.y-y)**2<112**2))continue;
    occupied.push({x,y});wood.push({x,y,s:.77+r()*.33,key:j,house:true});
  }
  for(let i=0;i<amount('pines')*1.42;i++){
    const x=r()*w,y=r()*1100;
    for(let j=0;j<9;j++){
      const a=x+(r()-.5)*158,b=y+r()*125,s=.38+r()*.66;
      if(clear(a,b,s*53)&&!occupied.some(o=>Math.abs(a-o.x)<67&&Math.abs(b-o.y)<79))wood.push({x:a,y:b,s,key:i%9});
    }
  }
  for(let i=0;i<600+level*370;i++){
    const x=r()*w,y=r()*1000;
    if(clear(x,y,1))for(let k=0;k<7;k++)oval(c,x+r()*33,y+r()*19,1+r(),1.7,['#fff7dd','#ffb22f','#fb7962'][i%3]);
  }
  for(const p of wood)haze(c,p.x+23*p.s,p.y+12*p.s,55*p.s,23*p.s,'#133738a0',.6);
  for(const p of wood.sort((a,b)=>a.y-b.y)){
    const {x,y,s,key}=p;
    if(p.house)cottage(c,x,y,s,key);
    else c.drawImage(conifers[key],x-53*s,y-110*s,106*s,132*s);
  }
  trail(rail.points,'#233d3a66',48,10);
  trail(rail.points,'#67584e',47);trail(rail.points,'#a69878',42);
  for(let i=0;i<rail.length;i+=9){
    const p=rail.at(i);c.save();c.translate(p.x,p.y);c.rotate(p.angle);
    if(Math.abs(p.x-river(p.y))<123){
      c.fillStyle='#1b3d42';c.fillRect(-5,-33,11,66);
      c.fillStyle='#d77643';c.fillRect(-4,-32,8,64);
      c.fillStyle='#ffdb8d';c.fillRect(-5,-31,10,2);c.fillRect(-5,29,10,2);
    }
    c.fillStyle=i%3?'#614230':'#503b31';c.fillRect(-2.8,-18,5.6,36);
    c.fillStyle='#b98959';c.fillRect(-2,-18,1,36);c.restore();
  }
  for(const side of [-1,1]){
    const path=rail.points.map(p=>{
      let a=rail.at(p.length).angle;
      return {x:p.x-side*12*Math.sin(a),y:p.y+side*12*Math.cos(a)};
    });
    trail(path,'#2d3232',5,1.3);trail(path,'#e7e2c8',2.55);
  }
  const covers=plots.map(o=>{
    const ww=o.w+62,hh=o.h+62;
    const roof=stamp(canvas,ww+30,hh+35,g=>{
      const x=-ww/2,y=-hh/2;
      panelRect(g,x+9,y+15,ww,hh,15,'#142d3399');
      panelRect(g,x,y,ww,hh,12,'#6b4030');
      panelRect(g,x,y-6,ww,hh,12,'#f9d397');
      panelRect(g,x+6,y,ww-12,hh-13,7,'#307076');
      for(let j=x+12;j<-x-8;j+=13)stroke(g,'#183b5045',2,j,y+3,j,-y-16);
      for(let j=x+14;j<-x-8;j+=34)oval(g,j,-y,3,2,'#fff1a4');
    },Math.max(.5,scale));
    return {x:o.x-46,y:o.y-48.5,ww:ww+30,hh:hh+35,roof};
  });
  const coaches=Array.from({length:4},(_,j)=>stamp(canvas,110,66,g=>{
    panelRect(g,-43,-20,86,42,6,'#162f39');
    panelRect(g,-39,-18,78,36,6,['#dc3f22','#db4825','#e7a334','#138182'][j]);
    for(let i=-31;i<35;i+=13)for(let k of [-18,9]){
      g.fillStyle='#1c3441';g.fillRect(i,k,9,9);
      g.fillStyle='#ffdf90';g.fillRect(i+1,k+1,7,5);
    }
    if(j){
      panelRect(g,-41,-13,82,26,6,ramp(g.createLinearGradient(0,-11,0,12),'#d0b998','#fff9de','#eddbbe'));
      for(let i=-30;i<37;i+=15)stroke(g,'#a1937e55',1,i,-11,i,11);
      for(let i of [-23,13])panelRect(g,i,-5,9,10,2,'#779292');
    }else{
      panelRect(g,-44,-21,34,42,5,'#983222');panelRect(g,-43,-21,30,39,4,'#f25637');
      panelRect(g,-11,-14,49,28,5,ramp(g.createLinearGradient(0,-13,0,14),'#14202b','#5b7773','#142b39'));
      for(let i of [-6,9,31])stroke(g,'#e7a842',3,i,-13,i,13);
      oval(g,21,0,9,9,'#cc9a56');oval(g,21,0,7,7,'#15222d');
      oval(g,41,0,4,6,'#fff3a1');oval(g,0,0,5,5,'#f5ba52');
    }
  },2));
  let distance=rail.length*.48,speed=85,signal=null;
  const smoke=[],rr=seed(713);
  let puff=0;
  return {rail,smoke,get distance(){return distance},get signal(){return signal},
    tap(x,y){
      let nearest=rail.points.reduce((a,b)=>(a.x-x)**2+(a.y-y)**2<(b.x-x)**2+(b.y-y)**2?a:b);
      signal={...nearest,wait:2.7};return true;
    },
    advance(dt){
      let target=amount('speed');
      if(signal){
        const left=(signal.length-distance+rail.length)%rail.length;
        target=Math.min(target,Math.sqrt(Math.max(0,left-53)*108));
        if(left<54&&(signal.wait-=dt)<=0)signal=null;
      }
      speed+=clamp(target-speed,-dt*97,dt*47);distance=(distance+speed*dt)%rail.length;
      if((puff-=dt)<0){
        const a=rail.at(distance+21);
        smoke.push({x:a.x,y:a.y-22,v:rr()*18,age:0});puff=.115;
      }
      for(const p of smoke){p.age+=dt;p.y-=dt*(36+p.v);p.x+=dt*(18+p.v)}
      while(smoke[0]?.age>2.65)smoke.shift();
    },
    show(g,t){
      g.save();
      for(let i=0;i<55;i++){
        const y=(i*117.3+t*31)%1020,x=river(y)+Math.cos(i*63)*33;
        stroke(g,'#e3fff490',1.6,x,y,river(y+7)+x-river(y),y+7);
      }
      for(let i=amount('wagons');i>=0;i--){
        const p=rail.at(distance-88*i),a=rail.at(distance-88*i+30),b=rail.at(distance-88*i-30);
        const angle=Math.atan2(a.y-b.y,a.x-b.x);
        g.save();g.translate(p.x,p.y);
        for(let k=0;k<2;k++){
          g.save();g.translate(k?0:8,k?0:6);g.rotate(angle);
          panelRect(g,-47,-21,94,42,8,k?'#15202b':'#12263676');g.restore();
        }
        g.save();g.translate(0,-13);g.rotate(angle);
        g.drawImage(coaches[i?1+(i-1)%3:0],-55,-33,110,66);g.restore();
        if(!i){
          const lamp=rail.at(distance+45);
          haze(g,lamp.x-p.x,lamp.y-p.y-15,44,32,'#ffe381cc');
          if(world.pet)drawCat(g,-26*Math.cos(angle),-30-26*Math.sin(angle),.64,t,'cap',Math.cos(angle)<0);
        }
        g.restore();
      }
      for(const p of smoke){
        g.globalAlpha=.72*(1-p.age/2.65)**1.6;
        haze(g,p.x,p.y,11+p.age*24,11+p.age*22,'#fffdf4');
      }
      g.globalAlpha=1;
      if(signal){
        const {x,y}=signal;
        stroke(g,'#23383f',6,x,y,x,y-59);panelRect(g,x-12,y-77,24,36,9,'#172831');
        oval(g,x,y-63,8,8,'#fc4932');haze(g,x,y-63,28,28,'#ff6745a0');
      }
      for(const p of covers)g.drawImage(p.roof,p.x,p.y,p.ww,p.hh);
      if(lightLevel>.08)for(const p of lights)haze(g,p.x,p.y,54,39,'#ffcf6499');
      g.restore();
    }};
}

function rainy(c,w,icons,canvas,scale){
  const r=seed(296),groups=groupsOf(icons,42);
  const city=canvas(Math.ceil(w*.62),620),g=city.getContext('2d');
  g.scale(.62,.62);
  const dusk=world.light==='day',sky=dusk?['#418db0','#93c1cf','#fff1d2','#678095']:['#081a35','#224269','#996082','#f7a576'];
  g.fillStyle=ramp(g.createLinearGradient(0,0,0,650),...sky);g.fillRect(0,0,w,1000);
  haze(g,.69*w,435,w*.51,323,'#ffb7848a');
  for(let i=0;i<48;i++)haze(g,r()*w,r()*435,100+r()*350,28+r()*55,i%3?'#143d6652':'#ee857027',-.08);
  const light=['#ffbd75','#ff737a','#55e2ff','#f2d8ab','#ff5789'];
  const glare=[];
  for(let z=0;z<3;z++){
    const far=['#4a4b70','#25395a','#101e38'][z];
    for(let x=-32;x<w;){
      const size=21+r()*49+z*20,y=222+r()*264+z*63-90*Math.abs(x/w-.53);
      g.fillStyle=ramp(g.createLinearGradient(x,y,x,670),far,z===2?'#0c182b':'#8c5668');
      g.fillRect(x,y,size,685-y);g.fillRect(x+size*.22,y-11,size*.47,12);
      if(r()<.4){
        stroke(g,far,3,x+size*.45,y,x+size*.45,y-50);
        oval(g,x+size*.45,y-50,3,3,'#ff6463');
      }
      const col=light[Math.floor(r()*light.length)];
      for(let a=6;a<size-8;a+=11)for(let b=y+14;b<646;b+=16){
        if(r()<.62)continue;
        g.fillStyle=(r()<.32?'#fbd296':col)+(r()<.25?'ee':'80');
        g.fillRect(x+a,b,6,6+r()*5);
      }
      if(z>0&&r()<.49){
        const x1=x+size-12;
        g.fillStyle=col;g.fillRect(x1,y+12,7,90);
        for(let i=0;i<6;i++)haze(g,x1,y+19+i*14,38,28,col+'89');
      }
      x+=size+1+r()*14;
    }
  }
  // An amber observation tower, suspension lines and lanterns reflected in the canal.
  g.save();g.translate(w*.665,0);
  for(let i=0;i<34;i++){
    const y=504-10*i,s=5+51*Math.pow((y-164)/340,2);
    stroke(g,'#ff8348',4,-s,y,s,y-10);stroke(g,'#ffb85b',2,-s,y-10,s,y);
    for(let k of [-1,1])stroke(g,'#ffd484',4,s*k,y,(s-2)*k,y-11);
    if(!(i%3))haze(g,0,y,32+s,38,'#ff7b3840');
  }
  stroke(g,'#ffedd2',5,0,180,0,73);
  for(let y=98;y<175;y+=19)stroke(g,'#fc7045',6,0,y,0,y+9);
  for(const [y,s] of [[169,12],[257,31],[273,27],[400,54]]){
    g.fillStyle='#ff8442';g.fillRect(-s,y,2*s,13);g.fillStyle='#fff7c0';g.fillRect(-s,y+4,2*s,4);
  }
  haze(g,0,76,23,23,'#ff5454');oval(g,0,76,4,4,'#ffebcb');g.restore();
  g.fillStyle='#0f1c30';g.fillRect(0,626,w,28);
  for(let x=0;x<w;x+=192){
    g.fillRect(x,641,18,40);stroke(g,'#1b2b47',10,x,674,x+70,615,x+192,674);
  }
  for(let i=0;i<w*.12;i++){
    const x=r()*w,y=565+r()*75,size=2+r()*10,col=light[i%5];
    glare.push({x,y,size,col});
    haze(g,x,y,55,49,col+'76');oval(g,x,y,size,size,col+'e6');
  }
  for(let y=649;y<1000;y+=3){
    const shift=(r()-.5)*(y-620)*.32;
    g.drawImage(city,0,Math.max(0,640-(y-649)*1.31)*.62,city.width,2,shift-50,y,w+100,4);
  }
  g.fillStyle=ramp(g.createLinearGradient(0,643,0,955),'#0a14284a','#1a305685','#061929ec');
  g.fillRect(0,647,w,360);
  // A pair of small low-pass layers gives the out-of-focus background the
  // same soft edge in WebKit and in Chromium, including Canvas-only mode.
  const blur=canvas(Math.ceil(w*.17),170),b=blur.getContext('2d');
  b.imageSmoothingQuality='high';b.drawImage(city,0,0,blur.width,170);
  c.imageSmoothingQuality='high';c.drawImage(blur,0,0,w,1000);
  for(const p of glare){
    const {x,y,size,col}=p,s=size*(.55+r()*1.34);
    haze(c,x,y,5*s,5*s,col+'50');oval(c,x,y,s,s,col+'88');
    oval(c,x,y,s*.9,s*.9,col+'76');
    if(s>9)haze(c,x,699+r()*74,14,100,col+'58');
  }
  for(let i=0;i<50;i++){
    const x=r()*w,y=r()*900,s=9+42*r(),col=light[i%5];
    oval(c,x,y,s,s,col+'16');haze(c,x,y,s*2,s*2,col+'22');
  }
  // The lens atlas uses an inverted crop from the actual skyline.
  const lens=Array.from({length:20},(_,i)=>stamp(canvas,48,60,q=>{
    q.save();q.beginPath();q.moveTo(0,-24);q.bezierCurveTo(10,-24,20,-7,19,6);
    q.bezierCurveTo(18,30,-15,28,-19,8);q.bezierCurveTo(-22,-6,-10,-24,0,-24);q.clip();
    q.save();q.rotate(Math.PI);
    q.drawImage(blur,(i%5)*blur.width*.16,Math.floor(i/5)*17,blur.width*.36,95,-23,-28,46,57);
    q.restore();
    q.fillStyle=ramp(q.createLinearGradient(0,-19,0,23),'#041022bd','#00102712','#91e4ff55','#eafaffbf');
    q.fillRect(-22,-26,45,56);
    stroke(q,'#ffffffea',2.4,-12,14,-4,23,8,18);
    stroke(q,'#bbdbf4a8',1.2,-17,3,-17,-10,-8,-17);
    oval(q,-9,-11,2.1,3.8,'#ffffffcf',.51);oval(q,11,10,1.3,1.3,'#ffffffe6');q.restore();
  },1.2));
  function drop(g,x,y,s,k){
    g.drawImage(lens[k%20],x-1.15*s,y-s*1.5,s*2.3,s*3);
  }
  const dew=canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(scale*1000)));
  const d=dew.getContext('2d');d.scale(scale,scale);
  d.fillStyle=ramp(d.createLinearGradient(0,0,0,900),'#aecbf629','#cce6ff0b','#a8d9ff27');
  d.fillRect(0,0,w,1000);
  const blocked=(x,y,n=12)=>groups.some(o=>x>o.x-n&&x<o.x+o.w+n&&y>o.y-n&&y<o.y+o.h+n);
  for(let i=0;i<amount('dew')*w*.052;i++){
    const x=r()*w,y=r()*945,s=.58+Math.pow(r(),5)*6.8;
    if(!blocked(x,y,22))drop(d,x,y,s,i);
  }
  for(const {x,y,w:a,h:b} of groups){
    panelRect(c,x-21,y-20,a+42,b+40,28,'#08172a8c');
    stroke(c,'#cff2ff54',2,x,y+b+18,x+a,y+b+18);
  }
  c.fillStyle=ramp(c.createLinearGradient(0,932,0,1000),'#132138','#613332','#231c2d','#111729');c.fillRect(0,932,w,68);
  for(let i=0;i<135;i++)stroke(c,i%2?'#ffbf8544':'#0d162a50',r()*2,r()*w,944+r()*40,r()*w,944+r()*40);
  const mist=canvas(dew.width,dew.height),m=mist.getContext('2d');m.drawImage(dew,0,0);
  const beads=Array.from({length:amount('rain')},(_,i)=>({x:w*r(),y:r()*930,v:10+60*r(),size:3+r()*8,i}));
  const marks=[];
  let restore=0,dirty=false;
  function wipe(x,y,begin=false){
    const p=begin?null:marks.at(-1);
    m.save();m.scale(scale,scale);m.globalCompositeOperation='destination-out';m.lineCap='round';
    if(p)stroke(m,'#000',69,p.x,p.y,x,y);
    oval(m,x,y,35,35,'#000');m.restore();
    marks.push({x,y,age:0,begin});if(marks.length>320)marks.shift();
    for(const a of beads)if((a.x-x)**2+(a.y-y)**2<45**2){a.y=-r()*87;a.x=w*r()}
    dirty=true;
  }
  const pad=groups.reduce((a,o)=>o.x<w*.29&&o.y+o.h>775?w*.76:a,.18*w);
  return {beads,marks,trace:wipe,tap(x,y){wipe(x,y,true);return true},
    advance(dt,t){
      if(!dt)return;
      if(dirty&&(restore+=dt)>.1){
        // Restore untouched pixels exactly. Alpha-compositing more dew over
        // existing pixels would progressively fog the whole window after a wipe.
        m.clearRect(0,0,mist.width,mist.height);m.drawImage(dew,0,0);
        restore=0;dirty=marks.length>0;
        m.save();m.scale(scale,scale);m.lineCap=m.lineJoin='round';
        m.globalCompositeOperation='destination-out';m.strokeStyle='#000';m.lineWidth=70;
        for(let i=0;i<marks.length;){
          const p=marks[i++];m.beginPath();m.moveTo(p.x,p.y);m.lineTo(p.x+.01,p.y);
          while(i<marks.length&&!marks[i].begin&&marks[i].age>p.age-.36){
            const q=marks[i++];m.lineTo(q.x,q.y);
          }
          m.globalAlpha=(1-p.age/11)**2;m.stroke();
        }
        m.restore();
      }
      for(const p of marks)p.age+=dt;
      while(marks[0]?.age>11)marks.shift();
      const reset=a=>{a.y=-r()*70;a.x=r()*w;a.v=14+r()*35;a.size=3+r()*6};
      for(let i=0;i<beads.length;i++){
        const a=beads[i];
        a.v=clamp(a.v+dt*(a.size*8+91*Math.sin(2.4*t+i)-a.v*.63),3,210);
        a.y+=dt*a.v;a.x+=dt*Math.sin(a.y*.059+i)*a.v*.103;
        if(a.y>944||blocked(a.x,a.y,23)){reset(a);continue}
        for(let j=0;j<i;j++){
          const b=beads[j];
          if(a.y>0&&b.y>0&&Math.abs(a.x-b.x)<10&&Math.abs(a.y-b.y)<a.size+b.size){
            a.size=Math.min(15,Math.hypot(a.size,b.size));a.v+=23;reset(b);
          }
        }
      }
    },
    show(g,t){
      g.save();
      for(let j=0;j<14;j++){
        const x=(t*(22+j%5*7)+j*128.9)%(w+50)-25,y=613+j%3*5;
        haze(g,x,y,24,16,'#ffe294a3');oval(g,x,y,3,2,'#fff6b8');
      }
      for(let j=0;j<amount('rain')*3;j++){
        const y=(j*85.27+t*(442+j%5*111))%950,x=(j*153.33+w-y*.145)%w;
        stroke(g,'#d7eaff33',.74,x,y,x-5,y+32);
      }
      g.drawImage(mist,0,0,w,1000);
      for(const a of beads){
        stroke(g,'#d5eaff24',a.size*.89,a.x,a.y,a.x-2,a.y-a.v*.46);
        drop(g,a.x,a.y,a.size,a.i);
      }
      g.translate(pad,945);
      if(world.pet)drawCat(g,0,-5,1.43,t,'sleep',false);
      g.translate(117,0);
      oval(g,4,6,56,8,'#011328a0');oval(g,3,-1,50,5,'#c38768');
      stroke(g,'#dda676',8,20,-48,59,-61,56,-17,25,-20);
      panelRect(g,-29,-57,59,57,12,ramp(g.createLinearGradient(-28,-26,29,-26),'#fff3bb','#d88d57','#853735','#b35537'));
      oval(g,0,-55,29,6,'#ffe5b2');oval(g,0,-54,25,4,'#482224');
      for(let i=0;i<3;i++){
        const a=12*Math.sin(1.7*t+i);
        stroke(g,'#ffeac535',3+i*1.6,i*8-10,-65,a-18,-94,19-a,-108,a,-141);
      }
      g.restore();
    }};
}

function zen(c,w,icons,canvas,scale){
  const r=seed(731),age=gardenAge(),groups=groupsOf(icons,44),islands=[];
  const busy=(x,y,n)=>groups.some(b=>x>b.x-n&&x<b.x+b.w+n&&y>b.y-n&&y<b.y+b.h+n);
  for(const [x,y,a,b] of [[.28,386,132,88],[.67,650,167,90],[.84,224,79,63],[.14,792,83,60],[.52,110,52,36]]){
    if(!busy(x*w,y,a+60)&&islands.every(o=>Math.hypot(o.x-x*w,o.y-y)>a+o.a+90))
      islands.push({x:x*w,y,a,b});
  }
  for(const o of groups)islands.push({x:o.x+o.w/2,y:o.y+o.h/2,a:o.w*.63+42,b:o.h*.61+36,platform:true});
  c.fillStyle=ramp(c.createLinearGradient(0,0,w*.7,1060),'#c4ab87','#f7e9c8','#f4e3ba','#ddc9a1','#b19979');
  c.fillRect(0,0,w,1000);
  const step=amount('ridges');
  c.lineCap=c.lineJoin='round';
  function groove(fn){
    for(const [color,size,y] of [['#8d714c59',3.3,1],['#866c484d',1.2,0],['#fffae6b3',2,3.8]]){
      c.save();c.translate(0,y);c.beginPath();fn();c.strokeStyle=color;c.lineWidth=size;c.stroke();c.restore();
    }
  }
  for(let i=-16;i<1300/step;i++)groove(()=>{
    for(let x=-5;x<w+15;x+=12)c.lineTo(x,i*step+36*Math.sin(x*.006+i*.036)+14*Math.cos(x*.011-i*.044)+2*Math.sin(i+x*.06));
  });
  const ellipse=(o,d)=>{
    for(let j=0;j<=148;j++){
      const a=j*TAU/148,k=1+.046*Math.sin(3*a+o.x)+.022*Math.cos(5*a+o.y);
      c.lineTo(o.x+(o.a*k+d)*Math.cos(a),o.y+(o.b*k+d)*Math.sin(a));
    }
    c.closePath();
  };
  for(const o of islands){
    const n=Math.min(9,Math.ceil(o.a/step));
    c.beginPath();ellipse(o,n*step+5);c.fillStyle=ramp(c.createLinearGradient(o.x-o.a,o.y-o.b,o.x+o.a,o.y+o.b),'#ecdbb8','#f6e8cd','#dfcba6');c.fill();
    for(let i=1;i<=n;i++)groove(()=>ellipse(o,i*step));
  }
  for(const col of ['#49321430','#fffefa75'])speckles(c,w,1000,r,w*52,col);
  for(const o of islands){
    const {x,y,a,b}=o;
    haze(c,x+36,y+25,a*1.52,b*1.44,'#392c1aa6');
    c.beginPath();ellipse(o,0);
    c.fillStyle=ramp(c.createLinearGradient(x-a*.35,y-b,x+a*.33,y+b),'#bcc748','#769330','#495f2b','#223e30');c.fill();
    for(let i=0;i<Math.min(3500,a*b*.19);i++){
      const u=r()*TAU,d=Math.sqrt(r()),p=x+Math.sin(u)*a*d,q=y+Math.cos(u)*b*d;
      oval(c,p,q,1+r()*4,1+r()*2,i%3?'#dce5765e':'#163b27a1');
    }
    if(o.platform){
      panelRect(c,x-a*.82,y-b*.82,1.64*a,1.64*b,Math.min(26,b/2),'#344833ae');
    }else{
      for(let j=0;j<7;j++){
        const s=j===0?a*.57:a*(.08+r()*.24);
        stone(c,x+(j===0?0:Math.cos(j)*a*.69),y+(j===0?-10:Math.sin(j)*b*.59),s,j+Math.floor(x),false);
      }
    }
    for(let j=0;j<24+age*28;j++){
      const u=j*2.39,d=.8+r()*.27,p=x+Math.sin(u)*a*d,q=y+Math.cos(u)*b*d;
      if(j%7===0)stone(c,p,q,4+r()*8,j,false);
      else if(j>24)cherry(c,p,q,.08+r()*.19,u,false);
    }
  }
  // Frame with bamboo lengths and a cluster of overhanging Japanese maples.
  for(const y of [-7,992]){
    haze(c,w/2,y+26,w,65,'#35221993');
    for(let k=0;k<2;k++){
      const q=y+k*15-9;
      c.fillStyle=ramp(c.createLinearGradient(0,q,0,q+16),'#705234','#efd196','#b99359','#624628');
      c.fillRect(0,q,w,16);
      for(let x=45+k*60;x<w;x+=183)for(let v=0;v<4;v++)stroke(c,'#4b3224',2,x+v*3,q,x+v*3-3,q+15);
    }
  }
  const stamps=Array.from({length:5},(_,i)=>stamp(canvas,85,85,g=>{
    g.globalAlpha=.24;mapleLeaf(g,3,6,1,i*.73,true);
    g.globalAlpha=1;mapleLeaf(g,0,0,1,i*.73);
  },1.35));
  function branch(x,y,angle,len,depth){
    const u=x+len*Math.cos(angle),v=y+len*Math.sin(angle);
    stroke(c,'#3b3025',2+depth*3,x,y,(x+u)*.5+7,(y+v)*.5-12,u,v);
    stroke(c,'#967041',.8+depth,x,y-3,(x+u)*.5+5,(y+v)*.5-12,u,v);
    if(depth>0){
      branch(u,v,angle-.43-r()*.4,len*.76,depth-1);
      branch(u,v,angle+.33+r()*.45,len*.68,depth-1);
    }
    if(depth<=2){
      haze(c,u+33,v+55,102,75,'#40231364');haze(c,u,v,61,57,'#ad331bc0');
      for(let j=0;j<27;j++){
        const p=u+(r()-.5)*95,q=v+(r()-.5)*69,s=32+r()*45;
        if(!busy(p,q,10))c.drawImage(stamps[j%5],p-s/2,q-s/2,s,s);
      }
    }
  }
  if(amount('maples'))branch(-32,104,.04,140,4);
  if(amount('maples')>=2)branch(w+14,891,3.43,136,4);
  if(amount('maples')>=3)branch(w*.64,-90,1.93,102,3);
  const spots=[[.78,416],[.4,774],[.57,315],[.11,583],[.58,885]].filter(([x,y])=>!busy(x*w,y,84));
  const [lx,ly]=spots[0]||[.78,416];
  c.save();c.translate(w*lx,ly);
  haze(c,43,47,105,50,'#3f2a1c9a',.67);
  for(const [y,b,h] of [[28,53,24],[8,37,22],[-54,21,65],[-57,46,16],[-118,55,18]]){
    panelRect(c,-b,y,2*b,h,5,ramp(c.createLinearGradient(-b,y,b,y),'#aaa18c','#dfd8bc','#686960','#565349'));
    oval(c,0,y,b,7,'#ede2c6');
  }
  panelRect(c,-35,-101,70,42,4,'#61513a');
  for(const x of [-25,-6,13])panelRect(c,x,-96,12,31,2,'#ffd472');
  polygon(c,'#484f46',-66,-108,-25,-132,0,-151,30,-131,66,-108,0,-102);
  polygon(c,'#a8a589',-66,-108,-25,-132,0,-151,10,-108);
  oval(c,0,-151,14,13,'#6d7060');oval(c,-3,-155,10,7,'#aca891');c.restore();
  const lines=[],circles=[];
  function trace(x,y,begin=false){
    let l=lines.at(-1);
    if(begin||!l||l.pts.length>340){l={age:0,pts:[]};lines.push(l);if(lines.length>16)lines.shift()}
    const prev=l.pts.at(-1);
    if(prev&&Math.hypot(x-prev.x,y-prev.y)<5)return;
    l.age=0;l.pts.push({x,y,skip:busy(x,y,23)||islands.some(o=>((x-o.x)/(o.a+17))**2+((y-o.y)/(o.b+16))**2<1)});
  }
  const [cx,cy]=spots[1]||[.42,715];
  return {lines,circles,trace,tap(x,y){
    if(!busy(x,y,42)){circles.push({x,y,age:0});if(circles.length>9)circles.shift()}
    return true;
  },advance(dt){
    for(const list of [lines,circles]){
      for(const p of list)p.age+=dt;
      while(list[0]?.age>14)list.shift();
    }
  },show(g,t){
    g.save();
    for(const l of [...lines,...circles]){
      g.globalAlpha=clamp((14-l.age)/5);
      for(let j=-2;j<=2;j++){
        for(const z of [0,2.4]){
          g.beginPath();
          if(l.pts){
            let on=false;
            for(let i=1;i<l.pts.length;i++){
              const a=l.pts[i-1],b=l.pts[i];
              if(b.skip||a.skip||Math.hypot(a.x-b.x,a.y-b.y)>130){on=false;continue}
              const k=Math.atan2(b.y-a.y,b.x-a.x);
              const x=b.x-j*8*Math.sin(k),y=b.y+j*8*Math.cos(k)+z;
              if(!on)g.moveTo(x,y);else g.lineTo(x,y);
              on=true;
            }
          }else g.arc(l.x,l.y+z,32+j*9,-1.6,-1.6+TAU*clamp(l.age*2.4));
          g.strokeStyle=z?'#ffffebbf':'#8d714fba';g.lineWidth=z?2:3;g.stroke();
        }
      }
    }
    g.globalAlpha=1;
    const glow=50+lightLevel*95+4*Math.sin(t*5);
    haze(g,w*lx,ly-82,glow,glow,'#ffb937aa');
    for(let j=0;j<amount('leaves');j++){
      const x=(j*472.3+t*(6+j%9)+35*Math.sin(j+t*.34))%(w+80)-40;
      const y=(j*131.2+t*(10+j%15))%1100-50,s=19+j%6*5;
      if(busy(x,y,13))continue;
      g.save();g.translate(x,y);g.rotate(t*.57+j);g.scale(.73+.24*Math.cos(t*2+j),1);
      g.drawImage(stamps[j%5],-s/2,-s/2,s,s);g.restore();
    }
    if(world.pet){
      g.translate(cx*w,cy);haze(g,9,13,91,36,'#452e259a');
      oval(g,0,6,67,26,'#88272b');oval(g,0,0,65,21,'#d85c34');
      drawCat(g,0,0,1.18,t,'zen',false);
      mapleLeaf(g,40+11*Math.cos(t*2),-38+23*Math.sin(t*2),.53,t);
    }
    g.restore();
  }};
}

// Local calendar days. Save independent origins for the two living landscapes.
function worldOptions(value={},today=0){
  value=value||{};
  const one=(k,options)=>options.includes(value[k])?value[k]:options[0];
  const origin=k=>Number.isSafeInteger(value[k])&&value[k]>0&&value[k]<=today?value[k]:today;
  return {light:one('light',['original','auto','day','sunset','night']),
    performance:one('performance',['adaptive','full','eco']),pet:value.pet===true,
    volume:Number.isFinite(value.volume)?clamp(Math.round(value.volume),0,100):0,
    railwaySince:origin('railwaySince'),zenSince:origin('zenSince'),
    growRail:value.growRail===true,growZen:value.growZen===true};
}
let world=worldOptions(),lightLevel=0,localDay=0;
function gardenAge(index=theme){
  const origin=index===11&&world.growRail?world.railwaySince:index===13&&world.growZen?world.zenSince:null;
  return origin===null?0:clamp(Math.floor((localDay-origin)/2),0,3);
}
function lightAt(mode,h){
  if(mode==='auto'){
    const d=Math.abs(12-h);
    return [clamp(1-Math.abs(d-6)/1.9),clamp((d-5.8)/2.3)];
  }
  return [+(mode==='sunset'),+(mode==='night')];
}
function drawCat(c,x,y,scale,t,action,flip){
  const asleep=action==='sleep',tabby='#de762e',cream='#fff0cc',ink='#442a2d';
  const blink=asleep||(t%4.8<.16),ear=Math.max(0,Math.sin(t*2.7))**12;
  c.save();c.translate(x,y);c.scale(flip?-scale:scale,scale);
  c.lineCap=c.lineJoin='round';
  c.scale(1,(asleep?.78:1)+.022*Math.sin(t*3));
  stroke(c,'#a84725',11,-13,-5,-55,5,-58,-19,-44,-24+9*Math.sin(t*2));
  stroke(c,tabby,8,-13,-7,-55,3,-58,-21,-44,-26+9*Math.sin(t*2));
  oval(c,-44,-26+9*Math.sin(t*2),5,6,cream);
  oval(c,-4,-18,27,21,'#b6512b');
  oval(c,-5,-20,26,19,tabby);
  oval(c,5,-17,17,17,cream);
  for(const k of [-1,1]){
    const moving=k>0&&['zen','cap','play'].includes(action);
    const v=moving?(action==='cap'?Math.max(0,Math.sin(2*t))*24:14+10*Math.sin(t*2)):0;
    oval(c,k*(15+.73*v),-4-v,10,7,cream,-k*v*.032);
    for(let i=0;i<2;i++)stroke(c,'#b55e3c88',1,k*(13+i*4+.73*v),-2-v,k*(13+i*4+.73*v),2-v);
  }
  c.translate(asleep?14:3*Math.sin(t*.63),asleep?-30:-47);
  c.rotate(.064*Math.sin(t*1.25));
  for(const k of [-1,1]){
    const u=k*(24+4*ear);
    polygon(c,'#aa4e2c',k*27,1,u,-29,k*5,-14);
    polygon(c,tabby,k*26,0,u,-27,k*5,-14);
    polygon(c,'#f99e79',k*23,-6,u*.91,-22,k*10,-12);
  }
  oval(c,0,1,29,23,'#9b4a2d');
  oval(c,0,0,28.5,22,ramp(c.createLinearGradient(-7,-22,8,18),'#feb754','#ec812f','#c15d28'));
  oval(c,0,10,23,12,cream);
  for(let i=-1;i<=1;i++)polygon(c,'#ab4b24',i*6-3,-20,i*6+2,-20,i*5,-9-(i?3:0));
  for(const k of [-1,1]){
    if(blink)stroke(c,ink,2.4,k*8,0,k*13,5,k*17,0);
    else{
      oval(c,k*12,0,4,5.6,ink);oval(c,k*12-1,-1.7,1.3,1.5,'#fffada');
    }
    for(let j=0;j<2;j++)stroke(c,'#fff5d5',1.2,k*17,8+j*4,k*35,5+j*11);
    stroke(c,ink,1.45,0,9,k*3,14,k*6,10);
  }
  polygon(c,'#8a4541',-4,6,4,6,0,10);
  if(action==='cap'){
    oval(c,0,-23,23,9,'#173952');panelRect(c,-18,-24,36,12,4,'#1c5162');
    oval(c,1,-13,22,4,'#102634');oval(c,0,-21,4,4,'#ffd04c');
  }
  c.restore();
}
const petStories=['Sails a little wooden boat around the shallows','Chases a butterfly through the grass','Paraglides above the waves','Watches a drifting firefly','Explores the chart with a magnifying glass','Tours the rooftops in a balloon','Naps on a woven mat','Reaches for a rolling pencil','Balances on a striped beach ball','Guards a tiny lantern','Floats on a lotus raft','Waves from the locomotive','Sleeps beside the warm cup','Bats at a maple leaf'];
function petRoute(scene,w,f,old){
  if(!world.pet||theme>=11)return;
  const drift=theme===2||theme===5;
  const points=[[.33,710],[.65,412],[.79,648],[.32,283],[.18,564]].map(([x,y])=>({x:x*w,y}));
  const lane=channel(w,f,theme===0?scene.g?.rocks||[]:[],drift?106:63);
  scene.cat=mariner(lane,points,[29,42,37,19,14,32,0,29,45,33,22][theme],old?.theme===theme?old.cat:null);
}
function companion(c,s,t,dt){
  const p=s.cat;
  if(!world.pet||!p)return;
  p.move(dt);
  const a=Math.sin(t*2),k=theme;
  c.save();c.translate(p.x,p.y+3*a);
  const high=k===2||k===5;
  c.scale(high?.83:.92,high?.83:.92);
  haze(c,high?42:7,high?99:9,79,high?33:22,'#1b293f65');
  if(high){
    for(let i of [-1,1])stroke(c,'#fff3cf',1.4,17*i,-27,62*i,-103);
    if(k===2){
      for(let j=-4;j<=4;j++){
        const x=17*j,y=-153+2*j*j;
        panelRect(c,x-10,y,21,32,8,j%2?'#ff6436':'#fff0c1');
      }
    }else{
      for(let j=0;j<4;j++)oval(c,0,-143,62-j*17,68,['#ad3930','#ffbe55','#f26343','#ffda7a'][j]);
    }
  }
  if(k===10){
    oval(c,0,1,65,29,'#27514f');oval(c,-2,-4,63,29,'#83bd5b');
    for(let i=0;i<14;i++)stroke(c,'#c7e481',1,0,0,62*Math.cos(i*.45),-5+27*Math.sin(i*.45));
    bloom(c,46,6,.58,t*.11,true);
  }
  if(k===8){
    oval(c,0,1,43,43,ramp(c.createRadialGradient(-13,-17,3,0,0,49),'#fff','#ff8357','#bb3145'));
    stroke(c,'#fdfae6',9,-39,-9,-18,29,19,21,38,5);c.translate(0,-37);
  }
  if(k===6){oval(c,-1,0,66,34,'#ab6144');oval(c,-2,-2,62,31,'#ce9963')}
  if(k===1||k===3||k===9){
    const u=52+9*Math.cos(t*2),v=-65+a*16;
    haze(c,u,v,26,26,'#fff16cba');
    if(k===1)for(const side of [-1,1])oval(c,u+side*6,v,4+a*2,9,'#ffb22f',side*.64);
    else if(k===9)panelRect(c,u-8,v-10,16,24,5,'#ffe085');
    else oval(c,u,v,3,3,'#fefca7');
  }
  if(k===7)stroke(c,'#c86232',7,27,-10,62+11*a,-37);
  drawCat(c,0,-3,.97,t,k===6?'sleep':[1,3,7,10].includes(k)?'play':'sit',![1,3,7,10].includes(k)&&Math.cos(p.angle)<0);
  if(k===0||high){
    polygon(c,'#6f352a',-62,-14,62,-14,37,12,-43,12);
    stroke(c,'#ffcc6d',5,-60,-14,60,-14);
    stroke(c,'#da7b33',5,-47,-3,44,-3);
    if(!high)for(let i=0;i<3;i++)stroke(c,'#c3fcff91',2,-44+i*4,17+i*4,16,24+4*a,38-i*4,17+i*5);
  }
  if(k===4){
    stroke(c,'#683e2e',7,27,-8,44,-31);oval(c,49,-38,16,16,'#3f2a23');oval(c,49,-38,13,13,'#c1dfdc');
    stroke(c,'#fffdfa',3,41,-39,42,-46,50,-47);
  }
  c.restore();
}
