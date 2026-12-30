function worldOptions(value={},today=0){
  value=value||{};
  const one=(k,options)=>options.includes(value[k])?value[k]:options[0];
  const growth={};
  for(const key of [1,3,10]){
    const n=value.growth?.[key];
    if(Number.isSafeInteger(n)&&n>0&&n<=today)growth[key]=n;
  }
  return {light:one('light',['original','auto','day','sunset','night']),
    performance:one('performance',['adaptive','full','eco']),
    fpsCap:one('fpsCap',[60,45,30,24]),stageDays:one('stageDays',[2,1,3,7]),
    dawn:one('dawn',[6,4,5,7,8,9]),dusk:one('dusk',[18,16,17,19,20,21,22]),
    bed:one('bed',['auto','sea','wind','paper','town','pool','rail','rain','zen']),
    multi:value.multi===true,shelf:[],
    monitors:Array.isArray(value.monitors)?value.monitors.slice(0,32).map(n=>Number.isInteger(n)&&n>=-2&&n<=10?n:-1):[],
    volume:Number.isFinite(value.volume)?clamp(Math.round(value.volume),0,100):0,
    lamps:Number.isFinite(value.lamps)?clamp(Math.round(value.lamps),0,100):100,growth};
}
const habitats={1:'Patches of daisies and pink cosmos bloom in the meadow.',
  3:'Fern beds and red mushrooms spread along the forest path.',
  10:'Flowering water lilies grow in the shallows.'};
let world=worldOptions(),lightLevel=0,localDay=0,growthPreview=null;
function gardenAge(index=theme){
  if(growthPreview?.theme===index)return growthPreview.age;
  const start=world.growth[index];
  return start?clamp(Math.floor((localDay-start)/world.stageDays),0,3):0;
}
function lightAt(mode,h,dawn=6,dusk=18){
  if(mode==='auto'){
    const toEdge=Math.min(h-dawn,dusk-h);
    return [clamp(1-Math.abs(toEdge)/1.9),clamp((.2-toEdge)/2.3)];
  }
  return [+(mode==='sunset'),+(mode==='night')];
}

// Paint extra growth into the cached ground. A fixed seed keeps each clump
// rooted at the same spot when a second or third ring of flowers opens.
function growField(c,s,w,f,age){
  s.growthClusters=0;
  if(!age)return;
  const woods=!!s.path;
  for(let i=0;i<Math.ceil(w/(woods?105:65));i++){
    const r=seed(i*9127+321),u=(i+.18+.65*r())*(woods?105:65);
    const v=woods?s.path(u)+(i%2?1:-1)*(57+45*r()):65+r()*867;
    if(f.at(u,v)<65||s.plants.some(p=>Math.hypot(u-p.x,v-p.y)<p.s*63))continue;
    s.growthClusters++;
    const heading=r()*TAU,spread=.77+r()*.72,clump=.37+r()*.67;
    const steps=woods?2:3+Math.floor(r()*6);
    for(let j=0;j<steps*age;j++){
      const a=j*2.39+heading+.35*r(),d=Math.sqrt(j)*(woods?19:13)*spread*(.79+.49*r());
      const x=u+Math.cos(a)*d,y=v+Math.sin(a)*d*clump;
      c.save();c.translate(x,y);c.rotate(r()*.68-.34);
      const k=(.45+.73*r())*(1-j*(woods?.064:.018));
      c.scale(k,k);
      if(woods){
        haze(c,3,7,23,11,'#17270a89');
        for(const side of [-1,1]){
          c.save();c.rotate(side*(.76+.68*r()));
          stroke(c,'#51652a',1,0,4,0,-26);
          for(let l=0;l<6;l++)for(const t of [-1,1])
            oval(c,t*3,-l*4,5.8-l*.41,1.67,t<0?'#abcb50':'#76a441',-t*.61);
          c.restore();
        }
        if(j%2===0){
          panelRect(c,-3,-9,6,14,2,'#efe0ae');
          oval(c,0,-8,12,4,'#753522');
          c.beginPath();c.ellipse(0,-9,12,10,0,Math.PI,TAU);
          c.quadraticCurveTo(0,-4,-12,-9);
          c.fillStyle=ramp(c.createLinearGradient(-7,-17,4,-5),'#ffb04e','#e65927','#8c2721');c.fill();
          for(const [a,b] of [[-5,-14],[1,-11],[4,-16],[8,-10],[-8,-10]])oval(c,a,b,1.7,1.2,'#ffecb8');
        }
      }else{
        haze(c,3,6,13,9,'#28532885');
        stroke(c,'#365d24',1.8,0,8,1,1);
        for(const t of [-1,1])oval(c,5*t,6,7,2.1,t<0?'#73942e':'#467332',t*-.56);
        const hue=['#fff9cf','#ffabbb','#fff9ec','#ffbd31','#fa7686'][(j+i)%5];
        c.rotate(r()*3);
        for(let l=0;l<8;l++){
          c.rotate(TAU/8);oval(c,0,-5,2.31,4.76,hue);
          stroke(c,'#fffade94',.8,0,-2,0,-7.2);
        }
        oval(c,0,0,3.8,3.8,'#da6718');oval(c,-.4,-.9,3.1,2.9,'#ffce2d');
        oval(c,-1,-1.7,1,1,'#fff892');
      }
      c.restore();
    }
  }
}

