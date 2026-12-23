/**
 * Langganan Modul Kegiatan (2026-11-25: pecahan dari state.js)
 *
 * Seluruh langganan realtime modul kegiatan: jendela tanggal kalender (Dashboard
 * & Jadwal), halaman daftar kegiatan (dengan paginasi), data kategori, dan
 * kegiatan per proyek (v2.18.1) agar timeline proyek selalu utuh.
 * Berkas ini juga pemilik jendela tanggal aktif dan kedua fungsi pelepas
 * snapshot, karena hanya di sini keduanya dipasang.
 *
 * State bersama (empat peta, kursor, bendera, opsi peristiwa) tetap dimiliki
 * `inti.js`; berkas ini mengubahnya lewat fungsi yang diekspor di sana.
 */
import { UKURAN_HALAMAN_KEGIATAN, KOLEKSI, MAKS_HARI_RENTANG } from "../../config/constants.js";
import { langgananKoleksi } from "../../services/firestoreRepository.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import { tanggalLokal, geserTanggal, akhiriRentang } from "../../util-tanggal.js";
import { ambilKegiatanSebelumJendela } from "./kueri.js";
import {
  manajerKategoriKegiatan,
  petaKegiatanJendela,
  petaKegiatanHalaman,
  petaKegiatanTambahan,
  petakanKegiatan,
  beritahuPerubahanKegiatan,
  tandaiKegiatanSudahDimuat,
  petaKegiatanProyek,
  gantiKegiatanSebelumJendela,
  kosongkanKegiatanSebelumJendela,
  getOpsiPeristiwaKegiatan,
  setKursorHalamanKegiatan,
  setAdaLebihBanyakKegiatan,
  setSedangMuatLebihKegiatan
} from "./inti.js";

let unsubscribeSnapshotJendela = null;
let unsubscribeSnapshotHalaman = null;
let jendelaAwalAktif = "";
let jendelaAkhirAktif = "";
// Penanda permintaan "kegiatan sebelum jendela" (v2.20.0). Naik setiap kali
// jendela berganti; jawaban dengan penanda lama (tabrakan saat berpindah bulan
// cepat) dibuang agar tidak menimpa peta jendela yang baru.
let tokenSebelumJendela = 0;

// Langganan kegiatan per proyek (v2.18.1). Setiap proyek aktif memiliki satu
// listener `proyekId == id && dihapusAt == null` (dua kesamaan, tanpa indeks
// komposit). Tujuannya: timeline proyek harus memuat SELURUH kegiatannya,
// termasuk yang bertanggal jauh di luar jendela ±1 bulan dan di luar 50
// kegiatan terbaru — dua batas yang sengaja dipasang demi kuota.
// Peta: proyekId -> { lepas, idKegiatan: Set, sudahDimuat }.
// `sudahDimuat` (v2.19.0) menandai listener proyek sudah pernah menerima
// snapshot. Penyesuaian status proyek menunggu bendera ini agar tidak menilai
// "semua kegiatan selesai" dari data yang belum lengkap.
const langgananProyekAktif = new Map();

export function hitungRentangJendela(tahun, bulanIndex) {
  // Rentang jendela: 1 bulan sebelum s/d 1 bulan sesudah bulan aktif (+/- 1 bulan)
  const dMulai = new Date(tahun, bulanIndex - 1, 1);
  const dAkhir = new Date(tahun, bulanIndex + 2, 0); // hari terakhir bulan berikutnya
  return {
    tglAwal: tanggalLokal(dMulai),
    tglAkhir: tanggalLokal(dAkhir)
  };
}

/**
 * Menyinkronkan listener jendela tanggal aktif saat berpindah bulan pada Kalender Jadwal.
 */
export function sinkronkanJendelaTanggalKegiatan(tahun, bulanIndex) {
  const { tglAwal, tglAkhir } = hitungRentangJendela(tahun, bulanIndex);
  if (tglAwal === jendelaAwalAktif && tglAkhir === jendelaAkhirAktif && unsubscribeSnapshotJendela) {
    return;
  }
  mulaiLanggananJendelaKegiatan(tglAwal, tglAkhir);
}

