/**
 * Keluar Otomatis Karena Tidak Ada Aktivitas (v1.8.77)
 *
 * Melindungi perangkat yang dipakai bersama: bila tidak ada sentuhan, ketikan,
 * gulir, atau gerakan penunjuk selama JEDA_KELUAR_OTOMATIS_MS (30 menit), sesi
 * Firebase ditutup. Dua menit sebelumnya muncul peringatan dengan tombol
 * "Tetap masuk".
 *
 * Aturan yang disengaja:
 * - Selama ada modal (termasuk formulir) terbuka, keluar otomatis ditunda agar
 *   isian yang sedang diketik tidak hilang. Aktivitas di dalam modal tetap
 *   dihitung sebagai aktivitas karena peristiwanya global.
 * - Modul ini hanya mengatur penghitung waktu; proses keluar (menghentikan
 *   langganan, mencabut token, signOut) tetap dijalankan main.js.
 * - Pendengar peristiwa dilepas saat sesi berakhir sehingga tidak ada sisa
 *   timer setelah pengguna keluar atau masuk kembali.
 */
import {
  JEDA_KELUAR_OTOMATIS_MS,
  JEDA_PERINGATAN_KELUAR_OTOMATIS_MS,
} from "./config/constants.js";
import { tampilkanToast } from "./shared/toast.js";

// Cukup halus untuk peringatan 2 menit, cukup jarang untuk tidak boros.
const INTERVAL_TIK_MS = 15 * 1000;

// mousemove sengaja dipasifkan agar tidak menghambat gulir di ponsel.
const PERISTIWA_AKTIVITAS = [
  "pointerdown",
  "keydown",
  "touchstart",
  "wheel",
  "mousemove",
  "scroll",
];

let timerTik = null;
let terakhirAktif = 0;
let sudahPeringatan = false;
let sedangAktif = false;
let penanganKedaluwarsa = null;
let pendengarTerpasang = false;

/** Benar bila masih ada dialog/modal yang terbuka. */
function adaModalTerbuka() {
  return Boolean(document.querySelector(".modal-overlay:not([hidden])"));
}

/** Mencatat satu aktivitas pengguna dan membatalkan peringatan yang tampil. */
function catatAktivitas() {
  if (!sedangAktif) return;
  terakhirAktif = Date.now();
  sudahPeringatan = false;
}

function pasangPendengar() {
  if (pendengarTerpasang) return;
  pendengarTerpasang = true;
  for (const nama of PERISTIWA_AKTIVITAS) {
    window.addEventListener(nama, catatAktivitas, { passive: true });
  }
}

function lepasPendengar() {
  if (!pendengarTerpasang) return;
  pendengarTerpasang = false;
  for (const nama of PERISTIWA_AKTIVITAS) {
    window.removeEventListener(nama, catatAktivitas);
  }
}

function tik() {
  if (!sedangAktif) return;

  const diamMs = Date.now() - terakhirAktif;
  if (diamMs >= JEDA_KELUAR_OTOMATIS_MS) {
    // Formulir yang masih terbuka menandakan pengguna mungkin sedang mengisi
    // (atau membaca) sesuatu; jangan putus sesinya di tengah jalan.
    if (adaModalTerbuka()) return;

    const cb = penanganKedaluwarsa;
    hentikanKeluarOtomatis();
    if (typeof cb === "function") cb();
    return;
  }

  if (adaModalTerbuka()) return;

  if (
    !sudahPeringatan &&
    diamMs >= JEDA_KELUAR_OTOMATIS_MS - JEDA_PERINGATAN_KELUAR_OTOMATIS_MS
  ) {
    sudahPeringatan = true;
    tampilkanToast(
      "Sesi akan berakhir dalam 2 menit karena tidak ada aktivitas. Sentuh layar atau tekan \"Tetap masuk\" untuk melanjutkan.",
      "warning",
      {
        // Beri waktu lebih panjang dari jeda peringatan agar tombol sempat dipakai.
        durasiMs: JEDA_PERINGATAN_KELUAR_OTOMATIS_MS + 30 * 1000,
        aksiLabel: "Tetap masuk",
        aksiOnClick: () => catatAktivitas(),
      }
    );
  }
}

/**
 * Memulai penghitung keluar otomatis. Panggil setelah pengguna masuk.
 * Pemanggilan berulang mengatur ulang waktu diam ke nol.
 * @param {{ onKedaluwarsa?: () => void }} [opsi]
 */
export function mulaiKeluarOtomatis(opsi = {}) {
  hentikanKeluarOtomatis();
  penanganKedaluwarsa =
    typeof opsi.onKedaluwarsa === "function" ? opsi.onKedaluwarsa : null;
  sedangAktif = true;
  terakhirAktif = Date.now();
  sudahPeringatan = false;
  pasangPendengar();
  timerTik = window.setInterval(tik, INTERVAL_TIK_MS);
}

/** Menghentikan penghitung dan melepas seluruh pendengar peristiwa. */
export function hentikanKeluarOtomatis() {
  sedangAktif = false;
  penanganKedaluwarsa = null;
  sudahPeringatan = false;
  if (timerTik !== null) {
    window.clearInterval(timerTik);
    timerTik = null;
  }
  lepasPendengar();
}