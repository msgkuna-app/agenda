/**
 * Pengendali Modul Brankas (v2.2.0)
 * Mengikat aksi panel Brankas (buat sandi utama, buka, kunci, tambah/ubah/hapus
 * entri, lihat/salin sandi) dan mengelola langganan serta render. Memakai
 * delegasi pada panel agar tetap bekerja setelah panel dirender ulang.
 */
import { tampilkanToast } from "../../shared/toast.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import {
  JEDA_AUTO_KUNCI_BRANKAS_MS,
  JEDA_KOSONGKAN_PAPAN_KLIP_MS,
} from "../../config/constants.js";
import {
  renderHalamanBrankas,
  tampilkanModalGantiBrankas,
  tutupModalGantiBrankas,
  tampilkanPesanErrorGantiBrankas,
  perbaruiKekuatanSandi,
} from "./view.js";
import {
  setelSandiUtama,
  bukaBrankas,
  isBrankasTerbuka,
  gantiSandiUtama,
  kunciBrankas,
  tambahEntriBrankas,
  ubahEntriBrankas,
  hapusEntriBrankas,
  langgananBrankas,
  lepasLanggananBrankas,
  muatPengaturanBrankas,
  resetBrankasSesi,
  onPerubahanBrankas,
  getDaftarBrankas,
  getDaftarEntriTerenkripsi,
  getPengaturanBrankasCadangan,
} from "./inti.js";

let sudahDipasang = false;
let idSedangDiubah = "";
let tabBrankas = "daftar"; // "daftar" | "tambah"
let timerKunciBrankas = null;
let timerKosongkanKlip = null;
let sandiTerakhirDisalin = "";

const PESAN_KUNCI_OTOMATIS =
  "Brankas dikunci otomatis karena tidak digunakan selama 5 menit.";

function hentikanPengunciOtomatis() {
  if (timerKunciBrankas !== null) {
    window.clearTimeout(timerKunciBrankas);
    timerKunciBrankas = null;
  }
}

function modalGantiSedangTerbuka() {
  const modal = document.getElementById("brankas-ganti-modal");
  return modal instanceof HTMLElement && !modal.hidden;
}

function kunciKarenaTidakAktif() {
  if (!isBrankasTerbuka()) return;
  // Jangan memutus penggantian sandi yang sedang berjalan; jadwalkan ulang.
  if (modalGantiSedangTerbuka()) {
    jadwalkanPengunciOtomatis();
    return;
  }
  idSedangDiubah = "";
  tabBrankas = "daftar";
  kunciBrankas();
  renderHalamanBrankas({ pesan: PESAN_KUNCI_OTOMATIS });
}

/** Menjadwalkan penguncian otomatis; hanya berjalan selama brankas terbuka. */
function jadwalkanPengunciOtomatis() {
  hentikanPengunciOtomatis();
  if (!isBrankasTerbuka()) return;
  timerKunciBrankas = window.setTimeout(() => {
    timerKunciBrankas = null;
    kunciKarenaTidakAktif();
  }, JEDA_AUTO_KUNCI_BRANKAS_MS);
}

/** Mengosongkan papan klip 30 detik setelah salin, bila isinya masih sandi tersebut. */
function jadwalkanKosongkanPapanKlip(sandi) {
  sandiTerakhirDisalin = sandi;
  if (timerKosongkanKlip !== null) window.clearTimeout(timerKosongkanKlip);
  timerKosongkanKlip = window.setTimeout(async () => {
    timerKosongkanKlip = null;
    if (!sandiTerakhirDisalin) return;
    const harapan = sandiTerakhirDisalin;
    sandiTerakhirDisalin = "";
    try {
      // Membaca papan klip butuh izin; bila ditolak atau isinya sudah berganti,
      // jangan menghapus apa pun agar tidak membuang salinan milik pengguna.
      const isi = await navigator.clipboard.readText();
      if (isi !== harapan) return;
      await navigator.clipboard.writeText("");
    } catch (_err) {
      // Tidak dapat memastikan isi papan klip — biarkan.
    }
  }, JEDA_KOSONGKAN_PAPAN_KLIP_MS);
}

function nilaiInput(id) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : "";
}

function panelBrankas() {
  return document.getElementById("section-brankas");
}

function tampilkanPesan(pesan) {
  renderHalamanBrankas({ pesan, editId: idSedangDiubah, tab: tabBrankas });
}

/** Merender ulang panel dengan keadaan tab + entri yang sedang diubah. */
function renderPanel() {
  renderHalamanBrankas({ editId: idSedangDiubah, tab: tabBrankas });
  jadwalkanPengunciOtomatis();
}

function keModeDaftar() {
  idSedangDiubah = "";
  tabBrankas = "daftar";
  renderPanel();
}

