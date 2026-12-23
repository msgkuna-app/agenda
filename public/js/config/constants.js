/**
 * Konstanta aplikasi terpusat (Tahap 1). TANPA impor — aturan #4.
 * Berkas lain mengimpor dari sini; jangan menulis ulang literal yang sama di modul.
 */

// Identitas pemilik & OAuth (firestore.rules tetap memuat email pemilik sendiri; ubah keduanya bersamaan)
export const AUTHORIZED_EMAIL = "msgkuna.app@gmail.com";
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

// Endpoint API Google
export const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
export const DRIVE_ABOUT_API = "https://www.googleapis.com/drive/v3/about";
export const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
export const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

// Google Drive: nama folder, MIME, unggah resumable
export const NAMA_FOLDER_INDUK = "Agenda-Arsip";
export const NAMA_FOLDER_TANPA_KATEGORI = "Tanpa Kategori";
export const NAMA_FOLDER_FOTO = "Foto Kegiatan";
// Subfolder cadangan JSON otomatis/manual ke Google Drive (v1.8.76).
// ID folder ini sengaja TIDAK disimpan di dokumen pengaturan/drive agar
// aturan Firestore tidak perlu diubah; folder dicari berdasarkan nama.
export const NAMA_FOLDER_CADANGAN = "Cadangan";
export const MIME_TYPE_FOLDER_DRIVE = "application/vnd.google-apps.folder";
export const MIME_TYPE_GOOGLE_DOCS = "application/vnd.google-apps.document";
export const AMBANG_UNGGAH_RESUMABLE_BYTES = 5 * 1024 * 1024;
export const UKURAN_POTONGAN_RESUMABLE_BYTES = 2 * 1024 * 1024;
export const MAKS_PERCOBAAN_RETRY = 5;
export const JEDA_RETRY_DASAR_MS = 1000;
export const MAKS_UKURAN_BERKAS_MB = 100;
export const JEDA_RAPIKAN_MS = 280;

// Token Drive (hanya di memori)
export const MARGIN_KEDALUWARSA_MS = 2 * 60 * 1000;
export const INTERVAL_CEK_TOKEN_DRIVE_MS = 30 * 1000;
export const STORAGE_TOKEN_KEY_LAMA = "agenda_arsip_drive_token";
export const STORAGE_TOKEN_TS_KEY_LAMA = "agenda_arsip_drive_token_ts";

// Kunci localStorage / sessionStorage.
// Sumber tunggalnya adalah atribut pada <html> di index.html (data-kunci-*), karena
// js/boot-tema.js berjalan sebagai skrip klasik sebelum modul apa pun dimuat dan tidak
// bisa mengimpor berkas ini. Literal di bawah hanya jaring pengaman bila atribut tidak ada
// (mis. dokumen lama yang masih tersimpan di cache) — jangan mengubahnya tanpa mengubah
// index.html juga.
function kunciDariHtml(namaAtribut, cadangan) {
  try {
    const nilai = document.documentElement.getAttribute(namaAtribut);
    return nilai || cadangan;
  } catch (_e) {
    return cadangan;
  }
}

