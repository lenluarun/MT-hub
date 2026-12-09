import {FabricImage, Rect, Textbox} from 'fabric';
import {readData,toBlob} from './common.js';
import {blendModes} from './adjust.js';

function rasterCanvas(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
}

function maskedPixels(layer){
  const source=layer.canvas,mask=layer.mask;
  if(!mask?.canvas||mask.disabled)return source;
  const out=rasterCanvas(source.width,source.height),ctx=out.getContext('2d');
  const base=mask.defaultColor??255;
  ctx.fillStyle='rgb('+[base,base,base].join(',')+')';ctx.fillRect(0,0,out.width,out.height);
  ctx.drawImage(mask.canvas,(mask.left??0)-(layer.left??0),(mask.top??0)-(layer.top??0));
  const matte=ctx.getImageData(0,0,out.width,out.height);
  for(let i=0;i<matte.data.length;i+=4)matte.data[i+3]=matte.data[i];
  ctx.putImageData(matte,0,0);ctx.globalCompositeOperation='source-in';ctx.drawImage(source,0,0);return out;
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
  const objects=[],issues=new Set();
  async function visit(layers,folders=[],visible=true,opacity=1){
    for(const layer of layers){
      const name=layer.name||'Untitled layer',hidden=layer.hidden||!visible,alpha=(layer.opacity??1)*opacity;
      if(layer.children){
        if(layer.mask||layer.effects||!['normal','pass through',undefined].includes(layer.blendMode))issues.add('group compositing');
        await visit(layer.children,[...folders,name],!hidden,alpha);continue;
      }
      const mode=(layer.blendMode||'normal').replaceAll(' ','-');
      const base={left:layer.left??0,top:layer.top??0,layerName:name,psdFolder:folders.join(' / '),visible:!hidden,opacity:alpha,
        globalCompositeOperation:blendModes.includes(mode)?mode:'source-over'};
      if(mode!=='normal'&&!blendModes.includes(mode))issues.add('some blend modes');
      if(layer.effects||layer.clipping||layer.adjustment||layer.vectorMask)issues.add('Photoshop effects, clipping or adjustment settings');
      let object;
      if(layer.text?.text&&!layer.mask&&!layer.text.textOnPath&&(layer.text.warp?.style||'none')==='none'){
        object=editableText(layer,base);
      }else if(layer.canvas?.width&&layer.canvas?.height){
        object=await rasterLayer(maskedPixels(layer),base);delete layer.canvas;
      }else{
        object=new Rect({...base,width:Math.max(1,(layer.right??0)-base.left),height:Math.max(1,(layer.bottom??0)-base.top),fill:'transparent',strokeWidth:0});
        issues.add('layers without preview pixels (imported empty)');
      }
      objects.push(object);
    }
  }
  await visit(decoded.children||[]);
  if(!objects.length){
    const merged=readPsd(bytes,{skipLayerImageData:true,skipThumbnail:true});
    if(!merged.canvas)throw Error('No layer or composite pixels were found.');
    objects.push(await rasterLayer(merged.canvas,{layerName:'Background'}));
  }
  return {width,height,objects,issues:[...issues]};
}
