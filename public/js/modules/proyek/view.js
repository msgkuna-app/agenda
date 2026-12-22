/**
 * Tampilan Modul Proyek (v2.18.0)
 * Membangun panel halaman Proyek beserta dua modalnya (form proyek dan
 * konfirmasi hapus), lalu merender kartu proyek lengkap dengan timeline
 * kegiatan di dalamnya. Tanpa event listener dan tanpa menulis state: semua
 * data dibaca dari state modul proyek dan modul kegiatan.
 */
import { escapeHtml, svgIkon } from "../../util-html.js";
import { htmlTombolAksiLainnya } from "../../shared/menu-aksi.js";
import { getDaftarKegiatan } from "../kegiatan/state.js";
import { formatRentangTanggal, formatRentangTanggalSingkat, kelasBadgeStatus } from "../kegiatan/format.js";
import { apakahRahasiaTerbuka } from "../rahasia/index.js";
import { getDaftarProyek, isProyekSudahDimuat } from "./state.js";
import { susunTimelineProyek, hitungRentangProyek, hariKeProyek } from "./format.js";

const IKON_PROYEK = svgIkon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 20);
const IKON_KALENDER = svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 15);
const IKON_MENU_UBAH = svgIkon('<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>', 16);
const IKON_MENU_HAPUS = svgIkon('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 16);
const IKON_TUTUP = svgIkon('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 20);
const IKON_ALERT = svgIkon('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', 18);

/** Menampilkan galat halaman Proyek di atas daftar. */
export function tampilkanGalatHalamanProyek(pesan) {
  const box = document.getElementById("proyek-page-error");
  const txt = document.getElementById("proyek-page-error-text");
  if (!box || !txt) return;
  txt.textContent = pesan || "";
  box.hidden = !pesan;
}

/** Menampilkan galat di dalam form proyek. */
export function setPesanGalatFormProyek(pesan) {
  const box = document.getElementById("proyek-form-alert");
  const txt = document.getElementById("proyek-form-alert-text");
  if (!box || !txt) return;
  txt.textContent = pesan || "";
  box.hidden = !pesan;
}

/**
 * Membangun kerangka #section-proyek sekali saja: kepala halaman, kotak galat,
 * wadah daftar, serta modal form dan modal hapus proyek.
 */
export function pastikanKerangkaHalamanProyek() {
  const panel = document.getElementById("section-proyek");
  if (!panel || panel.querySelector("#proyek-list-region")) return;

  panel.innerHTML = `<div class="page-stack">
    <div class="section-header-bar">
      <div class="section-heading-group">
        <h2 class="section-heading-title">Proyek</h2>
        <p class="section-heading-subtitle">Kelompokkan kegiatan ke dalam proyek dan pantau urutan waktunya dalam satu timeline.</p>
      </div>
      <div class="section-header-actions">
        <button type="button" id="btn-tambah-proyek" class="btn-primary">${svgIkon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 18, 2.2)}<span>Tambah Proyek</span></button>
      </div>
    </div>
    <div id="proyek-page-error" class="alert-box" role="alert" hidden>${IKON_ALERT}<span id="proyek-page-error-text"></span></div>
    <div id="proyek-list-region" aria-live="polite"></div>
  </div>

  <div id="proyek-form-modal" class="modal-overlay modal-sheet-mobile" role="dialog" aria-modal="true" aria-labelledby="proyek-form-title" hidden>
    <div class="modal-dialog modal-dialog-wide modal-sheet-panel">
      <div class="modal-header-row">
        <h2 id="proyek-form-title" class="modal-title">Tambah Proyek</h2>
        <button type="button" id="proyek-form-close-btn" class="icon-btn" aria-label="Tutup formulir proyek" title="Tutup">${IKON_TUTUP}</button>
      </div>
      <form id="proyek-form" class="modal-scroll-body form-stack" novalidate>
        <input type="hidden" id="proyek-edit-id" value="" />
        <div id="proyek-form-alert" class="alert-box" role="alert" hidden>${IKON_ALERT}<span id="proyek-form-alert-text"></span></div>
        <div class="form-field">
          <label for="proyek-judul-input" class="form-label">Nama Proyek <span class="required-mark">*</span></label>
          <input type="text" id="proyek-judul-input" class="form-input" maxlength="160" placeholder="Contoh: Renovasi Kantor Cabang" required autocomplete="off" />
        </div>
        <div class="form-row-2col">
          <div class="form-field">
            <label for="proyek-tanggal-input" class="form-label">Tanggal Mulai <span class="required-mark">*</span></label>
            <input type="date" id="proyek-tanggal-input" class="form-input" required />
          </div>
          <div class="form-field">
            <label for="proyek-tanggal-selesai-input" class="form-label">Target Selesai</label>
            <input type="date" id="proyek-tanggal-selesai-input" class="form-input" aria-describedby="proyek-tanggal-selesai-hint" />
            <p id="proyek-tanggal-selesai-hint" class="field-hint-text">Kosongkan bila target selesai belum ditentukan.</p>
          </div>
        </div>
        <div class="form-field">
          <label for="proyek-status-select" class="form-label">Status</label>
          <select id="proyek-status-select" class="form-select">
            <option value="Rencana">Rencana</option>
            <option value="Berjalan">Berjalan</option>
            <option value="Selesai">Selesai</option>
            <option value="Dibatalkan">Dibatalkan</option>
          </select>
        </div>
        <div class="form-field">
          <label for="proyek-catatan-input" class="form-label">Catatan</label>
          <textarea id="proyek-catatan-input" class="form-textarea" rows="3" placeholder="Tujuan proyek, ruang lingkup, atau hal penting lain..."></textarea>
        </div>
        <div class="modal-actions modal-actions-sticky">
          <button type="button" id="proyek-form-cancel-btn" class="btn-secondary">Batal</button>
          <button type="submit" id="proyek-form-submit-btn" class="btn-primary">Simpan Proyek</button>
        </div>
      </form>
    </div>
  </div>

  <div id="proyek-delete-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="proyek-delete-title" aria-describedby="proyek-delete-desc" hidden>
    <div class="modal-dialog">
      <h2 id="proyek-delete-title" class="modal-title">Pindahkan ke Sampah?</h2>
      <p id="proyek-delete-desc" class="modal-desc"></p>
      <div class="modal-actions">
        <button type="button" id="proyek-delete-cancel-btn" class="btn-secondary">Batal</button>
        <button type="button" id="proyek-delete-confirm-btn" class="btn-danger">Hapus</button>
      </div>
    </div>
  </div>`;
}

/** Satu butir timeline kegiatan. Judul rahasia disamarkan selama terkunci. */
function htmlItemTimeline(kegiatan, tanggalMulaiProyek, rahasiaTerbuka) {
  const terkunci = kegiatan.rahasia === true && !rahasiaTerbuka;
  const hariKe = hariKeProyek(kegiatan.tanggal, tanggalMulaiProyek);
  return `<li class="proyek-timeline-item">
    <div class="proyek-timeline-meta">
      <span class="proyek-timeline-tanggal">${escapeHtml(formatRentangTanggalSingkat(kegiatan))}</span>
      ${hariKe > 0 ? `<span class="proyek-timeline-hari">Hari ke-${hariKe}</span>` : ""}
      <span class="${kelasBadgeStatus(kegiatan.status)}">${escapeHtml(kegiatan.status)}</span>
    </div>
    <button type="button" class="proyek-timeline-judul" data-action="detail-kegiatan-proyek" data-id="${escapeHtml(kegiatan.id)}">${escapeHtml(terkunci ? "Kegiatan rahasia" : kegiatan.judul)}</button>
  </li>`;
}

/** Kartu satu proyek beserta ringkasan progres dan timeline kegiatannya. */
function htmlKartuProyek(proyek) {
  const timeline = susunTimelineProyek(
    getDaftarKegiatan().filter((kegiatan) => kegiatan.proyekId === proyek.id)
  );
  const ringkasan = hitungRentangProyek(proyek, timeline);
  const rahasiaTerbuka = apakahRahasiaTerbuka();

  const infoRentang = ringkasan.mulai
    ? `<span class="kegiatan-meta-item">${IKON_KALENDER}<span>${escapeHtml(formatRentangTanggal({ tanggal: ringkasan.mulai, tanggalSelesai: ringkasan.selesai }))}</span></span>`
    : "";
  const infoJumlah = `<span class="kegiatan-meta-item">${IKON_PROYEK}<span>${ringkasan.jumlahKegiatan} kegiatan</span></span>`;

  const butirTimeline = timeline.length
    ? timeline.map((kegiatan) => htmlItemTimeline(kegiatan, ringkasan.mulai, rahasiaTerbuka)).join("")
    : `<li class="proyek-timeline-kosong">Belum ada kegiatan dalam proyek ini. Tekan <strong>Tambah Kegiatan</strong> untuk mulai menyusun timeline.</li>`;

  const menuAksi = htmlTombolAksiLainnya({
    label: `Aksi lainnya untuk proyek ${proyek.judul}`,
    judul: "Aksi lainnya",
    items: [
      { label: "Ubah proyek", ikon: IKON_MENU_UBAH, atribut: { "data-action": "edit-proyek", "data-id": proyek.id } },
      { label: "Hapus proyek", ikon: IKON_MENU_HAPUS, atribut: { "data-action": "delete-proyek", "data-id": proyek.id }, bahaya: true }
    ]
  });

  return `<article class="kegiatan-card proyek-card${proyek.status === "Selesai" ? " is-completed" : ""}${proyek.status === "Dibatalkan" ? " is-cancelled" : ""}" data-id="${escapeHtml(proyek.id)}">
    <div class="kegiatan-card-top">
      <div class="kegiatan-badges-row">
        <span class="${kelasBadgeStatus(proyek.status)}">${escapeHtml(proyek.status)}</span>
        <span class="proyek-jumlah-badge">${escapeHtml(String(ringkasan.jumlahKegiatan))} kegiatan</span>
      </div>
    </div>
    <h3 class="kegiatan-card-title">${escapeHtml(proyek.judul)}</h3>
    <div class="kegiatan-meta-list">${infoRentang}${infoJumlah}</div>
    <div class="proyek-ringkasan">
      <span class="proyek-ringkasan-item"><span class="proyek-ringkasan-angka">${ringkasan.jumlahSelesai}</span> selesai</span>
      <span class="proyek-ringkasan-item"><span class="proyek-ringkasan-angka">${ringkasan.jumlahBerjalan}</span> berjalan</span>
      <span class="proyek-ringkasan-item"><span class="proyek-ringkasan-angka">${ringkasan.jumlahRencana}</span> rencana</span>
      ${ringkasan.jumlahDibatalkan > 0 ? `<span class="proyek-ringkasan-item"><span class="proyek-ringkasan-angka">${ringkasan.jumlahDibatalkan}</span> dibatalkan</span>` : ""}
    </div>
    ${proyek.catatan ? `<p class="kegiatan-card-note">${escapeHtml(proyek.catatan)}</p>` : ""}
    <div class="proyek-timeline-wrap">
      <h4 class="proyek-timeline-heading">Timeline</h4>
      <ol class="proyek-timeline">${butirTimeline}</ol>
    </div>
    <div class="kegiatan-card-footer kegiatan-card-footer-wrap">
      <button type="button" class="btn-secondary btn-sm-touch" data-action="tambah-kegiatan-proyek" data-id="${escapeHtml(proyek.id)}">Tambah Kegiatan</button>
      ${menuAksi}
    </div>
  </article>`;
}

/** Merender seluruh halaman Proyek: kerangka state, kartu, atau keadaan kosong. */
export function renderHalamanProyek() {
  pastikanKerangkaHalamanProyek();
  const region = document.getElementById("proyek-list-region");
  if (!region) return;

  if (!isProyekSudahDimuat()) {
    region.innerHTML = `<div class="skeleton-stack" role="status" aria-label="Memuat daftar proyek"><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-80"></div><div class="skeleton-line skeleton-w-60"></div></div><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-70"></div><div class="skeleton-line skeleton-w-50"></div></div></div>`;
    return;
  }

  const daftar = getDaftarProyek();
  if (daftar.length === 0) {
    region.innerHTML = `<div class="empty-stage-card">
      <div class="empty-stage-icon" aria-hidden="true">${svgIkon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 24)}</div>
      <h3 class="empty-stage-title">Belum Ada Proyek</h3>
      <p class="empty-stage-desc">Buat proyek pertama dengan menekan tombol <strong>Tambah Proyek</strong> di atas, lalu tambahkan kegiatan apa pun ke dalamnya.</p>
    </div>`;
    return;
  }

  region.innerHTML = `<div class="kegiatan-list-grid">${daftar.map(htmlKartuProyek).join("")}</div>`;
}
