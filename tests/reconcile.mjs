import assert from 'node:assert/strict';
import {reconcile} from '../studios/reconcile.mjs';

const layer=studioId=>({studioId,type:'Rect',left:12,top:10,opacity:1});
const page=pageId=>({version:1,name:'Invite',pageId,width:1080,height:1350,
  canvas:{background:'#fff',objects:[layer('a'),layer('b')]}});
const base={version:2,name:'Invite',current:0,pages:[page('one'),page('two')]};
const fresh=()=>structuredClone(base);
const objects=doc=>doc.pages[0].canvas.objects;

{
  const mine=fresh(),other=fresh();
  objects(mine)[0].left=48;
  objects(other)[0].opacity=.3;
  objects(other).push(layer('star'));
  objects(mine).push(layer('arrow'));
  mine.current=1;
  const {project,conflicts}=reconcile(base,mine,other);
  assert.equal(conflicts,0);
  assert.equal(project.current,1);
  assert.equal(objects(project)[0].left,48);
  assert.equal(objects(project)[0].opacity,.3);
  assert.deepEqual(objects(project).map(o=>o.studioId).sort(),['a','arrow','b','star']);
}

{
  const mine=fresh(),other=fresh();
  objects(mine)[0].top=100;
  objects(other)[0].top=200;
  objects(other)[1].opacity=.5;
  for(const preferMine of [true,false]){
    const {project,conflicts}=reconcile(base,mine,other,preferMine);
    assert.equal(conflicts,1);
    assert.equal(objects(project)[0].top,preferMine?100:200);
    assert.equal(objects(project)[1].opacity,.5);
  }
}

{
  const mine=fresh(),other=fresh();
  objects(mine).splice(0,1);
  objects(other)[0].left=70;
  assert.equal(reconcile(base,mine,other).conflicts,1);
  assert.deepEqual(objects(reconcile(base,mine,other).project),[layer('b')]);
  assert.equal(objects(reconcile(base,mine,other,false).project)[0].left,70);
  objects(other)[0].left=12;
  assert.equal(reconcile(base,mine,other).conflicts,0);
}

{
  const mine=fresh(),other=fresh();
  other.pages.reverse();
  mine.pages.push(page('three'));
  const {project,conflicts}=reconcile(base,mine,other);
  assert.equal(conflicts,0);
  assert.deepEqual(project.pages.map(p=>p.pageId),['two','three','one']);
  assert.equal(project.pages[project.current].pageId,'one');
  mine.pages=[page('two')];
  other.pages=[page('one')];
  assert.equal(reconcile(base,mine,other).conflicts,1);
}
console.log('Independent changes, conflicts, layer deletion, page order and local selection passed.');
