/**
 * Dialog bantuan pintasan keyboard (v1.8.80).
 *
 * Satu modal "?" yang menjelaskan pintasan yang sudah ada (pencarian global,
 * navigasi hasil, dan Escape), ditambah tombol bantuan di header. Modul ini
 * hanya mengurus tampil/sembunyi, fokus, dan tombol "?"; pintasan pencarian
 * tetap dimiliki pencarian-global.js.
 */

let modalTerbuka = false;
let pemicuFokusTerakhir = null;
let sudahDiikat = false;

function elemenFokusable(modal) {
  if (!modal) return [];
  return Array.from(
    modal.querySelectorAll('button:not([disabled]), [href], [tabindex="0"]')
  ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);
}

export function bukaBantuanPintasan(pemicu = null) {
  const modal = document.getElementById("shortcut-help-modal");
  if (!modal || modalTerbuka) return;
  pemicuFokusTerakhir =
    pemicu instanceof HTMLElement
      ? pemicu
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  modalTerbuka = true;
  modal.hidden = false;
  requestAnimationFrame(() => {
    const fokusable = elemenFokusable(modal);
    if (fokusable.length > 0) fokusable[0].focus();
  });
}

export function tutupBantuanPintasan(kembalikanFokus = true) {
  const modal = document.getElementById("shortcut-help-modal");
  if (!modal || !modalTerbuka) return;
  modalTerbuka = false;
  modal.hidden = true;
  if (
    kembalikanFokus &&
    pemicuFokusTerakhir &&
    document.contains(pemicuFokusTerakhir)
  ) {
    pemicuFokusTerakhir.focus();
  }
  pemicuFokusTerakhir = null;
}

function tanganiKeydown(e) {
  const modal = document.getElementById("shortcut-help-modal");
  if (!modal) return;

  if (modalTerbuka) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      tutupBantuanPintasan(true);
      return;
    }
    if (e.key === "Tab") {
      const fokusable = elemenFokusable(modal);
      if (fokusable.length === 0) return;
      const pertama = fokusable[0];
      const terakhir = fokusable[fokusable.length - 1];
      if (e.shiftKey && document.activeElement === pertama) {
        e.preventDefault();
        terakhir.focus();
      } else if (!e.shiftKey && document.activeElement === terakhir) {
        e.preventDefault();
        pertama.focus();
      }
    }
    return;
  }

  if (e.defaultPrevented) return;
  if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;

  const appShell = document.getElementById("app-shell");
  if (!appShell || appShell.hidden) return;

  const aktif = document.activeElement;
  const tag = aktif ? aktif.tagName : "";
  const sedangMengetik =
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    Boolean(aktif && aktif.isContentEditable);
  if (sedangMengetik) return;

  // Jangan tumpuk bantuan di atas dialog lain yang sedang terbuka.
  if (document.querySelector(".modal-overlay:not([hidden])")) return;

  e.preventDefault();
  bukaBantuanPintasan(aktif instanceof HTMLElement ? aktif : null);
}

export function initBantuanPintasan() {
  if (sudahDiikat) return;
  sudahDiikat = true;

  const modal = document.getElementById("shortcut-help-modal");
  const btnHeader = document.getElementById("shortcut-help-btn");
  const btnTutup = document.getElementById("shortcut-help-done-btn");

  if (btnHeader) {
    btnHeader.addEventListener("click", () => bukaBantuanPintasan(btnHeader));
  }
  if (btnTutup) {
    btnTutup.addEventListener("click", () => tutupBantuanPintasan(true));
  }
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) tutupBantuanPintasan(true);
    });
  }

  document.addEventListener("keydown", tanganiKeydown);
}