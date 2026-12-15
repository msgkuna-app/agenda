/**
 * Mesin Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Fungsi murni: normalisasi teks, pencarian pada kegiatan/catatan/dokumen,
 * cuplikan, dan sorotan kata kunci. Tanpa DOM dan tanpa state.
 */
import { BATAS_HASIL_PER_KELOMPOK, MAKS_PANJANG_CUPLIKAN } from "../config/constants.js";
import { namaTampilLokasi } from "../util-html.js";
import { apakahRahasiaTerbuka } from "../modules/rahasia/index.js";

/**
 * Normalisasi teks: huruf kecil, pangkas spasi, hilangkan tanda diakritik.
 * @param {unknown} str
 * @returns {string}
 */
export function normalisasiTeks(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Membersihkan tag HTML dari string isi catatan.
 * @param {string} htmlStr
 * @returns {string}
 */
function bersihkanHtml(htmlStr) {
  if (!htmlStr) return "";
  return String(htmlStr)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Menyorot kata kueri pada teks yang SUDAH di-escape menggunakan elemen <mark>.
 * @param {string} teksEscaped
 * @param {string[]} kataKueri
 * @returns {string}
 */
export function sorotKata(teksEscaped, kataKueri) {
  if (!teksEscaped || !kataKueri || kataKueri.length === 0) return teksEscaped;
  const kataUnik = [...new Set(kataKueri.map((k) => k.trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  if (kataUnik.length === 0) return teksEscaped;

  const pola = kataUnik
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(`(${pola})`, "gi");
  return teksEscaped.replace(regex, "<mark>$1</mark>");
}

/**
 * Mengekstrak cuplikan sekitar 90 karakter di sekitar kemunculan kata pertama.
 * @param {string} teksAsli
 * @param {string[]} kataKueri
 * @param {number} maksKarakter
 * @returns {string}
 */
function buatCuplikan(teksAsli, kataKueri, maksKarakter = MAKS_PANJANG_CUPLIKAN) {
  const bersih = String(teksAsli || "").replace(/\s+/g, " ").trim();
  if (!bersih) return "";
  if (bersih.length <= maksKarakter) return bersih;

  const teksNorm = normalisasiTeks(bersih);
  let posPertama = -1;
  let panjangKata = 0;

  for (const kata of kataKueri) {
    const idx = teksNorm.indexOf(kata);
    if (idx !== -1 && (posPertama === -1 || idx < posPertama)) {
      posPertama = idx;
      panjangKata = kata.length;
    }
  }

  if (posPertama === -1) {
    return `${bersih.slice(0, maksKarakter - 1).trimEnd()}…`;
  }

  const sisa = maksKarakter - panjangKata;
  const sebelum = Math.floor(sisa * 0.4);
  const sesudah = sisa - sebelum;

  let mulai = Math.max(0, posPertama - sebelum);
  let akhir = Math.min(bersih.length, posPertama + panjangKata + sesudah);

  // Sesuaikan ke batas kata jika memungkinkan
  if (mulai > 0) {
    const spasiSebelum = bersih.indexOf(" ", mulai);
    if (spasiSebelum !== -1 && spasiSebelum < posPertama) {
      mulai = spasiSebelum + 1;
    }
  }
  if (akhir < bersih.length) {
    const spasiSesudah = bersih.lastIndexOf(" ", akhir);
    if (spasiSesudah !== -1 && spasiSesudah > posPertama + panjangKata) {
      akhir = spasiSesudah;
    }
  }

  let hasil = bersih.slice(mulai, akhir).trim();
  if (mulai > 0) hasil = `…${hasil}`;
  if (akhir < bersih.length) hasil = `${hasil}…`;

  return hasil;
}

/**
 * Fungsi murni pencarian global pada kegiatan, catatan, dan dokumen.
 * @param {string} kueri
 * @param {{ kegiatan?: any[], catatan?: any[], dokumen?: any[] }} sumber
 * @returns {{
 *   kegiatan: { total: number, items: any[] },
 *   catatan: { total: number, items: any[] },
 *   dokumen: { total: number, items: any[] }
 * }}
 */
export function cariGlobal(kueri, sumber = {}) {
  const kueriNorm = normalisasiTeks(kueri);
  const kataKueri = kueriNorm.split(/\s+/).filter(Boolean);

  const hasilKosong = {
    kegiatan: { total: 0, items: [] },
    catatan: { total: 0, items: [] },
    dokumen: { total: 0, items: [] },
  };

  if (kataKueri.length === 0) {
    return hasilKosong;
  }

  const daftarKeg = (Array.isArray(sumber.kegiatan) ? sumber.kegiatan : []).filter(
    (it) => !(it.rahasia === true && !apakahRahasiaTerbuka())
  );
  const daftarCat = (Array.isArray(sumber.catatan) ? sumber.catatan : []).filter(
    (it) => !(it.rahasia === true && !apakahRahasiaTerbuka())
  );
  const daftarDok = (Array.isArray(sumber.dokumen) ? sumber.dokumen : []).filter(
    (it) => !(it.rahasia === true && !apakahRahasiaTerbuka())
  );

  // 1. Saring & Urutkan Kegiatan
  const hasilKeg = [];
  for (const item of daftarKeg) {
    const judul = item.judul || "";
    const catatan = item.catatan || "";
    const lokasi = item.lokasi || "";

    const judulNorm = normalisasiTeks(judul);
    const catatanNorm = normalisasiTeks(catatan);
    const lokasiNorm = normalisasiTeks(lokasi);
    const gabunganNorm = `${judulNorm} ${catatanNorm} ${lokasiNorm}`;

    const cocokSemua = kataKueri.every((k) => gabunganNorm.includes(k));
    if (!cocokSemua) continue;

    const jumlahDiJudul = kataKueri.filter((k) => judulNorm.includes(k)).length;
    const skorJudul = jumlahDiJudul === kataKueri.length ? 2 : jumlahDiJudul > 0 ? 1 : 0;
    const waktuUrut = String(item.updatedAt || item.tanggal || item.createdAt || "");

    const teksCuplikanSumber = catatan || namaTampilLokasi(lokasi) || judul;
    const cuplikan = buatCuplikan(teksCuplikanSumber, kataKueri);

    hasilKeg.push({
      item,
      kelompok: "kegiatan",
      skorJudul,
      waktuUrut,
      cuplikan,
    });
  }

  hasilKeg.sort((a, b) => {
    if (b.skorJudul !== a.skorJudul) return b.skorJudul - a.skorJudul;
    return b.waktuUrut.localeCompare(a.waktuUrut);
  });

  // 2. Saring & Urutkan Catatan
  const hasilCat = [];
  for (const item of daftarCat) {
    const judul = item.judul || "";
    const isiPolos = bersihkanHtml(item.isi || "");
    const tagTeks = Array.isArray(item.tag) ? item.tag.join(" ") : "";

    const judulNorm = normalisasiTeks(judul);
    const isiNorm = normalisasiTeks(isiPolos);
    const tagNorm = normalisasiTeks(tagTeks);
    const gabunganNorm = `${judulNorm} ${isiNorm} ${tagNorm}`;

    const cocokSemua = kataKueri.every((k) => gabunganNorm.includes(k));
    if (!cocokSemua) continue;

    const jumlahDiJudul = kataKueri.filter((k) => judulNorm.includes(k)).length;
    const skorJudul = jumlahDiJudul === kataKueri.length ? 2 : jumlahDiJudul > 0 ? 1 : 0;
    const waktuUrut = String(item.updatedAt || item.tanggal || item.createdAt || "");

    const teksCuplikanSumber = isiPolos || (Array.isArray(item.tag) ? item.tag.join(", ") : "") || judul;
    const cuplikan = buatCuplikan(teksCuplikanSumber, kataKueri);

    hasilCat.push({
      item,
      kelompok: "catatan",
      skorJudul,
      waktuUrut,
      cuplikan,
    });
  }

  hasilCat.sort((a, b) => {
    if (b.skorJudul !== a.skorJudul) return b.skorJudul - a.skorJudul;
    return b.waktuUrut.localeCompare(a.waktuUrut);
  });

  // 3. Saring & Urutkan Dokumen
  const hasilDok = [];
  for (const item of daftarDok) {
    const namaTampilan = item.namaTampilan || "";
    const namaFile = item.namaFile || "";
    const catatan = item.catatan || "";

    const namaTampilanNorm = normalisasiTeks(namaTampilan);
    const namaFileNorm = normalisasiTeks(namaFile);
    const catatanNorm = normalisasiTeks(catatan);
    const gabunganNorm = `${namaTampilanNorm} ${namaFileNorm} ${catatanNorm}`;

    const cocokSemua = kataKueri.every((k) => gabunganNorm.includes(k));
    if (!cocokSemua) continue;

    const cocokNamaTampilan = kataKueri.filter((k) => namaTampilanNorm.includes(k)).length;
    const cocokNamaFile = kataKueri.filter((k) => namaFileNorm.includes(k)).length;
    const maksCocokNama = Math.max(cocokNamaTampilan, cocokNamaFile);
    const skorJudul = maksCocokNama === kataKueri.length ? 2 : maksCocokNama > 0 ? 1 : 0;
    const waktuUrut = String(item.updatedAt || item.tanggalUnggah || item.createdAt || "");

    const teksCuplikanSumber = catatan || namaFile || namaTampilan;
    const cuplikan = buatCuplikan(teksCuplikanSumber, kataKueri);

    hasilDok.push({
      item,
      kelompok: "dokumen",
      skorJudul,
      waktuUrut,
      cuplikan,
    });
  }

  hasilDok.sort((a, b) => {
    if (b.skorJudul !== a.skorJudul) return b.skorJudul - a.skorJudul;
    return b.waktuUrut.localeCompare(a.waktuUrut);
  });

  return {
    kegiatan: {
      total: hasilKeg.length,
      items: hasilKeg.slice(0, BATAS_HASIL_PER_KELOMPOK),
    },
    catatan: {
      total: hasilCat.length,
      items: hasilCat.slice(0, BATAS_HASIL_PER_KELOMPOK),
    },
    dokumen: {
      total: hasilDok.length,
      items: hasilDok.slice(0, BATAS_HASIL_PER_KELOMPOK),
    },
  };
}
