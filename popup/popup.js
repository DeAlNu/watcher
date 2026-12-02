(async () => {
  const $ = (id) => document.getElementById(id);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const origin = /^https?:/.test(tab?.url ?? '') ? new URL(tab.url).origin : '';

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`${WatcherView.css} .panel { max-height: 380px; border-radius: 0; }`);
  document.adoptedStyleSheets = [sheet];

  if (origin) {
    const ask = (m) => chrome.runtime.sendMessage({ ...m, tabId: tab.id }).catch((e) => ({ ok: false, error: e.message }));
    const view = WatcherView.create({
      withBar: false, onScan: () => ask({ t: 'scan' }), onBlock: (on) => ask({ t: 'block', on })
    });
    $('view').append(view.root);
    chrome.runtime.onMessage.addListener((m) => { if (m.t === 'state' && m.tabId === tab.id) view.update(m.data); });
    view.update(await chrome.runtime.sendMessage({ t: 'hello', tabId: tab.id }));
  } else {
    const p = document.createElement('p');
    p.style.cssText = 'margin:0;padding:12px';
    p.textContent = 'Halaman ini milik browser dan tidak bisa dibaca ekstensi. Buka sebuah situs untuk mulai.';
    $('view').append(p);
  }

  const cfg = await chrome.storage.local.get({ mode: 'overlay', faint: 0.34, hideOnCapture: true, clickThrough: false, off: {} });
  $('mode').value = cfg.mode;
  $('faint').value = cfg.faint;
  $('cap').checked = cfg.hideOnCapture;
  $('through').checked = cfg.clickThrough;
  $('off').checked = !!cfg.off[origin];
  $('off').disabled = !origin;
  $('off-now').disabled = !origin;
  $('note2').textContent = 'Semi-Formal: panel tetap tampil dan jelas, tapi tanpa klik dan sembunyi sendiri saat layar direkam lewat browser. Matikan menghapus data tab ini dari memori; ekstensi tetap terpasang dan masih bisa dideteksi dari luar browser.';

  function hint() {
    $('hint').textContent = $('mode').value === 'popup'
      ? 'Mode aman: tidak ada apa pun yang digambar di halaman, jadi tidak bisa ikut terpotret dan halaman tidak melihat elemen tambahan.'
      : 'Panel digambar di atas halaman, jadi bisa ikut terpotret kalau layar direkam. Tangkapan layar Windows dan aplikasi perekam di luar browser tidak bisa dicegah ekstensi mana pun.';
  }
  hint();

  $('mode').addEventListener('change', (e) => { chrome.storage.local.set({ mode: e.target.value }); hint(); });
  $('faint').addEventListener('input', (e) => chrome.storage.local.set({ faint: Number(e.target.value) }));
  $('cap').addEventListener('change', (e) => chrome.storage.local.set({ hideOnCapture: e.target.checked }));
  $('through').addEventListener('change', (e) => chrome.storage.local.set({ clickThrough: e.target.checked }));
  $('off').addEventListener('change', (e) => {
    if (e.target.checked) cfg.off[origin] = true;
    else delete cfg.off[origin];
    chrome.storage.local.set({ off: cfg.off });
  });
  // Semi-Formal: panel tampil penuh tapi tanpa klik, samar, dan sembunyi saat layar direkam.
  $('preset').addEventListener('click', () => {
    chrome.storage.local.set({ mode: 'overlay', clickThrough: true, hideOnCapture: true, faint: 0.5 });
    $('mode').value = 'overlay'; $('through').checked = true; $('cap').checked = true; $('faint').value = 0.5;
    hint();
  });
  // Matikan sekarang: hapus data tab ini dari memori dan sembunyikan panel sampai halaman dimuat ulang.
  $('off-now').addEventListener('click', async () => {
    if (origin) await chrome.runtime.sendMessage({ t: 'off', tabId: tab.id }).catch(() => {});
    window.close();
  });
})();
