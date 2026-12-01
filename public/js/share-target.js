/**
 * Penerima Web Share Target (v1.8.81).
 *
 * Service worker menitipkan judul/teks/tautan yang dibagikan ke Cache API,
 * lalu mengalihkan ke aplikasi dengan parameter aksi. Modul ini mengambil
 * titipan itu, menghapusnya agar tidak dipakai ulang, dan menyusun nilai awal
 * form Catatan Singkat. Nilai akan diisi ke form sebagai teks biasa (bukan
 * HTML), sehingga aman terhadap masukan dari aplikasi lain.
 */
import {
  NAMA_CACHE_SHARE_TARGET,
  PATH_CACHE_SHARE_TARGET,
} from "./config/constants.js";

const MAKS_JUDUL = 160;
const MAKS_ISI = 100000;
const MAKS_URL = 2000;

function ambilTeks(nilai, maks) {
  return String(nilai || "").replace(/\r\n/g, "\n").trim().slice(0, maks);
}

function buatKunciCache() {
  return new Request(
    new URL(PATH_CACHE_SHARE_TARGET, window.location.origin).href
  );
}

/**
 * Menyusun judul dan isi Catatan Singkat dari payload share target.
 * @param {{ title?: string, text?: string, url?: string } | null} payload
 * @returns {{ judul: string, isi: string }}
 */
export function susunCatatanDariPayload(payload) {
  const judulMasuk = ambilTeks(payload?.title, MAKS_JUDUL);
  const teksMasuk = ambilTeks(payload?.text, MAKS_ISI);
  const tautan = ambilTeks(payload?.url, MAKS_URL);

  let judul = judulMasuk;
  if (!judul && teksMasuk) {
    judul = teksMasuk.split("\n").map((baris) => baris.trim()).find(Boolean) || "";
  }
  if (!judul) judul = "Catatan dari bagikan";

  // Sisakan ruang untuk tautan agar tautan tidak terbuang saat teks sudah
  // mencapai batas MAKS_ISI.
  const tautanPerluDitambahkan = Boolean(tautan && !teksMasuk.includes(tautan));
  const teksDipotong = tautanPerluDitambahkan
    ? teksMasuk.slice(0, Math.max(0, MAKS_ISI - tautan.length - 2))
    : teksMasuk;

  const bagian = [];
  if (teksDipotong) bagian.push(teksDipotong);
  if (tautanPerluDitambahkan) bagian.push(tautan);
  if (bagian.length === 0 && judulMasuk) bagian.push(judulMasuk);

  return {
    judul: judul.slice(0, MAKS_JUDUL),
    isi: bagian.join("\n\n").slice(0, MAKS_ISI),
  };
}

/**
 * Mengambil payload share target dari Cache API lalu menghapusnya.
 * @returns {Promise<{ title: string, text: string, url: string } | null>}
 */
export async function ambilPayloadShareTarget() {
  if (!("caches" in window)) return null;
  const kunci = buatKunciCache();
  try {
    const cache = await caches.open(NAMA_CACHE_SHARE_TARGET);
    const respons = await cache.match(kunci);
    if (!respons) return null;
    await cache.delete(kunci);
    const data = await respons.json();
    if (!data || typeof data !== "object") return null;
    return {
      title: ambilTeks(data.title, MAKS_JUDUL),
      text: ambilTeks(data.text, MAKS_ISI),
      url: ambilTeks(data.url, MAKS_URL),
    };
  } catch (_err) {
    return null;
  }
}

/**
 * Menghapus titipan share target yang tidak dipakai, misalnya saat aplikasi
 * dibuka tanpa aksi bagikan atau halaman dimuat ulang sebelum masuk.
 */
export async function bersihkanPayloadShareTarget() {
  if (!("caches" in window)) return;
  try {
    const cache = await caches.open(NAMA_CACHE_SHARE_TARGET);
    await cache.delete(buatKunciCache());
  } catch (_err) {
    // Cache API tidak tersedia/diblokir: tidak ada yang perlu dibersihkan.
  }
}