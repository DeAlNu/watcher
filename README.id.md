# Watcher

[English](README.md) · **Bahasa Indonesia**

Ekstensi untuk browser berbasis Chromium (Brave, Chrome, Edge, Manifest V3): panel melayang yang menunjukkan
apa yang **dipakai, dikirim, diterima, dan dipantau** halaman yang sedang kamu buka. Samar saat dibiarkan,
tegas saat disentuh kursor. Diuji langsung di Brave dan untuk aplikasi Google Apps Script (`script.google.com`).

Tujuannya kesadaran: melihat akses, kemampuan, dan pemantauan sebuah halaman. Sifatnya hanya membaca — tidak
mengubah atau memalsukan apa pun di situs. Satu-satunya tindakan adalah tombol **Blokir izin**, yang memakai
pengaturan izin browser dan terlihat situs sebagai penolakan biasa.

## Pasang

1. Buka `brave://extensions` (atau `chrome://extensions`, `edge://extensions`).
2. Nyalakan **Mode pengembang**.
3. Klik **Muat yang belum dikemas**, pilih folder ini.
4. Muat ulang tab yang sudah terbuka.

## Pakai

- Sentuh panel: warna muncul dan angka menebal. Klik: buka rincian. Seret: pindahkan.
- `Alt+Shift+W`: tampilkan atau sembunyikan panel di tab ini.
- `Alt+Shift+X`: **matikan darurat** — panel hilang dan data tab ini dihapus dari memori.
- Ikon ekstensi: atur kejelasan, pilih **Mode aman** (tanpa jejak di halaman), **Tampilan saja**, preset
  **Semi-Formal**, sembunyi-saat-rekam, sembunyikan per situs, atau tombol matikan-dan-hapus.
- **Pindai fungsi halaman**: membaca event listener dan kemampuan yang ada di kode, menembus bingkai
  lintas asal seperti aplikasi Apps Script.
- Tab **Aktif** punya daftar **Dibatasi atau dikunci halaman**: klik kanan, salin-tempel, pintasan keyboard,
  seleksi teks, dan penjaga saat menutup atau refresh — supaya langsung terlihat apa yang dikunci selama tes.

## Tab Akses: apa yang bisa mereka ketahui

36 butir dalam empat tingkat. Tekan **Pindai fungsi halaman** dulu supaya status pemantauan terisi — kecuali
**seleksi teks dimatikan**, yang terbaca langsung dari gaya halaman tanpa perlu pindai.

| Tingkat | Isi |
| --- | --- |
| Konservatif | Meninggalkan halaman, sisa waktu, jawaban, nomor tes, nama, email, posisi, blokir klik kanan, salin-tempel, pintasan keyboard (Ctrl+C/V/P/U), seleksi teks dimatikan |
| Moderat | Ketikan, klik, gerak mouse, teks tempelan, lama tiap soal, browser dan OS, ukuran layar, bahasa, zona waktu |
| Maksimal | Lokasi, isi clipboard, berkas, kamera, mikrofon, rekam layar |
| Jendela dan kursor | Ukuran jendela, skala/zoom, layar penuh, jendela diperkecil, kursor keluar halaman, posisi kursor di luar, posisi jendela, jumlah layar, diam, tangkapan/rekaman layar |

| Status | Arti |
| --- | --- |
| Sedang dipakai, Diizinkan, Terkirim | Terbukti sekarang |
| Dipantau, Diblokir halaman | Ada pendengar event di halaman |
| Ada di kode | Disebut di kode, belum tentu dijalankan |
| Bisa | Situs mana pun bisa, tanpa izin |
| Harus minta izin, Kamu yang memilih | Butuh persetujuanmu |
| Tertutup | Izin ditolak lewat browser |
| Tidak bisa | Mustahil dibaca dari dalam browser |

Untuk **Apps Script**, aplikasi berjalan di bingkai di dalam bingkai milik Google, jadi izin yang dipakai adalah
izin **bingkainya**, bukan halaman `script.google.com` di luarnya. Watcher membaca izin tiap bingkai dan
memakai yang berlaku untuk aplikasi.