/**
 * Membaca kegiatan yang dimulai sebelum `tglAwal` dan MASIH mencakup `tglAwal`
 * (v2.20.0). Hasil yang tidak bersinggungan dengan jendela dibuang di klien
 * agar daftar Kegiatan tidak ikut membengkak oleh kegiatan lama yang sudah
 * selesai. Peta lama dikosongkan lebih dulu supaya jendela bulan sebelumnya
 * tidak tertinggal bila pembacaan gagal atau masih berjalan.
 * @param {string} tglAwal
 */
function panggilKegiatanSebelumJendela(tglAwal) {
  tokenSebelumJendela += 1;
  const token = tokenSebelumJendela;
  kosongkanKegiatanSebelumJendela();
  const batasMundur = geserTanggal(tglAwal, -MAKS_HARI_RENTANG);
  const tanggalSampai = geserTanggal(tglAwal, -1);
  if (!batasMundur || !tanggalSampai) return;

  ambilKegiatanSebelumJendela(batasMundur, tanggalSampai)
    .then((daftar) => {
      if (token !== tokenSebelumJendela) return;
      // Hanya kegiatan yang rentangnya benar-benar mencapai awal jendela.
      const mencakupJendela = daftar.filter((item) => akhiriRentang(item.tanggal, item.tanggalSelesai) >= tglAwal);
      if (mencakupJendela.length === 0) return;
      gantiKegiatanSebelumJendela(mencakupJendela);
      beritahuPerubahanKegiatan();
    })
    .catch((err) => {
      // Bukan galat halaman: jendela utama tetap tampil. Catat saja.
      console.warn("Gagal memuat kegiatan sebelum jendela:", err);
    });
}

export function mulaiLanggananJendelaKegiatan(tglAwal, tglAkhir) {
  if (typeof unsubscribeSnapshotJendela === "function") {
    try { unsubscribeSnapshotJendela(); } catch (_e) {}
    unsubscribeSnapshotJendela = null;
  }

  jendelaAwalAktif = tglAwal;
  jendelaAkhirAktif = tglAkhir;

  // v2.20.0: jendela hanya memuat kegiatan yang MULAI di dalamnya. Kegiatan
  // berturutan yang dimulai sebelum tglAwal tetapi masih berjalan melewati
  // jendela dibaca satu kali lewat rentang mundur MAKS_HARI_RENTANG (indeks
  // gabungan (dihapusAt, tanggal) yang sudah ada, tanpa langganan tambahan).
  panggilKegiatanSebelumJendela(tglAwal);

  unsubscribeSnapshotJendela = langgananKoleksi(
    KOLEKSI.KEGIATAN,
    {
      filter: [
        ["dihapusAt", "==", null],
        ["tanggal", ">=", tglAwal],
        ["tanggal", "<=", tglAkhir],
      ],
      urutkan: ["tanggal", "asc"],
    },
    {
      onData: (items) => {
        petaKegiatanJendela.clear();
        items.forEach((item) => {
          petaKegiatanJendela.set(item.id, petakanKegiatan(item));
        });
        tandaiKegiatanSudahDimuat(true);
        const opsiPeristiwa = getOpsiPeristiwaKegiatan();
        if (typeof opsiPeristiwa.onSuksesJendela === "function") opsiPeristiwa.onSuksesJendela();
        beritahuPerubahanKegiatan();
      },
      onGalat: (err) => {
        tandaiKegiatanSudahDimuat(true);
        const opsiPeristiwa = getOpsiPeristiwaKegiatan();
        if (typeof opsiPeristiwa.onGalatJendela === "function") {
          opsiPeristiwa.onGalatJendela(formatPesanGalatFirestore(err));
        }
        beritahuPerubahanKegiatan();
      }
    }
  );
}

