# Dokumentasi Aplikasi "Agenda & Arsip"

> Dokumen ini menjelaskan **apa itu aplikasi ini, apa saja fiturnya, bagaimana datanya
> disimpan, dan bagaimana merawatnya**. Cocok dibaca sebagai pintu masuk sebelum masuk ke
> dokumen teknis yang lebih rinci.
>
> Versi aplikasi: **v2.15.2** · Diperbarui: **2026-12-21** · Alamat: https://msgkuna.web.app
>
> Dokumen lain:
> - `PANDUAN-PEMILIK.md` — struktur berkas, database, Firebase, Google Cloud, serah terima
> - `PANDUAN-AKUN-LAIN.md` — memakai aplikasi dengan akun Google lain
> - `PANDUAN-TANPA-GOOGLE.md` — mengalihkan aplikasi tanpa infrastruktur Google (hosting, login,
>   database, penyimpanan berkas)
> - `STRUKTUR.md` — catatan arsitektur & riwayat refactoring
> - `CHANGELOG.md` — riwayat versi
> - `RENCANA.md` — usulan yang belum dikerjakan

---

## 1. Ringkasan

**Agenda & Arsip** adalah aplikasi web pribadi (PWA) untuk mencatat kegiatan, jadwal, catatan,
dan arsip dokumen. Aplikasi berjalan sepenuhnya di peramban tanpa server aplikasi sendiri:
data teks disimpan di **Cloud Firestore**, berkas (dokumen & foto) disimpan di **Google Drive**
milik pemilik, dan laporan diekspor ke **Google Sheets**.

| Aspek | Keterangan |
|---|---|
| Jenis | PWA satu pengguna (single-owner) |
| Teknologi | HTML + CSS + JavaScript ES Module murni — tanpa framework, tanpa bundler |
| Hosting | Firebase Hosting (site `msgkuna`) |
| Basis data | Cloud Firestore (paket gratis Spark) |
| Berkas | Google Drive, scope `drive.file` |
| Laporan | Google Sheets API v4 + unduhan CSV |
| Autentikasi | Firebase Authentication (Google) + Google Identity Services untuk token Drive |
| Akses | Hanya **satu akun Google** (email + UID diperiksa dua lapis) |
| Luring | Service worker + precache `APP_SHELL` + cache Firestore persisten |
| Sesi | Keluar otomatis setelah **30 menit** tanpa aktivitas (peringatan 2 menit) |

Aplikasi **tidak memakai** Firebase Storage, Cloud Functions, Analytics, atau Google Calendar
API. Kalender pada menu Jadwal dirender sendiri dari data kegiatan.

---

## 2. Fitur per halaman

### 2.1 Dashboard

Ringkasan sekali lihat:

- **Kegiatan hari ini** — daftar kegiatan pada tanggal berjalan.
- **7 hari ke depan** — kegiatan terdekat.
- **Catatan** dan **Dokumen terbaru** — pintasan ke isi terakhir.
- Pintasan cepat ke halaman lain.

### 2.2 Kegiatan

Halaman utama pengelolaan agenda.

- Tambah, ubah, duplikat, dan hapus kegiatan (hapus = masuk Sampah).
- **Kegiatan berturutan** — isi `tanggal selesai` untuk kegiatan beberapa hari; kartu
  dikelompokkan per tanggal dan lampiran dapat menempel pada hari tertentu.
- **Status**: `Rencana`, `Berjalan`, `Selesai`, `Dibatalkan`. Status juga dapat berubah
  otomatis mengikuti jadwal (lihat §3.4).
- **Kategori berwarna** (kelola dari halaman Kegiatan), filter status & kategori, pencarian
  judul/catatan/lokasi, serta paginasi.
- **Arsip Tahun** — memuat kegiatan tahun-tahun lampau tanpa mengganggu tampilan aktif.
- **Lokasi** — isian teks bebas dengan saran (combobox) dari pintasan lokasi dan lokasi yang
  sering dipakai; teks lokasi pada kartu menjadi tautan Google Maps (koordinat bila ada).
