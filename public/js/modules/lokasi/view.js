/**
 * Tampilan Modul Pintasan Lokasi (v2.1.0)
 * Merender kartu "Pintasan Lokasi" di halaman Pengaturan ke dalam wadah
 * #settings-lokasi-body: formulir tambah/ubah dan daftar pintasan.
 * Aturan: tidak memasang event listener (itu tugas controller) dan tidak
 * menulis state; hanya membaca daftar dari state.
 */
import { escapeHtml, susunLokasiDariPintasan } from "../../util-html.js";
import { getDaftarLokasi, isLokasiSudahDimuat } from "./state.js";

const IKON_NAIK = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>`;
const IKON_TURUN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
const IKON_UBAH = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
const IKON_HAPUS = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

const HTML_PANDUAN_KOORDINAT = `
    <details class="lokasi-panduan">
      <summary>Cara mendapat titik koordinat (Google Maps)</summary>
      <ol class="lokasi-panduan-langkah">
        <li>Buka <strong>Google Maps</strong> di ponsel atau komputer.</li>
        <li>Cari alamat, atau <strong>tekan lama</strong> titik tujuan di peta sampai muncul pin.</li>
        <li>Salin koordinat yang muncul (angka desimal), mis. <code>-6.2000, 106.8166</code>.</li>
        <li>Tempel ke kolom <strong>Isi Lokasi</strong> di atas, boleh ditambah nama tempat.</li>
      </ol>
      <p class="field-hint-text">Format koordinat: <strong>lintang, bujur</strong> (desimal). Contoh Jakarta: <code>-6.2000,106.8166</code>. Tautan Google Maps pada kartu kegiatan otomatis tepat sasaran saat isinya memuat koordinat.</p>
    </details>`;

function barisPintasan(item, indeks, jumlah) {
  const id = escapeHtml(item.id);
  return `
    <li class="lokasi-item" data-id="${id}">
      <div class="lokasi-item-teks">
        <span class="lokasi-item-nama">${escapeHtml(item.nama)}</span>
        <span class="lokasi-item-isi">${escapeHtml(item.isi)}</span>
      </div>
      <div class="lokasi-item-aksi">
        <button type="button" class="btn-ikon" data-action="lokasi-naik" data-id="${id}" title="Naikkan" ${indeks === 0 ? "disabled" : ""}>${IKON_NAIK}</button>
        <button type="button" class="btn-ikon" data-action="lokasi-turun" data-id="${id}" title="Turunkan" ${indeks === jumlah - 1 ? "disabled" : ""}>${IKON_TURUN}</button>
        <button type="button" class="btn-ikon" data-action="lokasi-ubah" data-id="${id}" title="Ubah">${IKON_UBAH}</button>
        <button type="button" class="btn-ikon btn-ikon-bahaya" data-action="lokasi-hapus" data-id="${id}" title="Hapus">${IKON_HAPUS}</button>
      </div>
    </li>`;
}

/**
 * Merender isi kartu Pintasan Lokasi.
 * @param {{ editId?: string, pesan?: string, tipePesan?: string }} [opsi]
 */
export function renderKartuLokasi(opsi = {}) {
  const wadah = document.getElementById("settings-lokasi-body");
  if (!wadah) return;

  if (!isLokasiSudahDimuat()) {
    wadah.innerHTML = `<p class="field-hint-text">Memuat pintasan lokasi...</p>`;
    return;
  }

  const daftar = getDaftarLokasi();
  const editId = String(opsi.editId || "");
  const sedangUbah = editId
    ? daftar.find((item) => item.id === editId) || null
    : null;

  const pesan = opsi.pesan
    ? `<p class="field-hint-text" style="color: var(--color-danger, #b91c1c);">${escapeHtml(opsi.pesan)}</p>`
    : "";

  const daftarHtml = daftar.length
    ? `<ul class="lokasi-daftar">${daftar
        .map((item, i) => barisPintasan(item, i, daftar.length))
        .join("")}</ul>`
    : `<p class="field-hint-text">Belum ada pintasan. Tambahkan satu di bawah.</p>`;

  wadah.innerHTML = `
    <p class="settings-desc-text">Pintasan mengisi kolom <strong>Lokasi</strong> pada form kegiatan. Isi boleh berupa alamat lengkap atau <strong>koordinat</strong> (mis. <code>-6.2000,106.8166</code>) agar tautan Google Maps tepat.</p>
    ${HTML_PANDUAN_KOORDINAT}
    ${pesan}
    ${daftarHtml}
    <form id="lokasi-form" class="lokasi-form" autocomplete="off">
      <input type="hidden" id="lokasi-edit-id" value="${escapeHtml(editId)}" />
      <div class="form-field">
        <label for="lokasi-nama-input" class="form-label">Nama Pintasan</label>
        <input type="text" id="lokasi-nama-input" class="form-input" maxlength="60" placeholder="mis. Kantor Pusat" value="${sedangUbah ? escapeHtml(sedangUbah.nama) : ""}" required />
      </div>
      <div class="form-field">
        <label for="lokasi-isi-input" class="form-label">Isi Lokasi (alamat/koordinat)</label>
        <input type="text" id="lokasi-isi-input" class="form-input" maxlength="140" placeholder="mis. Jl. Merdeka 1, Jakarta (-6.2000,106.8166)" value="${sedangUbah ? escapeHtml(sedangUbah.isi) : ""}" required />
      </div>
      <div class="modal-actions">
        <button type="submit" class="btn-primary">${sedangUbah ? "Simpan Perubahan" : "Tambah Pintasan"}</button>
        ${sedangUbah ? `<button type="button" id="lokasi-batal-ubah" class="btn-secondary">Batal</button>` : ""}
      </div>
    </form>`;
}

/** Merender baris tombol pintasan untuk form kegiatan (di luar kartu Pengaturan). */
export function htmlTombolPintasanKegiatan(daftar) {
  const isiDaftar = Array.isArray(daftar) ? daftar : [];
  if (isiDaftar.length === 0) return "";
  return isiDaftar
    .map((item) => {
      const namaTampil = escapeHtml(item.nama);
      const nilaiIsi = susunLokasiDariPintasan(item.nama, item.isi);
      return `<button type="button" class="lokasi-saran-tombol" data-action="pakai-pintasan-lokasi" data-isi="${escapeHtml(
        nilaiIsi
      )}" title="Isi lokasi dengan ${escapeHtml(nilaiIsi)}"><span class="lokasi-saran-teks">${namaTampil}</span></button>`;
    })
    .join("");
}
