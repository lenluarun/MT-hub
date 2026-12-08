import {el,picture,save,safeName,toBlob} from './common.js';
const defaultLine=()=>({description:'',quantity:1,price:0,tax:0});
const initial=()=>({
  type:'Receipt',number:'001',date:new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),
  business:'',address:'',contact:'',gstin:'',customer:'',customerAddress:'',customerTax:'',
  currency:'INR',taxMode:'Single tax',discount:0,shipping:0,paid:0,payment:'',reference:'',
  notes:'',color:'#203855',logo:'',items:[defaultLine()]
});
const key='devuse.receipt.v1',round=n=>Math.round((n+Number.EPSILON)*100)/100;
function totals(m){
  const lines=m.items.map(i=>{const net=round(i.quantity*i.price),tax=round(net*i.tax/100);return {...i,net,taxValue:tax,total:round(net+tax)}});
  const sub=round(lines.reduce((a,i)=>a+i.net,0)),tax=round(lines.reduce((a,i)=>a+i.taxValue,0));
  const grand=Math.max(0,round(sub+tax+m.shipping-m.discount));
  return {lines,sub,tax,grand,balance:round(grand-m.paid)};
}
function decode(raw){
  const source=JSON.parse(raw),m=initial();
  if(source.version!==1||!Array.isArray(source.document?.items)||!source.document.items.length)throw Error('Choose a dev use receipt project.');
  const input=source.document;
  for(const [k,v] of Object.entries(m)){
    if(k==='items')continue;
    if(typeof v==='number')m[k]=Math.max(0,Number(input[k])||0);
    else if(typeof input[k]==='string')m[k]=input[k];
  }
  if(!/^#[0-9a-f]{6}$/i.test(m.color))m.color='#203855';
  if(m.logo&&!/^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(m.logo))m.logo='';
  if(!['INR','USD','EUR','GBP','AED','CAD','AUD'].includes(m.currency))m.currency='INR';
  m.items=input.items.map(i=>({description:String(i.description??''),quantity:Math.max(0,+i.quantity||0),price:Math.max(0,+i.price||0),tax:Math.min(100,Math.max(0,+i.tax||0))}));
  return m;
}
export function mount(host){
  let model=initial();try{const raw=localStorage.getItem(key);if(raw)model=decode(raw)}catch{}
  host.className='studio receipt';
  host.innerHTML='<div class="studioheading"><h2>Receipt & Bill Generator</h2><p>Create a branded receipt, invoice, or estimate. The preview updates as you edit.</p></div><div class="studiolayout"><div class="controls"></div><div class="stage"><button class="previewjump" data-jump="controls">Edit document details</button><div class="actionbar"><select aria-label="Receipt export format"></select><button class="primary" data-export>Export</button><button data-print>Print</button><label class="filebutton">Open project<input type="file" accept=".json" data-load></label></div><div class="notice" role="status"></div><article class="receipt-paper"></article></div></div>';
  const q=s=>host.querySelector(s),controls=q('.controls'),paper=q('.receipt-paper'),notice=q('.notice');
  const options=['PDF','PNG','JPEG','CSV','Excel (.xlsx)','HTML','Editable JSON'];
  q('select').append(...options.map(x=>el('option',{},x)));
  q('[data-jump]').onclick=()=>controls.scrollIntoView({block:'start'});
  function store(){try{localStorage.setItem(key,JSON.stringify({version:1,document:model}))}catch{notice.textContent='Browser storage is full. Export Editable JSON to keep this draft.'}}
  function group(label,open=false){const d=el('details');d.open=open;d.append(el('summary',{},label));controls.append(d);return d}
  function field(parent,k,label,type='text',choices=null,obj=model){
    const wrap=el('label',{},label),input=el(choices?'select':type==='textarea'?'textarea':'input',{'aria-label':label});
    if(choices)input.append(...choices.map(x=>el('option',{},x)));
    else if(type!=='textarea')input.type=type;
    if(type==='number'){input.min='0';input.step='0.01';if(k==='tax')input.max='100'}
    input.value=obj[k];input.oninput=()=>{obj[k]=type==='number'?Math.min(k==='tax'?100:Infinity,Math.max(0,Number(input.value)||0)):input.value;update()};
    wrap.append(input);parent.append(wrap);return input;
  }
  function form(){
    controls.replaceChildren();
    const doc=group('Document',true);field(doc,'type','Document type','select',['Receipt','Invoice','Estimate']);const pair=el('div',{class:'pair'});doc.append(pair);
    field(pair,'number','Document number');field(pair,'date','Issue date','date');field(doc,'currency','Currency','select',['INR','USD','EUR','GBP','AED','CAD','AUD']);
    const biz=group('Business & branding',true);
    field(biz,'business','Business name');field(biz,'address','Business address','textarea');field(biz,'contact','Contact details');field(biz,'gstin','Business tax ID / GSTIN');field(biz,'color','Brand color','color');
    const file=el('input',{type:'file',accept:'image/png,image/jpeg,image/webp'}),logoLabel=el('label',{},'Business logo');logoLabel.append(file);biz.append(logoLabel);
    file.onchange=async()=>{try{if(!file.files[0])return;const {image}=await picture(file.files[0]);const cv=document.createElement('canvas'),scale=Math.min(1,400/Math.max(image.width,image.height));cv.width=Math.max(1,Math.round(image.width*scale));cv.height=Math.max(1,Math.round(image.height*scale));cv.getContext('2d').drawImage(image,0,0,cv.width,cv.height);model.logo=cv.toDataURL();update()}catch(e){notice.textContent=e.message}};
    const remove=el('button',{},'Remove logo');remove.onclick=()=>{model.logo='';file.value='';update()};biz.append(remove);
    const buyer=group('Customer');field(buyer,'customer','Customer name');field(buyer,'customerAddress','Customer address','textarea');field(buyer,'customerTax','Customer tax ID');
    const items=group('Line items',true),list=el('div');items.append(list);
    function rows(){
      list.replaceChildren();model.items.forEach((item,i)=>{
        const block=el('div',{class:'compact'});block.append(el('strong',{},'Item '+(i+1)));field(block,'description','Description','text',null,item);
        const pair=el('div',{class:'pair'});block.append(pair);field(pair,'quantity','Quantity','number',null,item);field(pair,'price','Unit price','number',null,item);field(block,'tax','Tax rate (%)','number',null,item);
        const del=el('button',{},'Remove item');del.disabled=model.items.length===1;del.onclick=()=>{model.items.splice(i,1);rows();update()};block.append(del);list.append(block);
      });
    }
    rows();const add=el('button',{},'Add line item');items.append(add);add.onclick=()=>{model.items.push(defaultLine());rows();update();list.lastChild.querySelector('input').focus()};
    const pay=group('Taxes, payments & notes');field(pay,'taxMode','Tax display','select',['Single tax','CGST + SGST','IGST']);field(pay,'discount','After-tax discount','number');field(pay,'shipping','Shipping / fees','number');field(pay,'paid','Amount received','number');field(pay,'payment','Payment method');field(pay,'reference','Payment reference');field(pay,'notes','Terms or thank-you note','textarea');
    const jump=el('button',{class:'previewjump'},'Preview & export');jump.onclick=()=>q('.stage').scrollIntoView({block:'start'});controls.append(jump);
    controls.append(el('p',{class:'hint'},'This draft saves in this browser. Editable JSON includes the logo, business details, and line items.'));
  }
  function update(persist=true){
    if(persist)store();paper.replaceChildren();paper.style.setProperty('--ink',model.color);
    const head=el('div',{class:'paperhead'}),name=el('div');name.append(el('h3',{},model.type),el('small',{},'#'+model.number+' · '+model.date));head.append(name);if(model.logo)head.append(el('img',{src:model.logo,alt:'Business logo'}));paper.append(head);
    const parties=el('section',{class:'pair'});for(const [heading,company,address,contact,tax] of [['Issued by',model.business||'Your business',model.address,model.contact,model.gstin],['Bill to',model.customer||'Walk-in customer',model.customerAddress,'',model.customerTax]]){
      const box=el('div',{class:'pre'});box.append(el('small',{},heading),el('strong',{},company));for(const x of [address,contact,tax])if(x)box.append(el('div',{},x));parties.append(box);
    }paper.append(parties);
    const money=v=>new Intl.NumberFormat('en',{style:'currency',currency:model.currency}).format(v);
    const t=totals(model),table=el('table'),headRow=table.createTHead().insertRow(),tbody=table.createTBody();
    ['Description','Qty','Price','Tax','Total'].forEach(x=>headRow.append(el('th',{},x)));t.lines.forEach(i=>{const r=tbody.insertRow();[i.description||'Item',i.quantity,money(i.price),i.tax+'%',money(i.total)].forEach(x=>r.insertCell().textContent=x)});paper.append(table);
    const sum=el('section',{class:'totals'});const entries=[['Subtotal',t.sub],...(model.taxMode==='CGST + SGST'?[['CGST',round(t.tax/2)],['SGST',round(t.tax-round(t.tax/2))]]:[[model.taxMode==='IGST'?'IGST':'Tax',t.tax]]),['Shipping / fees',model.shipping],['Discount',-model.discount],['Total',t.grand],['Amount received',model.paid],[t.balance<0?'Overpayment':'Balance due',Math.abs(t.balance)]];
    for(const [k,v] of entries){const r=el('div',{class:k==='Total'?'grand':''});r.append(el('span',{},k),el('span',{},money(v)));sum.append(r)}paper.append(sum);
    for(const x of [model.payment,model.reference,model.notes])if(x)paper.append(el('div',{class:'pre'},x));
  }
  function documentHTML(){
    const css=Array.from(document.styleSheets).flatMap(sheet=>Array.from(sheet.cssRules||[],r=>r.cssText)).join('\n');
    return '<!doctype html><meta charset="UTF-8"><title>Receipt</title><style>'+css+'body{background:white;margin:auto;max-width:800px}.receipt-paper{box-shadow:none}tr{break-inside:avoid}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}@page{size:A4;margin:12mm}</style>'+paper.outerHTML;
  }
  q('[data-print]').onclick=()=>{const w=window.open('','_blank');if(!w){notice.textContent='Allow the print window or export PDF.';return}w.document.open();w.document.write(documentHTML());w.document.close();Promise.all([...w.document.images].map(img=>img.decode().catch(()=>{}))).then(()=>{w.focus();w.print()})};
  q('[data-load]').onchange=async e=>{try{if(!e.target.files.length)return;const next=decode(await e.target.files[0].text());model=next;form();update();notice.textContent='Project opened.'}catch(err){notice.textContent=err.message}finally{e.target.value=''}};
  q('[data-export]').onclick=async e=>{
    const button=e.currentTarget,fmt=q('.actionbar select').value,filename=safeName(model.type+'-'+model.number);button.disabled=true;notice.textContent='Preparing export…';
    try{
      if(fmt==='Editable JSON')save(new Blob([JSON.stringify({version:1,document:model},null,2)],{type:'application/json'}),filename+'.json');
      else if(fmt==='HTML')save(new Blob([documentHTML()],{type:'text/html'}),filename+'.html');
      else if(fmt==='CSV'||fmt==='Excel (.xlsx)'){
        const x=await import('xlsx'),t=totals(model);
        const rows=[[model.type,model.number,model.date,model.currency],['Business',model.business,model.address,model.contact,model.gstin],['Customer',model.customer,model.customerAddress,model.customerTax],[],['Description','Quantity','Unit price','Tax %','Tax amount','Total'],...t.lines.map(i=>[i.description,i.quantity,i.price,i.tax,i.taxValue,i.total]),[],['Subtotal',t.sub],['Tax',t.tax],['Discount',model.discount],['Shipping / fees',model.shipping],['Total',t.grand],['Received',model.paid],['Balance',t.balance],['Payment',model.payment,model.reference],['Notes',model.notes]];
        if(fmt==='CSV'){const p=(await import('papaparse')).default;save(new Blob([p.unparse(rows,{escapeFormulae:true})],{type:'text/csv'}),filename+'.csv')}
        else{const wb=x.utils.book_new();x.utils.book_append_sheet(wb,x.utils.aoa_to_sheet(rows),'Document');save(new Blob([x.write(wb,{bookType:'xlsx',type:'array'})]),filename+'.xlsx')}
      }else{
        const {default:render}=await import('html2canvas');const snapshot=paper.cloneNode(true);Object.assign(snapshot.style,{width:'760px',position:'absolute',top:'0',left:'-10000px',boxShadow:'none',padding:'32px'});document.body.append(snapshot);
        try{const canvas=await render(snapshot,{scale:1.5,backgroundColor:'#fff',logging:false});
          if(fmt==='PDF'){
            const {jsPDF}=await import('jspdf'),pdf=new jsPDF(),scale=canvas.width/snapshot.offsetWidth;
            const breaks=[...snapshot.querySelectorAll('tr,.totals div,.pre,.paperhead')].map(n=>Math.round((n.getBoundingClientRect().bottom-snapshot.getBoundingClientRect().top)*scale)).sort((a,b)=>a-b);
            const maxHeight=Math.floor(canvas.width*273/186);let y=0;
            while(y<canvas.height){const limit=Math.min(canvas.height,y+maxHeight),end=limit===canvas.height?limit:(breaks.filter(b=>b>y+maxHeight*.5&&b<=limit).pop()||limit),page=el('canvas');page.width=canvas.width;page.height=end-y;page.getContext('2d').drawImage(canvas,0,y,canvas.width,page.height,0,0,canvas.width,page.height);if(y)pdf.addPage();pdf.addImage(page,'PNG',12,12,186,page.height*186/page.width);y=end}save(pdf.output('blob'),filename+'.pdf');
          }else save(await toBlob(canvas,fmt==='PNG'?'image/png':'image/jpeg'),filename+(fmt==='PNG'?'.png':'.jpg'));
        }finally{snapshot.remove()}
      }
      notice.textContent='Exported '+fmt+'.';
    }catch(err){notice.textContent='Export failed. '+err.message}finally{button.disabled=false}
  };
  form();update(false);
}
