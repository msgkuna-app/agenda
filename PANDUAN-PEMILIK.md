# Panduan Proyek "Agenda & Arsip"

> Dokumen acuan operasional: struktur aplikasi, struktur database, pengaturan Firebase /
> Firestore / Google Cloud Console, serta langkah-langkah bila kepemilikan aplikasi
> dialihkan ke pemilik (akun Google) lain.
>
> Diperbarui: 2026-12-23 — versi aplikasi **v2.20.0** (kalender bulanan proyek, kegiatan lebih dari 200 hari kini tampil utuh di kalender Jadwal, dan bilah pencarian proyek — **tanpa kolom/aturan/indeks Firestore baru, sudah di-deploy `--only hosting` 2026-12-23**; belum diuji di perangkat);
> sebelumnya v2.19.0: status proyek mengikuti status kegiatannya, kartu proyek dapat dilipat, empat tab status, dan dokumen proyek — menambah kolom opsional `dokumen.proyekId`; aturan Firestore dan hosting sudah di-deploy 2026-12-23, aturan lebih dulu;
> sebelumnya v2.18.1: perbaikan kegiatan proyek bertanggal jauh kini tampil di timeline proyek — tanpa koleksi/kolom/aturan/indeks baru, sudah di-deploy `--only hosting` 2026-12-23;
> sebelumnya v2.18.0: koleksi baru `proyek` + kolom `proyekId` pada `kegiatan`, modul Proyek dengan timeline kegiatan; aturan Firestore dan hosting sudah di-deploy 2026-12-23;
> sebelumnya v2.17.0 memindahkan aksi kartu kegiatan dan baris dokumen ke menu titik-tiga; sebelumnya v2.16.0 memindahkan aksi sekunder kepala halaman ke menu titik-tiga dan menghapus transisi lebar bilah sisi; sebelumnya v2.15.2: halaman "Tempat Sampah" dinamai "Sampah" di menu, judul, tombol, dan pesan; panah `<` di sudut kiri atas bilah sisi dihapus dan ikon aplikasi kalender menjadi tombol ciut/melabar di layar ≥ 600 px, sedangkan di mode laci ikon tetap murni lambang;
> sebelumnya v2.15.1 membuat bintang lebih rapat — 24/20/12 per ubin — dan sebagian lebih besar, bulan sabit turun ke bawah bilah kepala pada lebar < 1620 px atau ke margin kanan pada 24vh di lebar >= 1620 px agar utuh terlihat;
> sebelumnya v2.15.0 menambah latar kosmis bintang, bulan sabit, & nebula murni CSS pada tema gelap dengan sakelar di Pengaturan, sekaligus menghapus pemilih tema bilah sisi;
> sebelumnya kedua tab formulir Catatan Singkat setinggi sama, jadi berpindah tab tidak melompat;
> sebelumnya formulir Catatan Singkat memakai editor layar penuh dan isi catatan boleh sampai **100.000 karakter**; sebelumnya dikte suara pada isian catatan singkat **dan** isian Isi
> Catatan Tambahan untuk pembuatan catatan Google Docs; sebelumnya halaman Pengaturan memakai empat tab dengan baris ringkasan; sebelumnya pratinjau foto di dalam aplikasi lewat
> modal iframe Drive dengan panah antar-foto; Brankas: penguncian otomatis, cadangan terenkripsi,
> indikator kekuatan sandi; kartu "Batas Item Rahasia" di Pengaturan; sintaks terverifikasi lewat
> `node cek.mjs`, sudah di-deploy)

---

## 1. Ringkasan

| Aspek | Keterangan |
|---|---|
| Nama aplikasi | Agenda & Arsip |
| Jenis | PWA satu pengguna (single-owner), tanpa backend sendiri |
| Domain | `https://msgkuna.web.app` |
| Teknologi | HTML + CSS + JavaScript ES Module murni — **tanpa bundler, tanpa framework** |
| Hosting | Firebase Hosting (site target `utama` → site `msgkuna`) |
| Database | Cloud Firestore (paket gratis Spark) |
| Berkas | Google Drive milik pemilik (scope `drive.file`) |
| Laporan | Google Sheets API v4 |
| Autentikasi | Firebase Authentication (Google) + Google Identity Services (token Drive) |
| Izin | Hanya **satu akun Google** yang boleh masuk; email & UID diperiksa dua lapis |
| Offline | Service worker (`public/sw.js`) + precache `APP_SHELL`; sejak v1.8.79 data Firestore memakai cache persisten IndexedDB (`persistentLocalCache`) |
| Sesi | keluar otomatis setelah **30 menit** tanpa aktivitas (peringatan 2 menit sebelumnya); modal yang terbuka menunda keluar (sejak v1.8.77) |

Catatan: aplikasi **tidak memakai** Firebase Storage, Cloud Functions, Analytics, maupun
Google Calendar API. Kalender pada menu *Jadwal* dan kalender bulanan pada menu *Proyek* (sejak
v2.20.0) dirender sendiri dari data kegiatan.

---

## 2. Struktur aplikasi

### 2.1 Struktur berkas

```
C:\agenda-arsip\
  firebase.json            konfigurasi Hosting (target, header, CSP) + Firestore rules/indexes
  firestore.rules          aturan keamanan Firestore (pemilik, validasi field)
  firestore.indexes.json   indeks komposit
  .firebaserc              proyek default + target hosting
  STRUKTUR.md              catatan refactoring & progres tahap (riwayat pengembangan)
  PANDUAN-PEMILIK.md       dokumen ini
  DOKUMENTASI.md           dokumentasi aplikasi: fitur per halaman, arsitektur, data,
                           keamanan, cara pakai, deploy, dan batasan
  PANDUAN-AKUN-LAIN.md     panduan memakai aplikasi dengan akun Google lain (serah terima,
                           salinan terpisah, dua akun berbagi data, perangkat lain)
  PANDUAN-TANPA-GOOGLE.md  panduan mengalihkan aplikasi tanpa infrastruktur Google (peta
                           ketergantungan, kontrak layanan, ekspor data, pilihan pengganti)
  public\
    index.html             seluruh kerangka layar, section, dan modal (satu berkas)
    manifest.webmanifest   metadata PWA (nama, ikon, pintasan, share_target v1.8.81)
    sw.js                  service worker; VERSION + APP_SHELL
    css\style.css          seluruh gaya (termasuk tema terang/gelap dan latar kosmis v2.15.0; token warna memakai light-dark())
    icons\                 7 berkas ikon (SVG + PNG 32/192/512/maskable/apple-touch)
    js\
      boot-tema.js         skrip klasik sinkron di <head> (anti kilasan tema, ukuran sidebar, & latar kosmis)
      jaring-sesi.js       skrip klasik sinkron di <head> (jaring pengaman layar "Memeriksa sesi masuk...")
      main.js              ENTRY POINT tunggal: orkestrasi, login, navigasi, langganan data
      sidebar.js           initSidebar + pintu re-export; logikanya di sidebar\
      sidebar\             menu-bagian, gulir, status-koneksi, akun, drawer, tooltip, navigasi
      config\
        constants.js       semua konstanta (email pemilik, scope, endpoint, kunci storage, kuota)
        firebase.js        firebaseConfig + OAuth Client ID  ← titik utama "ganti proyek"
      services\
        firestoreService.js  inisialisasi App/Auth/Firestore + pesan galat (tidak lagi me-re-export SDK)
        firestoreRepository.js  satu-satunya pemuat SDK Firestore + CRUD bermakna untuk semua modul
        pemakaianLokalFirestore.js  penghitung perkiraan baca/tulis/hapus Firestore di perangkat (v1.8.79)
        authService.js       Firebase Auth + token GIS Drive (scope drive.file)
        driveService.js      seluruh Google Drive API v3 (folder, unggah, thumbnail, sampah)
        sheetsService.js     Google Sheets API v4 (pembuatan laporan)
      shared\toast.js       notifikasi toast
      modules\
        dashboard\          state | view | controller | index
        kegiatan\           inti | kueri | langganan | otomatis | state | format | view | controller | index
        catatan\            state | format | view | controller | index
        dokumen\            state | format | folder | unggah-kegiatan | view | kegiatan-view | proyek-view (v2.19.0) | controller | index
        foto\               state | kompresi | view | controller | index (menempel pada kartu kegiatan)
        laporan\            inti | sumber | penyusun | penyusun-rekap | penyusun-jenis | opsi-kategori | riwayat | state | format | view | controller | index
        kategori\           format | state | view | controller | index
        sampah\             format | normalisasi | state | view | controller | index
        pengaturan\         state | pemeriksa-kesehatan (v1.8.79) | view | controller | index
        proyek\             state | format | kalender (v2.20.0) | kartu (v2.19.0) | otomatis (v2.19.0) | view | controller | index
      jadwal\               agenda | controller | detail | format | kalender | kerangka | panel-tanggal | state (sejak v2.8.3; v2.20.0: kalender.js tanpa batas 120 hari)
      jadwal.js             kalender bulanan + agenda (memakai view modul kegiatan/dokumen)
      pencarian-global.js   pencarian lintas koleksi (Ctrl+K, "/") + riwayat lima kueri (v1.8.80)
      bantuan-pintasan.js   modal bantuan pintasan keyboard, tombol header, dan tombol "?" (v1.8.80)
      lencana-aplikasi.js   lencana ikon PWA dari jumlah kegiatan hari ini (v1.8.81)
      share-target.js       penerima payload Web Share Target untuk form Catatan Singkat (v1.8.81)
      sidebar.js            menu, drawer mobile, indikator koneksi header
      pwa.js                registrasi & pembaruan service worker
      keluar-otomatis.js    pengawas diam pengguna; keluar setelah 30 menit tanpa aktivitas (v1.8.77)
      hari-libur.js         data hari libur nasional/cuti bersama
      templat-dokumen.js    templat catatan Google Docs
      filter-panel.js       panel filter bersama
      timeline-harian.js    komponen timeline
      tema.js               penerapan skema warna
      util-html.js          escapeHtml, svgIkon, nama hari/bulan
      util-tanggal.js       parsing & format tanggal lokal
      lampiran-hari.js      logika lampiran (foto/dokumen) per hari pada kegiatan berturutan (v1.8.65)
```

