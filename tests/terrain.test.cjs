const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('src/Beach/index.html','utf8');
const terrainScript = html.match(/<script id="terrain">([\s\S]*?)<\/script>/)[1];
const {terrain, sampleLayout, cornerLayout} = new Function(terrainScript+';return {terrain,sampleLayout,cornerLayout}')();
test('scripts parse as a single page', () => {
  const sources = [...html.matchAll(/<script id="\w+">(.*?)<\/script>/gs)];
  assert.equal(sources.length,3);
  new vm.Script(sources.map(m=>m[1]).join('\n'));
});
test('new islands form and disappear with isolated files', () => {
  const a={x:1110,y:571,w:66,h:72};
  const empty=terrain(1800,[]),island=terrain(1800,[a]);
  assert.ok(empty.at(1143,604)>350);
  assert.ok(island.at(1143,604)<-52);
  assert.ok(island.at(1450,611)>120);
  assert.ok(terrain(1800,[{...a,x:200}]).at(1143,604)>350);
});
test('neighboring folders merge and are independent of enumeration order',()=>{
  const a=[{x:700,y:240,w:50,h:60},{x:809,y:240,w:50,h:60}];
  const f=terrain(1600,a);
  assert.ok(f.at(780,270)<-40);
  const reversed=terrain(1600,a.reverse()).data; assert.ok(f.data.every((v,i)=>v===reversed[i]));
});
test('portrait through ultrawide layouts keep corners and labels within the sand',()=>{
  for(const w of [560,1024,1333,1778,3440]){
    const a=sampleLayout(w).concat([{x:-20,y:970,w:62,h:80},{x:w-42,y:0,w:54,h:82}]);
    const f=terrain(w,a);
    assert.ok(f.data.every(Number.isFinite));
    for(const o of a)for(const x of [o.x,o.x+o.w])for(const y of [o.y,o.y+o.h])
      assert.ok(f.at(x,y)<-40);
  }
});

test('corner layout creates three separate beaches with open water on the left',()=>{
  const width=1832, icons=cornerLayout(width), f=terrain(width,icons,true);
  for(const p of icons)assert.ok(f.at(p.x+p.w/2,p.y+p.h/2)<-55);
  assert.ok(f.at(15,480)>230);
  assert.ok(f.at(width/2,500)>300);
  assert.ok(f.at(width-70,419)>150);
  assert.ok(terrain(width,[],true).data.every(x=>x>0));
  assert.ok(terrain(width,icons,false).at(15,480)<0);
});

test('round widgets preserve their silhouette and adjustable surround',()=>{
  const base={x:730,y:200,w:260,h:260,pad:70};
  const square=terrain(1800,[base],true);
  const circle=terrain(1800,[{...base,radius:130}],true);
  const wide=terrain(1800,[{...base,radius:130,pad:128}],true);
  assert.ok(square.at(710,180)<circle.at(710,180)-20);
  assert.ok(circle.at(860,330)<-55);
  assert.ok(wide.at(680,330)<circle.at(680,330)-40);
  assert.ok(terrain(1800,[],true).at(860,330)>300);
});
test('right coast follows the same shape mirrored across the screen',()=>{
  const right=new Function(terrainScript+';rightBank=true;return terrain')();
  const a=terrain(1800,[]),b=right(1800,[]);
  for(let y=0;y<1000;y+=50)assert.ok(Math.abs(a.at(132,y)-b.at(1668,y))<.01);
});

const objects=html.match(/<script id="objects">([\s\S]*?)<\/script>/)[1];
const {pool,channel,mariner,equip,tick,windAt,disturb,setScene,coastalField}=new Function(
  terrainScript+'\n'+objects+';return {pool,channel,mariner,equip,tick,windAt,disturb,coastalField,setScene:(i,v)=>{theme=i;wide=v}}')();

