// Membaca bentuk data yang dikirim: ukuran dan NAMA kolom saja. Nilai tidak pernah disimpan.
const MAX_PARSE = 64 * 1024;
const MAX_KEYS = 8;
const clean = (keys) => [...new Set(keys)].slice(0, MAX_KEYS).map((k) => String(k).slice(0, 32));

export function describeBody(body) {
  if (!body) return { bytes: 0, keys: [] };
  if (body.formData) {
    let bytes = 0;
    for (const [k, values] of Object.entries(body.formData)) {
      for (const v of values) bytes += k.length + 2 + (typeof v === 'string' ? v.length : v?.byteLength ?? 0);
    }
    return { bytes, keys: clean(Object.keys(body.formData)) };
  }
  if (!body.raw) return { bytes: 0, keys: [] };
  let bytes = 0;
  for (const part of body.raw) bytes += part.bytes?.byteLength ?? 0;
  if (body.raw.some((p) => p.file)) return { bytes, keys: ['(berkas)'] };
  const first = body.raw[0]?.bytes;
  if (body.raw.length !== 1 || !first || first.byteLength > MAX_PARSE) return { bytes, keys: [] };
  return { bytes, keys: keysFromText(new TextDecoder().decode(first)) };
}

export function keysFromText(text) {
  const t = text.trim();
  if (t[0] === '{' || t[0] === '[') {
    try {
      let v = JSON.parse(t);
      if (Array.isArray(v)) v = v[0];
      if (v && typeof v === 'object') return clean(Object.keys(v));
    } catch { /* bukan JSON utuh */ }
    return [];
  }
  if (/^[\w.%\-[\]]+=\S*$/.test(t)) return clean([...new URLSearchParams(t).keys()]);
  return [];
}
