import {portableDocument} from './share-project.js';
import {renderPage} from './publish.js';

const endpoint='/api/rooms';
const auth=key=>({Authorization:'Bearer '+key});
const url=session=>endpoint+'?id='+session.id;
export const invitation=(session,key)=>location.origin+location.pathname+'?room='+session.id+'#join.'+key;
const invalid='This live session has ended or the link is invalid.';
const large='Live designs must fit in 8 MB compressed. Reduce large photos or remove pages.';

export function cleanProject(raw){
  const doc=portableDocument(raw);
  if(doc.version!==2)throw Error('This live design could not be opened.');
  const check=(items,field)=>{
    const ids=new Set(items.map(i=>i[field]));
    if(ids.has(undefined)||ids.size!==items.length)throw Error('This project needs unique page and layer IDs. Save and reopen it before sharing.');
  };
  check(doc.pages,'pageId');
  for(const page of doc.pages)check(page.canvas.objects,'studioId');
  doc.current=Number.isInteger(doc.current)&&doc.current>=0&&doc.current<doc.pages.length?doc.current:0;
  return doc;
}
async function zip(payload){
  const bytes=new TextEncoder().encode(JSON.stringify(payload));
  if(bytes.length>24*1024*1024)throw Error(large);
  return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
}
async function unpack(response){
  const stream=response.body.pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts=[];let size=0;
  for(;;){
    const {value,done}=await stream.read();if(done)break;
    if((size+=value.byteLength)>24*1024*1024){await stream.cancel();throw Error(large)}
    parts.push(value);
  }
  return JSON.parse(await new Blob(parts).text());
}
// Render once per changed page. Viewers never receive the editable projection.
export function publisher(){
  const cache=new Map();
  return async project=>{
    const editor=await zip(project);
    if(editor.byteLength>8*1024*1024)throw Error(large);
    const images=[];
    for(const key of cache.keys())if(!project.pages.some(p=>p.pageId===key))cache.delete(key);
    for(const page of project.pages){
      const signature=JSON.stringify([page.width,page.height,page.canvas]);
      let entry=cache.get(page.pageId);
      if(entry?.signature!==signature){
        const image=await renderPage(page,board=>board.toDataURL({format:'webp',quality:.88,
          multiplier:Math.min(1,1920/Math.max(board.width,board.height))}));
        entry={signature,image};cache.set(page.pageId,entry);
      }
      images.push(entry.image);
    }
    const viewer=await zip({name:project.name,images});
    const prefix=new ArrayBuffer(4);new DataView(prefix).setUint32(0,editor.byteLength);
    const body=new Blob([prefix,editor,viewer],{type:'application/octet-stream'});
    if(body.size>8*1024*1024)throw Error(large);
    return body;
  };
}
export async function start(body){
  const response=await fetch(endpoint,{method:'POST',body});
  if(!response.ok)throw Error(response.status===413?large:'Live rooms need the Cloudflare deployment. You can still share a snapshot.');
  const data=await response.json();
  try{localStorage.setItem('mt.owner.'+data.id,JSON.stringify({key:data.owner,expires:data.expires}))}catch{}
  return {...data,role:'editor',key:data.editor};
}
export async function end(session){
  const response=await fetch(url(session),{method:'DELETE',headers:auth(session.owner)});
  if(!response.ok&&response.status!==410)throw Error('Could not end the live session. Try again.');
  try{localStorage.removeItem('mt.owner.'+session.id)}catch{}
}
export async function save(session,body){
  const response=await fetch(url(session),{method:'PUT',headers:{...auth(session.key),'If-Match':'"'+session.rev+'"'},body});
  if(response.status===409)return null;
  if(!response.ok)throw Error([403,410].includes(response.status)?invalid:response.status===413?large:'Save interrupted. Retrying…');
  return (await response.json()).rev;
}
export async function read(session){
  const response=await fetch(url(session),{cache:'no-store',headers:{...auth(session.key),...(session.rev?{'If-None-Match':'"'+session.rev+'"'}:{})}});
  if(response.status===304)return null;
  if(!response.ok)throw Error([403,410].includes(response.status)?invalid:'Could not load the latest revision.');
  const rev=Number(response.headers.get('X-Revision')),role=response.headers.get('X-Role');
  const raw=await unpack(response);
  if(role==='editor'){
    const viewer=response.headers.get('X-Viewer-Key');
    return {rev,role,viewer,project:cleanProject(raw),expires:Number(response.headers.get('X-Expires'))};
  }
  if(role!=='viewer'||!Array.isArray(raw.images)||!raw.images.length||raw.images.length>50||
    raw.images.some(src=>typeof src!=='string'||!/^data:image\/(webp|png);base64,[a-z0-9+/=]+$/i.test(src)))throw Error(invalid);
  return {rev,role,name:String(raw.name||'Untitled design').slice(0,160),images:raw.images};
}
export async function join(){
  const id=new URLSearchParams(location.search).get('room');
  const key=location.hash.match(/^#join\.([a-f0-9]{64})$/)?.[1];
  if(!key||!/^[a-f0-9-]{36}$/.test(id||''))throw Error(invalid);
  const data=await read({id,key});
  let owner;
  if(data.role==='editor')try{
    const stored=JSON.parse(localStorage.getItem('mt.owner.'+id));
    if(stored?.expires>Date.now())owner=stored.key;
  }catch{}
  return {id,key,owner,...data};
}

export function watch(session,{change,people,closed,pointer}){
  const socketUrl=new URL(url(session),location.origin);
  socketUrl.protocol=location.protocol==='https:'?'wss:':'ws:';
  let socket,timer,stopped=false,delay=800;
  const check=()=>{if(!stopped)change(0)};
  function connect(){
    if(stopped)return;
    socket=new WebSocket(socketUrl,['mt-room-v1',session.key]);
    socket.onopen=()=>{delay=800};
    socket.onmessage=e=>{
      const event=JSON.parse(e.data);
      if(event.type==='people')people(event);
      else if(event.type==='hello'||event.type==='update'){if(event.rev>session.rev)change(event.rev)}
      else if(event.type==='pointer')pointer?.(event);
    };
    socket.onclose=e=>{
      if(stopped)return;
      if(e.code===4001){stop();closed();return}
      people(null);
      timer=setTimeout(connect,delay);
      delay=Math.min(30000,delay*2);
      check();
    };
  }
  const poll=setInterval(()=>{if(!document.hidden&&socket?.readyState!==1)check()},5000);
  window.addEventListener('online',check);
  document.addEventListener('visibilitychange',check);
  function stop(){
    stopped=true;clearInterval(poll);clearTimeout(timer);socket?.close();
    window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check);
  }
  connect();
  return {stop,send(data){if(socket?.readyState===1&&socket.bufferedAmount<2048)socket.send(JSON.stringify(data))}};
}

