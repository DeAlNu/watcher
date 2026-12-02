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
    p.textContent = 'This page belongs to the browser and cannot be read by extensions. Open a site to begin.';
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
  $('note2').textContent = 'Semi-Formal: the panel stays visible and clear, but non-clickable and hides itself when the screen is recorded through the browser. Turning it off wipes this tab\'s data from memory; the extension stays installed and can still be detected from outside the browser.';

  function hint() {
    $('hint').textContent = $('mode').value === 'popup'
      ? 'Safe mode: nothing is drawn on the page, so it can\'t be captured and the page sees no extra element.'
      : 'The panel is drawn over the page, so it can be captured if the screen is recorded. Windows screenshots and recorder apps outside the browser can\'t be prevented by any extension.';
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
