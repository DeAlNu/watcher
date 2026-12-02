// Panel melayang di frame utama. Berada di top layer dalam shadow root tertutup,
// jadi tidak menggeser tata letak dan tetap terlihat saat layar penuh.
(() => {
  if (window !== window.top || !(document.documentElement instanceof HTMLElement)) return;

  const DEFAULTS = { mode: 'overlay', faint: 0.34, hideOnCapture: true, clickThrough: false, pos: { x: 'right', y: 'bottom', dx: 14, dy: 14 }, off: {} };
  const hostCss = `
    :host { all:initial !important; display:block !important; position:fixed !important; margin:0 !important;
      border:0 !important; padding:0 !important; background:none !important; overflow:visible !important;
      width:max-content !important; height:auto !important; z-index:2147483647 !important; }
    :host([hidden]) { display:none !important; }
    .w { opacity:var(--faint); filter:grayscale(1); transition:opacity .14s ease-out, filter .14s ease-out; }
    .w:hover, .w:focus-within, .w.drag { opacity:1; filter:none; }
    .w:hover .bar b, .w:focus-within .bar b { font-weight:700; }
    .w.flip { flex-direction:column-reverse; }
    .w.right { align-items:flex-end; }
    .w.alert { opacity:max(var(--faint), .6); filter:none; }
    .w.alert:hover { opacity:1; }
    @media (prefers-reduced-motion:reduce) { .w { transition:none; } }
    @media print { :host { display:none !important; } }
  `;

  let cfg = DEFAULTS;
  let ui = null;
  let peek = false;
  let captured = false;
  let hardOff = false;

  function build() {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(WatcherView.css + hostCss);
    // Aturan :host !important menang atas gaya inline dan CSS halaman, jadi posisi ditulis di sini juga.
    const spot = new CSSStyleSheet();
    shadow.adoptedStyleSheets = [sheet, spot];
    const view = WatcherView.create({
      withBar: true, onScan: () => ask({ t: 'scan' }), onBlock: (on) => ask({ t: 'block', on })
    });
    shadow.append(view.root);
    host.popover = 'manual';

    let drag = null;
    view.bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = host.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, r, moved: false };
      view.bar.setPointerCapture(e.pointerId);
    });
    view.bar.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const mx = e.clientX - drag.x;
      const my = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(mx, my) < 5) return;
      drag.moved = true;
      view.root.classList.add('drag');
      cfg = { ...cfg, pos: anchor(drag.r, mx, my) };
      place();
    });
    view.bar.addEventListener('pointerup', () => {
      view.root.classList.remove('drag');
      if (drag?.moved) chrome.storage.local.set({ pos: cfg.pos });
      ui.skipClick = !!drag?.moved;
      drag = null;
    });
    view.bar.addEventListener('click', () => {
      if (ui.skipClick) { ui.skipClick = false; return; }
      view.panel.hidden = !view.panel.hidden;
      view.bar.setAttribute('aria-expanded', String(!view.panel.hidden));
      view.render();
    });
    // Klik di panel jangan sampai memicu pintasan atau menutup menu milik halaman.
    for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup']) {
      host.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
    return { host, view, spot, skipClick: false, clock: setInterval(beat, 1000) };
  }

  // Simpan posisi relatif ke sudut terdekat supaya tetap masuk akal saat jendela berubah ukuran.
  function anchor(r, mx, my) {
    const W = document.documentElement.clientWidth;
    const H = window.innerHeight;
    const left = Math.min(Math.max(r.left + mx, 4), W - r.width - 4);
    const top = Math.min(Math.max(r.top + my, 4), H - r.height - 4);
    const x = left + r.width / 2 > W / 2 ? 'right' : 'left';
    const y = top + r.height / 2 > H / 2 ? 'bottom' : 'top';
    return { x, y, dx: Math.round(x === 'left' ? left : W - left - r.width), dy: Math.round(y === 'top' ? top : H - top - r.height) };
  }

  function place() {
    const { x, y, dx, dy } = cfg.pos;
    // Mode tampilan-saja: panel tidak menangkap klik atau hover, semuanya diteruskan ke halaman.
    const pointer = WatcherView.pointerEvents(cfg);
    ui.spot.replaceSync(`:host { inset:auto !important; ${x}:${dx}px !important; ${y}:${dy}px !important;
        pointer-events:${pointer} !important; }
      .w { --faint:${cfg.faint}; }`);
    ui.view.root.classList.toggle('flip', y === 'bottom');
    ui.view.root.classList.toggle('right', x === 'right');
    // Tanpa klik, buka rincian otomatis supaya datanya tetap terlihat jelas.
    if (cfg.clickThrough && ui.view.panel.hidden) { ui.view.panel.hidden = false; ui.view.render(); }
  }

  function raise() {
    if (!ui) return;
    if (!ui.host.isConnected) document.documentElement.append(ui.host);
    try {
      if (ui.host.matches(':popover-open')) ui.host.hidePopover();
      ui.host.showPopover();
    } catch { /* tanpa top layer, z-index tetap berlaku */ }
  }

  function beat() {
    if (!chrome.runtime?.id) { remove(); return; }
    if (document.visibilityState === 'hidden') return;
    if (!ui.host.isConnected) raise();
    ui.view.pulse();
  }

  function remove() {
    if (!ui) return;
    clearInterval(ui.clock);
    ui.host.remove();
    ui = null;
  }

  function ask(message) {
    return chrome.runtime.sendMessage(message).catch((e) => ({ ok: false, error: e.message }));
  }

  async function apply() {
    // Emergency-off: pengguna mematikan panel sampai halaman dimuat ulang atau dinyalakan lagi.
    if (hardOff) { remove(); return; }
    // Saat layar sedang ditangkap lewat browser, sembunyikan panel agar tidak ikut terekam.
    // Pintasan keyboard tetap bisa memaksa tampil kalau pengguna memang mau.
    const wanted = WatcherView.wantPanel(cfg, { origin: location.origin, peek, captured });
    if (!wanted) { remove(); return; }
    if (!ui) {
      ui = build();
      place();
      raise();
      const data = await ask({ t: 'hello' });
      if (data?.url !== undefined) ui?.view.update(data);
    } else place();
  }

  document.addEventListener('fullscreenchange', raise);
  chrome.runtime.onMessage.addListener((m) => {
    if (m.t === 'state') {
      const was = captured;
      captured = !!m.data.capture;
      if (captured !== was) { peek = false; apply(); }
      ui?.view.update(m.data);
    }
    if (m.t === 'off') { hardOff = true; peek = false; captured = false; remove(); }
    if (m.t === 'toggle') {
      hardOff = false;
      if (ui) { peek = false; remove(); } else { peek = true; apply(); }
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    const mine = Object.entries(changes).filter(([k]) => k in DEFAULTS);
    if (area !== 'local' || !mine.length) return;
    cfg = { ...cfg, ...Object.fromEntries(mine.map(([k, v]) => [k, v.newValue ?? DEFAULTS[k]])) };
    peek = false;
    apply();
  });
  chrome.storage.local.get(DEFAULTS).then((saved) => { cfg = saved; apply(); });
})();
