/**
 * State Modul Foto (fitur foto kegiatan)
 * Menyimpan peta foto + langganan realtime Firestore koleksi "foto".
 * TIDAK boleh menyentuh DOM — perubahan diberitahukan lewat onPerubahanFoto().
 */
import { UKURAN_HALAMAN_FOTO, KOLEKSI } from "../../config/constants.js";
import {
  langgananKoleksi,
  tambahItem,
  perbaruiItem,
  hapusItem,
} from "../../services/firestoreRepository.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { pindahkanItemKeSampahDrive } from "../../services/driveService.js";

const petaFoto = new Map();
let unsubscribeSnapshotFoto = null;
let sudahDimuatPertamaKali = false;
const listenersPerubahanFoto = new Set();

/** Normalisasi satu dokumen foto (objek biasa { id, ...data }) menjadi bentuk yang dipakai UI. */
function petakanFoto(d) {
  const data = d || {};
  return {
    id: data.id,
    kegiatanId: String(data.kegiatanId || ""),
    // Hari tempat foto ini disimpan pada kegiatan berturutan (Tahap 8b).
    // Kosong berarti hari pertama kegiatan, sehingga data lama tetap terbaca.
    tanggal: String(data.tanggal || ""),
    driveFileId: String(data.driveFileId || ""),
    namaFile: String(data.namaFile || ""),
    tautan: String(data.tautan || ""),
    thumbnailLink: String(data.thumbnailLink || ""),
    mimeType: String(data.mimeType || ""),
    ukuran: Number.isFinite(Number(data.ukuran)) ? Number(data.ukuran) : 0,
    catatan: String(data.catatan || ""),
    rahasia: data.rahasia === true,
    createdAt: String(data.createdAt || ""),
    updatedAt: String(data.updatedAt || ""),
    dihapusAt: data.dihapusAt || null,
  };
}

