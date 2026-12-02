// Pindai sekali jalan lewat chrome.debugger: baca daftar event listener dan kode yang
// sudah dimuat, lalu lepas. Tidak ada kode yang disisipkan atau diganti di halaman.
// Bingkai lintas asal (misalnya aplikasi Google Apps Script) ikut dipindai lewat sesi masing-masing.
const GROUPS = {
  tab: ['visibilitychange', 'blur', 'focus', 'pagehide', 'pageshow', 'freeze'],
  keyboard: ['keydown', 'keyup', 'keypress', 'beforeinput', 'input'],
  clipboard: ['copy', 'cut', 'paste'],
  click: ['click', 'mousedown', 'pointerdown', 'touchstart'],
  pointer: ['mousemove', 'pointermove', 'touchmove', 'scroll', 'wheel'],
  leave: ['mouseleave', 'mouseout', 'pointerleave', 'pointerout'],
  context: ['contextmenu', 'selectstart', 'dragstart'],
  exit: ['beforeunload', 'unload'],
  fullscreen: ['fullscreenchange', 'webkitfullscreenchange'],
  window: ['resize'],
  motion: ['devicemotion', 'deviceorientation']
};
const TYPE_TO_GROUP = new Map(Object.entries(GROUPS).flatMap(([g, types]) => types.map((t) => [t, g])));
// blur/focus pada kolom input itu wajar; yang berarti "pindah jendela" hanya yang di window.
const WINDOW_ONLY = new Set(['blur', 'focus']);
// Kursor keluar dari sebuah tombol itu hover biasa; yang berarti "keluar halaman" hanya yang di akar dokumen.
const ROOT_ONLY = new Set(GROUPS.leave);