- **Lampiran**: foto (kamera atau galeri, dikompresi di peramban) dan dokumen dari Drive.
  Klik thumbnail foto membuka **pratinjau di dalam aplikasi** (iframe Drive) dengan panah
  Sebelumnya/Berikutnya dan penghitung antar-foto pada blok yang sama (v2.13.0); foto rahasia
  yang masih terkunci tidak dapat dipratinjau sebelum sandinya dimasukkan.
- **Item rahasia** — menandai kegiatan/catatan/dokumen/foto sebagai rahasia; tampilannya
  disamarkan sampai sandi rahasia dibuka (lihat §3.2).
- **Notulensi** — membuat catatan Google Docs dari kartu kegiatan.

### 2.3 Jadwal

- **Kalender bulanan** dengan penanda kegiatan per hari.
- **Daftar Agenda 30 hari**; kegiatan berturutan tampil pada setiap harinya.
- Klik tanggal/hari untuk membuka panel hari tersebut.
- Dialog **Rincian** kegiatan; dari kartu tersedia aksi yang sama dengan halaman Kegiatan
  (ubah, hapus, duplikat, buat notulensi, buka lampiran).
- Menampilkan foto kegiatan sesuai hari yang dibuka.

### 2.4 Dokumen

Arsip dokumen yang fisiknya ada di Google Drive.

- Unggah berkas dari perangkat (maks **100 MB** per berkas) ke folder kategori Drive.
- Kategori dokumen berwarna, masing-masing dipetakan ke satu folder Drive.
- **Sinkronkan folder** — membuat ulang folder kategori yang hilang dan memperbarui `folderId`.
- **Pratinjau di dalam aplikasi** lewat iframe Google Drive; tersedia juga "Buka di Drive".
- Ubah metadata (nama tampilan, kategori, tanggal, catatan, kaitan kegiatan), pindahkan
  beberapa dokumen sekaligus (organize), dan hapus lunak.
- Dokumen boleh berupa tautan saja (tanpa berkas Drive).

### 2.5 Catatan

Dua jenis catatan:

- **Catatan singkat** — judul, isi, kategori, tag, tanggal, kaitan kegiatan, sematkan (pin).
- **Catatan Google Docs** — dibuat dari templat (**Notulensi Rapat**, **Catatan Harian**,
  **Catatan Kosong**), berisi metadata `docId`/tautan agar dapat dibuka dari aplikasi.

Tersedia pencarian, penyaringan, dan penandaan rahasia.

**Dikte suara (v2.14.0):** pada formulir Catatan Singkat, tombol **Dikte** di samping label
*Isi Catatan* mengisi isian dengan bicara memakai Web Speech API peramban (bahasa `id-ID`).
Hasil dikte disisipkan pada posisi kursor sehingga teks yang sudah diketik tidak tertimpa; kata
sementara hanya tampil sebagai baris status. Sesi dimatikan otomatis saat modal ditutup, dan
tombol disembunyikan di peramban yang tidak mendukung. Tidak memerlukan backend maupun biaya;
isi tetap disimpan lewat tombol Simpan.

Pada formulir **Buat Catatan Google Docs** (v2.14.1) tersedia isian **Isi Catatan Tambahan**
yang juga dapat didikte. Teksnya disalin ke templat dokumen — bagian *Catatan Tambahan*
(Notulensi), *Ringkasan* (Catatan Harian), atau badan dokumen (Catatan Kosong) — dan ikut
disimpan pada catatan sehingga dapat dicari.

**Tab formulir (v2.14.4):** formulir Catatan Singkat dibagi menjadi dua tab — **Detail Catatan**
dan **Isi Catatan** — sehingga formulir tidak memanjang ke bawah. Isian isi (beserta tombol Dikte
dan penghitung karakter) berada di tab kedua; bila disimpan tanpa isi, formulir otomatis berpindah
ke tab itu. Hasil dikte dirapikan menjadi beberapa baris: kalimat dipisah per tanda baca dan
kalimat yang sangat panjang dipecah pada kata sambung, sehingga hasil rekaman mudah dibaca.

