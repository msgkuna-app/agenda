/**
 * Dialog Rincian Kegiatan (v2.8.3: dipisah dari jadwal.js)
 * Membuka/menutup dialog, menyegarkan isinya dari data kegiatan terbaru, dan
 * mengikat tombol dialog. Status dialog disimpan di state modul jadwal.
 */
import { formatPesanGalatFirestore } from "../services/firestoreService.js";
import { escapeHtml, tautanLokasiPeta, namaTampilLokasi } from "../util-html.js";
import {
  DAFTAR_STATUS_KEGIATAN,
  manajerKategoriKegiatan,
  getDaftarKegiatan,
  bukaModalFormKegiatan,
  bukaDialogHapusKegiatan,
  ubahStatusKegiatanCepat,
  kelasBadgeStatus,
  formatRentangTanggal
} from "../modules/kegiatan/index.js";
import { mintaBukaRahasia, apakahRahasiaTerbuka } from "../modules/rahasia/index.js";
import { getProyekById } from "../modules/proyek/state.js";
import { state } from "./state.js";

function segarkanIsiDialogDetailKegiatan() {
  const modal = document.getElementById("kegiatan-detail-modal");
  const body = document.getElementById("kegiatan-detail-body");
  const titleEl = document.getElementById("kegiatan-detail-title");
  if (!modal || !body || !state.idDetailAktif) return;

  const item = getDaftarKegiatan().find((k) => k.id === state.idDetailAktif);
  if (!item) {
    tutupDialogDetailKegiatan(false);
    return;
  }

  const infoKat = manajerKategoriKegiatan.cariInfoKategori(item.kategoriId);
  const rentangWaktu = item.waktuMulai
    ? item.waktuSelesai ? `${item.waktuMulai} – ${item.waktuSelesai}` : item.waktuMulai
    : "Sepanjang hari (tanpa jam khusus)";

  if (titleEl) titleEl.textContent = item.judul;
  const proyekItem = item.proyekId ? getProyekById(item.proyekId) : null;

  const opsiStatus = DAFTAR_STATUS_KEGIATAN.map(
    (st) => `<option value="${escapeHtml(st)}" ${item.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`
  ).join("");

  body.innerHTML = `<div class="kegiatan-badges-row">
    <span class="cat-badge cat-color-${escapeHtml(infoKat.warna)}"><span class="cat-dot cat-dot-${escapeHtml(infoKat.warna)}" aria-hidden="true"></span><span>${escapeHtml(infoKat.nama)}</span></span>
    <span class="${kelasBadgeStatus(item.status)}">${escapeHtml(item.status)}</span>
  </div>
  <dl class="detail-meta-grid">
    <div class="detail-meta-row"><dt>Tanggal</dt><dd>${escapeHtml(formatRentangTanggal(item))}</dd></div>
    <div class="detail-meta-row"><dt>Waktu</dt><dd>${escapeHtml(rentangWaktu)}</dd></div>
    ${proyekItem ? `<div class="detail-meta-row"><dt>Proyek</dt><dd>${escapeHtml(proyekItem.judul)}</dd></div>` : ""}
    ${item.lokasi ? `<div class="detail-meta-row"><dt>Lokasi</dt><dd><a class="detail-lokasi-link" href="${escapeHtml(tautanLokasiPeta(item.lokasi))}" target="_blank" rel="noopener noreferrer" title="Buka lokasi di Google Maps">${escapeHtml(namaTampilLokasi(item.lokasi))}</a></dd></div>` : ""}
  </dl>
  ${item.catatan ? `<div class="detail-note-wrap"><span class="form-label">Catatan</span><p class="kegiatan-card-note">${escapeHtml(item.catatan)}</p></div>` : ""}
  <div class="form-field">
    <label for="detail-quick-status-select" class="form-label">Perbarui Status</label>
    <select id="detail-quick-status-select" class="form-select" data-id="${escapeHtml(item.id)}">${opsiStatus}</select>
  </div>`;
}

