import {el} from './common.js';

const newID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

// Keep large project payloads out of the index used by the library grid.
function openLibrary(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('mt-hub-photo',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('cards');
      req.result.createObjectStore('documents');
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}

async function transaction(mode,work){
  const db=await openLibrary();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['cards','documents'],mode);
      const req=work(tx.objectStore('cards'),tx.objectStore('documents'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}

export function projectLibrary(host,open){
  const modal=el('dialog',{class:'studio-library','aria-label':'Project library'});
  modal.innerHTML=`<div class="share-heading"><h2>My projects</h2><button aria-label="Close projects">×</button></div>
    <p>Saved in this browser. Export editable JSON to back up your work or move it to another device.</p>
    <div class="library-actions"><button class="save-draft">Save now</button><button class="primary save-version">Save a copy</button><label><input type="checkbox" checked> Autosave drafts</label></div>
    <p role="status" class="library-status"></p><div class="project-grid"></div>`;
  host.append(modal);
  const q=s=>modal.querySelector(s);
  const status=host.querySelector('.draft-status'),grid=q('.project-grid'),message=q('.library-status');
  const enabled=q('input');
  let draft=newID(),timer,pending,queue=Promise.resolve();
  try{enabled.checked=localStorage.getItem('mt.photo.autosave')!=='off'}catch{}
  function report(text){
    status.textContent=text;
    message.textContent=text;
  }
  function store(state,key,copy){
    const card={key,copy,name:state.name,updated:Date.now(),count:state.pages.length,preview:state.pages[0].preview};
    queue=queue.then(()=>transaction('readwrite',(cards,docs)=>{
      cards.put(card,key);
      return docs.put(state,key);
    })).then(()=>{
      status.title='Saved in this browser at '+new Date(card.updated).toLocaleTimeString();
      if(!pending)report(copy?'Copy saved':'Draft saved');
      return true;
    }).catch(()=>{
      report('Save failed. Export JSON to keep your work.');
      return false;
    });
    return queue;
  }
  function flush(){
    clearTimeout(timer);
    if(pending){
      const state=pending;
      pending=null;
      return store(state,draft,false);
    }
    return queue;
  }
  function schedule(state){
    if(!enabled.checked)return;
    pending=state;
    status.textContent='Saving…';
    clearTimeout(timer);
    timer=setTimeout(flush,450);
  }
  const onHide=()=>{if(document.hidden)flush()};
  document.addEventListener('visibilitychange',onHide);
  window.addEventListener('pagehide',flush);
  let latest;
  async function refresh(){
    try{
      const cards=await transaction('readonly',cards=>cards.getAll());
      grid.replaceChildren();
      if(!cards.length)grid.append(el('p',{},'Start editing or save a copy to see it here.'));
      for(const card of cards.sort((a,b)=>b.updated-a.updated)){
        const box=el('div',{class:'saved-project'});
        const pick=el('button',{class:'open-project','aria-label':'Open '+card.name});
        pick.append(el('img',{src:card.preview,alt:''}),el('strong',{},card.name),
          el('small',{},(card.copy?'Copy':'Draft')+' · '+card.count+(card.count===1?' page':' pages')),
          el('small',{},new Date(card.updated).toLocaleString()));
        pick.onclick=async()=>{
          grid.inert=true;
          try{
            const data=await transaction('readonly',(_,docs)=>docs.get(card.key));
            if(!data)throw Error('This project is no longer available.');
            await open(data);
            draft=card.copy?newID():card.key;
            status.textContent=card.copy?'Copy opened':'Draft opened';
            modal.close();
          }catch(error){message.textContent=error.message}finally{grid.inert=false}
        };
        const remove=el('button',{class:'remove-project','aria-label':'Delete '+card.name},'Delete');
        remove.onclick=async()=>{
          if(!confirm('Delete “'+card.name+'” from this browser?'))return;
          try{
            await transaction('readwrite',(cards,docs)=>{cards.delete(card.key);return docs.delete(card.key)});
            if(draft===card.key){draft=newID();status.textContent='Draft removed'}
            await refresh();
          }catch{message.textContent='Could not delete this project.'}
        };
        box.append(pick,remove);grid.append(box);
      }
    }catch{message.textContent='Browser storage is unavailable. Use editable JSON instead.'}
  }
  async function saveCopy(){
    if(!latest)return;
    await flush();
    if(await store(latest,newID(),true)&&modal.open)await refresh();
  }
  q('.save-draft').onclick=async()=>{
    if(!latest)return;
    clearTimeout(timer);pending=null;
    if(await store(latest,draft,false))await refresh();
  };
  q('.save-version').onclick=saveCopy;
  enabled.onchange=()=>{
    try{localStorage.setItem('mt.photo.autosave',enabled.checked?'on':'off')}catch{}
    if(enabled.checked)schedule(latest);
    else{clearTimeout(timer);pending=null;report('Autosave off')}
  };
  q('.share-heading button').onclick=()=>modal.close();
  host.querySelector('.open-library').onclick=async()=>{
    modal.showModal();message.textContent='';await flush();await refresh();
  };
  return {
    flush,
    update(state,save){latest=state;if(save)schedule(state);else if(pending)pending=state},
    newDraft(){flush();draft=newID();status.textContent=enabled.checked?'':'Autosave off'},
    saveCopy,
    dispose(){flush();document.removeEventListener('visibilitychange',onHide);window.removeEventListener('pagehide',flush)}
  };
}
