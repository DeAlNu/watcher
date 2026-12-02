// Tampilan bersama untuk panel di halaman (hud.js) dan popup. Semua teks lewat textContent.
globalThis.WatcherView = (() => {
  const css = `
    .w { --ink:#16212e; --raise:#213144; --line:#34485e; --text:#eef3f8; --soft:#a9b9c9;
      --sent:#f4ae52; --recv:#5cc4d0; --watch:#f0819d; --calm:#9ccf9f;
      font:400 12px/1.45 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif; color:var(--text);
      font-variant-numeric:tabular-nums; display:flex; flex-direction:column; gap:4px; width:max-content;
      text-align:left; -webkit-font-smoothing:antialiased; }
    .w *, .w *::before { box-sizing:border-box; }
    .w button { font:inherit; color:inherit; background:none; border:0; margin:0; padding:0; cursor:pointer; }
    .w button:focus-visible { outline:2px solid var(--recv); outline-offset:2px; }
    .bar { display:flex !important; align-items:center; gap:12px; background:var(--ink) !important; border-radius:7px;
      padding:5px 11px 5px 8px !important; touch-action:none; user-select:none; white-space:nowrap; }
    .bar svg { display:block; width:58px; height:20px; overflow:visible; }
    .up { fill:var(--sent); } .down { fill:var(--recv); }
    .stat { display:grid; line-height:1.15; text-align:left; }
    .stat b { font-weight:inherit; min-width:50px; }
    .stat span { font-size:10px; color:var(--soft); }
    .stat.s b { color:var(--sent); } .stat.r b { color:var(--recv); } .stat.p b { color:var(--watch); min-width:20px; }
    .live { display:none; width:9px; height:9px; border-radius:50%; background:#ff4d6d; }
    .alert .live { display:block; }

    .panel { width:348px; background:var(--ink); border-radius:7px; overflow:hidden; display:flex; flex-direction:column;
      max-height:min(440px, calc(100vh - 80px)); }
    .panel[hidden] { display:none; }
    .tabs { display:flex; background:var(--raise); padding:0 6px; flex:none; }
    .tabs button { padding:8px 10px 6px; color:var(--soft); border-bottom:2px solid transparent; }
    .tabs button[aria-selected="true"] { color:var(--text); border-color:var(--text); font-weight:650; }
    .body { overflow:auto; padding:10px 12px 12px; overscroll-behavior:contain; scrollbar-width:thin;
      scrollbar-color:var(--line) transparent; }
    .body h3 { font:inherit; font-weight:650; margin:14px 0 4px; color:var(--text); }
    .body h3:first-child { margin-top:0; }
    .body p { margin:0 0 8px; color:var(--soft); }
    .row { display:grid; grid-template-columns:minmax(0,132px) minmax(0,1fr); gap:10px; padding:3px 0; }
    .row span:last-child { color:var(--soft); overflow-wrap:anywhere; }
    .warn { padding:7px 0 7px 11px; border-left:3px solid var(--calm); margin-bottom:6px; }
    .warn.mid { border-color:var(--sent); } .warn.high { border-color:var(--watch); }
    .warn strong { display:block; font-weight:650; } .warn span { color:var(--soft); }
    .req { display:grid; grid-template-columns:54px minmax(0,1fr) auto; gap:0 8px; padding:5px 0;
      border-bottom:1px solid var(--raise); }
    .req > * { min-width:0; }
    .req .t, .req .d { color:var(--soft); }
    .req .h { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .req.third .h { color:var(--watch); }
    .req .z { text-align:right; white-space:nowrap; } .z i { font-style:normal; color:var(--sent); } .z u { text-decoration:none; color:var(--recv); }
    .req .d { grid-column:2 / -1; overflow-wrap:anywhere; font-size:11px; }
    .scan { display:block; width:100%; margin-top:12px !important; padding:7px 10px !important; border-radius:5px;
      background:var(--raise) !important; font-weight:650 !important; }
    .scan:hover { background:var(--line) !important; }
    .scan:disabled { cursor:progress; color:var(--soft); }
    .note { margin-top:6px !important; font-size:11px; }
    .acc { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:0 10px; padding:5px 0; border-bottom:1px solid var(--raise); }
    .acc .why { grid-column:1 / -1; color:var(--soft); font-size:11px; }
    .acc .st { font-weight:650; color:var(--soft); }
    .acc .st.active, .acc .st.granted, .acc .st.sent { color:var(--watch); }
    .acc .st.listen, .acc .st.code, .acc .st.block { color:var(--sent); }
    .acc .st.denied, .acc .st.none { color:var(--calm); }
  `;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const size = (b) => {
    if (b < 1024) return `${b} B`;
    const [v, u] = b < 1048576 ? [b / 1024, 'KB'] : [b / 1048576, 'MB'];
    return `${v.toLocaleString('id-ID', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u}`;
  };
  const clock = (t) => new Date(t).toLocaleTimeString('id-ID', { hour12: false }).replaceAll('.', ':');
  const row = (item) => {
    const r = el('div', 'row');
    r.append(el('span', '', item.label), el('span', '', item.detail));
    return r;
  };

  const TYPE = {
    main_frame: 'halaman', sub_frame: 'bingkai', stylesheet: 'gaya', script: 'skrip', image: 'gambar', font: 'huruf',
    xmlhttprequest: 'data', ping: 'beacon', media: 'media', websocket: 'WebSocket', csp_report: 'laporan CSP', other: 'lain'
  };

  function create({ onScan, onBlock, withBar }) {
    const root = el('div', 'w');
    const state = { data: null, tab: 'active', scanning: false, error: '', history: Array(24).fill([0, 0]), prev: null };

    const bar = el('button', 'bar');
    bar.type = 'button';
    bar.setAttribute('aria-label', 'Buka atau tutup rincian Watcher');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 58 20');
    svg.setAttribute('aria-hidden', 'true');
    const up = document.createElementNS(svg.namespaceURI, 'path');
    const down = document.createElementNS(svg.namespaceURI, 'path');
    up.setAttribute('class', 'up');
    down.setAttribute('class', 'down');
    svg.append(up, down);
    const stat = (cls, label) => {
      const s = el('span', `stat ${cls}`);
      const v = el('b', '', '0');
      s.append(v, el('span', '', label));
      bar.append(s);
      return v;
    };
    bar.append(el('i', 'live'), svg);
    const vSent = stat('s', 'terkirim');
    const vRecv = stat('r', 'diterima');
    const vWatch = stat('p', 'memantau');

    const panel = el('div', 'panel');
    const tabsEl = el('div', 'tabs');
    tabsEl.setAttribute('role', 'tablist');
    const body = el('div', 'body');
    const tabButtons = [['active', 'Aktif'], ['access', 'Akses'], ['avoid', 'Jangan dilakukan'], ['log', 'Log']].map(([id, label]) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { state.tab = id; body.scrollTop = 0; render(); });
      tabsEl.append(b);
      return [id, b];
    });
    panel.append(tabsEl, body);
    if (withBar) { panel.hidden = true; root.append(bar); }
    root.append(panel);

    function scanControl() {
      const d = state.data;
      const box = document.createDocumentFragment();
      const b = el('button', 'scan', state.scanning ? 'Memindai' : d.scannedAt ? 'Pindai ulang fungsi halaman' : 'Pindai fungsi halaman');
      b.type = 'button';
      b.disabled = state.scanning;
      b.addEventListener('click', async () => {
        state.scanning = true;
        state.error = '';
        render();
        const r = await onScan();
        state.scanning = false;
        state.error = r?.ok ? '' : `Pindai gagal: ${r?.error ?? 'muat ulang halaman, lalu coba lagi'}`;
        render();
      });
      box.append(b, el('p', 'note', state.error || (d.scannedAt
        ? `${d.scripts} sumber dibaca pukul ${clock(d.scannedAt)}.`
        : 'Membaca apa yang didengarkan halaman. Browser menampilkan bilah debug beberapa detik.')));
      return box;
    }

    function blockControl() {
      const d = state.data;
      const box = document.createDocumentFragment();
      const b = el('button', 'scan', d.blocked ? 'Kembalikan izin di situs ini' : 'Blokir izin di situs ini');
      b.type = 'button';
      b.addEventListener('click', async () => {
        b.disabled = true;
        const r = await onBlock(!d.blocked);
        state.blockError = r?.ok ? '' : `Gagal mengubah izin: ${r?.error ?? 'muat ulang halaman, lalu coba lagi'}`;
        if (r?.ok) state.data = { ...state.data, blocked: !d.blocked };
        render();
      });
      box.append(b, el('p', 'note', state.blockError || (d.blocked
        ? 'Kamera, mikrofon, lokasi, notifikasi, dan clipboard ditolak di situs ini.'
        : 'Menolak kamera, mikrofon, lokasi, notifikasi, dan clipboard. Situs akan melihat izinnya ditolak, dan fitur yang mewajibkannya tidak jalan.')));
      return box;
    }

    const section = (title, items) => (items.length ? [el('h3', '', title), ...items.map(row)] : []);

    const views = {
      active(d) {
        const out = [
          ...section('Sedang dipakai', d.using),
          ...section('Memantau dari luar', d.watching),
          ...section('Didengarkan halaman', d.listening),
          ...section('Dibatasi atau dikunci halaman', d.restricting),
          ...section('Diizinkan', d.allowed),
          ...section('Ada di kode, belum tentu dipakai', d.code)
        ];
        if (d.inactive.length) out.push(el('h3', '', 'Tidak terlihat aktif'), el('p', '', d.inactive.join(', ')));
        out.push(scanControl());
        return out;
      },
      access(d) {
        const out = d.access.flatMap((g) => [
          el('h3', '', g.title), el('p', '', g.note),
          ...g.items.map((i) => {
            const r = el('div', 'acc');
            r.append(el('span', '', i.label), el('span', `st ${i.status}`, i.text), el('span', 'why', i.detail));
            return r;
          })
        ]);
        out.push(scanControl(), blockControl());
        return out;
      },
      avoid(d) {
        const out = d.avoid.map((a) => {
          const w = el('div', `warn ${a.level}`);
          w.append(el('strong', '', a.text), el('span', '', a.why));
          return w;
        });
        if (!out.length) out.push(el('p', '', d.scannedAt ? 'Tidak ada hal khusus yang perlu dihindari.' : 'Belum ada temuan. Pindai halaman untuk memeriksa lebih dalam.'));
        if (!d.scannedAt) out.push(scanControl());
        return out;
      },
      log(d) {
        if (!d.log.length) return [el('p', '', 'Belum ada lalu lintas tercatat. Muat ulang halaman untuk mulai dari awal.')];
        return [
          el('p', '', `${d.requests} permintaan, ${d.thirdParty} host pihak ketiga. Hanya nama kolom yang dibaca, bukan isinya.`),
          ...d.log.map((e) => {
            const r = el('div', e.third ? 'req third' : 'req');
            const z = el('span', 'z');
            if (e.sent) z.append(el('i', '', `kirim ${size(e.sent)} `));
            z.append(el('u', '', e.status === -1 ? 'gagal' : e.cache ? 'cache' : e.recv ? `terima ${size(e.recv)}` : e.status ? '' : 'menunggu'));
            const h = el('span', 'h', e.host + (e.path === '/' ? '' : e.path));
            h.title = e.host + e.path;
            const fields = [...e.keys, ...e.query];
            r.append(el('span', 't', clock(e.at)), h, z, el('span', 'd', [
              `${e.method} ${TYPE[e.type] ?? e.type}${e.status > 0 ? ` ${e.status}` : ''}`,
              e.tracker, e.worker && 'lewat service worker', fields.length && `kolom: ${fields.join(', ')}`
            ].filter(Boolean).join(', ')));
            return r;
          })
        ];
      }
    };

    function render() {
      const d = state.data;
      for (const [id, b] of tabButtons) {
        b.setAttribute('aria-selected', String(id === state.tab));
        if (id === 'avoid') b.textContent = d?.avoid.length ? `Jangan dilakukan (${d.avoid.length})` : 'Jangan dilakukan';
      }
      if (!d || panel.hidden) return;
      const keep = body.scrollTop;
      body.replaceChildren(...views[state.tab](d));
      body.scrollTop = keep;
    }

    function update(d) {
      if (!d) return;
      state.data = d;
      root.classList.toggle('alert', d.alert);
      vSent.textContent = size(d.sent);
      vRecv.textContent = size(d.recv);
      vWatch.textContent = String(d.watchers);
      // Jangan ganti isi saat pengguna sedang menekan tombol atau menyeleksi teks.
      if (!state.scanning && !root.matches(':active')) render();
    }

    // Denyut lalu lintas: terkirim naik, diterima turun, skala logaritmik, satu batang per detik.
    function pulse() {
      const d = state.data;
      if (!d) return;
      const p = state.prev && state.prev.url === d.url && d.recv >= state.prev.recv ? state.prev : d;
      state.history = [...state.history.slice(1), [d.sent - p.sent, d.recv - p.recv]];
      state.prev = d;
      const h = (b) => (b > 0 ? Math.min(9, 1 + Math.log10(b) * 1.35) : 0.5);
      const path = (i, sign) => state.history.map((v, x) => `M${x * 2.4} 10h1.6v${(sign * h(v[i])).toFixed(1)}h-1.6z`).join('');
      up.setAttribute('d', path(0, -1));
      down.setAttribute('d', path(1, 1));
    }

    return { root, bar, panel, update, render, pulse };
  }

  // Keputusan murni: haruskah panel tampil di halaman? Dipakai hud.js dan diuji terpisah.
  // peek: pengguna memaksa lewat pintasan. captured: layar sedang direkam lewat browser.
  function wantPanel(cfg, { origin, peek, captured }) {
    if (peek) return true;
    if (captured && cfg.hideOnCapture) return false;
    if (cfg.mode !== 'overlay') return false;
    if (cfg.off && cfg.off[origin]) return false;
    return true;
  }

  // Mode tampilan-saja meneruskan semua klik dan hover ke halaman. Tidak menyembunyikan apa pun —
  // elemen panel tetap ada dan terlihat, hanya tidak bisa diklik atau diseret.
  function pointerEvents(cfg) {
    return cfg.clickThrough ? 'none' : 'auto';
  }

  return { css, create, wantPanel, pointerEvents };
})();
