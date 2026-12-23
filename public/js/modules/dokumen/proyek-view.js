/**
 * View Bantuan: daftar dokumen terkait di dalam kartu proyek (v2.19.0).
 * Hanya membangun HTML (tanpa DOM/API) agar modul proyek tidak perlu
 * mengimpor seluruh modul dokumen (menghindari siklus impor), sama seperti
 * kegiatan-view.js untuk kartu kegiatan.
 *
 * Tombol pratinjau dan hapus sengaja memakai kelas yang sama dengan blok
 * dokumen kegiatan (.tombol-pratinjau-dokumen-kegiatan dan
 * .tombol-hapus-dokumen-kegiatan), sehingga controller dokumen yang sudah
 * memasang delegasi klik untuk keduanya otomatis menangani kartu proyek juga.
 */
import { escapeHtml, svgIkon } from "../../util-html.js";
import { formatUkuranBerkas, infoJenisBerkasMime } from "./format.js";

const IKON_DOKUMEN = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>';
const IKON_HAPUS = '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>';

function itemDokumenHtml(item) {
  const jenis = infoJenisBerkasMime(item.mimeType, item.namaFile);
  const nama = item.namaTampilan || item.namaFile || "Dokumen Tanpa Nama";
  const tautanAman =
    item.tautan && /^https?:\/\//i.test(item.tautan)
      ? item.tautan
      : item.driveFileId
        ? `https://drive.google.com/file/d/${encodeURIComponent(item.driveFileId)}/view`
        : "#";
  const ukuran = formatUkuranBerkas(item.ukuran);

  return `<li class="kegiatan-dokumen-item" data-id-dokumen="${escapeHtml(item.id)}">
      <span class="kegiatan-dokumen-ikon ${escapeHtml(jenis.kelasWarna)}" aria-hidden="true">${jenis.svg}</span>
      <div class="kegiatan-dokumen-info">
        <a class="kegiatan-dokumen-nama" href="${escapeHtml(tautanAman)}" target="_blank" rel="noopener noreferrer" title="Buka ${escapeHtml(nama)} di Google Drive">${escapeHtml(nama)}</a>
        <span class="kegiatan-dokumen-meta">${escapeHtml(jenis.label)} · ${escapeHtml(ukuran)}</span>
      </div>
      <button type="button" class="tombol-pratinjau-dokumen-kegiatan" data-id-dokumen="${escapeHtml(item.id)}" title="Pratinjau dokumen" aria-label="Pratinjau ${escapeHtml(nama)}">${svgIkon('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>', 16)}</button>
      <button type="button" class="tombol-hapus-dokumen-kegiatan" data-id-dokumen="${escapeHtml(item.id)}" title="Pindahkan ke Sampah" aria-label="Pindahkan dokumen ${escapeHtml(nama)} ke Sampah">${svgIkon(IKON_HAPUS, 16)}</button>
    </li>`;
}

/**
 * Menghasilkan HTML blok dokumen terkait untuk satu kartu proyek.
 * @param {string} proyekId
 * @param {Array} daftarDokumen dokumen milik proyek ini
 * @returns {string} HTML blok dokumen.
 */
export function htmlDokumenProyek(proyekId, daftarDokumen) {
  const jumlah = Array.isArray(daftarDokumen) ? daftarDokumen.length : 0;
  const isi = jumlah
    ? `<ul class="kegiatan-dokumen-list">${daftarDokumen.map((d) => itemDokumenHtml(d)).join("")}</ul>`
    : `<p class="foto-kosong-hint">Belum ada dokumen untuk proyek ini.</p>`;

  return `<div class="kegiatan-dokumen" data-dokumen-proyek-id="${escapeHtml(proyekId)}">
      <div class="kegiatan-foto-kepala">
        <span class="kegiatan-foto-label">${svgIkon(IKON_DOKUMEN, 15)}<span>Dokumen${jumlah ? ` (${jumlah})` : ""}</span></span>
        <button type="button" class="btn-secondary btn-sm-touch" data-action="unggah-dokumen-proyek" data-id="${escapeHtml(proyekId)}" title="Unggah dokumen untuk proyek ini">${svgIkon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>', 14, 2.2)}<span>Unggah Dokumen</span></button>
      </div>
      ${isi}
    </div>`;
}
