import {collection} from './layouts.js';
import {looks} from './finishes.js';
import {gallery} from './gallery.js';
import {mountControls} from './studio-controls.js';

const icons = {
  Stickers:'M12 3a9 9 0 1 0 9 9V8l-5-5z M15 3v6h6 M8 11v1m5-1v1m-5 3q3 4 7 0',
  Templates: 'M3 4h18v16H3z M10 4v16 M10 11h11',
  Canvas: 'M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4',
  Elements: 'M3 4h9v9H3z M16 11a5 5 0 1 1-4 5',
  Text: 'M4 5h16 M12 5v15 M8 20h8',
  Draw: 'm4 16 12-12 4 4L8 20l-5 1z M14 6l4 4',
  Edit: 'M3 7h10m4 0h4 M3 17h4m4 0h10 M13 4v6 M7 14v6',
  Cleanup:'m4 14 9-9 6 6-9 9H8z M13 20h8',
  Looks: 'M12 3a9 9 0 1 0 9 9h-9z M15 2v7h7a8 8 0 0 0-7-7z',
  Palette: 'M4 3h16v7H4z M4 14h7v7H4z M15 14h5v7h-5z',
  Layers: 'm2 8 10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  Export: 'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5'
};
const titles={Edit:'Layer properties',Looks:'Effects',Elements:'Elements',Canvas:'Document setup'};
const button=(cmd,label)=>'<button data-a="'+cmd+'">'+label+'</button>';
const panel=(name,contents)=>'<section class="tool-panel" data-section="'+name+'" hidden><h2>'+(titles[name]||name)+'</h2>'+contents+'</section>';
const upload=(id,title,types,multiple='')=>'<label class="filebutton">'+title+'<input id="'+id+'" type="file" accept="'+types+'" '+multiple+'></label>';
export const templates=collection.map(([title])=>title);
const labels={Looks:'Effects'};
const panelOrder=['Templates','Elements','Text','Layers','Looks','Stickers','Edit','Draw','Canvas','Palette','Cleanup','Export'];
export function workspace(host){
  const rail=panelOrder.map(name=>[name,icons[name]]).map(([name,path])=>'<button data-panel="'+name+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'+(labels[name]||name)+'</button>').join('');
  const cards=templates.map((name,i)=>'<button class="template-card" title="'+name+'" data-template="'+i+'"><span class="cover cover-'+i+'" aria-hidden="true"></span><span>'+name+'</span></button>').join('');
  host.innerHTML=`<header class="studio-bar"><h1>Photo Studio</h1><label class="docname"><input id="designName" aria-label="Design name" value="Alpine journal"></label><button class="open-library" aria-label="My projects"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>Projects</button><span class="draft-status" role="status"></span><div class="history">${button('undo','Undo')}${button('redo','Redo')}</div><button class="share-open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2"/></svg>Share</button><button class="studio-download" data-open="Export">Download ↓</button></header>
  <div class="studiolayout"><nav class="studio-rail" aria-label="Studio tools">${rail}</nav>
  <button class="rail-more" aria-haspopup="dialog" aria-label="All studio tools"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>More</button>
  <dialog class="tools-sheet" aria-label="All studio tools"><div class="share-heading"><strong>All tools</strong><button aria-label="Close tools">×</button></div><div class="tools-grid"></div></dialog>
  <div class="tray-handle"><button class="tray-grow" aria-label="Expand editing panel" aria-expanded="false"><i></i></button><button class="tray-close" aria-label="Hide editing panel">×</button></div>
  <aside class="controls">
  ${panel('Templates','<div class="library-search"><input type="search" aria-label="Search templates" placeholder="Search templates"></div><div class="categories"></div><label class="template-mode">Apply to<select id="templateMode" aria-label="Template destination"><option value="replace">Current page</option><option value="new">New page</option><option value="overlay">Add as layers</option></select></label><div class="card-grid">'+cards+'</div><p class="empty-library" hidden>No designs match this search.</p>')}
  ${panel('Canvas','<label>Canvas preset<select id="preset"></select></label><div class="pair"><label>Width (px)<input id="dw" type="number" min="16" max="4096"></label><label>Height (px)<input id="dh" type="number" min="16" max="4096"></label></div>'+button('resize','Resize canvas')+'<div class="pair"><label>Background<input id="bg" type="color" value="#ffffff"></label><label><input id="transparent" type="checkbox"> Transparent</label></div><div class="row">'+button('grid','Grid')+button('snap','Snap to grid')+'</div><h3>Project</h3><div class="row">'+upload('project','Open project','.json')+upload('psdFile','Open PSD','.psd')+button('blank','New blank design')+button('flatten','Flatten canvas')+'</div>')}
  ${panel('Elements',upload('images','Import photos','image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp','multiple')+'<details class="qr-maker"><summary>QR code</summary><label>Link or text<input id="qrContent" type="text" maxlength="500" placeholder="https://"></label>'+button('qr','Add QR code')+'</details><h3>Graphics</h3><div class="element-tools"><input type="search" id="findShape" placeholder="Find a shape" aria-label="Find a shape"><input id="elementColor" type="color" aria-label="Shape color" value="#fbd43b"></div><div class="studio-chips element-chips"></div><div class="shape-grid"></div><p hidden class="shape-empty">No matching shapes.</p>')}
  ${panel('Stickers','<input type="search" placeholder="Search stickers" aria-label="Search stickers"><div class="sticker-categories"></div><div class="sticker-grid"></div><p hidden>No stickers match your search.</p>')}
  ${panel('Text','<div class="type-grid">'+button('text','Add text')+button('display','Display title')+button('subtitle','Subtitle')+button('caption','Caption')+button('quote','Pull quote')+'</div>')}
  ${panel('Draw','<label>Brush color<input id="brushColor" type="color" value="#172323"></label><label>Brush width<input id="brushWidth" type="number" min="1" max="160" value="12"></label>'+button('draw','Draw with brush'))}
  ${panel('Edit','<div id="properties"></div>')}
  ${panel('Cleanup','<div id="cleanupTools"></div>')}
  ${panel('Looks','<p id="lookHint"></p><button class="look-source">Select top photo</button><div class="photo-grades"><div class="studio-chips look-chips"></div><label class="effect-strength">Intensity <output>100%</output><input id="strength" type="range" min="0" max="100" step="1" aria-label="Effect intensity"></label><div class="look-grid">'+looks.map((name,i)=>'<button data-look="'+name+'"><span class="look-sample look-'+i+'"></span>'+name+'</button>').join('')+'</div>'+button('enhance','Enhance contrast & color')+'</div><h3>Layer styles</h3><div class="finish-grid"></div>')}
  ${panel('Palette','<label>Apply color to<select id="colorTarget"><option>Canvas background</option><option>Layer fill</option><option>Brush</option></select></label><label>Custom color<input id="studioColor" type="color" value="#254e51"></label>'+button('useColor','Apply color')+'<h3>Swatches</h3><div class="swatches"></div>'+button('sample','Sample design colors'))}
  <div class="stack-slot"></div>
  ${panel('Export','<label>File format<select aria-label="Design export format" id="format"></select></label><label id="qualitywrap" hidden>Image quality<input id="quality" type="range" min="10" max="100" value="94"></label><p class="noteformat"></p><div class="row">'+button('export','Export design')+'<button id="savePSD">Save for Photoshop</button></div><div class="all-pages"><h3>All pages</h3><div class="row"><button data-publish="pdf">Multi-page PDF</button><button data-publish="zip">PNG bundle (ZIP)</button></div><p>Editable JSON saves the whole project. Single-page formats export the current page.</p><h3>Slideshow video</h3><div class="pair"><label>Per page<select id="clipTime"><option value="2">2 sec</option><option value="3" selected>3 sec</option><option value="5">5 sec</option></select></label><label>Transition<select id="clipStyle"><option>Fade</option><option>Slide</option><option>Wipe</option><option>Cut</option></select></label></div><label>Frame<select id="clipFrame"><option value="auto">Match first page</option><option value="1080x1920">Vertical · 9:16</option><option value="1920x1080">Wide · 16:9</option><option value="1080x1080">Square · 1:1</option></select></label><button class="make-video">Export video</button><p>Silent MP4 or WebM, depending on browser support.</p></div>')}
  </aside><div class="stage"><div class="row toolbar"><button data-open="Edit">Edit layer</button><button data-open="Looks" id="photoLooks">Effects</button><button data-open="Cleanup" id="cleanPhoto">Clean up</button>${upload('replaceImage','Replace photo','image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp')}${button('duplicate','Duplicate')}${button('delete','Delete layer')}<button class="focus-board" aria-pressed="false" title="Focus on canvas" aria-label="Focus on canvas"></button></div><div class="designstage"><canvas aria-label="Design canvas"></canvas></div><div class="page-dock" role="group" aria-label="Project pages">
    <span class="page-count"></span><div class="page-list"></div>
    <div class="page-actions">
      <button data-page="add" aria-label="Add page" title="Add page"><svg viewBox="0 0 24 24"><path d="M5 12h14 M12 5v14"/></svg></button>
      <button data-page="copy" aria-label="Duplicate page" title="Duplicate page"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16V5a2 2 0 0 1 2-2h9"/></svg></button>
      <button data-page="earlier" aria-label="Move page earlier" title="Move earlier"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg></button>
      <button data-page="later" aria-label="Move page later" title="Move later"><svg viewBox="0 0 24 24"><path d="m10 5 7 7-7 7"/></svg></button>
      <button data-page="remove" aria-label="Delete page" title="Delete page"><svg viewBox="0 0 24 24"><path d="M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7"/></svg></button>
    </div>
    <button class="start-show" aria-label="Present" title="Present"><svg viewBox="0 0 24 24"><path d="M6 4v16l14-8z"/></svg><span>Present</span></button>
  </div><div class="stage-foot"><span id="artboardInfo"></span><span class="notice" role="status"></span><div class="scale-control"><button class="zoom-out" aria-label="Zoom out">−</button><select aria-label="Canvas zoom" id="viewZoom"><option value=".5">50%</option><option value=".75">75%</option><option value="1" selected>Fit</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option><option value="4">400%</option></select><button class="zoom-in" aria-label="Zoom in">+</button></div></div></div>
  <aside class="stack" aria-label="Layer inspector">
    <section data-section="Layers" class="tool-panel">
      <div class="stack-actions"><h2>Layers <span class="stack-count"></span></h2></div>
      <input type="search" id="findLayer" aria-label="Find layer" placeholder="Find layer or folder">
      <ul class="layerlist"></ul><p class="stack-empty"></p>
    </section>
  </aside></div>`;
  const media=matchMedia('(min-width: 1100px)');
  const layers=host.querySelector('[data-section="Layers"]');
  const closeGallery=gallery(host);
  const controls=mountControls(host);
  let current='Templates';
  function arrange(){
    host.querySelector(media.matches?'.stack':'.stack-slot').append(layers);
    show(media.matches&&current==='Layers'?'Edit':current);
  }
  media.addEventListener('change',arrange);
  show.dispose=()=>{media.removeEventListener('change',arrange);closeGallery();controls.dispose()};
  function show(name){
    controls.reveal(name);
    if(name==='Layers'&&media.matches){
      host.querySelector('#findLayer').focus({preventScroll:true});
      return;
    }
    current=name;
    for(const node of host.querySelectorAll('[data-section]'))node.hidden=node!==layers?node.dataset.section!==name:!media.matches&&name!=='Layers';
    for(const node of host.querySelectorAll('[data-panel]'))node.setAttribute('aria-pressed',String(node.dataset.panel===name));
    host.querySelector('.controls').scrollTop=0;
  }
  for(const button of host.querySelectorAll('[data-panel],[data-open]'))button.onclick=()=>show(button.dataset.panel||button.dataset.open);
  arrange();
  return show;
}
