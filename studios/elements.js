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
function curve(n,fn){return Array.from({length:n},(_,i)=>fn(2*Math.PI*i/n))}
function flower(petals,depth){
  return curve(128,a=>{
    const r=.48-depth*(1+Math.cos(a*petals))/2;
    return [.5+r*Math.cos(a),.5+r*Math.sin(a)];
  });
}
function arch(x=.5,y=.52,r=.46){
  return Array.from({length:37},(_,i)=>[x-r*Math.cos(Math.PI*i/36),y-r*Math.sin(Math.PI*i/36)]);
}
function wave(n,thickness){
  const top=Array.from({length:81},(_,i)=>[i/80,.44+.12*Math.sin(i/80*n*Math.PI)]);
  return [...top,...top.slice().reverse().map(([x,y])=>[x,y+thickness])];
}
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
  ['slant','Slant',[[.25,.18],[1,.18],[.75,.82],[0,.82]]],
  ['arch','Arch',[[.04,1],...arch(),[.96,1]]],
  ['pill','Capsule',curve(80,a=>[.5+.49*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.45,.5+.22*Math.sin(a)])],
  ['squircle','Squircle',curve(80,a=>[.5+.46*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.56,.5+.46*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.56])],
  ['trapezoid','Trapezoid',[[.22,.17],[.78,.17],[1,.83],[0,.83]]],
  ['fan','Fan',arch(.5,.74,.5)],
  ['quarter','Quadrant',[[.04,.96],...Array.from({length:32},(_,i)=>[.04+.92*Math.sin(i*Math.PI/62),.96-.92*Math.cos(i*Math.PI/62)])]],
  ['oval','Oval',curve(72,a=>[.5+.5*Math.cos(a),.5+.32*Math.sin(a)])],
  ['kite','Kite',[[.5,0],[.93,.36],[.5,1],[.07,.36]]],
  ['drop','Droplet',[[.5,0],...curve(70,a=>[.5+.34*Math.sin(a+Math.PI/2),.64-.34*Math.cos(a+Math.PI/2)]).slice(0,36)]],
  ['leaf','Leaf',curve(80,a=>[.5+.43*Math.cos(a)+.19*Math.sin(a)**3,.5-.43*Math.cos(a)+.19*Math.sin(a)**3])],
  ['bloom','Bloom',flower(7,.24)],
  ['clover','Clover',flower(4,.23)],
  ['daisy','Daisy',flower(12,.23)],
  ['marigold','Marigold',flower(20,.12)],
  ['splash','Splash',curve(126,a=>{const r=.33+.08*Math.sin(a*3)+.07*Math.sin(a*7);return [.5+r*Math.cos(a),.5+r*Math.sin(a)]})],
  ['pebble','Pebble',curve(96,a=>[.5+.41*Math.cos(a)+.07*Math.sin(2*a),.5+.36*Math.sin(a)+.08*Math.cos(a*3)])],
  ['moon','Crescent',[[.73,.06],...Array.from({length:55},(_,i)=>[.51-.48*Math.sin(i*Math.PI*1.26/54-.41),.5-.48*Math.cos(i*Math.PI*1.26/54-.41)]),...Array.from({length:47},(_,i)=>[.71-.29*Math.sin(i*Math.PI/46),.5+.44*Math.cos(i*Math.PI/46)])]],
  ['pine','Pine',[[.5,0],[.8,.36],[.68,.36],[.9,.61],[.75,.61],[.98,.86],[.57,.86],[.57,1],[.43,1],[.43,.86],[.02,.86],[.25,.61],[.1,.61],[.32,.36],[.2,.36]]],
  ['sun','Sun',radial(24,.32)],['compass','Compass',radial(16,.095)],['nova','Nova',radial(36,.2)],
  ['medal','Medal',radial(24,.445)],['shimmer','Shimmer',curve(88,a=>[.5+.5*Math.cos(a)**3,.5+.5*Math.sin(a)**3])],
  ['six','Six point',radial(12,.285)],['prism','Facet',radial(12,.38)],
  ['swirl','Pinwheel',Array.from({length:16},(_,i)=>{const a=Math.PI*(i-i%2)/8,r=i%2?.17:.5;return [.5+r*Math.cos(a),.5+r*Math.sin(a)]})],
  ['ticket','Ticket',[[0,.16],[1,.16],[1,.39],[.91,.5],[1,.61],[1,.84],[0,.84],[0,.61],[.09,.5],[0,.39]]],
  ['pointer','Pointer',[[.14,0],[.92,.57],[.56,.61],[.75,.9],[.58,1],[.39,.68],[.14,.93]]],
  ['diagonal','North east',[[.22,.05],[.95,.05],[.95,.78],[.75,.78],[.75,.39],[.15,.99],[.01,.85],[.61,.25],[.22,.25]]],
  ['back','Back arrow',[[1,.37],[.43,.37],[.43,.12],[0,.5],[.43,.88],[.43,.63],[1,.63]]],
  ['double','Two way',[[0,.5],[.31,.19],[.31,.39],[.69,.39],[.69,.19],[1,.5],[.69,.81],[.69,.61],[.31,.61],[.31,.81]]],
  ['return','Bend arrow',[[0,.87],[0,.29],[.59,.29],[.59,.1],[1,.4],[.59,.7],[.59,.51],[.23,.51],[.23,.87]]],
  ['check','Check mark',[[0,.51],[.14,.37],[.37,.6],[.86,.11],[1,.25],[.37,.88]]],
  ['play','Play',[[.15,.03],[.95,.5],[.15,.97]]],
  ['crown','Crown',[[0,.21],[.29,.45],[.5,.09],[.71,.45],[1,.21],[.86,.91],[.14,.91]]],
  ['badge','Shield',[[0,.13],[.5,.03],[1,.13],[.94,.62],[.79,.84],[.5,1],[.21,.84],[.06,.62]]],
  ['marker','Bookmark',[[.16,0],[.84,0],[.84,1],[.5,.74],[.16,1]]],
  ['quote','Quote',[[.2,.8],[.2,.43],[.44,.13],[.74,.13],[.51,.43],[.79,.43],[.79,.8]]],
  ['bar','Line',[[0,.48],[1,.48],[1,.52],[0,.52]]],
  ['wave','Wave',wave(4,.085)],['squiggle','Squiggle',wave(8,.14)],
  ['zigzag','Zigzag',[[0,.58],[.2,.32],[.4,.58],[.6,.32],[.8,.58],[1,.32],[1,.49],[.8,.75],[.6,.49],[.4,.75],[.2,.49],[0,.75]]],
  ['tape','Tape',[[.05,.28],[1,.28],[.94,.39],[1,.5],[.94,.61],[1,.72],[.05,.72],[.1,.61],[.05,.5],[.1,.39]]],
  ['underline','Swoosh',[[0,.7],[.1,.53],[.32,.42],[.52,.37],[.86,.38],[1,.43],[.61,.46],[.31,.53],[.13,.61]]]
];
const groups={
  Geometry:'rect circle triangle hexagon diamond pentagon cross octagon slant arch pill squircle trapezoid fan quarter oval kite',
  Nature:'heart mountain drop leaf bloom clover daisy marigold splash pebble moon pine sun',
  Stars:'star burst spark seal asterisk compass nova medal shimmer six prism swirl',
  Arrows:'arrow chevron pointer diagonal back double return',
  Badges:'tag banner bubble flag bolt ticket check play crown badge marker quote',
  Lines:'corner bar wave squiggle zigzag tape underline'
};
function category(id){return Object.keys(groups).find(key=>groups[key].split(' ').includes(id))}

