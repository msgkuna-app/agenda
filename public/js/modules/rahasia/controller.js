/**
 * Pengendali Modul Rahasia (v2.3.0)
 * Mengelola modal buka/buat sandi rahasia dan sesi terbuka. Menyediakan
 * `mintaBukaRahasia()` (Promise<boolean>) yang dipakai modul lain sebelum
 * menampilkan isi item rahasia, serta `butuhSandiRahasia()` untuk menandai
 * item rahasia dari form modul lain. Delegasi event dipasang sekali.
 */
import { tampilkanToast } from "../../shared/toast.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import {
  pastikanModalRahasiaTerpasang,
  tampilkanModalBukaRahasia,
  tampilkanModalKelolaRahasia,
  tutupModalRahasia,
  tampilkanPesanErrorBuka,
  tampilkanPesanErrorBuat,
  tampilkanPesanErrorGanti,
  isRahasiaTerbuka,
} from "./view.js";
import {
  setelSandiRahasia,
  bukaRahasia,
  gantiSandiRahasia,
  kunciRahasia,
  muatPengaturanRahasia,
  onPerubahanRahasiaSesi,
  isSandiRahasiaSudahDisetel,
  resetRahasiaSesi,
} from "./inti.js";

let sudahDipasang = false;
let penyelesaiMenunggu = null; // resolve(true/false) peminta buka terakhir

/** Meminta buka item rahasia; menyelesaikan true bila sesi terbuka (atau baru dibuka). */
export function mintaBukaRahasia() {
  if (isRahasiaTerbuka()) return Promise.resolve(true);
  pastikanModalRahasiaTerpasang();
  return new Promise((resolve) => {
    penyelesaiMenunggu = resolve;
    tampilkanModalBukaRahasia();
  });
}

/** Membuka modal buat sandi rahasia (dipakai modul lain sebelum menandai item pertama). */
export function mintaSetelSandiRahasia() {
  pastikanModalRahasiaTerpasang();
  return new Promise((resolve) => {
    penyelesaiMenunggu = resolve;
    tampilkanModalBukaRahasia();
  });
}

function selesaikanPeminta(nilai) {
  const penyelesai = penyelesaiMenunggu;
  penyelesaiMenunggu = null;
  if (typeof penyelesai === "function") {
    try {
      penyelesai(nilai);
    } catch (_err) {}
  }
}

function nilaiInput(id) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.value : "";
}

async function tanganiUnlock(form) {
  const sandi = nilaiInput("rahasia-sandi-input");
  try {
    await bukaRahasia(sandi);
    tutupModalRahasia();
    form.reset();
    tampilkanToast("Item rahasia terbuka untuk sesi ini.", "success");
    selesaikanPeminta(true);
  } catch (err) {
    tampilkanPesanErrorBuka(err instanceof Error ? err.message : "Gagal membuka item rahasia.");
  }
}

async function tanganiBuat(form) {
  const sandi = nilaiInput("rahasia-buat-input");
  const ulang = nilaiInput("rahasia-buat-ulang");
  if (sandi !== ulang) {
    tampilkanPesanErrorBuat("Sandi dan ulangannya tidak sama.");
    return;
  }
  try {
    await setelSandiRahasia(sandi);
    tutupModalRahasia();
    form.reset();
    tampilkanToast("Sandi rahasia disimpan dan item rahasia terbuka.", "success");
    selesaikanPeminta(true);
  } catch (err) {
    tampilkanPesanErrorBuat(formatPesanGalatFirestore(err));
  }
}

async function tanganiGanti(form) {
  const lama = nilaiInput("rahasia-lama-input");
  const baru = nilaiInput("rahasia-baru-input");
  const ulang = nilaiInput("rahasia-baru-ulang");
  if (baru !== ulang) {
    tampilkanPesanErrorGanti("Sandi baru dan ulangannya tidak sama.");
    return;
  }
  try {
    await gantiSandiRahasia(lama, baru);
    tutupModalRahasia();
    form.reset();
    tampilkanToast("Sandi rahasia berhasil diganti.", "success");
  } catch (err) {
    tampilkanPesanErrorGanti(
      err instanceof Error ? err.message : "Gagal mengganti sandi rahasia.",
    );
  }
}

/** Menyelaraskan tombol gembok di header dengan keadaan sesi rahasia. */
function perbaruiTombolHeaderRahasia() {
  const btn = document.getElementById("header-rahasia-btn");
  if (!btn) return;
  const disetel = isSandiRahasiaSudahDisetel();
  btn.hidden = !disetel;
  const terbuka = isRahasiaTerbuka();
  btn.classList.toggle("is-active", terbuka);
  btn.setAttribute("aria-pressed", terbuka ? "true" : "false");
  const label = terbuka
    ? "Item rahasia terbuka. Klik untuk mengunci atau mengganti sandi."
    : "Item rahasia terkunci. Klik untuk membuka atau mengganti sandi.";
  btn.title = label;
  btn.setAttribute("aria-label", label);
}

/** Memasang delegasi event modal rahasia + penerima perubahan sesi. */
export function initRahasia() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;

    if (e.target.closest("button[data-action='rahasia-tutup-modal']")) {
      tutupModalRahasia();
      selesaikanPeminta(false);
      return;
    }

    if (e.target.closest("#header-rahasia-btn")) {
      if (isSandiRahasiaSudahDisetel()) {
        tampilkanModalKelolaRahasia();
      } else {
        mintaBukaRahasia();
      }
      return;
    }

    if (e.target.closest("#rahasia-kunci-btn")) {
      kunciRahasia();
      tutupModalRahasia();
      tampilkanToast("Item rahasia dikunci kembali.", "info");
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "rahasia-unlock-form") {
      e.preventDefault();
      tanganiUnlock(form);
    } else if (form.id === "rahasia-buat-form") {
      e.preventDefault();
      tanganiBuat(form);
    } else if (form.id === "rahasia-ganti-form") {
      e.preventDefault();
      tanganiGanti(form);
    }
  });

  onPerubahanRahasiaSesi(perbaruiTombolHeaderRahasia);
  perbaruiTombolHeaderRahasia();
}

/** Memuat pengaturan sandi rahasia dari server (saat login). */
export async function subscribeRahasia() {
  await muatPengaturanRahasia();
}

/** Mengunci kembali dan mereset sesi rahasia (dipanggil saat keluar). */
export function lepasRahasia() {
  resetRahasiaSesi();
  penyelesaiMenunggu = null;
  tutupModalRahasia();
}

/** Bendera sesi terbuka (untuk gating tampilan di modul lain). */
export function apakahRahasiaTerbuka() {
  return isRahasiaTerbuka();
}

/** Keadaan sandi rahasia sudah ada (untuk menentukan label tombol penanda). */
export function sandiRahasiaAda() {
  return isSandiRahasiaSudahDisetel();
}

export { kunciRahasia, onPerubahanRahasiaSesi };
