/**
 * Tampilan Modul Rahasia (v2.3.0)
 * Modal pembuka item rahasia + modal pembuatan sandi rahasia. Berisi murni DOM:
 * tidak memasang listener; semua aksi diikat controller lewat delegasi.
 */
import { isSandiRahasiaSudahDisetel, isRahasiaTerbuka } from "./inti.js";

let sudahRenderModal = false;

const HTML_MODAL_BUKA = `
  <div id="rahasia-unlock-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rahasia-unlock-title" hidden>
    <div class="modal-dialog">
      <h2 id="rahasia-unlock-title" class="modal-title">Buka Item Rahasia</h2>
      <p class="modal-desc">Konten ini dirahasiakan. Masukkan sandi rahasia untuk membuka seluruh item rahasia pada sesi ini.</p>
      <form id="rahasia-unlock-form" class="brankas-form" autocomplete="off">
        <div class="form-field">
          <label for="rahasia-sandi-input" class="form-label">Sandi Rahasia</label>
          <input type="password" id="rahasia-sandi-input" class="form-input" minlength="4" required autofocus />
        </div>
        <p id="rahasia-unlock-error" class="field-hint-text settings-status-danger" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-action="rahasia-tutup-modal">Batal</button>
          <button type="submit" class="btn-primary">Buka</button>
        </div>
      </form>
    </div>
  </div>`;

const HTML_MODAL_BUAT = `
  <div id="rahasia-buat-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rahasia-buat-title" hidden>
    <div class="modal-dialog">
      <h2 id="rahasia-buat-title" class="modal-title">Buat Sandi Rahasia</h2>
      <p class="modal-desc">Belum ada sandi rahasia. Tentukan sandi minimal 4 karakter untuk mengunci item rahasia. Sandi tidak disimpan; hanya verifikasinya yang tersimpan.</p>
      <p class="field-hint-text">
        Sandi ini hanya menyamarkan tampilan. Judul dan isi item rahasia tetap tersimpan tanpa
        enkripsi di Firestore, Drive, dan cadangan — lihat "Batas Item Rahasia" di Pengaturan.
      </p>
      <form id="rahasia-buat-form" class="brankas-form" autocomplete="off">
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
          <button type="button" class="btn-secondary" data-action="rahasia-tutup-modal">Batal</button>
          <button type="submit" class="btn-primary">Simpan &amp; Buka</button>
        </div>
      </form>
    </div>
  </div>`;

const HTML_MODAL_KELOLA = `
  <div id="rahasia-kelola-modal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rahasia-kelola-title" hidden>
    <div class="modal-dialog">
      <h2 id="rahasia-kelola-title" class="modal-title">Item Rahasia</h2>
      <p id="rahasia-kelola-status" class="modal-desc"></p>
      <div class="modal-actions" id="rahasia-kelola-kunci-wrap" hidden>
        <button type="button" class="btn-secondary" id="rahasia-kunci-btn">Kunci Item Rahasia</button>
      </div>
      <h3 class="modal-title">Ganti Sandi Rahasia</h3>
      <form id="rahasia-ganti-form" class="brankas-form" autocomplete="off">
        <div class="form-field">
          <label for="rahasia-lama-input" class="form-label">Sandi Rahasia Lama</label>
          <input type="password" id="rahasia-lama-input" class="form-input" minlength="4" required />
        </div>
        <div class="form-field">
          <label for="rahasia-baru-input" class="form-label">Sandi Rahasia Baru</label>
          <input type="password" id="rahasia-baru-input" class="form-input" minlength="4" required />
        </div>
        <div class="form-field">
          <label for="rahasia-baru-ulang" class="form-label">Ulangi Sandi Rahasia Baru</label>
          <input type="password" id="rahasia-baru-ulang" class="form-input" minlength="4" required />
        </div>
        <p id="rahasia-ganti-error" class="field-hint-text settings-status-danger" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-action="rahasia-tutup-modal">Batal</button>
          <button type="submit" class="btn-primary">Simpan Sandi Baru</button>
        </div>
      </form>
    </div>
  </div>`;

/** Menyuntikkan ketiga modal rahasia ke <body> sekali saja. */
export function pastikanModalRahasiaTerpasang() {
  if (sudahRenderModal) return;
  sudahRenderModal = true;
  const wadah = document.createElement("div");
  wadah.id = "rahasia-modals-root";
  wadah.innerHTML = HTML_MODAL_BUKA + HTML_MODAL_BUAT + HTML_MODAL_KELOLA;
  document.body.appendChild(wadah);
}

function tampilkan(id, tampil) {
  const el = document.getElementById(id);
  if (el) el.hidden = !tampil;
}

const ID_PESAN_ERROR = {
  buka: "rahasia-unlock-error",
  buat: "rahasia-buat-error",
  ganti: "rahasia-ganti-error",
};

function setPesanError(jenis, pesan) {
  const el = document.getElementById(ID_PESAN_ERROR[jenis] || "");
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

/** Menampilkan modal kelola (kunci sesi + ganti sandi rahasia). */
export function tampilkanModalKelolaRahasia() {
  pastikanModalRahasiaTerpasang();
  setPesanError("ganti", "");
  const status = document.getElementById("rahasia-kelola-status");
  if (status) {
    status.textContent = isRahasiaTerbuka()
      ? "Seluruh item rahasia sedang terbuka pada sesi ini. Kunci kembali bila selesai."
      : "Item rahasia sedang terkunci. Ganti sandi rahasia lewat formulir di bawah.";
  }
  tampilkan("rahasia-kelola-kunci-wrap", isRahasiaTerbuka());
  tampilkan("rahasia-kelola-modal", true);
  return true;
}

/** Menutup seluruh modal rahasia. */
export function tutupModalRahasia() {
  tampilkan("rahasia-unlock-modal", false);
  tampilkan("rahasia-buat-modal", false);
  tampilkan("rahasia-kelola-modal", false);
  setPesanError("buka", "");
  setPesanError("buat", "");
  setPesanError("ganti", "");
}

export function tampilkanPesanErrorBuka(pesan) {
  setPesanError("buka", pesan);
}

export function tampilkanPesanErrorBuat(pesan) {
  setPesanError("buat", pesan);
}

export function tampilkanPesanErrorGanti(pesan) {
  setPesanError("ganti", pesan);
}

export { isRahasiaTerbuka };
