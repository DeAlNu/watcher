import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAccess, effectivePerms } from '../src/access.js';
import { cancelledTypes, groupListeners, matchReads } from '../src/scan.js';

const tab = (over = {}) => ({ log: [], signals: {}, scan: null, ...over });
const find = (groups, label) => groups.flatMap((g) => g.items).find((i) => i.label === label);

test('semua butir daftar ada', () => {
  const g = buildAccess(tab());
  assert.deepEqual(g.map((x) => x.items.length), [11, 9, 6, 10]);
  assert.ok(g.flatMap((x) => x.items).every((i) => i.text && i.detail));
});

test('tanpa pindai, hasil tidak ditebak', () => {
  const g = buildAccess(tab());
  for (const l of ['Leaving the page', 'Right-click', 'Typing']) assert.equal(find(g, l).status, 'unknown');
});

test('izin mengikuti keadaan browser', () => {
  const g = buildAccess(tab({ signals: { 0: { media: ['camera'], perms: { geolocation: 'denied', 'clipboard-read': 'granted', microphone: 'prompt' } } } }));
  assert.equal(find(g, 'Location').status, 'denied');
  assert.equal(find(g, 'Clipboard contents').status, 'granted');
  assert.equal(find(g, 'Microphone').status, 'ask');
  assert.equal(find(g, 'Camera').status, 'active');
});

test('kolom terkirim dikenali dari namanya, host tidak dianggap nama orang', () => {
  const g = buildAccess(tab({ log: [{ keys: ['full_name', 'email'], query: ['posisi'] }] }));
  assert.equal(find(g, 'Name').status, 'sent');
  assert.equal(find(g, 'Position').status, 'sent');
  assert.equal(find(g, 'Answers').status, 'can');
});

test('blokir klik kanan dibedakan dari sekadar didengarkan', () => {
  const l = (type, description) => ({ type, handler: { description } });
  assert.deepEqual(cancelledTypes([l('contextmenu', 'e => e.preventDefault()'), l('copy', 'e => log(e)'),
    l('paste', 'function onpaste(event) { return false }'), l('click', 'e => e.preventDefault()')]), ['contextmenu', 'paste']);
});

test('pintasan keyboard yang dibatalkan ikut terbaca sebagai blokir', () => {
  const l = (type, description) => ({ type, handler: { description } });
  const blocks = cancelledTypes([
    l('keydown', "e => { if (e.ctrlKey && e.key === 'c') e.preventDefault(); }"),
    l('keyup', 'e => doStuff(e)')
  ]);
  assert.deepEqual(blocks, ['keydown']);
  const g = buildAccess(tab({ scan: { listeners: { keyboard: { keydown: 1 } }, blocks, reads: [] } }));
  assert.equal(find(g, 'Keyboard shortcuts').status, 'block');
});

test('seleksi teks dimatikan lewat CSS terbaca tanpa pindai', () => {
  const g = buildAccess(tab({ signals: { 0: { noSelect: true } } }));
  assert.equal(find(g, 'Text selection').status, 'block');
  // Apps Script: sinyal dari bingkai dalam pun terhitung.
  const inner = buildAccess(tab({ url: 'https://script.google.com/exec', signals: { 0: {}, 4: { noSelect: true } } }));
  assert.equal(find(inner, 'Text selection').status, 'block');
});

test('pembacaan data dikenali dari kode', () => {
  assert.deepEqual(matchReads('x = navigator.userAgent; y = screen.width'), ['browser', 'screen']);
});

test('Apps Script memakai izin bingkai, bukan halaman luarnya', () => {
  const signals = { 0: { perms: { camera: 'prompt' } }, 7: { perms: { camera: 'denied' } } };
  assert.equal(effectivePerms({ url: 'https://script.google.com/macros/s/x/exec', signals }).camera, 'denied');
  assert.equal(effectivePerms({ url: 'https://contoh.id/', signals }).camera, 'prompt');
});

test('izin per bingkai: lintas beberapa bingkai, yang paling permisif menang', () => {
  const signals = { 0: { perms: { camera: 'prompt' } }, 5: { perms: { camera: 'denied' } }, 6: { perms: { camera: 'granted' } } };
  // Apps Script: hanya bingkai dalam (5 denied, 6 granted) -> ada yang granted.
  assert.equal(effectivePerms({ url: 'https://script.google.com/a/exec', signals }).camera, 'granted');
});

test('izin per bingkai: Apps Script tanpa bingkai dalam jatuh ke bingkai yang ada', () => {
  const signals = { 0: { perms: { microphone: 'granted' } } };
  assert.equal(effectivePerms({ url: 'https://script.google.com/exec', signals }).microphone, 'granted');
});

test('izin per bingkai: situs biasa memakai semua bingkai, termasuk halaman luar', () => {
  const signals = { 0: { perms: { geolocation: 'denied' } }, 3: { perms: { geolocation: 'granted' } } };
  assert.equal(effectivePerms({ url: 'https://toko.co.id/', signals }).geolocation, 'granted');
});

test('izin per bingkai: tanpa data izin, status kosong (bukan error)', () => {
  assert.deepEqual(effectivePerms({ url: 'https://x/', signals: {} }), {});
  assert.equal(buildAccess(tab()).find((g) => g.title === 'Maximum').items.find((i) => i.label === 'Camera').status, 'ask');
});

test('izin per bingkai menggerakkan tab Akses untuk aplikasi Apps Script', () => {
  const s = tab({ url: 'https://script.google.com/macros/s/x/exec',
    signals: { 0: { perms: { camera: 'prompt' }, media: [] }, 4: { perms: { camera: 'granted' }, media: [] } } });
  assert.equal(find(buildAccess(s), 'Camera').status, 'granted');
});

test('kursor keluar hanya dihitung di akar dokumen, bukan hover tombol', () => {
  assert.deepEqual(groupListeners([], [{ type: 'mouseleave' }], []), {});
  assert.ok(groupListeners([], [], [{ type: 'mouseleave' }]).leave);
});
