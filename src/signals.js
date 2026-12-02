// Berjalan di isolated world: membaca keadaan DOM dan izin, tidak menyentuh fungsi milik halaman.
(() => {
  const isTop = window === window.top;
  const PERMS = ['camera', 'microphone', 'geolocation', 'notifications', 'clipboard-read'];
  const attempt = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

  // Seleksi teks dimatikan lewat CSS (user-select: none, kelas "unselectable" dsb.).
  // Dibaca dari gaya terhitung, bukan dari event, jadi terlihat tanpa perlu pindai.
  function selectionLocked() {
    const none = (el) => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return (s.userSelect || s.webkitUserSelect) === 'none';
    };
    return none(document.body) || none(document.documentElement);
  }

  function liveMedia() {
    const found = new Set();
    for (const el of document.querySelectorAll('video, audio')) {
      const stream = el.srcObject;
      if (!(stream instanceof MediaStream)) continue;
      for (const track of stream.getTracks()) {
        if (track.readyState !== 'live') continue;
        const set = attempt(() => track.getSettings(), {});
        if (set.displaySurface) found.add('screen');
        else if (set.deviceId) found.add(track.kind === 'video' ? 'camera' : 'microphone');
        else found.add('remote');
      }
    }
    return [...found].sort();
  }

  async function permissions() {
    const states = await Promise.all(PERMS.map((name) =>
      navigator.permissions?.query({ name }).then((p) => p.state, () => '') ?? ''));
    return Object.fromEntries(PERMS.map((name, i) => [name, states[i]]));
  }

  async function read() {
    const perms = await permissions();
    const data = {
      media: liveMedia(),
      perms,
      granted: PERMS.filter((name) => perms[name] === 'granted'),
      fullscreen: !!document.fullscreenElement,
      pointerLock: !!document.pointerLockElement,
      pip: !!document.pictureInPictureElement,
      noSelect: attempt(selectionLocked, false)
    };
    if (!isTop) return data;
    data.win = {
      w: innerWidth, h: innerHeight, scale: Math.round(devicePixelRatio * 100),
      full: !!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches
    };
    data.insecure = !window.isSecureContext;
    data.password = !!document.querySelector('input[type="password"]');
    data.cookies = attempt(() => document.cookie.split(';').filter((c) => c.trim()).length, 0);
    data.local = attempt(() => localStorage.length, 0);
    data.databases = await Promise.resolve(attempt(() => indexedDB.databases(), [])).then((d) => d.length, () => 0);
    data.workers = await Promise.resolve(attempt(() => navigator.serviceWorker.getRegistrations(), []))
      .then((r) => r?.length ?? 0, () => 0);
    return data;
  }

  let sizes = [];
  const observer = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (e.transferSize > 0) sizes.push([e.name, e.transferSize]);
  });
  observer.observe({ type: 'resource', buffered: true });
  if (isTop) observer.observe({ type: 'navigation', buffered: true });

  let last = '';
  const timer = setInterval(tick, 2000);
  async function tick() {
    // Ekstensi dimuat ulang atau dihapus: skrip lama berhenti sendiri.
    if (!chrome.runtime?.id) {
      clearInterval(timer);
      observer.disconnect();
      return;
    }
    if (document.visibilityState === 'hidden') return;
    const data = await read();
    const json = JSON.stringify(data);
    if (json === last && !sizes.length) return;
    const batch = sizes.splice(0, 200);
    last = json;
    chrome.runtime.sendMessage({ t: 'signals', data, sizes: batch }).catch(() => { last = ''; });
  }
  tick();

  if (!isTop) {
    window.addEventListener('pagehide', () => {
      chrome.runtime?.sendMessage({ t: 'signals', data: {}, sizes: [] }).catch(() => {});
    }, { once: true });
  }
})();
