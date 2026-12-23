/**
 * Pengendali (Controller) Modul Pengaturan (Tahap 3b: dipisah dari pengaturan.js)
 * Menangani aksi pengguna: masuk ulang Drive, sinkron folder, cek pembaruan,
 * ekspor JSON, migrasi dihapusAt, impor JSON, serta form hari libur.
 *
 * Aturan: logika tampilan di view.js, data di state.js.
 */
import {
  KUNCI_STORAGE_CADANGAN_TERAKHIR,
  KUNCI_STORAGE_CADANGAN_TUNDA,
  KOLEKSI,
  DOK_PENGATURAN,
  BATAS_OPERASI_BATCH,
  KOLEKSI_HAPUS_LUNAK,
} from "../../config/constants.js";
import {
  ambilDaftar,
  ambilSatu,
  hitungItem,
  jalankanBatch,
  simpanItem,
} from "../../services/firestoreRepository.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import {
  loginWithGoogle,
  isDriveTokenExpired,
  formatPesanGalatAuth,
} from "../../services/authService.js";
import {
  formatPesanGalatDrive,
  ambilKapasitasDrive,
  pastikanFolderCadanganDrive,
  unggahTeksKeDrive,
  daftarCadanganDrive,
  unduhTeksBerkasDrive,
  pangkasCadanganLamaDrive,
} from "../../services/driveService.js";
import {
  ambilPemakaianLokal,
  langgananPemakaianLokal,
} from "../../services/pemakaianLokalFirestore.js";
import { periksaKesehatanData, lepasKaitanKegiatan } from "./pemeriksa-kesehatan.js";
import { hariIni, parseTanggal } from "../../util-tanggal.js";
import { tampilkanToast } from "../../shared/toast.js";
import { periksaPembaruan } from "../../pwa.js";
import { normalisasiWarnaKategori, urutkanDaftarKategori } from "../kategori/index.js";
import {
  DAFTAR_STATUS_KEGIATAN,
  manajerKategoriKegiatan,
  getDaftarKegiatan,
  onPerubahanKegiatan,
  ambilSemuaKegiatanSekaliPakai,
  statusOtomatisAktif,
  setelStatusOtomatis,
} from "../../modules/kegiatan/index.js";
import {
  manajerKategoriDokumen,
  getDaftarDokumen,
  onPerubahanDokumen,
  sinkronkanSatuFolderKategoriDokumen,
  ambilSemuaDokumenSekaliPakai,
} from "../../modules/dokumen/index.js";
import {
  JENIS_CATATAN_GDOC,
  JENIS_CATATAN_SINGKAT,
  getDaftarCatatan,
  onPerubahanCatatan,
  ambilSemuaCatatanSekaliPakai,
} from "../../modules/catatan/index.js";
import { getDaftarLaporan } from "../../modules/laporan/index.js";
import { getDaftarLokasi } from "../../modules/lokasi/index.js";
import { getDaftarProyek } from "../../modules/proyek/index.js";
import { setelKosmosLatar } from "../../tema.js";
import {
  getPengaturanBrankasCadangan,
  getDaftarEntriTerenkripsi,
} from "../../modules/brankas/index.js";
import { ambilKonfigurasiAktif } from "../../hari-libur.js";
import { escapeHtml } from "../../util-html.js";
import {
  statusCadangan,
  beritahuPerubahanCadangan,
  onPerubahanCadangan,
  onPerubahanHariLibur,
  simpanPengaturanHariLibur,
  simpanIntervalCadangan,
  ambilKonfigurasiHariLiburUntukCadangan,
  KOLEKSI_CADANGAN,
} from "./state.js";
import {
  setUmpanBalikPengaturan,
  setStatusCekPembaruan,
  segarkanTampilanPengaturan,
  pastikanKerangkaHalamanPengaturan,
  terapkanTabPengaturan,
  perbaruiInfoVersiSwDiDom,
  bacaVersiDariSwJs,
  tampilkanKapasitasDrive,
  tampilkanPemakaianLokal,
  setStatusKesehatan,
  setTombolPeriksaKesehatan,
  tampilkanHasilKesehatan,
  resetHasilKesehatan,
  renderDaftarHariLiburPengaturan,
  setTahunLiburAktif,
  tahunLiburAktif,
  setTombolEkspor,
  setStatusMigrasi,
  setProgresSinkronFolder,
  setProgresImpor,
  tampilkanPratinjauImpor,
  tampilkanRingkasanImpor,
  sembunyikanRingkasanImpor,
  setTombolCadanganDrive,
  setStatusCadanganDrive,
  tampilkanDaftarCadanganDrive,
} from "./view.js";

// ============================================================================
// Status internal controller
// ============================================================================

let antarmukaSudahDiikat = false;
let sedangSinkronFolder = false;
let sedangMengekspor = false;
let sedangMengimpor = false;
let dataSiapImpor = null;
let namaBerkasImpor = "";
let sedangMemuatKapasitasDrive = false;
let kapasitasDriveSudahDimuat = false;
let langgananPemakaianLokalTerpasang = false;
// Pemeriksa kesehatan data (v1.8.79)
let sedangMemeriksaKesehatan = false;
let sedangMemperbaikiKesehatan = false;
let hasilKesehatanTerakhir = null;
// Naik setiap pemeriksaan baru atau saat keluar; mencegah hasil lama menimpa UI baru.
let generasiKesehatan = 0;
// Cadangan ke Google Drive (v1.8.76)
let sedangMencadangkanDrive = false;
let sedangMemuatDaftarCadanganDrive = false;
let sedangMemulihkanCadanganDrive = false;
let daftarCadanganDriveTerakhir = null;

// ============================================================================
// Aksi: kapasitas Google Drive
// ============================================================================

/** Membaca kapasitas Drive (about.get) dan menampilkannya di kartu Kapasitas Layanan. */
async function perbaruiKapasitasDrive(opsi = {}) {
  if (sedangMemuatKapasitasDrive) return;
  if (!navigator.onLine) {
    tampilkanKapasitasDrive(null, "Perangkat sedang luring. Kapasitas Drive memerlukan sambungan internet.");
    return;
  }

  sedangMemuatKapasitasDrive = true;
  const btn = document.getElementById("btn-settings-refresh-capacity");
  if (btn instanceof HTMLButtonElement) btn.disabled = true;

  try {
    const kapasitas = await ambilKapasitasDrive();
    tampilkanKapasitasDrive(kapasitas);
    kapasitasDriveSudahDimuat = true;
  } catch (err) {
    const pesan = err && (err.isTokenExpired || err.isUnauthorized)
      ? "Izin Google Drive belum aktif. Klik “Masuk ulang” di kartu Status Akun."
      : formatPesanGalatDrive(err);
    tampilkanKapasitasDrive(null, pesan);
    if (opsi.tampilkanToast) tampilkanToast(`Gagal membaca kapasitas Drive: ${pesan}`, "warning");
  } finally {
    sedangMemuatKapasitasDrive = false;
    if (btn instanceof HTMLButtonElement) btn.disabled = false;
  }
}

/**
 * Memuat kapasitas Drive bila belum berhasil dimuat (dipanggil saat halaman Pengaturan dibuka).
 * @param {{ paksa?: boolean, tampilkanToast?: boolean }} [opsi]
 */
export function muatKapasitasDriveSekali(opsi = {}) {
  if (kapasitasDriveSudahDimuat && !opsi.paksa) return;
  return perbaruiKapasitasDrive({ tampilkanToast: Boolean(opsi.tampilkanToast) });
}

// ============================================================================
// Perkiraan pemakaian lokal & kesehatan data (v1.8.79)
// ============================================================================

/** Menampilkan penghitung lokal dan memasang pendengar sekali per sesi halaman. */
function pasangLanggananPemakaianLokal() {
  tampilkanPemakaianLokal(ambilPemakaianLokal());
  if (langgananPemakaianLokalTerpasang) return;
  langgananPemakaianLokal((data) => tampilkanPemakaianLokal(data));
  langgananPemakaianLokalTerpasang = true;
}