test('two taps share a surface, interfere at their midpoint and settle smoothly',()=>{
  const f=terrain(860,[],true);
  const a=pool(860,f,[]),b=pool(860,f,[]),both=pool(860,f,[]);
  a.tap(350,480);both.tap(350,480);
  // Match the second drop shape by keeping the serial constant in the control.
  b.tap(140,90);b.height.fill(0);b.past.fill(0);
  for(let i=0;i<9;i++){a.advance(1/60);both.advance(1/60)}
  const before=both.sample(320,480);
  assert.notEqual(before,0);b.tap(510,480);both.tap(510,480);
  assert.equal(before,both.sample(320,480));
  let crossing=false;
  for(let i=0;i<115;i++){
    a.advance(1/60);b.advance(1/60);both.advance(1/60);
    const v=a.sample(430,480),u=b.sample(430,480),actual=both.sample(430,480);
    assert.ok(Math.abs(v+u-actual)<.00001);
    if(Math.abs(v)>.001&&Math.abs(u)>.001)crossing=true;
  }
  assert.ok(crossing);
  both.advance(4.95);assert.ok(both.intensity>0&&both.intensity<.05);
  both.advance(.3);assert.equal(both.intensity,0);
  assert.ok(both.height.every(x=>x===0));
});

test('dry sand and exposed rocks reject water impulses',()=>{
  const f=terrain(1200,[{x:500,y:400,w:84,h:84}],true);
  const water=pool(1200,f,[{x:357,y:800,s:42,wet:true}]);
  assert.equal(water.tap(538,431),false);
  assert.equal(water.tap(357,800),false);
  assert.equal(water.tap(842,410),true);
  water.advance(1.7);
  assert.equal(water.sample(538,431),0);
  assert.ok(water.height.every(Number.isFinite));
});

test('bounding the ripple simulation preserves the full-grid solution at every step',()=>{
  const f=terrain(1200,[]);
  const a=pool(1200,f,[]),b=pool(1200,f,[]);
  for(let i=0;i<80;i++){
    if(i===0||i===12||i===27){
      const x=[250,300,1160][i===0?0:i===12?1:2];
      assert.ok(a.tap(x,400)&&b.tap(x,400));
    }
    if(i===0)assert.ok(a.region.x1-a.region.x0<f.nx/2);
    Object.assign(b.region,{x0:1,y0:1,x1:f.nx-2,y1:f.ny-2});
    a.advance(1/60);b.advance(1/60);
    assert.deepEqual(a.height,b.height);
  }
});

test('a sailing route keeps the entire hull in water around a blocking island',()=>{
  const f=terrain(1720,[{x:715,y:374,w:268,h:223,pad:92}],true);
  const lane=channel(1720,f,[],62);
  const start={x:212,y:520},end={x:1470,y:520};
  assert.ok(!lane.line(start,end));
  const boat=mariner(lane,[start,end],43);
  let minY=520,maxY=520,closest=Infinity;
  for(let k=0;k<2000;k++){
    boat.move(1/40);
    assert.ok(lane.safe(boat.x,boat.y));
    closest=Math.min(closest,Math.hypot(boat.x-end.x,boat.y-end.y));
    minY=Math.min(minY,boat.y);maxY=Math.max(maxY,boat.y);
  }
  assert.ok(maxY>780||minY<211);
  assert.ok(closest<16);
  assert.equal(boat.next,0);
});

test('all marine actors replan around new widgets and use their own clearance',()=>{
  const w=1700;
  for(const [id,far] of [[0,true],[0,false],[2,false]]){
    setScene(id,far);
    const original={},f=coastalField(w,[],true);equip(original,w,f,null);
    assert.equal(original.crew.length,id===2?3:2);
    const ob=original.crew[0];
    const changed={},next=coastalField(w,[{x:ob.x-64,y:ob.y-52,w:128,h:104,radius:52,pad:128}],true);
    equip(changed,w,next,original);
    assert.equal(changed.crew.length,original.crew.length);
    assert.ok(changed.crew[0].escape);
    for(let i=0;i<4800;i++){
      tick(changed,1/30,i/30);
      for(const actor of changed.crew)assert.ok(actor.lane.safe(actor.x,actor.y));
    }
    assert.ok(!changed.crew[0].escape);
  }
  setScene(0,false);
});
test('a disconnected channel cannot jump across a coast',()=>{
  const f=terrain(1400,[{x:650,y:0,w:60,h:1000}],true);
  const lane=channel(1400,f,[],62);
  const path=lane.route({x:150,y:240},{x:1200,y:540});
  assert.ok(path.length>0&&path.every(p=>p.x<650));
});
test('grass bends outward after the gust arrives and then recovers',()=>{
  const scene={gusts:[]};
  disturb(scene,300,300,1);
  assert.equal(windAt(400,300,1.08,scene.gusts).force,0);
  assert.ok(windAt(400,300,1.5,scene.gusts).x>.6);
  assert.ok(windAt(200,300,1.5,scene.gusts).x<-.45);
  assert.equal(windAt(400,300,3.8,scene.gusts).force,0);
});