**Ruang menulis (v2.14.2):** formulir Catatan Singkat kini tampil sebagai **editor layar penuh**
— dialog lebih lebar dan tinggi, dengan isian *Isi Catatan* mengambil sebagian besar tinggi layar.
Di bawah isian ada **penghitung karakter**; batasnya **100.000 karakter** (sama dengan batas aturan
Firestore), juga berlaku untuk isian Isi Catatan Tambahan pada formulir Google Docs. Formulir
*Ubah Info Catatan Google Docs* — yang tidak menampilkan isian isi — kembali memakai ukuran dialog
biasa.

### 2.6 Laporan

Empat jenis laporan:

| Jenis | Isi |
|---|---|
| Daftar Kegiatan per Periode | daftar kegiatan pada rentang tanggal |
| Rekap Status Kegiatan (per Status & Kategori) | jumlah per status & kategori |
| Daftar Dokumen | metadata dokumen |
| Daftar Catatan | catatan pada rentang tanggal |

- Filter rentang tanggal dan kategori; pratinjau di layar sebelum membuat laporan.
- **Buat Laporan** → spreadsheet baru di Google Sheets (butuh koneksi).
- **Unduh CSV** → berkas lokal, dapat dipakai saat luring.
- Riwayat laporan tersimpan di Firestore (metadata + tautan).

### 2.7 Sampah

- Kegiatan, catatan, dokumen, foto, dan laporan yang dihapus **tidak langsung hilang**.
- Item dapat **dipulihkan** sebelum **30 hari**.
- **Hapus permanen** menghapus dokumen Firestore dan memindahkan berkas Drive terkait ke
  Sampah Google Drive (butuh koneksi; ditolak saat luring agar berkas tidak menjadi yatim).
- Item lama tanpa penanda `dihapusAt` dapat dimigrasikan lewat Pengaturan.
- Hingga v2.15.1 halaman ini bernama "Tempat Sampah"; sejak v2.15.2 namanya "Sampah".

### 2.8 Brankas

Pengelola kata sandi terenkripsi.

- **Sandi utama** tidak pernah disimpan; kunci diturunkan dengan PBKDF2 + AES-GCM dan hanya
  hidup di memori selama brankas terbuka.
- Entri berisi nama, nama pengguna, kata sandi, tautan, dan catatan — semuanya dienkripsi
  sebelum dikirim ke Firestore.
- Aksi: lihat/sembunyikan, **salin** (papan klip dikosongkan otomatis setelah 30 detik),
  ubah, hapus.
- **Ganti Sandi Utama** mengenkripsi ulang seluruh entri.
- **Tidak ada pemulihan**: sandi lupa berarti isi brankas hilang permanen. Sejak v2.11.0 ada
  peringatan + checkbox wajib saat membuat brankas dan tombol **Unduh Cadangan Terenkripsi**.
- **Terkunci otomatis** setelah 5 menit tanpa interaksi atau saat tab disembunyikan (v2.12.0).
- Penanda **kekuatan sandi** pada formulir buat/ganti sandi utama.

### 2.9 Pengaturan

Sejak v2.13.2 keempat bagian Pengaturan tampil sebagai **tab** — Tampilan, Akun & Drive, Data, dan
Tentang — sehingga hanya satu bagian terlihat pada satu waktu. Tab terakhir yang dibuka diingat
per perangkat, dan navigasi papan ketik (panah kiri/kanan, Home/End) tersedia. Setiap panel diawali
satu baris ringkasan keadaan.

**Tab Tampilan** — ringkasan: tema aktif, sakelar latar kosmis, dan keadaan status otomatis.

| Kartu | Fungsi |
|---|---|
| Tema Tampilan | terang/gelap/ikut sistem; tersimpan per perangkat (sejak v2.15.0 satu-satunya pemilih tema — yang di bilah sisi dihapus) |
| Latar Kosmis | sakelar per perangkat (v2.15.0): bintang berkelip, bulan sabit, dan nebula murni CSS pada tema gelap; v2.15.1 bintang lebih rapat (24/20/12 per ubin) dengan sebagian lebih besar, dan bulan sabit diletakkan di bawah bilah kepala (lebar < 1620 px) atau di margin kanan pada 24vh (≥ 1620 px) agar tidak lagi terpotong |
| Status Kegiatan Otomatis | sakelar per perangkat untuk penyesuaian status otomatis |

