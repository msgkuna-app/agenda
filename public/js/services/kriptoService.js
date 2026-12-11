/**
 * Layanan Kriptografi (v2.2.0)
 * Satu-satunya berkas yang memakai Web Crypto (crypto.subtle) untuk fitur
 * brankas kata sandi dan sandi rahasia. Sandi utama TIDAK pernah disimpan:
 * kunci AES-GCM diturunkan dari sandi via PBKDF2-SHA256, sedangkan verifikasi
 * sandi memakai turunan PBKDF2 terpisah (garam + akhiran tetap) yang disimpan
 * sebagai hash. Arah dependensi: services -> config.
 *
 * Web Crypto hanya tersedia di konteks aman (HTTPS atau localhost).
 */
import {
  ITERASI_PBKDF2,
  PANJANG_GARAM_BYTES,
  PANJANG_IV_BYTES,
} from "../config/constants.js";

const AKHIRAN_GARAM_VERIFIKASI = "::verifikasi-brankas";

/** Memastikan Web Crypto tersedia; bila tidak, lempar pesan yang jelas. */
export function pastikanWebCrypto() {
  if (!(typeof crypto !== "undefined" && crypto.subtle && typeof crypto.getRandomValues === "function")) {
    throw new Error(
      "Fitur enkripsi membutuhkan koneksi aman (HTTPS atau localhost) dan peramban modern yang mendukung Web Crypto."
    );
  }
}

function bytesToBase64(bytes) {
  let biner = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) biner += String.fromCharCode(arr[i]);
  return btoa(biner);
}

function base64ToBytes(b64) {
  const biner = atob(String(b64 || ""));
  const out = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i += 1) out[i] = biner.charCodeAt(i);
  return out;
}

/** Membuat garam acak (base64). */
export function acakGaram() {
  pastikanWebCrypto();
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(PANJANG_GARAM_BYTES)));
}

/** Membuat IV acak (base64) untuk satu operasi AES-GCM. */
export function acakIv() {
  pastikanWebCrypto();
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(PANJANG_IV_BYTES)));
}

/**
 * Menurunkan CryptoKey AES-GCM (256-bit) dari sandi + garam (base64).
 * @param {string} sandi
 * @param {string} garamB64
 * @returns {Promise<CryptoKey>}
 */
export async function turunkanKunciDariSandi(sandi, garamB64) {
  pastikanWebCrypto();
  const enc = new TextEncoder();
  const bahan = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(sandi || "")),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: base64ToBytes(garamB64),
      iterations: ITERASI_PBKDF2,
      hash: "SHA-256",
    },
    bahan,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Menghitung hash verifikasi sandi (base64) memakai PBKDF2 dengan garam
 * yang diberi akhiran tetap, sehingga berbeda dari kunci enkripsi.
 * @param {string} sandi
 * @param {string} garamB64
 * @returns {Promise<string>}
 */
export async function hashVerifikasi(sandi, garamB64) {
  pastikanWebCrypto();
  const enc = new TextEncoder();
  const bahan = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(sandi || "")),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const garamDasar = base64ToBytes(garamB64);
  const akhiran = enc.encode(AKHIRAN_GARAM_VERIFIKASI);
  const salt = new Uint8Array(garamDasar.length + akhiran.length);
  salt.set(garamDasar, 0);
  salt.set(akhiran, garamDasar.length);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: ITERASI_PBKDF2, hash: "SHA-256" },
    bahan,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

/**
 * Mengenkripsi teks menjadi { data, iv } (base64).
 * @param {string} teks
 * @param {CryptoKey} kunci
 * @returns {Promise<{ data: string, iv: string }>}
 */
export async function enkripsi(teks, kunci) {
  pastikanWebCrypto();
  const iv = crypto.getRandomValues(new Uint8Array(PANJANG_IV_BYTES));
  const buf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    kunci,
    new TextEncoder().encode(String(teks == null ? "" : teks))
  );
  return { data: bytesToBase64(new Uint8Array(buf)), iv: bytesToBase64(iv) };
}

/**
 * Mendekripsi { data, iv } (base64) menjadi teks.
 * @param {string} dataB64
 * @param {string} ivB64
 * @param {CryptoKey} kunci
 * @returns {Promise<string>}
 */
export async function dekripsi(dataB64, ivB64, kunci) {
  pastikanWebCrypto();
  const buf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(ivB64) },
    kunci,
    base64ToBytes(dataB64)
  );
  return new TextDecoder().decode(buf);
}