const CODE = [
  ['Kamera atau mikrofon', /\bgetUserMedia\b/],
  ['Berbagi layar', /\bgetDisplayMedia\b/],
  ['Rekam media', /\bnew MediaRecorder\b/],
  ['Baca clipboard', /\bclipboard\s*\.\s*read(Text)?\s*\(/],
  ['Lokasi', /\bgeolocation\s*\.\s*(getCurrentPosition|watchPosition)\b/],
  ['Daftar perangkat', /\benumerateDevices\b/],
  ['Info banyak layar', /\bgetScreenDetails\b/],
  ['Deteksi pengguna diam', /\bIdleDetector\b/],
  ['Sidik jari canvas', /\btoDataURL\b[\s\S]{0,4000}\b(fillText|measureText)\b|\b(fillText|measureText)\b[\s\S]{0,4000}\btoDataURL\b/],
  ['Sidik jari WebGL', /\bWEBGL_debug_renderer_info\b/],
  ['Sidik jari audio', /\bOfflineAudioContext\b/],
  ['Koneksi langsung (WebRTC)', /\bRTCPeerConnection\b/],
  ['Kirim saat keluar (beacon)', /\bsendBeacon\b/],
  ['Koneksi WebSocket', /\bnew WebSocket\b/],
  ['Panggilan server Apps Script', /\bgoogle\s*\.\s*script\s*\.\s*run\b/]
];

// Untuk tab Akses: data apa yang disebut kode, termasuk yang tidak butuh izin.
const READS = {
  browser: /\bnavigator\s*\.\s*(userAgent|userAgentData|platform)\b/,
  screen: /\bscreen\s*\.\s*(width|height|availWidth|availHeight)\b/,
  language: /\bnavigator\s*\.\s*languages?\b/,
  timezone: /\btimeZone\b|\bgetTimezoneOffset\b/,
  geolocation: /\bgeolocation\s*\.\s*(getCurrentPosition|watchPosition)\b/,
  'clipboard-read': /\bclipboard\s*\.\s*read(Text)?\s*\(/,
  camera: /\bgetUserMedia\b/,
  microphone: /\bgetUserMedia\b/,
  display: /\bgetDisplayMedia\b/,
  file: /type\s*=\s*["']?file\b|\bFileReader\b|\bshowOpenFilePicker\b/,
  size: /\b(inner|outer)(Width|Height)\b/,
  zoom: /\bdevicePixelRatio\b|\bvisualViewport\b/,
  fullscreen: /\bfullscreenElement\b|\brequestFullscreen\b|display-mode:\s*fullscreen/,
  position: /\b(window|self)\s*\.\s*screen(X|Y|Left|Top)\b/,
  screens: /\bisExtended\b|\bgetScreenDetails\b/,
  idle: /\bIdleDetector\b/
};
const CANCELS = /\bpreventDefault\b|\breturn\s*(false|!1)\b/;
// keydown/keyup: pencegat pintasan seperti Ctrl+C/V/P/U yang lazim di halaman tes.
const CANCELABLE = new Set(['contextmenu', 'copy', 'cut', 'paste', 'selectstart', 'keydown', 'keyup']);

export function matchCode(source) {
  return CODE.filter(([, re]) => re.test(source)).map(([label]) => label);
}

export function matchReads(source) {
  return Object.keys(READS).filter((k) => READS[k].test(source));
}

export function cancelledTypes(listeners) {
  return [...new Set(listeners
    .filter((l) => CANCELABLE.has(l.type) && CANCELS.test(l.handler?.description ?? ''))
    .map((l) => l.type))];
}

// win: di window. root: di document, <html>, <body>. deep: seluruh pohon DOM (mencakup root).
export function groupListeners(win, deep, root = []) {
  const out = {};
  const add = (type) => {
    const g = TYPE_TO_GROUP.get(type);
    if (!g) return;
    out[g] ??= {};
    out[g][type] = (out[g][type] ?? 0) + 1;
  };
  for (const l of win) add(l.type);
  for (const l of root) if (ROOT_ONLY.has(l.type)) add(l.type);
  for (const l of deep) if (!WINDOW_ONLY.has(l.type) && !ROOT_ONLY.has(l.type)) add(l.type);
  return out;
}

// Buang listener milik panel ini sendiri: skripnya dikenali dari isi fungsi, lalu disaring per scriptId.
export function ownScripts(listeners, ownSource) {
  return new Set(listeners
    .filter((l) => l.handler?.description?.length > 40 && ownSource.includes(l.handler.description))
    .map((l) => l.scriptId));
}
export function withoutOwn(listeners, ownSource) {
  const own = ownScripts(listeners, ownSource);
  return listeners.filter((l) => !own.has(l.scriptId));
}

function documentsIn(root) {
  const docs = [];
  const visit = (n) => {
    if (n.nodeName === '#document') docs.push(n);
    n.children?.forEach(visit);
    n.shadowRoots?.forEach(visit);
    if (n.contentDocument) visit(n.contentDocument);
  };
  visit(root);
  return docs;
}

async function scanSession(send, ownSource, note) {
  const listenersOf = async (objectId, deep) =>
    (await send('DOMDebugger.getEventListeners', { objectId, ...(deep ? { depth: -1, pierce: true } : {}) })).listeners;
  const win = [];
  const root = [];
  const { root: top } = await send('DOM.getDocument', { depth: -1, pierce: true });
  const resolve = async (backendNodeId) =>
    (await send('DOM.resolveNode', { backendNodeId, objectGroup: 'w' })).object.objectId;
  const docs = documentsIn(top);
  for (const doc of docs) {
    try {
      const docId = await resolve(doc.backendNodeId);
      const get = async (expression) => (await send('Runtime.callFunctionOn', {
        objectId: docId, functionDeclaration: `function () { return ${expression}; }`, objectGroup: 'w'
      })).result.objectId;
      const w = await get('this.defaultView');
      if (w) win.push(...await listenersOf(w));
      for (const id of [docId, await get('this.documentElement'), await get('this.body')]) {
        if (id) root.push(...await listenersOf(id));
      }
      const { outerHTML } = await send('DOM.getOuterHTML', { backendNodeId: doc.backendNodeId });
      note(outerHTML, 'kode di halaman');
    } catch { /* bingkai hilang di tengah pindai */ }
  }
  const deep = await listenersOf(await resolve(top.backendNodeId), true);
  await send('Runtime.releaseObjectGroup', { objectGroup: 'w' });

  const own = ownScripts([...win, ...root, ...deep], ownSource);
  const theirs = (list) => list.filter((l) => !own.has(l.scriptId));

  await send('Page.enable');
  const { frameTree } = await send('Page.getResourceTree');
  const jobs = [];
  const walk = (node) => {
    for (const r of node.resources) {
      if (r.type === 'Script' && (r.contentSize ?? 0) < 4e6) jobs.push({ frameId: node.frame.id, url: r.url });
    }
    node.childFrames?.forEach(walk);
  };
  walk(frameTree);
  let scripts = docs.length;
  for (const job of jobs.slice(0, 120)) {
    try {
      const { content, base64Encoded } = await send('Page.getResourceContent', job);
      note(base64Encoded ? atob(content) : content, hostOf(job.url));
      scripts++;
    } catch { /* sumber sudah dibuang dari memori */ }
  }
  return { win: theirs(win), root: theirs(root), deep: theirs(deep), scripts, docs: docs.length };
}

export async function scanTab(tabId) {
  const ownSource = (await Promise.all(['src/hud.js', 'src/view.js', 'src/signals.js']
    .map((f) => fetch(chrome.runtime.getURL(f)).then((r) => r.text())))).join(' ');
  const sender = (sessionId) => (method, params) =>
    chrome.debugger.sendCommand(sessionId ? { tabId, sessionId } : { tabId }, method, params);

  const sessions = [];
  const follow = (send) => send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  const onEvent = (source, method, params) => {
    if (source.tabId !== tabId || method !== 'Target.attachedToTarget' || params.targetInfo.type !== 'iframe') return;
    const send = sender(params.sessionId);
    sessions.push(send);
    follow(send).catch(() => {});
  };

  await chrome.debugger.attach({ tabId }, '1.3');
  chrome.debugger.onEvent.addListener(onEvent);
  try {
    sessions.push(sender());
    await follow(sessions[0]);
    // Bingkai di dalam bingkai menyusul; tunggu sampai jumlahnya tidak bertambah.
    for (let seen = 0; seen !== sessions.length;) {
      seen = sessions.length;
      await new Promise((r) => setTimeout(r, 200));
    }

    const found = new Map();
    const reads = new Set();
    const note = (source, where) => {
      for (const key of matchReads(source)) reads.add(key);
      for (const label of matchCode(source)) {
        if (!found.has(label)) found.set(label, new Set());
        if (found.get(label).size < 3) found.get(label).add(where);
      }
    };
    const all = { win: [], root: [], deep: [], scripts: 0, docs: 0 };
    for (const send of sessions) {
      try {
        const r = await scanSession(send, ownSource, note);
        for (const k of ['win', 'root', 'deep']) all[k].push(...r[k]);
        all.scripts += r.scripts;
        all.docs += r.docs;
      } catch (e) {
        if (send === sessions[0]) throw e;
      }
    }
    return {
      at: Date.now(),
      listeners: groupListeners(all.win, all.deep, all.root),
      blocks: cancelledTypes([...all.win, ...all.deep]),
      reads: [...reads],
      code: [...found].map(([label, where]) => ({ label, where: [...where] })),
      scripts: all.scripts, docs: all.docs
    };
  } finally {
    chrome.debugger.onEvent.removeListener(onEvent);
    await chrome.debugger.detach({ tabId }).catch(() => {});
  }
}

function hostOf(url) {
  try { return new URL(url).host || 'kode di halaman'; } catch { return 'kode di halaman'; }
}
