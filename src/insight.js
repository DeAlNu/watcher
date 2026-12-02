// Turns one tab's raw data into what gets shown: in use, avoid, log. Pure functions.
import { CATEGORY_LABEL } from './trackers.js';
import { buildAccess, isAppsScript } from './access.js';

const PERMISSION = {
  camera: 'Camera', microphone: 'Microphone', geolocation: 'Location',
  notifications: 'Notifications', 'clipboard-read': 'Clipboard read'
};
const LISTEN = {
  tab: 'Tab or window switch', keyboard: 'Typing', clipboard: 'Copy and paste',
  click: 'Clicks', pointer: 'Cursor movement and scroll', context: 'Right-click and text selection',
  leave: 'Cursor leaving the page', exit: 'Closing the page', fullscreen: 'Fullscreen', window: 'Window size', motion: 'Device motion'
};
// Events the page cancels -> what feels locked to the user.
const BLOCKED = {
  contextmenu: 'Right-click', copy: 'Copy-paste', cut: 'Copy-paste', paste: 'Copy-paste',
  keydown: 'Keyboard shortcuts', keyup: 'Keyboard shortcuts', selectstart: 'Text selection'
};

export function buildInsight(s) {
  const frames = Object.values(s.signals);
  const top = s.signals[0] ?? {};
  const any = (fn) => frames.some(fn);
  const live = new Set(frames.flatMap((f) => f.media ?? []));
  const granted = new Set(frames.flatMap((f) => f.granted ?? []));
  const trackers = Object.values(s.hosts).filter((h) => h.name);
  const byCategory = (c) => [...new Set(trackers.filter((t) => t.category === c).map((t) => t.name))];
  const replay = byCategory('replay');
  const lis = s.scan?.listeners ?? {};
  const blocks = s.scan?.blocks ?? [];
  const noSelect = any((f) => f.noSelect);

  const using = [];
  const use = (label, detail = '') => using.push({ label, detail });
  if (live.has('camera')) use('Camera', 'on');
  if (live.has('microphone')) use('Microphone', 'on');
  if (live.has('screen')) use('Screen share', 'running');
  if (live.has('remote')) use('Call', 'media from the other party');
  if (s.audible) use('Audio', 'playing');
  if (any((f) => f.fullscreen)) use('Fullscreen');
  if (any((f) => f.pointerLock)) use('Pointer lock');
  if (any((f) => f.pip)) use('Picture-in-picture');
  if (s.sockets) use('WebSocket', `${s.sockets} connections opened`);
  if (s.beacons) use('Beacon', `${s.beacons} background reports sent`);
  if (isAppsScript(s.url)) {
    const calls = s.log.filter((e) => e.method === 'POST' && /\/callback$/.test(e.path)).length;
    use('Google Apps Script', calls ? `${calls} calls to Google's server` : 'app runs in a Google frame');
  }
  if (top.workers) use('Service worker', `${top.workers} registered`);
  const store = [
    top.cookies && `${top.cookies} cookies`, top.local && `${top.local} localStorage`,
    top.databases && `${top.databases} IndexedDB`
  ].filter(Boolean);
  if (store.length) use('Storage', store.join(', '));
  if (s.setCookies) use('Server cookies', `${s.setCookies} set`);

  const watching = [];
  for (const c of Object.keys(CATEGORY_LABEL)) {
    for (const name of byCategory(c)) {
      const n = trackers.filter((t) => t.name === name && t.category === c).reduce((a, t) => a + t.n, 0);
      watching.push({ label: name, detail: `${CATEGORY_LABEL[c]}, ${n} requests` });
    }
  }
  const listening = Object.keys(LISTEN).filter((g) => lis[g])
    .map((g) => ({ label: LISTEN[g], detail: Object.keys(lis[g]).join(', ') }));
  const allowed = Object.keys(PERMISSION).filter((p) => granted.has(p))
    .map((p) => ({ label: PERMISSION[p], detail: 'permission already granted' }));

  // What the page locks or restricts: cancelled events + selection disabled via CSS + leave guard.
  const restricting = [];
  const seenR = new Set();
  const addR = (label, detail) => { if (!seenR.has(label)) { seenR.add(label); restricting.push({ label, detail }); } };
  for (const t of blocks) if (BLOCKED[t]) addR(BLOCKED[t], 'cancelled by the page');
  if (noSelect) addR('Text selection', 'disabled via CSS (user-select: none)');
  if (lis.exit) addR('Close or refresh', 'the page sets a guard when leaving');

  const inactive = [
    !live.has('camera') && 'camera', !live.has('microphone') && 'microphone',
    !live.has('screen') && 'screen share', !any((f) => f.fullscreen) && 'fullscreen',
    !s.sockets && 'WebSocket', !replay.length && 'session recorder'
  ].filter(Boolean);

  const avoid = [];
  const warn = (level, text, why) => avoid.push({ level, text, why });
  if (top.password && top.insecure) warn('high', 'Do not enter a password here', 'This page is served without encryption (http).');
  if (live.has('screen')) warn('high', 'Do not open private data', 'The screen is being shared through the browser. This panel is hidden automatically meanwhile.');
  if (live.has('camera') || live.has('microphone')) warn('high', 'Do not assume you are alone', 'The camera or microphone is on.');
  if (replay.length) warn('high', 'Do not type sensitive data, even if unsent', `${replay.join(', ')} can record the session contents.`);
  if (granted.has('clipboard-read')) warn('mid', 'Do not keep a password in the clipboard', 'This site has permission to read the clipboard.');
  if (lis.keyboard && trackers.length) warn('mid', 'Do not paste a token or password into the wrong field', 'The page listens for typing and loads third-party trackers.');
  if (lis.tab) warn('low', 'Do not switch tabs if the page asks you to stay', 'Switching tabs or windows can be logged, counted, even trigger the page to end the session.');
  if (noSelect) warn('low', 'Selection being off does not mean you are unmonitored', 'Text is locked via CSS; the page can still log typing, clicks, and tab switches.');
  if (lis.clipboard) warn('low', 'Do not copy or paste if the site rules forbid it', 'Copy and paste can be logged.');
  if (lis.exit) warn('low', 'Do not close abruptly', 'The page handles closing; something may be unsaved.');
  if (granted.has('geolocation')) warn('low', 'Do not leave location permission open if unneeded', 'This site may read your location while open.');

  return {
    url: s.url, sent: s.sent, recv: s.recv, requests: s.requests,
    thirdParty: Object.values(s.hosts).filter((h) => h.third).length,
    watchers: new Set(trackers.map((t) => t.name)).size + listening.length,
    alert: live.has('camera') || live.has('microphone') || live.has('screen'),
    capture: live.has('screen'),
    using, watching, listening, restricting, allowed, inactive, avoid, access: buildAccess(s),
    code: s.scan?.code.map((c) => ({ label: c.label, detail: c.where.join(', ') })) ?? [],
    scannedAt: s.scan?.at ?? 0, scripts: s.scan?.scripts ?? 0,
    log: s.log.slice(-80).reverse()
  };
}
