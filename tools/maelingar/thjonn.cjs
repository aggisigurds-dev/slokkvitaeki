// node thjonn.cjs <rót> <port> <uppruni> — skrár af diski, /api og föll af lifandi vef, AÐEINS GET
const http=require('http'),fs=require('fs'),path=require('path');const [,,ROT,PORT,UPP]=process.argv;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.webp':'image/webp'};
http.createServer(async(q,s)=>{const u=new URL(q.url,'http://x');const p=decodeURIComponent(u.pathname);
 if(/^\/(api|\.netlify\/functions)\//.test(p)){ if(!['GET','HEAD'].includes(q.method)){s.writeHead(200,{'content-type':'application/json'});return s.end('[]')}
  try{const r=await fetch(UPP+q.url,{method:q.method,headers:{cookie:q.headers.cookie||'',accept:q.headers.accept||'*/*',authorization:q.headers.authorization||''}});const b=Buffer.from(await r.arrayBuffer());const h={};for(const k of ['content-type','cache-control','etag'])if(r.headers.get(k))h[k]=r.headers.get(k);s.writeHead(r.status,h);return s.end(b)}catch(e){s.writeHead(502);return s.end('')}}
 let f=path.join(ROT,p);if(!f.startsWith(path.resolve(ROT))){s.writeHead(403);return s.end()} if(p.endsWith('/'))f=path.join(f,'index.html');
 fs.readFile(f,(e,b)=>{if(e){s.writeHead(404);return s.end('x')}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':u.searchParams.has('v')||/_bundle/.test(p)?'public,max-age=31536000':'no-cache'});s.end(b)})
}).listen(+PORT,'127.0.0.1',()=>console.log('ok',PORT));
