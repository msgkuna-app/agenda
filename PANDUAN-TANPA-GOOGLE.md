# Panduan Mengalihkan "Agenda & Arsip" Tanpa Infrastruktur Google

> Dokumen ini menjawab satu pertanyaan: **apa yang harus dilakukan bila aplikasi hendak
> dijalankan tanpa layanan Google sama sekali — hosting, login, database, dan penyimpanan
> berkas?**
>
> Dokumen ini **tidak mengubah kode**. Isinya peta ketergantungan, kontrak yang harus dijaga,
> pilihan pengganti, dan urutan kerja yang disarankan.
>
> Dokumen pendamping: `PANDUAN-PEMILIK.md` (struktur aplikasi, database, Firebase, serah terima),
> `PANDUAN-AKUN-LAIN.md` (ganti akun Google — bukan ganti infrastruktur), dan `DOKUMENTASI.md`
> (fitur per halaman, arsitektur, batasan). Rencana pengembangan: `RENCANA.md`. Riwayat versi:
> `CHANGELOG.md`.
>
> Diperbarui: 2026-12-22 — versi aplikasi **v2.15.2**

---

## 1. Jawaban singkat

Aplikasi ini tidak punya server sendiri. Seluruh logika berjalan di peramban, dan **semua
penyimpanan, identitas, serta penyajian berkas disewa dari Google**. Karena itu "berhenti
memakai Google" bukan penggantian satu alamat, melainkan **penambahan backend yang selama ini
tidak ada**.

Ada tiga tingkat pengalihan. Permintaan "tanpa infrastruktur Google" berarti tingkat C.

| Tingkat | Yang diganti | Perlu backend sendiri? | Perkiraan usaha |
|---|---|---|---|
| **A. Pindah hosting** | Firebase Hosting → host statis lain (Nginx, Caddy, Cloudflare Pages, Netlify) | tidak | 1–2 jam |
| **B. Pindah berkas** | Google Drive/Docs/Sheets → penyimpanan lain; Firestore & login tetap | ya (penyimpanan) | beberapa hari |
| **C. Lepas penuh** | hosting + login + database + berkas + laporan | ya (penuh) | beberapa minggu |

Kabar baiknya: kode sudah dipisah rapi. Hanya **lima berkas di `public/js/services/`** yang
menyentuh layanan Google, dan tidak ada satu pun modul fitur yang memanggil SDK Firebase
langsung — semuanya lewat repositori data. Jadi penggantian terpusat di lapisan layanan,
ditambah sejumlah tautan tampilan, teks, dan konfigurasi hosting (§9).

Kabar buruknya: kontrak yang dipakai sekarang cukup kaya — sinkronisasi realtime, cache luring
di IndexedDB, paginasi berkursor, operasi batch, validasi field di server, dan hitungan kuota.
Backend pengganti tidak bisa sekadar "CRUD biasa" bila semua perilaku itu ingin dipertahankan.

> Satu hal yang tidak bisa dilewati: **data lama harus diekspor lebih dulu**, dan ekspor JSON
> bawaan aplikasi **tidak memuat semua data**. Baca §5 sebelum menyentuh apa pun.

---

## 2. Apa saja yang dipakai dari Google

| # | Komponen | Dipakai untuk | Lokasi di kode | Pengganti yang setara |
|---|---|---|---|---|
| 1 | **Firebase Hosting** | menyajikan berkas statis `public/` + header `Cache-Control`, `Cross-Origin-Opener-Policy`, dan CSP | `firebase.json`, `.firebaserc` (proyek `msgkuna-app-85dfb`, site `msgkuna`) | Nginx/Caddy, Cloudflare Pages, Netlify, GitHub Pages — **header keamanan harus dipasang ulang sendiri** |
| 2 | **Firebase Web SDK v11.4.0** dari `www.gstatic.com` | modul App/Auth/Firestore | `services/firestoreService.js:11–18`, `services/firestoreRepository.js:37`, `services/authService.js:17` (JSDoc tipe: `authService.js:315`, `sidebar/akun.js:9`) | tidak ada — diganti SDK/API backend baru |
| 3 | **Firebase Authentication (provider Google)** | identitas pemilik, popup login, sesi | `services/authService.js:317`, `:370`, `:401`; tombol `#google-login-btn` `index.html:267,288` | sesi cookie di server sendiri, Keycloak, Authentik, atau penyedia OIDC lain |
| 4 | **Google Identity Services (GIS)** | token OAuth untuk Drive (`drive.file`) | `<script>` `index.html:60`; `authService.js:49` (`pastikanGisLoaded`), `:193` (`mintaTokenCakupan`, internal), `:277` (`mintaTokenDrive`) | tidak ada — akses berkas lewat sesi server, bukan token peramban |
| 5 | **Cloud Firestore** | 10 koleksi root, langganan realtime, cache luring IndexedDB, batch, agregasi hitung | `services/firestoreService.js:44–60`, `services/firestoreRepository.js` (243 baris) | REST/SSE/WebSocket sendiri di atas SQL atau dokumen |
| 6 | **Aturan keamanan Firestore** | pemilik tunggal + validasi `hasOnly` tiap field (527 baris) | `firestore.rules` | validasi & otorisasi di server baru |
| 7 | **Indeks komposit Firestore** | 7 indeks untuk daftar + paginasi | `firestore.indexes.json` | indeks SQL (termasuk indeks parsial `dihapus_at IS NULL`) |
| 8 | **Google Drive API v3** | folder `Agenda-Arsip/`, unggah dokumen & foto, thumbnail, sampah, cadangan JSON, Google Docs | `services/driveService.js` (1.693 baris, 27 fungsi + ekspor ulang 6 konstanta); ID folder di `pengaturan/drive` | penyimpanan objek (MinIO, S3, R2) + tabel metadata berkas |
| 9 | **Google Sheets API v4** | pembuatan laporan | `services/sheetsService.js`; payload & alur di `modules/laporan/controller.js:167–383` | ekspor CSV yang **sudah ada**, atau pustaka XLSX di server |
| 10 | **Google Docs** | catatan templat dibuat sebagai dokumen Google Docs | `driveService.js:1624` (`buatDokumenGoogleDocsDrive`) | server menyimpan HTML/DOCX, atau editor teks biasa |
| 11 | **Iframe pratinjau `drive.google.com`** | pratinjau dokumen & foto di dalam aplikasi | `main.js:808`, `dashboard/view.js:253`, `dokumen/controller.js:1083,1087`, `dokumen/kegiatan-view.js:21`, `dokumen/view.js:385`, `foto/controller.js:289,311`, `foto/view.js:46`, `laporan/penyusun-jenis.js:68`, `driveService.js:1078,1471,1527` | `object URL`/PDF.js di aplikasi, atau halaman pratinjau milik server |
| 12 | **Tautan `docs.google.com`** | tombol buka Google Docs & Google Sheets | `catatan/format.js:20`, `laporan/controller.js:242`, `laporan/view.js:169`, `driveService.js:1686` | tautan ke berkas di server baru |
| 13 | **Tautan Google Maps** | tombol peta pada lokasi kegiatan | `util-html.js:160` | OpenStreetMap — atau dibiarkan, karena ini tautan keluar, bukan penyimpanan data |
| 14 | **Layar galat konfigurasi Firebase** | panduan bila `firebaseConfig` masih kosong | `index.html:158–215` | ganti dengan layar galat konfigurasi backend baru |
| 15 | **Teks & metadata Google** | `og:url`/`og:image`/`twitter:image` (`index.html:30,31,38`), deskripsi (`:17,27,36`), `manifest.webmanifest`, kartu "Teknologi yang Digunakan" (`pengaturan/view.js:779–795`) | lihat tabel §9 | teks baru |

