import {el} from './common.js';

const icons = {
  preview:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14 M15 15l6 6 M7 10h6 M10 7v6',
  show:'M2 12Q12 -3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  hide:'M3 3l18 18 M10 5Q17 4 22 12L19 16 M15 18Q8 21 2 12L5 8',
  locked:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',
  free:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0',
  up:'M5 12l7-7 7 7 M12 5v15',down:'M5 12l7 7 7-7 M12 19V4'
};
function iconButton(icon,label,click){
  const button=el('button',{class:'layer-icon',title:label,'aria-label':label});
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[icon]+'"/></svg>';
  button.onclick=click;
  return button;
}

export function lockTransform(obj){
  const lock=!obj.lockMovementX;
  obj.set({lockMovementX:lock,lockMovementY:lock,lockScalingX:lock,lockScalingY:lock,lockRotation:lock,hasControls:!lock});
}

// Draw one object in isolation at preview resolution, including its crop, mask and filters.
function thumbnail(obj,size=150,onPage=false){
  const tile=el('canvas',{'aria-hidden':'true',width:size,height:size});
  const ctx=tile.getContext('2d'),bounds=obj.getBoundingRect();
  if(obj.type==='textbox'&&!obj.angle&&!obj.skewX&&!obj.skewY&&!obj.flipX){
    const textWidth=obj.calcTextWidth()*obj.scaleX;
    const offset=bounds.width-textWidth;
    if(obj.textAlign==='center')bounds.left+=offset/2;
    if(obj.textAlign==='right')bounds.left+=offset;
    bounds.width=textWidth;
  }
  if(onPage)Object.assign(bounds,{left:0,top:0,width:obj.canvas.width,height:obj.canvas.height});
  const ratio=(size-12)/Math.max(1,bounds.width,bounds.height);
  if(onPage){
    tile.width=Math.max(1,Math.round(bounds.width*ratio));
    tile.height=Math.max(1,Math.round(bounds.height*ratio));
  }
  ctx.translate(tile.width/2,tile.height/2);
  ctx.scale(ratio,ratio);
  ctx.translate(-bounds.left-bounds.width/2,-bounds.top-bounds.height/2);
  const {visible,globalCompositeOperation}=obj;
  if(!onPage&&obj.type==='textbox'){
    const hex=String(obj.fill||'').slice(1,7);
    const light=/^[a-f0-9]{6}$/i.test(hex)&&(parseInt(hex.slice(0,2),16)*.3+parseInt(hex.slice(2,4),16)*.6+parseInt(hex.slice(4),16)*.1)>150;
    tile.className=light?'white-type':'dark-type';
  }
  const {canvas}=obj,skipOffscreen=canvas.skipOffscreen;
  try{
    canvas.skipOffscreen=false;
    obj.visible=true;
    obj.globalCompositeOperation='source-over';
    obj.render(ctx);
  }finally{canvas.skipOffscreen=skipOffscreen;Object.assign(obj,{visible,globalCompositeOperation})}
  return tile;
}

