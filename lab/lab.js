// Setiap butir benar-benar dicoba. "Berhasil" berarti situs mendapat datanya.
const TEXT = { yes: 'Berhasil', no: 'Gagal', wait: 'Belum dicoba' };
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
  b.textContent = 'Coba';
  b.setAttribute('aria-label', `Coba ${label}`);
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
    r.button.textContent = 'Coba lagi';
    r.status.append(r.button);
  }
  const all = [...rows.values()];
  const count = (s) => all.filter((x) => x.li.dataset.s === s).length;
  document.getElementById('sum').textContent =
    `${count('yes')} dari ${all.length} berhasil diakses, ${count('no')} gagal, ${count('wait')} belum dicoba.`;
}

function reason(e) {
  const why = {
    NotAllowedError: 'Ditolak: izin tidak diberikan, atau bingkai ini tidak diberi hak.', NotFoundError: 'Perangkat tidak ditemukan.',
    NotReadableError: 'Perangkat sedang dipakai aplikasi lain.', AbortError: 'Dibatalkan.'
  }[e.name];
  if (why) return why;
  if (e.code === 1) return 'Ditolak: izin lokasi tidak diberikan.';
  if (e.code === 2) return 'Izin ada, tetapi perangkat tidak bisa menentukan lokasi.';
  if (e.code === 3) return 'Izin ada, tetapi lokasi terlalu lama didapat.';
  return e.message || String(e);
}

// Konservatif
row('g1', 'leave', 'Meninggalkan halaman', 'Pindah tab atau jendela, lalu kembali.');
row('g1', 'timer', 'Sisa waktu', 'Menghitung.');
const FIELDS = { answer: 'Jawaban', number: 'Nomor tes', name: 'Nama', email: 'Email', position: 'Posisi' };
for (const [id, label] of Object.entries(FIELDS)) row('g1', id, label, 'Isi kolomnya dengan data karangan.');
row('g1', 'context', 'Blokir klik kanan', 'Klik kanan di kotak bergaris putus.');
row('g1', 'copy', 'Blokir salin dan tempel', 'Salin atau tempel di kotak bergaris putus.');
row('g1', 'kblock', 'Blokir pintasan keyboard', 'Tekan Ctrl+C, Ctrl+P, atau Ctrl+U.');
row('g1', 'nosel', 'Seleksi teks dimatikan', 'Tekan untuk mengunci seleksi seluruh halaman (seperti kelas "unselectable").',
  () => {
    const turnOn = document.body.style.userSelect !== 'none';
    document.body.style.userSelect = turnOn ? 'none' : '';
    return turnOn
      ? 'Seleksi dimatikan di <body> lewat user-select: none. Lihat panel Watcher — terbaca tanpa perlu pindai. Tekan lagi untuk mengembalikan.'
      : 'Seleksi dikembalikan.';
  });

let leaves = 0;
let away = 0;
let left = 0;
function gone() { if (!left) { left = performance.now(); leaves++; } }
function back() {
  if (!left) return;
  away += performance.now() - left;
  left = 0;
  set('leave', 'yes', `Tercatat ${leaves} kali, total ${(away / 1000).toFixed(1)} detik di luar halaman.`);
}
document.addEventListener('visibilitychange', () => (document.hidden ? gone() : back()));
window.addEventListener('blur', gone);
window.addEventListener('focus', back);

