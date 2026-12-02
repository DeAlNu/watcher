import { classifyHost, siteOf } from './trackers.js';
import { describeBody } from './payload.js';
import { buildInsight } from './insight.js';
import { scanTab } from './scan.js';

const LOG_MAX = 150;
const ALL = { urls: ['<all_urls>'] };
const tabs = new Map();

// Service worker bisa dimatikan kapan saja; salinannya ada di storage.session
// (memori browser, hilang saat browser ditutup, tidak terbaca situs).
let blockedOrigins = new Set();
const ready = Promise.all([
  chrome.storage.session.get(null), chrome.storage.local.get({ blocked: [] })
]).then(([saved, { blocked }]) => {
  blockedOrigins = new Set(blocked);
  for (const [k, v] of Object.entries(saved)) {
    const id = k.startsWith('tab:') && Number(k.slice(4));
    if (id && !tabs.has(id)) tabs.set(id, v);
  }
});
const insightOf = (s) => ({ ...buildInsight(s), blocked: blockedOrigins.has(originOf(s.url)) });

const fresh = (url) => ({
  url, sent: 0, recv: 0, requests: 0, sockets: 0, beacons: 0, setCookies: 0,
  hosts: {}, log: [], signals: {}, scan: null, audible: false
});
const stateOf = (tabId, url = '') => {
  if (!tabs.has(tabId)) tabs.set(tabId, fresh(url));
  return tabs.get(tabId);
};

// Emergency-off: tab yang dijeda berhenti dikumpulkan sampai halaman dimuat ulang atau panel dinyalakan lagi.
const paused = new Set();
async function wipeTab(tabId) {
  tabs.delete(tabId);
  paused.add(tabId);
  if (timers.has(tabId)) { clearTimeout(timers.get(tabId)); timers.delete(tabId); }
  await chrome.storage.session.remove(`tab:${tabId}`).catch(() => {});
  await chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
}

const timers = new Map();
function touch(tabId) {
  if (timers.has(tabId)) return;
  timers.set(tabId, setTimeout(() => {
    timers.delete(tabId);
    const s = tabs.get(tabId);
    if (!s) return;
    chrome.storage.session.set({ [`tab:${tabId}`]: s }).catch(() => {});
    const data = insightOf(s);
    chrome.tabs.sendMessage(tabId, { t: 'state', data }, { frameId: 0 }).catch(() => {});
    chrome.runtime.sendMessage({ t: 'state', tabId, data }).catch(() => {});
    chrome.action.setBadgeText({ tabId, text: data.watchers ? String(data.watchers) : '' }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ tabId, color: data.alert ? '#d43d63' : '#34506b' }).catch(() => {});
  }, 400));
}

const originOf = (url) => { try { return new URL(url).origin; } catch { return ''; } };
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };

// Permintaan dari service worker situs tidak punya tabId; cocokkan lewat asalnya.
function ownersOf(d) {
  if (d.tabId >= 0) return [d.tabId];
  if (!d.initiator || d.initiator === 'null') return [];
  return [...tabs].filter(([, s]) => originOf(s.url) === d.initiator).map(([id]) => id);
}

// Pindai membaca ulang dokumen dari cache (tipe "other"); itu ulah panel, bukan lalu lintas situs.
const scanning = new Set();

function onRequest(d) {
  if (d.type === 'other' && scanning.has(d.tabId)) return;
  const active = !d.documentLifecycle || d.documentLifecycle === 'active';
  // Memuat halaman baru mengakhiri jeda emergency-off dan memulai pencatatan dari nol.
  if (d.type === 'main_frame' && active && d.tabId >= 0) { paused.delete(d.tabId); tabs.set(d.tabId, fresh(d.url)); }
  if (d.tabId >= 0 && paused.has(d.tabId)) return;
  let u;
  try { u = new URL(d.url); } catch { return; }
  if (!/^(https?|wss?):$/.test(u.protocol)) return;
  const body = describeBody(d.requestBody);
  const sent = body.bytes + u.search.length;
  const known = classifyHost(u.hostname);
  for (const tabId of ownersOf(d)) {
    const s = stateOf(tabId, d.initiator ?? '');
    const third = siteOf(u.hostname) !== siteOf(hostOf(s.url));
    s.requests++;
    s.sent += sent;
    if (d.type === 'websocket') s.sockets++;
    if (d.type === 'ping') s.beacons++;
    const h = (s.hosts[u.hostname] ??= { n: 0, third, ...(known ?? {}) });
    h.n++;
    s.log.push({
      id: d.requestId, at: d.timeStamp, method: d.method, type: d.type, host: u.host,
      path: u.pathname.slice(0, 120), keys: body.keys, query: [...new Set(u.searchParams.keys())].slice(0, 8),
      sent, recv: null, status: 0, third, tracker: known?.name ?? '', worker: d.tabId < 0
    });
    if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
    touch(tabId);
  }
}

const entryOf = (tabId, requestId) => tabs.get(tabId)?.log.findLast((x) => x.id === requestId);

