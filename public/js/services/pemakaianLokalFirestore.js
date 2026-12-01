/**
 * Penghitung perkiraan pemakaian Firestore di sisi klien (v1.8.79).
 *
 * Angka ini BUKAN angka resmi Firebase. Tujuannya hanya peringatan dini:
 * setiap operasi yang dijalankan aplikasi dicatat, lalu ditampilkan di kartu
 * Kapasitas Layanan. Baca dari cache lokal tidak dihitung karena tidak
 * menambah kuota Firestore.
 *
 * Harian disimpan di localStorage dan direset mengikuti tanggal kuota Pasifik;
 * sesi berjalan disimpan di sessionStorage agar hilang saat tab ditutup.
 */
import {
  KUNCI_SESSION_PEMAKAIAN_LOKAL_FIRESTORE,
  KUNCI_STORAGE_PEMAKAIAN_LOKAL_FIRESTORE,
  ZONA_WAKTU_KUOTA_FIRESTORE,
} from "../config/constants.js";

const JENIS_OPERASI = Object.freeze(["baca", "tulis", "hapus"]);
const pendengar = new Set();

let pemformatTanggalPasifik = null;
let memoriHarian = null;
let memoriSesi = null;

function angkaAman(nilai) {
  const n = Number(nilai);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function buatKosong(tanggal = "") {
  return { tanggal, baca: 0, tulis: 0, hapus: 0 };
}

/** Tanggal kuota Firestore saat ini pada zona waktu Pasifik (YYYY-MM-DD). */
function tanggalKuotaSekarang() {
  try {
    if (!pemformatTanggalPasifik) {
      pemformatTanggalPasifik = new Intl.DateTimeFormat("en-CA", {
        timeZone: ZONA_WAKTU_KUOTA_FIRESTORE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    }
    const bagian = pemformatTanggalPasifik.formatToParts(new Date());
    const ambil = (tipe) => bagian.find((b) => b.type === tipe)?.value || "";
    const tanggal = `${ambil("year")}-${ambil("month")}-${ambil("day")}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return tanggal;
  } catch (_err) {
    // Jatuh ke tanggal lokal perangkat bila Intl/zona waktu tidak tersedia.
  }
  const sekarang = new Date();
  return `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, "0")}-${String(sekarang.getDate()).padStart(2, "0")}`;
}

function ambilStorage(jenis) {
  try {
    return jenis === "sesi" ? window.sessionStorage : window.localStorage;
  } catch (_err) {
    return null;
  }
}

function bacaJson(storage, kunci) {
  if (!storage) return null;
  try {
    const mentah = storage.getItem(kunci);
    if (!mentah) return null;
    const data = JSON.parse(mentah);
    return data && typeof data === "object" ? data : null;
  } catch (_err) {
    return null;
  }
}

function tulisJson(storage, kunci, data) {
  if (!storage) return;
  try {
    storage.setItem(kunci, JSON.stringify(data));
  } catch (_err) {
    // Penyimpanan penuh/diblokir: nilai tetap hidup di memori selama halaman terbuka.
  }
}

function normalisasiHarian(data, tanggal) {
  return {
    tanggal,
    baca: angkaAman(data?.baca),
    tulis: angkaAman(data?.tulis),
    hapus: angkaAman(data?.hapus),
  };
}

function normalisasiSesi(data) {
  return {
    baca: angkaAman(data?.baca),
    tulis: angkaAman(data?.tulis),
    hapus: angkaAman(data?.hapus),
  };
}

/** Membaca penghitung harian; otomatis nol bila tanggal kuota Pasifik sudah berganti. */
function bacaHarian() {
  const tanggal = tanggalKuotaSekarang();
  const dariStorage = bacaJson(ambilStorage("harian"), KUNCI_STORAGE_PEMAKAIAN_LOKAL_FIRESTORE);
  if (dariStorage && dariStorage.tanggal === tanggal) {
    return normalisasiHarian(dariStorage, tanggal);
  }
  if (!memoriHarian || memoriHarian.tanggal !== tanggal) {
    memoriHarian = buatKosong(tanggal);
  }
  return normalisasiHarian(memoriHarian, tanggal);
}

/** Membaca penghitung sesi berjalan (sessionStorage bila tersedia). */
function bacaSesi() {
  const dariStorage = bacaJson(ambilStorage("sesi"), KUNCI_SESSION_PEMAKAIAN_LOKAL_FIRESTORE);
  if (dariStorage) return normalisasiSesi(dariStorage);
  if (!memoriSesi) memoriSesi = buatKosong();
  return normalisasiSesi(memoriSesi);
}

function simpanHarian(data) {
  const bersih = normalisasiHarian(data, data.tanggal || tanggalKuotaSekarang());
  memoriHarian = bersih;
  tulisJson(ambilStorage("harian"), KUNCI_STORAGE_PEMAKAIAN_LOKAL_FIRESTORE, bersih);
}

function simpanSesi(data) {
  const bersih = normalisasiSesi(data);
  memoriSesi = bersih;
  tulisJson(ambilStorage("sesi"), KUNCI_SESSION_PEMAKAIAN_LOKAL_FIRESTORE, bersih);
}

function beritahuPerubahan() {
  const data = ambilPemakaianLokal();
  pendengar.forEach((listener) => {
    try {
      listener(data);
    } catch (_err) {
      // Satu pendengar yang gagal tidak boleh menghentikan pendengar lain.
    }
  });
}

/**
 * Mencatat sejumlah operasi Firestore yang diperkirakan memakai kuota.
 * @param {"baca"|"tulis"|"hapus"} jenis
 * @param {number} [jumlah]
 */
export function catatPemakaianLokal(jenis, jumlah = 1) {
  if (!JENIS_OPERASI.includes(jenis)) return;
  const n = angkaAman(jumlah);
  if (n <= 0) return;

  const harian = bacaHarian();
  harian[jenis] = angkaAman(harian[jenis]) + n;
  simpanHarian(harian);

  const sesi = bacaSesi();
  sesi[jenis] = angkaAman(sesi[jenis]) + n;
  simpanSesi(sesi);

  beritahuPerubahan();
}

/**
 * Mengambil penghitung terkini untuk ditampilkan.
 * @returns {{ harian: { tanggal: string, baca: number, tulis: number, hapus: number }, sesi: { baca: number, tulis: number, hapus: number }, tanggal: string }}
 */
export function ambilPemakaianLokal() {
  const harian = bacaHarian();
  return { harian, sesi: bacaSesi(), tanggal: harian.tanggal };
}

/** Mendaftar pendengar perubahan penghitung; mengembalikan fungsi pelepas. */
export function langgananPemakaianLokal(listener) {
  if (typeof listener !== "function") return () => {};
  pendengar.add(listener);
  return () => pendengar.delete(listener);
}

// Tanggal kuota dapat berganti saat aplikasi ditinggal terbuka. Saat aplikasi
// kembali terlihat, segarkan tanggal dan kirim nilai terbaru ke UI.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") beritahuPerubahan();
  });
}