export function bukaDialogDetailKegiatan(kegiatanId) {
  const modal = document.getElementById("kegiatan-detail-modal");
  const closeBtn = document.getElementById("kegiatan-detail-close-btn");
  if (!modal || !kegiatanId) return;

  const item = getDaftarKegiatan().find((k) => k.id === kegiatanId);
  if (!item) return;

  // Item rahasia saat terkunci: minta sandi rahasia dulu, lalu buka bila berhasil.
  if (item.rahasia === true && !apakahRahasiaTerbuka()) {
    mintaBukaRahasia().then((terbuka) => {
      if (terbuka) bukaDialogDetailKegiatan(kegiatanId);
    });
    return;
  }

  state.fokusSebelumDetail = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  state.idDetailAktif = item.id;
  segarkanIsiDialogDetailKegiatan();

  state.detailTerbuka = true;
  modal.hidden = false;
  requestAnimationFrame(() => {
    if (closeBtn instanceof HTMLElement) closeBtn.focus();
  });
}

export function tutupDialogDetailKegiatan(kembalikanFokus = true) {
  const modal = document.getElementById("kegiatan-detail-modal");
  if (!modal || !state.detailTerbuka) return;

  state.detailTerbuka = false;
  state.idDetailAktif = null;
  modal.hidden = true;

  const alertBox = document.getElementById("kegiatan-detail-alert");
  const alertTxt = document.getElementById("kegiatan-detail-alert-text");
  if (alertBox && alertTxt) { alertTxt.textContent = ""; alertBox.hidden = true; }

  if (kembalikanFokus && state.fokusSebelumDetail && document.contains(state.fokusSebelumDetail)) {
    state.fokusSebelumDetail.focus();
  }
  state.fokusSebelumDetail = null;
}

export function ikatEventDialogDetailKegiatan() {
  if (state.detailModalSudahDiikat) return;
  state.detailModalSudahDiikat = true;

  const modal = document.getElementById("kegiatan-detail-modal");
  const closeBtn = document.getElementById("kegiatan-detail-close-btn");
  const tutupBawahBtn = document.getElementById("kegiatan-detail-dismiss-btn");
  const editBtn = document.getElementById("kegiatan-detail-edit-btn");
  const hapusBtn = document.getElementById("kegiatan-detail-delete-btn");
  const body = document.getElementById("kegiatan-detail-body");
  const alertBox = document.getElementById("kegiatan-detail-alert");
  const alertTxt = document.getElementById("kegiatan-detail-alert-text");

  if (closeBtn) closeBtn.addEventListener("click", () => tutupDialogDetailKegiatan(true));
  if (tutupBawahBtn) tutupBawahBtn.addEventListener("click", () => tutupDialogDetailKegiatan(true));
  if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) tutupDialogDetailKegiatan(true); });

  if (editBtn) {
    editBtn.addEventListener("click", () => {
      const item = getDaftarKegiatan().find((k) => k.id === state.idDetailAktif);
      tutupDialogDetailKegiatan(false);
      if (item) bukaModalFormKegiatan(item);
    });
  }

  if (hapusBtn) {
    hapusBtn.addEventListener("click", () => {
      const item = getDaftarKegiatan().find((k) => k.id === state.idDetailAktif);
      tutupDialogDetailKegiatan(false);
      if (item) bukaDialogHapusKegiatan(item);
    });
  }

  if (body) {
    body.addEventListener("change", async (e) => {
      const select = e.target instanceof HTMLSelectElement && e.target.id === "detail-quick-status-select" ? e.target : null;
      if (!select) return;
      const id = select.getAttribute("data-id");
      if (!id) return;

      if (alertBox && alertTxt) { alertTxt.textContent = ""; alertBox.hidden = true; }
      select.disabled = true;
      try {
        await ubahStatusKegiatanCepat(id, select.value);
      } catch (err) {
        if (alertBox && alertTxt) {
          alertTxt.textContent = formatPesanGalatFirestore(err);
          alertBox.hidden = false;
        }
        segarkanIsiDialogDetailKegiatan();
      } finally {
        select.disabled = false;
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.detailTerbuka) {
      e.preventDefault();
      tutupDialogDetailKegiatan(true);
    }
  });
}

export function segarkanDialogDetailTerbuka() {
  if (state.detailTerbuka) segarkanIsiDialogDetailKegiatan();
}
