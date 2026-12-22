/**
 * Perender Kartu Kegiatan bersama (v2.8.3)
 *
 * Satu-satunya tempat kartu kegiatan dibentuk. Halaman Kegiatan dan halaman
 * Jadwal (kalender, panel tanggal terpilih, dan Daftar Agenda 30 hari) memakai
 * fungsi ini dengan konteks eksplisit `konteks: "jadwal"`. Perbedaan tampilan
 * antar-halaman yang memang disengaja (urutan meta, teks "Sepanjang hari",
 * nama aksi tombol, judul kartu) ditentukan oleh konteks tersebut; tidak ada
 * lagi dua salinan aturan yang bisa berbeda diam-diam.
 *
 * Tanpa state tampilan dan tanpa event listener.
 */
import { DAFTAR_STATUS_KEGIATAN } from "../../config/constants.js";
import { escapeHtml, svgIkon, tautanLokasiPeta, namaTampilLokasi } from "../../util-html.js";
import { htmlTombolAksiLainnya } from "../../shared/menu-aksi.js";
import { jumlahHariRentang } from "../../util-tanggal.js";
import { saringLampiranHari, labelTanggalLampiran } from "../../lampiran-hari.js";
import { getDaftarFoto } from "../foto/state.js";
import { htmlFotoKegiatan } from "../foto/view.js";
import { getDaftarDokumen } from "../dokumen/state.js";
import { htmlDokumenKegiatan } from "../dokumen/kegiatan-view.js";
import { getCatatanTerkaitKegiatan } from "../catatan/index.js";
import { apakahRahasiaTerbuka } from "../rahasia/index.js";
import { getProyekById } from "../proyek/state.js";
import { manajerKategoriKegiatan } from "./state.js";
import { formatRentangTanggal, kelasBadgeStatus } from "./format.js";

const ikonKalender = (ukuran) => svgIkon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', ukuran);
const IKON_KALENDER_JADWAL = ikonKalender(16);
const IKON_KALENDER_HALAMAN = ikonKalender(15);
const IKON_JAM = svgIkon('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', 15);
const IKON_LOKASI = svgIkon('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>', 15);
const IKON_CATATAN = svgIkon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>', 15);
const IKON_GEMBOK = svgIkon('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', 14);
const IKON_PROYEK = svgIkon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 15);
// Ikon butir menu "Aksi lainnya" kartu (v2.17.0).
const IKON_MENU_NOTULENSI = svgIkon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>', 16);
const IKON_MENU_UBAH = svgIkon('<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>', 16);
const IKON_MENU_DUPLIKAT = svgIkon('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', 16);
const IKON_MENU_HAPUS = svgIkon('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>', 16);

// Nama aksi tombol kartu per konteks. Halaman Kegiatan memakai aksi tanpa
// akhiran; halaman Jadwal memakai akhiran "-jadwal" agar controller masing-masing
// menangani tombol yang sama tanpa saling menimpa.
const AKSI = Object.freeze({
  halaman: Object.freeze({
    detail: "detail-kegiatan",
    notulensi: "buat-notulensi",
    ubah: "edit-kegiatan",
    duplikat: "duplikat-kegiatan",
    hapus: "delete-kegiatan"
  }),
  jadwal: Object.freeze({
    detail: "buka-detail-kegiatan",
    notulensi: "buat-notulensi-jadwal",
    ubah: "edit-kegiatan-jadwal",
    duplikat: "duplikat-kegiatan-jadwal",
    hapus: "hapus-kegiatan-jadwal"
  })
});

/**
 * Blok foto + dokumen satu kartu. Kegiatan berturutan menampilkan hanya lampiran
 * milik hari kartu tersebut; kegiatan satu hari menampilkan seluruh lampirannya.
 */
