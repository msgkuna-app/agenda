/**
 * Tampilan Modul Brankas (v2.2.0)
 * Merender panel #section-brankas menurut tiga keadaan: belum disiapkan,
 * terkunci, dan terbuka. Aturan: tidak memasang event listener dan tidak
 * menulis state; hanya membaca dari inti.js.
 */
import { escapeHtml } from "../../util-html.js";
import { htmlTombolAksiLainnya } from "../../shared/menu-aksi.js";
import {
  isBrankasSudahDisetel,
  isBrankasTerbuka,
  getDaftarBrankas,
  getJumlahEntriBrankas,
} from "./inti.js";

const IKON_GEMBOK = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const IKON_LIHAT = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const IKON_SALIN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const IKON_UBAH = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
const IKON_HAPUS = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

/** Penanda kekuatan sandi (v2.12.0). ID diganti saat disisipkan ke tiap formulir. */
const HTML_KEKUATAN_SANDI = `
  <div class="kekuatan-sandi" id="ID_KEKUATAN" data-tingkat="0" hidden>
    <div class="kekuatan-sandi-batang" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
    <span class="kekuatan-sandi-label">Kekuatan sandi</span>
  </div>`;

const LABEL_KEKUATAN = ["Kekuatan sandi", "Lemah", "Sedang", "Kuat", "Sangat kuat"];

/** Menghitung tingkat kekuatan 0–4 dari panjang dan keragaman karakter. */
function hitungKekuatanSandi(nilai) {
  if (!nilai) return 0;
  let poin = 0;
  if (nilai.length >= 8) poin += 1;
  if (nilai.length >= 12) poin += 1;
  if (/[a-z]/.test(nilai) && /[A-Z]/.test(nilai)) poin += 1;
  if (/\d/.test(nilai)) poin += 1;
  if (/[^A-Za-z0-9]/.test(nilai)) poin += 1;
  return Math.min(poin, 4);
}

/**
 * Menyegarkan penanda kekuatan sandi. Dipanggil pengendali saat isian sandi berubah.
 * Elemen tersembunyi selama sandi masih kosong.
 */
export function perbaruiKekuatanSandi(idIndikator, nilai) {
  const wadah = document.getElementById(idIndikator);
  if (!wadah) return;
  const tingkat = hitungKekuatanSandi(nilai);
  wadah.hidden = tingkat === 0;
  wadah.setAttribute("data-tingkat", String(tingkat));
  const label = wadah.querySelector(".kekuatan-sandi-label");
  if (label) label.textContent = LABEL_KEKUATAN[tingkat];
}

const HTML_MODAL_GANTI = `
  <div id="brankas-ganti-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="brankas-ganti-title" hidden>
    <div class="modal-dialog">
      <h2 id="brankas-ganti-title" class="modal-title">Ganti Sandi Utama</h2>
      <p class="modal-desc">Seluruh entri brankas akan dienkripsi ulang dengan sandi utama baru. Masukkan sandi utama lama untuk konfirmasi.</p>
      <form id="brankas-ganti-form" class="brankas-form" autocomplete="off">
        <div class="form-field">
          <label for="brankas-ganti-lama" class="form-label">Sandi Utama Lama</label>
          <input type="password" id="brankas-ganti-lama" class="form-input" minlength="6" required />
        </div>
        <div class="form-field">
          <label for="brankas-ganti-baru" class="form-label">Sandi Utama Baru</label>
          <input type="password" id="brankas-ganti-baru" class="form-input" minlength="6" required />
          ${HTML_KEKUATAN_SANDI.replace("ID_KEKUATAN", "brankas-kekuatan-ganti")}
        </div>
        <div class="form-field">
          <label for="brankas-ganti-ulang" class="form-label">Ulangi Sandi Utama Baru</label>
          <input type="password" id="brankas-ganti-ulang" class="form-input" minlength="6" required />
        </div>
        <p id="brankas-ganti-error" class="field-hint-text settings-status-danger" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-action="brankas-tutup-ganti">Batal</button>
          <button type="submit" class="btn-primary">Ganti Sandi Utama</button>
        </div>
      </form>
    </div>
  </div>`;

let sudahRenderModalGanti = false;

