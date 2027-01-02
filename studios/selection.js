import {el} from './common.js';

const palette={Violet:'#6125ff',Blue:'#005dea',Pink:'#dc005a',Teal:'#007968'};
const corners=['tl','tr','br','bl'],edges=['mt','mr','mb','ml'];
const widthOf=o=>o.width*o.scaleX;
const heightOf=o=>o.height*o.scaleY;
const px=n=>Math.round(n)+' px';
function preferences(){
  const settings={color:'Violet',large:false,guides:true,angles:false};
  try{
    const saved=JSON.parse(localStorage.getItem('mt.photo.selection'));
    if(Object.hasOwn(palette,saved.color))settings.color=saved.color;
    for(const k of ['large','guides','angles'])if(typeof saved[k]==='boolean')settings[k]=saved[k];
  }catch{}
  return settings;
}

// Keep the visual controls in screen pixels. Fabric still handles the native
// transforms, including text wrapping, flipping, and rotated drag coordinates.
export function selectionTools(host,canvas){
  const options=preferences(),q=s=>host.querySelector(s);
  const stage=q('.designstage'),board=canvas.upperCanvasEl.parentElement;
  const layer=el('div',{class:'selection-overlay','aria-hidden':'true'});
  const frame=el('div',{class:'selection-frame'});
  const lineX=el('i',{class:'guide-x'}),lineY=el('i',{class:'guide-y'});
  const meter=el('span',{class:'transform-meter','aria-hidden':'true'});
  layer.append(frame,lineX,lineY);board.append(layer);q('.stage').append(meter);
  const handles={};
  for(const key of [...corners,...edges,'mtr']){
    const handle=handles[key]=el('i',{'data-grip':key});
    frame.append(handle);
  }
  handles.mtr.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg>';
  const settings=el('section',{class:'grip-settings'});
  settings.innerHTML='<h3>Selection & guides</h3><div class="grip-colors" role="group" aria-label="Selection color"></div>';
  q('[data-a=snap]').parentElement.after(settings);
  const colors=settings.querySelector('.grip-colors');
  for(const [name,hex] of Object.entries(palette)){
    const button=el('button',{title:name,'aria-label':name+' selection', 'data-tint':name},'✓');
    button.style.setProperty('--tint',hex);
    button.onclick=()=>{options.color=name;apply()};
    colors.append(button);
  }
  for(const [key,text] of [['large','Extra large handles'],['guides','Smart guides'],['angles','Snap rotation to 15°']]){
    const field=el('label'),input=el('input',{type:'checkbox','data-pref':key});
    input.checked=options[key];input.onchange=()=>{options[key]=input.checked;apply()};
    field.append(input,text);settings.append(field);
  }
  function apply(save=true){
    host.style.setProperty('--selection',palette[options.color]);
    layer.classList.toggle('large',options.large);
    for(const b of colors.children)b.setAttribute('aria-pressed',String(options.color===b.dataset.tint));
    if(save)try{localStorage.setItem('mt.photo.selection',JSON.stringify(options))}catch{}
    canvas.requestRenderAll();
  }
  apply(false);
  const empty=()=>{meter.hidden=lineX.hidden=lineY.hidden=true};
  empty();frame.hidden=true;
  function paint({ctx}){
    if(ctx!==canvas.getContext())return;
    const obj=canvas.getActiveObject();
    frame.hidden=!obj||!obj.visible||canvas.isDrawingMode||!board.clientWidth;
    if(frame.hidden){empty();return}
    const sx=board.clientWidth/canvas.width,sy=board.clientHeight/canvas.height;
    const unit=1/Math.min(sx,sy),angle=obj.angle*Math.PI/180;
    const size=options.large?36:27,touch=options.large?50:40;
    const rot=obj.controls.mtr;
    // Put rotation below the selection if there is no room above it.
    const {mt,mb}=obj.oCoords;
    const room=(p,sign)=>{
      const x=p.x*sx-sign*Math.sin(angle)*36,y=p.y*sy+sign*Math.cos(angle)*36;
      return x>=4&&y>=4&&x<=board.clientWidth-4&&y<=board.clientHeight-4;
    };
    const above=room(mt,-1),below=!above&&room(mb,1);
    const offset=(above?-36:36)*unit;
    const rotY=below ? .5 : -.5;
    if(obj.cornerSize!==size*unit||rot.offsetY!==offset||rot.y!==rotY){
      obj.cornerSize=size*unit;obj.touchCornerSize=touch*unit;
      rot.y=rotY;rot.offsetY=offset;
      obj.setCoords();
    }
    obj.snapAngle=options.angles?15:0;
    obj.snapThreshold=options.angles?7.51:0;
    const {tl,tr,bl}=obj.oCoords;
    const w=Math.hypot((tr.x-tl.x)*sx,(tr.y-tl.y)*sy);
    const h=Math.hypot((bl.x-tl.x)*sx,(bl.y-tl.y)*sy);
    frame.style.transform='translate('+tl.x*sx+'px,'+tl.y*sy+'px) rotate('+obj.angle+'deg)';
    frame.style.width=w+'px';frame.style.height=h+'px';
    frame.classList.toggle('fixed',!obj.hasControls||!!obj.isEditing);
    frame.classList.toggle('inside',!above&&!below);
    frame.classList.toggle('below',below);
    for(const key of edges){
      const visible=(key==='mt'||key==='mb'?w:h)>touch*2&&Math.min(w,h)>touch;
      if(obj.isControlVisible(key)!==visible)obj.setControlVisible(key,visible);
      handles[key].hidden=!visible;
    }
    // Leave the center of tiny objects free for moving. Their corners remain usable.
    const limit=Math.max(10,Math.max(w,h)*.68);
    const mouseArea=Math.min(size,limit),touchArea=Math.min(touch,limit);
    if(obj.controls.tl.sizeX!==mouseArea*unit||obj.controls.tl.touchSizeX!==touchArea*unit){
      for(const key of corners){
        const c=obj.controls[key];
        c.sizeX=c.sizeY=mouseArea*unit;
        c.touchSizeX=c.touchSizeY=touchArea*unit;
      }
      obj.setCoords();
    }
  }
  canvas.on('after:render',paint);
  canvas.on('object:added',({target})=>{
    target.hasBorders=false;
    target.drawControls=()=>{};
  });
  // Continue a native drag when a full-bleed layer's handle lies in the gutter.
  stage.addEventListener('pointerdown',e=>{
    const obj=canvas.getActiveObject();
    if(!e.isPrimary||e.target!==stage||frame.hidden||!obj?.hasControls)return;
    if(obj.findControl(canvas.getViewportPoint(e),e.pointerType==='touch')){
      e.preventDefault();
      canvas.upperCanvasEl.dispatchEvent(new PointerEvent('pointerdown',e));
    }
  });
  stage.addEventListener('pointercancel',e=>{
    if(e.isPrimary)canvas.upperCanvasEl.dispatchEvent(new PointerEvent('pointerup',e));
  });
  function measure({target,transform}){
    if(!target)return;
    meter.hidden=false;
    meter.style.top=(stage.offsetTop+12)+'px';
    const action=transform?.action;
    meter.textContent=action==='rotate'?Math.round(target.angle)+'°':action==='drag'?
      'X '+Math.round(target.left)+'   Y '+Math.round(target.top):
      Math.round(widthOf(target))+' × '+px(heightOf(target));
  }
  for(const name of ['scaling','rotating','moving','resizing','skewing'])canvas.on('object:'+name,measure);
  canvas.on('mouse:up',empty);
  canvas.on('selection:cleared',empty);
  function align({target,e},grid){
    lineX.hidden=lineY.hidden=true;
    if(!options.guides||grid||e.altKey||target.lockMovementX||target.lockMovementY)return;
    target.setCoords();
    const bounds=target.getBoundingRect();
    const others=canvas.getObjects().filter(o=>o!==target&&o.visible).map(o=>o.getBoundingRect());
    const threshold=5*canvas.width/board.clientWidth;
    function closest(start,size,maximum,line){
      const anchors=[0,maximum/2,maximum];
      for(const other of others)anchors.push(other[start],other[start]+other[size]/2,other[start]+other[size]);
      let delta=Infinity,anchor;
      for(const pos of anchors){
        if(pos<0||pos>maximum)continue;
        for(const ratio of [0,.5,1]){
          const gap=pos-bounds[start]-bounds[size]*ratio;
          if(Math.abs(gap)<Math.abs(delta)){delta=gap;anchor=pos}
        }
      }
      if(Math.abs(delta)>threshold)return;
      target.set(start,target[start]+delta);
      line.style[start]=(12+anchor/maximum*(start==='left'?board.clientWidth:board.clientHeight))+'px';line.hidden=false;
    }
    closest('left','width',canvas.width,lineX);
    closest('top','height',canvas.height,lineY);
    target.setCoords();
  }
  return {align};
}

