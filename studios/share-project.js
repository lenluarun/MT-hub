import {looks} from './finishes.js';
// Shared links are untrusted. Construct a limited Fabric document, never hydrate
// arbitrary class names, nested resources or canvas options from the URL.
const fields={
  number:'left top width height scaleX scaleY skewX skewY angle opacity strokeWidth strokeMiterLimit strokeDashOffset rx ry cropX cropY fontSize charSpacing lineHeight',
  boolean:'visible flipX flipY strokeUniform hasControls lockMovementX lockMovementY lockScalingX lockScalingY lockRotation underline linethrough overline',
  string:'originX originY strokeLineCap strokeLineJoin fillRule paintFirst globalCompositeOperation layerName psdFolder fontFamily fontStyle textAlign direction textBackgroundColor backgroundColor'
};
const color=value=>typeof value==='string'&&/^(#[a-f0-9]{3,8}|[a-z]{1,20}|rgba?\([0-9., %]+\))$/i.test(value);
function check(ok){if(!ok)throw Error('This design cannot be shared by link. Use an editable JSON export.')}
const validId=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value);
function numeric(value){return Number.isFinite(value)&&Math.abs(value)<=65536}
function pick(source,keys,test=numeric){
  return Object.fromEntries(keys.split(' ').filter(k=>test(source[k])).map(k=>[k,source[k]]));
}
function paint(value){
  if(!value||color(value))return value||null;
  check(value.type==='linear'&&Array.isArray(value.colorStops)&&value.colorStops.length<=16);
  return {type:'linear',gradientUnits:'percentage',coords:pick(value.coords,'x1 x2 y1 y2'),
    colorStops:value.colorStops.map(stop=>{
      check(color(stop.color)&&numeric(stop.offset));
      return {offset:stop.offset,color:stop.color};
    })};
}

function layer(obj,mask=false){
  check((mask?['Rect','Ellipse']:['Textbox','Image','Rect','Triangle','Polygon','Ellipse','Path']).includes(obj.type));
  const out={type:obj.type};
  if(validId(obj.studioId))out.studioId=obj.studioId;
  for(const [type,keys] of Object.entries(fields)){
    Object.assign(out,pick(obj,keys,v=>type==='number'?numeric(v):typeof v===type&&(type!=='string'||v.length<=512)));
  }
  out.fill=paint(obj.fill);out.stroke=paint(obj.stroke);
  if(obj.shadow&&color(obj.shadow.color))out.shadow={...pick(obj.shadow,'offsetX offsetY blur'),color:obj.shadow.color};
  if(obj.clipPath&&!mask)out.clipPath=layer(obj.clipPath,true);
  if(obj.type==='Image'){
    check(typeof obj.src==='string'&&/^data:image\/(png|webp|jpeg|avif|gif|bmp);base64,[a-z0-9+/=]+$/i.test(obj.src));
    out.src=obj.src;
    if(obj.adjustments){
      const adjustments=pick(obj.adjustments,'brightness contrast saturation vibrance blur hue gamma pixelate sharpen strength',v=>numeric(v)&&Math.abs(v)<=180);
      if(looks.includes(obj.adjustments.look))adjustments.look=obj.adjustments.look;
      out.adjustments=adjustments;
    }
  }
  if(obj.type==='Textbox'){
    check(typeof obj.text==='string'&&obj.text.length<=12000&&out.fontSize>0&&out.fontSize<=4096);
    out.text=obj.text;
    if(typeof obj.fontWeight==='string'||numeric(obj.fontWeight))out.fontWeight=obj.fontWeight;
  }
  if(obj.type==='Polygon'){
    check(Array.isArray(obj.points)&&obj.points.length<=8192);
    out.points=obj.points.map(p=>{check(numeric(p.x)&&numeric(p.y));return {x:p.x,y:p.y}});
  }
  if(obj.type==='Path'){
    check(Array.isArray(obj.path)&&obj.path.length<=40000);
    out.path=obj.path.map(([op,...args])=>{
      check(typeof op==='string'&&/^[MLQCZ]$/.test(op)&&args.length===({M:2,L:2,Q:4,C:6,Z:0})[op]&&args.every(numeric));
      return [op,...args];
    });
  }
  return out;
}

export function portableProject(project){
  check(project.version===1&&typeof project.name==='string'&&Array.isArray(project.canvas?.objects)&&project.canvas.objects.length<=250);
  check([project.width,project.height].every(n=>Number.isInteger(n)&&n>=16&&n<=4096));
  return {version:1,...(validId(project.pageId)?{pageId:project.pageId}:{}),width:project.width,height:project.height,name:project.name.slice(0,160),
    canvas:{background:color(project.canvas.background)?project.canvas.background:'',objects:project.canvas.objects.map(obj=>layer(obj))}};
}

export function portableDocument(project){
  if(project?.version!==2)return portableProject(project);
  check(typeof project.name==='string'&&Array.isArray(project.pages)&&project.pages.length>0&&project.pages.length<=50);
  return {version:2,name:project.name.slice(0,160),current:project.current,pages:project.pages.map(portableProject)};
}
