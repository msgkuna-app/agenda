/**
 * Pengendali Modul Pintasan Lokasi (v2.1.0)
 * Mengikat aksi pengguna pada kartu Pintasan Lokasi di halaman Pengaturan
 * (tambah, ubah, hapus, geser urutan) dan mengelola langganan realtime.
 * Menggunakan delegasi pada dokumen agar tetap bekerja setelah kartu dirender ulang.
 */
import { tampilkanToast } from "../../shared/toast.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { renderKartuLokasi } from "./view.js";
import {
  langgananLokasi,
  lepasLanggananLokasi,
  onPerubahanLokasi,
  tambahLokasi,
  ubahLokasi,
  hapusLokasi,
  geserLokasi,
} from "./state.js";

let sudahDipasang = false;
let idSedangDiubah = "";

function diDalamKartu(target) {
  const el = target instanceof Element ? target : null;
  if (!el) return null;
  return el.closest("#settings-lokasi-body");
}

function nilaiInput(id) {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.value.trim() : "";
}

async function tanganiSubmit(form) {
  const nama = nilaiInput("lokasi-nama-input");
  const isi = nilaiInput("lokasi-isi-input");
  const idEdit = nilaiInput("lokasi-edit-id");

  if (!nama || !isi) {
    renderKartuLokasi({ editId: idEdit, pesan: "Nama dan isi lokasi wajib diisi." });
    return;
  }

  try {
    if (idEdit) {
      await ubahLokasi(idEdit, { nama, isi });
      tampilkanToast("Pintasan lokasi diperbarui.", "success");
    } else {
      await tambahLokasi({ nama, isi });
      tampilkanToast("Pintasan lokasi ditambahkan.", "success");
    }
    idSedangDiubah = "";
    renderKartuLokasi({});
  } catch (err) {
    renderKartuLokasi({
      editId: idEdit,
      pesan: formatPesanGalatFirestore(err),
    });
  }
}

async function tanganiKlik(tombol) {
  const aksi = tombol.getAttribute("data-action") || "";
  const id = tombol.getAttribute("data-id") || "";

  try {
    if (aksi === "lokasi-ubah") {
      idSedangDiubah = id;
      renderKartuLokasi({ editId: id });
      return;
    }
    if (aksi === "lokasi-hapus") {
      const setuju = window.confirm("Hapus pintasan lokasi ini?");
      if (!setuju) return;
      await hapusLokasi(id);
      if (idSedangDiubah === id) idSedangDiubah = "";
      tampilkanToast("Pintasan lokasi dihapus.", "info");
      renderKartuLokasi({});
      return;
    }
    if (aksi === "lokasi-naik" || aksi === "lokasi-turun") {
      await geserLokasi(id, aksi === "lokasi-naik" ? "naik" : "turun");
      renderKartuLokasi({});
      return;
    }
  } catch (err) {
    renderKartuLokasi({ pesan: formatPesanGalatFirestore(err) });
  }
}

/** Memasang delegasi klik & submit sekali saja. */
export function initLokasi() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  document.addEventListener("click", (e) => {
    const tombol = e.target instanceof Element ? e.target.closest("#settings-lokasi-body button[data-action^='lokasi-']") : null;
    if (tombol) {
      tanganiKlik(tombol);
      return;
    }
    if (e.target instanceof Element && e.target.closest("#lokasi-batal-ubah")) {
      idSedangDiubah = "";
      renderKartuLokasi({});
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement) || form.id !== "lokasi-form") return;
    e.preventDefault();
    tanganiSubmit(form);
  });

  onPerubahanLokasi(() => renderKartuLokasi({ editId: idSedangDiubah }));
}

/** Memulai langganan realtime dan merender kartu. */
export function subscribeLokasi() {
  renderKartuLokasi({ editId: idSedangDiubah });
  return langgananLokasi({
    onData: () => renderKartuLokasi({ editId: idSedangDiubah }),
    onGalat: () => {
      const wadah = document.getElementById("settings-lokasi-body");
      if (wadah) {
        wadah.innerHTML = `<p class="field-hint-text">Gagal memuat pintasan lokasi. Periksa koneksi lalu coba lagi.</p>`;
      }
    },
  });
}

/** Melepas langganan dan mengosongkan pilihan ubah. */
export function lepasLokasi() {
  lepasLanggananLokasi();
  idSedangDiubah = "";
}

export { renderKartuLokasi };
