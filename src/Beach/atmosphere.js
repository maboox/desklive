// The studio stores data, never scripts, paths or credentials in a shared look.
const community='https://github.com/maboox/desklive/issues';
const workshopLinks=[community+'?q=is%3Aissue%20in%3Atitle%20Workshop',community+'/new?template=workshop.yml'];
const curatedLooks=[
  ['Quiet pond',10,'night',{koi:9,lotus:7}],
  ['City lights',5,'night',{cars:160,parks:14}],
  ['Wildflower field',1,'sunset',{flowers:95,trees:21}],
  ['After the tide',0,'auto',{rocks:46,fish:8,petals:66}],
  ['Moonlit glade',3,'night',{lights:88,leaves:38}]
];
function lookCode(){
  const p=profile(),look={p,light:world.light,pet:false,counts:{...counts[p]}};
  if(theme===0)Object.assign(look,{ink,season,drift,layout:islands?1:rightBank?2:0});
  return 'DL1.'+btoa(JSON.stringify(look));
}
function readLook(code){
  if(typeof code!=='string'||code.length>1800||!/^DL1\.[a-z0-9+/]+={0,2}$/i.test(code))return null;
  let v;
  try{v=JSON.parse(atob(code.slice(4)))}catch{return null}
  const p=v?.p,shape=defaults[p];
  if(!Number.isInteger(p)||p<0||p>=defaults.length||typeof v.pet!=='boolean'||v.light!==worldOptions(v).light||
    !v.counts||Array.isArray(v.counts)||typeof v.counts!=='object')return null;
  const coast=p===5||p===0;
  const keys=['p','light','pet','counts',...(coast?['ink','season','drift','layout']:[])];
  if(Object.keys(v).some(k=>!keys.includes(k)))return null;
  if(coast&&(typeof v.ink!=='boolean'||![0,1,2].includes(v.layout)||!['sakura','plumeria','maple'].includes(v.season)||
    !['match','sakura','plumeria','maple'].includes(v.drift)))return null;
  if(Object.keys(v.counts).length!==Object.keys(shape).length)return null;
  for(const k of Object.keys(shape)){
    if(!Number.isInteger(v.counts[k])||v.counts[k]<controls[k][1]||v.counts[k]>controls[k][2])return null;
  }
  return v;
}
function previewLook(v){
  theme=v.p===5?0:v.p>5?v.p-1:v.p;
  if(theme===0){
    wide=v.p===5;ink=!!v.ink;season=v.season||'plumeria';drift=v.drift||'match';
    rightBank=v.layout===2;islands=v.layout===1;
  }
  world.light=v.light;
  counts[v.p]={...defaults[v.p],...v.counts};
  syncControls();layout(true);draw(0);
  el('shareNote').textContent='Previewing '+el('themePick').value+'. Apply to keep this look.';
}
function openWorkshop(i){
  if(native)native.postMessage({type:'workshop',share:i===1});
  else window.open(workshopLinks[i],'_blank','noopener,noreferrer');
}
// Only save bounded, validated visual presets. Titles are always plain text.
function cleanShelf(entries){
  if(!Array.isArray(entries))return [];
  return entries.slice(0,12).filter(v=>typeof v?.title==='string'&&v.title.trim()&&readLook(v.code))
    .map(v=>({title:v.title.trim().slice(0,40),code:v.code}));
}
function shelfControls(){
  el('shelf').replaceChildren();
  el('keepLook').disabled=world.shelf.length>=12;
  for(const [i,entry] of world.shelf.entries()){
    const row=document.createElement('div');row.className='row';
    const load=document.createElement('button'),remove=document.createElement('button');
    load.className='restore';load.dir='auto';load.textContent=entry.title;
    load.onclick=()=>{const v=readLook(entry.code);if(v)previewLook(v)};
    remove.className='remove';remove.textContent='Remove';
    remove.setAttribute('aria-label','Remove '+entry.title);
    remove.onclick=()=>{world.shelf.splice(i,1);shelfControls()};
    row.append(load,remove);el('shelf').append(row);
  }
}
let displaySizes=[];
function displayControls(){
  el('displays').hidden=!editor;
  if(!editor)return;
  el('multi').checked=world.multi;
  el('screenHint').textContent=!displaySizes.length?'Connect another display in extended mode.':
    world.multi?'Choose a scene for each extra display. Follow main includes scheduled changes.':'Only the main display is active.';
  const group=el('displayRows');group.replaceChildren();
  if(!world.multi)return;
  displaySizes.slice(0,32).forEach(([w,h],i)=>{
    const label=document.createElement('label'),name=document.createElement('span'),size=document.createElement('small');
    size.textContent=w+' × '+h;
    name.append('Display '+(i+2),size);
    const input=document.createElement('select');
    input.add(new Option('Follow main','-1'));input.add(new Option('Off','-2'));
    for(const [n,opt] of Array.from(el('themePick').options).entries())input.add(new Option(opt.textContent,String(n)));
    input.value=String(world.monitors[i]??-1);
    input.onchange=()=>{
      while(world.monitors.length<=i)world.monitors.push(-1);
      world.monitors[i]=Number(input.value);
    };
    label.append(name,input);group.append(label);
  });
}
function lifeControls(){
  el('multi').onchange=e=>{world.multi=e.target.checked;displayControls()};
  el('keepLook').onclick=()=>{
    if(world.shelf.length>=12)return;
    const title=el('lookTitle').value.trim().slice(0,40)||el('sceneName').textContent.slice(0,40);
    world.shelf.unshift({title,code:lookCode()});
    el('lookTitle').value='';shelfControls();
  };
  for(const id of ['dawn','dusk']){
    for(let i=id==='dawn'?4:16;i<=(id==='dawn'?9:22);i++)
      el(id).add(new Option(String(i).padStart(2,'0')+':00',String(i)));
    el(id).onchange=e=>{world[id]=+e.target.value;applyLight();draw(0)};
  }
  for(const [key,name] of Object.entries(soundNames))el('bed').add(new Option(name,key));
  el('bed').onchange=e=>{world.bed=e.target.value;el('soundName').textContent=soundNames[soundKey()];syncAudio(true)};
  el('fpsCap').onchange=e=>{world.fpsCap=+e.target.value;resetPacing()};
  el('stageDays').onchange=e=>{
    growthPreview=null;world.stageDays=+e.target.value;syncAtmosphere();layout(true);draw(0);
  };
}

