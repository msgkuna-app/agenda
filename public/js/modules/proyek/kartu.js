/**
 * Perender Kartu Proyek (v2.19.0: pecahan dari view.js)
 * Membangun satu kartu proyek lengkap dengan ringkasan progres dan timeline
 * kegiatannya. Sejak v2.19.0 kartu memakai <details>/<summary> sehingga dapat
 * dilipat: bagian kepala (lencana, judul, meta) tetap terlihat saat tertutup,
 * sedangkan ringkasan, catatan, timeline, dan tombol aksi ada di dalam isi.
 * Status buka/tutup diingat view.js lewat opsi `terbuka`.
 *
 * Tanpa event listener dan tanpa menulis state; semua data dibaca dari state
 * modul proyek dan modul kegiatan.
 */
import { escapeHtml, svgIkon } from "../../util-html.js";
import { htmlTombolAksiLainnya } from "../../shared/menu-aksi.js";
import { getDaftarKegiatan } from "../kegiatan/state.js";
import { getDaftarDokumen } from "../dokumen/state.js";
import { htmlDokumenProyek } from "../dokumen/proyek-view.js";
import { formatRentangTanggal, formatRentangTanggalSingkat, kelasBadgeStatus } from "../kegiatan/format.js";
import { apakahRahasiaTerbuka } from "../rahasia/index.js";
import { susunTimelineProyek, hitungRentangProyek, hariKeProyek } from "./format.js";

const IKON_PROYEK = svgIkon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 20);
const IKON_KALENDER = svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', 15);
const IKON_CHEVRON = svgIkon('<polyline points="6 9 12 15 18 9"/>', 18);
const IKON_MENU_UBAH = svgIkon('<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>', 16);
const IKON_MENU_HAPUS = svgIkon('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 16);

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

/**
 * Kartu satu proyek beserta ringkasan progres dan timeline kegiatannya.
 * @param {object} proyek hasil getDaftarProyek()
 * @param {{ terbuka?: boolean }} [opsi] `terbuka` false merender kartu terlipat.
 * @returns {string} HTML kartu.
 */
export function htmlKartuProyek(proyek, opsi = {}) {
  const terbuka = opsi.terbuka !== false;
  const timeline = susunTimelineProyek(
    getDaftarKegiatan().filter((kegiatan) => kegiatan.proyekId === proyek.id)
  );
  const ringkasan = hitungRentangProyek(proyek, timeline);
  const rahasiaTerbuka = apakahRahasiaTerbuka();
  const dokumenProyek = getDaftarDokumen().filter((dokumen) => dokumen.proyekId === proyek.id);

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

  // <summary> hanya memuat lencana, judul, dan meta (tanpa tombol) agar klik
  // di mana pun pada baris kepala hanya membuka/menutup kartu.
  return `<details class="kegiatan-card proyek-card${proyek.status === "Selesai" ? " is-completed" : ""}${proyek.status === "Dibatalkan" ? " is-cancelled" : ""}" data-id="${escapeHtml(proyek.id)}"${terbuka ? " open" : ""}>
    <summary class="proyek-card-summary">
      <span class="proyek-card-summary-main">
        <span class="kegiatan-badges-row">
          <span class="${kelasBadgeStatus(proyek.status)}">${escapeHtml(proyek.status)}</span>
          <span class="proyek-jumlah-badge">${escapeHtml(String(ringkasan.jumlahKegiatan))} kegiatan</span>
        </span>
        <span class="kegiatan-card-title proyek-card-judul">${escapeHtml(proyek.judul)}</span>
        <span class="kegiatan-meta-list">${infoRentang}${infoJumlah}</span>
      </span>
      <span class="proyek-card-chevron" aria-hidden="true">${IKON_CHEVRON}</span>
    </summary>
    <div class="proyek-card-body">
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
      ${htmlDokumenProyek(proyek.id, dokumenProyek)}
      <div class="kegiatan-card-footer kegiatan-card-footer-wrap">
        <button type="button" class="btn-secondary btn-sm-touch" data-action="tambah-kegiatan-proyek" data-id="${escapeHtml(proyek.id)}">Tambah Kegiatan</button>
        ${menuAksi}
      </div>
    </div>
  </details>`;
}
