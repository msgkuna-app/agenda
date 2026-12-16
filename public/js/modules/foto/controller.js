/**
 * Controller Modul Foto (fitur foto kegiatan)
 * Menangani modal unggah berkas ke Google Drive, penyimpanan metadata ke
 * Firestore, penghapusan foto, serta pemuatan thumbnail yang ditampilkan di
 * dalam kartu kegiatan. Halaman Foto tersendiri sudah dihapus.
 */
import { MAKS_UKURAN_BERKAS_MB } from "../../config/constants.js";
import { formatPesanGalatDrive, pastikanFolderFotoDrive, unggahBerkasKeDrive, ambilThumbnailFotoDrive } from "../../services/driveService.js";
import { tampilkanToast } from "../../shared/toast.js";
import { getDaftarKegiatan } from "../kegiatan/index.js";
import { renderDaftarKegiatan } from "../kegiatan/view.js";
import {
  perbaruiPilihanHariLampiran,
  ambilTanggalLampiranTerpilih,
  normalkanTanggalLampiran,
  labelTanggalLampiran
} from "../../lampiran-hari.js";
import {
  getDaftarFoto,
  onPerubahanFoto,
  langgananFoto,
  lepasLanggananFoto,
  simpanMetadataFoto,
  hapusLunakFoto,
} from "./state.js";
import {
  renderPratinjauUnggah,
  bersihkanFormUnggahFoto,
  setelSedangUnggahFoto,
} from "./view.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { kompresFoto } from "./kompresi.js";
import { formatUkuranBerkas } from "../dokumen/format.js";
import { mintaBukaRahasia } from "../rahasia/index.js";

let sudahDipasang = false;
let sedangUnggah = false;
let modalTerbuka = false;
let kegiatanIdSaatIni = "";
let fokusSebelumModal = null;

// Pratinjau foto di dalam aplikasi (v2.13.0)
let pratinjauModalTerbuka = false;
let fokusSebelumPratinjau = null;
let daftarPratinjau = [];
let indeksPratinjau = 0;

function setPesanGalatModal(pesan) {
  const box = document.getElementById("foto-upload-alert");
  const txt = document.getElementById("foto-upload-alert-text");
  if (!box || !txt) return;
  const bersih = String(pesan || "").trim();
  if (!bersih) {
    txt.textContent = "";
    box.hidden = true;
    return;
  }
  txt.textContent = bersih;
  box.hidden = false;
}

/** Membuka modal unggah untuk satu kegiatan tertentu (dipanggil dari kartu). */
export function bukaModalUnggahFoto(kegiatanId, tanggalAwal = "") {
  const id = String(kegiatanId || "").trim();
  const kegiatan = getDaftarKegiatan().find((k) => k.id === id);
  if (!id || !kegiatan) {
    tampilkanToast("Kegiatan tidak ditemukan.", "galat");
    return;
  }
  if (!navigator.onLine) {
    tampilkanToast("Tidak ada koneksi internet. Unggah foto memerlukan sambungan aktif.", "galat");
    return;
  }
  const modal = document.getElementById("foto-upload-modal");
  if (!modal) return;

  fokusSebelumModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  kegiatanIdSaatIni = id;

  const judulEl = document.getElementById("foto-upload-kegiatan-judul");
  if (judulEl) judulEl.textContent = kegiatan.judul || "(Tanpa judul)";

  // Pilihan hari hanya muncul untuk kegiatan berturutan. Nilainya dibaca saat
  // submit, bukan sekarang: pembacaan sebelum modal tampil akan ditolak karena
  // select masih berada di dalam elemen [hidden], sehingga foto jatuh ke hari
  // pertama. Dokumen memakai pola yang sama (baca saat submit).
  perbaruiPilihanHariLampiran({
    idSelect: "foto-upload-hari",
    idWrap: "foto-upload-hari-wrap",
    kegiatanId: id,
    daftarKegiatan: getDaftarKegiatan(),
    tanggalTerpilih: tanggalAwal
  });

  bersihkanFormUnggahFoto();
  setPesanGalatModal("");
  setelSedangUnggahFoto(false);

  modalTerbuka = true;
  modal.hidden = false;
  requestAnimationFrame(() => {
    document.getElementById("foto-upload-file")?.focus();
  });
}