**Blokir izin di situs ini** menolak kamera, mikrofon, lokasi, notifikasi, dan clipboard. Kalau situs mewajibkan
salah satunya, fiturnya tidak jalan. Rekam layar dan berkas selalu menunggu pilihanmu, jadi tidak perlu diblokir.

## Jendela, kursor, dan tangkapan layar

- **Ukuran, skala/zoom, layar penuh, posisi jendela** terbaca situs mana pun tanpa izin. Layar penuh lewat
  F11 tetap terbaca dari perubahan ukuran jendela. Skala adalah satu angka gabungan zoom halaman dan skala Windows.
- **Kursor keluar halaman** terbaca. **Posisi kursor saat di luar halaman tidak terbaca**, kecuali kamu menahan
  tombol mouse sambil menyeret.
- **Jendela diperkecil** dan **pindah tab** terbaca sama, lewat Page Visibility.

## Agar panel tidak ikut terpotret

Kalau layar direkam **lewat browser** (`getDisplayMedia`) dan Watcher mendeteksinya, panel otomatis disembunyikan,
dan muncul lagi saat perekaman berhenti. Pintasan `Alt+Shift+W` tetap bisa memaksa tampil kalau kamu mau.

Tetapi ada batas yang jujur: **tombol Print Screen, perekam layar, dan aplikasi pengawas di luar browser tidak
bisa dideteksi ekstensi mana pun.** Kalau mereka memotret, apa pun yang tampil di layar — termasuk panel — ikut
terpotret, dan tidak ada ekstensi yang bisa mencegahnya. Satu-satunya cara yang pasti aman: pakai **Mode aman**
(ikon ekstensi → *hanya di sini*), yang tidak menggambar apa pun di halaman. Lihat rincian di tab Akses.

## Mode aman, tampilan-saja, dan matikan darurat

Semua ini kamu kendalikan sendiri. Tidak ada yang berjalan otomatis untuk "menghindari ketahuan".

- **Mode aman** (ikon ekstensi → *hanya di sini*): tidak menggambar apa pun di halaman. Satu-satunya cara
  yang pasti menjaga panel keluar dari tangkapan layar, dan halaman tidak melihat elemen tambahan apa pun.
- **Tampilan saja** (click-through): panel tetap tampil dan jelas, tapi `pointer-events: none` — klik dan
  hover diteruskan ke halaman, panel tidak bisa diklik atau diseret. Rincian terbuka otomatis supaya terbaca
  tanpa disentuh. Ini pilihan tampilan, **bukan** penyamaran: elemennya tetap ada dan tetap kelihatan.
- **Semi-Formal**: preset yang menyalakan overlay + tampilan-saja + sembunyi-saat-rekam + kejelasan rendah.
- **Matikan darurat** (`Alt+Shift+X` atau tombol di popup): panel hilang seketika, data tab ini (log, host)
  dihapus dari memori, dan pengumpulan berhenti sampai kamu muat ulang halaman atau menyalakannya lagi
  dengan `Alt+Shift+W`.

**Yang sengaja tidak ada:** tidak ada mode yang otomatis mendeteksi "kita berpotensi ketahuan" lalu
menghapus jejak untuk menipu pengawas. Itu di luar tujuan alat ini, dan lagi pula tidak mungkin: aplikasi
proctoring atau pengelola perangkat yang berjalan **di luar browser** tetap bisa melihat daftar ekstensi, dan
tangkapan layar merekam apa pun yang ada di layar. Satu-satunya cara yang benar-benar bersih saat ujian adalah
**tidak memasang ekstensi apa pun** — pakai profil Brave baru yang kosong.

## Lab: buktikan sendiri

```
npm run lab
```

- `http://localhost:4173` — halaman yang berperan sebagai situs biasa, mencoba ke-36 kemampuan, lalu menulis
  **Berhasil** atau **Gagal**.
- `http://localhost:4173/gas` — versi yang dibungkus bingkai lintas asal ber-sandbox, meniru susunan Apps Script,
  untuk menguji pindai menembus bingkai.

Server hanya menerima koneksi dari komputer ini, dan CSP melarang halaman mengirim data ke mana pun.

Untuk menguji di `script.google.com` yang sungguhan, pakai akunmu sendiri:

```
npm run lab:gas
```

