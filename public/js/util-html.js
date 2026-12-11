/**
 * Modul Utilitas HTML, Ikon SVG, dan Teks Kalender Indonesia (Fase 7A)
 * Menyediakan helper terpusat untuk:
 * - escapeHtml (mengamankan & < > " ' dan `)
 * - escapeAtribut
 * - svgIkon (pembangkit elemen SVG inline standar)
 * - Konstanta nama hari dan bulan Indonesia (lengkap & pendek)
 */

/**
 * Mengamankan teks sebelum disisipkan ke HTML untuk mencegah XSS.
 * Meng-escape: & < > " ' dan tanda backtick (`)
 * @param {unknown} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

/**
 * Mengamankan nilai atribut HTML.
 * @param {unknown} str
 * @returns {string}
 */
export function escapeAtribut(str) {
  return escapeHtml(str);
}

/**
 * Menghasilkan string elemen SVG inline dengan atribut standar aplikasi.
 * @param {string} isi - Path atau elemen SVG di dalam tag <svg>
 * @param {number} [uk=18] - Lebar dan tinggi SVG
 * @param {number} [tebal=2] - Nilai stroke-width
 * @param {string} [cls=""] - Nama class tambahan jika ada
 * @returns {string}
 */
export function svgIkon(isi, uk = 18, tebal = 2, cls = "") {
  const classAttr = cls ? ` class="${escapeHtml(cls)}"` : "";
  return `<svg${classAttr} viewBox="0 0 24 24" width="${uk}" height="${uk}" fill="none" stroke="currentColor" stroke-width="${tebal}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${isi}</svg>`;
}

export const NAMA_HARI_LENGKAP = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export const NAMA_HARI = NAMA_HARI_LENGKAP;

export const NAMA_BULAN_LENGKAP = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const NAMA_BULAN = NAMA_BULAN_LENGKAP;

export const NAMA_HARI_PENDEK = [
  "Min",
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
];

export const NAMA_BULAN_PENDEK = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/**
 * Pola pasangan koordinat desimal "lintang, bujur" di dalam teks lokasi,
 * mis. "-6.2000,106.8166" atau "(-6.2000, 106.8166)".
 */
const POLA_KOORDINAT = /(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/;

/**
 * Mengambil koordinat "lintang,bujur" yang sah dari teks lokasi, atau null.
 * Wajib ada minimal satu angka desimal agar alamat seperti "Ruang 3, 5"
 * tidak salah dibaca sebagai koordinat.
 * @param {string} lokasi
 * @returns {string|null} "lat,lng" ternormalisasi, atau null
 */
export function ekstrakKoordinatLokasi(lokasi) {
  const bersih = String(lokasi || "").trim();
  if (!bersih) return null;
  const cocok = bersih.match(POLA_KOORDINAT);
  if (!cocok) return null;
  if (!cocok[1].includes(".") && !cocok[2].includes(".")) return null;
  const lat = Number.parseFloat(cocok[1]);
  const lng = Number.parseFloat(cocok[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return `${lat},${lng}`;
}

/**
 * Teks lokasi untuk DITAMPILKAN: bagian koordinat dibuang sehingga yang
 * terlihat hanya nama lokasi. Bila tidak memuat koordinat, dikembalikan apa adanya.
 * @param {string} lokasi
 * @returns {string}
 */
export function namaTampilLokasi(lokasi) {
  const bersih = String(lokasi || "").trim();
  if (!bersih || !ekstrakKoordinatLokasi(bersih)) return bersih;
  const hasil = bersih
    .replace(POLA_KOORDINAT, " ")
    .replace(/[（(]\s*[)）]/g, " ")
    .replace(/(\s*,\s*)+$/g, "")
    .replace(/\s*,\s*(?=,)/g, "")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return hasil || bersih;
}

/**
 * Tautan lokasi pada Google Maps (v1.8.77; koordinat sejak v2.8.0). Bila teks
 * lokasi memuat koordinat (mis. "Kantor Pusat (-6.2,106.8)"), tautan mengacu ke
 * KOORDINAT itu; bila tidak, teks dipakai sebagai kueri pencarian seperti dulu.
 * @param {string} lokasi
 * @returns {string} URL, atau "" bila lokasi kosong
 */
export function tautanLokasiPeta(lokasi) {
  const bersih = String(lokasi || "").trim();
  if (!bersih) return "";
  const kueri = ekstrakKoordinatLokasi(bersih) || bersih;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(kueri)}`;
}

/**
 * Menyusun nilai kolom Lokasi dari sebuah pintasan (v2.8.1). Bila `isi` pintasan
 * HANYA berupa koordinat, nama pintasan ditambahkan di depan ("Nama (lat,lng)")
 * sehingga kartu menampilkan nama dan tautan peta mengacu ke koordinat. Bila
 * `isi` sudah memuat teks lain (mis. alamat), dipakai apa adala.
 * @param {string} nama - Nama pintasan
 * @param {string} isi - Isi lokasi (alamat/koordinat)
 * @returns {string} nilai untuk diisikan ke kolom Lokasi
 */
export function susunLokasiDariPintasan(nama, isi) {
  const namaBersih = String(nama || "").trim();
  const isiBersih = String(isi || "").trim();
  if (!isiBersih) return namaBersih;
  const koordinat = ekstrakKoordinatLokasi(isiBersih);
  if (!koordinat || !namaBersih) return isiBersih;
  const sisa = isiBersih
    .replace(POLA_KOORDINAT, " ")
    .replace(/[（(]\s*[)）]/g, " ")
    .replace(/[\s,]+/g, " ")
    .trim();
  if (sisa) return isiBersih;
  return `${namaBersih} (${koordinat})`;
}