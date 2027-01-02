import {el,safeName} from './common.js';
import {start,join,watch,end,publisher,read,save,invitation,cleanProject} from './live-transport.js';
import {reconcile} from './reconcile.mjs';

const audience=p=>p?p.editors+' editing · '+p.viewers+' viewing':'Reconnecting…';
export async function openLive(host){
  host.textContent='Connecting to live design…';
  try{
    const session=await join();
    if(session.role==='editor')return session;
    host.classList.add('viewer','live-viewer');
    const title=el('strong'),badge=el('span',{class:'view-badge'},'Live · View only');
    const status=el('small',{role:'status'}),link=el('a',{},'Download image');
    const bar=el('div',{class:'viewer-bar'}),art=el('img',{alt:'Live design'});
    const prev=el('button',{},'Previous'),next=el('button',{},'Next'),count=el('span');
    const nav=el('div',{class:'viewer-pages'});
    bar.append(title,badge,status,link);nav.append(prev,count,next);host.replaceChildren(bar,nav,art);
    let index=0,ended=false;
    function display(i){
      const {name,images}=session;
      index=(i+images.length)%images.length;
      art.src=images[index];art.alt=name+' · page '+(index+1);
      title.textContent=name;count.textContent=(index+1)+' / '+images.length;
      nav.hidden=images.length===1;link.href=art.src;
      link.download=safeName(name)+'-'+(index+1)+(art.src.startsWith('data:image/png')?'.png':'.webp');
      host.dataset.revision=session.rev;
    }
    prev.onclick=()=>display(index-1);next.onclick=()=>display(index+1);display(0);
    let again;
    const stop=()=>{ended=true;clearTimeout(again);host.replaceChildren(el('h2',{},'This live session has ended.'))};
    async function refresh(){
      try{
        const data=await read(session);
        if(data&&data.rev>session.rev&&!ended){Object.assign(session,data);display(Math.min(index,data.images.length-1))}
      }catch(error){
        if(error.message.includes('ended')){channel.stop();stop()}
        else if(!ended){status.textContent='Reconnecting…';clearTimeout(again);again=setTimeout(refresh,3000)}
      }
    }
    const channel=watch(session,{change:refresh,people:p=>status.textContent=audience(p),closed:stop});
    return null;
  }catch(error){
    host.classList.add('viewer');
    host.replaceChildren(el('h2',{},'Could not open the live design'),el('p',{},error.message),
      el('a',{href:location.pathname},'Open Photo Studio'));
    return null;
  }
}

function resolveConflict(host){
  return new Promise(resolve=>{
    const modal=el('dialog',{class:'live-dialog','aria-label':'Resolve concurrent edits'});
    const mine=el('button',{class:'live-primary'},'Keep mine');
    const shared=el('button',{},'Use shared edit');
    modal.append(el('h2',{},'Two edits overlap'),el('p',{},'Someone else changed the same property. Choose which version to keep. Changes to other properties will be combined.'),mine,shared);
    function done(answer){modal.close();modal.remove();resolve(answer)}
    mine.onclick=()=>done(true);shared.onclick=()=>done(false);
    modal.oncancel=e=>{e.preventDefault();done(false)};
    host.append(modal);modal.showModal();
  });
}