/** Menjalankan pemeriksaan kesehatan data dan menampilkan hasilnya. */
async function jalankanPemeriksaanKesehatan() {
  if (sedangMemeriksaKesehatan || sedangMemperbaikiKesehatan) return;
  // Tombol pemeriksaan berada di dalam <summary>; buka kartu agar status dan
  // hasil pemeriksaan langsung terlihat setelah tombol ditekan.
  const kartuKesehatan = document
    .getElementById("btn-settings-health-check")
    ?.closest("details");
  if (kartuKesehatan) kartuKesehatan.open = true;
  // Buang hasil lama agar daftar temuan yang tampil selalu berasal dari
  // pemeriksaan terakhir, termasuk bila pemeriksaan baru gagal.
  hasilKesehatanTerakhir = null;
  resetHasilKesehatan();
  const generasi = ++generasiKesehatan;
  sedangMemeriksaKesehatan = true;
  setTombolPeriksaKesehatan(true);
  setStatusKesehatan("Memeriksa data yang sudah dimuat...", "info");

  try {
    const hasil = await periksaKesehatanData();
    if (generasi !== generasiKesehatan) return;
    hasilKesehatanTerakhir = hasil;
    tampilkanHasilKesehatan(hasil);
    if (hasil.findings.length === 0) {
      setStatusKesehatan("Pemeriksaan selesai: tidak ditemukan masalah.", "success");
    } else {
      setStatusKesehatan(
        `Pemeriksaan selesai: ${hasil.findings.length} temuan. Tinjau daftar di bawah.`,
        "danger"
      );
    }
  } catch (err) {
    if (generasi !== generasiKesehatan) return;
    hasilKesehatanTerakhir = null;
    setStatusKesehatan(formatPesanGalatFirestore(err), "danger");
    tampilkanToast("Gagal memeriksa kesehatan data.", "warning");
  } finally {
    if (generasi === generasiKesehatan) {
      sedangMemeriksaKesehatan = false;
      setTombolPeriksaKesehatan(false);
    }
  }
}

/** Melepas satu kaitan kegiatan yatim setelah konfirmasi pengguna. */
async function perbaikiTemuanKesehatan(idTemuan) {
  if (sedangMemeriksaKesehatan || sedangMemperbaikiKesehatan) return;
  const temuan = hasilKesehatanTerakhir?.findings?.find((item) => item.id === idTemuan);
  if (!temuan) return;
  if (
    !confirm(
      "Lepas kaitan kegiatan dari data ini? Data tidak dihapus; hanya kolom kegiatan yang dikosongkan."
    )
  ) {
    return;
  }

  const generasi = generasiKesehatan;
  sedangMemperbaikiKesehatan = true;
  setTombolPeriksaKesehatan(true);
  setStatusKesehatan("Melepas kaitan kegiatan...", "info");
  try {
    await lepasKaitanKegiatan(temuan);
    if (generasi !== generasiKesehatan) return;
    const findings = (hasilKesehatanTerakhir.findings || []).filter(
      (item) => item.id !== idTemuan
    );
    hasilKesehatanTerakhir = { ...hasilKesehatanTerakhir, findings };
    tampilkanHasilKesehatan(hasilKesehatanTerakhir);
    setStatusKesehatan(
      "Kaitan kegiatan berhasil dilepas. Tekan Periksa Data untuk memeriksa ulang.",
      "success"
    );
    tampilkanToast("Kaitan kegiatan berhasil dilepas.", "success");
  } catch (err) {
    if (generasi !== generasiKesehatan) return;
    setStatusKesehatan(formatPesanGalatFirestore(err), "danger");
    tampilkanToast("Gagal melepas kaitan kegiatan.", "warning");
  } finally {
    if (generasi === generasiKesehatan) {
      sedangMemperbaikiKesehatan = false;
      setTombolPeriksaKesehatan(false);
    }
  }
}

// ============================================================================
// Aksi: masuk ulang Drive
// ============================================================================

async function tanganiMasukUlangDrivePengaturan() {
  if (!navigator.onLine) {
    const pesanOffline = "Perangkat sedang luring. Sambungkan ke internet terlebih dahulu untuk memperbarui izin Google Drive.";
    setUmpanBalikPengaturan(pesanOffline, "warning");
    tampilkanToast(pesanOffline, "warning");
    return;
  }

  const btn = document.getElementById("btn-settings-relogin-drive");
  if (!(btn instanceof HTMLButtonElement)) return;

  btn.disabled = true;
  btn.setAttribute("data-busy", "true");
  const span = btn.querySelector("span");
  const teksAsli = span ? span.textContent : "Masuk ulang untuk memperbarui izin Drive";
  if (span) span.textContent = "Menghubungkan ke Google...";
  setUmpanBalikPengaturan("");

  try {
    await loginWithGoogle();
    const banner = document.getElementById("token-expired-banner");
    if (banner) banner.hidden = !isDriveTokenExpired();
    segarkanTampilanPengaturan();
    tampilkanToast("Izin akses Google Drive berhasil diperbarui.", "success");
  } catch (err) {
    const pesan = formatPesanGalatAuth(err);
    setUmpanBalikPengaturan(`Gagal memperbarui izin Google Drive: ${pesan}`, "danger");
  } finally {
    btn.removeAttribute("data-busy");
    if (span) span.textContent = teksAsli;
    segarkanTampilanPengaturan();
  }
}

// ============================================================================
// Aksi: sinkronkan semua folder kategori dokumen
// ============================================================================

async function tanganiSinkronkanSemuaFolder() {
  if (sedangSinkronFolder) return;
  if (!navigator.onLine) {
    tampilkanToast("Tidak ada koneksi internet. Sinkronisasi folder memerlukan sambungan aktif.", "warning");
    return;
  }

  const daftarBelum = urutkanDaftarKategori(manajerKategoriDokumen.getDaftarKategori()).filter(
    (k) => !k.folderId || !k.folderSinkron
  );
  if (daftarBelum.length === 0) {
    tampilkanToast("Semua folder kategori dokumen sudah sinkron.", "info");
    return;
  }

  const btnSync = document.getElementById("btn-settings-sync-all-folders");

  sedangSinkronFolder = true;
  setUmpanBalikPengaturan("");
  if (btnSync instanceof HTMLButtonElement) btnSync.disabled = true;
  setProgresSinkronFolder(true);

  let sukses = 0;
  let gagal = 0;
  let galatTerakhir = "";

  try {
    for (let i = 0; i < daftarBelum.length; i += 1) {
      const kat = daftarBelum[i];
      const ke = i + 1;
      const pct = Math.round((ke / daftarBelum.length) * 100);
      setProgresSinkronFolder(true, {
        label: `Menyinkronkan "${kat.nama}" (${ke}/${daftarBelum.length})...`,
        pct,
      });

      try {
        await sinkronkanSatuFolderKategoriDokumen(kat.id);
        sukses += 1;
      } catch (err) {
        gagal += 1;
        galatTerakhir = formatPesanGalatDrive(err);
      }
    }

    if (gagal === 0) {
      const msg = `Berhasil menyinkronkan seluruh ${sukses} folder kategori dokumen di Google Drive.`;
      setUmpanBalikPengaturan(msg, "success");
      tampilkanToast(msg, "success");
    } else {
      const msg = `${sukses} folder berhasil disinkronkan, ${gagal} gagal (${galatTerakhir}).`;
      setUmpanBalikPengaturan(msg, "warning");
      tampilkanToast(msg, "warning");
    }
  } finally {
    sedangSinkronFolder = false;
    setProgresSinkronFolder(false);
    segarkanTampilanPengaturan();
  }
}

// ============================================================================
// Aksi: periksa pembaruan Service Worker
// ============================================================================

async function tanganiPeriksaPembaruanSw() {
  setUmpanBalikPengaturan("");

  if (!navigator.onLine) {
    setStatusCekPembaruan("Tidak dapat memeriksa saat offline");
    tampilkanToast("Tidak dapat memeriksa saat offline", "warning");
    return;
  }

  if (!("serviceWorker" in navigator)) {
    setStatusCekPembaruan("Peramban ini tidak mendukung Service Worker.");
    return;
  }

  const btn = document.getElementById("btn-settings-check-update");
  const spanBtn = btn ? btn.querySelector("span") : null;
  const labelAwal = spanBtn ? spanBtn.textContent : "Periksa pembaruan";

  if (btn instanceof HTMLButtonElement) {
    btn.disabled = true;
    btn.setAttribute("data-busy", "true");
  }
  if (spanBtn) spanBtn.textContent = "Memeriksa...";
  setStatusCekPembaruan("Memeriksa...");

  try {
    const reg = await periksaPembaruan();
    if (reg && reg.waiting && navigator.serviceWorker.controller) {
      setStatusCekPembaruan("Versi baru Agenda & Arsip tersedia.");
      return;
    }

    setStatusCekPembaruan("Aplikasi sudah versi terbaru");
    tampilkanToast("Aplikasi sudah versi terbaru", "success");
  } catch (_err) {
    if (!navigator.onLine) {
      setStatusCekPembaruan("Tidak dapat memeriksa saat offline");
      tampilkanToast("Tidak dapat memeriksa saat offline", "warning");
    } else {
      setStatusCekPembaruan("Gagal memeriksa pembaruan. Coba lagi beberapa saat.");
    }
  } finally {
    if (spanBtn) spanBtn.textContent = labelAwal;
    if (btn instanceof HTMLButtonElement) {
      btn.removeAttribute("data-busy");
      btn.disabled = false;
    }
    segarkanTampilanPengaturan();
  }
}

// ============================================================================
// C1. Ekspor JSON seluruh data (dengan namaKategori di samping kategoriId)
// ============================================================================

/**
 * Menyusun isi berkas cadangan JSON lengkap: payload, nama berkas, dan teks JSON.
 * Dipakai bersama oleh "Ekspor JSON" (unduh berkas) dan "Cadangkan ke Drive"
 * (v1.8.76) supaya kedua jalur selalu memuat koleksi yang sama persis.
 * @returns {Promise<{ namaBerkas: string, jsonStr: string }>}
 */
