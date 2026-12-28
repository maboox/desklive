// The tray, window, shell and studio use the same vector artwork.
const fs=require('node:fs');
const {Resvg}=require('@resvg/resvg-js');
const svg=fs.readFileSync('src/Beach/index.html','utf8').match(/<svg id="mark"[\s\S]*?<\/svg>/)[0];
const sizes=[16,24,32,48,64,128,256];
const header=Buffer.alloc(6+16*sizes.length);
header.writeUInt16LE(1,2);
header.writeUInt16LE(sizes.length,4);
let offset=header.length;
const images=sizes.map((value,i)=>{
  const png=new Resvg(svg,{fitTo:{mode:'width',value}}).render().asPng();
  if(png.readUInt32BE(16)!==value||png.readUInt32BE(20)!==value)throw Error('Incorrect icon size');
  const at=6+16*i;
  header[at]=header[at+1]=value%256;
  header.writeUInt16LE(1,at+4);
  header.writeUInt16LE(32,at+6);
  header.writeUInt32LE(png.length,at+8);
  header.writeUInt32LE(offset,at+12);
  offset+=png.length;
  return png;
});
fs.writeFileSync('src/Desklive.ico',Buffer.concat([header,...images]));
