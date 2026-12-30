// Capture real frames in a fresh, offline browser with synthetic icon positions.
// Never read the Windows user's desktop or preferences.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    fs.mkdirSync('gallery',{recursive:true});
    const page=await browser.newPage({viewport:{width:1600,height:900},timezoneId:'UTC',offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL('src/Beach/index.html').href);
    await page.waitForFunction(()=>ready);
    await page.evaluate(async()=>{stop();paused=true;dock.hidden=true;await document.fonts.ready});
    const take=async name=>{
      console.log('Recording',name);
      await page.screenshot({timeout:120000,path:'gallery/'+name+'.jpg',type:'jpeg',quality:90});
      if(errors.length)throw Error(errors.join('\n'));
    };
    for(const [name,index] of [['meadow',1],['city',5],['ink',7],['balls',8],['maze',9],['pond',10],['railway',11],['rain',12],['zen',13]]){
      if(process.argv.includes('--life')&&index<11)continue;
      await page.evaluate(({index,name})=>{
        items=cornerLayout(W);
        if(index>=5)items=[{x:18,y:24,w:65,h:74},...Array.from({length:6},(_,j)=>({x:W-260+(j%3)*86,y:23+Math.floor(j/3)*86,w:70,h:76}))];

        applySettings({index,layout:1,view:0,widgets:[]});
        if(index===8||index===10){
          items.push({x:W*.285,y:429,w:67,h:76},{x:W*.285+79,y:429,w:67,h:76});
          layout(true);
        }
        showFolders();elapsed=6;
        if(index===5){
          disturb(scene,W*.512,450,elapsed);
          for(let i=0;i<132;i++)tick(scene,1/60,elapsed+i/60);
          elapsed+=2.2;
        }
        if(index>=7){
          for(let i=0;i<80;i++)tick(scene,1/30,elapsed+i/30);
          elapsed+=80/30;
          if(index===10){
            disturb(scene,W*.54,550,elapsed);
            for(let i=0;i<40;i++)tick(scene,1/30,elapsed+i/30);
            elapsed+=40/30;
          }
        }
        draw(0);
      },{index,name});
      await take(name);
    }
    const posters=require('./previews.cjs')('gallery');
    await page.evaluate(async images=>{
      for(const img of document.querySelectorAll('#gallery img'))img.src=images[img.dataset.key];
      openEditor();document.querySelector('[data-tab=scenes]').click();
      await Promise.all([...document.querySelectorAll('#gallery img')].map(img=>img.decode()));
      el('scroll').scrollTop=0;draw(0);
    },posters);
    await take('scenes');
    await page.evaluate(()=>{
      panel.hidden=true;dock.hidden=true;resize();
      const names=['Lanterns after rain.wav','باغ بارانی.wav','At the harbour.wav'];
      const tracks=names.map((name,i)=>({name,id:String(i+1).repeat(32)}));
      applySettings({index:12,layout:1,widgets:[{kind:'music',x:.5,y:.5,zoom:156,alignment:'left',tracks}]});
      showFolders();draw(0);
    });
    await take('music');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
