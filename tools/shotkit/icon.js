const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 512, height: 512 });
  await p.goto('file:///workspace/fpv-gps-game/tools/icon.html'); await new Promise(r => setTimeout(r, 500));
  await p.screenshot({ path: '/workspace/fpv-gps-game/tools/icon-fg-512.png', omitBackground: true, clip: { x: 0, y: 0, width: 512, height: 512 } });
  await b.close();
})();
