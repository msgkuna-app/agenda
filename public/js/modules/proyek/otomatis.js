/**
 * Status Otomatis Modul Proyek (v2.19.0)
 *
 * Menyesuaikan status proyek dengan status kegiatan di dalamnya:
 * - ada kegiatan "Berjalan" atau "Selesai" -> proyek minimal "Berjalan";
 * - SELURUH kegiatan (selain yang "Dibatalkan") sudah "Selesai" -> "Selesai".
 *
 * Aturan yang disengaja:
 * - Status hanya bergerak MAJU (Rencana < Berjalan < Selesai), sama seperti
 *   kegiatan. Status "Selesai" yang dipilih pengguna tidak pernah diturunkan.
 * - Proyek berstatus "Dibatalkan" tidak pernah diubah: itu keputusan akhir
 *   pengguna, dan kegiatannya pun tidak diperiksa.
 * - Kegiatan berstatus "Dibatalkan" tidak dihitung saat menilai "seluruh
 *   kegiatan selesai", karena kegiatan batal bukan pekerjaan yang tersisa.
 *   Bila semua kegiatan proyek dibatalkan, status proyek dibiarkan apa adanya.
 * - Proyek tanpa kegiatan tidak diubah (termasuk yang berstatus "Berjalan"
 *   karena dipilih manual).
 * - Hanya proyek yang listener kegiatannya SUDAH menerima snapshot yang
 *   dinilai, agar proyek tidak salah ditandai "Selesai" ketika daftar
 *   kegiatannya belum lengkap. Berkas ini tidak membaca Firestore tambahan.
 *
 * Berkas ini tanpa DOM. Pesan perubahan ditampilkan controller proyek.
 */
import { KOLEKSI } from "../../config/constants.js";
import { perbaruiItem } from "../../services/firestoreRepository.js";
import { getDaftarKegiatan, isKegiatanProyekSudahDimuat } from "../kegiatan/state.js";
import {
  getDaftarProyek,
  isProyekSudahDimuat,
  terapkanPerubahanLokalProyek,
  beritahuPerubahanProyek,
} from "./state.js";

const URUTAN_STATUS = Object.freeze(["Rencana", "Berjalan", "Selesai"]);

// Mencegah dua pemeriksaan berjalan bersamaan. Beberapa snapshot yang datang
// hampir bersamaan (proyek, kegiatan jendela, kegiatan per proyek) dapat memicu
// pemeriksaan ganda dan menulis status yang sama dua kali.
let sedangMemeriksa = false;

/**
 * Status proyek yang seharusnya, dihitung murni dari kegiatan aktifnya.
 * @param {string} statusSekarang status proyek saat ini
 * @param {Array<object>} daftarKegiatan kegiatan milik proyek ini
 * @returns {"Berjalan" | "Selesai" | null} null bila status tidak perlu diubah
 */
export function statusProyekDariKegiatan(statusSekarang, daftarKegiatan) {
  if (statusSekarang === "Dibatalkan") return null;

  const kegiatanAktif = (Array.isArray(daftarKegiatan) ? daftarKegiatan : []).filter(
    (item) => item && !item.dihapusAt && item.status !== "Dibatalkan"
  );
  if (kegiatanAktif.length === 0) return null;

  const adaYangBerjalan = kegiatanAktif.some(
    (item) => item.status === "Berjalan" || item.status === "Selesai"
  );
  if (!adaYangBerjalan) return null;

  const semuaSelesai = kegiatanAktif.every((item) => item.status === "Selesai");
  return semuaSelesai ? "Selesai" : "Berjalan";
}

/**
 * Menentukan satu perubahan status proyek, dengan aturan hanya maju.
 * @param {object} proyek
 * @param {Array<object>} daftarKegiatanProyek
 * @returns {{ id: string, judul: string, dari: string, ke: string } | null}
 */
function tentukanPerubahanStatusProyek(proyek, daftarKegiatanProyek) {
  const statusSekarang = proyek.status;
  if (statusSekarang === "Dibatalkan") return null;

  // Proyek yang listener kegiatannya belum menerima snapshot belum dinilai:
  // daftar kegiatan yang kosong/sebagian dapat membuat proyek salah "Selesai".
  if (!isKegiatanProyekSudahDimuat(proyek.id)) return null;

  const statusTarget = statusProyekDariKegiatan(statusSekarang, daftarKegiatanProyek);
  if (!statusTarget) return null;

  const indeksSekarang = URUTAN_STATUS.indexOf(statusSekarang);
  const indeksTarget = URUTAN_STATUS.indexOf(statusTarget);
  if (indeksSekarang < 0 || indeksTarget <= indeksSekarang) return null;

  return {
    id: proyek.id,
    judul: String(proyek.judul || "Tanpa judul"),
    dari: statusSekarang,
    ke: statusTarget,
  };
}

/**
 * Memeriksa seluruh proyek yang sudah dimuat, menyimpan status baru ke
 * Firestore, lalu memperbarui cache lokal. Kegagalan satu proyek tidak
 * membatalkan proyek lain; pemeriksaan berikutnya akan mengulanginya.
 *
 * @returns {Promise<Array<{ id: string, judul: string, dari: string, ke: string }>>}
 *   daftar perubahan yang BERHASIL disimpan (bahan pesan controller).
 */
export async function periksaStatusProyekOtomatis() {
  if (sedangMemeriksa) return [];
  if (!isProyekSudahDimuat()) return [];

  const daftarKegiatan = getDaftarKegiatan();
  const daftarPerubahan = getDaftarProyek()
    .map((proyek) =>
      tentukanPerubahanStatusProyek(
        proyek,
        daftarKegiatan.filter((kegiatan) => kegiatan.proyekId === proyek.id)
      )
    )
    .filter(Boolean);

  if (daftarPerubahan.length === 0) return [];

  sedangMemeriksa = true;
  const berhasil = [];
  try {
    const updatedAt = new Date().toISOString();
    for (const perubahan of daftarPerubahan) {
      try {
        await perbaruiItem(KOLEKSI.PROYEK, perubahan.id, {
          status: perubahan.ke,
          updatedAt,
        });
        // Cache lokal hanya diubah SETELAH server menerima, sehingga kegagalan
        // tidak membuat kartu menampilkan status yang belum tersimpan.
        terapkanPerubahanLokalProyek(perubahan.id, {
          status: perubahan.ke,
          updatedAt,
        });
        berhasil.push(perubahan);
      } catch (_err) {
        // Proyek ini dilewati; pemeriksaan berikutnya akan mencoba lagi.
      }
    }
    if (berhasil.length > 0) beritahuPerubahanProyek();
  } finally {
    sedangMemeriksa = false;
  }
  return berhasil;
}
