/**
 * Status Otomatis Modul Kegiatan (v1.8.75)
 *
 * Menyesuaikan status kegiatan dengan jadwalnya tanpa menunggu pengguna:
 * - "Rencana"  -> "Berjalan" : saat tanggal mulai + jam mulai tercapai;
 * - "Berjalan" -> "Selesai"  : saat tanggal selesai + jam selesai terlewati;
 * - "Rencana"  -> "Selesai"  : bila jadwalnya sudah lewat sebelum sempat
 *   diperiksa (misalnya aplikasi baru dibuka setelah acara selesai).
 *
 * Aturan yang disengaja:
 * - Status hanya bergerak MAJU (Rencana < Berjalan < Selesai). Status "Selesai"
 *   yang dipilih manual tidak pernah diturunkan, dan "Berjalan" yang dipilih
 *   lebih awal tidak dikembalikan menjadi "Rencana".
 * - Status "Dibatalkan" (v1.8.77) adalah keputusan akhir pengguna: tidak pernah
 *   dinaikkan ke "Berjalan"/"Selesai" dan tidak pernah diubah sama sekali.
 * - Jam kosong dibaca sebagai 00:00 untuk awal dan 23:59 untuk akhir.
 * - Hanya kegiatan yang SUDAH DIMUAT yang diperiksa; berkas ini tidak melakukan
 *   pembacaan Firestore tambahan.
 *
 * Berkas ini tanpa DOM. Pesan perubahan ditampilkan controller, sehingga toast
 * dan navigasi tidak masuk ke lapisan state.
 */
import { KOLEKSI } from "../../config/constants.js";
import { perbaruiItem } from "../../services/firestoreRepository.js";
import { akhiriRentang, parseTanggal } from "../../util-tanggal.js";
import {
  getDaftarKegiatan,
  isKegiatanSudahDimuat,
  terapkanPerubahanLokalKegiatan,
  beritahuPerubahanKegiatan
} from "./inti.js";

const URUTAN_STATUS = Object.freeze(["Rencana", "Berjalan", "Selesai"]);

// Mencegah dua pemeriksaan berjalan bersamaan. Dua snapshot yang datang hampir
// bersamaan dapat memicu pemeriksaan ganda dan menulis status yang sama dua kali.
let sedangMemeriksa = false;

/** Mengurai "HH:MM" menjadi { jam, menit }, atau null bila tidak sah. */
function parseJam(str) {
  const cocok = /^(\d{1,2}):(\d{2})$/.exec(String(str || "").trim());
  if (!cocok) return null;
  const jam = Number(cocok[1]);
  const menit = Number(cocok[2]);
  if (!Number.isInteger(jam) || jam < 0 || jam > 23) return null;
  if (!Number.isInteger(menit) || menit < 0 || menit > 59) return null;
  return { jam, menit };
}

/**
 * Menghitung batas waktu kegiatan pada zona waktu lokal perangkat.
 * Jam mulai kosong -> 00:00; jam selesai kosong -> 23:59:59.999 pada tanggal akhir.
 * @param {object} item kegiatan hasil petakanKegiatan
 * @returns {{ mulai: Date, selesai: Date } | null}
 */
export function batasWaktuKegiatan(item) {
  const tanggalMulai = parseTanggal(
    typeof item?.tanggal === "string" ? item.tanggal.trim() : ""
  );
  if (!tanggalMulai) return null;

  const tanggalAkhir = parseTanggal(akhiriRentang(item?.tanggal, item?.tanggalSelesai));
  if (!tanggalAkhir) return null;

  const jamMulai = parseJam(item?.waktuMulai);
  const jamSelesai = parseJam(item?.waktuSelesai);

  return {
    mulai: new Date(
      tanggalMulai.getFullYear(),
      tanggalMulai.getMonth(),
      tanggalMulai.getDate(),
      jamMulai ? jamMulai.jam : 0,
      jamMulai ? jamMulai.menit : 0,
      0,
      0
    ),
    selesai: new Date(
      tanggalAkhir.getFullYear(),
      tanggalAkhir.getMonth(),
      tanggalAkhir.getDate(),
      jamSelesai ? jamSelesai.jam : 23,
      jamSelesai ? jamSelesai.menit : 59,
      59,
      999
    )
  };
}

