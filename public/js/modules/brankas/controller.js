/**
 * Pengendali Modul Brankas (v2.2.0)
 * Mengikat aksi panel Brankas (buat sandi utama, buka, kunci, tambah/ubah/hapus
 * entri, lihat/salin sandi) dan mengelola langganan serta render. Memakai
 * delegasi pada panel agar tetap bekerja setelah panel dirender ulang.
 */
import { tampilkanToast } from "../../shared/toast.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { renderHalamanBrankas } from "./view.js";
import {
  setelSandiUtama,
  bukaBrankas,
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
} from "./inti.js";

let sudahDipasang = false;
let idSedangDiubah = "";

function nilaiInput(id) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : "";
}

function panelBrankas() {
  return document.getElementById("section-brankas");
}

function tampilkanPesan(pesan) {
  renderHalamanBrankas({ pesan, editId: idSedangDiubah });
}

async function tanganiSetup(form) {
  const sandi = nilaiInput("brankas-sandi-utama");
  const ulang = nilaiInput("brankas-sandi-utama-ulang");
  if (sandi !== ulang) {
    tampilkanPesan("Sandi utama dan ulangannya tidak sama.");
    return;
  }
  try {
    await setelSandiUtama(sandi);
    idSedangDiubah = "";
    tampilkanToast("Brankas dibuat. Jangan lupa sandi utamanya.", "success");
    renderHalamanBrankas({});
  } catch (err) {
    tampilkanPesan(formatPesanGalatFirestore(err));
  }
}

async function tanganiBuka(form) {
  const sandi = nilaiInput("brankas-sandi-buka");
  try {
    await bukaBrankas(sandi);
    idSedangDiubah = "";
    renderHalamanBrankas({});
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
    renderHalamanBrankas({});
  } catch (err) {
    tampilkanPesan(formatPesanGalatFirestore(err));
  }
}

async function salinSandi(id) {
  const entri = getDaftarBrankas().find((item) => item.id === id);
  if (!entri) return;
  try {
    await navigator.clipboard.writeText(entri.sandi);
    tampilkanToast("Kata sandi disalin.", "success");
  } catch (_err) {
    tampilkanToast("Gagal menyalin. Salin manual dari kolom sandi.", "warning");
  }
}

function toggleLihat(tombol) {
  const baris = tombol.closest(".brankas-item");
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
    renderHalamanBrankas({ editId: id });
    return;
  }
  if (aksi === "brankas-hapus") {
    if (!window.confirm("Hapus kata sandi ini dari brankas?")) return;
    try {
      await hapusEntriBrankas(id);
      if (idSedangDiubah === id) idSedangDiubah = "";
      tampilkanToast("Kata sandi dihapus.", "info");
      renderHalamanBrankas({});
    } catch (err) {
      tampilkanPesan(formatPesanGalatFirestore(err));
    }
  }
}

/** Memasang delegasi event dan penerima perubahan sekali saja. */
export function initBrankas() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  document.addEventListener("click", (e) => {
    const panel = panelBrankas();
    if (!panel || !(e.target instanceof Element) || !panel.contains(e.target)) return;

    const tombolAksi = e.target.closest("button[data-action^='brankas-']");
    if (tombolAksi) {
      tanganiKlik(tombolAksi);
      return;
    }
    if (e.target.closest("#brankas-kunci-btn")) {
      kunciBrankas();
      idSedangDiubah = "";
      renderHalamanBrankas({});
      return;
    }
    if (e.target.closest("#brankas-batal-ubah")) {
      idSedangDiubah = "";
      renderHalamanBrankas({});
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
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

  onPerubahanBrankas(() => renderHalamanBrankas({ editId: idSedangDiubah }));
}

/** Memuat pengaturan sandi utama lalu berlangganan entri; merender panel. */
export async function subscribeBrankas() {
  renderHalamanBrankas({});
  langgananBrankas({ onData: () => renderHalamanBrankas({ editId: idSedangDiubah }) });
  await muatPengaturanBrankas();
  renderHalamanBrankas({ editId: idSedangDiubah });
}

/** Melepas langganan dan mereset sesi brankas (dipanggil saat keluar). */
export function lepasBrankas() {
  lepasLanggananBrankas();
  resetBrankasSesi();
  idSedangDiubah = "";
  renderHalamanBrankas({});
}

export { renderHalamanBrankas };
