import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInsight } from '../src/insight.js';
import { buildAccess } from '../src/access.js';

// view.js adalah skrip global (bukan modul), jadi dimuat apa adanya untuk menguji fungsi murninya.
function loadView() {
  const code = readFileSync(new URL('../src/view.js', import.meta.url), 'utf8');
  const g = {};
  new Function('globalThis', 'document', 'window', code)(g, {}, {});
  return g.WatcherView;
}
const { wantPanel, pointerEvents } = loadView();

const base = (over = {}) => ({
  url: 'https://ujian.test/soal', sent: 0, recv: 0, requests: 0, sockets: 0, beacons: 0, setCookies: 0,
  hosts: {}, log: [], signals: {}, scan: null, audible: false, ...over
});
const screenFrame = (media) => ({ signals: { 0: { media, perms: {} } } });

test('wantPanel: pintasan selalu menampilkan, menang atas tangkap layar', () => {
  const cfg = { mode: 'overlay', hideOnCapture: true, off: {} };
  assert.equal(wantPanel(cfg, { origin: 'https://x', peek: true, captured: true }), true);
});

test('wantPanel: layar ditangkap menyembunyikan panel saat diaktifkan', () => {
  const on = { mode: 'overlay', hideOnCapture: true, off: {} };
  const off = { mode: 'overlay', hideOnCapture: false, off: {} };
  const s = { origin: 'https://x', peek: false };
  assert.equal(wantPanel(on, { ...s, captured: true }), false);
  assert.equal(wantPanel(on, { ...s, captured: false }), true);
  assert.equal(wantPanel(off, { ...s, captured: true }), true);
});

test('wantPanel: mode aman tidak pernah menggambar di halaman', () => {
  const cfg = { mode: 'popup', hideOnCapture: true, off: {} };
  assert.equal(wantPanel(cfg, { origin: 'https://x', peek: false, captured: false }), false);
});

test('wantPanel: disembunyikan per situs, situs lain tetap tampil', () => {
  const cfg = { mode: 'overlay', hideOnCapture: true, off: { 'https://ujian.test': true } };
  assert.equal(wantPanel(cfg, { origin: 'https://ujian.test', peek: false, captured: false }), false);
  assert.equal(wantPanel(cfg, { origin: 'https://lain.test', peek: false, captured: false }), true);
});

test('wantPanel: bawaan overlay menampilkan panel', () => {
  assert.equal(wantPanel({ mode: 'overlay', hideOnCapture: true, off: {} },
    { origin: 'https://x', peek: false, captured: false }), true);
});

test('mode tampilan-saja meneruskan klik ke halaman, bawaan tetap bisa diklik', () => {
  assert.equal(pointerEvents({ clickThrough: true }), 'none');
  assert.equal(pointerEvents({ clickThrough: false }), 'auto');
  assert.equal(pointerEvents({}), 'auto');
});

test('insight menandai capture saat berbagi layar lewat browser berjalan', () => {
  assert.equal(buildInsight(base(screenFrame(['screen']))).capture, true);
  assert.equal(buildInsight(base(screenFrame(['screen']))).alert, true);
  assert.equal(buildInsight(base(screenFrame(['camera']))).capture, false);
  assert.equal(buildInsight(base()).capture, false);
});

test('tab Akses: tangkapan layar aktif vs tak terbaca dari luar browser', () => {
  const win = (s) => s.find((g) => g.title === 'Jendela dan kursor').items.find((i) => i.label === 'Tangkapan atau rekaman layar');
  assert.equal(win(buildAccess(base(screenFrame(['screen'])))).status, 'active');
  assert.equal(win(buildAccess(base())).status, 'cannot');
});
