# Panduan Memakai "Agenda & Arsip" dengan Akun Google Lain

> Dokumen ini menjawab satu pertanyaan: **bagaimana bila aplikasi hendak dipakai dengan akun
> Google selain `msgkuna.app@gmail.com`?**
>
> Dokumen pendamping: `PANDUAN-PEMILIK.md` (struktur aplikasi, database, Firebase, dan serah
> terima proyek). Bila yang diinginkan bukan akun lain melainkan **lepas dari infrastruktur
> Google**, lihat `PANDUAN-TANPA-GOOGLE.md`. Rencana pengembangan: `RENCANA.md`. Riwayat versi: `CHANGELOG.md`.
>
> Diperbarui: 2026-12-16 — versi aplikasi **v2.12.0**

---

## 1. Jawaban singkat

Aplikasi ini dirancang **satu pemilik**. Akun Google lain **tidak dapat** langsung masuk,
dan bila dipaksa masuk akan ditolak dua kali:

1. **Di aplikasi** — `main.js`/`authService.js` mengeluarkan sesi bila email tidak sama dengan
   `AUTHORIZED_EMAIL` di `public/js/config/constants.js`.
2. **Di server** — `firestore.rules` menolak semua baca/tulis bila email **dan** UID tidak cocok
   dengan fungsi `isOwner()`. Penolakan ini berlaku walau aplikasi diubah.

Jadi "memakai dengan akun lain" bukan sekadar login dengan akun berbeda. Ada empat tujuan yang
berbeda, dan langkahnya berbeda pula:

| Tujuan | Skenario | Yang terjadi pada data | Perlu ubah kode? |
|---|---|---|---|
| Akun lama **diganti** akun baru (serah terima) | §3 | Data & pengaturan tetap, berpindah pemilik | ya |
| Akun lain ingin **mencoba sendiri** tanpa menyentuh data asli | §4 | Data terpisah sama sekali | ya (proyek baru) |
| **Dua akun** memakai **data yang sama** | §5 | Data sama, dibagi | ya |
| Akun **sama**, hanya perangkat lain | §6 | Data sama, tersinkron | tidak |

> Peringatan penting: koleksi Firestore berada di **root proyek**, bukan di bawah
> `users/{uid}`. Tidak ada pemisahan data per akun. Karena itu menambahkan akun kedua berarti
> akun itu melihat **seluruh** data yang ada — termasuk item bertanda "rahasia" (yang hanya
> disamarkan tampilannya) dan brankas kata sandi (yang isinya terenkripsi).

---

## 2. Fakta yang menentukan pilihan

| Aspek | Kenyataan di kode |
|---|---|
| Email pemilik | `AUTHORIZED_EMAIL = "msgkuna.app@gmail.com"` (`config/constants.js`) |
| UID pemilik | `BL9TbJXXSTSLIedPBMXPgNWohLM2` (`firestore.rules`, `pemilikUid()`) |
| Proyek / site | `msgkuna-app-85dfb` / site `msgkuna` (`.firebaserc`) |
| Lokasi data | Koleksi root: `kegiatan`, `catatan`, `dokumen`, `foto`, `laporan`, `kategori*`, `lokasi`, `kataSandi`, `pengaturan/*` |
| Pemeriksaan login | Dua lapis: email terverifikasi + UID (lihat `PANDUAN-PEMILIK.md` §4) |
| Berkas Drive | Scope `drive.file` — izin diberikan **per akun dan per aplikasi (Client ID)** |
| Cache luring | Firestore `persistentLocalCache` (IndexedDB) + service worker, **per origin/peramban**, bukan per akun |
| Sandi Brankas | Tidak pernah disimpan; sandi lupa = isi brankas hilang permanen (sejak v2.11.0 ada peringatan + ekspor terenkripsi) |
| Sandi Rahasia | Hanya menyamarkan tampilan; isi tetap polos di Firestore/Drive/cadangan |

Konsekuensi yang sering terlewat:

- **Berkas Drive tidak ikut berpindah akun.** Foto/dokumen yang dibuat akun lama tercatat di
  Firestore lewat `driveFileId`; akun baru tidak otomatis berhak membuka berkas itu karena izin
  `drive.file` melekat pada akun + Client ID.