Catatan penting untuk memilih pengganti:

- **"Bukan Google" tidak otomatis berarti "milik sendiri".** Supabase hosted, Cloudflare, atau
  Netlify adalah pihak ketiga lain. Bila tujuannya kedaulatan data, pilih yang dapat
  di-self-host (PostgreSQL, MinIO, PocketBase) dan tentukan siapa yang memegang cadangan.
- Yang benar-benar dipakai hanyalah daftar di atas. Aplikasi **tidak** memakai Firebase Storage,
  Cloud Functions, Analytics, Cloud Messaging, atau Google Calendar API.

---

## 3. Yang tidak bergantung pada Google

Bagian ini tidak perlu diubah saat pindah, dan sebaiknya tidak "diperbaiki" sekalian.

| Bagian | Keterangan |
|---|---|
| `services/kriptoService.js` | Brankas & sandi rahasia memakai Web Crypto peramban (PBKDF2-SHA256 210.000 iterasi + AES-GCM 256). Tidak menyentuh layanan apa pun; data terenkripsi ikut pindah apa adanya |
| `js/hari-libur.js` | Data SKB 3 Menteri 2026–2027 tertanam di kode, tanpa jaringan |
| `hari-libur` di `pengaturan` | Konfigurasi tampilan hari libur; ikut Firestore hanya sebagai penyimpanan |
| Font & ikon | Font sistem (`system-ui`, …) di `style.css:25–30`; ikon lokal di `public/icons/`. CSP memang mengizinkan `fonts.googleapis.com`, tetapi **tidak ada** Google Fonts yang dimuat |
| `manifest.webmanifest` | Ikon, pintasan, dan `share_target` lokal (kecuali teks deskripsi) |
| `sw.js` (sebagian besar) | Precache `APP_SHELL`, strategi jaringan-dulu + cadangan cache, penanganan `POST /share-target`, spanduk pembaruan |
| `pwa.js`, `tema.js`, `jaring-sesi.js` | Pendaftaran service worker, tema, jaring pengaman layar awal |
| `jam-acuan.js` | Membandingkan jam perangkat dengan header `Date` dari **server aplikasi sendiri**; host statis mana pun mengirim header ini |
| Ekspor CSV laporan | Dibangun di peramban (`Blob` + `a[download]`), sudah menjadi alternatif Google Sheets |
| Cetak/PDF (`@media print`), ekspor JSON lokal, pencarian global, filter, kalender | Murni sisi peramban |

Satu catatan di luar kendali aplikasi: **dikte suara** (`shared/dikte-suara.js`) memakai Web
Speech API peramban. Di Chrome, pengenalan suara dapat dikirim ke server Google. Itu perilaku
peramban, bukan panggilan aplikasi, dan tidak dapat dimatikan dari kode ini — cukup dicatat
sebagai konsekuensi bila "tanpa Google" dimaknai sangat ketat.

---

## 4. Lapisan layanan: kontrak yang harus dijaga

Arah dependensi proyek ini satu arah: `config → services → modules`. Modul fitur memanggil
fungsi bermakna, bukan API. Berkat itu, **41 berkas** di `modules/`, `jadwal/`, dan `main.js`
yang mengimpor salah satu layanan Google **tidak perlu disentuh** selama kontrak di bawah
dipenuhi — yang ditulis ulang hanya lima berkas `services/` itu sendiri.

| Layanan | Pengimpor | Fungsi yang dijanjikan |
|---|---|---|
| `services/firestoreRepository.js` | 28 berkas modul | seluruh CRUD, kueri, langganan, batch |
| `services/firestoreService.js` | 22 berkas memakai `formatPesanGalatFirestore` (19 modul + 2 `jadwal/*` + `driveService.js`); `main.js` memakai `isFirebaseConfigured` | pesan galat basis data, status konfigurasi |
| `services/authService.js` | 6 berkas | sesi, identitas, token Drive |
| `services/driveService.js` | 12 berkas (11 modul + `main.js`) | seluruh operasi berkas |
| `services/sheetsService.js` | 1 berkas (`laporan/controller.js`) | panggilan Sheets + pesan galat |

