/**
 * Tampilan Status Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Keadaan awal (riwayat), keadaan tanpa hasil, dan tombol "cari di server".
 */
import { escapeHtml } from "../util-html.js";
import { bacaRiwayatPencarian } from "./riwayat.js";
import { state, dataLengkapKedaluwarsa } from "./state.js";

export function formatTanggalSingkat(isoStr) {
  if (!isoStr) return "";
  const bagian = String(isoStr).slice(0, 10).split("-");
  if (bagian.length !== 3) return isoStr;
  return `${bagian[2]}/${bagian[1]}/${bagian[0]}`;
}

export function renderRiwayatPencarianHtml() {
  const riwayat = bacaRiwayatPencarian();
  if (riwayat.length === 0) return "";
  return `
    <div class="global-search-riwayat">
      <div class="global-search-riwayat-head">
        <span>Pencarian terakhir</span>
        <button type="button" class="global-search-riwayat-clear" data-search-hapus-riwayat>
          Hapus riwayat
        </button>
      </div>
      <div class="global-search-riwayat-list">
        ${riwayat
          .map(
            (kueri) =>
              `<button type="button" class="global-search-riwayat-chip" data-search-riwayat="${escapeHtml(kueri)}">${escapeHtml(kueri)}</button>`
          )
          .join("")}
      </div>
    </div>
  `;
}

export function renderStatusAwal() {
  const wadah = document.getElementById("global-search-results");
  const infoTotal = document.getElementById("global-search-count-total");
  const input = document.getElementById("global-search-input");
  if (infoTotal) infoTotal.textContent = "";
  if (input) {
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-activedescendant", "");
  }
  state.daftarElemenPilihan = [];
  state.indeksPilihanAktif = -1;

  if (!wadah) return;
  wadah.innerHTML = `
    <div class="global-search-empty-state">
      <span class="global-search-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
      </span>
      <p class="global-search-empty-title">Ketik untuk mencari</p>
      <p class="global-search-empty-desc">Cari kegiatan, catatan singkat, Google Docs, atau berkas arsip secara bersamaan.</p>
      ${renderRiwayatPencarianHtml()}
    </div>
  `;
}

export function renderStatusTidakAdaHasil(kueri) {
  const wadah = document.getElementById("global-search-results");
  const infoTotal = document.getElementById("global-search-count-total");
  const input = document.getElementById("global-search-input");
  if (infoTotal) infoTotal.textContent = "0 hasil";
  if (input) {
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-activedescendant", "");
  }
  state.daftarElemenPilihan = [];
  state.indeksPilihanAktif = -1;

  if (!wadah) return;

  const tombolServer = state.sedangMemuatDataLengkap
    ? `<div style="margin-top:14px; font-size:13px; color:var(--color-primary); display:flex; align-items:center; justify-content:center; gap:6px;">
        <span>Mencari di semua data...</span>
       </div>`
    : !state.dataLengkapSemua
      ? `<div style="margin-top:14px; text-align:center;">
          <button type="button" class="btn-secondary" id="btn-search-all-server" style="font-size:13px; padding:6px 14px;">
            Cari di semua data (termasuk server)
          </button>
         </div>`
      : dataLengkapKedaluwarsa()
        ? `<div style="margin-top:14px; font-size:12px; color:var(--color-text-muted); text-align:center;">
            Data pencarian penuh sudah lama dimuat dan mungkin sudah basi.
            <button type="button" class="btn-secondary" id="btn-search-all-server" style="font-size:12px; padding:4px 10px; margin-left:6px;">
              Muat ulang
            </button>
           </div>`
        : "";

  wadah.innerHTML = `
    <div class="global-search-empty-state">
      <span class="global-search-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="8" y1="12" x2="16" y2="12"/>
        </svg>
      </span>
      <p class="global-search-empty-title">Tidak ada hasil ditemukan</p>
      <p class="global-search-empty-desc">Tidak ditemukan kecocokan untuk <strong>&ldquo;${escapeHtml(kueri)}&rdquo;</strong>.</p>
      ${tombolServer}
    </div>
  `;
}
