function readSavedTools(){
  try{
    const stored=JSON.parse(localStorage.getItem('synth.saved')||'[]');
    if(Array.isArray(stored))return stored.filter(key=>mods.some(m=>m[0]===key));
  }catch{}
  return [];
}
let group=0,savedOnly=false,saved=new Set(readSavedTools());const bookmark=svg('<path d="M6 3h12v18l-6-4-6 4z"/>');
const formats={
  'alpha-cleaner':'png jpg jpeg webp transparent batch photo',
  'photo-studio':'image jpg jpeg png psd photo editor webp',
  'silence-trimmer':'audio video wav mp3 mp4',
  'invoice-ocr':'receipt photo jpg png xlsx',
  'spreadsheet-cleaner':'csv xlsx',
  'contract-scanner':'pdf txt',
  'thumbnail-preview':'image jpg png',
  'env-vault':'env vault'
};
function render(){let items=mods.filter(m=>(!group||m[3]===group)&&(!savedOnly||saved.has(m[0]))&&[m[1],m[2],m[4],formats[m[0]]].join(' ').toLowerCase().includes($('#query').value.toLowerCase().trim().replace(/^\./,'')));$('#filters').innerHTML=groups.map((g,i)=>'<button class="'+(group===i?'active':'')+'" aria-pressed="'+(group===i)+'" data-g="'+i+'">'+g+' <small>'+String(mods.filter(m=>(!i||m[3]===i)&&(!savedOnly||saved.has(m[0]))).length).padStart(2,'0')+'</small></button>').join('');$('#cards').innerHTML=items.map(m=>'<article class="card" data-group="'+m[3]+'"><div class="cardmeta"><span class="modicon">'+svg(m[5])+'</span><span>'+groups[m[3]]+'</span></div><h3><a href="/tools/'+m[0]+'/" data-open="'+m[0]+'">'+m[1]+'</a></h3><p>'+m[2]+'</p><div class="cardfoot"><a class="open" href="/tools/'+m[0]+'/">Open tool '+svg('<path d="M5 12h14m-6-6 6 6-6 6"/>')+'</a><span class="chip">'+m[4]+'</span><button class="book '+(saved.has(m[0])?'saved':'')+'" aria-label="'+(saved.has(m[0])?'Unsave ':'Save ')+m[1]+'" data-save="'+m[0]+'">'+bookmark+'</button></div></article>').join('')||'<p class="empty">'+(savedOnly&&!saved.size?'Save a tool using its bookmark to see it here.':'No tools match these filters.')+'</p>';$('#savedCount').textContent=saved.size;$('#directory h2').innerHTML=(savedOnly?'Saved tools':'Tool directory')+'<span>.</span>';$('#navSave').classList.toggle('sel',savedOnly);$('#navDir').classList.toggle('sel',!savedOnly)}
window.addEventListener('pageshow',()=>{saved=new Set(readSavedTools());render()});
window.addEventListener('storage',e=>{if(e.key==='synth.saved'){saved=new Set(readSavedTools());render()}});
function viewSaved(v){savedOnly=v;group=0;$('#query').value='';render();$('#directory').scrollIntoView()}$('#navDir').onclick=()=>viewSaved(false);$('#navSave').onclick=()=>viewSaved(true);$('#query').oninput=render;$('#searchKey').onclick=()=>{$('#directory').scrollIntoView();$('#query').focus()};document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();$('#searchKey').click()}});document.onclick=e=>{let b=e.target.closest('[data-g],[data-save],[data-open]');if(!b)return;if(b.dataset.g!==undefined){group=Number(b.dataset.g);render()}else if(b.dataset.save){let k=b.dataset.save;saved.has(k)?saved.delete(k):saved.add(k);try{localStorage.setItem('synth.saved',JSON.stringify([...saved]))}catch{}render()}};render();

const demo=$('#demo-film'),film=demo.querySelector('video');
$('#watch-demo').onclick=()=>{
  demo.showModal();
  if(!film.src){film.poster='/media/cover.jpg';film.src=film.dataset.src}
  film.play().catch(()=>{ /* Native playback controls remain available. */ });
};
demo.querySelector('button').onclick=()=>demo.close();
demo.onclose=()=>film.pause();