function deskLight(c,s,w){
  const lamp=s.lamp;
  if(!lamp)return;
  const {x,y,k}=lamp,aim=s.notes||s.laptop||{x:w*.5,y:650};
  const angle=Math.atan2(aim.y-y,aim.x-x);
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(lamp.a);
  const gold=ramp(c.createLinearGradient(-65,-22,-48,32),'#fff1c8','#a45928','#54261d','#f3ac54');
  const steel=ramp(c.createLinearGradient(-60,-32,-32,23),'#638a91','#24435a','#0d1729','#1a2636');
  c.lineCap=c.lineJoin='round';
  // A pair of sprung arms runs between the cast base and the tilting shade.
  haze(c,-42,14,65,56,'#080e25df');
  oval(c,-49,7,36,36,gold);oval(c,-49,4,36,36,steel);
  oval(c,-49,4,30,30,'#142234');oval(c,-48,5,28,28,steel);
  oval(c,-66,15,4,4,'#f8b457');oval(c,-67,14,2.4,2.4,'#fff9bd');
  for(const [dy,l,hue] of [[6,13,'#0e122aab'],[0,11,'#071323'],[-1,6,'#526776'],[-3,1.4,'#d7c698']])
    stroke(c,hue,l,-49,4+dy,-10,-34+dy,39,dy);
  for(const [x,y] of [[-49,4],[-10,-34],[39,0]]){
    oval(c,x,y,10,10,steel);oval(c,x,y,6,6,gold);oval(c,x-1,y-1,2.5,2.5,'#fff4c4');
  }
  c.translate(39,0);c.rotate(angle-lamp.a);
  // Overlapping soft pools keep the grain and lettering beneath the light visible.
  haze(c,180,0,367,301,'#ff963450');
  haze(c,169,0,262,205,'#ffc15668');
  haze(c,158,0,201,156,'#ffe7a484');
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(32,side*33);c.lineTo(291,side*101);c.lineTo(178,0);c.lineTo(32,0);
    c.fillStyle=ramp(c.createLinearGradient(36,0,225,0),'#fff6bc91','#ffce6b21','#ffde9100');c.fill();
  }
  haze(c,43,0,98,96,'#ffda6485');
  c.beginPath();c.moveTo(-11,-15);c.quadraticCurveTo(-3,-34,36,-44);
  c.lineTo(36,44);c.quadraticCurveTo(-3,34,-11,15);c.closePath();
  c.fillStyle=ramp(c.createLinearGradient(0,-43,0,43),'#040e1b','#314d58','#679097','#1f3a47','#071222','#354653');c.fill();
  stroke(c,'#f3bf79',2,27,-41,27,41);
  oval(c,36,0,13,44,'#e1ac58');oval(c,38,0,11,41,'#ffe293');
  oval(c,40,0,9,35,'#ffffdf');haze(c,43,0,39,71,'#fff97497');
  c.restore();
  if(s.laptop){
    const l=s.laptop;
    c.save();c.translate(l.x,l.y);c.rotate(l.a);c.scale(l.k,l.k);
    haze(c,0,-98,386,244,'#9894ff40');
    panelRect(c,-258,-236,516,207,12,ramp(c.createLinearGradient(0,-236,0,-29),'#667dfa30','#ffb47c47','#c187ff2a'));
    haze(c,124,-161,76,71,'#ffd9a453');
    c.restore();
  }
  if(s.phone)haze(c,s.phone.x,s.phone.y,95,137,'#79bbff37',s.phone.a);
}

