/**
 * State Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Satu objek state agar modul tampilan, dialog, dan controller berbagi nilai
 * yang sama tanpa variabel global tersebar.
 */
import { WAKTU_KEDALUWARSA_DATA_PENCARIAN_MS } from "../config/constants.js";

export function buatPenyediaDataKosong() {
  return {
    getDaftarKegiatan: () => [],
    getDaftarCatatan: () => [],
    getDaftarDokumen: () => [],
  };
}

export const state = {
  penyediaData: buatPenyediaDataKosong(),
  dataLengkapSemua: null,
  waktuMuatDataLengkap: 0,
  sedangMemuatDataLengkap: false,
  penanganPilihHasil: null,
  dialogTerbuka: false,
  pemicuFokusTerakhir: null,
  timerDebouncePencarian: null,
  kueriAktif: "",
  daftarElemenPilihan: [],
  indeksPilihanAktif: -1,
  listenerKeyboardGlobalTerdaftar: false,
};

/** true bila data pencarian penuh sudah dimuat tetapi umurnya lewat batas (v2.9.1). */
export function dataLengkapKedaluwarsa() {
  if (!state.dataLengkapSemua || !state.waktuMuatDataLengkap) return false;
  return Date.now() - state.waktuMuatDataLengkap > WAKTU_KEDALUWARSA_DATA_PENCARIAN_MS;
}
