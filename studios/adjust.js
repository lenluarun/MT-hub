import {filters,Gradient,Shadow,Ellipse,Rect,Textbox,FabricImage} from 'fabric';
import {el} from './common.js';
import {retouchPanel} from './retouch.js';

const looks={Original:null,Monochrome:'Grayscale',Sepia:'Sepia',Negative:'Invert',Vintage:'Vintage',Kodachrome:'Kodachrome',Technicolor:'Technicolor',Polaroid:'Polaroid',Brownie:'Brownie'};
export const blendModes=['source-over','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'];
export function refreshPixels(obj){
  const a=obj.adjustments||{},chain=[];
  for(const name of ['Brightness','Contrast','Saturation','Vibrance','Blur']){
    const key=name.toLowerCase();if(a[key])chain.push(new filters[name]({[key]:a[key]/100}));
  }
  if(a.hue)chain.push(new filters.HueRotation({rotation:a.hue/180}));
  if(a.gamma&&a.gamma!==1)chain.push(new filters.Gamma({gamma:[a.gamma,a.gamma,a.gamma]}));
  if(a.pixelate>1)chain.push(new filters.Pixelate({blocksize:a.pixelate}));
  if(a.sharpen){const n=a.sharpen/100;chain.push(new filters.Convolute({matrix:[0,-n,0,-n,1+4*n,-n,0,-n,0]}))}
  const filter=looks[a.look];if(filter)chain.push(new filters[filter]());
  obj.filters=chain;obj.applyFilters();
}
export function inspector(parent,obj,canvas,commit){
  function section(name){const d=el('details');d.append(el('summary',{},name));parent.append(d);return d}
  function field(container,title,type,value,apply,opts={}){
    const lab=el('label',{},title),input=el(Array.isArray(opts)?'select':'input',{'aria-label':title});
    if(Array.isArray(opts))input.append(...opts.map(x=>el('option',{},x)));
    else{input.type=type;for(const [key,val] of Object.entries(opts))input.setAttribute(key,val)}
    input.value=value;input.onchange=()=>{apply(['number','range'].includes(type)?+input.value:input.value);commit()};lab.append(input);container.append(lab);
  }
  function action(container,name,fn){const b=el('button',{},name);b.onclick=()=>{fn();commit()};container.append(b)}
  const transform=section('Position, alignment & blending');
  for(const [key,label] of [['left','X position'],['top','Y position'],['skewX','Horizontal skew'],['skewY','Vertical skew']])field(transform,label,'number',Math.round(obj[key]),v=>obj.set(key,v));
  for(const [key,label] of [['scaleX','Horizontal scale (%)'],['scaleY','Vertical scale (%)']])field(transform,label,'number',Math.round(obj[key]*100),v=>obj.set(key,Math.max(.01,v/100)),{min:1,max:2000});
  field(transform,'Blend mode','select',obj.globalCompositeOperation,v=>obj.set('globalCompositeOperation',v),blendModes);
  const row=el('div',{class:'row'});transform.append(row);
  for(const side of ['Left','Right','Top','Bottom'])action(row,'Align '+side.toLowerCase(),()=>{
    const b=obj.getBoundingRect(),dx=side==='Left'?-b.left:side==='Right'?canvas.width-b.left-b.width:0,dy=side==='Top'?-b.top:side==='Bottom'?canvas.height-b.top-b.height:0;
    obj.set({left:obj.left+dx,top:obj.top+dy});
  });
  action(row,obj.lockMovementX?'Unlock transform':'Lock transform',()=>{const lock=!obj.lockMovementX;obj.set({lockMovementX:lock,lockMovementY:lock,lockScalingX:lock,lockScalingY:lock,lockRotation:lock,hasControls:!lock})});
  const style=section('Outline, shadow & mask');
  field(style,'Outline color','color',obj.stroke||'#202020',v=>obj.set({stroke:v,strokeWidth:obj.strokeWidth||2}));
  field(style,'Outline width','number',obj.stroke?obj.strokeWidth:0,v=>obj.set({stroke:obj.stroke||'#202020',strokeWidth:Math.max(0,v)}),{min:0,max:100});
  const shadow=(k,v)=>obj.set('shadow',new Shadow({color:'#333333',blur:12,offsetX:6,offsetY:6,...obj.shadow,[k]:v}));
  field(style,'Shadow color','color',obj.shadow?.color||'#333333',v=>shadow('color',v));
  for(const [key,label] of [['blur','Shadow blur'],['offsetX','Shadow X offset'],['offsetY','Shadow Y offset']])field(style,label,'number',obj.shadow?.[key]||0,v=>shadow(key,v));
  action(style,'Clear shadow',()=>obj.set('shadow',null));
  field(style,'Layer mask','select',obj.clipPath instanceof Ellipse?'Ellipse':obj.clipPath?'Rounded rectangle':'None',v=>{
    const common={originX:'center',originY:'center'};
    obj.set('clipPath',v==='None'?undefined:v==='Ellipse'?new Ellipse({...common,rx:obj.width/2,ry:obj.height/2}):new Rect({...common,width:obj.width,height:obj.height,rx:obj.width*.18,ry:obj.height*.18}));
  },['None','Ellipse','Rounded rectangle']);
  if(obj instanceof Textbox){
    const type=section('Advanced typography');field(type,'Letter spacing','number',obj.charSpacing,v=>obj.set('charSpacing',v));field(type,'Line height','number',obj.lineHeight,v=>obj.set('lineHeight',Math.max(.2,v)),{step:.05,min:.2});
    action(type,'Toggle underline',()=>obj.set('underline',!obj.underline));action(type,'Toggle strikethrough',()=>obj.set('linethrough',!obj.linethrough));
  }
  if(obj instanceof FabricImage&&!obj.smart){
    const tone=section('Color grading & retouching'),a=obj.adjustments||{};
    const adjust=(k,v)=>{obj.adjustments={...obj.adjustments,[k]:v};refreshPixels(obj)};
    field(tone,'Color preset','select',a.look||'Original',v=>adjust('look',v),Object.keys(looks));
    for(const [key,title,min,max,step,start] of [['vibrance','Vibrance',-100,100,1,0],['hue','Hue shift',-180,180,1,0],['gamma','Midtone gamma',.2,3,.05,1],['sharpen','Sharpen',0,100,1,0],['pixelate','Pixel size',1,64,1,1]])field(tone,title,'range',a[key]??start,v=>adjust(key,v),{min,max,step});
    action(tone,'Reset adjustments',()=>{obj.adjustments={};refreshPixels(obj)});retouchPanel(tone,obj,commit);
  }else if(!(obj instanceof FabricImage)&&obj.type!=='path'){
    const grad=section('Gradient fill'),colors=obj.fill?.colorStops||[];
    const inputs=[0,1].map((i)=>{const label=el('label',{},i?'End color':'Start color'),input=el('input',{type:'color'});input.value=colors[i]?.color||(i?'#f2ce36':'#265e75');label.append(input);grad.append(label);return input});
    const angle=el('select',{'aria-label':'Gradient direction'});angle.append(...['Horizontal','Vertical','Diagonal'].map(v=>el('option',{},v)));grad.append(angle);
    action(grad,'Apply gradient',()=>obj.set('fill',new Gradient({type:'linear',gradientUnits:'percentage',coords:{x1:0,y1:0,x2:angle.value==='Vertical'?0:1,y2:angle.value==='Horizontal'?0:1},colorStops:inputs.map((input,i)=>({offset:i,color:input.value}))})));
  }
}
