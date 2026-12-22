/**
 * Menu "Aksi Lainnya" (v2.16.0; dipakai kartu kegiatan sejak v2.17.0)
 * Satu tombol ikon titik-tiga yang membuka daftar aksi sekunder sebuah halaman
 * atau sebuah kartu, agar kepala halaman/kaki kartu cukup memuat satu tombol
 * utama + satu ikon (bukan deretan tombol yang menghabiskan ruang, terutama di
 * layar sempit).
 *
 * Markup dibuat oleh `htmlTombolAksiLainnya()` di view masing-masing; berkas ini
 * hanya menangani perilakunya lewat delegasi pada `document`: membuka/menutup,
 * menutup saat klik di luar/Escape/fokus keluar/gulir/ubah ukuran, dan
 * mengembalikan fokus ke tombol pemicu. Tombol aksi di dalam menu TETAP memakai
 * id aslinya (mis. `#btn-rapikan-dokumen-drive`) sehingga pengikatan controller
 * dan penonaktifan saat luring tidak perlu diubah. Butir kartu tidak ber-id;
 * atribut `data-action`/`data-id`/`data-tanggal` dibawa lewat `atribut` agar
 * delegasi controller yang sudah ada tetap bekerja.
 */
import { escapeHtml, svgIkon } from "../util-html.js";

const IKON_TITIK_TIGA = svgIkon(
  '<circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/>',
  20
);

const KELAS_WRAP = ".aksi-menu-wrap";
const KELAS_POPOVER = ".aksi-menu-popover";
const KELAS_TOMBOL = ".aksi-menu-btn";

let menuTerbuka = null; // { tombol, popover }
let sudahDipasang = false;

/**
 * Membangun markup tombol "Aksi lainnya" beserta menu aksinya.
 * Setiap butir boleh membawa `ikon` (string SVG), `id` tombol aslinya,
 * `atribut` (objek atribut data dan title tambahan), `nonaktif` (tombol disabled) dan
 * `bahaya` (warna aksi berbahaya).
 *
 * @param {{
 *   label?: string,
 *   judul?: string,
 *   items?: Array<{
 *     id?: string, label: string, ikon?: string,
 *     atribut?: Record<string, string>, nonaktif?: boolean, bahaya?: boolean
 *   }>
 * }} [opsi] `judul` menggantikan teks `title` tombol pemicu (bawaannya `label`).
 * @returns {string}
 */
export function htmlTombolAksiLainnya(opsi = {}) {
  const label = opsi.label || "Aksi lainnya";
  const items = Array.isArray(opsi.items) ? opsi.items : [];
  const butir = items
    .map((item) => {
      const atribut = Object.entries(item.atribut || {})
        .filter(([, nilai]) => nilai !== undefined && nilai !== null && nilai !== "")
        .map(([nama, nilai]) => ` ${nama}="${escapeHtml(nilai)}"`)
        .join("");
      const kelas = item.bahaya ? "aksi-menu-item aksi-menu-item-bahaya" : "aksi-menu-item";
      return `<button type="button" class="${kelas}" role="menuitem"${
        item.id ? ` id="${escapeHtml(item.id)}"` : ""
      }${atribut}${item.nonaktif ? " disabled" : ""}>${item.ikon || ""}<span>${escapeHtml(item.label)}</span></button>`;
    })
    .join("");

  const judul = opsi.judul || label;

  return `<div class="aksi-menu-wrap">
      <button
        type="button"
        class="icon-btn icon-btn-bordered aksi-menu-btn"
        aria-haspopup="menu"
        aria-expanded="false"
        aria-label="${escapeHtml(label)}"
        title="${escapeHtml(judul)}"
      >${IKON_TITIK_TIGA}</button>
      <div class="aksi-menu-popover" role="menu" aria-label="${escapeHtml(label)}" hidden>${butir}</div>
    </div>`;
}

