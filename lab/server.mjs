// Server lokal untuk halaman lab. Hanya menerima koneksi dari komputer ini dan tidak menyimpan apa pun.
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const PORT = Number(process.env.PORT ?? 4173);
const FILES = { '/': ['index.html', 'text/html'], '/lab.js': ['lab.js', 'text/javascript'] };

// Tiruan susunan Google Apps Script: halaman luar, bingkai lintas asal ber-sandbox, lalu bingkai berisi aplikasi.
// Nilai sandbox diambil dari dokumentasi HTML Service. Atribut allow tidak didokumentasikan, jadi dibiarkan kosong.
const SANDBOX = 'allow-same-origin allow-forms allow-scripts allow-popups allow-downloads allow-modals '
  + 'allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation';
const FILL = '<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style>';
const PAGES = {
  '/gas': `<!doctype html><title>Tiruan Apps Script</title><link rel="icon" href="data:,">${FILL}
    <iframe sandbox="${SANDBOX}" src="http://127.0.0.1:${PORT}/gas-frame"></iframe>`,
  '/gas-frame': `<!doctype html>${FILL}<iframe id="app"></iframe><script src="/gas-frame.js"></script>`,
  '/gas-frame.js': `fetch('/').then((r) => r.text()).then((html) => {
    const d = document.getElementById('app').contentDocument; d.open(); d.write(html); d.close(); });`
};

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const file = FILES[pathname];
  const page = PAGES[pathname];
  if (!file && !page) { res.writeHead(404).end(); return; }
  const type = file?.[1] ?? (pathname.endsWith('.js') ? 'text/javascript' : 'text/html');
  res.writeHead(200, {
    'content-type': `${type}; charset=utf-8`,
    'cache-control': 'no-store',
    // Halaman lab tidak boleh mengirim data ke luar komputer ini.
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; "
      + `connect-src 'self'; frame-src 'self' http://127.0.0.1:${PORT}`
  });
  res.end(page ?? await readFile(new URL(file[0], import.meta.url)));
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Lab siap di http://localhost:${PORT}`);
  console.log(`Tiruan Apps Script di http://localhost:${PORT}/gas`);
});