export function liveControls(host,canvas,book,initial){
  const q=s=>host.querySelector(s);
  const launch=el('button',{class:'live-launch','aria-label':'Collaborate',title:'Collaborate'});
  launch.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2a7 6 0 0 1 14 0v2 M18 6v8m-4-4h8"/></svg><span>Collaborate</span>';
  q('.history').before(launch);
  const invite=el('button',{class:'invite-live'},'Collaborate live');
  q('.share-dialog .share-sample').after(invite);
  const dialog=el('dialog',{class:'live-dialog','aria-label':'Live collaboration'});
  dialog.innerHTML=`<div class="share-heading"><h2>Live collaboration</h2><button aria-label="Close collaboration">×</button></div>
    <section class="live-start">
      <p>Work together on the same design. Your pages and original photos are stored on Cloudflare for 7 days. Only send editor links to people you trust.</p>
      <div class="role-card"><b>Editor</b><small>Edit every page, including hidden layers. Changes save automatically for everyone.</small></div>
      <div class="role-card"><b>Viewer</b><small>Follow live updates and download the finished pages. No access to editable layers.</small></div>
      <p class="live-limits">Up to 8 MB compressed. Smart objects are shared as images. Save an editable JSON backup to preserve the originals.</p>
      <button class="live-primary start-room">Start live session</button>
    </section>
    <section class="live-started" hidden>
      <p class="people"></p>
      <div class="live-invites"></div>
      <p class="live-expiry"></p>
      <div class="live-actions"><button class="room-save">Save now</button><button class="room-leave">Leave</button><button class="room-end">End session</button></div>
    </section>
    <p class="room-feedback" role="status"></p>`;
  host.append(dialog);
  const message=q('.room-feedback'),status=q('.live-launch span');
  let room,channel,base,stopped=false,dirty=false,inFlight=false,remote=false,generation=0,timer,editing=false,lastPointer=0;
  const pack=publisher();
  function show(text){
    status.textContent=text;
    launch.title=text+' · Live collaboration';
    launch.dataset.status=text;
    if(room)host.dataset.revision=room.rev;
  }
  function open(){dialog.showModal()}
  launch.onclick=open;
  invite.onclick=()=>{q('.share-dialog').close();open()};
  q('.live-dialog .share-heading button').onclick=()=>dialog.close();
  function schedule(delay=290){
    clearTimeout(timer);timer=setTimeout(run,delay);
  }
  function edited(){
    if(!room||stopped)return;
    dirty=true;generation++;show('Saving…');schedule();
  }
  function leaveRoom(){
    stopped=true;channel?.stop();clearTimeout(timer);dirty=false;
    host.classList.remove('live-room');host.removeEventListener('studio-edit',edited);
    for(const b of host.querySelectorAll('[data-paused]')){b.disabled=false;delete b.dataset.paused}
    history.replaceState(null,'',location.pathname);
    room=null;
    delete launch.dataset.people;
    delete host.dataset.revision;
    for(const marker of host.querySelectorAll('.live-cursor'))marker.remove();
    show('Collaborate');
    if(dialog.open)dialog.close();
    q('.live-start').hidden=false;q('.live-started').hidden=true;message.textContent='';
    q('.live-invites').replaceChildren();
    q('.notice').textContent='Session ended. Your local copy is still open.';
  }
  const locked=()=>host.hidden||host.inert||editing||canvas.getActiveObject()?.isEditing||canvas._currentTransform||q('dialog[open]:not(.live-dialog)');
  async function update(data){
    const local=cleanProject(book.liveData());
    const selected=canvas.getActiveObject()?.studioId;
    const page=local.pages[local.current].pageId;
    let incoming=data.project;
    if(dirty){
      let merged=reconcile(base,local,incoming);
      if(merged.conflicts){
        if(dialog.open)dialog.close();
        const useMine=await resolveConflict(host);
        if(!room||stopped)return;
        if(!useMine)merged=reconcile(base,local,incoming,false);
      }
      incoming=merged.project;
    }
    incoming.current=Math.max(0,incoming.pages.findIndex(p=>p.pageId===page));
    host.inert=true;
    try{
      await book.open(incoming,true,true);
      const target=canvas.getObjects().find(o=>o.studioId===selected);
      if(target){canvas.setActiveObject(target);canvas.requestRenderAll()}
      base=data.project;room.rev=data.rev;
      if(!dirty)show('Live · Saved');
    }finally{host.inert=false}
  }
  async function run(){
    if(!room||inFlight||stopped)return;
    inFlight=true;
    let wait=150;
    try{
      if(remote){
        if(locked()){wait=450;return}
        remote=false;
        const data=await read(room);
        if(!room||stopped)return;
        if(data&&data.rev>room.rev){
          if(locked()){remote=true;wait=450;return}
          await update(data);
        }
      }
      if(dirty&&room&&!stopped){
        const sent=generation,project=cleanProject(book.liveData());
        const body=await pack(project);
        if(!room||stopped||sent!==generation)return;
        const rev=await save(room,body);
        if(!room||stopped)return;
        if(!rev){remote=true;return}
        room.rev=rev;base=project;
        dirty=generation!==sent;
        show(dirty?'Saving…':'Live · Saved');message.textContent='';
      }
    }catch(error){
      if(!room||stopped)return;
      if(error.message.includes('ended')){leaveRoom();return}
      remote=true;wait=5000;
      show('Sync paused');message.textContent=error.message;
      q('.notice').textContent=error.message;
    }finally{
      inFlight=false;
      if(!stopped&&(dirty||remote))schedule(wait);
    }
  }
  function copyRow(role,key,caption){
    const card=el('div',{class:'role-card'});
    const link=invitation(room,key);
    const field=el('input',{readonly:'','aria-label':role+' link'});field.value=link;
    const button=el('button',{},'Copy '+role.toLowerCase()+' link');
    button.onclick=async()=>{
      try{await navigator.clipboard.writeText(link);message.textContent=role+' link copied.'}
      catch{field.select();message.textContent='Copy the selected link.'}
    };
    const row=el('div',{class:'copy-room'});
    row.append(field,button);card.append(el('b',{},role),el('small',{},caption),row);
    q('.live-invites').append(card);
  }
  function drawPointer(event){
    if(event.page!==book.current)return;
    const parent=q('.canvas-container');
    let marker=parent.querySelector('[data-cursor="'+event.id+'"]');
    if(!marker){
      marker=el('span',{'data-cursor':event.id,class:'live-cursor'},'Editor '+event.id.slice(0,3));
      marker.style.setProperty('--cursor','hsl('+parseInt(event.id.slice(0,3),16)%360+' 68% 39%)');
      parent.append(marker);
    }
    marker.style.left=event.x*100+'%';marker.style.top=event.y*100+'%';
    clearTimeout(marker.expiry);marker.expiry=setTimeout(()=>marker.remove(),1800);
  }
  q('.designstage').addEventListener('pointermove',e=>{
    if(!room||!channel||performance.now()-lastPointer<100)return;
    const r=canvas.upperCanvasEl.getBoundingClientRect();
    if(!r.width||!r.height)return;
    lastPointer=performance.now();
    channel.send({type:'pointer',page:book.current,x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});
  });
  function activate(data,project){
    room=data;base=project;stopped=false;dirty=false;remote=false;
    host.classList.add('live-room');q('.live-start').hidden=true;q('.live-started').hidden=false;
    q('.live-invites').replaceChildren();
    copyRow('Viewer',room.viewer,'Follow live updates without the editable files.');
    copyRow('Editor',room.key,'Change the shared design and invite others.');
    q('.room-end').hidden=!room.owner;
    q('.live-expiry').textContent='Links expire '+new Date(room.expires).toLocaleString()+'.';
    q('.people').textContent='Connecting…';
    for(const b of host.querySelectorAll('#project,#psdFile,[data-a=blank]')){b.disabled=true;b.dataset.paused='true'}
    host.addEventListener('studio-edit',edited);
    show('Live · Saved');
    channel=watch(room,{change:()=>{remote=true;schedule(60)},people:p=>{
      q('.people').textContent=audience(p);
      if(p){launch.dataset.people=p.editors+p.viewers;if(!dirty)show('Live · Saved')}
      else show('Reconnecting…');
    },closed:leaveRoom,pointer:drawPointer});
  }
  q('.start-room').onclick=async()=>{
    const button=q('.start-room');
    button.disabled=true;message.textContent='Preparing the shared pages…';
    const revision=book.liveData();
    try{
      const project=cleanProject(revision);
      const session=await start(await pack(project));
      history.replaceState(null,'',invitation(session,session.key));
      activate(session,project);
      if(JSON.stringify(book.liveData())!==JSON.stringify(revision))edited();
      message.textContent='Session ready. Choose which link to share.';
      if(!dialog.open)dialog.showModal();
    }catch(error){message.textContent=error.message}
    finally{button.disabled=false}
  };
  q('.room-save').onclick=async()=>{await book.flush();if(dirty)await run();if(!dirty)message.textContent='All changes saved.'};
  q('.room-end').onclick=async()=>{
    if(!confirm('End this session and invalidate both links for everyone?'))return;
    try{await end(room);if(room)leaveRoom()}catch(error){message.textContent=error.message}
  };
  q('.room-leave').onclick=async()=>{
    await book.flush();
    if(dirty){await run();if(dirty){message.textContent='Wait for your changes to sync before leaving.';return}}
    leaveRoom();
    q('.live-start').hidden=false;q('.live-started').hidden=true;message.textContent='';
    q('.notice').textContent='You are working on a local copy.';
  };
  host.addEventListener('input',e=>{if(e.target.matches('#properties input,#properties textarea,#designName,#strength'))editing=true});
  for(const name of ['change','focusout'])host.addEventListener(name,()=>{editing=false},true);
  function beforeUnload(e){if(dirty){e.preventDefault();e.returnValue=''}}
  window.addEventListener('beforeunload',beforeUnload);
  if(initial)activate(initial,initial.project);
  return ()=>{channel?.stop();clearTimeout(timer);window.removeEventListener('beforeunload',beforeUnload)};
}

