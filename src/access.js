// Access audit: for each item, what is proven, what is possible, and what is closed off. Pure functions.

export const STATUS = {
  active: 'In use', sent: 'Sent', listen: 'Monitored', block: 'Blocked by page',
  code: 'In code', can: 'Possible', granted: 'Allowed', ask: 'Needs permission',
  pick: 'You choose', denied: 'Denied', cannot: 'Not possible', none: 'Not seen', unknown: 'Scan needed'
};

// Field-name patterns match both Indonesian and English form fields.
const FIELDS = {
  answer: /jawab|answer|respon|pilihan/i,
  number: /nomor|no_?tes|peserta|participant|test_?(id|no|number)/i,
  name: /^(nama|name)|(nama|name)$/i,
  email: /e-?mail/i,
  position: /posisi|position|jabatan/i
};

export const isAppsScript = (url) => /^https:\/\/script\.google\.com\//.test(url ?? '');

// An Apps Script app lives in a child frame, so the permissions that apply are the frame's, not the outer page's.
export function effectivePerms(s) {
  const frames = Object.entries(s.signals).filter(([, f]) => f.perms);
  const inner = frames.filter(([id]) => id !== '0');
  const used = (isAppsScript(s.url) && inner.length ? inner : frames).map(([, f]) => f.perms);
  const order = ['granted', 'prompt', 'denied'];
  const names = new Set(used.flatMap((p) => Object.keys(p)));
  return Object.fromEntries([...names].map((n) => [n, order.find((st) => used.some((p) => p[n] === st)) ?? '']));
}