function coastalLight(c,s,w,f,t){
  if(!s.beacon){
    // Find a bank facing the open water, avoiding the icon clouds.
    let best=Infinity,spot;
    const avoid=[...items,...widgets.map(bounds)];
    const {branches,rocks,crabs}=s.g;
    for(let y=105;y<903;y+=17)for(let x=45;x<w-45;x+=15){
      const a=Math.atan2(510-y,w*.5-x),d=f.at(x,y);
      const score=Math.abs(y-475)*.31+Math.abs(d+31)*5;
      if(branches.some(o=>Math.abs(x-o.x)<o.scale*356+32&&Math.abs(y-o.y)<o.scale*271+30))continue;
      if(rocks.some(o=>o.s>8&&Math.hypot(o.x-x,o.y-y)<o.s+33)||
         crabs.some(o=>Math.hypot(o.x-x,o.y-y)<72))continue;
      if(score>=best||f.at(x+Math.cos(a)*102,y+Math.sin(a)*102)<25)continue;
      if(avoid.some(o=>x>o.x-37&&x<o.x+o.w+37&&y>o.y-37&&y<o.y+o.h+37))continue;
      best=score;spot={x,y,a,buoy:d>0};
    }
    s.beacon=spot||{x:w*.81,y:182,a:2.55,buoy:true};
  }
  const {x,y,a,buoy}=s.beacon;
  c.save();c.translate(x,y);
  const angle=a+.48*Math.sin(t*.23),length=Math.min(w*.51,663);
  c.rotate(angle);if(wide)c.scale(.82,.82);
  const beam=ramp(c.createLinearGradient(0,0,length,0),'#fffddc13','#ffdc9009','#ffeaa700');
  for(let i=1;i<=24;i++){
    const width=length*(.085+i*.0083);
    polygon(c,beam,0,-6,length,-width,length,width,0,6);
  }
  haze(c,length*.48,0,length*.68,101,'#ffd97844');
  const r=seed(431);
  for(let j=0;j<125;j++){
    const u=30+r()*length,v=(r()-.5)*u*.42;
    const alpha=clamp(.24+.53*Math.cos(t*2.1+j))*(1-u/(length+31));
    c.globalAlpha=alpha;oval(c,u,v+.96*Math.sin(t+j),.71,1+r()*6,'#fffad3',-angle-.65);
  }
  c.globalAlpha=1;c.rotate(-angle);
  haze(c,0,0,112,112,'#ffb5308e');
  if(buoy)for(let j=0;j<3;j++){
    c.strokeStyle='#fff9bb61';c.lineWidth=1.6;c.beginPath();c.arc(0,0,30+6*j,t*.32+j,t*.32+3+j);c.stroke();
  }
  oval(c,4,6,25,24,'#1b2435a0');oval(c,0,0,23,23,'#253144');
  for(let i=0;i<16;i++){
    c.rotate(TAU/16);stroke(c,'#ebe1ce',2,0,-22,0,-17);
  }
  oval(c,0,0,18,18,'#c8452d');oval(c,0,0,15,15,'#ffefcc');
  oval(c,0,0,12,12,'#8e251f');haze(c,0,0,47,47,'#ffa718cd');
  oval(c,0,0,9,9,'#ffcf55');oval(c,0,0,6,6,'#fffdea');
  c.restore();
}