function htmlBlokLampiran(item, tampilkanPerHari, tanggalHari, hariKe, totalHari) {
  const semuaFoto = getDaftarFoto().filter((f) => f.kegiatanId === item.id);
  const semuaDokumen = getDaftarDokumen().filter((d) => d.kegiatanId === item.id);
  const foto = tampilkanPerHari ? saringLampiranHari(semuaFoto, item, tanggalHari, hariKe) : semuaFoto;
  const dokumen = tampilkanPerHari ? saringLampiranHari(semuaDokumen, item, tanggalHari, hariKe) : semuaDokumen;
  const keterangan = tampilkanPerHari
    ? `<p class="kegiatan-card-note kegiatan-lampiran-hari">Lampiran ${escapeHtml(labelTanggalLampiran(tanggalHari))} — hari ke-${hariKe} dari ${totalHari}${hariKe === 1 ? " (hari pertama)" : ""}.</p>`
    : "";
  return `${keterangan}
    ${htmlFotoKegiatan(item.id, foto, tanggalHari, item)}
    ${htmlDokumenKegiatan(item.id, dokumen, tanggalHari, item)}`;
}

/**
 * Kartu satu kegiatan (satu hari bila kegiatan berturutan).
 *
 * @param {object} item kegiatan; bila berturutan boleh membawa `tanggalHari`,
 *   `hariKe`, dan `totalHari` hasil pemecahan per hari.
 * @param {{
 *   konteks?: "halaman" | "jadwal",
 *   sedangOnline?: boolean
 * }} [opsi] `sedangOnline` menentukan tombol "Buat notulensi" aktif.
 * @returns {string} HTML kartu.
 */
