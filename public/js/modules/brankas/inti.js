/**
 * Inti Modul Brankas (v2.2.0)
 * Pemilik state memori brankas kata sandi: pengaturan sandi utama (garam +
 * hash verifikasi di pengaturan/brankas), kunci AES-GCM di memori per sesi,
 * peta entri terenkripsi dari koleksi "kataSandi", dan cache entri terdekripsi.
 * Sandi utama tidak pernah disimpan; kunci dibuang saat sesi berakhir.
 */
import { KOLEKSI, DOK_PENGATURAN } from "../../config/constants.js";
import {
  ambilSatu,
  langgananKoleksi,
  tambahItem,
  perbaruiItem,
  simpanItem,
} from "../../services/firestoreRepository.js";
import {
  acakGaram,
  hashVerifikasi,
  turunkanKunciDariSandi,
  enkripsi,
  dekripsi,
} from "../../services/kriptoService.js";

let pengaturanBrankas = null; // { garam, verifikasi } | null
let kunciAktif = null; // CryptoKey | null
let terbuka = false;
let langgananAktif = null;
const petaTerenkripsi = new Map();
const petaTerbuka = new Map();
const penerimaPerubahan = new Set();

export function onPerubahanBrankas(callback) {
  if (typeof callback !== "function") return () => {};
  penerimaPerubahan.add(callback);
  return () => penerimaPerubahan.delete(callback);
}

export function beritahuPerubahanBrankas() {
  penerimaPerubahan.forEach((callback) => {
    try {
      callback();
    } catch (_err) {}
  });
}

/** Membaca dokumen pengaturan/brankas dari server (garam + hash verifikasi). */
export async function muatPengaturanBrankas() {
  try {
    const doc = await ambilSatu(KOLEKSI.PENGATURAN, DOK_PENGATURAN.BRANKAS);
    pengaturanBrankas =
      doc && typeof doc.garam === "string" && typeof doc.verifikasi === "string"
        ? { garam: doc.garam, verifikasi: doc.verifikasi }
        : null;
  } catch (_err) {
    pengaturanBrankas = null;
  }
  beritahuPerubahanBrankas();
  return pengaturanBrankas;
}

export function isBrankasSudahDisetel() {
  return Boolean(pengaturanBrankas && pengaturanBrankas.garam && pengaturanBrankas.verifikasi);
}

/** Membaca konfigurasi brankas (garam + verifikasi) untuk keperluan cadangan. */
export function getPengaturanBrankasCadangan() {
  if (!pengaturanBrankas) return null;
  return {
    garam: pengaturanBrankas.garam,
    verifikasi: pengaturanBrankas.verifikasi
  };
}

/** Daftar entri TERENKRIPSI apa adanya (dipakai cadangan; tanpa dekripsi). */
export function getDaftarEntriTerenkripsi() {
  return Array.from(petaTerenkripsi.values()).map((item) => ({
    id: item.id,
    data: item.data,
    iv: item.iv,
    createdAt: item.createdAt || "",
    updatedAt: item.updatedAt || "",
    dihapusAt: item.dihapusAt || null
  }));
}

export function isBrankasTerbuka() {
  return terbuka && kunciAktif !== null;
}

export function getJumlahEntriBrankas() {
  return petaTerenkripsi.size;
}

/** Daftar entri terdekripsi (hanya saat terbuka), terurut menurut nama. */
export function getDaftarBrankas() {
  if (!isBrankasTerbuka()) return [];
  return Array.from(petaTerbuka.values())
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
    .map((item) => ({ ...item }));
}

/** Menyiapkan sandi utama pertama kali. */
export async function setelSandiUtama(sandi) {
  if (isBrankasSudahDisetel()) {
    throw new Error("Sandi utama brankas sudah pernah dibuat.");
  }
  const teksSandi = String(sandi || "");
  if (teksSandi.length < 6) {
    throw new Error("Sandi utama minimal 6 karakter.");
  }
  const garam = acakGaram();
  const verifikasi = await hashVerifikasi(teksSandi, garam);
  const kunci = await turunkanKunciDariSandi(teksSandi, garam);
  const sekarang = new Date().toISOString();
  await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.BRANKAS, {
    garam,
    verifikasi,
    createdAt: sekarang,
    updatedAt: sekarang,
  });
  pengaturanBrankas = { garam, verifikasi };
  kunciAktif = kunci;
  terbuka = true;
  await segarkanEntriTerbuka();
  beritahuPerubahanBrankas();
}

