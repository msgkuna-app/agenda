/**
 * Kerangka Halaman Jadwal (v2.8.3: dipisah dari jadwal.js)
 * Membangun kerangka section sekali saja (tombol tampilan, kartu kalender,
 * wadah agenda) bila belum ada. Tanpa state.
 */
import { escapeHtml, svgIkon } from "../util-html.js";
import { KOLOM_HARI_SENIN } from "./format.js";

const IKON_KALENDER = svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 16);
const IKON_DAFTAR = svgIkon('<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>', 16);
const IKON_TAMBAH = (uk = 18) => svgIkon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', uk, 2.2);
const IKON_GALAT = svgIkon('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', 18);

export function pastikanKerangkaHalamanJadwal() {
  const panel = document.getElementById("section-jadwal");
  if (!panel || panel.querySelector("#jadwal-view-switcher")) return;

  const headerKolomHari = KOLOM_HARI_SENIN.map(
    (h) => `<div class="cal-weekday-cell${h.pendek === "Min" ? " cal-weekday-min" : ""}" role="columnheader" aria-label="${escapeHtml(h.penuh)}"><span class="cal-dow-full">${escapeHtml(h.penuh)}</span><span class="cal-dow-short" aria-hidden="true">${escapeHtml(h.pendek)}</span></div>`
  ).join("");

  panel.innerHTML = `<div class="page-stack">
    <div class="section-header-bar">
      <div class="section-heading-group">
        <h2 class="section-heading-title">Jadwal Kegiatan</h2>
        <p class="section-heading-subtitle">Pantau kegiatan lewat kalender bulanan atau daftar agenda 30 hari ke depan.</p>
      </div>
      <div class="jadwal-header-controls">
        <div id="jadwal-view-switcher" class="segmented-control" role="group" aria-label="Pilih tampilan jadwal">
          <button type="button" id="btn-view-kalender" class="segmented-btn is-active" data-jadwal-view="kalender" aria-pressed="true">${IKON_KALENDER}<span>Kalender Bulanan</span></button>
          <button type="button" id="btn-view-agenda" class="segmented-btn" data-jadwal-view="agenda" aria-pressed="false">${IKON_DAFTAR}<span>Daftar Agenda</span></button>
        </div>
        <button type="button" id="btn-jadwal-tambah-utama" class="btn-primary">${IKON_TAMBAH(18)}<span>Tambah kegiatan</span></button>
      </div>
    </div>
    <div id="jadwal-page-error" class="alert-box" role="alert" hidden>${IKON_GALAT}<span id="jadwal-page-error-text"></span></div>
    <div id="jadwal-kalender-view" class="jadwal-view-panel">
      <div id="jadwal-nodata-notice" role="status" hidden></div>
      <div class="calendar-card">
        <div class="calendar-toolbar">
          <div class="calendar-nav-group">
            <button type="button" id="btn-bulan-sebelumnya" class="icon-btn icon-btn-bordered" aria-label="Bulan sebelumnya" title="Bulan sebelumnya">${svgIkon('<polyline points="15 18 9 12 15 6"/>')}</button>
            <h3 id="jadwal-judul-bulan" class="calendar-month-title" aria-live="polite"></h3>
            <button type="button" id="btn-bulan-berikutnya" class="icon-btn icon-btn-bordered" aria-label="Bulan berikutnya" title="Bulan berikutnya">${svgIkon('<polyline points="9 18 15 12 9 6"/>')}</button>
          </div>
          <button type="button" id="btn-jadwal-hari-ini" class="btn-secondary btn-sm-touch">Hari ini</button>
        </div>
        <div class="cal-board" role="grid" aria-labelledby="jadwal-judul-bulan">
          <div class="cal-weekday-row" role="row">${headerKolomHari}</div>
          <div id="jadwal-calendar-grid" class="cal-days-grid"></div>
        </div>
      </div>
      <section id="jadwal-selected-date-panel" class="selected-date-panel" aria-live="polite" aria-labelledby="jadwal-selected-date-heading"></section>
    </div>
    <div id="jadwal-agenda-view" class="jadwal-view-panel" hidden>
      <div id="jadwal-agenda-region" aria-live="polite"></div>
    </div>
  </div>`;
}

export function tampilkanGalatHalamanJadwal(pesan) {
  const box = document.getElementById("jadwal-page-error");
  const txt = document.getElementById("jadwal-page-error-text");
  if (!box || !txt) return;
  txt.textContent = pesan || "";
  box.hidden = !pesan;
}
