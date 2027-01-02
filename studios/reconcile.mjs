// Three-way merge keyed by permanent page and layer IDs. Ignore the other user's viewport.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function choose(before,local,remote,conflict){
  if(same(local,before))return remote;
  if(same(remote,before)||same(remote,local))return local;
  return conflict(local,remote);
}
function fields(before,local,remote,conflict){
  const result={};
  for(const key of new Set([...Object.keys(local),...Object.keys(remote)])){
    const value=choose(before[key],local[key],remote[key],conflict);
    if(value!==undefined)result[key]=value;
  }
  return result;
}
function ordered(before,local,remote,field,combine,conflict){
  const index=list=>new Map(list.map(o=>[o[field],o]));
  const a=index(before),b=index(local),c=index(remote);
  const shared=key=>a.has(key)&&b.has(key)&&c.has(key);
  const common=map=>Array.from(map.keys()).filter(shared);
  const order=choose(common(a),common(b),common(c),conflict).slice();
  // Keep inserts adjacent to the closest surviving predecessor.
  for(const map of [c,b]){
    let slot=0;
    for(const key of map.keys()){
      if(!order.includes(key))order.splice(slot,0,key);
      slot=order.indexOf(key)+1;
    }
  }
  return order.map(key=>{
    const original=a.get(key),mine=b.get(key),theirs=c.get(key);
    if(original&&mine&&theirs)return combine(original,mine,theirs,conflict);
    return choose(original,mine,theirs,conflict);
  }).filter(Boolean);
}
export function reconcile(base,mine,theirs,preferLocal=true){
  let conflicts=0;
  const conflict=(a,b)=>{conflicts++;return preferLocal?a:b};
  function page(a,b,c){
    const {pageId}=a;
    const objects=ordered(a.canvas.objects,b.canvas.objects,c.canvas.objects,'studioId',fields,conflict);
    return {version:1,pageId,name,width:choose(a.width,b.width,c.width,conflict),
      height:choose(a.height,b.height,c.height,conflict),canvas:{objects,
        background:choose(a.canvas.background,b.canvas.background,c.canvas.background,conflict)}};
  }
  const name=choose(base.name,mine.name,theirs.name,conflict);
  const pages=ordered(base.pages,mine.pages,theirs.pages,'pageId',page,conflict);
  if(!pages.length||pages.length>50||pages.some(p=>p.canvas.objects.length>250)){
    return {project:conflict(mine,theirs),conflicts};
  }
  const current=Math.max(0,pages.findIndex(p=>p.pageId===mine.pages[mine.current]?.pageId));
  return {project:{version:2,name,pages,current},conflicts};
}