**Tab Akun & Drive** — ringkasan: izin Drive, jaringan, dan jumlah folder belum sinkron.

| Kartu | Fungsi |
|---|---|
| Status Akun & Izin Drive | email pemilik, status izin Drive, tombol minta izin |
| Sinkronisasi Folder Drive | membuat/menyegarkan folder kategori dokumen |

**Tab Data** — ringkasan: cadangan terakhir serta jumlah kegiatan dan dokumen.

| Kartu | Fungsi |
|---|---|
| Kapasitas Layanan | perkiraan pemakaian kuota Firestore Spark |
| Kesehatan Data | memeriksa kaitan kegiatan, tanggal, kategori, dan judul ganda; perbaikan aman dengan verifikasi ke server |
| Hari Libur & Hari Besar | data libur nasional/cuti bersama dan tampilannya |
| Cadangan Data (Ekspor & Impor JSON) | ekspor/impor JSON, **Cadangkan ke Drive**, daftar cadangan, pulihkan; selebar penuh dalam grid |

**Tab Tentang** — ringkasan: versi aplikasi dan kesiapan mode luring.

| Kartu | Fungsi |
|---|---|
| Batas Item Rahasia | penjelasan bahwa penanda rahasia hanya menyamarkan tampilan |
| Informasi Aplikasi | versi, nama, alamat |
| Pintasan Lokasi | kelola daftar lokasi yang sering dipakai |
| Teknologi yang Digunakan | ringkasan teknologi |

---

## 3. Fitur lintas halaman

### 3.1 Pencarian global & pintasan

- **Ctrl/Cmd + K** atau **/** membuka pencarian lintas koleksi.
- Riwayat **5** kueri terakhir disimpan di perangkat.
- Hasil dikelompokkan per jenis dengan batas tampilan; kata kunci disorot.
- Tombol **Cari di semua data** memuat seluruh data ke memori, dengan masa berlaku
  **10 menit**; setelah kedaluwarsa hasil tetap tampil disertai tombol **Muat ulang** (tidak
  dimuat otomatis agar kuota baca hemat).
- **?** membuka daftar pintasan keyboard.

### 3.2 Item rahasia (bukan enkripsi)

- Kegiatan, catatan, dokumen, dan foto dapat ditandai **rahasia**.
- Bila sandi rahasia belum dibuat, aplikasi meminta pembuatan sandi saat item rahasia pertama
  dibuka.
- Selama terkunci, judul/isi item disamarkan; setelah dibuka, semua item rahasia tampil.
- **Penting:** penanda rahasia hanya melindungi dari orang yang melihat layar. Judul dan isi
  tetap tersimpan **tanpa enkripsi** di Firestore, Drive, dan cadangan JSON. Kartu *Batas Item
  Rahasia* di Pengaturan menyatakan hal ini; enkripsi sungguhan dicatat sebagai butir 41
  `RENCANA.md`.

### 3.3 Status kegiatan otomatis

- Status bergerak maju mengikuti tanggal + jam: `Rencana → Berjalan → Selesai`.
- `Dibatalkan` tidak pernah diubah otomatis.
- Diperiksa saat data termuat, tiap 60 detik, saat aplikasi kembali terlihat, dan saat koneksi
  pulih. Hasil perubahan dilaporkan satu toast.
- Dapat dimatikan per perangkat lewat Pengaturan.
- **Pelindung jam perangkat:** bila jam perangkat berbeda lebih dari **10 menit** dari jam
  server, penyesuaian dilewati untuk sesi itu dan satu peringatan ditampilkan (mencegah status
  berubah keliru karena jam mundur).

### 3.4 PWA, luring, dan berbagi

- Dapat **dipasang** ke layar utama (Android/desktop) atau Add to Home Screen (iOS).
- Service worker menyimpan kerangka aplikasi (`APP_SHELL`) sehingga aplikasi tetap terbuka
  saat luring; data Firestore memakai cache persisten dan tulisan diantrekan saat luring.
- Ikon aplikasi menampilkan **lencana** jumlah kegiatan hari ini (bila didukung peramban).
- **Share Target** (Android/PWA): teks/tautan dari aplikasi lain dapat dibagikan ke form
  Catatan Singkat; pengguna tetap meninjau dan menekan Simpan.
- Pembaruan aplikasi memakai versi service worker; versi terlihat di Pengaturan.

### 3.5 Keamanan sesi

- Keluar otomatis setelah 30 menit tanpa aktivitas; peringatan muncul 2 menit sebelumnya.
- Modal yang terbuka menunda keluar otomatis.
- Brankas punya penguncian sendiri yang lebih ketat (5 menit / tab disembunyikan).
- Token Drive hanya disimpan di memori; token lama di sessionStorage dibersihkan saat mulai.

### 3.6 Cadangan

- **Ekspor JSON** — seluruh koleksi yang didukung, diunduh ke perangkat.
- **Impor JSON** — selalu lewat pratinjau; tidak menimpa data tanpa konfirmasi.
- **Cadangkan ke Drive** — berkas JSON disimpan di `Agenda-Arsip/Cadangan`; maksimal **12**
  berkas terbaru dipertahankan (yang terlama dipindah ke Sampah Drive).
- Cadangan memuat kategori, kegiatan, metadata dokumen, catatan, riwayat laporan, pintasan
  lokasi, dan entri brankas **dalam bentuk terenkripsi** (tanpa sandi utama isinya tidak dapat
  dibuka).

---

## 4. Arsitektur ringkas

### 4.1 Lapisan

```
modules/**/view.js  →  modules/**/controller.js  →  services/  →  config/
                                          ↘ shared/, util-*