/** Membuka brankas dengan sandi utama. */
export async function bukaBrankas(sandi) {
  if (!isBrankasSudahDisetel()) {
    throw new Error("Brankas belum disiapkan. Buat sandi utama terlebih dahulu.");
  }
  const teksSandi = String(sandi || "");
  const verifikasi = await hashVerifikasi(teksSandi, pengaturanBrankas.garam);
  if (verifikasi !== pengaturanBrankas.verifikasi) {
    throw new Error("Sandi utama salah.");
  }
  kunciAktif = await turunkanKunciDariSandi(teksSandi, pengaturanBrankas.garam);
  terbuka = true;
  await segarkanEntriTerbuka();
  beritahuPerubahanBrankas();
}

/** Mengunci brankas dan membuang kunci dari memori. */
export function kunciBrankas() {
  kunciAktif = null;
  terbuka = false;
  petaTerbuka.clear();
  beritahuPerubahanBrankas();
}

/**
 * Mengganti sandi utama brankas: verifikasi sandi lama, turunkan kunci baru
 * dari garam baru, enkripsi ulang SELURUH entri (termasuk yang dihapus lunak)
 * dengan kunci baru, lalu simpan pengaturan baru. Sesi tetap terbuka.
 */
export async function gantiSandiUtama(sandiLama, sandiBaru) {
  if (!isBrankasSudahDisetel()) {
    throw new Error("Brankas belum disiapkan.");
  }
  if (!isBrankasTerbuka()) {
    throw new Error("Brankas terkunci. Buka dengan sandi utama lama terlebih dahulu.");
  }
  const lama = String(sandiLama || "");
  const verifikasiLama = await hashVerifikasi(lama, pengaturanBrankas.garam);
  if (verifikasiLama !== pengaturanBrankas.verifikasi) {
    throw new Error("Sandi utama lama salah.");
  }
  const baru = String(sandiBaru || "");
  if (baru.length < 6) {
    throw new Error("Sandi utama baru minimal 6 karakter.");
  }

  const kunciLama = kunciAktif;
  const garam = acakGaram();
  const kunciBaru = await turunkanKunciDariSandi(baru, garam);
  const verifikasi = await hashVerifikasi(baru, garam);
  const sekarang = new Date().toISOString();

  // Enkripsi ulang seluruh entri (aktif maupun terhapus lunak) dengan kunci baru.
  for (const mentah of petaTerenkripsi.values()) {
    try {
      const json = await dekripsi(mentah.data, mentah.iv, kunciLama);
      const hasil = await enkripsi(json, kunciBaru);
      await perbaruiItem(KOLEKSI.KATA_SANDI, mentah.id, {
        data: hasil.data,
        iv: hasil.iv,
        updatedAt: sekarang,
      });
    } catch (_err) {
      console.warn("Gagal mengenkripsi ulang satu entri brankas:", mentah.id);
    }
  }

  await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.BRANKAS, {
    garam,
    verifikasi,
    updatedAt: sekarang,
  });
  pengaturanBrankas = { garam, verifikasi };
  kunciAktif = kunciBaru;
  terbuka = true;
  await segarkanEntriTerbuka();
  beritahuPerubahanBrankas();
}

/** Mereset seluruh state sesi brankas (dipanggil saat keluar aplikasi). */
export function resetBrankasSesi() {
  kunciAktif = null;
  terbuka = false;
  petaTerbuka.clear();
  petaTerenkripsi.clear();
  pengaturanBrankas = null;
}

/** Memetakan dokumen terenkripsi menjadi objek biasa. */
function petakanTerenkripsi(d) {
  const data = d || {};
  return {
    id: String(data.id || ""),
    data: String(data.data || ""),
    iv: String(data.iv || ""),
    createdAt: data.createdAt || "",
    updatedAt: data.updatedAt || "",
    dihapusAt: data.dihapusAt || null,
  };
}

