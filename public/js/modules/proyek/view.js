/**
 * Tampilan Modul Proyek (v2.19.0)
 * Membangun panel halaman Proyek beserta dua modalnya (form proyek dan
 * konfirmasi hapus), lalu merender daftar kartu proyek. Kartu itu sendiri
 * dibangun kartu.js (v2.19.0). Tanpa event listener dan tanpa menulis state
 * data: semua data dibaca dari state modul proyek dan modul kegiatan. State
 * tampilan di sini hanya dua: daftar id proyek yang kartunya dilipat dan tab
 * status yang sedang dibuka (diingat per perangkat).
 *
 * v2.19.0: proyek dibagi ke empat tab menurut statusnya (Rencana, Berjalan,
 * Selesai, Dibatalkan). Tab memakai pola ARIA tablist; tombolnya dibangun
 * sekali di kerangka halaman dan hanya teks jumlah serta keadaan terpilihnya
 * yang diperbarui saat data berubah, sehingga fokus papan ketik tidak hilang.
 */
import { DAFTAR_STATUS_KEGIATAN, KUNCI_STORAGE_TAB_PROYEK } from "../../config/constants.js";
import { escapeHtml, svgIkon } from "../../util-html.js";
import { getDaftarProyek, isProyekSudahDimuat } from "./state.js";
import { htmlKartuProyek } from "./kartu.js";

const IKON_TUTUP = svgIkon('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 20);
const IKON_ALERT = svgIkon('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', 18);

// Id proyek yang kartunya sedang dilipat (v2.19.0). Disimpan di memori modul,
// sehingga lipatan bertahan saat kartu dirender ulang karena snapshot data,
// tetapi kembali terbuka setelah aplikasi dimuat ulang.
const kartuTerlipat = new Set();

// Tab status proyek terakhir yang dibuka (v2.19.0). Nilai null berarti belum
// dibaca dari localStorage; dibaca sekali saat halaman pertama kali dirender.
let tabProyekAktif = null;

const IKON_PROYEK_KOSONG = svgIkon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 24);

// Tombol keempat tab dibangun sekali di kerangka halaman. Jumlah proyek per
// status hanya mengubah teks lencana di dalam tombol, bukan mengganti tombol,
// agar fokus papan ketik tidak hilang saat data berubah.
const htmlTombolTabProyek = DAFTAR_STATUS_KEGIATAN.map((status) => {
  const idTab = `proyek-tab-${status.toLowerCase()}`;
  return `<button type="button" id="${idTab}" class="proyek-tab" role="tab" aria-controls="proyek-tabpanel" aria-selected="false" tabindex="-1" data-proyek-tab="${status}"><span>${status}</span><span class="proyek-tab-count" data-proyek-tab-count="${status}">0</span></button>`;
}).join("");

/** Membaca tab proyek terakhir yang dibuka; tidak valid berarti tab pertama. */
function bacaTabProyekTersimpan() {
  try {
    const nilai = localStorage.getItem(KUNCI_STORAGE_TAB_PROYEK);
    return DAFTAR_STATUS_KEGIATAN.includes(nilai) ? nilai : DAFTAR_STATUS_KEGIATAN[0];
  } catch (_e) {
    return DAFTAR_STATUS_KEGIATAN[0];
  }
}

/** Nama tab status proyek yang sedang dibuka. */
export function getTabProyekAktif() {
  if (!tabProyekAktif) tabProyekAktif = bacaTabProyekTersimpan();
  return tabProyekAktif;
}

/** Menandai tab aktif pada tombol dan panelnya (tanpa menyentuh data). */
function terapkanKeadaanTabProyek() {
  const aktif = getTabProyekAktif();
  document.querySelectorAll("[data-proyek-tab]").forEach((tombol) => {
    const dipilih = tombol.getAttribute("data-proyek-tab") === aktif;
    tombol.classList.toggle("is-active", dipilih);
    tombol.setAttribute("aria-selected", dipilih ? "true" : "false");
    tombol.setAttribute("tabindex", dipilih ? "0" : "-1");
    if (dipilih) {
      const panel = document.getElementById("proyek-tabpanel");
      if (panel) panel.setAttribute("aria-labelledby", tombol.id);
    }
  });
}

/**
 * Membuka satu tab status proyek dan mengingatnya per perangkat.
 * @param {string} nama salah satu DAFTAR_STATUS_KEGIATAN
 * @returns {string} tab yang benar-benar diterapkan
 */
