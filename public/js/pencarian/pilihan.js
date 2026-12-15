/**
 * Aksi Pilihan Hasil (v2.8.3: dipisah dari pencarian-global.js)
 * Menjalankan item yang dipilih dan tombol "Lihat semua" per kelompok.
 */
import { pindahKeBagian } from "../sidebar.js";
import { tutupPencarianGlobal } from "./dialog.js";
import { state } from "./state.js";

export function eksekusiPilihanItem(kelompok, id) {
  if (!kelompok || !id) return;
  let sumberItem = null;
  if (kelompok === "kegiatan") {
    sumberItem = state.penyediaData.getDaftarKegiatan().find((k) => k.id === id);
  } else if (kelompok === "catatan") {
    sumberItem = state.penyediaData.getDaftarCatatan().find((c) => c.id === id);
  } else if (kelompok === "dokumen") {
    sumberItem = state.penyediaData.getDaftarDokumen().find((d) => d.id === id);
  }

  tutupPencarianGlobal(false);

  if (typeof state.penanganPilihHasil === "function") {
    state.penanganPilihHasil({
      ...sumberItem,
      id,
      kelompok,
    });
  }
}

export function eksekusiLihatSemua(kelompok) {
  const kueri = state.kueriAktif;
  tutupPencarianGlobal(false);
  pindahKeBagian(kelompok);

  requestAnimationFrame(() => {
    let inputTargetId = "";
    if (kelompok === "kegiatan") inputTargetId = "kegiatan-search-input";
    else if (kelompok === "catatan") inputTargetId = "catatan-search-input";
    else if (kelompok === "dokumen") inputTargetId = "dokumen-search-input";

    const inputEl = document.getElementById(inputTargetId);
    if (inputEl instanceof HTMLInputElement) {
      inputEl.value = kueri;
      inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      inputEl.focus();
    }
  });
}
