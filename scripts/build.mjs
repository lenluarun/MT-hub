import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';

await mkdir('dist/vendor', { recursive: true });
await Promise.all([
  ['pdfjs-dist/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs'],
  ['tesseract.js/dist/worker.min.js', 'ocr-worker.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
].map(([source, target]) => copyFile('node_modules/' + source, 'dist/vendor/' + target)));

const buildResult = await build({
  metafile: true,
  entryPoints: ['utilities.js'], outdir: 'dist', bundle: true, splitting: true,
  format: 'esm', minify: true, chunkNames: 'vendor/[name]-[hash]',
});
const chunks = new Set(Object.keys(buildResult.metafile.outputs));
for (const name of await readdir('dist/vendor')) {
  const path = 'dist/vendor/' + name;
  if (/-[A-Z0-9]{8}\.js$/.test(name) && !chunks.has(path)) await unlink(path);
}
const app = await readFile('dist/catalog.js', 'utf8');
for (const match of app.matchAll(/^\['([^']+)','([^']+)'/gm)) {
  const route = 'dist/tools/' + match[1];
  await mkdir(route, { recursive: true });
  let shell = await readFile('studios/tool.html', 'utf8');
  if (match[1] === 'photo-studio') shell = shell.replace('</head>', '<link rel="stylesheet" href="/studio.css"></head>');
  await writeFile(route + '/index.html', shell.replaceAll('{{title}}', match[2]).replace('{{slug}}',match[1]));
}

if (process.env.CF_PAGES_BRANCH === 'qa/studio-refresh') {
  const {execFileSync,spawn}=await import('node:child_process');
  const {mkdtemp}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {createRequire}=await import('node:module');
  const tmp = await mkdtemp(tmpdir()+'/mt-photo-');
  execFileSync('npm',['install','--prefix',tmp,'--ignore-scripts','--no-audit','--no-fund','--no-save','@sparticuz/chromium@141.0.0','playwright-core@1.56.1'],{stdio:'inherit'});
  const req=createRequire(tmp+'/index.cjs');
  const binary=req('@sparticuz/chromium').default || req('@sparticuz/chromium');
  const chromium=req('playwright-core').chromium;
  const local=spawn(process.execPath,['scripts/serve.mjs'],{stdio:'inherit',env:{PATH:process.env.PATH,PORT:'3318'}});
  let browser;
  try{
    browser=await chromium.launch({args:binary.args,executablePath:await binary.executablePath(),headless:true});
    const page=await browser.newPage({viewport:{width:1380,height:840}});
    page.setDefaultTimeout(5400);
    const problems=[];
    page.on("pageerror",e=>problems.push(String(e).slice(0,240)));
    const snap=async label=>{
      await page.waitForTimeout(260);
      const encoded=(await page.screenshot({type:'jpeg',quality:73})).toString('base64');
      for(let i=0;i<encoded.length;i+=1500)console.log('MTIMG '+label+' '+i+' '+encoded.slice(i,i+1500));
    };
    const check=(name,value)=>console.log('MTCHECK '+name+' '+JSON.stringify(value));
    try {
      await page.goto('http://127.0.0.1:3318/tools/photo-studio/');
      await page.waitForSelector('.photo:not([inert]) .pick-quick');
const panel=async name=>page.locator('[data-panel="'+name+'"]').click();
const wait=async()=>page.waitForSelector('.photo:not([inert]) .pick-quick',{state:'attached'});
const checkLayout=()=>page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...['.toolbar','.studio-bar','.designstage','.controls'].map(s=>{const e=document.querySelector(s);return e.scrollWidth-e.clientWidth})]);
for(const width of [320,375,390,720,721,768,840,900,1024,1100,1250,1440]){
  await page.setViewportSize({width,height:844});await page.waitForTimeout(100);
  check('layout',await checkLayout());
  if(width===390||width===768)await snap('phone'+width);
}
await page.setViewportSize({width:390,height:844});
await page.locator('.rail-more').click();await snap('alltools');await page.locator('.tools-grid').getByRole('button',{name:'Effects'}).click();
check('swatches',await page.locator('.look-sample').evaluateAll(nodes=>new Set(nodes.map(x=>x.style.backgroundImage)).size));
await page.locator('.tray-close').click();await page.locator('.focus-board').click();await panel('Templates');
await page.setViewportSize({width:1380,height:840});await page.reload();await wait();
const {checkEditor}=await import('../tests/editor.mjs');await checkEditor(page);check('integration','passed');
await page.reload();await wait();await panel('Templates');
await page.locator('#templateMode').selectOption('replace');
const templates=[];
for(let i=0;i<20;i++){
  await page.locator('[data-template="'+i+'"]').click();await wait();
  templates.push(await page.locator('.layerlist li').count());
}
check('templates',templates);
await panel('Elements');
const before=await page.locator('.layerlist li').count();
await page.locator('.shape-grid button').evaluateAll(buttons=>buttons.forEach(button=>button.click()));
check('graphics added',(await page.locator('.layerlist li').count())-before);
await panel('Layers');
await page.locator('#findLayer').fill("bloom");check('findLayer',await page.locator('.layerlist li').count());
await page.locator('[aria-label="Hide Bloom"]').click();await page.locator('.layer-filter').getByText('Hidden').click();
check("hidden",await page.locator('.layerlist li').count());
await page.locator('[aria-label="Show Bloom"]').click();check("visible",await page.locator('.layerlist li').count());
    }catch(e){check('problem',String(e).slice(0,580));await snap('error');throw e}
    finally{check('errors',problems)}
  }finally{local.kill();await browser?.close()}
}