### 2.2 Lapisan dan aturan arsitektur

Arah dependensi **satu arah**:

```
modules/**/view.js  →  modules/**/controller.js  →  services/  →  config/
                                          ↘ shared/, util-*
```

Aturan yang wajib dipatuhi saat mengubah kode:

1. Hanya berkas di `services/` yang boleh memanggil Firebase, Drive, Sheets, atau GIS.
2. `config/` **tidak boleh** mengimpor modul lain (data murni saja).
3. `state.js` tidak menyentuh DOM; `view.js` tidak memanggil API; `controller.js` menyambung keduanya.
4. Satu berkas satu tanggung jawab — pedoman ±250 baris/berkas, ±40 baris/fungsi.
5. Tidak menambah variabel global baru.
6. Berkas baru **wajib** didaftarkan di `APP_SHELL` pada `public/sw.js`, lalu `VERSION`
   dinaikkan bersamaan dengan `VERSI_CADANGAN_SW` di `config/constants.js`.

### 2.3 Halaman (menu sidebar)

| ID section | Label | Isi |
|---|---|---|
| `dashboard` | Dashboard | ringkasan hari ini, jadwal mendatang, pintasan |
| `kegiatan` | Kegiatan | daftar kegiatan, foto & dokumen terkait, filter status/kategori; sejak v1.8.69 kegiatan berturutan tampil sebagai satu kartu per hari, dengan lampiran dan notulensi mengikuti hari kartu itu; sejak v1.8.70 kartunya dikelompokkan per tanggal seperti Daftar Agenda di halaman Jadwal; sejak v1.8.72 ada tombol **Duplikat** untuk membuat kegiatan baru berisi salinan isian; sejak v1.8.73 unggah foto dari kartu hari ke-N tercatat pada hari itu (sebelumnya selalu jatuh ke hari pertama); sejak v1.8.75 status kegiatan **berubah sendiri mengikuti jadwal** — Rencana → Berjalan saat tanggal + jam mulai tercapai, Berjalan → Selesai saat tanggal selesai + jam selesai terlewati (Rencana yang jadwalnya sudah lewat langsung menjadi Selesai), dan aplikasi menampilkan **satu pesan** untuk semua perubahan pada pemeriksaan itu; status hanya bergerak maju sehingga "Selesai" yang dipilih manual tidak diturunkan; sejak v1.8.76 panel filter punya pemilih **Arsip Tahun** (10 tahun terakhir) untuk membuka kegiatan tahun-tahun lampau — dimuat sekali baca, tampil di bawah bilah "Arsip tahun N" dengan tombol Kembali ke tampilan aktif, dan tombol "Muat lebih banyak" disembunyikan selama mode arsip; sejak v1.8.77 status **Dibatalkan** tersedia di formulir, filter, dan badge (kartu tampil redup dengan judul bergaris coret), status otomatis tidak pernah mengubahnya, dan teks **lokasi** pada kartu menjadi tautan Google Maps; sejak v1.8.78 form Tambah/Ubah Kegiatan menampilkan tombol **Sering dipakai** di bawah kolom Lokasi berisi alamat dari kegiatan yang sudah dimuat, dan sekali klik mengisi kolom — tautan peta tetap memakai alamat lengkap; sejak v2.13.0 klik thumbnail foto membuka **pratinjau di dalam aplikasi** (modal iframe `drive.google.com/.../preview`) dengan panah **Sebelumnya/Berikutnya** dan penghitung antar-foto dalam blok foto yang sama, bukan lagi tab baru |
| `proyek` | Proyek | sejak v2.18.0: proyek yang mengelompokkan 1+ kegiatan, kartu dengan **Timeline** kronologis dan tombol Tambah Kegiatan; sejak v2.18.1 timeline memuat **seluruh** kegiatan proyek, termasuk yang bertanggal jauh di luar jendela ±1 bulan dan 50 kegiatan terbaru (langganan realtime tersendiri per proyek, tanpa indeks); sejak v2.19.0 status proyek **mengikuti status kegiatannya** (Berjalan bila ada kegiatan berjalan/selesai, Selesai bila semua kegiatan selesai; hanya maju), kartu dapat **dilipat** (klik kepala kartu), proyek dibagi ke **empat tab status** (Rencana/Berjalan/Selesai/Dibatalkan, tab diingat per perangkat), dan kartu memuat blok **Dokumen** proyek (daftar, pratinjau, hapus, tombol Unggah Dokumen); sejak v2.20.0 kepala halaman punya pemilih tampilan **Daftar | Kalender Bulanan** (kalender proyek bulanan: pita rentang tiap proyek, panel tanggal terpilih berisi proyek dengan "Hari ke-N dari M", klik membuka proyek di tab statusnya) dan **bilah pencarian** nama/catatan proyek (lencana tab dan ringkasan ikut saringan; bilah disembunyikan saat kalender aktif) |
| `jadwal` | Jadwal | kalender bulanan + agenda; sejak v1.8.65 juga menampilkan foto kegiatan dan menyaring lampiran sesuai hari yang dibuka; sejak v1.8.66 kartunya memuat informasi & tombol yang sama dengan halaman Kegiatan (catatan terkait, Rincian, Buat notulensi, Ubah, Hapus); sejak v1.8.67 notulensi yang dibuat dari kartu bertanggal hari kartu itu; sejak v1.8.68 Daftar Agenda 30 hari menampilkan kegiatan berturutan pada **setiap** harinya, bukan hanya hari pertama; sejak v1.8.72 juga ada tombol **Duplikat**; sejak v1.8.77 lokasi pada kartu dan pada dialog Rincian menjadi tautan Google Maps, dan kegiatan berstatus **Dibatalkan** ditandai garis coret; sejak v2.20.0 kegiatan berdurasi lebih dari 200 hari tampil utuh di kalender bulanan (sebelumnya terpotong di 120 hari dan hanya tampil bila dimulai di dalam jendela ±1 bulan) |
| `dokumen` | Dokumen | arsip dokumen Google Drive + kategori/folder; sejak v1.8.77 setiap dokumen ber-`driveFileId` dapat **dipratinjau di dalam aplikasi** (tombol ikon mata atau menu ⋮ → Pratinjau) lewat iframe `drive.google.com/.../preview`, dengan tombol "Buka di Drive" bila perlu; sejak v2.19.0 dokumen juga dapat **dikaitkan ke proyek** lewat isian "Proyek Terkait" pada modal unggah/ubah, dan nama proyeknya tampil di daftar Dokumen |
| `catatan` | Catatan | catatan singkat + catatan Google Docs; sejak v2.14.0 isian **Isi Catatan** pada formulir Catatan Singkat punya tombol **Dikte** (Web Speech API, id-ID) yang menyisipkan hasil bicara pada posisi kursor — tombol disembunyikan di peramban tanpa dukungan, mikrofon dimatikan saat modal ditutup; sejak v2.14.1 formulir Google Docs punya isian **Isi Catatan Tambahan** yang juga dapat didikte dan disalin ke templat dokumen serta disimpan pada catatan; sejak v2.14.2 formulir Catatan Singkat tampil sebagai editor layar penuh dengan isian Isi Catatan yang tinggi dan penghitung karakter (batas 100.000); sejak v2.14.4 formulir dibagi menjadi tab **Detail Catatan** dan **Isi Catatan**, dan hasil dikte dirapikan menjadi beberapa baris/kalimat pendek |
| `laporan` | Laporan | rekapitulasi + ekspor ke Google Sheets / CSV |
| `sampah` | Sampah | kegiatan/catatan/dokumen/foto/laporan terhapus, pulihkan sebelum 30 hari (sejak v2.15.2; sebelumnya "Tempat Sampah") |
| `pengaturan` | Pengaturan | sejak v2.13.2 dua belas kartu dikelompokkan menjadi empat bagian yang tampil sebagai tab (Tampilan, Akun & Drive, Data, Tentang) dengan satu baris ringkasan keadaan per tab, pilihan tab diingat per perangkat, dan kartu cadangan selebar penuh; tema, status akun & Drive, sinkron folder, cadangan JSON, info aplikasi; sejak v1.8.76 kartu cadangan juga punya tombol **Cadangkan ke Drive** (berkas JSON disimpan ke `Agenda-Arsip/Cadangan`, 12 berkas terbaru dipertahankan) dan daftar cadangan di Drive dengan tombol **Pulihkan** yang menaruh berkas di pratinjau impor |

