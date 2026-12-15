/**
 * Riwayat Pencarian (v2.8.3: dipisah dari pencarian-global.js)
 * Disimpan di perangkat saja (localStorage). Nilai disimpan apa adanya (hanya
 * spasi dirapikan); pemeriksaan duplikat memakai normalisasiTeks agar "Rapat"
 * dan "rapat" tidak muncul dua kali.
 */
import { KUNCI_STORAGE_RIWAYAT_PENCARIAN, MAKS_RIWAYAT_PENCARIAN } from "../config/constants.js";
import { normalisasiTeks } from "./kueri.js";

export function bacaRiwayatPencarian() {
  try {
    const mentah = localStorage.getItem(KUNCI_STORAGE_RIWAYAT_PENCARIAN);
    if (!mentah) return [];
    const data = JSON.parse(mentah);
    if (!Array.isArray(data)) return [];
    return data
      .map((item) => String(item || "").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, MAKS_RIWAYAT_PENCARIAN);
  } catch (_err) {
    return [];
  }
}

function simpanRiwayatPencarian(daftar) {
  try {
    localStorage.setItem(
      KUNCI_STORAGE_RIWAYAT_PENCARIAN,
      JSON.stringify(Array.isArray(daftar) ? daftar.slice(0, MAKS_RIWAYAT_PENCARIAN) : [])
    );
  } catch (_err) {
    // localStorage penuh/diblokir: riwayat hanya tidak tersimpan.
  }
}

export function catatRiwayatPencarian(kueri) {
  const bersih = String(kueri || "").replace(/\s+/g, " ").trim();
  if (!bersih) return;
  const kunci = normalisasiTeks(bersih);
  const tanpaDuplikat = bacaRiwayatPencarian().filter(
    (item) => normalisasiTeks(item) !== kunci
  );
  simpanRiwayatPencarian([bersih, ...tanpaDuplikat].slice(0, MAKS_RIWAYAT_PENCARIAN));
}

export function hapusRiwayatPencarian() {
  simpanRiwayatPencarian([]);
}
