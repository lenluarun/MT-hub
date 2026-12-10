// Count nearby colors together so that a photograph yields representative swatches.
export function samplePalette(canvas){
  const sample=document.createElement('canvas');
  sample.width=48;sample.height=48;
  const context=sample.getContext('2d');
  context.drawImage(canvas,0,0,48,48);
  const {data}=context.getImageData(0,0,48,48),buckets=new Map();
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128)continue;
    const key=(data[i]>>5)*64+(data[i+1]>>5)*8+(data[i+2]>>5);
    const bucket=buckets.get(key)||{count:0,channels:[0,0,0]};
    bucket.count++;
    for(let channel=0;channel<3;channel++)bucket.channels[channel]+=data[i+channel];
    buckets.set(key,bucket);
  }
  return [...buckets.values()].sort((a,b)=>b.count-a.count).slice(0,8).map(({count,channels})=>
    '#'+channels.map(total=>Math.round(total/count).toString(16).padStart(2,'0')).join(''));
}
