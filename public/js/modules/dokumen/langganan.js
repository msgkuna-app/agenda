/**
 * Langganan Modul Dokumen (2026-11-25: pecahan dari state.js)
 *
 * Langganan realtime modul dokumen: kategori dokumen (pemuatan awal + realtime),
 * 100 dokumen terbaru, dan (sejak v2.19.0) dokumen milik tiap proyek aktif.
 * Berkas ini pemilik handle langganan dokumen, karena hanya di sini ia dipasang
 * dan dilepas.
 *
 * State bersama (peta, kursor, bendera) dimiliki `inti.js`.
 */
import { UKURAN_HALAMAN_DOKUMEN, KOLEKSI } from "../../config/constants.js";
import { langgananKoleksi } from "../../services/firestoreRepository.js";
import { formatPesanGalatFirestore } from "../../services/firestoreService.js";
import {
  manajerKategoriDokumen,
  petaDokumenHalaman,
  petaDokumenProyek,
  petakanDokumen,
  beritahuPerubahanDokumen,
  tandaiDokumenSudahDimuat,
  getKursorTambahan,
  setKursorTambahan,
  setPenandaHalamanAkhir,
  setAdaLebihBanyakDokumen,
  setSedangMemuatLebihDokumen,
  kosongkanPetaDokumen,
  hapusDokumenProyekDariPeta,
  bersihkanCacheDrive,
} from "./inti.js";

let unsubscribeSnapshotDokumen = null;

// Listener dokumen per proyek (v2.19.0). Peta: proyekId -> fungsi pelepas.
// Dibatasi per proyek, bukan seluruh koleksi, karena dokumen proyek yang lebih
// lama tidak akan pernah masuk jendela 100 dokumen terbaru.
const langgananProyekDokumen = new Map();

/**
 * Memasang listener realtime 100 dokumen terbaru.
 * @param {{ onGalat?: (pesan: string) => void, onSukses?: () => void }} [opsi]
 */
export function langgananDokumen(opsi = {}) {
  tandaiDokumenSudahDimuat(false);
  beritahuPerubahanDokumen();

  manajerKategoriDokumen.subscribe(
    () => beritahuPerubahanDokumen(),
    (pesanGalat) => {
      if (typeof opsi.onGalat === "function") opsi.onGalat(pesanGalat);
    }
  );

  unsubscribeSnapshotDokumen = langgananKoleksi(
    KOLEKSI.DOKUMEN,
    {
      // Fase 5: Listener dibatasi 100 dokumen terbaru. Sejak Tahap D kueri menyaring
      // dokumen di Tempat Sampah, sehingga 100 baris yang terbaca semuanya tampil.
      filter: [["dihapusAt", "==", null]],
      urutkan: ["tanggalUnggah", "desc"],
      batas: UKURAN_HALAMAN_DOKUMEN,
    },
    {
      onData: (items, meta) => {
        petaDokumenHalaman.clear();
        items.forEach((item) => {
          petaDokumenHalaman.set(item.id, petakanDokumen(item));
        });

        if (meta.dokumenTerakhir) {
          setPenandaHalamanAkhir(meta.dokumenTerakhir);
        }
        // Bendera paginasi hanya dihitung listener halaman; bila pengguna sudah
        // memuat halaman tambahan, bendera itu milik kueri.js dan tidak ditimpa.
        if (!getKursorTambahan()) {
          setAdaLebihBanyakDokumen(meta.jumlah >= UKURAN_HALAMAN_DOKUMEN);
        }
        tandaiDokumenSudahDimuat(true);
        if (typeof opsi.onSukses === "function") opsi.onSukses();
        beritahuPerubahanDokumen();
      },
      onGalat: (err) => {
        tandaiDokumenSudahDimuat(true);
        if (typeof opsi.onGalat === "function") opsi.onGalat(formatPesanGalatFirestore(err));
        beritahuPerubahanDokumen();
      }
    }
  );
}

/**
 * Menyelaraskan langganan dokumen per proyek dengan daftar proyek aktif
 * (v2.19.0). Proyek baru mendapat listener sendiri; proyek yang hilang
 * dilepas beserta entri peta dokumennya. Aman dipanggil berulang: listener
 * yang sudah ada tidak dipasang ulang.
 * @param {Array<string>} daftarIdProyek
 */
export function sinkronkanLanggananDokumenProyek(daftarIdProyek = []) {
  const target = new Set(
    (Array.isArray(daftarIdProyek) ? daftarIdProyek : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean)
  );

  const dilepas = [];
  for (const [proyekId, entri] of langgananProyekDokumen) {
    if (target.has(proyekId)) continue;
    langgananProyekDokumen.delete(proyekId);
    dilepas.push([proyekId, entri]);
  }
  for (const [proyekId, entri] of dilepas) {
    try { entri.lepas(); } catch (_e) {}
    hapusDokumenProyekDariPeta(proyekId);
  }
  if (dilepas.length > 0) beritahuPerubahanDokumen();

  for (const proyekId of target) {
    if (langgananProyekDokumen.has(proyekId)) continue;
    // Entri dibuat lebih dulu supaya callback yang (mungkin) dipanggil segera
    // setelah onSnapshot terpasang tetap menemukan penandanya.
    const entri = { lepas: null };
    entri.lepas = langgananKoleksi(
      KOLEKSI.DOKUMEN,
      {
        filter: [
          ["proyekId", "==", proyekId],
          ["dihapusAt", "==", null],
        ],
      },
      {
        onData: (items) => {
          // Listener lama yang sudah dilepas tidak boleh menulis lagi.
          if (langgananProyekDokumen.get(proyekId) !== entri) return;
          // Entri lama milik proyek ini dibuang dulu agar dokumen yang baru
          // dipindah ke proyek lain lewat ubah metadata tidak tertinggal.
          hapusDokumenProyekDariPeta(proyekId);
          items.forEach((item) => {
            const dipetakan = petakanDokumen(item);
            petaDokumenProyek.set(dipetakan.id, dipetakan);
          });
          beritahuPerubahanDokumen();
        },
        onGalat: (err) => {
          // Cukup dicatat: halaman Dokumen punya pesan galatnya sendiri, dan
          // percobaan snapshot berikutnya akan mengulang.
          console.warn("Gagal memuat dokumen proyek:", err);
        }
      }
    );
    langgananProyekDokumen.set(proyekId, entri);
  }
}

/** Melepas seluruh langganan dokumen per proyek dan membuang entri petanya. */
export function lepasLanggananDokumenProyek() {
  for (const [, entri] of langgananProyekDokumen) {
    try { entri.lepas(); } catch (_e) {}
  }
  langgananProyekDokumen.clear();
  petaDokumenProyek.clear();
}

/**
 * Melepas listener realtime + langganan kategori dan mengosongkan cache.
 */
export function lepasLanggananDokumen() {
  if (typeof unsubscribeSnapshotDokumen === "function") {
    try {
      unsubscribeSnapshotDokumen();
    } catch (_e) {}
    unsubscribeSnapshotDokumen = null;
  }

  lepasLanggananDokumenProyek();
  manajerKategoriDokumen.unsubscribe();
  bersihkanCacheDrive();
  kosongkanPetaDokumen();
  setPenandaHalamanAkhir(null);
  setKursorTambahan(null);
  setAdaLebihBanyakDokumen(false);
  setSedangMemuatLebihDokumen(false);
  tandaiDokumenSudahDimuat(false);
  beritahuPerubahanDokumen();
}
