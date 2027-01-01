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

if(process.env.CF_PAGES_BRANCH === 'qa/studio-refresh'){
const check=(name,value)=>console.log('MTCHECK '+name+' '+JSON.stringify(value));
const entry=(await readFile('dist/utilities.js','utf8'));
const studio=entry.match(/vendor\/photo-[A-Z0-9]{8}\.js/)[0];
const asset='dist/'+studio;
const files=["dist/vendor/chunk-XPFBDZ7M.js","dist/vendor/chunk-JMYRVMJD.js","dist/vendor/chunk-XP5KEFF3.js","dist/vendor/movie-FVAECGS5.js","dist/vendor/psd-export-FA24DWGH.js","dist/vendor/psd-AMADJMHF.js"];
for(const [n,path] of files.entries()){
 const exact=await readFile(path);
 const base64=exact.toString('base64');
 check("staticFiles",[n+2,path,exact.length,exact.toString().match(/(?:vendor\/)?[a-zA-Z0-9.-]+-[A-Z0-9]{8}\.js/g)]);
 for(let i=0;i<base64.length;i+=1500)console.log('MTSTATIC '+(n+2)+' '+i+' '+base64.slice(i,i+1500));
}

}
