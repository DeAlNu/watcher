// Mengubah data mentah satu tab menjadi yang ditampilkan: aktif, hindari, log. Fungsi murni.
import { CATEGORY_LABEL } from './trackers.js';
import { buildAccess, isAppsScript } from './access.js';

const PERMISSION = {
  camera: 'Kamera', microphone: 'Mikrofon', geolocation: 'Lokasi',
  notifications: 'Notifikasi', 'clipboard-read': 'Baca clipboard'
};
const LISTEN = {
  tab: 'Pindah tab atau jendela', keyboard: 'Ketikan', clipboard: 'Salin dan tempel',
  click: 'Klik', pointer: 'Gerak kursor dan gulir', context: 'Klik kanan dan seleksi teks',
  leave: 'Kursor keluar halaman', exit: 'Menutup halaman', fullscreen: 'Layar penuh', window: 'Ukuran jendela', motion: 'Gerak perangkat'
};
// Event yang dibatalkan halaman -> apa yang terasa terkunci bagi pengguna.
const BLOCKED = {
  contextmenu: 'Klik kanan', copy: 'Salin-tempel', cut: 'Salin-tempel', paste: 'Salin-tempel',
  keydown: 'Pintasan keyboard', keyup: 'Pintasan keyboard', selectstart: 'Seleksi teks'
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
  if (live.has('camera')) use('Kamera', 'menyala');
  if (live.has('microphone')) use('Mikrofon', 'menyala');
  if (live.has('screen')) use('Berbagi layar', 'berjalan');
  if (live.has('remote')) use('Panggilan', 'media dari lawan bicara');
  if (s.audible) use('Suara', 'sedang diputar');
  if (any((f) => f.fullscreen)) use('Layar penuh');
  if (any((f) => f.pointerLock)) use('Kunci kursor');
  if (any((f) => f.pip)) use('Gambar dalam gambar');
  if (s.sockets) use('WebSocket', `${s.sockets} koneksi dibuka`);
  if (s.beacons) use('Beacon', `${s.beacons} laporan latar dikirim`);
  if (isAppsScript(s.url)) {
    const calls = s.log.filter((e) => e.method === 'POST' && /\/callback$/.test(e.path)).length;
    use('Google Apps Script', calls ? `${calls} panggilan ke server Google` : 'aplikasi berjalan di bingkai Google');
  }
  if (top.workers) use('Service worker', `${top.workers} terdaftar`);
  const store = [
    top.cookies && `${top.cookies} cookie`, top.local && `${top.local} localStorage`,
    top.databases && `${top.databases} IndexedDB`
  ].filter(Boolean);
  if (store.length) use('Penyimpanan', store.join(', '));
  if (s.setCookies) use('Cookie dari server', `${s.setCookies} dipasang`);

  const watching = [];
  for (const c of Object.keys(CATEGORY_LABEL)) {
    for (const name of byCategory(c)) {
      const n = trackers.filter((t) => t.name === name && t.category === c).reduce((a, t) => a + t.n, 0);
      watching.push({ label: name, detail: `${CATEGORY_LABEL[c]}, ${n} permintaan` });
    }
  }
  const listening = Object.keys(LISTEN).filter((g) => lis[g])
    .map((g) => ({ label: LISTEN[g], detail: Object.keys(lis[g]).join(', ') }));
  const allowed = Object.keys(PERMISSION).filter((p) => granted.has(p))
    .map((p) => ({ label: PERMISSION[p], detail: 'izin sudah diberikan' }));

  // Apa yang dikunci atau dibatasi halaman: event yang dibatalkan + seleksi dimatikan via CSS + penjaga keluar.
  const restricting = [];
  const seenR = new Set();
  const addR = (label, detail) => { if (!seenR.has(label)) { seenR.add(label); restricting.push({ label, detail }); } };
  for (const t of blocks) if (BLOCKED[t]) addR(BLOCKED[t], 'dibatalkan oleh halaman');
  if (noSelect) addR('Seleksi teks', 'dimatikan lewat CSS (user-select: none)');
  if (lis.exit) addR('Menutup atau refresh', 'halaman memasang penjaga saat keluar');
  const inactive = [
    !live.has('camera') && 'kamera', !live.has('microphone') && 'mikrofon',
    !live.has('screen') && 'berbagi layar', !any((f) => f.fullscreen) && 'layar penuh',
    !s.sockets && 'WebSocket', !replay.length && 'perekam sesi'
  ].filter(Boolean);

  const avoid = [];
  const warn = (level, text, why) => avoid.push({ level, text, why });
  if (top.password && top.insecure) warn('high', 'Jangan isi kata sandi di sini', 'Halaman ini dikirim tanpa enkripsi (http).');
  if (live.has('screen')) warn('high', 'Jangan buka data pribadi', 'Layar sedang dibagikan lewat browser. Panel ini disembunyikan otomatis selama itu.');
  if (live.has('camera') || live.has('microphone')) warn('high', 'Jangan anggap kamu sendirian', 'Kamera atau mikrofon sedang menyala.');
  if (replay.length) warn('high', 'Jangan ketik data sensitif, walau belum dikirim', `${replay.join(', ')} bisa merekam isi sesi.`);
  if (granted.has('clipboard-read')) warn('mid', 'Jangan simpan kata sandi di clipboard', 'Situs ini punya izin membaca clipboard.');
  if (lis.keyboard && trackers.length) warn('mid', 'Jangan tempel token atau sandi ke kolom yang salah', 'Halaman mendengarkan ketikan dan memuat pelacak pihak ketiga.');
  if (lis.tab) warn('low', 'Jangan pindah tab kalau halaman meminta tetap terbuka', 'Perpindahan tab atau jendela bisa dicatat, dihitung, bahkan memicu halaman mengakhiri sesi.');
  if (noSelect) warn('low', 'Seleksi dimatikan, bukan berarti kamu tak terpantau', 'Teks dikunci lewat CSS; halaman bisa tetap mencatat ketikan, klik, dan perpindahan tab.');
  if (lis.clipboard) warn('low', 'Jangan salin atau tempel kalau aturan situs melarang', 'Salin dan tempel bisa dicatat.');
  if (lis.exit) warn('low', 'Jangan tutup mendadak', 'Halaman menangani penutupan, mungkin ada yang belum tersimpan.');
  if (granted.has('geolocation')) warn('low', 'Jangan biarkan izin lokasi terbuka kalau tidak perlu', 'Situs ini boleh membaca lokasimu saat dibuka.');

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
