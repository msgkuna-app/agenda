/**
 * State Halaman Jadwal (v2.8.3: dipisah dari jadwal.js)
 * Satu objek state modul agar modul kalender, agenda, panel tanggal, dialog
 * rincian, dan controller membaca/menulis nilai yang sama tanpa variabel global.
 */
import { hariIni, parseTanggal } from "../util-tanggal.js";

export const state = {
  modeTampilan: "kalender", // "kalender" | "agenda"
  tahun: 2026,
  bulan: 0,
  tanggalTerpilih: "",
  detailTerbuka: false,
  detailModalSudahDiikat: false,
  jadwalSudahDiikat: false,
  idDetailAktif: null,
  fokusSebelumDetail: null
};

export function inisialisasiStateTanggalAwal() {
  const strHariIni = hariIni();
  const objHariIni = parseTanggal(strHariIni);
  state.tanggalTerpilih = strHariIni;
  if (objHariIni) {
    state.tahun = objHariIni.getFullYear();
    state.bulan = objHariIni.getMonth();
  }
}
