// Optional Cloudflare Pages KV binding. The fragment key stays in the browser.
const sizeLimit=8*1024*1024;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
export async function onRequest({request,env}){
  const store=env.PHOTO_SHARES;
  const url=new URL(request.url);
  const fail=status=>new Response(null,{headers,status});
  if(!store)return request.method==='GET'&&!url.searchParams.has('id')?Response.json({version:0},{headers}):fail(404);
  if(request.method==='GET'){
    if(!url.searchParams.has('id'))return Response.json({version:1,temporary:!!env.LOCAL},{headers});
    const id=url.searchParams.get('id');
    if(!/^[a-f0-9-]{36}$/.test(id))return fail(400);
    const data=await store.get('photo:'+id,'arrayBuffer');
    if(!data)return fail(404);
    return new Response(data,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment'}});
  }
  if(request.method!=='POST')return fail(405);
  if(request.headers.get('origin')!==url.origin)return fail(403);
  if(request.headers.get('content-type')!=='application/octet-stream')return fail(415);
  const length=Number(request.headers.get('content-length'));
  if(!Number.isInteger(length)||length<29||length>sizeLimit)return fail(413);
  const data=await request.arrayBuffer();
  if(data.byteLength!==length)return fail(400);
  const id=crypto.randomUUID();
  await store.put('photo:'+id,data,{expirationTtl:604800});
  return Response.json({id},{headers,status:201});
}