async function susunDataCadangan() {
  const kategoriKegiatan = urutkanDaftarKategori(manajerKategoriKegiatan.getDaftarKategori()).map((k) => ({
    id: k.id,
    nama: k.nama,
    warna: k.warna,
    urutan: k.urutan,
    createdAt: k.createdAt || "",
    updatedAt: k.updatedAt || ""
  }));

  const [semuaKegiatan, semuaDokumen, semuaCatatan] = await Promise.all([
    ambilSemuaKegiatanSekaliPakai(),
    ambilSemuaDokumenSekaliPakai(),
    ambilSemuaCatatanSekaliPakai()
  ]);

  const kegiatan = semuaKegiatan.map((item) => {
    const infoKat = manajerKategoriKegiatan.cariInfoKategori(item.kategoriId);
    return {
      id: item.id,
      judul: item.judul,
      catatan: item.catatan,
      tanggal: item.tanggal,
      tanggalSelesai: item.tanggalSelesai || "",
      waktuMulai: item.waktuMulai,
      waktuSelesai: item.waktuSelesai,
      lokasi: item.lokasi,
      kategoriId: item.kategoriId || "",
      proyekId: item.proyekId || "",
      namaKategori: infoKat.nama,
      status: item.status,
      createdAt: item.createdAt || "",
      updatedAt: item.updatedAt || ""
    };
  });

  // Proyek (v2.18.0): wadah kegiatan dengan timeline. Didaftarkan SEBELUM
  // kegiatan pada berkas agar pembaca manual melihat induknya lebih dulu;
  // urutan impor tidak memengaruhi hasil karena id selalu eksplisit.
  const proyek = getDaftarProyek().map((p) => ({
    id: p.id,
    judul: p.judul,
    catatan: p.catatan,
    tanggal: p.tanggal,
    tanggalSelesai: p.tanggalSelesai || "",
    status: p.status,
    createdAt: p.createdAt || "",
    updatedAt: p.updatedAt || ""
  }));

  const kategoriDokumen = urutkanDaftarKategori(manajerKategoriDokumen.getDaftarKategori()).map((k) => ({
    id: k.id,
    nama: k.nama,
    warna: k.warna,
    urutan: k.urutan,
    folderId: k.folderId || "",
    folderSinkron: Boolean(k.folderSinkron),
    createdAt: k.createdAt || "",
    updatedAt: k.updatedAt || ""
  }));

  const dokumen = semuaDokumen.map((d) => {
    const infoKat = manajerKategoriDokumen.cariInfoKategori(d.kategoriId);
    return {
      id: d.id,
      namaTampilan: d.namaTampilan,
      namaFile: d.namaFile,
      driveFileId: d.driveFileId,
      tautan: d.tautan,
      mimeType: d.mimeType,
      ukuran: d.ukuran,
      kategoriId: d.kategoriId || "",
      namaKategori: infoKat.nama,
      kegiatanId: d.kegiatanId || "",
      // Kaitan dokumen ke proyek (v2.19.0); kosong berarti tidak terkait proyek.
      proyekId: d.proyekId || "",
      tanggal: d.tanggal || "",
      catatan: d.catatan || "",
      tanggalUnggah: d.tanggalUnggah || "",
      // Bendera rahasia ikut diekspor (v2.19.0) agar pemulihan cadangan tidak
      // membuka dokumen yang sebelumnya disamarkan.
      rahasia: d.rahasia === true,
      createdAt: d.createdAt || "",
      updatedAt: d.updatedAt || ""
    };
  });

  const catatan = semuaCatatan.map((c) => {
    const entri = {
      id: c.id,
      jenis: c.jenis,
      judul: c.judul,
      isi: c.jenis === JENIS_CATATAN_SINGKAT ? c.isi : "",
      kategori: c.kategori || "",
      tag: Array.isArray(c.tag) ? c.tag : [],
      kegiatanId: c.kegiatanId || "",
      disematkan: Boolean(c.disematkan),
      tanggal: c.tanggal || "",
      createdAt: c.createdAt || "",
      updatedAt: c.updatedAt || ""
    };
    if (c.jenis === JENIS_CATATAN_GDOC) {
      entri.templat = c.templat || "kosong";
      entri.docId = c.docId || "";
      entri.tautan = c.tautan || "";
    }
    return entri;
  });

  const laporan = getDaftarLaporan().map((l) => ({
    id: l.id,
    nama: l.nama,
    jenis: l.jenis,
    jenisLabel: l.jenisLabel || "",
    tautan: l.tautan || "",
    sheetId: l.sheetId || "",
    rentangTanggal: l.rentangTanggal || "",
    tanggalDari: l.tanggalDari || "",
    tanggalSampai: l.tanggalSampai || "",
    jumlahBaris: Number.isFinite(Number(l.jumlahBaris)) ? Number(l.jumlahBaris) : 0,
    createdAt: l.createdAt || ""
  }));

  const lokasi = getDaftarLokasi().map((l) => ({
    id: l.id,
    nama: l.nama,
    isi: l.isi,
    urutan: Number.isFinite(Number(l.urutan)) ? Number(l.urutan) : 0,
    createdAt: l.createdAt || "",
    updatedAt: l.updatedAt || ""
  }));

  // Brankas kata sandi (v2.2.0): garam & verifikasi sandi utama + entri terenkripsi
  // apa adanya. Tidak ada sandi utama; isi tetap tidak terbaca tanpa sandi.
  const brankas = getPengaturanBrankasCadangan() || {};
  const kataSandi = getDaftarEntriTerenkripsi().map((e) => ({
    id: e.id,
    data: e.data,
    iv: e.iv,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    dihapusAt: e.dihapusAt
  }));
  const pengaturanBrankasCadangan = {
    garam: brankas.garam || "",
    verifikasi: brankas.verifikasi || ""
  };

  const tglBerkas = hariIni();
  const versi = await bacaVersiDariSwJs();
  const payload = {
    aplikasi: "Agenda & Arsip",
    versiFormat: 1,
    versiAplikasi: versi,
    tanggalEkspor: tglBerkas,
    dieksporPada: new Date().toISOString(),
    peringatan:
      "Berkas asli di Google Drive (dokumen terunggah, Google Docs, dan Google Sheets) tidak ikut diekspor dalam berkas ini; hanya metadata yang disimpan.",
    hariLibur: ambilKonfigurasiHariLiburUntukCadangan(),
    koleksi: {
      kegiatan,
      proyek,
      kategoriKegiatan,
      dokumen,
      kategoriDokumen,
      catatan,
      laporan,
      lokasi,
      kataSandi,
      pengaturanBrankas: pengaturanBrankasCadangan
    }
  };

  return {
    namaBerkas: `cadangan-agenda-arsip-${tglBerkas}.json`,
    jsonStr: JSON.stringify(payload, null, 2)
  };
}

/**
 * Mencatat waktu cadangan berhasil (localStorage + Firestore), lalu menyegarkan
 * tampilan. Dipakai oleh ekspor unduhan maupun cadangan ke Drive.
 * @param {string} sekarangIso
 */
async function catatWaktuCadanganBerhasil(sekarangIso) {
  try {
    localStorage.setItem(KUNCI_STORAGE_CADANGAN_TERAKHIR, sekarangIso);
    localStorage.removeItem(KUNCI_STORAGE_CADANGAN_TUNDA);
  } catch (_e) {}

  statusCadangan.terakhirEksporAt = sekarangIso;

  try {
    await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.CADANGAN, {
      terakhirEksporAt: sekarangIso,
      updatedAt: sekarangIso
    });
  } catch (_err) {
    // Offline: salinan lokal sudah tersimpan di localStorage
  }

  beritahuPerubahanCadangan();
  segarkanTampilanPengaturan();
}

export async function eksporSeluruhDataJson() {
  if (sedangMengekspor || sedangMencadangkanDrive) return;
  sedangMengekspor = true;
  setTombolEkspor(false);
  setUmpanBalikPengaturan("");

  try {
    const { namaBerkas, jsonStr } = await susunDataCadangan();
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
    const urlObj = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = urlObj;
    a.download = namaBerkas;
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(urlObj), 1500);

    await catatWaktuCadanganBerhasil(new Date().toISOString());

    tampilkanToast(`Cadangan "${namaBerkas}" berhasil diunduh.`, "success");
  } catch (err) {
    setUmpanBalikPengaturan(
      err instanceof Error ? err.message : "Gagal mengekspor data cadangan JSON.",
      "danger"
    );
  } finally {
    sedangMengekspor = false;
    setTombolEkspor(true);
  }
}

// ============================================================================
// C2. Cadangkan ke Google Drive & pulihkan dari Drive (v1.8.76)
// ============================================================================

