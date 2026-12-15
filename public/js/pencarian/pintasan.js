/**
 * Pintasan Papan Ketik Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Ctrl/Cmd+K, "/", navigasi panah, Enter, Escape, dan focus trap dialog.
 */
import { bukaPencarianGlobal, tutupPencarianGlobal, sorotPilihanByIndex } from "./dialog.js";
import { eksekusiPilihanItem } from "./pilihan.js";
import { state } from "./state.js";

export function tanganiKeydownDialog(e) {
  if (!state.dialogTerbuka) return;

  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    tutupPencarianGlobal(true);
    return;
  }

  if (e.key === "ArrowDown") {
    e.preventDefault();
    sorotPilihanByIndex(state.indeksPilihanAktif + 1);
    return;
  }

  if (e.key === "ArrowUp") {
    e.preventDefault();
    sorotPilihanByIndex(state.indeksPilihanAktif - 1);
    return;
  }

  if (e.key === "Enter") {
    if (
      state.indeksPilihanAktif >= 0 &&
      state.indeksPilihanAktif < state.daftarElemenPilihan.length
    ) {
      e.preventDefault();
      const el = state.daftarElemenPilihan[state.indeksPilihanAktif];
      const kelompok = el.getAttribute("data-search-kelompok");
      const id = el.getAttribute("data-search-id");
      eksekusiPilihanItem(kelompok, id);
    }
    return;
  }

  // Focus trap untuk tombol di dalam dialog
  if (e.key === "Tab") {
    const modal = document.getElementById("global-search-modal");
    if (!modal) return;
    const elemenFokusable = Array.from(
      modal.querySelectorAll('input:not([disabled]), button:not([disabled]), [tabindex="0"]')
    ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);

    if (elemenFokusable.length === 0) return;
    const pertama = elemenFokusable[0];
    const terakhir = elemenFokusable[elemenFokusable.length - 1];

    if (e.shiftKey && document.activeElement === pertama) {
      e.preventDefault();
      terakhir.focus();
    } else if (!e.shiftKey && document.activeElement === terakhir) {
      e.preventDefault();
      pertama.focus();
    }
  }
}

export function pasangPintasanKeyboardGlobal() {
  if (state.listenerKeyboardGlobalTerdaftar) return;
  state.listenerKeyboardGlobalTerdaftar = true;

  document.addEventListener("keydown", (e) => {
    // Jangan buka pencarian jika layar login sedang aktif atau aplikasi belum masuk
    const layarApp = document.getElementById("app-shell");
    if (!layarApp || layarApp.hidden) return;

    // Jangan membuka pencarian di atas dialog lain (mis. bantuan pintasan).
    // Dialog pencarian sendiri dikecualikan agar Ctrl/Cmd+K tetap bisa menutupnya.
    if (document.querySelector(".modal-overlay:not([hidden]):not(#global-search-modal)")) {
      return;
    }

    // Pintasan Ctrl+K atau Cmd+K
    const isMac = /(mac|iphone|ipod|ipad)/i.test(navigator.userAgent || "");
    const tombolKombinasi = isMac ? e.metaKey : e.ctrlKey;
    if (tombolKombinasi && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (state.dialogTerbuka) {
        tutupPencarianGlobal(true);
      } else {
        bukaPencarianGlobal();
      }
      return;
    }

    // Pintasan tombol "/" bila tidak sedang mengetik di kolom isian
    if (e.key === "/" && !state.dialogTerbuka) {
      const el = document.activeElement;
      const tag = el ? el.tagName : "";
      const isInput =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (el && el.isContentEditable);
      if (!isInput) {
        e.preventDefault();
        bukaPencarianGlobal();
      }
    }
  });
}