function onHeaders(d) {
  const headers = d.responseHeaders ?? [];
  const cookies = headers.filter((h) => h.name.toLowerCase() === 'set-cookie').length;
  const length = Number(headers.find((h) => h.name.toLowerCase() === 'content-length')?.value);
  for (const tabId of ownersOf(d)) {
    const e = entryOf(tabId, d.requestId);
    if (!e) continue;
    tabs.get(tabId).setCookies += cookies;
    if (length > 0) e.length = length;
    touch(tabId);
  }
}

function onDone(d) {
  for (const tabId of ownersOf(d)) {
    const e = entryOf(tabId, d.requestId);
    if (!e) continue;
    e.status = d.error ? -1 : d.statusCode;
    e.cache = !!d.fromCache;
    if (d.error || d.fromCache) e.recv = 0;
    else if (e.length) {
      e.recv = e.length;
      tabs.get(tabId).recv += e.length;
    }
    touch(tabId);
  }
}

// Jawaban tanpa Content-Length: pakai ukuran yang dilaporkan Resource Timing.
function onSizes(s, sizes) {
  for (const [url, bytes] of sizes) {
    let u;
    try { u = new URL(url); } catch { continue; }
    const path = u.pathname.slice(0, 120);
    const e = s.log.find((x) => x.recv === null && x.host === u.host && x.path === path);
    if (!e) continue;
    e.recv = bytes;
    s.recv += bytes;
  }
}

const later = (fn) => (d) => { ready.then(() => fn(d)); };
chrome.webRequest.onBeforeRequest.addListener(later(onRequest), ALL, ['requestBody']);
chrome.webRequest.onHeadersReceived.addListener(later(onHeaders), ALL, ['responseHeaders', 'extraHeaders']);
chrome.webRequest.onCompleted.addListener(later(onDone), ALL);
chrome.webRequest.onErrorOccurred.addListener(later(onDone), ALL);

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.audible === undefined) return;
  ready.then(() => { stateOf(tabId).audible = info.audible; touch(tabId); });
});
chrome.tabs.onRemoved.addListener((tabId) => {
  tabs.delete(tabId);
  chrome.storage.session.remove(`tab:${tabId}`);
});

async function emergencyOff(tabId) {
  await wipeTab(tabId);
  await chrome.tabs.sendMessage(tabId, { t: 'off' }, { frameId: 0 }).catch(() => {});
}

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;
  await ready;
  if (command === 'toggle-hud') {
    paused.delete(tab.id);
    chrome.tabs.sendMessage(tab.id, { t: 'toggle' }, { frameId: 0 }).catch(() => {});
  }
  if (command === 'emergency-off') emergencyOff(tab.id);
});

// Blokir izin lewat pengaturan browser. Situs menerima penolakan biasa, tidak ada yang dipalsukan.
const GUARDED = ['camera', 'microphone', 'location', 'notifications', 'clipboard'];

async function setBlocked(origin, on) {
  if (!/^https?:/.test(origin)) throw new Error('hanya untuk situs http atau https');
  const { blocked = [] } = await chrome.storage.local.get('blocked');
  const next = blocked.filter((o) => o !== origin);
  if (on) next.push(origin);
  for (const name of GUARDED) {
    const setting = chrome.contentSettings[name];
    if (!setting) continue;
    // clear() menghapus semua aturan milik ekstensi ini dan mengembalikan pilihan asli pengguna.
    await setting.clear({});
    for (const o of next) await setting.set({ primaryPattern: `${o}/*`, setting: 'block' });
  }
  await chrome.storage.local.set({ blocked: next });
  blockedOrigins = new Set(next);
}

async function handle(m, sender, tabId) {
  await ready;
  if (m.t === 'off') { await emergencyOff(tabId); return { ok: true }; }
  // Selagi dijeda emergency-off, sinyal dari halaman diabaikan agar tidak ada data yang terkumpul lagi.
  if (paused.has(tabId)) return m.t === 'hello' ? insightOf(fresh(sender.frameId === 0 ? sender.url : '')) : null;
  const s = stateOf(tabId, sender.frameId === 0 ? sender.url : '');
  if (m.t === 'hello') return insightOf(s);
  if (m.t === 'block') {
    try {
      await setBlocked(originOf(s.url), !!m.on);
      touch(tabId);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    }
  }
  if (m.t === 'signals') {
    s.signals[sender.frameId] = m.data;
    if (sender.frameId === 0) s.url = sender.url;
    onSizes(s, m.sizes);
    touch(tabId);
    return true;
  }
  if (m.t === 'scan') {
    scanning.add(tabId);
    try {
      s.scan = await scanTab(tabId);
      touch(tabId);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e?.message ?? e) };
    } finally {
      scanning.delete(tabId);
    }
  }
  return null;
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  // Hanya popup yang mengirim tabId; skrip di halaman selalu berarti tabnya sendiri.
  const tabId = m.tabId ?? sender.tab?.id;
  if (tabId === undefined) return;
  handle(m, sender, tabId).then(reply);
  return true;
});
