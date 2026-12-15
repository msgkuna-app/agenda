/**
 * Panel Tanggal Terpilih (v2.8.3: dipisah dari kalender)
 * Menampilkan kegiatan pada tanggal terpilih, lencana hari libur/cuti/hari besar,
 * dan tombol tambah kegiatan. Tanggal terpilih dibaca dari state modul jadwal.
 */
import { escapeHtml, svgIkon } from "../util-html.js";
import { infoHari } from "../hari-libur.js";
import { isKegiatanSudahDimuat, renderKartuKegiatan } from "../modules/kegiatan/index.js";
import { hariIni } from "../util-tanggal.js";
import { formatTanggalLengkapIndonesia } from "./format.js";
import { state } from "./state.js";

const IKON_TAMBAH = (uk = 18) => svgIkon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', uk, 2.2);

/**
 * @param {Map<string, Array>} petaPerTanggal kegiatan yang sudah dikelompokkan
 *   per tanggal (hasil kelompokkanKegiatanPerTanggal).
 */
export function renderPanelTanggalTerpilih(petaPerTanggal) {
  const panelTanggalEl = document.getElementById("jadwal-selected-date-panel");
  if (!panelTanggalEl) return;

  const strHariIni = hariIni();
  const tanggalTerpilih = state.tanggalTerpilih;
  const kegiatanTerpilih = petaPerTanggal.get(tanggalTerpilih) || [];
  const labelHariIni = tanggalTerpilih === strHariIni ? "Hari ini • " : "";
  const judulTanggalTerpilih = `${labelHariIni}${formatTanggalLengkapIndonesia(tanggalTerpilih)}`;
  const infoTerpilih = infoHari(tanggalTerpilih);

  // Lencana informasi hari libur / cuti bersama / hari besar pada panel terpilih
  let bannerLiburHtml = "";
  if (infoTerpilih.libur.length > 0 || infoTerpilih.minggu || infoTerpilih.hariBesar.length > 0) {
    const daftarLencana = [];
    if (infoTerpilih.minggu && infoTerpilih.libur.length === 0) {
      daftarLencana.push(`<span class="badge-libur">Hari Minggu</span>`);
    }
    for (const l of infoTerpilih.libur) {
      if (l.jenis === "cuti") {
        daftarLencana.push(`<span class="badge-cuti" title="Cuti Bersama">Cuti bersama: ${escapeHtml(l.nama)}</span>`);
      } else if (l.jenis === "tambahan") {
        daftarLencana.push(`<span class="badge-libur" title="Libur Tambahan">Libur: ${escapeHtml(l.nama)}</span>`);
      } else {
        daftarLencana.push(`<span class="badge-libur" title="Libur Nasional">Libur nasional: ${escapeHtml(l.nama)}</span>`);
      }
    }
    for (const hb of infoTerpilih.hariBesar) {
      daftarLencana.push(`<span class="badge-hari-besar" title="Hari Besar Nasional (bukan libur)">${escapeHtml(hb.nama)}</span>`);
    }
    bannerLiburHtml = `<div class="selected-date-holidays" role="note" aria-label="Informasi hari libur dan hari besar">
      <span class="selected-date-holidays-title">Keterangan Hari:</span>
      <div class="holiday-badges-list">${daftarLencana.join("")}</div>
    </div>`;
  }

  if (!isKegiatanSudahDimuat()) {
    panelTanggalEl.innerHTML = `<div class="selected-date-header">
      <div class="selected-date-heading-wrap">
        <h3 id="jadwal-selected-date-heading" class="selected-date-title${infoTerpilih.merah ? " text-libur" : ""}">${escapeHtml(judulTanggalTerpilih)}</h3>
        <p class="selected-date-subtitle">Memuat kegiatan...</p>
      </div>
    </div>
    ${bannerLiburHtml}
    <div class="skeleton-card" role="status" aria-label="Memuat jadwal kegiatan"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-70"></div></div>`;
    return;
  }

  panelTanggalEl.innerHTML = `<div class="selected-date-header">
    <div class="selected-date-heading-wrap">
      <h3 id="jadwal-selected-date-heading" class="selected-date-title${infoTerpilih.merah ? " text-libur" : ""}">${escapeHtml(judulTanggalTerpilih)}</h3>
      <p class="selected-date-subtitle">${kegiatanTerpilih.length > 0 ? `${kegiatanTerpilih.length} kegiatan terjadwal pada tanggal ini` : "Belum ada kegiatan terjadwal pada tanggal ini"}</p>
    </div>
    <button type="button" class="btn-primary btn-sm-touch" data-action="tambah-kegiatan-tanggal" data-tanggal="${escapeHtml(tanggalTerpilih)}">${IKON_TAMBAH(16)}<span>Tambah kegiatan</span></button>
  </div>
  ${bannerLiburHtml}
  ${kegiatanTerpilih.length === 0
    ? `<div class="empty-stage-card empty-stage-compact"><p class="empty-stage-desc">Tidak ada kegiatan pada <strong>${escapeHtml(formatTanggalLengkapIndonesia(tanggalTerpilih))}</strong>. Tekan tombol <strong>Tambah kegiatan</strong> untuk mencatat agenda di tanggal ini.</p></div>`
    : `<div class="kegiatan-list-grid">${kegiatanTerpilih.map((item) => renderKartuKegiatan(item, { konteks: "jadwal", sedangOnline: navigator.onLine })).join("")}</div>`}`;
}
