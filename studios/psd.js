import {packSmart} from './smart.js';
import {FabricImage, Rect, Textbox, Shadow, util} from 'fabric';
import {readData,toBlob} from './common.js';
import {blendModes} from './adjust.js';

function rasterCanvas(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
}

function packMask(mask){
  if(!mask)return undefined;
  const {canvas,imageData,...fields}=mask;
  return {...fields,png:canvas?.toDataURL()};
}
async function attachMask(object,mask,width,height){
  if(!mask?.canvas||mask.disabled)return;
  const matte=rasterCanvas(width,height),ctx=matte.getContext('2d');
  const base=mask.defaultColor??255;ctx.fillStyle='rgb('+[base,base,base].join(',')+')';ctx.fillRect(0,0,width,height);
  ctx.drawImage(mask.canvas,mask.left??0,mask.top??0);
  const data=ctx.getImageData(0,0,width,height);
  for(let i=0;i<data.data.length;i+=4)data.data[i+3]=data.data[i];
  ctx.putImageData(data,0,0);
  const clip=await rasterLayer(matte,{left:0,top:0});
  util.applyTransformToObject(clip,util.multiplyTransformMatrices(util.invertTransform(object.calcTransformMatrix()),clip.calcOwnMatrix()));
  object.set('clipPath',clip);
}
function applyNativeStyles(object,effects,source){
  if(!effects||effects.disabled)return;
  const sh=effects.dropShadow?.[0],st=effects.stroke?.[0];
  if(sh&&sh.enabled!==false&&sh.color&&'r' in sh.color){
    const a=(sh.angle??120)*Math.PI/180,d=sh.distance?.value??0;
    object.shadow=new Shadow({color:'rgba('+[sh.color.r,sh.color.g,sh.color.b,sh.opacity??1].join(',')+')',blur:sh.size?.value??0,offsetX:-Math.cos(a)*d,offsetY:Math.sin(a)*d});
    source.initialShadow=JSON.stringify(object.shadow.toObject());
  }
  if(st&&st.enabled!==false&&st.color&&'r' in st.color){
    source.initialStroke='rgb('+[st.color.r,st.color.g,st.color.b].join(',')+')';source.initialWidth=st.size?.value??1;
    object.set({stroke:source.initialStroke,strokeWidth:source.initialWidth});
  }
}
function editableText(layer,base){
  const t=layer.text,s={...t.style,...t.styleRuns?.[0]?.style},m=t.transform||[1,0,0,1,0,0];
  const color=s.fillColor,font=s.font?.name||'Arial';
  const box=new Textbox(t.text.replace(/\r\n?/g,'\n'),{...base,
    width:Math.max(2,(layer.right??0)-(layer.left??0),t.right-t.left||0),
    fontFamily:font,fontSize:Math.max(1,(s.fontSize||24)*(Math.hypot(m[2],m[3])||1)),
    fontWeight:s.fauxBold||/bold/i.test(font)?'bold':'normal',fontStyle:s.fauxItalic||/italic/i.test(font)?'italic':'normal',
    underline:!!s.underline,linethrough:!!s.strikethrough,charSpacing:s.tracking||0,
    fill:color&&'r' in color?'rgb('+[color.r,color.g,color.b].join(',')+')':'#151515',
    angle:Math.atan2(m[1],m[0])*180/Math.PI,
    textAlign:['left','center','right','justify'].includes(t.paragraphStyle?.justification)?t.paragraphStyle.justification:'left'
  });
  let offset=0;
  for(const run of t.styleRuns||[]){
    const st=run.style||{},attributes={};
    if(st.font?.name)attributes.fontFamily=st.font.name;
    if(st.fontSize)attributes.fontSize=st.fontSize*(Math.hypot(m[2],m[3])||1);
    if(st.fillColor&&'r' in st.fillColor)attributes.fill='rgb('+[st.fillColor.r,st.fillColor.g,st.fillColor.b].join(',')+')';
    if(st.fauxBold!==undefined)attributes.fontWeight=st.fauxBold?'bold':'normal';
    if(st.fauxItalic!==undefined)attributes.fontStyle=st.fauxItalic?'italic':'normal';
    if(st.underline!==undefined)attributes.underline=st.underline;
    box.setSelectionStyles(attributes,offset,Math.min(box.text.length,offset+run.length));offset+=run.length;
  }
  if(t.shapeType==='box'&&Array.isArray(t.boxBounds)&&t.boxBounds.length===4){
    const [x,y,right]=t.boxBounds;
    box.set({width:Math.max(2,right-x),fontSize:s.fontSize||24,angle:0});
    util.applyTransformToObject(box,util.multiplyTransformMatrices(m,[1,0,0,1,x+box.width/2,y+box.height/2]));
  }
  return box;
}

