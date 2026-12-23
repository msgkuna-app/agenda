/**
 * Tampilan Modul Proyek (v2.19.0)
 * Membangun panel halaman Proyek beserta dua modalnya (form proyek dan
 * konfirmasi hapus), lalu merender daftar kartu proyek. Kartu itu sendiri
 * dibangun kartu.js (v2.19.0). Tanpa event listener dan tanpa menulis state
 * data: semua data dibaca dari state modul proyek dan modul kegiatan. State
 * tampilan di sini: daftar id proyek yang kartunya dilipat, tab status yang
 * sedang dibuka (diingat per perangkat), mode tampilan (daftar/kalender),
 * kata kunci pencarian, dan bulan kalender proyek yang sedang tampil.
 *
 * v2.19.0: proyek dibagi ke empat tab menurut statusnya (Rencana, Berjalan,
 * Selesai, Dibatalkan). Tab memakai pola ARIA tablist; tombolnya dibangun
 * sekali di kerangka halaman dan hanya teks jumlah serta keadaan terpilihnya
 * yang diperbarui saat data berubah, sehingga fokus papan ketik tidak hilang.
 *
 * v2.20.0: halaman Proyek punya dua tampilan (pemilih Daftar | Kalender
 * Bulanan), bilah pencarian proyek di atas tab, dan panel kalender bulanan
 * yang dirender kalender.js. Pencarian menyaring daftar kartu per tab;
 * jumlah lencana tab mengikuti hasil saringan.
 */
import { DAFTAR_STATUS_KEGIATAN, KUNCI_STORAGE_TAB_PROYEK } from "../../config/constants.js";
import { escapeHtml, svgIkon } from "../../util-html.js";
import { hariIni, parseTanggal, tanggalLokal } from "../../util-tanggal.js";
import { getDaftarProyek, isProyekSudahDimuat } from "./state.js";
import { htmlKartuProyek } from "./kartu.js";
import { htmlHeaderHariKalenderProyek, renderKalenderProyek } from "./kalender.js";

const IKON_TUTUP = svgIkon('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 20);
const IKON_ALERT = svgIkon('<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', 18);
const IKON_DAFTAR_PROYEK = svgIkon('<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>', 16);
const IKON_KALENDER_PROYEK = svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 16);

// Id proyek yang kartunya sedang dilipat (v2.19.0). Disimpan di memori modul,
// sehingga lipatan bertahan saat kartu dirender ulang karena snapshot data,
// tetapi kembali terbuka setelah aplikasi dimuat ulang.
const kartuTerlipat = new Set();

// Tab status proyek terakhir yang dibuka (v2.19.0). Nilai null berarti belum
// dibaca dari localStorage; dibaca sekali saat halaman pertama kali dirender.
let tabProyekAktif = null;

// Mode tampilan halaman Proyek (v2.20.0): "daftar" (kartu per tab status) atau
// "kalender" (kalender bulanan rentang proyek). Tidak diingat per perangkat.
let modeTampilanProyek = "daftar";

// Kata kunci bilah pencarian proyek (v2.20.0), sama polanya dengan Kegiatan.
let kataKunciCariProyek = "";

// Bulan kalender proyek yang sedang tampil (v2.20.0). Null berarti belum
// diinisialisasi; bulan dan tanggal terpilih awal mengikuti hari ini.
let kalenderProyek = null;

function pastikanKalenderProyek() {
  if (kalenderProyek) return kalenderProyek;
  const sekarang = parseTanggal(hariIni()) || new Date();
  kalenderProyek = {
    tahun: sekarang.getFullYear(),
    bulan: sekarang.getMonth(),
    tanggalTerpilih: hariIni(),
  };
  return kalenderProyek;
}

export function getKataKunciCariProyek() {
  return kataKunciCariProyek;
}

export function setKataKunciCariProyek(nilai) {
  kataKunciCariProyek = String(nilai == null ? "" : nilai);
}

export function getModeTampilanProyek() {
  return modeTampilanProyek;
}

/** @param {string} mode "daftar" atau "kalender" */
export function setModeTampilanProyek(mode) {
  modeTampilanProyek = mode === "kalender" ? "kalender" : "daftar";
  return modeTampilanProyek;
}

export function getBulanKalenderProyek() {
  const k = pastikanKalenderProyek();
  return { tahun: k.tahun, bulan: k.bulan, tanggalTerpilih: k.tanggalTerpilih };
}

/**
 * Memilih tanggal pada kalender proyek. Bila tanggal berada di bulan lain,
 * bulan aktif ikut berpindah.
 * @param {string} tanggalStr
 */
export function pilihTanggalKalenderProyek(tanggalStr) {
  const obj = parseTanggal(tanggalStr);
  if (!obj) return;
  const k = pastikanKalenderProyek();
  k.tanggalTerpilih = tanggalStr;
  k.tahun = obj.getFullYear();
  k.bulan = obj.getMonth();
}

