// Rules test (local Firestore emulator only, demo project): permanent map spots registry mapTiles/{tx_ty}.
// Run: java -jar cloud-firestore-emulator-*.jar --host 127.0.0.1 --port 8091, then node rules-test-maptiles.js [firestore.rules]
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const f = require('firebase/firestore');
let pass = 0, failN = 0;
async function ok(name, p) { try { await assertSucceeds(p); pass++; console.log('PASS', name); } catch (e) { failN++; console.log('FAIL', name, e.message); } }
async function no(name, p) { try { await assertFails(p); pass++; console.log('PASS', name); } catch (e) { failN++; console.log('FAIL', name, e.message); } }
(async () => {
  const env = await initializeTestEnvironment({ projectId: 'demo-ws-maptiles', firestore: { host: '127.0.0.1', port: 8091, rules: fs.readFileSync(process.argv[2] || __dirname + '/firestore.rules', 'utf8') } });
  const A = env.authenticatedContext('A').firestore(), B = env.authenticatedContext('B').firestore(), X = env.unauthenticatedContext().firestore();
  const it = (id) => ({ id, k: 'battle', la: 36.07, lo: -95.89, l: 'Park' });
  const doc = (uid, items, bandos, extra = {}) => Object.assign({ v: 1, src: 'osm', items, ids: items.map(o => o.id), bandos, updatedAt: f.serverTimestamp(), updatedBy: uid }, extra);
  const T = '-11987_6012';
  await no('signed-out read refused', f.getDoc(f.doc(X, 'mapTiles/' + T)));
  await ok('signed-in read of a missing tile', f.getDoc(f.doc(A, 'mapTiles/' + T)));
  await no('create with bad tile id refused', f.setDoc(f.doc(A, 'mapTiles/abc'), doc('A', [it('osm-way-1')], [], { createdAt: f.serverTimestamp() })));
  await no('create with someone else as updatedBy refused', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('B', [it('osm-way-1')], [], { createdAt: f.serverTimestamp() })));
  await no('create with extra field refused', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('A', [it('osm-way-1')], [], { createdAt: f.serverTimestamp(), junk: 1 })));
  await no('create with ids/items size mismatch refused', f.setDoc(f.doc(A, 'mapTiles/' + T), Object.assign(doc('A', [it('osm-way-1')], [], { createdAt: f.serverTimestamp() }), { ids: [] })));
  await ok('create a tile', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('A', [it('osm-way-1'), it('osm-way-2')], ['osm-way-2'], { createdAt: f.serverTimestamp() })));
  await ok('B reads it', f.getDoc(f.doc(B, 'mapTiles/' + T)));
  await no('create over an existing tile (new createdAt) refused', f.setDoc(f.doc(B, 'mapTiles/' + T), doc('B', [it('osm-way-1'), it('osm-way-2'), it('osm-way-3')], ['osm-way-2'], { createdAt: f.serverTimestamp() }), { merge: true }));
  await ok('B adds a place and a Bando (merge)', f.setDoc(f.doc(B, 'mapTiles/' + T), doc('B', [it('osm-way-1'), it('osm-way-2'), it('osm-way-3')], ['osm-way-2', 'osm-way-3']), { merge: true }));
  await no('removing a place refused', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('A', [it('osm-way-1'), it('osm-way-2')], ['osm-way-2', 'osm-way-3']), { merge: true }));
  await no('removing a Bando refused', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('A', [it('osm-way-1'), it('osm-way-2'), it('osm-way-3')], ['osm-way-2']), { merge: true }));
  await no('osm tile back to gen refused', f.setDoc(f.doc(A, 'mapTiles/' + T), doc('A', [it('osm-way-1'), it('osm-way-2'), it('osm-way-3')], ['osm-way-2', 'osm-way-3'], { src: 'gen' }), { merge: true }));
  await no('delete refused', f.deleteDoc(f.doc(A, 'mapTiles/' + T)));
  const G = '5_-7';
  await ok('create an empty WORLD_SEED tile', f.setDoc(f.doc(A, 'mapTiles/' + G), doc('A', [], [], { src: 'gen', createdAt: f.serverTimestamp() })));
  await ok('gen tile upgraded to osm with places', f.setDoc(f.doc(B, 'mapTiles/' + G), doc('B', [it('osm-node-9')], ['gen-b-5--7']), { merge: true }));
  const big = Array.from({ length: 401 }, (_, i) => it('osm-node-' + i));
  await no('more than 400 places refused', f.setDoc(f.doc(A, 'mapTiles/1_1'), doc('A', big, [], { createdAt: f.serverTimestamp() })));
  await ok('other collections still closed (catch-all)', (async () => { await assertFails(f.setDoc(f.doc(A, 'spots/x'), { a: 1 })); })());
  console.log('RESULT pass=' + pass + ' fail=' + failN);
  await env.cleanup();
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