export const STORAGE_KEY_TEMA = kunciDariHtml("data-kunci-tema", "agenda_arsip_tema");
export const STORAGE_SIDEBAR_KEY = kunciDariHtml("data-kunci-sidebar", "agenda_arsip_sidebar");
// Sakelar latar kosmis (v2.15.0). Bawaan aktif: latar kosmis tampil secara
// otomatis pada tema gelap; pemilik dapat mematikannya di Pengaturan.
export const KUNCI_STORAGE_KOSMOS = kunciDariHtml("data-kunci-kosmos", "agenda_arsip_latar_kosmis");
export const KUNCI_STORAGE_TAMPILAN_HARI_INI = "agenda_arsip_dashboard_hari_ini";
export const KUNCI_TUNDA_UPDATE_SW = "agenda_arsip_update_ditunda";
export const KUNCI_STORAGE_CADANGAN_TERAKHIR = "agenda_arsip_cadangan_terakhir";
export const KUNCI_STORAGE_CADANGAN_INTERVAL = "agenda_arsip_cadangan_interval";
export const KUNCI_STORAGE_CADANGAN_TUNDA = "agenda_arsip_cadangan_tunda_sampai";
export const KUNCI_STORAGE_HARI_LIBUR = "agenda_arsip_hari_libur";
// Tab Pengaturan terakhir yang dibuka (v2.13.2), diingat per perangkat.
export const KUNCI_STORAGE_TAB_PENGATURAN = "agenda_arsip_tab_pengaturan";
// Tab status proyek terakhir yang dibuka di halaman Proyek (v2.19.0).
export const KUNCI_STORAGE_TAB_PROYEK = "agenda_arsip_tab_proyek";
// Riwayat pencarian global (v1.8.80): maksimal lima kueri terakhir, per perangkat.
export const KUNCI_STORAGE_RIWAYAT_PENCARIAN = "agenda_arsip_riwayat_pencarian";
export const MAKS_RIWAYAT_PENCARIAN = 5;
// Cache API untuk titipan Web Share Target (v1.8.81). Nama cache juga ditulis
// sebagai literal di sw.js (skrip klasik tidak dapat mengimpor konstanta ini).
export const NAMA_CACHE_SHARE_TARGET = "agenda-arsip-share-target";
export const PATH_CACHE_SHARE_TARGET = "/__share-target-payload__";
// Perkiraan pemakaian Firestore yang dihitung di perangkat (v1.8.79).
// Harian disimpan di localStorage, sesi berjalan di sessionStorage.
export const KUNCI_STORAGE_PEMAKAIAN_LOKAL_FIRESTORE = "agenda_arsip_pemakaian_lokal_firestore";
export const KUNCI_SESSION_PEMAKAIAN_LOKAL_FIRESTORE = "agenda_arsip_pemakaian_lokal_firestore_sesi";
// Sakelar status kegiatan otomatis (v2.9.0). Bawaan: aktif, agar perilaku lama
// tetap berlaku sampai pemilik mematikannya di Pengaturan.
export const KUNCI_STORAGE_STATUS_OTOMATIS = "agenda_arsip_status_otomatis";
// Pelindung jam perangkat yang salah (v2.9.0): selisih dengan jam server
// (header `Date` dari halaman aplikasi sendiri) di atas batas ini membuat
// status otomatis dilewati, karena tanggal kegiatan dapat dinilai "sudah lewat"
// padahal belum.
export const SELISIH_JAM_MAKS_MS = 10 * 60 * 1000;
// Hasil pemeriksaan jam di-cache agar tidak memanggil jaringan setiap menit.
export const MASA_BERLAKU_CEK_JAM_MS = 30 * 60 * 1000;
export const BATAS_WAKTU_CEK_JAM_MS = 5000;
// Masa simpan hasil "Cari di semua data (termasuk server)" (v2.9.1). Lewat
// batas ini pencarian masih menampilkan data lama tetapi diberi tombol muat
// ulang — tidak dimuat ulang otomatis agar kuota baca Firestore terkendali.
export const WAKTU_KEDALUWARSA_DATA_PENCARIAN_MS = 10 * 60 * 1000;
// Jumlah berkas cadangan JSON yang disimpan di folder Drive "Cadangan".
// Berkas yang lebih lama dipindahkan ke Sampah Google Drive (bukan dihapus permanen).
export const MAKS_BERKAS_CADANGAN_DRIVE = 12;