- **Cache peramban tidak ikut bersih.** Bila akun lain memakai peramban/profil yang sama,
  salinan data lama (cache Firestore, localStorage, service worker) masih tersimpan. Untuk
  perpindahan akun, gunakan **profil peramban terpisah** atau bersihkan data situs.
- **Sandi brankas/rahasia tetap berlaku.** Dokumen `pengaturan/brankas` dan `pengaturan/rahasia`
  tidak berubah saat pemilik berganti, sehingga pemilik baru harus mengetahui sandi lama.

---

## 3. Skenario A — mengganti akun pemilik (serah terima)

Pilih ini bila aplikasi beserta datanya memang akan diserahkan ke akun Google lain, dan akun
lama tidak akan memakainya lagi. Data Firestore dipertahankan.

### 3.1 Sebelum menyentuh apa pun (dilakukan pemilik lama)

1. **Cadangkan data:** Pengaturan → *Ekspor JSON seluruh data*. Simpan berkas di luar Drive
   yang akan dialihkan.
2. **Siapkan brankas:** buka Brankas, lalu **Ganti Sandi Utama** menjadi sandi sementara yang
   akan diserahkan (atau catat semua entri). Tanpa sandi lama, brankas tidak dapat dibuka
   pemilik baru dan tidak ada pemulihan. Lakukan hal yang sama untuk sandi rahasia bila ada.
3. **Ekspor cadangan brankas terenkripsi** (tombol *Unduh Cadangan Terenkripsi*) sebagai arsip.
4. Catat: project ID, site hosting, OAuth Client ID, dan email pemilik baru.

### 3.2 Daftarkan akun baru (sebelum mengubah aturan)

1. Bila OAuth consent screen masih **Testing**: Google Cloud Console → APIs & Services →
   OAuth consent screen → **Test users** → tambahkan email akun baru. Tanpa langkah ini Google
   sendiri yang memblokir login ("Access blocked"), bukan aplikasi.
2. Buka aplikasi dengan akun baru dan coba masuk **satu kali**. Login akan ditolak — itu wajar.
   Tujuannya agar akun tercatat di Firebase Console → Authentication → Users.
3. Salin **UID** akun baru dari daftar *Users*.

### 3.3 Ubah identitas pemilik di kode

| Berkas | Yang diubah |
|---|---|
| `public/js/config/constants.js` | `AUTHORIZED_EMAIL = "<email-baru>"` |
| `firestore.rules` | email pada `isOwner()` dan nilai `pemilikUid()` |
| `public/index.html` | subjudul halaman masuk (`<p class="auth-subtitle">`) dan teks cadangan `#authorized-owner-email` |
| `public/manifest.webmanifest` | hanya bila nama/deskripsi aplikasi ikut berganti |
| `public/js/modules/pengaturan/view.js` | hanya bila domain hosting berganti |

Contoh `firestore.rules`:

```javascript
function pemilikUid() {
  return "<UID_PEMILIK_BARU>";
}

function isOwner() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && request.auth.token.email == "<email-baru>"
    && (pemilikUid() == "ISI_UID_PEMILIK" || pemilikUid() == "" || request.auth.uid == pemilikUid());
}
```

### 3.4 Deploy dengan urutan yang benar

```bash
# 1. aturan lebih dulu — sejak titik ini akun lama langsung kehilangan akses
firebase deploy --only firestore:rules

# 2. baru hosting (termasuk teks login & AUTHORIZED_EMAIL baru)
firebase deploy --only hosting:utama
```

Naikkan `VERSION` di `public/sw.js` dan `VERSI_CADANGAN_SW` di `config/constants.js` pada
perubahan ini, karena `index.html` dan berkas JS ikut di-precache `APP_SHELL`. Bila hosting
dideploy lebih dulu, aplikasi menolak akun baru sebelum aturan mengizinkannya; bila aturan
lebih dulu, akun lama langsung terkunci — urutan di atas yang disarankan.

### 3.5 Berkas Google Drive

Ini bagian yang paling sering menimbulkan salah paham.

- Folder **`Agenda-Arsip`** milik akun lama. Berkas di dalamnya **tidak berpindah** hanya
  karena pemilik aplikasi diganti.