function installAtmosphere(){
  localDay=dayStamp();world=worldOptions({},localDay);lifeControls();
  for(const [name,index,light,values] of curatedLooks){
    const button=document.createElement('button');
    button.textContent=name;button.onclick=()=>previewLook({p:index>=5?index+1:index,light,counts:values});
    el('curated').append(button);
  }
  el('makeCode').onclick=async()=>{
    const field=el('shareCode');field.value=lookCode();field.select();
    el('shareNote').textContent='Copy this code to share your look.';
    try{
      await navigator.clipboard.writeText(field.value);
      el('shareNote').textContent='Copied. Paste into a Workshop post when ready.';
    }catch{}
  };
  el('useCode').onclick=()=>{
    const look=readLook(el('shareCode').value.trim());
    if(look)previewLook(look);
    else el('shareNote').textContent='Unrecognized look. Paste a complete DL1 code.';
  };
  el('browseLooks').onclick=()=>openWorkshop(0);el('sendLook').onclick=()=>openWorkshop(1);
  el('lighting').onchange=e=>{
    world.light=e.target.value;applyLight();

    draw(0);
  };
  el('mix').oninput=e=>{
    world.volume=+e.target.value;el('mixLabel').textContent=world.volume?world.volume+'%':'Off';
    syncAudio(true);
  };
  el('efficiency').onchange=e=>{world.performance=e.target.value;resetPacing()};
  el('intensity').oninput=e=>{world.lamps=+e.target.value;applyLight();draw(0)};
  const updateGarden=preview=>{
    growthPreview=preview;localDay=dayStamp();
    syncAtmosphere();layout(true);draw(0);
  };
  for(const b of el('habitats').children)b.onclick=()=>choose(+b.dataset.habitat);
  Array.from(el('samples').children).forEach((b,age)=>{
    b.onclick=()=>updateGarden({theme,age});
    b.title='Preview stage '+(age+1);
  });
  el('nowStage').onclick=()=>updateGarden(null);
  el('evolve').onchange=e=>{
    if(e.target.checked)world.growth[theme]=dayStamp();
    else delete world.growth[theme];
    updateGarden(null);
  };
  el('sprout').onclick=()=>{world.growth[theme]=dayStamp();updateGarden(null)};
  setInterval(()=>{
    const light=lightLevel,before=gardenAge(),date=localDay;
    localDay=dayStamp();applyLight();
    if(scene&&date!==localDay){
      syncAtmosphere();
      if(before!==gardenAge()){layout(true);draw(0);return}
    }
    if(scene&&light!==lightLevel)draw(0);
  },30000);
  if(!native)document.addEventListener('pointerdown',()=>{if(world.volume&&synth?.state!=='running')syncAudio(true)});
}
function applyLight(){
  const now=new Date(),h=now.getHours()+now.getMinutes()/60;
  const [warm,dark]=lightAt(world.light,h,world.dawn,world.dusk);
  el('lightHours').hidden=world.light!=='auto';
  if(!el('lightHours').hidden){
    const sky=el('skyClock');
    sky.style.setProperty('--a',world.dawn*100/24+'%');
    sky.style.setProperty('--b',world.dusk*100/24+'%');
    sky.firstElementChild.style.left=h*100/24+'%';
    el('clockNote').textContent='Local time · '+now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  }
  lightLevel=clamp(dark+warm*.4)*world.lamps/100;
  el('intensity').value=world.lamps;el('lampValue').textContent=world.lamps+'%';
  el('lampRow').hidden=['original','day'].includes(world.light);
  el('lamps').style.opacity=String(lightLevel);
  const node=el('tint');
  node.style.opacity=String(dark*.63);
  node.style.background='linear-gradient(147deg,#1d346a,#101942 58%,#070d26)';
  el('golden').style.opacity=String(warm*.51);
  const day=world.light==='auto'||world.light==='day';
  el('sunlit').style.opacity=String(day?(1-Math.max(warm,dark))*.055:0);
}
function syncAtmosphere(){
  displayControls();shelfControls();
  for(const k of ['dawn','dusk','fpsCap','bed','stageDays'])el(k).value=String(world[k]);
  el('lighting').value=world.light;
  el('mix').value=world.volume;el('mixLabel').textContent=world.volume?world.volume+'%':'Off';
  el('efficiency').value=world.performance;
  const available=!!habitats[theme],since=world.growth[theme];
  el('growth').hidden=!available;
  el('growthTip').textContent=available?habitats[theme]+' Click a stage to preview it.':
    'Pick a living scene to grow it over several days. Each scene keeps its own progress.';
  for(const b of el('habitats').children)b.setAttribute('aria-pressed',String(theme===+b.dataset.habitat));
  el('evolve').checked=!!since;
  el('sprout').disabled=el('stageDays').disabled=!since;
  const age=gardenAge(),remaining=since+world.stageDays*(age+1)-localDay;
  el('nowStage').hidden=!growthPreview;
  Array.from(el('samples').children).forEach((n,i)=>n.setAttribute('aria-pressed',String(i===age)));
  Array.from(el('stages').children).forEach((n,i)=>n.classList.toggle('grown',i<=age));
  el('growthStage').textContent=growthPreview?'Preview · stage '+(age+1)+' of 4. Your progress stays unchanged.':
    since?'Stage '+(age+1)+' of 4. '+(age===3?'Fully grown.':remaining===1?'Next stage tomorrow.':'Next stage in '+remaining+' days.'):
    'Growth is off. Enable it and press Apply to start at stage 1.';
  el('soundName').textContent=soundNames[soundKey()];
  resetPacing();applyLight();syncAudio();
}