function tutupModalUnggahFoto(kembalikanFokus = true) {
  const modal = document.getElementById("foto-upload-modal");
  if (!modal || !modalTerbuka) return;
  modalTerbuka = false;
  modal.hidden = true;
  kegiatanIdSaatIni = "";
  bersihkanFormUnggahFoto();
  setPesanGalatModal("");
  if (kembalikanFokus && fokusSebelumModal && document.contains(fokusSebelumModal)) {
    fokusSebelumModal.focus();
  }
  fokusSebelumModal = null;
}

async function unggahBerkasTerpilih(kegiatanId, berkas, tanggalLampiran = "", rahasia = false) {
  const daftar = Array.from(berkas || []);
  if (!daftar.length) {
    setPesanGalatModal("Pilih satu atau lebih berkas foto terlebih dahulu.");
    return;
  }

  // Samakan dengan dokumen: tanggal pilihan dinormalkan terhadap rentang
  // kegiatan. Nilai di luar rentang menjadi "", yang berarti hari pertama.
  const kegiatanTujuan = getDaftarKegiatan().find((k) => k.id === kegiatanId) || null;
  const tanggalTersimpan = normalkanTanggalLampiran(tanggalLampiran, kegiatanTujuan);

  const nonFoto = daftar.filter((f) => !String(f.type || "").startsWith("image/"));
  if (nonFoto.length) {
    setPesanGalatModal(`Berkas berikut bukan gambar: ${nonFoto.map((f) => f.name).join(", ")}.`);
    return;
  }

  const terlaluBesar = daftar.filter((f) => f.size > MAKS_UKURAN_BERKAS_MB * 1024 * 1024);
  if (terlaluBesar.length) {
    setPesanGalatModal(`Ukuran maksimum ${MAKS_UKURAN_BERKAS_MB} MB per berkas. Terlalu besar: ${terlaluBesar.map((f) => f.name).join(", ")}.`);
    return;
  }

  sedangUnggah = true;
  setelSedangUnggahFoto(true);

  let folderId = "";
  try {
    folderId = await pastikanFolderFotoDrive();
  } catch (err) {
    sedangUnggah = false;
    setelSedangUnggahFoto(false);
    setPesanGalatModal(formatPesanGalatDrive(err));
    return;
  }

  let berhasil = 0;
  let gagal = 0;
  let ukuranAsalTotal = 0;
  let ukuranHasilTotal = 0;
  for (const file of daftar) {
    try {
      // Foto kamera ponsel biasanya jauh lebih besar dari yang dibutuhkan.
      // Kompresi dijalankan sebelum unggah; bila tidak menguntungkan, berkas
      // asli dipakai apa adanya (lihat kompresi.js).
      const kompresi = await kompresFoto(file);
      const berkasUnggah = kompresi.file;
      if (kompresi.dikompresi) {
        ukuranAsalTotal += kompresi.ukuranAsal;
        ukuranHasilTotal += kompresi.ukuranHasil;
      }

      const unggahan = unggahBerkasKeDrive({ file: berkasUnggah, folderId, namaSimpanDrive: berkasUnggah.name });
      const hasil = await unggahan.promise;
      await simpanMetadataFoto({
        kegiatanId,
        tanggal: tanggalTersimpan,
        rahasia: rahasia === true,
        driveFileId: hasil.id,
        namaFile: hasil.name || berkasUnggah.name,
        tautan: hasil.webViewLink || "",
        thumbnailLink: hasil.thumbnailLink || "",
        mimeType: hasil.mimeType || berkasUnggah.type || "",
        ukuran: Number(hasil.size) || berkasUnggah.size || 0,
      });
      berhasil += 1;
    } catch (err) {
      gagal += 1;
      setPesanGalatModal(`Gagal mengunggah "${file.name}": ${formatPesanGalatDrive(err)}`);
    }
  }

  sedangUnggah = false;
  setelSedangUnggahFoto(false);

  if (berhasil) {
    const labelHari = labelTanggalLampiran(tanggalTersimpan);
    const infoHari = labelHari ? ` pada ${labelHari}` : "";
    const infoKompresi =
      ukuranAsalTotal > ukuranHasilTotal
        ? ` Ukuran diperkecil dari ${formatUkuranBerkas(ukuranAsalTotal)} menjadi ${formatUkuranBerkas(ukuranHasilTotal)}.`
        : "";
    tampilkanToast(
      `${berhasil} foto berhasil diunggah${infoHari}${gagal ? `, ${gagal} gagal` : ""}.${infoKompresi}`,
      gagal ? "info" : "sukses"
    );
    if (!gagal) tutupModalUnggahFoto();
  } else if (!gagal) {
    setPesanGalatModal("Tidak ada berkas yang diunggah.");
  }
}