/**
 * Mengunggah cadangan JSON ke folder "Agenda-Arsip/Cadangan" di Google Drive.
 * Memakai penyusun data yang sama dengan ekspor unduhan; berkas lama dipangkas
 * ke MAKS_BERKAS_CADANGAN_DRIVE (dipindah ke Sampah Drive, bukan hapus permanen).
 */
export async function cadangkanKeDrive() {
  if (sedangMencadangkanDrive || sedangMengekspor) return;

  if (!navigator.onLine) {
    setStatusCadanganDrive(
      "Tidak ada koneksi internet. Cadangan ke Google Drive memerlukan sambungan aktif.",
      "danger"
    );
    return;
  }

  sedangMencadangkanDrive = true;
  setTombolCadanganDrive(false);
  setUmpanBalikPengaturan("");
  setStatusCadanganDrive("Menyiapkan data cadangan...", "info");

  try {
    const { namaBerkas, jsonStr } = await susunDataCadangan();
    setStatusCadanganDrive("Mengunggah cadangan ke Google Drive...", "info");

    const folderId = await pastikanFolderCadanganDrive();
    const hasil = await unggahTeksKeDrive({ namaBerkas, isiTeks: jsonStr, folderId });

    let jumlahDipangkas = 0;
    try {
      jumlahDipangkas = await pangkasCadanganLamaDrive(folderId);
    } catch (_err) {
      // Pemangkasan hanya merapikan berkas lama; kegagalannya tidak membatalkan cadangan.
    }

    await catatWaktuCadanganBerhasil(new Date().toISOString());
    setStatusCadanganDrive("", "info");

    tampilkanToast(
      `Cadangan "${hasil.name}" berhasil diunggah ke Google Drive${
        jumlahDipangkas > 0 ? ` (${jumlahDipangkas} berkas lama dipindahkan ke Sampah Drive)` : ""
      }.`,
      "success"
    );

    daftarCadanganDriveTerakhir = null;
    muatDaftarCadanganDrive({ paksa: true }).catch(() => {});
  } catch (err) {
    setStatusCadanganDrive(formatPesanGalatDrive(err), "danger");
  } finally {
    sedangMencadangkanDrive = false;
    setTombolCadanganDrive(true);
  }
}

/**
 * Memuat daftar berkas cadangan JSON di folder Drive "Cadangan" ke DOM.
 * Hasil disimpan di memori agar membuka-menutup kartu tidak menembak API terus.
 * @param {{ paksa?: boolean }} [opsi]
 */
export async function muatDaftarCadanganDrive(opsi = {}) {
  if (sedangMemuatDaftarCadanganDrive) return;

  if (opsi.paksa !== true && Array.isArray(daftarCadanganDriveTerakhir)) {
    tampilkanDaftarCadanganDrive(daftarCadanganDriveTerakhir);
    return;
  }

  if (!navigator.onLine) {
    tampilkanDaftarCadanganDrive([], {
      pesan: "Tidak ada koneksi internet. Daftar cadangan di Google Drive tidak dapat dimuat."
    });
    return;
  }

  sedangMemuatDaftarCadanganDrive = true;
  tampilkanDaftarCadanganDrive([], { pesan: "Memuat daftar cadangan dari Google Drive..." });

  try {
    const folderId = await pastikanFolderCadanganDrive();
    const daftar = await daftarCadanganDrive(folderId);
    daftarCadanganDriveTerakhir = daftar;
    tampilkanDaftarCadanganDrive(daftar);
  } catch (err) {
    tampilkanDaftarCadanganDrive([], { pesan: formatPesanGalatDrive(err) });
  } finally {
    sedangMemuatDaftarCadanganDrive = false;
  }
}

/**
 * Mengunduh satu berkas cadangan dari Drive lalu menampilkannya pada panel
 * pratinjau impor yang sudah ada. TIDAK mengubah data sebelum pengguna
 * menekan tombol impor — jalur aman yang sama dengan impor dari berkas lokal.
 * @param {string} fileId
 * @param {string} [namaBerkas]
 */
