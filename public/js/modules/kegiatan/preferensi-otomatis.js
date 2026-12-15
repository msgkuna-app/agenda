/**
 * Preferensi Status Otomatis (v2.9.0)
 *
 * Status kegiatan otomatis (v1.8.75) menulis data tanpa persetujuan. Sejak
 * v2.9.0 pemilik dapat mematikannya di Pengaturan. Preferensi disimpan di
 * perangkat saja (localStorage) dan bawaannya AKTIF agar perilaku lama tidak
 * berubah bagi yang tidak pernah membuka Pengaturan.
 *
 * Tanpa DOM; dibaca controller kegiatan dan ditulis controller pengaturan.
 */
import { KUNCI_STORAGE_STATUS_OTOMATIS } from "../../config/constants.js";

/**
 * @returns {boolean} true bila status otomatis boleh berjalan.
 */
export function statusOtomatisAktif() {
  try {
    const mentah = localStorage.getItem(KUNCI_STORAGE_STATUS_OTOMATIS);
    // Hanya nilai "0" yang mematikan; nilai rusak/kosong dianggap aktif.
    return mentah !== "0";
  } catch (_err) {
    return true;
  }
}

/**
 * Menyimpan pilihan pemilik.
 * @param {boolean} aktif
 * @returns {boolean} nilai yang benar-benar tersimpan (bila penyimpanan gagal,
 *   kembalikan nilai sebelumnya agar antarmuka tidak berbohong).
 */
export function setelStatusOtomatis(aktif) {
  try {
    localStorage.setItem(KUNCI_STORAGE_STATUS_OTOMATIS, aktif ? "1" : "0");
    return Boolean(aktif);
  } catch (_err) {
    return statusOtomatisAktif();
  }
}
