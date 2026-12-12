// b97: walk the packaged live-channel build's main menus and screenshot them; flag visible test/debug/dev wording.
const { launch, w } = require('/workspace/nwc-finale/pkg95/lib_pkg');
const OUT = process.env.OUT || '/workspace/release-104-wt/notes/release-1.0.4/shots-b97/';
const RX = /\btest\b|debug|cheat|\bdev\b|prerelease|pre-release|test build|test event|nwc|northeast|whoop champs|webleed|preview/i;
(async () => {
  const L = await launch();
  const p = await L.open('', { fresh: true });
  const menus = [
    ['map', () => __ws.closeAll()],
    ['settings', () => { __ws.closeAll(); __ws.openSettings(); }],
    ['pilot', () => { __ws.closeAll(); __ws.openPilot(); }],
    ['drone-bag', () => { __ws.closeAll(); __ws.openDroneBag(); }],
    ['item-bag', () => { __ws.closeAll(); __ws.openItemBag(); }],
    ['journal', () => { __ws.closeAll(); __ws.openJournal(); }],
    ['gym-bosses', () => { __ws.closeAll(); __ws.openLeaders(); }],
    ['achievements', () => { __ws.closeAll(); __ws.openAchievements(); }],
    ['challenges', () => { __ws.closeAll(); __ws.openChallenges(); }],
    ['patch-notes', () => { __ws.closeAll(); __ws.openPatchNotes(); }],
    ['wardrobe', () => { __ws.closeAll(); __ws.openWardrobe(); }],
  ];
  for (const [name, fn] of menus) {
    try { await p.evaluate(fn); } catch (e) { console.log('ERR open ' + name + ' ' + e.message); continue; }
    await w(900);
    // find scrollable containers
    const info = await p.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const txt = document.body.innerText;
      const hits = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.children.length) continue;
        const t = (el.textContent || '').trim();
        if (t && /\btest\b|debug|cheat|\bdev\b|prerelease|pre-release|test build|test event|\bnwc\b|northeast|whoop champs|webleed|preview|demo/i.test(t) && vis(el)) hits.push((el.id ? '#' + el.id + ' ' : '') + t.slice(0, 120));
      }
      const btns = [...document.querySelectorAll('button, [role=button]')].filter(vis).map(b => (b.id || '') + ':' + (b.innerText || b.title || '').trim().replace(/\s+/g, ' ').slice(0, 30));
      const sc = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && vis(e)).map(e => e);
      window.__sc = sc;
      return { hits, btns, scrollers: sc.map(e => (e.id || e.className) + ' ' + e.scrollHeight + '/' + e.clientHeight) };
    });
    console.log('== ' + name + ' hits=' + JSON.stringify(info.hits) + ' scrollers=' + JSON.stringify(info.scrollers));
    console.log('   buttons: ' + info.btns.join(' | '));
    await p.screenshot({ path: OUT + name + '.png' });
    const n = info.scrollers.length;
    if (n) {
      for (let i = 1; i <= 8; i++) {
        const done = await p.evaluate(i => { const e = window.__sc[window.__sc.length - 1]; const step = e.clientHeight * 0.85; e.scrollTop = step * i; return e.scrollTop + e.clientHeight >= e.scrollHeight - 2; }, i);
        await w(500);
        await p.screenshot({ path: OUT + name + '-scroll' + i + '.png' });
        if (done) break;
      }
    }
  }
  console.log('page errors: ' + L.errs.length + ' ' + L.errs.slice(0, 3).join(' | '));
  await L.close();
})().catch(e => { console.error(e); process.exit(1); });
