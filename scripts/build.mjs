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

if(process.env.CF_PAGES_BRANCH === 'qa/live-studio'){
const check=(name,value)=>console.log('MTCHECK '+name+' '+JSON.stringify(value));
const families=["DM Sans","Space Grotesk","Playfair Display","Bebas Neue","Anton","Montserrat","Lobster","Pacifico","Caveat","Dancing Script","Oswald","Abril Fatface","Bangers","Fredoka","Space Mono","Lora","Righteous","Permanent Marker"];
const keys=families.map(f=>f.toLowerCase().replaceAll(' ','-'));
const {execFileSync}=await import('node:child_process');
const {mkdtemp}=await import('node:fs/promises');
const dir=await mkdtemp('/tmp/studio-type-');
execFileSync('npm',['install','--prefix',dir,'--no-save','--no-audit','--no-fund','--ignore-scripts',...keys.map(k=>'@fontsource/'+k)],{stdio:'inherit'});
const metadata=[];
for(const [i,key] of keys.entries()){
 const root=dir+'/node_modules/@fontsource/'+key;
 const font=await readFile(root+'/files/'+key+'-latin-400-normal.woff2');
 const license=await readFile(root+'/LICENSE','utf8');
 const pkg=JSON.parse(await readFile(root+'/package.json','utf8'));
 metadata.push([key,pkg.version,license]);
 const data=font.toString('base64');
 for(let j=0;j<data.length;j+=1500)console.log('TYPEFILE '+i+' '+j+' '+data.slice(j,j+1500));
 check("type",[i,key,font.length]);
}
const info=Buffer.from(JSON.stringify(metadata)).toString('base64');
for(let j=0;j<info.length;j+=1500)console.log('TYPEFILE 99 '+j+' '+info.slice(j,j+1500));
}
