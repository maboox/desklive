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