test('offshore ripples disturb less area and settle sooner',()=>{
  const f=terrain(860,[],true);
  const a=pool(860,f,[]),b=pool(860,f,[],null,true);
  for(const field of [a,b]){
    field.tap(430,500);
    for(let i=0;i<60;i++)field.advance(1/60);
  }
  const area=field=>field.height.filter(x=>Math.abs(x)>1e-4).length;
  assert.ok(area(b)>0 && area(b)<area(a)*.55);
  assert.ok(b.life<a.life);
});

test('density profiles are separate, bounded and allow zero',()=>{
  const result=new Function(terrainScript+`
    counts=densities([{fish:-4},{flowers:1},{boats:88,clouds:0},null,{}, {boats:0}]);
    theme=2;const sea=[amount('boats'),amount('clouds')];
    theme=0;wide=true;return [sea,amount('boats'),counts[0].fish,counts[1].flowers,counts[3].pines]`)();
  assert.deepEqual(result,[[5,0],0,0,1,81]);
});

test('a map inlet surrounds a widget while leaving the interior as land',()=>{
  setScene(4,false);
  const f=coastalField(1760,[{x:780,y:420,w:240,h:120}],true);
  assert.ok(f.at(910,490)<-50&&f.at(1400,540)>0&&f.at(22,400)<0);
});

const widgetRules=html.slice(html.indexOf('const cities={'),html.indexOf("el('addEvent').onclick"));
const gameRules=html.slice(html.indexOf('function xoState('),html.indexOf('function gamePage('));
const {calendarParts,monthStart,xoState,dotState}=new Function(widgetRules+gameRules+
  ';return {calendarParts,monthStart,xoState,dotState}')();
test('a completed box earns another edge and a double closure scores both boxes',()=>{
  const moves=[0,4,20,1,5,22,21];
  const s=dotState(moves);
  assert.deepEqual(s.score,{A:2,B:0});assert.equal(s.turn,'A');
  assert.equal(dotState(Array.from({length:40},(_,i)=>i)).over,true);
});
test('both diagonals and tied games in tic-tac-toe',()=>{
  assert.deepEqual(xoState([0,2,4,1,8]).win,[0,4,8]);
  assert.deepEqual(xoState([0,2,1,4,5,6]).win,[2,4,6]);
  const draw=xoState([0,4,1,2,6,3,5,7,8]);
  assert.ok(draw.over&&!draw.win);
});
test('month controls cross Persian new year, leap years and Gregorian months',()=>{
  const stamp=Date.UTC(2025,2,21)/86400000;
  assert.equal(calendarParts(stamp,true).day,1);
  assert.equal(monthStart(stamp,true,-1),stamp-30);
  assert.equal(monthStart(stamp,true,1),stamp+31);
  assert.equal(monthStart(Date.UTC(2024,2,1)/86400000,false,-1),Date.UTC(2024,1,1)/86400000);
});
const {boardBot}=new Function(gameRules+';return {boardBot}')();
test('a defensive bot can block, win and finish boxes',()=>{
  assert.equal(boardBot('xo',[0,4,1],'hard'),2);
  assert.equal(boardBot('xo',[0,3,1,4,8],'normal'),5);
  assert.equal(boardBot('dots',[0,4,20],'hard'),21);
  assert.ok(![0,4,20,21].includes(boardBot('dots',[0,4,18],'hard')));
});
const streets=new Function(terrainScript+objects+';return {streetPlan,traffic,dropBall,carPose,atlas}')();
test('road corridors exclude icon rectangles and moving cars queue behind a tap',()=>{
  const anchor={x:390,y:200,w:165,h:248};
  const city=streets.streetPlan(1780,[anchor]);
  assert.ok(city.roads.length>30&&city.lots.some(l=>l.park));
  for(const {a,b} of city.roads){
    assert.ok(a.x>=589||b.x<=356||a.y>=482||b.y<=166);
  }
  const e=city.roads.find(e=>e.len>=200&&e.dx&&e.a.x>0);
  const car={s:40,e,v:28,speed:30},behind={s:4,e,v:28,speed:30};
  Object.assign(city,{cars:[car,behind],balls:[],random:()=>0});
  streets.dropBall(city,e.a.x+115,e.a.y);
  for(let i=0;i<300;i++)streets.traffic(city,1/60,i/60);
  assert.ok(car.s<=89&&car.v<1&&car.s-behind.s>=25&&behind.v<1);
  for(let i=300;i<560;i++)streets.traffic(city,1/60,i/60);
  assert.ok(car.s>115&&city.balls.length===0);
  const v=streets.atlas(1780);
  assert.deepEqual(v.inverse(890,500),[v.L/2,v.L/2]);
});