Menu didefinisikan di `public/js/sidebar/menu-bagian.js` (`MENU_SECTIONS`), diimpor ulang
oleh `public/js/sidebar.js` sehingga konsumen lama tidak perlu diubah. Urutan array menentukan
urutan menu dan section yang dibuat otomatis bila belum ada di `index.html`.

### 2.4 Pola modul fitur

Setiap modul mengikuti pola yang sama:

| Berkas | Peran |
|---|---|
| `state.js` | cache data, langganan realtime Firestore, operasi tulis. Tanpa DOM. Sejak v1.8.51 memanggil `services/firestoreRepository.js` (tidak lagi menyusun kueri SDK sendiri). Modul yang sudah besar boleh dipecah lebih lanjut — sejak v1.8.52 `kegiatan/state.js`, sejak v1.8.54 `laporan/state.js`, sejak v1.8.55 `dokumen/state.js`, sejak v1.8.57 `catatan/state.js`, sejak v1.8.58 `pengaturan/state.js`, sejak v1.8.59 `sampah/state.js`, dan sejak v1.8.60 `kategori/state.js` (pabrik — dipecah menjadi `inti`/`langganan`/`mutasi` dengan objek konteks) hanya pintu re-export; isinya dipecah ke berkas per tanggung jawab (`inti`, `kueri`/`sumber`, `mutasi`, `hapus`, `libur`, `cadangan`, `langganan`/`penyusun`, `riwayat`), dengan impor satu arah tanpa lingkaran. Pola yang sama dipakai di luar modul: sejak v1.8.61 `js/boot-tema.js` (dan `js/jaring-sesi.js`), sejak v1.8.62 `js/sidebar.js` yang kini hanya `initSidebar` + pintu re-export dan memindahkan isinya ke `js/sidebar/*.js`. |
| `format.js` | format tampilan (tanggal, ukuran, ikon jenis berkas). Sejak v1.8.63 juga memuat `formatRentangTanggal`/`formatRentangTanggalSingkat` untuk kegiatan berturutan — kegiatan satu hari tetap menampilkan teks yang sama seperti sebelumnya. |
| `view.js` | perakitan HTML & pembacaan DOM. Tanpa API. |
| `controller.js` | event listener, delegasi klik, orkestrasi state ↔ view. Sejak v1.8.75 modul kegiatan juga memakai berkas pendamping `otomatis.js` (logika status terhadap jadwal, tanpa DOM) yang dipanggil controller; aturan status tidak ditaruh di `state.js` maupun `view.js`. |
| `index.js` | pintu publik — **satu-satunya** berkas modul yang diimpor modul lain |

### 2.5 Alur muat aplikasi

1. `boot-tema.js` (sinkron) memasang tema, status sidebar, & latar kosmis sebelum CSS dirender;
   `jaring-sesi.js` (sinkron, sesudahnya) memasang jaring pengaman layar "Memeriksa sesi masuk...".
2. `main.js` → `mulaiAplikasi()`: baca pintasan URL, `initTema()`, registrasi service worker.
3. Bila `isFirebaseConfigured()` gagal → layar `config-error` (panduan isi `firebase.js`).
4. `initAuth()` memantau status login Firebase; email ≠ `AUTHORIZED_EMAIL` → langsung dikeluarkan.
5. Setelah login: data dimuat (`subscribeKegiatan`, `subscribeCatatan`, `subscribeDokumen`, `subscribeFoto`, …),
   pengaturan dimuat, kapasitas Drive dibaca, lalu layar utama ditampilkan.
6. Sejak v1.8.75 `main.js` menjalankan pemeriksa status kegiatan: sekali setelah data kegiatan termuat,
   lalu tiap **60 detik**, saat aplikasi kembali terlihat, dan saat koneksi pulih. Pemeriksaan hanya
   menyentuh kegiatan yang sudah dimuat (tanpa pembacaan Firestore tambahan) dan menampilkan satu toast
   bila ada status yang berubah. Saat aplikasi sedang di latar belakang pemeriksaan ditunda agar pesannya
   tidak terbuang; status tetap disesuaikan begitu aplikasi dibuka kembali.
7. Token Drive tidak diminta otomatis kecuali izinnya sudah pernah diberikan (tanpa dialog mengagetkan).

### 2.6 Fitur operasional dan perbaikan v1.8.79–v1.8.83

- **Cache luring Firestore (v1.8.79).** Data yang pernah dimuat dapat dibaca lagi setelah
  aplikasi ditutup atau muat ulang tanpa sinyal. Penulisan saat luring diantrekan Firestore
  dan dikirim ketika koneksi pulih; karena data cache bisa tertinggal, angka di layar dapat
  berbeda dari server sampai sinkronisasi selesai.
- **Penghitung kuota lokal (v1.8.79).** Kartu Kapasitas Layanan di Pengaturan menampilkan
  perkiraan baca/tulis/hapus harian (reset tengah malam Pasifik) dan sesi berjalan. Ini
  **bukan** angka resmi Firebase; baca dari cache tidak dihitung. Snapshot server pertama
  untuk setiap langganan dihitung sebesar seluruh dokumen pada kueri (attach awal), sedangkan
  pembaruan berikutnya hanya menghitung dokumen baru/berubah.
- **Pemeriksa kesehatan data (v1.8.79).** Tombol **Periksa Data** di Pengaturan memindai data
  yang sudah dimuat: tanggal/rentang tidak sah, kategori tak dikenal, judul ganda, kaitan
  kegiatan yatim, induk di Sampah, dan tanggal lampiran di luar rentang. Kartu hasil
  terbuka otomatis. Perbaikan otomatis hanya melepas kaitan `kegiatanId` pada catatan/dokumen
  setelah konfirmasi; sebelum menulis, data dan kegiatan induk diperiksa ulang agar perubahan
  dari tab/perangkat lain tidak ikut terhapus. Temuan foto hanya dilaporkan karena foto wajib
  memiliki kegiatan. Verifikasi induk ke server dibatasi 40 ID unik dan dilewati saat
  luring/galat agar tidak salah lapor. Memulai pemeriksaan baru membuang hasil lama lebih
  dulu, sehingga temuan usang tidak dapat diperbaiki.
- **Riwayat pencarian & bantuan pintasan (v1.8.80).** Pencarian global menyimpan lima kueri
  terakhir di perangkat. Dialog bantuan dapat dibuka dari tombol keyboard di header atau
  tombol **?** saat fokus bukan di kolom isian; isinya Ctrl/Cmd+K, `/`, ↑/↓, Enter, Esc, dan `?`.
  Tombol `/` dan `?` tidak aktif saat mengetik di kolom isian; tombol panah dan Enter berlaku
  di dalam dialog pencarian. Dialog ditutup saat sesi berakhir agar tidak menutupi layar masuk.
- **Lencana ikon PWA (v1.8.81).** Ikon aplikasi menampilkan jumlah kegiatan hari ini yang tidak
  dibatalkan melalui `navigator.setAppBadge`; peramban yang tidak mendukung API ini tetap
  berjalan tanpa lencana.
- **Web Share Target (v1.8.81).** Pada PWA yang terpasang, teks/tautan dari aplikasi lain dapat
  dibagikan ke Agenda & Arsip. Service worker menyimpan payload sementara, lalu membuka form
  **Catatan Singkat** dengan judul/isi terisi sebagai teks biasa; pemilik tetap meninjau dan
  menekan Simpan sebelum data masuk Firestore. Tautan tetap disisakan ruang bila teks yang
  dibagikan panjang, dan titipan lama dibersihkan saat aplikasi dibuka tanpa aksi bagikan agar
  teks yang pernah dibagikan tidak tertinggal di perangkat.
- **Perbaikan tata letak tabel Dokumen (v1.8.83).** Kolom Aksi diperlebar dan tombol aksi
  desktop diperkecil agar tidak lagi menutupi ujung kolom Kegiatan pada layar desktop.

---

## 3. Database — Cloud Firestore

Proyek: `msgkuna-app-85dfb`, database default `(default)`.
Semua koleksi berada di root (tidak ada subkoleksi). Seluruh data milik satu pemilik.

### 3.1 Koleksi

| Koleksi | Isi | Dokumen pengaturan terkait |
|---|---|---|
| `kegiatan` | kegiatan/agenda | — |
| `proyek` | proyek yang mengelompokkan 1+ kegiatan dan menampilkan timeline-nya (sejak v2.18.0) | — |
| `kategoriKegiatan` | kategori berwarna untuk kegiatan | — |
| `dokumen` | metadata dokumen (berkasnya di Google Drive) | `pengaturan/drive` |
| `kategoriDokumen` | kategori dokumen + pemetaan folder Drive | `pengaturan/drive` |
| `catatan` | catatan singkat & catatan Google Docs | — |
| `foto` | metadata foto kegiatan (berkas di Drive) | `pengaturan/drive.fotoFolderId` |
| `laporan` | riwayat laporan yang diekspor ke Sheets | — |
| `pengaturan` | 3 dokumen tetap: `cadangan`, `drive`, `hariLibur` | — |