/**
 * Menggeser bulan kalender proyek. Tanggal terpilih menjadi hari ini bila
 * bulan tujuan memuat hari ini, selain itu tanggal 1 bulan tujuan.
 * @param {number} deltaBulan
 */
export function geserBulanKalenderProyek(deltaBulan) {
  const k = pastikanKalenderProyek();
  let bulanBaru = k.bulan + Number(deltaBulan || 0);
  let tahunBaru = k.tahun;
  while (bulanBaru < 0) { bulanBaru += 12; tahunBaru -= 1; }
  while (bulanBaru > 11) { bulanBaru -= 12; tahunBaru += 1; }
  k.tahun = tahunBaru;
  k.bulan = bulanBaru;
  const objHariIni = parseTanggal(hariIni());
  if (objHariIni && objHariIni.getFullYear() === k.tahun && objHariIni.getMonth() === k.bulan) {
    k.tanggalTerpilih = hariIni();
  } else {
    k.tanggalTerpilih = tanggalLokal(new Date(k.tahun, k.bulan, 1));
  }
}

/** Kembali ke bulan dan tanggal hari ini pada kalender proyek. */
export function kembaliKeHariIniKalenderProyek() {
  const sekarang = parseTanggal(hariIni()) || new Date();
  const k = pastikanKalenderProyek();
  k.tahun = sekarang.getFullYear();
  k.bulan = sekarang.getMonth();
  k.tanggalTerpilih = hariIni();
}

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
      <div class="proyek-header-controls">
        <div id="proyek-view-switcher" class="segmented-control" role="group" aria-label="Pilih tampilan proyek">
          <button type="button" id="btn-proyek-view-daftar" class="segmented-btn is-active" data-proyek-view="daftar" aria-pressed="true">${IKON_DAFTAR_PROYEK}<span>Daftar</span></button>
          <button type="button" id="btn-proyek-view-kalender" class="segmented-btn" data-proyek-view="kalender" aria-pressed="false">${IKON_KALENDER_PROYEK}<span>Kalender Bulanan</span></button>
        </div>
        <button type="button" id="btn-tambah-proyek" class="btn-primary">${svgIkon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 18, 2.2)}<span>Tambah Proyek</span></button>
      </div>
    </div>
    <div id="proyek-page-error" class="alert-box" role="alert" hidden>${IKON_ALERT}<span id="proyek-page-error-text"></span></div>
    <div id="proyek-toolbar" class="filter-card filter-toolbar-shell">
      <div class="compact-toolbar-row">
        <div class="search-field-wrap compact-search-wrap">
          <label for="proyek-search-input" class="sr-only">Cari proyek</label>
          ${svgIkon('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>', 18, 2, "search-field-icon")}
          <input type="search" id="proyek-search-input" class="form-input input-with-icon" placeholder="Cari nama atau catatan proyek..." autocomplete="off" />
        </div>
      </div>
    </div>
    <div id="proyek-daftar-view" class="jadwal-view-panel">
      <div class="proyek-tabs">
        <div class="proyek-tablist" role="tablist" aria-label="Status proyek">${htmlTombolTabProyek}</div>
        <div class="proyek-tabpanel">
          <div id="proyek-result-bar" class="result-summary-bar" hidden>
            <span id="proyek-result-summary" class="result-summary-text"></span>
          </div>
          <div id="proyek-tabpanel" role="tabpanel" aria-labelledby="proyek-tab-rencana">
            <div id="proyek-list-region" aria-live="polite"></div>
          </div>
        </div>
      </div>
    </div>
    <div id="proyek-kalender-view" class="jadwal-view-panel" hidden>
      <div id="proyek-calendar-nodata" role="status" hidden></div>
      <div class="calendar-card">
        <div class="calendar-toolbar">
          <div class="calendar-nav-group">
            <button type="button" id="btn-proyek-bulan-sebelumnya" class="icon-btn icon-btn-bordered" aria-label="Bulan sebelumnya" title="Bulan sebelumnya">${svgIkon('<polyline points="15 18 9 12 15 6"/>')}</button>
            <h3 id="proyek-judul-bulan" class="calendar-month-title" aria-live="polite"></h3>
            <button type="button" id="btn-proyek-bulan-berikutnya" class="icon-btn icon-btn-bordered" aria-label="Bulan berikutnya" title="Bulan berikutnya">${svgIkon('<polyline points="9 18 15 12 9 6"/>')}</button>
          </div>
          <button type="button" id="btn-proyek-hari-ini" class="btn-secondary btn-sm-touch">Hari ini</button>
        </div>
        <div class="cal-board" role="grid" aria-labelledby="proyek-judul-bulan">
          <div class="cal-weekday-row" role="row">${htmlHeaderHariKalenderProyek()}</div>
          <div id="proyek-calendar-grid" class="cal-days-grid"></div>
        </div>
      </div>
      <section id="proyek-selected-date-panel" class="selected-date-panel" aria-live="polite" aria-labelledby="proyek-selected-date-heading"></section>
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

