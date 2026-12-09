import {toBlob} from './common.js';

function bitmap(canvas){
  const w=canvas.width,h=canvas.height,stride=(w*3+3)&~3;
  const bytes=new Uint8Array(54+stride*h),v=new DataView(bytes.buffer);
  bytes.set([66,77]);v.setUint32(2,bytes.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);
  v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);
  const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const s=(y*w+x)*4,d=54+(h-1-y)*stride+x*3,alpha=data[s+3]/255;
    for(let ch=0;ch<3;ch++)bytes[d+ch]=Math.round(data[s+2-ch]*alpha+255*(1-alpha));
  }
  return new Blob([bytes],{type:'image/bmp'});
}
function tiff(canvas){
  const w=canvas.width,h=canvas.height,data=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const tags=[[256,4,1,w],[257,4,1,h],[258,3,4,0],[259,3,1,1],[262,3,1,2],[273,4,1,0],[277,3,1,4],[278,4,1,h],[279,4,1,data.length],[284,3,1,1],[338,3,1,2]];
  const bits=8+2+12*tags.length+4,pixels=bits+8,header=new ArrayBuffer(pixels),view=new DataView(header);
  view.setUint16(0,0x4949,true);view.setUint16(2,42,true);view.setUint32(4,8,true);view.setUint16(8,tags.length,true);
  tags[2][3]=bits;tags[5][3]=pixels;
  tags.forEach(([tag,type,count,value],i)=>{const p=10+12*i;view.setUint16(p,tag,true);view.setUint16(p+2,type,true);view.setUint32(p+4,count,true);if(type===3&&count===1)view.setUint16(p+8,value,true);else view.setUint32(p+8,value,true)});
  for(let i=0;i<4;i++)view.setUint16(bits+2*i,8,true);
  return new Blob([header,data],{type:'image/tiff'});
}
export async function encode(format,canvas,design,project,quality){
  if(format==='Editable JSON')return [new Blob([JSON.stringify(project)],{type:'application/json'}),'json'];
  if(format==='SVG')return [new Blob([design.toSVG()],{type:'image/svg+xml'}),'svg'];
  if(format==='BMP')return [bitmap(canvas),'bmp'];
  if(format==='TIFF')return [tiff(canvas),'tif'];
  if(format==='PDF'){
    const {jsPDF}=await import('jspdf'),w=canvas.width,h=canvas.height;
    const pdf=new jsPDF({orientation:w>=h?'landscape':'portrait',unit:'pt',format:[w*.75,h*.75]});
    pdf.addImage(canvas,'PNG',0,0,w*.75,h*.75);return [pdf.output('blob'),'pdf'];
  }
  if(format==='Layered PSD'){
    const {writePsd}=(await import('ag-psd')).default,{StaticCanvas}=await import('fabric');
    const children=[],w=canvas.width,h=canvas.height;
    const layer=new StaticCanvas(null,{width:w,height:h,enableRetinaScaling:false,renderOnAddRemove:false});
    try{
      if(design.backgroundColor){layer.backgroundColor=design.backgroundColor;layer.renderAll();children.push({name:'Background',canvas:layer.toCanvasElement()});layer.backgroundColor=''}
      for(const obj of design.getObjects()){
        const copy=await obj.clone();copy.visible=true;copy.globalCompositeOperation='source-over';layer.add(copy);layer.renderAll();
        children.push({name:obj.layerName||obj.type,hidden:!obj.visible,blendMode:({'source-over':'normal','color-dodge':'color dodge','color-burn':'color burn','hard-light':'hard light','soft-light':'soft light'})[obj.globalCompositeOperation]||obj.globalCompositeOperation||'normal',canvas:layer.toCanvasElement()});layer.remove(copy);
      }
      return [new Blob([writePsd({width:w,height:h,canvas,children},{trimImageData:true})],{type:'image/vnd.adobe.photoshop'}),'psd'];
    }finally{await layer.dispose()}
  }
  let type='image/'+format.toLowerCase();
  if(format==='JPEG'){
    const flat=document.createElement('canvas');flat.width=canvas.width;flat.height=canvas.height;
    const ctx=flat.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,flat.width,flat.height);ctx.drawImage(canvas,0,0);canvas=flat;
  }
  const blob=await toBlob(canvas,type,quality);
  if(blob.type!==type)throw Error('This browser cannot encode '+format+'. Choose another format.');
  return [blob,format==='JPEG'?'jpg':format.toLowerCase()];
}
