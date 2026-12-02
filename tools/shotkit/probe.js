const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => console.log('ERR', e.message));
  const t0 = Date.now();
  await p.goto('http://127.0.0.1:8767/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&any=1&shot=propspin&shotdelay=4000');
  for (let i = 0; i < 40; i++) {
    const r = await p.evaluate(() => ({ drops: document.querySelectorAll('.prop-drop').length, orbs: document.querySelectorAll('.item-orb').length, txt: document.getElementById('ps-result')?.textContent, rot: document.getElementById('ps-prop')?.style.transform }));
    console.log(Date.now() - t0, JSON.stringify(r));
    await new Promise(r => setTimeout(r, 250));
  }
  await b.close();
})();