const play=new Function(terrainScript+objects+fs.readFileSync('src/Beach/playgrounds.js','utf8')+
  ';return {inkParade,ballPit,lanternRun,koiGarden,groupsOf,blocksPoint,select:i=>theme=i}')();
const context=new Proxy({}, {get:(target,key)=>target[key]??(()=>({addColorStop(){}}))});
test('Meadow bounds each grass path and preserves all blades and tree layers',()=>{
  const {shrubArt,meadowLife}=new Function(terrainScript+objects+
    ';theme=1;return {shrubArt,meadowLife}')();
  const canvas=(width,height)=>({width,height,getContext:()=>context});
  const large=shrubArt(canvas,2,1),small=shrubArt(canvas,2,.19);
  assert.equal(large.shade.width,440);
  assert.equal(small.shade.width,110);
  assert.equal(small.layers.length,3);
  assert.equal(shrubArt(canvas,2,.19),small);
  assert.equal(shrubArt(canvas,2,1),large);
  let count=0,current=0,largest=0;
  const brush={beginPath(){current=0},moveTo(){count++;largest=Math.max(largest,++current)},
    quadraticCurveTo(){},fill(){},stroke(){}};
  const stems=Array.from({length:1261},(_,i)=>({x:i,y:50,l:12,p:0,sine:0,cosine:1}));
  meadowLife(brush,{stems,plants:[],leaves:[],gusts:[]},1600,null,1);
  assert.equal(count,2*stems.length);
  assert.ok(largest<=42&&stems.every(o=>Number.isFinite(o.dx)&&Number.isFinite(o.dy)));
});
const iconGroup=[{x:302,y:430,w:66,h:72},{x:387,y:430,w:66,h:72}];
test('a long group makes one sticky and a city clearing without internal roads',()=>{
  const icons=Array.from({length:8},(_,i)=>({...iconGroup[0],x:128+87*i}));
  const merged=play.groupsOf(icons);
  assert.deepEqual(merged,[{x:128,y:430,w:675,h:72}]);
  assert.equal(streets.streetPlan(1780,[]).lots.filter(l=>l.park).length,0);
  const city=streets.streetPlan(1780,icons);
  const parks=city.lots.filter(l=>l.park);
  assert.ok(parks.length>=3);
  const lawn=(x,y)=>parks.some(o=>play.blocksPoint(o,x,y));
  for(const {a,b,dx,dy} of city.roads){
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    assert.ok(!(lawn(x-dy,y+dx)&&lawn(x+dy,y-dx)));
  }
});
test('pens fall, pause, wake up and leave fading lines outside the handwritten border',()=>{
  play.select(7);
  const s=play.inkParade(context,1600,iconGroup),p=s.pens[0];
  const initial=s.paths.slice(),{x,y}=p;
  assert.ok(initial.length&&s.pens.length>1);
  s.tap(x,y);
  s.advance(.1);assert.ok(p.sleep>2);assert.equal(p.x,x);assert.equal(p.y,y);
  for(let i=0;i<600;i++)s.advance(1/40);
  assert.equal(p.sleep,0);assert.notEqual(p.x,x);
  assert.ok(s.paths.length&&initial.every(q=>!s.paths.includes(q)));
  for(const line of s.paths)for(const point of line.pts)assert.ok(!play.blocksPoint(s.fields[0],...point,15));
});
test('one enlarged white sphere covers the group and airborne balls refill the pit',()=>{
  play.select(8);
  const s=play.ballPit(context,1200,iconGroup,()=>({getContext:()=>context}),.8);
  assert.equal(s.white.length,1);assert.ok(s.white[0].R>83);
  s.tap(778,412);s.advance(.05);
  assert.ok(s.balls.some(b=>b.z>20));
  for(let i=0;i<150;i++)s.advance(1/30);
  assert.ok(s.balls.every(b=>b.x===b.X&&b.y===b.Y&&b.z===0));
});
test('lantern navigation excludes icon homes, steers on tap and restarts after capture',()=>{
  play.select(9);
  const s=play.lanternRun(context,1400,iconGroup);
  assert.ok(s.agents.length>1);
  for(const n of s.area)assert.ok(!play.blocksPoint(s.homes[0],n.x,n.y,42));
  s.tap(325,445);
  assert.ok(s.area.includes(s.go.node));
  const [runner,hunter]=s.agents;
  Object.assign(hunter,{x:runner.x,y:runner.y});
  s.advance(.01);assert.ok(s.delay>0);
  for(let i=0;i<47;i++)s.advance(1/30);
  assert.equal(s.round,2);assert.ok(!s.go);
});
test('koi converge on falling food while keeping clear of the icon bowls',()=>{
  play.select(10);
  const pond=play.koiGarden(context,1600,iconGroup);
  assert.equal(pond.pads.length,1);assert.ok(!pond.tap(320,480));
  assert.ok(pond.tap(934,537));assert.ok(pond.food.length>0);
  const pad=pond.pads[0];
  for(let i=0;i<375;i++){
    pond.advance(1/30,i/30);
    for(const b of pond.koi)assert.ok(Math.hypot((b.x-pad.x)/pad.A,(b.y-pad.y)/pad.B)>1);
  }
  assert.ok(pond.eaten>=7,'only ate '+pond.eaten);
});

