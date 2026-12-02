const http=require('http'),fs=require('fs'),path=require('path'),puppeteer=require('puppeteer-core');
const ROOT=path.resolve(__dirname,'../../game-web'),DEX=path.resolve(__dirname,'../../dex');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.json':'application/json','.jpg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);});
const w=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage();await p.setViewport({width:412,height:915});
await p.goto(`http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__ws&&__ws.map,{timeout:40000});await w(1500);
await p.evaluate(()=>{WS_DATA.PATCH_NOTES=WS_DATA.PATCH_NOTES_DRAFT;__ws.openPatchNotes();});await w(1200);
await p.evaluate(()=>{document.querySelectorAll('.pn-title').forEach(t=>t.textContent="What's New in 1.0.0")});await w(200);const h=await p.evaluate(()=>{const b=document.querySelector('#pn-body');return [b.scrollHeight,b.clientHeight]});console.log(JSON.stringify(h));
let i=0;for(let y=0;y<h[0];y+=h[1]-60){await p.evaluate(y=>{document.querySelector('#pn-body').scrollTop=y},y);await w(300);await p.screenshot({path:path.join(DEX,`t394_pn${i++}.png`)});}
console.log(i);await b.close();srv.close();})();
