// Bundle optional engines and font subsets into both offline distributions in CI.
const fs=require('node:fs'),path=require('node:path');
const file='src/Beach/index.html';
let html=fs.readFileSync(file,'utf8');
if(!html.includes('<!-- offline-assets -->'))throw Error('Use a clean checkout');
for(const file of ['playgrounds.js','worlds.js','atmosphere.js','music.js']){
  html=html.replace('<script src="'+file+'"></script>',()=>'<script>'+fs.readFileSync('src/Beach/'+file,'utf8')+'</script>');
}
html=html.replace('const posters={};',()=> 'const posters='+JSON.stringify(require('./previews.cjs')())+';');
if(html.includes('const posters={};')||!html.includes('data:image/jpeg;base64,/9j/'))throw Error('Missing Studio artwork');
const packages=new Set(['chess.js','adhan']);
const css=[];
for(const [id,title,subset,weights] of [
  ['vazirmatn','Vazirmatn','arabic',[400,700]],
  ['noto-naskh-arabic','Noto Naskh Arabic','arabic',[400,700]],
  ['lalezar','Lalezar','arabic',[400]],
  ['im-fell-english','IM FELL English','latin',[400]],
  ['almendra-sc','Almendra SC','latin',[400]]
]){
  const name='@fontsource/'+id;
  packages.add(name);
  for(const weight of weights){
    const base=path.join('node_modules',name,'files');
    const data=fs.readFileSync(path.join(base,id+'-'+subset+'-'+weight+'-normal.woff2'));
    css.push("@font-face{font-family:'"+title+"';font-weight:"+weight+";font-display:swap;src:url(data:font/woff2;base64,"+data.toString('base64')+") format('woff2')}");
  }
}
const code=require('esbuild').buildSync({
  stdin:{contents:'import {Chess} from "chess.js";import * as adhan from "adhan";window.DeskModules={Chess,adhan};',resolveDir:process.cwd()},
  bundle:true,platform:'browser',format:'iife',target:'es2022',write:false,minify:true
}).outputFiles[0].text;
const licenses=[...packages].map(name=>{
  const dir=path.join('node_modules',name);
  const filename=fs.readdirSync(dir).find(n=>/^(license|ofl|licence)(\..*)?$/i.test(n));
  if(!filename)throw Error('Missing license for '+name);
  const version=JSON.parse(fs.readFileSync(path.join(dir,'package.json'))).version;
  console.log(name,version);
  return name+' '+version+'\n'+fs.readFileSync(path.join(dir,filename),'utf8');
}).join('\n\n');
html=html.replace('<!-- offline-assets -->',()=>'<style>'+css.join('\n')+'</style><script data-bundle>'+code+'</script><script type="text/plain" id="licenses">'+licenses.replace(/<\/script/gi,'&lt;/script')+'</script>');
fs.writeFileSync(file,html);
