(()=>{
  const header=document.querySelector('header');
  if(!header)return;
  const key='mt.recent',current=document.body.dataset.tool;
  const find=slug=>mods.find(item=>item[0]===slug);
  let recent=[];
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(data))recent=data.filter(find);
    if(find(current)){
      recent=[current,...recent.filter(id=>id!==current)].slice(0,6);
      localStorage.setItem(key,JSON.stringify(recent));
    }
  }catch{}
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.className='nav-toggle';
  trigger.textContent='☰';
  trigger.title='Switch tools (Ctrl or ⌘ + K)';
  trigger.setAttribute('aria-label','Open tool navigation');
  trigger.setAttribute('aria-controls','tool-drawer');
  trigger.setAttribute('aria-expanded','false');
  header.append(trigger);
  const drawer=document.createElement('dialog');
  drawer.id='tool-drawer';
  drawer.setAttribute('aria-labelledby','drawer-title');
  drawer.innerHTML=`<div class="drawer-head"><img class="drawer-mascot" src="/brand/lenlu-mono.svg" width="24" height="28" alt="LENLU GROUPS"><strong id="drawer-title">Switch tools</strong><button aria-label="Close navigation">×</button></div>
    <div class="drawer-search"><input type="search" aria-label="Find a tool" placeholder="Find a tool…" autocomplete="off"><kbd>Ctrl K</kbd></div>
    <nav aria-label="Tool navigation"></nav>`;
  document.body.append(drawer);
  const nav=drawer.querySelector('nav'),search=drawer.querySelector('input');
  if(/Mac|iPhone|iPad/.test(navigator.platform))drawer.querySelector('kbd').textContent='⌘ K';
  function section(name,items){
    if(!items.length)return;
    const title=document.createElement('h3');
    title.textContent=name;
    nav.append(title);
    if(name==='Recently used'){
      const clear=document.createElement('button');
      clear.textContent='Clear';clear.setAttribute('aria-label','Clear recent tools');
      clear.onclick=()=>{
        recent=[];try{localStorage.removeItem(key)}catch{}
        render();search.focus();
      };
      title.append(clear);
    }
    for(const [slug,label] of items){
      const link=document.createElement('a');
      link.href='/tools/'+slug+'/';
      link.textContent=label;
      if(current===slug)link.setAttribute('aria-current','page');
      nav.append(link);
    }
  }
  function render(){
    nav.replaceChildren();
    const query=search.value.trim().toLowerCase();
    if(query){
      const terms=query.split(/\s+/);
      const results=mods.filter(([slug,name,description,category,tag])=>{
        const haystack=[name,description,groups[category],tag,slug].join(' ').toLowerCase();
        return terms.every(word=>haystack.includes(word));
      });
      results.sort((a,b)=>Number(b[1].toLowerCase().includes(query))-Number(a[1].toLowerCase().includes(query)));
      section('Search results',results);
      if(!results.length)nav.textContent='No matching tools';
      return;
    }
    const home=document.createElement('a');home.href='/#directory';home.textContent='Tool directory';nav.append(home);
    const previous=recent.filter(slug=>slug!==current).slice(0,4);
    section('Recently used',previous.map(find));
    groups.slice(1).forEach((group,i)=>section(group,mods.filter(([slug,,,category])=>category===i+1&&!previous.includes(slug))));
  }
  search.oninput=render;
  function open(){
    search.value='';render();drawer.showModal();drawer.scrollTop=0;
    trigger.setAttribute('aria-expanded','true');search.focus();
  }
  trigger.onclick=open;
  drawer.querySelector('button').onclick=()=>drawer.close();
  drawer.onclose=()=>trigger.setAttribute('aria-expanded','false');
  drawer.onclick=e=>{if(e.target.closest('a')||e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close()};
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
      if(!drawer.open&&document.querySelector('dialog[open]'))return;
      event.preventDefault();if(drawer.open)drawer.close();else open();
      return;
    }
    if(!drawer.open)return;
    const links=Array.from(nav.querySelectorAll('a'));
    if(search===event.target&&event.key==='Enter'&&search.value.trim()){
      event.preventDefault();links[0]?.click();
    }
    if(!['ArrowDown','ArrowUp'].includes(event.key)||!links.length)return;
    event.preventDefault();
    const i=links.indexOf(document.activeElement);
    if(i===0&&event.key==='ArrowUp')search.focus();
    else links[(i<0?(event.key==='ArrowDown'?0:links.length-1):(i+(event.key==='ArrowDown'?1:-1))%links.length)]?.focus();
  });
})();
