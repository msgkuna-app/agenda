/**
 * Pengendali Modul Proyek (v2.19.0)
 * Mengikat antarmuka halaman Proyek: modal tambah/ubah, dialog hapus (pindah ke
 * Sampah dengan tombol Urungkan), delegasi aksi kartu proyek/timeline, serta
 * siklus langganan realtime. Render dipicu lewat onPerubahanProyek() dari state
 * dan onPerubahanKegiatan() agar timeline selalu mengikuti data kegiatan.
 *
 * v2.19.0: status proyek disesuaikan otomatis dari status kegiatannya
 * (otomatis.js), mengikuti preferensi "Status Kegiatan Otomatis" yang sama,
 * keadaan lipat kartu proyek diingat lewat event `toggle` (capture), dan
 * proyek dibagi ke empat tab status (lihat view.js).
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
  statusOtomatisAktif,
} from "../kegiatan/index.js";
import { bukaDialogDetailKegiatan } from "../../jadwal/detail.js";
import {
  onPerubahanDokumen,
  sinkronkanLanggananDokumenProyek,
  lepasLanggananDokumenProyek,
} from "../dokumen/state.js";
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
  setelKartuProyekTerbuka,
  terapkanTabProyek,
  setModeTampilanProyek,
  setKataKunciCariProyek,
  pilihTanggalKalenderProyek,
  geserBulanKalenderProyek,
  kembaliKeHariIniKalenderProyek,
} from "./view.js";
import { periksaStatusProyekOtomatis } from "./otomatis.js";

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

// --- Tab status proyek (v2.19.0) ------------------------------------------------

// Setelah proyek disimpan dengan status tertentu, tab status proyek yang
// dibuka ikut berpindah ke status itu agar proyek yang baru ditambah atau
// diubah langsung terlihat. Proyek yang berubah status lewat penyesuaian
// otomatis tidak memindahkan tab karena dapat terjadi pada banyak proyek.
function pindahkanKeTabStatus(status) {
  if (!DAFTAR_STATUS_KEGIATAN.includes(status)) return;
  // v2.20.0: bila proyek disimpan saat kalender terbuka, kembali ke tampilan
  // daftar agar proyek yang baru disimpan langsung terlihat pada tabnya.
  setModeTampilanProyek("daftar");
  terapkanTabProyek(status);
  renderHalamanProyek();
}

/**
 * Membuka satu proyek dari kalender (chip, panel tanggal, atau sel): pindah ke
 * tampilan daftar, buka tab status proyek, bentangkan kartunya, lalu gulir ke
 * kartu tersebut. Kata kunci pencarian dikosongkan agar kartu tidak tersaring.
 */
