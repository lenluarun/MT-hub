import {FabricImage,Rect,Textbox} from 'fabric';
import {readData} from './common.js';
export async function alpineLayers(width,height){
  const response=await fetch('/studio/alpine.webp');
  if(!response.ok)throw Error('Could not open the alpine photograph.');
  const image=await FabricImage.fromURL(await readData(await response.blob()));
  const photoWidth=width*.9,photoHeight=height*.56,scale=Math.max(photoWidth/image.width,photoHeight/image.height);
  image.set({left:width*.05,top:height*.285,cropX:(image.width-photoWidth/scale)/2,cropY:(image.height-photoHeight/scale)/2,width:photoWidth/scale,height:photoHeight/scale,scaleX:scale,scaleY:scale,layerName:'Mountain photograph'});
  const base=new Rect({left:0,top:0,width,height,fill:'#f6f0e5',strokeWidth:0,layerName:'Paper'});
  function type(text,y,size,options={}){
    return new Textbox(text,{left:width*.05,top:height*y,width:width*.9,fontFamily:'Arial',fontSize:Math.min(width,height)*size,fill:'#242b29',layerName:text,...options});
  }
  return [base,type('FIELD JOURNAL     /     THE DOLOMITES',.046,.025,{charSpacing:80}),type('Altitude',.085,.19,{fontFamily:'Georgia',charSpacing:-55}),image,type('Above the treeline',.87,.055,{fontFamily:'Georgia',fontStyle:'italic'}),type('A PHOTOGRAPHIC STUDY',.948,.019,{charSpacing:145})];
}