### 4.1 `firestoreRepository.js` — kontrak data

Bentuk yang dilihat modul:

- Setiap dokumen menjadi objek biasa **`{ id, ...data }`** — bukan objek SDK.
- `meta` berisi `{ kosong, jumlah, dariCache, dokumenTerakhir }`.
  - `dariCache` dipakai modul kategori untuk **menunda seeding kategori bawaan**; backend baru
    boleh selalu mengirim `false`.
  - `dokumenTerakhir` adalah **satu-satunya nilai mentah** yang bocor ke modul (dipakai sebagai
    kursor `startAfter`). Pengganti harus mengembalikan kursor **opaque** — misalnya
    `{ nilai, id }` — dan menerimanya kembali di `mulaiSetelah`. Enam berkas membacanya di tiga
    modul: `kegiatan/{kueri,langganan}.js`, `catatan/{kueri,langganan}.js`, dan
    `dokumen/{kueri,langganan}.js`.
- Opsi kueri bersifat deklaratif:
  `{ filter: [[field, op, nilai]], urutkan: "field" | ["field","desc"] | [[field, arah], …], batas, mulaiSetelah }`.
- Operator yang benar-benar dipakai hanya empat: `==`, `!=`, `>=`, `<=`
  (`dihapusAt == null` / `!= null` untuk hapus lunak, `tanggal >= / <=` untuk rentang).
  Tidak ada `array-contains`, `in`, atau kueri bersarang.
- Fungsi: `langgananKoleksi`, `ambilDaftar`, `ambilSatu`, `tambahItem`, `simpanItem`
  (`merge` bawaan `true`), `perbaruiItem`, `hapusItem`, `hitungItem`, `jalankanBatch`.
- `langgananKoleksi` memanggil `onData(items, meta)` dan `onGalat(err)`, lalu mengembalikan
  fungsi berhenti. **Sembilan berkas** berlangganan; semuanya **mengganti seluruh daftar** dari
  snapshot, bukan menambal sebagian. Artinya polling berkala atau SSE dapat memakai kontrak yang
  sama tanpa mengubah modul.
- `jalankanBatch` menerima operasi `{ jenis: "set"|"update"|"hapus", koleksi, id, data, merge }`
  dan memotongnya per **500** operasi. Di backend SQL, ini menjadi satu transaksi.
- Bila backend baru tidak punya konsep kuota, `services/pemakaianLokalFirestore.js` dan kartu
  "Kapasitas Layanan → Cloud Firestore (Spark)" (`pengaturan/view.js:358`) kehilangan makna.
  Ganti dengan pemakaian penyimpanan server, atau hapus kartunya.

### 4.2 `firestoreService.js` — kontrak kecil

Yang dijanjikan hanya dua hal di luar inisialisasi:

- `formatPesanGalatFirestore(err)` — dipakai **22 berkas** (19 modul + 2 berkas `jadwal/` +
  `services/driveService.js`). Pesan yang dihasilkan harus tetap
  berbahasa Indonesia dan membedakan "luring", "ditolak", dan "layanan tidak tersedia".
  Nama fungsi boleh diganti asal seluruh pemanggil ikut diubah, tetapi itu berarti menyentuh
  21 berkas modul/jadwal — lebih murah mempertahankan nama dan isinya.
- `isFirebaseConfigured()` — dipakai `main.js:672` untuk menampilkan layar galat konfigurasi.
  Ganti dengan `isBackendConfigured()` bila nama berkas konfigurasi berubah.

### 4.3 `authService.js` — kontrak sesi

| Fungsi | Dipakai oleh | Perilaku yang harus ada |
|---|---|---|
| `initAuth(callback)` | `main.js` | memanggil `callback(user, token)` saat status sesi berubah; `user` = `null` berarti keluar |
| `loginWithGoogle()` | `main.js`, catatan, dokumen, laporan, pengaturan | memulai login **dan** mencoba token berkas secara senyap |
| `logoutUser()` | `main.js` | mengakhiri sesi lokal + mencabut token |
| `getCurrentUser()` | `pengaturan/view.js` | objek dengan `displayName`, `email`, `photoURL` (dipakai `sidebar/akun.js`) |
| `isDriveTokenExpired()` | `main.js`, catatan, pengaturan | menentukan spanduk "Masuk ulang" |
| `mintaTokenDrive({ senyap })` | `main.js` | memperbarui izin berkas, luring harus gagal dengan pesan jelas |
| `consumeLastAuthError()` | `main.js` | pesan penolakan sekali pakai |
| `formatPesanGalatAuth(err)` | 4 modul + `main.js` | pesan Indonesia untuk popup ditutup/diblokir, domain tak sah, jaringan |

Dua hal yang **wajib** berubah maknanya:

1. `AUTHORIZED_EMAIL` di `config/constants.js` hanyalah penjaga tampilan. Penegakan sebenarnya
   selama ini ada di `firestore.rules` (`isOwner()`: email terverifikasi **dan** UID). Di
   backend baru, pemeriksaan pemilik harus dilakukan **di server** — jangan hanya mengganti
   konstanta.
2. `drive.file` memberi batas alami: aplikasi hanya menyentuh berkas yang ia buat. Penyimpanan
   baru tidak punya batas itu, jadi kontrol akses berkas harus dirancang, bukan diwarisi.

### 4.4 `driveService.js` — kontrak berkas

Dua puluh nama dipakai modul, sisanya dipakai internal:

