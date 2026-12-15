/**
 * Sumber Data Pencarian Global (v2.8.3: dipisah dari pencarian-global.js)
 * Hanya dipanggil dari tombol "Cari di semua data (termasuk server)" agar
 * kuota baca Firestore tidak terpakai setiap kali dialog dibuka.
 * v2.9.1: waktu muat dicatat agar hasil yang terlalu lama dapat dimuat ulang.
 */
import { ambilSemuaKegiatanSekaliPakai } from "../modules/kegiatan/index.js";
import { ambilSemuaCatatanSekaliPakai } from "../modules/catatan/index.js";
import { ambilSemuaDokumenSekaliPakai } from "../modules/dokumen/index.js";
import { state } from "./state.js";

export async function muatSemuaDataUntukPencarian() {
  if (state.sedangMemuatDataLengkap) return state.dataLengkapSemua;
  state.sedangMemuatDataLengkap = true;
  try {
    const [keg, cat, dok] = await Promise.all([
      ambilSemuaKegiatanSekaliPakai(),
      ambilSemuaCatatanSekaliPakai(),
      ambilSemuaDokumenSekaliPakai(),
    ]);
    state.dataLengkapSemua = { kegiatan: keg, catatan: cat, dokumen: dok };
    state.waktuMuatDataLengkap = Date.now();
    return state.dataLengkapSemua;
  } catch (err) {
    console.warn("Gagal memuat seluruh data server untuk pencarian:", err);
    return null;
  } finally {
    state.sedangMemuatDataLengkap = false;
  }
}
