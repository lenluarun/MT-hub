import {el} from './common.js';

export function cleanupEditor(parent,obj,commit){
  const source=obj._originalElement,w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  const preview=el('canvas',{'aria-label':'Photo cleanup surface',class:'cleanup-surface'});
  const scale=Math.min(1,900/Math.max(w,h));
  preview.width=Math.max(1,Math.round(w*scale));preview.height=Math.max(1,Math.round(h*scale));
  const mask=el('canvas');mask.width=preview.width;mask.height=preview.height;
  const ink=mask.getContext('2d'),ctx=preview.getContext('2d');
  const mode=el('select',{'aria-label':'Cleanup tool'});
  mode.append(el('option',{value:'cutout'},'Background remover'),el('option',{value:'heal'},'Object eraser'));
  const tolerance=el('input',{type:'range',min:0,max:150,value:38}),radius=el('input',{type:'range',min:1,max:20,value:4});
  const hint=el('p'),status=el('p',{role:'status'}),apply=el('button'),clear=el('button',{},'Clear selection');
  function field(title,input){const label=el('label',{},title);label.append(input);return label}
  const tolField=field('Color tolerance',tolerance),brushField=field('Brush size',radius);
  parent.append(field('Tool',mode),hint,preview,tolField,brushField,apply,clear,status);
  let seed=null,previous=null,pointer=null,painted=false,worker=null,closed=false;
  function redraw(){
    ctx.clearRect(0,0,preview.width,preview.height);ctx.drawImage(source,0,0,preview.width,preview.height);
    if(mode.value==='heal'){ctx.save();ctx.globalAlpha=.6;ctx.drawImage(mask,0,0);ctx.restore()}
    else if(seed){ctx.beginPath();ctx.arc(seed.x,seed.y,5,0,2*Math.PI);ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke();ctx.fillStyle='#303033';ctx.fill()}
    apply.disabled=!!worker||(mode.value==='heal'?!painted:!seed);
  }
  function reset(){
    seed=null;previous=null;pointer=null;painted=false;ink.clearRect(0,0,mask.width,mask.height);
    const cut=mode.value==='cutout';brushField.hidden=cut;tolField.hidden=!cut;
    hint.textContent=cut?'Tap the background on the source photo. Connected pixels of a similar color become transparent.':'Brush over the whole object. Nearby colors will fill the marked area.';
    apply.textContent=cut?'Remove background':'Erase marked object';status.textContent='';redraw();
  }
  function point(e){
    const r=preview.getBoundingClientRect();
    return {x:Math.max(0,Math.min(preview.width-.01,(e.clientX-r.left)*preview.width/r.width)),y:Math.max(0,Math.min(preview.height-.01,(e.clientY-r.top)*preview.height/r.height))};
  }
  function mark(p){
    const size=Math.max(1,Math.min(mask.width,mask.height)*Number(radius.value)/100);
    ink.strokeStyle=ink.fillStyle='#df3074';ink.lineWidth=size*2;ink.lineCap='round';
    if(previous){ink.beginPath();ink.moveTo(previous.x,previous.y);ink.lineTo(p.x,p.y);ink.stroke()}
    ink.beginPath();ink.arc(p.x,p.y,size,0,Math.PI*2);ink.fill();previous=p;painted=true;redraw();
  }
  preview.onpointerdown=e=>{
    if(worker||pointer!==null)return;
    if(mode.value==='cutout'){seed=point(e);redraw();return}
    pointer=e.pointerId;preview.setPointerCapture(pointer);mark(point(e));
  };
  preview.onpointermove=e=>{if(pointer===e.pointerId)mark(point(e))};
  preview.onlostpointercapture=()=>{pointer=null;previous=null};
  mode.onchange=clear.onclick=reset;reset();
  apply.onclick=async()=>{
    const kind=mode.value;
    const tile=el('canvas');tile.width=w;tile.height=h;
    try{
      if(w*h>20000000)throw Error('Resize the source photo to 20 megapixels or less for cleanup.');
      const full=tile.getContext('2d',{willReadFrequently:true});
      full.drawImage(source,0,0);const pixels=full.getImageData(0,0,w,h).data;
      let selection;
      if(kind==='heal'){full.clearRect(0,0,w,h);full.drawImage(mask,0,0,w,h);selection=full.getImageData(0,0,w,h).data}
      worker=new Worker('/studio/pixel-worker.js');
      mode.disabled=clear.disabled=apply.disabled=true;status.textContent='Processing photo…';
      const result=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);
        worker.onerror=()=>reject(Error('Could not process the photo.'));
        worker.postMessage({kind,pixels,width:w,height:h,mask:selection,tolerance:Number(tolerance.value),seed:seed?Math.floor(seed.x*w/preview.width)+w*Math.floor(seed.y*h/preview.height):0},selection?[pixels.buffer,selection.buffer]:[pixels.buffer]);
      });
      if(closed)return;
      if(!result.changed)throw Error(kind==='heal'?'Leave some surrounding pixels unmarked.':'Tap an opaque background pixel.');
      full.putImageData(new ImageData(result.pixels,w,h),0,0);
      const image=new Image();image.src=tile.toDataURL();await image.decode();
      if(closed)return;
      const bounds={width:obj.width,height:obj.height};obj.setElement(image,bounds);obj.set(bounds);obj.setCoords();commit();
    }catch(error){status.textContent=error.message}
    finally{worker?.terminate();worker=null;mode.disabled=clear.disabled=false;if(!closed)redraw()}
  };
  return ()=>{closed=true;worker?.terminate()};
}