// FPS governor. Compare a whole window of delivered frames, avoid bouncing
// between limits on a single late frame. Leave artwork, object counts and
// physics in logical units. The host can always impose a stricter ceiling.
let pace=60,windowMs=0,samples=0,streak=0;
function resetPacing(){
  windowMs=samples=streak=0;pace=60;due=0;
}
function limitRate(){
  return Math.min(rate,world.fpsCap,world.performance==='eco'?24:world.performance==='full'?60:pace);
}
function recordFrame(ms){
  if(ms<1||ms>400)return;
  samples++;windowMs+=ms;
  if(windowMs<2400)return;
  const fps=1000*samples/windowMs,cap=limitRate();
  if(world.performance==='adaptive'){
    if(fps<cap*.78&&cap>24){pace=cap>45?45:cap>30?30:24;streak=0}
    else if(fps>=cap*.94&&pace<Math.min(rate,world.fpsCap)){
      if(++streak>=4){pace=pace>=45?60:pace>=30?45:30;streak=0}
    }else streak=0;
  }
  if(!panel.hidden)el('fpsReport').textContent='Preview · '+Math.round(fps)+' FPS / '+limitRate()+' target';
  samples=windowMs=0;
}

// Original, non-musical environmental sounds. All sources share a short mono
// noise table. Stop the context when silent, never load audio over the network.
const soundNames={sea:'Rolling surf',wind:'Leaves in the wind',paper:'Quiet room',town:'Distant traffic',
  pool:'Brook',rail:'Wheels on rails',rain:'Rain on glass',zen:'Bamboo in the breeze'};
