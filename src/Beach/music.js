// Windows mirrors system playback. The Mac app and demo use local audio.
function playlistSettings(input){
  if(input.kind!=='music')return {};
  const tracks=[],used=new Set();
  for(const entry of Array.isArray(input.tracks)?input.tracks:[]){
    if(typeof entry?.id!=='string'||!/^[a-f0-9]{32}$/.test(entry.id)||used.has(entry.id))continue;
    used.add(entry.id);
    tracks.push({id:entry.id,name:typeof entry.name==='string'?entry.name.slice(0,120):'Local audio'});
    if(tracks.length===100)break;
  }
  return {tracks,first:used.has(input.first)?input.first:tracks[0]?.id||'',
    loudness:Number.isFinite(input.loudness)?clamp(Math.round(input.loudness),0,100):65,
    shuffle:input.shuffle===true,repeat:['all','one'].includes(input.repeat)?input.repeat:'off'};
}
function queueStep(ids,current,step,automatic,shuffle,repeat,history,random=Math.random){
  if(!ids.length)return '';
  const i=ids.indexOf(current);
  if(i<0)return ids[0];
  if(automatic&&repeat==='one')return current;
  if(shuffle){
    if(step<0&&history.length)return history.pop();
    if(step>0){
      let pool=ids.filter(id=>id!==current&&!history.includes(id));
      if(!pool.length){
        if(automatic&&repeat==='off')return '';
        history.length=0;pool=ids.filter(id=>id!==current);
      }
      if(pool.length){history.push(current);return pool[Math.floor(random()*pool.length)]}
      return current;
    }
  }
  if(automatic&&step>0&&i===ids.length-1&&repeat==='off')return '';
  return ids[(i+step+ids.length)%ids.length];
}
function createMusic(){
  const system=!!native&&!mac;
  let status={state:'idle'},cover='';
  let current='',state='idle',duration=0,position=0,volume=65,shuffle=false,repeat='off',lastConfig=null;
  let audio=null,objectURL='';
  let queue=[],history=[];
  const files=new Map();
  const widget=()=>widgets.find(o=>o.kind==='music');
  const ids=()=>queue.map(item=>item.id);
  const titleOf=name=>name.replace(/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i,'');
  const format=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const paths={
    prev:'M5 5v14 M19 5L8 12l11 7Z',next:'M19 5v14 M5 5l11 7-11 7Z',
    play:'M7 4L20 12 7 20Z',pause:'M6 4h4v16H6z M14 4h4v16h-4z',
    repeat:'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h14M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H4',
    shuffle:'M3 6h3c6 0 6 12 12 12h3M3 18h3q2 0 4-3M14 9q2-3 4-3h3M18 3l3 3-3 3M18 15l3 3-3 3',
    sound:'M3 9h4l5-4v14l-5-4H3Z M16 9q3 3 0 6M19 6q6 6 0 12',
    mute:'M3 9h4l5-4v14l-5-4H3Z M16 9l6 6M22 9l-6 6'
  };
  function glyph(key){
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'" fill="'+(['play','pause','next','prev'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function button(key,label){
    return '<button data-action="'+key+'" title="'+label+'" aria-label="'+label+'">'+glyph(key)+'</button>';
  }
  function face(node,o,b,px){
    node.style.fontSize=b.w*px/23+'px';
    const pane=document.createElement('div');pane.className='musicFace';
    pane.innerHTML='<div class="trackInfo"><div class="disc"><i></i></div><div class="metadata"><div class="trackLabel"></div><div class="trackName" dir="auto"></div></div></div>'+
      '<div class="timeline"><span class="timeAt"></span><button class="musicMeter" data-action="seek" aria-label="Seek"><i></i></button><span class="duration"></span></div>'+
      '<div class="transport">'+button('shuffle','Shuffle')+button('prev','Previous track')+button('play','Play')+button('next','Next track')+button('repeat','Repeat')+
      '<div class="gain">'+button('sound','Mute')+'<button class="musicMeter" data-action="gain" aria-label="Volume"><i></i></button></div></div>';
    pane.querySelector('.trackName').style.fontSize=o.typeScale/100*1.14+'em';
    if(system){
      pane.querySelector('.gain').remove();
      const by=document.createElement('div');by.className='trackArtist';by.dir='auto';
      pane.querySelector('.metadata').append(by);
    }
    node.append(pane);updateFace(pane,o);
  }
  function updateFace(pane,o){
    if(system){
      const find=q=>pane.querySelector(q),btn=k=>find('[data-action="'+k+'"]');
      const set=(q,v)=>{if(find(q).textContent!==v)find(q).textContent=v};
      const {state,source,title,artist,controls,position,duration,shuffle,repeat}=status;
      const playing=state==='playing',live=playing||state==='paused';
      const name=live?title||source||'Media':editor?'Windows media':state==='unavailable'?'Media unavailable':'Waiting for playback';
      set('.trackLabel',live?(playing?'PLAYING':'PAUSED')+(source?'   ·   '+source:''):'NOW PLAYING');
      set('.trackName',name);find('.trackName').title=name;
      set('.trackArtist',live?artist||'':editor?'Connected after Apply':'Start a compatible player');
      const disc=find('.disc');
      if(cover&&live){
        if(!disc.querySelector('img')||disc.firstChild.src!==cover){
          const img=new Image();img.alt='';img.src=cover;disc.replaceChildren(img);
        }
      }else if(!disc.querySelector('i'))disc.replaceChildren(document.createElement('i'));
      pane.classList.toggle('running',playing);
      const play=btn('play'),label=playing?'Pause':'Play';
      if(play.dataset.icon!==label){
        play.innerHTML=glyph(playing?'pause':'play');play.title=play.dataset.icon=label;
        play.setAttribute('aria-label',label);
      }
      btn('shuffle').setAttribute('aria-pressed',String(!!shuffle));
      btn('repeat').dataset.loop=repeat||'off';
      btn('repeat').setAttribute('aria-pressed',String(!!repeat&&repeat!=='off'));
      btn('repeat').title='Repeat · '+(repeat||'off');
      set('.timeAt',format(position||0));set('.duration',duration?format(duration):'–:––');
      btn('seek').style.setProperty('--progress',(duration?clamp(position/duration)*100:0)+'%');
      for(const b of pane.querySelectorAll('button'))b.disabled=editor||!live||!controls?.[b.dataset.action];
      return;
    }
    const editing=!panel.hidden,tracks=editing?o.tracks:queue;
    const i=Math.max(0,tracks.findIndex(a=>a.id===(editing?o.first:current)));
    const track=tracks[i],playing=!editing&&state==='playing',mode=editing?o.repeat:repeat;
    const level=editing?o.loudness:volume;
    const find=k=>pane.querySelector(k);
    const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
    const control=cmd=>find('[data-action="'+cmd+'"]');
    const icon=(el,key,label)=>{
      if(el.dataset.icon!==key){el.dataset.icon=key;el.innerHTML=glyph(key);el.setAttribute('aria-label',label);el.title=label}
    };
    set(find('.trackLabel'),!track?'LOCAL MUSIC':!editing&&state==='error'?'UNAVAILABLE · TRY NEXT':
      (playing?'PLAYING':editing?'FIRST TRACK':state==='loading'?'LOADING':'READY')+'   ·   '+(i+1)+' / '+tracks.length);
    const name=track?titleOf(track.name):'Add songs in Studio';
    set(find('.trackName'),name);find('.trackName').title=name;
    pane.classList.toggle('running',playing);
    icon(control('play'),playing?'pause':'play',playing?'Pause':'Play');
    icon(control('sound'),level?'sound':'mute',level?'Mute':'Unmute');
    control('shuffle').setAttribute('aria-pressed',String(editing?o.shuffle:shuffle));
    const rep=control('repeat');rep.dataset.loop=mode;
    rep.setAttribute('aria-pressed',String(mode!=='off'));rep.title='Repeat · '+mode;rep.setAttribute('aria-label',rep.title);
    set(find('.timeAt'),format(editing?0:position));
    set(find('.duration'),!editing&&duration?format(duration):'–:––');
    control('seek').style.setProperty('--progress',(!editing&&duration?clamp(position/duration)*100:0)+'%');
    control('gain').style.setProperty('--progress',level+'%');control('gain').title='Volume '+level+'%';
    for(const n of pane.querySelectorAll('button'))n.disabled=editing||!track;
  }
  function repaint(){
    const o=widget();
    if(!o||!panel.hidden)return;
    const pane=cards.querySelector('.musicFace');
    if(pane)updateFace(pane,o);
  }
  function releaseAudio(){
    if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null}
    if(objectURL)URL.revokeObjectURL(objectURL);
    objectURL='';
  }
  // The standalone HTML demo only retains user-chosen files in this tab.
  function browserTransport(op,value){
    if(op==='stop'){releaseAudio();return}
    if(op==='play'){
      if(!files.has(current)){state='error';repaint();return}
      if(!audio||audio.dataset.id!==current||audio.error){
        releaseAudio();
        const a=audio=new Audio();
        a.dataset.id=current;
        a.src=objectURL=URL.createObjectURL(files.get(current));
        const report=s=>{if(a===audio)receive({id:a.dataset.id,state:s,position:a.currentTime,duration:a.duration})};
        a.onplaying=()=>report('playing');a.onpause=()=>{if(!a.ended)report('paused')};
        a.ontimeupdate=()=>{if(!a.ended&&!a.error)report(a.paused?'paused':'playing')};
        a.onended=()=>report('ended');a.onerror=()=>report('error');
      }
      const selected=audio;
      selected.volume=volume/100;
      if(value===1&&selected.currentTime>0)selected.currentTime=0;
      selected.play().catch(e=>{if(selected===audio&&e.name!=='AbortError'){state='error';repaint()}});
    }else if(audio){
      if(op==='pause')audio.pause();
      if(op==='seek'&&duration)audio.currentTime=value*duration;
      if(op==='gain')audio.volume=value;
    }
  }
  function send(op,value=0){
    if(native&&!editor)native.postMessage({type:'music',op,id:current,value,volume:volume/100});
    else if(!native)browserTransport(op,value);
  }
  function apply(){
    if(system){if(!widget()){status={state:'idle'};cover=''}repaint();return}
    if(editor)return;
    const o=widget(),conf=o&&JSON.stringify([o.first,o.tracks.map(a=>a.id),o.loudness,o.repeat,o.shuffle]);
    if(lastConfig===conf)return;
    const old=lastConfig&&JSON.parse(lastConfig);
    lastConfig=conf;
    queue=o?.tracks.map(a=>({...a}))||[];
    if(!o||!old||old[0]!==o.first||!ids().includes(current)){
      if(current)send('stop');
      current=o?.first||'';state='idle';duration=position=0;
    }
    history=[];
    if(o){
      volume=o.loudness;shuffle=o.shuffle;repeat=o.repeat;
      if(state==='playing'||state==='paused')send('gain',volume/100);
    }
    repaint();
  }
  function start(id,restart=false){
    if(!id)return;
    if(id!==current||restart)duration=position=0;
    current=id;state='loading';send('play',+restart);repaint();
  }
  function step(dir,auto=false){
    const id=queueStep(ids(),current,dir,auto,shuffle,repeat,history);
    if(id)start(id,true);
    else{state='ended';position=duration;repaint()}
  }
  function receive(m){
    if(system){
      if(editor||m.type!=='systemPlayback'||!widget())return;
      if(m.generation!==status.generation||m.cover!==null)
        cover=typeof m.cover==='string'&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(m.cover)?m.cover:'';
      status=m;repaint();return;
    }
    if(m.id!==current||!current||editor)return;
    if(m.state==='ended'){step(1,true);return}
    state=m.state;
    position=number(m.position,0,1e8,0);duration=number(m.duration,0,1e8,0);
    repaint();
  }
  let beforeMute=65;
  function action(cmd,ratio){
    if(system){
      if(!editor&&status.controls?.[cmd]===true)
        native.postMessage({type:'music',op:cmd,generation:status.generation,value:ratio});
      return;
    }
    if(!current||editor)return;
    if(cmd==='play'){
      if(state==='playing'||state==='loading'){send('pause');state='paused'}
      else start(current,state==='ended');
    }else if(cmd==='prev'||cmd==='next')step(cmd==='prev'?-1:1);
    else if(cmd==='repeat')repeat=({off:'all',all:'one',one:'off'})[repeat];
    else if(cmd==='shuffle'){shuffle=!shuffle;history=[]}
    else if(cmd==='seek'&&duration){position=ratio*duration;send('seek',ratio);if(state==='ended')state='paused'}
    else if(cmd==='sound'||cmd==='gain'){
      if(volume)beforeMute=volume;
      volume=cmd==='sound'?(volume?0:beforeMute):Math.round(ratio*100);
      send('gain',volume/100);
    }
    repaint();
  }
  function editorView(){
    const o=widgets[active];
    el('systemHint').hidden=!system||o?.kind!=='music';
    el('musicRow').hidden=system||o?.kind!=='music';
    if(el('musicRow').hidden)return;
    const list=el('tracks');
    list.replaceChildren(...o.tracks.map(({id,name},i)=>new Option((i+1)+' · '+name,id)));
    list.value=o.first;
    el('pickSongs').disabled=o.tracks.length>=100;
    for(const id of ['deleteSong','clearSongs'])el(id).disabled=!o.tracks.length;
    el('songUp').disabled=list.selectedIndex<1;
    el('songDown').disabled=list.selectedIndex<0||list.selectedIndex>=o.tracks.length-1;
    el('mixTracks').checked=o.shuffle;el('loopTracks').value=o.repeat;
    el('songVolume').value=o.loudness;el('songVolumeLabel').textContent=o.loudness+'%';
    el('songHint').textContent=o.tracks.length+' / 100 · Select a starting track. Use playback controls after Apply.'+
      (native?' Keep the original files in place.':' Demo files last until this tab reloads.');
  }
  function edit(fn){
    const o=widgets[active];if(o?.kind!=='music')return;
    fn(o);editorView();renderWidgets();
  }
  function append(additions){
    edit(o=>{
      const len=o.tracks.length;
      Object.assign(o,playlistSettings({...o,tracks:o.tracks.concat(additions)}));
      if(o.tracks.length===len)queueMicrotask(()=>{el('songHint').textContent='No new audio added. Choose local MP3, WAV or M4A files.'});
    });
  }
  function install(){
    if(system)return;
    el('pickSongs').onclick=()=>{
      if(native)native.postMessage({type:'pickSongs'});
      else el('songFiles').click();
    };
    el('songFiles').onchange=e=>{
      const list=[];
      for(const file of e.target.files){
        if(list.length+widgets[active].tracks.length>=100)break;
        if(!/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name))continue;
        const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        files.set(id,file);list.push({id,name:file.name});
      }
      append(list);e.target.value='';
    };
    el('tracks').onchange=e=>edit(o=>{o.first=e.target.value});
    el('deleteSong').onclick=()=>edit(o=>{
      const i=el('tracks').selectedIndex;if(i<0)return;
      o.tracks.splice(i,1);o.first=o.tracks[Math.min(o.tracks.length-1,i)]?.id||'';
    });
    el('clearSongs').onclick=()=>edit(o=>{o.tracks=[];o.first=''});
    for(const [id,d] of [['songUp',-1],['songDown',1]])el(id).onclick=()=>edit(o=>{
      const i=el('tracks').selectedIndex;if(i>=0&&o.tracks[i+d])[o.tracks[i+d],o.tracks[i]]=[o.tracks[i],o.tracks[i+d]];
    });
    el('mixTracks').onchange=e=>edit(o=>{o.shuffle=e.target.checked});
    el('loopTracks').onchange=e=>edit(o=>{o.repeat=e.target.value});
    el('songVolume').oninput=e=>edit(o=>{o.loudness=+e.target.value});
    window.addEventListener('pagehide',releaseAudio);
  }
  function forgetUnused(){
    const used=new Set(widget()?.tracks?.map(t=>t.id));
    for(const id of files.keys())if(!used.has(id))files.delete(id);
  }
  return {apply,receive,append,action,face,editorView,install,forgetUnused};
}
