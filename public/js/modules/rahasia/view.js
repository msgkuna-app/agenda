/**
 * Tampilan Modul Rahasia (v2.3.0)
 * Modal pembuka item rahasia + modal pembuatan sandi rahasia. Berisi murni DOM:
 * tidak memasang listener; semua aksi diikat controller lewat delegasi.
 */
import { isSandiRahasiaSudahDisetel, isRahasiaTerbuka } from "./inti.js";

let sudahRenderModal = false;

const HTML_MODAL_BUKA = `
  <div id="rahasia-unlock-modal" class="modal-backdrop" hidden data-modal="rahasia">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rahasia-unlock-title">
      <div class="modal-head">
        <h3 id="rahasia-unlock-title" class="modal-title">Buka Item Rahasia</h3>
        <button type="button" class="modal-close" data-action="rahasia-tutup-modal" aria-label="Tutup">×</button>
      </div>
      <form id="rahasia-unlock-form" class="brankas-form" autocomplete="off">
        <p class="field-hint-text">Konten ini dirahasiakan. Masukkan sandi rahasia untuk membuka seluruh item rahasia pada sesi ini.</p>
        <div class="form-field">
          <label for="rahasia-sandi-input" class="form-label">Sandi Rahasia</label>
          <input type="password" id="rahasia-sandi-input" class="form-input" minlength="4" required autofocus />
        </div>
        <p id="rahasia-unlock-error" class="field-hint-text settings-status-danger" hidden></p>
        <div class="modal-actions">
          <button type="submit" class="btn-primary">Buka</button>
          <button type="button" class="btn-secondary" data-action="rahasia-tutup-modal">Batal</button>
        </div>
      </form>
    </div>
  </div>`;

const HTML_MODAL_BUAT = `
  <div id="rahasia-buat-modal" class="modal-backdrop" hidden data-modal="rahasia">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="rahasia-buat-title">
      <div class="modal-head">
        <h3 id="rahasia-buat-title" class="modal-title">Buat Sandi Rahasia</h3>
        <button type="button" class="modal-close" data-action="rahasia-tutup-modal" aria-label="Tutup">×</button>
      </div>
      <form id="rahasia-buat-form" class="brankas-form" autocomplete="off">
        <p class="field-hint-text">Belum ada sandi rahasia. Tentukan sandi minimal 4 karakter untuk mengunci item rahasia. Sandi tidak disimpan; hanya verifikasinya yang tersimpan.</p>
        <div class="form-field">
          <label for="rahasia-buat-input" class="form-label">Sandi Rahasia</label>
          <input type="password" id="rahasia-buat-input" class="form-input" minlength="4" required />
        </div>
        <div class="form-field">
          <label for="rahasia-buat-ulang" class="form-label">Ulangi Sandi Rahasia</label>
          <input type="password" id="rahasia-buat-ulang" class="form-input" minlength="4" required />
        </div>
        <p id="rahasia-buat-error" class="field-hint-text settings-status-danger" hidden></p>
        <div class="modal-actions">
          <button type="submit" class="btn-primary">Simpan & Buka</button>
          <button type="button" class="btn-secondary" data-action="rahasia-tutup-modal">Batal</button>
        </div>
      </form>
    </div>
  </div>`;

/** Menyuntikkan kedua modal rahasia ke <body> sekali saja. */
export function pastikanModalRahasiaTerpasang() {
  if (sudahRenderModal) return;
  sudahRenderModal = true;
  const wadah = document.createElement("div");
  wadah.id = "rahasia-modals-root";
  wadah.innerHTML = HTML_MODAL_BUKA + HTML_MODAL_BUAT;
  document.body.appendChild(wadah);
}

function tampilkan(id, tampil) {
  const el = document.getElementById(id);
  if (el) el.hidden = !tampil;
}

function setPesanError(idModal, pesan) {
  const el = document.getElementById(idModal === "buat" ? "rahasia-buat-error" : "rahasia-unlock-error");
  if (!el) return;
  if (pesan) {
    el.textContent = pesan;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

/** Menampilkan modal buka (atau modal buat bila belum disetel). Mengembalikan true bila sudah terbuka. */
export function tampilkanModalBukaRahasia() {
  pastikanModalRahasiaTerpasang();
  if (isRahasiaTerbuka()) return true;
  setPesanError("buka", "");
  setPesanError("buat", "");
  if (!isSandiRahasiaSudahDisetel()) {
    tampilkan("rahasia-buat-modal", true);
    tampilkan("rahasia-unlock-modal", false);
  } else {
    tampilkan("rahasia-unlock-modal", true);
    tampilkan("rahasia-buat-modal", false);
  }
  return false;
}

/** Menutup kedua modal rahasia. */
export function tutupModalRahasia() {
  tampilkan("rahasia-unlock-modal", false);
  tampilkan("rahasia-buat-modal", false);
  setPesanError("buka", "");
  setPesanError("buat", "");
}

export function tampilkanPesanErrorBuka(pesan) {
  setPesanError("buka", pesan);
}

export function tampilkanPesanErrorBuat(pesan) {
  setPesanError("buat", pesan);
}

export { isRahasiaTerbuka };
