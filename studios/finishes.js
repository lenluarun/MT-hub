import {filters,Shadow,FabricImage,Textbox} from 'fabric';
import {el} from './common.js';

const classic={Original:null,Monochrome:'Grayscale',Sepia:'Sepia',Negative:'Invert',Vintage:'Vintage',Kodachrome:'Kodachrome',Technicolor:'Technicolor',Polaroid:'Polaroid',Brownie:'Brownie'};
const identity=[1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0];
function tone(r,g,b,offset,sat){
  const out=identity.slice();
  for(let i=0;i<3;i++){
    for(let j=0;j<3;j++)out[i*5+j]=[r,g,b][i]*((i===j?sat:0)+(1-sat)*[.2126,.7152,.0722][j]);
    out[i*5+4]=offset[i];
  }
  return out;
}
function duo(shadow,light){
  const out=identity.slice();
  for(let i=0;i<3;i++){
    const channel=hex=>parseInt(hex.slice(i*2,i*2+2),16)/255;
    for(let j=0;j<3;j++)out[i*5+j]=(channel(light)-channel(shadow))*[.2126,.7152,.0722][j];
    out[i*5+4]=channel(shadow);
  }
  return out;
}
const grades={
  'Golden hour':tone(1.09,1.02,.88,[.045,.008,.023],1.09),
  'Pacific':tone(.94,1.08,1.13,[-.04,.006,.035],1.13),
  'Soft rose':tone(.99,.89,.93,[.092,.045,.077],.78),
  'Cinema':tone(1.23,1.07,.94,[-.10,-.036,.04],.89),
  'Faded film':tone(.83,.8,.73,[.095,.1,.13],.89),
  'Alpine':tone(.97,1.08,1.2,[.042,.02,-.042],.68),
  'Punch':tone(1.18,1.16,1.13,[-.075,-.073,-.06],1.34),
  'Mocha':tone(1.08,.97,.86,[.02,-.03,-.04],.58)
};
const duos={'Cobalt':duo('122884','ffe7b6'),'Cherry':duo('4b0036','ff976b'),'Mint':duo('052e38','b7ffcd'),'Ultraviolet':duo('3c1195','ffb7dc'),'Ink':duo('101628','fffaf1'),'Amber':duo('392328','ffce56')};
const matrices={...grades,...duos};
export const looks=['Original',...Object.keys(grades),...Object.keys(duos),...Object.keys(classic).slice(1)];
export function lookFilter(look,amount=100){
  if(Object.hasOwn(matrices,look)){
    const mix=Math.min(1,Math.max(0,amount/100));
    return new filters.ColorMatrix({matrix:matrices[look].map((n,i)=>identity[i]+mix*(n-identity[i]))});
  }
  if(Object.hasOwn(classic,look)&&classic[look])return new filters[classic[look]]();
}
export function prepareLooks(host){
  const tile=el('canvas',{width:220,height:140}),ctx=tile.getContext('2d',{willReadFrequently:true});
  const buttons=Array.from(host.querySelectorAll('[data-look]'));
  const rail=host.querySelector('.look-chips');
  for(const key of ['All','Color','Duotone','Classic']){
    const chip=el('button',{'aria-pressed':String(key==='All')},key);
    chip.onclick=()=>{
      for(const b of rail.children)b.setAttribute('aria-pressed',String(b===chip));
      for(const b of buttons){
        const look=b.dataset.look;
        b.hidden=look!=='Original'&&key!=='All'&&!(look in ({Color:grades,Duotone:duos,Classic:classic})[key]);
      }
    };
    rail.append(chip);
  }
  let previous;
  const strength=host.querySelector('#strength');
  return obj=>{
    const source=obj?._originalElement,look=obj?.adjustments?.look||'Original';
    strength.parentElement.hidden=!source||!Object.hasOwn(matrices,look);
    strength.value=obj?.adjustments?.strength??100;
    strength.previousElementSibling.value=strength.value+'%';
    if(!source||source===previous)return;
    previous=source;
    const scale=Math.max(tile.width/source.width,tile.height/source.height);
    const w=source.width*scale,h=source.height*scale;
    ctx.clearRect(0,0,tile.width,tile.height);
    ctx.drawImage(source,(tile.width-w)/2,(tile.height-h)/2,w,h);
    const original=ctx.getImageData(0,0,tile.width,tile.height);
    for(const button of buttons){
      const filter=lookFilter(button.dataset.look);
      const imageData=new ImageData(new Uint8ClampedArray(original.data),tile.width,tile.height);
      if(filter)filter.applyTo2d({imageData,ctx});
      ctx.putImageData(imageData,0,0);
      button.querySelector('.look-sample').style.backgroundImage='url('+tile.toDataURL('image/webp',.85)+')';
    }
  };
}

export function layerFinishes(host,getObject,commit){
  const panel=host.querySelector('.finish-grid');
  const styles=['Clean','Lift','Offset','Glow','Neon','Outline','Pop','Cutout'];
  for(const name of styles){
    const button=el('button',{'data-finish':name});
    button.append(el('span',{'aria-hidden':'true'},'Aa'),name);
    button.onclick=()=>{
      const obj=getObject();if(!obj)return;
      const unit=(obj instanceof Textbox?obj.fontSize:Math.min(obj.width,obj.height))*.04;
      const outline=['Outline','Pop','Cutout'].includes(name);
      const accent=name==='Glow'?'#ffca47':name==='Neon'?'#5b32fe':name==='Offset'?'#ea504c':'#171831';
      const shadow={
        Lift:['rgba(16,21,47,0.42)',4,0,2],Offset:[accent,0,2,2],Glow:[accent,6,0,0],
        Neon:[accent,3,0,0],Pop:[accent,0,1.7,1.7],Cutout:['rgba(16,21,47,0.4)',2,.8,1]
      }[name];
      if(obj.type!=='path'||obj.fill)obj.set({stroke:outline?(name==='Outline'?accent:'#ffffff'):null,strokeWidth:outline?Math.max(1,unit*(name==='Outline'?.56:1.35)):0});
      obj.set('shadow',shadow?new Shadow({color:shadow[0],blur:unit*shadow[1],offsetX:unit*shadow[2],offsetY:unit*shadow[3]}):null);
      obj.setCoords();commit();
    };
    panel.append(button);
  }
  return obj=>{
    for(const button of panel.children)button.disabled=!obj||!!obj.smart||(['Outline','Pop','Cutout'].includes(button.dataset.finish)&&(obj instanceof FabricImage||obj.type==='path'&&!obj.fill));
  };
}
