# STRUKTUR.md - Agenda & Arsip

> Berkas acuan untuk Project Claude. Perbarui setiap selesai satu tahap refactoring,
> lalu hapus versi lama di Project dan unggah versi baru.

Terakhir diperbarui: 2026-12-23

> Isi berkas ini: aturan arsitektur, struktur folder, daftar berkas, dan pelajaran wajib.
> Riwayat perubahan ada di `CHANGELOG.md`; usulan yang belum dikerjakan ada di `RENCANA.md`.

## 1. Ringkasan aplikasi
- Nama: Agenda & Arsip
- Fungsi: kegiatan/jadwal, proyek (kelompok 1+ kegiatan dengan timeline), dokumen (Google Drive), catatan (Google Docs), laporan, kategori, dashboard
- Teknologi: HTML/JS murni (tanpa bundler), Firebase Hosting + Firestore, Google Identity Services, Drive API, Calendar API, PWA (service worker)
- Pengguna: pribadi (satu akun Google)
- Domain: msgkuna.web.app

## 2. Aturan arsitektur (wajib dipatuhi)

### 2a. Kebijakan versi semantic versioning (mulai 2026-12-12, v2.0.0)
Sejak v2.0.0 penomoran aplikasi memakai **Semantic Versioning** `vMAJOR.MINOR.PATCH` (sebelumnya pola `v1.8.x`):
- **MAJOR** — perubahan besar: skema Firestore baru, penghapusan/penulisan ulang fitur, perubahan bentuk data yang tak kompatibel.
- **MINOR** — fitur baru yang kompatibel ke belakang (kolom opsional, modul baru).
- **PATCH** — perbaikan cacat tanpa fitur baru.
Kebijakan ini diterapkan bersama aturan "versi SW wajib naik" yang sudah berlaku: setiap tahap yang mengubah `sw.js` naik minimal PATCH. Versi di `sw.js` dan `VERSI_CADANGAN_SW` di `config/constants.js` wajib tetap sama.

1. Perilaku aplikasi tidak boleh berubah selama refactor.
2. Arah dependensi satu arah: `views -> services -> config`.
3. Hanya `services/` yang boleh memanggil Firebase, Drive, atau Calendar.
4. `config/` tidak boleh mengimpor modul lain.
5. Satu berkas satu tanggung jawab (maks. +-250 baris, fungsi maks. +-40 baris).
6. Tidak menambah variabel global baru.
7. Entry point tunggal: `js/main.js` (Tahap 5: rename dari app.js; boot sinkron: `js/boot-tema.js` di `<head>`).

## 3. Struktur folder