// Ukuran halaman & batas operasi
export const UKURAN_HALAMAN_KEGIATAN = 50;
// Jumlah tahun terakhir yang ditawarkan pada pemilih "Arsip Tahun" halaman Kegiatan (v1.8.76).
export const TAHUN_ARSIP_TERSEDIA = 10;
export const UKURAN_HALAMAN_CATATAN = 100;
export const UKURAN_HALAMAN_DOKUMEN = 100;
export const UKURAN_HALAMAN_FOTO = 200;
export const BATAS_OPERASI_BATCH = 500;
export const TIGA_PULUH_HARI_MS = 30 * 24 * 60 * 60 * 1000;
export const SATU_HARI_MS = 24 * 60 * 60 * 1000;
export const INTERVAL_CEK_UPDATE_SW_MS = 60 * 60 * 1000;

// Selang pemeriksaan otomatis status kegiatan terhadap jadwalnya (v1.8.75).
// Pemeriksaan hanya menulis ke Firestore bila ada status yang benar-benar
// berubah, sehingga interval satu menit tidak menambah tulis secara berarti.
export const INTERVAL_PERIKSA_STATUS_KEGIATAN_MS = 60 * 1000;

// Keluar otomatis karena tidak ada aktivitas (v1.8.77). Sesi berakhir setelah
// 30 menit tanpa sentuhan/ketikan; peringatan muncul 2 menit sebelumnya.
export const JEDA_KELUAR_OTOMATIS_MS = 30 * 60 * 1000;
export const JEDA_PERINGATAN_KELUAR_OTOMATIS_MS = 2 * 60 * 1000;

// Kompresi foto sebelum diunggah ke Drive (v1.8.77): sisi terpanjang dipotong
// ke nilai ini, foto kecil/sudah kecil dilewati agar tidak kehilangan mutu.
export const MAKS_SISI_KOMPRESI_FOTO_PX = 1600;
export const KUALITAS_KOMPRESI_FOTO = 0.82;
export const AMBANG_KOMPRESI_FOTO_BYTES = 350 * 1024;

// Batas pengaman jumlah hari yang diurai dari satu kegiatan berturutan. Dipakai
// bersama oleh penyusun laporan (jendela pengambilan dimundurkan sejauh ini),
// pilihan hari lampiran, dan pemecahan kartu per hari di halaman Kegiatan agar
// salah isian (mis. tanggal selesai bertahun-tahun) tidak membebani antarmuka.
// v2.20.0: dinaikkan dari 120 ke 400 karena kegiatan berdurasi panjang (lebih
// dari 200 hari) sebelumnya terpotong separuh. Kalender Jadwal sendiri kini
// hanya mengurai hari-hari yang tampil di grid bulan aktif (tanpa batas ini).
export const MAKS_HARI_RENTANG = 400;

// Kriptografi brankas kata sandi & sandi rahasia (v2.2.0).
// Kunci AES-GCM diturunkan dari sandi utama via PBKDF2-SHA256; sandi utama
// TIDAK pernah disimpan, hanya hash verifikasinya (garam + turunan PBKDF2).
export const ITERASI_PBKDF2 = 210000;
export const PANJANG_GARAM_BYTES = 16;
export const PANJANG_IV_BYTES = 12;

// Pencarian global
export const DEBOUNCE_DELAY_MS = 120;
export const BATAS_HASIL_PER_KELOMPOK = 5;
export const MAKS_PANJANG_CUPLIKAN = 90;

// Nilai domain
export const JENIS_CATATAN_SINGKAT = "singkat";
export const JENIS_CATATAN_GDOC = "gdoc";

// Batas panjang isi catatan (v2.14.2). Sama dengan batas aturan Firestore
// (`strOps(..., 'isi', 100000)`), sehingga teks sepanjang ini tetap tersimpan
// dan tidak terpotong diam-diam oleh aplikasi.
export const MAKS_PANJANG_ISI_CATATAN = 100000;

// "Dibatalkan" adalah status akhir pilihan pengguna. Status otomatis tidak
// pernah mengubahnya (lihat modules/kegiatan/otomatis.js).
export const DAFTAR_STATUS_KEGIATAN = Object.freeze(["Rencana", "Berjalan", "Selesai", "Dibatalkan"]);

