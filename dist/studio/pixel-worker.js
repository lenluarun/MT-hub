// Keep pixel traversal off the UI thread. Each pixel enters the queue at most once.
function processImage({kind, pixels, width, height, seed, tolerance, mask}) {
  const count=width*height;
  const queue=new Uint32Array(count);
  let head=0,tail=0;
  function visitNeighbours(index,visit){
    if(index%width>0)visit(index-1);
    if(index%width<width-1)visit(index+1);
    if(index>=width)visit(index-width);
    if(index+width<count)visit(index+width);
  }
  if(kind==='cutout'){
    const start=seed*4,red=pixels[start],green=pixels[start+1],blue=pixels[start+2];
    const seen=new Uint8Array(count);
    function enqueue(i){
      if(seen[i])return;
      seen[i]=1;
      const p=i*4;
      if(!pixels[p+3]||Math.max(Math.abs(pixels[p]-red),Math.abs(pixels[p+1]-green),Math.abs(pixels[p+2]-blue))>tolerance)return;
      queue[tail++]=i;pixels[p+3]=0;
    }
    enqueue(seed);
    while(head<tail)visitNeighbours(queue[head++],enqueue);
  }else{
    // Fill from the surrounding unmarked pixels toward the center of the selection.
    const state=new Uint8Array(count);
    for(let i=0;i<count;i++)state[i]=mask[i*4+3]>0?1:0;
    function schedule(i){if(state[i]===1){state[i]=2;queue[tail++]=i}}
    for(let i=0;i<count;i++){
      if(state[i]!==1)continue;
      visitNeighbours(i,n=>{if(state[n]===0)schedule(i)});
    }
    while(head<tail){
      const i=queue[head++],p=i*4;
      let r=0,g=0,b=0,alpha=0,samples=0;
      visitNeighbours(i,n=>{
        if(state[n])return;
        const k=n*4,a=pixels[k+3];
        r+=pixels[k]*a;g+=pixels[k+1]*a;b+=pixels[k+2]*a;alpha+=a;samples++;
      });
      pixels[p]=r/(alpha||1);pixels[p+1]=g/(alpha||1);pixels[p+2]=b/(alpha||1);pixels[p+3]=alpha/samples;
      state[i]=0;visitNeighbours(i,schedule);
    }
  }
  return tail;
}
self.onmessage=({data})=>{
  try{const changed=processImage(data);self.postMessage({pixels:data.pixels,changed},[data.pixels.buffer])}
  catch(error){self.postMessage({error:error.message})}
};