- Menyalin/mengunggah ulang folder ke Drive akun baru akan memberi **ID berkas baru**,
  sedangkan Firestore masih menyimpan `driveFileId` lama. Akibatnya pratinjau, unduhan, dan
  hapus berkas dari aplikasi bisa gagal untuk item lama.
- Pilihan yang realistis:
  1. **Unggah ulang lewat aplikasi** (dokumen dan foto) sebagai pemilik baru, lalu hapus catatan
     lama yang menunjuk berkas tak terjangkau. Paling bersih, tetapi paling banyak pekerjaan.
  2. **Biarkan berkas di Drive akun lama** dan bagikan foldernya ke akun baru untuk dibuka
     manual di Drive. Aplikasi tetap menampilkan catatan, tetapi aksi berbasis berkas dapat
     gagal dengan `403`.
  3. Bila berkas tidak penting, cukup arsipkan folder lama dan mulai folder baru.
- Setelah folder baru siap, kosongkan cache folder: Firebase Console → Firestore →
  `pengaturan` → dokumen `drive` → hapus dokumen itu. Aplikasi akan mencari/membuat folder
  `Agenda-Arsip` milik akun baru.
- Jalankan **Pengaturan → Sinkronkan semua folder kategori** agar `folderId` pada
  `kategoriDokumen` diperbarui ke folder akun baru.

### 3.6 Setelah akun berganti

**Pemilik lama sebaiknya:**

1. Mencabut akses aplikasi di `https://myaccount.google.com/permissions`.
2. Mencabut perannya di Google Cloud IAM (bila sebelumnya ditambahkan sebagai anggota).
3. Tidak lagi memakai profil peramban yang sama untuk membuka aplikasi.

**Pemilik baru sebaiknya:**

1. Segera **Ganti Sandi Utama** brankas dari sandi sementara ke sandi sendiri (formulir
   *Ganti Sandi Utama* meminta sandi lama lebih dulu).
2. Mengganti sandi rahasia bila fitur itu dipakai.
3. Memeriksa Pengaturan → *Cadangan JSON* dan menetapkan pengingat cadangan sendiri.

---

## 4. Skenario B — akun lain mencoba salinan terpisah

Pilih ini bila akun baru ingin aplikasi **miliknya sendiri**, tanpa menyentuh data asli dan
tanpa memberi akses ke data lama. Ini cara paling aman dan tidak mengubah apa pun pada
instalasi yang sekarang.

Ringkasnya (langkah rinci ada di `PANDUAN-PEMILIK.md` §9.2 "Skenario B"):

1. Buat proyek Firebase baru (paket Spark), aktifkan **Firestore** dan
   **Authentication → Google**.
2. Tambahkan aplikasi **Web**, salin `firebaseConfig`.
3. Buat **OAuth Client ID** baru (Web application); aktifkan **Google Drive API** dan
   **Google Sheets API**.
4. Salin seluruh isi folder proyek ke salinan baru (jangan kerja di folder asli).
5. Ubah `public/js/config/firebase.js` (`firebaseConfig`, `GOOGLE_CLIENT_ID`),
   `public/js/config/constants.js` (`AUTHORIZED_EMAIL`), `firestore.rules` (email + UID baru),
   `.firebaserc` (project ID & site hosting), serta teks identitas di `index.html`.
6. Naikkan `VERSION`/`VERSI_CADANGAN_SW`, lalu:
   ```bash
   firebase deploy   # hosting + rules + indexes
   ```
7. Bila data lama ingin dibawa: **Ekspor JSON** dari instalasi lama, lalu **Impor JSON** di
   instalasi baru (Pengaturan). Perlu diingat impor tidak memindahkan berkas Drive: foto dan
   dokumen harus diunggah ulang, karena `driveFileId` lama tidak berlaku untuk akun baru.

Hasilnya dua aplikasi yang benar-benar terpisah: akun masing-masing hanya melihat datanya
sendiri, kuota Firestore/Drive terpisah, dan tidak ada risiko saling menimpa.

---

## 5. Skenario C — dua akun memakai data yang sama

