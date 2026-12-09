(()=>{
  const header=document.querySelector('header');
  if(!header)return;
  const trigger=document.createElement('button');trigger.type='button';trigger.className='nav-toggle';trigger.textContent='☰';
  trigger.setAttribute('aria-label','Open tool navigation');trigger.setAttribute('aria-controls','tool-drawer');trigger.setAttribute('aria-expanded','false');header.append(trigger);
  const drawer=document.createElement('dialog');drawer.id='tool-drawer';drawer.setAttribute('aria-labelledby','drawer-title');
  drawer.innerHTML='<div class="drawer-head"><img class="drawer-mascot" src="/brand/lenlu-mono.svg" width="24" height="28" alt="LENLU GROUPS"><strong id="drawer-title">Tool navigation</strong><button aria-label="Close navigation">×</button></div><nav aria-label="Tool navigation"><a href="/#directory">Tool directory</a></nav>';
  document.body.append(drawer);const nav=drawer.querySelector('nav');
  groups.slice(1).forEach((group,index)=>{
    const title=document.createElement('h3');title.textContent=group;nav.append(title);
    for(const [slug,label,,category] of mods){if(category!==index+1)continue;const link=document.createElement('a');link.href='/tools/'+slug+'/';link.textContent=label;if(document.body.dataset.tool===slug)link.setAttribute('aria-current','page');nav.append(link)}
  });
  trigger.onclick=()=>{drawer.showModal();trigger.setAttribute('aria-expanded','true')};
  drawer.querySelector('button').onclick=()=>drawer.close();
  drawer.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');trigger.focus()});
  drawer.addEventListener('click',e=>{if(e.target.closest('a')||e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close()});
})();