export function getDaftarFoto() {
  // Sejak Tahap D langgananFoto sudah menyaring where("dihapusAt", "==", null), sehingga
  // peta hanya berisi foto aktif. Penyaring lokal ini dipertahankan sebagai jaring
  // pengaman untuk sisa peta dari sesi sebelum pembaruan.
  return Array.from(petaFoto.values())
    .filter((f) => !f.dihapusAt)
    .map((f) => ({ ...f }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function isFotoSudahDimuat() {
  return sudahDimuatPertamaKali;
}

export function onPerubahanFoto(listener) {
  if (typeof listener !== "function") return () => {};
  listenersPerubahanFoto.add(listener);
  return () => listenersPerubahanFoto.delete(listener);
}

export function beritahuPerubahanFoto() {
  const salinan = getDaftarFoto();
  const statusMuat = sudahDimuatPertamaKali;
  listenersPerubahanFoto.forEach((fn) => {
    try {
      fn(salinan, statusMuat);
    } catch (_err) {}
  });
}

/**
 * Menyimpan metadata satu foto yang sudah diunggah ke Drive.
 * @param {{ kegiatanId: string, tanggal?: string, driveFileId: string, namaFile: string, tautan: string, mimeType: string, ukuran: number, catatan?: string }} data
 */
export async function simpanMetadataFoto(data) {
  const kegiatanId = String(data?.kegiatanId || "").trim();
  const driveFileId = String(data?.driveFileId || "").trim();
  if (!kegiatanId) throw new Error("Foto harus dikaitkan dengan kegiatan.");
  if (!driveFileId) throw new Error("ID berkas Drive tidak valid.");

  const sekarang = new Date().toISOString();
  const idBaru = await tambahItem(KOLEKSI.FOTO, {
    kegiatanId,
    tanggal: String(data?.tanggal || "").trim(),
    driveFileId,
    namaFile: String(data.namaFile || ""),
    tautan: String(data.tautan || ""),
    thumbnailLink: String(data.thumbnailLink || ""),
    mimeType: String(data.mimeType || ""),
    ukuran: Number(data.ukuran) || 0,
    catatan: String(data.catatan || ""),
    rahasia: data.rahasia === true,
    createdAt: sekarang,
    updatedAt: sekarang,
    // Foto baru wajib memuat dihapusAt = null: kueri aktif memakai
    // where("dihapusAt", "==", null), yang TIDAK cocok untuk dokumen tanpa field ini.
    dihapusAt: null,
  });
  return idBaru;
}

/**
 * Menghapus dokumen foto dari Firestore tanpa memindahkan berkas Drive.
 * Dipertahankan sebagai jalur "hapus metadata saja"; alur normal memakai
 * hapusLunakFoto (dari tombol hapus) dan hapusPermanenFoto (dari Tempat Sampah).
 */
export async function hapusDokumenFoto(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID foto tidak valid.");
  await hapusItem(KOLEKSI.FOTO, targetId);
  petaFoto.delete(targetId);
  beritahuPerubahanFoto();
}

/**
 * Hapus lunak satu foto: hanya menulis dihapusAt + updatedAt, tanpa menyentuh Drive,
 * sehingga berhasil juga saat luring. Berkas Drive baru dipindahkan ke Sampah Drive
 * pada hapus permanen (hapusPermanenFoto).
 */
export async function hapusLunakFoto(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID foto tidak valid.");
  const sekarang = new Date().toISOString();
  await perbaruiItem(KOLEKSI.FOTO, targetId, {
    dihapusAt: sekarang,
    updatedAt: sekarang,
  });
  petaFoto.delete(targetId);
  beritahuPerubahanFoto();
}

/** Pulihkan foto dari Tempat Sampah: kembalikan dihapusAt menjadi null. */
export async function pulihkanFoto(id) {
  const targetId = String(id || "").trim();
  if (!targetId) throw new Error("ID foto tidak valid.");
  await perbaruiItem(KOLEKSI.FOTO, targetId, {
    dihapusAt: null,
    updatedAt: new Date().toISOString(),
  });
  petaFoto.delete(targetId);
  beritahuPerubahanFoto();
}

/**
 * Hapus permanen foto: pindahkan berkas ke Sampah Google Drive lalu hapus dokumen
 * Firestore. Berkas yang sudah tidak ada di Drive tidak menghalangi penghapusan
 * metadata.
 *
 * Saat luring metadata TIDAK dihapus (penghapusan ditolak dengan galat): menghapus
 * metadata tanpa memindahkan berkas akan meninggalkan berkas yatim di Google Drive.
 * @param {{ id: string, driveFileId?: string }} item
 */
export async function hapusPermanenFoto(item) {
  const targetId = String(item && item.id ? item.id : item || "").trim();
  if (!targetId) throw new Error("ID foto tidak valid.");
  const driveFileId = String((item && item.driveFileId) || "").trim();

  if (driveFileId) {
    if (!navigator.onLine) {
      throw new Error(
        "Tidak ada koneksi internet. Berkas foto harus dipindahkan ke Sampah Google Drive lebih dulu; sambungkan perangkat lalu coba lagi."
      );
    }
    try {
      await pindahkanItemKeSampahDrive(driveFileId);
    } catch (errDrive) {
      if (!errDrive || !errDrive.isNotFound) throw errDrive;
    }
  }

  await hapusItem(KOLEKSI.FOTO, targetId);
  petaFoto.delete(targetId);
  beritahuPerubahanFoto();
}

/**
 * Memasang listener realtime daftar foto (terbaru lebih dulu).
 * @param {{ onGalat?: (pesan: string) => void }} [opsi]
 */
export function langgananFoto(opsi = {}) {
  sudahDimuatPertamaKali = false;
  beritahuPerubahanFoto();

  // Sejak Tahap D kueri menyaring foto di Tempat Sampah, sehingga batas UKURAN_HALAMAN_FOTO
  // terpakai seluruhnya oleh foto aktif.
  unsubscribeSnapshotFoto = langgananKoleksi(
    KOLEKSI.FOTO,
    {
      filter: [["dihapusAt", "==", null]],
      urutkan: ["createdAt", "desc"],
      batas: UKURAN_HALAMAN_FOTO,
    },
    {
      onData: (items) => {
        petaFoto.clear();
        items.forEach((item) => {
          petaFoto.set(item.id, petakanFoto(item));
        });
        sudahDimuatPertamaKali = true;
        beritahuPerubahanFoto();
      },
      onGalat: (err) => {
        sudahDimuatPertamaKali = true;
        if (typeof opsi.onGalat === "function") opsi.onGalat(formatPesanGalatFirestore(err));
        beritahuPerubahanFoto();
      }
    }
  );
  return () => lepasLanggananFoto();
}

export function lepasLanggananFoto() {
  if (typeof unsubscribeSnapshotFoto === "function") {
    try {
      unsubscribeSnapshotFoto();
    } catch (_err) {}
    unsubscribeSnapshotFoto = null;
  }
  petaFoto.clear();
  sudahDimuatPertamaKali = false;
  beritahuPerubahanFoto();
}
