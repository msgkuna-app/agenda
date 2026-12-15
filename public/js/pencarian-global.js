/**
 * Modul Pencarian Global (Agenda & Arsip) — pintu re-export.
 * v2.8.3: isi dipecah ke folder ./pencarian/ agar tiap berkas di bawah ±250 baris.
 * Nama yang diekspor di sini tetap sama agar pemanggil lama tidak berubah.
 */
export { escapeHtml } from "./util-html.js";
export { normalisasiTeks, sorotKata, cariGlobal } from "./pencarian/kueri.js";
export { muatSemuaDataUntukPencarian } from "./pencarian/data.js";
export { bukaPencarianGlobal, tutupPencarianGlobal } from "./pencarian/dialog.js";
export { initPencarianGlobal, bersihkanPencarianGlobal } from "./pencarian/controller.js";
