import {Rect, Ellipse, Polygon, Textbox, FabricImage, Gradient} from 'fabric';
import {readData} from './common.js';
import {alpineLayers} from './alpine.js';
import {summitLayers} from './elements.js';

// Art direction and copy are kept beside the layout so the card and the design use the same artwork.
export const collection=[
  ['Alpine journal','Editorial','Mountain photograph'],
  ['Editorial cover','Editorial','Headline'],
  ['Event poster','Events','Headline'],
  ['Sale announcement','Social','Headline'],
  ['Ascent cover','Editorial','Alpine portrait'],
  ['Citrus club','Social','Headline'],
  ['Botanical invitation','Events','Headline'],
  ['Design assembly','Events','Headline'],
  ['Ocean hours','Social','Headline'],
  ['Studio launch','Business','Headline'],
  ['The trail guide','Travel','Mountain view'],
  ['Slow mornings','Social','Headline'],
  ['Volume 09','Editorial','Headline'],
  ['Open studio','Business','Headline'],
  ['City nights','Events','Headline'],
  ['Design brief','Business','Headline'],
  ['Out of office','Travel','Headline'],
  ['Future forms','Editorial','Robotics'],
  ['Saturday market','Events','Headline'],
  ['Take the lead','Social','Athlete']
];
const photos=new Map();
function asset(url){
  if(!photos.has(url))photos.set(url,fetch(url).then(r=>{
    if(!r.ok)throw Error('Could not open the template photograph.');
    return r.blob();
  }).then(readData).catch(error=>{photos.delete(url);throw error}));
  return photos.get(url);
}
export async function compose(index,w,h){
  if(index===0)return alpineLayers(w,h);
  if(index===4)return summitLayers(w,h);
  const items=[],s=Math.min(w,h),unit=Math.min(w,h*.85);
  const ink='#1c1b22',paper='#fff8eb',cream='#f6ebd8',forest='#133d34',lemon='#f6ff6f';
  function put(obj,layerName){obj.set({layerName,strokeWidth:0});items.push(obj);return obj}
  function box(name,x,y,a,b,fill,r=0){
    return put(new Rect({left:x*w,top:y*h,width:a*w,height:b*h,rx:s*r,ry:s*r,fill}),name);
  }
  function circle(name,x,y,d,fill){
    const r=s*d/2;
    return put(new Ellipse({left:x*w-r,top:y*h-r,rx:r,ry:r,fill}),name);
  }
  function grad(a,b){
    return new Gradient({type:'linear',gradientUnits:'percentage',coords:{x1:0,y1:0,x2:.32,y2:1},colorStops:[{offset:0,color:a},{offset:1,color:b}]});
  }
  function text(name,value,x,y,width,size,color,style={}){
    const obj=new Textbox(value,{left:x*w,top:y*h,width:width*w,fontSize:unit*size,
      fontFamily:'Arial',fontWeight:'bold',lineHeight:.96,charSpacing:-45,fill:color,strokeWidth:0,...style});
    // Keep the authored line breaks on narrower boards, even with fallback typefaces.
    if(obj.textLines.length>value.split('\n').length || obj.width>width*w+1){
      for(let i=0;i<16&&(obj.textLines.length>value.split('\n').length||obj.width>width*w+1);i++)
        obj.set({width:width*w,fontSize:obj.fontSize*.94});
    }
    return put(obj,name);
  }
  function title(value,y,size,color,style={},x=.065,width=.87){
    return text('Headline',value,x,y,width,size,color,style);
  }
  const serif={fontFamily:'Georgia',fontWeight:'normal'},mid={textAlign:'center'};
  function note(value,y,color,center=false,name='Details'){
    return text(name,value,.065,y,.87,.025,color,{charSpacing:110,textAlign:center?'center':'left'});
  }
  const base=color=>box('Background',0,0,1,1,color);
  const rule=(y,color)=>box('Rule',.065,y,.87,.0022,color);
  function flower(x,y,d,color,petals=10,inner=.1){
    const points=Array.from({length:petals*2},(_,i)=>{
      const angle=i*Math.PI/petals,r=d*s*(i%2?inner:.5);
      return {x:Math.cos(angle)*r,y:Math.sin(angle)*r};
    });
    put(new Polygon(points,{left:x*w,top:y*h,originX:'center',originY:'center',fill:color}),'Starburst');
  }
  async function image(name,url,x,y,a,b){
    const obj=await FabricImage.fromURL(await asset(url));
    const scale=Math.max(a*w/obj.width,b*h/obj.height),cw=a*w/scale,ch=b*h/scale;
    put(obj.set({left:x*w,top:y*h,width:cw,height:ch,cropX:(obj.width-cw)/2,cropY:(obj.height-ch)/2,scaleX:scale,scaleY:scale}),name);
  }
  switch(index){
    case 1:
      base(forest);note('N°  14     /     PEOPLE & PLACE',.053,cream);rule(.106,cream);
      circle('Moon',.66,.395,.79,'#c6dfa2');circle('Eclipse',.43,.34,.63,forest);
      title('Field\nnotes',.411,.231,cream,{...serif,lineHeight:.78});
      rule(.882,cream);note('THE CHANGING LANDSCAPE',.92,cream);break;
    case 2:
      base('#332268');note('STEREO   /   SUMMER SERIES',.06,'#ffebad');
      for(let i=0;i<7;i++)circle('Echo '+(i+1),.28+i*.092,.38,.48-i*.034,i%2?'#ff845b':'#eda8ff');
      title('After hours',.62,.169,'#ffebad');rule(.813,'#ffebad');note('FRIDAY   /   9 PM   /   STUDIO 2',.87,'#ffebad');break;
    case 3:
      base('#ffdb32');note('THE WEEKEND EDIT',.064,ink);rule(.131,ink);
      title('Sale.',.155,.358,ink,{charSpacing:-85});flower(.69,.66,.64,'#fa553f',16,.38);
      text('Discount','50%',.44,.58,.5,.15,ink,mid);note('TWO DAYS ONLY   /   SHOP NOW',.9,ink);break;
    case 5:
      base('#f6cde1');title('Citrus Club',.078,.166,'#da4115',{...serif,...mid});
      circle('Orange rind',.5,.545,.73,'#fa5717');circle('Pith',.5,.545,.626,'#ffe9b8');
      flower(.5,.545,.61,'#ff7314',10,.38);circle('Center',.5,.545,.086,'#ffe9b8');
      for(let i=0;i<5;i++)box('Segment',.497,.545,.006,.61*s/h,'#ffe9b8').set({originX:'center',originY:'center',angle:i*36});
      note('FRESHLY SQUEEZED    /    01',.901,'#933308',true);break;
    case 6:
      base('#eff0de');box('Arch',.083,.059,.834,.888,forest,.39);
      note('PLEASE JOIN US',.208,cream,true);
      title('Anna\n& Theo',.34,.154,cream,{...serif,...mid,fontStyle:'italic'});
      note('06   ·   18   ·   28',.724,cream,true);flower(.5,.841,.079,'#dbe89b',6,.17);break;
    case 7:
      base('#243ff9');note('CONFERENCE    /    02',.055,paper);rule(.112,paper);
      title('Design\nAssembly',.147,.175,paper);
      for(let i=0;i<6;i++)box('Rhythm '+(i+1),.065+i*.148,.53,.101,.31,i%2?'#fbabcf':lemon,.058);
      note('26 MAY    /    HALL A    /    10:00',.909,paper);break;
    case 8:
      base(grad('#85c9ee','#ffdfba'));circle('Sun',.5,.425,.483,'#fff4b0');
      box('Ocean',0,.49,1,.51,grad('#23789c','#063e63'));
      for(let i=0;i<6;i++)box('Reflection',.355+i*.02,.51+i*.023,.29-i*.037,.006,'#fdd8a9');
      title('Ocean hours',.723,.15,paper,{...serif,...mid});note('A SUMMER PLAYLIST',.902,paper,true);break;
    case 9:
      base(ink);note('INTRODUCING',.06,lemon);title('Forma®',.145,.23,paper);
      for(let i=0;i<5;i++)box('Fold '+(i+1),.065+i*.171,.443,.169,.302,grad(lemon,'#656946'),.009);
      rule(.829,lemon);note('A NEW DESIGN STUDIO   /   01',.898,paper);break;
    case 10:
      base('#ff612e');note('ON FOOT     /     ITALY',.052,ink);
      title('The trail guide',.104,.123,ink,{...serif,fontStyle:'italic'});
      await image('Mountain view','/studio/alpine.webp',.066,.283,.868,.55);
      note('A WEEK IN THE DOLOMITES',.896,ink);break;
    case 11:
      base('#f5e8d4');note('A SMALL REMINDER',.079,'#84372b',true);
      flower(.5,.306,.24,'#dd6740',12,.29);circle('Flower center',.5,.306,.065,'#f4cf76');
      title('Good things\ntake time.',.463,.134,'#84372b',{...mid,...serif,fontStyle:'italic'});
      note('SLOW MORNINGS    /    04',.894,'#84372b',true);break;
    case 12:
      base('#efece3');note('ARCHIVE   /   NEW GRAPHICS',.047,ink);rule(.099,ink);
      title('VOL. 09',.109,.21,ink,{charSpacing:-78});
      for(let i=0;i<4;i++)circle('Print '+(i+1),.46+i*.025,.575,.69-i*.148,i%2?ink:'#fc422a');
      rule(.885,ink);note('OBJECTS IN MOTION',.918,ink);break;
    case 13:
      base('#c2c8ff');note('WEEKLY WORKSHOPS',.059,ink);title('Open\nstudio.',.185,.232,ink,{lineHeight:.8});
      flower(.735,.665,.38,'#f9ffb7',8,.2);rule(.819,ink);note('SATURDAYS   /   11 AM – 3 PM',.886,ink);break;
    case 14:
      base(grad('#171430','#96317f'));circle('Sun',.5,.447,.67,grad('#ffe397','#ff5352'));
      for(let i=0;i<8;i++)box('Skyline '+(i+1),i*.125,[.52,.59,.48,.6,.54,.46,.57,.51][i],.126,.56,'#171430');
      note('ROOFTOP SESSIONS',.065,paper,true);title('CITY NIGHTS',.688,.133,'#ffc7e0',mid);
      note('AUG 18   /   8 PM    •    LIVE SET',.87,paper,true);break;
    case 15:
      base('#ebeee9');box('Binding',0,0,.032,1,'#2535de');note('DESIGN OFFICE   /   001',.065,ink);
      rule(.121,ink);title('Project\nbrief',.229,.196,'#2535de',{lineHeight:.86});
      rule(.771,ink);note('PREPARED FOR    /    CLIENT',.8,ink);note('STRATEGY  +  IDENTITY',.899,ink);break;
    case 16:
      base('#003f83');await image('Mountain view','/studio/alpine.webp',0,.36,1,.64);
      title('Out of office',.079,.151,'#f4efa1',{...mid,...serif,fontStyle:'italic'});
      note('NOTES FROM THE ROAD',.246,paper,true);break;
    case 17:
      base('#ffffff');await image('Robotics','/hero.webp',.057,.236,.886,.65);
      title('FORM',.045,.209,ink,{...mid,charSpacing:-75});rule(.895,ink);note('TECHNOLOGY   /   CULTURE   /   07',.922,ink);break;
    case 18:
      base('#ffadbf');note('LOCAL GROWERS    /    FREE ENTRY',.06,forest,true);
      title('Saturday\nMarket',.157,.156,forest,{...mid,...serif,lineHeight:.89});
      for(let i=0;i<3;i++)circle('Tomato '+(i+1),.25+i*.25,.653,.28,'#ee432b');
      for(let i=0;i<3;i++)flower(.25+i*.25,.558,.129,forest,5,.13);
      note('9 AM – 2 PM     /     MILL SQUARE',.87,forest,true);break;
    case 19:
      base('#162d51');await image('Athlete','/studio/summit.webp',0,0,1,.719);
      box('Stripe',0,.715,1,.015,'#ffd129');title('TAKE THE LEAD',.78,.107,paper,{fontStyle:'italic'});
      note('MOVE WITH PURPOSE',.918,'#ffd129');break;
    default:throw Error('Choose a template from the library.');
  }
  return items;
}