async function hapusFoto(id) {
  const target = getDaftarFoto().find((f) => f.id === id);
  if (!target) return;
  if (!confirm(`Pindahkan foto "${target.namaFile}" ke Tempat Sampah? Berkas aslinya tetap tersimpan di Google Drive dan dapat dipulihkan dalam 30 hari.`)) return;

  try {
    // Hapus lunak: hanya metadata yang ditandai, Drive tidak disentuh sama sekali,
    // sehingga berhasil juga saat luring. Berkas dipindahkan ke Sampah Drive saat
    // foto dihapus permanen dari Tempat Sampah.
    await hapusLunakFoto(id);
    tampilkanToast("Foto dipindahkan ke Tempat Sampah.", "success");
  } catch (err) {
    tampilkanToast(`Gagal memindahkan foto: ${formatPesanGalatFirestore(err)}`, "danger");
  }
}

/**
 * Memuat thumbnail setiap foto pada cakupan dokumen melalui Drive API
 * (token OAuth) dan mengganti atribut src. Hasil di-cache di driveService
 * sehingga render ulang tidak memicu unduhan berulang.
 */
export function muatThumbnailDalam(root = document) {
  const cakupan = root instanceof Element ? root : document;
  cakupan.querySelectorAll("img[data-thumb-drive]").forEach((img) => {
    if (!(img instanceof HTMLImageElement)) return;
    if (img.src) return;
    const fileId = img.getAttribute("data-thumb-drive");
    if (!fileId) return;
    ambilThumbnailFotoDrive(fileId)
      .then((urlLokal) => {
        if (document.contains(img)) img.src = urlLokal;
      })
      .catch(() => {
        // Sembunyikan elemen gambar (hindari ikon rusak); foto tetap dapat
        // dibuka lewat tautan Drive.
        img.style.display = "none";
        const wadah = img.parentElement;
        if (wadah) wadah.classList.add("foto-kartu-gagal");
      });
  });
}

/** Render ulang daftar kegiatan setelah data foto berubah. */
function renderUlangKegiatan() {
  renderDaftarKegiatan();
  muatThumbnailDalam(document);
}

// --- Pratinjau foto di dalam aplikasi (v2.13.0) -------------------------------

/**
 * Menyusun daftar foto yang dapat dipratinjau dari satu blok foto kartu.
 * Urutan mengikuti DOM (bukan urutan data) agar panah pratinjau sama dengan
 * urutan thumbnail yang terlihat, termasuk saat kartu Jadwal hanya menampilkan
 * lampiran satu hari. Foto rahasia yang masih terkunci tidak ikut karena tidak
 * memiliki tombol pratinjau.
 */
function susunDaftarPratinjau(tombol) {
  const blok = tombol.closest(".kegiatan-foto") || tombol.closest(".foto-kartu")?.parentElement;
  const semua = getDaftarFoto();
  const idFoto = blok
    ? Array.from(blok.querySelectorAll('[data-action="pratinjau-foto"]'))
        .map((el) => el.getAttribute("data-id-foto") || "")
        .filter(Boolean)
    : [];
  const hasil = idFoto
    .map((id) => semua.find((f) => f.id === id))
    .filter((f) => f && f.driveFileId);
  if (hasil.length) return hasil;
  // Cadangan bila blok tidak ditemukan: tampilkan foto yang diklik saja.
  const tunggal = semua.find((f) => f.id === tombol.getAttribute("data-id-foto"));
  return tunggal && tunggal.driveFileId ? [tunggal] : [];
}