`ambilKapasitasDrive`, `ambilMetadataItemDrive`, `ambilThumbnailFotoDrive`,
`buatDokumenGoogleDocsDrive`, `buatSubfolderKategoriDrive`, `daftarCadanganDrive`,
`formatPesanGalatDrive`, `gantiNamaFolderDrive`, `pangkasCadanganLamaDrive`,
`pastikanFolderCadanganDrive`, `pastikanFolderFotoDrive`, `pastikanFolderIndukDrive`,
`pastikanFolderTanpaKategoriDrive`, `pindahkanBerkasKeFolderDrive`,
`pindahkanItemKeSampahDrive`, `pulihkanItemDariSampahDrive`, `resetCacheDrive`,
`unduhTeksBerkasDrive`, `unggahBerkasKeDrive`, `unggahTeksKeDrive`.

Perilaku yang harus dipetakan, bukan sekadar nama fungsi:

| Perilaku sekarang | Padanan di penyimpanan baru |
|---|---|
| Folder induk `Agenda-Arsip/` + `Tanpa Kategori/`, `Foto Kegiatan/`, `Cadangan/`, satu subfolder per kategori | "folder" logis di database; objek disimpan dengan prefiks jalur |
| `driveFileId` disimpan di dokumen `dokumen`/`foto` | kolom `berkas_id` yang menunjuk tabel `berkas` |
| `thumbnailLink` + fallback unduh ≤ 15 MB | thumbnail dibuat server saat unggah, atau URL gambar terukur |
| Hapus permanen → berkas dipindah ke **Sampah Google Drive** (bukan dihapus) | tabel `berkas.dihapus_pada`; berkas fisik dihapus terjadwal |
| Unggah multipart ≤ 5 MB, resumable di atasnya | unggah multipart/streaming; batas `MAKS_UKURAN_BERKAS_MB = 100` dipertahankan |
| Cadangan JSON maksimal 12 berkas, terlama ke Sampah | kebijakan retensi yang sama di penyimpanan baru |
| `resetCacheDrive` dipanggil saat keluar sesi | boleh menjadi no-op |

### 4.5 `sheetsService.js` — satu-satunya yang tidak sepenuhnya di balik layanan

`panggilSheetsApi(url, opsi)` hanya menambahkan token dan menerjemahkan galat. **Alur dan
payload** pembuatan spreadsheet — `POST` spreadsheet, `PUT` nilai, `:batchUpdate` format,
lalu memindahkan berkas ke folder — berada di `modules/laporan/controller.js:167–383`.

Konsekuensinya: mengganti Sheets tidak cukup mengubah `sheetsService.js`; bagian
`buatLaporanKeGoogleSheets()` juga harus ditulis ulang. Pilihan paling murah:

1. **Hapus tombol "Buat Laporan" (Sheets)** dan sisakan "Unduh CSV" yang sudah berfungsi penuh
   (termasuk luring). Ini pilihan dengan perubahan terkecil.
2. Pindahkan pembuatan `.xlsx` ke server baru dan unduh sebagai berkas — modul laporan hanya
   memanggil satu endpoint.

### 4.6 Pengecualian lain terhadap batas layanan

Tiga hal ini berada di luar `services/` dan harus dicari sendiri saat migrasi:

- Tautan `drive.google.com/file/d/<id>/preview` dan `docs.google.com/...` di tampilan (§9).
- Skrip GIS `<script src="https://accounts.google.com/gsi/client">` di `index.html:60`.
- `SHEETS_API_BASE` diimpor modul laporan dari `config/constants.js:14`.

---

## 5. Sebelum menyentuh kode: ekspor data

Ekspor JSON bawaan aplikasi **bukan** cadangan lengkap. Ini rinciannya
(`modules/pengaturan/controller.js:450`, `susunDataCadangan`):

| Termasuk | Tidak termasuk |
|---|---|
| `kegiatan`, `kategoriKegiatan`, `dokumen`, `kategoriDokumen`, `catatan`, `laporan`, `lokasi`, `kataSandi` | **`foto`** (koleksi kesepuluh — metadata foto kegiatan) |
| `hariLibur` (konfigurasi tampilan) | **`pengaturan/rahasia`** (garam + hash sandi rahasia) |
| `koleksi.pengaturanBrankas` (`garam`, `verifikasi`) | `pengaturan/drive` (ID folder) dan `pengaturan/cadangan` |
| — | **item di Sampah**: `kegiatan`, `dokumen`, `catatan` diekspor dengan filter `dihapusAt == null`; `laporan`, `lokasi`, dan `kataSandi` disaring dari daftar aktif. `foto` tidak diekspor sama sekali |
| — | **seluruh berkas biner di Google Drive** (dokumen, foto, Google Docs, Sheets) |
| — | **flag `rahasia`** pada `kegiatan`, `dokumen`, dan `catatan` tidak ikut ditulis ke JSON; impor membacanya sebagai `false` (`mentah.rahasia === true`). Itemnya tetap ada, tetapi tanda "rahasia" hilang |

Karena itu urutan persiapan yang benar:

1. **Ekspor JSON dari aplikasi** (Pengaturan → Ekspor Cadangan JSON) sebagai salinan cepat dan
   untuk memverifikasi isi tiap koleksi.
2. **Ekspor penuh Firestore** — cara paling aman adalah *managed export*:
   `gcloud firestore export gs://<bucket-sendiri>` (butuh penagihan aktif), atau baca langsung
   kesepuluh koleksi lewat Console/skrip. Yang wajib ikut: `foto` dan **seluruh dokumen
   `pengaturan/*`**.
3. **Unduh seluruh folder `Agenda-Arsip`** dari Drive, termasuk `Foto Kegiatan/` dan `Cadangan/`.
   Catat pemetaan `driveFileId` → nama berkas; ID ini akan berubah setelah berkas diunggah ke
   penyimpanan baru.
