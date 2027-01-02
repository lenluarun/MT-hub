import {mkdir,writeFile} from 'node:fs/promises';
import {topics} from '../studios/guide-content.mjs';

const tools=[
  ['receipt-builder','Receipt & Bill Generator','Choose Receipt, Invoice or Estimate. Add your logo, business details, dates and line items. Check quantities, discounts, taxes and the payment total in the preview. Print or export a PDF or image for the customer. Save Editable JSON to revise it later.'],
  ['model-comparator','LLM Model Comparator','Enter a test prompt and one chat completions URL and model ID per line. Supply an API key only for a single trusted origin. Compare responses and latency. The configured services receive your prompt and must allow browser requests.'],
  ['error-explainer','Stack Trace Explainer','Paste the compiler error, stack trace or build log. Remove secrets first. Choose Explain error, then check the suggested cause against the first relevant line of your own code.'],
  ['env-vault','Environment Vault','Choose Encrypt, select an environment file and enter a strong passphrase. Use Process locally to save a protected copy. Choose Decrypt with that copy and the same passphrase to restore it. Store the passphrase separately.'],
  ['webhook-replay','Webhook Replay Sandbox','Use a local test receiver you control. Enter the raw test payload, optional JSON headers and a localhost destination. Supply the GitHub HMAC secret if verifying a test signature. Verify and replay sends a POST to the selected receiver.'],
  ['alpha-cleaner','Background & Alpha Cleaner','Upload one or more images. Choose white or black as the background, then adjust color tolerance. Select a maximum edge and transparent PNG or WebP. Run Clean images and check edges before using the batch.'],
  ['silence-trimmer','Auto-Silence Trimmer','Choose a recording your browser can decode. Set a silence threshold and minimum pause length. Export cut timeline and review the suggested ranges in your editing workflow. The source recording stays intact.'],
  ['svg-to-3d','SVG-to-3D Extruder','Upload an SVG with closed paths. Set extrusion depth, bevel and roughness. Choose GLB or OBJ, then Render mesh. Inspect the downloaded model before using it in a scene.'],
  ['thumbnail-preview','Thumbnail & Title Preview','Upload artwork, type the video title and choose light or dark appearance. Select Preview thumbnail. Check the title length, small-screen readability and contrast.'],
  ['invoice-ocr','Receipt & GST Converter','Upload clear, upright receipt or invoice images. Choose XLSX or CSV and extract receipt data. Compare every amount, supplier ID and tax field with the originals before filing.'],
  ['contract-scanner','Contract Red Flag Scanner','Select a text-based PDF or TXT contract. Choose Scan clauses to find payment, ownership and termination language. Read the surrounding terms and seek qualified advice for important decisions.'],
  ['upi-qr','UPI Payment QR Generator','Enter your UPI ID and payee name. Optionally add an INR amount and invoice reference. Generate the payment QR and verify the payee and amount in a trusted payment app before sharing.'],
  ['spreadsheet-cleaner','Spreadsheet Cleaner','Upload a CSV with column headers. Choose the source date order and select Clean spreadsheet. Review duplicates, phone numbers and missing values against the original before importing the output.'],
  ['lecture-notes','Lecture Timestamp Notes','Paste a YouTube lecture URL, enter the time in seconds and add a note or code snippet. Save each timestamp locally. Export Markdown to keep a portable record.'],
  ['tab-bundler','Tab Session Bundler','Name the session. Enter one HTTP or HTTPS URL per line, optionally followed by a note. Export session to make a Markdown digest. Review private links before forwarding it.'],
  ['job-tracker','Application Tracker','Enter the role, company and job description. Paste your résumé if you want a keyword comparison. Pick the application stage and save. Records are local to this browser.']
];
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const groups=[...new Set(topics.map(t=>t[0])),'Other tools'];
const card=(title,steps,path)=>'<article><h3>'+escape(title)+'</h3><ol>'+steps.map(step=>'<li>'+escape(step)+'</li>').join('')+'</ol>'+
  (path?'<a href="/tools/'+path+'/">Open tool →</a>':'')+'</article>';