function tautanFotoAman(f) {
  if (f.tautan && /^https?:\/\//i.test(f.tautan)) return f.tautan;
  return `https://drive.google.com/file/d/${encodeURIComponent(f.driveFileId)}/view`;
}

/** Menampilkan satu foto pada indeks tertentu beserta keadaan tombol panah. */
function tampilkanFotoPratinjau(indeks) {
  const frame = document.getElementById("foto-preview-frame");
  const judulEl = document.getElementById("foto-preview-title");
  const hitungEl = document.getElementById("foto-preview-hitung");
  const tautanEl = document.getElementById("foto-preview-open");
  const tombolSebelumnya = document.getElementById("foto-preview-prev-btn");
  const tombolBerikutnya = document.getElementById("foto-preview-next-btn");
  if (!(frame instanceof HTMLIFrameElement)) return;
  if (!daftarPratinjau.length) return;

  const jumlah = daftarPratinjau.length;
  indeksPratinjau = Math.min(Math.max(Number(indeks) || 0, 0), jumlah - 1);
  const foto = daftarPratinjau[indeksPratinjau];
  const nama = foto.namaFile || "Foto";

  if (judulEl) judulEl.textContent = nama;
  if (hitungEl) hitungEl.textContent = `${indeksPratinjau + 1} dari ${jumlah}`;
  if (tautanEl instanceof HTMLAnchorElement) tautanEl.href = tautanFotoAman(foto);
  frame.src = `https://drive.google.com/file/d/${encodeURIComponent(foto.driveFileId)}/preview`;

  if (tombolSebelumnya instanceof HTMLButtonElement) tombolSebelumnya.disabled = indeksPratinjau === 0;
  if (tombolBerikutnya instanceof HTMLButtonElement) tombolBerikutnya.disabled = indeksPratinjau === jumlah - 1;
}

/**
 * Membuka modal pratinjau foto memakai halaman `drive.google.com/file/d/<id>/preview`,
 * pola yang sama dengan pratinjau dokumen (v1.8.77). Panah pratinjau berpindah di
 * antara foto yang terlihat pada blok foto yang sama.
 * @param {string} fotoId id foto Firestore
 * @param {Element} [tombol] elemen yang diklik, dipakai menyusun daftar panah
 */
export function bukaPratinjauFoto(fotoId, tombol = null) {
  const modal = document.getElementById("foto-preview-modal");
  if (!modal) return;

  const foto = getDaftarFoto().find((f) => f.id === fotoId);
  if (!foto) return;
  if (!foto.driveFileId) {
    tampilkanToast(
      "Foto ini tidak memiliki berkas di Google Drive sehingga tidak dapat dipratinjau.",
      "warning"
    );
    return;
  }

  daftarPratinjau = tombol instanceof Element ? susunDaftarPratinjau(tombol) : [foto];
  if (!daftarPratinjau.length) daftarPratinjau = [foto];
  const posisi = daftarPratinjau.findIndex((f) => f.id === foto.id);

  fokusSebelumPratinjau =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  pratinjauModalTerbuka = true;
  modal.hidden = false;
  tampilkanFotoPratinjau(posisi >= 0 ? posisi : 0);
  requestAnimationFrame(() => {
    document.getElementById("foto-preview-close-btn")?.focus();
  });
}

/**
 * Menutup pratinjau dan mengosongkan iframe agar foto berhenti dimuat.
 * @param {boolean} [kembalikanFokus=true]
 */
export function tutupPratinjauFoto(kembalikanFokus = true) {
  const modal = document.getElementById("foto-preview-modal");
  const frame = document.getElementById("foto-preview-frame");
  if (!modal || !pratinjauModalTerbuka) return;

  pratinjauModalTerbuka = false;
  modal.hidden = true;
  if (frame instanceof HTMLIFrameElement) frame.src = "about:blank";
  daftarPratinjau = [];
  indeksPratinjau = 0;
  if (kembalikanFokus && fokusSebelumPratinjau && document.contains(fokusSebelumPratinjau)) {
    fokusSebelumPratinjau.focus();
  }
  fokusSebelumPratinjau = null;
}

function pasangEventPratinjauFoto() {
  document
    .getElementById("foto-preview-close-btn")
    ?.addEventListener("click", () => tutupPratinjauFoto());
  document
    .getElementById("foto-preview-done-btn")
    ?.addEventListener("click", () => tutupPratinjauFoto());
  document
    .getElementById("foto-preview-prev-btn")
    ?.addEventListener("click", () => tampilkanFotoPratinjau(indeksPratinjau - 1));
  document
    .getElementById("foto-preview-next-btn")
    ?.addEventListener("click", () => tampilkanFotoPratinjau(indeksPratinjau + 1));
  document.getElementById("foto-preview-modal")?.addEventListener("click", (evt) => {
    if (evt.target === evt.currentTarget) tutupPratinjauFoto();
  });
  document.addEventListener("keydown", (evt) => {
    if (!pratinjauModalTerbuka) return;
    if (evt.key === "Escape") {
      evt.preventDefault();
      tutupPratinjauFoto();
    } else if (evt.key === "ArrowLeft") {
      evt.preventDefault();
      tampilkanFotoPratinjau(indeksPratinjau - 1);
    } else if (evt.key === "ArrowRight") {
      evt.preventDefault();
      tampilkanFotoPratinjau(indeksPratinjau + 1);
    }
  });
}

/** Memasang antarmuka modul foto (dipanggil sekali saat boot). */
export function initFoto() {
  if (sudahDipasang) return;
  sudahDipasang = true;

  // --- Tombol unggah foto pada kartu kegiatan (delegasi dokumen) ---
  document.addEventListener("click", async (evt) => {
    const target = evt.target instanceof Element ? evt.target : null;
    if (!target) return;

    const tombolUnggah = target.closest('[data-action="unggah-foto"]');
    if (tombolUnggah) {
      evt.preventDefault();
      bukaModalUnggahFoto(
        tombolUnggah.getAttribute("data-id"),
        tombolUnggah.getAttribute("data-tanggal") || ""
      );
      return;
    }

    const tombolBukaRahasia = target.closest('[data-action="buka-rahasia-foto"]');
    if (tombolBukaRahasia) {
      evt.preventDefault();
      // Saat berhasil dibuka, onPerubahanRahasiaSesi (inti rahasia) sudah memicu
      // render ulang kartu kegiatan (termasuk blok foto) lewat main.js.
      await mintaBukaRahasia();
      return;
    }

    const tombolPratinjau = target.closest('[data-action="pratinjau-foto"]');
    if (tombolPratinjau) {
      evt.preventDefault();
      bukaPratinjauFoto(tombolPratinjau.getAttribute("data-id-foto"), tombolPratinjau);
      return;
    }

    const tombolHapus = target.closest(".tombol-hapus-foto");
    if (tombolHapus) {
      evt.preventDefault();
      hapusFoto(tombolHapus.getAttribute("data-id-foto"));
    }
  });

  // --- Modal unggah ---
  const inputBerkas = document.getElementById("foto-upload-file");
  const form = document.getElementById("foto-upload-form");
  form?.addEventListener("submit", (evt) => {
    evt.preventDefault();
    if (sedangUnggah) return;
    if (!kegiatanIdSaatIni) {
      setPesanGalatModal("Kegiatan tujuan tidak valid. Tutup modal lalu coba lagi dari kartu kegiatan.");
      return;
    }
    // Dibaca saat submit agar pilihan hari yang sudah tampil ikut terbaca
    // (lihat catatan pada bukaModalUnggahFoto).
    unggahBerkasTerpilih(
      kegiatanIdSaatIni,
      inputBerkas?.files,
      ambilTanggalLampiranTerpilih("foto-upload-hari"),
      Boolean(document.getElementById("foto-upload-rahasia")?.checked)
    );
  });

  inputBerkas?.addEventListener("change", () => {
    const info = document.getElementById("foto-upload-file-info");
    const jumlah = inputBerkas?.files?.length || 0;
    if (info) {
      info.textContent = jumlah
        ? `${jumlah} berkas dipilih.`
        : "Pilih satu atau lebih foto dari perangkat Anda.";
    }
    renderPratinjauUnggah(inputBerkas?.files);
  });

  // --- Kamera langsung (v1.8.77) ---
  // Input terpisah dengan capture="environment" agar di ponsel kamera belakang
  // terbuka langsung, sementara input di atas tetap dapat memilih dari galeri.
  const inputKamera = document.getElementById("foto-capture-file");
  const tombolKamera = document.getElementById("foto-capture-btn");
  tombolKamera?.addEventListener("click", () => {
    if (sedangUnggah) return;
    if (!kegiatanIdSaatIni) {
      setPesanGalatModal("Kegiatan tujuan tidak valid. Tutup modal lalu coba lagi dari kartu kegiatan.");
      return;
    }
    if (inputKamera instanceof HTMLInputElement) inputKamera.click();
  });

  inputKamera?.addEventListener("change", () => {
    if (!(inputKamera instanceof HTMLInputElement)) return;
    const berkas = inputKamera.files && inputKamera.files[0];
    // Nilai dikosongkan agar foto berikutnya dengan nama sama tetap terdeteksi.
    inputKamera.value = "";
    if (!berkas || sedangUnggah) return;
    if (!kegiatanIdSaatIni) {
      setPesanGalatModal("Kegiatan tujuan tidak valid. Tutup modal lalu coba lagi dari kartu kegiatan.");
      return;
    }
    unggahBerkasTerpilih(
      kegiatanIdSaatIni,
      [berkas],
      ambilTanggalLampiranTerpilih("foto-upload-hari"),
      Boolean(document.getElementById("foto-upload-rahasia")?.checked)
    );
  });

  document.getElementById("foto-upload-close-btn")?.addEventListener("click", () => tutupModalUnggahFoto());
  document.getElementById("foto-upload-cancel-btn")?.addEventListener("click", () => tutupModalUnggahFoto());
  document.getElementById("foto-upload-modal")?.addEventListener("click", (evt) => {
    if (evt.target === evt.currentTarget) tutupModalUnggahFoto();
  });

  // --- Pratinjau foto dalam aplikasi (v2.13.0) ---
  pasangEventPratinjauFoto();

  // --- Pemuatan thumbnail saat kartu kegiatan dirender ulang ---
  const daftarEl = document.getElementById("kegiatan-list-region");
  if (daftarEl && typeof MutationObserver !== "undefined") {
    const pengamat = new MutationObserver(() => muatThumbnailDalam(daftarEl));
    pengamat.observe(daftarEl, { childList: true, subtree: true });
  }

  // --- Penanganan gambar gagal dimuat (capture agar error img tertangkap) ---
  document.addEventListener(
    "error",
    (evt) => {
      const img = evt.target;
      if (!(img instanceof HTMLImageElement)) return;
      if (!img.hasAttribute("data-thumb-drive")) return;
      img.style.display = "none";
      const wadah = img.parentElement;
      if (wadah) wadah.classList.add("foto-kartu-gagal");
    },
    true
  );

  onPerubahanFoto(() => renderUlangKegiatan());
  renderUlangKegiatan();
}

/**
 * Memulai langganan realtime Firestore foto (dipanggil setelah login).
 * @returns {() => void} fungsi untuk melepas langganan
 */
export function subscribeFoto() {
  return langgananFoto({
    onGalat: (pesan) => tampilkanToast(`Gagal memuat foto: ${pesan}`, "galat"),
  });
}

/** Melepas langganan foto saat pengguna keluar. */
export function lepasFoto() {
  tutupPratinjauFoto(false);
  lepasLanggananFoto();
}
