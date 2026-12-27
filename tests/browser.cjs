const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    const url=pathToFileURL('src/Beach/index.html').href;
    await page.goto(url);
    await page.waitForFunction(()=>ready,null,{timeout:30000});
    const wet=await page.evaluate(()=>{
      draw(0);
      const read=x=>{
        const rgba=new Uint8Array(4);
        gl.readPixels(x,300,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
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
    await page.addStyleTag({content:'aside{display:none}'});
    await page.screenshot({path:'Cayo.png'});
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>raf),0);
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
      send({type:'layout',icons:[[.7,.5,.05,.07]]});
      send({type:'state',paused:true,fps:30});
    });
    assert.ok(await page.evaluate(()=>target.at(.725*W,535)<-50 && !raf && rate===30));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
