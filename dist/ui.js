// Shared UI for static tools and the editors they load on demand.
(() => {
  'use strict';
  const work = document.getElementById('work');
  const tool = document.body.dataset.tool;
  const entry = mods.find(([slug]) => slug === tool);
  const glyphs = {
    upload: 'M12 16V3m-5 5 5-5 5 5M4 14v4a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4',
    open: 'M3 10V6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v1M3 11h19l-2 9H4z',
    file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 12h6m-6 4h4',
    replace: 'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6m6 4a8 8 0 0 1-14 3l-2-3m0 6v-6h6',
    close: 'M6 6l12 12M6 18 18 6',
    settings: 'M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zm4 10h4v6h-4z',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    back: 'M20 12H4m7-7-7 7 7 7',
    mark: 'M6 3h12v18l-6-4-6 4z',
    info: 'M12 11v5m0-9v.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'
  };
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function icon(name) {
    const n = node('span','ui-icon');
    n.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
    return n;
  }
  function button(cls, title, glyph) {
    const b = node('button',cls);
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label',title);
    b.append(icon(glyph));
    return b;
  }
  const back = document.querySelector('.directorylink');
  if (back) back.prepend(icon('back'));
  const labels = {
    'env-vault': ['Drop your file here','Environment or vault file','Choose file','document'],
    'alpha-cleaner': ['Drop your images here','One image or a whole batch','Choose images','image'],
    'silence-trimmer': ['Drop a recording here','Audio or video · WAV recommended','Choose recording','sound'],
    'svg-to-3d': ['Drop your artwork here','SVG with filled paths','Choose SVG','vector'],
    'thumbnail-preview': ['Drop a thumbnail here','One image · 16:9 works best','Choose image','image'],
    'invoice-ocr': ['Drop your receipts here','One or more receipt photos','Choose photos','image'],
    'contract-scanner': ['Drop your contract here','PDF or TXT · Text documents','Choose document','document'],
    'spreadsheet-cleaner': ['Drop your spreadsheet here','CSV with column headers','Choose CSV','table']
  };
  function art(kind) {
    const illustration = node('span','pick-art');
    illustration.setAttribute('aria-hidden','true');
    const marks = {
      image:'<rect x="7" y="7" width="54" height="39" rx="5" fill="#d8e7ff"/><circle cx="46" cy="18" r="5.5" fill="#ffbe29"/><path d="M7 42 23 24q2-2 4 0l19 22H11q-4 0-4-4Z" fill="#3b68bd"/><path d="m26 46 18-16q2-2 4 0l13 12q0 4-4 4Z" fill="#668ff0"/>',
      document:'<path d="M13 13h29M13 24h42M13 34h34M13 43h18" stroke="#526daa" stroke-width="4" stroke-linecap="round"/>',
      sound:'<path d="M10 24v6m8-14v22m8-30v38m8-26v14m8-21v28m8-20v12m8-10v8" stroke="#8259cc" stroke-width="4.5" stroke-linecap="round"/>',
      table:'<rect x="9" y="8" width="50" height="38" rx="3" fill="#dcf4e6"/><path d="M9 20h50M9 32h50M26 18v28M43 18v28" stroke="#589978" stroke-width="2"/><path d="M9 18V11q0-3 3-3h44q3 0 3 3v7Z" fill="#238456"/>',
      vector:'<path d="M10 36Q34-12 58 36M10 36 34 12 58 36" stroke="#c36433" stroke-width="3" fill="none"/><path d="m34 11 12 17-12 15-12-15z" fill="#ed8744"/><circle cx="34" cy="27" r="4" fill="white"/>'
    };
    illustration.innerHTML = '<svg viewBox="0 0 124 88" fill="none" stroke="none"><path d="M11 52h8m-4-4v8m90-37h10m-5-5v10" stroke="#929ba3" stroke-width="2" stroke-linecap="round"/><path d="M19 10v11m-5-5.5h10" stroke="#edb716" stroke-width="2.6" stroke-linecap="round"/><rect x="24" y="14" width="69" height="55" rx="9" transform="rotate(-12 58 40)" fill="#ffd236" stroke="#e4b628"/><g transform="translate(31 17) rotate(8 34 27)"><rect width="68" height="54" rx="8" fill="white" stroke="#c3cbd3"/>'+marks[kind]+'</g><circle cx="92" cy="64" r="16" fill="#1b2227" stroke="#fff" stroke-width="3"/><path d="M92 70V58m-5 5 5-5 5 5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return illustration;
  }
  function bytes(n) {
    const units = ['B','KB','MB','GB','TB'];
    const i = Math.min(units.length-1,Math.floor(Math.log(Math.max(1,n))/Math.log(1024)));
    return Number((n/1024**i).toFixed(i?1:0))+' '+units[i];
  }
  function allowed(file, accept) {
    const type = file.type.toLowerCase(), name = file.name.toLowerCase();
    const fallback = {image:/\.(jpe?g|jfif|webp|gif|bmp|avif|png|svg|ico|heic|tiff?)$/,audio:/\.(wav|m4a|flac|mp3|aac|ogg|opus|aiff)$/,video:/\.(mp4|mkv|mov|webm|avi|m4v)$/};
    return accept.toLowerCase().split(',').some(s => {
      const rule = s.trim();
      if (!rule || rule==='*' || rule==='*/*') return true;
      if (rule.startsWith('.')) return name.endsWith(rule);
      if (rule.endsWith('/*')) return type.startsWith(rule.slice(0,-1)) ||
        ((!type||type==='application/octet-stream') && fallback[rule.split('/')[0]]?.test(name));
      return type===rule || ((!type||type==='application/octet-stream') &&
        name.endsWith('.'+rule.split('/')[1])) || (rule==='image/jpeg' && /\.jpe?g$/.test(name));
    });
  }
  function setFiles(input, files) {
    const data = new DataTransfer();
    files.forEach(f => data.items.add(f));
    input.files = data.files;
  }
  function dropTarget(element, input, report) {
    const isFile = e => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const reset = () => element.classList.remove('drag-here');
    for (const event of ['dragenter','dragover']) element.addEventListener(event,e => {
      if (!isFile(e)) return;
      e.preventDefault();
      if (!input.disabled && !input.closest('[inert]')) {
        e.dataTransfer.dropEffect = 'copy';
        element.classList.add('drag-here');
      }
    });
    element.addEventListener('dragleave',e => {if(!element.contains(e.relatedTarget)) reset()});
    element.addEventListener('drop',e => {
      reset();
      if (!isFile(e)) return;
      e.preventDefault();
      if (element.classList.contains('designstage')) e.stopImmediatePropagation();
      if (input.disabled || input.closest('[inert]')) return;
      put(input,Array.from(e.dataTransfer.files),report);
    },true);
  }
  function put(input, files, report) {
    if (!files.length) return report('Select files instead of a folder.');
    if (!input.multiple && files.length>1) return report('Choose one file at a time.');
    try { setFiles(input,files) }
    catch { return report('Use the file picker to choose a file on this device.') }
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  // Browser-only handoff between this directory and the chosen tool tab.
  // The random channel name lives in a fragment. File data never goes in the URL.
  function routeFiles(files) {
    if (!files.length) return [];
    const all=spec=>files.every(f=>allowed(f,spec));
    const routes=[];
    const single=files.length===1;
    function add(slug,task,field='file') { routes.push({slug,task,field}) }
    if (all('image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif')) {
      add('photo-studio','Edit in Photo Studio','images');
    }
    if (single && all('.svg')) add('svg-to-3d','Turn an SVG into a 3D model');
    if (single && all('.psd')) add('photo-studio','Open Photoshop layers','psdFile');
    if (all('image/*')) {
      add('alpha-cleaner','Remove a solid background');
      if (single) add('thumbnail-preview','Preview a video thumbnail');
      add('invoice-ocr','Read receipt photos');
    }
    if (single && all('audio/*,video/*')) add('silence-trimmer','Find quiet sections');
    if (single && all('.pdf,.txt')) add('contract-scanner','Review a contract');
    if (single && all('.csv')) add('spreadsheet-cleaner','Clean a spreadsheet');
    if (single && /(^|\.)env(\.|$)|\.vault$/i.test(files[0].name)) add('env-vault','Encrypt or open a vault');
    return routes;
  }
  function fileChooser() {
    const opener=document.querySelector('.start-files');
    if (!opener || typeof BroadcastChannel!=='function' || !crypto.getRandomValues) {
      const copy=document.querySelector('.herotext p');
      if(copy)copy.textContent='Design a cover, clean up a spreadsheet or test an API. Explore all 17 tools in your browser.';
      return;
    }
    const input=opener.querySelector('input'), hero=opener.closest('.hero');
    const dialog=document.getElementById('tool-match');
    const options=dialog.querySelector('.matches');
    const status=dialog.querySelector('.match-status');
    const summary=dialog.querySelector('.match-summary');
    let channel,timer;
    function disconnect(){
      clearTimeout(timer);
      channel?.close();
      channel=null;
    }
    function finish(){
      disconnect();
      options.replaceChildren();
      status.textContent='';
      summary.textContent='';
      input.value='';
    }
    dialog.addEventListener('close',finish);
    dialog.querySelector('button').onclick=()=>dialog.close();
    function show(files,message) {
      finish();
      if (!dialog.open) dialog.showModal();
      const choices=routeFiles(files);
      dialog.querySelector('#match-title').textContent=choices.length?'Choose a tool':'No matching tools';
      summary.textContent=files.length===1?files[0].name+' · '+bytes(files[0].size):
        files.length?files.length+' files · '+bytes(files.reduce((n,f)=>n+f.size,0)):'';
      status.textContent=message || (choices.length?'Your files open in a new tab and stay on this device.':
        files.length>1?'Try one file, or choose a batch of photos.':'Choose a photo, recording, SVG, PSD, CSV, PDF, TXT or vault file.');
      for(const {slug,task,field} of choices) {
        const item=mods.find(m=>m[0]===slug);
        const link=node('a','match-link');
        const mark=node('span','modicon');
        mark.innerHTML=svg(item[5]);
        const details=node('span','match-text');
        details.append(node('strong','',task),node('small','',item[1]));
        link.dataset.group=item[3];
        const key=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        link.href='/tools/'+slug+'/#pick-'+key;
        link.target='_blank';
        link.rel='noopener';
        link.append(mark,details,icon('back'));
        link.onclick=()=>{
          disconnect();
          channel=new BroadcastChannel('mt-files-'+key);
          channel.onmessage=e=>{
            if(e.data==='ready')channel.postMessage({field,files});
            if(e.data==='received')dialog.close();
          };
          status.textContent='Opening '+item[1]+'…';
          timer=setTimeout(()=>{
            disconnect();
            status.textContent='The tool has not received the files. Allow new tabs or choose files inside the tool.';
          },30000);
        };
        options.append(link);
      }
    }
    input.onchange=()=>{if(input.files.length)show(Array.from(input.files))};
    dropTarget(hero,input,text=>show([],text));
    opener.hidden=false;
    hero.classList.add('supports-files');
  }
  if(!work){fileChooser();return}
  function receiveFiles() {
    const key=location.hash.match(/^#pick-([a-f0-9]{32})$/);
    if (!key || typeof BroadcastChannel!=='function') return;
    history.replaceState(history.state,'',location.pathname+location.search);
    const channel=new BroadcastChannel('mt-files-'+key[1]);
    const timeout=setTimeout(()=>{
      channel.close();
      const fallback=node('p','handoff-notice','Choose the file again here to get started.');
      work.prepend(fallback);
    },30000);
    channel.onmessage=e=>{
      const {files,field}=e.data||{};
      if(!Array.isArray(files) || !files.length || !files.every(f=>f instanceof File) ||
        !routeFiles(files).some(r=>r.slug===tool && r.field===field))return;
      const input=field==='file'?work.querySelector('form [type=file]'):work.querySelector('#'+field);
      if (!input || input.closest('[inert]')) return;
      clearTimeout(timeout);
      // Older cached editors start with a sample design.
      if(field==='images' && !input.dataset.openDesign)work.querySelector('[data-a=blank]')?.click();
      put(input,files,text=>{
        const status=work.querySelector('.pick-status,.notice');
        if(status) status.textContent=text;
      });
      channel.postMessage('received');
      channel.close();
    };
    channel.postMessage('ready');
  }

  // Non-utility inputs immediately import into an editor. Keep their native change handlers.
  function editorInput(input) {
    const label = input.closest('label');
    if (!label || label.dataset.picker) return;
    const studio = input.closest('.studio');
    if (!studio) return;
    const report = text => { const area=studio.querySelector('.notice'); if(area) area.textContent=text };
    const name = label.textContent.trim(), photos = input.id==='images';
    const logo = !input.hasAttribute('data-load') && studio.classList.contains('receipt');
    input.setAttribute('aria-label',name);
    label.dataset.picker = 'editor';
    if (photos || logo) {
      label.classList.add('pick-zone','pick-small');
      const copy = node('span','pick-copy',photos?'Drop photos here':'Business logo');
      const hint = node('span','pick-hint',logo?'PNG, JPG or WebP':'JPG, PNG, WebP, GIF, AVIF or BMP');
      const action = node('span','pick-action',photos?'Import photos':'Choose logo');
      action.prepend(icon('upload'));
      label.replaceChildren(art('image'),copy,hint,action,input);
    } else {
      label.classList.add('pick-inline');
      label.prepend(icon(input.id==='replaceImage'?'replace':'open'));
      label.title = name+' · '+(input.id==='replaceImage'?'Choose or drop an image':input.accept.toUpperCase());
    }
    label.addEventListener('change',e => {
      const bad = Array.from(input.files).find(f => !allowed(f,input.accept));
      if (!bad) return;
      e.stopImmediatePropagation();
      input.value='';
      report('Check the file type for '+bad.name+'. Choose '+input.accept.replaceAll('image/','').replaceAll(',',', ')+'.');
    },true);
    dropTarget(label,input,report);
    if (photos) {
      const shortcut=button('pick-quick','Upload photos','upload');
      shortcut.append('Upload');
      shortcut.onclick=()=>input.click();
      shortcut.title='Upload photos as layers';
      const bar=studio.querySelector('.toolbar');
      bar?.prepend(shortcut);
      dropTarget(shortcut,input,report);
      const stage=studio.querySelector('.designstage');
      if (stage) dropTarget(stage,input,report);
    }
  }

  function filePanel(form, input, tip) {
    const [title,hint,action,kind]=labels[tool];
    const label=input.closest('label'), original=label.textContent.trim();
    const panel=node('section','file-panel');
    const area=node('div','file-area');
    const heading=node('span','pick-copy',title);
    const note=node('span','pick-hint',hint);
    const cta=node('span','pick-action',action);
    const files=node('ul','picked-files');
    const status=node('div','pick-status');
    const info=node('div','pick-privacy','Processed on this device');
    const tools=node('div','pick-tools');
    const summary=node('span','pick-summary');
    const clear=button('pick-clear','Clear selection','close');
    const result=work.querySelector('#result');
    let selected=[], previousUrls=[];
    clear.append('Clear all');
    clear.onclick=()=>replace([]);
    files.setAttribute('aria-label','Selected files');
    status.setAttribute('role','alert');
    summary.setAttribute('role','status');
    tools.append(summary,clear);
    label.dataset.picker='tool';
    label.className='pick-zone';
    label.dataset.kind=kind;
    input.setAttribute('aria-label',original);
    note.id='pick-types';
    input.setAttribute('aria-describedby',note.id);
    cta.prepend(icon('upload'));
    label.replaceChildren(art(kind),heading,note,cta,input);
    info.prepend(icon('lock'));
    area.append(label,status,tools,files,info);
    panel.append(area,tip);
    const fail = message => { status.textContent=message };
    function release() {
      for (const url of previousUrls) URL.revokeObjectURL(url);
      previousUrls=[];
    }
    function paint() {
      release();
      const count=selected.length;
      files.replaceChildren();
      label.classList.toggle('has-files',count>0);
      heading.textContent=count?(input.multiple?'Add more files':'Change file'):title;
      cta.lastChild.textContent=count?(input.multiple?'Add files':'Replace'):action;
      tools.hidden=!count;
      files.hidden=!count;
      clear.hidden=count<2;
      summary.textContent=count?count+(count===1?' file':' files')+' · '+bytes(selected.reduce((n,f)=>n+f.size,0)):'';
      selected.forEach((file,i)=>{
        const row=node('li','pick-row');
        const details=node('span','pick-details');
        details.append(node('b','',file.name),node('small','',bytes(file.size)));
        details.title=file.name;
        const tile=node('span','pick-preview');
        tile.append(icon('file'));
        if (kind==='image' && file.type.startsWith('image/')) {
          const img=new Image();
          img.alt='';
          img.decoding='async';
          img.loading='lazy';
          img.onerror=()=>img.remove();
          img.src=URL.createObjectURL(file);
          previousUrls.push(img.src);
          tile.append(img);
        }
        const remove=button('pick-remove','Remove '+file.name,'close');
        remove.onclick=()=>{
          if (replace(selected.filter((_,j)=>i!==j))) {
            (files.children[Math.min(i,selected.length-1)]?.querySelector('button')||input).focus();
          }
        };
        row.append(tile,details,remove);
        files.append(row);
      });
    }
    function replace(list) {
      try { setFiles(input,list) }
      catch {
        if (list.length) { fail('Use the file picker to replace these files.');return false }
        input.value='';
      }
      selected=list;
      fail('');
      result.replaceChildren();
      paint();
      return true;
    }
    input.addEventListener('change',()=>{
      const incoming=Array.from(input.files);
      if (!incoming.length) { replace([]);return }
      const bad=incoming.find(f=>!allowed(f,input.accept));
      if (bad) {
        try { setFiles(input,selected) } catch { input.value='';selected=[];paint() }
        fail('Could not add “'+bad.name+'”. '+hint+'.');
        return;
      }
      if (input.multiple && selected.length) {
        const next=selected.slice();
        for (const f of incoming) {
          if (!next.some(item=>item.name===f.name && item.lastModified===f.lastModified && item.size===f.size)) next.push(f);
        }
        const repeated=next.length<selected.length+incoming.length;
        if (replace(next)) {
          if (repeated) fail('Skipped files that were already selected.');
          return;
        }
      }
      selected=incoming;
      fail('');
      result.replaceChildren();
      paint();
    });
    dropTarget(area,input,fail);
    if (kind==='image') {
      const paste=node('span','pick-paste','You can also paste an image');
      label.insertBefore(paste,input);
      document.addEventListener('paste',e=>{
        if (!input.isConnected || document.querySelector('dialog[open]') || form.getAttribute('aria-busy')==='true' ||
          e.target.closest('textarea,[contenteditable=true],input:not([type=file])')) return;
        const incoming=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
        if (incoming.length) {e.preventDefault();put(input,incoming,fail)}
      });
    }
    window.addEventListener('pagehide',e=>{if(!e.persisted)release()});
    input.addEventListener('invalid',()=>fail('Choose a file to get started.'));
    form.addEventListener('reset',()=>queueMicrotask(()=>replace([])));
    paint();
    return panel;
  }

  function layout(form) {
    if (form.dataset.ready || !entry) return;
    form.dataset.ready='true';
    work.classList.add('simple-workspace');
    work.dataset.group=entry[3];
    const intro=node('div','tool-intro');
    const brand=node('span','modicon');
    brand.innerHTML=svg(entry[5]);
    const text=node('div','tool-intro-text');
    const category=work.querySelector('.eyebrow');
    category.textContent=groups[entry[3]];
    const heading=work.querySelector('h2'), summary=work.querySelector('p');
    const title=node('h1','tool-title',heading.textContent);
    heading.replaceWith(title);
    text.append(category,title);
    const favorite=button('tool-favorite','Save tool','mark');
    function updateFavorite(toggle) {
      let values=[];
      try {
        const stored=JSON.parse(localStorage.getItem('synth.saved')||'[]');
        if(Array.isArray(stored))values=stored;
        if(toggle) {
          values=values.includes(tool)?values.filter(s=>s!==tool):[...values,tool];
          localStorage.setItem('synth.saved',JSON.stringify(values));
        }
      } catch { favorite.hidden=true;return }
      const active=values.includes(tool);
      favorite.setAttribute('aria-pressed',String(active));
      favorite.title=active?'Remove from saved tools':'Save tool';
      favorite.setAttribute('aria-label',favorite.title);
    }
    favorite.onclick=()=>updateFavorite(true);
    updateFavorite(false);
    intro.append(brand,text,favorite);
    summary.classList.add('tool-summary');
    work.prepend(intro);
    const tip=work.querySelector('.helpnote');
    tip.prepend(icon('info'));
    const run=form.querySelector('.run');
    const file=form.querySelector('input[type=file]');
    if (file && labels[tool]) {
      const fileBlock=filePanel(form,file,tip);
      const options=node('section','file-settings');
      if (form.children.length>1) {
        const optionTitle=node('h2','settings-title','Options');
        optionTitle.prepend(icon('settings'));
        options.append(optionTitle);
      }
      options.append(...Array.from(form.children));
      form.append(fileBlock,options);
      form.classList.add('file-workflow');
      if(options.children.length===1)form.classList.add('single-action');
    } else {
      form.classList.add('plain-workflow');
      form.append(tip);
    }
    const result=document.getElementById('result');
    result.tabIndex=-1;
    const checked=()=>{
      form.setAttribute('aria-busy',String(run.disabled));
      for (const n of form.querySelectorAll('.file-panel')) n.inert=run.disabled;
      if (!run.disabled && result.textContent && result.getBoundingClientRect().top>innerHeight-75) {
        result.scrollIntoView({block:'nearest'});
      }
    };
    new MutationObserver(checked).observe(run,{attributes:true,attributeFilter:['disabled']});
  }
  // Utilities mount synchronously. Editors rebuild controls after project imports.
  function scan(root) {
    if (root.nodeType!==1) return;
    const form=root===work?work.querySelector(':scope > form:not([data-ready])'):
      root.matches('#work > form:not([data-ready])')?root:null;
    if (form) layout(form);
    if (root.matches('input[type=file]')) editorInput(root);
    else if(root.childElementCount) for (const input of root.querySelectorAll('input[type=file]')) editorInput(input);
  }
  scan(work);
  new MutationObserver(changes=>{
    for (const change of changes) for (const child of change.addedNodes) {
      if (child.nodeType===1 && child.isConnected) scan(child);
    }
  }).observe(work,{childList:true,subtree:true});
  if(location.hash.startsWith('#pick-')){
    const ready=()=>work.querySelector('form[data-ready] [type=file],.photo:not([inert]) #images');
    if(ready())receiveFiles();
    else{
      const observer=new MutationObserver(()=>{
        if(ready()){observer.disconnect();receiveFiles()}
      });
      observer.observe(work,{childList:true,subtree:true,attributes:true,attributeFilter:['inert']});
      setTimeout(()=>observer.disconnect(),30000);
    }
  }
})();