// Numerical resize uses the layer's own axes, independent of rotation and viewport zoom.
export function resizePanel(parent,obj,canvas,commit){
  const panel=el('details',{class:'resize-layer'});
  const summary=el('summary',{},'Resize layer');
  summary.dataset.dimensions=Math.round(widthOf(obj))+' × '+px(heightOf(obj));
  panel.append(summary);
  parent.append(panel);
  if(obj.lockScalingX||obj.lockScalingY){
    panel.append(el('p',{},'Unlock this layer in Layers to resize it.'));
    return;
  }
  const pair=el('div',{class:'pair'});
  const input=(label,value)=>{
    const field=el('label',{},label),node=el('input',{type:'number',min:1,max:65536,step:'any','aria-label':'Layer '+label.toLowerCase()});
    node.value=Math.max(1,Math.round(value));field.append(node);pair.append(field);return node;
  };
  const w=widthOf(obj),h=heightOf(obj);
  const width=input('Width (px)',w),height=input('Height (px)',h);
  const link=el('input',{type:'checkbox'});link.checked=true;
  const check=el('label',{class:'link-dimensions'});check.append(link,'Keep proportions');
  const row=el('div',{class:'row'});
  const apply=el('button',{},'Apply size'),fit=el('button',{},'Fit to page'),turn=el('button',{},'Rotate 90°');
  const error=el('small',{role:'status'});
  row.append(apply,fit,turn);panel.append(pair,check,row,error);
  let driver=width;
  function calculate(source){
    driver=source;
    if(!link.checked||source.valueAsNumber<=0||!source.value)return;
    if(source===width)height.value=+(source.valueAsNumber*h/w).toFixed(2);
    else width.value=+(source.valueAsNumber*w/h).toFixed(2);
  }
  width.oninput=()=>calculate(width);height.oninput=()=>calculate(height);
  link.onchange=()=>calculate(driver);
  function update(sx,sy,center){
    obj.set({scaleX:sx,scaleY:sy});
    obj.setPositionByOrigin(center,'center','center');
    obj.setCoords();canvas.requestRenderAll();commit();
  }
  apply.onclick=()=>{
    const x=width.valueAsNumber/obj.width,y=height.valueAsNumber/obj.height;
    if(![width,height].every(i=>i.value&&i.checkValidity())||![x,y].every(n=>Number.isFinite(n)&&n>0&&n<=65536)){
      error.textContent='Enter dimensions between 1 and 65,536 pixels.';return;
    }
    const ratio=driver===height?y/obj.scaleY:x/obj.scaleX;
    update(link.checked?obj.scaleX*ratio:x,link.checked?obj.scaleY*ratio:y,obj.getCenterPoint());
  };
  for(const field of [width,height])field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}};
  fit.onclick=()=>{
    const r=obj.getBoundingRect(),ratio=Math.min(canvas.width/r.width,canvas.height/r.height);
    if(Number.isFinite(ratio)&&ratio>0)update(obj.scaleX*ratio,obj.scaleY*ratio,canvas.getCenterPoint());
  };
  turn.disabled=obj.lockRotation;
  turn.onclick=()=>{obj.rotate((obj.angle+90)%360);obj.setCoords();canvas.requestRenderAll();commit()};
}
