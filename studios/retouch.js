import {el} from './common.js';

export function retouchPanel(parent,object,commit){
  const open=el('button',{},'Retouch photo pixels');parent.append(open);
  open.onclick=()=>{
    open.disabled=true;
    const box=el('section',{class:'compact'}),source=object._originalElement,paint=el('canvas',{class:'retouch','aria-label':'Retouch brush surface'});
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
    paint.width=w;paint.height=h;const ctx=paint.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(source,0,0);const mode=el('select',{'aria-label':'Retouch mode'});mode.append(...['Erase','Restore','Clone stamp','Sample clone source','Pick color','Paint color','Lighten','Darken','Lasso cutout'].map(v=>el('option',{},v)));
    const radius=el('input',{type:'range',min:1,max:Math.max(20,Math.round(Math.max(w,h)/5)),value:Math.max(2,Math.round(w*.025))});
    const color=el('input',{type:'color',value:'#ffffff'}),tol=el('input',{type:'range',min:0,max:255,value:28});
    const status=el('p',{class:'hint'},'Paint on the original photo. Apply to update this layer, or cancel to discard.');
    function field(name,input){const label=el('label',{},name);label.append(input);box.append(label)}
    field('Retouch mode',mode);field('Brush radius (px)',radius);field('Target color',color);field('Color tolerance',tol);
    box.append(paint,status);parent.append(box);
    let sample=null,last=null,offset=null,stamp=null,lasso=null,outline=null;
    function point(e){const rect=paint.getBoundingClientRect();return {x:Math.max(0,Math.min(w-1,(e.clientX-rect.left)*w/rect.width)),y:Math.max(0,Math.min(h-1,(e.clientY-rect.top)*h/rect.height))}}
    function dab(x,y){
      ctx.save();ctx.beginPath();ctx.arc(x,y,+radius.value,0,Math.PI*2);ctx.clip();
      if(mode.value==='Erase')ctx.clearRect(0,0,w,h);
      else if(mode.value==='Restore'){ctx.clearRect(0,0,w,h);ctx.drawImage(source,0,0)}
      else if(mode.value==='Paint color'){ctx.fillStyle=color.value;ctx.fillRect(x-radius.value,y-radius.value,2*radius.value,2*radius.value)}
      else if(mode.value==='Lighten'||mode.value==='Darken'){
        const rgb=mode.value==='Lighten'?'255,255,255':'0,0,0',grad=ctx.createRadialGradient(x,y,0,x,y,+radius.value);
        grad.addColorStop(0,'rgba('+rgb+',0.15)');grad.addColorStop(1,'rgba('+rgb+',0)');ctx.globalCompositeOperation='source-atop';ctx.fillStyle=grad;ctx.fillRect(x-radius.value,y-radius.value,2*radius.value,2*radius.value);
      }
      else if(stamp&&offset)ctx.drawImage(stamp,offset.x,offset.y);
      ctx.restore();
    }
    paint.onpointerdown=e=>{
      const p=point(e);
      if(mode.value==='Lasso cutout'){
        lasso=[p];outline=el('canvas');outline.width=w;outline.height=h;outline.getContext('2d').drawImage(paint,0,0);
        paint.setPointerCapture(e.pointerId);status.textContent='Trace the area to keep, then lift the pointer to close the selection.';return;
      }
      if(mode.value==='Pick color'){const d=ctx.getImageData(p.x,p.y,1,1).data;color.value='#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('');return}
      if(mode.value==='Sample clone source'){sample=p;mode.value='Clone stamp';status.textContent='Source sampled. Paint at the destination.';return}
      if(mode.value==='Clone stamp'){if(!sample){status.textContent='Choose Sample clone source and tap the photo first.';return}stamp=el('canvas');stamp.width=w;stamp.height=h;stamp.getContext('2d').drawImage(paint,0,0);offset={x:p.x-sample.x,y:p.y-sample.y}}
      paint.setPointerCapture(e.pointerId);last=p;dab(p.x,p.y);
    };
    paint.onpointermove=e=>{
      if(lasso){lasso.push(point(e));ctx.clearRect(0,0,w,h);ctx.drawImage(outline,0,0);ctx.save();ctx.strokeStyle='#ffca00';ctx.lineWidth=Math.max(1,w/250);ctx.beginPath();lasso.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.restore();return}
      if(!last)return;const p=point(e),steps=Math.max(1,Math.ceil(Math.hypot(p.x-last.x,p.y-last.y)/Math.max(1,+radius.value/2)));for(let i=1;i<=steps;i++)dab(last.x+(p.x-last.x)*i/steps,last.y+(p.y-last.y)*i/steps);last=p};
    function finish(cancelled){
      if(lasso){ctx.clearRect(0,0,w,h);ctx.save();if(!cancelled&&lasso.length>=3){ctx.beginPath();lasso.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip()}ctx.drawImage(outline,0,0);ctx.restore();lasso=null;outline=null}
      last=null;stamp=null;
    }
    paint.onpointerup=()=>finish(false);paint.onpointercancel=()=>finish(true);
    const row=el('div',{class:'row'});box.append(row);
    function button(name,fn){const b=el('button',{},name);b.onclick=fn;row.append(b)}
    button('Remove matching color',()=>{const values=color.value.slice(1).match(/../g).map(v=>parseInt(v,16)),pixels=ctx.getImageData(0,0,w,h);for(let i=0;i<pixels.data.length;i+=4)if(values.every((v,k)=>Math.abs(v-pixels.data[i+k])<=+tol.value))pixels.data[i+3]=0;ctx.putImageData(pixels,0,0)});
    button('Cancel retouch',()=>{box.remove();open.disabled=false});
    button('Apply retouch',async()=>{const img=new Image();img.src=paint.toDataURL();await img.decode();if(!box.isConnected)return;const dimensions={width:object.width,height:object.height};object.setElement(img,dimensions);object.set(dimensions);object.applyFilters();commit()});
  };
}