export async function pulihkanCadanganDariDrive(fileId, namaBerkas = "") {
  if (sedangMemulihkanCadanganDrive) return;

  const idBersih = String(fileId || "").trim();
  if (!idBersih) return;

  if (!navigator.onLine) {
    setUmpanBalikPengaturan(
      "Tidak ada koneksi internet. Memulihkan cadangan dari Google Drive memerlukan sambungan aktif.",
      "danger"
    );
    return;
  }

  sedangMemulihkanCadanganDrive = true;
  setUmpanBalikPengaturan("");
  setStatusCadanganDrive(`Mengunduh "${namaBerkas || "cadangan"}" dari Google Drive...`, "info");

  try {
    const teks = await unduhTeksBerkasDrive(idBersih);
    const data = uraiBerkasJsonCadangan(teks);

    dataSiapImpor = data;
    namaBerkasImpor = String(namaBerkas || "cadangan-google-drive.json");
    tampilkanPratinjauImpor(dataSiapImpor, namaBerkasImpor, KOLEKSI_CADANGAN);

    setStatusCadanganDrive(
      "Cadangan berhasil diunduh. Periksa pratinjau di bawah, lalu pilih cara penggabungan sebelum menekan tombol impor.",
      "info"
    );

    const panelPratinjau = document.getElementById("settings-import-preview-panel");
    if (panelPratinjau) {
      try {
        panelPratinjau.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (_err) {}
    }

    tampilkanToast(`Cadangan "${namaBerkasImpor}" siap dipulihkan. Periksa pratinjau impor.`, "info");
  } catch (err) {
    setStatusCadanganDrive(formatPesanGalatDrive(err), "danger");
  } finally {
    sedangMemulihkanCadanganDrive = false;
  }
}

// ============================================================================
// C4. Migrasi soft delete (menambahkan dihapusAt: null pada dokumen legacy)
// ============================================================================

export async function jalankanMigrasiDihapusAt() {
  const btn = document.getElementById("btn-settings-migrate-dihapusat");
  if (btn instanceof HTMLButtonElement) btn.disabled = true;

  setStatusMigrasi(`<span style="color:var(--color-primary);">Memeriksa dokumen tanpa field dihapusAt...</span>`);

  try {
    // Baca kelima koleksi sekaligus. Migrasi memang harus melihat SEMUA dokumen,
    // termasuk yang ada di Tempat Sampah, karena tujuannya melengkapi field dihapusAt.
    const hasilBaca = await Promise.all(
      KOLEKSI_HAPUS_LUNAK.map((info) => ambilDaftar(info.key))
    );

    const hasilPerKoleksi = [];
    KOLEKSI_HAPUS_LUNAK.forEach((info, indeks) => {
      const refs = hasilBaca[indeks].items
        .filter((item) => typeof item.dihapusAt === "undefined")
        .map((item) => ({ jenis: "update", koleksi: info.key, id: item.id, data: { dihapusAt: null } }));
      hasilPerKoleksi.push({ info, refs });
    });

    const semuaRef = hasilPerKoleksi.flatMap((bagian) => bagian.refs);
    const totalPerlu = semuaRef.length;
    // Rincian per koleksi memakai bentuk jamak sederhana, mis. "12 kegiatan, 3 foto".
    const rincian = hasilPerKoleksi
      .filter((bagian) => bagian.refs.length > 0)
      .map((bagian) => `${bagian.refs.length} ${bagian.info.satuan}`)
      .join(", ");

    if (totalPerlu === 0) {
      setStatusMigrasi(`<span style="color:var(--color-success); font-weight:600;">✓ Seluruh dokumen kegiatan, catatan, dokumen arsip, foto, dan laporan sudah memiliki field dihapusAt (0 dokumen perlu migrasi).</span>`);
      tampilkanToast("Semua dokumen sudah termigrasi", "success");
      return;
    }

    setStatusMigrasi(`<span>Ditemukan ${totalPerlu} dokumen (${rincian}) tanpa dihapusAt. Memperbarui...</span>`);

    await jalankanBatch(semuaRef);

    setStatusMigrasi(`<span style="color:var(--color-success); font-weight:600;">✓ Berhasil memigrasi ${totalPerlu} dokumen (${rincian}) dengan dihapusAt: null.</span>`);
    tampilkanToast(`Migrasi berhasil: ${totalPerlu} dokumen diperbarui`, "success");
  } catch (err) {
    console.error("Gagal menjalankan migrasi dihapusAt:", err);
    setStatusMigrasi(`<span style="color:var(--color-danger);">Gagal migrasi: ${escapeHtml(formatPesanGalatFirestore(err))}</span>`);
    tampilkanToast(`Gagal migrasi: ${formatPesanGalatFirestore(err)}`, "danger");
  } finally {
    if (btn instanceof HTMLButtonElement) btn.disabled = false;
  }
}

// ============================================================================
// C2. Impor JSON (pratinjau, pilihan lewati/timpa, jalankanBatch maks 500 operasi)
// ============================================================================

function buatIdDokumenCadangan(indeks) {
  return `impor-${Date.now().toString(36)}-${indeks}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitasiItemKoleksi(namaKoleksi, mentah, indeks) {
  if (!mentah || typeof mentah !== "object") return null;
  const sekarang = new Date().toISOString();
  const idBersih = String(mentah.id || "").trim().replace(/\//g, "_") || buatIdDokumenCadangan(indeks);

  if (namaKoleksi === "kategoriKegiatan") {
    const nama = String(mentah.nama || "").trim().slice(0, 40);
    if (!nama) return null;
    return {
      id: idBersih,
      data: {
        nama,
        warna: normalisasiWarnaKategori(mentah.warna),
        urutan: Number.isFinite(Number(mentah.urutan)) ? Number(mentah.urutan) : indeks + 1,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "kategoriDokumen") {
    const nama = String(mentah.nama || "").trim().slice(0, 40);
    if (!nama) return null;
    const folderId = String(mentah.folderId || "").trim();
    return {
      id: idBersih,
      data: {
        nama,
        warna: normalisasiWarnaKategori(mentah.warna),
        urutan: Number.isFinite(Number(mentah.urutan)) ? Number(mentah.urutan) : indeks + 1,
        folderId,
        folderSinkron: Boolean(folderId) && mentah.folderSinkron === true,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "lokasi") {
    const nama = String(mentah.nama || "").trim().slice(0, 60);
    const isi = String(mentah.isi || "").trim().slice(0, 140);
    if (!nama || !isi) return null;
    return {
      id: idBersih,
      data: {
        nama,
        isi,
        urutan: Number.isFinite(Number(mentah.urutan)) ? Number(mentah.urutan) : indeks,
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "kataSandi") {
    // Entri brankas: blob terenkripsi apa adala. Tanpa sandi utama, isi tak
    // terbaca; cadangan cukup memuat data+iv agar dapat dipulihkan utuh.
    const data = String(mentah.data || "").slice(0, 20000);
    const iv = String(mentah.iv || "").slice(0, 64);
    if (!data || !iv) return null;
    return {
      id: idBersih,
      data: {
        data,
        iv,
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "kegiatan") {
    const judul = String(mentah.judul || "").trim().slice(0, 160);
    if (!judul) return null;
    const tglMentah = String(mentah.tanggal || "").trim();
    const tanggal = parseTanggal(tglMentah) ? tglMentah : hariIni();
    const tglSelesaiMentah = String(mentah.tanggalSelesai || "").trim();
    // Rentang hanya disimpan bila sah dan tidak lebih awal dari tanggal mulai;
    // selain itu dikosongkan sehingga kegiatan kembali menjadi kegiatan satu hari.
    const tanggalSelesai =
      parseTanggal(tglSelesaiMentah) && tglSelesaiMentah >= tanggal && tglSelesaiMentah !== tanggal
        ? tglSelesaiMentah
        : "";
    const status = DAFTAR_STATUS_KEGIATAN.includes(mentah.status) ? mentah.status : "Rencana";
    return {
      id: idBersih,
      data: {
        judul,
        catatan: String(mentah.catatan || ""),
        tanggal,
        tanggalSelesai,
        waktuMulai: String(mentah.waktuMulai || "").trim(),
        waktuSelesai: String(mentah.waktuSelesai || "").trim(),
        lokasi: String(mentah.lokasi || "").trim().slice(0, 140),
        kategoriId: String(mentah.kategoriId || "").trim(),
        proyekId: String(mentah.proyekId || "").trim().slice(0, 100),
        status,
        rahasia: mentah.rahasia === true,
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "proyek") {
    const judul = String(mentah.judul || "").trim().slice(0, 160);
    if (!judul) return null;
    const tglMentah = String(mentah.tanggal || "").trim();
    const tanggal = parseTanggal(tglMentah) ? tglMentah : hariIni();
    const tglSelesaiMentah = String(mentah.tanggalSelesai || "").trim();
    const tanggalSelesai =
      parseTanggal(tglSelesaiMentah) && tglSelesaiMentah >= tanggal && tglSelesaiMentah !== tanggal
        ? tglSelesaiMentah
        : "";
    const status = DAFTAR_STATUS_KEGIATAN.includes(mentah.status) ? mentah.status : "Rencana";
    return {
      id: idBersih,
      data: {
        judul,
        catatan: String(mentah.catatan || ""),
        tanggal,
        tanggalSelesai,
        status,
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "dokumen") {
    const namaFile = String(mentah.namaFile || mentah.namaTampilan || "").trim();
    const namaTampilan = String(mentah.namaTampilan || namaFile || "Dokumen").trim().slice(0, 160);
    return {
      id: idBersih,
      data: {
        namaTampilan,
        namaFile: namaFile || namaTampilan,
        driveFileId: String(mentah.driveFileId || "").trim(),
        tautan: String(mentah.tautan || "").trim(),
        mimeType: String(mentah.mimeType || "application/octet-stream").trim(),
        ukuran: Number.isFinite(Number(mentah.ukuran)) ? Number(mentah.ukuran) : 0,
        kategoriId: String(mentah.kategoriId || "").trim(),
        kegiatanId: String(mentah.kegiatanId || "").trim(),
        // Kaitan dokumen ke proyek (v2.19.0). Batas 100 karakter sama dengan rules.
        proyekId: String(mentah.proyekId || "").trim().slice(0, 100),
        // Hari lampiran (Tahap 8b): hanya tanggal sah yang diterima; selain itu
        // kosong, yang berarti "hari pertama kegiatan".
        tanggal: parseTanggal(String(mentah.tanggal || "").trim()) ? String(mentah.tanggal).trim() : "",
        catatan: String(mentah.catatan || ""),
        tanggalUnggah: String(mentah.tanggalUnggah || mentah.createdAt || sekarang),
        rahasia: mentah.rahasia === true,
        // Wajib ada sejak Tahap D: kueri aktif memakai where("dihapusAt", "==", null),
        // yang TIDAK cocok untuk dokumen tanpa field ini. Berkas cadangan lama yang
        // belum memuat dihapusAt tetap dapat diimpor dan langsung tampil sebagai aktif.
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang),
        updatedAt: String(mentah.updatedAt || sekarang)
      }
    };
  }

  if (namaKoleksi === "catatan") {
    const jenis = mentah.jenis === JENIS_CATATAN_GDOC ? JENIS_CATATAN_GDOC : JENIS_CATATAN_SINGKAT;
    const judul = String(mentah.judul || "").trim().slice(0, 160);
    if (!judul) return null;
    const tglMentah = String(mentah.tanggal || "").trim();
    const tanggal = parseTanggal(tglMentah) ? tglMentah : hariIni();
    const tagArr = Array.isArray(mentah.tag)
      ? mentah.tag.map((t) => String(t || "").trim()).filter(Boolean).slice(0, 12)
      : [];
    const dataCatatan = {
      jenis,
      judul,
      isi: jenis === JENIS_CATATAN_SINGKAT ? String(mentah.isi || "") : "",
      kategori: String(mentah.kategori || "").trim().slice(0, 40),
      tag: tagArr,
      kegiatanId: String(mentah.kegiatanId || "").trim(),
      disematkan: Boolean(mentah.disematkan),
      tanggal,
      rahasia: mentah.rahasia === true,
      dihapusAt: null,
      createdAt: String(mentah.createdAt || sekarang),
      updatedAt: String(mentah.updatedAt || sekarang)
    };
    if (jenis === JENIS_CATATAN_GDOC) {
      dataCatatan.templat = String(mentah.templat || "kosong");
      dataCatatan.docId = String(mentah.docId || "").trim();
      dataCatatan.tautan = String(mentah.tautan || "").trim();
    }
    return { id: idBersih, data: dataCatatan };
  }

  if (namaKoleksi === "laporan") {
    const nama = String(mentah.nama || "Laporan Google Sheets").trim();
    return {
      id: idBersih,
      data: {
        nama,
        jenis: String(mentah.jenis || "kegiatan"),
        jenisLabel: String(mentah.jenisLabel || ""),
        tautan: String(mentah.tautan || "").trim(),
        sheetId: String(mentah.sheetId || "").trim(),
        rentangTanggal: String(mentah.rentangTanggal || ""),
        tanggalDari: String(mentah.tanggalDari || ""),
        tanggalSampai: String(mentah.tanggalSampai || ""),
        jumlahBaris: Number.isFinite(Number(mentah.jumlahBaris)) ? Number(mentah.jumlahBaris) : 0,
        // Wajib ada sejak Tahap D: kueri aktif memakai where("dihapusAt", "==", null).
        dihapusAt: null,
        createdAt: String(mentah.createdAt || sekarang)
      }
    };
  }

  return null;
}

function uraiBerkasJsonCadangan(teksJson) {
  let objek;
  try {
    objek = JSON.parse(teksJson);
  } catch (_e) {
    throw new Error("Berkas bukan JSON yang sah. Pilih berkas cadangan .json yang benar.");
  }

  if (!objek || typeof objek !== "object") {
    throw new Error("Struktur berkas JSON tidak dikenali.");
  }

  const sumber =
    objek.koleksi && typeof objek.koleksi === "object"
      ? objek.koleksi
      : objek.data && typeof objek.data === "object"
        ? objek.data
        : objek;

  const hasilPerKoleksi = {};
  let totalValid = 0;

  for (const info of KOLEKSI_CADANGAN) {
    const arrMentah = Array.isArray(sumber[info.key]) ? sumber[info.key] : [];
    const unikId = new Map();
    arrMentah.forEach((item, idx) => {
      const bersih = sanitasiItemKoleksi(info.key, item, idx);
      if (bersih) {
        unikId.set(bersih.id, bersih);
      }
    });
    const daftarBersih = Array.from(unikId.values());
    hasilPerKoleksi[info.key] = daftarBersih;
    totalValid += daftarBersih.length;
  }

  const adaKunciKoleksi = KOLEKSI_CADANGAN.some((k) => Array.isArray(sumber[k.key]));
  if (!adaKunciKoleksi) {
    throw new Error(
      "Berkas JSON tidak memuat koleksi Agenda & Arsip (kegiatan, proyek, kategoriKegiatan, dokumen, kategoriDokumen, catatan, laporan)."
    );
  }

  const hariLiburCadangan =
    objek.hariLibur && typeof objek.hariLibur === "object"
      ? objek.hariLibur
      : sumber.hariLibur && typeof sumber.hariLibur === "object"
        ? sumber.hariLibur
        : null;

  return {
    tanggalEkspor: String(objek.tanggalEkspor || ""),
    koleksi: hasilPerKoleksi,
    hariLibur: hariLiburCadangan,
    totalValid
  };
}

function batalkanPratinjauImpor() {
  dataSiapImpor = null;
  namaBerkasImpor = "";
  const inputFile = document.getElementById("settings-import-file");
  if (inputFile instanceof HTMLInputElement) inputFile.value = "";
  const panelPreview = document.getElementById("settings-import-preview-panel");
  if (panelPreview) panelPreview.hidden = true;
  setProgresImpor(false);
}

async function jalankanImporDataBatch() {
  if (sedangMengimpor || !dataSiapImpor) return;

  const radioOverwrite = document.getElementById("settings-import-mode-overwrite");
  const modeTimpa = radioOverwrite instanceof HTMLInputElement && radioOverwrite.checked;

  const btnConfirm = document.getElementById("btn-settings-confirm-import");
  const btnCancel = document.getElementById("btn-settings-cancel-import");

  sedangMengimpor = true;
  setUmpanBalikPengaturan("");
  if (btnConfirm instanceof HTMLButtonElement) btnConfirm.disabled = true;
  if (btnCancel instanceof HTMLButtonElement) btnCancel.disabled = true;
  setProgresImpor(true);

  try {
    setProgresImpor(true, { label: "Memeriksa data yang sudah ada di aplikasi...", pct: 5 });

    const petaIdSudahAda = new Map();
    for (const info of KOLEKSI_CADANGAN) {
      const { items } = await ambilDaftar(info.key);
      petaIdSudahAda.set(info.key, new Set(items.map((item) => item.id)));
    }

    const operasiTulis = [];
    let ditambahkan = 0;
    let ditimpa = 0;
    let dilewati = 0;

    for (const info of KOLEKSI_CADANGAN) {
      const daftarImpor = dataSiapImpor.koleksi[info.key] || [];
      const sudahAdaSet = petaIdSudahAda.get(info.key) || new Set();

      for (const entri of daftarImpor) {
        const sudahAda = sudahAdaSet.has(entri.id);
        if (sudahAda && !modeTimpa) {
          dilewati += 1;
          continue;
        }
        // merge: false wajib — impor bersifat MENIMPA penuh. Tanpa ini, field lama
        // (mis. dihapusAt dari data yang sudah ada) akan tertinggal dan berbeda dari
        // perilaku batch.set sebelumnya.
        operasiTulis.push({
          jenis: "set",
          koleksi: info.key,
          id: entri.id,
          data: entri.data,
          merge: false,
        });
        if (sudahAda) ditimpa += 1;
        else ditambahkan += 1;
      }
    }

    if (operasiTulis.length > 0) {
      const totalBatch = Math.ceil(operasiTulis.length / BATAS_OPERASI_BATCH);
      for (let indeksBatch = 0; indeksBatch < totalBatch; indeksBatch += 1) {
        const mulai = indeksBatch * BATAS_OPERASI_BATCH;
        const potongan = operasiTulis.slice(mulai, mulai + BATAS_OPERASI_BATCH);

        const persen = 15 + ((indeksBatch + 1) / totalBatch) * 85;
        setProgresImpor(true, {
          label: `Menyimpan batch ${indeksBatch + 1} dari ${totalBatch} (${Math.min(mulai + potongan.length, operasiTulis.length)}/${operasiTulis.length} data)...`,
          pct: persen,
        });
        await jalankanBatch(potongan);
      }
    } else {
      setProgresImpor(true, { label: "Tidak ada perubahan baru yang perlu ditulis.", pct: 100 });
    }

    if (dataSiapImpor.hariLibur) {
      setProgresImpor(true, { label: "Memperbarui konfigurasi hari libur...", pct: 94 });
      const cfgImpor = dataSiapImpor.hariLibur;
      const cfgSaatIni = ambilKonfigurasiAktif();
      if (modeTimpa) {
        await simpanPengaturanHariLibur({
          entri: Array.isArray(cfgImpor.entri) ? cfgImpor.entri : [],
          disembunyikan: Array.isArray(cfgImpor.disembunyikan) ? cfgImpor.disembunyikan : [],
          tampilkanCutiMerah: typeof cfgImpor.tampilkanCutiMerah === "boolean" ? cfgImpor.tampilkanCutiMerah : true,
          tampilkanHariBesar: typeof cfgImpor.tampilkanHariBesar === "boolean" ? cfgImpor.tampilkanHariBesar : true
        });
      } else {
        if ((!cfgSaatIni.entri || cfgSaatIni.entri.length === 0) && Array.isArray(cfgImpor.entri) && cfgImpor.entri.length > 0) {
          await simpanPengaturanHariLibur({
            ...cfgSaatIni,
            entri: [...cfgImpor.entri]
          });
        }
      }
    }

    // Pulihkan konfigurasi brankas (garam + verifikasi, v2.2.0) bila berkas
    // cadangan memuatnya. Tanpa ini, entri kataSandi yang dipulihkan tidak
    // dapat didekripsi karena sandi utamanya berbeda/hilang.
    const pbImpor = dataSiapImpor.koleksi && dataSiapImpor.koleksi.pengaturanBrankas;
    if (pbImpor && typeof pbImpor === "object" && pbImpor.garam && pbImpor.verifikasi) {
      setProgresImpor(true, { label: "Memperbarui konfigurasi brankas...", pct: 96 });
      const dataBrankasSekarang = await ambilSatu(KOLEKSI.PENGATURAN, DOK_PENGATURAN.BRANKAS);
      const sudahAdaBrankas = Boolean(
        dataBrankasSekarang && dataBrankasSekarang.garam && dataBrankasSekarang.verifikasi
      );
      if (modeTimpa || !sudahAdaBrankas) {
        await simpanItem(KOLEKSI.PENGATURAN, DOK_PENGATURAN.BRANKAS, {
          garam: String(pbImpor.garam).slice(0, 200),
          verifikasi: String(pbImpor.verifikasi).slice(0, 200),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    batalkanPratinjauImpor();
    tampilkanRingkasanImpor({ ditambahkan, ditimpa, dilewati });

    tampilkanToast(
      `Impor selesai: ${ditambahkan} ditambahkan, ${ditimpa} ditimpa, ${dilewati} dilewati.`,
      "success"
    );
  } catch (err) {
    setUmpanBalikPengaturan(formatPesanGalatFirestore(err), "danger");
  } finally {
    sedangMengimpor = false;
    setProgresImpor(false);
    if (btnConfirm instanceof HTMLButtonElement) btnConfirm.disabled = false;
    if (btnCancel instanceof HTMLButtonElement) btnCancel.disabled = false;
    segarkanTampilanPengaturan();
  }
}

// ============================================================================
// Inisialisasi halaman
// ============================================================================

export function initHalamanPengaturan() {
  pastikanKerangkaHalamanPengaturan();
  perbaruiInfoVersiSwDiDom();
  muatKapasitasDriveSekali();
  ikatPenyegaranState();
  segarkanTampilanPengaturan();
  pasangLanggananPemakaianLokal();

  if (antarmukaSudahDiikat) return;
  antarmukaSudahDiikat = true;

  const panel = document.getElementById("section-pengaturan");
  if (panel) {
    // Kartu yang dapat dilipat (<details>): klik pada tombol di dalam <summary>
    // tidak boleh ikut membuka/menutup kartu. Hanya tombol yang dicegah —
    // preventDefault pada tautan/select/input akan membatalkan aksi aslinya.
    panel.addEventListener("click", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest("summary button")) e.preventDefault();
    }, true);

    panel.addEventListener("click", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      if (target.closest("#btn-settings-relogin-drive")) {
        tanganiMasukUlangDrivePengaturan();
      } else if (target.closest("[data-settings-tab]")) {
        const tab = target.closest("[data-settings-tab]");
        terapkanTabPengaturan(tab.getAttribute("data-settings-tab") || "");
        // Ringkasan panel yang baru dibuka belum tentu segar (mis. jumlah folder).
        segarkanTampilanPengaturan();
      } else if (target.closest("#btn-settings-sync-all-folders")) {
        tanganiSinkronkanSemuaFolder();
      } else if (target.closest("#btn-settings-check-update")) {
        tanganiPeriksaPembaruanSw();
      } else if (target.closest("#btn-settings-refresh-capacity")) {
        muatKapasitasDriveSekali({ paksa: true, tampilkanToast: true });
      } else if (target.closest("#btn-settings-health-check")) {
        jalankanPemeriksaanKesehatan();
      } else if (target.closest("button[data-health-fix]")) {
        const tombol = target.closest("button[data-health-fix]");
        perbaikiTemuanKesehatan(tombol.getAttribute("data-health-fix") || "");
      } else if (target.closest("#btn-settings-export-json")) {
        eksporSeluruhDataJson();
      } else if (target.closest("#btn-settings-backup-drive")) {
        cadangkanKeDrive();
      } else if (target.closest("#btn-settings-refresh-drive-backup")) {
        muatDaftarCadanganDrive({ paksa: true });
      } else if (target.closest("button[data-drive-backup-id]")) {
        const tombol = target.closest("button[data-drive-backup-id]");
        pulihkanCadanganDariDrive(
          tombol.getAttribute("data-drive-backup-id") || "",
          tombol.getAttribute("data-drive-backup-name") || ""
        );
      } else if (target.closest("#btn-settings-migrate-dihapusat")) {
        jalankanMigrasiDihapusAt();
      } else if (target.closest("#btn-settings-cancel-import")) {
        batalkanPratinjauImpor();
      } else if (target.closest("#btn-settings-confirm-import")) {
        jalankanImporDataBatch();
      }
    });

    // Navigasi tab dengan papan ketik (v2.13.2): panah kiri/kanan memindahkan
    // pilihan tab, Home/End menuju tab pertama/terakhir.
    panel.addEventListener("keydown", (e) => {
      const tombol = e.target instanceof Element ? e.target.closest("[data-settings-tab]") : null;
      if (!tombol) return;
      const semua = Array.from(panel.querySelectorAll("[data-settings-tab]"));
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
      terapkanTabPengaturan(berikut.getAttribute("data-settings-tab") || "");
      berikut.focus();
    });
  }

  // Pilihan interval pengingat cadangan (sebelumnya tidak pernah tersimpan).
  const intervalSelect = document.getElementById("settings-backup-interval-select");
  if (intervalSelect instanceof HTMLSelectElement) {
    intervalSelect.addEventListener("change", async () => {
      const nilai = Number(intervalSelect.value);
      if (!Number.isFinite(nilai) || nilai < 0) return;
      await simpanIntervalCadangan(nilai);
      tampilkanToast(
        nilai === 0
          ? "Pengingat cadangan dinonaktifkan."
          : `Pengingat cadangan diatur setiap ${nilai} hari.`,
        "success"
      );
    });
  }

  // Sakelar latar kosmis (v2.15.0). Nilai awal sudah dipasang di HTML oleh view.js
  // dari kosmosLatarAktif(); perubahan langsung menerapkan atribut data-kosmos.
  const chkKosmosLatar = document.getElementById("settings-kosmos-latar");
  if (chkKosmosLatar instanceof HTMLInputElement) {
    chkKosmosLatar.addEventListener("change", () => {
      const tersimpan = setelKosmosLatar(chkKosmosLatar.checked);
      chkKosmosLatar.checked = tersimpan;
      // Ringkasan kelompok Tampilan memuat keadaan sakelar ini.
      segarkanTampilanPengaturan();
      tampilkanToast(
        tersimpan
          ? "Latar kosmis diaktifkan untuk tema gelap."
          : "Latar kosmis dimatikan.",
        "success"
      );
    });
  }

  // Sakelar status kegiatan otomatis (v2.9.0). Nilai awal dibaca dari preferensi
  // perangkat; perubahan langsung berlaku untuk pemeriksaan berikutnya.
  const chkStatusOtomatis = document.getElementById("settings-status-otomatis");
  if (chkStatusOtomatis instanceof HTMLInputElement) {
    chkStatusOtomatis.checked = statusOtomatisAktif();
    chkStatusOtomatis.addEventListener("change", () => {
      const tersimpan = setelStatusOtomatis(chkStatusOtomatis.checked);
      chkStatusOtomatis.checked = tersimpan;
      // Ringkasan kelompok Tampilan memuat keadaan sakelar ini (v2.13.1).
      segarkanTampilanPengaturan();
      tampilkanToast(
        tersimpan
          ? "Status kegiatan otomatis diaktifkan."
          : "Status kegiatan otomatis dimatikan. Status hanya berubah bila Anda ubah sendiri.",
        "success"
      );
    });
  }

  const inputImport = document.getElementById("settings-import-file");
  if (inputImport instanceof HTMLInputElement) {
    inputImport.addEventListener("change", async () => {
      setUmpanBalikPengaturan("");
      const berkas = inputImport.files && inputImport.files[0];
      if (!berkas) {
        batalkanPratinjauImpor();
        return;
      }

      try {
        const teks = await berkas.text();
        dataSiapImpor = uraiBerkasJsonCadangan(teks);
        namaBerkasImpor = berkas.name;
        tampilkanPratinjauImpor(dataSiapImpor, namaBerkasImpor, KOLEKSI_CADANGAN);
      } catch (err) {
        batalkanPratinjauImpor();
        setUmpanBalikPengaturan(
          err instanceof Error ? err.message : "Gagal membaca berkas JSON cadangan.",
          "danger"
        );
      }
    });
  }

  manajerKategoriDokumen.onChange(() => segarkanTampilanPengaturan());
  manajerKategoriKegiatan.onChange(() => segarkanTampilanPengaturan());
  onPerubahanKegiatan(() => segarkanTampilanPengaturan());
  onPerubahanDokumen(() => segarkanTampilanPengaturan());
  onPerubahanCatatan(() => segarkanTampilanPengaturan());

  // Daftar cadangan Google Drive dimuat saat kartu cadangan pertama kali dibuka,
  // bukan saat halaman Pengaturan dibuka, agar kunjungan biasa tidak memanggil API Drive.
  const kartuCadangan = document.getElementById("settings-backup-card");
  if (kartuCadangan instanceof HTMLDetailsElement) {
    kartuCadangan.addEventListener("toggle", () => {
      if (!kartuCadangan.open) return;
      muatDaftarCadanganDrive().catch(() => {});
    });
  }

  // Event handler untuk kartu Pengaturan Hari Libur & Hari Besar
  const chkCuti = document.getElementById("settings-libur-cuti-merah");
  if (chkCuti) {
    chkCuti.addEventListener("change", async () => {
      const cfg = ambilKonfigurasiAktif();
      cfg.tampilkanCutiMerah = chkCuti.checked;
      await simpanPengaturanHariLibur(cfg);
      tampilkanToast("Pengaturan cuti bersama diperbarui.", "success");
    });
  }

  const chkHariBesar = document.getElementById("settings-libur-hari-besar");
  if (chkHariBesar) {
    chkHariBesar.addEventListener("change", async () => {
      const cfg = ambilKonfigurasiAktif();
      cfg.tampilkanHariBesar = chkHariBesar.checked;
      await simpanPengaturanHariLibur(cfg);
      tampilkanToast("Pengaturan hari besar diperbarui.", "success");
    });
  }

  const selectTahun = document.getElementById("settings-libur-tahun-select");
  if (selectTahun) {
    selectTahun.addEventListener("change", () => {
      const v = Number(selectTahun.value);
      if (Number.isFinite(v) && v > 1900) {
        setTahunLiburAktif(v);
        renderDaftarHariLiburPengaturan();
      }
    });
  }

  const btnTambahTahun = document.getElementById("btn-settings-tambah-tahun");
  const boxTahunBaru = document.getElementById("settings-libur-input-tahun-box");
  const inputTahunBaru = document.getElementById("settings-libur-input-tahun-baru");
  const btnSimpanTahunBaru = document.getElementById("btn-settings-simpan-tahun-baru");
  const btnBatalTahunBaru = document.getElementById("btn-settings-batal-tahun-baru");

  if (btnTambahTahun && boxTahunBaru) {
    btnTambahTahun.addEventListener("click", () => {
      btnTambahTahun.style.display = "none";
      boxTahunBaru.style.display = "inline-flex";
      if (inputTahunBaru instanceof HTMLInputElement) {
        inputTahunBaru.value = String(tahunLiburAktif + 1);
        inputTahunBaru.focus();
      }
    });
  }
  if (btnBatalTahunBaru && boxTahunBaru && btnTambahTahun) {
    btnBatalTahunBaru.addEventListener("click", () => {
      boxTahunBaru.style.display = "none";
      btnTambahTahun.style.display = "inline-block";
    });
  }
  if (btnSimpanTahunBaru && inputTahunBaru && boxTahunBaru && btnTambahTahun) {
    btnSimpanTahunBaru.addEventListener("click", () => {
      const val = Number(inputTahunBaru.value);
      if (Number.isFinite(val) && val >= 1970 && val <= 2100) {
        setTahunLiburAktif(val);
        boxTahunBaru.style.display = "none";
        btnTambahTahun.style.display = "inline-block";
        renderDaftarHariLiburPengaturan();
      } else {
        tampilkanToast("Masukkan tahun antara 1970 dan 2100.", "warning");
      }
    });
  }

  const formLibur = document.getElementById("settings-libur-form");
  const formLiburId = document.getElementById("settings-libur-form-id");
  const formLiburTgl = document.getElementById("settings-libur-input-tanggal");
  const formLiburNama = document.getElementById("settings-libur-input-nama");
  const formLiburJenis = document.getElementById("settings-libur-input-jenis");
  const formLiburTitle = document.getElementById("settings-libur-form-title");
  const btnLiburSubmit = document.getElementById("btn-settings-libur-submit");
  const btnLiburBatal = document.getElementById("btn-settings-libur-batal-edit");

  function resetFormLibur() {
    if (formLiburId instanceof HTMLInputElement) formLiburId.value = "";
    if (formLiburNama instanceof HTMLInputElement) formLiburNama.value = "";
    if (formLiburJenis instanceof HTMLSelectElement) formLiburJenis.value = "libur";
    if (formLiburTitle) formLiburTitle.textContent = "Tambah Hari Libur atau Hari Besar";
    if (btnLiburSubmit) btnLiburSubmit.textContent = "Simpan Entri";
    if (btnLiburBatal) btnLiburBatal.hidden = true;
  }

  if (btnLiburBatal) {
    btnLiburBatal.addEventListener("click", () => resetFormLibur());
  }

  if (formLibur) {
    formLibur.addEventListener("submit", async (e) => {
      e.preventDefault();
      const tgl = formLiburTgl instanceof HTMLInputElement ? formLiburTgl.value.trim() : "";
      const nama = formLiburNama instanceof HTMLInputElement ? formLiburNama.value.trim().slice(0, 80) : "";
      const jenis = formLiburJenis instanceof HTMLSelectElement ? formLiburJenis.value : "libur";
      const editId = formLiburId instanceof HTMLInputElement ? formLiburId.value.trim() : "";

      if (!tgl || !parseTanggal(tgl)) {
        tampilkanToast("Pilih tanggal yang sah.", "warning");
        return;
      }
      if (!nama) {
        tampilkanToast("Nama hari libur / hari besar wajib diisi.", "warning");
        return;
      }

      const cfg = ambilKonfigurasiAktif();
      if (editId) {
        const idx = cfg.entri.findIndex((u) => u.id === editId);
        if (idx >= 0) {
          cfg.entri[idx] = { ...cfg.entri[idx], tanggal: tgl, nama, jenis };
        } else {
          cfg.entri.push({ id: editId, tanggal: tgl, nama, jenis });
        }
        tampilkanToast(`Perubahan "${nama}" berhasil disimpan.`, "success");
      } else {
        const idBaru = `libur-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        cfg.entri.push({ id: idBaru, tanggal: tgl, nama, jenis });
        tampilkanToast(`"${nama}" berhasil ditambahkan.`, "success");
      }

      const thnEntri = Number(tgl.slice(0, 4));
      if (Number.isFinite(thnEntri)) {
        setTahunLiburAktif(thnEntri);
      }

      resetFormLibur();
      await simpanPengaturanHariLibur(cfg);
    });
  }

  const tbodyLibur = document.getElementById("settings-libur-tbody");
  if (tbodyLibur) {
    tbodyLibur.addEventListener("click", async (e) => {
      const target = e.target instanceof Element ? e.target.closest("button[data-action]") : null;
      if (!target) return;

      const aksi = target.getAttribute("data-action");
      const cfg = ambilKonfigurasiAktif();

      if (aksi === "toggle-hide-builtin") {
        const key = target.getAttribute("data-key");
        const nama = target.getAttribute("data-nama") || "Entri";
        if (!key) return;
        const setHide = new Set(cfg.disembunyikan || []);
        if (setHide.has(key)) {
          setHide.delete(key);
          tampilkanToast(`"${nama}" ditampilkan kembali.`, "success");
        } else {
          setHide.add(key);
          tampilkanToast(`"${nama}" disembunyikan dari jadwal.`, "info");
        }
        cfg.disembunyikan = Array.from(setHide);
        await simpanPengaturanHariLibur(cfg);
      } else if (aksi === "edit-custom-libur") {
        const id = target.getAttribute("data-id");
        const item = (cfg.entri || []).find((u) => u.id === id);
        if (!item) return;

        if (formLiburId instanceof HTMLInputElement) formLiburId.value = item.id;
        if (formLiburTgl instanceof HTMLInputElement) formLiburTgl.value = item.tanggal;
        if (formLiburNama instanceof HTMLInputElement) formLiburNama.value = item.nama;
        if (formLiburJenis instanceof HTMLSelectElement) formLiburJenis.value = item.jenis || "libur";
        if (formLiburTitle) formLiburTitle.textContent = "Ubah Hari Libur / Hari Besar";
        if (btnLiburSubmit) btnLiburSubmit.textContent = "Simpan Perubahan";
        if (btnLiburBatal) btnLiburBatal.hidden = false;

        formLiburNama?.focus();
        formLibur?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else if (aksi === "delete-custom-libur") {
        const id = target.getAttribute("data-id");
        const item = (cfg.entri || []).find((u) => u.id === id);
        const nama = item ? item.nama : "Entri";
        cfg.entri = (cfg.entri || []).filter((u) => u.id !== id);
        tampilkanToast(`"${nama}" telah dihapus.`, "info");
        await simpanPengaturanHariLibur(cfg);
        if (formLiburId instanceof HTMLInputElement && formLiburId.value === id) {
          resetFormLibur();
        }
      }
    });
  }

  window.addEventListener("online", segarkanTampilanPengaturan);
  window.addEventListener("offline", segarkanTampilanPengaturan);
  // Ringkasan kelompok Tampilan ikut berubah saat tema dipilih (v2.13.1).
  document.addEventListener("tema-berubah", () => segarkanTampilanPengaturan());
}