export function renderKartuKegiatan(item, opsi = {}) {
  const jadwal = opsi.konteks === "jadwal";
  const aksi = jadwal ? AKSI.jadwal : AKSI.halaman;
  const tagJudul = jadwal ? "h4" : "h3";
  const kelasKartu = `kegiatan-card${jadwal ? " jadwal-event-card" : ""}`;
  const sedangOnline = opsi.sedangOnline !== false;

  if (item.rahasia === true && !apakahRahasiaTerbuka()) {
    const lencana = jadwal
      ? `<span class="badge-rahasia">Rahasia</span>`
      : `<span class="badge-rahasia">${IKON_GEMBOK}<span>Rahasia</span></span>`;
    const pesan = jadwal
      ? "Konten ini dirahasiakan. Tekan Buka lalu masukkan sandi rahasia."
      : "Konten ini dirahasiakan. Tekan Rincian lalu masukkan sandi rahasia untuk membuka.";
    return `<article class="${kelasKartu} kegiatan-card-rahasia" data-id="${escapeHtml(item.id)}">
      <div class="kegiatan-card-top">
        <div class="kegiatan-badges-row">${lencana}</div>
      </div>
      <${tagJudul} class="kegiatan-card-title">
        <button type="button" class="event-title-trigger" data-action="${aksi.detail}" data-id="${escapeHtml(item.id)}">Kegiatan rahasia</button>
      </${tagJudul}>
      <p class="kegiatan-card-note">${pesan}</p>
      <div class="kegiatan-card-footer kegiatan-card-footer-wrap">
        <button type="button" class="btn-secondary btn-sm-touch" data-action="${aksi.detail}" data-id="${escapeHtml(item.id)}">Buka</button>
      </div>
    </article>`;
  }

  const infoKat = manajerKategoriKegiatan.cariInfoKategori(item.kategoriId);
  const rentangWaktu = item.waktuMulai
    ? item.waktuSelesai ? `${item.waktuMulai} – ${item.waktuSelesai}` : item.waktuMulai
    : jadwal ? "Sepanjang hari" : "";
  const opsiStatusCepat = DAFTAR_STATUS_KEGIATAN.map(
    (st) => `<option value="${escapeHtml(st)}" ${item.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`
  ).join("");

  const totalHari = jumlahHariRentang(item);
  const kegiatanBerturutan = totalHari > 1;
  const tampilkanPerHari = kegiatanBerturutan && Boolean(item.tanggalHari);
  const hariKe = Number.isFinite(Number(item.hariKe)) ? Number(item.hariKe) : 1;
  const tanggalHari = String(item.tanggalHari || item.tanggal || "");
  // Halaman Jadwal memakai tanggal kartu agar panel tanggal tetap sinkron saat
  // Rincian dibuka dari kegiatan berturutan; halaman Kegiatan tidak memerlukannya.
  const attrTanggal = jadwal ? ` data-tanggal="${escapeHtml(tanggalHari)}"` : "";

  // Lencana hari: halaman Kegiatan menampilkannya pada setiap kartu per hari;
  // halaman Jadwal hanya pada hari lanjutan (hari pertama sudah jelas dari chip).
  const labelTampil = jadwal ? tampilkanPerHari && hariKe > 1 : tampilkanPerHari;
  const labelLanjutan = labelTampil
    ? `<span class="badge-lanjutan" title="${jadwal ? "Kegiatan ini berlanjut dari hari sebelumnya" : "Kartu ini mewakili satu hari dari kegiatan berturutan"}">Hari ke-${hariKe} dari ${totalHari}</span>`
    : "";

  // Id pemilih status harus unik: satu kegiatan berturutan menghasilkan beberapa kartu.
  const idStatus = jadwal
    ? `jadwal-status-${item.id}${tampilkanPerHari ? `-${tanggalHari}` : ""}`
    : `quick-status-${item.id}${tampilkanPerHari ? `-${hariKe}` : ""}`;
  const labelSrStatus = jadwal
    ? `Ubah status untuk ${item.judul}`
    : `Ubah status cepat untuk ${item.judul}`;
  const ariaStatus = jadwal ? `Status kegiatan ${item.judul}` : `Ubah status cepat untuk ${item.judul}`;

  // Rentang tanggal: selalu tampil di halaman Kegiatan, di halaman Jadwal hanya
  // bila kegiatan mencakup lebih dari satu hari (jam sudah menjadi meta pertama).
  const infoRentang = jadwal
    ? kegiatanBerturutan
      ? `<span class="kegiatan-meta-item">${IKON_KALENDER_JADWAL}<span>${escapeHtml(formatRentangTanggal(item))}</span></span>`
      : ""
    : `<span class="kegiatan-meta-item">${IKON_KALENDER_HALAMAN}<span>${escapeHtml(formatRentangTanggal(item))}</span></span>`;
  const infoJam = rentangWaktu
    ? `<span class="kegiatan-meta-item">${IKON_JAM}<span>${escapeHtml(rentangWaktu)}</span></span>`
    : "";

  const catatanTerkait = getCatatanTerkaitKegiatan(item.id);
  const infoCatatan = catatanTerkait.length > 0
    ? `<span class="kegiatan-meta-item">${IKON_CATATAN}<span>${catatanTerkait.length} catatan terkait</span></span>`
    : "";
  const infoLokasi = item.lokasi
    ? `<a class="kegiatan-meta-item kegiatan-meta-lokasi" href="${escapeHtml(tautanLokasiPeta(item.lokasi))}" target="_blank" rel="noopener noreferrer" title="Buka lokasi di Google Maps">${IKON_LOKASI}<span>${escapeHtml(namaTampilLokasi(item.lokasi))}</span></a>`
    : "";
  // Proyek (v2.18.0): tampil hanya bila kegiatan tertaut ke proyek yang masih ada.
  const proyekItem = item.proyekId ? getProyekById(item.proyekId) : null;
  const infoProyek = proyekItem
    ? `<span class="kegiatan-meta-item kegiatan-meta-proyek">${IKON_PROYEK}<span>${escapeHtml(proyekItem.judul)}</span></span>`
    : "";

  const metaHtml = jadwal
    ? `${infoJam}${infoRentang}${infoProyek}${infoLokasi}${infoCatatan}`
    : `${infoRentang}${infoJam}${infoProyek}${infoLokasi}${infoCatatan}`;

  // Kaki kartu cukup memuat satu tombol utama (Rincian) + satu menu titik-tiga
  // "Aksi lainnya" (v2.17.0) agar lima tombol tidak lagi memenuhi lebar kartu.
  // Butir menu tetap membawa data-action/data-id/data-tanggal, sehingga delegasi
  // controller Kegiatan maupun Jadwal bekerja tanpa perubahan.
  const idAksi = item.id;
  const menuAksi = htmlTombolAksiLainnya({
    label: `Aksi lainnya untuk ${item.judul}`,
    judul: "Aksi lainnya",
    items: [
      {
        label: "Buat notulensi",
        ikon: IKON_MENU_NOTULENSI,
        atribut: {
          "data-action": aksi.notulensi,
          "data-id": idAksi,
          "data-tanggal": tampilkanPerHari ? tanggalHari : "",
          title: !sedangOnline ? "Tidak ada koneksi internet. Pembuatan notulensi Google Docs memerlukan internet." : ""
        },
        nonaktif: !sedangOnline
      },
      { label: "Ubah", ikon: IKON_MENU_UBAH, atribut: { "data-action": aksi.ubah, "data-id": idAksi } },
      {
        label: "Duplikat",
        ikon: IKON_MENU_DUPLIKAT,
        atribut: {
          "data-action": aksi.duplikat,
          "data-id": idAksi,
          title: "Buat kegiatan baru dengan isian yang sama, bertanggal hari ini"
        }
      },
      { label: "Hapus", ikon: IKON_MENU_HAPUS, atribut: { "data-action": aksi.hapus, "data-id": idAksi }, bahaya: true }
    ]
  });

  return `<article class="${kelasKartu}${item.status === "Selesai" ? " is-completed" : ""}${item.status === "Dibatalkan" ? " is-cancelled" : ""}" data-id="${escapeHtml(item.id)}">
    <div class="kegiatan-card-top">
      <div class="kegiatan-badges-row">
        <span class="cat-badge cat-color-${escapeHtml(infoKat.warna)}"><span class="cat-dot cat-dot-${escapeHtml(infoKat.warna)}" aria-hidden="true"></span><span>${escapeHtml(infoKat.nama)}</span></span>
        <span class="${kelasBadgeStatus(item.status)}">${escapeHtml(item.status)}</span>
        ${labelLanjutan}
      </div>
      <div class="kegiatan-quick-status">
        <label for="${escapeHtml(idStatus)}" class="sr-only">${escapeHtml(labelSrStatus)}</label>
        <select id="${escapeHtml(idStatus)}" class="quick-status-select" data-action="${jadwal ? "quick-status-jadwal" : "quick-status"}" data-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(ariaStatus)}">${opsiStatusCepat}</select>
      </div>
    </div>
    <${tagJudul} class="kegiatan-card-title">
      <button type="button" class="event-title-trigger" data-action="${aksi.detail}" data-id="${escapeHtml(item.id)}"${attrTanggal}>${escapeHtml(item.judul)}</button>
    </${tagJudul}>
    <div class="kegiatan-meta-list">${metaHtml}</div>
    ${item.catatan ? `<p class="kegiatan-card-note">${escapeHtml(item.catatan)}</p>` : ""}
    ${htmlBlokLampiran(item, tampilkanPerHari, tanggalHari, hariKe, totalHari)}
    <div class="kegiatan-card-footer kegiatan-card-footer-wrap">
      <button type="button" class="btn-secondary btn-sm-touch" data-action="${aksi.detail}" data-id="${escapeHtml(item.id)}"${attrTanggal}>Rincian${catatanTerkait.length > 0 ? ` (${catatanTerkait.length})` : ""}</button>
      ${menuAksi}
    </div>
  </article>`;
}