function bukaProyekDariKalender(id) {
  const proyek = getProyekById(id);
  if (!proyek) return;
  const searchInput = document.getElementById("proyek-search-input");
  if (searchInput instanceof HTMLInputElement) searchInput.value = "";
  setKataKunciCariProyek("");
  setModeTampilanProyek("daftar");
  terapkanTabProyek(proyek.status);
  setelKartuProyekTerbuka(proyek.id, true);
  renderHalamanProyek();
  requestAnimationFrame(() => {
    const kartu = Array.from(document.querySelectorAll("details.proyek-card")).find(
      (el) => el.getAttribute("data-id") === proyek.id
    );
    if (kartu instanceof HTMLElement) kartu.scrollIntoView({ behavior: "smooth", block: "start" });
  });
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

// --- Status proyek otomatis (v2.19.0) -----------------------------------------

// Jumlah proyek yang disebut satu per satu dalam toast; sisanya diringkas.
const MAKS_PROYEK_DIBERITAHU = 5;

let pemeriksaanStatusProyekSedangBerjalan = false;
// Permintaan yang datang saat pemeriksaan berjalan (mis. kegiatan baru saja
// berubah status) tidak dibuang, melainkan dijalankan sekali lagi setelah selesai.
let pemeriksaanStatusProyekTertunda = false;

function susunPesanStatusProyekOtomatis(daftar) {
  const tampil = daftar.slice(0, MAKS_PROYEK_DIBERITAHU);
  const rincian = tampil
    .map((perubahan) => `"${perubahan.judul}" (${perubahan.dari} → ${perubahan.ke})`)
    .join("; ");
  const sisa = daftar.length - tampil.length;
  const kepala =
    daftar.length === 1
      ? "Status proyek telah disesuaikan oleh aplikasi"
      : `Status ${daftar.length} proyek telah disesuaikan oleh aplikasi`;
  return `${kepala}: ${rincian}${sisa > 0 ? `; dan ${sisa} proyek lainnya` : ""}.`;
}

/**
 * Titik masuk pemeriksaan status proyek otomatis. Dipanggil setiap snapshot
 * proyek, setiap perubahan kegiatan, dan dari main.js saat aplikasi kembali
 * terlihat atau koneksi pulih. Aman dipanggil berulang karena pemeriksaan hanya
 * menulis bila status benar-benar perlu berubah.
 *
 * Dilewati saat luring (penulisan memerlukan server) dan saat aplikasi tidak
 * terlihat (toast di latar belakang tidak akan terbaca); pemeriksaan berikutnya
 * akan mengulanginya. Preferensi "Status Kegiatan Otomatis" di Pengaturan juga
 * berlaku di sini agar pemilik yang memilih menentukan status sendiri tidak
 * kehilangan kendali atas status proyek.
 */
export function periksaDanBeritahuStatusProyek() {
  if (pemeriksaanStatusProyekSedangBerjalan) {
    pemeriksaanStatusProyekTertunda = true;
    return;
  }
  if (!statusOtomatisAktif()) return;
  if (!navigator.onLine) return;
  if (document.visibilityState !== "visible") return;

  pemeriksaanStatusProyekSedangBerjalan = true;
  pemeriksaanStatusProyekTertunda = false;
  periksaStatusProyekOtomatis()
    .then((daftarPerubahan) => {
      if (daftarPerubahan.length > 0) {
        tampilkanToast(susunPesanStatusProyekOtomatis(daftarPerubahan), "info", 8000);
      }
    })
    .catch(() => {
      // Diamkan: snapshot berikutnya akan memicu pemeriksaan ulang.
    })
    .finally(() => {
      pemeriksaanStatusProyekSedangBerjalan = false;
      if (pemeriksaanStatusProyekTertunda) {
        pemeriksaanStatusProyekTertunda = false;
        periksaDanBeritahuStatusProyek();
      }
    });
}

// --- Inisialisasi & langganan ----------------------------------------------------

export function initHalamanProyek() {
  pastikanKerangkaHalamanProyek();
  if (antarmukaProyekDiikat) return;
  antarmukaProyekDiikat = true;

  onPerubahanProyek(() => renderHalamanProyek());
  onPerubahanKegiatan(() => {
    renderHalamanProyek();
    // Status kegiatan berubah (manual atau otomatis) -> status proyek mengikuti.
    periksaDanBeritahuStatusProyek();
  });
  // v2.19.0: blok dokumen di kartu proyek ikut disegarkan saat dokumen berubah
  // (unggah, ubah metadata, hapus, atau pulihkan dari Sampah).
  onPerubahanDokumen(() => renderHalamanProyek());

  const btnTambah = document.getElementById("btn-tambah-proyek");
  if (btnTambah) btnTambah.addEventListener("click", () => bukaModalFormProyek(null));

  // v2.20.0: bilah pencarian proyek (menyaring daftar kartu per tab).
  const searchInputProyek = document.getElementById("proyek-search-input");
  if (searchInputProyek) {
    searchInputProyek.addEventListener("input", () => {
      setKataKunciCariProyek(searchInputProyek.value);
      renderHalamanProyek();
    });
  }

  // v2.20.0: pemilih tampilan Daftar | Kalender Bulanan.
  const switcherProyek = document.getElementById("proyek-view-switcher");
  if (switcherProyek) {
    switcherProyek.addEventListener("click", (e) => {
      const tombol = e.target instanceof Element ? e.target.closest("[data-proyek-view]") : null;
      if (!tombol) return;
      setModeTampilanProyek(tombol.getAttribute("data-proyek-view") || "daftar");
      tampilkanGalatHalamanProyek("");
      renderHalamanProyek();
    });
  }

  // v2.20.0: navigasi kalender proyek dan aksi pada tanggal/pilihan proyek.
  const panelKalenderProyek = document.getElementById("proyek-kalender-view");
  if (panelKalenderProyek) {
    panelKalenderProyek.addEventListener("click", (e) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (!targetEl) return;

      if (targetEl.closest("#btn-proyek-bulan-sebelumnya")) { geserBulanKalenderProyek(-1); renderHalamanProyek(); return; }
      if (targetEl.closest("#btn-proyek-bulan-berikutnya")) { geserBulanKalenderProyek(1); renderHalamanProyek(); return; }
      if (targetEl.closest("#btn-proyek-hari-ini")) { kembaliKeHariIniKalenderProyek(); renderHalamanProyek(); return; }

      const tombolAksi = targetEl.closest("button[data-action]");
      if (tombolAksi) {
        const aksi = tombolAksi.getAttribute("data-action");
        const id = tombolAksi.getAttribute("data-id") || "";
        const tgl = tombolAksi.getAttribute("data-tanggal") || "";
        if (aksi === "pilih-tanggal-proyek" && tgl) { pilihTanggalKalenderProyek(tgl); renderHalamanProyek(); return; }
        if (aksi === "buka-proyek-kalender" && id) {
          if (tgl) pilihTanggalKalenderProyek(tgl);
          bukaProyekDariKalender(id);
          return;
        }
      }

      const selEl = targetEl.closest(".cal-day-cell[data-tanggal]");
      if (selEl && !targetEl.closest("button, select")) {
        const tglSel = selEl.getAttribute("data-tanggal");
        if (tglSel) { pilihTanggalKalenderProyek(tglSel); renderHalamanProyek(); }
      }
    });
  }

  const listRegion = document.getElementById("proyek-list-region");
  if (listRegion) {
    listRegion.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("button[data-action]") : null;
      if (!btn) return;
      tanganiAksiKartu(btn.getAttribute("data-action") || "", btn.getAttribute("data-id") || "");
    });

    // v2.19.0: kartu proyek memakai <details>, dan event `toggle` tidak
    // menggelembung. Karena itu pendengar dipasang dalam fase capture di wadah
    // daftar agar lipatan tiap kartu tetap tercatat di view.js.
    listRegion.addEventListener(
      "toggle",
      (e) => {
        const kartu = e.target instanceof Element ? e.target.closest("details.proyek-card[data-id]") : null;
        if (!kartu) return;
        setelKartuProyekTerbuka(kartu.getAttribute("data-id") || "", Boolean(kartu.open));
      },
      true
    );
  }

  // v2.19.0: tombol tab status proyek. Tombol tidak dibangun ulang saat
  // render, sehingga fokus papan ketik tidak hilang setelah berpindah tab.
  const panelProyek = document.getElementById("section-proyek");
  const wadahTab = panelProyek ? panelProyek.querySelector(".proyek-tabs") : null;
  if (wadahTab) {
    wadahTab.addEventListener("click", (e) => {
      const tombol = e.target instanceof Element ? e.target.closest("[data-proyek-tab]") : null;
      if (!tombol) return;
      terapkanTabProyek(tombol.getAttribute("data-proyek-tab") || "");
      renderHalamanProyek();
    });
    // Navigasi tab dengan papan ketik (pola sama dengan tab Pengaturan):
    // panah kiri/kanan berpindah tab, Home/End menuju tab pertama/terakhir.
    wadahTab.addEventListener("keydown", (e) => {
      const tombol = e.target instanceof Element ? e.target.closest("[data-proyek-tab]") : null;
      if (!tombol) return;
      const semua = Array.from(wadahTab.querySelectorAll("[data-proyek-tab]"));
      const indeks = semua.indexOf(tombol);
      if (indeks < 0) return;
      let tujuan = null;
      if (e.key === "ArrowRight") tujuan = (indeks + 1) % semua.length;
      else if (e.key === "ArrowLeft") tujuan = (indeks - 1 + semua.length) % semua.length;
      else if (e.key === "Home") tujuan = 0;
      else if (e.key === "End") tujuan = semua.length - 1;
      if (tujuan === null) return;
      e.preventDefault();
      const berikut = semua[tujuan];
      terapkanTabProyek(berikut.getAttribute("data-proyek-tab") || "");
      renderHalamanProyek();
      berikut.focus();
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
        // v2.19.0: tab status ikut berpindah ke status proyek yang baru
        // disimpan, agar proyek yang baru ditambah atau diubah langsung tampak.
        pindahkanKeTabStatus(payload.status);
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
      // v2.19.0: dokumen tiap proyek juga dilanggan per proyek, karena listener
      // utama modul dokumen hanya membaca 100 dokumen terbaru.
      sinkronkanLanggananDokumenProyek(getDaftarProyek().map((proyek) => proyek.id));
      renderHalamanProyek();
      // v2.19.0: status proyek mengikuti kegiatannya. Pemeriksaan menunggu
      // listener kegiatan proyek yang bersangkutan menerima snapshot pertama
      // (lihat isKegiatanProyekSudahDimuat), sehingga proyek tidak dinilai
      // "Selesai" dari daftar kegiatan yang belum lengkap.
      periksaDanBeritahuStatusProyek();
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
  lepasLanggananDokumenProyek();
  tutupModalFormProyek(false);
  tutupDialogHapusProyek(false);
  tampilkanGalatHalamanProyek("");
}

export { getDaftarProyek };