### 3.2 Bentuk data per koleksi

Batas panjang divalidasi oleh `firestore.rules`, jadi perubahan tipe/ukuran field **harus**
diikuti perubahan pada berkas aturan tersebut.

**`kegiatan`**

| Field | Tipe | Ketentuan |
|---|---|---|
| `judul` | string | wajib, 1–160 |
| `tanggal` | string | wajib, `YYYY-MM-DD` (tepat 10 karakter) |
| `tanggalSelesai` | string | opsional, ≤ 10 — hari terakhir kegiatan berturutan; kosong berarti satu hari (sejak v1.8.63) |
| `status` | string | wajib, salah satu: `Rencana`, `Berjalan`, `Selesai`, `Dibatalkan`; sejak v1.8.75 disesuaikan otomatis dengan jadwal (tanggal + jam, hanya bergerak maju); `Dibatalkan` (sejak v1.8.77) adalah status akhir pilihan pengguna dan **tidak pernah** diubah oleh penyesuaian otomatis. Menambah nilai status **wajib** diikuti deploy ulang `firestore.rules`, karena kedua validator (`validKegiatan`, `validKegiatanUbah`) memeriksa daftar nilai ini |
| `catatan` | string | opsional, ≤ 5.000 |
| `waktuMulai`, `waktuSelesai` | string | opsional, ≤ 10 (`HH:MM`) |
| `lokasi` | string | opsional, ≤ 140; sejak v1.8.78 dapat diisi dari tombol saran riwayat di form, tetapi yang disimpan tetap alamat lengkap |
| `kategoriId` | string | opsional, ≤ 100 |
| `proyekId` | string | opsional, ≤ 100 — id dokumen `proyek` tempat kegiatan ini masuk timeline (sejak v2.18.0); kosong berarti tanpa proyek |
| `createdAt`, `updatedAt` | string | opsional, ≤ 50 (ISO) |
| `dihapusAt` | string/null | penanda hapus lunak (≤ 50) |

**`proyek`** (sejak v2.18.0)

| Field | Tipe | Ketentuan |
|---|---|---|
| `judul` | string | wajib, 1–160 |
| `tanggal` | string | wajib, `YYYY-MM-DD` (tepat 10 karakter) — tanggal mulai proyek |
| `tanggalSelesai` | string | opsional, ≤ 10 — target selesai; kosong atau tidak lebih awal dari `tanggal` |
| `status` | string | opsional, salah satu: `Rencana`, `Berjalan`, `Selesai`, `Dibatalkan` (bawaan `Rencana`); sejak v2.19.0 disesuaikan otomatis dengan status kegiatannya — Berjalan bila ada kegiatan berjalan/selesai, Selesai bila seluruh kegiatan aktif selesai (yang Dibatalkan tidak dihitung); hanya bergerak maju, proyek `Dibatalkan` tidak diubah, dan aturan ini mengikuti sakelar "Status Kegiatan Otomatis" di Pengaturan. Tanpa nilai status baru, sehingga tidak ada aturan yang perlu diubah |
| `catatan` | string | opsional, ≤ 5.000 |
| `createdAt`, `updatedAt`, `dihapusAt` | string/null | opsional, ≤ 50; `dihapusAt` penanda hapus lunak (proyek terhapus masuk Sampah, kegiatannya tidak ikut terhapus) |

**`kategoriKegiatan`** — `nama` (1–40), `warna` (1–30), `urutan` (number ≥ 0), `createdAt`, `updatedAt`.

**`kategoriDokumen`** — `nama`, `warna`, `urutan`, `folderId` (≤ 100, ID folder Drive),
`folderSinkron` (bool), `createdAt`, `updatedAt`.

**`dokumen`**

| Field | Tipe | Ketentuan |
|---|---|---|
| `namaTampilan` | string | wajib, 1–160 |
| `namaFile` | string | wajib, 1–255 |
| `driveFileId` | string | opsional, ≤ 100 |
| `tautan` | string | opsional, ≤ 1000 |
| `mimeType` | string | opsional, ≤ 150 |
| `ukuran` | number | opsional, ≥ 0 (byte) |
| `kategoriId`, `kegiatanId` | string | opsional, ≤ 100 |
| `proyekId` | string | opsional, ≤ 100 — id dokumen `proyek` tempat dokumen ini dikaitkan (sejak v2.19.0); kosong berarti tidak dikaitkan ke proyek. Unggah/ubah metadata **selalu menulis** kunci ini (string kosong bila kosong), jadi aturan baru wajib di-deploy lebih dulu |
| `tanggal` | string | opsional, ≤ 10 — hari kegiatan tempat lampiran ini menempel pada kegiatan berturutan; kosong berarti hari pertama (sejak v1.8.65) |
| `catatan` | string | opsional, ≤ 5.000 |
| `tanggalUnggah`, `createdAt`, `updatedAt` | string | opsional, ≤ 50 |

**`foto`** — `kegiatanId` (wajib, ≤ 100), `driveFileId` (wajib, ≤ 100), `namaFile` (wajib, ≤ 255),
`tautan` (≤ 1000), `thumbnailLink` (≤ 2000), `mimeType` (≤ 150), `ukuran` (≥ 0),
`tanggal` (≤ 10, opsional — hari tempat foto menempel pada kegiatan berturutan; kosong berarti
hari pertama, sejak v1.8.65), `catatan` (≤ 5000), `createdAt`, `updatedAt`.

**`catatan`**

| Field | Tipe | Ketentuan |
|---|---|---|
| `jenis` | string | wajib, `singkat` atau `gdoc` |
| `judul` | string | wajib, 1–160 |
| `tanggal` | string | wajib, `YYYY-MM-DD` |
| `isi` | string | opsional, ≤ 100.000 (batas yang sama dipakai aplikasi sejak v2.14.2) |
| `kategori` | string | opsional, ≤ 40 |
| `tag` | list | opsional, ≤ 20 item |
| `kegiatanId` | string | opsional, ≤ 100 |
| `disematkan` | bool | opsional |
| `templat`, `docId` | string | opsional, ≤ 50 / ≤ 100 |
| `tautan` | string | opsional, ≤ 1000 |
| `dihapusAt` | string/null | hapus lunak |
| `driveDiSampah` | bool | apakah berkas Google Docs sudah dipindah ke sampah Drive |
| `createdAt`, `updatedAt` | string | opsional, ≤ 50 |

**`laporan`** — `nama` (1–200), `jenis` (1–50), `jenisLabel` (≤ 100), `tautan` (≤ 1000),
`sheetId` (≤ 100), `rentangTanggal` (≤ 100), `tanggalDari`/`tanggalSampai` (≤ 15),
`jumlahBaris` (≥ 0), `createdAt`, `updatedAt`.

### 3.3 Dokumen di koleksi `pengaturan`

Dokumen dibuat *lazy* (baru muncul setelah fitur terkait dipakai). ID-nya tetap dan
divalidasi oleh aturan — **jangan mengganti nama ID**.

| Dokumen | Field | Keterangan |
|---|---|---|
| `pengaturan/drive` | `rootFolderId`, `uncategorizedFolderId`, `fotoFolderId` | cache ID folder Drive agar tidak mencari ulang tiap kali |
| `pengaturan/cadangan` | `intervalHari` (0–365), `terakhirEksporAt` (≤ 50) | pengingat cadangan JSON |
| `pengaturan/hariLibur` | `entri` (list ≤ 500), `disembunyikan` (list ≤ 1000), `tampilkanCutiMerah` (bool), `tampilkanHariBesar` (bool), `updatedAt` | juga disalin ke localStorage |

### 3.4 Indeks komposit (`firestore.indexes.json`)

| Koleksi | Urutan field | Dipakai untuk |
|---|---|---|
| `kegiatan` | `dihapusAt` ASC, `tanggal` ASC | daftar kegiatan aktif urut tanggal naik (jendela kalender) |
| `kegiatan` | `dihapusAt` ASC, `tanggal` DESC | daftar kegiatan terbaru (halaman + paginasi) |
| `catatan` | `dihapusAt` ASC, `updatedAt` DESC | catatan terbaru (halaman + paginasi) |
| `catatan` | `dihapusAt` ASC, `tanggal` ASC | catatan per tanggal |
| `dokumen` | `dihapusAt` ASC, `tanggalUnggah` DESC | arsip dokumen terbaru + paginasi |
| `foto` | `dihapusAt` ASC, `createdAt` DESC | galeri foto kegiatan terbaru |
| `laporan` | `dihapusAt` ASC, `createdAt` DESC | riwayat laporan terbaru |

Tujuh indeks di atas sudah cukup untuk seluruh kueri gabungan aplikasi pada v1.8.72 —
Tahap 6, Tahap 7a, Tahap 7b, Tahap 8a, dan Tahap 8b tidak menambah kueri gabungan baru: kolom
baru `tanggalSelesai` (kegiatan berturutan), `dokumen.tanggal`, dan `foto.tanggal` hanya dibaca
di sisi aplikasi dan seluruh kueri tetap menyaring kolom `tanggal` (kegiatan) atau
`tanggalUnggah`/`createdAt` (dokumen/foto), sehingga **indeks** tidak perlu ditambah dan
hosting cukup `--only hosting`.

