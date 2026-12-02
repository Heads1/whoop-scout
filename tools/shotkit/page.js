const puppeteer = require('puppeteer-core');
const [,, url, out, w, h] = process.argv;
(async () => { const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: +w, height: +h }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await new Promise(r => setTimeout(r, 600)); await p.screenshot({ path: out }); await b.close(); })();
