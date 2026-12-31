import {el,safeName} from './common.js';
import {renderPage} from './publish.js';
import {portableDocument} from './share-project.js';

const api='/api/photo',maxLink=1500000,maxFile=8*1024*1024,maxJSON=24*1024*1024;
const tooLarge='This design is too large for a link. Download an image or editable JSON instead.';
function base64(bytes){
  let binary='';
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function decode(value){
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
}
async function transform(bytes,compress){
  const Stream=compress?CompressionStream:DecompressionStream;
  const reader=new Blob([bytes]).stream().pipeThrough(new Stream('gzip')).getReader();
  let size=0;
  const chunks=[];
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>(compress?maxFile:maxJSON)){await reader.cancel();throw Error(tooLarge)}
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

async function makeLink(payload,hosted){
  const source=new TextEncoder().encode(JSON.stringify(payload));
  if(source.length>maxJSON)throw Error(tooLarge);
  const packed=await transform(source,true);
  // A unique query forces navigation even when a second link is pasted in an open studio tab.
  const prefix=location.origin+location.pathname+'?share='+base64(crypto.getRandomValues(new Uint8Array(9)))+'#studio-';
  if(!hosted){
    if(packed.length*4/3+prefix.length+4>maxLink)throw Error(tooLarge);
    return prefix+'v1.'+base64(packed);
  }
  if(packed.length+28>maxFile)throw Error(tooLarge);
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,packed);
  const response=await fetch(api,{method:'POST',body:new Blob([iv,ciphertext],{type:'application/octet-stream'})});
  if(!response.ok)throw Error('Could not store this copy. Try a self-contained link.');
  const {id}=await response.json();
  return prefix+'kv1.'+id+'.'+base64(new Uint8Array(await crypto.subtle.exportKey('raw',key)));
}
async function unpack(){
  if(location.hash.length>maxLink)throw Error();
  const parts=location.hash.slice(8).split('.');
  let packed;
  if(parts.length===2&&parts[0]==='v1')packed=decode(parts[1]);
  else if(parts.length===3&&parts[0]==='kv1'&&/^[a-f0-9-]{36}$/.test(parts[1])){
    const response=await fetch(api+'?id='+parts[1],{cache:'no-store'});
    if(!response.ok)throw Error();
    const data=new Uint8Array(await response.arrayBuffer());
    if(data.length>maxFile)throw Error();
    const key=await crypto.subtle.importKey('raw',decode(parts[2]),'AES-GCM',false,['decrypt']);
    packed=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12));
  }else throw Error();
  return JSON.parse(new TextDecoder().decode(await transform(packed,false)));
}

export async function openShare(host){
  host.textContent='Opening shared design…';
  try{
    const data=await unpack();
    if(data.mode==='editor')return portableDocument(data.project);
    const images=data.images??[data.image];
    if(data.mode!=='viewer'||!Array.isArray(images)||!images.length||images.length>50||
       images.some(src=>typeof src!=='string'||!/^data:image\/(webp|png);base64,[a-z0-9+/=]+$/i.test(src)))throw Error();
    const img=el('img',{src:images[0],alt:'Shared artwork'});
    await img.decode();
    const title=String(data.name||'Shared photo').slice(0,160);
    const link=el('a',{},'Download image');
    host.classList.add('viewer');
    const bar=el('div',{class:'viewer-bar'});
    bar.append(el('strong',{},title),el('span',{},'View only'),link);
    host.replaceChildren(bar,img);
    const counter=el('span',{'aria-live':'polite'});
    let index=0;
    function display(i){
      index=(i+images.length)%images.length;
      img.src=images[index];
      img.alt=title+' · page '+(index+1);
      counter.textContent=(index+1)+' / '+images.length;
      link.href=img.src;
      link.download=safeName(title)+(images.length>1?'-'+(index+1):'')+(img.src.startsWith('data:image/png')?'.png':'.webp');
    }
    if(images.length>1){
      const controls=el('div',{class:'viewer-pages'});
      const prev=el('button',{},'Previous'),next=el('button',{},'Next');
      prev.onclick=()=>display(index-1);next.onclick=()=>display(index+1);
      controls.append(prev,counter,next);host.insertBefore(controls,img);
      document.addEventListener('keydown',event=>{
        if(document.querySelector('dialog[open]'))return;
        if(event.key==='ArrowLeft')prev.click();
        if(event.key==='ArrowRight')next.click();
      });
    }
    display(0);
  }catch{
    host.classList.add('viewer');
    host.replaceChildren(el('h2',{},'Unable to open this link'),el('p',{},'It may have expired or been cut short. For a new link, try again in a minute.'),el('a',{href:location.pathname},'Open Photo Studio'));
  }
  return null;
}

function viewerImage(canvas,hosted,count=1){
  const limit=hosted?maxFile-1024:Math.floor(maxLink*.72);
  for(const [multiplier,quality] of [[1,.93],[1,.81],[.8,.78],[.6,.76],[.4,.72],[.25,.7]]){
    const image=canvas.toDataURL({format:'webp',multiplier,quality});
    if(image.length*.75<limit/count)return {image,multiplier};
  }
  throw Error(tooLarge);
}

