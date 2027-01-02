import {DurableObject} from 'cloudflare:workers';

// One private Durable Object per design. The public route is a same-origin Pages Function.
const ttl=7*24*60*60*1000;
const maxBytes=8*1024*1024;
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
const fail=status=>new Response(null,{status,headers});
const json=(value,status=200)=>Response.json(value,{status,headers});
export default {fetch(){return fail(404)}};

export class StudioRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.db=ctx.storage.sql;
    this.db.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, editor TEXT, viewer TEXT, owner TEXT, rev INTEGER, expires INTEGER)');
    this.db.exec('CREATE TABLE IF NOT EXISTS parts (role TEXT, part INTEGER, content BLOB, PRIMARY KEY(role, part))');
  }
  meta(){return this.db.exec('SELECT * FROM room WHERE id=1').toArray()[0]}
  write(role,bytes){
    const size=512*1024;
    for(let i=0;i<bytes.byteLength;i+=size)
      this.db.exec('INSERT INTO parts VALUES(?,?,?)',role,i,bytes.slice(i,i+size));
  }
  save(room,body,boundary){
    this.ctx.storage.transactionSync(()=>{
      this.db.exec('DELETE FROM parts');
      this.write('editor',body.slice(4,boundary));
      this.write('viewer',body.slice(boundary));
      this.db.exec('INSERT OR REPLACE INTO room VALUES(1,?,?,?,?,?)',room.editor,room.viewer,room.owner,room.rev,room.expires);
    });
  }
  async fetch(req){
    const creating=req.method==='POST',socket=req.headers.get('Upgrade')?.toLowerCase()==='websocket';
    const offered=req.headers.get('Sec-WebSocket-Protocol')?.split(',').map(s=>s.trim());
    const token=socket?offered?.[1]:req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    const old=this.meta();
    if(!creating && (!old || old.expires<=Date.now()))return fail(410);
    if(creating && old)return fail(409);
    const role=old && (token===old.editor?'editor':token===old.viewer?'viewer':null);
    if(req.method==='DELETE'){
      if(token!==old.owner)return fail(403);
      await this.erase();return json({closed:true});
    }
    if(!creating&&!role)return fail(403);
    if(socket){
      if(!role||offered[0]!=='mt-room-v1')return fail(403);
      if(this.ctx.getWebSockets().length>=32)return fail(429);
      const [client,server]=Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server,[role]);
      const id=crypto.randomUUID().slice(0,8);
      server.serializeAttachment({id,role,last:0});
      server.send(JSON.stringify({type:'hello',id,rev:old.rev,role}));
      this.presence();
      return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'mt-room-v1'}});
    }
    if(req.method==='GET'){
      const extra={'X-Role':role,'X-Revision':String(old.rev),'X-Expires':String(old.expires)};
      if(role==='editor')extra['X-Viewer-Key']=old.viewer;
      if(req.headers.get('If-None-Match')==='"'+old.rev+'"')return new Response(null,{status:304,headers:{...headers,...extra}});
      const chunks=this.db.exec('SELECT content FROM parts WHERE role=? ORDER BY part',role).toArray().map(r=>r.content);
      return new Response(new Blob(chunks),{headers:{...headers,...extra,'Content-Type':'application/octet-stream'}});
    }
    if(!creating&&(req.method!=='PUT'||role!=='editor'))return fail(403);
    if(req.headers.get('Content-Type')!=='application/octet-stream')return fail(415);
    const size=Number(req.headers.get('Content-Length'));
    if(!Number.isInteger(size)||size<8||size>maxBytes)return fail(413);
    const body=await req.arrayBuffer();
    if(body.byteLength!==size)return fail(400);
    const boundary=4+new DataView(body).getUint32(0);
    if(boundary<6||boundary+2>size)return fail(400);
    const room=this.meta();
    if(creating){
      if(room)return fail(409);
      const initial={editor:key(),viewer:key(),owner:key(),rev:1,expires:Date.now()+ttl};
      this.save(initial,body,boundary);
      await this.ctx.storage.setAlarm(initial.expires);
      return json(initial,201);
    }
    // Recheck the revision after reading the streamed body, then commit both projections atomically.
    if(!room||room.expires<=Date.now())return fail(410);
    if(room.editor!==token)return fail(403);
    if(req.headers.get('If-Match')!=='"'+room.rev+'"')return json({rev:room.rev},409);
    room.rev++;this.save(room,body,boundary);
    this.send({type:'update',rev:room.rev});
    return json({rev:room.rev});
  }
  send(event,except,role){
    const raw=JSON.stringify(event);
    for(const ws of this.ctx.getWebSockets(role))if(ws!==except&&ws.readyState===1){
      try{ws.send(raw)}catch{}
    }
  }
  presence(){
    this.send({type:'people',editors:this.ctx.getWebSockets('editor').filter(w=>w.readyState===1).length,
      viewers:this.ctx.getWebSockets('viewer').filter(w=>w.readyState===1).length});
  }
  webSocketMessage(ws,message){
    if(typeof message!=='string'||message.length>250)return ws.close(1008,'Unsupported message');
    const guest=ws.deserializeAttachment();
    if(guest?.role!=='editor'||Date.now()-guest.last<80)return;
    let p;try{p=JSON.parse(message)}catch{return}
    if(p?.type!=='pointer'||![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||!Number.isInteger(p.page)||p.page<0||p.page>=50)return;
    guest.last=Date.now();ws.serializeAttachment(guest);
    this.send({type:'pointer',id:guest.id,x:p.x,y:p.y,page:p.page},ws,'editor');
  }
  webSocketClose(ws,code,reason){try{ws.close(code===1005?1000:code,reason)}catch{}this.presence()}
  webSocketError(ws){try{ws.close(1011,'Disconnected')}catch{}this.presence()}
  async erase(){
    for(const ws of this.ctx.getWebSockets())try{ws.close(4001,'Session ended')}catch{}
    this.ctx.storage.transactionSync(()=>{this.db.exec('DELETE FROM parts');this.db.exec('DELETE FROM room')});
    await this.ctx.storage.deleteAlarm();
  }
  async alarm(){const room=this.meta();if(!room||room.expires<=Date.now())await this.erase();else await this.ctx.storage.setAlarm(room.expires)}
}