### Kondisi saat ini (hasil audit 2026-11-21)
```
public/
  index.html            (2.944 baris — semua section+modal dalam satu berkas)
  manifest.webmanifest
  sw.js                 (339 baris)
  css/
    style.css           (7.432 baris)
  icons/                (7 berkas ikon)
  js/
    main.js             (entry point/orkestrator; Tahap 5: rename dari app.js; dashboard SUDAH dipindah)
    boot-tema.js        (skrip klasik sinkron <head>, anti-FOUC: tema + status sidebar + latar kosmis; kunci localStorage dari atribut data-kunci-* pada <html>, BUKAN duplikat literal)
    modules/
      dashboard/        (Tahap 3a: state.js, view.js, controller.js, index.js)
      pengaturan/       (Tahap 3b+3b-2, Tahap 6e: libur.js, cadangan.js, pemeriksa-kesehatan.js (v1.8.79 — pemindaian data + perbaikan aman), state.js — pintu re-export, view.js, controller.js, index.js; jembatan pengaturan.js SUDAH DIHAPUS; v1.8.76: cadangan JSON ke Google Drive — unggah, daftar, pangkas 12 berkas, pulihkan; logika Drive-nya di services/driveService.js, tanpa berkas baru; v2.10.0: kartu "Batas Item Rahasia" — penanda rahasia hanya menyamarkan tampilan, isi tetap polos di Firestore/Drive/cadangan; v2.13.1: dua belas kartu dikelompokkan menjadi empat bagian; v2.13.2: keempat bagian tampil sebagai tab (`.settings-tabs`/`.settings-tablist`/`.settings-tabpanel`) dengan `terapkanTabPengaturan()` di view.js, tab terakhir diingat di localStorage, plus satu baris ringkasan per panel dari `perbaruiRingkasanKelompok()`)
      dokumen/          (Tahap 3d+3d-2, Tahap 6c: inti.js, kueri.js, langganan.js, state.js — pintu re-export, format.js, view.js, controller.js, index.js, kegiatan-view.js — blok dokumen terkait di kartu kegiatan; folder.js — penyiapan folder kategori bersama; unggah-kegiatan.js — unggah dokumen dari form kegiatan; v1.8.77: pratinjau dokumen di dalam aplikasi — modal iframe Drive `/preview` diatur di view.js + controller.js; jembatan dokumen.js SUDAH DIHAPUS; v2.17.0: baris dokumen hanya punya satu menu titik-tiga `.doc-kebab-wrap`/`.doc-kebab-popover` untuk semua lebar (empat tombol ikon desktop `.doc-desktop-actions` dicabut); controller memanggil `aturArahPopover` dari `shared/menu-aksi.js` saat menu dibuka; v2.19.0: `proyek-view.js` — blok dokumen di kartu proyek (`htmlDokumenProyek`, tombol `unggah-dokumen-proyek`, memakai kelas tombol yang sama dengan blok dokumen kegiatan); `proyekId` pada `petakanDokumen` + peta ketiga `petaDokumenProyek` (inti.js) + langganan dokumen per proyek (`sinkronkanLanggananDokumenProyek`/`lepasLanggananDokumenProyek` di langganan.js, filter `proyekId == id && dihapusAt == null`); dropdown "Proyek Terkait" (`perbaruiDropdownProyekTerkait` di view.js) pada modal unggah/ubah; nama proyek tampil di daftar Dokumen — lihat `dokumen-proyek` di CHANGELOG)
      kegiatan/         (Tahap 3e+3e-2, Tahap 6a; v1.8.75: inti.js, kueri.js, langganan.js, otomatis.js — status otomatis terhadap jadwal; v1.8.76: muatArsipTahun di kueri.js + lupakanKegiatanTambahan di inti.js untuk Arsip Tahun; state.js — pintu re-export, format.js, view.js, controller.js, index.js; jembatan kegiatan.js SUDAH DIHAPUS; v1.8.78: saran lokasi dari riwayat di form (controller.js, tanpa berkas baru); v2.9.2: combobox lokasi kustom menggantikan `<datalist>`; v2.8.3: kartu.js — satu-satunya perender kartu kegiatan; v2.9.0: preferensi-otomatis.js — sakelar status otomatis per perangkat; v2.18.0: `proyekId` opsional pada kegiatan (inti.js) + isian Proyek di form dan label proyek di kartu/dialog rincian; v2.18.1: peta keempat `petaKegiatanProyek` di inti.js + langganan per proyek (`sinkronkanLanggananKegiatanProyek`/`lepasLanggananKegiatanProyek` di langganan.js) agar timeline proyek memuat kegiatan di luar jendela ±1 bulan dan 50 terbaru; v2.19.0: `isKegiatanProyekSudahDimuat(proyekId)` di langganan.js — penanda `sudahDimuat` per entri langganan proyek (juga pada `onGalat`) yang ditunggu penyesuaian status proyek; v2.20.0: peta kelima `petaKegiatanSebelumJendela` di inti.js (prioritas paling rendah di `gabungkanPetaKegiatan`, ikut `terapkanPerubahanLokalKegiatan` dan kedua jalur hapus, `gantiKegiatanSebelumJendela`/`kosongkanKegiatanSebelumJendela`) + `ambilKegiatanSebelumJendela(tanggalDari, tanggalSampai)` di kueri.js (baca sekali tanpa cache, indeks `(dihapusAt, tanggal)` lama) + `panggilKegiatanSebelumJendela` di langganan.js dengan penanda `tokenSebelumJendela`, agar kegiatan yang dimulai sebelum jendela ±1 bulan tetap tampil di kalender)
      proyek/           (v2.18.0: state.js — langganan koleksi "proyek" + mutasi (dihapus lunak/pulihkan/hapus permanen) + `getDaftarProyek`/`onPerubahanProyek`; format.js — fungsi murni `susunTimelineProyek`/`hitungRentangProyek`/`hariKeProyek`; view.js — kartu proyek ber-timeline (memakai kerangka `.kegiatan-card`), modal form, dialog hapus; controller.js — delegasi aksi, form, hapus + Urungkan, langganan; index.js — pintu re-export; satu proyek memuat 1+ kegiatan lewat `kegiatan.proyekId`; tanpa indeks komposit — urutan di klien; v2.18.1: `subscribeProyek` → `onData` memanggil `sinkronkanLanggananKegiatanProyek(getDaftarProyek())` dan `lepasProyek` memanggil `lepasLanggananKegiatanProyek()` sehingga tiap proyek punya langganan kegiatan sendiri; v2.19.0: `otomatis.js` — status proyek mengikuti status kegiatannya (hanya maju; proyek Dibatalkan dilewati; menunggu `isKegiatanProyekSudahDimuat`), `kartu.js` — perender kartu `<details class="proyek-card">` yang dapat dilipat (dari view.js) + blok dokumen proyek, `view.js` — empat tab status ARIA (`.proyek-tabs`/`.proyek-tablist`/`.proyek-tabpanel`, tab diingat di `KUNCI_STORAGE_TAB_PROYEK`) + keadaan lipat `kartuTerlipat`, `controller.js` — `periksaDanBeritahuStatusProyek` (toast), pendengar `toggle` fase capture, tab pindah setelah simpan, langganan dokumen per proyek + `onPerubahanDokumen`; v2.20.0: `kalender.js` — kalender bulanan rentang proyek (grid dari `bangunDaftarSelBulan`, rentang digabung timeline, panel tanggal terpilih), `view.js` — pemilih Daftar | Kalender Bulanan + bilah pencarian `#proyek-search-input` (lencana tab mengikuti saringan), `controller.js` — delegasi kalender + `bukaProyekDariKalender`)
      catatan/          (Tahap 3+3-2, Tahap 6d: inti.js, mutasi.js, kueri.js, langganan.js, state.js — pintu re-export, format.js, view.js, controller.js, index.js; jembatan catatan.js SUDAH DIHAPUS; v2.14.0: dikte suara pada isian Isi Catatan lewat js/shared/dikte-suara.js; v2.14.1: dikte juga pada isian Isi Catatan Tambahan formulir Google Docs — teks masuk ke templat lewat isiTambahan() dan disimpan pada isi catatan; v2.14.2: formulir Catatan Singkat menjadi editor layar penuh — `.modal-dialog-editor` + textarea `catatan-isi-editor` yang tinggi, penghitung karakter `#catatan-singkat-isi-hitung`, dan batas isi 100.000 karakter dari `MAKS_PANJANG_ISI_CATATAN`; v2.14.3: perbaikan isian isi yang bertumpuk dengan isian di bawahnya (`flex: 0 0 auto`); v2.14.4: formulir dibagi menjadi dua tab — Detail Catatan | Isi Catatan; v2.14.5: dialog memakai height auto sehingga ruang kosong di bawah formulir hilang; v2.14.6: perpindahan tab dianimasikan lewat `animasikanPerpindahanTabCatatan()`; v2.14.7: tinggi kedua tab disamakan — `ukurUlangTinggiEditorCatatan()` memasang `--tinggi-isi-editor` dan `--tinggi-editor-catatan`, animasi tinggi dihapus, panel baru tetap memudar masuk)
      laporan/          (Tahap 3+3-2, Tahap 6b: inti.js, sumber.js, penyusun.js, penyusun-rekap.js, penyusun-jenis.js, opsi-kategori.js, riwayat.js, state.js — pintu re-export, format.js, view.js, controller.js, index.js; jembatan laporan.js SUDAH DIHAPUS; panggilan Sheets kini di services/sheetsService.js Tahap 2d)
      kategori/         (Tahap 3+3-2, Tahap 6g: inti.js, langganan.js, mutasi.js, state.js — perakit `buatManajerKategori`, format.js, view.js, controller.js, index.js; jembatan kategori.js SUDAH DIHAPUS)
      foto/             (foto kegiatan TERINTEGRASI di kartu Kegiatan: state.js, view.js, controller.js, index.js, v1.8.77: kompresi.js — kompresi kanvas sebelum unggah; koleksi Firestore "foto"; folder Drive "Foto Kegiatan"; halaman Foto tersendiri DIHAPUS; v2.13.0: pratinjau foto dalam aplikasi — modal iframe Drive `/preview` + panah antar-foto, diatur di view.js + controller.js, tanpa berkas baru)
      lokasi/           (v2.1.0: state.js — langganan realtime + mutasi koleksi "lokasi"; view.js — kartu "Pintasan Lokasi" di Pengaturan + htmlTombolPintasanKegiatan + panduan koordinat (v2.7.0); controller.js — delegasi aksi + langganan; index.js — pintu re-export)
      brankas/          (v2.2.0: inti.js — state memori brankas + langganan "kataSandi" + mutasi enkripsi + gantiSandiUtama (v2.6.0); view.js — panel tiga keadaan (belum disiapkan/terkunci/terbuka) + tab Daftar/Tambah (v2.5.0) + modal ganti sandi utama (v2.6.0); controller.js — delegasi aksi + salin/lihat/ubah/hapus + tab + ganti sandi; index.js — pintu re-export; kunci AES-GCM hanya di memori per sesi; v2.11.0: peringatan "tidak ada pemulihan" + checkbox wajib saat membuat brankas, dan tombol "Unduh Cadangan Terenkripsi" — mengekspor entri terenkripsi + garam/verifikasi sebagai JSON tanpa mendekripsi apa pun; v2.12.0: penguncian otomatis 5 menit sejak interaksi terakhir di panel + langsung terkunci saat tab disembunyikan, papan klip dikosongkan 30 detik setelah "Salin", penanda kekuatan sandi di form buat/ganti sandi utama)
      rahasia/          (v2.3.0: inti.js — status sesi rahasia + pengaturan/rahasia (garam+verifikasi) + setel/buka/kunci + gantiSandiRahasia (v2.4.0); view.js — modal buka, buat, dan kelola (kunci sesi + ganti sandi); controller.js — mintaBukaRahasia (Promise<boolean>) + mintaSetelSandiRahasia + tombol header #header-rahasia-btn + init/subscribe/lepas; index.js — pintu re-export)
      sampah/           (Tahap 3+3-2 & Tahap B, Tahap 6f: inti.js, hapus.js, langganan.js, state.js — pintu re-export, format.js, normalisasi.js, view.js, controller.js, index.js; jembatan sampah.js SUDAH DIHAPUS; v1.8.44 melanggan LIMA jenis: kegiatan, catatan, dokumen, foto, laporan; v2.18.0: jenis **proyek** ikut dipulihkan/dihapus permanen — `normalkanProyek` di normalisasi.js, entri `JENIS_SAMPAH`/`TAMPILAN_JENIS`/`PENANGAN_JENIS` di inti/view/controller; v2.19.0: `normalkanDokumen` membaca `proyekId`)
    config/
      constants.js      (224)
      firebase.js       (33)
    pwa.js
    keluar-otomatis.js  (v1.8.77: penghitung 30 menit tanpa aktivitas + peringatan 2 menit; hanya menjadwalkan, keluar sesi dijalankan main.js)
    bantuan-pintasan.js (v1.8.80: modal bantuan pintasan keyboard; tombol header + tombol "?" tanpa mengganggu kolom isian)
    lencana-aplikasi.js (v1.8.81: lencana ikon PWA dari kegiatan hari ini; memakai data yang sudah dimuat)
    share-target.js     (v1.8.81: membaca titipan share target dari Cache API lalu mengisi form Catatan Singkat)
    jam-acuan.js      (v2.9.0: `periksaJamPerangkat` — selisih jam perangkat vs header `Date` server aplikasi, di-cache 30 menit; tanpa DOM)
    jadwal.js         (v2.8.3: pintu re-export 7 nama; isi dipecah ke jadwal/)
    jadwal/           (v2.8.3: format.js, state.js, kerangka.js, kalender.js, panel-tanggal.js, agenda.js, detail.js, controller.js; v2.20.0: kalender.js hanya mengurai hari grid bulan aktif — `kelompokkanKegiatanPerTanggal(daftar, tahun, bulanIndex)` tanpa batas 120 hari; `bangunDaftarSelBulan` pindah ke util-tanggal.js)
    pencarian-global.js (v2.8.3: pintu re-export; isi dipecah ke pencarian/)
    pencarian/        (v2.8.3: kueri.js, riwayat.js, state.js, data.js, tampilan.js, hasil.js, dialog.js, pilihan.js, pintasan.js, controller.js)
    jaring-sesi.js    (Tahap 7a: skrip klasik sinkron <head> — jaring pengaman layar "Memeriksa sesi masuk...")
    sidebar.js        (Tahap 7b: initSidebar + pintu re-export 10 nama; logikanya dipecah ke sidebar/; v2.15.2: tanda merek `.sidebar-brand-mark` menjadi tombol ciut `#sidebar-collapse-btn` — hanya aktif pada layar ≥ 600 px, sedangkan di mode laci ikon murni lambang)
    sidebar/          (Tahap 7b: menu-bagian.js, gulir.js, status-koneksi.js, akun.js, drawer.js, tooltip.js, navigasi.js)
    tema.js   hari-libur.js  templat-dokumen.js
    filter-panel.js  timeline-harian.js
    util-html.js  util-tanggal.js  (v2.20.0: ekspor baru `bangunDaftarSelBulan(tahun, bulanIndex)` — grid bulanan awal pekan Senin, dipakai kalender Jadwal dan kalender Proyek)
    lampiran-hari.js  (Tahap 8b: logika lampiran per hari — labelTanggalLampiran, daftarHariKegiatan, saringLampiranHari, normalkanTanggalLampiran, perbaruiPilihanHariLampiran, ambilTanggalLampiranTerpilih; impor hanya config/constants + util-tanggal + util-html sehingga tidak membuat siklus)
    shared/
      toast.js          (tampilkanToast; re-export dari sidebar.js SUDAH DIHAPUS)
      menu-aksi.js      (v2.16.0: tombol "Aksi lainnya" — htmlTombolAksiLainnya, initMenuAksiHalaman, tutupMenuAksiHalaman; v2.17.0: dipakai juga di kaki kartu kegiatan + aturArahPopover, opsi atribut/nonaktif/bahaya/judul)
    services/
      firestoreService.js (inisialisasi App/Auth/Firestore + formatPesanGalatFirestore; re-export SDK SUDAH DICABUT pada Tahap 2-6; firebase-config.js SUDAH DIHAPUS)
      firestoreRepository.js (Tahap 2-1/2-6: satu-satunya pemuat SDK Firestore + API CRUD bermakna; mengembalikan objek biasa { id, ...data })
      pemakaianLokalFirestore.js (v1.8.79: penghitung perkiraan baca/tulis/hapus per hari Pasifik + per sesi; tanpa SDK Firestore)
      authService.js      (GIS token + Firebase Auth; auth.js SUDAH DIHAPUS)
      driveService.js     (Google Drive API v3; drive.js SUDAH DIHAPUS)
      sheetsService.js    (Tahap 2d: Google Sheets API v4, dari modules/laporan/sheets.js)
      kriptoService.js    (v2.2.0: satu-satunya pemakai Web Crypto — PBKDF2-SHA256 210k iter, AES-GCM 256; turunkanKunciDariSandi, hashVerifikasi, enkripsi/dekripsi, acakGaram/acakIv)
      firebase.json
firestore.indexes.json
firestore.rules
PANDUAN-PEMILIK.md   (struktur aplikasi, skema database, pengaturan Firebase/Firestore/Google Cloud, panduan ganti pemilik)
```

### Struktur target
Sudah tercapai (Tahap 0–5, 2026-11-21): `js/main.js`, `config/`, `services/`, `shared/`, `modules/<fitur>/{view,controller,state,format}`.
Catatan: entry point telah diganti nama `app.js` → `main.js` (index.html + APP_SHELL ikut diperbarui).

## 4. Daftar berkas (audit 2026-11-21, diperbarui 2026-12-23)

Baris "DIHAPUS" dipertahankan sebagai jejak lokasi baru. Kolom "Kondisi": S=service, V=view/DOM, T=state/cache, U=util. Angka baris hanya berlaku pada berkas yang masih ada dan belum dicatat ulang sejak audit.

| Berkas | Baris | Kondisi | Diimpor oleh | Catatan |
|---|---|---|---|---|
| js/dokumen.js | - | DIHAPUS (3d-2) | - | isi kini di modules/dokumen/; 7 konsumen impor dari modules/dokumen/index.js |
| js/pengaturan.js | - | DIHAPUS (3b-2) | - | isi kini di modules/pengaturan/; main.js & modules/dashboard impor dari modules/pengaturan/index.js |
| js/laporan.js | - | DIHAPUS (3-2) | - | isi kini di modules/laporan/; 3 konsumen (app.js, pengaturan controller+view) impor dari modules/laporan/index.js |
| js/kegiatan.js | - | DIHAPUS (3e-2) | - | isi kini di modules/kegiatan/; 11 konsumen impor dari modules/kegiatan/index.js |
| js/catatan.js | - | DIHAPUS (3-2) | - | isi kini di modules/catatan/; 10 konsumen impor dari modules/catatan/index.js |
| js/main.js | - | V (orchestrator) | index.html | Tahap 5: rename dari app.js; dashboard sudah jadi modul |
| js/drive.js | - | DIHAPUS (Tahap 2c) | - | isi kini di services/driveService.js; 5 modul impor langsung dari sana |
| js/kategori.js | - | DIHAPUS (3-2) | - | isi kini di modules/kategori/; 9 berkas konsumen impor dari modules/kategori/index.js |
| js/pencarian-global.js | ±10 | V | main | v2.8.3: kini pintu re-export saja (dulu 955 baris); isi di `js/pencarian/`; tarik data via `ambilSemuaXSekaliPakai` (OK); v2.9.1: data pencarian penuh kedaluwarsa setelah `WAKTU_KEDALUWARSA_DATA_PENCARIAN_MS` (10 menit) dan dimuat ulang hanya lewat tombol; sekaligus memperbaiki tombol "Cari di semua data" yang sejak dulu tidak pernah memuat karena penanda muat dinyalakan terlalu awal |
| js/sampah.js | - | DIHAPUS (3-2) | - | isi kini di modules/sampah/; 2 konsumen (app.js, dashboard/controller.js) impor dari modules/sampah/index.js |
| js/jadwal.js | ±30 | V | main, dashboard, pengaturan | v2.8.3: kini pintu re-export saja (dulu 933 baris); isi di `js/jadwal/` |
| js/shared/menu-aksi.js | 188 | V | main.js, modules/{kegiatan,catatan,dokumen,laporan,dashboard,brankas,proyek}/view.js, modules/kegiatan/kartu.js, modules/dokumen/controller.js | v2.16.0 (baru): satu tombol titik-tiga `aria-haspopup="menu"` berisi aksi sekunder kepala halaman — `htmlTombolAksiLainnya({items})` merender tombol + popover `.aksi-menu-*` (butir memakai ID asli sehingga controller dan penonaktifan luring tidak berubah), `initMenuAksiHalaman()` memasang satu delegasi klik/`Escape`/klik-luar/`focusin`/`scroll`/`resize`/`visibilitychange`, `tutupMenuAksiHalaman()` dipanggil `main.js` saat pindah halaman; v2.17.0: dipakai juga untuk kaki kartu kegiatan dengan opsi `judul`, `atribut` (atribut data/title — butir kartu membawa `data-action`/`data-id`/`data-tanggal` tanpa ID), `nonaktif`, `bahaya`, dan ekspor baru `aturArahPopover(popover)` yang membalik popover ke atas (`popover-atas`) bila ruang di bawah pemicu kurang; fokus butir pertama memakai `preventScroll`; tanpa impor modul lain; v2.18.0: dipakai kaki kartu proyek (butir `edit-proyek`/`delete-proyek`) |
| js/shared/dikte-suara.js | 366 | U | modules/catatan/controller.js | v2.14.0 (baru): pembungkus Web Speech API (id-ID) — buatDikteSuara() menyisipkan hasil dikte ke textarea pada posisi kursor, menyalakan ulang sesi, dan diterjemahkan ke pesan galat Indonesia; v2.14.2: penyisipan menghormati `maxlength` textarea; v2.14.4: hasil dikte dirapikan (`rapikanHasilDikte`) — kalimat dipisah per tanda baca, kalimat di atas 90 karakter dipecah pada kata sambung, tiap potongan menjadi baris sendiri |
| js/sidebar.js | 138 | V+U | 10 modul | **[SELESAI Tahap 4b/4c]** `tampilkanToast` → `shared/toast.js`, `escapeHtml` → `util-html.js`; sidebar.js kini hanya fungsi sidebar asli; v2.15.2: tombol panah `<` dihapus — ikon aplikasi (`#sidebar-collapse-btn`) menciutkan/melabarkan bilah sisi, label `aria`/`title`/`data-tooltip` disinkronkan lewat `matchMedia("(min-width: 600px)")`; v2.16.0: transisi lebar `.app-sidebar` 240↔72 px dihapus — hanya `transform` (laci HP) yang dianimasikan, dan `sidebar/tooltip.js` menyembunyikan tooltip saat tombolnya diklik |
| js/timeline-harian.js | 546 | U+V | app | sudah bersih |
| js/auth.js | - | DIHAPUS (Tahap 2c) | - | isi kini di services/authService.js (GIS token + Firebase Auth) |
| js/filter-panel.js | 314 | V+U | catatan, dokumen, kegiatan | sudah bersih |
| js/templat-dokumen.js | 315 | U+D | catatan | D=data templat; v2.14.1: parameter `isiTambahan` menggantikan teks penanda pada Catatan Tambahan/Ringkasan/badan dokumen |
| js/hari-libur.js | 297 | U+D | app, jadwal, kegiatan, pengaturan | |
| js/pwa.js | 236 | S | app, pengaturan | sudah terpisah dari app.js |
| js/boot-tema.js | 80 | V (boot) | index.html (sinkron) | v2.15.0: juga memasang `data-kosmos="aktif"` pada `<html>` bila tema efektif gelap dan sakelar latar kosmis tidak dimatikan; kunci dari atribut `data-kunci-kosmos` |
| js/firebase-config.js | - | DIHAPUS (Tahap 2a) | - | isi kini di services/firestoreService.js (inisialisasi) + services/firestoreRepository.js (SDK & CRUD) |
| js/util-html.js | 101 | U | 6 modul | sumber kebenaran escapeHtml/svgIkon/nama hari-bulan |
| js/jam-acuan.js | 84 | U | modules/kegiatan/controller.js | v2.9.0 (baru): `periksaJamPerangkat` — membandingkan jam perangkat dengan header `Date` dari HEAD halaman sendiri (satu origin, tanpa CORS); hasil di-cache `MASA_BERLAKU_CEK_JAM_MS`; gagal -> `null`; tanpa DOM |
| js/tema.js | 147 | U+V | app, pengaturan | v2.13.1: memancarkan peristiwa `tema-berubah` agar ringkasan kelompok Tampilan di Pengaturan ikut segar; v2.15.0: `kosmosLatarAktif()`/`setelKosmosLatar()` memegang sakelar latar kosmis per perangkat dan `terapkanTema()` ikut memasang/mencabut `data-kosmos` sesuai tema efektif; pemilih tema hanya ada di Pengaturan (yang di bilah sisi dihapus) |
| js/config/constants.js | 224 | config | 69 berkas | terpusat, bagus; v2.15.0: `KUNCI_STORAGE_KOSMOS` (dari atribut `data-kunci-kosmos`); v2.18.0: `KOLEKSI.PROYEK` + entri `KOLEKSI_HAPUS_LUNAK` untuk proyek; v2.19.0: `KUNCI_STORAGE_TAB_PROYEK` (`agenda_arsip_tab_proyek`); v2.20.0: `MAKS_HARI_RENTANG` 120 → 400 (kini hanya untuk laporan, pemilih hari lampiran, dan kartu per hari; kalender Jadwal/Proyek tidak lagi memakainya) |
| js/util-tanggal.js | 211 | U | 12 modul | sudah bersih; v2.20.0: ekspor baru `bangunDaftarSelBulan(tahun, bulanIndex)` dipindah dari `jadwal/kalender.js` — daftar sel grid bulan (awal pekan Senin, `{tanggalStr, hariAngka, dalamBulan}`), dipakai bersama kalender Jadwal dan kalender Proyek |
| js/lampiran-hari.js | 195 | U | jadwal, kegiatan/view, foto/{view,controller}, dokumen/{kegiatan-view,controller} | Tahap 8b (baru): logika lampiran per hari, tanpa DOM kecuali tiga pembantu pemilih hari; impor hanya config/constants + util-tanggal + util-html |
| js/modules/kegiatan/otomatis.js | 169 | T | modules/kegiatan/controller.js | v1.8.75 (baru): `batasWaktuKegiatan`, `statusSesuaiJadwal`, `periksaStatusKegiatanOtomatis` — menyesuaikan status dengan jadwal (tanggal + jam), hanya bergerak maju; tanpa DOM dan tanpa pembacaan Firestore tambahan; v1.8.77: status "Dibatalkan" dilewati eksplisit |
| js/modules/kegiatan/preferensi-otomatis.js | ±40 | U | modules/kegiatan/controller.js, pengaturan/{view,controller}.js | v2.9.0 (baru): `statusOtomatisAktif`/`setelStatusOtomatis` — sakelar status otomatis per perangkat (localStorage); nilai rusak/tidak ada dianggap aktif agar perilaku lama tidak berubah |
| js/modules/kegiatan/kartu.js | 236 | V | kegiatan/view.js, jadwal/{panel-tanggal,agenda}.js, kegiatan/index.js | v2.8.3 (baru): satu-satunya perender kartu kegiatan; `konteks` "halaman"/"jadwal" dipilih eksplisit oleh pemanggil (pelajaran #9), menggantikan dua salinan yang pernah berbeda perilaku (v1.8.66–68); ID select status kini unik per kartu; v2.17.0: kaki kartu hanya tombol Rincian + menu titik-tiga "Aksi lainnya" (`htmlTombolAksiLainnya` dari `shared/menu-aksi.js`) berisi Buat notulensi/Ubah/Duplikat/Hapus yang tetap membawa `data-action` per konteks (termasuk `-jadwal`); kartu rahasia terkunci tetap satu tombol Buka; v2.18.0: baris `.kegiatan-meta-proyek` (ikon folder + nama proyek dari `getProyekById`) di antara waktu dan lokasi |
| js/modules/proyek/state.js | 192 | T | modules/proyek/{otomatis,view,controller,index}.js, modules/kegiatan/{view,controller,kartu}.js, jadwal/detail.js, modules/pengaturan/controller.js | v2.18.0 (baru): pemilik state koleksi `proyek` — `petakanProyek`, `getDaftarProyek` (urut tanggal di klien, tanpa indeks), `getProyekById`, `isProyekSudahDimuat`, `onPerubahanProyek`, `beritahuPerubahanProyek`, `langgananProyek` (filter `dihapusAt == null`), `tambahProyek`/`ubahProyek`/`hapusLunakProyek`/`pulihkanProyek`/`hapusPermanenProyek`; tanpa DOM, impor hanya config + services; v2.19.0: `terapkanPerubahanLokalProyek(id, perubahan)` — dipakai status otomatis setelah server menerima perubahan |
| js/modules/proyek/format.js | 92 | U | modules/proyek/{kartu,index}.js | v2.18.0 (baru): fungsi murni timeline — `susunTimelineProyek` (buang terhapus, urut tanggal lalu jam lalu judul), `hitungRentangProyek` (rentang proyek digabung tanggal kegiatan + rekap status), `hariKeProyek` |
| js/modules/proyek/otomatis.js | 143 | T | modules/proyek/controller.js | v2.19.0 (baru): status proyek mengikuti status kegiatannya — `statusProyekDariKegiatan` (Berjalan bila ada kegiatan berjalan/selesai, Selesai bila seluruh kegiatan aktif selesai; Dibatalkan tidak dihitung) dan `periksaStatusProyekOtomatis`; hanya bergerak maju, proyek Dibatalkan/proyek tanpa kegiatan dilewati, proyek yang listener kegiatannya belum menerima snapshot tidak dinilai (`isKegiatanProyekSudahDimuat`); penjaga `sedangMemeriksa`; tanpa DOM, tanpa pembacaan Firestore tambahan |
| js/modules/proyek/kartu.js | 107 | V | modules/proyek/view.js | v2.19.0 (baru, pecahan dari view.js): satu-satunya perender kartu proyek — `<details class="kegiatan-card proyek-card">` + `<summary class="proyek-card-summary">` (lencana status, jumlah kegiatan, judul, meta, chevron) dan `.proyek-card-body` (ringkasan, catatan, timeline, `htmlDokumenProyek`, kaki aksi); opsi `{ terbuka }` untuk keadaan lipat; tanpa listener |
| js/modules/proyek/kalender.js | 274 | V | modules/proyek/view.js | v2.20.0 (baru): kalender bulanan proyek — `htmlHeaderHariKalenderProyek()` (kolom `KOLOM_HARI_SENIN`), `susunRentangProyek(proyek, semuaKegiatan)` (rentang = tanggal proyek digabung timeline kegiatannya), pengelompokan hanya pada hari grid bulan aktif (pola `kelompokkanKegiatanPerTanggal` v2.20.0), `renderKalenderProyek({tahun, bulan, tanggalTerpilih})` — toolbar bulan, strip `.cal-range-strip` berwarna status, chip, catatan bulan kosong, dan panel tanggal terpilih; tanpa listener dan tanpa pembacaan Firestore (data dari state proyek/kegiatan) |
| js/modules/proyek/view.js | 459 | V | modules/proyek/{controller,index}.js | v2.18.0 (baru): kerangka `#section-proyek`, modal form (`#proyek-form-modal`), dialog hapus, `renderHalamanProyek`; tanpa listener; v2.19.0: empat tab status ARIA (`.proyek-tabs`/`.proyek-tablist`/`#proyek-tabpanel`, tombol `[data-proyek-tab]` dibangun sekali, lencana `.proyek-tab-count`), `getTabProyekAktif`/`terapkanTabProyek` (diingat lewat `KUNCI_STORAGE_TAB_PROYEK`), `setelKartuProyekTerbuka`/`isKartuProyekTerbuka` (`kartuTerlipat`), keadaan kosong per tab; kartu dipindah ke kartu.js; v2.20.0: pemilih tampilan `[data-proyek-view]` Daftar/Kalender + `#proyek-kalender-view` (toolbar bulan, grid, `#proyek-selected-date-panel`), bilah pencarian `#proyek-search-input` + `kataKunciCariProyek` (menyaring `judul`/`catatan`, lencana tab dan baris ringkasan mengikuti hasil, keadaan kosong "Tidak Ada Proyek yang Cocok"), `getModeTampilanProyek`/`setModeTampilanProyek`, `getKataKunciCariProyek`/`setKataKunciCariProyek`, `getBulanKalenderProyek`/`pilihTanggalKalenderProyek`/`geserBulanKalenderProyek`/`kembaliKeHariIniKalenderProyek`; bilah pencarian disembunyikan saat kalender terbuka |
| js/modules/proyek/controller.js | 582 | V+T | js/main.js, modules/proyek/index.js | v2.18.0 (baru): `initHalamanProyek` (delegasi klik kartu, submit form, dialog hapus), `subscribeProyek`/`lepasProyek`, `bukaModalFormProyek`; aksi kartu membuka form kegiatan ber-`proyekId` dan dialog rincian kegiatan (`jadwal/detail.js`); hapus memakai Urungkan 8 detik (`pulihkanProyek`); v2.18.1: `subscribeProyek` menyinkronkan langganan kegiatan per proyek (`sinkronkanLanggananKegiatanProyek`) dan `lepasProyek` melepasnya; v2.19.0: `periksaDanBeritahuStatusProyek` (toast status otomatis, maks. 5 proyek per pesan, antrean `Tertunda`), pendengar `toggle` fase capture di `#proyek-list-region`, klik + papan ketik tab status, `pindahkanKeTabStatus` setelah simpan, `onPerubahanDokumen` + `sinkronkanLanggananDokumenProyek`/`lepasLanggananDokumenProyek`; v2.20.0: pendengar `input` bilah pencarian, klik pemilih tampilan, delegasi kalender (`pilih-tanggal-proyek`, `buka-proyek-kalender`, tombol bulan/Hari ini), `bukaProyekDariKalender` (pindah ke Daftar, tab status, kartu terbentang, gulir); `pindahkanKeTabStatus` kembali ke Daftar |
| js/modules/proyek/index.js | 39 | U | js/main.js, modules/pengaturan/controller.js, modules/sampah/controller.js | v2.18.0 (baru): pintu re-export state/view/controller/format; v2.19.0: meneruskan `periksaDanBeritahuStatusProyek` |
| js/modules/dokumen/proyek-view.js | 59 | V | modules/proyek/kartu.js | v2.19.0 (baru): `htmlDokumenProyek(proyekId, daftarDokumen)` — blok "Dokumen (N)" di kartu proyek (daftar, tombol `unggah-dokumen-proyek`, keadaan kosong); tombol pratinjau/hapus memakai kelas blok dokumen kegiatan agar delegasi controller dokumen menanganinya; tanpa DOM/API |
| js/keluar-otomatis.js | ±150 | T | main.js | v1.8.77 (baru): `mulaiKeluarOtomatis`/`hentikanKeluarOtomatis` — penghitung menganggur 30 menit + peringatan 2 menit; penundaan selama modal terbuka; tanpa DOM tampil |
| js/modules/foto/kompresi.js | ±150 | U | modules/foto/controller.js | v1.8.77 (baru): `kompresFoto` — kanvas 1600 px / JPEG 0,82, lewati berkas kecil & hasil yang membesar; impor hanya config/constants |
| js/config/firebase.js | 33 | config | firestoreService.js | terpusat, bagus |
| js/services/firestoreRepository.js | ±215 | S | seluruh modul fitur | Tahap 2-1..2-6: satu-satunya pemuat SDK Firestore + API CRUD bermakna; mengembalikan objek `{ id, ...data }` |

## 5. Pelajaran & jebakan yang wajib diingat

1. **Kolom Firestore baru = aturan + deploy aturan.** Kolom baru pada koleksi bervalidasi wajib (a) masuk `hasOnly` pada validator buat **dan** ubah, (b) divalidasi tipenya, (c) ditambahkan juga pada jalur ekspor/impor cadangan (`modules/pengaturan/controller.js`) dan `sampah/normalisasi.js` bila relevan, lalu (d) di-deploy dengan `firebase deploy --only firestore:rules`. Satu kunci yang tidak terdaftar menolak **seluruh** penulisan ke koleksi itu, dan gejalanya menyesatkan: "Akses basis data ditolak" — tampak seperti masalah autentikasi, padahal masalah validasi. Aturan Firestore **tidak** ikut `--only hosting`.
2. **Versi SW + `APP_SHELL`.** Setiap perubahan `sw.js` menaikkan `VERSION`, dan nilainya wajib sama dengan `VERSI_CADANGAN_SW` di `config/constants.js`. Berkas JS baru wajib didaftarkan di `APP_SHELL` **dalam commit yang sama**; entri yang menunjuk berkas yang belum ada membuat `cache.addAll()` gagal sehingga service worker tidak terpasang, tanpa galat yang terlihat di UI.
3. **`node --check` hanya memeriksa sintaks.** Setelah memecah berkas, setiap nama yang pindah ke berkas pemilik state wajib diperiksa terhadap daftar impor di berkas pemakainya; kekurangan impor baru muncul sebagai `ReferenceError` saat modul dievaluasi. Rantai ekspor (`controller.js` → `index.js` → pemakai) harus diaudit manual.
4. **Skrip klasik di `<head>` tidak bisa `import`.** `boot-tema.js` dan `jaring-sesi.js` sengaja bukan modul. Nilai bersama untuk keduanya diletakkan sebagai atribut `<html>` (pola `data-kunci-*`), bukan variabel global (aturan #6) dan bukan literal duplikat.
5. **`theme-color` wajib seragam** di empat tempat: `js/tema.js` (`WARNA_TEMA_*`), `js/boot-tema.js` (literal), `manifest.webmanifest`, dan meta di `index.html`.
6. **Pembantu yang menolak elemen `[hidden]`** (mis. `ambilTanggalLampiranTerpilih`) tidak boleh dipanggil sebelum wadahnya ditampilkan.
7. **Kelas CSS baru wajib sudah ada di `style.css`.** Kelas yang tidak terdefinisi (mis. `modal-backdrop`) membuat elemen tampil polos tanpa overlay dan tombolnya tampak tidak bereaksi.
8. **Satu data, satu pembantu pengelompokan.** Data yang dirender di beberapa tempat (kalender, Daftar Agenda, kartu dashboard) harus memakai pembantu yang sama; perbedaan aturan muncul sebagai cacat yang hanya tampak di satu layar.
9. **Satu tombol dipakai dari dua konteks** (kartu Kegiatan = kegiatan utuh, kartu Jadwal = satu hari) harus menerima konteksnya secara eksplisit dari pemanggil. Parameter opsional yang default ke perilaku lama menyembunyikan kesalahan konteks.
10. **Gagal deploy karena jaringan aman diulang.** `Failed to make request to https://firebasehosting.googleapis.com/...` tidak merilis versi apa pun, sehingga situs tetap menyajikan versi lama.
11. **Commit tiap tahap sebelum tahap berikutnya mulai.** Saat bekerja bertahap di working tree yang sama, `sw.js` dan `config/constants.js` hanya bisa memuat satu nilai versi, sehingga beberapa tahap sering jatuh ke satu commit — catat alasannya di CHANGELOG.md.
12. **`<datalist>` tidak dapat diandalkan di ponsel/tablet non-Chrome.** Tampilan dan perilakunya berbeda-beda, dan di beberapa peramban saran tidak muncul atau tidak dapat disentuh. Untuk isian dengan saran nilai, pakai combobox kustom (input + daftar `role="listbox"` yang dapat disentuh dan dinavigasi papan ketik) seperti kolom Lokasi sejak v2.9.2, dan uji di perangkat sungguhan.

## 6. Perintah deploy & dokumen terkait

**Deploy:**
- Perubahan antarmuka/kode JS saja: `firebase deploy --only hosting`
- Perubahan `firestore.rules` atau indeks: `firebase deploy --only firestore:rules` (dijalankan **sebelum** pengujian, karena tidak ikut hosting)
- Pemeriksaan pra-deploy: `node cek.mjs` (versi SW sinkron, `APP_SHELL`, sintaks, impor relatif)

**Dokumen:**
- `CHANGELOG.md` — riwayat versi, progres tahap refactor, catatan per versi & operasional, temuan audit 2026-11-21
- `RENCANA.md` — usulan pengembangan yang belum dikerjakan, yang ditahan, dan yang sudah ditolak
- `PANDUAN-PEMILIK.md` — struktur aplikasi, skema database, pengaturan Firebase/Google Cloud, panduan ganti pemilik
- `PANDUAN-AKUN-LAIN.md` — memakai aplikasi dengan akun Google lain
- `PANDUAN-TANPA-GOOGLE.md` — mengalihkan aplikasi tanpa infrastruktur Google (hosting, login, database, berkas)