function streetLights(c,s,w,t){
  c.save();s.view.transform(c);
  const visible=(x,y)=>Math.abs(x-y)*.82<w/2+68&&Math.abs(x+y-s.view.L)*.54<560;
  for(const n of s.nodes){
    if(n.out.length<3||!visible(n.x,n.y))continue;
    haze(c,n.x,n.y,89,89,'#ffb45c5b');
    for(const k of [-1,1]){
      c.save();upright(c,n.x+24*k,n.y+24*k);
      const green=((t+n.offset)%10<5)===(k===1);
      const col=green?'#57ffad':'#ff5846',y=green?-12:-18;
      haze(c,0,y,14,14,col+'9a');oval(c,0,y,2,2,col);
      c.restore();
    }
  }
  for(const car of s.cars){
    const [x,y,a]=carPose(car);
    if(!visible(x,y))continue;
    c.save();c.translate(x,y);c.rotate(a);
    haze(c,27,0,26,10,'#ffe7a982');
    for(const dy of [-3.6,3.6]){
      oval(c,10,dy,2.1,1.8,'#fff8c4');oval(c,-10,dy,1.6,1.7,'#ff693b');
    }
    c.restore();
  }
  c.restore();
  // Occlude the traffic lights exactly as in the daytime renderer.
  c.globalCompositeOperation='destination-out';c.drawImage(s.skyline,0,0,w,1000);
  c.globalCompositeOperation='source-over';
  if(!s.windowLayer){
    s.windowLayer=makeCanvas(c.canvas.width,c.canvas.height);
    const lights=s.windowLayer.getContext('2d');
    lights.scale(c.canvas.width/w,c.canvas.height/1000);s.view.transform(lights);
    for(const b of s.buildings)for(const pane of b.windows){
      const [x,y,reverse,X,Y,width,height]=pane;
      lights.save();lights.translate(x,y);
      if(reverse)lights.transform(0,1,1,1,0,0);
      else lights.transform(1,0,1,1,0,0);
      lights.fillStyle=reverse?'#ffcd79c0':'#ffb142b0';lights.fillRect(X+.4,Y+.42,width-.8,height-.84);
      lights.fillStyle='#fffbcc90';lights.fillRect(X+.6,Y+.42,width*.36,height-.9);
      lights.restore();
    }
  }
  c.drawImage(s.windowLayer,0,0,w,1000);
}

