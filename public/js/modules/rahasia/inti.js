/**
 * Inti Modul Rahasia (v2.3.0)
 * Pemilik state sesi "item rahasia": sandi rahasia khusus (garam + hash verifikasi
 * di pengaturan/rahasia, terpisah dari sandi utama brankas) dan bendera terbuka
 * per sesi. Kunci TIDAK diturunkan dari sandi rahasia — sandi rahasia hanya
 * verifikasi (PBKDF2 hash) yang menentukan apakah item rahasia boleh dibuka.
 * Sandi rahasia tidak pernah disimpan; bendera sesi dibuang saat keluar.
 */
import { KOLEKSI, DOK_PENGATURAN } from "../../config/constants.js";
import { ambilSatu, simpanItem } from "../../services/firestoreRepository.js";
import { acakGaram, hashVerifikasi } from "../../services/kriptoService.js";

let pengaturanRahasia = null; // { garam, verifikasi } | null
let terbuka = false;
const penerimaPerubahan = new Set();

export function onPerubahanRahasiaSesi(callback) {
  if (typeof callback !== "function") return () => {};
  penerimaPerubahan.add(callback);
  return () => penerimaPerubahan.delete(callback);
}

export function beritahuPerubahanRahasiaSesi() {
  penerimaPerubahan.forEach((callback) => {
    try {
      callback();
    } catch (_err) {}
  });
}

/** Membaca dokumen pengaturan/rahasia dari server (garam + hash verifikasi). */
export async function muatPengaturanRahasia() {
  try {
    const doc = await ambilSatu(KOLEKSI.PENGATURAN, DOK_PENGATURAN.RAHASIA);
    pengaturanRahasia =
      doc && typeof doc.garam === "string" && typeof doc.verifikasi === "string"
        ? { garam: doc.garam, verifikasi: doc.verifikasi }
        : null;
  } catch (_err) {
    pengaturanRahasia = null;
  }
  beritahuPerubahanRahasiaSesi();
  return pengaturanRahasia;
}

export function isSandiRahasiaSudahDisetel() {
  return Boolean(pengaturanRahasia && pengaturanRahasia.garam && pengaturanRahasia.verifikasi);
}

export function isRahasiaTerbuka() {
  return terbuka;
}

/** Menyiapkan sandi rahasia pertama kali (atau menggantinya). */
export async function setelSandiRahasia(sandi) {
  const teksSandi = String(sandi || "");
  if (teksSandi.length < 4) {
    throw new Error("Sandi rahasia minimal 4 karakter.");
  }
  const garam = acakGaram();
  const verifikasi = await hashVerifikasi(teksSandi, garam);
  const sekarang = new Date().toISOString();
  await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.RAHASIA, {
    garam,
    verifikasi,
    createdAt: sekarang,
    updatedAt: sekarang,
  });
  pengaturanRahasia = { garam, verifikasi };
  terbuka = true;
  beritahuPerubahanRahasiaSesi();
}

/** Membuka item rahasia dengan sandi rahasia. */
export async function bukaRahasia(sandi) {
  if (!isSandiRahasiaSudahDisetel()) {
    throw new Error("Sandi rahasia belum disiapkan.");
  }
  const teksSandi = String(sandi || "");
  const verifikasi = await hashVerifikasi(teksSandi, pengaturanRahasia.garam);
  if (verifikasi !== pengaturanRahasia.verifikasi) {
    throw new Error("Sandi rahasia salah.");
  }
  terbuka = true;
  beritahuPerubahanRahasiaSesi();
}

/** Mengganti sandi rahasia; sandi lama wajib benar, item rahasia tetap terbuka. */
export async function gantiSandiRahasia(sandiLama, sandiBaru) {
  if (!isSandiRahasiaSudahDisetel()) {
    throw new Error("Sandi rahasia belum disiapkan.");
  }
  const lama = String(sandiLama || "");
  const verifikasiLama = await hashVerifikasi(lama, pengaturanRahasia.garam);
  if (verifikasiLama !== pengaturanRahasia.verifikasi) {
    throw new Error("Sandi rahasia lama salah.");
  }
  const baru = String(sandiBaru || "");
  if (baru.length < 4) {
    throw new Error("Sandi rahasia baru minimal 4 karakter.");
  }
  const garam = acakGaram();
  const verifikasi = await hashVerifikasi(baru, garam);
  await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.RAHASIA, {
    garam,
    verifikasi,
    updatedAt: new Date().toISOString(),
  });
  pengaturanRahasia = { garam, verifikasi };
  terbuka = true;
  beritahuPerubahanRahasiaSesi();
}

/** Mengunci kembali item rahasia (tanpa keluar aplikasi). */
export function kunciRahasia() {
  terbuka = false;
  beritahuPerubahanRahasiaSesi();
}

/** Mereset state sesi rahasia (dipanggil saat keluar aplikasi). */
export function resetRahasiaSesi() {
  terbuka = false;
  pengaturanRahasia = null;
  beritahuPerubahanRahasiaSesi();
}
