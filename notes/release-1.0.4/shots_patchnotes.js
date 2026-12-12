// 1.0.4 patch-notes screen screenshots from the packaged (live channel) www.
const { launch, w } = require('/workspace/nwc-finale/pkg95/lib_pkg');
const OUT = process.env.OUT;
(async () => {
  const L = await launch();
  for (const [name, vw, vh] of [['412x915', 412, 915], ['360x640', 360, 640]]) {
    const p = await L.open('&patchnotes=1', { fresh: true, settle: 2500 });
    await p.setViewport({ width: vw, height: vh });
    await p.evaluate(() => { __ws.closeAll(); __ws.openSettings(); });
    await w(500);
    await p.evaluate(() => document.getElementById('st-patch').click());
    await w(900);
    const r = await p.evaluate(() => { const b = document.getElementById('pn-body'); const t = document.querySelector('.pn-title'); return { title: t && t.textContent, sh: b.scrollHeight, ch: b.clientHeight }; });
    console.log(name, JSON.stringify(r));
    await p.screenshot({ path: OUT + 'patch-notes-' + name + '-top.png' });
    await p.evaluate(() => { const b = document.getElementById('pn-body'); b.scrollTop = b.scrollHeight; });
    await w(400);
    await p.screenshot({ path: OUT + 'patch-notes-' + name + '-bottom.png' });
    await p.close();
  }
  await L.close();
})();