/** Mendekripsi seluruh entri ke petaTerbuka (hanya bila terbuka). */
async function segarkanEntriTerbuka() {
  petaTerbuka.clear();
  if (!terbuka || !kunciAktif) return;
  for (const mentah of petaTerenkripsi.values()) {
    if (mentah.dihapusAt) continue;
    try {
      const json = await dekripsi(mentah.data, mentah.iv, kunciAktif);
      const isi = JSON.parse(json);
      petaTerbuka.set(mentah.id, {
        id: mentah.id,
        nama: String(isi.nama || ""),
        username: String(isi.username || ""),
        sandi: String(isi.sandi || ""),
        catatan: String(isi.catatan || ""),
        tautan: String(isi.tautan || ""),
        createdAt: mentah.createdAt,
        updatedAt: mentah.updatedAt,
      });
    } catch (_err) {
      console.warn("Gagal mendekripsi satu entri brankas:", mentah.id);
    }
  }
}

/** Berlangganan koleksi kataSandi dan menyegarkan peta terenkripsi. */
export function langgananBrankas(opsi = {}) {
  lepasLanggananBrankas();
  langgananAktif = langgananKoleksi(
    KOLEKSI.KATA_SANDI,
    { filter: [["dihapusAt", "==", null]] },
    {
      onData: (items) => {
        petaTerenkripsi.clear();
        items.forEach((item) => {
          const dinormalkan = petakanTerenkripsi(item);
          petaTerenkripsi.set(dinormalkan.id, dinormalkan);
        });
        segarkanEntriTerbuka().then(() => beritahuPerubahanBrankas());
        if (typeof opsi.onData === "function") opsi.onData();
      },
      onGalat: (err) => {
        console.warn("Gagal memuat langganan brankas:", err);
        if (typeof opsi.onGalat === "function") opsi.onGalat(err);
      },
    }
  );
  return langgananAktif;
}

/** Melepas langganan brankas dan mengosongkan peta. */
export function lepasLanggananBrankas() {
  if (typeof langgananAktif === "function") {
    try {
      langgananAktif();
    } catch (_err) {}
  }
  langgananAktif = null;
  petaTerenkripsi.clear();
  petaTerbuka.clear();
}

function pastikanSiapMenulis() {
  if (!isBrankasTerbuka()) {
    throw new Error("Brankas terkunci. Buka dengan sandi utama terlebih dahulu.");
  }
}

async function enkripsiEntri(fields) {
  const isi = JSON.stringify({
    nama: String(fields.nama || ""),
    username: String(fields.username || ""),
    sandi: String(fields.sandi || ""),
    catatan: String(fields.catatan || ""),
    tautan: String(fields.tautan || ""),
  });
  return enkripsi(isi, kunciAktif);
}

/** Menambah satu entri kata sandi (terenkripsi). */
export async function tambahEntriBrankas(fields) {
  pastikanSiapMenulis();
  const { data, iv } = await enkripsiEntri(fields);
  const sekarang = new Date().toISOString();
  return tambahItem(KOLEKSI.KATA_SANDI, {
    data,
    iv,
    dihapusAt: null,
    createdAt: sekarang,
    updatedAt: sekarang,
  });
}

/** Mengubah entri kata sandi; isi lengkap dienkripsi ulang. */
export async function ubahEntriBrankas(id, fields) {
  pastikanSiapMenulis();
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID entri brankas tidak valid.");
  const lama = petaTerbuka.get(targetId) || {};
  const { data, iv } = await enkripsiEntri({
    nama: fields.nama != null ? fields.nama : lama.nama,
    username: fields.username != null ? fields.username : lama.username,
    sandi: fields.sandi != null ? fields.sandi : lama.sandi,
    catatan: fields.catatan != null ? fields.catatan : lama.catatan,
    tautan: fields.tautan != null ? fields.tautan : lama.tautan,
  });
  await perbaruiItem(KOLEKSI.KATA_SANDI, targetId, {
    data,
    iv,
    updatedAt: new Date().toISOString(),
  });
}

/** Menghapus lunak satu entri brankas. */
export async function hapusEntriBrankas(id) {
  pastikanSiapMenulis();
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID entri brankas tidak valid.");
  await perbaruiItem(KOLEKSI.KATA_SANDI, targetId, {
    dihapusAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}
