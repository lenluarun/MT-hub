import {FabricImage,util} from 'fabric';
import {el,readData} from './common.js';

function corners(w,h){return [-w/2,-h/2,w/2,-h/2,w/2,h/2,-w/2,h/2]}
function mapCorners(points,[a,b,c,d,e,f]){
  const result=[];
  for(let i=0;i<8;i+=2){const x=points[i],y=points[i+1];result.push(a*x+c*y+e,b*x+d*y+f)}
  return result;
}
export function worldCorners(obj){
  return mapCorners(obj.smart.local,obj.calcTransformMatrix());
}
export async function packSmart(obj,placed,file){
  const {data,...metadata}=file;
  const packed={...metadata,bytes:await readData(new Blob([data]))};
  const local=mapCorners(placed.transform,util.invertTransform(obj.calcTransformMatrix()));
  obj.smart={file:packed,placed,local,baseline:obj.calcTransformMatrix()};
}
export function assetBlob(file){
  if(!/^data:[\w.+/-]*;base64,[a-z\d+/=]+$/i.test(file.bytes))throw Error('Invalid embedded asset.');
  const binary=atob(file.bytes.slice(file.bytes.indexOf(',')+1));
  return new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))]);
}
export async function attachSmart(layer,obj,files){
  const {placed,file,baseline}=obj.smart;
  const delta=util.multiplyTransformMatrices(obj.calcTransformMatrix(),util.invertTransform(baseline));
  layer.placedLayer={...placed,placed:crypto.randomUUID(),transform:worldCorners(obj)};
  if(placed.nonAffineTransform)layer.placedLayer.nonAffineTransform=mapCorners(placed.nonAffineTransform,delta);
  if(!files.has(file.id)){
    const {bytes,...fields}=file;
    files.set(file.id,{...fields,data:new Uint8Array(await assetBlob(file).arrayBuffer())});
  }
}
export function convertPhoto(obj){
  const w=Math.max(16,Math.round(obj.width)),h=Math.max(16,Math.round(obj.height));
  if(Math.max(w,h)>4096)throw Error('Use a photo frame up to 4096 pixels per side.');
  const tile=el('canvas');tile.width=w;tile.height=h;
  const img=obj.getElement(),fx=obj._filterScalingX||1,fy=obj._filterScalingY||1;
  tile.getContext('2d').drawImage(img,obj.cropX*fx,obj.cropY*fy,obj.width*fx,obj.height*fy,0,0,w,h);
  const id=crypto.randomUUID(),local=corners(obj.width,obj.height),baseline=obj.calcTransformMatrix();
  obj.smart={file:{id,name:'Contents.png',bytes:tile.toDataURL()},local,baseline,
    placed:{id,type:'raster',width:w,height:h,transform:mapCorners(local,baseline)}};
}
function isFlatWarp({warp,width,height}){
  if(!warp||warp.style==='none')return true;
  const mesh=warp.customEnvelopeWarp?.meshPoints;
  if(warp.style!=='custom'||warp.value||warp.perspective||warp.perspectiveOther||
    warp.uOrder!==4||warp.vOrder!==4||mesh?.length!==16)return false;
  return mesh.every(({x,y},i)=>Math.abs(x-width*(i%4)/3)<.01&&Math.abs(y-height*Math.floor(i/4)/3)<.01);
}
export function canOpenSmart(smart){
  const {placed,file,local}=smart;
  const affine=Math.abs(local[0]+local[4]-local[2]-local[6])+Math.abs(local[1]+local[5]-local[3]-local[7])<.1;
  return affine&&isFlatWarp(placed)&&!placed.filter&&
    (!placed.nonAffineTransform||placed.nonAffineTransform.every((n,i)=>Math.abs(n-placed.transform[i])<.01))&&/\.(psd|png|jpe?g|webp)$/i.test(file.name);
}
export async function openAsset(smart){
  const blob=assetBlob(smart.file);
  if(/\.psd$/i.test(smart.file.name)){
    const {importPsd}=await import('./psd.js');return importPsd(blob);
  }
  const obj=await FabricImage.fromURL(await readData(new Blob([blob],{type:/\.png$/i.test(smart.file.name)?'image/png':/\.webp$/i.test(smart.file.name)?'image/webp':'image/jpeg'})));
  if(Math.max(obj.width,obj.height)>4096)throw Error('Embedded content exceeds the 4096 px editing limit.');
  obj.layerName='Source photo';
  return {width:Math.max(16,obj.width),height:Math.max(16,obj.height),objects:[obj],groups:[]};
}
export function updateInstance(obj,file,image){
  const [x,y,rx,ry,,,bx,by]=worldCorners(obj),w=image.naturalWidth,h=image.naturalHeight;
  const clip=obj.clipPath,prev=obj.calcTransformMatrix(),a=(rx-x)/w,b=(ry-y)/w,c=(bx-x)/h,d=(by-y)/h;
  obj.filters=[];obj.adjustments={};obj.setElement(image);obj.set({width:w,height:h,cropX:0,cropY:0});
  util.applyTransformToObject(obj,[a,b,c,d,(rx+bx)/2,(ry+by)/2]);obj.setCoords();
  const baseline=obj.calcTransformMatrix();
  if(clip&&!clip.absolutePositioned){
    const change=util.multiplyTransformMatrices(util.invertTransform(baseline),prev);
    util.applyTransformToObject(clip,util.multiplyTransformMatrices(change,clip.calcOwnMatrix()));
  }
  const local=corners(w,h);
  obj.smart={file,placed:{id:file.id,type:'raster',width:w,height:h,transform:mapCorners(local,baseline)},baseline,local};
}
