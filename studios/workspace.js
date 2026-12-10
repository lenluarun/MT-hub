const icons = {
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
const titles={Edit:'Layer properties',Looks:'Photo looks',Elements:'Photos & shapes',Canvas:'Document setup'};
const button=(cmd,label)=>'<button data-a="'+cmd+'">'+label+'</button>';
const panel=(name,contents)=>'<section class="tool-panel" data-section="'+name+'" hidden><h2>'+(titles[name]||name)+'</h2>'+contents+'</section>';
const upload=(id,title,types,multiple='')=>'<label class="filebutton">'+title+'<input id="'+id+'" type="file" accept="'+types+'" '+multiple+'></label>';
export const templates=['Alpine journal','Editorial cover','Event poster','Sale announcement'];
export const looks=['Original','Monochrome','Sepia','Vintage','Kodachrome','Technicolor','Polaroid','Brownie','Negative'];
export function workspace(host){
  const rail=Object.entries(icons).map(([name,path])=>'<button data-panel="'+name+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'+name+'</button>').join('');
  const cards=templates.map((name,i)=>'<button class="template-card" data-template="'+i+'"><span class="cover cover-'+i+'" aria-hidden="true"><b>'+['Altitude','Field notes','After hours','Sale.'][i]+'</b></span>'+name+'</button>').join('');
  host.innerHTML=`<header class="studio-bar"><h1>Photo Studio</h1><label class="docname"><input id="designName" aria-label="Design name" value="Alpine journal"></label><div class="history">${button('undo','Undo')}${button('redo','Redo')}</div><button class="studio-download" data-open="Export">Download ↓</button></header>
  <div class="studiolayout"><nav class="studio-rail" aria-label="Studio tools">${rail}</nav>
  <aside class="controls">
  ${panel('Templates','<p>Choose a design to add its editable layers.</p><div class="card-grid">'+cards+'</div>')}
  ${panel('Canvas','<label>Canvas preset<select id="preset"></select></label><div class="pair"><label>Width (px)<input id="dw" type="number" min="16" max="4096"></label><label>Height (px)<input id="dh" type="number" min="16" max="4096"></label></div>'+button('resize','Resize canvas')+'<div class="pair"><label>Background<input id="bg" type="color" value="#ffffff"></label><label><input id="transparent" type="checkbox"> Transparent</label></div><div class="row">'+button('grid','Grid')+button('snap','Snap to grid')+'</div><h3>Project</h3><div class="row">'+upload('project','Open project','.json')+upload('psdFile','Open PSD','.psd')+button('blank','New blank design')+button('flatten','Flatten canvas')+'</div>')}
  ${panel('Elements',upload('images','Import photos','image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp','multiple')+'<h3>Shapes</h3><div class="shape-grid">'+['rect','circle','triangle','star','hexagon','arrow','diamond','pentagon','burst','chevron'].map((id,i)=>button(id,['Rectangle','Ellipse','Triangle','Star','Hexagon','Arrow','Diamond','Pentagon','Sunburst','Chevron'][i])).join('')+'</div>')}
  ${panel('Text','<div class="type-grid">'+button('text','Add text')+button('display','Display title')+button('subtitle','Subtitle')+button('caption','Caption')+button('quote','Pull quote')+'</div>')}
  ${panel('Draw','<label>Brush color<input id="brushColor" type="color" value="#172323"></label><label>Brush width<input id="brushWidth" type="number" min="1" max="160" value="12"></label>'+button('draw','Draw with brush'))}
  ${panel('Edit','<div id="properties"></div>')}
  ${panel('Cleanup','<div id="cleanupTools"></div>')}
  ${panel('Looks','<p id="lookHint"></p><div class="look-grid">'+looks.map((name,i)=>'<button data-look="'+name+'"><span class="look-sample look-'+i+'"></span>'+name+'</button>').join('')+'</div>'+button('enhance','Enhance contrast & color'))}
  ${panel('Palette','<label>Apply color to<select id="colorTarget"><option>Canvas background</option><option>Layer fill</option><option>Brush</option></select></label><label>Custom color<input id="studioColor" type="color" value="#254e51"></label>'+button('useColor','Apply color')+'<h3>Swatches</h3><div class="swatches"></div>'+button('sample','Sample design colors'))}
  ${panel('Layers','<label>Find layer<input type="search" id="findLayer" placeholder="Name or folder"></label><ul class="layerlist"></ul>')}
  ${panel('Export','<label>File format<select aria-label="Design export format" id="format"></select></label><label id="qualitywrap" hidden>Image quality<input id="quality" type="range" min="10" max="100" value="94"></label><p class="noteformat"></p><div class="row">'+button('export','Export design')+'<button id="savePSD">Save for Photoshop</button></div>')}
  </aside><div class="stage"><div class="row toolbar"><button data-open="Edit">Edit layer</button><button data-open="Cleanup" id="cleanPhoto">Clean up</button><button data-open="Looks" id="photoLooks">Looks</button>${upload('replaceImage','Replace photo','image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp')}${button('duplicate','Duplicate')}${button('delete','Delete layer')}<label><select aria-label="Canvas zoom" id="viewZoom"><option value="1">Fit</option><option value=".5">50% of fit</option><option value="1.5">150% of fit</option><option value="2">200% of fit</option><option value="3">300% of fit</option></select></label></div><div class="designstage"><canvas aria-label="Design canvas"></canvas></div><div class="stage-foot"><span id="artboardInfo"></span><span class="notice" role="status"></span></div></div></div>`;
  function show(name){
    for(const node of host.querySelectorAll('[data-section]'))node.hidden=node.dataset.section!==name;
    for(const node of host.querySelectorAll('[data-panel]'))node.setAttribute('aria-pressed',String(node.dataset.panel===name));
    host.querySelector('.controls').scrollTop=0;
  }
  for(const button of host.querySelectorAll('[data-panel],[data-open]'))button.onclick=()=>show(button.dataset.panel||button.dataset.open);
  show('Templates');
  return show;
}