function tutupMenuAksi(kembalikanFokus = false) {
  if (!menuTerbuka) return;
  const { tombol, popover } = menuTerbuka;
  popover.hidden = true;
  tombol.setAttribute("aria-expanded", "false");
  menuTerbuka = null;
  if (kembalikanFokus && tombol instanceof HTMLElement && tombol.isConnected) {
    tombol.focus();
  }
}

function bukaMenuAksi(tombol, popover) {
  tutupMenuAksi(false);
  popover.hidden = false;
  tombol.setAttribute("aria-expanded", "true");
  menuTerbuka = { tombol, popover };
  aturArahPopover(popover);
  const pertama = popover.querySelector("button:not([disabled])");
  // preventScroll: tombol pemicu di kartu dekat tepi bawah layar tidak boleh
  // memicu gulir (yang akan menutup menu lewat pendengar scroll di bawah).
  if (pertama instanceof HTMLElement) pertama.focus({ preventScroll: true });
}

/**
 * Membalik popover ke atas tombol pemicu bila membuka ke bawah akan keluar
 * dari tepi bawah layar dan ruang di atasnya cukup. Dipakai menu kepala
 * halaman, kartu kegiatan, dan menu titik-tiga daftar Dokumen.
 *
 * @param {HTMLElement} popover
 */
export function aturArahPopover(popover) {
  popover.classList.remove("popover-atas");
  const rect = popover.getBoundingClientRect();
  const pemicu = popover.parentElement;
  if (!pemicu) return;
  const batasAtas = pemicu.getBoundingClientRect().top;
  if (rect.bottom > window.innerHeight - 8 && batasAtas > rect.height + 8) {
    popover.classList.add("popover-atas");
  }
}

function tanganiKlik(e) {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;

  const tombol = target.closest(KELAS_TOMBOL);
  if (tombol) {
    const wrap = tombol.closest(KELAS_WRAP);
    const popover = wrap ? wrap.querySelector(KELAS_POPOVER) : null;
    if (!popover) return;
    if (menuTerbuka && menuTerbuka.tombol === tombol) {
      tutupMenuAksi(false);
    } else {
      bukaMenuAksi(tombol, popover);
    }
    return;
  }

  if (!menuTerbuka) return;
  // Klik pada aksi di dalam menu: biarkan aksi berjalan, lalu tutup menunya.
  if (target.closest(KELAS_POPOVER)) {
    tutupMenuAksi(false);
    return;
  }
  // Klik di luar menu menutupnya.
  if (!target.closest(KELAS_WRAP)) tutupMenuAksi(false);
}

/**
 * Memasang pendengar menu aksi halaman; aman dipanggil berulang kali.
 * Dipanggil sekali dari main.js saat antarmuka disiapkan.
 */
export function initMenuAksiHalaman() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  document.addEventListener("click", tanganiKlik);

  document.addEventListener("keydown", (e) => {
    if (!menuTerbuka || e.key !== "Escape") return;
    e.preventDefault();
    tutupMenuAksi(true);
  });

  // Bila fokus papan ketik keluar dari menu (mis. Tab melewati butir terakhir),
  // tutup menu. Fokus yang berpindah ke dalam menu tetap membiarkannya terbuka.
  document.addEventListener("focusin", (e) => {
    if (!menuTerbuka) return;
    const target = e.target instanceof Element ? e.target : null;
    const wrap = menuTerbuka.popover.closest(KELAS_WRAP);
    if (target && wrap && wrap.contains(target)) return;
    tutupMenuAksi(false);
  });

  // Menu menempel pada tombol pemicunya, sehingga digulir atau berubah ukuran
  // posisinya bisa meleset; menutupnya lebih jujur daripada membiarkannya.
  document.addEventListener("scroll", () => tutupMenuAksi(false), {
    capture: true,
    passive: true,
  });
  window.addEventListener("resize", () => tutupMenuAksi(false));

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) tutupMenuAksi(false);
  });
}

/** Menutup menu aksi yang sedang terbuka (mis. saat berpindah halaman). */
export function tutupMenuAksiHalaman() {
  tutupMenuAksi(false);
}
