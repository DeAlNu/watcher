import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyHost, siteOf } from '../src/trackers.js';
import { describeBody, keysFromText } from '../src/payload.js';
import { groupListeners, matchCode, withoutOwn } from '../src/scan.js';
import { buildInsight } from '../src/insight.js';

const bytes = (s) => new TextEncoder().encode(s).buffer;
const base = () => ({
  url: 'https://toko.co.id/', sent: 0, recv: 0, requests: 0, sockets: 0, beacons: 0, setCookies: 0,
  hosts: {}, log: [], signals: {}, scan: null, audible: false
});

test('domain utama untuk .co.id dan host biasa', () => {
  assert.equal(siteOf('www.toko.co.id'), 'toko.co.id');
  assert.equal(siteOf('a.b.example.com'), 'example.com');
  assert.equal(siteOf('127.0.0.1'), '127.0.0.1');
});

test('pelacak dikenali dari subdomain, bukan dari nama yang mirip', () => {
  assert.equal(classifyHost('static.hotjar.com').category, 'replay');
  assert.equal(classifyHost('nothotjar.com'), null);
});

test('isi kiriman: hanya nama kolom, nilai tidak ikut', () => {
  const d = describeBody({ raw: [{ bytes: bytes('{"email":"a@b.c","password":"rahasia"}') }] });
  assert.deepEqual(d.keys, ['email', 'password']);
  assert.ok(!JSON.stringify(d).includes('rahasia'));
  assert.deepEqual(keysFromText('user=1&token=xyz'), ['user', 'token']);
  assert.deepEqual(keysFromText('teks bebas biasa'), []);
});

test('blur pada kolom input tidak dianggap memantau pindah jendela', () => {
  assert.deepEqual(groupListeners([], [{ type: 'blur' }]), {});
  assert.ok(groupListeners([{ type: 'blur' }], []).tab);
});

test('kemampuan dikenali dari kode', () => {
  assert.deepEqual(matchCode('navigator.mediaDevices.getUserMedia({video:true})'), ['Kamera atau mikrofon']);
  assert.deepEqual(matchCode('const a = 1'), []);
});

test('saran muncul sesuai temuan', () => {
  const s = base();
  s.signals[0] = { media: ['camera'], granted: [], password: true, insecure: true };
  s.hosts['static.hotjar.com'] = { n: 2, third: true, name: 'Hotjar', category: 'replay' };
  const i = buildInsight(s);
  assert.equal(i.alert, true);
  assert.equal(i.avoid.filter((a) => a.level === 'high').length, 3);
  assert.equal(buildInsight(base()).avoid.length, 0);
});

test('daftar pembatasan: event dibatalkan, seleksi dikunci, penjaga keluar', () => {
  const s = base();
  s.signals[0] = { noSelect: true };
  s.scan = { listeners: { exit: { beforeunload: 1 } }, blocks: ['contextmenu', 'copy', 'paste', 'keydown'], reads: [], code: [], at: 1 };
  const r = buildInsight(s).restricting.map((x) => x.label);
  assert.deepEqual(r, ['Klik kanan', 'Salin-tempel', 'Pintasan keyboard', 'Seleksi teks', 'Menutup atau refresh']);
  assert.ok(buildInsight(base()).restricting.length === 0);
});

test('listener panel sendiri dibuang, listener halaman tetap', () => {
  const mine = 'function raise() { if (!ui) return; ui.host.showPopover(); }';
  const left = withoutOwn([
    { type: 'fullscreenchange', scriptId: '10', handler: { description: mine } },
    { type: 'keydown', scriptId: '10', handler: { description: '(e) => e.stopPropagation()' } },
    { type: 'keydown', scriptId: '6', handler: { description: '(e) => e.stopPropagation()' } }
  ], `x ${mine} (e) => e.stopPropagation()`);
  assert.deepEqual(left.map((l) => l.scriptId), ['6']);
});
