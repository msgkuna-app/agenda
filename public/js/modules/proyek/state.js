/**
 * State Modul Proyek (v2.18.0)
 * Pemilik tunggal state memori proyek: peta, langganan realtime, dan mutasi.
 * Kueri sengaja hanya memakai filter `dihapusAt == null` (tanpa orderBy) agar
 * tidak memerlukan indeks Firestore baru; urutan disusun di sisi klien menurut
 * tanggal mulai lalu judul.
 *
 * Proyek adalah wadah kegiatan: satu proyek memuat nol atau lebih kegiatan,
 * dan tiap kegiatan boleh menunjuk satu proyek lewat field `proyekId`.
 * TANPA DOM.
 */
import { DAFTAR_STATUS_KEGIATAN, KOLEKSI } from "../../config/constants.js";
import {
  langgananKoleksi,
  tambahItem,
  perbaruiItem,
  hapusItem,
} from "../../services/firestoreRepository.js";

const petaProyek = new Map();
let langgananAktif = null;
let sudahDimuat = false;
const penerimaPerubahan = new Set();

/** Menyeragamkan dokumen proyek menjadi objek biasa. */
export function petakanProyek(d) {
  const data = d || {};
  return {
    id: String(data.id || ""),
    judul: String(data.judul || ""),
    catatan: String(data.catatan || ""),
    tanggal: String(data.tanggal || ""),
    tanggalSelesai: String(data.tanggalSelesai || ""),
    status: DAFTAR_STATUS_KEGIATAN.includes(data.status) ? data.status : "Rencana",
    createdAt: data.createdAt || "",
    updatedAt: data.updatedAt || "",
    dihapusAt: data.dihapusAt || null,
  };
}

/** Daftar proyek aktif, terurut menurut tanggal mulai lalu judul. */
export function getDaftarProyek() {
  return Array.from(petaProyek.values())
    .filter((item) => !item.dihapusAt)
    .sort((a, b) => {
      const tglA = a.tanggal || "9999-99-99";
      const tglB = b.tanggal || "9999-99-99";
      if (tglA !== tglB) return tglA.localeCompare(tglB);
      return a.judul.localeCompare(b.judul, "id", { sensitivity: "base" });
    })
    .map((item) => ({ ...item }));
}

/** Satu proyek aktif berdasarkan id, atau null bila tidak ditemukan. */
export function getProyekById(id) {
  const targetId = String(id || "").trim();
  if (!targetId) return null;
  const item = petaProyek.get(targetId);
  return item && !item.dihapusAt ? { ...item } : null;
}

export function isProyekSudahDimuat() {
  return sudahDimuat;
}

/** Mendaftarkan penerima perubahan; mengembalikan fungsi pelepasan. */
export function onPerubahanProyek(callback) {
  if (typeof callback !== "function") return () => {};
  penerimaPerubahan.add(callback);
  return () => penerimaPerubahan.delete(callback);
}

/** Memberitahu seluruh penerima bahwa daftar proyek berubah. */
export function beritahuPerubahanProyek() {
  penerimaPerubahan.forEach((callback) => {
    try {
      callback();
    } catch (_err) {}
  });
}

/**
 * Menerapkan perubahan ke salinan lokal satu proyek (v2.19.0).
 * Dipakai penyesuaian status otomatis setelah server menerima perubahan,
 * sehingga kartu dan tab langsung mengikuti tanpa menunggu snapshot listener.
 * @param {string} id
 * @param {object} perubahan
 */
export function terapkanPerubahanLokalProyek(id, perubahan) {
  const targetId = String(id || "").trim();
  if (!targetId || !perubahan) return;
  const item = petaProyek.get(targetId);
  if (!item) return;
  petaProyek.set(targetId, { ...item, ...perubahan });
}

/**
 * Berlangganan realtime koleksi proyek. Snapshot mengisi ulang peta lalu
 * memberitahu penerima. Mengembalikan fungsi pelepasan.
 */
export function langgananProyek(opsi = {}) {
  lepasLanggananProyek();
  langgananAktif = langgananKoleksi(
    KOLEKSI.PROYEK,
    { filter: [["dihapusAt", "==", null]] },
    {
      onData: (items) => {
        petaProyek.clear();
        items.forEach((item) => {
          const dinormalkan = petakanProyek(item);
          petaProyek.set(dinormalkan.id, dinormalkan);
        });
        sudahDimuat = true;
        beritahuPerubahanProyek();
        if (typeof opsi.onData === "function") opsi.onData();
      },
      onGalat: (err) => {
        console.warn("Gagal memuat langganan proyek:", err);
        if (typeof opsi.onGalat === "function") opsi.onGalat(err);
      },
    }
  );
  return langgananAktif;
}

/** Melepas langganan aktif dan mengosongkan peta. */
export function lepasLanggananProyek() {
  if (typeof langgananAktif === "function") {
    try {
      langgananAktif();
    } catch (_err) {}
  }
  langgananAktif = null;
  petaProyek.clear();
  sudahDimuat = false;
}

/** Menambah proyek baru. */
export async function tambahProyek({ judul, catatan, tanggal, tanggalSelesai, status }) {
  const sekarang = new Date().toISOString();
  return tambahItem(KOLEKSI.PROYEK, {
    judul: String(judul || "").trim(),
    catatan: String(catatan || "").trim(),
    tanggal: String(tanggal || "").trim(),
    tanggalSelesai: String(tanggalSelesai || "").trim(),
    status: DAFTAR_STATUS_KEGIATAN.includes(status) ? status : "Rencana",
    dihapusAt: null,
    createdAt: sekarang,
    updatedAt: sekarang,
  });
}

/** Mengubah isi proyek yang sudah ada. */
export async function ubahProyek(id, patch) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID proyek tidak valid.");
  const perubahan = { updatedAt: new Date().toISOString() };
  if (patch && typeof patch === "object") Object.assign(perubahan, patch);
  await perbaruiItem(KOLEKSI.PROYEK, targetId, perubahan);
}

/** Menghapus lunak (dihapusAt) sebuah proyek; kegiatan di dalamnya tidak disentuh. */
export async function hapusLunakProyek(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID proyek tidak valid.");
  const sekarang = new Date().toISOString();
  await perbaruiItem(KOLEKSI.PROYEK, targetId, {
    dihapusAt: sekarang,
    updatedAt: sekarang,
  });
  petaProyek.delete(targetId);
  beritahuPerubahanProyek();
}

/** Memulihkan proyek dari Sampah. */
export async function pulihkanProyek(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID proyek tidak valid.");
  await perbaruiItem(KOLEKSI.PROYEK, targetId, {
    dihapusAt: null,
    updatedAt: new Date().toISOString(),
  });
}

/** Menghapus proyek secara permanen (dipakai halaman Sampah). */
export async function hapusPermanenProyek(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID proyek tidak valid.");
  await hapusItem(KOLEKSI.PROYEK, targetId);
  petaProyek.delete(targetId);
  beritahuPerubahanProyek();
}