async function tanganiSetup(form) {
  const sandi = nilaiInput("brankas-sandi-utama");
  const ulang = nilaiInput("brankas-sandi-utama-ulang");
  const paham = document.getElementById("brankas-setup-paham");
  if (!(paham instanceof HTMLInputElement) || !paham.checked) {
    tampilkanPesan("Centang pernyataan bahwa sandi utama tidak dapat dipulihkan sebelum membuat brankas.");
    return;
  }
  if (sandi !== ulang) {
    tampilkanPesan("Sandi utama dan ulangannya tidak sama.");
    return;
  }
  try {
    await setelSandiUtama(sandi);
    idSedangDiubah = "";
    tabBrankas = "daftar";
    tampilkanToast("Brankas dibuat. Jangan lupa sandi utamanya.", "success");
    renderPanel();
  } catch (err) {
    tampilkanPesan(formatPesanGalatFirestore(err));
  }
}

async function tanganiBuka(form) {
  const sandi = nilaiInput("brankas-sandi-buka");
  try {
    await bukaBrankas(sandi);
    idSedangDiubah = "";
    tabBrankas = "daftar";
    renderPanel();
  } catch (err) {
    tampilkanPesan(err instanceof Error ? err.message : "Gagal membuka brankas.");
  }
}

async function tanganiEntri(form) {
  const idEdit = nilaiInput("brankas-edit-id");
  const fields = {
    nama: nilaiInput("brankas-nama-input").trim(),
    username: nilaiInput("brankas-username-input").trim(),
    sandi: nilaiInput("brankas-sandi-input"),
    tautan: nilaiInput("brankas-tautan-input").trim(),
    catatan: nilaiInput("brankas-catatan-input").trim(),
  };
  if (!fields.nama || !fields.sandi) {
    tampilkanPesan("Nama dan kata sandi wajib diisi.");
    return;
  }
  try {
    if (idEdit) {
      await ubahEntriBrankas(idEdit, fields);
      tampilkanToast("Kata sandi diperbarui.", "success");
    } else {
      await tambahEntriBrankas(fields);
      tampilkanToast("Kata sandi ditambahkan.", "success");
    }
    idSedangDiubah = "";
    tabBrankas = "daftar";
    renderPanel();
  } catch (err) {
    tampilkanPesan(formatPesanGalatFirestore(err));
  }
}

async function salinSandi(id) {
  const entri = getDaftarBrankas().find((item) => item.id === id);
  if (!entri) return;
  try {
    await navigator.clipboard.writeText(entri.sandi);
    jadwalkanKosongkanPapanKlip(entri.sandi);
    tampilkanToast("Kata sandi disalin. Papan klip dikosongkan dalam 30 detik.", "success");
  } catch (_err) {
    tampilkanToast("Gagal menyalin. Salin manual dari kolom sandi.", "warning");
  }
}

