const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    const page=await browser.newPage({deviceScaleFactor:0.625,viewport:{width:960,height:540}});
    page.setDefaultTimeout(60000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    const url=pathToFileURL('src/Beach/index.html').href;
    await page.goto(url);
    await page.waitForFunction(()=>ready,null,{timeout:30000});
    const wet=await page.evaluate(()=>{
      draw(0);
      const read=x=>{
        const rgba=new Uint8Array(4);
        gl.readPixels(Math.round(x*gl.drawingBufferWidth/960),Math.round(300*gl.drawingBufferHeight/540),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        return [...rgba];
      };
      return {sand:read(20),sea:read(920),error:gl.getError()};
    });
    assert.equal(wet.error,0);
    assert.ok(wet.sand[0]>180 && wet.sea[2]>wet.sea[0]+45);
    const folders=page.locator('.folder');
    assert.equal(await folders.count(),9);
    const box=await folders.last().boundingBox();
    await page.mouse.move(box.x+box.width/2, box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(760,410,{steps:5});
    await page.mouse.up();
    await page.waitForFunction(()=>items[8].x>1200 && blend===1);
    await page.keyboard.press('Delete');
    assert.equal(await folders.count(),8);
    await page.mouse.dblclick(546,370);
    assert.equal(await folders.count(),9);
    await page.keyboard.press('h');
    await page.waitForFunction(()=>blend===1);
    for (let i=1;i<=10;i++){
      await page.keyboard.press(i<9?'Digit'+(i+1):i===9?'Digit0':'Minus');
      const ok=await page.evaluate(i=>{
        draw(0);
        if([1,3].includes(i)&&terms){
          const cached=terms;
          const pixels=()=>{
            const data=new Uint8Array(256*128*4);
            gl.readPixels(0,0,256,128,gl.RGBA,gl.UNSIGNED_BYTE,data);
            return data;
          };
          const baked=pixels();
          gl.uniform1i(uniform('cachePass'),0);
          draw(0);
          const direct=pixels();
          gl.uniform1i(uniform('cachePass'),1);
          if(terms!==cached||direct.some((v,k)=>Math.abs(v-baked[k])>1))
            throw new Error('Cached terrain differs from direct shading in scene '+i);
        }
        const pixel=new Uint8Array(4);
        gl.readPixels(Math.round(gl.drawingBufferWidth*.71),Math.round(gl.drawingBufferHeight*.43),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(theme!==i||gl.getError()!==gl.NO_ERROR||pixel[0]+pixel[1]+pixel[2]<=10)return false;
        return terms?'cached':'direct';
      },i);
      assert.ok(ok,'scene '+i+' failed to draw');
      if(i===1||i===3)console.log('Scene',i,ok==='cached'?'verified cache against 32,768 direct shader pixels':'using direct rendering');
    }
    const pond=await page.evaluate(()=>{
      // Force one full school and verify the mesh actually changes the GPU
      // image. Reading once per pass also catches incomplete texture bindings.
      counts[11].koi=26;layout(true);
      const original=gl.drawArraysInstanced,instances=[];
      gl.drawArraysInstanced=function(...args){
        instances.push(args[3]);return original.apply(this,args);
      };
      try{draw(0)}finally{delete gl.drawArraysInstanced}
      const n=scene.koi.length,fish=scene.koi[0];
      const pixel=new Uint8Array(4),sample=()=>{
        gl.readPixels(Math.floor(fish.x/W*gl.drawingBufferWidth),Math.floor((1-fish.y/1000)*gl.drawingBufferHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return [...pixel];
      };
      const a=sample();
      gl.drawArrays(gl.TRIANGLES,0,3);
      const bed=sample();
      disturb(scene,fish.x,fish.y,elapsed);draw(.04);
      return {n,a,bed,instances,water:scene.water.life>6,ok:gl.getError()===gl.NO_ERROR};
    });
    assert.ok(pond.n>18&&pond.water&&pond.ok,JSON.stringify(pond));
    assert.notDeepEqual(pond.a,pond.bed);
    assert.deepEqual(pond.instances,[pond.n*2]);
    console.log('Koi Garden:',pond.n,'fish and shadows in one WebGL draw, water responds to feeding');
    await page.keyboard.press('h');
    await page.keyboard.press('Digit1');
    await page.selectOption('#layoutMode',{index:1});
    assert.ok(await page.evaluate(()=>items.length===11 && target.at(10,480)>180));
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>raf),0);
    await page.click('#openPanel');
    assert.equal(await page.locator('#panel').isVisible(),true);
    assert.ok(await page.evaluate(async()=>{
      const images=[...document.querySelectorAll('#gallery img')];
      await Promise.all(images.map(n=>n.decode()));
      return images.length===12&&images.every(n=>n.src.startsWith('data:image/jpeg;')&&n.naturalWidth===320)
        &&document.querySelectorAll('#gallery [aria-pressed=true]').length===1;
    }));
    await page.selectOption('#themePick',{index:0});
    await page.selectOption('#camera',{index:1});
    for(const style of [0,1]){
      await page.selectOption('#finish',{index:style});
      assert.ok(await page.evaluate(()=>{
        const m=scene.crew.find(m=>m.kind==='sloop');
        if(!m||!wide||!scene.trees.length)return false;
        disturb(scene,m.x,m.y,elapsed);draw(.04);
        disturb(scene,m.x+30,m.y,elapsed);draw(.04);
        return gl.getError()===gl.NO_ERROR && scene.water.life>6;
      }));
    }
    await page.locator('#density-boats').evaluate(n=>{n.value=3;n.dispatchEvent(new Event('change'))});
    assert.ok(await page.evaluate(()=>scene.crew.length===3&&counts[2].boats===1));
    await page.click('[data-tab=tools]');
    await page.click('[data-kind=time]');
    await page.click('#align button[title=Center]');
    assert.ok(await page.evaluate(()=>widgets[0].x===.5 && widgets[0].y===.5));
    await page.selectOption('#skin','astral');
    await page.selectOption('#family','Tahoma');
    await page.check('#italic');
    assert.equal(await page.locator('.widget').first().getAttribute('data-skin'),'astral');
    await page.selectOption('#shape','circle');
    const card=page.locator('.widget').first();
    const b=await card.boundingBox();
    assert.ok(Math.abs(b.width-b.height)<1);
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
    await page.mouse.down();await page.mouse.move(160,255,{steps:4});await page.mouse.up();
    assert.ok(await page.evaluate(()=>ink && widgets[0].x<.4 && target.at(widgets[0].x*W,widgets[0].y*1000)<-45));
    for (const kind of ['dial','date','note'])await page.click('[data-kind='+kind+']');
    await page.fill('#memo','<img> یادداشت');
    assert.equal(await page.locator('.widget img').count(),0);
    await page.click('#save');
    await page.reload();await page.waitForFunction(()=>ready);
    assert.ok(await page.evaluate(()=>widgets.length===4 && wide && ink && widgets[0].shape==='circle'));
    await page.evaluate(()=>{paused=true;stop()});
    await page.click('#openPanel');await page.click('[data-tab=tools]');
    assert.ok(await page.evaluate(()=>counts[5].boats===3 && widgets[0].family==='Tahoma' && widgets[0].italic));
    for (const kind of ['year','progress','countdown','world','feed'])await page.click('[data-kind='+kind+']');
    assert.deepEqual(await page.evaluate(()=>parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>A &amp; B</title></entry></feed>','https://example.org/news').items.map(a=>a.title)),['A & B']);
    await page.route('https://example.org/news.xml',r=>r.fulfill({contentType:'application/rss+xml',headers:{'Access-Control-Allow-Origin':'*'},body:'<rss><channel><title>Example</title><item><title>خبر امروز</title><link>/story</link></item></channel></rss>'}));
    await page.fill('#url','https://example.org/news.xml');await page.click('#readFeed');
    await page.waitForFunction(()=>document.querySelector('.headline')?.textContent==='خبر امروز');
    assert.ok(await page.evaluate(()=>{
      const a=widgets.at(-1),story=()=>currentHeadlines.get(a);
      if(story().link!=='https://example.org/story'||story().source!=='Example')return false;
      a.url+='\nhttps://second.example/rss';
      feeds.set('https://second.example/rss',{items:[{title:'Another',link:null}],source:'Second'});
      a.interval=5;
      return headline(a,4000).source==='Example'&&headline(a,5000).source==='Second'
        && !parseFeed('<rss><channel><item><title>A</title><link>file:///bad</link></item></channel></rss>','https://example.org/').items[0].link;
    }));
    await page.click('#remove');await page.click('#cancel');
    assert.equal(await page.locator('.widget').count(),4);
    assert.ok(await page.evaluate(async()=>{
      await document.fonts.ready;
      return ['Vazirmatn','Lalezar','Noto Naskh Arabic'].every(s=>[...document.fonts].some(f=>f.family.replace(/["']/g,'')===s&&f.status==='loaded'));
    }));
    const features=await page.evaluate(()=>{
      const checks=[];
      function test(o){
        applySettings({index:1,layout:1,widgets:[{x:.5,y:.5,...o}]});
        return widgets[0];
      }
      function click(cmd){document.querySelector('[data-action="'+cmd+'"]').click()}
      const o=test({kind:'date',dateView:'month',persian:true});
      checks.push(document.querySelectorAll('.week div').length===49);
      click('next');checks.push(dateOffsets.get(o)===1);
      const prayer=test({kind:'date',dateView:'prayer',persian:true});
      checks.push(cityTimes(prayer,dayStamp()).filter(r=>Number.isFinite(r[1]?.getTime())).length>=6);
      checks.push(document.querySelectorAll('.prayer').length===7);
      const xo=test({kind:'xo'});
      for(const i of [0,3,1,4,2])click('move-'+i);
      checks.push(document.querySelectorAll('[data-win]').length===3);
      click('undo');checks.push(!xoState(playState.get(xo).moves).over);
      const boxes=test({kind:'dots'});
      for(const i of [0,20,4,21])click('move-'+i);
      checks.push(dotState(playState.get(boxes).moves).score.B===1);
      const chess=test({kind:'chess'});
      checks.push(document.querySelectorAll('.chess button.white svg').length===16);
      checks.push(document.querySelectorAll('.chess button:not(.white) svg').length===16);
      click('move-e2');click('move-e5');checks.push(playState.get(chess).board.turn()==='w');
      click('move-e2');click('move-e4');checks.push(playState.get(chess).board.turn()==='b');
      click('undo');checks.push(playState.get(chess).board.turn()==='w');
      const counter=test({kind:'counter'});click('plus');checks.push(playState.get(counter).tally===1);
      const focus=test({kind:'focus'});click('run');checks.push(playState.get(focus).until>Date.now());click('run');
      return checks;
    });
    assert.ok(features.every(Boolean),JSON.stringify(features));
    for(const [kind,difficulty,seq] of [['xo','normal',['4']],['dots','easy',['0']],['chess','hard',['e2','e4']]]){
      await page.evaluate(({kind,difficulty,seq})=>{
        applySettings({index:5,widgets:[{kind,opponent:'bot',difficulty}]});
        for(const cell of seq)document.querySelector('[data-action="move-'+cell+'"]').click();
      },{kind,difficulty,seq});
      await page.waitForFunction(()=>{
        const g=playState.get(widgets[0]);
        return (g.board?g.board.history():g.moves).length===2;
      });
      assert.ok(await page.evaluate(()=>{
        const g=playState.get(widgets[0]);
        document.querySelector('[data-action="undo"]').click();
        return !(g.board?g.board.history():g.moves).length;
      }));
    }
    await page.evaluate(()=>{
      openEditor();choose(6);addWidget('xo');
      if(widgets.at(-1).opponent!=='bot')throw Error('Missing computer player');
      el('difficulty').value='hard';el('difficulty').dispatchEvent(new Event('input'));
      if(widgets.at(-1).difficulty!=='hard')throw Error('Difficulty not applied');
    });
    const data=await page.evaluate(()=>art.toDataURL('image/jpeg',.65).split(',')[1]);
    await page.setInputFiles('#photoFile',{name:'sample.jpg',mimeType:'image/jpeg',buffer:Buffer.from(data,'base64')});
    await page.waitForFunction(()=>framedImage?.naturalWidth===480);
    assert.ok(await page.evaluate(()=>settings().photo.startsWith('data:image/jpeg;base64,')&&scene.photo&&scene.laptop));
    await page.evaluate(()=>done(false));
    assert.ok(await page.evaluate(()=>!memoryPhoto&&theme===5));
    // Exercise live ink input and repeated icon changes in the real renderer.
    await page.evaluate(()=>{paused=false;stop();items=[];widgets=[];renderWidgets();showFolders();choose(7);el('penColor').value='#6f3751';el('penSize').value='11'});
    await page.mouse.move(350,260);await page.mouse.down();await page.mouse.move(495,310,{steps:10});await page.mouse.up();
    assert.ok(await page.evaluate(()=>scene.paths.some(l=>l.manual&&l.color==='#6f3751'&&l.weight===11)));
    assert.ok(await page.evaluate(()=>{
      items=[{x:440,y:250,w:74,h:76}];
      for(const id of [5,7,8,9,10]){
        choose(id);layout(true);draw(0);
        const before=scene;
        items[0].x+=72;layout(false);draw(.04);
        if(id===8){
          if(before!==scene||scene.white.length!==1||!scene.active)return false;
          const o=scene.white[0];
          if(!(o.px>o.startX&&o.px<o.X&&o.R>0))return false;
        }else{
          if(!fadeFrame||blend===1)return false;
          if(id===10&&before.layer!==scene.layer)return false;
        }
        draw(.52);draw(.73);
        if(blend!==1||fadeFrame||gl.getError())return false;
      }
      return true;
    }));
    await page.evaluate(()=>{openEditor();choose(1);setTab('air')});
    assert.equal(await page.locator('#cat').count(),0);await page.check('#evolve');
    await page.focus('#mix');await page.keyboard.press('ArrowRight');
    assert.ok(await page.evaluate(()=>synth&&mixKey==='wind'&&voices.length===3&&world.volume===1),'ambient graph');
    await page.keyboard.press('Home');
    assert.ok(await page.evaluate(()=>!world.volume&&!mixKey),'muting releases the sound timer');
    await page.selectOption('#bed','rain');
    await page.selectOption('#lighting','auto');
    await page.selectOption('#dawn','8');await page.selectOption('#dusk','20');
    await page.selectOption('#stageDays','7');await page.selectOption('#fpsCap','30');
    await page.fill('#lookTitle','باغ من');await page.click('#keepLook');
    assert.ok(await page.evaluate(()=>world.dawn===8&&world.dusk===20&&world.stageDays===7&&limitRate()===30&&
        !el('lightHours').hidden&&soundKey()==='rain'&&world.shelf.length===1));
    await page.selectOption('#lighting','night');
    await page.click('#shelf .restore');
    assert.equal(await page.inputValue('#lighting'),'auto');
    await page.click('#shelf .remove');
    assert.equal(await page.locator('#shelf button').count(),0);
    await page.selectOption('#lighting','sunset');await page.selectOption('#efficiency','eco');
    assert.ok(await page.evaluate(()=>{
      if(!settings().world.growth[1]||settings().world.light!=='sunset'||limitRate()!==24)return false;
      const code=lookCode(),start=world.growth[1];
      if(readLook(code).pet||gardenAge()!==0)return false;
      el('samples').lastElementChild.click();
      if(gardenAge()!==3||!scene.growthClusters||settings().world.growth[1]!==start)return false;
      el('nowStage').click();
      if(gardenAge()!==0||scene.growthClusters!==0)return false;
      for(const sceneId of [3,10]){
        choose(sceneId);el('samples').lastElementChild.click();draw(.03);
        if(sceneId===3?!scene.growthClusters:!scene.blooms.length)return false;
      }
      previewLook(readLook(code));
      if(theme!==1||!world.growth[1]||growthPreview||world.pet)return false;
      choose(0);draw(.03);
      if(scene.cat)return false;
      done(false);return !world.pet;
    }),'Life controls, safe workshop previews, growth and cancel');

    // Generate two silent PCM fixtures without fetching music or using a local library.
    const silence=Buffer.alloc(44+8000*2*12);
    silence.write('RIFF');silence.writeUInt32LE(silence.length-8,4);
    silence.write('WAVEfmt ',8);silence.writeUInt32LE(16,16);
    silence.writeUInt16LE(1,20);silence.writeUInt16LE(1,22);
    silence.writeUInt32LE(8000,24);silence.writeUInt32LE(16000,28);
    silence.writeUInt16LE(2,32);silence.writeUInt16LE(16,34);
    silence.write('data',36);silence.writeUInt32LE(silence.length-44,40);
    await page.evaluate(()=>{openEditor();choose(6);setTab('tools')});
    await page.click('#addGrid [data-kind=music]');
    await page.setInputFiles('#songFiles',['Paper lanterns.wav','شب.wav'].map(name=>({name,mimeType:'audio/wav',buffer:silence})));
    assert.equal(await page.locator('#tracks option').count(),2);
    assert.ok(await page.isDisabled('[data-kind=music]'));
    await page.click('#songDown');
    assert.equal(await page.locator('#tracks').evaluate(n=>n.selectedIndex),1);
    await page.click('#songUp');
    await page.click('#save');
    const transport=key=>page.locator('.musicFace [data-action='+key+']');
    assert.equal(await page.locator('.musicFace .trackName').textContent(),'Paper lanterns');
    assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem(storageKey)).widgets[0].tracks.length===0 &&
        !atob(lookCode().slice(4)).includes('Paper lanterns')&&!atob(lookCode().slice(4)).includes(widgets[0].first)));
    await transport('play').click();
    await page.waitForSelector('.musicFace.running');
    await transport('play').click();
    await page.waitForSelector('.musicFace:not(.running)');
    assert.equal(await page.locator('.musicFace .duration').textContent(),'0:12');
    await transport('seek').click();
    await page.waitForFunction(()=>['0:05','0:06'].includes(document.querySelector('.musicFace .timeAt').textContent));
    await transport('sound').click();
    assert.equal(await transport('sound').getAttribute('title'),'Unmute');
    await transport('repeat').click();await transport('shuffle').click();
    assert.equal(await transport('repeat').getAttribute('data-loop'),'all');
    assert.equal(await transport('shuffle').getAttribute('aria-pressed'),'true');
    await transport('next').click();
    await page.waitForSelector('.musicFace.running');
    assert.equal(await page.locator('.musicFace .trackName').textContent(),'شب');
    await page.evaluate(()=>applySettings({index:6,layout:1,widgets:[]}));
    // Stand in for the Windows host to exercise normalized layout and pause messages.
    await page.addInitScript(()=>{
      window.chrome ??= {};
      window.chrome.webview=Object.assign(new EventTarget(),{postMessage:m=>window.notice=m});
    });
    await page.goto(url+'?desktop=1');
    await page.waitForFunction(()=>window.notice?.type==='ready');
    assert.equal(await folders.count(),0);
    await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'theme',index:2});
      send({type:'layout',icons:[[.7,.5,.05,.07]]});
      send({type:'state',paused:true,fps:30});
    });
    assert.ok(await page.evaluate(()=>theme===2 && target.at(.725*W,535)<-50 && !raf && rate===30));
    await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'settings',index:1,layout:1,style:0,widgets:[{kind:'dial',shape:'circle',x:.3,y:.4}]});
    });
    assert.ok(await page.evaluate(()=>theme===1 && target.at(W*.3,400)<-45 && !raf));
    assert.equal(await page.locator('.widget svg').count(),1);
    assert.equal(await page.locator('#panel').isVisible(),false);
    assert.ok(await page.evaluate(()=>{
      const tree=scene.plants[0];
      if(!tree)return false;
      disturb(scene,tree.x+21,tree.y,elapsed);
      draw(.23);
      return scene.gusts.length===1 && scene.leaves.length>0 && gl.getError()===gl.NO_ERROR;
    }));
    assert.ok(await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      const url='https://example.org/news.xml';
      send({type:'layout',icons:[]});
      send({type:'settings',index:1,layout:1,widgets:[{kind:'feed',x:.5,y:.5,url}]});
      send({type:'headlines',url,items:[{link:'https://example.org/story',title:'Test'}],source:'Daily'});
      send({type:'tap',x:.5,y:.5,click:4});
      const ok=notice.type==='openArticle'&&notice.link==='https://example.org/story'&&notice.click===4;
      send({type:'layout',icons:[[.49,.49,.1,.1]]});
      send({type:'tap',x:.5,y:.5,click:5});
      return ok&&notice.click===4;
    }));
    assert.ok(await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'layout',icons:[]});
      send({type:'settings',index:13,layout:1,widgets:[{kind:'music',x:.5,y:.5,tracks:[{id:'a'.repeat(32),name:'First.wav'}]}]});
      if(theme!==1||widgets[0].tracks||!el('musicRow').hidden)return false;
      const status={type:'systemPlayback',state:'playing',source:'Media Player',artist:'Test artist',title:'آزمون',
        generation:7,position:61,duration:102,controls:{play:true,seek:true,next:false}};
      send(status);
      const q=sel=>document.querySelector('.musicFace '+sel);
      if(q('.timeAt').textContent!=='1:01'||q('.trackName').textContent!==status.title||
         q('.trackArtist').textContent!==status.artist||!q('[data-action=next]').disabled)return false;
      const rect=q('[data-action=play]').getBoundingClientRect();
      send({type:'tap',x:(rect.left+rect.width/2)/innerWidth,y:(rect.top+rect.height/2)/innerHeight,click:6});
      if(notice.type!=='music'||notice.op!=='play'||notice.generation!==7||notice.id)return false;
      music.action('next',0);if(notice.op!=='play')return false;
      send({...status,state:'paused',generation:8});
      music.action('seek',.35);
      if(notice.generation!==8||notice.op!=='seek'||notice.value!==.35)return false;
      send({type:'systemPlayback',state:'idle',generation:9});
      return q('[data-action=play]').disabled&&!q('.trackName').textContent.includes(status.title);
    }),'Windows widget follows playback and respects active session controls');
    await page.goto(url+'?desktop=1&satellite=1');
    await page.waitForFunction(()=>window.notice?.type==='ready');
    assert.ok(await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'settings',index:7,world:{volume:88},widgets:[{kind:'music'},{kind:'note',memo:'private'}]});
      send({type:'layout',icons:[[.12,.2,.04,.05]]});
      send({type:'ink',begin:true,sx:.59,sy:.65,x:.64,y:.70});
      return satellite&&theme===7&&items.length===1&&widgets.length===0&&world.volume===0&&!synth&&scene.paths.some(p=>p.manual);
    }),'extended desktop has its own gestures and icons without private widgets or duplicate audio');
    await page.goto(url+'?editor=1&aspect=2');
    await page.waitForFunction(()=>window.notice?.type==='ready');
    await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'settings',index:1,layout:1,style:0,widgets:[]});
      send({type:'layout',icons:[[.05,.05,.05,.1]]});
    });
    assert.equal(await folders.count(),1);
    await page.selectOption('#themePick',{index:0});
    await page.selectOption('#season','sakura');await page.selectOption('#drift','maple');
    await page.selectOption('#camera',{index:1});
    await page.click('[data-tab=tools]');
    await page.click('[data-kind=date]');
    await page.selectOption('#persian',{index:1});
    await page.click('[data-kind=music]');
    assert.ok(await page.isVisible('#systemHint'));
    assert.ok(await page.isHidden('#pickSongs'));
    assert.ok(await page.evaluate(()=>!('tracks' in settings().widgets[1])&&el('themePick').options.length===11));
    await page.click('[data-tab=prefs]');await page.check('#daily');await page.check('#startup');
    await page.evaluate(()=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'displays',sizes:[[1200,1920],[2560,1440]]}})));
    await page.check('#multi');
    const screens=page.locator('#displayRows select');
    assert.equal(await screens.count(),2);
    await screens.nth(1).selectOption('-2');
    await screens.first().selectOption('10');
    assert.deepEqual(await page.evaluate(()=>settings().world.monitors),[10,-2]);
    await page.click('#checkUpdate');
    assert.ok(await page.evaluate(()=>notice.type==='update'&&Object.keys(notice).length===1));
    await page.evaluate(()=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'updateStatus',label:'Checking',done:false}})));
    assert.ok(await page.isDisabled('#checkUpdate'));
    await page.click('#save');
    assert.ok(await page.evaluate(()=>W===2000 && notice.type==='settings' && notice.index===0 && notice.view===1 && notice.season==="sakura" && notice.drift==="maple" && notice.widgets[0].persian && notice.daily && notice.startup && notice.world.multi && notice.world.monitors[0]===10));
    // The Mac host sends messages through WKWebView without Chrome APIs.
    await page.addInitScript(()=>{
      window.deskliveOptions='desktop=1';
      window.webkit={messageHandlers:{desklive:{postMessage:m=>window.macNotice=m}}};
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.macNotice?.type==='ready');
    assert.ok(await page.evaluate(()=>{
      deskliveReceive({type:'settings',index:7,layout:1,widgets:[],penSize:6,penColor:'#087e59'});
      deskliveReceive({type:'ink',begin:true,sx:.32,sy:.2,x:.4,y:.32});
      return mac&&scene.paths.some(q=>q.manual&&q.weight===6&&q.color==='#087e59');
    }));
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type!=='webgl2')return get.call(this,type,...args);
        return location.search.includes('lost')?{createProgram:()=>({}),createShader:()=>null}:null;
      };
    });
    await page.reload();
    await page.waitForFunction(()=>window.macNotice?.type==='ready');
    assert.ok(await page.evaluate(()=>{
      if(!mac||gl)return false;
      world.light='night';applyLight();
      for(let index=0;index<=10;index++){
        choose(index);draw(.03);
        if(el('lamps').hidden||!underlay&&!ctx.getImageData(art.width>>1,art.height>>1,1,1).data[3])return false;
      }
      choose(10);return scene.koi.length>0;
    }),'Mac fallback failed');
    await page.goto(url+'?lost');
    await page.waitForFunction(()=>window.macNotice?.type==='ready');
    assert.ok(await page.evaluate(()=>mac&&!gl&&ready&&ocean.hidden));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