test('ink trajectories are frame-rate independent, turn continuously and include duets',()=>{
  play.select(7);
  const a=play.inkParade(context,1600,iconGroup),b=play.inkParade(context,1600,iconGroup);
  assert.ok(a.pens.some(p=>p.brush));
  assert.ok(new Set(a.pens.map(p=>p.weight)).size>=4);
  const start=a.pens.map(p=>p.angle);
  for(let i=0;i<240;i++){
    const before=a.pens.map(p=>[p.x,p.y,p.angle]);
    a.advance(1/30);
    b.advance(1/60);b.advance(1/60);
    a.pens.forEach((p,k)=>{
      const [x,y,angle]=before[k],q=b.pens[k];
      assert.ok(Math.hypot(p.x-x,p.y-y)<13);
      assert.ok(Math.abs(p.angle-angle)<.168);
      assert.deepEqual([p.x,p.y,p.angle],[q.x,q.y,q.angle]);
    });
  }
  assert.ok(a.pens.some((p,i)=>Math.abs(p.angle-start[i])>1.3));
  assert.ok(a.pens[0].pairs>=2&&a.pens[0].pairs===a.pens[1].pairs);
});
test('a remote collision transfers momentum to the white ball without moving any icons',()=>{
  play.select(8);
  const s=play.ballPit(context,1200,iconGroup,()=>({getContext:()=>context}),1);
  const o=s.white[0];
  s.tap(o.x+o.R+125,o.y);
  assert.equal(o.vx,0);
  let peak=0;
  for(let i=0;i<320;i++){
    s.advance(1/60);peak=Math.max(peak,Math.hypot(o.x-o.X,o.y-o.Y));
    for(const a of iconGroup)for(const x of [a.x,a.x+a.w])for(const y of [a.y,a.y+a.h]){
      assert.ok(Math.hypot(x-o.x,y-o.y)<=o.R-7);
    }
  }
  assert.ok(peak>.5&&peak<=7.001);
  assert.equal(o.x,o.X);assert.equal(o.y,o.Y);
});
test('roofs and projected foundations stay off streets, even on narrow blocks',()=>{
  const {cityBuilding,seed}=new Function(terrainScript+objects+';return {cityBuilding,seed}')();
  const random=seed(92);
  for(const w of [1200,1700,3300]){
    const {lots}=streets.streetPlan(w,iconGroup);
    for(const l of lots){
      const o=cityBuilding(l,l.x+49,l.y+49,l.w-98,l.h-98,random);
      if(!o)continue;
      assert.ok(o.x-o.wall>=l.x+26&&o.y-o.wall>=l.y+26);
      assert.ok(o.x+o.w<=l.x+l.w-38&&o.y+o.h<=l.y+l.h-38);
    }
  }
});
test('collecting a crystal grants a short shield that expires',()=>{
  play.select(9);
  const s=play.lanternRun(context,1400,iconGroup);
  const [runner,hunter]=s.agents;
  const n=s.area.find(n=>n.crystal&&n.links.length);
  s.left--;Object.assign(runner,{x:n.x,y:n.y,at:n,to:n});
  Object.assign(hunter,{x:n.x,y:n.y});
  s.advance(.01);assert.ok(s.charge>2);assert.equal(s.delay,0);
  s.agents.splice(1);
  for(const q of s.area)q.crystal=false;
  for(let i=0;i<180;i++)s.advance(1/60);
  assert.equal(s.charge,0);
});

