import {stickers} from './stickers.js';
import {selectionTools,resizePanel} from './selection.js';
import {studioGuide} from './guide.js';
import {liveControls,openLive} from './live.js';
import {fonts,loadFace,fontPanel,pageFonts} from './fonts.js';
import {createBook,validatePage} from './book.js';
import {layerInspector} from './layers.js';
import {elementLibrary} from './elements.js';
import {shareDialog,openShare} from './sharing.js';
import {assetBlob,canOpenSmart,convertPhoto,openAsset,updateInstance} from './smart.js';
import {cleanupEditor} from './cleanup.js';
import {samplePalette} from './palette.js';
import {workspace,templates} from './workspace.js';
import {compose,collection} from './layouts.js';
import {Canvas,Textbox,Rect,Ellipse,Triangle,FabricImage,FabricObject,PencilBrush} from 'fabric';
import {el,picture,readData,save,safeName} from './common.js';
import {prepareLooks,layerFinishes} from './finishes.js';
import {inspector,refreshPixels} from './adjust.js';
import {encode} from './formats.js';

const sizes={'Portrait post':[1080,1350],'Square post':[1080,1080],'Presentation':[1920,1080],'Business card':[1050,600],'Desktop wallpaper':[2560,1440],'Story / reel':[1080,1920],'Video thumbnail':[1280,720],'Landscape post':[1200,630],'A4 portrait':[2480,3508]};
const fitSize=n=>Math.max(16,Math.min(4096,Math.round(Number(n)||1080)));
const textLayer=(text,x,y,width,size,color)=>new Textbox(text,{left:x,top:y,width,fontSize:size,fill:color,fontFamily:'Arial',fontWeight:'bold',layerName:text.slice(0,30)});
export async function mount(host,embedded=null){
  host.className='studio photo';
  const session=!embedded&&new URLSearchParams(location.search).has('room')?await openLive(host):undefined;
  if(session===null)return;
  let closeLive;
  const fileLaunch=!embedded && /^#pick-[a-f0-9]{32}$/.test(location.hash);
  const shared=session?.project||(!embedded&&location.hash.startsWith('#studio-')?await openShare(host):undefined);
  if(shared===null)return;
  const show=workspace(host);
  host.inert=true;
  const q=s=>host.querySelector(s),a=k=>q('[data-a="'+k+'"]'),notice=q('.notice'),props=q('#properties');
  let width=1080,height=1080,busy=false,disposed=false,zoom=1;
  let psdGroups=[];
  let cleanupObject,cleanupSource,closeCleanup;
  function refreshCleanup(){
    const obj=active(),source=obj?.smart?null:obj?._originalElement;
    if(cleanupObject===obj&&cleanupSource===source&&q('#cleanupTools').hasChildNodes())return;
    closeCleanup?.();cleanupObject=obj;cleanupSource=source;
    const box=q('#cleanupTools');box.replaceChildren();
    if(obj instanceof FabricImage&&!obj.smart){
      closeCleanup=cleanupEditor(box,obj,()=>{c.requestRenderAll();notice.textContent='Photo updated. Undo is available.';record()});
    }else box.textContent=obj?.smart?'Open the smart object contents to clean up its source.':'Select a photo in the canvas or Layers.';
  }
  async function editContents(obj){
    host.inert=true;
    const child=el('div');
    try{
      const design=await openAsset(obj.smart);
      const instances=c.getObjects().filter(o=>o.smart?.file.id===obj.smart.file.id);
      if(instances.some(o=>!canOpenSmart(o.smart)))throw Error('One instance uses a warp or smart filter. Download its source to edit it externally.');
      let disposeChild;
      function back(){disposeChild?.();child.remove();host.hidden=false;host.inert=false;fit();show('Edit');sync()}
      host.after(child);host.hidden=true;
      disposeChild=await mount(child,{design,name:obj.smart.file.name,back,
        async save(blob,preview){
          const image=new Image();image.src=preview;await image.decode();
          const file={id:obj.smart.file.id,name:obj.smart.file.name.replace(/\.[^.]+$/,'')+'.psd',type:'8BPS',bytes:await readData(blob)};
          for(const instance of instances)updateInstance(instance,file,image);
          c.requestRenderAll();record();back();notice.textContent='Smart object updated.';
        }});
    }catch(error){child.remove();host.hidden=false;host.inert=false;notice.textContent=error.message;fit()}
  }

  const expanded=new Set();
  props.addEventListener('toggle',event=>{const detail=event.target;if(detail.tagName==='DETAILS'&&detail.isConnected){const key=detail.querySelector('summary')?.textContent;if(detail.open)expanded.add(key);else expanded.delete(key)}},true);
  FabricObject.customProperties=[...new Set([...(FabricObject.customProperties||[]),'layerName','studioId','smart','psdFolder','psdGroupKey','psdSource','adjustments','lockMovementX','lockMovementY','lockScalingX','lockScalingY','lockRotation','hasControls'])];
  const c=new Canvas(q('.designstage canvas'),{width,height,backgroundColor:'#ffffff',preserveObjectStacking:true,enableRetinaScaling:false,enablePointerEvents:true,selection:false});
  const selection=selectionTools(host,c);
  c.freeDrawingBrush=new PencilBrush(c);c.freeDrawingBrush.color=q('#brushColor').value;c.freeDrawingBrush.width=12;
  const active=()=>c.getActiveObject(),snap=()=>({version:1,width,height,psdGroups,name:q('#designName').value,canvas:c.toJSON()});
  const book=createBook(host,c,{snapshot:snap,restore,sync,embedded});
  const renderLayers=layerInspector(host,c,obj=>{
    toggleDraw(false);c.setActiveObject(obj);c.requestRenderAll();sync();show('Edit');
  },record);
  shareDialog(host,c,snap,book);
  fontPanel(host,family=>{
    const obj=active();
    if(obj instanceof Textbox){
      obj.set({fontFamily:family,fontWeight:'normal',fontStyle:'normal'});
      obj.setCoords();c.requestRenderAll();record();
      notice.textContent=family+' applied.';
    }else addType('Your headline',.085,{fontFamily:family,fontWeight:'normal'});
  });
  stickers(host,(obj,name)=>{
    toggleDraw(false);
    obj.scaleToWidth(extents()*.3);c.centerObject(obj);add(obj,name);record();
    notice.textContent=name+' added.';
  });
  elementLibrary(host,(name,create)=>{
    toggleDraw(false);
    const shape=create(extents()*.3,q('#elementColor').value);
    c.centerObject(shape);add(shape,name);record();notice.textContent=name+' added. Select Edit to customize it.';
  });
  let typing;
  function captureText(){
    clearTimeout(typing);typing=null;
    if(!busy&&!disposed)book.capture();
  }
  // Preserve focus, the insertion point and IME input while a text field is in use.
  function typingChanged(){
    clearTimeout(typing);
    typing=setTimeout(captureText,350);
  }
  function flushTyping(){if(typing)captureText()}
  function onVisibility(){if(document.hidden)flushTyping()}
  document.addEventListener('visibilitychange',onVisibility,true);
  window.addEventListener('pagehide',flushTyping,true);
  function record(){if(busy||disposed)return;captureText();sync(active())}
  function fit(){
    const outer=q('.designstage');if(!outer||disposed)return;
    const available=Math.max(70,outer.clientWidth-24),high=Math.max(100,outer.clientHeight-24);
    const scale=zoom*Math.min(available/width,high/height);
    c.setDimensions({width:Math.max(1,Math.floor(width*scale))+'px',height:Math.max(1,Math.floor(height*scale))+'px'},{cssOnly:true});
    outer.style.setProperty('--grid-px',String(scale*20)+'px');c.calcOffset();c.requestRenderAll();
  }
  function size(w,h){width=fitSize(w);height=fitSize(h);q('#dw').value=width;q('#dh').value=height;c.setDimensions({width,height});fit()}
  function add(obj,name){obj.layerName=name||obj.layerName||obj.type;c.add(obj);c.setActiveObject(obj);c.requestRenderAll()}
  const extents=()=>Math.min(width,height);
  function toggleDraw(on){c.isDrawingMode=on;c.requestRenderAll();a('draw').setAttribute('aria-pressed',on);a('draw').textContent=on?'Finish drawing':'Draw with brush'}
  const updateLooks=prepareLooks(host);
  const updateFinishes=layerFinishes(host,active,()=>{c.requestRenderAll();record()});
  const strength=q('#strength');
  let previewFrame;
  strength.oninput=()=>{
    strength.previousElementSibling.value=strength.value+'%';
    const obj=active();
    if(!(obj instanceof FabricImage)||obj.smart)return;
    cancelAnimationFrame(previewFrame);
    previewFrame=requestAnimationFrame(()=>{
      if(disposed||obj!==active()||busy)return;
      obj.adjustments={...obj.adjustments,strength:Number(strength.value)};
      refreshPixels(obj);c.requestRenderAll();
    });
  };
  strength.onchange=()=>{
    cancelAnimationFrame(previewFrame);
    applyLook({strength:Number(strength.value)});
  };
  function sync(changed){
    a('undo').disabled=!book.canUndo;
    a('redo').disabled=!book.canRedo;
    q('#artboardInfo').textContent=width+' × '+height+' px · '+c.size()+(c.size()===1?' layer':' layers');
    refreshCleanup();
    const editablePhoto=active() instanceof FabricImage&&!active().smart;
    updateLooks(editablePhoto?active():null);
    updateFinishes(active());
    q('.photo-grades').hidden=!editablePhoto;
    q('.look-source').hidden=editablePhoto;
    q('.look-source').disabled=!c.getObjects().some(o=>o instanceof FabricImage&&!o.smart&&o.visible);
    q('#cleanPhoto').hidden=!editablePhoto;
    q('#lookHint').textContent=editablePhoto?'Previewed on your photo':'Select a photo to see color filters.';
    a('enhance').disabled=!editablePhoto;
    q('#replaceImage').closest('label').hidden=!editablePhoto;
    q('#photoLooks').disabled=!active();
    for(const b of host.querySelectorAll('[data-look]')){b.disabled=!editablePhoto;b.setAttribute('aria-pressed',String(editablePhoto&&(active().adjustments?.look||'Original')===b.dataset.look))}

    for(const cmd of ['duplicate','delete'])a(cmd).disabled=!active();
    renderLayers(changed);
    for(const detail of props.querySelectorAll('details')){const name=detail.querySelector('summary')?.textContent;if(detail.open)expanded.add(name);else expanded.delete(name)}
    props.replaceChildren();const obj=active();if(!obj){props.textContent='Select a layer to edit its properties.';return}
    const pad=el('div',{class:'precision-pad','aria-label':'Move selected layer'});
    for(const [label,icon,dx,dy] of [['Left','←',-1,0],['Up','↑',0,-1],['Down','↓',0,1],['Right','→',1,0]]){
      const nudge=el('button',{title:'Move '+label.toLowerCase()+' one pixel','aria-label':'Nudge '+label.toLowerCase()},icon);
      nudge.disabled=!!obj.lockMovementX;
      nudge.onclick=()=>{
        obj.set({left:obj.left+dx,top:obj.top+dy});obj.setCoords();c.requestRenderAll();record();
        q('[aria-label="Nudge '+label.toLowerCase()+'"]').focus({preventScroll:true});
      };
      pad.append(nudge);
    }
    props.append(pad);
    resizePanel(props,obj,c,record);
    function control(title,type,value,apply,extra={}){
      const label=el('label',{},title),input=el(type==='select'?'select':type==='textarea'?'textarea':'input',{'aria-label':title});
      if(type==='select'){input.append(...extra.choices.map(x=>el('option',{},x)))}else if(type!=='textarea'){input.type=type;for(const [k,v] of Object.entries(extra))input.setAttribute(k,v)}
      if(type==='range'){
        const out=el('output',{},String(value));label.append(out);
        input.oninput=()=>{out.value=input.value};
      }
      input.value=value;
      if(type==='textarea')input.oninput=()=>{
        apply(input.value);obj.setCoords();c.requestRenderAll();typingChanged();
      };
      if(title==='Font')for(const opt of input.options)opt.style.fontFamily='"'+opt.value+'"';
      input.onchange=async()=>{if(title==='Font'){await loadFace(input.value);if(active()!==obj)return}apply(type==='number'||type==='range'?Number(input.value):input.value);obj.setCoords();c.requestRenderAll();record()};label.append(input);props.append(label);
    }
    if(obj instanceof FabricImage){
      const box=el('div',{class:'smart-tools'});props.append(box);
      if(obj.smart){
        const edit=el('button',{},'Edit smart object contents');edit.disabled=!canOpenSmart(obj.smart);edit.onclick=()=>editContents(obj);
        const download=el('button',{},'Download embedded file');download.onclick=()=>save(assetBlob(obj.smart.file),obj.smart.file.name);
        box.append(el('strong',{},'Smart object'),edit,download);
        if(edit.disabled)box.append(el('p',{},'This embedded format or transform supports source download.'));
      }else{
        const convert=el('button',{},'Convert to smart object');convert.onclick=()=>{
          try{convertPhoto(obj);record();notice.textContent='Smart object created.'}catch(error){notice.textContent=error.message}
        };box.append(convert);
      }
    }
    control('Layer name','text',obj.layerName||obj.type,v=>obj.layerName=v);
    control('Layer folder','text',obj.psdFolder||'',v=>{obj.psdFolder=v.split('/').map(part=>part.trim()).filter(Boolean).join(' / ');obj.psdGroupKey=null});
    if(obj instanceof Textbox){
      control('Text content','textarea',obj.text,v=>obj.set('text',v));
      control('Font','select',obj.fontFamily,v=>obj.set('fontFamily',v),{choices:fonts});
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
    if(obj instanceof FabricImage&&!obj.smart){
      action('Fill canvas',()=>{
        const scale=Math.max(width/obj.width,height/obj.height);
        obj.set({scaleX:scale,scaleY:scale,angle:0,skewX:0,skewY:0});c.centerObject(obj);
      });
      action('Reset crop',()=>{
        const source=obj._originalElement,center=obj.getCenterPoint();
        obj.set({cropX:0,cropY:0,width:source.naturalWidth||source.width,height:source.naturalHeight||source.height});
        obj.setPositionByOrigin(center,'center','center');
      });
      for(const prop of ['Brightness','Contrast','Saturation','Blur']){
        const key=prop.toLowerCase();control(prop,'range',obj.adjustments?.[key]||0,v=>{
          obj.adjustments={...obj.adjustments,[key]:v};refreshPixels(obj);
        },{min:prop==='Blur'?0:-100,max:100});
      }
      const presets=el('div',{class:'row'});props.append(el('h3',{},'Center crop'),presets);
      for(const [name,ratio] of [['Square',1],['Portrait',4/5],['Widescreen',16/9]]){
        const crop=el('button',{},name);presets.append(crop);
        crop.onclick=()=>{const w=Math.min(obj.width,obj.height*ratio),h=w/ratio;
          obj.set({cropX:obj.cropX+(obj.width-w)/2,cropY:obj.cropY+(obj.height-h)/2,width:w,height:h});
          obj.setCoords();c.requestRenderAll();record()};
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
    // Put frequently used controls above project metadata on smaller screens.
    for(const label of ['Layer name','Layer folder'])props.append(props.querySelector('[aria-label="'+label+'"]').parentElement);
    const smart=props.querySelector('.smart-tools');
    if(smart&&!obj.smart)props.append(smart);
    for(const detail of props.querySelectorAll('details'))detail.open=expanded.has(detail.querySelector('summary').textContent);
  }
  async function restore(project){
    validatePage(project);await pageFonts(project);
    busy=true;try{c.discardActiveObject();await c.loadFromJSON(project.canvas);
      for(const obj of c.getObjects())if(obj instanceof FabricImage&&obj.adjustments&&!obj.filters.length)refreshPixels(obj);
      psdGroups=project.psdGroups||[];size(project.width,project.height);q('#designName').value=String(project.name||'Untitled design');q('#transparent').checked=!c.backgroundColor;if(/^#[a-f0-9]{6}$/i.test(c.backgroundColor))q('#bg').value=c.backgroundColor;toggleDraw(false);c.requestRenderAll()}finally{busy=false;sync()}
  }
  let snapGrid=false;
  function applyLook(look){
    const obj=active();if(!(obj instanceof FabricImage)||obj.smart)return;
    obj.adjustments={...obj.adjustments,...look};refreshPixels(obj);c.requestRenderAll();record();
  }
  q('.look-source').onclick=()=>{
    const photo=c.getObjects().findLast(o=>o instanceof FabricImage&&!o.smart&&o.visible);
    if(photo){c.setActiveObject(photo);c.requestRenderAll()}
  };
  for(const b of host.querySelectorAll('[data-look]'))b.onclick=()=>applyLook({look:b.dataset.look,strength:100});
  function addType(name,fraction,style){
    const obj=textLayer(name,width*.1,height*.18,width*.8,extents()*fraction,'#242b29');
    obj.set(style);add(obj,name);record();show('Edit');
  }
  function useColor(value){
    const target=q('#colorTarget').value,obj=active();
    if(target==='Canvas background'){
      c.backgroundColor=value;q('#bg').value=value;q('#transparent').checked=false;
    }else if(target==='Brush'){
      c.freeDrawingBrush.color=value;q('#brushColor').value=value;
    }else{
      if(!obj||obj instanceof FabricImage){notice.textContent='Select a text, shape or brush layer first.';return}
      obj.set(obj.type==='path'?'stroke':'fill',value);
    }
    c.requestRenderAll();record();notice.textContent='Applied '+value+' to '+target.toLowerCase()+'.';
  }
  function swatches(colors){
    q('.swatches').replaceChildren(...colors.map(color=>{
      const b=el('button',{'aria-label':'Apply '+color,title:color});b.style.background=color;
      b.onclick=()=>{q('#studioColor').value=color;useColor(color)};return b;
    }));
  }
  swatches(['#212529','#f6f0e5','#f8d346','#de845f','#6f8796','#254e51']);
  const commands={
    useColor(){useColor(q('#studioColor').value)},
    sample(){c.renderAll();const colors=samplePalette(c.lowerCanvasEl);if(colors.length){swatches(colors);notice.textContent='Choose a sampled color to apply it.'}else notice.textContent='Add visible artwork to sample its colors.'},
    blank(){book.reset();c.clear();psdGroups=[];c.backgroundColor='#ffffff';q('#transparent').checked=false;q('#bg').value='#ffffff';q('#designName').value='Untitled design';size(1080,1080);record()},
    enhance(){applyLook({contrast:12,saturation:10,vibrance:8,sharpen:12})},
    display(){addType('Display title',.14,{fontFamily:'Georgia',fontWeight:'normal'})},
    subtitle(){addType('Subtitle',.065,{fontWeight:'normal'})},
    caption(){addType('CAPTION',.032,{charSpacing:150})},
    quote(){addType('Pull quote',.09,{fontFamily:'Georgia',fontStyle:'italic',fontWeight:'normal'})},
    grid(){a('grid').setAttribute('aria-pressed',q('.designstage').classList.toggle('grid-on'))},
    snap(){snapGrid=!snapGrid;a('snap').setAttribute('aria-pressed',snapGrid)},
    async qr(){
      const value=q('#qrContent').value.trim();
      if(!value)throw Error('Enter a link or some text for the QR code.');
      const qr=(await import('qrcode')).default;
      const src=await qr.toDataURL(value,{width:1024,margin:4,errorCorrectionLevel:'M'});
      const image=await FabricImage.fromURL(src);
      image.scaleToWidth(extents()*.32);
      c.centerObject(image);add(image,'QR code');record();show('Edit');
    },
    async flatten(){
      if(!c.getObjects().length)return;
      c.discardActiveObject();c.renderAll();
      const image=await FabricImage.fromURL(c.toDataURL({format:'png'}));
      c.clear();psdGroups=[];c.backgroundColor='';q('#transparent').checked=true;add(image,'Flattened artwork');record();
    },
    resize(){size(q('#dw').value,q('#dh').value);record()},
    text(){toggleDraw(false);add(textLayer('Your text',width*.12,height*.15,width*.68,extents()*.09,'#172323'));record();show('Edit')},
    draw(){toggleDraw(!c.isDrawingMode)},
    delete(){if(active()){c.remove(active());c.discardActiveObject();c.requestRenderAll();record()}},
    async duplicate(){if(active()){const copy=await active().clone();copy.set({studioId:crypto.randomUUID(),left:copy.left+16,top:copy.top+16});add(copy,(copy.layerName||copy.type)+' copy');record()}},
    async undo(){host.inert=true;try{await book.undo()}finally{host.inert=false}},
    async redo(){host.inert=true;try{await book.redo()}finally{host.inert=false}},
    async template(choice,mode='replace'){
      const index=templates.indexOf(choice),insert=mode==='new';
      if(insert&&(embedded||book.count>=50))throw Error('Add a template to this page instead. The project cannot accept more pages.');
      const items=await compose(index,width,height);
      const selected=items.find(obj=>obj.layerName===collection[index][2])||items.at(-1);
      busy=true;
      try{
        c.discardActiveObject();
        if(mode!=='overlay'){
          c.clear();psdGroups=[];c.backgroundColor='#ffffff';q('#transparent').checked=false;q('#bg').value='#ffffff';
        }
        if(!insert && book.count<=1 && (templates.includes(q('#designName').value)||q('#designName').value==='Untitled design'))q('#designName').value=choice;
        c.add(...items);c.setActiveObject(selected);c.requestRenderAll();
      }finally{busy=false}
      book.capture(insert);sync(selected);
    },
    async export(){
      const format=q('#format').value;
      c.discardActiveObject();c.renderAll();const project=format==='Editable JSON'?book.documentData():snap(),canvas=c.toCanvasElement(1);
      const [blob,ext]=await encode(format,canvas,c,project,Number(q('#quality').value)/100);
      save(blob,safeName(project.name)+'.'+ext);notice.textContent='Exported '+format+'.';
    }
  };
  for(const b of host.querySelectorAll('[data-template]'))b.onclick=async()=>{
    if(busy)return;host.inert=true;
    try{toggleDraw(false);await commands.template(templates[Number(b.dataset.template)],q('#templateMode').value);
      notice.textContent='Template applied. Undo to go back.';}
    catch(err){notice.textContent=err.message}finally{host.inert=false;b.focus({preventScroll:true})}
  };
  for(const button of host.querySelectorAll('[data-a]'))button.onclick=async()=>{
    if(busy)return;const id=button.dataset.a;button.disabled=true;
    try{if(!['draw','undo','redo'].includes(id))toggleDraw(false);await commands[id]()}catch(err){notice.textContent=err.message}finally{button.disabled=false;sync()}
  };
  for(const name of Object.keys(sizes))q('#preset').append(el('option',{},name));q('#preset').onchange=()=>{[q('#dw').value,q('#dh').value]=sizes[q('#preset').value]};
  q('#brushColor').oninput=e=>c.freeDrawingBrush.color=e.target.value;q('#brushWidth').onchange=e=>c.freeDrawingBrush.width=Math.max(1,+e.target.value);
  q('#bg').oninput=e=>{c.backgroundColor=e.target.value;q('#transparent').checked=false;c.requestRenderAll()};q('#bg').onchange=record;
  q('#transparent').onchange=e=>{c.backgroundColor=e.target.checked?'':q('#bg').value;c.requestRenderAll();record()};
  q('#designName').oninput=typingChanged;
  q('#designName').onchange=record;
  async function addImages(files,openDesign=false){
    try{
      toggleDraw(false);
      for(const file of files){
        const {image}=await picture(file);
        const obj=new FabricImage(image,{layerName:file.name});
        if(openDesign && !c.size()){
          // Start a design at the image's aspect ratio within the canvas limits.
          const scale=Math.min(1,4096/Math.max(obj.width,obj.height));
          size(obj.width*scale,obj.height*scale);
          q('#designName').value=file.name.replace(/\.[^.]+$/,'')||'Untitled design';
          c.backgroundColor='';
          q('#transparent').checked=true;
          obj.scale(scale);
        }else{
          obj.scale(Math.min(width*.85/obj.width,height*.85/obj.height));
        }
        openDesign=false;
        c.centerObject(obj);
        add(obj);
        record();
        show('Edit');
      }
    }catch(err){notice.textContent=err.message}
  }
  q('#replaceImage').onchange=async event=>{
    const input=event.target,file=input.files[0],obj=active();
    if(!file||!(obj instanceof FabricImage))return;
    host.inert=true;
    try{
      const {image}=await picture(file);
      const tile=el('canvas');
      tile.width=Math.min(4096,Math.max(1,Math.round(obj.width)));
      tile.height=Math.min(4096,Math.max(1,Math.round(obj.height)));
      const scale=Math.max(tile.width/image.width,tile.height/image.height);
      tile.getContext('2d').drawImage(image,(tile.width-image.width*scale)/2,(tile.height-image.height*scale)/2,image.width*scale,image.height*scale);
      const replacement=new Image();replacement.src=tile.toDataURL();await replacement.decode();
      const bounds={width:obj.width,height:obj.height},sx=obj.scaleX,sy=obj.scaleY;
      obj.setElement(replacement);
      obj.set({width:tile.width,height:tile.height,cropX:0,cropY:0,scaleX:sx*bounds.width/tile.width,scaleY:sy*bounds.height/tile.height});
      obj.applyFilters();obj.setCoords();c.requestRenderAll();record();notice.textContent='Photo replaced.';
    }catch(err){notice.textContent=err.message}finally{input.value='';host.inert=false}
  };
  function paste(event){
    if(host.hidden||host.inert||busy||active()?.isEditing||document.querySelector('dialog[open]')||event.target.closest('input,textarea,[contenteditable=true]'))return;
    const photos=Array.from(event.clipboardData?.files||[]).filter(file=>file.type.startsWith('image/'));
    if(photos.length){event.preventDefault();addImages(photos)}
  }
  window.addEventListener('paste',paste);
  q('#images').onchange=async e=>{
    const input=e.target;
    const openDesign=fileLaunch && input.dataset.openDesign==='true';
    delete input.dataset.openDesign;
    await addImages(Array.from(input.files),openDesign);
    input.value='';
  };
  const stage=q('.designstage');stage.addEventListener('dragover',e=>e.preventDefault());stage.addEventListener('drop',e=>{e.preventDefault();addImages(e.dataTransfer.files)});
  q('#project').onchange=async e=>{try{if(!e.target.files[0])return;host.inert=true;await book.open(JSON.parse(await e.target.files[0].text()));notice.textContent='Project opened.'}catch(err){notice.textContent=err.message}finally{host.inert=false;e.target.value=''}};
  q('#psdFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const input=e.target;input.disabled=true;notice.textContent='Reading Photoshop layers…';
    try{
      const {importPsd}=await import('./psd.js');
      const design=await importPsd(file);
      busy=true;
      try{
        book.reset();c.discardActiveObject();c.clear();psdGroups=design.groups||[];size(design.width,design.height);toggleDraw(false);
        q('#transparent').checked=true;q('#designName').value=file.name.replace(/\.psd$/i,'');
        c.add(...design.objects);c.setActiveObject(design.objects.findLast(obj=>obj.visible)||design.objects.at(-1));c.requestRenderAll();
      }finally{busy=false}
      record();show('Layers');notice.textContent='Imported '+design.objects.length+' editable layers.'+(design.issues.length?' Simplified: '+design.issues.join('; ')+'.':'');
    }catch(err){notice.textContent=err.message}finally{input.disabled=false;input.value=''}
  };
  const formats={'PNG':'Lossless raster with transparency.','JPEG':'Compressed image with a white background.','WebP':'Compressed image with transparency.','SVG':'Vector shapes and type with embedded photos.','PDF':'Single-page document at canvas dimensions.','TIFF':'Uncompressed RGBA for print workflows.','BMP':'Uncompressed 24-bit bitmap with a white background.','Layered PSD':'Editable type, nested folders, layer masks and Photoshop layer styles.','Editable JSON':'Reopen the canvas, editable text, photos, and shapes in MT HUB.'};
  for(const name of Object.keys(formats))q('#format').append(el('option',{},name));
  q('#savePSD').onclick=()=>{q('#format').value='Layered PSD';q('#format').onchange();a('export').click()};
  q('#format').onchange=()=>{q('.noteformat').textContent=formats[q('#format').value];q('#qualitywrap').hidden=!['JPEG','WebP'].includes(q('#format').value)};q('#format').onchange();

  q('#viewZoom').onchange=e=>{zoom=Number(e.target.value);fit()};
  c.on('object:moving',event=>{
    const {target,e}=event;
    if(snapGrid&&target&&!e.altKey)target.set({left:Math.round(target.left/20)*20,top:Math.round(target.top/20)*20});
    selection.align(event,snapGrid);
  });
  function keys(event){
    if(host.hidden||host.inert||document.querySelector("dialog[open]")||event.target.closest('input,select,textarea,[contenteditable=true]')||active()?.isEditing||busy)return;
    const mod=event.ctrlKey||event.metaKey,k=event.key.toLowerCase();
    if(mod&&k==='s'&&!embedded){event.preventDefault();book.save();return}
    const cmd=mod&&k==='z'?(event.shiftKey?'redo':'undo'):mod&&k==='y'?'redo':mod&&k==='d'?'duplicate':k==='delete'||k==='backspace'?'delete':null;
    if(cmd){event.preventDefault();if(!a(cmd).disabled)a(cmd).click();return}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},dir=directions[event.key],obj=active();
    if(dir&&obj&&!obj.lockMovementX){event.preventDefault();const step=event.shiftKey?10:1;obj.set({left:obj.left+dir[0]*step,top:obj.top+dir[1]*step});obj.setCoords();c.requestRenderAll();record()}
  }
  window.addEventListener('keydown',keys);
  c.on('object:added',({target})=>{
    if(!target)return;
    if(!target.studioId)target.studioId=crypto.randomUUID();
  });
  c.on('text:changed',typingChanged);
  c.on('object:modified',record);c.on('text:editing:exited',record);c.on('path:created',({path})=>{path.layerName='Brush stroke';record()});
  for(const event of ['selection:created','selection:updated','selection:cleared'])c.on(event,()=>{if(!disposed&&!busy)sync()});
  const observer=new ResizeObserver(fit);observer.observe(q('.designstage'));size(1080,1350);
  try{
    if(embedded){
      q('#templateMode [value=new]').remove();
      const {design}=embedded;
      q('#designName').value=embedded.name;psdGroups=design.groups;
      c.backgroundColor='';q('#transparent').checked=true;size(design.width,design.height);
      c.add(...design.objects);
      if(design.objects.length)c.setActiveObject(design.objects.at(-1));
      const bar=el('div',{class:'contents-bar'}),apply=el('button',{},'Save contents'),cancel=el('button',{},'Cancel contents');
      bar.append(el('strong',{},'Editing embedded contents'),apply,cancel);host.prepend(bar);
      apply.onclick=async()=>{
        host.inert=true;
        try{
          c.discardActiveObject();c.renderAll();const composite=c.toCanvasElement();
          const [blob]=await encode('Layered PSD',composite,c,snap(),1);
          await embedded.save(blob,composite.toDataURL());
        }catch(error){notice.textContent=error.message;host.inert=false}
      };
      cancel.onclick=embedded.back;c.requestRenderAll();record();show('Layers');
    }else if(shared){
      await book.open(shared,true);
      const top=c.getObjects().findLast(obj=>obj.visible);
      if(top)c.setActiveObject(top);
      show('Edit');notice.textContent=session?'Live editing is on.':'Editing a separate copy. The original stays unchanged.';
    }else if(fileLaunch){
      commands.blank();
      q('#images').dataset.openDesign='true';
    }else if(new URLSearchParams(location.search).get('template')==='ascent'){
      q('#designName').value='Ascent cover';
      await commands.template('Ascent cover');
    }else await commands.template('Alpine journal');
  }catch(err){notice.textContent=err.message;q('#designName').value='Untitled design';record()}
  host.inert=false;
  if(!embedded)closeLive=liveControls(host,c,book,session);
  const closeGuide=embedded?null:studioGuide(host,show);
  return ()=>{
    closeGuide?.();
    flushTyping();document.removeEventListener('visibilitychange',onVisibility,true);window.removeEventListener('pagehide',flushTyping,true);
    disposed=true;closeLive?.();book.dispose();show.dispose();window.removeEventListener('paste',paste);closeCleanup?.();window.removeEventListener('keydown',keys);observer.disconnect();c.dispose();
  };
}
