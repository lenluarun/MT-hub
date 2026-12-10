import {attachSmart} from './smart.js';
import {Color, Rect, StaticCanvas, Textbox, util} from 'fabric';

const px=value=>({units:'Pixels',value});
const rgb=value=>{const [r,g,b]=new Color(typeof value==='string'?value:'#000000').getSource();return {r,g,b}};
function typeStyle(style){
  return {font:{name:style.fontFamily||'Arial'},fontSize:style.fontSize||24,
    fauxBold:style.fontWeight==='bold'||Number(style.fontWeight)>=600,fauxItalic:style.fontStyle==='italic',
    underline:!!style.underline,strikethrough:!!style.linethrough,tracking:style.charSpacing||0,fillColor:rgb(style.fill),
    autoLeading:false,leading:(style.fontSize||24)*(style.lineHeight||1.16)};
}
function typeRecord(obj){
  const [a,b,c,d,cx,cy]=obj.calcTransformMatrix(),w=obj.width,h=obj.height;
  const transform=[a,b,c,d,cx-a*w/2-c*h/2,cy-b*w/2-d*h/2];
  const style=typeStyle(obj),record={text:obj.text,style,transform,shapeType:'box',boxBounds:[0,0,w,h+obj.fontSize*.3],
    left:0,top:0,right:w,bottom:h,paragraphStyle:{justification:obj.textAlign.startsWith('justify')?'justify-left':obj.textAlign}};
  if(Object.keys(obj.styles||{}).length){
    const runs=[];let index=0,lastKey;
    for(const char of obj.graphemeSplit(obj.text)){
      const run=typeStyle({...style,fontFamily:obj.fontFamily,fontWeight:obj.fontWeight,fontStyle:obj.fontStyle,fill:obj.fill,lineHeight:obj.lineHeight,...obj.getSelectionStyles(index,index+1,true)[0]});
      const key=JSON.stringify(run);
      if(lastKey===key)runs.at(-1).length+=char.length;else runs.push({length:char.length,style:run});
      lastKey=key;index++;
    }
    record.styleRuns=runs;
  }
  return record;
}
function effectsFor(obj){
  const effects=structuredClone(obj.psdSource?.effects||{});
  if(obj.shadow){
    const s=obj.shadow,x=s.offsetX||0,y=s.offsetY||0;
    if(JSON.stringify(s.toObject())!==obj.psdSource?.initialShadow){
      effects.dropShadow=[{enabled:true,present:true,showInDialog:true,useGlobalLight:false,blendMode:'multiply',color:rgb(s.color),opacity:new Color(s.color).getAlpha(),
        size:px(s.blur||0),distance:px(Math.hypot(x,y)),angle:Math.atan2(y,-x)*180/Math.PI},...(effects.dropShadow||[]).slice(1)];
    }
  }else if(obj.psdSource?.initialShadow)effects.dropShadow=effects.dropShadow?.slice(1);
  if(obj.stroke&&obj.strokeWidth>0&&obj.type!=='path'){
    if(obj.stroke!==obj.psdSource?.initialStroke||obj.strokeWidth!==obj.psdSource?.initialWidth)
      effects.stroke=[{enabled:true,present:true,position:'center',fillType:'color',blendMode:'normal',opacity:1,size:px(obj.strokeWidth),color:rgb(obj.stroke)},...(effects.stroke||[]).slice(1)];
  }else if(obj.psdSource?.initialStroke)effects.stroke=effects.stroke?.slice(1);
  for(const key of Object.keys(effects))if(Array.isArray(effects[key])&&!effects[key].length)delete effects[key];
  return Object.keys(effects).length?effects:undefined;
}
async function reviveMask(mask){
  if(!mask)return undefined;
  const {png,...fields}=mask;if(!png)return fields;
  const img=new Image();img.src=png;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d').drawImage(img,0,0);
  return {...fields,canvas};
}
async function generatedMask(obj,surface){
  const clip=await obj.clipPath.clone();
  if(!clip.absolutePositioned)util.applyTransformToObject(clip,util.multiplyTransformMatrices(obj.calcTransformMatrix(),clip.calcOwnMatrix()));
  surface.add(clip);const alpha=surface.toCanvasElement();surface.remove(clip);
  const ctx=alpha.getContext('2d');ctx.globalCompositeOperation='source-in';ctx.fillStyle=obj.clipPath.inverted?'black':'white';ctx.fillRect(0,0,alpha.width,alpha.height);
  ctx.globalCompositeOperation='destination-over';ctx.fillStyle=obj.clipPath.inverted?'white':'black';ctx.fillRect(0,0,alpha.width,alpha.height);
  return {canvas:alpha,left:0,top:0,right:alpha.width,bottom:alpha.height,defaultColor:obj.clipPath.inverted?255:0};
}
export async function editablePsd(canvas,design,project){
  const {writePsd}=(await import('ag-psd')).default,w=canvas.width,h=canvas.height,children=[],folders=new Map(),files=new Map();
  const surface=new StaticCanvas(null,{width:w,height:h,enableRetinaScaling:false,renderOnAddRemove:false});
  const specs=new Map((project.psdGroups||[]).map(g=>[g.key,g]));
  async function folder(key,path){
    if(!key&&!path)return children;
    const id=key||'path:'+path;
    if(folders.has(id))return folders.get(id);
    const spec=specs.get(key),parts=(path||'').split(' / '),name=spec?.name||parts.pop(),parent=spec?await folder(spec.parent,''):await folder(null,parts.join(' / '));
    const group={...spec?.fields,name,children:[]};
    if(spec?.mask)group.mask=await reviveMask(spec.mask);
    folders.set(id,group.children);parent.push(group);return group.children;
  }
  try{
    if(design.backgroundColor){surface.backgroundColor=design.backgroundColor;children.push({name:'Background',canvas:surface.toCanvasElement()});surface.backgroundColor=''}
    for(const obj of design.getObjects()){
      const orig=obj.psdSource||{},target=await folder(obj.psdGroupKey,obj.psdFolder);
      const copy=await obj.clone();copy.set({visible:true,opacity:1,globalCompositeOperation:'source-over',clipPath:undefined,shadow:null});
      if(obj.type!=='path')copy.set('stroke',null);
      surface.add(copy);const pixels=surface.toCanvasElement();surface.remove(copy);
      const blend=obj.globalCompositeOperation;
      const hidden=obj.visible===orig.initialVisible?orig.hidden:!obj.visible;
      const opacity=obj.opacity===orig.initialOpacity?orig.opacity:Math.min(1,obj.opacity/(orig.parentOpacity||1));
      const layer={name:obj.layerName||obj.type,canvas:pixels,opacity:opacity??obj.opacity,hidden:!!hidden,
        blendMode:blend===orig.initialBlend?orig.blendMode:blend==='source-over'?'normal':blend.replaceAll('-',' '),
        effects:effectsFor(obj),adjustment:orig.adjustment,text:obj instanceof Textbox?typeRecord(obj):orig.text};
      if(orig.mask&&JSON.stringify(obj.clipPath?.toObject())===orig.initialClip&&JSON.stringify(obj.calcTransformMatrix())===orig.matrix)
        layer.mask=await reviveMask(orig.mask);
      else if(obj.clipPath)layer.mask=await generatedMask(obj,surface);
      if(orig.vectorMask)layer.vectorMask=orig.vectorMask;
      if(orig.clipping)layer.clipping=true;
      if(obj.smart)await attachSmart(layer,obj,files);
      target.push(layer);
    }
    for(const group of specs.values())await folder(group.key,'');
    return new Blob([writePsd({width:w,height:h,canvas,children,linkedFiles:[...files.values()]},{trimImageData:true,invalidateTextLayers:true})],{type:'image/vnd.adobe.photoshop'});
  }finally{await surface.dispose()}
}
