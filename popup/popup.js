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

  const cfg = await chrome.storage.local.get({ mode: 'overlay', faint: 0.34, hideOnCapture: true, off: {} });
  $('mode').value = cfg.mode;
  $('faint').value = cfg.faint;
  $('cap').checked = cfg.hideOnCapture;
  $('off').checked = !!cfg.off[origin];
  $('off').disabled = !origin;

  function hint() {
    $('hint').textContent = $('mode').value === 'popup'
      ? 'Mode aman: tidak ada apa pun yang digambar di halaman, jadi tidak bisa ikut terpotret dan halaman tidak melihat elemen tambahan.'
      : 'Panel digambar di atas halaman, jadi bisa ikut terpotret kalau layar direkam. Tangkapan layar Windows dan aplikasi perekam di luar browser tidak bisa dicegah ekstensi mana pun.';
  }
  hint();

  $('mode').addEventListener('change', (e) => { chrome.storage.local.set({ mode: e.target.value }); hint(); });
  $('faint').addEventListener('input', (e) => chrome.storage.local.set({ faint: Number(e.target.value) }));
  $('cap').addEventListener('change', (e) => chrome.storage.local.set({ hideOnCapture: e.target.checked }));
  $('off').addEventListener('change', (e) => {
    if (e.target.checked) cfg.off[origin] = true;
    else delete cfg.off[origin];
    chrome.storage.local.set({ off: cfg.off });
  });
})();
