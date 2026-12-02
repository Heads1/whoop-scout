const http=require('http'),fs=require('fs'),path=require('path'),puppeteer=require('puppeteer-core');
const ROOT=path.resolve(__dirname,'../../game-web'),DEX=path.resolve(__dirname,'../../dex');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.json':'application/json'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return;}s.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);});
const w=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${srv.address().port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [name,q] of [['on','&mockfriends=1'],['off','']]){
  const p=await b.newPage();await p.setViewport({width:412,height:915});
  await p.goto(base+q,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__ws&&__ws.map&&__ws.spots.length>0,{timeout:40000});await w(4000);
  const r=await p.evaluate(()=>{const d=document.getElementById('hud-friends-dot');const bt=document.getElementById('btn-pilot').getBoundingClientRect();const dr=d.getBoundingClientRect();return {hidden:d.hidden,disp:getComputedStyle(d).display,dot:[dr.left,dr.top,dr.width],btn:[bt.left,bt.top,bt.width]};});
  console.log(name,JSON.stringify(r));
  await p.screenshot({path:`${DEX}/t401_${name}.png`,clip:{x:292,y:0,width:120,height:110}});
  await p.close();}
 await b.close();srv.close();})();