async function rasterLayer(canvas,options){
  const image=await FabricImage.fromURL(await readData(await toBlob(canvas)));
  image.set(options);return image;
}

export async function importPsd(file){
  const bytes=await file.arrayBuffer(),view=new DataView(bytes);
  if(bytes.byteLength<26||view.getUint32(0)!==0x38425053||view.getUint16(4)!==1)throw Error('Choose a standard PSD file.');
  const width=view.getUint32(18),height=view.getUint32(14);
  if(Math.min(width,height)<16||Math.max(width,height)>4096)throw Error('Supported dimensions are 16–4096 pixels per side.');
  const {readPsd}=(await import('ag-psd')).default;
  const decoded=readPsd(bytes,{skipCompositeImageData:true,skipThumbnail:true});
  const objects=[],groups=[],issues=new Set();
  async function visit(layers,folders=[],visible=true,opacity=1,parent=null){
    for(const layer of layers){
      const name=layer.name||'Untitled layer',hidden=layer.hidden||!visible,alpha=(layer.opacity??1)*opacity;
      if(layer.children){
        if(layer.mask||layer.effects||!['normal','pass through',undefined].includes(layer.blendMode))issues.add('group compositing');
        const key='folder-'+groups.length;
        groups.push({key,parent,name,fields:{opened:layer.opened,hidden:layer.hidden,opacity:layer.opacity,blendMode:layer.blendMode,effects:layer.effects,vectorMask:layer.vectorMask},mask:packMask(layer.mask)});
        await visit(layer.children,[...folders,name],!hidden,alpha,key);continue;
      }
      const mode=(layer.blendMode||'normal').replaceAll(' ','-');
      const base={left:layer.left??0,top:layer.top??0,layerName:name,psdFolder:folders.join(' / '),visible:!hidden,opacity:alpha,
        globalCompositeOperation:blendModes.includes(mode)?mode:'source-over'};
      if(mode!=='normal'&&!blendModes.includes(mode))issues.add('some blend modes');
      if(layer.effects||layer.clipping||layer.adjustment||layer.vectorMask)issues.add('Photoshop effects, clipping or adjustment settings');
      let object;
      if(layer.text?.text&&!layer.text.textOnPath&&(layer.text.warp?.style||'none')==='none'){
        object=editableText(layer,base);
      }else if(layer.canvas?.width&&layer.canvas?.height){
        object=await rasterLayer(layer.canvas,base);delete layer.canvas;
      }else{
        object=new Rect({...base,width:Math.max(1,(layer.right??0)-base.left),height:Math.max(1,(layer.bottom??0)-base.top),fill:'transparent',strokeWidth:0});
        issues.add('layers without preview pixels (imported empty)');
      }
      if(layer.placedLayer){
        const file=decoded.linkedFiles?.find(f=>f.id===layer.placedLayer.id);
        if(file?.data&&object instanceof FabricImage)await packSmart(object,layer.placedLayer,file);
        else issues.add('unavailable linked smart objects represented by their preview');
      }
      object.psdGroupKey=parent;
      const source={adjustment:layer.adjustment,effects:layer.effects,text:object instanceof Textbox?undefined:layer.text,vectorMask:layer.vectorMask,clipping:layer.clipping,
        mask:packMask(layer.mask),hidden:layer.hidden??false,opacity:layer.opacity??1,initialVisible:base.visible,initialOpacity:alpha,parentOpacity:opacity,
        initialBlend:base.globalCompositeOperation,blendMode:layer.blendMode||'normal'};
      applyNativeStyles(object,layer.effects,source);
      await attachMask(object,layer.mask,width,height);
      if(source.mask){source.initialClip=JSON.stringify(object.clipPath?.toObject());source.matrix=JSON.stringify(object.calcTransformMatrix())}
      object.psdSource=source;objects.push(object);
    }
  }
  await visit(decoded.children||[]);
  if(!objects.length){
    const merged=readPsd(bytes,{skipLayerImageData:true,skipThumbnail:true});
    if(!merged.canvas)throw Error('No layer or composite pixels were found.');
    objects.push(await rasterLayer(merged.canvas,{layerName:'Background'}));
  }
  return {width,height,objects,groups,issues:[...issues]};
}
