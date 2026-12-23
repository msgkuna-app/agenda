/**
 * Controller Halaman Jadwal (v2.8.3: dipisah dari jadwal.js)
 * Menyatukan kerangka, kalender, agenda, dan dialog rincian; mengikat event panel
 * serta langganan perubahan kegiatan/dokumen/foto/catatan. Versi v2.8.3 hanya
 * memindahkan kode dari jadwal.js tanpa mengubah perilaku.
 */
import { formatPesanGalatFirestore } from "../services/firestoreService.js";
import { hariIni, tanggalLokal, parseTanggal } from "../util-tanggal.js";
import { pindahKeBagian } from "../sidebar.js";
import {
  getDaftarKegiatan,
  onPerubahanKegiatan,
  bukaModalFormKegiatan,
  bukaModalDuplikatKegiatan,
  bukaDialogHapusKegiatan,
  ubahStatusKegiatanCepat,
  sinkronkanJendelaTanggalKegiatan,
  buatNotulensiUntukKegiatan
} from "../modules/kegiatan/index.js";
import { onPerubahanCatatan } from "../modules/catatan/index.js";
import { onPerubahanDokumen } from "../modules/dokumen/state.js";
import { onPerubahanFoto } from "../modules/foto/state.js";
import { muatThumbnailDalam } from "../modules/foto/controller.js";
import { pastikanKerangkaHalamanJadwal, tampilkanGalatHalamanJadwal } from "./kerangka.js";
import { kelompokkanKegiatanPerTanggal, renderKalenderBulanan } from "./kalender.js";
import { renderDaftarAgenda30Hari } from "./agenda.js";
import {
  bukaDialogDetailKegiatan,
  tutupDialogDetailKegiatan,
  ikatEventDialogDetailKegiatan,
  segarkanDialogDetailTerbuka
} from "./detail.js";
import { state, inisialisasiStateTanggalAwal } from "./state.js";

export function renderHalamanJadwal() {
  pastikanKerangkaHalamanJadwal();

  const btnKalender = document.getElementById("btn-view-kalender");
  const btnAgenda = document.getElementById("btn-view-agenda");
  const viewKalender = document.getElementById("jadwal-kalender-view");
  const viewAgenda = document.getElementById("jadwal-agenda-view");

  const aktifKalender = state.modeTampilan === "kalender";
  if (btnKalender) {
    btnKalender.classList.toggle("is-active", aktifKalender);
    btnKalender.setAttribute("aria-pressed", aktifKalender ? "true" : "false");
  }
  if (btnAgenda) {
    btnAgenda.classList.toggle("is-active", !aktifKalender);
    btnAgenda.setAttribute("aria-pressed", !aktifKalender ? "true" : "false");
  }
  if (viewKalender) viewKalender.hidden = !aktifKalender;
  if (viewAgenda) viewAgenda.hidden = aktifKalender;

  const semuaKegiatan = getDaftarKegiatan();
  const petaPerTanggal = kelompokkanKegiatanPerTanggal(semuaKegiatan, state.tahun, state.bulan);

  renderKalenderBulanan(petaPerTanggal);
  renderDaftarAgenda30Hari(semuaKegiatan);

  // Thumbnail foto dimuat lewat Drive API setelah kartu terpasang di DOM.
  // Pengamat MutationObserver modul foto hanya mengawasi #kegiatan-list-region,
  // sehingga kartu pada halaman Jadwal perlu pemanggilan eksplisit di sini.
  muatThumbnailDalam(document);

  segarkanDialogDetailTerbuka();
}

export function bukaJadwalPadaTanggal(tanggalTarget) {
  const obj = parseTanggal(tanggalTarget);
  if (obj) {
    state.tanggalTerpilih = tanggalTarget;
    state.tahun = obj.getFullYear();
    state.bulan = obj.getMonth();
    // Sinkronkan jendela tanggal aktif
    sinkronkanJendelaTanggalKegiatan(state.tahun, state.bulan);
  }
  state.modeTampilan = "kalender";
  pindahKeBagian("jadwal");
  renderHalamanJadwal();
}

function pindahBulanKalender(deltaBulan) {
  let bulanBaru = state.bulan + deltaBulan;
  let tahunBaru = state.tahun;
  if (bulanBaru < 0) { bulanBaru = 11; tahunBaru -= 1; }
  else if (bulanBaru > 11) { bulanBaru = 0; tahunBaru += 1; }

  state.tahun = tahunBaru;
  state.bulan = bulanBaru;

  const strHariIni = hariIni();
  const objHariIni = parseTanggal(strHariIni);
  if (objHariIni && objHariIni.getFullYear() === state.tahun && objHariIni.getMonth() === state.bulan) {
    state.tanggalTerpilih = strHariIni;
  } else {
    state.tanggalTerpilih = tanggalLokal(new Date(state.tahun, state.bulan, 1));
  }

  // Sinkronkan listener jendela kegiatan (+/- 1 bulan)
  sinkronkanJendelaTanggalKegiatan(state.tahun, state.bulan);
  renderHalamanJadwal();
}

function pilihTanggalPadaKalender(tanggalStr) {
  const obj = parseTanggal(tanggalStr);
  if (!obj) return;
  state.tanggalTerpilih = tanggalStr;
  const thnSebelumnya = state.tahun;
  const blnSebelumnya = state.bulan;
  state.tahun = obj.getFullYear();
  state.bulan = obj.getMonth();

  if (state.tahun !== thnSebelumnya || state.bulan !== blnSebelumnya) {
    sinkronkanJendelaTanggalKegiatan(state.tahun, state.bulan);
  }
  renderHalamanJadwal();
}

