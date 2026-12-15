/**
 * Controller Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Mengikat event dialog, menjalankan pencarian, dan membersihkan state.
 */
import { DEBOUNCE_DELAY_MS } from "../config/constants.js";
import { cariGlobal, normalisasiTeks } from "./kueri.js";
import { renderStatusAwal } from "./tampilan.js";
import { renderHasil } from "./hasil.js";
import { bukaPencarianGlobal, tutupPencarianGlobal } from "./dialog.js";
import { hapusRiwayatPencarian } from "./riwayat.js";
import { eksekusiPilihanItem, eksekusiLihatSemua } from "./pilihan.js";
import { pasangPintasanKeyboardGlobal, tanganiKeydownDialog } from "./pintasan.js";
import { muatSemuaDataUntukPencarian } from "./data.js";
import { buatPenyediaDataKosong, state } from "./state.js";

function jalankanPencarian(teksKueri) {
  state.kueriAktif = String(teksKueri || "").trim();
  if (!state.kueriAktif) {
    renderStatusAwal();
    return;
  }

  const sumber = state.dataLengkapSemua || {
    kegiatan: state.penyediaData.getDaftarKegiatan(),
    catatan: state.penyediaData.getDaftarCatatan(),
    dokumen: state.penyediaData.getDaftarDokumen(),
  };

  const kataKueri = normalisasiTeks(state.kueriAktif).split(/\s+/).filter(Boolean);
  const hasil = cariGlobal(state.kueriAktif, sumber);
  renderHasil(hasil, kataKueri);
}

/**
 * Menginisialisasi komponen Pencarian Global.
 * @param {{
 *   getDaftarKegiatan: () => any[],
 *   getDaftarCatatan: () => any[],
 *   getDaftarDokumen: () => any[],
 *   onPilihHasil?: (item: any) => void
 * }} opsi
 */
export function initPencarianGlobal(opsi = {}) {
  if (typeof opsi.getDaftarKegiatan === "function") {
    state.penyediaData.getDaftarKegiatan = opsi.getDaftarKegiatan;
  }
  if (typeof opsi.getDaftarCatatan === "function") {
    state.penyediaData.getDaftarCatatan = opsi.getDaftarCatatan;
  }
  if (typeof opsi.getDaftarDokumen === "function") {
    state.penyediaData.getDaftarDokumen = opsi.getDaftarDokumen;
  }
  if (typeof opsi.onPilihHasil === "function") {
    state.penanganPilihHasil = opsi.onPilihHasil;
  }

  const modal = document.getElementById("global-search-modal");
  const input = document.getElementById("global-search-input");
  const closeBtn = document.getElementById("global-search-close-btn");
  const headerBtn = document.getElementById("header-search-btn");
  const resultsRegion = document.getElementById("global-search-results");

  if (headerBtn) {
    headerBtn.onclick = (e) => {
      e.preventDefault();
      bukaPencarianGlobal(headerBtn);
    };
  }

  if (closeBtn) {
    closeBtn.onclick = () => tutupPencarianGlobal(true);
  }

  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) {
        tutupPencarianGlobal(true);
      }
    };
  }

  if (input) {
    input.oninput = () => {
      // Simpan kueri terkini segera agar menutup dialog sebelum jeda debounce
      // tetap mencatat kata kunci yang baru diketik.
      state.kueriAktif = input.value.trim();
      if (state.timerDebouncePencarian) clearTimeout(state.timerDebouncePencarian);
      state.timerDebouncePencarian = setTimeout(() => {
        jalankanPencarian(input.value);
      }, DEBOUNCE_DELAY_MS);
    };

    input.onkeydown = tanganiKeydownDialog;
  }

  if (resultsRegion) {
    resultsRegion.onclick = (e) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (!targetEl) return;

      if (targetEl.closest("[data-search-hapus-riwayat]")) {
        hapusRiwayatPencarian();
        renderStatusAwal();
        return;
      }

      const btnRiwayat = targetEl.closest("button[data-search-riwayat]");
      if (btnRiwayat && input) {
        const kueri = btnRiwayat.getAttribute("data-search-riwayat") || "";
        input.value = kueri;
        input.focus();
        jalankanPencarian(kueri);
        return;
      }

      const btnSearchServer = targetEl.closest("#btn-search-all-server");
      if (btnSearchServer) {
        btnSearchServer.setAttribute("disabled", "true");
        btnSearchServer.textContent = "Mencari di semua data...";
        // Pemuat menyalakan `sedangMemuatDataLengkap` sendiri secara sinkron;
        // menyalakannya di sini membuat pemuat langsung keluar tanpa memuat
        // (cacat lama yang membuat tombol ini tidak pernah berfungsi).
        const selesaiMemuat = muatSemuaDataUntukPencarian();
        jalankanPencarian(state.kueriAktif);
        selesaiMemuat.then(() => {
          jalankanPencarian(state.kueriAktif);
        });
        return;
      }

      const btnSeeAll = targetEl.closest("button[data-search-see-all]");
      if (btnSeeAll) {
        const kelompok = btnSeeAll.getAttribute("data-search-see-all");
        if (kelompok) eksekusiLihatSemua(kelompok);
        return;
      }

      const itemEl = targetEl.closest(".global-search-item[data-search-id]");
      if (itemEl) {
        const kelompok = itemEl.getAttribute("data-search-kelompok");
        const id = itemEl.getAttribute("data-search-id");
        eksekusiPilihanItem(kelompok, id);
      }
    };
  }

  pasangPintasanKeyboardGlobal();
}

/**
 * Membersihkan status pencarian global saat pengguna keluar (logout).
 */
export function bersihkanPencarianGlobal() {
  // Jangan simpan kueri yang masih terbuka saat logout sebagai riwayat.
  tutupPencarianGlobal(false, false);
  state.dataLengkapSemua = null;
  state.waktuMuatDataLengkap = 0;
  state.sedangMemuatDataLengkap = false;
  state.penyediaData = buatPenyediaDataKosong();
  state.penanganPilihHasil = null;
  state.kueriAktif = "";
  state.indeksPilihanAktif = -1;
  state.daftarElemenPilihan = [];
}
