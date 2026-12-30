// Album art is made from the same public, synthetic scenes as the readme.
// Crop around the subject before downsampling so it stays legible at 140 px.
const fs=require('node:fs'),jpeg=require('jpeg-js');
const focus={
  beach:[0,.112,.38],islands:[.55,0,.445],meadow:[.18,.16,.68],
  ocean:[.08,.12,.65],forest:[.07,.1,.69],map:[.07,.18,.7],
  city:[.105,.18,.47],desk:[.14,.02,.7],ink:[.29,.21,.37],
  balls:[.26,.265,.36],maze:[.245,.24,.39],pond:[.28,.32,.49],
  railway:[.477,.535,.443],rain:[.258,.14,.809],zen:[.175,.183,.66]
};
module.exports=function previews(folder='docs/gallery'){
  const output={};
  for(const [name,[x,y,zoom]] of Object.entries(focus)){
    const path=folder+'/'+name+'.jpg';
    if(!fs.existsSync(path)&&!fs.existsSync('docs/gallery/'+name+'.jpg')){output[name]=output.meadow;continue}
    const img=jpeg.decode(fs.readFileSync(fs.existsSync(path)?path:'docs/gallery/'+name+'.jpg'),{useTArray:true,maxResolutionInMP:4});
    const width=320,height=180,data=Buffer.alloc(width*height*4,255);
    for(let i=0;i<width*height;i++){
      const left=Math.round(img.width*(x+i%width*zoom/width));
      const top=Math.round(img.height*(y+Math.floor(i/width)*zoom/height));
      const right=Math.max(left+1,Math.round(img.width*(x+(i%width+1)*zoom/width)));
      const bottom=Math.max(top+1,Math.round(img.height*(y+(Math.floor(i/width)+1)*zoom/height)));
      let red=0,green=0,blue=0;
      for(let j=top;j<bottom;j++)for(let k=left;k<right;k++){
        const s=(j*img.width+k)*4;
        red+=img.data[s];green+=img.data[s+1];blue+=img.data[s+2];
      }
      const n=(right-left)*(bottom-top);
      data[4*i]=Math.round(red/n);data[4*i+1]=Math.round(green/n);data[4*i+2]=Math.round(blue/n);
    }
    output[name]='data:image/jpeg;base64,'+jpeg.encode({width,height,data},88).data.toString('base64');
  }
  return output;
};
