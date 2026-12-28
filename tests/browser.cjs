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
    for (let i=1;i<=4;i++){
      await page.keyboard.press('Digit'+(i+1));
      const ok=await page.evaluate(i=>{
        draw(0);
        const pixel=new Uint8Array(4);
        gl.readPixels(Math.round(gl.drawingBufferWidth*.71),Math.round(gl.drawingBufferHeight*.43),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return theme===i && gl.getError()===gl.NO_ERROR && pixel[0]+pixel[1]+pixel[2]>10;
      },i);
      assert.ok(ok,'scene '+i+' failed to draw');
    }
    await page.keyboard.press('h');
    await page.keyboard.press('Digit1');
    await page.selectOption('#layoutMode',{index:1});
    assert.ok(await page.evaluate(()=>items.length===11 && target.at(10,480)>180));
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>raf),0);
    await page.click('#openPanel');
    assert.equal(await page.locator('#panel').isVisible(),true);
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
    assert.deepEqual(await page.evaluate(()=>parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>A &amp; B</title></entry></feed>')),['A & B']);
    await page.route('https://example.org/news.xml',r=>r.fulfill({contentType:'application/rss+xml',headers:{'Access-Control-Allow-Origin':'*'},body:'<rss><channel><item><title>خبر امروز</title></item></channel></rss>'}));
    await page.fill('#url','https://example.org/news.xml');await page.click('#readFeed');
    await page.waitForFunction(()=>document.querySelector('.headline')?.textContent==='خبر امروز');
    await page.click('#remove');await page.click('#cancel');
    assert.equal(await page.locator('.widget').count(),4);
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
    await page.goto(url+'?editor=1&aspect=2');
    await page.waitForFunction(()=>window.notice?.type==='ready');
    await page.evaluate(()=>{
      const send=data=>chrome.webview.dispatchEvent(new MessageEvent('message',{data}));
      send({type:'settings',index:1,layout:1,style:0,widgets:[]});
      send({type:'layout',icons:[[.05,.05,.05,.1]]});
    });
    assert.equal(await folders.count(),1);
    await page.selectOption('#themePick',{index:0});
    await page.selectOption('#camera',{index:1});
    await page.click('[data-tab=tools]');
    await page.click('[data-kind=date]');
    await page.selectOption('#persian',{index:1});
    await page.click('[data-tab=prefs]');await page.check('#daily');await page.check('#startup');
    await page.click('#save');
    assert.ok(await page.evaluate(()=>W===2000 && notice.type==='settings' && notice.index===0 && notice.view===1 && notice.widgets[0].persian && notice.daily && notice.startup));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
