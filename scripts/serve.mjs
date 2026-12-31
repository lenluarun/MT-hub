// The dev server uses the same request handler as Pages, with temporary storage.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname,resolve,sep} from 'node:path';
import {onRequest} from '../server/shares.mjs';

const root=await realpath(fileURLToPath(new URL('../dist',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.wasm':'application/wasm','.mp4':'video/mp4','.vtt':'text/vtt','.jpg':'image/jpeg'};
const files=new Map();
const storage={
  async get(key){return files.get(key)||null},
  async put(key,data,{expirationTtl}){
    const used=[...files.values()].reduce((n,file)=>n+file.byteLength,0);
    if(files.size>=512||used+data.byteLength>128*1024*1024)throw Error('Local storage full');
    files.set(key,data);
    setTimeout(()=>files.delete(key),expirationTtl*1000).unref();
  }
};

const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/photo'){
      const headers=new Headers(req.headers);
      const protocol=headers.get('x-forwarded-proto')==='https'?'https':'http';
      const preview=process.env.CODEX_PREVIEW_HOST;
      const origin=preview?'https://'+preview:process.env.PUBLIC_ORIGIN||protocol+'://'+req.headers.host;
      const endpoint=new URL(url.pathname+url.search,origin);
      const request=new Request(endpoint,{method:req.method,headers,
        ...(['GET','HEAD'].includes(req.method)?{}:{body:req,duplex:'half'})});
      const response=await onRequest({request,env:{PHOTO_SHARES:storage,LOCAL:true}});
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(new Uint8Array(await response.arrayBuffer()));
      return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return}
    let path=decodeURIComponent(url.pathname);
    if(path.endsWith('/'))path+='index.html';
    const file=await realpath(resolve(root,'.'+path));
    if(!file.startsWith(root+sep))throw Error();
    const info=await stat(file);
    if(info.isDirectory()){
      res.writeHead(301,{Location:url.pathname+'/'}).end();
      return;
    }
    if(!info.isFile())throw Error();
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':info.size});
    if(req.method==='HEAD')res.end();
    else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{
    res.writeHead(req.url.startsWith('/api/photo')?503:404).end();
  }
});
const port=Number(process.env.PORT||3000);
server.listen(port,'0.0.0.0',()=>console.log('MT HUB at http://localhost:'+port+' · Local share links expire on restart or after 7 days.'));