export function buildAccess(s) {
  const scan = s.scan;
  const lis = scan?.listeners ?? {};
  const blocks = scan?.blocks ?? [];
  const reads = new Set(scan?.reads ?? []);
  const live = new Set(Object.values(s.signals).flatMap((f) => f.media ?? []));
  const noSelect = Object.values(s.signals).some((f) => f.noSelect);
  const perms = effectivePerms(s);
  const win = s.signals[0]?.win;
  const sentKeys = new Set(s.log.flatMap((e) => [...e.keys, ...e.query]));
  const item = (label, status, detail) => ({ label, status, text: STATUS[status], detail });

  const listened = (label, group, types, more = '') => {
    if (!scan) return item(label, 'unknown', 'Press Scan to check.');
    const hit = Object.keys(lis[group] ?? {}).filter((t) => types.includes(t));
    return hit.length ? item(label, 'listen', `The page listens for ${hit.join(', ')}.${more}`)
      : item(label, 'none', 'No listener on this page when scanned.');
  };
  const blocked = (label, types) => {
    if (!scan) return item(label, 'unknown', 'Press Scan to check.');
    const stop = types.filter((t) => blocks.includes(t));
    if (stop.length) return item(label, 'block', `The page cancels ${stop.join(', ')}.`);
    const hit = Object.values(lis).flatMap((g) => Object.keys(g)).filter((t) => types.includes(t));
    return hit.length ? item(label, 'listen', `Listened for (${hit.join(', ')}), no cancellation seen.`)
      : item(label, 'none', 'Not seen blocked via events.');
  };
  const field = (label, key) => {
    const hit = [...sentKeys].filter((k) => FIELDS[key].test(k));
    return hit.length ? item(label, 'sent', `Field sent: ${hit.slice(0, 4).join(', ')}.`)
      : item(label, 'can', 'Readable if you fill it in or it is already in your account. Not yet seen in sent field names.');
  };
  // Without permission: an event listener is the strongest signal, then a mention in code, then a general browser capability.
  const open = (label, key, detail, group) => {
    const hit = Object.keys(lis[group] ?? {});
    if (hit.length) return item(label, 'listen', `The page listens for ${hit.join(', ')}. ${detail}`);
    return item(label, reads.has(key) ? 'code' : 'can', detail);
  };
  // Text selection: CSS is read directly (no scan); otherwise check for a cancelled selectstart event.
  const selection = () => {
    if (noSelect) return item('Text selection', 'block',
      'Disabled via CSS (user-select: none). Text cannot be highlighted or copied with the mouse.');
    return blocked('Text selection', ['selectstart']);
  };
  const permission = (label, name) => {
    if (live.has(name)) return item(label, 'active', 'On right now.');
    const asked = reads.has(name) ? ' Code to request it is present.' : '';
    if (perms[name] === 'granted') return item(label, 'granted', `Usable without asking again.${asked}`);
    if (perms[name] === 'denied') return item(label, 'denied', `Permission denied, or not granted to the frame.${asked}`);
    return item(label, 'ask', `The browser will ask first.${asked}`);
  };

  return [
    {
      title: 'Conservative', note: 'Common in test-page code',
      items: [
        listened('Leaving the page', 'tab', ['visibilitychange', 'blur', 'pagehide', 'freeze']),
        item('Time remaining', 'can', 'Computed by the page or server. Needs no access to your device.'),
        field('Answers', 'answer'), field('Test number', 'number'), field('Name', 'name'),
        field('Email', 'email'), field('Position', 'position'),
        blocked('Right-click', ['contextmenu']), blocked('Copy and paste', ['copy', 'cut', 'paste']),
        blocked('Keyboard shortcuts', ['keydown', 'keyup']), selection()
      ]
    },
    {
      title: 'Moderate', note: 'Possible without permission, only within that page',
      items: [
        listened('Typing', 'keyboard', ['keydown', 'keyup', 'keypress', 'beforeinput', 'input']),
        listened('Clicks', 'click', ['click', 'mousedown', 'pointerdown', 'touchstart']),
        listened('Mouse movement', 'pointer', ['mousemove', 'pointermove']),
        listened('Pasted text', 'clipboard', ['paste'], ' Only text you paste here.'),
        item('Time per question', 'can', 'Just the gap between answers. Cannot be prevented.'),
        open('Browser and OS', 'browser', 'Readable by any site.'),
        open('Screen size', 'screen', 'Readable by any site. Brave can mask it.'),
        open('Language', 'language', 'Readable by any site.'),
        open('Time zone', 'timezone', 'Readable by any site.')
      ]
    },
    {
      title: 'Maximum', note: 'Needs permission or your action',
      items: [
        permission('Location', 'geolocation'), permission('Clipboard contents', 'clipboard-read'),
        item('Files', 'pick', `Only files you pick, not the contents of other folders.${reads.has('file') ? ' This page has code to receive them.' : ''}`),
        permission('Camera', 'camera'), permission('Microphone', 'microphone'),
        live.has('screen') ? item('Screen recording', 'active', 'Running now.')
          : item('Screen recording', 'ask', `You must pick a screen each time.${reads.has('display') ? ' Code to request it is present.' : ''}`)
      ]
    },
    {
      title: 'Window and cursor',
      note: win ? `Now: ${win.w} x ${win.h}, scale ${win.scale}%, fullscreen ${win.full ? 'yes' : 'no'}` : 'Without permission, unless noted',
      items: [
        open('Window size', 'size', 'Size and its changes are readable.', 'window'),
        open('Scale or zoom', 'zoom', 'Read as a single number, combining page zoom and Windows scaling.'),
        open('Fullscreen', 'fullscreen', 'Entering and leaving fullscreen is readable, including F11 via window size.', 'fullscreen'),
        listened('Window minimized', 'tab', ['visibilitychange']),
        listened('Cursor leaving the page', 'leave', ['mouseleave', 'mouseout', 'pointerleave', 'pointerout'],
          ' Could log the cursor leaving, or just be a hover effect.'),
        item('Cursor position outside the page', 'cannot', 'Position stops updating once the cursor leaves, unless you hold a mouse button while dragging.'),
        open('Window position on screen', 'position', 'The window coordinates are readable by any site. Brave can mask it.'),
        open('Screen count', 'screens', 'Without permission, only whether an extra screen exists. Per-screen details need permission.'),
        open('You are idle', 'idle', 'Idleness on this page can be measured. Idleness across the whole computer needs permission.'),
        live.has('screen')
          ? item('Screen capture or recording', 'active', 'A screen recording through the browser is running. The panel is hidden automatically.')
          : item('Screen capture or recording', 'cannot', 'The Print Screen key and recorder apps outside the browser are not readable by any site or extension. Only what is on screen can be captured.')
      ]
    }
  ];
}
