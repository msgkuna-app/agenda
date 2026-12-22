/**
 * Pembantu format Modul Proyek (v2.18.0)
 * Fungsi murni tanpa DOM dan tanpa state: menyusun timeline kronologis,
 * menghitung rentang proyek, dan menomori hari kegiatan terhadap awal proyek.
 */
import { parseTanggal, akhiriRentang } from "../../util-tanggal.js";

/**
 * Menyalin daftar kegiatan lalu mengurutkannya secara kronologis:
 * tanggal naik, lalu jam mulai (kegiatan tanpa jam di akhir), lalu judul.
 * Kegiatan yang sudah dihapus selalu dibuang.
 * @param {Array<object>} daftarKegiatan
 * @returns {Array<object>}
 */
export function susunTimelineProyek(daftarKegiatan) {
  return (Array.isArray(daftarKegiatan) ? daftarKegiatan : [])
    .filter((item) => item && !item.dihapusAt)
    .slice()
    .sort((a, b) => {
      const tglA = String(a.tanggal || "");
      const tglB = String(b.tanggal || "");
      if (tglA !== tglB) return tglA.localeCompare(tglB);
      const jamA = String(a.waktuMulai || "99:99");
      const jamB = String(b.waktuMulai || "99:99");
      if (jamA !== jamB) return jamA.localeCompare(jamB);
      return String(a.judul || "").localeCompare(String(b.judul || ""), "id", {
        sensitivity: "base",
      });
    })
    .map((item) => ({ ...item }));
}

/**
 * Ringkasan rentang dan progres sebuah proyek. Rentang menggabungkan tanggal
 * proyek sendiri dengan seluruh tanggal kegiatan di timeline-nya, sehingga
 * timeline yang melampaui tanggal selesai proyek tetap terbaca utuh.
 * @param {object} proyek
 * @param {Array<object>} [timeline]
 * @returns {{
 *   mulai: string, selesai: string, jumlahKegiatan: number,
 *   jumlahSelesai: number, jumlahBerjalan: number,
 *   jumlahRencana: number, jumlahDibatalkan: number
 * }}
 */
export function hitungRentangProyek(proyek, timeline = []) {
  const ringkasan = {
    mulai: "",
    selesai: "",
    jumlahKegiatan: 0,
    jumlahSelesai: 0,
    jumlahBerjalan: 0,
    jumlahRencana: 0,
    jumlahDibatalkan: 0,
  };

  const catatTanggal = (mulai, selesai) => {
    const tglMulai = String(mulai || "");
    if (parseTanggal(tglMulai) && (!ringkasan.mulai || tglMulai < ringkasan.mulai)) {
      ringkasan.mulai = tglMulai;
    }
    const tglSelesai = akhiriRentang(tglMulai, selesai || "");
    if (parseTanggal(tglSelesai) && (!ringkasan.selesai || tglSelesai > ringkasan.selesai)) {
      ringkasan.selesai = tglSelesai;
    }
  };

  catatTanggal(proyek?.tanggal, proyek?.tanggalSelesai);
  (Array.isArray(timeline) ? timeline : []).forEach((kegiatan) => {
    catatTanggal(kegiatan?.tanggal, kegiatan?.tanggalSelesai);
    ringkasan.jumlahKegiatan += 1;
    if (kegiatan?.status === "Selesai") ringkasan.jumlahSelesai += 1;
    else if (kegiatan?.status === "Berjalan") ringkasan.jumlahBerjalan += 1;
    else if (kegiatan?.status === "Dibatalkan") ringkasan.jumlahDibatalkan += 1;
    else ringkasan.jumlahRencana += 1;
  });

  return ringkasan;
}

/**
 * Nomor hari sebuah tanggal terhadap tanggal mulai proyek (hari pertama = 1).
 * Mengembalikan 0 bila salah satu tanggal tidak sah.
 * @param {string} tanggalStr
 * @param {string} tanggalMulaiProyek
 * @returns {number}
 */
export function hariKeProyek(tanggalStr, tanggalMulaiProyek) {
  const acuan = parseTanggal(tanggalMulaiProyek);
  const target = parseTanggal(tanggalStr);
  if (!acuan || !target) return 0;
  return Math.round((target.getTime() - acuan.getTime()) / 86400000) + 1;
}
