const noCache={'Cache-Control':'no-store'};
export async function onRequest({env,request}){
  const url=new URL(request.url);
  const reject=status=>new Response(null,{status,headers:noCache});
  if(!env.STUDIO_ROOMS)return reject(503);
  const create=request.method==='POST';
  if(!['GET','PUT','POST','DELETE'].includes(request.method))return reject(405);
  if(request.method!=='GET'||request.headers.has('Upgrade')){
    if(request.headers.get('Origin')!==url.origin)return reject(403);
  }
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return reject(403);
  if(create&&(url.searchParams.has('id')||request.headers.has('Upgrade')))return reject(400);
  const id=create?crypto.randomUUID():url.searchParams.get('id');
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id||''))return reject(400);
  const stub=env.STUDIO_ROOMS.getByName(id);
  const result=await stub.fetch(request);
  if(!create||!result.ok)return result;
  return Response.json({id,...await result.json()},{status:201,headers:noCache});
}