const sections=groups.map((group,i)=>{
  const contents=group==='Other tools'?tools.map(([path,title,step])=>card(title,[step],path)):
    topics.filter(([g])=>g===group).map(([,title,,steps])=>card(title,steps));
  return '<section id="part-'+i+'"><h2><span>0'+(i+1)+'</span>'+group+'</h2>'+contents.join('')+'</section>';
}).join('');
const menu=groups.map((group,i)=>'<a href="#part-'+i+'">'+group+'</a>').join('');
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Feature guide · MT HUB</title>
<style>
*{box-sizing:border-box}html{scroll-padding-top:18px}body{margin:0;background:#faf9f6;color:#17172b;font:16px/1.6 system-ui,sans-serif}
a{color:#5432bd;text-decoration:none;font-weight:650}a:hover{text-decoration:underline}
header{background:#181821;color:white}header div,main{width:min(1080px,91%);margin:auto}
header div,header a{display:flex;align-items:center;gap:10px}header div{height:72px;justify-content:space-between}
header a{color:white;font-size:20px;font-weight:820;letter-spacing:-.8px}
header b{font:italic 900 16px system-ui;background:#ffda30;color:#131326;border-radius:9px;padding:7px 5px}
button{border:0;background:#ffda30;color:#151521;font:650 14px system-ui;border-radius:9px;padding:10px 16px;cursor:pointer}
.intro{border-radius:24px;background:#eee9ff;padding:42px 6%;display:flex;align-items:center;justify-content:space-between;margin:32px 0 35px;gap:60px}
.intro div{max-width:590px}.intro small{font-size:12px;letter-spacing:2px;font-weight:800;color:#5639ae}
h1{font-size:clamp(38px,6vw,68px);letter-spacing:-.062em;line-height:1.06;margin:12px 0 17px}
.intro p{color:#48455d;margin:0 0 16px}.intro figure{background:#ffe562;transform:rotate(-8deg);display:grid;place-items:center;width:170px;height:146px;flex:none;margin:0 24px 0 0;position:relative;border:3px solid #6520eb;color:#231744;font:italic 700 74px Georgia,serif}
figure i{background:#6520eb;border:3px solid white;width:20px;height:20px;border-radius:50%;position:absolute;top:-11px;left:-11px}
figure i:nth-child(even){left:auto;right:-11px}figure i:nth-last-child(-n+2){top:auto;bottom:-11px}
.layout{display:grid;grid-template-columns:242px minmax(0,1fr);gap:48px;padding-bottom:80px}
aside{position:sticky;align-self:start;top:20px}
input{width:100%;background:white;padding:14px;border:1px solid #d2cfe3;border-radius:12px;font:16px system-ui}
nav{display:grid;gap:4px;margin-top:12px}nav a{padding:8px 14px;border-radius:9px;color:#49495e}nav a:hover{background:#eee9ff;text-decoration:none;color:#4d2db2}
h2{font-size:27px;letter-spacing:-1px;display:flex;align-items:center;gap:12px;margin:0 0 18px}
h2 span{font-size:14px;color:#5f3ab9;background:#eee9ff;padding:5px 9px;border-radius:9px;font-variant-numeric:tabular-nums}
section{margin-bottom:42px}article{background:white;border:1px solid #e3e1e9;border-radius:16px;margin-bottom:12px;padding:22px 26px;break-inside:avoid}
h3{font-size:20px;line-height:1.25;letter-spacing:-.5px;margin:0 0 12px}ol{padding-left:20px;margin:0}li{padding-left:6px;color:#48495e}li+li{margin-top:9px}li::marker{color:#663edd;font-weight:750}li:only-child{list-style:none;margin-left:-26px}
article a{display:inline-block;font-size:14px;margin-top:9px}[hidden]{display:none!important}
@media(max-width:780px){.intro{padding:28px 7%;margin:18px 0}.intro figure{display:none}.layout{display:block}aside{position:static;margin-bottom:18px}nav{display:flex;overflow:auto}nav a{white-space:nowrap;padding:8px 10px}article{padding:20px}header div{height:60px}}
@media print{body{font-size:10pt;background:white}.intro figure,header,aside,a{display:none}.intro{padding:0;margin:0 0 1rem}main{width:auto}.layout{display:block;padding:0}section{margin-bottom:1rem}h1{font-size:27pt}h2{break-after:avoid;font-size:16pt}h3{font-size:13pt}article{padding:10pt 0;border:none;border-top:1px solid #ddd;border-radius:0;margin:0}section[hidden],article[hidden]{display:block!important}}
</style></head><body>
<header><div><a href="/"><b>MT</b> MT HUB</a><button onclick="window.print()">Print guide</button></div></header>
<main><div class="intro"><div><small>MT HUB / 17 TOOLS</small><h1>Feature guide</h1><p>Start a design, fine-tune a photo or share a project. Search by task to find the steps for Photo Studio and the other 16 tools.</p><a href="/tools/photo-studio/">Open Photo Studio →</a></div><figure aria-hidden="true">Aa<i></i><i></i><i></i><i></i></figure></div>
<div class="layout"><aside><input type="search" placeholder="Search the guide" aria-label="Search the guide"><nav>${menu}</nav></aside>
<div>${sections}<p role="status" hidden>No matches. Try “resize” or “invoice”.</p></div></div></main>
<script>
if(location.protocol==='file:')for(const a of document.querySelectorAll('a[href^="/"]'))a.href='https://mt-hub.lenlu.me'+a.getAttribute('href');
document.querySelector('input').oninput=e=>{
  const words=e.target.value.toLowerCase().trim().split(/\\s+/);
  let count=0;
  for(const section of document.querySelectorAll('section')){
    for(const item of section.querySelectorAll('article')){
      const text=(section.querySelector('h2').textContent+' '+item.textContent).toLowerCase();
      item.hidden=!words.every(word=>text.includes(word));
      if(!item.hidden)count++;
    }
    section.hidden=!section.querySelector('article:not([hidden])');
    document.querySelector('a[href="#'+section.id+'"]').hidden=section.hidden;
  }
  document.querySelector('[role=status]').hidden=!!count;
};
</script></body></html>`;
await mkdir('dist/guide',{recursive:true});
await writeFile('dist/guide/index.html',html+'\n');