export function mulaiLanggananHalamanKegiatan() {
  if (typeof unsubscribeSnapshotHalaman === "function") {
    try { unsubscribeSnapshotHalaman(); } catch (_e) {}
    unsubscribeSnapshotHalaman = null;
  }

  unsubscribeSnapshotHalaman = langgananKoleksi(
    KOLEKSI.KEGIATAN,
    {
      filter: [["dihapusAt", "==", null]],
      urutkan: ["tanggal", "desc"],
      batas: UKURAN_HALAMAN_KEGIATAN,
    },
    {
      onData: (items, meta) => {
        petaKegiatanHalaman.clear();
        items.forEach((item) => {
          petaKegiatanHalaman.set(item.id, petakanKegiatan(item));
        });

        if (meta.dokumenTerakhir) {
          setKursorHalamanKegiatan(meta.dokumenTerakhir);
        }
        setAdaLebihBanyakKegiatan(meta.jumlah >= UKURAN_HALAMAN_KEGIATAN);
        tandaiKegiatanSudahDimuat(true);
        beritahuPerubahanKegiatan();
      },
      onGalat: (err) => {
        const opsiPeristiwa = getOpsiPeristiwaKegiatan();
        if (typeof opsiPeristiwa.onGalatHalaman === "function") {
          opsiPeristiwa.onGalatHalaman(formatPesanGalatFirestore(err));
        }
      }
    }
  );
}

// Peta ini juga menjadi sasaran `terapkanPerubahanLokalKegiatan`, sehingga
// kegiatan yang baru dipindahkan ke proyek lain sudah membawa `proyekId` barunya
// sebelum snapshot listener lama tiba. Penghapusan entri karenanya dijaga:
// entri hanya dibuang bila masih menunjuk proyek yang sedang dilepas, tidak lagi
// punya proyek, atau menunjuk proyek yang tidak punya listener aktif (hasil
// perubahan lokal yang belum sempat tercermin di listener mana pun).
function lepaskanEntriMilikProyek(idKegiatan, proyekId) {
  const sekarang = petaKegiatanProyek.get(idKegiatan);
  if (!sekarang) return;
  const proyekSekarang = String(sekarang.proyekId || "");
  if (proyekSekarang === proyekId || !langgananProyekAktif.has(proyekSekarang)) {
    petaKegiatanProyek.delete(idKegiatan);
  }
}

/**
 * Menyelaraskan langganan kegiatan per proyek dengan daftar proyek aktif.
 * Proyek baru mendapat listener; proyek yang hilang dilepas beserta entri
 * cache-nya. Aman dipanggil berulang: listener yang sudah ada tidak dipasang
 * ulang, sehingga snapshot tidak terulang dan kuota tidak terbuang.
 * @param {Array<string>} daftarIdProyek
 */
export function sinkronkanLanggananKegiatanProyek(daftarIdProyek = []) {
  const target = new Set(
    (Array.isArray(daftarIdProyek) ? daftarIdProyek : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean)
  );

  // Kunci dibuang dari peta lebih dulu agar penjaga `langgananProyekAktif.has`
  // di lepaskanEntriMilikProyek melihat daftar proyek yang baru (termasuk saat
  // beberapa proyek dilepas bersamaan).
  const dilepas = [];
  for (const [proyekId, entri] of langgananProyekAktif) {
    if (target.has(proyekId)) continue;
    langgananProyekAktif.delete(proyekId);
    dilepas.push([proyekId, entri]);
  }
  for (const [proyekId, entri] of dilepas) {
    try { entri.lepas(); } catch (_e) {}
    entri.idKegiatan.forEach((idKegiatan) => lepaskanEntriMilikProyek(idKegiatan, proyekId));
  }
  if (dilepas.length > 0) beritahuPerubahanKegiatan();

  for (const proyekId of target) {
    if (langgananProyekAktif.has(proyekId)) continue;
    const entri = { lepas: null, idKegiatan: new Set(), sudahDimuat: false };
    entri.lepas = langgananKoleksi(
      KOLEKSI.KEGIATAN,
      {
        filter: [
          ["proyekId", "==", proyekId],
          ["dihapusAt", "==", null],
        ],
      },
      {
        onData: (items) => {
          // Listener lama yang sudah dilepas tidak boleh menulis lagi.
          if (!langgananProyekAktif.has(proyekId)) return;
          entri.sudahDimuat = true;
          entri.idKegiatan.forEach((idLama) => lepaskanEntriMilikProyek(idLama, proyekId));
          const idBaru = new Set();
          items.forEach((item) => {
            const dipetakan = petakanKegiatan(item);
            petaKegiatanProyek.set(dipetakan.id, dipetakan);
            idBaru.add(dipetakan.id);
          });
          entri.idKegiatan = idBaru;
          beritahuPerubahanKegiatan();
        },
        onGalat: (err) => {
          // Cukup dicatat: halaman Kegiatan sudah menampilkan galat dari
          // listener jendela/halaman, dan percobaan berikutnya akan mengulang.
          // Tetap ditandai termuat agar penyesuaian status proyek tidak
          // menunggu selamanya; isi cache yang ada dipakai apa adanya.
          entri.sudahDimuat = true;
          console.warn("Gagal memuat kegiatan proyek:", err);
        }
      }
    );
    langgananProyekAktif.set(proyekId, entri);
  }
}