export function shareDialog(host,canvas,snapshot,book){
  const dialog=el('dialog',{class:'share-dialog','aria-labelledby':'share-title'});
  dialog.innerHTML=`<div class="share-heading"><h2 id="share-title">Share design</h2><button aria-label="Close sharing">×</button></div>
    <div class="share-sample"><img alt="Design preview"><div><strong></strong><small></small></div></div>
    <label class="scope" hidden><input type="checkbox"><span>Include all pages</span></label>
    <fieldset><legend>Anyone with the link</legend>
      <label><input type="radio" name="access" value="viewer" checked><span>Viewer<small>View and download the finished image only.</small></span></label>
      <label><input type="radio" name="access" value="editor"><span>Editor<small>Edit a separate copy, including hidden layers and original photos.</small></span></label>
    </fieldset>
    <label class="hosted" hidden><input type="checkbox" checked> Short link · store an encrypted copy for 7 days</label>
    <p class="share-note"></p><button class="primary make-link">Create link</button>
    <div class="link-result" hidden><input readonly aria-label="Share link"><button>Copy link</button><button class="send-link" hidden>Send</button><a target="_blank" rel="noopener noreferrer">Open</a></div>
    <div class="share-status" role="status"></div>`;
  host.append(dialog);
  const q=s=>dialog.querySelector(s),note=q('.share-note'),status=q('.share-status'),make=q('.make-link'),result=q('.link-result');
  const mode=()=>q('input[name=access]:checked').value;
  const hosted=()=>!q('.hosted').hidden&&q('.hosted input').checked;
  function reset(){
    result.hidden=true;make.hidden=false;status.textContent='';
    note.textContent=(hosted()?'The original stays unchanged.':'The link contains the design. Some apps cut long links short.')+
      (mode()==='editor'?' Smart objects become photos. Use JSON for full project fidelity.':'');
  }
  dialog.onchange=reset;
  // Prevent a closed or replaced dialog from showing a previous snapshot's URL.
  let generation=0;
  dialog.addEventListener('close',()=>{generation++;q('.link-result input').value='';q('.link-result a').removeAttribute('href')});
  q('.share-heading button').onclick=()=>dialog.close();
  host.querySelector('.share-open').onclick=async()=>{
    const current=++generation;
    const {name,width,height}=snapshot();
    q('input[value=viewer]').checked=true;
    q('.hosted').hidden=true;
    q('strong').textContent=name||'Untitled design';
    q('small').textContent=width+' × '+height+' px'+(book.count>1?' · Page '+(book.current+1):'');
    q('.scope').hidden=book.count<2;
    q('.scope input').checked=false;
    q('.scope span').textContent='Include all '+book.count+' pages';
    q('img').src=canvas.toDataURL({format:'webp',multiplier:180/Math.max(width,height)});
    reset();dialog.showModal();
    if(crypto.subtle)try{
      const r=await fetch(api,{signal:AbortSignal.timeout(3000)});
      const config=r.ok?await r.json():null;
      if(current===generation&&config?.version===1&&dialog.open&&!make.disabled&&!make.hidden){
        if(config.temporary)q('.hosted').lastChild.textContent=' Local server link · encrypted until restart or 7 days';
        q('.hosted').hidden=false;reset();
      }
    }catch{/* Static hosting needs no storage service. */}
  };
  make.onclick=async()=>{
    const current=generation;
    q('.scope input').disabled=true;
    make.disabled=true;q('fieldset').disabled=true;q('.hosted input').disabled=true;
    status.textContent='Preparing link…';
    try{
      const access=mode(),all=q('.scope input').checked,project=all?book.documentData():snapshot();
      let payload,scaled=false;
      if(access==='editor')payload={mode:access,project:portableDocument(project)};
      else if(all){
        const images=[];
        for(const page of project.pages){
          if(current!==generation)return;
          status.textContent='Preparing page '+(images.length+1)+' of '+project.pages.length+'…';
          const preview=await renderPage(page,board=>viewerImage(board,hosted(),project.pages.length));
          images.push(preview.image);
          scaled||=preview.multiplier<1;
        }
        payload={mode:access,name:project.name,images};
      }else{
        const preview=viewerImage(canvas,hosted());
        scaled=preview.multiplier<1;
        payload={mode:access,name:project.name,image:preview.image};
      }
      if(current!==generation)return;
      const link=await makeLink(payload,hosted());
      if(current!==generation)return;
      q('.send-link').hidden=!navigator.share||!navigator.canShare?.({url:link});
      q('.link-result input').value=link;q('.link-result a').href=link;
      make.hidden=true;result.hidden=false;
      status.textContent=hosted()?'Link ready. Share it only with people you trust.':'Copy the entire link ('+link.length.toLocaleString()+' characters).';
      if(scaled)status.textContent+=' Images were scaled to fit the link.';
    }catch(err){if(current===generation)status.textContent=err.message||'Could not make a link.'}
    finally{q('.scope input').disabled=false;make.disabled=false;q('fieldset').disabled=false;q('.hosted input').disabled=false}
  };
  q('.send-link').onclick=async()=>{
    try{await navigator.share({title:q('strong').textContent,url:q('.link-result input').value})}
    catch(err){if(err.name!=='AbortError')status.textContent='Could not send. Copy the link instead.'}
  };
  q('.link-result button').onclick=async()=>{
    const field=q('.link-result input');
    try{await navigator.clipboard.writeText(field.value);status.textContent='Link copied.'}
    catch{field.focus();field.select();status.textContent='Link selected. Copy it now.'}
  };
}
