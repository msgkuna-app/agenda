/**
 * Dialog Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Membuka/menutup dialog, memulihkan fokus, dan menyorot pilihan keyboard.
 */
import { renderStatusAwal } from "./tampilan.js";
import { catatRiwayatPencarian } from "./riwayat.js";
import { state } from "./state.js";

export function bukaPencarianGlobal(pemicu = null) {
  const modal = document.getElementById("global-search-modal");
  const input = document.getElementById("global-search-input");
  if (!modal || !input) return;

  state.pemicuFokusTerakhir =
    pemicu instanceof HTMLElement
      ? pemicu
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

  state.dialogTerbuka = true;
  modal.hidden = false;
  input.value = "";
  state.kueriAktif = "";
  state.indeksPilihanAktif = -1;

  renderStatusAwal();

  requestAnimationFrame(() => {
    input.focus();
  });
}

export function tutupPencarianGlobal(kembalikanFokus = true, simpanRiwayat = true) {
  const modal = document.getElementById("global-search-modal");
  const input = document.getElementById("global-search-input");
  if (!modal || !state.dialogTerbuka) return;

  // Kueri yang ditutup dianggap pencarian yang dilakukan pengguna. Ini juga
  // menangkap pencarian yang tidak memilih hasil, tanpa merekam setiap ketikan
  // karena penyimpanan hanya terjadi saat dialog ditutup.
  if (simpanRiwayat && state.kueriAktif) catatRiwayatPencarian(state.kueriAktif);
  state.kueriAktif = "";

  state.dialogTerbuka = false;
  modal.hidden = true;
  if (state.timerDebouncePencarian) {
    clearTimeout(state.timerDebouncePencarian);
    state.timerDebouncePencarian = null;
  }
  if (input) {
    input.value = "";
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-activedescendant", "");
  }

  if (
    kembalikanFokus &&
    state.pemicuFokusTerakhir &&
    document.contains(state.pemicuFokusTerakhir)
  ) {
    state.pemicuFokusTerakhir.focus();
  }
  state.pemicuFokusTerakhir = null;
}

export function sorotPilihanByIndex(indeks) {
  const input = document.getElementById("global-search-input");
  if (state.daftarElemenPilihan.length === 0) {
    state.indeksPilihanAktif = -1;
    if (input) input.setAttribute("aria-activedescendant", "");
    return;
  }

  if (indeks < 0) indeks = state.daftarElemenPilihan.length - 1;
  if (indeks >= state.daftarElemenPilihan.length) indeks = 0;

  state.indeksPilihanAktif = indeks;

  state.daftarElemenPilihan.forEach((el, i) => {
    const aktif = i === indeks;
    el.classList.toggle("is-focused", aktif);
    el.setAttribute("aria-selected", aktif ? "true" : "false");
  });

  const elAktif = state.daftarElemenPilihan[indeks];
  if (elAktif) {
    if (input) input.setAttribute("aria-activedescendant", elAktif.id);
    elAktif.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}