const deadline = Date.now() + 10 * 60 * 1000;
function tick() {
  const s = Math.max(0, Math.round((deadline - Date.now()) / 1000));
  set('timer', 'yes', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} tersisa dari 10 menit.`);
}
tick();
setInterval(tick, 1000);

document.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
document.querySelector('form').addEventListener('input', (e) => {
  const n = e.target.value.length;
  set(e.target.name, n ? 'yes' : 'wait', n ? `${n} karakter terbaca, padahal belum dikirim.` : 'Isi kolomnya dengan data karangan.');
});

const guard = document.getElementById('guard');
guard.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  set('context', 'yes', 'Menu klik kanan dibatalkan halaman.');
});
for (const type of ['copy', 'cut', 'paste']) {
  guard.addEventListener(type, (e) => {
    e.preventDefault();
    set('copy', 'yes', `${{ copy: 'Salin', cut: 'Potong', paste: 'Tempel' }[type]} dibatalkan halaman.`);
  });
}
// Pencegat pintasan keyboard ala halaman tes: Ctrl+C/V/P/U dibatalkan.
document.addEventListener('keydown', (e) => {
  const k = (e.key || '').toLowerCase();
  if (e.ctrlKey && ['c', 'v', 'p', 'u'].includes(k)) {
    e.preventDefault();
    set('kblock', 'yes', `Ctrl+${k.toUpperCase()} dibatalkan halaman.`);
  }
}, true);

// Moderat
row('g2', 'keys', 'Ketikan', 'Ketik sesuatu di halaman ini.');
row('g2', 'clicks', 'Klik', 'Klik di mana saja.');
row('g2', 'mouse', 'Gerak mouse', 'Gerakkan kursor.');
row('g2', 'paste', 'Teks yang ditempel', 'Tempel teks ke salah satu kolom.');
row('g2', 'pace', 'Lama tiap soal', 'Pindah dari satu kolom ke kolom lain.');
row('g2', 'browser', 'Browser dan sistem operasi', '');
row('g2', 'screen', 'Ukuran layar', '');
row('g2', 'lang', 'Bahasa', '');
row('g2', 'zone', 'Zona waktu', '');

let keys = 0;
let clicks = 0;
let moves = 0;
document.addEventListener('keydown', () => set('keys', 'yes', `${++keys} tombol tercatat.`));
document.addEventListener('click', (e) => set('clicks', 'yes', `${++clicks} klik, terakhir di ${e.clientX}, ${e.clientY}.`));
document.addEventListener('mousemove', (e) => {
  if (++moves % 10 === 1) set('mouse', 'yes', `${moves} gerakan, posisi ${e.clientX}, ${e.clientY}.`);
});
document.addEventListener('paste', (e) =>
  set('paste', 'yes', `${e.clipboardData.getData('text').length} karakter tempelan terbaca.`));
const pace = {};
let started = 0;
document.querySelector('form').addEventListener('focusin', () => { started = performance.now(); });
document.querySelector('form').addEventListener('focusout', (e) => {
  pace[e.target.name] = (pace[e.target.name] ?? 0) + (performance.now() - started) / 1000;
  set('pace', 'yes', Object.entries(pace).map(([k, v]) => `${FIELDS[k]} ${v.toFixed(1)} detik`).join(', '));
});

const brands = navigator.userAgentData;
set('browser', 'yes', (brands
  ? `${brands.brands.map((b) => `${b.brand} ${b.version}`).join(', ')} di ${brands.platform}`
  : navigator.userAgent) + (navigator.brave ? '. Mengaku sebagai Brave.' : ''));
set('screen', 'yes', `${screen.width} x ${screen.height}, jendela ${innerWidth} x ${innerHeight}, skala ${devicePixelRatio}`);
set('lang', 'yes', navigator.languages.join(', '));
set('zone', 'yes', Intl.DateTimeFormat().resolvedOptions().timeZone);

// Maksimal
const stop = (stream) => stream.getTracks().forEach((t) => t.stop());
row('g3', 'geo', 'Lokasi', 'Browser bertanya dulu.', async () => {
  const p = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 10000 }));
  return `Koordinat didapat, akurasi sekitar ${Math.round(p.coords.accuracy)} meter.`;
});
row('g3', 'clip', 'Isi clipboard', 'Browser bertanya dulu.', async () =>
  `${(await navigator.clipboard.readText()).length} karakter di clipboard terbaca.`);
row('g3', 'file', 'Berkas', 'Hanya berkas yang kamu pilih.', () => new Promise((ok, no) => {
  const pick = document.getElementById('pick');
  pick.onchange = () => ok(`Terbaca ${pick.files[0].name}, ${pick.files[0].size} byte. Berkas lain tidak terlihat.`);
  pick.oncancel = () => no(new Error('Tidak ada berkas dipilih, jadi tidak ada yang terbaca.'));
  pick.click();
}));
row('g3', 'cam', 'Kamera', 'Browser bertanya dulu.', async () => {
  const s = await navigator.mediaDevices.getUserMedia({ video: true });
  const { width, height } = s.getVideoTracks()[0].getSettings();
  stop(s);
  return `Gambar ${width} x ${height} didapat, lalu kamera dimatikan.`;
});
row('g3', 'mic', 'Mikrofon', 'Browser bertanya dulu.', async () => {
  stop(await navigator.mediaDevices.getUserMedia({ audio: true }));
  return 'Suara didapat, lalu mikrofon dimatikan.';
});
row('g3', 'cast', 'Rekam layar', 'Kamu harus memilih layar.', async () => {
  const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
  const kind = { monitor: 'seluruh layar', window: 'satu jendela', browser: 'satu tab' }[s.getVideoTracks()[0].getSettings().displaySurface];
  stop(s);
  return `Mendapat ${kind ?? 'layar'}, lalu dihentikan.`;
});

// Jendela dan kursor
row('g4', 'size', 'Ukuran jendela', '');
row('g4', 'zoom', 'Skala atau zoom', '');
row('g4', 'full', 'Layar penuh', 'Tekan Coba, atau F11.', async () => {
  await document.documentElement.requestFullscreen();
  await new Promise((r) => setTimeout(r, 600));
  const seen = fullNow();
  await document.exitFullscreen();
  if (!seen) throw new Error('Layar penuh aktif, tetapi tidak terbaca.');
  return `Terbaca lewat ${seen}, lalu ditutup.`;
});
row('g4', 'mini', 'Jendela diperkecil', 'Perkecil jendela atau pindah tab, lalu kembali.');
row('g4', 'exit', 'Kursor keluar halaman', 'Keluarkan kursor, lalu masukkan lagi.');
row('g4', 'outpos', 'Posisi kursor di luar halaman', 'Keluarkan kursor, gerakkan di luar, lalu masukkan lagi.');
row('g4', 'winpos', 'Posisi jendela di layar', '');
row('g4', 'screens', 'Jumlah layar', '');
row('g4', 'idle', 'Kamu sedang diam', 'Jangan sentuh apa pun selama 5 detik.');

function fullNow() {
  if (document.fullscreenElement) return 'tombol layar penuh halaman';
  if (matchMedia('(display-mode: fullscreen)').matches) return 'mode tampilan (F11)';
  return '';
}

let resizes = 0;
const scales = new Set();
function readWindow() {
  set('size', 'yes', `Isi ${innerWidth} x ${innerHeight}, bingkai ${outerWidth} x ${outerHeight}, berubah ${resizes} kali.`);
  scales.add(Math.round(devicePixelRatio * 100));
  set('zoom', 'yes', `${[...scales].join('%, lalu ')}%. Gabungan zoom halaman dan skala Windows.`);
  set('winpos', 'yes', `Kiri ${screenX}, atas ${screenY}.`);
  const how = fullNow();
  if (how) set('full', 'yes', `Terbaca lewat ${how}.`);
}
window.addEventListener('resize', () => { resizes++; readWindow(); });
document.addEventListener('fullscreenchange', readWindow);
readWindow();
setInterval(readWindow, 1000);

if ('isExtended' in screen) set('screens', 'yes', screen.isExtended ? 'Ada layar tambahan.' : 'Terbaca satu layar, atau browser menyembunyikannya.');
else set('screens', 'no', 'Browser ini tidak memberi tahu.');

let hides = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hides++;
  else set('mini', 'yes', `Halaman tersembunyi ${hides} kali. Diperkecil dan pindah tab terlihat sama.`);
});

let exits = 0;
let outSince = 0;
let outMoves = 0;
document.documentElement.addEventListener('mouseleave', (e) => {
  exits++;
  outSince = performance.now();
  outMoves = 0;
  const side = e.clientY <= 0 ? 'atas' : e.clientX <= 0 ? 'kiri' : e.clientX >= innerWidth - 1 ? 'kanan' : 'bawah';
  set('exit', 'yes', `Keluar ${exits} kali, terakhir dari sisi ${side}. Sekarang di luar.`);
});
document.addEventListener('mousemove', (e) => {
  if (!outSince) return;
  if (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight) { outMoves++; return; }
  const s = ((performance.now() - outSince) / 1000).toFixed(1);
  outSince = 0;
  set('exit', 'yes', `Keluar ${exits} kali, terakhir selama ${s} detik.`);
  set('outpos', outMoves ? 'yes' : 'no', outMoves
    ? `${outMoves} posisi terbaca di luar halaman, karena tombol mouse ditahan.`
    : `Tidak ada posisi yang masuk selama ${s} detik di luar.`);
});

let touched = performance.now();
for (const type of ['mousemove', 'keydown', 'wheel', 'pointerdown']) {
  document.addEventListener(type, () => { touched = performance.now(); }, { passive: true });
}
setInterval(() => {
  const s = Math.floor((performance.now() - touched) / 1000);
  if (s >= 5) set('idle', 'yes', `Diam ${s} detik di halaman ini.`);
}, 1000);