4. **Siapkan brankas**: sandi utama tidak tersimpan di mana pun. Tanpa sandi, `kataSandi` hanya
   blob yang tidak terbaca. Unduh juga **Unduh Cadangan Terenkripsi** dari halaman Brankas.
5. **Catat sandi rahasia** atau siapkan penggantinya: `pengaturan/rahasia` tidak ikut ekspor
   JSON; tanpa dokumen itu, sandi rahasia harus dibuat ulang. Bila memakai ekspor Firestore
   penuh (langkah 2), dokumen `pengaturan/rahasia` dan seluruh flag `rahasia` ikut pindah utuh.
6. **Cocokkan jumlah** per koleksi antara ekspor dan tampilan aplikasi sebelum mematikan apa pun.

> Jangan menghapus proyek Firebase atau mencabut OAuth Client ID sebelum seluruh uji di §11
> lolos pada data hasil migrasi. Aplikasi lama adalah satu-satunya salinan yang teruji.

---

## 6. Pilihan pengganti

| Pilihan | Komponen | Kelebihan | Kekurangan | Cocok bila |
|---|---|---|---|---|
| **Server sendiri** | Node/Go/PHP + PostgreSQL atau SQLite + folder lokal atau MinIO | kendali penuh, mudah dicadangkan, biaya tetap | semua fitur (auth, realtime, thumbnail, validasi) harus ditulis | ingin mandiri penuh dan siap merawat server |
| **BaaS self-host** | PocketBase (SQLite + auth + file + realtime), Appwrite, Supabase self-host | paling dekat dengan bentuk sekarang: realtime, penyimpanan berkas, auth siap | tetap perlu adaptor kontrak §4; pembaruan versi menjadi tanggungan sendiri | ingin waktu migrasi paling singkat |
| **Penyedia non-Google** | host statis + Postgres terkelola + penyimpanan objek (S3/R2) | tanpa merawat server, andal | bukan "milik sendiri"; data tetap di pihak ketiga | tujuannya hanya lepas dari Google |
| **Lokal penuh** | IndexedDB + File System Access API, tanpa login | tanpa server, privasi maksimal | **hilang sinkronisasi antarperangkat**, PWA tidak bisa menulis ke drive tanpa izin per berkas | aplikasi hanya dipakai di satu perangkat |

Untuk sebagian besar kebutuhan aplikasi ini, **BaaS self-host seperti PocketBase** adalah
titik awal yang paling murah: satu biner, satu berkas database, penyimpanan berkas, dan
langganan realtime lewat SSE — tiga hal yang paling sulit ditulis ulang sendiri.

---

## 7. Urutan kerja yang disarankan

Prinsip: **data lebih dulu, kode belakangan; aplikasi lama tetap hidup sampai uji selesai.**

### Fase 0 — Bekukan dan cadangkan
- Hentikan perubahan fitur. Catat versi awal (sekarang **v2.15.2**).
- Jalankan §5 langkah 1–6. Simpan dua salinan di media berbeda.

### Fase 1 — Siapkan infrastruktur baru
- Host statis, backend, database, penyimpanan berkas, domain, dan sertifikat.
- Pasang header yang sekarang ada di `firebase.json`: `Cache-Control: no-cache`,
  `Cross-Origin-Opener-Policy: same-origin-allow-popups`, dan CSP baru (§10).
- Pastikan server mengembalikan `index.html` untuk rute dalam aplikasi (`/`, `/share-target`).

### Fase 2 — Pindahkan hosting saja (boleh dirilis lebih dulu)
- Unggah isi `public/` apa adanya. Aplikasi masih memakai Firebase untuk data & login.
- Ini langkah berisiko rendah dan langsung membuktikan header, service worker, serta PWA
  berjalan di host baru. Domain berubah berarti origin berubah — baca §10.

### Fase 3 — Autentikasi
- Buat endpoint login/logout/sesi di server (sandi tunggal + cookie `HttpOnly`, atau OIDC).
- Tulis ulang `authService.js` dengan kontrak §4.3. Hapus GIS dan `index.html:60`.
- Pindahkan pemeriksaan pemilik ke server. Hapus ketergantungan pada "Authorized domains".

### Fase 4 — Lapisan data
- Buat skema (§8) dan API `list/get/create/update/delete/count/batch` + kanal perubahan.
- Tulis ulang `firestoreRepository.js` dan `firestoreService.js`; **jangan** ubah bentuk
  `{ id, ...data }`, `meta`, dan opsi kueri.
- Impor data hasil §5 ke database baru, lalu cocokkan jumlah dan isi sampel.

### Fase 5 — Berkas
- Unggah seluruh isi `Agenda-Arsip/` ke penyimpanan baru; buat tabel `berkas`.
- Perbarui `driveFileId`/`tautan`/`thumbnailLink` pada dokumen dan foto agar menunjuk ID baru
  (skrip satu kali; simpan pemetaan lama → baru).
- Tulis ulang `driveService.js` dengan daftar ekspor §4.4.

### Fase 6 — Docs dan Sheets
- Ganti `buatDokumenGoogleDocsDrive` dengan penyimpanan HTML/DOCX (atau hentikan fitur catatan
  Google Docs dan sisakan catatan singkat).
- Ganti alur laporan: CSV (paling murah), atau ekspor XLSX dari server.

### Fase 7 — Tampilan dan konfigurasi
- Kerjakan tabel §9 sampai perintah pencarian di akhir bagian itu tidak menemukan sisa.

### Fase 8 — Service worker dan rilis
- Perbarui `APP_SHELL` bila ada berkas baru; naikkan **`VERSION` di `public/sw.js` dan
  `VERSI_CADANGAN_SW` di `public/js/config/constants.js` ke nilai yang sama**.
- Jalankan `node cek.mjs` sampai semua pemeriksaan lolos. Deploy.