function tampilkan(id, tampil) {
  const el = document.getElementById(id);
  if (el) el.hidden = !tampil;
}

/** Menyuntikkan modal ganti sandi utama ke <body> sekali saja, lalu menampilkannya. */
export function tampilkanModalGantiBrankas() {
  if (!sudahRenderModalGanti) {
    sudahRenderModalGanti = true;
    const wadah = document.createElement("div");
    wadah.id = "brankas-ganti-modal-root";
    wadah.innerHTML = HTML_MODAL_GANTI;
    document.body.appendChild(wadah);
  }
  tampilkanPesanErrorGantiBrankas("");
  perbaruiKekuatanSandi("brankas-kekuatan-ganti", "");
  tampilkan("brankas-ganti-modal", true);
}

export function tutupModalGantiBrankas() {
  tampilkan("brankas-ganti-modal", false);
  tampilkanPesanErrorGantiBrankas("");
}

export function tampilkanPesanErrorGantiBrankas(pesan) {
  const el = document.getElementById("brankas-ganti-error");
  if (!el) return;
  if (pesan) {
    el.textContent = pesan;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

function barisEntri(item) {
  const id = escapeHtml(item.id);
  const catatan = item.catatan
    ? `<p class="brankas-item-catatan">${escapeHtml(item.catatan)}</p>`
    : "";
  const tautan = item.tautan
    ? `<p class="brankas-item-tautan"><a href="${escapeHtml(item.tautan)}" target="_blank" rel="noopener">${escapeHtml(item.tautan)}</a></p>`
    : "";
  return `
    <li class="brankas-item" data-id="${id}">
      <div class="brankas-item-utama">
        <div class="brankas-item-teks">
          <span class="brankas-item-nama">${escapeHtml(item.nama)}</span>
          ${item.username ? `<span class="brankas-item-username">${escapeHtml(item.username)}</span>` : ""}
          <span class="brankas-item-sandi">
            <span class="brankas-sandi-mask" data-peran="mask">••••••••</span>
            <span class="brankas-sandi-nilai" data-peran="nilai" hidden>${escapeHtml(item.sandi)}</span>
          </span>
        </div>
        <div class="brankas-item-aksi">
          <button type="button" class="btn-ikon" data-action="brankas-lihat" data-id="${id}" title="Lihat/sembunyikan sandi" aria-label="Lihat/sembunyikan sandi">${IKON_LIHAT}</button>
          <button type="button" class="btn-ikon" data-action="brankas-salin" data-id="${id}" title="Salin sandi" aria-label="Salin sandi">${IKON_SALIN}</button>
          <button type="button" class="btn-ikon" data-action="brankas-ubah" data-id="${id}" title="Ubah" aria-label="Ubah">${IKON_UBAH}</button>
          <button type="button" class="btn-ikon btn-ikon-bahaya" data-action="brankas-hapus" data-id="${id}" title="Hapus" aria-label="Hapus">${IKON_HAPUS}</button>
        </div>
      </div>
      ${catatan}
      ${tautan}
    </li>`;
}

function formulirEntri(entriUbah) {
  const ubah = entriUbah || {};
  return `
    <form id="brankas-form" class="brankas-form" autocomplete="off">
      <input type="hidden" id="brankas-edit-id" value="${ubah.id ? escapeHtml(ubah.id) : ""}" />
      <div class="form-field">
        <label for="brankas-nama-input" class="form-label">Nama / Layanan</label>
        <input type="text" id="brankas-nama-input" class="form-input" maxlength="80" required value="${ubah.nama ? escapeHtml(ubah.nama) : ""}" placeholder="mis. Email Kantor" />
      </div>
      <div class="form-field">
        <label for="brankas-username-input" class="form-label">Nama Pengguna</label>
        <input type="text" id="brankas-username-input" class="form-input" maxlength="120" value="${ubah.username ? escapeHtml(ubah.username) : ""}" placeholder="mis. nama@contoh.com" />
      </div>
      <div class="form-field">
        <label for="brankas-sandi-input" class="form-label">Kata Sandi</label>
        <input type="text" id="brankas-sandi-input" class="form-input" maxlength="200" required value="${ubah.sandi ? escapeHtml(ubah.sandi) : ""}" placeholder="Kata sandi" />
      </div>
      <div class="form-field">
        <label for="brankas-tautan-input" class="form-label">Tautan (opsional)</label>
        <input type="url" id="brankas-tautan-input" class="form-input" maxlength="300" value="${ubah.tautan ? escapeHtml(ubah.tautan) : ""}" placeholder="https://..." />
      </div>
      <div class="form-field">
        <label for="brankas-catatan-input" class="form-label">Catatan (opsional)</label>
        <textarea id="brankas-catatan-input" class="form-textarea" rows="2" placeholder="Catatan tambahan">${ubah.catatan ? escapeHtml(ubah.catatan) : ""}</textarea>
      </div>
      <div class="modal-actions">
        <button type="submit" class="btn-primary">${ubah.id ? "Simpan Perubahan" : "Tambah Kata Sandi"}</button>
        ${ubah.id ? `<button type="button" id="brankas-batal-ubah" class="btn-secondary">Batal</button>` : ""}
      </div>
    </form>`;
}

/** Tab segmen Daftar/Tambah untuk brankas terbuka. */
function tabsBrankas(tabAktif) {
  const aktifDaftar = tabAktif === "daftar";
  const aktifTambah = tabAktif === "tambah";
  return `
    <div class="segmented-control brankas-tabs" role="tablist" aria-label="Bagian Brankas">
      <button type="button" class="segmented-btn${aktifDaftar ? " is-active" : ""}" data-brankas-tab="daftar" role="tab" aria-selected="${aktifDaftar}">Daftar Kata Sandi</button>
      <button type="button" class="segmented-btn${aktifTambah ? " is-active" : ""}" data-brankas-tab="tambah" role="tab" aria-selected="${aktifTambah}">Tambah Kata Sandi</button>
    </div>`;
}

/** Merender isi panel Brankas. */
export function renderHalamanBrankas(opsi = {}) {
  const panel = document.getElementById("section-brankas");
  if (!panel) return;

  const pesan = opsi.pesan
    ? `<div class="alert-box alert-box-warning" role="status"><span>${escapeHtml(opsi.pesan)}</span></div>`
    : "";

  if (!isBrankasSudahDisetel()) {
    panel.innerHTML = `<div class="page-stack">
      <div class="section-header-bar">
        <div class="section-heading-group">
          <h2 class="section-heading-title">Brankas Kata Sandi</h2>
          <p class="section-heading-subtitle">Simpan kata sandi terenkripsi. Sandi utama tidak pernah disimpan dan kunci dibuang saat keluar.</p>
        </div>
      </div>
      ${pesan}
      <section class="dash-card">
        <div class="dash-card-header"><div class="dash-card-heading-group">
          <h3 class="dash-card-title">Buat Sandi Utama</h3>
          <span class="dash-card-caption">Minimal 6 karakter. Sandi ini tidak pernah disimpan di mana pun.</span>
        </div></div>
        <div class="dash-card-body">
          <div class="alert-box alert-box-warning" role="note">
            <span>
              <strong>Tidak ada pemulihan.</strong> Sandi utama tidak dapat direset dan tidak
              tersimpan di server. Bila sandi ini lupa, seluruh isi brankas
              <strong>hilang permanen</strong> — termasuk bagi pemilik akun. Simpan sandi utama di
              pengelola kata sandi yang tepercaya.
            </span>
          </div>
          <form id="brankas-setup-form" class="brankas-form" autocomplete="off">
            <div class="form-field">
              <label for="brankas-sandi-utama" class="form-label">Sandi Utama</label>
              <input type="password" id="brankas-sandi-utama" class="form-input" minlength="6" required />
              ${HTML_KEKUATAN_SANDI.replace("ID_KEKUATAN", "brankas-kekuatan-setup")}
            </div>
            <div class="form-field">
              <label for="brankas-sandi-utama-ulang" class="form-label">Ulangi Sandi Utama</label>
              <input type="password" id="brankas-sandi-utama-ulang" class="form-input" minlength="6" required />
            </div>
            <label class="form-checkbox-label">
              <input type="checkbox" id="brankas-setup-paham" class="form-checkbox" required />
              <span>Saya mengerti bahwa bila sandi utama lupa, isi brankas tidak dapat dipulihkan.</span>
            </label>
            <div class="modal-actions"><button type="submit" class="btn-primary">Buat Brankas</button></div>
          </form>
        </div>
      </section>
    </div>`;
    return;
  }

  if (!isBrankasTerbuka()) {
    panel.innerHTML = `<div class="page-stack">
      <div class="section-header-bar">
        <div class="section-heading-group">
          <h2 class="section-heading-title">Brankas Kata Sandi</h2>
          <p class="section-heading-subtitle">Brankas terkunci. Masukkan sandi utama untuk membuka.</p>
        </div>
        <div class="section-header-actions">
          <button type="button" id="brankas-ekspor-btn" class="btn-secondary">Unduh Cadangan Terenkripsi</button>
        </div>
      </div>
      ${pesan}
      <section class="dash-card">
        <div class="dash-card-header"><div class="dash-card-heading-group">
          <h3 class="dash-card-title">${IKON_GEMBOK} Brankas Terkunci</h3>
          <span class="dash-card-caption">${getJumlahEntriBrankas()} entri tersimpan (terenkripsi).</span>
        </div></div>
        <div class="dash-card-body">
          <form id="brankas-buka-form" class="brankas-form" autocomplete="off">
            <div class="form-field">
              <label for="brankas-sandi-buka" class="form-label">Sandi Utama</label>
              <input type="password" id="brankas-sandi-buka" class="form-input" required autofocus />
            </div>
            <div class="modal-actions"><button type="submit" class="btn-primary">Buka Brankas</button></div>
          </form>
          <p class="field-hint-text">
            <strong>Unduh Cadangan Terenkripsi</strong> menyimpan salinan entri apa adanya
            (terenkripsi) beserta garam brankas. Berkas itu tidak dapat dibuka tanpa sandi utama,
            jadi simpan di tempat aman.
          </p>
        </div>
      </section>
    </div>`;
    return;
  }

  const daftar = getDaftarBrankas();
  const entriUbah = opsi.editId ? daftar.find((item) => item.id === opsi.editId) || null : null;
  const tabAktif = opsi.tab === "tambah" ? "tambah" : "daftar";
  const daftarHtml = daftar.length
    ? `<ul class="brankas-daftar">${daftar.map(barisEntri).join("")}</ul>`
    : `<p class="field-hint-text">Belum ada kata sandi tersimpan.</p>`;

  panel.innerHTML = `<div class="page-stack">
    <div class="section-header-bar">
      <div class="section-heading-group">
        <h2 class="section-heading-title">Brankas Kata Sandi</h2>
        <p class="section-heading-subtitle">${daftar.length} entri tersimpan. Isi terdekripsi hanya selama sesi ini.</p>
      </div>
      <div class="section-header-actions">
        <button type="button" id="brankas-kunci-btn" class="btn-secondary">Kunci Brankas</button>
        ${htmlTombolAksiLainnya({ items: [
          { id: "brankas-ekspor-btn", label: "Unduh Cadangan Terenkripsi" },
          { id: "brankas-ganti-btn", label: "Ganti Sandi Utama" }
        ] })}
      </div>
    </div>
    ${pesan}
    ${tabsBrankas(tabAktif)}
    <section class="dash-card" id="brankas-panel-daftar" ${tabAktif === "daftar" ? "" : "hidden"}>
      <div class="dash-card-header"><div class="dash-card-heading-group">
        <h3 class="dash-card-title">Daftar Kata Sandi</h3>
        <span class="dash-card-caption">Terenkripsi AES-GCM; kunci diturunkan dari sandi utama. Cadangan unduhan tetap terenkripsi.</span>
      </div></div>
      <div class="dash-card-body">${daftarHtml}</div>
    </section>
    <section class="dash-card" id="brankas-panel-tambah" ${tabAktif === "tambah" ? "" : "hidden"}>
      <div class="dash-card-header"><div class="dash-card-heading-group">
        <h3 class="dash-card-title">${entriUbah ? "Ubah Kata Sandi" : "Tambah Kata Sandi"}</h3>
      </div></div>
      <div class="dash-card-body">${formulirEntri(entriUbah)}</div>
    </section>
  </div>`;
}
