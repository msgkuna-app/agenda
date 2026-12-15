/**
 * Jam Acuan Jaringan (v2.9.0)
 *
 * Status kegiatan otomatis menilai jadwal memakai jam perangkat. Bila jam
 * perangkat salah (mis. baterai habis lalu tanggal mundur/naik), kegiatan bisa
 * ditandai "Selesai" padahal belum waktunya. Berkas ini membandingkan jam
 * perangkat dengan header `Date` dari server aplikasi sendiri (permintaan HEAD
 * ke halaman ini, satu origin sehingga header terbaca tanpa CORS).
 *
 * Aturan:
 * - Hasil di-cache `MASA_BERLAKU_CEK_JAM_MS` agar tidak memanggil jaringan
 *   setiap kali pemeriksaan status berjalan (interval 60 detik).
 * - Gagal memuat (luring, header tidak ada) -> `null`, artinya "tidak dapat
 *   diverifikasi"; pemanggil memutuskan sendiri apakah tetap berjalan.
 * - Tanpa DOM dan tanpa menulis apa pun.
 */
import {
  BATAS_WAKTU_CEK_JAM_MS,
  MASA_BERLAKU_CEK_JAM_MS,
} from "./config/constants.js";

let hasilTerakhir = null;
let waktuCekTerakhir = 0;
let permintaanBerjalan = null;

/**
 * @returns {{ selisihMs: number, waktuServerMs: number, waktuPerangkatMs: number } | null}
 *   `selisihMs` positif berarti jam perangkat lebih lambat dari server.
 */
export async function periksaJamPerangkat() {
  const sekarang = Date.now();
  if (hasilTerakhir && sekarang - waktuCekTerakhir < MASA_BERLAKU_CEK_JAM_MS) {
    return hasilTerakhir;
  }
  if (permintaanBerjalan) return permintaanBerjalan;

  const permintaan = (async () => {
    try {
      const pengendali = new AbortController();
      const timer = setTimeout(() => pengendali.abort(), BATAS_WAKTU_CEK_JAM_MS);
      let respons;
      try {
        // HEAD halaman sendiri: ringan, tidak memuat isi, dan selalu tersedia
        // selama aplikasi daring (pemeriksaan status memang dilewati saat luring).
        respons = await fetch(new URL("./", location.href), {
          method: "HEAD",
          cache: "no-store",
          signal: pengendali.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!respons || !respons.ok) return null;

      const headerTanggal = respons.headers.get("date");
      if (!headerTanggal) return null;
      const waktuServerMs = Date.parse(headerTanggal);
      if (!Number.isFinite(waktuServerMs)) return null;

      const waktuPerangkatMs = Date.now();
      hasilTerakhir = {
        selisihMs: waktuServerMs - waktuPerangkatMs,
        waktuServerMs,
        waktuPerangkatMs,
      };
      waktuCekTerakhir = waktuPerangkatMs;
      return hasilTerakhir;
    } catch (_err) {
      return null;
    } finally {
      permintaanBerjalan = null;
    }
  })();

  permintaanBerjalan = permintaan;
  return permintaan;
}

/** Menghapus cache agar pemeriksaan berikutnya memanggil jaringan lagi. */
export function lupakanHasilCekJam() {
  hasilTerakhir = null;
  waktuCekTerakhir = 0;
}
