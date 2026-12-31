import {BufferTarget,CanvasSource,Mp4OutputFormat,WebMOutputFormat,Output,canEncodeVideo} from 'mediabunny';
import {safeName,save} from './common.js';
import {renderPage} from './publish.js';

const fps=24;
function frameSize(frame,first){
  if(frame!=='auto')return frame.split('x').map(Number);
  const {width,height}=JSON.parse(first.json);
  const scale=Math.min(1920/Math.max(width,height),1080/Math.min(width,height));
  return [width,height].map(size=>Math.max(16,Math.round(scale*size/2)*2));
}

// Fit every page without clipping the artwork. Keep at most two rendered slides.
async function slide(item,width,height){
  const page=JSON.parse(item.json);
  return renderPage(page,board=>{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#151619';ctx.fillRect(0,0,width,height);
    const scale=Math.min(width/page.width,height/page.height);
    const image=board.toCanvasElement(scale);
    ctx.drawImage(image,Math.round((width-image.width)/2),Math.round((height-image.height)/2));
    return canvas;
  });
}

function drawFrame(ctx,previous,current,effect,t){
  const {width,height}=current;
  if(!previous||effect==='Cut'||t>=1){ctx.drawImage(current,0,0);return}
  const k=t*t*(3-2*t),x=Math.round(k*width);
  ctx.save();
  if(effect==='Slide'){
    ctx.drawImage(previous,-x,0);
    ctx.drawImage(current,width-x,0);
  }else{
    ctx.drawImage(previous,0,0);
    if(effect==='Fade')ctx.globalAlpha=k;
    else{ctx.beginPath();ctx.rect(0,0,x,height);ctx.clip()}
    ctx.drawImage(current,0,0);
  }
  ctx.restore();
}

export async function movie(state,{frame,seconds,effect,progress,signal}){
  const [width,height]=frameSize(frame,state.pages[0]);
  const bitrate=6500000;
  const config={width,height,bitrate,frameRate:fps};
  const mp4=await canEncodeVideo('avc',config);
  if(!mp4&&!await canEncodeVideo('vp9',config))throw Error('Video export needs a browser with WebCodecs on HTTPS or localhost. Try a recent Chrome or Edge.');
  signal.throwIfAborted();
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false});
  const output=new Output({format:mp4?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat(),target:new BufferTarget()});
  const source=new CanvasSource(canvas,{codec:mp4?'avc':'vp9',bitrate});
  output.addVideoTrack(source,{frameRate:fps});
  const frames=fps*seconds;
  let previous;
  try{
    await output.start();
    for(const [i,item] of state.pages.entries()){
      const current=await slide(item,width,height);
      for(let j=0;j<frames;j++){
        signal.throwIfAborted();
        const idx=i*frames+j;
        drawFrame(ctx,previous,current,effect,(j+1)/(fps*.5));
        await source.add(idx/fps,1/fps,{keyFrame:j===0});
        if(j%6===0)progress((idx+1)/(frames*state.pages.length));
      }
      previous=current;
    }
    source.close();
    await output.finalize();
  }catch(error){
    await output.cancel().catch(()=>{});
    throw error;
  }
  signal.throwIfAborted();
  const ext=mp4?'mp4':'webm';
  save(new Blob([output.target.buffer],{type:'video/'+ext}),safeName(state.name)+'.'+ext);
  return ext;
}
