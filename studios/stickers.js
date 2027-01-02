import {FabricImage} from 'fabric';
import {el} from './common.js';
import {filters} from './gallery.js';

const ink='#252336',white='#fffdf6',yellow='#ffdc30',pink='#f492c0',mint='#90deaa',blue='#4d6cef',orange='#ff7745',lilac='#b39aff';
const circ=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
const line=(d,width=4,color=ink)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>';
const path=(d,color)=>'<path d="'+d+'" fill="'+color+'"/>';
const heart='M60 103C46 90 12 67 12 39A25 25 0 0 1 60 29A25 25 0 0 1 108 39C108 67 74 90 60 103Z';
const eyes=circ(44,50,5,ink)+circ(76,50,5,ink);
const grin=line('M38 66 Q60 98 82 66',5);
const plus=(x,y,r,color)=>'<g transform="translate('+x+' '+y+') scale('+r/40+')">'+path('M0 -40Q3 -3 40 0Q3 3 0 40Q-3 3 -40 0Q-3 -3 0 -40',color)+'</g>';
function burst(n,r,color){
  return '<polygon fill="'+color+'" points="'+Array.from({length:n*2},(_,i)=>{
    const a=i*Math.PI/n-Math.PI/2,t=i%2?r:52;
    return (60+t*Math.cos(a)).toFixed(2)+','+(60+t*Math.sin(a)).toFixed(2);
  }).join(' ')+'"/>';
}
function petals(n,color){
  return Array.from({length:n},(_,i)=>'<ellipse cx="60" cy="32" rx="14" ry="24" fill="'+color+'" transform="rotate('+360*i/n+' 60 60)"/>').join('');
}
const sun=burst(14,36,yellow)+circ(60,60,32,orange);
const leaf=path('M12 104Q3 25 108 14Q112 103 12 104',mint)+line('M20 100 89 32M39 80V53M55 65H80',4,'#23664a');
const cloud=path('M27 90a20 20 0 0 1-4-40 27 27 0 0 1 51-12 20 20 0 0 1 23 21 16 16 0 0 1-1 31Z','#a6dcff');
const words=[
  ['WOW!',yellow,ink],['YES!',blue,white],['NICE',pink,ink],['NEW',mint,ink],['YAY!',orange,ink],['LOVE',ink,pink],
  ['SALE',orange,white],['HELLO',lilac,ink],['100%',ink,yellow],['GOOD',mint,ink],['COOL',blue,white],['LIVE',pink,ink]
];
function badge([word,bg,fg],i){
  const shape=[burst(15,43,bg),'<rect x="6" y="28" width="108" height="64" rx="27" fill="'+bg+'"/>',circ(60,60,48,bg)][i%3];
  return '<g transform="rotate(-10 60 60)">'+shape+'<text x="60" y="71" fill="'+fg+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="31" font-weight="900" textLength="83" lengthAdjust="spacingAndGlyphs">'+word+'</text></g>';
}
const pack=[
  ['Happy','Faces',circ(60,60,49,yellow)+eyes+grin],
  ['Love eyes','Faces',circ(60,60,49,pink)+'<g transform="translate(21 32) scale(.32)">'+path(heart,ink)+'</g><g transform="translate(61 32) scale(.32)">'+path(heart,ink)+'</g>'+grin],
  ['Groovy','Faces',petals(10,lilac)+circ(60,60,31,yellow)+eyes+line('M47 69Q60 83 73 69')],
  ['Sunny','Faces',sun+eyes+line('M48 66Q60 81 72 66')],
  ['Sleepy','Faces',circ(60,60,48,lilac)+line('M29 47q10 14 20 0M71 47q10 14 20 0')+circ(60,75,9,ink)],
  ['Wink','Faces',circ(60,60,49,mint)+circ(42,50,6,ink)+line('M70 51Q77 43 86 51')+grin],
  ['Star struck','Faces',burst(5,32,yellow)+eyes+line('M51 68q9 10 18 0')],
  ['Chill','Faces',circ(60,60,48,orange)+path('M20 40h80q0 31-23 23-8-2-11-16H54Q51 66 35 64 22 63 20 40',ink)+line('M40 75Q55 87 73 74')],
  ['Daisy','Nature',petals(8,pink)+circ(60,60,21,orange)],
  ['Clover','Nature',petals(4,mint)+circ(60,60,16,'#307654')],
  ['Fresh leaf','Nature',leaf],
  ['Daydream','Nature',cloud+eyes+line('M50 69q10 9 20 0')],
  ['Rainbow','Nature',[orange,yellow,mint,blue,lilac].map((c,i)=>line('M'+(11+i*10)+' 85a'+(49-i*10)+' '+(49-i*10)+' 0 0 1 '+(98-i*20)+' 0',10,c)).join('')],
  ['Crescent','Nature',path('M76 13A48 48 0 1 0 107 74Q39 91 76 13',yellow)+plus(86,46,16,blue)],
  ['Sunset','Nature',circ(60,60,49,pink)+circ(60,56,33,yellow)+path('M11 60Q35 49 60 62T109 60A49 49 0 0 1 11 60',blue)+line('M30 78h30M65 88h18',3,white)],
  ['Cherry pair','Nature',line('M29 79Q29 39 62 14L90 75',6,'#276344')+path('M60 15Q40 6 17 26 55 36 60 15',mint)+circ(32,82,24,'#f33d60')+circ(86,78,23,'#eb3051')+line('M19 80l5-8M74 77l5-8',5,white)],
  ['Pink heart','Icons',path(heart,'#fc5076')+line('M24 42q2-14 14-16',6,white)],
  ['Electric','Icons',path('M63 7 17 66h34l-9 46 61-70H68L79 7Z',yellow)+line('M58 29 40 52',4,white)],
  ['Twinkle','Icons',plus(49,61,49,blue)+plus(91,28,18,orange)+plus(91,90,22,pink)],
  ['High five','Icons',burst(5,24,lilac)+plus(59,57,17,white)],
  ['Camera','Icons',path('M10 36H33L41 23H78L86 36H110V96H10Z',ink)+circ(60,65,24,white)+circ(60,65,19,blue)+circ(53,58,5,white)+circ(93,48,5,orange)],
  ['Vinyl','Icons',circ(60,60,49,ink)+circ(60,60,20,pink)+circ(60,60,5,ink)+line('M24 57A36 36 0 0 1 57 24M96 63A36 36 0 0 1 63 96',3,'#777492')],
  ['Check','Icons',burst(12,46,mint)+line('M32 60 53 80 90 38',11)],
  ['Doodle arrow','Icons',line('M15 95Q83 96 75 64C70 39 42 54 54 72Q68 88 99 22M74 30 99 20 107 49',9,blue)],
  ...words.map((word,i)=>[word[0],'Labels',badge(word,i)])
];
function source(art){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="540" height="540">'+art+'</svg>');
}
export function stickers(host,insert){
  const panel=host.querySelector('[data-section=Stickers]');
  const search=panel.querySelector('input'),grid=panel.querySelector('.sticker-grid');
  let category='All';
  function filter(){
    for(const tile of grid.children)tile.hidden=(category!=='All'&&tile.dataset.kind!==category)||!tile.title.toLowerCase().includes(search.value.trim().toLowerCase());
    panel.querySelector('p').hidden=!!grid.querySelector('button:not([hidden])');
  }
  filters(panel.querySelector('.sticker-categories'),pack.map(s=>s[1]),value=>{category=value;filter()});
  search.oninput=filter;
  for(const [name,kind,art] of pack){
    const tile=el('button',{'data-kind':kind,title:name,'aria-label':'Add '+name+' sticker'});
    const img=el('img',{src:source(art),alt:'',loading:'lazy'});
    tile.append(img);grid.append(tile);
    tile.onclick=async()=>{
      tile.disabled=true;
      try{
        await img.decode();
        const surface=el('canvas',{width:540,height:540});
        const ctx=surface.getContext('2d');
        // Use the alpha silhouette to draw an opaque die-cut edge.
        for(let i=0;i<20;i++)ctx.drawImage(img,12+10*Math.cos(i*Math.PI/10),12+10*Math.sin(i*Math.PI/10),516,516);
        ctx.globalCompositeOperation='source-in';ctx.fillStyle='white';ctx.fillRect(0,0,540,540);
        ctx.globalCompositeOperation='source-over';ctx.drawImage(img,12,12,516,516);
        const obj=await FabricImage.fromURL(surface.toDataURL());
        insert(obj,name+' sticker');
      }catch{host.querySelector('.notice').textContent='Could not add that sticker. Try again.'}
      finally{tile.disabled=false}
    };
  }
}