function nightLights(s,w,f,t){
  const layer=el('lamps');
  if(lightLevel<=0){
    if(!layer.hidden){layer.hidden=true;layer.width=layer.height=1}
    return;
  }
  const k=Math.min(1.7,Math.sqrt(2350/w),art.height/1000);
  const width=Math.max(1,Math.round(k*w)),height=Math.max(1,Math.round(k*1000));
  const resized=layer.width!==width||layer.height!==height;
  if(!layer.hidden&&!resized&&s.litAt!==undefined&&(theme===6||t-s.litAt<.031&&t>=s.litAt))return;
  layer.hidden=false;s.litAt=t;
  if(resized){layer.width=width;layer.height=height}
  const c=layer.getContext('2d');
  c.setTransform(width/w,0,0,height/1000,0,0);c.clearRect(0,0,w,1000);
  const glow=(x,y,d,col,r=2)=>{
    haze(c,x,y,d,d,col+'66');haze(c,x,y,d*.27,d*.27,col+'bf');
    if(r)oval(c,x,y,r,r,'#fffbe0');
  };
  switch(theme){
    case 0: coastalLight(c,s,w,f,t);break;
    case 1:{
      const r=seed(572);
      for(let j=0;j<w/24;j++){
        const p=r()*TAU,tree=s.plants[j%s.plants.length];
        const u=tree&&j%3?tree.x+Math.sin(j)*88:r()*w;
        const v=tree&&j%3?tree.y+Math.cos(j)*75:r()*1000;
        const x=u+Math.sin(p+t*.56)*22,y=v+Math.cos(2*p+t*.83)*12;
        if(f.at(x,y)<9)continue;
        c.globalAlpha=.15+.85*(.5+.5*Math.cos(t*1.72+p))**2;
        glow(x,y,24,'#edff66',1.91);
      }
      c.globalAlpha=1;break;
    }
    case 2:{
      for(const m of s.crew){
        if(!['sail','skiff','sloop'].includes(m.kind))continue;
        c.save();c.translate(m.x,m.y);c.rotate(m.angle);
        const z=m.kind==='skiff'?.55:1;c.scale(z,z);
        glow(6,0,68,'#ffe390',3);glow(-13,-12,28,'#ff472d');glow(-13,12,28,'#45ffc1');
        for(let i=0;i<32;i++){
          const d=(t*27+i*8)%135;
          c.globalAlpha=(1-d/135)*.74;
          haze(c,-42-d,(i%2?1:-1)*(10+d*.21)+Math.sin(i*2.7+t)*4,9,4,'#47efffcb');
        }
        c.restore();
      }
      for(let j=0;j<57;j++){
        const x=w*(.5+.482*Math.sin(j*78+t*.006)),y=500+490*Math.sin(j*37+t*.02);
        if(f.at(x,y)<40)continue;
        c.globalAlpha=.8*(.5+.5*Math.sin(j+t*1.21))**3;
        glow(x,y,19,'#6aecff',1.4);
      }
      c.globalAlpha=1;break;
    }
    case 3:
      for(let i=0,x=78;x<w;i++,x+=178){
        const y=s.path(x)+(i%2?1:-1)*36;
        if(f.at(x,y)<24)continue;
        haze(c,x,y,93,64,'#ffb83664');
        stroke(c,'#321f28',5,x,y,x,y-28);
        panelRect(c,x-7,y-42,14,19,3,'#562e25');
        panelRect(c,x-5,y-40,10,14,2,'#ffce60');
        polygon(c,'#752d25',x-11,y-42,x,y-51,x+11,y-42);
        glow(x,y-33,51+4*Math.sin(i+t*2),'#ffb83b',3);
      }
      break;
    case 4:
      for(const {x,y} of s.villages){
        haze(c,x,y,69,55,'#ffbd554a');
        for(let j=0;j<4;j++)glow(x+Math.sin(j*4)*16,y-9+5*Math.sin(j),15+2*Math.cos(t*3+j+x),'#ffba47',1.6);
      }
      break;
    case 5:streetLights(c,s,w,t);break;
    case 6:deskLight(c,s,w);break;
    case 7:
      for(const p of s.pens)if(!p.hide&&p.sleep<=0)glow(p.x,p.y,44,['#81eaff','#ffd67b','#fca7ee'][p.id%3],2.2);
      break;
    case 8:
      for(const b of s.balls){
        if(b.R<8||b.id%3!==0)continue;
        const col=['#ff715d','#ffec7d','#79ebff','#ff95dc','#b5a4ff','#6fffc4','#67baff'][b.id];
        haze(c,b.x,b.y,b.R*1.19,b.R*1.19,col+'65');
        glow(b.x-.37*b.R,b.y-.53*b.R,b.R*.63,col,0);
      }
      for(const b of s.white)if(b.R>1)haze(c,b.x,b.y,b.R*1.49,b.R*1.49,'#ccfaff8a');
      break;
    case 9:
      for(const [i,p] of s.agents.entries()){
        const col=['#ffc132','#ff4766','#b47aff','#47cdff','#ff875b','#fb6ec9','#92b5ff'][i];
        glow(p.x,p.y,i?69:113,col,0);
        for(const q of p.tail)haze(c,q.x,q.y,13,13,col+'4c');
      }
      break;
    case 10:
      for(const b of s.koi){
        const col=['#ffab5c','#ffcc57','#6ef5fe','#ff855b','#ffca78'][b.variant];
        c.save();c.translate(b.x,b.y);c.rotate(b.a);c.scale(b.size,b.size);
        c.globalAlpha=.87+.12*Math.cos(t*1.27+b.ph);
        haze(c,-4,0,112,65,col+'52');haze(c,14,0,64,28,col+'76');
        haze(c,22,-4,22,10,'#fff7b785');haze(c,-54,10*Math.sin(t*b.beat+b.ph),34,11,col+'4f');
        c.restore();
      }
      for(const p of s.blooms)if(p.bloom)glow(p.x,p.y,51+6*Math.cos(t+p.phase),'#ff98ba',2.2);
  }
}