### Fase 9 — Penutupan
- Uji §11 di perangkat sungguhan (ponsel, tablet, desktop) dan saat luring.
- Setelah stabil: cabut OAuth Client ID, kosongkan Drive lama bila perlu, lalu hapus proyek
  Firebase. Jangan terburu-buru — arsip lama adalah jaring pengaman terakhir.

---

## 8. Pemetaan data

Semua waktu sudah berupa **string ISO** (`createdAt`, `updatedAt`, `dihapusAt`), jadi tidak ada
konversi tipe. Field `dihapusAt` ada di **tujuh** koleksi: `kegiatan`, `catatan`, `dokumen`,
`foto`, `laporan`, `lokasi`, dan `kataSandi`. Namun halaman **Sampah** hanya mengelola lima
di antaranya — `kegiatan`, `catatan`, `dokumen`, `foto`, `laporan`. Entri `lokasi` dan
`kataSandi` yang terhapus tetap tersimpan di server, tetapi tidak ditampilkan di mana pun dan
tidak ikut ekspor JSON; keduanya hanya bisa dipulihkan lewat akses langsung ke database.

Kerangka tabel (nama kolom bebas, yang penting pemetaannya):

```sql
CREATE TABLE kegiatan (
  id            TEXT PRIMARY KEY,
  judul         TEXT NOT NULL,
  catatan       TEXT,
  tanggal       TEXT NOT NULL,          -- YYYY-MM-DD
  tanggal_selesai TEXT,
  waktu_mulai   TEXT,
  waktu_selesai TEXT,
  lokasi        TEXT,
  kategori_id   TEXT REFERENCES kategori_kegiatan(id),
  status        TEXT NOT NULL CHECK (status IN ('Rencana','Berjalan','Selesai','Dibatalkan')),
  rahasia       INTEGER NOT NULL DEFAULT 0,
  dihapus_pada  TEXT,                   -- NULL = aktif
  dibuat_pada   TEXT,
  diperbarui_pada TEXT
);

CREATE INDEX idx_kegiatan_aktif_tanggal
  ON kegiatan (tanggal, id) WHERE dihapus_pada IS NULL;

CREATE TABLE berkas (                   -- pengganti Google Drive
  id         TEXT PRIMARY KEY,
  nama       TEXT NOT NULL,
  mime_type  TEXT,
  ukuran     INTEGER,
  jalur      TEXT NOT NULL,             -- lokasi fisik/objek
  dihapus_pada TEXT,
  dibuat_pada TEXT
);
```

| Koleksi | Catatan pemetaan |
|---|---|
| `kegiatan` | kolom di atas; `status` wajib dijaga daftar nilainya |
| `kategoriKegiatan` | `urutan` angka; tidak ada hapus lunak |
| `dokumen` | `driveFileId` → `berkas_id`; `tanggalUnggah`, `kategoriId`, `kegiatanId` |
| `kategoriDokumen` | tambah `folderId`/`folderSinkron` → boleh menjadi kolom biasa atau dihapus bila folder fisik tidak dipakai |
| `foto` | `kegiatanId` wajib; `driveFileId` → `berkas_id`; `thumbnailLink` → `thumbnail_jalur` |
| `catatan` | `tag` (maks 20) → tabel `tag_catatan` atau kolom JSON; `jenis` = `singkat`/`gdoc`; `docId` → `berkas_id` untuk catatan gdoc |
| `laporan` | metadata saja; `sheetId` → `berkas_id` atau kolom tautan |
| `lokasi` | `nama`, `isi`, `urutan`; hapus lunak dipakai |
| `kataSandi` | `data` + `iv` apa adanya (sudah terenkripsi); **jangan** didekripsi saat migrasi |
| `pengaturan` | satu tabel `pengaturan(kunci PRIMARY KEY, nilai JSON)` untuk `drive`, `cadangan`, `hariLibur`, `brankas`, `rahasia` |

Yang harus dipindahkan dari `firestore.rules` ke server:

- **Batas panjang per field** — mis. `judul` 1–160, `catatan` ≤ 5.000, `isi` catatan ≤ 100.000,
  `namaFile` ≤ 255, `tautan` ≤ 1.000, `data` brankas ≤ 20.000, `tag` ≤ 20 item.
- **Daftar field yang sah** (`hasOnly`) — mencegah field tak dikenal masuk.
- **Nilai enum** `status`, `jenis` catatan, `templat`.
- **Kepemilikan** — satu pengguna; jangan pernah mengandalkan pemeriksaan di peramban.
- **Indeks**: tujuh indeks komposit menjadi tujuh indeks SQL (dua `kegiatan`, dua `catatan`,
  satu `dokumen`, satu `foto`, satu `laporan`), semuanya dengan `WHERE dihapus_pada IS NULL`,
  ditambah indeks kunci `(field_urut, id)` untuk paginasi berkursor.

Terjemahan perilaku Firestore:

| Firestore | Padanan |
|---|---|
| `where("dihapusAt", "==", null)` | `WHERE dihapus_pada IS NULL` |
| `where("dihapusAt", "!=", null)` (Sampah) | `WHERE dihapus_pada IS NOT NULL` |
| `orderBy` + `limit` + `startAfter` | `ORDER BY … LIMIT …` + keyset `(nilai, id) < (:nilai, :id)` |
| `getCountFromServer` | `SELECT COUNT(*)` |
| `writeBatch` (maks 500) | transaksi SQL |
| `onSnapshot` | SSE/WebSocket, atau polling + muat ulang saat tab aktif |
| Cache IndexedDB + antrean tulis luring | **hilang** kecuali ditulis sendiri; putuskan: terima "tulis hanya saat daring" |
| Kuota Spark | tidak ada; ganti kartu kapasitas dengan pemakaian penyimpanan server |
| `serverTimestamp` | tidak dipakai aplikasi ini — semua waktu ditulis klien sebagai ISO |