test('unfed koi travel across the pond over multiple destinations',()=>{
  play.select(10);
  for(const w of [1200,1600]){
    const s=play.koiGarden(context,w,iconGroup),pad=s.pads[0];
    assert.equal(s.koi.length,12);
    for(let n=0;n<6;n++){
      const path=s.koi.map(b=>({x:b.x,y:b.y,travel:0}));
      for(let j=0;j<600;j++){
        s.advance(1/30,20*n+j/30);
        s.koi.forEach((b,k)=>{
          const a=path[k];
          a.travel=Math.max(a.travel,Math.hypot(b.x-a.x,b.y-a.y));
          assert.ok(Math.hypot((b.x-pad.x)/pad.A,(b.y-pad.y)/pad.B)>1);
        });
      }
      assert.ok(path.every(a=>a.travel>245));
    }
  }
});

test('moving an icon shrinks the old ball, grows the next and displaces nearby springs',()=>{
  play.select(8);
  const scene=play.ballPit(context,1500,iconGroup,()=>({getContext:()=>context}),1);
  const old=scene.white[0],R=old.R,bed=scene.balls;
  scene.rehome([{x:1060,y:410,w:80,h:80}]);
  const cur=scene.white[1];
  assert.equal(cur.R,0);
  for(let n=0;n<32;n++)scene.advance(1/60);
  assert.ok(old.R<R&&old.R>0&&cur.R>0&&cur.R<cur.dest);
  assert.ok(cur.alpha>.4&&cur.alpha<.7&&old.alpha<.6);
  assert.ok(cur.contacts.some(b=>Math.hypot(b.x-b.ox,b.y-b.oy)>2));
  scene.rehome([{x:1090,y:435,w:74,h:80}]);
  for(let j=0;j<270;j++)scene.advance(1/60);
  assert.equal(scene.white.length,1);assert.equal(scene.white[0].X,1127);
  assert.equal(scene.balls,bed);
  assert.ok(scene.balls.every(b=>b.x===b.X&&b.y===b.Y));
  scene.rehome([]);
  for(let j=0;j<240;j++)scene.advance(1/60);
  assert.ok(!scene.white.length&&bed.every(b=>b.x===b.ox&&b.y===b.oy));
});

test('adding a neighbouring icon grows the same white ball continuously',()=>{
  play.select(8);
  const a={x:850,y:458,w:71,h:82};
  const s=play.ballPit(context,1500,[a],()=>({getContext:()=>context}),1);
  const o=s.white[0],start=o.R;
  s.rehome([a,{...a,x:930}]);
  assert.equal(s.white.length,1);
  for(let i=0;i<64;i++){
    const radius=o.R;
    s.advance(1/60);
    assert.ok(o.R>=radius&&o.R-radius<2);
  }
  assert.ok(o.R>start&&o.R===o.dest&&o.px===o.X);
});

test('manual ink respects icons, fades, and cycles hues independently of the pens',()=>{
  play.select(7);
  const s=play.inkParade(context,1500,iconGroup);
  const draw=(x,y,start=false,rainbow=false)=>s.trace(x,y,start,'#e91c32',7,rainbow);
  draw(70,450,true);draw(190,450);
  draw(650,450);draw(676,450);
  draw(360,450,true);draw(560,480);
  const lines=()=>s.paths.filter(q=>q.manual);
  assert.equal(lines().length,2);
  assert.equal(lines()[0].color,'#e91c32');assert.equal(lines()[0].weight,7);
  draw(50,150,true,true);for(let n=1;n<9;n++)draw(50+22*n,150,false,true);
  assert.ok(new Set(lines().map(q=>q.color)).size>5);
  for(let n=0;n<110;n++)s.advance(.1);
  assert.equal(lines().length,0);
});