Lalu buat proyek Apps Script baru, salin `lab/apps-script/Code.gs` dan `lab/apps-script/Index.html` yang
dihasilkan, **Deploy › Web app**, dan buka URL-nya. Tidak membaca akun, tidak menyimpan, tidak mengirim hasil.

## Apa yang dibaca

| Bagian | Sumber |
| --- | --- |
| Terkirim, diterima, log | `chrome.webRequest`, di luar halaman |
| Kamera, mikrofon, layar, izin, penyimpanan, jendela | keadaan DOM dan izin, dari isolated world |
| Yang didengarkan halaman, isi kode, izin tiap bingkai | `chrome.debugger`, hanya saat tombol pindai ditekan |
| Pelacak | daftar ringkas di `src/trackers.js` |

Yang dicatat hanya ukuran, host, jalur, dan **nama** kolom. Nilainya tidak disimpan. Data hidup di memori
browser (`storage.session`), hilang saat browser ditutup, dan tidak dikirim ke mana pun.

## Seberapa terlihat oleh situs

Tidak ada ekstensi yang bisa dijamin 100% tak terdeteksi. Ini keadaan sebenarnya:

| Hal | Terlihat situs? |
| --- | --- |
| Berkas dan ID ekstensi | Tidak, tidak ada `web_accessible_resources` |
| Fungsi browser yang ditambal, variabel global | Tidak ada |
| Permintaan jaringan tambahan | Tidak ada |
| **Mode aman** (*hanya di sini*) | Tidak ada elemen apa pun di DOM |
| Mode **Di atas halaman** | Ya: satu `<div popover>` kosong di `<html>`. Isinya tertutup, keberadaannya tidak |
| Tombol pindai | Ya: bilah debug browser memicu satu event `resize` |
| Rekaman atau berbagi layar lewat browser | Panel disembunyikan otomatis |
| Admin perangkat, aplikasi ujian, ekstensi pengawas | Ya, daftar ekstensi bisa dibaca dari luar halaman |

## Untuk tes, ujian, atau seleksi kerja

**Jangan jalankan ekstensi ini selama tes berlangsung.** Ia **tidak** dibuat untuk mengelabui pengawas: tidak
menyembunyikan diri dari aplikasi proctoring, tidak memalsukan deteksi pindah halaman, dan tidak membuka blokir
salin-tempel. Itu disengaja. Memakai alat untuk menipu pengawas ujian adalah pelanggaran integritas (academic
dishonesty / proctoring circumvention) dan bisa membatalkan hasil atau berakibat sanksi.

Cara aman yang tidak melanggar aturan: buat profil browser baru tanpa ekstensi dan tanpa akun lain, buka hanya
halaman tes, izinkan hanya yang memang diwajibkan, lalu cabut izinnya setelah selesai. Kosongkan clipboard dari
data sensitif. Untuk tahu data apa yang disimpan sebuah situs, minta langsung ke penyelenggara; UU PDP (UU 27/2022)
memberi hak itu.

## Batas

- Ukuran terkirim dihitung dari isi dan query, tanpa header. Ukuran diterima bisa kurang bila server lintas
  asal tidak menyebut `Content-Length`.
- Isi pesan WebSocket tidak terbaca, hanya pembukaan koneksinya.
- Kamera dan mikrofon terdeteksi bila alirannya dipasang ke elemen `<video>` atau `<audio>`.
- "Ada di kode" berarti kemampuan itu ditulis di skrip, bukan bukti sedang dijalankan.
- Nama kolom kiriman hanya dibaca di tingkat teratas, jadi "belum terlihat terkirim" bukan bukti tidak dikirim.
- "Tidak terlihat" berlaku saat dipindai. Halaman bisa memasang pemantau belakangan, jadi pindai ulang bila perlu.
- Auto-sembunyi saat rekam hanya berlaku untuk perekaman lewat browser. Tangkapan layar dan perekam di luar
  browser tidak terbaca — pakai Mode aman.

## Uji

`npm test` — 31 tes logika tanpa dependensi, termasuk auto-sembunyi saat rekam, tampilan-saja, izin
per bingkai Apps Script, deteksi pintasan keyboard yang dibatalkan, dan seleksi teks yang dikunci lewat CSS.
Emergency-off dan click-through juga diuji di Brave sungguhan (di luar repo ini).