---

## 9. Berkas dan teks yang harus diubah

| Berkas | Yang diubah |
|---|---|
| `public/js/config/firebase.js` | ganti dengan konfigurasi backend baru, atau hapus dan pindahkan `isBackendConfigured()` |
| `public/js/config/constants.js` | `AUTHORIZED_EMAIL`, `DRIVE_SCOPE`, `GOOGLE_USERINFO_URL`, endpoint `DRIVE_*`/`SHEETS_API_BASE`, `NAMA_FOLDER_*`, MIME Google, `MAKS_BERKAS_CADANGAN_DRIVE`, kuota `KUOTA_FIRESTORE_SPARK*` |
| `public/index.html` | baris `60` (skrip GIS), `158–215` (layar galat konfigurasi), `267`/`288` (tombol "Masuk dengan Google"), `17`/`27`/`36` (deskripsi), `30`/`31`/`38` (`og:*`), `93` (noscript), `718` (spanduk token Drive), `1210–2603` (teks "Google Drive"/"Google Docs"), `2861` (teks keluar) |
| `public/manifest.webmanifest` | deskripsi yang menyebut "dokumen Google Drive" |
| `public/js/modules/pengaturan/view.js` | `251` (Status Akun & Izin Drive), `287` (Sinkronisasi Folder Drive), `320–396` (kapasitas Drive & Firestore Spark), `541` (peringatan cadangan Drive), `779–795` (kartu "Teknologi yang Digunakan") |
| `public/js/modules/pengaturan/controller.js` | seluruh alur cadangan ke Drive (`677–814`), sinkronisasi folder (`324–382`), pemuatan kapasitas (`148–173`), pesan "Masuk ulang"/"Hubungkan ke Google" (`286–322`) |
| `public/js/main.js` | `periksaStatusTokenDrive`, `mulaiPemantauTokenDrive`, `hentikanPemantauTokenDrive`, tombol `#relogin-drive-btn`, label "Menghubungkan ke Google…" |
| `public/js/modules/laporan/controller.js` | `buatLaporanKeGoogleSheets()` dan seluruh payload Sheets (`167–383`) |
| `public/js/modules/catatan/*`, `dokumen/*`, `foto/*` | tautan `drive.google.com`/`docs.google.com`, teks "unggah ke Google Drive", tombol "Masuk ulang" |
| `public/js/util-html.js` | `tautanLokasiPeta` (`160`) bila peta diganti |
| `public/sw.js` | blok bypass `/__/`, `*.googleapis.com`, `*.accounts.google.com` (`271–281`) dan Cache-First `www.gstatic.com/firebasejs/` (`282–301`) |
| `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json` | tidak dipakai lagi; header keamanan dipindah ke server baru |
| `public/js/services/authService.js`, `driveService.js`, `sheetsService.js`, `firestore*.js` | ditulis ulang sesuai §4 |

Cara cepat menemukan sisa rujukan:

```bash
grep -rn "googleapis\|gstatic\|accounts.google.com\|drive.google.com\|docs.google.com" public
grep -rn "msgkuna\|641787111254\|msgkuna.app@gmail.com\|BL9TbJXX" public firestore.rules .firebaserc firebase.json
```

---

## 10. Cache, origin, dan service worker

- **Ganti domain berarti origin baru.** Cache Storage service worker, IndexedDB (cache
  Firestore), `localStorage` (tema, sidebar, preferensi), dan sesi peramban **tidak ikut
  pindah**. Akibat yang wajar: pengguna perlu memasang ulang PWA, memilih tema lagi, dan data
  dimuat ulang dari server. Data di server tidak terpengaruh.
- **CSP harus ditulis ulang.** CSP lama (`firebase.json`) memuat `https://www.gstatic.com`,
  `https://accounts.google.com`, `https://apis.google.com`, `https://*.googleapis.com`,
  `https://*.googleusercontent.com`, `https://*.firebaseio.com` (termasuk `wss://`) di
  `script-src`/`connect-src`, `https://fonts.googleapis.com`/`https://fonts.gstatic.com` di
  `style-src`/`font-src` (tidak terpakai), serta `frame-src` `https://accounts.google.com`,
  `https://*.firebaseapp.com`, dan `https://drive.google.com`. Setelah migrasi,
  `connect-src`/`frame-src` cukup berisi origin backend dan penyimpanan baru — jangan biarkan
  daftar lama sebagai "jaga-jaga".
- **`Cross-Origin-Opener-Policy: same-origin-allow-popups`** hanya diperlukan untuk popup login.
  Bila login tidak lagi memakai popup, header ini bisa dipertimbangkan ulang.
- **`Cache-Control: no-cache`** tetap disarankan agar perubahan `sw.js` dan modul JS langsung
  berlaku.
- **Bypass di `sw.js`** boleh dihapus setelah tidak ada lagi panggilan ke domain Google; bila
  dibiarkan, tidak berbahaya, tetapi menyisakan petunjuk lama di kode.
- Setiap perubahan pada `sw.js` atau berkas yang di-precache **wajib** menaikkan `VERSION`
  (`public/sw.js`) dan `VERSI_CADANGAN_SW` (`public/js/config/constants.js`) bersamaan, dan
  setiap berkas JS baru wajib masuk `APP_SHELL` pada commit yang sama. `node cek.mjs` memeriksa
  ketiganya.

---

## 11. Daftar uji

- [ ] Login berhasil dengan akun pemilik; akun lain ditolak **oleh server**, bukan hanya UI.
- [ ] Kegiatan, catatan, dokumen, foto, laporan, kategori, dan pintasan lokasi tampil lengkap
      dan jumlahnya sama dengan hasil ekspor §5.
