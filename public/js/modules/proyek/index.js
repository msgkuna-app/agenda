/**
 * Pintu publik Modul Proyek (v2.18.0)
 * Re-export API modul proyek untuk konsumen luar (main.js, kegiatan, jadwal,
 * pengaturan/cadangan, sampah). Jangan mengimpor index ini dari dalam modul
 * proyek sendiri agar tidak terjadi lingkaran impor.
 */
export {
  getDaftarProyek,
  getProyekById,
  isProyekSudahDimuat,
  onPerubahanProyek,
  beritahuPerubahanProyek,
  tambahProyek,
  ubahProyek,
  hapusLunakProyek,
  pulihkanProyek,
  hapusPermanenProyek,
} from "./state.js";

export {
  pastikanKerangkaHalamanProyek,
  renderHalamanProyek,
  tampilkanGalatHalamanProyek,
  setPesanGalatFormProyek,
} from "./view.js";

export {
  bukaModalFormProyek,
  initHalamanProyek,
  periksaDanBeritahuStatusProyek,
  subscribeProyek,
  lepasProyek,
} from "./controller.js";

export {
  susunTimelineProyek,
  hitungRentangProyek,
  hariKeProyek,
} from "./format.js";
