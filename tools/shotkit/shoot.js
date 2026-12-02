// Real-time headless Chrome screenshots of the demo with mocked GPS.
const puppeteer = require('puppeteer-core');
const [,, base, out, waitMs, ...rest] = process.argv;
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const jobs = JSON.parse(rest.join(' '));
  for (const [file, query, wait, sel, extra, post] of jobs) {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
    page.on('console', m => { const t = m.text(); if (/error|fail|warn/i.test(t)) console.log('  [console]', file, t.slice(0, 200)); });
    page.on('pageerror', e => console.log('  [pageerror]', file, e.message));
    await page.goto(`${base}?${query}`, { waitUntil: 'load' });
    if (sel) {
      // wait for a DOM condition (JS expression), then a fixed extra delay: steadier mid-animation frames
      await page.waitForFunction(sel, { polling: 'raf', timeout: (wait || 20000) + 15000 });
      await new Promise(r => setTimeout(r, extra || 0));
      // optional: freeze the animation at an exact point (headless software GL lags real time)
      if (post) await page.evaluate(post);
    } else await new Promise(r => setTimeout(r, wait || Number(waitMs)));
    await page.screenshot({ path: `${out}/${file}` });
    console.log('captured', file);
    await page.close();
  }
  await browser.close();
})();
