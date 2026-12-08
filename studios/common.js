export const el=(tag,attrs={},content='')=>{
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(content)node.textContent=content;
  return node;
};
export function readData(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}
export function save(blob,name){
  const href=URL.createObjectURL(blob),link=el('a',{href,download:name});
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}
export function safeName(name){return String(name).replace(/[^a-zA-Z0-9_. -]/g,'_').slice(0,80)||'document'}
export function toBlob(canvas,type='image/png',quality=.94){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed.')),type,quality));
}
export async function picture(file){
  if(!file||!/^image\/(png|jpeg|webp|gif|bmp|avif)$/i.test(file.type))throw Error('Choose a PNG, JPEG, WebP, GIF, BMP or AVIF image.');
  const url=await readData(file),image=new Image();image.src=url;await image.decode();
  return {url,image};
}
