// Audit akses: untuk tiap butir, apa yang terbukti, apa yang mungkin, dan apa yang tertutup. Fungsi murni.

export const STATUS = {
  active: 'Sedang dipakai', sent: 'Terkirim', listen: 'Dipantau', block: 'Diblokir halaman',
  code: 'Ada di kode', can: 'Bisa', granted: 'Diizinkan', ask: 'Harus minta izin',
  pick: 'Kamu yang memilih', denied: 'Tertutup', cannot: 'Tidak bisa', none: 'Tidak terlihat', unknown: 'Perlu pindai'
};

const FIELDS = {
  answer: /jawab|answer|respon|pilihan/i,
  number: /nomor|no_?tes|peserta|participant|test_?(id|no|number)/i,
  name: /^(nama|name)|(nama|name)$/i,
  email: /e-?mail/i,
  position: /posisi|position|jabatan/i
};

export const isAppsScript = (url) => /^https:\/\/script\.google\.com\//.test(url ?? '');

// Aplikasi Apps Script hidup di bingkai anak, jadi yang berlaku adalah izin bingkainya, bukan halaman luarnya.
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
    if (!scan) return item(label, 'unknown', 'Tekan pindai untuk memeriksa.');
    const hit = Object.keys(lis[group] ?? {}).filter((t) => types.includes(t));
    return hit.length ? item(label, 'listen', `Halaman mendengarkan ${hit.join(', ')}.${more}`)
      : item(label, 'none', 'Tidak ada pendengar di halaman ini saat dipindai.');
  };
  const blocked = (label, types) => {
    if (!scan) return item(label, 'unknown', 'Tekan pindai untuk memeriksa.');
    const stop = types.filter((t) => blocks.includes(t));
    if (stop.length) return item(label, 'block', `Halaman membatalkan ${stop.join(', ')}.`);
    const hit = Object.values(lis).flatMap((g) => Object.keys(g)).filter((t) => types.includes(t));
    return hit.length ? item(label, 'listen', `Didengarkan (${hit.join(', ')}), pembatalan tidak terlihat.`)
      : item(label, 'none', 'Tidak terlihat diblokir lewat event.');
  };
  const field = (label, key) => {
    const hit = [...sentKeys].filter((k) => FIELDS[key].test(k));
    return hit.length ? item(label, 'sent', `Kolom terkirim: ${hit.slice(0, 4).join(', ')}.`)
      : item(label, 'can', 'Bisa dibaca kalau kamu isi atau sudah ada di akunmu. Belum terlihat di nama kolom kiriman.');
  };
  // Tanpa izin: pendengar event paling kuat, lalu sebutan di kode, lalu kemampuan umum browser.
  const open = (label, key, detail, group) => {
    const hit = Object.keys(lis[group] ?? {});
    if (hit.length) return item(label, 'listen', `Halaman mendengarkan ${hit.join(', ')}. ${detail}`);
    return item(label, reads.has(key) ? 'code' : 'can', detail);
  };
  // Seleksi teks: CSS terbaca langsung (tanpa pindai); kalau tidak, cek pembatalan event selectstart.
  const selection = () => {
    if (noSelect) return item('Seleksi teks', 'block',
      'Dimatikan lewat CSS (user-select: none). Teks tidak bisa disorot atau disalin dengan mouse.');
    return blocked('Seleksi teks', ['selectstart']);
  };
  const permission = (label, name) => {
    if (live.has(name)) return item(label, 'active', 'Menyala sekarang.');
    const asked = reads.has(name) ? ' Kode untuk memintanya ada.' : '';
    if (perms[name] === 'granted') return item(label, 'granted', `Bisa dipakai tanpa bertanya lagi.${asked}`);
    if (perms[name] === 'denied') return item(label, 'denied', `Izin ditolak atau tidak diberikan ke bingkainya.${asked}`);
    return item(label, 'ask', `Browser akan bertanya dulu.${asked}`);
  };

  return [
    {
      title: 'Konservatif', note: 'Yang lazim ada di kode halaman tes',
      items: [
        listened('Meninggalkan halaman', 'tab', ['visibilitychange', 'blur', 'pagehide', 'freeze']),
        item('Sisa waktu', 'can', 'Dihitung oleh halaman atau server. Tidak butuh akses ke perangkatmu.'),
        field('Jawaban', 'answer'), field('Nomor tes', 'number'), field('Nama', 'name'),
        field('Email', 'email'), field('Posisi', 'position'),
        blocked('Klik kanan', ['contextmenu']), blocked('Salin dan tempel', ['copy', 'cut', 'paste']),
        blocked('Pintasan keyboard', ['keydown', 'keyup']), selection()
      ]
    },
    {
      title: 'Moderat', note: 'Bisa tanpa izin, hanya di dalam halaman itu',
      items: [
        listened('Ketikan', 'keyboard', ['keydown', 'keyup', 'keypress', 'beforeinput', 'input']),
        listened('Klik', 'click', ['click', 'mousedown', 'pointerdown', 'touchstart']),
        listened('Gerak mouse', 'pointer', ['mousemove', 'pointermove']),
        listened('Teks yang ditempel', 'clipboard', ['paste'], ' Hanya teks yang kamu tempel di sini.'),
        item('Lama tiap soal', 'can', 'Cukup dari selisih waktu antarjawaban. Tidak bisa dicegah.'),
        open('Browser dan sistem operasi', 'browser', 'Terbaca oleh situs mana pun.'),
        open('Ukuran layar', 'screen', 'Terbaca oleh situs mana pun. Brave bisa menyamarkannya.'),
        open('Bahasa', 'language', 'Terbaca oleh situs mana pun.'),
        open('Zona waktu', 'timezone', 'Terbaca oleh situs mana pun.')
      ]
    },
    {
      title: 'Maksimal', note: 'Perlu izin atau tindakanmu',
      items: [
        permission('Lokasi', 'geolocation'), permission('Isi clipboard', 'clipboard-read'),
        item('Berkas', 'pick', `Hanya berkas yang kamu pilih, bukan isi folder lain.${reads.has('file') ? ' Halaman ini punya kode untuk menerimanya.' : ''}`),
        permission('Kamera', 'camera'), permission('Mikrofon', 'microphone'),
        live.has('screen') ? item('Rekam layar', 'active', 'Berjalan sekarang.')
          : item('Rekam layar', 'ask', `Kamu harus memilih layar setiap kali.${reads.has('display') ? ' Kode untuk memintanya ada.' : ''}`)
      ]
    },
    {
      title: 'Jendela dan kursor',
      note: win ? `Sekarang: ${win.w} x ${win.h}, skala ${win.scale}%, layar penuh ${win.full ? 'ya' : 'tidak'}` : 'Tanpa izin, kecuali disebut lain',
      items: [
        open('Ukuran jendela', 'size', 'Ukuran dan perubahannya terbaca.', 'window'),
        open('Skala atau zoom', 'zoom', 'Terbaca sebagai satu angka, gabungan zoom halaman dan skala Windows.'),
        open('Layar penuh', 'fullscreen', 'Masuk dan keluar layar penuh terbaca, termasuk F11 lewat ukuran jendela.', 'fullscreen'),
        listened('Jendela diperkecil', 'tab', ['visibilitychange']),
        listened('Kursor keluar halaman', 'leave', ['mouseleave', 'mouseout', 'pointerleave', 'pointerout'],
          ' Bisa untuk mencatat kursor keluar, bisa juga untuk efek hover.'),
        item('Posisi kursor di luar halaman', 'cannot', 'Posisi berhenti terkirim begitu kursor keluar, kecuali saat kamu menahan tombol mouse sambil menyeret.'),
        open('Posisi jendela di layar', 'position', 'Koordinat jendela terbaca oleh situs mana pun. Brave bisa menyamarkannya.'),
        open('Jumlah layar', 'screens', 'Tanpa izin hanya terbaca ada layar tambahan atau tidak. Rincian tiap layar perlu izin.'),
        open('Kamu sedang diam', 'idle', 'Diam di halaman ini bisa dihitung. Diam di seluruh komputer perlu izin.'),
        live.has('screen')
          ? item('Tangkapan atau rekaman layar', 'active', 'Ada perekaman layar lewat browser yang sedang berjalan. Panel disembunyikan otomatis.')
          : item('Tangkapan atau rekaman layar', 'cannot', 'Tombol Print Screen dan aplikasi perekam di luar browser tidak terbaca oleh situs atau ekstensi mana pun. Yang bisa ikut terpotret hanya yang tampil di layar.')
      ]
    }
  ];
}
