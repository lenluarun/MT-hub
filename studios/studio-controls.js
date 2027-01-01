const icons={
  undo:'M9 5 3 11l6 6 M3 11h12a6 6 0 0 1 6 6v1',
  redo:'m15 5 6 6-6 6 M21 11H9a6 6 0 0 0-6 6v1',
  download:'M12 3v13m-5-5 5 5 5-5 M4 15v5h16v-5',
  focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  duplicate:'M8 8h13v13H8z M3 16V3h13',
  delete:'M4 6h16M10 6V3h4v3 M6 6l1 15h10l1-15m-8 5v5m4-5v5',
  clean:'M3 15 14 4a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 21H9zM8 10l8 8M11 21h10',
  edit:'M3 6h11m4 0h3M3 18h4m4 0h10M14 3h4v6h-4zM7 15h4v6H7z',
  effects:'m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5zM4 2v4M2 4h4'
};
function mark(button,key,label){
  button.title=label;
  button.setAttribute('aria-label',label);
  button.innerHTML='<svg class="studio-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg><span>'+label+'</span>';
}
export function mountControls(host){
  const q=s=>host.querySelector(s);
  for(const key of ['undo','redo','duplicate','delete'])mark(q('[data-a='+key+']'),key,{undo:'Undo',redo:'Redo',duplicate:'Duplicate',delete:'Delete layer'}[key]);
  mark(q('.studio-download'),'download','Download');
  mark(q('[data-open=Edit]'),'edit','Edit layer');
  mark(q('#cleanPhoto'),'clean','Clean up');
  mark(q('#photoLooks'),'effects','Effects');
  const focus=q('.focus-board');
  const grow=q('.tray-grow');
  const phone=matchMedia('(max-width:720px)');
  const tools=q('.tools-sheet');
  q('.rail-more').onclick=()=>tools.showModal();
  q('.tools-sheet .share-heading button').onclick=()=>tools.close();
  for(const original of host.querySelectorAll('.studio-rail [data-panel]')){
    const link=document.createElement('button');
    link.innerHTML=original.innerHTML;
    link.onclick=()=>{tools.close();original.click()};
    q('.tools-grid').append(link);
  }
  const project=q('.open-library');
  project.lastChild.replaceWith(Object.assign(document.createElement('span'),{textContent:'Projects'}));
  project.title='My projects';
  function full(enabled){
    host.classList.toggle('board-focus',enabled);
    focus.setAttribute('aria-pressed',String(enabled));
    mark(focus,'focus',enabled?'Show editing tools':'Focus on canvas');
  }
  full(false);
  focus.onclick=()=>full(!host.classList.contains('board-focus'));
  const zoom=q('#viewZoom');
  function zoomBy(step){
    zoom.selectedIndex=Math.max(0,Math.min(zoom.options.length-1,zoom.selectedIndex+step));
    zoom.dispatchEvent(new Event('change',{bubbles:true}));
  }
  q('.zoom-in').onclick=()=>zoomBy(1);
  q('.zoom-out').onclick=()=>zoomBy(-1);
  function expanded(active){
    host.classList.toggle('tray-large',active);
    grow.setAttribute('aria-expanded',String(active));
    grow.setAttribute('aria-label',active?'Shrink editing panel':'Expand editing panel');
  }
  q('.tray-close').onclick=()=>{full(true);focus.focus({preventScroll:true})};
  let down=null,moved=false;
  grow.onpointerdown=e=>{down=e.clientY;moved=false;grow.setPointerCapture(e.pointerId)};
  grow.onpointerup=e=>{
    if(down===null)return;
    const delta=e.clientY-down;down=null;
    if(Math.abs(delta)<20)return;
    moved=true;
    if(delta>85&&!host.classList.contains('tray-large'))full(true);
    else expanded(delta<0);
  };
  grow.onpointercancel=()=>{down=null;moved=false};
  grow.onclick=e=>{
    if(!moved||e.detail===0)expanded(!host.classList.contains('tray-large'));
    moved=false;
  };
  function escape(e){
    if(e.key==='Escape'&&!host.hidden&&!host.inert&&!document.querySelector('dialog[open]')){
      full(false);expanded(false);
    }
  }
  window.addEventListener('keydown',escape);
  return {
    reveal(name){
      full(false);
      const rail=q('.studio-rail'),target=q('[data-panel="'+name+'"]');
      if(!target)return;
      if(phone.matches){
        const dx=target.getBoundingClientRect().left-rail.getBoundingClientRect().left;
        if(dx<0||dx+target.offsetWidth>rail.clientWidth)rail.scrollLeft+=dx-(rail.clientWidth-target.offsetWidth)/2;
      }
    },
    dispose(){window.removeEventListener('keydown',escape)}
  };
}
