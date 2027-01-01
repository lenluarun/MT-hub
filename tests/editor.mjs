// With npm start running and Playwright for Node installed, run node tests/editor.mjs.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export async function checkEditor(page){
  const query=selector=>page.locator(selector);
  const panel=name=>query('[data-panel="'+name+'"]').click();
  const count=()=>query('.layerlist li').count();
  const ready=()=>page.waitForSelector('.photo:not([inert]) .pick-quick',{state:'attached'});
  const action=async name=>{
    await query('[data-a="'+name+'"]').click();
    await ready();
  };
  const download=async type=>{
    await panel('Export');
    await query('#format').selectOption(type);
    const [item]=await Promise.all([page.waitForEvent('download'),action('export')]);
    return readFile(await item.path());
  };
  await ready();
  assert.equal(await count(),6);
  assert.equal(await query('[data-template]').count(),20);
  assert.equal(await query('[data-shape]').count(),68);
  assert.equal(await query('[data-look]').count(),23);
  await panel('Looks');
  await query('[data-look="Cobalt"]').click();
  await query('#strength').fill('65');
  await query('#strength').dispatchEvent('change');
  assert.equal(await query('[data-look="Cobalt"]').getAttribute('aria-pressed'),'true');
  await panel('Templates');
  await query('[aria-label="Search templates"]').fill('Ocean');
  assert.equal(await query('.template-card:visible').count(),1);
  await query('#templateMode').selectOption('new');
  await query('.template-card:visible').click();
  await ready();
  assert.equal(await query('.page-list button').count(),2);
  await action('undo');
  assert.equal(await query('.page-list button').count(),1);
  await action('redo');
  assert.equal(await query('.page-list button').count(),2);
  await panel('Elements');
  await query('#findShape').fill('bloom');
  const before=await count();
  await query('[data-shape=bloom]').click();
  assert.equal(await count(),before+1);
  await panel('Looks');
  await query('[data-finish=Offset]').click();
  await panel('Edit');
  await query('[aria-label="Nudge right"]').click();
  await page.setViewportSize({width:390,height:844});
  await query('.rail-more').click();
  await query('.tools-grid').getByRole('button',{name:'Layers'}).click();
  await query('.tray-grow').click();
  await query('.inspect-current').click();
  await query('.preview-tools button').nth(2).click();
  await query('[aria-label="Change preview background"]').click();
  assert.equal(await query('.layer-full').getAttribute('data-bg'),'dark');
  await query('[aria-label="Next layer"]').click();
  await query('[aria-label="Close layer preview"]').click();
  await query('.tray-close').click();
  assert.equal(await query('.controls').isVisible(),false);
  await panel('Edit');
  assert.equal(await query('.controls').isVisible(),true);
  await query('.zoom-in').click();
  assert.equal(await query('#viewZoom').inputValue(),'1.25');
  const data=await download('Editable JSON');
  const design=JSON.parse(data);
  assert.equal(design.pages.length,2);
  const image=design.pages[0].canvas.objects.find(o=>o.type==='Image');
  assert.equal(image.adjustments.look,'Cobalt');
  assert.equal(image.adjustments.strength,65);
  const layer=design.pages[1].canvas.objects.at(-1);
  assert.equal(layer.layerName,'Bloom');
  assert.ok(layer.shadow.offsetX>0);
  await query('#project').setInputFiles({name:'design.json',mimeType:'application/json',buffer:data});
  await ready();
  assert.equal(await count(),before+1);
  assert.equal(await query('.page-list button').count(),2);
  const png=await download('PNG');
  assert.equal(png.readUInt32BE(16),1080);
  assert.equal(png.readUInt32BE(20),1350);
  for(const width of [320,390,720,768,1100,1280]){
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width);
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto('http://127.0.0.1:3000/tools/photo-studio/');
    await checkEditor(page);
    assert.deepEqual(errors,[]);
    console.log('Photo Studio checks passed.');
  }finally{await browser.close()}
}