**v2.18.1:** langganan kegiatan per proyek memakai filter `proyekId == id` + `dihapusAt == null`
(dua kesamaan), sehingga tetap tidak menambah indeks komposit — cukup `--only hosting`.

**v2.19.0:** langganan dokumen per proyek memakai filter `dokumen.proyekId == id` +
`dihapusAt == null` (dua kesamaan), jadi juga **tanpa indeks komposit**. Namun versi ini
**menambah kolom opsional `dokumen.proyekId`**, dan formulir unggah/ubah dokumen **selalu
menulis** kunci itu (string kosong bila tidak dikaitkan ke proyek). Tanpa deploy aturan baru,
setiap unggahan dan perubahan metadata dokumen akan ditolak "Akses basis data ditolak". Urutan
deploy: `node cek.mjs`, lalu `firebase deploy --only firestore:rules`, baru
`firebase deploy --only hosting`. **Sudah di-deploy 2026-12-23** dengan urutan itu
(aturan dirilis ke `cloud.firestore` lebih dulu, lalu hosting 164 berkas).

**v2.20.0:** kalender bulanan proyek memakai langganan proyek dan kegiatan per proyek yang
sudah ada, bilah pencarian menyaring di sisi klien, dan pembacaan sekali pakai kegiatan yang
dimulai sampai 400 hari lampau (agar kegiatan panjang tampil utuh di kalender) memakai indeks
`(dihapusAt, tanggal)` yang sudah ada. Tanpa kolom, aturan, maupun indeks baru — **cukup
`node cek.mjs`, lalu `firebase deploy --only hosting`** (tidak perlu `firestore:rules`).
**Sudah di-deploy 2026-12-23** dengan urutan itu (tanpa deploy aturan; hosting 165 berkas,
12 berkas baru/berubah, rilis ke https://msgkuna.web.app).

**Tetapi aturan tetap harus di-deploy.** Kolom baru wajib didaftarkan di `firestore.rules`
(daftar `hasOnly` pada fungsi validasi **buat dan ubah** koleksi terkait) dan dirilis dengan
`firebase deploy --only firestore:rules`. Pada Tahap 8a langkah ini terlewat, sehingga
seluruh penyimpanan kegiatan ditolak dengan pesan "Akses basis data ditolak. Pastikan Anda
masuk menggunakan akun pemilik resmi." — pesan itu menyesatkan, karena penyebabnya validasi
field, bukan autentikasi. Bila pesan itu muncul padahal Anda sudah masuk dengan akun yang
benar, periksa lebih dulu apakah ada kolom baru yang belum terdaftar di aturan. Tahap 8b
(v1.8.65) sudah menerapkan aturan ini: `tanggal` terdaftar di `validDokumen`/`validDokumenUbah`
dan `validFoto`/`validFotoUbah`, dan **aturan itu harus di-deploy sebelum `--only hosting`**. Pada v1.8.65
ada **dua** perintah deploy karena `firestore.rules` ikut berubah.

Bila menambah kueri gabungan baru, Firestore akan menolak dengan tautan pembuatan indeks —
salin indeks itu ke berkas ini agar ikut ter-deploy.

### 3.5 Hapus lunak & Sampah

- **Kelima koleksi** — `kegiatan`, `catatan`, `dokumen`, `foto`, `laporan` — memakai `dihapusAt`
  (ISO string). Item terhapus **tidak** ikut kueri halaman biasa karena setiap kueri daftar
  menyaring `where("dihapusAt", "==", null)` di server; halaman Sampah memakai
  `where("dihapusAt", "!=", null)`.
- Dokumen lama yang dibuat sebelum fitur ini **tidak punya** field `dihapusAt`, sehingga tidak
  cocok dengan `== null` (dan tidak muncul di Sampah). Pengaturan menyediakan tombol
  **Migrasi `dihapusAt`** untuk menambahkan field itu secara idempoten (batch maks 500) pada
  kelima koleksi. Setiap jalur pembuatan dokumen baru juga wajib menulis `dihapusAt: null`.
- Hapus lunak **tidak menyentuh Google Drive**, sehingga berhasil juga saat luring. Berkas Drive
  baru dipindahkan ke Sampah Google Drive pada **hapus permanen** (tombol per item, tombol
  Kosongkan, dan pembersihan otomatis >30 hari). Karena itu hapus permanen item berberkas
  **ditolak saat luring** agar berkas tidak menjadi yatim.
- Untuk catatan bertipe `gdoc`, penghapusan menandai `driveDiSampah` dan pemulihannya mencoba
  mengembalikan dokumen dari Sampah Drive.

### 3.6 Kuota paket Spark

| Pos | Batas |
|---|---|
| Penyimpanan | 1 GiB |
| Baca dokumen | 50.000 / hari |
| Tulis dokumen | 20.000 / hari |
| Hapus dokumen | 20.000 / hari |
| Transfer keluar | 10 GiB / bulan |

Sejak v1.8.79 aplikasi menghitung **perkiraan** operasi Firestore yang dijalankannya sendiri
(baca/tulis/hapus) di perangkat. Ini satu-satunya tampilan pemakaian di aplikasi dan **bukan
angka resmi Firebase**: baca dari cache tidak dihitung, kegagalan tulis yang sudah tercatat
tidak dikoreksi, dan angka resmi tetap harus diperiksa di Firebase Console.

Kuota harian dihitung mengikuti zona waktu Pasifik, bukan tengah malam WIB.

---

## 4. Aturan keamanan Firestore (`firestore.rules`)

Inti aturan:

```
function isOwner() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && request.auth.token.email == "<EMAIL_PEMILIK>"
    && (pemilikUid() == "ISI_UID_PEMILIK" || pemilikUid() == "" || request.auth.uid == pemilikUid());
}
```

- **Lapis 1 — email** dari token Firebase (`email_verified` wajib `true`).
- **Lapis 2 — UID** dari fungsi `pemilikUid()`. Saat ini berisi UID asli
  `BL9TbJXXSTSLIedPBMXPgNWohLM2`. Jika diisi string penanda `ISI_UID_PEMILIK` (atau kosong),
  pemeriksaan UID dilewati dan hanya email yang berlaku.
- Semua koleksi: `read/create/update/delete` hanya untuk pemilik; sisanya ditolak.
  `match /{document=**} { allow read, write: if false; }` menutup akses lain.
- `create` memvalidasi **seluruh** dokumen; `update` hanya memvalidasi field yang berubah
  (aman untuk data lama).
- Nilai `status` kegiatan dibatasi pada `Rencana`, `Berjalan`, `Selesai`, `Dibatalkan` di
  **kedua** validator. Penambahan status baru yang hanya di sisi aplikasi akan ditolak dengan
  `permission-denied` sampai aturan ini ikut di-deploy (`firebase deploy --only firestore:rules`).

Praktik baik: jangan sengaja mengosongkan `pemilikUid()` untuk jangka panjang — pemeriksaan UID
mencegah akses bila email saja dicuri/dipalsukan.

---

## 5. Pengaturan Firebase

### 5.1 Proyek

| Item | Nilai |
|---|---|
| Project ID | `msgkuna-app-85dfb` |
| Project number | `641787111254` |
| Paket | Spark (gratis) |
| Auth domain | `msgkuna-app-85dfb.firebaseapp.com` |
| Hosting site | `msgkuna` → `msgkuna.web.app` |

`firebase.json` mendefinisikan target hosting `utama` dengan folder `public`, dan `.firebaserc`
memetakan target itu ke site `msgkuna`.

### 5.2 Konfigurasi web SDK (`public/js/config/firebase.js`)

```js
export const firebaseConfig = {
  apiKey: "AIzaSyBtYgsCoZk5F1HpBHKCIuHIl0XIAQgcqqU",
  authDomain: "msgkuna-app-85dfb.firebaseapp.com",
  projectId: "msgkuna-app-85dfb",
  storageBucket: "msgkuna-app-85dfb.appspot.com",
  messagingSenderId: "641787111254",
  appId: "1:641787111254:web:20e40d4bc939bc118298f7",
};
export const GOOGLE_CLIENT_ID = "641787111254-r1d0co4oi0i6padlerb7nsb15uhemacj.apps.googleusercontent.com";
```

Nilai ini diambil dari **Firebase Console → Project settings → General → Your apps → Web app**.
`apiKey` Firebase boleh tampil di sisi klien (bukan rahasia); keamanan sebenarnya ada pada
`firestore.rules` dan pembatasan HTTP referrer pada API key.

SDK dimuat dari CDN gstatic v11.4.0 (dinamis, tanpa bundler): App/Auth lewat
`services/firestoreService.js`, dan plambing Firestore (collection/query/onSnapshot dan
sejenisnya) hanya lewat `services/firestoreRepository.js` — modul fitur tidak pernah
menyentuh SDK secara langsung.

### 5.3 Authentication

- Provider aktif: **Google**.
- Mode: satu pengguna. Aplikasi menolak email selain `AUTHORIZED_EMAIL` (di
  `config/constants.js`), lalu mengeluarkan sesi dan mencabut token Drive.
- **Authorized domains** (Authentication → Settings → Authorized domains) harus memuat:
  `msgkuna.web.app`, `msgkuna-app-85dfb.firebaseapp.com` (otomatis), dan domain kustom bila ada.
- Provider Google memakai OAuth Client ID milik proyek ini. `GOOGLE_CLIENT_ID` pada
  `config/firebase.js` sebaiknya menunjuk Client ID Web yang **sama** dengan yang dipakai
  provider tersebut, agar berkas Drive lama (`drive.file`) tetap dapat diakses.

### 5.4 Hosting & header keamanan

`firebase.json` memasang untuk semua path:

| Header | Nilai | Alasan |
|---|---|---|
| `Cache-Control` | `no-cache` | agar perubahan SW/JS langsung berlaku |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` | popup login Google |
| `Content-Security-Policy` | lihat berkas | membatasi skrip/gaya/gambar/koneksi ke domain yang dikenal |

Bila aplikasi menambah domain baru untuk gambar atau API, `connect-src` / `img-src` pada CSP
harus diperbarui — jika tidak, permintaan diblokir peramban tanpa pesan yang jelas.

Sejak v1.8.77 pratinjau dokumen memakai iframe Google Drive, sehingga `frame-src` memuat
`https://drive.google.com`. Tanpa entri itu, jendela pratinjau hanya menampilkan kotak kosong.

### 5.5 Perintah deploy

```bash
# semuanya: hosting + rules + indexes
firebase deploy

# hanya hosting (site target "utama")
firebase deploy --only hosting:utama

# hanya aturan / indeks
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
```

Sebelum deploy setelah mengubah JS: naikkan `VERSION` di `public/sw.js` **dan**
`VERSI_CADANGAN_SW` di `public/js/config/constants.js` ke nilai yang sama, lalu daftarkan
berkas JS baru di `APP_SHELL`.

Bila satu rilis mengubah aturan **dan** JS sekaligus (contoh v1.8.77: status `Dibatalkan`),
deploy `firestore:rules` **lebih dulu**, baru hosting. Bila hosting lebih dulu, pengguna yang
peramban-nya sudah memuat JS baru akan gagal menyimpan sampai aturan menyusul.

---

## 6. Pengaturan Google Cloud Console

Proyek Cloud yang dipakai sama dengan proyek Firebase: `msgkuna-app-85dfb`
(menu **Google Cloud Console → APIs & Services**).

### 6.1 API yang harus aktif

| API | Dipakai untuk | Wajib? |
|---|---|---|
| Google Drive API | semua operasi berkas & folder | ya |
| Google Sheets API | pembuatan laporan | ya (hanya saat membuat laporan) |
| Identity Toolkit / Firebase Auth | login (aktif otomatis oleh Firebase) | ya |
| Cloud Firestore API | database (aktif otomatis) | ya |

Google Docs tidak butuh API terpisah: dokumen dibuat lewat Drive API dengan
`mimeType = application/vnd.google-apps.document`.

### 6.2 OAuth Client (GIS Token Client)

- Jenis: **Web application**.
- Client ID: `641787111254-r1d0co4oi0i6padlerb7nsb15uhemacj.apps.googleusercontent.com`
- **Authorized JavaScript origins** harus memuat:
  - `https://msgkuna.web.app`
  - `https://msgkuna-app-85dfb.firebaseapp.com`
  - `http://localhost` (bila menguji lokal)
- Scope yang diminta aplikasi: `https://www.googleapis.com/auth/drive.file`
  - Ini juga token yang dipakai untuk Google Sheets, karena `drive.file` mengizinkan aplikasi
    membuat serta mengubah berkas yang **dibuatnya sendiri**.
- Client ID ini sebaiknya **tidak diganti** saat serah terima — lihat bagian 9.

### 6.3 OAuth consent screen

- Tipe pengguna: **External** (kecuali memakai Google Workspace internal).
- Status *Testing*: hanya akun yang terdaftar di **Test users** yang dapat memberi izin.
  Tambahkan akun pemilik baru di sini bila status masih *Testing*.
- Status *In production* dengan scope `drive.file` termasuk kategori sensitif/terbatas; Google
  dapat meminta verifikasi bila aplikasi dipakai publik. Untuk pemakaian pribadi, status
  *Testing* + akun pemilik sebagai test user sudah mencukupi (token tetap berlaku, hanya perlu
  memberi izin ulang setiap 7 hari pada beberapa kondisi).

### 6.4 API key

- API key Firebase dibatasi lewat **Google Cloud Console → APIs & Services → Credentials →
  API key → Application restrictions**: pilih *HTTP referrers* dan daftarkan
  `msgkuna.web.app/*` serta `msgkuna-app-85dfb.firebaseapp.com/*`.
- Batasi juga *API restrictions* ke API yang benar-benar dipakai (Identity Toolkit, Firestore,
  Drive, Sheets).

---

## 7. Penyimpanan di luar Firestore

### 7.1 Google Drive (milik akun pemilik)

```
Agenda-Arsip/                     folder induk (NAMA_FOLDER_INDUK)
  Tanpa Kategori/                 berkas tanpa kategori
  Foto Kegiatan/                  semua foto kegiatan
  Cadangan/                       berkas cadangan JSON (maks 12; terlama ke Sampah Drive)
  <Nama Kategori Dokumen>/        satu subfolder per kategori dokumen
```

- ID folder induk, "Tanpa Kategori", dan "Foto Kegiatan" di-cache di `pengaturan/drive`.
- Folder **`Cadangan`** (sejak v1.8.76) dibuat otomatis saat tombol **Cadangkan ke Drive**
  pertama kali dipakai dan dicari berdasarkan nama setiap kali dibutuhkan; ID-nya sengaja
  **tidak** disimpan di `pengaturan/drive` agar daftar putih `hasOnly` di `firestore.rules`
  tidak perlu diubah. Berkas terlama **dipindahkan ke Sampah Google Drive** (bukan dihapus
  permanen), sehingga masih dapat dipulihkan dari Drive bila diperlukan.
- Berkas cadangan hanya dibuat saat tombol ditekan (tidak ada jadwal otomatis); pemulihan
  selalu lewat pratinjau impor yang sudah ada, jadi data tidak tertimpa tanpa konfirmasi.
- Berkas diunggah dengan `unggahBerkasKeDrive` (multipart ≤ 5 MB, resumable di atasnya).
- Sejak v1.8.77 foto **dikompresi di peramban** sebelum diunggah (`modules/foto/kompresi.js`):
  sisi terpanjang maksimal 1600 px, kualitas JPEG 0,82, orientasi EXIF dipertahankan. Foto yang
  sudah kecil (≤ 350 KB dan ≤ 1600 px) atau yang hasilnya tidak lebih kecil dikirim apa adanya.
  Hasil kompresi dilaporkan pada toast bila ukurannya turun; berkas asli di perangkat tidak
  diubah. Kompresi hanya berjalan di peramban — tidak ada server yang memproses gambar.
- Tombol **Ambil Foto Langsung** membuka kamera (atribut `capture="environment"`) pada perangkat
  yang mendukungnya dan langsung mengunggah hasilnya ke kegiatan terpilih. Pemilih galeri biasa
  sengaja **tidak** memakai `capture` agar pemilihan banyak foto dari galeri tetap tersedia.
- Menghapus dokumen/foto = memindahkan berkas Drive ke sampah + menghapus dokumen Firestore.
- Thumbnail foto diambil dari `thumbnailLink`, dengan cadangan `alt=media` (maks 15 MB).
- Pratinjau dokumen (sejak v1.8.77) memuat `https://drive.google.com/file/d/<driveFileId>/preview`
  di dalam iframe. Gambar pratinjau diambil langsung oleh Google memakai sesi peramban pemilik,
  jadi aplikasi tidak perlu mengunduh berkasnya sendiri; dokumen tanpa `driveFileId` (misalnya
  hanya tautan luar) menampilkan pesan dan tombol "Buka di Drive".
- Pratinjau foto (sejak v2.13.0) memakai iframe dan CSP yang sama dengan pratinjau dokumen,
  hanya `driveFileId`-nya yang berbeda; foto rahasia tidak memperlihatkan tombol pratinjau
  selama sesi rahasia terkunci, sehingga isinya tidak dapat dibuka lewat jalur ini.

### 7.2 Penyimpanan peramban (per perangkat, tidak tersinkron)

| Kunci | Media | Isi |
|---|---|---|
| `agenda_arsip_tema` | localStorage | skema warna |
| `agenda_arsip_sidebar` | localStorage | status sidebar (terbuka/terlipat) |
| `agenda_arsip_dashboard_hari_ini` | localStorage | preferensi tampilan dashboard |
| `agenda_arsip_update_ditunda` | localStorage | penundaan pembaruan service worker |
| `agenda_arsip_cadangan_*` | localStorage | pengingat cadangan |
| `agenda_arsip_hari_libur` | localStorage | salinan pengaturan hari libur |
| `agenda_arsip_tab_pengaturan` | localStorage | tab Pengaturan terakhir yang dibuka (v2.13.2) |
| `agenda_arsip_drive_token*` | sessionStorage | **warisan lama**, dibersihkan saat startup; token Drive kini hanya di memori |

Token akses Google **tidak pernah** disimpan ke Firestore maupun localStorage permanen.

---

## 8. Titik hardcode identitas (lokasi yang harus diubah bila pemilik diganti)

| Berkas | Isi yang perlu diubah |
|---|---|
| `public/js/config/firebase.js` | `firebaseConfig.*`, `GOOGLE_CLIENT_ID` |
| `public/js/config/constants.js` | `AUTHORIZED_EMAIL` |
| `firestore.rules` | email pada `isOwner()`, nilai `pemilikUid()` |
| `.firebaserc` | `projects.default`, `projects`/`targets` (project ID & site hosting) |
| `firebase.json` | `hosting.target` (bila nama target berubah), CSP bila domain baru |
| `public/index.html` | `og:url`, `og:image`, `twitter:image`, teks `#authorized-owner-email`, judul/deskripsi; **atribut `data-kunci-tema`/`data-kunci-sidebar`/`data-kunci-kosmos` pada `<html>`** (sumber tunggal kunci localStorage — lihat catatan di bawah) |
| `public/js/modules/pengaturan/view.js` | teks `msgkuna.web.app` pada kartu "Teknologi yang Digunakan" |
| `public/manifest.webmanifest` | nama, deskripsi, ikon (bila rebranding) |
| `public/js/boot-tema.js` | warna `theme-color` (`#0f172a` gelap / `#0B5FA5` terang) dan kunci localStorage cadangan — **kunci sebenarnya ada di atribut `<html>` pada index.html**; ubah keduanya bersamaan dengan `public/js/tema.js`, `public/manifest.webmanifest`, dan meta `theme-color` di index.html |

Cara cepat menemukan semuanya:

```bash
grep -rn "msgkuna\|641787111254\|msgkuna.app@gmail.com\|BL9TbJXX" public firestore.rules .firebaserc firebase.json
```

---

## 9. Panduan bila pemilik ingin diganti

> Ringkasan operasional untuk memakai aplikasi dengan akun Google lain — termasuk serah terima,
> salinan terpisah, dua akun berbagi data, dan batasan berkas Drive — ada di
> `PANDUAN-AKUN-LAIN.md`. Bagian di bawah adalah acuan teknis lengkapnya.

Ada dua skenario. **Skenario A hampir selalu lebih baik**: data, folder Drive, dan riwayat
laporan tetap utuh, serta berkas Drive yang sudah diizinkan aplikasi tidak perlu diunggah ulang.

### 9.1 Skenario A — serah terima proyek ke akun Google lain (disarankan)

#### Langkah 0 — persiapan (dilakukan pemilik lama)

1. **Cadangkan data**: Pengaturan → *Ekspor JSON seluruh data*. Simpan berkas di luar Drive
   yang akan dialihkan.
2. **Catat ID penting**: project ID, OAuth Client ID, UID pemilik baru (lihat langkah 2),
   nama site hosting.
3. Pastikan pemilik lama masih bisa masuk (diperlukan untuk langkah IAM & Drive).

#### Langkah 1 — beri akses proyek kepada pemilik baru

Pilih salah satu:

- **A1 — tambah sebagai anggota (paling sederhana).** Google Cloud Console →
  **IAM & Admin → IAM → Grant access**: tambahkan email pemilik baru dengan peran
  `Firebase Admin` (atau `Editor`). Pemilik baru dapat mengakses Firebase Console,
  Firestore, Auth, Hosting, dan Cloud Console tanpa memindahkan kepemilikan.
- **A2 — pindahkan kepemilikan proyek.** Google Cloud Console → **IAM & Admin → Manage
  resources** → pilih proyek → **Change owner** ke akun baru. Akun baru harus lebih dulu
  menjadi *Editor* pada proyek, dan kepemilikan hanya bisa dipindah ke akun dalam organisasi
  yang sama. Tanpa organisasi, gunakan A1.

Setelah itu **pemilik lama sebaiknya mencabut perannya sendiri** agar benar-benar lepas kendali.

#### Langkah 2 — daftarkan akun pemilik baru di Firebase Authentication

1. Pemilik baru membuka aplikasi sekali dan mencoba masuk. Login akan **ditolak** — itu wajar;
   tujuannya agar akunnya tercatat.
   Lebih rapi: Firebase Console → **Authentication → Users → Add user** (atau minta pemilik
   baru login lewat halaman login aplikasi sebelum aturan diubah).
2. Salin **UID** akun tersebut dari daftar *Users*.

#### Langkah 3 — ubah email & UID pemilik

1. `public/js/config/constants.js`:
   ```js
   export const AUTHORIZED_EMAIL = "email-baru@gmail.com";
   ```
2. `firestore.rules`, fungsi `pemilikUid()`:
   ```
   return "<UID_PEMILIK_BARU>";
   ```
   dan fungsi `isOwner()`: ganti literal email menjadi email baru.
3. Deploy aturan lebih dulu, baru hosting:
   ```bash
   firebase deploy --only firestore:rules
   firebase deploy --only hosting:utama
   ```

> Penting: bila aturan di-deploy lebih dulu, pemilik lama langsung kehilangan akses — itu
> memang tujuannya. Bila hosting lebih dulu, pemilik baru belum bisa masuk. Urutan yang
> disarankan: aturan, lalu hosting, lalu uji login dari peramban mode privat.

#### Langkah 4 — alihkan berkas Google Drive

- Pindahkan folder **`Agenda-Arsip`** ke Drive pemilik baru. Dua cara:
  - **Pemilik baru mengunduh lalu mengunggah ulang** folder tersebut (paling aman untuk
    kepemilikan penuh), atau
  - **Pemilik lama berbagi folder** dengan pemilik baru, lalu pemilik baru memilih
    *Move to my Drive*. Folder hasil "move" tetap dimiliki pemilik lama kecuali disalin —
    untuk kepemilikan yang bersih, salin.
- Setelah folder berpindah, **hapus cache ID folder** agar aplikasi mencari ulang:
  buka Firebase Console → Firestore → koleksi `pengaturan` → dokumen `drive` → hapus dokumen
  itu (atau kosongkan ketiga field-nya). Aplikasi akan mencari/membuat folder
  `Agenda-Arsip` milik akun baru pada pemakaian berikutnya.
- ID folder pada `kategoriDokumen.folderId` juga menunjuk folder lama. Jalankan
  **Pengaturan → Sinkronkan semua folder kategori** setelah login sebagai pemilik baru;
  tombol ini akan membuat ulang subfolder yang hilang dan memperbarui `folderId`.
- **Berkas yang disalin ke Drive pemilik baru memperoleh ID baru**, sedangkan Firestore masih
  menyimpan `driveFileId` lama, dan izin `drive.file` melekat pada akun + Client ID. Praktisnya
  pratinjau/unduh/hapus berkas lama dapat gagal (`403`) setelah akun berganti. Rincian pilihan
  penanganannya ada di `PANDUAN-AKUN-LAIN.md` §3.5.

#### Langkah 5 — OAuth consent screen

- Bila status masih *Testing*: tambahkan email pemilik baru ke **Test users**
  (Google Cloud Console → APIs & Services → OAuth consent screen).
- **Jangan mengganti OAuth Client ID** bila tidak perlu. `drive.file` memberi izin per aplikasi:
  Client ID baru = identitas aplikasi baru, sehingga berkas yang dulu diizinkan aplikasi lama
  **tidak** otomatis terlihat oleh aplikasi baru. Mempertahankan Client ID menghindari pemilik
  baru harus memilih ulang setiap berkas.

#### Langkah 6 — batasi ulang API key & authorized domain

- Credentials → API key → HTTP referrers: pastikan hanya domain yang masih dipakai.
- Authentication → Settings → Authorized domains: tambahkan domain baru bila ada.
- Bila domain berubah, perbarui juga CSP di `firebase.json` (`connect-src`, `img-src`) dan
  `og:url`/ikon di `index.html`, lalu deploy.

#### Langkah 7 — bersihkan jejak pemilik lama

1. Firebase Console → Authentication: hapus akun pemilik lama (opsional; bila dihapus,
   `pengaturan/*` tetap utuh).
2. Google Cloud Console → IAM: cabut peran pemilik lama.
3. Akun pemilik lama: cabut akses aplikasi di
   `https://myaccount.google.com/permissions` (menghapus izin `drive.file` aplikasi).
4. Ganti kata sandi akun lama bila ada keraguan.

#### Langkah 8 — uji terima

- [ ] Login dengan akun baru berhasil; akun lain ditolak.
- [ ] Daftar kegiatan, catatan, dokumen, foto tampil lengkap.
- [ ] Unggah satu dokumen → berkas muncul di folder `Agenda-Arsip/<Kategori>` milik akun baru.
- [ ] Unggah satu foto kegiatan → muncul di `Agenda-Arsip/Foto Kegiatan`.
- [ ] Buat satu laporan → Google Sheets berhasil dibuat.
- [ ] Ekspor JSON berhasil; impor JSON ke data uji berhasil.
- [ ] Pengaturan → **Cadangkan ke Drive** berhasil dan berkasnya muncul di
      `Agenda-Arsip/Cadangan`; **Pulihkan** dari daftar itu mengisi pratinjau impor.
- [ ] Pemilih **Arsip Tahun** pada halaman Kegiatan memuat kegiatan tahun lalu dan
      tombol Kembali ke tampilan aktif mengembalikan tampilan semula.
- [ ] Pratinjau dokumen: tombol ikon mata pada satu dokumen ber-`driveFileId` membuka modal
      berisi halaman Drive; tombol "Buka di Drive" membuka tab baru; Escape dan klik latar menutup.
- [ ] Foto: **Ambil Foto Langsung** membuka kamera (di ponsel) dan hasilnya masuk ke kegiatan;
      unggahan foto besar (misalnya > 1 MB) menampilkan ukuran sebelum/sesudah pada toast dan
      berkas di Drive menjadi lebih kecil dari aslinya.
- [ ] Tautan lokasi: teks lokasi pada kartu Kegiatan/Jadwal dan pada dialog Rincian membuka
      Google Maps di tab baru untuk lokasi yang sama.
- [ ] Saran lokasi: setelah beberapa kegiatan memakai alamat kantor, form Tambah/Ubah Kegiatan
      menampilkan tombol **Sering dipakai** di bawah kolom Lokasi; satu klik mengisi kolom
      dengan alamat lengkap dan tautan peta membuka alamat itu. Saran tidak muncul bila belum
      ada kegiatan berlokasi atau bila kolom sudah berisi lokasi tersebut.
- [ ] Status **Dibatalkan**: dapat dipilih saat membuat/mengubah kegiatan, muncul di filter,
      badge-nya bercoret, dan status otomatis tidak mengubahnya (tunggu pemeriksaan status).
      **Prasyarat:** `firestore.rules` sudah di-deploy; tanpa itu penyimpanan ditolak.
- [ ] Keluar otomatis: diamkan aplikasi 28 menit → muncul toast peringatan dengan tombol
      "Tetap masuk"; biarkan 2 menit lagi tanpa menyentuh apa pun → sesi berakhir dan layar
      login muncul. Membuka modal menunda keluar.
- [ ] Hapus satu item dari tiap jenis (kegiatan, catatan, dokumen, foto, laporan) → semuanya
      muncul di Sampah, dapat dipulihkan, dan hapus permanen satu dokumen berberkas
      memindahkan berkasnya ke Sampah Google Drive.
- [ ] Kelola Kategori (kegiatan & dokumen): tambah, ubah warna, geser urutan, dan penghitung
      pemakai menolak penghapusan kategori yang masih dipakai.
- [ ] Kapasitas Drive menampilkan angka akun baru.
- [ ] Service worker memperbarui aplikasi (versi di Pengaturan = `VERSION` terbaru).

### 9.2 Skenario B — pindah ke proyek Firebase baru

Dipakai bila pemilik baru ingin proyek terpisah sepenuhnya. **Data tidak ikut otomatis** dan
berkas Drive harus diunggah ulang / disalin.

1. Buat proyek Firebase baru (paket Spark).
2. Aktifkan **Firestore** (mode produksi), **Authentication → Google**.
3. Tambahkan aplikasi **Web** → salin `firebaseConfig`.
4. Buat **OAuth Client ID** baru (Web application) di Cloud Console proyek baru; aktifkan
   **Google Drive API** dan **Google Sheets API**.
5. Unggah berkas konfigurasi:
   - `firebase target:apply hosting utama <nama-site>` lalu sesuaikan `.firebaserc`.
   - `public/js/config/firebase.js` → `firebaseConfig` + `GOOGLE_CLIENT_ID` baru.
   - `public/js/config/constants.js` → `AUTHORIZED_EMAIL`.
6. `firestore.rules` → email & UID pemilik baru; deploy aturan.
7. `firebase deploy` (hosting + rules + indexes).
8. Impor data: Pengaturan → *Impor JSON* dari berkas ekspor langkah 9.1-0.
9. Unggah ulang berkas Drive (atau salin folder) → lalu **Sinkronkan semua folder kategori**.
10. Perbarui `index.html` (`og:url`, `og:image`), teks `msgkuna.web.app` di
    `modules/pengaturan/view.js`, dan `manifest.webmanifest` bila nama/domain berubah.

### 9.3 Skenario C — hanya ganti email pemilik, akun Google tetap

Bila akun Google-nya sama dan hanya alamat email yang berubah (mis. ganti nama akun):

1. Ubah email di `config/constants.js` dan `firestore.rules` (`isOwner()`).
2. Deploy `firestore:rules` lalu hosting.
3. UID biasanya **tidak berubah** pada akun Google — tetapi verifikasi dulu di
   Authentication → Users; bila berubah, perbarui `pemilikUid()` juga.

---

## 10. Rutinitas pemeliharaan

| Kapan | Tindakan |
|---|---|
| Setiap mengubah JS/CSS | naikkan `VERSION` (`sw.js`) + `VERSI_CADANGAN_SW` (`constants.js`); daftarkan berkas baru di `APP_SHELL` |
| Setiap mengubah field Firestore | tambahkan field ke daftar `hasOnly` di `firestore.rules` (fungsi validasi **buat dan ubah**), perbarui `state.js` modul terkait, **dan** periksa jalur ekspor/impor cadangan di `pengaturan/controller.js`; deploy `--only firestore:rules` (tidak ikut `--only hosting`) |
| Setiap menambah kueri gabungan | tambahkan indeks di `firestore.indexes.json`; deploy indeks |
| Setiap deploy | `firebase deploy` (hosting + rules + indexes) |
| Berkala | ekspor JSON cadangan; periksa Firebase Console → Firestore → Usage untuk kuota |
| Sebelum serah terima | ikuti checklist 9.1 langkah 8 |

### Kesalahan umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Missing or insufficient permissions` | email/UID di aturan tidak cocok, atau aturan belum di-deploy | periksa `firestore.rules`, deploy ulang |
| "Akses basis data ditolak…" padahal sudah masuk dengan akun pemilik | **bukan** masalah login: ada field baru yang belum terdaftar di daftar `hasOnly` `firestore.rules`, sehingga validasi tulis gagal | tambahkan field itu di fungsi validasi buat **dan** ubah, lalu `firebase deploy --only firestore:rules` |
| Kegiatan dengan status **Dibatalkan** gagal disimpan | aturan Firestore lama belum memuat nilai status itu (v1.8.77) | `firebase deploy --only firestore:rules`, lalu muat ulang aplikasi |
| Jendela pratinjau dokumen kosong | header CSP lama tanpa `frame-src https://drive.google.com`, atau dokumen tidak punya `driveFileId` | deploy hosting agar header baru berlaku; dokumen tanpa `driveFileId` memang hanya bisa dibuka lewat tautannya |
| Jendela pratinjau foto kosong | aturan dan penyebabnya sama dengan pratinjau dokumen; foto mungkin ditandai rahasia sehingga thumbnail diganti gembok | pastikan header CSP terbaru sudah ter-deploy, masuk dengan akun Google pemilik, dan buka sandi rahasia bila foto ditandai rahasia |
| Tombol Dikte tidak muncul pada formulir catatan | peramban tidak mendukung Web Speech API (mis. Firefox) atau halaman masih memakai cache lama | pakai Chrome/Edge/Android Chrome, muat ulang setelah versi service worker menjadi v2.14.0 atau lebih baru |
| Dikte berhenti dengan pesan izin mikrofon | izin mikrofon ditolak atau belum diberikan | izinkan mikrofon untuk https://msgkuna.web.app di pengaturan situs peramban, lalu tekan Dikte lagi |
| Isi catatan tidak bisa diketik lebih dari 100.000 karakter | batas aplikasi sekaligus batas aturan Firestore (`isi` ≤ 100.000) | pecah catatan menjadi beberapa catatan, atau simpan teks sangat panjang sebagai dokumen Google Docs |
| Dialog Catatan Singkat terasa terlalu tinggi di layar sempit | formulir memakai editor layar penuh (tinggi hingga 95% layar) | memang disengaja agar ruang menulis luas; tombol Batal/Simpan tetap menempel di bawah formulir |
| Tombol **Ambil Foto Langsung** membuka pemilih berkas, bukan kamera | perangkat/peramban tidak mendukung atribut `capture` (umumnya komputer) | perilaku wajar; pilih berkas gambar dari dialog yang muncul |
| Aplikasi memuat versi lama | `VERSION` tidak dinaikkan | naikkan versi SW, muat ulang; bila tetap, hapus cache situs |
| Berkas Drive "hilang" setelah ganti Client ID | izin `drive.file` terikat pada aplikasi (Client ID) | gunakan Client ID lama, atau pilih ulang berkas |
| Unggah gagal 403 `storageQuota` | Drive penuh | kosongkan sampah Drive / tambah kapasitas |
| Laporan gagal dibuat | Google Sheets API belum aktif / kuota | aktifkan API, cek kuota Sheets |
| Login ditolak padahal email benar | `email_verified` belum `true`, atau UID di `pemilikUid()` salah | verifikasi email Google; periksa UID di Authentication → Users |
| Popup login diblokir | COOP/CSP atau pemblokir popup | pastikan header `firebase.json` utuh, izinkan popup |
| Warna tampilan polos, gelap, atau teks sulit dibaca setelah pembaruan | peramban terlalu tua untuk `light-dark()` (CSS Color 5) | perbarui Chrome/Edge/Firefox/Safari ke versi 2024 atau lebih baru |
