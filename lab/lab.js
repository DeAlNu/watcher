// Setiap butir benar-benar dicoba. "Succeeded" berarti situs mendapat datanya.
const TEXT = { yes: 'Succeeded', no: 'Failed', wait: 'Not tried yet' };
const rows = new Map();

function row(group, id, label, hint, attempt) {
  const li = document.createElement('li');
  const [name, detail, status] = ['', 'd', 's'].map((cls) => {
    const n = document.createElement('span');
    n.className = cls;
    return n;
  });
  li.id = `t-${id}`;
  name.textContent = label;
  li.append(name, detail, status);
  document.getElementById(group).append(li);
  rows.set(id, { li, detail, status });
  set(id, 'wait', hint);
  if (!attempt) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Try';
  b.setAttribute('aria-label', `Try ${label}`);
  rows.get(id).button = b;
  status.replaceChildren(b);
  b.addEventListener('click', async () => {
    try {
      set(id, 'yes', await attempt());
    } catch (e) {
      set(id, 'no', reason(e));
    }
  });
}

function set(id, state, detail) {
  const r = rows.get(id);
  r.li.dataset.s = state;
  r.detail.textContent = detail;
  r.status.textContent = r.button ? `${TEXT[state]} ` : TEXT[state];
  if (r.button) {
    r.button.textContent = 'Try again';
    r.status.append(r.button);
  }
  const all = [...rows.values()];
  const count = (s) => all.filter((x) => x.li.dataset.s === s).length;
  document.getElementById('sum').textContent =
    `${count('yes')} of ${all.length} accessed, ${count('no')} failed, ${count('wait')} not tried yet.`;
}

function reason(e) {
  const why = {
    NotAllowedError: 'Denied: permission not granted, or this frame has no access.', NotFoundError: 'Device not found.',
    NotReadableError: 'Device is in use by another app.', AbortError: 'Cancelled.'
  }[e.name];
  if (why) return why;
  if (e.code === 1) return 'Denied: location permission not granted.';
  if (e.code === 2) return 'Permission granted, but the device could not determine the location.';
  if (e.code === 3) return 'Permission granted, but getting the location timed out.';
  return e.message || String(e);
}

// Konservatif
row('g1', 'leave', 'Leaving the page', 'Switch tab or window, then come back.');
row('g1', 'timer', 'Time left', 'Counting.');
const FIELDS = { answer: 'Answer', number: 'Test number', name: 'Name', email: 'Email', position: 'Position' };
for (const [id, label] of Object.entries(FIELDS)) row('g1', id, label, 'Fill the field with made-up data.');
row('g1', 'context', 'Block right-click', 'Right-click in the dashed box.');
row('g1', 'copy', 'Block copy-paste', 'Copy or paste in the dashed box.');
row('g1', 'kblock', 'Block keyboard shortcuts', 'Press Ctrl+C, Ctrl+P, or Ctrl+U.');
row('g1', 'nosel', 'Text selection disabled', 'Press to lock selection on the whole page (like the "unselectable" class).',
  () => {
    const turnOn = document.body.style.userSelect !== 'none';
    document.body.style.userSelect = turnOn ? 'none' : '';
    return turnOn
      ? 'Selection disabled on <body> via user-select: none. Check the Watcher panel — it reads without a scan. Press again to restore.'
      : 'Selection restored.';
  });

let leaves = 0;
let away = 0;
let left = 0;
function gone() { if (!left) { left = performance.now(); leaves++; } }
function back() {
  if (!left) return;
  away += performance.now() - left;
  left = 0;
  set('leave', 'yes', `Logged ${leaves} times, ${(away / 1000).toFixed(1)}s away from the page in total.`);
}
document.addEventListener('visibilitychange', () => (document.hidden ? gone() : back()));
window.addEventListener('blur', gone);
window.addEventListener('focus', back);

