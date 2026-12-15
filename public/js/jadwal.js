/**
 * Pintu publik Halaman Jadwal (v2.8.3)
 *
 * Berkas ini dulu memuat seluruh logika halaman jadwal (±960 baris). Sejak
 * v2.8.3 isinya dipecah ke folder `jadwal/`; berkas ini hanya menjadi pintu
 * re-export agar pemakai lama (main.js, dashboard, pengaturan) tidak berubah.
 *
 *   jadwal/format.js      pembantu format tanggal & pengurutan
 *   jadwal/state.js       state modul (mode tampilan, bulan, tanggal, dialog)
 *   jadwal/kerangka.js    kerangka section + kotak galat
 *   jadwal/kalender.js    sel bulan, pengelompokan per tanggal, grid kalender
 *   jadwal/panel-tanggal.js  panel tanggal terpilih
 *   jadwal/agenda.js      Daftar Agenda 30 hari
 *   jadwal/detail.js      dialog rincian kegiatan
 *   jadwal/controller.js  perakit + event + langganan
 */
export {
  initHalamanJadwal,
  renderHalamanJadwal,
  bukaJadwalPadaTanggal,
  resetHalamanJadwalSaatKeluar
} from "./jadwal/controller.js";

export { bukaDialogDetailKegiatan } from "./jadwal/detail.js";

export {
  formatTanggalLengkapIndonesia,
  formatTanggalRingkasIndonesia,
  urutkanKegiatanKronologis
} from "./jadwal/format.js";