// ============================================================================
// Reset saat keluar
// ============================================================================

let segarkanTerdaftarKarenaCadangan = false;

/**
 * Memasang penyegaran tampilan saat status cadangan atau hari libur berubah.
 * Menggantikan pemanggilan render langsung yang tadinya ada di dalam
 * simpanIntervalCadangan / simpanPengaturanHariLibur (state kini bebas DOM).
 * Dipanggil sekali dari initHalamanPengaturan agar tidak ada listener ganda.
 */
export function ikatPenyegaranState() {
  if (segarkanTerdaftarKarenaCadangan) return;
  segarkanTerdaftarKarenaCadangan = true;
  onPerubahanCadangan(() => segarkanTampilanPengaturan());
  onPerubahanHariLibur(() => {
    segarkanTampilanPengaturan();
    renderDaftarHariLiburPengaturan();
  });
}

export function resetHalamanPengaturanSaatKeluar() {
  batalkanPratinjauImpor();
  setUmpanBalikPengaturan("");
  setStatusCekPembaruan("");
  sembunyikanRingkasanImpor();
  setStatusMigrasi("", false);
  kapasitasDriveSudahDimuat = false;
  tampilkanKapasitasDrive(null, "Masuk untuk melihat kapasitas Google Drive.");
  // Kesehatan data (v1.8.79): buang hasil sesi sebelumnya. Naikkan generasi
  // agar pemeriksaan yang masih berjalan tidak menulis ke UI setelah keluar.
  generasiKesehatan += 1;
  hasilKesehatanTerakhir = null;
  sedangMemeriksaKesehatan = false;
  sedangMemperbaikiKesehatan = false;
  setTombolPeriksaKesehatan(false);
  resetHasilKesehatan();
  setStatusKesehatan('Tekan "Periksa Data" untuk mulai memeriksa.', "info");
  // Cadangan Drive (v1.8.76): hentikan status proses dan buang cache daftar.
  sedangMencadangkanDrive = false;
  sedangMemuatDaftarCadanganDrive = false;
  sedangMemulihkanCadanganDrive = false;
  daftarCadanganDriveTerakhir = null;
  setStatusCadanganDrive("", "info");
  setTombolCadanganDrive(true);
  tampilkanDaftarCadanganDrive([], { pesan: "Masuk untuk memuat daftar cadangan Google Drive." });
}
