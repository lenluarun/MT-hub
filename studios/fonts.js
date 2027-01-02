export const families=["Abril Fatface", "Anton", "Bangers", "Bebas Neue", "Caveat", "Dancing Script", "DM Sans", "Fredoka", "Lobster", "Lora", "Montserrat", "Oswald", "Pacifico", "Permanent Marker", "Playfair Display", "Righteous", "Space Grotesk", "Space Mono"];

export const fonts=['Arial','Georgia','Verdana','Courier New','Trebuchet MS','Impact','Times New Roman',...families];
const loaded=new Map();
export async function loadFace(family){
  if(!families.includes(family)||!document.fonts)return;
  if(!loaded.has(family))loaded.set(family,document.fonts.load('400 36px "' + family + '"').catch(()=>{loaded.delete(family)}));
  await loaded.get(family);
}
export function pageFonts(page){
  return Promise.all(Array.from(new Set(page.canvas.objects.map(o=>o.fontFamily))).map(loadFace));
}
export function fontPanel(host,choose){
  const panel=host.querySelector('[data-section=Text]');
  const head=document.createElement('div');
  head.className='font-shelf';
  head.innerHTML='<h3>Font library</h3><p>Choose a font to style selected text or add a new heading.</p><input type="search" placeholder="Search 25 fonts" aria-label="Search fonts"><div class="face-grid"></div><p hidden>No matching fonts</p>';
  panel.append(head);
  const grid=head.querySelector('div'),input=head.querySelector('input');
  for(const family of [...families,...fonts.slice(0,7)]){
    const b=document.createElement('button');
    b.dataset.font=family;b.style.fontFamily='"'+family+'"';b.textContent=family;
    b.onclick=async()=>{await loadFace(family);choose(family)};
    grid.append(b);
  }
  input.oninput=()=>{
    for(const b of grid.children)b.hidden=!b.textContent.toLowerCase().includes(input.value.trim().toLowerCase());
    head.lastChild.hidden=!!grid.querySelector('button:not([hidden])');
  };
}
