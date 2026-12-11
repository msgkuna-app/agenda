/**
 * State Modul Pintasan Lokasi (v2.1.0)
 * Pemilik tunggal state memori pintasan lokasi: peta, langganan realtime, dan
 * mutasi. Kueri sengaja hanya memakai filter `dihapusAt == null` (tanpa orderBy)
 * agar tidak memerlukan indeks Firestore baru; urutan disusun di sisi klien
 * menurut `urutan` lalu nama.
 */
import { KOLEKSI } from "../../config/constants.js";
import {
  langgananKoleksi,
  tambahItem,
  perbaruiItem,
} from "../../services/firestoreRepository.js";

const petaLokasi = new Map();
let langgananAktif = null;
let sudahDimuat = false;
const penerimaPerubahan = new Set();

/** Menyeragamkan dokumen lokasi menjadi objek biasa. */
export function petakanLokasi(d) {
  const data = d || {};
  const urutan = Number(data.urutan);
  return {
    id: String(data.id || ""),
    nama: String(data.nama || ""),
    isi: String(data.isi || ""),
    urutan: Number.isFinite(urutan) && urutan >= 0 ? urutan : 0,
    createdAt: data.createdAt || "",
    updatedAt: data.updatedAt || "",
    dihapusAt: data.dihapusAt || null,
  };
}

/** Daftar pintasan aktif, terurut menurut `urutan` lalu nama. */
export function getDaftarLokasi() {
  return Array.from(petaLokasi.values())
    .filter((item) => !item.dihapusAt)
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
    .map((item) => ({ ...item }));
}

export function isLokasiSudahDimuat() {
  return sudahDimuat;
}

/** Mendaftarkan penerima perubahan; mengembalikan fungsi pelepasan. */
export function onPerubahanLokasi(callback) {
  if (typeof callback !== "function") return () => {};
  penerimaPerubahan.add(callback);
  return () => penerimaPerubahan.delete(callback);
}

/** Memberitahu seluruh penerima bahwa daftar lokasi berubah. */
export function beritahuPerubahanLokasi() {
  penerimaPerubahan.forEach((callback) => {
    try {
      callback();
    } catch (_err) {}
  });
}

/**
 * Berlangganan realtime koleksi lokasi. Snapshot mengisi ulang peta lalu
 * memberitahu penerima. Mengembalikan fungsi pelepasan.
 */
export function langgananLokasi(opsi = {}) {
  lepasLanggananLokasi();
  langgananAktif = langgananKoleksi(
    KOLEKSI.LOKASI,
    { filter: [["dihapusAt", "==", null]] },
    {
      onData: (items) => {
        petaLokasi.clear();
        items.forEach((item) => {
          const dinormalkan = petakanLokasi(item);
          petaLokasi.set(dinormalkan.id, dinormalkan);
        });
        sudahDimuat = true;
        beritahuPerubahanLokasi();
        if (typeof opsi.onData === "function") opsi.onData();
      },
      onGalat: (err) => {
        console.warn("Gagal memuat langganan pintasan lokasi:", err);
        if (typeof opsi.onGalat === "function") opsi.onGalat(err);
      },
    }
  );
  return langgananAktif;
}

/** Melepas langganan aktif dan mengosongkan peta. */
export function lepasLanggananLokasi() {
  if (typeof langgananAktif === "function") {
    try {
      langgananAktif();
    } catch (_err) {}
  }
  langgananAktif = null;
  petaLokasi.clear();
  sudahDimuat = false;
}

/** Menambah pintasan baru; urutan ditaruh paling akhir. */
export async function tambahLokasi({ nama, isi }) {
  const sekarang = new Date().toISOString();
  const urutan = getDaftarLokasi().length;
  return tambahItem(KOLEKSI.LOKASI, {
    nama: String(nama || "").trim(),
    isi: String(isi || "").trim(),
    urutan,
    dihapusAt: null,
    createdAt: sekarang,
    updatedAt: sekarang,
  });
}

/** Mengubah nama/isi/urutan sebuah pintasan. */
export async function ubahLokasi(id, { nama, isi, urutan }) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID pintasan lokasi tidak valid.");
  const patch = { updatedAt: new Date().toISOString() };
  if (typeof nama === "string") patch.nama = nama.trim();
  if (typeof isi === "string") patch.isi = isi.trim();
  const urutanAngka = Number(urutan);
  if (Number.isFinite(urutanAngka) && urutanAngka >= 0) patch.urutan = urutanAngka;
  await perbaruiItem(KOLEKSI.LOKASI, targetId, patch);
}

/** Menghapus lunak (dihapusAt) sebuah pintasan. */
export async function hapusLokasi(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID pintasan lokasi tidak valid.");
  await perbaruiItem(KOLEKSI.LOKASI, targetId, {
    dihapusAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/** Menggeser sebuah pintasan naik/turun satu posisi (menukar `urutan`). */
export async function geserLokasi(id, arah) {
  const daftar = getDaftarLokasi();
  const indeks = daftar.findIndex((item) => item.id === id);
  if (indeks < 0) return;
  const tujuan = arah === "naik" ? indeks - 1 : indeks + 1;
  if (tujuan < 0 || tujuan >= daftar.length) return;
  const sekarang = new Date().toISOString();
  await perbaruiItem(KOLEKSI.LOKASI, daftar[indeks].id, {
    urutan: tujuan,
    updatedAt: sekarang,
  });
  await perbaruiItem(KOLEKSI.LOKASI, daftar[tujuan].id, {
    urutan: indeks,
    updatedAt: sekarang,
  });
}
