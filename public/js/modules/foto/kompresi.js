/**
 * Kompresi Foto Sebelum Unggah (v1.8.77)
 *
 * Foto kamera ponsel sering berukuran 3–8 MB. Berkas ini memperkecil foto
 * dengan kanvas sebelum diunggah ke Google Drive sehingga unggahan lebih cepat
 * dan kuota Drive lebih hemat.
 *
 * Aturan yang disengaja:
 * - Hanya jenis gambar yang aman dikonversi (JPEG, PNG, WebP) yang diproses.
 *   GIF, HEIC, SVG, dan jenis lain dibiarkan apa adanya.
 * - Foto yang ukurannya sudah kecil (<= AMBANG_KOMPRESI_FOTO_BYTES) dan sisi
 *   terpanjangnya sudah <= MAKS_SISI_KOMPRESI_FOTO_PX tidak disentuh.
 * - Hasil yang justru lebih besar daripada aslinya dibuang; berkas asli dipakai.
 * - Bila peramban gagal membaca gambar (mis. format tidak didukung), berkas asli
 *   dikembalikan tanpa galat agar unggahan tetap berjalan.
 *
 * Berkas ini tanpa DOM tampil; hanya membuat elemen kanvas di luar dokumen.
 */
import {
  MAKS_SISI_KOMPRESI_FOTO_PX,
  KUALITAS_KOMPRESI_FOTO,
  AMBANG_KOMPRESI_FOTO_BYTES,
} from "../../config/constants.js";

const JENIS_TERKOMPRESI = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Mengganti ekstensi berkas menjadi .jpg (hasil kompresi selalu JPEG). */
function namaBerkasJpeg(namaAsal) {
  const bersih = String(namaAsal || "foto").trim() || "foto";
  const tanpaEkstensi = bersih.replace(/\.[^./\\]+$/, "");
  return `${tanpaEkstensi || "foto"}.jpg`;
}

/** Membaca gambar menjadi ImageBitmap bila tersedia, atau HTMLImageElement. */
async function bacaGambar(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (_err) {
      // Lanjut ke cara kedua di bawah.
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak dapat dibaca."));
    };
    img.src = url;
  });
}

/** Ukuran asli gambar hasil bacaGambar(). */
function ukuranGambar(gambar) {
  const lebar = Number(gambar.width) || 0;
  const tinggi = Number(gambar.height) || 0;
  return { lebar, tinggi };
}

/** Melepas sumber gambar bila berupa ImageBitmap. */
function lepasGambar(gambar) {
  if (gambar && typeof gambar.close === "function") gambar.close();
}

/**
 * Memperkecil satu foto bila perlu.
 *
 * @param {File} file berkas asli dari input
 * @returns {Promise<{ file: File, dikompresi: boolean, ukuranAsal: number, ukuranHasil: number }>}
 *   `file` adalah berkas asli atau berkas baru hasil kompresi.
 */
export async function kompresFoto(file) {
  const ukuranAsal = Number(file?.size) || 0;
  const hasilTanpaKompresi = {
    file,
    dikompresi: false,
    ukuranAsal,
    ukuranHasil: ukuranAsal,
  };

  if (!(file instanceof File)) return hasilTanpaKompresi;
  if (!JENIS_TERKOMPRESI.has(String(file.type || "").toLowerCase())) {
    return hasilTanpaKompresi;
  }

  let gambar;
  try {
    gambar = await bacaGambar(file);
  } catch (_err) {
    return hasilTanpaKompresi;
  }

  try {
    const { lebar, tinggi } = ukuranGambar(gambar);
    if (!lebar || !tinggi) return hasilTanpaKompresi;

    const sisiTerpanjang = Math.max(lebar, tinggi);
    if (ukuranAsal <= AMBANG_KOMPRESI_FOTO_BYTES && sisiTerpanjang <= MAKS_SISI_KOMPRESI_FOTO_PX) {
      return hasilTanpaKompresi;
    }

    const skala = Math.min(1, MAKS_SISI_KOMPRESI_FOTO_PX / sisiTerpanjang);
    const lebarTarget = Math.max(1, Math.round(lebar * skala));
    const tinggiTarget = Math.max(1, Math.round(tinggi * skala));

    // Kanvas sengaja tidak dilampirkan ke dokumen; dilepas otomatis oleh GC.
    const kanvas = document.createElement("canvas");
    kanvas.width = lebarTarget;
    kanvas.height = tinggiTarget;
    const konteks = kanvas.getContext("2d");
    if (!konteks) return hasilTanpaKompresi;

    // Latar putih agar PNG transparan tidak menjadi hitam saat dikonversi JPEG.
    konteks.fillStyle = "#ffffff";
    konteks.fillRect(0, 0, lebarTarget, tinggiTarget);
    konteks.imageSmoothingEnabled = true;
    konteks.imageSmoothingQuality = "high";
    konteks.drawImage(gambar, 0, 0, lebarTarget, tinggiTarget);

    const blob = await new Promise((resolve) =>
      kanvas.toBlob((hasilBlob) => resolve(hasilBlob), "image/jpeg", KUALITAS_KOMPRESI_FOTO)
    );
    if (!blob || blob.size === 0) return hasilTanpaKompresi;
    // Kompresi yang menghasilkan berkas lebih besar tidak berguna.
    if (blob.size >= ukuranAsal) return hasilTanpaKompresi;

    const berkasBaru = new File([blob], namaBerkasJpeg(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
    return {
      file: berkasBaru,
      dikompresi: true,
      ukuranAsal,
      ukuranHasil: berkasBaru.size,
    };
  } catch (_err) {
    return hasilTanpaKompresi;
  } finally {
    lepasGambar(gambar);
  }
}