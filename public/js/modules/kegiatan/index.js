/**
 * Pintu publik Modul Kegiatan (Tahap 3e)
 * Menjaga API lama kegiatan.js tetap utuh agar konsumen (app, jadwal, laporan,
 * dashboard, dokumen, pengaturan, pencarian-global, sampah) tidak perlu diubah
 * pada tahap ini.
 */
export {
  manajerKategoriKegiatan,
  getDaftarKegiatan,
  getKegiatanJendela,
  getDaftarKegiatanDiSampah,
  hapusLunakKegiatan,
  pulihkanKegiatan,
  hapusPermanenKegiatan,
  isKegiatanSudahDimuat,
  onPerubahanKegiatan,
  ubahStatusKegiatanCepat,
  hitungKegiatanPemakaiServer,
  muatLebihBanyakKegiatan,
  ambilSemuaKegiatanSekaliPakai,
  ambilKegiatanRentangTanggal,
  sinkronkanJendelaTanggalKegiatan,
  // v2.18.1: langganan kegiatan per proyek agar timeline proyek utuh.
  sinkronkanLanggananKegiatanProyek,
  // v2.19.0: penanda listener kegiatan proyek sudah termuat (status proyek otomatis).
  isKegiatanProyekSudahDimuat,
  lepasLanggananKegiatanProyek,
} from "./state.js";

export {
  daftarkanPembukaDetailKegiatan,
  bukaModalFormKegiatan,
  bukaModalDuplikatKegiatan,
  bukaDialogHapusKegiatan,
  buatNotulensiUntukKegiatan,
  periksaDanBeritahuStatusKegiatan,
  terapkanFilterKategoriKegiatan,
  terapkanFilterStatusKegiatan,
  initHalamanKegiatan,
  subscribeKegiatan,
  unsubscribeKegiatan,
} from "./controller.js";

export { kelasBadgeStatus, renderDaftarKegiatan } from "./view.js";

// Perender kartu kegiatan bersama (v2.8.3), dipakai halaman Kegiatan & Jadwal.
export { renderKartuKegiatan } from "./kartu.js";

// Preferensi status otomatis (v2.9.0), dibaca/ditulis halaman Pengaturan.
export { statusOtomatisAktif, setelStatusOtomatis } from "./preferensi-otomatis.js";

// Pembantu format rentang tanggal (Tahap 8a) untuk konsumen di luar modul.
export { formatRentangTanggal, formatRentangTanggalSingkat } from "./format.js";

// Re-export seperti berkas lama (kegiatan.js baris 13) demi kompatibilitas.
export { DAFTAR_STATUS_KEGIATAN, UKURAN_HALAMAN_KEGIATAN } from "../../config/constants.js";
