/**
 * Pengendali Modul Proyek (v2.18.0)
 * Mengikat antarmuka halaman Proyek: modal tambah/ubah, dialog hapus (pindah ke
 * Sampah dengan tombol Urungkan), delegasi aksi kartu proyek/timeline, serta
 * siklus langganan realtime. Render dipicu lewat onPerubahanProyek() dari state
 * dan onPerubahanKegiatan() agar timeline selalu mengikuti data kegiatan.
 */
import { DAFTAR_STATUS_KEGIATAN } from "../../config/constants.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { hariIni, parseTanggal } from "../../util-tanggal.js";
import { tampilkanToast } from "../../shared/toast.js";
import {
  getDaftarKegiatan,
  onPerubahanKegiatan,
  bukaModalFormKegiatan,
  sinkronkanLanggananKegiatanProyek,
  lepasLanggananKegiatanProyek,
} from "../kegiatan/index.js";
import { bukaDialogDetailKegiatan } from "../../jadwal/detail.js";
import { formatTanggalTampilan } from "../kegiatan/format.js";
import {
  getDaftarProyek,
  getProyekById,
  onPerubahanProyek,
  tambahProyek,
  ubahProyek,
  hapusLunakProyek,
  pulihkanProyek,
  langgananProyek,
  lepasLanggananProyek,
} from "./state.js";
import {
  pastikanKerangkaHalamanProyek,
  renderHalamanProyek,
  tampilkanGalatHalamanProyek,
  setPesanGalatFormProyek,
} from "./view.js";

let antarmukaProyekDiikat = false;
let formProyekTerbuka = false;
let hapusProyekTerbuka = false;
let idProyekAkanDihapus = null;
let fokusSebelumModalProyek = null;

// --- Modal tambah / ubah proyek ------------------------------------------------

export function bukaModalFormProyek(proyekEdit = null) {
  const modal = document.getElementById("proyek-form-modal");
  const titleEl = document.getElementById("proyek-form-title");
  const idInput = document.getElementById("proyek-edit-id");
  const judulInput = document.getElementById("proyek-judul-input");
  const tanggalInput = document.getElementById("proyek-tanggal-input");
  const tanggalSelesaiInput = document.getElementById("proyek-tanggal-selesai-input");
  const statusSelect = document.getElementById("proyek-status-select");
  const catatanInput = document.getElementById("proyek-catatan-input");
  const submitBtn = document.getElementById("proyek-form-submit-btn");
  if (!modal) return;

  fokusSebelumModalProyek = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  setPesanGalatFormProyek("");

  if (proyekEdit) {
    if (titleEl) titleEl.textContent = "Ubah Proyek";
    if (submitBtn) submitBtn.textContent = "Simpan Perubahan";
    if (idInput) idInput.value = proyekEdit.id;
    if (judulInput) judulInput.value = proyekEdit.judul || "";
    if (tanggalInput) tanggalInput.value = proyekEdit.tanggal || hariIni();
    if (tanggalSelesaiInput) tanggalSelesaiInput.value = proyekEdit.tanggalSelesai || "";
    if (statusSelect instanceof HTMLSelectElement) {
      statusSelect.value = DAFTAR_STATUS_KEGIATAN.includes(proyekEdit.status) ? proyekEdit.status : "Rencana";
    }
    if (catatanInput) catatanInput.value = proyekEdit.catatan || "";
  } else {
    if (titleEl) titleEl.textContent = "Tambah Proyek";
    if (submitBtn) submitBtn.textContent = "Simpan Proyek";
    if (idInput) idInput.value = "";
    if (judulInput) judulInput.value = "";
    if (tanggalInput) tanggalInput.value = hariIni();
    if (tanggalSelesaiInput) tanggalSelesaiInput.value = "";
    if (statusSelect instanceof HTMLSelectElement) statusSelect.value = "Rencana";
    if (catatanInput) catatanInput.value = "";
  }

  formProyekTerbuka = true;
  modal.hidden = false;
  requestAnimationFrame(() => {
    if (judulInput instanceof HTMLElement) judulInput.focus();
  });
}

function tutupModalFormProyek(kembalikanFokus = true) {
  const modal = document.getElementById("proyek-form-modal");
  if (!modal || !formProyekTerbuka) return;
  formProyekTerbuka = false;
  modal.hidden = true;
  setPesanGalatFormProyek("");
  if (kembalikanFokus && fokusSebelumModalProyek && document.contains(fokusSebelumModalProyek)) {
    fokusSebelumModalProyek.focus();
  }
  fokusSebelumModalProyek = null;
}

// --- Dialog hapus (pindah ke Sampah) -------------------------------------------