function soundKey(){return world.bed!=='auto'?world.bed:['sea','wind','sea','wind','paper','town','paper','paper','paper','wind','pool'][theme]}
let synth,master,mixKey,buffer,quietTimer,pulseTimer,voices=[];
function hushAudio(){
  clearInterval(pulseTimer);clearTimeout(quietTimer);mixKey=null;
  if(!synth)return;
  master.gain.setTargetAtTime(0,synth.currentTime,.075);
  quietTimer=setTimeout(()=>synth.suspend().catch(()=>{}),430);
}
function playBed(key){
  clearInterval(pulseTimer);
  const old=voices;voices=[];
  for(const part of old)part.gain.gain.setTargetAtTime(0,synth.currentTime,.1);
  setTimeout(()=>{for(const p of old){p.src.stop();p.src.disconnect();p.gain.disconnect()}},650);
  function layer(hz,q,level,type='bandpass'){
    const src=synth.createBufferSource(),filter=synth.createBiquadFilter(),gain=synth.createGain();
    src.buffer=buffer;src.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;
    gain.gain.value=0;src.connect(filter).connect(gain).connect(master);src.start(0,Math.random()*3);
    gain.gain.setTargetAtTime(level,synth.currentTime,.4);
    voices.push({src,gain});return gain.gain;
  }
  const [low,high,depth,interval]={
    sea:[240,1400,.49,700],wind:[370,2250,.14,560],town:[126,610,.23,900],paper:[260,1750,.05,1100],
    pool:[560,2630,.19,150],rail:[105,1060,.26,430],rain:[560,4850,.255,95],zen:[305,1960,.08,590]
  }[key];
  layer(low,.54,.43,'lowpass');
  const top=layer(high,.83,depth);
  const pulse=layer(key==='rail'?280:3200,2.1,0);
  pulseTimer=setInterval(()=>{
    const t=synth.currentTime;
    top.setTargetAtTime(depth*(.78+.36*Math.sin(t*(key==='sea'?.79:.45))+.19*Math.random()),t,.45);
    if(key==='rail'||key==='rain'||key==='pool'){
      const amp=key==='rail'?.53:key==='rain'?.066:.044;
      pulse.setTargetAtTime(amp*(.3+Math.random()),t,.005);
      pulse.setTargetAtTime(0,t+.019,key==='rail'?.05:.022);
    }
  },interval);
  mixKey=key;
}
function syncAudio(gesture=false){
  if(!world.volume||paused||document.hidden||editor&&!gesture&&!synth){hushAudio();return}
  if(!synth&&!gesture&&!native)return;
  try{
    clearTimeout(quietTimer);
    if(!synth){
      synth=new AudioContext({latencyHint:'playback'});
      master=synth.createGain();master.gain.value=0;master.connect(synth.destination);
      buffer=synth.createBuffer(1,synth.sampleRate*5,synth.sampleRate);
      const data=buffer.getChannelData(0),rand=seed(831);
      for(let i=0;i<data.length;i++)data[i]=rand()*2-1;
    }
    if(mixKey!==soundKey())playBed(soundKey());
    master.gain.setTargetAtTime(world.volume/185,synth.currentTime,.16);
    if(synth.state==='suspended')synth.resume().catch(()=>{});
  }catch{el('soundName').textContent='Audio unavailable on this device'}
}