export function initHalamanJadwal() {
  inisialisasiStateTanggalAwal();
  pastikanKerangkaHalamanJadwal();
  ikatEventDialogDetailKegiatan();

  // Sinkronkan jendela tanggal kalender saat init
  sinkronkanJendelaTanggalKegiatan(state.tahun, state.bulan);

  if (state.jadwalSudahDiikat) return;
  state.jadwalSudahDiikat = true;

  const panel = document.getElementById("section-jadwal");
  if (panel) {
    panel.addEventListener("click", (e) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (!targetEl) return;

      const viewBtn = targetEl.closest("button[data-jadwal-view]");
      if (viewBtn) {
        state.modeTampilan = viewBtn.getAttribute("data-jadwal-view") === "agenda" ? "agenda" : "kalender";
        tampilkanGalatHalamanJadwal("");
        renderHalamanJadwal();
        return;
      }

      if (targetEl.closest("#btn-jadwal-tambah-utama")) {
        const defaultTgl = state.modeTampilan === "kalender" && parseTanggal(state.tanggalTerpilih) ? state.tanggalTerpilih : hariIni();
        bukaModalFormKegiatan(null, defaultTgl);
        return;
      }

      if (targetEl.closest("#btn-bulan-sebelumnya")) { pindahBulanKalender(-1); return; }
      if (targetEl.closest("#btn-bulan-berikutnya")) { pindahBulanKalender(1); return; }
      if (targetEl.closest("#btn-jadwal-hari-ini")) {
        inisialisasiStateTanggalAwal();
        sinkronkanJendelaTanggalKegiatan(state.tahun, state.bulan);
        renderHalamanJadwal();
        return;
      }

      if (targetEl.closest("[data-action='ke-pengaturan-libur']")) {
        pindahKeBagian("pengaturan");
        requestAnimationFrame(() => {
          const el = document.getElementById("settings-libur-card");
          if (el) el.scrollIntoView({ behavior: "smooth" });
        });
        return;
      }

      const actionBtn = targetEl.closest("button[data-action]");
      if (actionBtn) {
        const aksi = actionBtn.getAttribute("data-action");
        const id = actionBtn.getAttribute("data-id") || "";
        const tgl = actionBtn.getAttribute("data-tanggal") || "";

        if (aksi === "pilih-tanggal" && tgl) { pilihTanggalPadaKalender(tgl); return; }
        if (aksi === "tambah-kegiatan-tanggal") { bukaModalFormKegiatan(null, tgl || state.tanggalTerpilih || hariIni()); return; }
        if (aksi === "buka-detail-kegiatan" && id) {
          if (tgl && parseTanggal(tgl)) pilihTanggalPadaKalender(tgl);
          bukaDialogDetailKegiatan(id);
          return;
        }
        if (aksi === "edit-kegiatan-jadwal" && id) {
          const item = getDaftarKegiatan().find((k) => k.id === id);
          if (item) bukaModalFormKegiatan(item);
          return;
        }
        if (aksi === "duplikat-kegiatan-jadwal" && id) {
          // Salinan adalah kegiatan BARU: tanggal hari ini, judul sama (Tahap 8c).
          bukaModalDuplikatKegiatan(id);
          return;
        }
        if (aksi === "buat-notulensi-jadwal" && id) {
          // Kirim hari kartu yang diklik agar notulensi bertanggal hari itu,
          // bukan selalu hari pertama kegiatan berturutan.
          buatNotulensiUntukKegiatan(id, tgl);
          return;
        }
        if (aksi === "hapus-kegiatan-jadwal" && id) {
          const item = getDaftarKegiatan().find((k) => k.id === id);
          if (item) bukaDialogHapusKegiatan(item);
          return;
        }
      }

      const cellEl = targetEl.closest(".cal-day-cell[data-tanggal]");
      if (cellEl && !targetEl.closest("button, select")) {
        const tglSel = cellEl.getAttribute("data-tanggal");
        if (tglSel) pilihTanggalPadaKalender(tglSel);
      }
    });

    panel.addEventListener("change", async (e) => {
      const select = e.target instanceof HTMLSelectElement && e.target.getAttribute("data-action") === "quick-status-jadwal" ? e.target : null;
      if (!select) return;
      const id = select.getAttribute("data-id");
      if (!id) return;

      tampilkanGalatHalamanJadwal("");
      select.disabled = true;
      try {
        await ubahStatusKegiatanCepat(id, select.value);
      } catch (err) {
        tampilkanGalatHalamanJadwal(formatPesanGalatFirestore(err));
        renderHalamanJadwal();
      } finally {
        select.disabled = false;
      }
    });
  }

  onPerubahanKegiatan(() => renderHalamanJadwal());
  // Dokumen, foto, & catatan terkait ditampilkan di kartu jadwal — segarkan saat berubah.
  onPerubahanDokumen(() => renderHalamanJadwal());
  onPerubahanFoto(() => renderHalamanJadwal());
  onPerubahanCatatan(() => renderHalamanJadwal());
  // Tombol "Buat notulensi" nonaktif saat luring; render ulang begitu koneksi kembali.
  window.addEventListener("online", () => renderHalamanJadwal());
  window.addEventListener("offline", () => renderHalamanJadwal());
  renderHalamanJadwal();
}

export function resetHalamanJadwalSaatKeluar() {
  tutupDialogDetailKegiatan(false);
  tampilkanGalatHalamanJadwal("");
  inisialisasiStateTanggalAwal();
  state.modeTampilan = "kalender";
}