export function terapkanTabProyek(nama) {
  tabProyekAktif = DAFTAR_STATUS_KEGIATAN.includes(nama) ? nama : DAFTAR_STATUS_KEGIATAN[0];
  try {
    localStorage.setItem(KUNCI_STORAGE_TAB_PROYEK, tabProyekAktif);
  } catch (_e) {
    // Abaikan kendala akses localStorage
  }
  terapkanKeadaanTabProyek();
  return tabProyekAktif;
}

/** Memperbarui lencana jumlah proyek pada tiap tombol tab. */
function perbaruiJumlahTabProyek(jumlahPerStatus) {
  document.querySelectorAll("[data-proyek-tab-count]").forEach((el) => {
    const status = el.getAttribute("data-proyek-tab-count") || "";
    const jumlah = Number(jumlahPerStatus[status] || 0);
    el.textContent = String(jumlah);
    el.classList.toggle("is-kosong", jumlah === 0);
  });
}

/**
 * Mencatat keadaan lipat satu kartu. Dipanggil controller saat event `toggle`.
 * @param {string} proyekId
 * @param {boolean} terbuka
 */
export function setelKartuProyekTerbuka(proyekId, terbuka) {
  const targetId = String(proyekId || "").trim();
  if (!targetId) return;
  if (terbuka) kartuTerlipat.delete(targetId);
  else kartuTerlipat.add(targetId);
}

/** Membaca apakah kartu satu proyek sedang dilipat. */
export function isKartuProyekTerbuka(proyekId) {
  return !kartuTerlipat.has(String(proyekId || "").trim());
}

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
    <div class="proyek-tabs">
      <div class="proyek-tablist" role="tablist" aria-label="Status proyek">${htmlTombolTabProyek}</div>
      <div id="proyek-tabpanel" class="proyek-tabpanel" role="tabpanel" aria-labelledby="proyek-tab-rencana">
        <div id="proyek-list-region" aria-live="polite"></div>
      </div>
    </div>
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

/** Merender seluruh halaman Proyek: kerangka state, kartu, atau keadaan kosong. */
export function renderHalamanProyek() {
  pastikanKerangkaHalamanProyek();
  const region = document.getElementById("proyek-list-region");
  if (!region) return;
  terapkanKeadaanTabProyek();

  if (!isProyekSudahDimuat()) {
    region.innerHTML = `<div class="skeleton-stack" role="status" aria-label="Memuat daftar proyek"><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-80"></div><div class="skeleton-line skeleton-w-60"></div></div><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-70"></div><div class="skeleton-line skeleton-w-50"></div></div></div>`;
    return;
  }

  const daftar = getDaftarProyek();
  const jumlahPerStatus = {};
  DAFTAR_STATUS_KEGIATAN.forEach((status) => {
    jumlahPerStatus[status] = 0;
  });
  daftar.forEach((proyek) => {
    if (Object.prototype.hasOwnProperty.call(jumlahPerStatus, proyek.status)) {
      jumlahPerStatus[proyek.status] += 1;
    }
  });
  perbaruiJumlahTabProyek(jumlahPerStatus);

  const tabAktif = getTabProyekAktif();
  if (daftar.length === 0) {
    region.innerHTML = `<div class="empty-stage-card">
      <div class="empty-stage-icon" aria-hidden="true">${IKON_PROYEK_KOSONG}</div>
      <h3 class="empty-stage-title">Belum Ada Proyek</h3>
      <p class="empty-stage-desc">Buat proyek pertama dengan menekan tombol <strong>Tambah Proyek</strong> di atas, lalu tambahkan kegiatan apa pun ke dalamnya.</p>
    </div>`;
    return;
  }

  const daftarTab = daftar.filter((proyek) => proyek.status === tabAktif);
  if (daftarTab.length === 0) {
    region.innerHTML = `<div class="empty-stage-card empty-stage-compact">
      <h3 class="empty-stage-title">Tidak Ada Proyek Berstatus ${escapeHtml(tabAktif)}</h3>
      <p class="empty-stage-desc">Pilih tab lain untuk melihat proyek dengan status berbeda, atau ubah status proyek melalui menu Ubah proyek pada kartunya.</p>
    </div>`;
    return;
  }

  region.innerHTML = `<div class="kegiatan-list-grid">${daftarTab
    .map((proyek) => htmlKartuProyek(proyek, { terbuka: isKartuProyekTerbuka(proyek.id) }))
    .join("")}</div>`;
}
