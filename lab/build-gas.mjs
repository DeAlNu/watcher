// Menyatukan index.html dan lab.js menjadi satu berkas untuk editor Apps Script.
import { readFile, writeFile } from 'node:fs/promises';

const at = (name) => new URL(name, import.meta.url);
const html = await readFile(at('index.html'), 'utf8');
const js = await readFile(at('lab.js'), 'utf8');
const tag = '<script src="/lab.js"></script>';
if (!html.includes(tag) || js.includes('</script')) throw new Error('Susunan lab berubah, periksa build-gas.mjs');
const out = html
  .replace(tag, () => `<script>\n${js}</script>`)
  .replace(/\s*<meta name="viewport"[^>]*>/, '')
  .replace(/\s*<link rel="icon"[^>]*>/, '');
await writeFile(at('apps-script/Index.html'), out);
console.log('Tertulis: lab/apps-script/Index.html');
