// Cloudflare Worker template. Configure TMDB_READ_TOKEN as a Worker secret,
// never as a variable in frontend code. No media is proxied.
const SITE_ORIGIN='https://bananami1kshake.github.io';
const supported=/^\/(?:trending\/(?:movie|tv)\/week|discover\/(?:movie|tv)|search\/(?:multi|movie|tv)|(?:movie|tv)\/\d{1,15}(?:\/recommendations)?|tv\/\d{1,15}\/season\/\d{1,3}|collection\/\d{1,15})$/;
const allowed=new Set(['language','page','query','sort_by','without_keywords','with_genres','with_original_language','append_to_response','primary_release_date.gte','primary_release_date.lte']);
export function upstreamURL(raw){
 const incoming=new URL(raw),path=incoming.pathname.replace(/^\/api\/tmdb(?=\/)/,'');
 if(!supported.test(path))return null;
 const target=new URL('https://api.themoviedb.org/3'+path);
 for(const [key,value] of incoming.searchParams){
  if(!allowed.has(key)||value.length>200||(key==='page'&&(!/^\d+$/.test(value)||Number(value)<1||Number(value)>500))||(key==='append_to_response'&&value!=='credits'))return null;
  target.searchParams.set(key,value);
 }
 target.searchParams.sort();return target;
}
function cors(origin){return {'Access-Control-Allow-Origin':origin,'Vary':'Origin','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),site=env.SITE_ORIGIN||SITE_ORIGIN;
 const headers=cors(site);
 if(origin!==site)return new Response('Forbidden',{status:403});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, OPTIONS'}});
 if(request.method!=='GET')return new Response('Method not allowed',{status:405,headers});
 const url=upstreamURL(request.url);if(!url)return new Response('Invalid metadata request',{status:400,headers});
 if(!env.TMDB_READ_TOKEN||!env.METADATA_LIMITER)return new Response('Metadata proxy not configured',{status:503,headers});
 const rate=await env.METADATA_LIMITER.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});if(!rate.success)return new Response('Too many requests',{status:429,headers});
 try{const response=await fetch(url,{headers:{Authorization:'Bearer '+env.TMDB_READ_TOKEN,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});return new Response(response.body,{status:response.status,headers:{...headers,'Cache-Control':response.ok?'public, max-age=300':'no-store'}});}
 catch{return new Response('Metadata service unavailable',{status:502,headers});}
}};