/** Mengunduh salinan entri terenkripsi + garam brankas sebagai berkas JSON. */
function unduhCadanganBrankas() {
  const pengaturan = getPengaturanBrankasCadangan();
  if (!pengaturan) {
    tampilkanToast("Brankas belum disiapkan.", "warning");
    return;
  }
  const isi = {
    aplikasi: "agenda-arsip",
    jenis: "cadangan-brankas-terenkripsi",
    versi: 1,
    dibuatPada: new Date().toISOString(),
    garam: pengaturan.garam,
    verifikasi: pengaturan.verifikasi,
    entri: getDaftarEntriTerenkripsi(),
  };
  const tanggal = new Date().toISOString().slice(0, 10);
  const namaBerkas = `brankas-terenkripsi-${tanggal}.json`;
  const blob = new Blob([JSON.stringify(isi, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const urlObj = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = urlObj;
  a.download = namaBerkas;
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(urlObj), 1500);
  tampilkanToast(
    `Cadangan terenkripsi "${namaBerkas}" diunduh. Membukanya tetap perlu sandi utama.`,
    "success",
  );
}

function toggleLihat(tombol) {  const baris = tombol.closest(".brankas-item");
  if (!baris) return;
  const mask = baris.querySelector("[data-peran='mask']");
  const nilai = baris.querySelector("[data-peran='nilai']");
  if (!mask || !nilai) return;
  const tampil = nilai.hidden;
  nilai.hidden = !tampil;
  mask.hidden = tampil;
}

async function tanganiKlik(tombol) {
  const aksi = tombol.getAttribute("data-action") || "";
  const id = tombol.getAttribute("data-id") || "";
  if (aksi === "brankas-lihat") {
    toggleLihat(tombol);
    return;
  }
  if (aksi === "brankas-salin") {
    salinSandi(id);
    return;
  }
  if (aksi === "brankas-ubah") {
    idSedangDiubah = id;
    tabBrankas = "tambah";
    renderPanel();
    return;
  }
  if (aksi === "brankas-hapus") {
    if (!window.confirm("Hapus kata sandi ini dari brankas?")) return;
    try {
      await hapusEntriBrankas(id);
      if (idSedangDiubah === id) idSedangDiubah = "";
      tampilkanToast("Kata sandi dihapus.", "info");
      renderPanel();
    } catch (err) {
      tampilkanPesan(formatPesanGalatFirestore(err));
    }
  }
}

async function tanganiGantiSandiUtama(form) {
  const lama = nilaiInput("brankas-ganti-lama");
  const baru = nilaiInput("brankas-ganti-baru");
  const ulang = nilaiInput("brankas-ganti-ulang");
  if (baru !== ulang) {
    tampilkanPesanErrorGantiBrankas("Sandi baru dan ulangannya tidak sama.");
    return;
  }
  try {
    await gantiSandiUtama(lama, baru);
    tutupModalGantiBrankas();
    form.reset();
    tampilkanToast("Sandi utama brankas berhasil diganti.", "success");
    renderPanel();
  } catch (err) {
    tampilkanPesanErrorGantiBrankas(
      err instanceof Error ? err.message : "Gagal mengganti sandi utama brankas.",
    );
  }
}

/** Memasang delegasi event dan penerima perubahan sekali saja. */
export function initBrankas() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;

    if (e.target.closest("[data-action='brankas-tutup-ganti']")) {
      tutupModalGantiBrankas();
      return;
    }

    const panel = panelBrankas();
    if (!panel || !panel.contains(e.target)) return;

    const tombolAksi = e.target.closest("button[data-action^='brankas-']");
    if (tombolAksi) {
      tanganiKlik(tombolAksi);
      return;
    }
    const tombolTab = e.target.closest("button[data-brankas-tab]");
    if (tombolTab) {
      const tab = tombolTab.getAttribute("data-brankas-tab");
      if (tab === "daftar" || tab === "tambah") {
        tabBrankas = tab;
        renderPanel();
      }
      return;
    }
    if (e.target.closest("#brankas-ekspor-btn")) {
      unduhCadanganBrankas();
      return;
    }
    if (e.target.closest("#brankas-ganti-btn")) {
      tampilkanModalGantiBrankas();
      return;
    }
    if (e.target.closest("#brankas-kunci-btn")) {
      kunciBrankas();
      keModeDaftar();
      return;
    }
    if (e.target.closest("#brankas-batal-ubah")) {
      keModeDaftar();
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "brankas-ganti-form") {
      e.preventDefault();
      tanganiGantiSandiUtama(form);
      return;
    }
    if (!panelBrankas() || !panelBrankas().contains(form)) return;
    if (form.id === "brankas-setup-form") {
      e.preventDefault();
      tanganiSetup(form);
    } else if (form.id === "brankas-buka-form") {
      e.preventDefault();
      tanganiBuka(form);
    } else if (form.id === "brankas-form") {
      e.preventDefault();
      tanganiEntri(form);
    }
  });

  document.addEventListener("input", (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    if (e.target.id === "brankas-sandi-utama") {
      perbaruiKekuatanSandi("brankas-kekuatan-setup", e.target.value);
    } else if (e.target.id === "brankas-ganti-baru") {
      perbaruiKekuatanSandi("brankas-kekuatan-ganti", e.target.value);
    }
  });

  // Interaksi DI DALAM panel Brankas menunda penguncian otomatis. Aktivitas di
  // halaman lain sengaja tidak menundanya, agar brankas yang ditinggalkan tetap terkunci.
  const segarkanKunciOtomatis = (e) => {
    if (!isBrankasTerbuka()) return;
    const panel = panelBrankas();
    if (!(e.target instanceof Element) || !panel || !panel.contains(e.target)) return;
    jadwalkanPengunciOtomatis();
  };
  document.addEventListener("pointerdown", segarkanKunciOtomatis, { passive: true });
  document.addEventListener("keydown", segarkanKunciOtomatis);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    if (!isBrankasTerbuka() || modalGantiSedangTerbuka()) return;
    idSedangDiubah = "";
    tabBrankas = "daftar";
    kunciBrankas();
    renderHalamanBrankas({ pesan: "Brankas dikunci otomatis karena tab ditinggalkan." });
  });

  onPerubahanBrankas(renderPanel);
}

/** Memuat pengaturan sandi utama lalu berlangganan entri; merender panel. */
export async function subscribeBrankas() {
  renderPanel();
  langgananBrankas({ onData: renderPanel });
  await muatPengaturanBrankas();
  renderPanel();
}

/** Melepas langganan dan mereset sesi brankas (dipanggil saat keluar). */
export function lepasBrankas() {
  hentikanPengunciOtomatis();
  if (timerKosongkanKlip !== null) {
    window.clearTimeout(timerKosongkanKlip);
    timerKosongkanKlip = null;
  }
  sandiTerakhirDisalin = "";
  lepasLanggananBrankas();
  resetBrankasSesi();
  idSedangDiubah = "";
  tabBrankas = "daftar";
  renderHalamanBrankas({});
}

export { renderHalamanBrankas };
