/**
 * Lencana ikon aplikasi PWA (v1.8.81).
 *
 * Menampilkan jumlah kegiatan hari ini pada ikon aplikasi melalui
 * navigator.setAppBadge(). Hanya peramban/PWA yang mendukung API ini yang
 * menampilkan lencana; peramban lain tidak terpengaruh. Tidak ada pembacaan
 * Firestore tambahan — penghitungan memakai data kegiatan yang sudah dimuat.
 */
import { getDaftarKegiatan, isKegiatanSudahDimuat } from "./modules/kegiatan/index.js";
import { hariIni, tanggalDalamRentang } from "./util-tanggal.js";

function panggilBadge(nama, argumen) {
  try {
    const hasil = navigator[nama](argumen);
    if (hasil && typeof hasil.catch === "function") hasil.catch(() => {});
  } catch (_err) {
    // API lencana tidak didukung atau ditolak; abaikan.
  }
}

/** Menghapus lencana ikon aplikasi bila API tersedia. */
export function bersihkanLencanaAplikasi() {
  if (typeof navigator.clearAppBadge === "function") {
    panggilBadge("clearAppBadge");
  } else if (typeof navigator.setAppBadge === "function") {
    panggilBadge("setAppBadge", 0);
  }
}

/** Memperbarui lencana dengan jumlah kegiatan hari ini yang tidak dibatalkan. */
export function perbaruiLencanaAplikasi() {
  if (typeof navigator.setAppBadge !== "function") return;

  if (!isKegiatanSudahDimuat()) {
    bersihkanLencanaAplikasi();
    return;
  }

  const hari = hariIni();
  const jumlah = getDaftarKegiatan().filter(
    (item) =>
      item &&
      item.status !== "Dibatalkan" &&
      tanggalDalamRentang(item, hari)
  ).length;

  if (jumlah > 0) {
    panggilBadge("setAppBadge", jumlah);
  } else {
    bersihkanLencanaAplikasi();
  }
}