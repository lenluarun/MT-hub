import {collection,compose} from './layouts.js';
import {el} from './common.js';

export function filters(parent,groups,onSelect){
  const strip=el('div',{class:'studio-chips'});
  const items=['All',...new Set(groups)];
  for(const name of items){
    const tag=el('button',{'aria-pressed':String(name==='All')},name);
    tag.onclick=()=>{
      for(const item of strip.children)item.setAttribute('aria-pressed',String(item===tag));
      onSelect(name);
    };
    strip.append(tag);
  }
  parent.append(strip);
}

export function gallery(host){
  const panel=host.querySelector('[data-section=Templates]'),grid=panel.querySelector('.card-grid');
  const query=panel.querySelector('input'),empty=panel.querySelector('.empty-library');
  const recent=Array.from(grid.children).slice(20);
  grid.children[1].after(...recent.slice(0,4));
  for(const card of recent)card.classList.add('fresh-card');
  let group='All';
  function update(){
    const match=query.value.trim().toLowerCase();
    for(const card of grid.children){
      const [name,category]=collection[Number(card.dataset.template)];
      card.hidden=(group==='New'?!card.classList.contains('fresh-card'):group!=='All'&&group!==category)||!(name+' '+category).toLowerCase().includes(match);
    }
    empty.hidden=!!grid.querySelector('button:not([hidden])');
  }
  filters(panel.querySelector('.categories'),['New',...collection.map(item=>item[1])],name=>{group=name;update()});
  query.oninput=update;
  let closed=false;
  async function paint(button){
    const tile=button.querySelector('.cover'),i=Number(button.dataset.template);
    try{
      const items=await compose(i,864,1080);
      if(closed)return;
      const canvas=el('canvas',{width:280,height:350,'aria-hidden':'true'});
      const ctx=canvas.getContext('2d');
      ctx.scale(280/864,350/1080);
      for(const obj of items){
        obj.objectCaching=false;obj.render(ctx);obj.dispose();
      }
      tile.replaceChildren(canvas);
      tile.classList.add('rendered');
    }catch{tile.textContent=collection[i][0]}
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);paint(entry.target)}
  },{root:host.querySelector('.controls'),rootMargin:'240px'});
  for(const card of grid.children)observer.observe(card);
  return ()=>{closed=true;observer.disconnect()};
}