Secara teknis bisa, karena seluruh koleksi bersifat global. Tetapi ini **bukan** fitur yang
didukung dan membawa batasan nyata. Lakukan hanya bila benar-benar perlu (misalnya suami–istri
memakai satu arsip).

### 5.1 Ubah aturan menjadi daftar pemilik

`firestore.rules`:

```javascript
function isPemilikTerdaftar() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && request.auth.token.email in ["akun-a@gmail.com", "akun-b@gmail.com"]
    && request.auth.token.uid in ["UID_AKUN_A", "UID_AKUN_B"];
}
```

lalu ganti semua pemakaian `isOwner()` dengan `isPemilikTerdaftar()`.

### 5.2 Ubah pemeriksaan di aplikasi

`AUTHORIZED_EMAIL` saat ini satu string dan dipakai di beberapa tempat, antara lain:

- `services/authService.js` — validasi email token Drive (`validasiEmailPemilikToken`), pesan
  penolakan, pemeriksaan setelah login (`onAuthStateChanged`), dan `hint` pada permintaan izin;
- `main.js` — mengisi teks `#authorized-owner-email` di layar galat konfigurasi.

Tambahkan daftar, misalnya `AUTHORIZED_EMAILS = ["akun-a@gmail.com", "akun-b@gmail.com"]`, lalu
ganti perbandingan tunggal menjadi pemeriksaan keanggotaan daftar. Tanpa perubahan ini, akun
kedua tetap dikeluarkan oleh aplikasi walau aturan Firestore sudah mengizinkannya.

### 5.3 Batasan yang harus diterima

| Batasan | Sebab |
|---|---|
| Berkas Drive hanya dapat dibuka akun yang mengunggahnya | `drive.file` memberi izin per akun + Client ID; akun kedua tidak otomatis berhak atas berkas akun pertama |
| Pratinjau/unduh/hapus berkas lama dapat gagal `403` di akun kedua | `driveFileId` menunjuk berkas milik akun pertama |
| Tidak ada penyelesaian konflik tulis | Dua perangkat dapat saling menimpa; Firestore memakai "tulisan terakhir menang" |
| Brankas hanya punya satu sandi utama | Kedua akun berbagi `pengaturan/brankas`; siapa pun yang tahu sandi dapat membuka semua entri |
| "Rahasia" tidak melindungi apa pun | Penanda hanya menyamarkan tampilan; akun kedua dapat membaca isi |
| Keluar otomatis & status otomatis berlaku per perangkat | Pengaturan lokal (tema, sidebar, sakelar status otomatis) tidak tersinkron |
| Pengingat cadangan dapat berbunyi ganda | Dicatat per perangkat |

Karena itu, untuk pemakaian bersama jangka panjang, **Skenario B** (proyek terpisah) atau
menetapkan satu akun sebagai satu-satunya pemilik dan akun lain memakai perangkat itu secara
bergantian (login–logout) lebih aman. Bila tetap memilih Skenario C, gunakan **profil peramban
terpisah** untuk masing-masing akun agar cache dan localStorage tidak tercampur.

---

## 6. Skenario D — akun sama di perangkat lain

Ini bukan "akun lain", tetapi sering tertukar dengan pertanyaan di atas. Tidak ada perubahan
kode dan tidak ada risiko data.

1. Buka `https://msgkuna.web.app` di perangkat baru, masuk dengan akun pemilik yang sama,
   lalu pasang sebagai PWA (menu peramban → *Instal aplikasi* / *Add to Home Screen*).
2. Data Firestore tampil otomatis (tersinkron lewat langganan realtime). Berkas Drive dapat
   dibuka karena akun dan Client ID sama.
3. Yang **tidak** ikut tersinkron dan perlu diatur ulang per perangkat: tema, status sidebar,
   sakelar *Status Kegiatan Otomatis*, pengingat cadangan, dan pengaturan hari libur lokal.
4. Brankas dan rahasia **terkunci** di perangkat baru sampai sandi dimasukkan; kunci hanya
   hidup di memori sesi.
5. Bila aplikasi menampilkan versi lama, tutup–buka PWA atau muat ulang sekali agar service
   worker versi baru terpasang.

---

## 7. Daftar titik identitas (ringkas)

