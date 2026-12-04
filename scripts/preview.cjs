// Private local preview only. Production Netlify functions have no local bypass.
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist'),token=crypto.randomBytes(32).toString('hex');
const port=Number(process.env.PORT||4173),host='127.0.0.1';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.pdf':'application/pdf'};
async function start(){
  const {projectDataset}=await import('../netlify/lib/faculty-service.mjs');
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
    if(req.headers.host!==host+':'+port){res.writeHead(403);res.end('Local preview host required');return;}
    if(req.headers.origin&&req.headers.origin!=='http://'+host+':'+port){res.writeHead(403);res.end('Local origin required');return;}
    const url=new URL(req.url,'http://'+host+':'+port);
    if(req.method!=='GET'){res.writeHead(405);res.end();return;}
    if(url.pathname==='/api/faculty-config'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({mode:'local',label:'Private local preview'}));return;}
    if(url.pathname==='/api/faculty'){
      if(!String(req.headers.cookie||'').split(';').some(c=>c.trim()==='iya_preview='+token)){res.writeHead(401,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Open the local preview page first.'}));return;}
      try{const data=JSON.parse(fs.readFileSync(path.join(root,'.private/fall-2025.json'),'utf8'));res.setHeader('Content-Type','application/json');res.end(JSON.stringify(projectDataset(data,{})));}catch{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Private data is missing. Run prepare:faculty with the starter folder.'}));}return;
    }
    const file=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    // Only a single public output filename is permitted. Source and private paths are unreachable.
    if(!/^[a-zA-Z0-9_.-]+$/.test(file)){res.writeHead(404);res.end();return;}
    const target=path.join(dist,file);
    if(!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);res.end();return;}
    if(file==='index.html')res.setHeader('Set-Cookie','iya_preview='+token+'; HttpOnly; SameSite=Strict; Path=/');
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
  });
  server.listen(port,host,()=>console.log('Private faculty preview: http://'+host+':'+port+' (loopback only; Ctrl+C to stop)'));
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