function bukaDialogHapusProyek(proyek) {
  const modal = document.getElementById("proyek-delete-modal");
  const desc = document.getElementById("proyek-delete-desc");
  const cancelBtn = document.getElementById("proyek-delete-cancel-btn");
  if (!modal || !proyek) return;

  const jumlahKegiatan = getDaftarKegiatan().filter((k) => k.proyekId === proyek.id).length;
  fokusSebelumModalProyek = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  idProyekAkanDihapus = proyek.id;
  if (desc) {
    const kegiatanInfo =
      jumlahKegiatan > 0
        ? ` ${jumlahKegiatan} kegiatan di dalamnya TIDAK ikut terhapus dan tetap tersedia tanpa proyek.`
        : "";
    desc.textContent = `Proyek "${proyek.judul}" yang dimulai ${formatTanggalTampilan(proyek.tanggal)} akan dipindahkan ke Sampah. Dapat dipulihkan selama 30 hari.${kegiatanInfo}`;
  }

  hapusProyekTerbuka = true;
  modal.hidden = false;
  requestAnimationFrame(() => {
    if (cancelBtn instanceof HTMLElement) cancelBtn.focus();
  });
}

function tutupDialogHapusProyek(kembalikanFokus = true) {
  const modal = document.getElementById("proyek-delete-modal");
  if (!modal || !hapusProyekTerbuka) return;
  hapusProyekTerbuka = false;
  idProyekAkanDihapus = null;
  modal.hidden = true;
  if (kembalikanFokus && fokusSebelumModalProyek && document.contains(fokusSebelumModalProyek)) {
    fokusSebelumModalProyek.focus();
  }
  fokusSebelumModalProyek = null;
}

// --- Validasi formulir ---------------------------------------------------------

function ambilDanValidasiDataProyek() {
  const judul = String(document.getElementById("proyek-judul-input")?.value || "").trim();
  const tanggal = String(document.getElementById("proyek-tanggal-input")?.value || "").trim();
  const tanggalSelesai = String(document.getElementById("proyek-tanggal-selesai-input")?.value || "").trim();
  const statusMentah = String(document.getElementById("proyek-status-select")?.value || "Rencana").trim();
  const catatan = String(document.getElementById("proyek-catatan-input")?.value || "").trim();

  if (!judul) throw new Error("Nama proyek wajib diisi.");
  if (judul.length > 160) throw new Error("Nama proyek maksimal 160 karakter.");
  if (!tanggal || !parseTanggal(tanggal)) {
    throw new Error("Tanggal mulai proyek wajib diisi dengan format tanggal yang benar.");
  }
  if (tanggalSelesai && !parseTanggal(tanggalSelesai)) {
    throw new Error("Target selesai harus berupa tanggal yang benar atau dikosongkan.");
  }
  if (tanggalSelesai && tanggalSelesai < tanggal) {
    throw new Error("Target selesai tidak boleh lebih awal dari tanggal mulai.");
  }

  const status = DAFTAR_STATUS_KEGIATAN.includes(statusMentah) ? statusMentah : "Rencana";
  return { judul, catatan, tanggal, tanggalSelesai, status };
}

// --- Penanganan aksi -----------------------------------------------------------

function tanganiAksiKartu(aksi, id) {
  if (!id) return;
  if (aksi === "detail-kegiatan-proyek") {
    bukaDialogDetailKegiatan(id);
    return;
  }
  if (aksi === "tambah-kegiatan-proyek") {
    const proyek = getProyekById(id);
    if (proyek) bukaModalFormKegiatan(null, hariIni(), proyek.id);
    return;
  }
  const proyek = getProyekById(id);
  if (!proyek) return;
  if (aksi === "edit-proyek") {
    bukaModalFormProyek(proyek);
  } else if (aksi === "delete-proyek") {
    bukaDialogHapusProyek(proyek);
  }
}

// --- Inisialisasi & langganan ----------------------------------------------------