```

Aturan yang dipegang:

1. Hanya `services/` yang memanggil Firebase, Drive, Sheets, atau GIS.
2. `config/` berisi data murni, tidak mengimpor modul lain.
3. `state.js` tanpa DOM; `view.js` tanpa API; `controller.js` menyambung keduanya.
4. Pedoman ±250 baris per berkas dan ±40 baris per fungsi; berkas besar dipecah menjadi
   beberapa modul dengan `index.js` sebagai pintu re-export.
5. Berkas baru wajib didaftarkan di `APP_SHELL` (`public/sw.js`) dan versi SW dinaikkan.

### 4.2 Peta berkas utama

| Lokasi | Isi |
|---|---|
| `public/index.html` | seluruh kerangka layar, section, dan modal |
| `public/css/style.css` | seluruh gaya, token warna `light-dark()` |
| `public/sw.js` | service worker, `VERSION`, `APP_SHELL` |
| `public/manifest.webmanifest` | metadata PWA, ikon, share target |
| `public/js/main.js` | titik masuk: login, navigasi, langganan data |
| `public/js/services/` | Firestore, Auth, Drive, Sheets |
| `public/js/modules/<fitur>/` | modul fitur (`state`, `view`, `controller`, `index`, …) |
| `public/js/jadwal/`, `public/js/pencarian/` | pecahan halaman Jadwal & Pencarian Global |
| `public/js/sidebar/` | menu, drawer, status koneksi |
| `public/js/config/` | `constants.js`, `firebase.js` |

### 4.3 Alur muat

1. `boot-tema.js` memasang tema, status sidebar, dan latar kosmis sebelum render; `jaring-sesi.js` memasang jaring pengaman
   layar "Memeriksa sesi masuk…".
2. `main.js` membaca pintasan URL, memasang tema, mendaftarkan service worker.
3. Bila konfigurasi Firebase belum diisi → layar galat konfigurasi.
4. Login Google; email di luar `AUTHORIZED_EMAIL` langsung dikeluarkan.
5. Setelah login: langganan koleksi, pengaturan, kapasitas Drive, lalu layar utama.
6. Pemeriksa status kegiatan berjalan berkala; token Drive diminta hanya bila perlu.

---

## 5. Data & penyimpanan

### 5.1 Firestore (koleksi root)

| Koleksi | Isi |
|---|---|
| `kegiatan` | kegiatan/agenda |
| `kategoriKegiatan` | kategori kegiatan |
| `lokasi` | pintasan lokasi |
| `dokumen` | metadata dokumen (berkas di Drive) |
| `kategoriDokumen` | kategori + folder Drive |
| `foto` | metadata foto kegiatan |
| `catatan` | catatan singkat & Google Docs |
| `laporan` | riwayat laporan |
| `kataSandi` | entri brankas (blob terenkripsi + iv) |
| `pengaturan` | dokumen tetap: `cadangan`, `drive`, `hariLibur`, `brankas`, `rahasia` |

Bentuk field dan batas panjangnya divalidasi di `firestore.rules`; rincian tiap field ada di
`PANDUAN-PEMILIK.md` §3.

### 5.2 Google Drive

```
Agenda-Arsip/
  Tanpa Kategori/
  Foto Kegiatan/
  Cadangan/
  <Nama Kategori Dokumen>/