- [ ] Menambah/mengubah/menghapus kegiatan bertahan setelah muat ulang dan terlihat di perangkat
      kedua (bila sinkronisasi dipertahankan).
- [ ] Hapus lunak masuk ke halaman **Sampah**; pemulihan dan hapus permanen bekerja; pembersihan
      otomatis > 30 hari tidak menghapus data aktif.
- [ ] Unggah dokumen dan foto berhasil; thumbnail tampil; pratinjau terbuka; hapus permanen
      memindahkan berkas ke tempat sampah penyimpanan baru.
- [ ] Cadangan JSON dapat diekspor dan **diimpor kembali** ke backend baru (termasuk brankas).
- [ ] Brankas terbuka dengan sandi lama; *Ganti Sandi Utama* berhasil; item terenkripsi utuh.
- [ ] Sandi rahasia dapat dibuat ulang dan item bertanda `rahasia` tersamarkan saat terkunci.
- [ ] Laporan: unduh CSV berhasil luring; bila Sheets diganti, ekspor baru menghasilkan berkas
      yang dapat dibuka di pengolah angka.
- [ ] Aplikasi tetap dapat dibuka luring dan menampilkan data tersimpan (sesuai keputusan §8).
- [ ] PWA dapat dipasang, pintasan "Tambah kegiatan"/"Catatan baru" bekerja, dan
      `POST /share-target` dari aplikasi lain membuka formulir catatan.
- [ ] Spanduk "Versi baru tersedia" muncul setelah rilis berikutnya (membuktikan `VERSION`
      naik dan service worker memperbarui cache).
- [ ] `node cek.mjs` lolos: versi sinkron, `APP_SHELL`, sintaks, impor relatif.
- [ ] Pemeriksaan sisa rujukan Google (§9) bersih.
- [ ] Setelah semua lolos: cabut OAuth Client ID, lalu hapus proyek Firebase dan folder Drive
      lama sesuai kebijakan arsip.

---

## 12. Perkiraan usaha dan risiko

| Pekerjaan | Perkiraan | Risiko utama |
|---|---|---|
| Pindah hosting (tingkat A) | 1–2 jam | header CSP/COOP lupa dipasang → pratinjau atau login gagal tanpa pesan jelas |
| Ekspor & verifikasi data (§5) | 2–4 jam | `foto` dan `pengaturan/*` terlewat; item Sampah hilang bila tidak diekspor terpisah |
| Auth pengganti | 1–2 hari | pemeriksaan pemilik hanya di klien; sesi tidak aman |
| Lapisan data + realtime | 3–7 hari | paginasi berkursor salah → item hilang/berulang; `meta.dariCache` tidak dipenuhi |
| Migrasi berkas + thumbnail | 2–5 hari | pemetaan ID berkas salah → foto/dokumen yatim |
| Docs/Sheets | 1–3 hari | alur Sheets berada di modul, bukan layanan (§4.5) |
| Validasi server | 2–3 hari | batas field tidak dipindah → data rusak diam-diam |
| Uji perangkat & luring | 2–4 hari | perilaku luring Firestore tidak tergantikan |

Risiko yang paling sering diremehkan, berurutan: **kehilangan metadata `foto`**, **pemeriksaan
pemilik yang hanya di klien**, **paginasi berkursor**, dan **hilangnya antrean tulis luring**.

---

## 13. Kesalahan umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| Foto hilang setelah migrasi | `foto` memang tidak ada di ekspor JSON bawaan | ekspor koleksi `foto` langsung dari Firestore (§5) |
| Sandi rahasia tidak dikenali setelah pindah | `pengaturan/rahasia` tidak ikut ekspor | buat ulang sandi rahasia di Pengaturan |
| Daftar hanya menampilkan sebagian item | kursor paginasi tidak memakai kunci urut + `id` | pakai keyset `(nilai, id)` dan kembalikan kursor opaque |
| Kategori bawaan dibuat berulang | `meta.dariCache`/`meta.kosong` tidak konsisten | backend baru mengirim `dariCache: false` dan `kosong` yang benar |
| Pratinjau dokumen kosong | CSP `frame-src` belum memuat domain pratinjau baru | perbarui CSP, bukan menghapus header |
| Aplikasi memakai versi lama setelah rilis | `VERSION`/`VERSI_CADANGAN_SW` tidak naik | naikkan keduanya, jalankan `node cek.mjs` |
| "Akses ditolak" padahal akun benar | validasi server menolak field yang sah | samakan daftar field dengan `firestore.rules` lama |
| Unggah gagal pada berkas besar | batas multipart server lebih kecil dari 100 MB | samakan `MAKS_UKURAN_BERKAS_MB` dengan batas server |
| Tombol peta mati | `util-html.js` masih menunjuk Google Maps dan CSP memblokir | ganti ke OpenStreetMap atau izinkan domainnya |
| Data perangkat lama "hilang" | origin berubah; cache & `localStorage` per origin | ambil dari server, pilih ulang preferensi, pasang ulang PWA |

---

## 14. Ringkasan keputusan yang harus diambil sebelum mulai

1. **Tingkat pengalihan**: A, B, atau C (§1).
2. **Pemilik infrastruktur**: server sendiri atau penyedia non-Google (§6).
3. **Nasib catatan Google Docs dan laporan Google Sheets**: dipertahankan setara, disederhanakan
   menjadi HTML/XLSX, atau dihentikan.
4. **Nasib sinkronisasi realtime dan tulis luring**: dipertahankan (SSE + antrean) atau diterima
   sebagai "tulis saat daring".
5. **Nasib fitur berkas**: tetap ada seluruhnya (unggah, thumbnail, sampah, cadangan) atau
   dikurangi agar migrasi lebih pendek.

Tanpa jawaban atas lima hal itu, pekerjaan teknis akan berhenti di tengah, dan data lama berisiko
tertinggal sebagian.
