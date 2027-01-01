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
const status=await page.goto('https://mt-hub.lenlu.me/tools/photo-studio/',{waitUntil:'domcontentloaded'});
await page.waitForSelector('.photo:not([inert]) .inspect-current',{timeout:15000});
check('liveSite',{status:status.status(),title:await page.title(),url:page.url()});
check('assets',await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/studio\.css|\/photo-[A-Z0-9]{8}\.js/.test(r.name)).map(r=>r.name)));check('catalog',await page.evaluate(()=>['[data-template]','[data-shape]','[data-look]','[data-finish]'].map(s=>document.querySelectorAll(s).length)));
await page.setViewportSize({width:390,height:844});
await page.locator('[data-panel=Templates]').click();
await page.locator('[data-template="7"]').click();
await page.waitForSelector('.photo:not([inert]) .pick-quick');
await page.locator('[data-panel=Elements]').click();
await page.locator('[data-shape=bloom]').click();
await page.locator('[data-panel=Looks]').click();
await page.locator('[data-finish=Offset]').click();
await page.locator('[data-panel=Layers]').click();
await page.locator('.inspect-current').click();
check('livePreview',await page.locator('.isolate .share-heading strong').innerText());
await page.locator('.isolate [aria-label="Close layer preview"]').click();
await page.locator('[data-panel=Export]').click();
await page.locator('#format').selectOption('PNG');
const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-a=export]').click()]);
check('liveFile',[file.suggestedFilename(),(await readFile(await file.path())).length]);
    }catch(e){check('problem',String(e).slice(0,580));await snap('error');throw e}
    finally{check('errors',problems)}
  }finally{local.kill();await browser?.close()}
}
