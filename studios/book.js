import {el} from './common.js';
import {projectLibrary} from './library.js';
import {downloadPages,presentation,renderPage} from './publish.js';

export function validatePage(page){
  if(page?.version!==1||![page.width,page.height].every(n=>Number.isInteger(n)&&n>=16&&n<=4096)||!Array.isArray(page.canvas?.objects))
    throw Error('Choose a valid MT HUB design project.');
  for(const obj of page.canvas.objects){
    if(!['Textbox','Rect','Ellipse','Triangle','Image','Path','Polygon'].includes(obj.type))throw Error('This project contains an unsupported layer.');
    if(obj.type==='Image'&&!/^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(obj.src))throw Error('Project photos must be embedded image files.');
  }
}
const thumbnail=board=>board.toDataURL({format:'webp',quality:.8,multiplier:180/Math.max(board.width,board.height)});

// Page snapshots are immutable. A history step only replaces the page that changed.
export function createBook(host,canvas,{snapshot,restore,sync,embedded}){
  const q=s=>host.querySelector(s),notice=q('.notice'),strip=q('.page-list');
  const history=[],future=[];
  let state={name:'',pages:[],index:0},loading=false;
  const library=embedded?null:projectLibrary(host,async data=>{
    if(host.classList.contains('live-room'))throw Error('Leave the live session before opening another project.');
    data.pages=data.pages.map(entry=>({...entry,json:JSON.stringify(withIds(JSON.parse(entry.json)))}));
    await load(data);
    // Undo must never overwrite a saved draft with the previously open project.
    history.length=0;
    commit(data,false);
    sync();
  });
  const present=embedded?null:presentation(host);
  if(embedded){
    q('.page-dock').hidden=q('.open-library').hidden=q('.all-pages').hidden=true;
    host.classList.add('single-page');
  }
  const asPage=(entry,name)=>({...JSON.parse(entry.json),name});
  function documentData(){
    const {name,pages,index}=state;
    if(pages.length===1)return asPage(pages[0],name);
    return {version:2,name,current:index,pages:pages.map(entry=>asPage(entry,name))};
  }
  function draw(save){
    if(embedded)return;
    library.update(state,save);
    if(save)host.dispatchEvent(new Event('studio-edit'));
    const {index,pages}=state;
    q('.page-count').textContent=(index+1)+' / '+pages.length;
    q('[data-page=earlier]').disabled=index===0;
    q('[data-page=later]').disabled=index===pages.length-1;
    q('[data-page=remove]').disabled=pages.length<2;
    q('.all-pages h3').textContent='All pages ('+pages.length+')';
    const keep=strip.scrollLeft;
    strip.replaceChildren(...pages.map(({preview},i)=>{
      const label='Page '+(i+1);
      const b=el('button',{'aria-label':label,'aria-current':String(i===index),title:label});
      b.append(el('img',{alt:'',src:preview}),el('span',{},String(i+1)));
      b.onclick=()=>run(()=>go(i));
      return b;
    }));
    strip.scrollLeft=keep;
    const selected=strip.children[index];
    if(selected){
      const left=selected.offsetLeft,right=left+selected.offsetWidth;
      if(left<keep||right>keep+strip.clientWidth)strip.scrollLeft=left-(strip.clientWidth-selected.offsetWidth)/2;
    }
  }
  function commit(next,save=true){
    state=next;
    history.push(state);
    if(history.length>26)history.shift();
    future.length=0;
    draw(save);
  }
  function capture(insert=false){
    if(loading)return;
    const page=snapshot();
    const previous=!insert&&state.pages[state.index];
    page.pageId=previous&&JSON.parse(previous.json).pageId||crypto.randomUUID();
    const json=JSON.stringify(page);
    const index=state.index+(insert?1:0);
    if(!insert&&json===state.pages[index]?.json&&page.name===state.name)return;
    const pages=state.pages.slice();
    if(insert)pages.splice(index,0,{json,preview:thumbnail(canvas)});
    else pages[index]={json,preview:thumbnail(canvas)};
    commit({pages,index,name:page.name},history.length>0);
  }
  async function load(next){
    loading=true;
    try{
      await restore(asPage(next.pages[next.index],next.name));
      state=next;
    }finally{loading=false}
  }
  function withIds(page){
    const seen=new Set();
    page.pageId ||=crypto.randomUUID();
    for(const obj of page.canvas.objects){
      if(!obj.studioId||seen.has(obj.studioId))obj.studioId=crypto.randomUUID();
      seen.add(obj.studioId);
    }
    return page;
  }
  async function open(project,shared=false,remote=false){
    const multi=project?.version===2;
    const items=multi?project.pages:[project];
    if(!Array.isArray(items)||!items.length||items.length>50||embedded&&items.length>1)throw Error('Choose a project with 1–50 pages, or a single page for embedded contents.');
    items.forEach(validatePage);items.forEach(withIds);
    const pages=[];
    for(const item of items)pages.push({json:JSON.stringify(item),preview:await renderPage(item,thumbnail)});
    const index=Number.isInteger(project.current)&&project.current>=0&&project.current<pages.length?project.current:0;
    await load({pages,index,name:String(project.name||'Untitled design')});
    if(remote)history.length=0;
    else library?.newDraft();
    commit(state,!shared);
    if(remote)library?.update(state,true);
    sync();
  }
  async function go(index){
    if(index===state.index)return;
    await load({...state,index});
    history[history.length-1]=state;
    draw(false);
  }
  async function travel(redo){
    const next=redo?future.at(-1):history.at(-2);
    if(!next||loading)return;
    await load(next);
    if(redo)history.push(future.pop());else future.push(history.pop());
    draw(true);
  }
  async function run(work){
    if(loading||host.inert)return;
    host.inert=true;
    try{
      if(canvas.getActiveObject()?.isEditing)canvas.getActiveObject().exitEditing();
      await work();
    }catch(error){notice.textContent=error.message}
    finally{host.inert=false;sync()}
  }
  async function edit(operation){
    const pages=state.pages.slice();
    let index=state.index;
    if(operation==='add'||operation==='copy'){
      if(pages.length>=50)throw Error('This project already has 50 pages.');
      const blank={pageId:crypto.randomUUID(),version:1,width:canvas.width,height:canvas.height,canvas:{background:'#ffffff',objects:[]},name:state.name};
      const entry=operation==='add'?{json:JSON.stringify(blank),preview:await renderPage(blank,thumbnail)}:{...pages[index],json:JSON.stringify({...asPage(pages[index],state.name),pageId:crypto.randomUUID()})};
      pages.splice(++index,0,entry);
    }else if(operation==='remove'){
      if(pages.length===1)return;
      pages.splice(index,1);
      index=Math.min(index,pages.length-1);
    }else{
      const to=index+(operation==='earlier'?-1:1);
      if(to<0||to>=pages.length)return;
      [pages[to],pages[index]]=[pages[index],pages[to]];
      index=to;
    }
    await load({...state,pages,index});
    commit(state);
    notice.textContent=operation==='remove'?'Page deleted. Undo is available.':'';
  }
  for(const b of host.querySelectorAll('[data-page]'))b.onclick=()=>run(()=>edit(b.dataset.page));
  for(const b of host.querySelectorAll('[data-publish]'))b.onclick=()=>run(async()=>{
    await downloadPages(state,b.dataset.publish,text=>notice.textContent=text);
    notice.textContent='Exported '+state.pages.length+' pages.';
  });
  q('.start-show').onclick=()=>present(state);
  q('.make-video').onclick=async()=>{
    const dialog=el('dialog',{class:'movie-progress','aria-label':'Video export'});
    dialog.innerHTML='<strong>Preparing your video…</strong><progress value="0" max="1"></progress><button>Cancel</button>';
    const control=new AbortController();
    dialog.oncancel=e=>{e.preventDefault();control.abort()};
    dialog.querySelector('button').onclick=()=>control.abort();
    host.append(dialog);dialog.showModal();
    try{
      const {movie}=await import('./movie.js');
      const format=await movie(state,{
        seconds:Number(q('#clipTime').value),frame:q('#clipFrame').value,effect:q('#clipStyle').value,
        signal:control.signal,progress:value=>{
          dialog.querySelector('progress').value=value;
          dialog.querySelector('strong').textContent='Exporting video · '+Math.floor(value*100)+'%';
        }
      });
      notice.textContent='Exported '+format.toUpperCase()+' video.';
    }catch(error){notice.textContent=control.signal.aborted?'Export cancelled.':error.message}
    finally{dialog.close();dialog.remove()}
  };
  return {
    capture,open,documentData,
    liveData(){
      return {version:2,name:state.name,current:state.index,pages:state.pages.map(entry=>asPage(entry,state.name))};
    },
    flush:()=>library?.flush(),
    get canUndo(){return history.length>1},
    get canRedo(){return future.length>0},
    undo:()=>travel(false),redo:()=>travel(true),
    reset(){library?.newDraft();state={pages:[],index:0,name:''}},
    save:()=>library?.saveCopy(),
    dispose:()=>library?.dispose(),
    get count(){return state.pages.length},
    get current(){return state.index}
  };
}