```

### 5.3 Per perangkat (tidak tersinkron)

`localStorage`: tema, status sidebar, preferensi dashboard, penundaan pembaruan SW, pengingat
cadangan, hari libur, **sakelar status otomatis**, **sakelar latar kosmis** (bawaan aktif).
`sessionStorage`: hanya sisa token lama yang dibersihkan. IndexedDB: cache Firestore persisten.

### 5.4 Kuota Spark

Penyimpanan 1 GiB; baca 50.000/hari; tulis 20.000/hari; hapus 20.000/hari; transfer keluar
10 GiB/bulan. Angka pemakaian di Pengaturan adalah perkiraan lokal, bukan angka resmi Firebase.

---

## 6. Keamanan & privasi

| Hal | Status |
|---|---|
| Akses aplikasi | satu email + UID, diperiksa di aplikasi dan di `firestore.rules` |
| Data Firestore | hanya dapat dibaca/ditulis pemilik; validasi field di server |
| Brankas | terenkripsi AES-GCM; sandi tidak disimpan; kunci hanya di memori |
| Item rahasia | **hanya disamarkan tampilan**, isi tetap polos |
| Berkas Drive | `drive.file` — aplikasi hanya melihat berkas yang dibuat/diizinkannya |
| Cadangan JSON | berisi data polos (kecuali entri brankas); simpan di tempat aman |
| Token Google | tidak disimpan permanen; hanya di memori |
| Sesi | keluar otomatis 30 menit; brankas terkunci 5 menit |
| API key Firebase | bukan rahasia; keamanan ada di aturan Firestore + pembatasan HTTP referrer |

Catatan penting: bila akun Google atau akses proyek Firebase diambil alih, seluruh data dapat
dibaca — kecuali isi brankas yang tetap memerlukan sandi utama.

---

## 7. Memakai aplikasi

1. Buka https://msgkuna.web.app.
2. Masuk dengan akun Google pemilik (akun lain akan ditolak).
3. Saat pertama memakai fitur Drive (dokumen/foto/laporan), aplikasi meminta izin Drive —
   setujui agar berkas dapat dibuat di folder `Agenda-Arsip`.
4. Pasang sebagai aplikasi (opsional): menu peramban → *Instal aplikasi* / *Add to Home Screen*.
5. Untuk pemakaian luring, buka aplikasi sekali saat daring agar kerangka dan data ter-cache.

---

## 8. Pengembangan & perawatan

### 8.1 Sebelum mengubah kode

- Tidak ada proses build; berkas dilayani apa adanya. JS dimuat sebagai ES Module.
- Ikuti aturan lapisan di §4.1 dan pedoman ukuran berkas.
- Menambah field Firestore berarti memperbarui **dua** validator di `firestore.rules`
  (buat dan ubah), lalu deploy aturan.
- Menambah berkas JS berarti mendaftarkannya di `APP_SHELL`.
- Setiap perubahan pada `sw.js` atau berkas yang di-precache wajib menaikkan `VERSION`
  (`sw.js`) dan `VERSI_CADANGAN_SW` (`config/constants.js`) ke nilai yang sama.

### 8.2 Pemeriksa pra-deploy

```bash
cd /c/agenda-arsip
node cek.mjs
```

Memeriksa: versi SW sinkron, semua entri `APP_SHELL` ada, sintaks seluruh JS, dan impor relatif
beserta nama ekspornya. Semua harus lolos sebelum deploy.

### 8.3 Deploy

```bash
firebase deploy --only hosting:utama      # perubahan JS/CSS/HTML
firebase deploy --only firestore:rules    # perubahan aturan
firebase deploy --only firestore:indexes  # perubahan indeks
```

Bila satu rilis mengubah aturan **dan** JS, deploy **aturan lebih dulu**, baru hosting.

### 8.4 Menambah kueri gabungan

Tambahkan indeks di `firestore.indexes.json`; tanpa itu Firestore menolak kueri dengan tautan
pembuatan indeks.

---

## 9. Batasan yang diketahui

1. **Satu pemilik.** Tidak ada pemisahan data per akun; akun kedua harus melalui serah terima
   atau proyek terpisah (lihat `PANDUAN-AKUN-LAIN.md`).
2. **Item rahasia tidak terenkripsi.** Perlindungannya hanya visual.
3. **Brankas tanpa pemulihan.** Sandi utama lupa = data brankas hilang.
4. **Berkas Drive terikat akun.** Setelah akun berganti, berkas lama dapat tidak terjangkau.
5. **Tulisan terakhir menang.** Tidak ada penyelesaian konflik bila dua perangkat mengubah
   data yang sama bersamaan.
6. **Kuota Spark.** Pemakaian berat (banyak foto, pencarian penuh berulang) mendekati batas
   baca/tulis harian.
7. **Peramban lama.** Tampilan memakai `light-dark()` (CSS Color 5); peramban 2024 ke atas.

---

## 10. Riwayat versi terkini

| Versi | Pokok perubahan |
|---|---|
| v2.15.2 | Sampah: nama halaman "Tempat Sampah" → "Sampah"; sidebar: panah `<` dihapus, ikon aplikasi di sudut kiri atas menjadi tombol ciut bilah sisi (≥ 600 px) |
| v2.15.1 | Tampilan: bintang kosmis lebih rapat (24/20/12 per ubin) & sebagian lebih besar; bulan sabit turun ke bawah bilah kepala (atau margin kanan pada layar lebar) agar utuh terlihat |
| v2.14.5 | Catatan: tinggi dialog mengikuti isi tab, ruang kosong di bawah formulir hilang |
| v2.14.6 | Catatan: perpindahan tab dianimasikan (tinggi dialog berubah bertahap, panel memudar masuk) |
| v2.14.7 | Catatan: tinggi kedua tab formulir disamakan sehingga tidak ada lompatan tinggi atau bilah gulir berkedip |
| v2.14.4 | Catatan: formulir bertab (Detail/Isi) + hasil dikte dirapikan per kalimat dan baris |
| v2.14.3 | Catatan: perbaikan isian isi yang bertumpuk dengan isian di bawahnya pada editor |
| v2.14.2 | Catatan: formulir Catatan Singkat jadi editor layar penuh, isi hingga 100.000 karakter + penghitung |
| v2.14.1 | Catatan Google Docs: isian Isi Catatan Tambahan + Dikte, masuk ke templat dokumen |
| v2.14.0 | Catatan: dikte suara ke isian Isi Catatan (Web Speech API, id-ID) |
| v2.13.2 | Pengaturan: empat bagian tampil sebagai tab, kartu cadangan selebar penuh |
| v2.13.1 | Pengaturan: dua belas kartu dikelompokkan menjadi empat bagian + baris ringkasan |
| v2.13.0 | Foto: pratinjau di dalam aplikasi (iframe Drive + panah antar-foto) |
| v2.12.0 | Brankas: auto-lock 5 menit/tab tersembunyi, papan klip 30 detik, indikator kekuatan sandi |
| v2.11.0 | Brankas: peringatan tanpa pemulihan + checkbox wajib, ekspor cadangan terenkripsi |
| v2.10.0 | Pengaturan: kartu "Batas Item Rahasia" |
| v2.9.x | Teks login, combobox lokasi, masa simpan data pencarian, sakelar status otomatis + pelindung jam |
| v2.8.x | Pemecahan berkas besar, kartu kegiatan bersama, lokasi nama+koordinat |

Riwayat lengkap: `CHANGELOG.md`.
