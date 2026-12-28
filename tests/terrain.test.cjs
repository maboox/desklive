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
