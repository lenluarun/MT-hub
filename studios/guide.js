import {topics} from './guide-content.mjs';
import {el} from './common.js';

export function studioGuide(host,show){
  const q=s=>host.querySelector(s);
  const help=el('button',{class:'studio-help','aria-label':'Photo Studio guide','aria-haspopup':'dialog',title:'Photo Studio guide (?)'});
  help.innerHTML='<svg viewBox="0 0 24 24" class="studio-symbol" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.3 2.7Q12 12.4 12 14M12 17h.01"/></svg><span>Guide</span>';
  const mobile=matchMedia('(max-width:720px)');
  function place(){q(mobile.matches?'.scale-control':'.history').before(help)}
  mobile.addEventListener('change',place);place();
  const dialog=el('dialog',{class:'studio-guide','aria-label':'Photo Studio guide'});
  dialog.innerHTML=`<header>
    <div class="share-heading"><h2>Photo Studio guide</h2><button aria-label="Close guide">×</button></div>
    <input type="search" aria-label="Search features" placeholder="Search features, tools or shortcuts…">
    <div class="guide-filters" role="group" aria-label="Guide categories"></div>
  </header>
  <div class="guide-content"></div>
  <footer><span role="status"></span><a target="_blank" rel="noopener" href="/guide/">All MT HUB tools ↗</a></footer>`;
  host.append(dialog);
  const list=q('.guide-content'),search=dialog.querySelector('input');
  const filters=q('.guide-filters'),status=dialog.querySelector('[role=status]');
  const shortcuts={Projects:'.open-library',Collaborate:'.live-launch',Share:'.share-open'};
  let category='All';
  function openTool(tool,title){
    dialog.close();
    if(shortcuts[tool]){q(shortcuts[tool]).click();return}
    show(tool);
    const part=title.includes('handle size')||title.includes('smart guides')?q('.grip-settings'):
      title.includes('precise')?q('.resize-layer'):null;
    if(part){
      if(part.tagName==='DETAILS')part.open=true;
      part.scrollIntoView({block:'nearest'});
    }
  }
  for(const [group,title,tool,steps] of topics){
    const entry=el('details',{'data-topic':group});
    const heading=el('summary');
    heading.append(el('span',{},title),el('small',{},group));
    const instructions=el('ol');
    for(const step of steps)instructions.append(el('li',{},step));
    entry.append(heading,instructions);
    if(tool){
      const action=el('button',{class:'open-guide-tool'},'Open '+(tool==='Looks'?'Effects':tool)+' →');
      action.onclick=()=>openTool(tool,title);
      entry.append(action);
    }
    entry.ontoggle=()=>{
      if(!entry.open)return;
      for(const item of list.querySelectorAll('details[open]'))if(item!==entry)item.open=false;
      entry.querySelector('summary').scrollIntoView({block:'nearest'});
    };
    list.append(entry);
  }
  const empty=el('p',{},'No matching topics. Try “resize”, “color” or “save”.');
  list.append(empty);
  function filter(){
    const terms=search.value.toLowerCase().trim().split(/\s+/);
    for(const b of filters.children)b.setAttribute('aria-pressed',String(category===b.textContent));
    let count=0,first;
    for(const entry of list.querySelectorAll('details')){
      const text=entry.textContent.toLowerCase();
      entry.hidden=(category!=='All'&&entry.dataset.topic!==category)||!terms.every(t=>text.includes(t));
      entry.open=false;
      if(!entry.hidden){count++;first??=entry}
    }
    if(count===1)first.open=true;
    empty.hidden=!!count;status.textContent=count+(count===1?' topic':' topics');
    list.scrollTop=0;
  }
  for(const label of new Set(['All',...topics.map(t=>t[0])])){
    const button=el('button',{},label);
    button.onclick=()=>{category=label;filter()};filters.append(button);
  }
  search.oninput=()=>{category='All';filter()};
  function open(){
    category='All';search.value='';filter();
    dialog.showModal();
    if(!mobile.matches)search.focus({preventScroll:true});
  }
  help.onclick=open;
  dialog.querySelector('header button').onclick=()=>dialog.close();
  function key(e){
    if(e.key!=='?'||e.ctrlKey||e.metaKey||e.altKey||e.repeat||host.hidden||host.inert||
       document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault();open();
  }
  window.addEventListener('keydown',key);
  if(new URLSearchParams(location.search).get('guide')==='1')open();
  return ()=>{window.removeEventListener('keydown',key);mobile.removeEventListener('change',place)};
}