test('actual painted radii stay separated through impacts, flight and successive icon moves',()=>{
  const make=new Function(terrainScript+objects+fs.readFileSync('src/Beach/playgrounds.js','utf8')+
    ';theme=8;return (pitch,...args)=>{counts[9].diameter=pitch;return ballPit(...args)}')();
  for(const pitch of [42,74,105]){
    const anchor=[{x:825,y:452,w:70,h:70}];
    const s=make(pitch,context,16000/9,anchor,()=>({getContext:()=>context}),1);
    function check(frame){
      const live=s.balls.concat(s.white).filter(b=>b.R>0).sort((a,b)=>a.x-b.x);
      const maxR=live.reduce((m,b)=>Math.max(m,b.R),0);
      assert.ok(live.length>130&&Number.isFinite(maxR));
      for(let i=0;i<live.length;i++){
        const a=live[i];
        for(let j=i+1;j<live.length&&live[j].x-a.x<maxR+a.R;j++){
          const b=live[j];
          if((a.x-b.x)**2+(a.y-b.y)**2<(a.R+b.R)**2)
            assert.fail('Overlapping spheres at diameter '+pitch+', frame '+frame);
        }
      }
    }
    check(0);
    for(let i=1;i<=360;i++){
      if(i<54&&i%9===1)s.tap(817+i*2,490);
      if(i===74||i===79||i===84){anchor[0].x+=40;s.rehome(anchor)}
      if(i===90)s.rehome([{x:936,y:500,w:70,h:70},{x:782,y:520,w:72,h:144},{x:282,y:230,w:320,h:192}]);
      if(i===113)s.rehome(anchor);
      if(i===139)s.rehome([{x:630,y:352,w:400,h:270}]);
      if(i===160)s.rehome([{x:795,y:452,w:70,h:70},{x:955,y:452,w:70,h:70}]);
      if(i===169)s.rehome(anchor);
      s.advance(i%13===1?.06:1/60);
      check(i);
    }
    assert.equal(s.active,0);
    assert.ok(s.balls.filter(b=>b.R>=b.size*.95).length>s.balls.length*.94);
  }
});

const lifeScript=terrainScript+'\n'+fs.readFileSync('src/Beach/worlds.js','utf8')+'\n'+fs.readFileSync('src/Beach/atmosphere.js','utf8');
test('Workshop shares visual preferences only, with bounded and versioned input',()=>{
  const run=new Function(lifeScript+`;let islands=false,season='sakura',drift='match',widgets=[{memo:'private'}];
    world=worldOptions({pet:true,light:'auto',volume:61,growth:{1:20}},200);
    return {readLook,encode:(i,v)=>{theme=i;wide=v;return lookCode()}};`)();
  for(let n=0;n<12;n++){
    const code=run.encode(n===11?0:n,n===11),v=run.readLook(code);
    assert.ok(v&&!v.pet&&v.light==='auto');
    for(const k of ['volume','photo','widgets','growth','url','script','__proto__']){
      const bad=JSON.stringify({...v,[k]:'https://example.invalid'});
      assert.equal(run.readLook('DL1.'+btoa(bad)),null);
    }
    assert.ok(!JSON.stringify(v).includes('private'));
    v.counts[Object.keys(v.counts)[0]]=999999;
    assert.equal(run.readLook('DL1.'+btoa(JSON.stringify(v))),null);
  }
  for(const v of ['DL1.','DL1.e30=','DL1.@@','DL2.e30=',null,'x'.repeat(2000)])assert.equal(run.readLook(v),null);
});
test('growth is opt-in and independent, auto lighting is local and performance recovers',()=>{
  const testLife=new Function(lifeScript+`;let rate=60,panel={hidden:true};
    world=worldOptions({growth:{1:20,10:33,3:-1},volume:305},26);localDay=26;
    const a=[gardenAge(1),gardenAge(10),gardenAge(0),world.volume];world.growth[10]=24;
    a.push(gardenAge(10),lightAt('auto',0)[1],lightAt('auto',12)[1],lightAt('auto',18)[0]);
    for(let j=0;j<90;j++)recordFrame(40);
    a.push(limitRate());
    for(let j=0;j<800;j++)recordFrame(1000/limitRate());
    a.push(limitRate());world.performance='eco';a.push(limitRate());return a;`);
  assert.deepEqual(testLife(),[3,0,0,100,1,1,0,1,45,60,24]);
});
test('old looks remain readable with the companion disabled',()=>{
  const read=new Function(lifeScript+';return {readLook,worldOptions,defaults}')();
  const old=read.readLook('DL1.'+btoa(JSON.stringify({p:2,light:'auto',counts:read.defaults[2],pet:true})));
  assert.equal(old.light,'auto');
  assert.equal(read.worldOptions(old).pet,undefined);
});