export function layerInspector(host,canvas,select,record){
  const list=host.querySelector('.layerlist'),search=host.querySelector('#findLayer');
  const actions=host.querySelector('.stack-actions'),count=host.querySelector('.stack-count');
  const cache=new WeakMap();
  let dragged;
  function move(obj,index){
    if(!obj||index<0||index>=canvas.size())return;
    canvas.moveObjectTo(obj,index);
    canvas.requestRenderAll();record();
  }
  const up=iconButton('up','Move layer up',()=>move(canvas.getActiveObject(),canvas.getObjects().indexOf(canvas.getActiveObject())+1));
  const down=iconButton('down','Move layer down',()=>move(canvas.getActiveObject(),canvas.getObjects().indexOf(canvas.getActiveObject())-1));
  const kind=obj=>obj.smart?'Smart object':{textbox:'Text',image:'Photo',path:'Drawing'}[obj.type]||'Shape';
  const name=obj=>obj.layerName||obj.type;
  const describe=obj=>{
    const rect=obj.getBoundingRect();
    return Math.round(rect.width)+' × '+Math.round(rect.height)+' px · '+Math.round(obj.opacity*100)+'%';
  };
  const dialog=el('dialog',{class:'isolate','aria-label':'Layer preview'});
  host.append(dialog);
  const heading=el('div',{class:'share-heading'});
  const caption=el('strong'),close=el('button',{'aria-label':'Close layer preview'},'×');
  close.onclick=()=>dialog.close();heading.append(caption,close);
  const full=el('div',{class:'layer-full'}),description=el('p',{class:'layer-facts'});
  const nav=el('div',{class:'preview-tools'});
  const prev=el('button',{'aria-label':'Previous layer'},'←'),next=el('button',{'aria-label':'Next layer'},'→');
  const fit=el('button',{'aria-pressed':'false'},'On page');
  const backdrop=el('button',{'aria-label':'Change preview background'},'Backdrop');
  const edit=el('button',{class:'edit-preview'},'Edit layer');
  nav.append(prev,next,fit,backdrop,edit);
  dialog.append(heading,full,description,nav);
  let shown=null,onPage=false,background=0;
  function detail(obj){
    if(!obj)return;
    shown=obj;
    const all=canvas.getObjects(),index=all.indexOf(obj);
    caption.textContent=name(obj);
    description.textContent=[(all.length-index)+' of '+all.length,kind(obj),describe(obj),obj.visible?'':'Hidden'].filter(Boolean).join(' · ');
    full.replaceChildren(thumbnail(obj,1250,onPage));
    prev.disabled=index>=all.length-1;next.disabled=index<=0;
    if(!dialog.open)dialog.showModal();
  }
  function step(delta){
    const all=canvas.getObjects();
    detail(all[all.indexOf(shown)+delta]);
  }
  prev.onclick=()=>step(1);next.onclick=()=>step(-1);
  fit.onclick=()=>{onPage=!onPage;fit.setAttribute('aria-pressed',String(onPage));detail(shown)};
  backdrop.onclick=()=>{
    background=(background+1)%3;
    full.dataset.bg=['grid','dark','white'][background];
    backdrop.textContent=['Backdrop','Dark','White'][background];
  };
  edit.onclick=()=>{const obj=shown;dialog.close();select(obj)};
  dialog.addEventListener('close',()=>{shown=null;full.replaceChildren()});
  dialog.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.stopPropagation();e.preventDefault();step(e.key==='ArrowLeft'?1:-1);
  });
  const preview=iconButton('preview','Preview selected layer',()=>detail(canvas.getActiveObject()));
  actions.append(preview,up,down);
  const inspector=el('button',{class:'inspect-current','aria-label':'Enlarge current layer'});
  const area=el('span',{class:'inspect-image'}),facts=el('span',{class:'inspect-copy'});
  const kindTag=el('small'),title=el('b'),dims=el('span');
  facts.append(kindTag,title,dims);
  inspector.append(area,facts,el('span',{class:'inspect-expand','aria-hidden':'true'},'↗'));
  inspector.onclick=()=>detail(canvas.getActiveObject());
  actions.after(inspector);
  const groups=el('div',{class:'studio-chips layer-filter'});
  let category='All';
  for(const item of ['All','Text','Photos','Graphics','Hidden']){
    const b=el('button',{'aria-pressed':String(item==='All')},item);
    b.onclick=()=>{
      category=item;
      for(const tag of groups.children)tag.setAttribute('aria-pressed',String(tag===b));
      render();
    };
    groups.append(b);
  }
  search.after(groups);
  let displayed;
  function render(changed){
    if(changed)cache.delete(changed);
    const all=canvas.getObjects(),active=canvas.getActiveObject(),index=all.indexOf(active);
    count.textContent=all.length;
    inspector.hidden=!active;
    if(active&&(active!==displayed||changed===active)){
      area.replaceChildren(thumbnail(active,224));
    }
    if(active){
      kindTag.textContent=kind(active)+(active.lockMovementX?' · Locked':'')+(!active.visible?' · Hidden':'');
      title.textContent=name(active);dims.textContent=describe(active);
    }else area.replaceChildren();
    displayed=active;
    preview.disabled=!active;
    up.disabled=index<0||index===all.length-1;
    down.disabled=index<=0;
    const fragment=document.createDocumentFragment();
    const focused=list.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
    let matches=0;
    for(const [i,obj] of all.entries()){
      const name=(obj.psdFolder?obj.psdFolder+' / ':'')+(obj.layerName||obj.type);
      const bucket={textbox:'Text',image:'Photos'}[obj.type]||'Graphics';
      if(category==='Hidden'?obj.visible:category!=='All'&&category!==bucket)continue;
      if(!name.toLowerCase().includes(search.value.trim().toLowerCase()))continue;
      matches++;
      const row=el('li',{draggable:'true',class:obj===active?'selected':''});
      const label=(obj.visible?'':'[Hidden] ')+name;
      const choose=el('button',{class:'layer-name',title:label,'aria-label':label,'aria-current':String(obj===active)});
      if(!cache.has(obj))cache.set(obj,thumbnail(obj));
      const copy=el('span',{},obj.layerName||obj.type);
      copy.append(el('small',{},[obj.psdFolder,obj.smart?'Smart object':{textbox:'Text',image:'Photo',path:'Drawing'}[obj.type]||'Shape',Math.round(obj.opacity*100)+'%'].filter(Boolean).join(' · ')));
      choose.append(cache.get(obj),copy);
      choose.onclick=()=>select(obj);
      const eye=iconButton(obj.visible?'show':'hide',(obj.visible?'Hide ':'Show ')+name,()=>{
        obj.set('visible',!obj.visible);
        if(!obj.visible&&obj===active)canvas.discardActiveObject();
        canvas.requestRenderAll();record();
      });
      const lock=iconButton(obj.lockMovementX?'locked':'free',(obj.lockMovementX?'Unlock ':'Lock ')+name,()=>{
        lockTransform(obj);canvas.requestRenderAll();record();
      });
      row.classList.toggle('muted',!obj.visible);
      const inspect=iconButton('preview','Preview '+name,()=>detail(obj));
      inspect.classList.add('row-preview');
      row.append(eye,lock,inspect,choose);
      row.ondragstart=e=>{dragged=obj;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',name)};
      row.ondragover=e=>{
        if(!dragged||dragged===obj)return;
        e.preventDefault();row.dataset.drop=all.indexOf(dragged)>i?'after':'before';
      };
      row.ondragleave=()=>delete row.dataset.drop;
      row.ondragend=()=>{dragged=null;delete row.dataset.drop};
      row.ondrop=e=>{
        e.preventDefault();delete row.dataset.drop;
        if(dragged&&dragged!==obj)move(dragged,i);
        dragged=null;
      };
      fragment.prepend(row);
    }
    list.replaceChildren(fragment);
    if(focused)Array.from(list.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
    host.querySelector('.stack-empty').textContent=matches?'':all.length?'No matching layers.':'Add a photo, text or shape to start.';
  }
  search.oninput=()=>render();
  return render;
}