/** Melepas seluruh langganan kegiatan per proyek dan membuang cache-nya. */
export function lepasLanggananKegiatanProyek() {
  for (const [, entri] of langgananProyekAktif) {
    try { entri.lepas(); } catch (_e) {}
  }
  langgananProyekAktif.clear();
  petaKegiatanProyek.clear();
}

/**
 * Apakah listener kegiatan sebuah proyek sudah pernah menerima snapshot
 * (v2.19.0). Dipakai penyesuaian status proyek: selama bernilai false, isi
 * proyek belum lengkap sehingga tidak boleh dinilai "semua kegiatan selesai".
 * @param {string} proyekId
 * @returns {boolean}
 */
export function isKegiatanProyekSudahDimuat(proyekId) {
  const targetId = String(proyekId || "").trim();
  if (!targetId) return false;
  const entri = langgananProyekAktif.get(targetId);
  return Boolean(entri && entri.sudahDimuat);
}

/**
 * Memasang langganan data kategori (pemuatan awal + realtime).
 * onKategoriOk dipanggil sebelum beritahu agar dropdown kategori terbarui
 * lebih dulu, sama seperti urutan pada berkas lama.
 */
export function langgananKategoriKegiatan() {
  manajerKategoriKegiatan.subscribe(
    () => {
      const opsiPeristiwa = getOpsiPeristiwaKegiatan();
      if (typeof opsiPeristiwa.onKategoriOk === "function") opsiPeristiwa.onKategoriOk();
      beritahuPerubahanKegiatan();
    },
    (pesanGalat) => {
      const opsiPeristiwa = getOpsiPeristiwaKegiatan();
      if (typeof opsiPeristiwa.onGalatKategori === "function") opsiPeristiwa.onGalatKategori(pesanGalat);
    }
  );
}

/**
 * Melepas semua langganan realtime + kategori dan mengosongkan cache.
 * Pembersihan antarmuka (modal, panel filter) dilakukan controller.
 */
export function lepasLanggananKegiatan() {
  if (typeof unsubscribeSnapshotJendela === "function") {
    try { unsubscribeSnapshotJendela(); } catch (_e) {}
    unsubscribeSnapshotJendela = null;
  }
  if (typeof unsubscribeSnapshotHalaman === "function") {
    try { unsubscribeSnapshotHalaman(); } catch (_e) {}
    unsubscribeSnapshotHalaman = null;
  }

  manajerKategoriKegiatan.unsubscribe();
  lepasLanggananKegiatanProyek();
  petaKegiatanJendela.clear();
  petaKegiatanHalaman.clear();
  petaKegiatanTambahan.clear();
  tokenSebelumJendela += 1;
  kosongkanKegiatanSebelumJendela();
  setKursorHalamanKegiatan(null);
  setAdaLebihBanyakKegiatan(false);
  setSedangMuatLebihKegiatan(false);
  jendelaAwalAktif = "";
  jendelaAkhirAktif = "";

  tandaiKegiatanSudahDimuat(false);
  beritahuPerubahanKegiatan();
}