const deadline = Date.now() + 10 * 60 * 1000;
function tick() {
  const s = Math.max(0, Math.round((deadline - Date.now()) / 1000));
  set('timer', 'yes', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left of 10 minutes.`);
}
tick();
setInterval(tick, 1000);

document.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
document.querySelector('form').addEventListener('input', (e) => {
  const n = e.target.value.length;
  set(e.target.name, n ? 'yes' : 'wait', n ? `${n} characters read, though nothing was submitted.` : 'Fill the field with made-up data.');
});

const guard = document.getElementById('guard');
guard.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  set('context', 'yes', 'The page cancelled the right-click menu.');
});
for (const type of ['copy', 'cut', 'paste']) {
  guard.addEventListener(type, (e) => {
    e.preventDefault();
    set('copy', 'yes', `${{ copy: 'Copy', cut: 'Cut', paste: 'Paste' }[type]} cancelled by the page.`);
  });
}
// Pencegat pintasan keyboard ala halaman tes: Ctrl+C/V/P/U dibatalkan.
document.addEventListener('keydown', (e) => {
  const k = (e.key || '').toLowerCase();
  if (e.ctrlKey && ['c', 'v', 'p', 'u'].includes(k)) {
    e.preventDefault();
    set('kblock', 'yes', `Ctrl+${k.toUpperCase()} cancelled by the page.`);
  }
}, true);

// Moderat
row('g2', 'keys', 'Typing', 'Type something on this page.');
row('g2', 'clicks', 'Clicks', 'Click anywhere.');
row('g2', 'mouse', 'Mouse movement', 'Move the cursor.');
row('g2', 'paste', 'Pasted text', 'Paste text into one of the fields.');
row('g2', 'pace', 'Time per question', 'Move from one field to another.');
row('g2', 'browser', 'Browser and operating system', '');
row('g2', 'screen', 'Screen size', '');
row('g2', 'lang', 'Language', '');
row('g2', 'zone', 'Time zone', '');

let keys = 0;
let clicks = 0;
let moves = 0;
document.addEventListener('keydown', () => set('keys', 'yes', `${++keys} keys logged.`));
document.addEventListener('click', (e) => set('clicks', 'yes', `${++clicks} clicks, last at ${e.clientX}, ${e.clientY}.`));
document.addEventListener('mousemove', (e) => {
  if (++moves % 10 === 1) set('mouse', 'yes', `${moves} movements, position ${e.clientX}, ${e.clientY}.`);
});
document.addEventListener('paste', (e) =>
  set('paste', 'yes', `${e.clipboardData.getData('text').length} pasted characters read.`));
const pace = {};
let started = 0;
document.querySelector('form').addEventListener('focusin', () => { started = performance.now(); });
document.querySelector('form').addEventListener('focusout', (e) => {
  pace[e.target.name] = (pace[e.target.name] ?? 0) + (performance.now() - started) / 1000;
  set('pace', 'yes', Object.entries(pace).map(([k, v]) => `${FIELDS[k]} ${v.toFixed(1)}s`).join(', '));
});

const brands = navigator.userAgentData;
set('browser', 'yes', (brands
  ? `${brands.brands.map((b) => `${b.brand} ${b.version}`).join(', ')} on ${brands.platform}`
  : navigator.userAgent) + (navigator.brave ? '. Reports itself as Brave.' : ''));
set('screen', 'yes', `${screen.width} x ${screen.height}, window ${innerWidth} x ${innerHeight}, scale ${devicePixelRatio}`);
set('lang', 'yes', navigator.languages.join(', '));
set('zone', 'yes', Intl.DateTimeFormat().resolvedOptions().timeZone);

// Maksimal
const stop = (stream) => stream.getTracks().forEach((t) => t.stop());
row('g3', 'geo', 'Location', 'The browser asks first.', async () => {
  const p = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 10000 }));
  return `Coordinates obtained, accuracy about ${Math.round(p.coords.accuracy)} meters.`;
});
row('g3', 'clip', 'Clipboard contents', 'The browser asks first.', async () =>
  `${(await navigator.clipboard.readText()).length} characters read from the clipboard.`);
row('g3', 'file', 'Files', 'Only the file you pick.', () => new Promise((ok, no) => {
  const pick = document.getElementById('pick');
  pick.onchange = () => ok(`Read ${pick.files[0].name}, ${pick.files[0].size} bytes. Other files stay hidden.`);
  pick.oncancel = () => no(new Error('No file picked, so nothing was read.'));
  pick.click();
}));
row('g3', 'cam', 'Camera', 'The browser asks first.', async () => {
  const s = await navigator.mediaDevices.getUserMedia({ video: true });
  const { width, height } = s.getVideoTracks()[0].getSettings();
  stop(s);
  return `Got ${width} x ${height} video, then the camera was switched off.`;
});
row('g3', 'mic', 'Microphone', 'The browser asks first.', async () => {
  stop(await navigator.mediaDevices.getUserMedia({ audio: true }));
  return 'Got audio, then the microphone was switched off.';
});
row('g3', 'cast', 'Screen recording', 'You pick what to share.', async () => {
  const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
  const kind = { monitor: 'the whole screen', window: 'one window', browser: 'one tab' }[s.getVideoTracks()[0].getSettings().displaySurface];
  stop(s);
  return `Got ${kind ?? 'the screen'}, then stopped.`;
});

// Jendela dan kursor
row('g4', 'size', 'Window size', '');
row('g4', 'zoom', 'Scale or zoom', '');
row('g4', 'full', 'Fullscreen', 'Press Try, or F11.', async () => {
  await document.documentElement.requestFullscreen();
  await new Promise((r) => setTimeout(r, 600));
  const seen = fullNow();
  await document.exitFullscreen();
  if (!seen) throw new Error('Fullscreen was active, but it could not be read.');
  return `Read via ${seen}, then closed.`;
});
row('g4', 'mini', 'Window minimized', 'Minimize the window or switch tab, then come back.');
row('g4', 'exit', 'Cursor left the page', 'Move the cursor out, then back in.');
row('g4', 'outpos', 'Cursor position outside the page', 'Move the cursor out, move it around outside, then back in.');
row('g4', 'winpos', 'Window position on screen', '');
row('g4', 'screens', 'Number of screens', '');
row('g4', 'idle', 'You are idle', 'Don\'t touch anything for 5 seconds.');

function fullNow() {
  if (document.fullscreenElement) return 'the page\'s fullscreen button';
  if (matchMedia('(display-mode: fullscreen)').matches) return 'display mode (F11)';
  return '';
}

let resizes = 0;
const scales = new Set();
function readWindow() {
  set('size', 'yes', `Content ${innerWidth} x ${innerHeight}, frame ${outerWidth} x ${outerHeight}, changed ${resizes} times.`);
  scales.add(Math.round(devicePixelRatio * 100));
  set('zoom', 'yes', `${[...scales].join('%, then ')}%. Combines page zoom and Windows scaling.`);
  set('winpos', 'yes', `Left ${screenX}, top ${screenY}.`);
  const how = fullNow();
  if (how) set('full', 'yes', `Read via ${how}.`);
}
window.addEventListener('resize', () => { resizes++; readWindow(); });
document.addEventListener('fullscreenchange', readWindow);
readWindow();
setInterval(readWindow, 1000);

if ('isExtended' in screen) set('screens', 'yes', screen.isExtended ? 'There is an extra screen.' : 'One screen read, or the browser hides it.');
else set('screens', 'no', 'This browser does not tell.');

let hides = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hides++;
  else set('mini', 'yes', `Page hidden ${hides} times. Minimizing and tab-switching look the same.`);
});

let exits = 0;
let outSince = 0;
let outMoves = 0;
document.documentElement.addEventListener('mouseleave', (e) => {
  exits++;
  outSince = performance.now();
  outMoves = 0;
  const side = e.clientY <= 0 ? 'top' : e.clientX <= 0 ? 'left' : e.clientX >= innerWidth - 1 ? 'right' : 'bottom';
  set('exit', 'yes', `Left ${exits} times, last from the ${side} edge. Now outside.`);
});
document.addEventListener('mousemove', (e) => {
  if (!outSince) return;
  if (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight) { outMoves++; return; }
  const s = ((performance.now() - outSince) / 1000).toFixed(1);
  outSince = 0;
  set('exit', 'yes', `Left ${exits} times, last for ${s}s.`);
  set('outpos', outMoves ? 'yes' : 'no', outMoves
    ? `${outMoves} positions read outside the page, because a mouse button was held.`
    : `No positions came in during ${s}s outside.`);
});

let touched = performance.now();
for (const type of ['mousemove', 'keydown', 'wheel', 'pointerdown']) {
  document.addEventListener(type, () => { touched = performance.now(); }, { passive: true });
}
setInterval(() => {
  const s = Math.floor((performance.now() - touched) / 1000);
  if (s >= 5) set('idle', 'yes', `Idle ${s}s on this page.`);
}, 1000);