export function elementLibrary(host,insert){
  const grid=host.querySelector('.shape-grid'),search=host.querySelector('#findShape');
  const basics={rect:'<rect x="5" y="20" width="90" height="60"/>',circle:'<circle cx="50" cy="50" r="47"/>',triangle:'<polygon points="50,1 100,94 0,94"/>'};
  grid.innerHTML=shapes.map(([id,name,points])=>{
    const art=basics[id]||'<polygon points="'+points.map(([x,y])=>x*100+','+y*100).join(' ')+'"/>';
    return '<button data-shape="'+id+'"><svg aria-hidden="true" viewBox="0 0 100 100">'+art+'</svg>'+name+'</button>';
  }).join('');
  const strip=host.querySelector('.element-chips');
  let group='All';
  for(const key of ['All',...Object.keys(groups)]){
    const chip=document.createElement('button');
    chip.textContent=key;chip.setAttribute('aria-pressed',String(group===key));
    chip.onclick=()=>{
      group=key;
      for(const tag of strip.children)tag.setAttribute('aria-pressed',String(tag===chip));
      search.oninput();
    };
    strip.append(chip);
  }
  search.oninput=()=>{
    const needle=search.value.trim().toLowerCase();
    for(const b of grid.children){
      const key=category(b.dataset.shape);
      b.hidden=(group!=='All'&&key!==group)||!(b.textContent+' '+key).toLowerCase().includes(needle);
    }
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