/** Menerapkan keadaan mode tampilan (daftar/kalender) pada kerangka halaman. */
function terapkanKeadaanTampilanProyek() {
  const aktifKalender = getModeTampilanProyek() === "kalender";
  document.querySelectorAll("[data-proyek-view]").forEach((tombol) => {
    const dipilih = tombol.getAttribute("data-proyek-view") === (aktifKalender ? "kalender" : "daftar");
    tombol.classList.toggle("is-active", dipilih);
    tombol.setAttribute("aria-pressed", dipilih ? "true" : "false");
  });
  const viewDaftar = document.getElementById("proyek-daftar-view");
  const viewKalender = document.getElementById("proyek-kalender-view");
  const toolbar = document.getElementById("proyek-toolbar");
  if (viewDaftar) viewDaftar.hidden = aktifKalender;
  if (viewKalender) viewKalender.hidden = !aktifKalender;
  // Bilah pencarian hanya menyaring daftar kartu; saat kalender dibuka,
  // bilah disembunyikan agar tidak tampak sedang menyaring kalender.
  if (toolbar) toolbar.hidden = aktifKalender;
}

/** Merender seluruh halaman Proyek: daftar kartu per tab atau kalender bulanan. */
export function renderHalamanProyek() {
  pastikanKerangkaHalamanProyek();
  terapkanKeadaanTampilanProyek();

  if (getModeTampilanProyek() === "kalender") {
    renderKalenderProyek(getBulanKalenderProyek());
    return;
  }

  const region = document.getElementById("proyek-list-region");
  if (!region) return;
  terapkanKeadaanTabProyek();

  const barHasil = document.getElementById("proyek-result-bar");
  const ringkasanHasil = document.getElementById("proyek-result-summary");

  if (!isProyekSudahDimuat()) {
    if (barHasil) barHasil.hidden = true;
    region.innerHTML = `<div class="skeleton-stack" role="status" aria-label="Memuat daftar proyek"><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-80"></div><div class="skeleton-line skeleton-w-60"></div></div><div class="skeleton-card"><div class="skeleton-line skeleton-w-40"></div><div class="skeleton-line skeleton-w-70"></div><div class="skeleton-line skeleton-w-50"></div></div></div>`;
    return;
  }

  const semuaProyek = getDaftarProyek();
  const kunci = getKataKunciCariProyek().trim().toLowerCase();
  const daftar = kunci
    ? semuaProyek.filter((proyek) => {
        const judul = String(proyek.judul || "").toLowerCase();
        const catatan = String(proyek.catatan || "").toLowerCase();
        return judul.includes(kunci) || catatan.includes(kunci);
      })
    : semuaProyek;

  // Jumlah tab mengikuti daftar tersaring agar lencana sesuai kartu yang tampil.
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

  if (barHasil && ringkasanHasil) {
    if (kunci || semuaProyek.length > 0) {
      barHasil.hidden = false;
      ringkasanHasil.textContent = kunci
        ? `Menampilkan ${daftar.length} dari ${semuaProyek.length} proyek`
        : `Total ${semuaProyek.length} proyek`;
    } else {
      barHasil.hidden = true;
    }
  }

  if (semuaProyek.length === 0) {
    region.innerHTML = `<div class="empty-stage-card">
      <div class="empty-stage-icon" aria-hidden="true">${IKON_PROYEK_KOSONG}</div>
      <h3 class="empty-stage-title">Belum Ada Proyek</h3>
      <p class="empty-stage-desc">Buat proyek pertama dengan menekan tombol <strong>Tambah Proyek</strong> di atas, lalu tambahkan kegiatan apa pun ke dalamnya.</p>
    </div>`;
    return;
  }

  if (daftar.length === 0) {
    region.innerHTML = `<div class="empty-stage-card empty-stage-compact">
      <h3 class="empty-stage-title">Tidak Ada Proyek yang Cocok</h3>
      <p class="empty-stage-desc">Tidak ditemukan proyek yang sesuai dengan kata kunci pencarian. Ubah kata kunci atau kosongkan bilah pencarian.</p>
    </div>`;
    return;
  }

  const tabAktif = getTabProyekAktif();
  const daftarTab = daftar.filter((proyek) => proyek.status === tabAktif);
  if (daftarTab.length === 0) {
    region.innerHTML = `<div class="empty-stage-card empty-stage-compact">
      <h3 class="empty-stage-title">Tidak Ada Proyek Berstatus ${escapeHtml(tabAktif)}${kunci ? " yang Cocok" : ""}</h3>
      <p class="empty-stage-desc">Pilih tab lain untuk melihat proyek dengan status berbeda, atau ubah status proyek melalui menu Ubah proyek pada kartunya.</p>
    </div>`;
    return;
  }

  region.innerHTML = `<div class="kegiatan-list-grid">${daftarTab
    .map((proyek) => htmlKartuProyek(proyek, { terbuka: isKartuProyekTerbuka(proyek.id) }))
    .join("")}</div>`;
}
