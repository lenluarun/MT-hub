import {Polygon, Rect, Ellipse, Triangle, FabricImage, Textbox} from 'fabric';
import {readData} from './common.js';

function radial(n,inner=.5){
  return Array.from({length:n},(_,i)=>{
    const angle=-Math.PI/2+2*Math.PI*i/n,r=i%2?inner:.5;
    return [.5+r*Math.cos(angle),.5+r*Math.sin(angle)];
  });
}

const heart=Array.from({length:64},(_,i)=>{
  const a=i*Math.PI/32;
  return [.5+.5*Math.sin(a)**3,.4-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/32];
});
const shapes=[
  ['rect','Rectangle'],['circle','Ellipse'],['triangle','Triangle'],
  ['star','Star',radial(10,.22)],['hexagon','Hexagon',radial(6)],['arrow','Arrow',[[0,.35],[.6,.35],[.6,.08],[1,.5],[.6,.92],[.6,.65],[0,.65]]],
  ['diamond','Diamond',radial(4)],['pentagon','Pentagon',radial(5)],['burst','Sunburst',radial(32,.37)],
  ['chevron','Chevron',[[0,0],[.55,0],[1,.5],[.55,1],[0,1],[.45,.5]]],
  ['spark','Sparkle',radial(8,.13)],['heart','Heart',heart],['seal','Seal',radial(48,.45)],
  ['bolt','Bolt',[[.45,0],[.85,0],[.57,.39],[.95,.39],[.18,1],[.36,.56],[.05,.56]]],
  ['cross','Plus',[[.33,0],[.67,0],[.67,.33],[1,.33],[1,.67],[.67,.67],[.67,1],[.33,1],[.33,.67],[0,.67],[0,.33],[.33,.33]]],
  ['octagon','Octagon',radial(8)],['asterisk','Flare',radial(16,.16)],
  ['tag','Tag',[[0,.12],[.68,.12],[1,.5],[.68,.88],[0,.88]]],
  ['banner','Ribbon',[[0,.22],[1,.22],[.82,.5],[1,.78],[0,.78],[.18,.5]]],
  ['bubble','Speech',[[0,.04],[1,.04],[1,.75],[.5,.75],[.14,1],[.22,.75],[0,.75]]],
  ['flag','Flag',[[0,0],[1,0],[1,1],[.5,.7],[0,1]]],
  ['mountain','Peaks',[[0,.9],[.37,.22],[.51,.51],[.72,.08],[1,.9]]],
  ['corner','Corner',[[0,0],[1,0],[1,.2],[.2,.2],[.2,1],[0,1]]],
  ['slant','Slant',[[.25,.18],[1,.18],[.75,.82],[0,.82]]]
];

export function elementLibrary(host,insert){
  const grid=host.querySelector('.shape-grid'),search=host.querySelector('#findShape');
  const basics={rect:'<rect x="5" y="20" width="90" height="60"/>',circle:'<circle cx="50" cy="50" r="47"/>',triangle:'<polygon points="50,1 100,94 0,94"/>'};
  grid.innerHTML=shapes.map(([id,name,points])=>{
    const art=basics[id]||'<polygon points="'+points.map(([x,y])=>x*100+','+y*100).join(' ')+'"/>';
    return '<button data-shape="'+id+'"><svg aria-hidden="true" viewBox="0 0 100 100">'+art+'</svg>'+name+'</button>';
  }).join('');
  search.oninput=()=>{
    const needle=search.value.trim().toLowerCase();
    for(const b of grid.children)b.hidden=!b.textContent.toLowerCase().includes(needle);
    host.querySelector('.shape-empty').hidden=!!grid.querySelector('button:not([hidden])');
  };
  grid.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const [id,name,points]=shapes.find(item=>item[0]===b.dataset.shape);
    insert(name,(size,fill)=>{
      const options={fill,strokeWidth:0};
      if(id==='rect')return new Rect({...options,width:size,height:size*.65});
      if(id==='circle')return new Ellipse({...options,rx:size/2,ry:size/2});
      if(id==='triangle')return new Triangle({...options,width:size,height:size});
      return new Polygon(points.map(([x,y])=>({x:x*size,y:y*size})),options);
    });
  };
}

export async function summitLayers(w,h){
  const response=await fetch('/studio/summit.webp');
  if(!response.ok)throw Error('Could not open the cover photograph.');
  const photo=await FabricImage.fromURL(await readData(await response.blob()));
  const scale=Math.max(w/photo.width,h/photo.height);
  photo.set({cropX:(photo.width-w/scale)/2,cropY:(photo.height-h/scale)/2,width:w/scale,height:h/scale,
    scaleX:scale,scaleY:scale,layerName:'Alpine portrait',left:0,top:0});
  const type=(text,y,size,layerName,options={})=>new Textbox(text,{
    left:w*.052,top:h*y,width:w*.9,fontSize:Math.min(w,h)*size,fontFamily:'Arial',fontWeight:'bold',
    fill:'#fffdf3',layerName,...options
  });
  return [photo,
    type('ASCENT',.051,.222,'Masthead',{charSpacing:-65}),
    type('THE OUTDOOR ISSUE',.043,.021,'Edition',{charSpacing:150}),
    type('Nº  08',.043,.021,'Issue number',{textAlign:'right',charSpacing:100}),
    new Rect({left:w*.055,top:h*.259,width:w*.89,height:Math.max(1,h*.002),strokeWidth:0,fill:'#fffdf3',layerName:'Divider'}),
    type('HIGHER\nGROUND',.46,.05,'Cover story',{lineHeight:.88,charSpacing:-40}),
    type('A field guide to\nlife at altitude',.564,.029,'Subheading',{fontFamily:'Georgia',fontStyle:'italic',fontWeight:'normal'})
  ];
}