export function initHalamanProyek() {
  pastikanKerangkaHalamanProyek();
  if (antarmukaProyekDiikat) return;
  antarmukaProyekDiikat = true;

  onPerubahanProyek(() => renderHalamanProyek());
  onPerubahanKegiatan(() => renderHalamanProyek());

  const btnTambah = document.getElementById("btn-tambah-proyek");
  if (btnTambah) btnTambah.addEventListener("click", () => bukaModalFormProyek(null));

  const listRegion = document.getElementById("proyek-list-region");
  if (listRegion) {
    listRegion.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("button[data-action]") : null;
      if (!btn) return;
      tanganiAksiKartu(btn.getAttribute("data-action") || "", btn.getAttribute("data-id") || "");
    });
  }

  const formModal = document.getElementById("proyek-form-modal");
  const formEl = document.getElementById("proyek-form");
  const formCloseBtn = document.getElementById("proyek-form-close-btn");
  const formCancelBtn = document.getElementById("proyek-form-cancel-btn");
  const formSubmitBtn = document.getElementById("proyek-form-submit-btn");

  if (formCloseBtn) formCloseBtn.addEventListener("click", () => tutupModalFormProyek(true));
  if (formCancelBtn) formCancelBtn.addEventListener("click", () => tutupModalFormProyek(true));
  if (formModal) {
    formModal.addEventListener("click", (e) => {
      if (e.target === formModal) tutupModalFormProyek(true);
    });
  }

  if (formEl) {
    formEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      setPesanGalatFormProyek("");

      let payload;
      try {
        payload = ambilDanValidasiDataProyek();
      } catch (validErr) {
        setPesanGalatFormProyek(validErr instanceof Error ? validErr.message : "Data proyek belum lengkap.");
        return;
      }

      const idEdit = String(document.getElementById("proyek-edit-id")?.value || "").trim();
      if (formSubmitBtn) formSubmitBtn.disabled = true;
      try {
        if (idEdit) {
          await ubahProyek(idEdit, payload);
          tampilkanToast("Proyek diperbarui.", "success");
        } else {
          await tambahProyek(payload);
          tampilkanToast("Proyek ditambahkan.", "success");
        }
        tutupModalFormProyek(true);
      } catch (err) {
        setPesanGalatFormProyek(formatPesanGalatFirestore(err));
      } finally {
        if (formSubmitBtn) {
          formSubmitBtn.disabled = false;
          formSubmitBtn.textContent = idEdit ? "Simpan Perubahan" : "Simpan Proyek";
        }
      }
    });
  }

  const deleteModal = document.getElementById("proyek-delete-modal");
  const deleteCancelBtn = document.getElementById("proyek-delete-cancel-btn");
  const deleteConfirmBtn = document.getElementById("proyek-delete-confirm-btn");
  if (deleteCancelBtn) deleteCancelBtn.addEventListener("click", () => tutupDialogHapusProyek(true));
  if (deleteModal) {
    deleteModal.addEventListener("click", (e) => {
      if (e.target === deleteModal) tutupDialogHapusProyek(true);
    });
  }
  if (deleteConfirmBtn) {
    deleteConfirmBtn.addEventListener("click", async () => {
      if (!idProyekAkanDihapus) return;
      const targetId = idProyekAkanDihapus;
      deleteConfirmBtn.disabled = true;
      tampilkanGalatHalamanProyek("");
      try {
        await hapusLunakProyek(targetId);
        tutupDialogHapusProyek(false);
        tampilkanToast("Proyek dipindahkan ke Sampah", "info", {
          aksiLabel: "Urungkan",
          aksiOnClick: async () => {
            try {
              await pulihkanProyek(targetId);
              tampilkanToast("Proyek berhasil dipulihkan", "success");
            } catch (errUrung) {
              tampilkanToast(`Gagal mengurungkan: ${formatPesanGalatFirestore(errUrung)}`, "danger");
            }
          },
          durasiMs: 8000
        });
      } catch (err) {
        tutupDialogHapusProyek(false);
        tampilkanGalatHalamanProyek(formatPesanGalatFirestore(err));
      } finally {
        deleteConfirmBtn.disabled = false;
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (hapusProyekTerbuka) {
      e.preventDefault();
      tutupDialogHapusProyek(true);
    } else if (formProyekTerbuka) {
      e.preventDefault();
      tutupModalFormProyek(true);
    }
  });
}

/** Memulai langganan realtime proyek; mengembalikan fungsi pelepas. */
export function subscribeProyek() {
  lepasProyek();
  initHalamanProyek();
  renderHalamanProyek();
  langgananProyek({
    onData: () => {
      tampilkanGalatHalamanProyek("");
      // v2.18.1: setiap proyek aktif mendapat langganan kegiatan sendiri
      // (proyekId == id && dihapusAt == null) agar timeline memuat seluruh
      // kegiatannya, termasuk yang bertanggal di luar jendela ±1 bulan dan
      // di luar 50 kegiatan terbaru. Aman dipanggil tiap snapshot: listener
      // proyek yang sudah ada tidak dipasang ulang.
      sinkronkanLanggananKegiatanProyek(getDaftarProyek().map((proyek) => proyek.id));
      renderHalamanProyek();
    },
    onGalat: (err) => {
      tampilkanGalatHalamanProyek(formatPesanGalatFirestore(err));
      renderHalamanProyek();
    },
  });
  return () => lepasProyek();
}

/** Melepas langganan proyek dan menutup modal yang mungkin terbuka. */
export function lepasProyek() {
  lepasLanggananProyek();
  lepasLanggananKegiatanProyek();
  tutupModalFormProyek(false);
  tutupDialogHapusProyek(false);
  tampilkanGalatHalamanProyek("");
}

export { getDaftarProyek };