| Berkas | Isi yang perlu diubah |
|---|---|
| `public/js/config/constants.js` | `AUTHORIZED_EMAIL` |
| `firestore.rules` | email `isOwner()`, `pemilikUid()` |
| `public/index.html` | subjudul login, `#authorized-owner-email`, `og:*` bila domain berubah |
| `public/js/config/firebase.js` | `firebaseConfig`, `GOOGLE_CLIENT_ID` (hanya bila proyek/OAuth berganti) |
| `.firebaserc`, `firebase.json` | project ID, target & site hosting (hanya bila proyek berganti) |
| `public/manifest.webmanifest` | nama/deskripsi/ikon bila rebranding |

Cara cepat menemukan sisa rujukan:

```bash
grep -rn "msgkuna\|641787111254\|msgkuna.app@gmail.com\|BL9TbJXX" public firestore.rules .firebaserc firebase.json
```

---

## 8. Daftar uji setelah akun berganti

- [ ] Login akun baru berhasil; akun lain (termasuk akun lama pada Skenario A) ditolak.
- [ ] Kegiatan, catatan, dokumen, foto, laporan tampil lengkap.
- [ ] Menyimpan kegiatan baru berhasil (bukan `permission-denied`).
- [ ] Brankas dapat dibuka dengan sandi yang diserahkan; *Ganti Sandi Utama* berhasil.
- [ ] Unggah dokumen baru → masuk ke `Agenda-Arsip/<Kategori>` milik akun baru.
- [ ] Unggah foto baru → masuk ke `Agenda-Arsip/Foto Kegiatan`.
- [ ] Pratinjau dokumen lama: catat mana yang gagal (berkas milik akun lama) dan putuskan
      langkah §3.5.
- [ ] Laporan baru membuat Google Sheets.
- [ ] Ekspor JSON dan *Cadangkan ke Drive* berhasil; *Pulihkan* mengisi pratinjau impor.
- [ ] Service worker memperbarui aplikasi (versi di Pengaturan = `VERSION` terbaru).

---

## 9. Kesalahan umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| "Akses ditolak. Akun … bukan pemilik aplikasi ini" | `AUTHORIZED_EMAIL` belum diubah / hosting lama | ubah konstanta, naikkan versi SW, deploy hosting |
| Login Google diblokir "Access blocked" | akun belum ada di **Test users** OAuth consent screen | tambahkan email di Google Cloud Console |
| `Missing or insufficient permissions` setelah login | `firestore.rules` belum di-deploy atau email/UID salah | deploy `--only firestore:rules`, periksa UID di Authentication |
| "Akses basis data ditolak…" padahal akun benar | bukan masalah login: field baru belum terdaftar di `hasOnly` | lengkapi `firestore.rules`, deploy ulang |
| Pratinjau/foto kosong, hapus berkas gagal | berkas Drive milik akun lama (`drive.file`) | lihat §3.5 |
| Aplikasi masih menampilkan data/versi lama | cache peramban + service worker | muat ulang, atau hapus data situs; untuk akun berbeda gunakan profil terpisah |
| Brankas tidak dapat dibuka | sandi utama lama tidak diketahui | tidak ada pemulihan; gunakan cadangan terenkripsi hanya bila sandi diketahui |

---

## 10. Catatan keamanan

- Membagikan akun (Skenario C) berarti membagikan **seluruh** data, termasuk arsip yang
  ditandai rahasia. Penanda rahasia tidak mengenkripsi isi (lihat kartu *Batas Item Rahasia*
  di Pengaturan dan butir 41 `RENCANA.md`).
- Brankas adalah satu-satunya bagian yang benar-benar terenkripsi. Kuncinya hanya ada di memori
  selama brankas terbuka, terkunci otomatis setelah 5 menit atau saat tab disembunyikan
  (v2.12.0), dan tidak dapat dipulihkan bila sandi lupa (butir 42 `RENCANA.md`).
- Cache luring Firestore dan service worker menyimpan salinan data di perangkat. Setelah
  serah terima, bersihkan data situs pada peramban yang dulu dipakai pemilik lama.
- Jangan mengganti OAuth Client ID tanpa alasan: izin `drive.file` terikat pada Client ID,
  sehingga Client ID baru membuat berkas lama tidak lagi terlihat oleh aplikasi.
