import {Canvas,Textbox,Rect,Ellipse,Triangle,FabricImage,FabricObject,PencilBrush,Polygon} from 'fabric';
import {el,picture,save,safeName} from './common.js';
import {inspector,refreshPixels} from './adjust.js';
import {encode} from './formats.js';

const sizes={'Square post':[1080,1080],'Story / reel':[1080,1920],'Video thumbnail':[1280,720],'Landscape post':[1200,630],'A4 portrait':[2480,3508]};
const fitSize=n=>Math.max(16,Math.min(4096,Math.round(Number(n)||1080)));
const textLayer=(text,x,y,width,size,color)=>new Textbox(text,{left:x,top:y,width,fontSize:size,fill:color,fontFamily:'Arial',fontWeight:'bold',layerName:text.slice(0,30)});
function number(label,id,min,max,value,step=1){return '<label>'+label+'<input type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>'}
export async function mount(host){
  host.className='studio photo';
  host.innerHTML=`<div class="studioheading"><h2>Photo & Design Studio</h2><p>Arrange photos, type, shapes, and brush strokes on a layered canvas. Save an editable project to return to it later.</p></div>
  <div class="studiolayout"><div class="controls">
    <details open><summary>Canvas & templates</summary>
    <label>Design name<input id="designName" value="Untitled design"></label>
    <label>Canvas preset<select id="preset"></select></label><div class="pair">${number('Width (px)','dw',16,4096,1080)}${number('Height (px)','dh',16,4096,1080)}</div>
    <div class="row"><button data-a="resize">Resize canvas</button><label class="filebutton">Open project<input id="project" type="file" accept=".json"></label><label class="filebutton">Open PSD<input id="psdFile" type="file" accept=".psd"></label></div><p class="hint">Open a PSD to edit its layers individually. Folder paths appear in the layer list. Save as editable JSON to continue later.</p>
    <label>Template<select id="template"><option>Editorial cover</option><option>Event poster</option><option>Sale announcement</option></select></label><button data-a="template">Add template layers</button>
    <div class="pair"><label>Background<input id="bg" type="color" value="#ffffff"></label><label><input id="transparent" type="checkbox"> Transparent</label></div></details>
    <details open><summary>Add content</summary><div class="row"><label class="filebutton">Import photos<input id="images" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp" multiple></label><button data-a="text">Add text</button><button data-a="rect">Rectangle</button><button data-a="circle">Ellipse</button><button data-a="triangle">Triangle</button><button data-a="star">Star</button><button data-a="hexagon">Hexagon</button><button data-a="arrow">Arrow</button></div>
    <label>Brush color<input id="brushColor" type="color" value="#172323"></label>${number('Brush width','brushWidth',1,160,12)}<button data-a="draw" aria-pressed="false">Draw with brush</button></details>
    <details open><summary>Selected layer</summary><div id="properties"></div></details>
    <details open><summary>Layers</summary><p class="hint">Select a layer to edit it. Use Layer folder to organize layers, with / between nested folders.</p><label>Find layer<input type="search" id="findLayer" placeholder="Name or folder"></label><ul class="layerlist"></ul></details><button class="previewjump" data-jump="stage">View canvas & export</button></div>
  <div class="stage"><button class="previewjump" data-jump="controls">Canvas controls</button><button class="previewjump" data-jump="inspector">Layers & properties</button><div class="row toolbar"><button data-a="undo">Undo</button><button data-a="redo">Redo</button><button data-a="duplicate">Duplicate</button><button data-a="delete">Delete layer</button><button data-a="flatten">Flatten canvas</button><label>Zoom <select id="viewZoom"><option value="1">Fit</option><option value="0.5">50% of fit</option><option value="1.5">150% of fit</option><option value="2">200% of fit</option><option value="3">300% of fit</option></select></label><button data-a="grid" aria-pressed="false">Grid</button><button data-a="snap" aria-pressed="false">Snap to grid</button></div>
  <div class="designstage"><canvas aria-label="Design canvas"></canvas></div><div class="actionbar"><select aria-label="Design export format" id="format"></select><button class="primary" data-a="export">Export design</button><button id="savePSD">Save for Photoshop</button></div>
  <label id="qualitywrap" hidden>Image quality <input id="quality" type="range" min="10" max="100" value="94"></label><div class="noteformat"></div><div class="notice" role="status"></div></div></div>`;
  const q=s=>host.querySelector(s),a=k=>q('[data-a="'+k+'"]'),notice=q('.notice'),props=q('#properties');
  const right=el('aside',{class:'inspector','aria-label':'Layer inspector'});
  const selected=props.closest('details'),layers=q('.layerlist').closest('details');
  right.append(layers,selected);q('.studiolayout').append(right);
  let width=1080,height=1080,busy=false,disposed=false,zoom=1;
  let psdGroups=[];
  const expanded=new Set();
  props.addEventListener('toggle',event=>{const detail=event.target;if(detail.tagName==='DETAILS'&&detail.isConnected){const key=detail.querySelector('summary')?.textContent;if(detail.open)expanded.add(key);else expanded.delete(key)}},true);
  FabricObject.customProperties=[...new Set([...(FabricObject.customProperties||[]),'layerName','psdFolder','psdGroupKey','psdSource','adjustments','lockMovementX','lockMovementY','lockScalingX','lockScalingY','lockRotation','hasControls'])];
  const c=new Canvas(q('canvas'),{width,height,backgroundColor:'#ffffff',preserveObjectStacking:true,enableRetinaScaling:false,selection:false});
  c.freeDrawingBrush=new PencilBrush(c);c.freeDrawingBrush.color=q('#brushColor').value;c.freeDrawingBrush.width=12;
  const active=()=>c.getActiveObject(),snap=()=>({version:1,width,height,psdGroups,name:q('#designName').value,canvas:c.toJSON()});
  const history=[],future=[];
  function record(){if(busy||disposed)return;const value=JSON.stringify(snap());if(history.at(-1)!==value){history.push(value);if(history.length>26)history.shift();future.length=0}sync()}
  function fit(){
    const outer=q('.designstage');if(!outer||disposed)return;
    const available=Math.max(70,outer.clientWidth-24),high=Math.min(innerHeight*(innerWidth<=720?.43:.57),650);
    const scale=zoom*Math.min(available/width,high/height);
    c.setDimensions({width:Math.max(1,Math.floor(width*scale))+'px',height:Math.max(1,Math.floor(height*scale))+'px'},{cssOnly:true});
    outer.style.setProperty('--grid-px',String(scale*20)+'px');c.calcOffset();
  }
  function size(w,h){width=fitSize(w);height=fitSize(h);q('#dw').value=width;q('#dh').value=height;c.setDimensions({width,height});fit()}
  function add(obj,name){obj.layerName=name||obj.layerName||obj.type;c.add(obj);c.setActiveObject(obj);c.requestRenderAll()}
  const extents=()=>Math.min(width,height);
  function toggleDraw(on){c.isDrawingMode=on;a('draw').setAttribute('aria-pressed',on);a('draw').textContent=on?'Finish drawing':'Draw with brush'}
  function sync(){
    a('undo').disabled=history.length<2;a('redo').disabled=!future.length;
    for(const cmd of ['duplicate','delete'])a(cmd).disabled=!active();
    const list=q('.layerlist');list.replaceChildren();
    for(const obj of [...c.getObjects()].reverse()){
      if(!(String(obj.psdFolder||'')+' '+(obj.layerName||obj.type)).toLowerCase().includes(q('#findLayer').value.trim().toLowerCase()))continue;
      const li=el('li'),b=el('button',{class:active()===obj?'chosen':''},(obj.visible?'':'[Hidden] ')+(obj.psdFolder?obj.psdFolder+' / ':'')+(obj.layerName||obj.type));b.onclick=()=>{toggleDraw(false);c.setActiveObject(obj);c.requestRenderAll();sync()};li.append(b);list.append(li);
    }
    for(const detail of props.querySelectorAll('details')){const name=detail.querySelector('summary')?.textContent;if(detail.open)expanded.add(name);else expanded.delete(name)}
    props.replaceChildren();const obj=active();if(!obj){props.textContent='Select a layer to edit its properties.';return}
    function control(title,type,value,apply,extra={}){
      const label=el('label',{},title),input=el(type==='select'?'select':'input',{'aria-label':title});
      if(type==='select'){input.append(...extra.choices.map(x=>el('option',{},x)))}else{input.type=type;for(const [k,v] of Object.entries(extra))input.setAttribute(k,v)}
      input.value=value;input.onchange=()=>{apply(type==='number'||type==='range'?Number(input.value):input.value);obj.setCoords();c.requestRenderAll();record()};label.append(input);props.append(label);
    }
    control('Layer name','text',obj.layerName||obj.type,v=>obj.layerName=v);
    control('Layer folder','text',obj.psdFolder||'',v=>{obj.psdFolder=v.split('/').map(part=>part.trim()).filter(Boolean).join(' / ');obj.psdGroupKey=null});
    if(obj instanceof Textbox){
      control('Text content','text',obj.text,v=>obj.set('text',v));
      control('Font','select',obj.fontFamily,v=>obj.set('fontFamily',v),{choices:['Arial','Georgia','Verdana','Courier New','Trebuchet MS','Impact','Times New Roman']});
      control('Font size','number',Math.round(obj.fontSize),v=>obj.set('fontSize',Math.max(4,v)),{min:4,max:1000});
      control('Text alignment','select',obj.textAlign,v=>obj.set('textAlign',v),{choices:['left','center','right','justify']});
    }
    if(!(obj instanceof FabricImage)&&obj.type!=='path')control('Fill color','color',typeof obj.fill==='string'?obj.fill:'#000000',v=>obj.set('fill',v));
    control('Rotation (degrees)','number',Math.round(obj.angle),v=>obj.rotate(v));
    control('Opacity (%)','range',Math.round(obj.opacity*100),v=>obj.set('opacity',v/100),{min:0,max:100});
    const buttons=el('div',{class:'row'});props.append(buttons);
    function action(name,fn){const b=el('button',{},name);b.onclick=()=>{fn();obj.setCoords();c.requestRenderAll();record()};buttons.append(b)}
    action('Bring forward',()=>c.bringObjectForward(obj));action('Send backward',()=>c.sendObjectBackwards(obj));action(obj.visible?'Hide':'Show',()=>obj.visible=!obj.visible);
    action('Flip X',()=>obj.set('flipX',!obj.flipX));action('Flip Y',()=>obj.set('flipY',!obj.flipY));action('Center',()=>c.centerObject(obj));
    if(obj instanceof Textbox){action('Bold',()=>obj.set('fontWeight',obj.fontWeight==='bold'?'normal':'bold'));action('Italic',()=>obj.set('fontStyle',obj.fontStyle==='italic'?'normal':'italic'))}
    if(obj instanceof FabricImage){
      for(const prop of ['Brightness','Contrast','Saturation','Blur']){
        const key=prop.toLowerCase();control(prop,'range',obj.adjustments?.[key]||0,v=>{
          obj.adjustments={...obj.adjustments,[key]:v};refreshPixels(obj);
        },{min:prop==='Blur'?0:-100,max:100});
      }
      const original=obj._originalElement,group=el('div',{class:'pair'}),inputs={};
      for(const [key,val] of Object.entries({Left:obj.cropX,Top:obj.cropY,Width:obj.width,Height:obj.height})){
        const label=el('label',{},'Crop '+key.toLowerCase()),i=el('input',{type:'number',min:key==='Left'||key==='Top'?0:1,'aria-label':'Crop '+key.toLowerCase()});i.value=Math.round(val);inputs[key]=i;label.append(i);group.append(label);
      }props.append(group);const crop=el('button',{},'Apply crop');props.append(crop);crop.onclick=()=>{
        const w=original.naturalWidth||original.width,h=original.naturalHeight||original.height,x=Math.min(w-1,Math.max(0,+inputs.Left.value)),y=Math.min(h-1,Math.max(0,+inputs.Top.value));
        obj.set({cropX:x,cropY:y,width:Math.min(w-x,Math.max(1,+inputs.Width.value)),height:Math.min(h-y,Math.max(1,+inputs.Height.value))});obj.setCoords();c.requestRenderAll();record();
      };
    }
    inspector(props,obj,c,()=>{obj.setCoords();c.requestRenderAll();record()});
    for(const detail of props.querySelectorAll('details'))detail.open=expanded.has(detail.querySelector('summary').textContent);
  }
  async function restore(project){
    if(project.version!==1||!Number.isInteger(project.width)||!Number.isInteger(project.height)||project.width<16||project.width>4096||project.height<16||project.height>4096||!Array.isArray(project.canvas?.objects))throw Error('Choose a valid dev use design project.');
    for(const obj of project.canvas.objects){
      if(!['Textbox','Rect','Ellipse','Triangle','Image','Path','Polygon'].includes(obj.type))throw Error('This project contains an unsupported layer.');
      if(obj.type==='Image'&&!/^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(obj.src))throw Error('Project photos must be embedded image files.');
    }
    busy=true;try{c.discardActiveObject();await c.loadFromJSON(project.canvas);psdGroups=project.psdGroups||[];size(project.width,project.height);q('#designName').value=String(project.name||'Untitled design');q('#transparent').checked=!c.backgroundColor;if(/^#[a-f0-9]{6}$/i.test(c.backgroundColor))q('#bg').value=c.backgroundColor;toggleDraw(false);c.requestRenderAll()}finally{busy=false;sync()}
  }
  function polygon(name,relative){
    const size=extents()*.34;add(new Polygon(relative.map(([x,y])=>({x:x*size,y:y*size})),{left:width*.25,top:height*.22,fill:'#4b8e86'}),name);record();
  }
  function radial(n,inner){return Array.from({length:n},(_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n,r=i%2?inner:.5;return [.5+r*Math.cos(a),.5+r*Math.sin(a)]})}
  let snapGrid=false;
  const commands={
    star(){polygon('Star',radial(10,.22))},hexagon(){polygon('Hexagon',radial(6,.5))},arrow(){polygon('Arrow',[[0,.35],[.6,.35],[.6,.08],[1,.5],[.6,.92],[.6,.65],[0,.65]])},
    grid(){a('grid').setAttribute('aria-pressed',q('.designstage').classList.toggle('grid-on'))},
    snap(){snapGrid=!snapGrid;a('snap').setAttribute('aria-pressed',snapGrid)},
    async flatten(){
      if(!c.getObjects().length)return;
      c.discardActiveObject();c.renderAll();
      const image=await FabricImage.fromURL(c.toDataURL({format:'png'}));
      c.clear();psdGroups=[];c.backgroundColor='';q('#transparent').checked=true;add(image,'Flattened artwork');record();
    },
    resize(){size(q('#dw').value,q('#dh').value);record()},
    text(){toggleDraw(false);add(textLayer('Your text',width*.12,height*.15,width*.68,extents()*.09,'#172323'));record()},
    rect(){add(new Rect({left:width*.15,top:height*.18,width:width*.38,height:height*.22,fill:'#e9bd28'}),'Rectangle');record()},
    circle(){add(new Ellipse({left:width*.22,top:height*.24,rx:extents()*.16,ry:extents()*.16,fill:'#298475'}),'Ellipse');record()},
    triangle(){add(new Triangle({left:width*.25,top:height*.25,width:extents()*.32,height:extents()*.32,fill:'#dd7752'}),'Triangle');record()},
    draw(){toggleDraw(!c.isDrawingMode)},
    delete(){if(active()){c.remove(active());c.discardActiveObject();c.requestRenderAll();record()}},
    async duplicate(){if(active()){const copy=await active().clone();copy.set({left:copy.left+16,top:copy.top+16});add(copy,(copy.layerName||copy.type)+' copy');record()}},
    async undo(){if(history.length<2)return;const prev=history.at(-2);await restore(JSON.parse(prev));future.push(history.pop());sync()},
    async redo(){if(!future.length)return;const next=future.at(-1);await restore(JSON.parse(next));history.push(future.pop());sync()},
    template(){
      const choice=q('#template').value,editorial=choice==='Editorial cover',event=choice==='Event poster';
      const bg=editorial?'#183b35':event?'#403e87':'#f4d637',fg=editorial?'#edf8d5':event?'#fff3bb':'#211e16';
      add(new Rect({left:0,top:0,width,height,fill:bg}),'Template backdrop');
      if(editorial)add(new Ellipse({left:width*.47,top:height*.07,rx:width*.32,ry:height*.32,fill:'#87ab86'}),'Editorial graphic');
      else add(new Triangle({left:width*.4,top:height*.04,width:width*.57,height:height*.57,angle:12,fill:event?'#df9eeb':'#ef7d36'}),'Poster graphic');
      add(textLayer(editorial?'FIELD NOTES':event?'LIVE SESSION':'LIMITED OFFER',width*.075,height*.08,width*.8,extents()*.045,fg),'Eyebrow');
      add(textLayer(editorial?'New perspectives':event?'After hours':'Seasonal sale',width*.075,height*.52,width*.84,extents()*.115,fg),'Headline');
      add(textLayer(editorial?'An independent journal':event?'Date · Time · Venue':'Add your offer details',width*.08,height*.83,width*.82,extents()*.037,fg),'Caption');record();
    },
    async export(){
      const format=q('#format').value;
      c.discardActiveObject();c.renderAll();const project=snap(),canvas=c.toCanvasElement(1);
      const [blob,ext]=await encode(format,canvas,c,project,Number(q('#quality').value)/100);
      save(blob,safeName(project.name)+'.'+ext);notice.textContent='Exported '+format+'.';
    }
  };
  for(const button of host.querySelectorAll('[data-a]'))button.onclick=async()=>{
    if(busy)return;const id=button.dataset.a;button.disabled=true;
    try{if(!['draw','undo','redo'].includes(id))toggleDraw(false);await commands[id]()}catch(err){notice.textContent=err.message}finally{button.disabled=false;sync()}
  };
  for(const name of Object.keys(sizes))q('#preset').append(el('option',{},name));q('#preset').onchange=()=>{[q('#dw').value,q('#dh').value]=sizes[q('#preset').value]};
  q('#brushColor').oninput=e=>c.freeDrawingBrush.color=e.target.value;q('#brushWidth').onchange=e=>c.freeDrawingBrush.width=Math.max(1,+e.target.value);
  q('#bg').oninput=e=>{c.backgroundColor=e.target.value;q('#transparent').checked=false;c.requestRenderAll()};q('#bg').onchange=record;
  q('#transparent').onchange=e=>{c.backgroundColor=e.target.checked?'':q('#bg').value;c.requestRenderAll();record()};
  q('#designName').onchange=record;
  async function addImages(files){try{toggleDraw(false);for(const file of files){const {image}=await picture(file);const obj=new FabricImage(image,{layerName:file.name});const scale=Math.min(width*.85/obj.width,height*.85/obj.height);obj.scale(scale);c.centerObject(obj);add(obj);record()}}catch(err){notice.textContent=err.message}}
  q('#images').onchange=async e=>{await addImages(e.target.files);e.target.value=''};
  const stage=q('.designstage');stage.addEventListener('dragover',e=>e.preventDefault());stage.addEventListener('drop',e=>{e.preventDefault();addImages(e.dataTransfer.files)});
  for(const btn of host.querySelectorAll('[data-jump]'))btn.onclick=()=>q('.'+btn.dataset.jump).scrollIntoView({block:'center'});
  q('#project').onchange=async e=>{try{if(!e.target.files[0])return;await restore(JSON.parse(await e.target.files[0].text()));record();notice.textContent='Project opened.'}catch(err){notice.textContent=err.message}finally{e.target.value=''}};
  q('#psdFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const input=e.target;input.disabled=true;notice.textContent='Reading Photoshop layers…';
    try{
      const {importPsd}=await import('./psd.js');
      const design=await importPsd(file);
      busy=true;
      try{
        c.discardActiveObject();c.clear();psdGroups=design.groups||[];size(design.width,design.height);toggleDraw(false);
        q('#transparent').checked=true;q('#designName').value=file.name.replace(/\.psd$/i,'');
        c.add(...design.objects);c.setActiveObject(design.objects.findLast(obj=>obj.visible)||design.objects.at(-1));c.requestRenderAll();
      }finally{busy=false}
      record();notice.textContent='Imported '+design.objects.length+' editable layers.'+(design.issues.length?' Simplified: '+design.issues.join('; ')+'.':'');
    }catch(err){notice.textContent=err.message}finally{input.disabled=false;input.value=''}
  };
  const formats={'PNG':'Lossless raster with transparency.','JPEG':'Compressed image with a white background.','WebP':'Compressed image with transparency.','SVG':'Vector shapes and type with embedded photos.','PDF':'Single-page document at canvas dimensions.','TIFF':'Uncompressed RGBA for print workflows.','BMP':'Uncompressed 24-bit bitmap with a white background.','Layered PSD':'Editable type, nested folders, layer masks and Photoshop layer styles.','Editable JSON':'Reopen the canvas, editable text, photos, and shapes in dev use.'};
  for(const name of Object.keys(formats))q('#format').append(el('option',{},name));
  q('#savePSD').onclick=()=>{q('#format').value='Layered PSD';q('#format').onchange();a('export').click()};
  q('#format').onchange=()=>{q('.noteformat').textContent=formats[q('#format').value];q('#qualitywrap').hidden=!['JPEG','WebP'].includes(q('#format').value)};q('#format').onchange();
  q('#findLayer').oninput=sync;
  q('#viewZoom').onchange=e=>{zoom=Number(e.target.value);fit()};
  c.on('object:moving',({target})=>{if(snapGrid&&target){target.set({left:Math.round(target.left/20)*20,top:Math.round(target.top/20)*20})}});
  function keys(event){
    if(event.target.closest('input,select,textarea,[contenteditable=true]')||active()?.isEditing||busy)return;
    const mod=event.ctrlKey||event.metaKey,k=event.key.toLowerCase();
    const cmd=mod&&k==='z'?(event.shiftKey?'redo':'undo'):mod&&k==='y'?'redo':mod&&k==='d'?'duplicate':k==='delete'||k==='backspace'?'delete':null;
    if(cmd){event.preventDefault();if(!a(cmd).disabled)a(cmd).click();return}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},dir=directions[event.key],obj=active();
    if(dir&&obj&&!obj.lockMovementX){event.preventDefault();const step=event.shiftKey?10:1;obj.set({left:obj.left+dir[0]*step,top:obj.top+dir[1]*step});obj.setCoords();c.requestRenderAll();record()}
  }
  window.addEventListener('keydown',keys);
  c.on('object:modified',record);c.on('text:editing:exited',record);c.on('path:created',({path})=>{path.layerName='Brush stroke';record()});
  for(const event of ['selection:created','selection:updated','selection:cleared'])c.on(event,()=>{if(!disposed&&!busy)sync()});
  const observer=new ResizeObserver(fit);observer.observe(q('.designstage'));fit();record();
  return ()=>{disposed=true;window.removeEventListener('keydown',keys);observer.disconnect();c.dispose()};
}
