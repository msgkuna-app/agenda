/**
 * State Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Satu objek state agar modul tampilan, dialog, dan controller berbagi nilai
 * yang sama tanpa variabel global tersebar.
 */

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