/**
 * Status yang seharusnya dimiliki kegiatan pada waktu tertentu.
 * @param {object} item
 * @param {Date} [sekarang]
 * @returns {"Rencana" | "Berjalan" | "Selesai" | null} null bila tanggal tidak sah
 */
export function statusSesuaiJadwal(item, sekarang = new Date()) {
  const batas = batasWaktuKegiatan(item);
  if (!batas) return null;
  if (sekarang < batas.mulai) return "Rencana";
  if (sekarang <= batas.selesai) return "Berjalan";
  return "Selesai";
}

/**
 * Menentukan apakah status kegiatan perlu diubah, dengan aturan hanya maju.
 * @returns {{ id: string, judul: string, dari: string, ke: string } | null}
 */
function tentukanPerubahanStatus(item, sekarang) {
  const statusSekarang = item.status;
  // "Dibatalkan" tidak ada di URUTAN_STATUS; penjagaan eksplisit di bawah
  // membuat maksudnya jelas dan menjaga bila urutan status diubah kelak.
  if (statusSekarang === "Dibatalkan") return null;

  const statusTarget = statusSesuaiJadwal(item, sekarang);
  if (!statusTarget) return null;

  const indeksSekarang = URUTAN_STATUS.indexOf(statusSekarang);
  const indeksTarget = URUTAN_STATUS.indexOf(statusTarget);
  if (indeksSekarang < 0 || indeksTarget <= indeksSekarang) return null;

  return {
    id: item.id,
    judul: String(item.judul || "Tanpa judul"),
    dari: statusSekarang,
    ke: statusTarget
  };
}

/**
 * Memeriksa seluruh kegiatan yang sudah dimuat, menyimpan status baru ke
 * Firestore, lalu memperbarui cache lokal. Kegagalan satu kegiatan tidak
 * membatalkan kegiatan lain; percobaan berikutnya akan mengulanginya.
 *
 * @param {{ sekarang?: Date }} [opsi]
 * @returns {Promise<Array<{ id: string, judul: string, dari: string, ke: string }>>}
 *   daftar perubahan yang BERHASIL disimpan (bahan pesan controller).
 */
export async function periksaStatusKegiatanOtomatis(opsi = {}) {
  if (sedangMemeriksa) return [];
  if (!isKegiatanSudahDimuat()) return [];

  const sekarang = opsi.sekarang instanceof Date ? opsi.sekarang : new Date();
  const daftarPerubahan = getDaftarKegiatan()
    .map((item) => tentukanPerubahanStatus(item, sekarang))
    .filter(Boolean);

  if (daftarPerubahan.length === 0) return [];

  sedangMemeriksa = true;
  const berhasil = [];
  try {
    const updatedAt = new Date().toISOString();
    for (const perubahan of daftarPerubahan) {
      try {
        await perbaruiItem(KOLEKSI.KEGIATAN, perubahan.id, {
          status: perubahan.ke,
          updatedAt
        });
        // Cache lokal hanya diubah SETELAH server menerima, sehingga kegagalan
        // tidak membuat kartu menampilkan status yang belum tersimpan.
        terapkanPerubahanLokalKegiatan(perubahan.id, {
          status: perubahan.ke,
          updatedAt
        });
        berhasil.push(perubahan);
      } catch (_err) {
        // Kegiatan ini dilewati; pemeriksaan berikutnya akan mencoba lagi.
      }
    }
    if (berhasil.length > 0) beritahuPerubahanKegiatan();
  } finally {
    sedangMemeriksa = false;
  }
  return berhasil;
}