/**
 * Pembantu format Halaman Jadwal (v2.8.3: dipisah dari jadwal.js)
 * Fungsi murni tanpa DOM dan tanpa state. Nama hari/bulan diambil dari
 * util-html.js (sumber kebenaran yang sama dengan modul lain).
 */
import { parseTanggal } from "../util-tanggal.js";
import { NAMA_HARI, NAMA_BULAN, NAMA_BULAN_PENDEK } from "../util-html.js";

// Kolom kalender dimulai dari hari Senin (0 = Senin ... 6 = Minggu)
export const KOLOM_HARI_SENIN = Object.freeze([
  { penuh: "Senin", pendek: "Sen" },
  { penuh: "Selasa", pendek: "Sel" },
  { penuh: "Rabu", pendek: "Rab" },
  { penuh: "Kamis", pendek: "Kam" },
  { penuh: "Jumat", pendek: "Jum" },
  { penuh: "Sabtu", pendek: "Sab" },
  { penuh: "Minggu", pendek: "Min" }
]);

export function formatTanggalLengkapIndonesia(tanggalStr) {
  const obj = parseTanggal(tanggalStr);
  if (!obj) return tanggalStr || "-";
  return `${NAMA_HARI[obj.getDay()]}, ${obj.getDate()} ${NAMA_BULAN[obj.getMonth()]} ${obj.getFullYear()}`;
}

export function formatTanggalRingkasIndonesia(tanggalStr) {
  const obj = parseTanggal(tanggalStr);
  if (!obj) return tanggalStr || "-";
  const indeksSenin = (obj.getDay() + 6) % 7;
  return `${KOLOM_HARI_SENIN[indeksSenin].pendek}, ${obj.getDate()} ${NAMA_BULAN_PENDEK[obj.getMonth()]} ${obj.getFullYear()}`;
}

export function urutkanKegiatanKronologis(daftar) {
  return [...daftar].sort((a, b) => {
    const tglA = a.tanggal || "";
    const tglB = b.tanggal || "";
    if (tglA !== tglB) return tglA.localeCompare(tglB);
    const jamA = a.waktuMulai || "99:99";
    const jamB = b.waktuMulai || "99:99";
    if (jamA !== jamB) return jamA.localeCompare(jamB);
    return String(a.judul || "").localeCompare(String(b.judul || ""), "id", { sensitivity: "base" });
  });
}
