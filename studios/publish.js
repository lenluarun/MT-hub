import {pageFonts} from './fonts.js';
import {StaticCanvas,FabricImage} from 'fabric';
import {refreshPixels} from './adjust.js';
import {el,save,safeName,toBlob} from './common.js';

// Render from a frozen snapshot, so previews and exports never change editor selection.
export async function renderPage(page,work){
  await pageFonts(page);
  const board=new StaticCanvas(null,{width:page.width,height:page.height,enableRetinaScaling:false,renderOnAddRemove:false});
  try{
    await board.loadFromJSON(page.canvas);
    for(const obj of board.getObjects())if(obj instanceof FabricImage&&obj.adjustments&&!obj.filters.length)refreshPixels(obj);
    return await work(board);
  }finally{await board.dispose()}
}

export async function downloadPages(state,kind,progress){
  const zip=kind==='zip'?new (await import('jszip')).default():null;
  const PDF=zip?null:(await import('jspdf')).jsPDF;
  let pdf;
  for(const [i,item] of state.pages.entries()){
    progress('Rendering page '+(i+1)+' of '+state.pages.length+'…');
    const page=JSON.parse(item.json);
    await renderPage(page,async board=>{
      const image=board.toCanvasElement();
      if(zip){
        zip.file('page-'+String(i+1).padStart(2,'0')+'.png',await toBlob(image));
      }else{
        const w=page.width*.75,h=page.height*.75,orientation=w>=h?'landscape':'portrait';
        if(!pdf)pdf=new PDF({unit:'pt',format:[w,h],orientation,compress:true});
        else pdf.addPage([w,h],orientation);
        pdf.addImage(image,'PNG',0,0,w,h,'page-'+i,'FAST');
      }
    });
  }
  save(zip?await zip.generateAsync({type:'blob'}):pdf.output('blob'),safeName(state.name)+(zip?'-pages.zip':'.pdf'));
}

export function presentation(host){
  const dialog=el('dialog',{class:'presentation','aria-label':'Presentation'});
  dialog.innerHTML=`<div class="slide-image"></div><div class="slide-controls">
    <button class="prev" aria-label="Previous slide">←</button><span role="status"></span>
    <button class="next" aria-label="Next slide">→</button><button class="play">Play</button>
    <select aria-label="Slide duration"><option value="3">3 sec</option><option value="5" selected>5 sec</option><option value="10">10 sec</option></select>
    <button class="close-show">Exit</button></div>`;
  host.append(dialog);
  const q=s=>dialog.querySelector(s),status=q('span');
  let list,index,timer,serial=0,playing=false;
  function pause(){
    clearTimeout(timer);playing=false;q('.play').textContent='Play';
  }
  function schedule(){
    clearTimeout(timer);
    if(playing)timer=setTimeout(()=>display(index+1),Number(q('select').value)*1000);
  }
  async function display(position){
    clearTimeout(timer);
    const token=++serial;
    index=(position+list.length)%list.length;
    status.textContent=(index+1)+' / '+list.length;
    try{
      const url=await renderPage(JSON.parse(list[index].json),board=>board.toDataURL({
        format:'png',multiplier:Math.min(1,2048/Math.max(board.width,board.height))
      }));
      const image=el('img',{src:url,alt:'Page '+(index+1)});
      await image.decode();
      if(token!==serial)return;
      q('.slide-image').replaceChildren(image);
      schedule();
    }catch{if(token===serial){pause();status.textContent='Cannot display page.'}}
  }
  q('.prev').onclick=()=>display(index-1);
  q('.next').onclick=()=>display(index+1);
  q('select').onchange=schedule;
  q('.play').onclick=()=>{
    if(playing)return pause();
    playing=true;q('.play').textContent='Pause';schedule();
  };
  dialog.onkeydown=e=>{
    if(e.target.tagName==='SELECT')return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();display(index+(e.key==='ArrowRight'?1:-1))}
  };
  dialog.onclose=()=>{serial++;pause();list=[];q('.slide-image').replaceChildren()};
  q('.close-show').onclick=()=>dialog.close();
  return state=>{
    list=state.pages;
    for(const node of dialog.querySelectorAll('.prev,.next,.play,select'))node.hidden=list.length<2;
    dialog.showModal();display(state.index);
  };
}