const {playlistSettings,queueStep}=new Function(terrainScript+fs.readFileSync('src/Beach/music.js','utf8')+
  ';return {playlistSettings,queueStep}')();
test('audio settings strip paths, constrain volume and admit at most 100 unique track keys',()=>{
  const id='a'.repeat(32),name='باران.wav';
  const options=playlistSettings({kind:'music',loudness:401,first:'bogus',tracks:[
    {id,name,path:'/not-saved'},{id,name:'Duplicate'},null,{id:'https://example.invalid/test.mp3'}]});
  assert.deepEqual(options.tracks,[{id,name}]);
  assert.equal(options.first,id);assert.equal(options.loudness,100);
  const tracks=Array.from({length:105},(_,i)=>({id:String(i).padStart(32,'0'),name:'File'}));
  assert.equal(playlistSettings({kind:'music',tracks}).tracks.length,100);
  assert.deepEqual(playlistSettings({kind:'time',tracks}),{});
});
test('automatic playback observes repeat modes and shuffle walks the queue without duplicating',()=>{
  const ids=['a','b','c'],history=[];
  const step=(id,repeat='off',shuffle=false,dir=1,auto=true)=>queueStep(ids,id,dir,auto,shuffle,repeat,history,()=>.9);
  assert.equal(step('c'),'');assert.equal(step('c','all'),'a');
  assert.equal(step('a','one'),'a');assert.equal(step('a','one',false,1,false),'b');
  assert.equal(step('a','off',true),'c');assert.equal(step('c','off',true),'b');
  assert.equal(step('b','off',true),'');assert.equal(step('b','off',true,-1,false),'c');
  assert.equal(queueStep(['z'],'z',1,true,true,'all',[]),'z');
  assert.equal(queueStep([],'z',1,true,true,'all',[]),'');
});

test('display choices are opt-in, bounded and do not enter Workshop codes',()=>{
  const run=new Function(lifeScript+`;let islands=false,season='plumeria',drift='match';
    world=worldOptions({multi:true,monitors:[3,-1,-2,99,-3,null,1.3,13],fpsCap:45,bed:'sea',dusk:21,stageDays:7});
    theme=1;return {world,worldOptions,cleanShelf,code:lookCode()}`)();
  assert.deepEqual(run.world.monitors,[3,-1,-2,-1,-1,-1,-1,-1]);
  assert.equal(run.worldOptions().multi,false);
  const look=JSON.parse(atob(run.code.slice(4)));
  for(const key of ['monitors','multi','bed','stageDays','dusk','shelf','fpsCap'])assert.ok(!(key in look));
  assert.deepEqual(run.cleanShelf([{title:'  باران ',code:run.code,path:'test'},null,{title:'bad',code:'DL1.e30='}]),[{title:'باران',code:run.code}]);
  assert.equal(run.cleanShelf(Array(15).fill({title:'OK',code:run.code})).length,12);
});
test('custom daylight, independent sound, growth timing and FPS overrides',()=>{
  const check=new Function(lifeScript+`;let rate=60,panel={hidden:true};
    world=worldOptions({growth:{10:50},stageDays:7,light:'auto',dawn:8,dusk:20,fpsCap:30,bed:'rain'},65);
    localDay=65;theme=10;
    const a=[gardenAge(),soundKey(),lightAt(world.light,8,world.dawn,world.dusk)[0],limitRate()];
    world.performance='eco';a.push(limitRate());world.performance='full';world.fpsCap=45;
    a.push(limitRate());rate=30;a.push(limitRate());return a;`);
  assert.deepEqual(check(),[2,'rain',1,30,24,45,30]);
});

test('calendar growth survives saves, caps at stage four and never persists a preview',()=>{
  const simulate=new Function(lifeScript+`
    theme=1;
    localDay=100;
    world=worldOptions({growth:{1:100,3:99,10:300,13:10},lamps:170},localDay);
    growthPreview={theme:1,age:3};
    const ages=[gardenAge(),gardenAge(3),world.lamps];
    const raw=JSON.stringify(world);
    growthPreview=null;
    for(const d of [100,101,102,104,106,300]){
      localDay=d;world=worldOptions(JSON.parse(raw),d);
      ages.push(gardenAge());
    }
    return [ages,world.growth,worldOptions({lamps:0}).lamps];`);
  assert.deepEqual(simulate(),[[3,0,100,0,0,1,2,3,3],{1:100,3:99},0]);
});
