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
      await page.screenshot({path:'gallery/'+name+'.jpg',type:'jpeg',quality:90});
      if(errors.length)throw Error(errors.join('\n'));
    };
    for(const [name,index] of [['city',5],['desk',6],['ink',7],['balls',8],['maze',9],['pond',10],['games',0]]){
      await page.evaluate(({index,name})=>{
        items=cornerLayout(W);
        if(index>=5)items=[{x:18,y:24,w:65,h:74},...Array.from({length:6},(_,j)=>({x:W-260+(j%3)*86,y:23+Math.floor(j/3)*86,w:70,h:76}))];
        if(name==='games')items=[];
        const games=['xo','dots','chess'].map((kind,i)=>({kind,x:.2+.3*i,y:.48,skin:['classic','glen','astral'][i],zoom:132,opponent:'bot',difficulty:['easy','normal','hard'][i]}));
        const sample=name==='games'?games:name==='beach'?[{kind:'time',x:.54,y:.43,skin:'glass',zoom:145}]:[];
        applySettings({index,layout:1,view:+(name==='islands'),widgets:sample});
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
            disturb(scene,W*.54,H*.55,elapsed);
            for(let i=0;i<40;i++)tick(scene,1/30,elapsed+i/30);
            elapsed+=40/30;
          }
        }
        if(name==='games'){
          playState.get(widgets[0]).moves=[0,4,8,2];
          playState.get(widgets[1]).moves=[0,4,20,21,1,5,22,7,9,13,31];
          const chess=playState.get(widgets[2]).board;
          for(const move of ['e4','e5','Nf3','Nc6','Bc4','Bc5'])chess.move(move);
          renderWidgets();
        }
        draw(0);
      },{index,name});
      await take(name);
    }
    await page.evaluate(()=>{
      openEditor();document.querySelector('[data-tab=tools]').click();active=2;inspect();
      el('gamesHelp').scrollIntoView({block:'center'});draw(0);
    });
    await take('studio');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
