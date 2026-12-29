// Smoke: Android Back in Drone Bag teardown multi-select matches Cancel (leave select, keep the bag).
// A teardown confirm on top is dismissed first. A second Back from the normal bag still closes it.
const { launch, check, w } = require('./xmas_smoke_lib');
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };

const bagState = p => p.evaluate(() => ({
  bag: !!document.getElementById('db-grid'),
  selectBar: !!(document.getElementById('db-select-bar') && !document.getElementById('db-select-bar').classList.contains('hidden')),
  tearHidden: !!(document.getElementById('db-sel-tear') && document.getElementById('db-sel-tear').classList.contains('hidden')),
  modal: !!document.getElementById('ws-confirm-modal'),
  selected: [...document.querySelectorAll('.drone-tile.selected')].map(x => x.dataset.tile),
}));

const enterSelect = p => p.evaluate(async () => {
  const tile = document.querySelector('[data-tile="d-batch-1"]');
  tile.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
  await new Promise(r => setTimeout(r, 520));
  tile.dispatchEvent(new PointerEvent('pointerup', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
  await new Promise(r => setTimeout(r, 80));
});

(async () => {
  const L = await launch();
  try {
    const p = await L.open('');
    await p.evaluate(async () => {
      __ws.save.drones.push(__ws.makeMonDrone(5, { id: 'd-batch-1', ivs: [8, 8, 8] }));
      __ws.closeAll();
      __ws.openDroneBag();
      await new Promise(r => setTimeout(r, 200));
    });

    await enterSelect(p);
    let s = await bagState(p);
    wrap('long-press enters teardown multi-select', s.bag && s.selectBar && s.selected.includes('d-batch-1'), JSON.stringify(s));

    const backSel = await p.evaluate(() => window.onNativeBack());
    await w(350);
    s = await bagState(p);
    wrap('Back in multi-select leaves select and keeps the bag open', backSel === true && s.bag && !s.selectBar && s.tearHidden && s.selected.length === 0, JSON.stringify({ backSel, ...s }));

    const backBag = await p.evaluate(() => window.onNativeBack());
    await w(350);
    s = await bagState(p);
    wrap('second Back from the normal bag closes it', backBag === true && !s.bag, JSON.stringify({ backBag, ...s }));

    await p.evaluate(async () => { __ws.closeAll(); __ws.openDroneBag(); await new Promise(r => setTimeout(r, 200)); });
    await enterSelect(p);
    await p.evaluate(() => document.getElementById('db-sel-cancel').click());
    await w(80);
    s = await bagState(p);
    wrap('Cancel still leaves multi-select and keeps the bag open', s.bag && !s.selectBar && s.tearHidden, JSON.stringify(s));

    await enterSelect(p);
    await p.evaluate(() => document.getElementById('db-sel-tear').click());
    await w(80);
    s = await bagState(p);
    wrap('Teardown opens the confirm dialog on top of multi-select', s.bag && s.selectBar && s.modal, JSON.stringify(s));

    const backModal = await p.evaluate(() => window.onNativeBack());
    await w(200);
    s = await bagState(p);
    wrap('Back dismisses the confirm first and leaves multi-select active', backModal === true && s.bag && s.selectBar && !s.modal, JSON.stringify({ backModal, ...s }));

    const backAfterModal = await p.evaluate(() => window.onNativeBack());
    await w(350);
    s = await bagState(p);
    wrap('Back after the confirm is gone leaves multi-select and keeps the bag', backAfterModal === true && s.bag && !s.selectBar, JSON.stringify({ backAfterModal, ...s }));
  } finally {
    await L.close();
  }
  if (fails) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