export const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";

// Nama koleksi & dokumen pengaturan Firestore (harus sama dengan firestore.rules)
export const KOLEKSI = Object.freeze({
  KEGIATAN: "kegiatan",
  PROYEK: "proyek",
  KATEGORI_KEGIATAN: "kategoriKegiatan",
  DOKUMEN: "dokumen",
  KATEGORI_DOKUMEN: "kategoriDokumen",
  CATATAN: "catatan",
  LAPORAN: "laporan",
  PENGATURAN: "pengaturan",
  FOTO: "foto",
  LOKASI: "lokasi",
  KATA_SANDI: "kataSandi"
});
export const DOK_PENGATURAN = Object.freeze({
  CADANGAN: "cadangan",
  DRIVE: "drive",
  HARI_LIBUR: "hariLibur",
  BRANKAS: "brankas",
  RAHASIA: "rahasia"
});

// Koleksi yang memakai hapus lunak (dihapusAt) beserta label tampilannya.
// Dipakai bersama oleh: pemeriksa migrasi di Pengaturan dan halaman Sampah.
// Sejak Tahap D (v1.8.45) seluruh kueri daftar juga menyaring where("dihapusAt","==",null).
// Urutan di sini = urutan tampilan Sampah.
export const KOLEKSI_HAPUS_LUNAK = Object.freeze([
  Object.freeze({ key: KOLEKSI.KEGIATAN, label: "Kegiatan", satuan: "kegiatan" }),
  Object.freeze({ key: KOLEKSI.PROYEK, label: "Proyek", satuan: "proyek" }),
  Object.freeze({ key: KOLEKSI.CATATAN, label: "Catatan", satuan: "catatan" }),
  Object.freeze({ key: KOLEKSI.DOKUMEN, label: "Dokumen", satuan: "dokumen" }),
  Object.freeze({ key: KOLEKSI.FOTO, label: "Foto", satuan: "foto" }),
  Object.freeze({ key: KOLEKSI.LAPORAN, label: "Laporan", satuan: "laporan" })
]);

// Brankas: penguncian otomatis (v2.12.0). Brankas terkunci setelah 5 menit tanpa interaksi,
// lebih singkat dari keluar-otomatis 30 menit, dan langsung terkunci saat tab disembunyikan.
export const JEDA_AUTO_KUNCI_BRANKAS_MS = 5 * 60 * 1000;
// Jeda sebelum papan klip dikosongkan setelah "Salin" kata sandi.
export const JEDA_KOSONGKAN_PAPAN_KLIP_MS = 30 * 1000;

// Versi cadangan bila sw.js tidak terbaca. WAJIB sama dengan VERSION di sw.js (skrip klasik, tidak bisa mengimpor).
export const VERSI_CADANGAN_SW = "agenda-arsip-v2.20.0";

// Batas paket gratis Firestore (Spark). Nilai teks dipakai pada kartu "Kapasitas Layanan"
// di Pengaturan; nilai angka dipakai untuk menghitung persentase perkiraan pemakaian lokal.
export const KUOTA_FIRESTORE_SPARK = Object.freeze({
  penyimpanan: "1 GiB",
  bacaPerHari: "50.000",
  tulisPerHari: "20.000",
  hapusPerHari: "20.000",
  keluarPerBulan: "10 GiB",
});
export const KUOTA_FIRESTORE_SPARK_ANGKA = Object.freeze({
  penyimpananByte: 1024 * 1024 * 1024,
  bacaPerHari: 50000,
  tulisPerHari: 20000,
  hapusPerHari: 20000,
});

// Zona waktu resmi perhitungan kuota harian Firestore (reset tengah malam waktu Pasifik)
export const ZONA_WAKTU_KUOTA_FIRESTORE = "America/Los_Angeles";
